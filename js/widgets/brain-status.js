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

      let recentHtml = '';
      if (recent.length > 0) {
        const items = recent.slice(0, 3).map(r =>
          `<span style="opacity:0.6;font-size:0.75rem;">${r}</span>`
        ).join(' · ');
        recentHtml = `<div style="margin-top:4px;">${items}</div>`;
      }

      container.innerHTML = `
        <div style="display:flex;gap:16px;align-items:baseline;">
          <span style="color:rgba(45,212,191,0.9);font-weight:600;font-size:0.9rem;">${nodes}</span>
          <span style="opacity:0.4;font-size:0.75rem;">nodes</span>
          <span style="color:rgba(45,212,191,0.7);font-weight:600;font-size:0.9rem;">${rels}</span>
          <span style="opacity:0.4;font-size:0.75rem;">rels</span>
        </div>
        ${recentHtml}
      `;
    }
  });
}
