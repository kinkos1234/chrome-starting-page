// clock.js — World Clock module

let activeClocks = [
  { name: "SEOUL", zone: "Asia/Seoul", id: "clock-0" },
  { name: "DETROIT", zone: "America/Detroit", id: "clock-1" },
  { name: "BERLIN", zone: "Europe/Berlin", id: "clock-2" },
  { name: "CHENNAI", zone: "Asia/Kolkata", id: "clock-3" },
];

export function getActiveClocks() {
  return activeClocks;
}

export function setActiveClocks(clocks) {
  activeClocks = clocks;
}

function renderClocksDOM() {
  const container = document.querySelector(".clock-container");
  if (!container) return;
  container.innerHTML = "";
  activeClocks.forEach((clock) => {
    const item = document.createElement("div");
    item.className = "clock-item";
    item.innerHTML = `<span class="clock-label">${clock.name}</span><span class="clock-time" id="${clock.id}">--:--</span>`;
    container.appendChild(item);
  });
}

function updateClocks() {
  activeClocks.forEach((clock) => {
    const el = document.getElementById(clock.id);
    if (el) {
      try {
        el.textContent = new Date().toLocaleTimeString("en-GB", {
          timeZone: clock.zone,
        });
      } catch (e) {
        el.textContent = "Invalid TZ";
      }
    }
  });
}

export function initClock() {
  renderClocksDOM();
  updateClocks();
  setInterval(updateClocks, 1000);
}

export function refreshClocks() {
  renderClocksDOM();
  updateClocks();
}
