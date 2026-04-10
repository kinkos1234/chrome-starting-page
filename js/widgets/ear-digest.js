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
        const empty = document.createElement('div');
        empty.className = 'ear-empty';
        empty.textContent = 'No recent digest';
        container.appendChild(empty);
        return;
      }

      const listEl = document.createElement('div');
      listEl.className = 'ear-list';
      data.items.slice(0, 5).forEach(item => {
        const a = document.createElement('a');
        a.href = item.url || '#';
        a.target = '_self';
        a.className = 'ear-item';
        a.textContent = item.title;
        listEl.appendChild(a);
      });
      container.appendChild(listEl);

      if (data.date) {
        const dateEl = document.createElement('div');
        dateEl.className = 'ear-date';
        const daysAgo = Math.floor((Date.now() - new Date(data.date).getTime()) / 86400000);
        dateEl.textContent = daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : `${daysAgo}d ago`;
        container.appendChild(dateEl);
      }
    }
  });
}
