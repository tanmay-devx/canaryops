import { escapeHtml } from '../utils/formatters.js';

/**
 * Reusable accessible DataTable renderer with sortable column headers.
 */
export function renderDataTable({
  id,
  caption,
  columns,
  rows,
  sortKey = '',
  sortDir = 'descending',
  compact = false,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
}) {
  if (!rows || rows.length === 0) {
    return `
      <div class="empty-state">
        <h3>${escapeHtml(emptyTitle)}</h3>
        <p>${escapeHtml(emptyDescription)}</p>
      </div>
    `;
  }

  const captionId = `${id}-caption`;

  return `
    <div tabindex="0" role="region" aria-labelledby="${escapeHtml(captionId)}" class="table-wrapper">
      <table id="${escapeHtml(id)}" class="data-table ${compact ? 'is-compact' : ''}">
        <caption id="${escapeHtml(captionId)}" class="visually-hidden">${escapeHtml(caption)}</caption>
        <thead>
          <tr>
            ${columns
              .map((col) => {
                if (!col.sortable) {
                  return `<th scope="col" class="${col.align === 'right' ? 'text-right' : ''}">${escapeHtml(
                    col.label
                  )}</th>`;
                }
                const isSorted = sortKey === col.key;
                const ariaSort = isSorted ? `aria-sort="${sortDir}"` : '';
                return `
                  <th scope="col" ${ariaSort}>
                    <button
                      type="button"
                      class="sort-btn"
                      data-sort-key="${escapeHtml(col.key)}"
                      aria-description="Sortable"
                    >
                      <span>${escapeHtml(col.label)}</span>
                      <span class="sort-indicator" aria-hidden="true"></span>
                    </button>
                  </th>
                `;
              })
              .join('')}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              ${columns
                .map((col) => {
                  const content = col.render ? col.render(row) : escapeHtml(row[col.key] ?? '—');
                  return `<td class="${col.align === 'right' ? 'text-right' : ''}">${content}</td>`;
                })
                .join('')}
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

export function bindTableSort(container, onSort) {
  container.querySelectorAll('[data-sort-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSort(btn.dataset.sortKey);
    });
  });
}
