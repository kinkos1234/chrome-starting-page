// widgets/brain-status.js — Brain knowledge graph status widget

import { Widget } from './base.js';

export function createBrainWidget() {
  return new Widget({
    id: 'brain',
    title: 'Brain',
    timeout: 2000,
    refreshInterval: 60000, // refresh every 60s
    loadData: async () => {
      const res = await fetch('/api/comad/brain/stats');
      if (!res.ok) throw new Error('offline');
      const data = await res.json();
      if (data.status === 'offline') throw new Error('offline');
      return data;
    },
    render: (container, data) => {
      const nodes = (data.nodes || 0).toLocaleString();
      const rels = (data.relationships || 0).toLocaleString();
      const recent = data.recent || [];

      const statsEl = document.createElement('div');
      statsEl.className = 'brain-stats';
      statsEl.textContent = `${nodes} nodes · ${rels} rels`;
      container.appendChild(statsEl);

      if (recent.length > 0) {
        const listEl = document.createElement('div');
        listEl.className = 'brain-recent-list';
        recent.slice(0, 5).forEach(r => {
          const item = document.createElement('div');
          item.className = 'brain-recent-item';
          item.textContent = (r && r.name) ? r.name : r;
          listEl.appendChild(item);
        });
        container.appendChild(listEl);
      }
    }
  });
}
