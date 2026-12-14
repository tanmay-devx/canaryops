import { escapeHtml } from '../utils/formatters.js';

/**
 * Native <dialog>-based modal with light-dismiss (closedby="any" + Safari fallback).
 */
export function openModal({ title, bodyHtml, footerHtml = '', onMount, onClose }) {
  const existing = document.getElementById('cv-active-modal');
  if (existing) existing.remove();

  const dialog = document.createElement('dialog');
  dialog.id = 'cv-active-modal';
  dialog.className = 'cv-modal';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'cv-modal-title');

  dialog.innerHTML = `
    <div class="modal-header">
      <h2 id="cv-modal-title" class="modal-title">${escapeHtml(title)}</h2>
      <button type="button" class="btn btn-ghost btn-icon" data-modal-close aria-label="Close modal">✕</button>
    </div>
    <div class="modal-body">${bodyHtml}</div>
    ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
  `;

  document.body.appendChild(dialog);

  const close = () => {
    if (dialog.open) dialog.close();
  };

  dialog.querySelectorAll('[data-modal-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });

  // Fallback for browsers without <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) close();
    });
  }

  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    if (onClose) onClose();
    dialog.remove();
  });

  dialog.showModal();
  if (onMount) onMount(dialog, close);
  return { dialog, close };
}

export function openConfirmModal({
  title = 'Confirm Action',
  message,
  confirmLabel = 'Delete',
  confirmVariant = 'danger',
  onConfirm,
}) {
  return openModal({
    title,
    bodyHtml: `<p style="margin:0;color:var(--text-secondary)">${escapeHtml(message)}</p>`,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-modal-close autofocus>Cancel</button>
      <button type="button" class="btn btn-${confirmVariant}" id="cv-confirm-btn">${escapeHtml(confirmLabel)}</button>
    `,
    onMount: (dialog, close) => {
      const btn = dialog.querySelector('#cv-confirm-btn');
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          await onConfirm();
          close();
        } finally {
          btn.disabled = false;
        }
      });
    },
  });
}
