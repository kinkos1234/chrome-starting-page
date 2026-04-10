// app.js — Entry point (ES module)

import { initClock } from './clock.js';
import { initSearch } from './search.js';
import { initDashboard } from './dashboard.js';
import { initSettings, closeSettings } from './settings.js';
import { initCalendarModals } from './calendar.js';

// Register comad widgets via dynamic import (failure-safe)
async function initWidgets() {
  try {
    const { registerWidget } = await import('./widgets/registry.js');
    const { createBrainWidget } = await import('./widgets/brain-status.js');
    const { createEarWidget } = await import('./widgets/ear-digest.js');

    registerWidget(createBrainWidget());
    registerWidget(createEarWidget());
  } catch (e) {
    console.warn('Widget system unavailable:', e);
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
