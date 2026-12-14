import { ENV_CONFIG } from '../services/api.js';
import { iconHtml } from './icons.js';

export const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: 'dashboard' },
      { id: 'feedback', label: 'Feedback Management', icon: 'message' },
      { id: 'analytics', label: 'Analytics', icon: 'analytics' },
    ],
  },
  {
    label: 'Academics',
    items: [
      { id: 'courses', label: 'Courses', icon: 'book' },
      { id: 'teachers', label: 'Teachers', icon: 'users' },
      { id: 'submit-feedback', label: 'Submit Feedback', icon: 'send' },
    ],
  },
  {
    label: 'System',
    items: [{ id: 'settings', label: 'Settings', icon: 'settings' }],
  },
];

export function renderSidebar({ activeRoute, onNavigate, isOpen, onClose }) {
  const modeLabel = ENV_CONFIG.useMockData ? 'Mock Mode' : 'API Mode';

  return `
    <div class="sidebar-backdrop ${isOpen ? 'is-open' : ''}" data-sidebar-backdrop></div>
    <aside class="sidebar ${isOpen ? 'is-open' : ''}" aria-label="Main Navigation">
      <div class="sidebar-brand">
        <a href="#overview" class="brand-mark" data-nav-link="overview">
          <span class="brand-icon" aria-hidden="true">${iconHtml('graduationCap', { size: 17 })}</span>
          <span>
            canaryOps
            <span class="brand-sub">Academic Feedback</span>
          </span>
        </a>
        <button
          type="button"
          class="sidebar-close-btn"
          data-sidebar-close
          aria-label="Close navigation menu"
        >
          ${iconHtml('x', { size: 18 })}
        </button>
      </div>

      <nav class="sidebar-nav">
        ${NAV_GROUPS.map(
          (group) => `
          <div>
            <div class="nav-section-label">${group.label}</div>
            <ul class="nav-list">
              ${group.items
                .map(
                  (item) => `
                <li>
                  <button
                    type="button"
                    class="nav-link"
                    data-nav-link="${item.id}"
                    ${activeRoute === item.id ? 'aria-current="page"' : ''}
                  >
                    ${iconHtml(item.icon, { size: 17 })}
                    <span>${item.label}</span>
                  </button>
                </li>
              `
                )
                .join('')}
            </ul>
          </div>
        `
        ).join('')}
      </nav>

      <div class="sidebar-footer">
        <span>v1.0.0</span>
        <span class="env-pill">
          <span class="env-dot" aria-hidden="true"></span>
          ${modeLabel}
        </span>
      </div>
    </aside>
  `;
}

export function bindSidebarEvents(root, { onNavigate, onClose }) {
  root.querySelectorAll('[data-nav-link]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const route = el.dataset.navLink;
      onNavigate(route);
      onClose();
    });
  });

  root.querySelector('[data-sidebar-close]')?.addEventListener('click', onClose);
  root.querySelector('[data-sidebar-backdrop]')?.addEventListener('click', onClose);
}
