// widgets/projects.js — Project list widget (SoT: Claude memory project_*.md)

import { Widget } from './base.js';

const STATUS_META = {
  live:    { label: 'LIVE',  cls: 'proj-dot-live' },
  active:  { label: '진행',  cls: 'proj-dot-active' },
  ongoing: { label: '상시',  cls: 'proj-dot-ongoing' },
  paused:  { label: '대기',  cls: 'proj-dot-paused' },
  done:    { label: '종료',  cls: 'proj-dot-done' },
  unknown: { label: '?',     cls: 'proj-dot-done' }
};

export function createProjectsWidget() {
  return new Widget({
    id: 'projects',
    title: 'Projects',
    timeout: 2000,
    refreshInterval: 600000, // 10min — memory changes are session-driven, slow
    loadData: async () => {
      const res = await fetch('/api/comad/projects');
      if (!res.ok) throw new Error('offline');
      const data = await res.json();
      if (data.status === 'offline' || !data.projects) throw new Error('offline');
      return data;
    },
    render: (container, data) => {
      if (data.projects.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ear-empty';
        empty.textContent = 'No projects';
        container.appendChild(empty);
        return;
      }

      const listEl = document.createElement('div');
      listEl.className = 'proj-list';

      data.projects.forEach(p => {
        const meta = STATUS_META[p.status] || STATUS_META.unknown;
        const row = document.createElement(p.url ? 'a' : 'div');
        row.className = 'proj-item';
        if (p.url) { row.href = p.url; row.target = '_blank'; row.rel = 'noopener'; }
        row.title = p.description;

        const dot = document.createElement('span');
        dot.className = 'proj-dot ' + meta.cls;

        const name = document.createElement('span');
        name.className = 'proj-name';
        name.textContent = p.id.replace(/_/g, '-');

        const badge = document.createElement('span');
        badge.className = 'proj-badge';
        badge.textContent = meta.label;

        row.append(dot, name, badge);
        listEl.appendChild(row);
      });
      container.appendChild(listEl);

      const counts = data.projects.reduce((acc, p) => ((acc[p.status] = (acc[p.status] || 0) + 1), acc), {});
      const summary = document.createElement('div');
      summary.className = 'proj-summary';
      summary.textContent = ['live', 'active', 'ongoing', 'paused', 'done']
        .filter(s => counts[s])
        .map(s => `${STATUS_META[s].label} ${counts[s]}`)
        .join(' · ');
      container.appendChild(summary);
    }
  });
}
