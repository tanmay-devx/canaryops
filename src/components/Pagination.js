export function renderPagination({ totalItems, currentPage, pageSize, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const wrapper = document.createElement('div');
  wrapper.className = 'pagination-bar';

  const summary = document.createElement('span');
  summary.textContent =
    totalItems === 0
      ? 'Showing 0 results'
      : `Showing ${start}–${end} of ${totalItems} results`;

  const controls = document.createElement('div');
  controls.className = 'pagination-controls';

  const makeBtn = (label, page, disabled = false, active = false) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'page-btn';
    btn.textContent = label;
    btn.disabled = disabled;
    if (active) btn.setAttribute('aria-current', 'page');
    btn.addEventListener('click', () => onPageChange(page));
    return btn;
  };

  controls.appendChild(makeBtn('Prev', safePage - 1, safePage <= 1));

  for (let p = 1; p <= totalPages; p += 1) {
    if (totalPages > 7 && p !== 1 && p !== totalPages && Math.abs(p - safePage) > 1) {
      if (p === 2 || p === totalPages - 1) {
        const dots = document.createElement('span');
        dots.className = 'muted';
        dots.style.padding = '0 0.25rem';
        dots.textContent = '…';
        controls.appendChild(dots);
      }
      continue;
    }
    controls.appendChild(makeBtn(String(p), p, false, p === safePage));
  }

  controls.appendChild(makeBtn('Next', safePage + 1, safePage >= totalPages));

  wrapper.appendChild(summary);
  wrapper.appendChild(controls);
  return wrapper;
}
