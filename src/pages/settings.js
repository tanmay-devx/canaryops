import { openConfirmModal } from '../components/Modal.js';
import { showToast } from '../components/Toast.js';
import { iconHtml } from '../components/icons.js';
import { ENV_CONFIG } from '../services/api.js';
import { feedbackService } from '../services/feedback.service.js';
import { escapeHtml } from '../utils/formatters.js';
import { validateProfilePayload } from '../utils/validators.js';

export function renderSettingsPage(container, { state, refresh }) {
  const settings = state.settings;

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Configure administrator profile, interface preferences, notifications, and local demo state.</p>
      </div>
    </div>

    <div class="settings-grid">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Admin Profile</h2>
            <p class="card-description">Displayed in the top navigation bar</p>
          </div>
        </div>
        <form id="set-profile-form" class="card-body" novalidate>
          <div class="form-grid">
            <div class="form-field full">
              <label class="form-label" for="set-name">Full Name <span class="required-mark">*</span></label>
              <input id="set-name" name="name" class="input" value="${escapeHtml(settings.profile.name)}" required />
              <span class="field-error" data-error-for="name"></span>
            </div>
            <div class="form-field full">
              <label class="form-label" for="set-role">Title / Role</label>
              <input id="set-role" name="role" class="input" value="${escapeHtml(settings.profile.role)}" />
            </div>
            <div class="form-field full">
              <label class="form-label" for="set-email">University Email <span class="required-mark">*</span></label>
              <input id="set-email" name="email" type="email" class="input" value="${escapeHtml(settings.profile.email)}" required />
              <span class="field-error" data-error-for="email"></span>
            </div>
            <div class="form-field full">
              <label class="form-label" for="set-dept">Department</label>
              <input id="set-dept" name="department" class="input" value="${escapeHtml(settings.profile.department)}" />
            </div>
          </div>
          <div style="margin-top:1rem;display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">Save Profile</button>
          </div>
        </form>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Application & Theme Preferences</h2>
            <p class="card-description">Customize table density, pagination, and appearance</p>
          </div>
        </div>
        <div class="card-body">
          <div class="form-grid" style="margin-bottom:1rem;">
            <div class="form-field">
              <label class="form-label" for="set-theme">Interface Theme</label>
              <select id="set-theme" class="select">
                <option value="light" ${settings.preferences.theme === 'light' ? 'selected' : ''}>Light (Default)</option>
                <option value="dark" ${settings.preferences.theme === 'dark' ? 'selected' : ''}>Dark</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="set-page-size">Default Table Page Size</label>
              <select id="set-page-size" class="select">
                <option value="5" ${Number(settings.preferences.defaultPageSize) === 5 ? 'selected' : ''}>5 rows</option>
                <option value="8" ${Number(settings.preferences.defaultPageSize) === 8 ? 'selected' : ''}>8 rows</option>
                <option value="12" ${Number(settings.preferences.defaultPageSize) === 12 ? 'selected' : ''}>12 rows</option>
                <option value="20" ${Number(settings.preferences.defaultPageSize) === 20 ? 'selected' : ''}>20 rows</option>
              </select>
            </div>
          </div>

          <div class="toggle-row">
            <div>
              <strong>Compact Table Rows</strong>
              <div class="field-hint">Reduce vertical row padding across data tables</div>
            </div>
            <input type="checkbox" id="set-compact" class="toggle-input" ${settings.preferences.compactTables ? 'checked' : ''} />
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Notification Preferences</h2>
            <p class="card-description">Control local alert triggers and digest preferences</p>
          </div>
        </div>
        <div class="card-body">
          <div class="toggle-row">
            <div>
              <strong>Flagged Feedback Alerts</strong>
              <div class="field-hint">Highlight low-rating (1–2 star) submissions in header alerts</div>
            </div>
            <input type="checkbox" id="set-notif-flagged" class="toggle-input" ${settings.notifications.flaggedAlerts ? 'checked' : ''} />
          </div>
          <div class="toggle-row">
            <div>
              <strong>Daily Email Digest</strong>
              <div class="field-hint">Receive a daily summary of new student submissions</div>
            </div>
            <input type="checkbox" id="set-notif-digest" class="toggle-input" ${settings.notifications.emailDigest ? 'checked' : ''} />
          </div>
          <div class="toggle-row">
            <div>
              <strong>Weekly Department Summary</strong>
              <div class="field-hint">Compiled course & faculty rating report every Monday</div>
            </div>
            <input type="checkbox" id="set-notif-weekly" class="toggle-input" ${settings.notifications.weeklySummary ? 'checked' : ''} />
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Environment & Demo Data</h2>
            <p class="card-description">Local development configuration and storage reset</p>
          </div>
        </div>
        <div class="card-body">
          <div class="detail-grid">
            <div>
              <span class="detail-item-label">Data Mode</span>
              <span class="detail-item-value">${ENV_CONFIG.useMockData ? 'Local Mock Data' : 'REST API'}</span>
            </div>
            <div>
              <span class="detail-item-label">API Base URL</span>
              <span class="detail-item-value mono">${escapeHtml(ENV_CONFIG.apiBaseUrl)}</span>
            </div>
          </div>
          <p class="field-hint" style="margin-bottom:1rem;">
            Changes you make (new feedback, edits, added courses) are saved in your browser's localStorage. Resetting restores the original 32 feedback records, 8 courses, and 10 teachers.
          </p>
          <button type="button" class="btn btn-danger" id="set-reset-demo-btn">
            ${iconHtml('reset', { size: 15 })}
            <span>Reset Demo Data</span>
          </button>
        </div>
      </section>
    </div>
  `;

  const profileForm = container.querySelector('#set-profile-form');
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(profileForm);
    const nextProfile = {
      name: fd.get('name').trim(),
      role: fd.get('role').trim() || 'Administrator',
      email: fd.get('email').trim(),
      department: fd.get('department').trim() || 'Academic Affairs',
    };

    profileForm.querySelectorAll('[data-error-for]').forEach((el) => {
      el.textContent = '';
    });

    const { valid, errors } = validateProfilePayload(nextProfile);
    if (!valid) {
      Object.entries(errors).forEach(([k, v]) => {
        const errEl = profileForm.querySelector(`[data-error-for="${k}"]`);
        if (errEl) errEl.textContent = v;
      });
      return;
    }

    await feedbackService.saveSettings({ ...settings, profile: nextProfile });
    showToast({ title: 'Profile updated', message: 'Administrator profile saved.', variant: 'success' });
    await refresh();
  });

  const savePrefs = async (patch) => {
    const next = {
      ...settings,
      preferences: { ...settings.preferences, ...patch },
    };
    await feedbackService.saveSettings(next);
    showToast({ title: 'Preferences saved', variant: 'success', duration: 2200 });
    await refresh();
  };

  container.querySelector('#set-theme').addEventListener('change', (e) => {
    savePrefs({ theme: e.target.value });
  });

  container.querySelector('#set-page-size').addEventListener('change', (e) => {
    savePrefs({ defaultPageSize: Number(e.target.value) });
  });

  container.querySelector('#set-compact').addEventListener('change', (e) => {
    savePrefs({ compactTables: e.target.checked });
  });

  const saveNotifs = async (patch) => {
    const next = {
      ...settings,
      notifications: { ...settings.notifications, ...patch },
    };
    await feedbackService.saveSettings(next);
    showToast({ title: 'Notification settings updated', variant: 'success', duration: 2200 });
    await refresh();
  };

  container.querySelector('#set-notif-flagged').addEventListener('change', (e) => {
    saveNotifs({ flaggedAlerts: e.target.checked });
  });
  container.querySelector('#set-notif-digest').addEventListener('change', (e) => {
    saveNotifs({ emailDigest: e.target.checked });
  });
  container.querySelector('#set-notif-weekly').addEventListener('change', (e) => {
    saveNotifs({ weeklySummary: e.target.checked });
  });

  container.querySelector('#set-reset-demo-btn').addEventListener('click', () => {
    openConfirmModal({
      title: 'Reset Demo Data',
      message: 'Restore all feedback, courses, teachers, and settings to the default demo dataset?',
      confirmLabel: 'Reset Data',
      confirmVariant: 'danger',
      onConfirm: async () => {
        await feedbackService.resetDemoData();
        showToast({
          title: 'Demo data restored',
          message: 'All records have been reset to defaults.',
          variant: 'success',
        });
        await refresh();
      },
    });
  });
}
