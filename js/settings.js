// settings.js — Settings modal CRUD module

import { getBookmarkData, initDashboard } from './dashboard.js';
import { tzOptions } from './timezones.js';

function openSettings() {
  const data = getBookmarkData();
  if (!data) return;
  renderSettingsForm(JSON.parse(JSON.stringify(data)));
  document.getElementById("settings-overlay").classList.remove("hidden");
}

export function closeSettings() {
  document.getElementById("settings-overlay").classList.add("hidden");
}

function renderSettingsForm(data) {
  const body = document.getElementById("settings-body");
  body.innerHTML = "";

  let layout = data._layout || { top: [], bottom: [] };
  const allCategories = Object.keys(data).filter((k) => !k.startsWith("_"));

  if (
    (!layout.top || layout.top.length === 0) &&
    (!layout.bottom || layout.bottom.length === 0)
  ) {
    layout = { top: allCategories, bottom: [] };
  }

  const visibilityInfo = data._visibility || {};

  body.appendChild(createGlobalSettingsBlock(data._bgUrl));

  const clocks = data._clocks || [
    { name: "SEOUL", zone: "Asia/Seoul" },
    { name: "DETROIT", zone: "America/Detroit" },
    { name: "BERLIN", zone: "Europe/Berlin" },
    { name: "CHENNAI", zone: "Asia/Kolkata" },
  ];
  body.appendChild(createClockSettingsBlock(clocks));

  const topCats = layout.top || [];
  topCats.forEach((cat) => {
    const items = data[cat] || [];
    const isVisible = visibilityInfo[cat] !== false;
    const catBlock = createCategoryBlock(cat, items, "top", isVisible, 8);
    body.appendChild(catBlock);
  });

  const bottomCats = layout.bottom || [];
  bottomCats.forEach((cat) => {
    const items = data[cat] || [];
    const isVisible = visibilityInfo[cat] !== false;
    const catBlock = createCategoryBlock(cat, items, "bottom", isVisible, 15);
    body.appendChild(catBlock);
  });
}

function createCategoryBlock(categoryName, items, section, isVisible, maxLimit) {
  const block = document.createElement("div");
  block.className = "settings-category-block";
  block.dataset.section = section;
  block.dataset.maxLimit = maxLimit;

  if (!isVisible) {
    block.style.opacity = "0.5";
  }

  const header = document.createElement("div");
  header.className = "settings-category-header";
  header.style.gap = "8px";

  const maxLabel = document.createElement("span");
  maxLabel.style.color = "var(--text-muted)";
  maxLabel.style.fontSize = "12px";
  maxLabel.style.fontWeight = "bold";
  maxLabel.textContent = `(Max: ${maxLimit})`;

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "settings-input settings-cat-name";
  nameInput.placeholder = "Category Name";
  nameInput.value = categoryName;
  nameInput.style.flex = "1";

  const eyeOpenSVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
  const eyeClosedSVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

  const viewBtn = document.createElement("button");
  viewBtn.className = "settings-delete-btn visibility-btn";
  viewBtn.dataset.visible = isVisible ? "true" : "false";
  viewBtn.innerHTML = isVisible ? eyeOpenSVG : eyeClosedSVG;
  viewBtn.title = isVisible ? "Visible (click to hide)" : "Hidden (click to show)";
  viewBtn.style.background = isVisible
    ? "rgba(100, 200, 100, 0.15)"
    : "rgba(200, 100, 100, 0.15)";
  viewBtn.style.color = isVisible
    ? "rgba(150, 255, 150, 0.9)"
    : "rgba(255, 150, 150, 0.9)";
  viewBtn.style.border = isVisible
    ? "1px solid rgba(100, 200, 100, 0.2)"
    : "1px solid rgba(200, 100, 100, 0.2)";

  viewBtn.addEventListener("click", () => {
    const currentlyVisible = viewBtn.dataset.visible === "true";
    const nowVisible = !currentlyVisible;
    viewBtn.dataset.visible = nowVisible ? "true" : "false";
    viewBtn.innerHTML = nowVisible ? eyeOpenSVG : eyeClosedSVG;
    viewBtn.title = nowVisible ? "Visible (click to hide)" : "Hidden (click to show)";
    viewBtn.style.background = nowVisible
      ? "rgba(100, 200, 100, 0.15)"
      : "rgba(200, 100, 100, 0.15)";
    viewBtn.style.color = nowVisible
      ? "rgba(150, 255, 150, 0.9)"
      : "rgba(255, 150, 150, 0.9)";
    viewBtn.style.border = nowVisible
      ? "1px solid rgba(100, 200, 100, 0.2)"
      : "1px solid rgba(200, 100, 100, 0.2)";
    block.style.opacity = nowVisible ? "1" : "0.5";
  });

  header.appendChild(nameInput);
  header.appendChild(maxLabel);
  header.appendChild(viewBtn);
  block.appendChild(header);

  const bookmarkList = document.createElement("div");
  bookmarkList.className = "settings-bookmark-list";

  items.forEach((item) => {
    bookmarkList.appendChild(createBookmarkRow(item.name, item.url, item.iconUrl || ""));
  });

  block.appendChild(bookmarkList);

  const addBmBtn = document.createElement("button");
  addBmBtn.className = "settings-add-bookmark-btn";
  addBmBtn.textContent = "+ Add Bookmark";
  addBmBtn.addEventListener("click", () => {
    const currentCnt = bookmarkList.querySelectorAll(
      ".settings-bookmark-row",
    ).length;
    if (currentCnt >= maxLimit) {
      alert(`This category allows up to ${maxLimit} bookmarks.`);
      return;
    }
    const row = createBookmarkRow("", "", "");
    bookmarkList.appendChild(row);
    row.querySelector(".settings-bm-name").focus();
  });
  block.appendChild(addBmBtn);

  return block;
}

// Timezone data imported from separate module

function createClockSettingsBlock(clocks) {
  const maxLimit = 8;
  const block = document.createElement("div");
  block.className = "settings-category-block clock-settings-block";

  const header = document.createElement("div");
  header.className = "settings-category-header";
  header.innerHTML = `<span class="settings-cat-name-fixed tooltip" style="flex:1; font-weight:600; color:var(--text-primary);">🕒 World Clocks (Max: ${maxLimit})</span>`;
  block.appendChild(header);

  const clockList = document.createElement("div");
  clockList.className = "settings-bookmark-list";
  clocks.forEach((c) => clockList.appendChild(createClockRow(c.name, c.zone)));
  block.appendChild(clockList);

  const addBtn = document.createElement("button");
  addBtn.className = "settings-add-bookmark-btn";
  addBtn.textContent = "+ Add Clock";
  addBtn.addEventListener("click", () => {
    if (
      clockList.querySelectorAll(".settings-bookmark-row").length >= maxLimit
    ) {
      alert(`Up to ${maxLimit} clocks allowed.`);
      return;
    }
    clockList.appendChild(createClockRow("", ""));
    clockList.lastChild.querySelector(".settings-clock-name").focus();
  });
  block.appendChild(addBtn);
  return block;
}

function createClockRow(name, zone) {
  const row = document.createElement("div");
  row.className = "settings-bookmark-row";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "settings-input settings-clock-name";
  nameInput.placeholder = "City (e.g. SEOUL)";
  nameInput.value = name;

  const zoneSelect = document.createElement("select");
  zoneSelect.className = "settings-select settings-clock-zone";
  zoneSelect.title = "Select a timezone or type a city name to auto-match.";

  let found = false;
  tzOptions.forEach((opt) => {
    const option = document.createElement("option");
    option.value = opt.value;
    option.textContent = opt.label;
    if (opt.value === zone) {
      option.selected = true;
      found = true;
    }
    zoneSelect.appendChild(option);
  });

  if (zone && !found) {
    const option = document.createElement("option");
    option.value = zone;
    option.textContent = zone;
    option.selected = true;
    zoneSelect.appendChild(option);
  }

  if (!zone) zoneSelect.value = "Asia/Seoul";

  nameInput.addEventListener("input", () => {
    const query = nameInput.value.trim().toLowerCase();
    if (!query) return;
    const matched = tzOptions.find((opt) =>
      opt.keywords.some((kw) => query.includes(kw) || kw.startsWith(query)),
    );
    if (matched) zoneSelect.value = matched.value;
  });

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "settings-delete-btn";
  deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  deleteBtn.addEventListener("click", () => row.remove());

  row.appendChild(nameInput);
  row.appendChild(zoneSelect);
  row.appendChild(deleteBtn);
  return row;
}

function createGlobalSettingsBlock(bgUrl) {
  const block = document.createElement("div");
  block.className = "settings-category-block global-settings-block";

  const header = document.createElement("div");
  header.className = "settings-category-header";
  header.innerHTML = `<span class="settings-cat-name-fixed tooltip" style="flex:1; font-weight:600; color:var(--text-primary);">🖼️ Page Background</span>`;
  block.appendChild(header);

  const input = document.createElement("input");
  input.type = "text";
  input.className = "settings-input settings-bg-url";
  input.placeholder = "Background Image URL (Leave empty for default)";
  input.value = bgUrl || "";
  input.style.width = "100%";

  block.appendChild(input);
  return block;
}

function createBookmarkRow(name, url, iconUrl = "") {
  const row = document.createElement("div");
  row.className = "settings-bookmark-row";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "settings-input settings-bm-name";
  nameInput.placeholder = "Name";
  nameInput.value = name;
  nameInput.style.flex = "1";

  const urlInput = document.createElement("input");
  urlInput.type = "text";
  urlInput.className = "settings-input settings-bm-url";
  urlInput.placeholder = "URL";
  urlInput.value = url;
  urlInput.style.flex = "2";

  const iconInput = document.createElement("input");
  iconInput.type = "text";
  iconInput.className = "settings-input settings-bm-icon";
  iconInput.placeholder = "Icon URL (Opt)";
  iconInput.value = iconUrl;
  iconInput.style.flex = "1";

  urlInput.addEventListener("blur", () => {
    const enteredUrl = urlInput.value.trim();
    if (enteredUrl && !iconInput.value.trim()) {
      try {
        const domain = new URL(
          enteredUrl.startsWith("http") ? enteredUrl : "https://" + enteredUrl
        ).hostname;
        iconInput.value = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;
      } catch (e) {
        // Invalid URL, skip auto-fill
      }
    }
  });

  const moveUpBtn = document.createElement("button");
  moveUpBtn.className = "settings-action-btn";
  moveUpBtn.title = "Move Up";
  moveUpBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>`;
  moveUpBtn.addEventListener("click", () => {
    if (row.previousElementSibling) {
      row.parentNode.insertBefore(row, row.previousElementSibling);
    }
  });

  const moveDownBtn = document.createElement("button");
  moveDownBtn.className = "settings-action-btn";
  moveDownBtn.title = "Move Down";
  moveDownBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
  moveDownBtn.addEventListener("click", () => {
    if (row.nextElementSibling) {
      row.parentNode.insertBefore(row.nextElementSibling, row);
    }
  });

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "settings-delete-btn";
  deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  deleteBtn.addEventListener("click", () => row.remove());

  row.appendChild(nameInput);
  row.appendChild(urlInput);
  row.appendChild(iconInput);
  row.appendChild(moveUpBtn);
  row.appendChild(moveDownBtn);
  row.appendChild(deleteBtn);

  return row;
}

async function saveSettings() {
  const body = document.getElementById("settings-body");
  const blocks = body.querySelectorAll(".settings-category-block");

  const newData = {
    _layout: { top: [], bottom: [] },
    _visibility: {},
    _clocks: [],
  };

  const clockBlock = body.querySelector(".clock-settings-block");
  if (clockBlock) {
    clockBlock.querySelectorAll(".settings-bookmark-row").forEach((row) => {
      const name = row.querySelector(".settings-clock-name").value.trim();
      const zone = row.querySelector(".settings-clock-zone").value.trim();
      if (name && zone) newData._clocks.push({ name, zone });
    });
    newData._clocks = newData._clocks.slice(0, 8);
  }

  const globalBlock = body.querySelector(".global-settings-block");
  if (globalBlock) {
    const bgUrlInput = globalBlock.querySelector(".settings-bg-url");
    if (bgUrlInput && bgUrlInput.value.trim() !== "") {
      newData._bgUrl = bgUrlInput.value.trim();
    }
  }

  blocks.forEach((block) => {
    if (block.classList.contains("clock-settings-block") || block.classList.contains("global-settings-block")) return;

    const catName = block.querySelector(".settings-cat-name").value.trim();
    const isVisible =
      block.querySelector(".visibility-btn").dataset.visible === "true";
    if (!catName) return;

    const section = block.dataset.section;
    const maxLimit = parseInt(block.dataset.maxLimit, 10);

    const bookmarks = [];

    block.querySelectorAll(".settings-bookmark-row").forEach((row) => {
      const bmName = row.querySelector(".settings-bm-name").value.trim();
      const bmUrl = row.querySelector(".settings-bm-url").value.trim();
      const bmIcon = row.querySelector(".settings-bm-icon");
      const iconUrl = bmIcon ? bmIcon.value.trim() : "";

      if (bmName && bmUrl) {
        bookmarks.push({ name: bmName, url: bmUrl, iconUrl: iconUrl });
      }
    });

    const limitedBookmarks = bookmarks.slice(0, maxLimit);

    newData[catName] = limitedBookmarks;
    newData._layout[section].push(catName);
    newData._visibility[catName] = isVisible;
  });

  try {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newData),
    });

    if (res.ok) {
      closeSettings();
      initDashboard();
    } else {
      alert("Failed to save bookmarks.");
    }
  } catch (e) {
    console.error("Save error:", e);
    alert("Failed to save bookmarks.");
  }
}

export function initSettings() {
  document
    .getElementById("settings-btn")
    .addEventListener("click", openSettings);
  document
    .getElementById("settings-close")
    .addEventListener("click", closeSettings);
  document
    .getElementById("settings-cancel")
    .addEventListener("click", closeSettings);
  document
    .getElementById("settings-save")
    .addEventListener("click", saveSettings);
  document.getElementById("settings-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeSettings();
  });
}
