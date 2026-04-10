// settings.js — Settings modal CRUD module

import { getBookmarkData, initDashboard } from './dashboard.js';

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
    const defaultTop = [
      "일반",
      "회사",
      "자동차 자료 조사",
      "취미",
      "디자인",
      "AI",
    ];
    const defaultBottom = ["부트캠프"];
    layout = {
      top: defaultTop.filter((c) => allCategories.includes(c)),
      bottom: defaultBottom.filter((c) => allCategories.includes(c)),
    };
    const remain = allCategories.filter(
      (c) => !layout.top.includes(c) && !layout.bottom.includes(c),
    );
    layout.top.push(...remain);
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
  viewBtn.title = isVisible
    ? "보임 (클릭하여 숨기기)"
    : "숨김 (클릭하여 보이기)";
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
    viewBtn.title = nowVisible
      ? "보임 (클릭하여 숨기기)"
      : "숨김 (클릭하여 보이기)";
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
      alert(`이 카테고리는 최대 ${maxLimit}개 까지만 등록 가능합니다.`);
      return;
    }
    const row = createBookmarkRow("", "", "");
    bookmarkList.appendChild(row);
    row.querySelector(".settings-bm-name").focus();
  });
  block.appendChild(addBmBtn);

  return block;
}

// Timezone options for clock settings
const tzOptions = [
  // Asia
  { label: "Seoul (Asia/Seoul)", value: "Asia/Seoul", keywords: ["seoul", "서울", "kr", "한국", "대한민국"] },
  { label: "Tokyo (Asia/Tokyo)", value: "Asia/Tokyo", keywords: ["tokyo", "도쿄", "동경", "jp", "일본"] },
  { label: "Beijing (Asia/Shanghai)", value: "Asia/Shanghai", keywords: ["beijing", "베이징", "shanghai", "상하이", "cn", "중국"] },
  { label: "Hong Kong (Asia/Hong_Kong)", value: "Asia/Hong_Kong", keywords: ["hong kong", "홍콩", "hk"] },
  { label: "Taipei (Asia/Taipei)", value: "Asia/Taipei", keywords: ["taipei", "타이베이", "대만", "taiwan", "tw"] },
  { label: "Bangkok (Asia/Bangkok)", value: "Asia/Bangkok", keywords: ["bangkok", "방콕", "th", "태국"] },
  { label: "Singapore (Asia/Singapore)", value: "Asia/Singapore", keywords: ["singapore", "싱가폴", "싱가포르", "sg"] },
  { label: "Kuala Lumpur (Asia/Kuala_Lumpur)", value: "Asia/Kuala_Lumpur", keywords: ["kuala lumpur", "쿠알라룸푸르", "말레이시아", "my"] },
  { label: "Jakarta (Asia/Jakarta)", value: "Asia/Jakarta", keywords: ["jakarta", "자카르타", "인도네시아", "id"] },
  { label: "Manila (Asia/Manila)", value: "Asia/Manila", keywords: ["manila", "마닐라", "필리핀", "ph"] },
  { label: "Ho Chi Minh (Asia/Ho_Chi_Minh)", value: "Asia/Ho_Chi_Minh", keywords: ["ho chi minh", "호치민", "베트남", "vn", "hanoi", "하노이"] },
  { label: "New Delhi (Asia/Kolkata)", value: "Asia/Kolkata", keywords: ["chennai", "new delhi", "delhi", "첸나이", "뉴델리", "인도", "in", "mumbai", "뭄바이"] },
  { label: "Dubai (Asia/Dubai)", value: "Asia/Dubai", keywords: ["dubai", "두바이", "ae", "아랍에미리트", "uae", "abudhabi", "아부다비"] },
  { label: "Riyadh (Asia/Riyadh)", value: "Asia/Riyadh", keywords: ["riyadh", "리야드", "사우디", "sa"] },
  { label: "Tehran (Asia/Tehran)", value: "Asia/Tehran", keywords: ["tehran", "테헤란", "이란", "ir"] },
  { label: "Istanbul (Europe/Istanbul)", value: "Europe/Istanbul", keywords: ["istanbul", "이스탄불", "터키", "튀르키예", "tr"] },
  { label: "Jerusalem (Asia/Jerusalem)", value: "Asia/Jerusalem", keywords: ["jerusalem", "예루살렘", "이스라엘", "il"] },
  // Europe
  { label: "London (Europe/London)", value: "Europe/London", keywords: ["london", "런던", "uk", "gb", "영국"] },
  { label: "Paris/Berlin (Europe/Berlin)", value: "Europe/Berlin", keywords: ["paris", "berlin", "파리", "베를린", "독일", "프랑스", "de", "fr", "amsterdam", "암스테르담", "네덜란드", "nl"] },
  { label: "Rome (Europe/Rome)", value: "Europe/Rome", keywords: ["rome", "로마", "이탈리아", "italy", "it"] },
  { label: "Madrid (Europe/Madrid)", value: "Europe/Madrid", keywords: ["madrid", "마드리드", "스페인", "spain", "es"] },
  { label: "Zurich (Europe/Zurich)", value: "Europe/Zurich", keywords: ["zurich", "취리히", "스위스", "swiss", "ch"] },
  { label: "Vienna (Europe/Vienna)", value: "Europe/Vienna", keywords: ["vienna", "비엔나", "빈", "오스트리아", "at"] },
  { label: "Stockholm (Europe/Stockholm)", value: "Europe/Stockholm", keywords: ["stockholm", "스톡홀름", "스웨덴", "se"] },
  { label: "Oslo (Europe/Oslo)", value: "Europe/Oslo", keywords: ["oslo", "오슬로", "노르웨이", "no"] },
  { label: "Copenhagen (Europe/Copenhagen)", value: "Europe/Copenhagen", keywords: ["copenhagen", "코펜하겐", "덴마크", "dk"] },
  { label: "Helsinki (Europe/Helsinki)", value: "Europe/Helsinki", keywords: ["helsinki", "헬싱키", "핀란드", "fi"] },
  { label: "Athens (Europe/Athens)", value: "Europe/Athens", keywords: ["athens", "아테네", "그리스", "gr"] },
  { label: "Moscow (Europe/Moscow)", value: "Europe/Moscow", keywords: ["moscow", "모스크바", "ru", "러시아"] },
  { label: "Kyiv (Europe/Kyiv)", value: "Europe/Kyiv", keywords: ["kyiv", "키이우", "우크라이나", "ua"] },
  // Americas
  { label: "New York (America/New_York)", value: "America/New_York", keywords: ["new york", "뉴욕", "ny", "us", "미국", "washington", "워싱턴", "est"] },
  { label: "Detroit (America/Detroit)", value: "America/Detroit", keywords: ["detroit", "디트로이트"] },
  { label: "Chicago (America/Chicago)", value: "America/Chicago", keywords: ["chicago", "시카고", "dallas", "달라스", "텍사스", "cst"] },
  { label: "Denver (America/Denver)", value: "America/Denver", keywords: ["denver", "덴버", "mst"] },
  { label: "Los Angeles (America/Los_Angeles)", value: "America/Los_Angeles", keywords: ["los angeles", "la", "로스앤젤레스", "엘에이", "san francisco", "샌프란시스코", "seattle", "시애틀", "pst"] },
  { label: "Toronto (America/Toronto)", value: "America/Toronto", keywords: ["toronto", "토론토", "캐나다", "canada", "ca", "montreal", "몬트리올"] },
  { label: "Vancouver (America/Vancouver)", value: "America/Vancouver", keywords: ["vancouver", "밴쿠버"] },
  { label: "Mexico City (America/Mexico_City)", value: "America/Mexico_City", keywords: ["mexico city", "멕시코시티", "멕시코", "mx"] },
  { label: "Sao Paulo (America/Sao_Paulo)", value: "America/Sao_Paulo", keywords: ["sao paulo", "상파울루", "brazil", "br", "브라질", "rio"] },
  { label: "Buenos Aires (America/Argentina/Buenos_Aires)", value: "America/Argentina/Buenos_Aires", keywords: ["buenos aires", "부에노스아이레스", "아르헨티나", "ar"] },
  { label: "Santiago (America/Santiago)", value: "America/Santiago", keywords: ["santiago", "산티아고", "칠레", "cl"] },
  { label: "Bogota (America/Bogota)", value: "America/Bogota", keywords: ["bogota", "보고타", "콜롬비아", "co"] },
  { label: "Lima (America/Lima)", value: "America/Lima", keywords: ["lima", "리마", "페루", "pe"] },
  // Oceania
  { label: "Sydney (Australia/Sydney)", value: "Australia/Sydney", keywords: ["sydney", "시드니", "호주", "au", "melbourne", "멜버른", "캔버라"] },
  { label: "Brisbane (Australia/Brisbane)", value: "Australia/Brisbane", keywords: ["brisbane", "브리즈번"] },
  { label: "Adelaide (Australia/Adelaide)", value: "Australia/Adelaide", keywords: ["adelaide", "애들레이드"] },
  { label: "Perth (Australia/Perth)", value: "Australia/Perth", keywords: ["perth", "퍼스"] },
  { label: "Auckland (Pacific/Auckland)", value: "Pacific/Auckland", keywords: ["auckland", "오클랜드", "nz", "뉴질랜드", "wellington", "웰링턴"] },
  { label: "Honolulu (Pacific/Honolulu)", value: "Pacific/Honolulu", keywords: ["honolulu", "호놀룰루", "하와이", "hawaii"] },
  // Africa
  { label: "Cairo (Africa/Cairo)", value: "Africa/Cairo", keywords: ["cairo", "카이로", "이집트", "eg"] },
  { label: "Johannesburg (Africa/Johannesburg)", value: "Africa/Johannesburg", keywords: ["johannesburg", "요하네스버그", "남아공", "za", "cape town", "케이프타운"] },
  { label: "Nairobi (Africa/Nairobi)", value: "Africa/Nairobi", keywords: ["nairobi", "나이로비", "케냐", "ke"] },
  { label: "Lagos (Africa/Lagos)", value: "Africa/Lagos", keywords: ["lagos", "라고스", "나이지리아", "ng"] },
  { label: "Casablanca (Africa/Casablanca)", value: "Africa/Casablanca", keywords: ["casablanca", "카사블랑카", "모로코", "ma"] },
  // UTC
  { label: "UTC", value: "UTC", keywords: ["utc", "gmt", "협정세계시", "그리니치"] },
];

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
      alert(`세계 시간은 최대 ${maxLimit}개까지만 등록 가능합니다.`);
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
  zoneSelect.title =
    "타임존을 직접 선택하거나 도시 이름을 입력하면 자동 선택됩니다.";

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
