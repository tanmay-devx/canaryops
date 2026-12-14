import { escapeHtml } from '../utils/formatters.js';

let toastContainer = null;

function ensureContainer() {
  if (toastContainer && document.body.contains(toastContainer)) {
    return toastContainer;
  }
  toastContainer = document.createElement('div');
  toastContainer.className = 'toast-region';
  toastContainer.setAttribute('role', 'region');
  toastContainer.setAttribute('aria-label', 'Notifications');
  toastContainer.setAttribute('aria-live', 'polite');
  document.body.appendChild(toastContainer);
  return toastContainer;
}

export function showToast({ title, message = '', variant = 'info', duration = 4000 }) {
  const container = ensureContainer();
  const toast = document.createElement('div');
  toast.className = `toast toast-${variant}`;

  toast.innerHTML = `
    <div class="toast-content">
      <span class="toast-title">${escapeHtml(title)}</span>
      ${message ? `<span>${escapeHtml(message)}</span>` : ''}
    </div>
    <button type="button" class="toast-close" aria-label="Dismiss notification">✕</button>
  `;

  const closeBtn = toast.querySelector('.toast-close');
  let timerId = null;

  const dismiss = () => {
    if (timerId) window.clearTimeout(timerId);
    toast.remove();
  };

  closeBtn.addEventListener('click', dismiss);

  if (duration > 0) {
    timerId = window.setTimeout(dismiss, duration);
    toast.addEventListener('focusin', () => {
      if (timerId) window.clearTimeout(timerId);
    });
    toast.addEventListener('focusout', () => {
      timerId = window.setTimeout(dismiss, 2500);
    });
  }

  container.appendChild(toast);
  return { dismiss };
}
