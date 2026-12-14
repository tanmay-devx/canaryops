import './styles/variables.css';
import './styles/global.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/responsive.css';

import { bindHeaderEvents, renderHeader } from './components/Header.js';
import { bindSidebarEvents, renderSidebar } from './components/Sidebar.js';
import { showToast } from './components/Toast.js';
import { renderAnalyticsPage } from './pages/analytics.js';
import { renderCoursesPage } from './pages/courses.js';
import { renderDashboardPage } from './pages/dashboard.js';
import { renderFeedbackPage } from './pages/feedback.js';
import { renderSettingsPage } from './pages/settings.js';
import { renderSubmitFeedbackPage } from './pages/submit-feedback.js';
import { renderTeachersPage } from './pages/teachers.js';
import { validateEnvironment } from './services/api.js';
import { enrichFeedback, feedbackService } from './services/feedback.service.js';

const ROUTES = {
  overview: { title: 'Overview', breadcrumb: 'Overview', render: renderDashboardPage },
  feedback: { title: 'Feedback Management', breadcrumb: 'Feedback', render: renderFeedbackPage },
  analytics: { title: 'Analytics', breadcrumb: 'Analytics', render: renderAnalyticsPage },
  courses: { title: 'Courses', breadcrumb: 'Courses', render: renderCoursesPage },
  teachers: { title: 'Teachers', breadcrumb: 'Teachers', render: renderTeachersPage },
  'submit-feedback': {
    title: 'Submit Feedback',
    breadcrumb: 'Submit Feedback',
    render: renderSubmitFeedbackPage,
  },
  settings: { title: 'Settings', breadcrumb: 'Settings', render: renderSettingsPage },
};

const appRoot = document.getElementById('app');

let currentRoute = getRouteFromHash();
let drawerOpen = false;
let appState = null;
let cleanupPage = null;

function getRouteFromHash() {
  const hash = window.location.hash.replace(/^#/, '').trim();
  return ROUTES[hash] ? hash : 'overview';
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
}

function navigate(route) {
  if (!ROUTES[route]) route = 'overview';
  if (currentRoute !== route) {
    currentRoute = route;
    window.location.hash = route;
  } else {
    renderApp();
  }
}

async function loadAndRender() {
  try {
    appState = await feedbackService.getSnapshot();
    applyTheme(appState.settings?.preferences?.theme);
    renderApp();
  } catch (err) {
    appRoot.innerHTML = `
      <div class="empty-state" style="margin-top:4rem;">
        <h3>Unable to load canaryOps</h3>
        <p>${err.message}</p>
      </div>
    `;
  }
}

function renderApp() {
  if (!appState) return;
  if (typeof cleanupPage === 'function') {
    cleanupPage();
    cleanupPage = null;
  }

  const routeMeta = ROUTES[currentRoute] || ROUTES.overview;
  const enriched = enrichFeedback(appState.feedback, appState.courses, appState.teachers);
  const alerts = appState.settings?.notifications?.flaggedAlerts
    ? enriched.filter((f) => f.status === 'Flagged' || f.status === 'Pending')
    : [];

  appRoot.innerHTML = `
    <div class="app-shell">
      ${renderSidebar({
        activeRoute: currentRoute,
        isOpen: drawerOpen,
      })}
      <div class="main-wrapper">
        ${renderHeader({
          pageTitle: routeMeta.title,
          breadcrumb: routeMeta.breadcrumb,
          settings: appState.settings,
          alerts,
        })}
        <main id="page-content" class="main-content" tabindex="-1"></main>
      </div>
    </div>
  `;

  bindSidebarEvents(appRoot, {
    onNavigate: navigate,
    onClose: () => {
      drawerOpen = false;
      appRoot.querySelector('.sidebar')?.classList.remove('is-open');
      appRoot.querySelector('.sidebar-backdrop')?.classList.remove('is-open');
    },
  });

  bindHeaderEvents(appRoot, {
    onOpenDrawer: () => {
      drawerOpen = true;
      appRoot.querySelector('.sidebar')?.classList.add('is-open');
      appRoot.querySelector('.sidebar-backdrop')?.classList.add('is-open');
    },
    onNavigate: navigate,
  });

  const pageContainer = appRoot.querySelector('#page-content');
  const maybeCleanup = routeMeta.render(pageContainer, {
    state: appState,
    navigate,
    refresh: loadAndRender,
  });

  if (typeof maybeCleanup === 'function') {
    cleanupPage = maybeCleanup;
  }
}

window.addEventListener('hashchange', () => {
  const next = getRouteFromHash();
  if (next !== currentRoute) {
    currentRoute = next;
    drawerOpen = false;
    renderApp();
  }
});

// Startup environment validation & boot
try {
  const envResult = validateEnvironment();
  envResult.warnings.forEach((w) => {
    showToast({ title: 'Configuration Notice', message: w, variant: 'warning' });
  });
  loadAndRender();
} catch (err) {
  appRoot.innerHTML = `
    <div class="empty-state" style="margin-top:4rem;">
      <h3>Environment Configuration Error</h3>
      <p>${err.message}</p>
    </div>
  `;
}
