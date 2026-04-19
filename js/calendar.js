// calendar.js — Calendar + Todos + D-day + Comad Cron module

let calendarTodos = {};
let calendarDdays = [];
let calendarRenderFn = null;
let calendarDisplayYear, calendarDisplayMonth;

// Global modal state
let currentTodoDateStr = "";
let currentTodoDayEl = null;

// Comad cron status cache: { "YYYY-MM-DD": { crons: [...], fetchedAt: ms } }
const cronStatusCache = {};
const CRON_CACHE_TTL_MS = 60 * 1000; // 1 minute

async function fetchCronStatus(dateStr) {
  const cached = cronStatusCache[dateStr];
  if (cached && Date.now() - cached.fetchedAt < CRON_CACHE_TTL_MS) {
    return cached.data;
  }
  try {
    const res = await fetch(`/api/comad/cron/status?date=${dateStr}`);
    if (!res.ok) return null;
    const data = await res.json();
    cronStatusCache[dateStr] = { data, fetchedAt: Date.now() };
    return data;
  } catch (e) {
    return null;
  }
}

function summarizeCronDay(cronStatus) {
  if (!cronStatus || !cronStatus.crons) return null;
  const scheduled = cronStatus.crons.filter(c => c.status !== 'not_scheduled' && c.status !== 'future');
  if (scheduled.length === 0) return null;
  const errors = scheduled.filter(c => c.status === 'error' || c.status === 'missing').length;
  const successes = scheduled.filter(c => c.status === 'success').length;
  const pending = scheduled.filter(c => c.status === 'pending').length;
  if (errors > 0) return 'cron-failed';
  if (pending > 0 && successes + errors === 0) return 'cron-pending';
  if (successes === scheduled.length) return 'cron-success';
  return 'cron-partial';
}

export function getCalendarState() {
  return { calendarTodos, calendarDdays };
}

export function setCalendarData(todos, ddays) {
  if (todos) calendarTodos = todos;
  if (ddays) calendarDdays = ddays;
}

export function createCalendarElement() {
  const cal = document.createElement("div");
  cal.className = "card-common calendar-card card-tall";

  const now = new Date();
  let currentYear = now.getFullYear();
  let currentMonth = now.getMonth();

  // Single delegated click handler for calendar day cells — attached once, survives re-renders
  cal.addEventListener("click", (e) => {
    const cell = e.target.closest(".calendar-cell:not(.empty)");
    if (!cell) return;
    const padZero = (n) => n < 10 ? '0' + n : n;
    const day = parseInt(cell.textContent, 10);
    if (isNaN(day)) return;
    const dateString = `${calendarDisplayYear}-${padZero(calendarDisplayMonth + 1)}-${padZero(day)}`;
    openTodosModal(calendarDisplayYear, calendarDisplayMonth, day, cell, dateString);
  });

  function renderCalendar(year, month) {
    cal.innerHTML = "";
    calendarDisplayYear = year;
    calendarDisplayMonth = month;

    const title = document.createElement("div");
    title.className = "card-title";
    title.style.display = "flex";
    title.style.justifyContent = "space-between";
    title.style.alignItems = "baseline";

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    const navDiv = document.createElement("div");
    navDiv.style.display = "flex";
    navDiv.style.alignItems = "center";
    navDiv.style.gap = "8px";
    navDiv.style.cursor = "pointer";

    navDiv.innerHTML = `
      <span class="cal-nav" id="cal-prev" style="opacity:0.6; padding: 0 4px;">&lt;</span>
      <span>${monthNames[month]}</span>
      <span class="cal-nav" id="cal-next" style="opacity:0.6; padding: 0 4px;">&gt;</span>
    `;

    navDiv.querySelector("#cal-prev").addEventListener("click", (e) => {
      e.stopPropagation();
      let m = month - 1;
      let y = year;
      if (m < 0) { m = 11; y--; }
      renderCalendar(y, m);
    });

    navDiv.querySelector("#cal-next").addEventListener("click", (e) => {
      e.stopPropagation();
      let m = month + 1;
      let y = year;
      if (m > 11) { m = 0; y++; }
      renderCalendar(y, m);
    });

    title.appendChild(navDiv);

    const rightGroup = document.createElement("div");
    rightGroup.style.display = "flex";
    rightGroup.style.alignItems = "center";
    rightGroup.style.gap = "8px";

    if (year !== now.getFullYear() || month !== now.getMonth()) {
      const todayBtn = document.createElement("span");
      todayBtn.textContent = "Today";
      todayBtn.style.cssText = "font-size:0.7rem; opacity:0.6; cursor:pointer; padding:2px 8px; border:1px solid rgba(255,255,255,0.15); border-radius:4px;";
      todayBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        renderCalendar(now.getFullYear(), now.getMonth());
      });
      rightGroup.appendChild(todayBtn);
    }

    const addDdayBtn = document.createElement("span");
    addDdayBtn.textContent = "+";
    addDdayBtn.style.cssText = "font-size:0.8rem; opacity:0.6; cursor:pointer; padding:1px 6px; border:1px solid rgba(255,255,255,0.15); border-radius:4px; line-height:1;";
    addDdayBtn.title = "D-day 관리";
    addDdayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openDdayModal();
    });
    rightGroup.appendChild(addDdayBtn);

    const yearSpan = document.createElement("span");
    yearSpan.style.fontSize = "0.8rem";
    yearSpan.style.fontWeight = "400";
    yearSpan.style.opacity = "0.6";
    yearSpan.textContent = year;
    rightGroup.appendChild(yearSpan);

    title.appendChild(rightGroup);

    cal.appendChild(title);

    const grid = document.createElement("div");
    grid.className = "calendar-grid";

    const days = ["S", "M", "T", "W", "T", "F", "S"];
    days.forEach(d => {
      const dayEl = document.createElement("div");
      dayEl.className = "calendar-day-header";
      dayEl.textContent = d;
      grid.appendChild(dayEl);
    });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "calendar-cell empty";
      grid.appendChild(emptyEl);
    }

    const padZero = (n) => n < 10 ? '0' + n : n;

    const cellsByDate = {};
    for (let i = 1; i <= daysInMonth; i++) {
      const dayEl = document.createElement("div");
      dayEl.className = "calendar-cell";
      dayEl.textContent = i;

      if (year === now.getFullYear() && month === now.getMonth() && i === now.getDate()) {
        dayEl.classList.add("today");
      }

      const dateString = `${year}-${padZero(month + 1)}-${padZero(i)}`;
      dayEl.dataset.date = dateString;
      cellsByDate[dateString] = dayEl;

      if (calendarTodos[dateString]) {
         const hasTodoItems = calendarTodos[dateString].some(t => t.text.trim() !== "" || t.checked);
         if (hasTodoItems) {
             dayEl.classList.add("has-todo");
         }
      }

      if (calendarDdays.some(d => d.date === dateString)) {
        dayEl.classList.add("has-dday");
      }

      grid.appendChild(dayEl);
    }

    cal.appendChild(grid);

    // Async: fetch cron status for past + today + prev day and mark cells.
    // Skip future dates.
    const todayStr = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}-${padZero(now.getDate())}`;
    Object.entries(cellsByDate).forEach(([dateStr, cell]) => {
      if (dateStr > todayStr) return;
      fetchCronStatus(dateStr).then((status) => {
        const summary = summarizeCronDay(status);
        if (!summary) return;
        // Remove any previous cron class before applying
        cell.classList.remove('cron-success', 'cron-failed', 'cron-pending', 'cron-partial');
        cell.classList.add(summary);
      });
    });

    // D-day list below calendar
    if (calendarDdays.length > 0) {
      const ddaySection = document.createElement("div");
      ddaySection.className = "dday-list";

      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const sorted = [...calendarDdays]
        .map(d => ({ ...d, _date: new Date(d.date + "T00:00:00") }))
        .sort((a, b) => a._date - b._date);

      sorted.forEach(dd => {
        const diff = Math.round((dd._date - today) / (1000 * 60 * 60 * 24));
        const countText = diff > 0 ? `D-${diff}` : diff === 0 ? "D-Day" : `D+${Math.abs(diff)}`;

        const item = document.createElement("div");
        item.className = "dday-item" + (diff < 0 ? " dday-past" : diff === 0 ? " dday-today" : "");

        const count = document.createElement("span");
        count.className = "dday-count";
        count.textContent = countText;

        const label = document.createElement("span");
        label.className = "dday-label";
        label.textContent = dd.label;

        const dateText = document.createElement("span");
        dateText.className = "dday-date-text";
        dateText.textContent = `${dd._date.getMonth() + 1}.${String(dd._date.getDate()).padStart(2, '0')}`;

        item.appendChild(count);
        item.appendChild(label);
        item.appendChild(dateText);
        ddaySection.appendChild(item);
      });

      cal.appendChild(ddaySection);
    }
  }

  renderCalendar(currentYear, currentMonth);
  calendarRenderFn = renderCalendar;
  return cal;
}

function openTodosModal(year, month, day, dayEl, dateString) {
  currentTodoDateStr = dateString;
  currentTodoDayEl = dayEl;

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const title = document.getElementById("todos-date-title");
  title.textContent = `${monthNames[month]} ${day}, ${year} Tasks`;

  const body = document.getElementById("todos-body");
  body.innerHTML = "";

  // 1) Comad Cron section (auto-populated, readonly)
  const cronSection = document.createElement("div");
  cronSection.className = "cron-section";
  cronSection.innerHTML = '<div class="cron-section-title">Comad Cron <span class="cron-section-hint">(auto)</span></div><div class="cron-section-body"><em class="cron-loading">loading…</em></div>';
  body.appendChild(cronSection);

  fetchCronStatus(dateString).then((status) => {
    renderCronSection(cronSection, status);
    // Keep cell indicator in sync
    if (dayEl) {
      const summary = summarizeCronDay(status);
      dayEl.classList.remove('cron-success', 'cron-failed', 'cron-pending', 'cron-partial');
      if (summary) dayEl.classList.add(summary);
    }
  });

  // 2) Personal todos section (5 fixed slots)
  const personalHeader = document.createElement("div");
  personalHeader.className = "cron-section-title";
  personalHeader.style.marginTop = "12px";
  personalHeader.textContent = "Personal";
  body.appendChild(personalHeader);

  const savedTodos = calendarTodos[dateString] || [];
  for (let i = 0; i < 5; i++) {
    const itemData = savedTodos[i] || { text: "", checked: false };

    const row = document.createElement("div");
    row.className = "todo-row";

    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.className = "todo-checkbox";
    chk.checked = itemData.checked;

    const input = document.createElement("input");
    input.type = "text";
    input.className = "todo-input";
    input.placeholder = "New task...";
    input.value = itemData.text;
    if (chk.checked) input.disabled = true;

    chk.addEventListener("change", () => {
       input.disabled = chk.checked;
    });

    row.appendChild(chk);
    row.appendChild(input);
    body.appendChild(row);
  }

  document.getElementById("todos-overlay").classList.remove("hidden");
}

function renderCronSection(sectionEl, status) {
  const bodyEl = sectionEl.querySelector(".cron-section-body");
  bodyEl.innerHTML = "";
  if (!status || !status.crons || status.crons.length === 0) {
    bodyEl.innerHTML = '<em class="cron-empty">no cron data</em>';
    return;
  }
  const scheduled = status.crons.filter(c => c.status !== 'not_scheduled' && c.status !== 'future');
  if (scheduled.length === 0) {
    bodyEl.innerHTML = '<em class="cron-empty">no crons scheduled</em>';
    return;
  }
  scheduled
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time))
    .forEach(cron => {
      const row = document.createElement("div");
      row.className = `cron-row cron-status-${cron.status}`;
      row.innerHTML = `
        <span class="cron-icon">${iconForStatus(cron.status)}</span>
        <span class="cron-time">${cron.time}</span>
        <span class="cron-label">${cron.label}</span>
        <span class="cron-role">${cron.role || ''}</span>
      `;
      row.title = `${cron.label} — ${cron.status}`;
      bodyEl.appendChild(row);
    });
}

function iconForStatus(status) {
  switch (status) {
    case 'success': return '✓';
    case 'error':
    case 'missing': return '✗';
    case 'pending': return '⏳';
    default: return '·';
  }
}

function openDdayModal() {
  const body = document.getElementById("dday-body");
  body.innerHTML = "";

  const list = document.createElement("div");
  list.className = "dday-modal-list";

  calendarDdays.forEach((dday) => {
    list.appendChild(createDdayRow(dday.date, dday.label));
  });

  body.appendChild(list);

  const addBtn = document.createElement("button");
  addBtn.className = "settings-add-bookmark-btn";
  addBtn.textContent = "+ Add D-day";
  addBtn.addEventListener("click", () => {
    list.appendChild(createDdayRow("", ""));
    const lastRow = list.lastChild;
    lastRow.querySelector(".dday-modal-date").focus();
  });
  body.appendChild(addBtn);

  document.getElementById("dday-overlay").classList.remove("hidden");
}

function createDdayRow(date, label) {
  const row = document.createElement("div");
  row.className = "todo-row";

  const dateInput = document.createElement("input");
  dateInput.type = "date";
  dateInput.className = "todo-input dday-modal-date";
  dateInput.value = date;

  const labelInput = document.createElement("input");
  labelInput.type = "text";
  labelInput.className = "todo-input dday-modal-label";
  labelInput.placeholder = "제목";
  labelInput.value = label;
  labelInput.style.flex = "1";

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "settings-delete-btn";
  deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  deleteBtn.addEventListener("click", () => row.remove());

  row.appendChild(dateInput);
  row.appendChild(labelInput);
  row.appendChild(deleteBtn);
  return row;
}

export function initCalendarModals(closeSettingsFn) {
  // Todo Modal Actions
  const closeTodos = () => document.getElementById("todos-overlay").classList.add("hidden");
  const todosCloseBtn = document.getElementById("todos-close");
  const todosCancelBtn = document.getElementById("todos-cancel");
  if (todosCloseBtn) todosCloseBtn.addEventListener("click", closeTodos);
  if (todosCancelBtn) todosCancelBtn.addEventListener("click", closeTodos);

  const todosOverlay = document.getElementById("todos-overlay");
  if (todosOverlay) todosOverlay.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeTodos();
  });

  const todosSaveBtn = document.getElementById("todos-save");
  if (todosSaveBtn) {
    todosSaveBtn.addEventListener("click", async () => {
      const body = document.getElementById("todos-body");
      const rows = body.querySelectorAll(".todo-row");
      const newTodos = [];
      let hasAnyText = false;

      rows.forEach(r => {
        const chk = r.querySelector(".todo-checkbox").checked;
        const txt = r.querySelector(".todo-input").value;
        if (txt.trim() !== "" || chk) hasAnyText = true;
        newTodos.push({ text: txt, checked: chk });
      });

      if (hasAnyText) {
        calendarTodos[currentTodoDateStr] = newTodos;
      } else {
        delete calendarTodos[currentTodoDateStr];
      }

      try {
        await fetch("/api/todos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ todos: calendarTodos, ddays: calendarDdays })
        });

        if (hasAnyText && currentTodoDayEl) {
          currentTodoDayEl.classList.add("has-todo");
        } else if (currentTodoDayEl) {
          currentTodoDayEl.classList.remove("has-todo");
        }
      } catch(e) {
        console.error("Failed to save todos", e);
      }

      closeTodos();
    });
  }

  // D-day Modal Actions
  const closeDday = () => document.getElementById("dday-overlay").classList.add("hidden");
  const ddayCloseBtn = document.getElementById("dday-close");
  const ddayCancelBtn = document.getElementById("dday-cancel");
  if (ddayCloseBtn) ddayCloseBtn.addEventListener("click", closeDday);
  if (ddayCancelBtn) ddayCancelBtn.addEventListener("click", closeDday);

  const ddayOverlay = document.getElementById("dday-overlay");
  if (ddayOverlay) ddayOverlay.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeDday();
  });

  const ddaySaveBtn = document.getElementById("dday-save");
  if (ddaySaveBtn) {
    ddaySaveBtn.addEventListener("click", async () => {
      const rows = document.querySelectorAll("#dday-body .todo-row");
      const newDdays = [];
      rows.forEach(row => {
        const date = row.querySelector(".dday-modal-date").value;
        const label = row.querySelector(".dday-modal-label").value.trim();
        if (date && label) {
          newDdays.push({ date, label });
        }
      });
      calendarDdays = newDdays;

      try {
        await fetch("/api/todos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ todos: calendarTodos, ddays: calendarDdays })
        });
        if (calendarRenderFn) {
          calendarRenderFn(calendarDisplayYear, calendarDisplayMonth);
        }
      } catch (e) {
        console.error("Failed to save ddays", e);
      }

      closeDday();
    });
  }

  // ESC key closes any open modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const ddayOvl = document.getElementById("dday-overlay");
      const settingsOverlay = document.getElementById("settings-overlay");
      const todosOvl = document.getElementById("todos-overlay");
      if (ddayOvl && !ddayOvl.classList.contains("hidden")) {
        closeDday();
      } else if (todosOvl && !todosOvl.classList.contains("hidden")) {
        closeTodos();
      } else if (settingsOverlay && !settingsOverlay.classList.contains("hidden")) {
        if (closeSettingsFn) closeSettingsFn();
      }
    }
  });
}
