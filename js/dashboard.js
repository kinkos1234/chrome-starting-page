// dashboard.js — Main dashboard rendering module

import { setActiveClocks, refreshClocks } from './clock.js';
import { createNotepadElement, setupNotepads, setupGlassBox } from './notes.js';
import { createCalendarElement, setCalendarData } from './calendar.js';

let currentBookmarkData = null;

export function getBookmarkData() {
  return currentBookmarkData;
}

function createFolderElement(category, items, index) {
  const folder = document.createElement("div");
  folder.className = "card-common folder";

  const title = document.createElement("div");
  title.className = "card-title";
  title.textContent = category;
  folder.appendChild(title);

  const list = document.createElement("div");
  list.className = "bookmark-list";
  list.classList.add("grid-dense");

  items.forEach((item) => {
    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_self";
    link.className = "bookmark-item";
    link.title = item.name;

    const iconContainer = document.createElement("div");
    iconContainer.className = "bookmark-icon";

    if (item.iconUrl && item.iconUrl.trim() !== "") {
      const img = document.createElement("img");
      img.src = item.iconUrl;
      img.onerror = () => setupGlassBox(iconContainer, item.name);
      iconContainer.appendChild(img);
    } else {
      setupGlassBox(iconContainer, item.name);
    }

    const name = document.createElement("span");
    name.className = "bookmark-name";
    name.textContent = item.name;

    link.appendChild(iconContainer);
    link.appendChild(name);
    list.appendChild(link);
  });

  folder.appendChild(list);
  return folder;
}

export async function initDashboard() {
  const gridContainer = document.getElementById("masonry-grid");
  gridContainer.innerHTML = "";

  const topSection = document.createElement("div");
  topSection.className = "grid-section-top";
  gridContainer.appendChild(topSection);

  const bottomSection = document.createElement("div");
  bottomSection.className = "grid-section-bottom";
  gridContainer.appendChild(bottomSection);

  try {
    const [bookmarksRes, notesRes, todosRes] = await Promise.all([
      fetch("/api/bookmarks"),
      fetch("/api/notes"),
      fetch("/api/todos")
    ]);

    if (!bookmarksRes.ok) throw new Error("Failed to fetch bookmarks");

    const bookmarkData = await bookmarksRes.json();
    currentBookmarkData = bookmarkData;

    try {
      if (todosRes && todosRes.ok) {
        const tdata = await todosRes.json();
        setCalendarData(tdata.todos || {}, tdata.ddays || []);
      }
    } catch(e) {}

    const bgImage = document.getElementById("bg-image");
    if (bgImage) {
      if (bookmarkData._bgUrl && bookmarkData._bgUrl.trim() !== "") {
        bgImage.src = bookmarkData._bgUrl;
        bgImage.style.display = "block";
      } else {
        bgImage.style.display = "none";
      }
    }

    if (bookmarkData._clocks && bookmarkData._clocks.length > 0) {
      setActiveClocks(bookmarkData._clocks.map((c, i) => ({
        ...c,
        id: `clock-${i}`,
      })));
      refreshClocks();
    }

    const noteData = notesRes.ok
      ? await notesRes.json()
      : { notes: ["", "", "", "", "", "", "", "", "", "", "", ""] };
    const savedNotes = noteData.notes || ["", "", "", "", "", "", "", "", "", "", "", ""];

    // Layout handling
    const layout = bookmarkData._layout || { top: [], bottom: [] };
    const allCategories = Object.keys(bookmarkData).filter(
      (k) => !k.startsWith("_"),
    );

    let topCategories = layout.top || [];
    let bottomCategories = layout.bottom || [];

    if (topCategories.length === 0 && bottomCategories.length === 0) {
      const defaultTop = [
        "일반",
        "회사",
        "자동차 자료 조사",
        "취미",
        "디자인",
        "AI",
      ];
      const defaultBottom = ["부트캠프"];
      topCategories = defaultTop.filter((c) => allCategories.includes(c));
      bottomCategories = defaultBottom.filter((c) => allCategories.includes(c));

      const remain = allCategories.filter(
        (c) => !topCategories.includes(c) && !bottomCategories.includes(c),
      );
      topCategories.push(...remain);
    }

    // 1. Render Top Section (3 Cols)
    let animIndex = 0;
    topCategories.forEach((category) => {
      const isVisible = !(
        bookmarkData._visibility && bookmarkData._visibility[category] === false
      );
      const items = bookmarkData[category];
      if (items && isVisible) {
        const folder = createFolderElement(category, items, animIndex);
        folder.style.animationDelay = `${animIndex * 50}ms`;
        topSection.appendChild(folder);
        animIndex++;
      }
    });

    // 2. Render Bottom Section (4 Cols)
    bottomCategories.forEach((category) => {
      const isVisible = !(
        bookmarkData._visibility && bookmarkData._visibility[category] === false
      );
      const items = bookmarkData[category];
      if (items && isVisible) {
        const folder = createFolderElement(category, items, animIndex);
        folder.classList.add("card-tall");
        folder.style.animationDelay = `${animIndex * 50}ms`;
        bottomSection.appendChild(folder);
        animIndex++;
      }
    });

    // 3. Render Notepads (Bottom Section)
    const notesToDisplay = savedNotes.slice(0, 2);
    while (notesToDisplay.length < 2) notesToDisplay.push("");

    notesToDisplay.forEach((noteContent, index) => {
      const notepad = createNotepadElement(index + 1, noteContent);
      notepad.classList.add("card-tall");
      notepad.style.animationDelay = `${animIndex * 50}ms`;
      bottomSection.appendChild(notepad);
      animIndex++;
    });

    // 4. Render Calendar Widget
    const calendar = createCalendarElement();
    calendar.style.animationDelay = `${animIndex * 50}ms`;
    bottomSection.appendChild(calendar);
    animIndex++;

    setupNotepads(savedNotes);

    // 5. Load and render widgets into hero bar (dynamic import — failure won't break the app)
    try {
      const { getAllWidgets } = await import('./widgets/registry.js');
      const widgetList = getAllWidgets();
      if (widgetList.length > 0) {
        const heroContainer = document.querySelector('.hero-container');
        const widgetBar = document.createElement('div');
        widgetBar.className = 'widget-bar';
        heroContainer.appendChild(widgetBar);

        widgetList.forEach(widget => {
          const el = widget.createElement();
          el.classList.add('animate-rise');
          widgetBar.appendChild(el);
          widget.load().then(() => widget.startAutoRefresh()).catch(() => {});
        });
      }
    } catch (e) {
      // Widget system unavailable — silently skip, core dashboard unaffected
    }

    setTimeout(() => {
      const cards = document.querySelectorAll(".card-common");
      cards.forEach((card) => card.classList.add("animate-rise"));
    }, 50);
  } catch (error) {
    console.error("Error loading dashboard:", error);
    gridContainer.innerHTML = `<div style="color:white; padding:20px;">Failed to load data.</div>`;
  }
}
