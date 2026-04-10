// search.js — Multi-engine search bar module (Google → Naver → YouTube → Brain)
// Brain engine is skipped in the cycle when Comad APIs are not available.

let currentEngine = "google";
let brainAvailable = false;

// Probe Comad availability once at module init — no retry on failure
fetch('/api/comad/brain/stats').then(r => {
  if (r.ok) return r.json();
}).then(d => {
  if (d && d.status !== 'offline') brainAvailable = true;
}).catch(() => {});

export function getCurrentEngine() {
  return currentEngine;
}

export function initSearch() {
  const toggleBtn = document.getElementById("search-toggle");
  const searchIcon = document.getElementById("search-icon");
  const searchInput = document.getElementById("search-input");

  toggleBtn.addEventListener("click", () => {
    if (currentEngine === "google") {
      currentEngine = "naver";
      searchIcon.src = "https://www.naver.com/favicon.ico";
      searchInput.placeholder = "Naver Search...";
    } else if (currentEngine === "naver") {
      currentEngine = "youtube";
      searchIcon.src = "https://www.youtube.com/favicon.ico";
      searchInput.placeholder = "YouTube Search...";
    } else if (currentEngine === "youtube") {
      if (brainAvailable) {
        currentEngine = "brain";
        searchIcon.src = "https://www.google.com/s2/favicons?sz=64&domain=neo4j.com";
        searchInput.placeholder = "Brain Search...";
      } else {
        // Brain unavailable — wrap back to Google
        currentEngine = "google";
        searchIcon.src = "https://www.google.com/favicon.ico";
        searchInput.placeholder = "Google Search...";
      }
    } else {
      currentEngine = "google";
      searchIcon.src = "https://www.google.com/favicon.ico";
      searchInput.placeholder = "Google Search...";
    }
    searchInput.focus();
  });

  searchInput.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") {
      const query = searchInput.value.trim();
      if (!query) return;

      if (currentEngine === "brain") {
        // Brain search — show results dropdown
        await showBrainResults(query, searchInput);
      } else {
        let url =
          currentEngine === "google"
            ? `https://www.google.com/search?q=${encodeURIComponent(query)}`
            : currentEngine === "naver"
              ? `https://search.naver.com/search.naver?query=${encodeURIComponent(query)}`
              : `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        window.location.href = url;
      }
    }
  });
}

async function showBrainResults(query, inputEl) {
  // Remove existing dropdown
  const existing = document.querySelector('.brain-results');
  if (existing) existing.remove();

  const dropdown = document.createElement('div');
  dropdown.className = 'brain-results';

  const searchingEl = document.createElement('div');
  searchingEl.className = 'brain-results-status';
  searchingEl.textContent = 'Searching brain...';
  dropdown.appendChild(searchingEl);

  inputEl.parentElement.appendChild(dropdown);

  const setStatus = (msg) => {
    dropdown.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'brain-results-status';
    el.textContent = msg;
    dropdown.appendChild(el);
  };

  try {
    const res = await fetch(`/api/comad/brain/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();

    if (data.status === 'offline') {
      setStatus('Brain offline');
    } else if (!data.results || data.results.length === 0) {
      setStatus('No results');
    } else {
      dropdown.innerHTML = '';
      data.results.forEach(r => {
        const el = document.createElement(r.url ? 'a' : 'div');
        el.className = 'brain-result-item';
        if (r.url) { el.href = r.url; el.target = '_self'; }
        el.textContent = r.name;
        if (r.type) {
          const typeSpan = document.createElement('span');
          typeSpan.className = 'brain-result-type';
          typeSpan.textContent = r.type;
          el.appendChild(typeSpan);
        }
        dropdown.appendChild(el);
      });
    }
  } catch (e) {
    setStatus('Brain offline');
  }

  // Close on click outside
  const closeHandler = (e) => {
    if (!dropdown.contains(e.target) && e.target !== inputEl) {
      dropdown.remove();
      document.removeEventListener('click', closeHandler);
    }
  };
  setTimeout(() => document.addEventListener('click', closeHandler), 100);
}
