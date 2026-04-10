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
  dropdown.innerHTML = '<div style="padding:8px;opacity:0.5;font-size:0.8rem;">Searching brain...</div>';
  inputEl.parentElement.appendChild(dropdown);

  try {
    const res = await fetch(`/api/comad/brain/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();

    if (data.status === 'offline') {
      dropdown.innerHTML = '<div style="padding:8px;opacity:0.5;font-size:0.8rem;">Brain offline</div>';
    } else if (!data.results || data.results.length === 0) {
      dropdown.innerHTML = '<div style="padding:8px;opacity:0.5;font-size:0.8rem;">No results</div>';
    } else {
      dropdown.innerHTML = data.results.map(r => {
        const label = r.type ? `<span style="opacity:0.4;font-size:0.7rem;margin-left:6px;">${r.type}</span>` : '';
        if (r.url) {
          return `<a href="${r.url}" target="_self" class="brain-result-item">${r.name}${label}</a>`;
        }
        return `<div class="brain-result-item">${r.name}${label}</div>`;
      }).join('');
    }
  } catch (e) {
    dropdown.innerHTML = '<div style="padding:8px;opacity:0.5;font-size:0.8rem;">Brain offline</div>';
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
