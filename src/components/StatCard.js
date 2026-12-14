import { escapeHtml } from '../utils/formatters.js';

export function renderStatCard({ label, value, meta, trend = '', trendType = 'neutral', iconHtml = '' }) {
  return `
    <article class="stat-card">
      <div class="stat-top">
        <span class="stat-label">${escapeHtml(label)}</span>
        ${iconHtml ? `<span class="stat-icon" aria-hidden="true">${iconHtml}</span>` : ''}
      </div>
      <div class="stat-value-row">
        <span class="stat-value">${escapeHtml(value)}</span>
        ${trend ? `<span class="stat-trend ${escapeHtml(trendType)}">${escapeHtml(trend)}</span>` : ''}
      </div>
      ${meta ? `<span class="stat-meta">${escapeHtml(meta)}</span>` : ''}
    </article>
  `;
}
