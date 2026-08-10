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
      // No layout saved — put all categories in the top section in their natural order
      topCategories = allCategories;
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

    // 3. Render Projects card (notepad retired 2026-08-10 — unused)
    try {
      const { createProjectsWidget } = await import('./widgets/projects.js');
      const projWidget = createProjectsWidget();
      const projCard = document.createElement('div');
      projCard.className = 'card-common card-tall widget-column projects-card';
      projCard.style.animationDelay = `${animIndex * 50}ms`;
      projCard.appendChild(projWidget.createElement());
      projWidget.load().then(() => projWidget.startAutoRefresh()).catch(() => {});
      bottomSection.appendChild(projCard);
      animIndex++;
    } catch (e) {
      // Widget system unavailable — slot stays empty
    }

    // 4. Render Calendar Widget
    const calendar = createCalendarElement();
    calendar.style.animationDelay = `${animIndex * 50}ms`;
    bottomSection.appendChild(calendar);
    animIndex++;

    // 5. Load and render widgets into bottom section (not hero)
    try {
      const { getAllWidgets } = await import('./widgets/registry.js');
      const widgetList = getAllWidgets();
      if (widgetList.length > 0) {
        const widgetWrapper = document.createElement('div');
        widgetWrapper.className = 'card-common card-tall widget-column';
        widgetWrapper.style.animationDelay = `${animIndex * 50}ms`;

        widgetList.forEach(widget => {
          const el = widget.createElement();
          widgetWrapper.appendChild(el);
          widget.load().then(() => widget.startAutoRefresh()).catch(() => {});
        });

        bottomSection.appendChild(widgetWrapper);
        animIndex++;
      }
    } catch (e) {
      // Widget system unavailable — silently skip
    }

    setupNotepads(savedNotes);

    setTimeout(() => {
      const cards = document.querySelectorAll(".card-common");
      cards.forEach((card) => card.classList.add("animate-rise"));
    }, 50);
  } catch (error) {
    console.error("Error loading dashboard:", error);
    gridContainer.innerHTML = `<div style="color:white; padding:20px;">Failed to load data.</div>`;
  }
}
