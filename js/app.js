// app.js — Entry point (ES module)

import { initClock } from './clock.js';
import { initSearch } from './search.js';
import { initDashboard } from './dashboard.js';
import { initSettings, closeSettings } from './settings.js';
import { initCalendarModals } from './calendar.js';

// Register comad widgets only when the Comad APIs are available
async function initWidgets() {
  try {
    // Probe whether the Comad plugin is loaded on the server
    const probe = await fetch('/api/comad/brain/stats');
    if (!probe.ok) return;

    const { registerWidget } = await import('./widgets/registry.js');
    const { createBrainWidget } = await import('./widgets/brain-status.js');
    const { createEarWidget } = await import('./widgets/ear-digest.js');
    registerWidget(createBrainWidget());
    registerWidget(createEarWidget());
  } catch (e) {
    // Comad not available — skip widgets silently
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  await initWidgets();
  initClock();
  initSearch();
  initDashboard();
  initSettings();
  initCalendarModals(closeSettings);
});
