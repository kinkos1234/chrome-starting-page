// widgets/ear-digest.js — Ear daily digest widget

import { Widget } from './base.js';

export function createEarWidget() {
  return new Widget({
    id: 'ear',
    title: 'Ear',
    timeout: 2000,
    refreshInterval: 300000, // refresh every 5min
    loadData: async () => {
      const res = await fetch('/api/comad/ear/digest');
      if (!res.ok) throw new Error('offline');
      const data = await res.json();
      if (data.status === 'offline') throw new Error('offline');
      return data;
    },
    render: (container, data) => {
      if (!data.items || data.items.length === 0) {
        container.innerHTML = '<span style="opacity:0.4;font-size:0.8rem;">No digest today</span>';
        return;
      }

      const items = data.items.slice(0, 3).map(item =>
        `<a href="${item.url || '#'}" target="_self" style="color:rgba(255,255,255,0.7);text-decoration:none;font-size:0.8rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.title}</a>`
      ).join('');

      container.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:2px;">
          ${items}
        </div>
        <div style="margin-top:4px;opacity:0.3;font-size:0.7rem;">${data.date || ''}</div>
      `;
    }
  });
}
