// widgets/registry.js — Widget registration and lifecycle management

const widgets = new Map();

export function registerWidget(widget) {
  widgets.set(widget.id, widget);
}

export function getWidget(id) {
  return widgets.get(id);
}

export function getAllWidgets() {
  return Array.from(widgets.values());
}

/**
 * Render all registered widgets into the bottom section grid.
 * Widgets are placed alongside existing cards (notepads, calendar).
 * Each widget loads independently — one failure doesn't block others.
 */
export async function renderWidgets(bottomSection) {
  const widgetList = getAllWidgets();
  if (widgetList.length === 0) return;

  // Create all widget DOM elements first (instant, placed in existing grid)
  widgetList.forEach(widget => {
    const el = widget.createElement();
    el.classList.add('animate-rise');
    bottomSection.appendChild(el);
  });

  // Load all widgets in parallel (async, non-blocking)
  await Promise.allSettled(
    widgetList.map(widget =>
      widget.load().then(() => widget.startAutoRefresh())
    )
  );
}

export function destroyAllWidgets() {
  widgets.forEach(widget => widget.destroy());
  widgets.clear();
}
