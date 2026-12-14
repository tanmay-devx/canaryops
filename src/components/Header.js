import { escapeHtml, formatDate, getInitials } from '../utils/formatters.js';
import { iconHtml } from './icons.js';

export function renderHeader({ pageTitle, breadcrumb, settings, alerts = [] }) {
  const profile = settings?.profile || {
    name: 'Dr. Maya Patel',
    role: 'Academic Affairs Administrator',
  };

  return `
    <header class="topbar">
      <div class="topbar-left">
        <button
          type="button"
          class="menu-toggle-btn"
          data-menu-toggle
          aria-label="Open navigation menu"
          aria-expanded="false"
        >
          ${iconHtml('menu', { size: 18 })}
        </button>
        <div class="topbar-title-group">
          <nav class="breadcrumbs" aria-label="Breadcrumb">
            <span>canaryOps</span>
            ${iconHtml('chevronRight', { size: 12 })}
            <span>${escapeHtml(breadcrumb || pageTitle)}</span>
          </nav>
          <h1 class="page-heading">${escapeHtml(pageTitle)}</h1>
        </div>
      </div>

      <div class="topbar-actions">
        <button
          type="button"
          class="icon-btn"
          popovertarget="cv-notif-popover"
          aria-label="Notifications (${alerts.length} items)"
        >
          ${iconHtml('bell', { size: 17 })}
          ${alerts.length > 0 ? '<span class="notif-badge" aria-hidden="true"></span>' : ''}
        </button>

        <div id="cv-notif-popover" popover class="header-popover" role="region" aria-label="Recent alerts">
          <div class="popover-head">
            <span>Attention Required</span>
            <span class="badge badge-neutral">${alerts.length}</span>
          </div>
          <ul class="popover-list">
            ${
              alerts.length === 0
                ? '<li class="popover-item muted">All feedback items have been reviewed.</li>'
                : alerts
                    .slice(0, 5)
                    .map(
                      (a) => `
                  <li class="popover-item">
                    <strong>${escapeHtml(a.courseCode)} · ${escapeHtml(a.status)}</strong>
                    <span class="muted">${escapeHtml(a.studentId)} · ${formatDate(a.submittedAt)}</span>
                  </li>
                `
                    )
                    .join('')
            }
          </ul>
        </div>

        <button
          type="button"
          class="profile-trigger"
          popovertarget="cv-profile-popover"
          aria-label="Admin profile menu"
        >
          <span class="avatar" aria-hidden="true">${escapeHtml(getInitials(profile.name))}</span>
          <span class="profile-meta">
            <span class="profile-name">${escapeHtml(profile.name)}</span>
            <span class="profile-role">${escapeHtml(profile.role)}</span>
          </span>
        </button>

        <div id="cv-profile-popover" popover class="header-popover header-popover-sm" role="region" aria-label="Profile options">
          <div class="popover-head">
            <span>${escapeHtml(profile.name)}</span>
          </div>
          <div class="popover-list">
            <button type="button" class="popover-menu-btn" data-header-nav="submit-feedback">
              ${iconHtml('send', { size: 15 })}
              <span>Submit Feedback</span>
            </button>
            <button type="button" class="popover-menu-btn" data-header-nav="settings">
              ${iconHtml('settings', { size: 15 })}
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  `;
}

export function bindHeaderEvents(root, { onOpenDrawer, onNavigate }) {
  root.querySelector('[data-menu-toggle]')?.addEventListener('click', onOpenDrawer);
  root.querySelectorAll('[data-header-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pop = document.getElementById('cv-profile-popover');
      if (pop?.hidePopover) {
        try {
          pop.hidePopover();
        } catch {
          // Ignore if already closed
        }
      }
      onNavigate(btn.dataset.headerNav);
    });
  });
}
