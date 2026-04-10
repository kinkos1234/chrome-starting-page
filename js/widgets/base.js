// widgets/base.js — Lightweight widget base class
//
// Widget lifecycle: register → render skeleton → load data → show content / show error
// Carmack rule: never block main UI. All data loading is async with timeout.
// Amodei rule: widget failure must not affect other widgets or core features.

export class Widget {
  constructor({ id, title, icon, loadData, render, refreshInterval, timeout }) {
    this.id = id;
    this.title = title || id;
    this.icon = icon || null;
    this.loadData = loadData;          // async () => data
    this.renderContent = render;       // (container, data) => void
    this.refreshInterval = refreshInterval || 0;  // ms, 0 = no auto-refresh
    this.timeout = timeout || 2000;    // ms
    this._intervalId = null;
    this._element = null;
    this._status = 'idle'; // idle | loading | loaded | error | offline
    this._failCount = 0;
  }

  createElement() {
    const card = document.createElement('div');
    card.className = 'card-common widget-card card-tall';
    card.id = `widget-${this.id}`;
    card.dataset.widgetId = this.id;

    // Header
    const header = document.createElement('div');
    header.className = 'card-title widget-header';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'widget-title';
    titleSpan.textContent = this.title;

    const status = document.createElement('span');
    status.className = 'widget-status';
    status.dataset.status = 'loading';

    header.appendChild(titleSpan);
    header.appendChild(status);
    card.appendChild(header);

    // Body (content area)
    const body = document.createElement('div');
    body.className = 'widget-body';
    card.appendChild(body);

    this._element = card;
    return card;
  }

  async load() {
    if (!this._element) return;

    const body = this._element.querySelector('.widget-body');
    const status = this._element.querySelector('.widget-status');

    // Show skeleton
    this._status = 'loading';
    status.dataset.status = 'loading';
    body.innerHTML = '<div class="widget-skeleton"><div class="skeleton-line"></div><div class="skeleton-line short"></div><div class="skeleton-line"></div></div>';

    try {
      const data = await this._withTimeout(this.loadData(), this.timeout);
      this._status = 'loaded';
      this._failCount = 0;
      status.dataset.status = 'online';
      body.innerHTML = '';
      this.renderContent(body, data);
    } catch (err) {
      if (err.message === 'timeout' || err.message === 'offline') {
        this._status = 'offline';
        this._failCount++;
        status.dataset.status = 'offline';
        body.innerHTML = '<div class="widget-offline">Offline</div>';
      } else {
        this._status = 'error';
        this._failCount++;
        status.dataset.status = 'error';
        body.innerHTML = '<div class="widget-error">Load failed</div>';
        console.error(`Widget [${this.id}] error:`, err);
      }
    }
  }

  startAutoRefresh() {
    if (this.refreshInterval <= 0) return;
    const scheduleNext = () => {
      const backoff = Math.min(this.refreshInterval * Math.pow(2, this._failCount), 300000); // max 5min
      this._intervalId = setTimeout(() => {
        this.load().then(() => scheduleNext());
      }, backoff);
    };
    scheduleNext();
  }

  destroy() {
    if (this._intervalId) {
      clearTimeout(this._intervalId);
      this._intervalId = null;
    }
    if (this._element && this._element.parentNode) {
      this._element.parentNode.removeChild(this._element);
    }
    this._element = null;
  }

  _withTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), ms);
      promise
        .then(val => { clearTimeout(timer); resolve(val); })
        .catch(err => { clearTimeout(timer); reject(err); });
    });
  }
}
