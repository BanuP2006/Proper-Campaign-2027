(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'proper-campaign-2027-theme';

  const state = {
    currentUser: null,
    settings: null,
    events: [],
    users: [],
    statusTimer: null,
  };

  const els = {
    adminSiteSubtitle: document.getElementById('admin-site-subtitle'),
    adminAccountPill: document.getElementById('admin-account-pill'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIcon: document.getElementById('theme-icon'),
    themeLabel: document.getElementById('theme-label'),
    logoutBtn: document.getElementById('logout-btn'),
    statusBanner: document.getElementById('status-banner'),
    tabButtons: document.querySelectorAll('.admin-tab-btn'),
    tabPanels: {
      settings: document.getElementById('tab-settings'),
      events: document.getElementById('tab-events'),
      users: document.getElementById('tab-users'),
    },
    settingsForm: document.getElementById('site-settings-form'),
    setSiteTitle: document.getElementById('set-site-title'),
    setModuleSubtitle: document.getElementById('set-module-subtitle'),
    setStartDate: document.getElementById('set-start-date'),
    setEndDate: document.getElementById('set-end-date'),
    setDayStart: document.getElementById('set-day-start'),
    setDayEnd: document.getElementById('set-day-end'),
    setOspeDate: document.getElementById('set-ospe-date'),
    setFooterSource: document.getElementById('set-footer-source'),
    eventFormHeading: document.getElementById('event-form-heading'),
    eventForm: document.getElementById('event-form'),
    evId: document.getElementById('ev-id'),
    evDate: document.getElementById('ev-date'),
    evType: document.getElementById('ev-type'),
    evStart: document.getElementById('ev-start'),
    evEnd: document.getElementById('ev-end'),
    evSubject: document.getElementById('ev-subject'),
    evVenue: document.getElementById('ev-venue'),
    evTitle: document.getElementById('ev-title'),
    evCancelBtn: document.getElementById('ev-cancel-btn'),
    eventsCount: document.getElementById('events-count'),
    eventsFilterInput: document.getElementById('events-filter-input'),
    eventsTbody: document.getElementById('events-tbody'),
    preapproveForm: document.getElementById('preapprove-form'),
    preapproveEmail: document.getElementById('preapprove-email'),
    preapproveName: document.getElementById('preapprove-name'),
    usersTbody: document.getElementById('users-tbody'),
  };

  const SUN_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  const MOON_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  function applyTheme(theme, persist = false) {
    document.documentElement.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    els.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    els.themeIcon.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    els.themeLabel.textContent = isDark ? 'Light' : 'Dark';
    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // ignore
      }
    }
  }

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function showStatus(msg) {
    if (state.statusTimer) clearTimeout(state.statusTimer);
    els.statusBanner.textContent = msg;
    els.statusBanner.hidden = false;
    state.statusTimer = setTimeout(() => {
      els.statusBanner.hidden = true;
    }, 4000);
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Session expired.');
    }
    if (res.status === 403) {
      window.location.href = '/';
      throw new Error('Admin access revoked.');
    }
    if (!res.ok) {
      throw new Error(data.error || 'Request failed.');
    }
    return data;
  }

  function switchTab(tabName) {
    els.tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    Object.entries(els.tabPanels).forEach(([key, panel]) => {
      panel.hidden = key !== tabName;
    });
  }

  function populateSettingsForm() {
    const s = state.settings;
    if (!s) return;
    els.adminSiteSubtitle.textContent = s.site_title;
    els.setSiteTitle.value = s.site_title || '';
    els.setModuleSubtitle.value = s.module_subtitle || '';
    els.setStartDate.value = s.start_date || '';
    els.setEndDate.value = s.end_date || '';
    els.setDayStart.value = s.day_start || '';
    els.setDayEnd.value = s.day_end || '';
    els.setOspeDate.value = s.ospe_revision_date || '';
    els.setFooterSource.value = s.footer_source || '';
  }

  function resetEventForm() {
    els.evId.value = '';
    els.evDate.value = '';
    els.evType.value = 'LECTURE';
    els.evStart.value = '';
    els.evEnd.value = '';
    els.evSubject.value = '';
    els.evVenue.value = '';
    els.evTitle.value = '';
    els.eventFormHeading.textContent = 'Add Official Session';
    els.evCancelBtn.hidden = true;
  }

  function renderEventsTable() {
    const query = (els.eventsFilterInput.value || '').trim().toLowerCase();
    const filtered = state.events.filter(
      (ev) => !query || ev.date.includes(query) || ev.title.toLowerCase().includes(query) || ev.type.toLowerCase().includes(query)
    );
    els.eventsCount.textContent = String(filtered.length);

    const frag = document.createDocumentFragment();
    filtered.forEach((ev) => {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.className = 'tabular-nums';
      tdDate.textContent = ev.date;

      const tdTime = document.createElement('td');
      tdTime.className = 'tabular-nums';
      tdTime.textContent = ev.start && ev.end ? `${ev.start}\u2013${ev.end}` : 'All day';

      const tdType = document.createElement('td');
      tdType.textContent = ev.type;

      const tdTitle = document.createElement('td');
      tdTitle.textContent = ev.title;

      const tdVenue = document.createElement('td');
      tdVenue.textContent = ev.venue || '\u2014';

      const tdActions = document.createElement('td');
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'admin-inline-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-ghost';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => {
        els.evId.value = ev.id;
        els.evDate.value = ev.date;
        els.evType.value = ev.type;
        els.evStart.value = ev.start || '';
        els.evEnd.value = ev.end || '';
        els.evSubject.value = ev.subject || '';
        els.evVenue.value = ev.venue || '';
        els.evTitle.value = ev.title;
        els.eventFormHeading.textContent = `Edit Session (${ev.date})`;
        els.evCancelBtn.hidden = false;
        els.evTitle.focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger-ghost';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        try {
          await apiFetch(`/api/admin/events/${encodeURIComponent(ev.id)}`, { method: 'DELETE' });
          state.events = state.events.filter((item) => item.id !== ev.id);
          renderEventsTable();
          showStatus(`Deleted "${ev.title}".`);
        } catch (err) {
          showStatus(err.message);
        }
      });

      actionsWrap.append(editBtn, delBtn);
      tdActions.appendChild(actionsWrap);
      tr.append(tdDate, tdTime, tdType, tdTitle, tdVenue, tdActions);
      frag.appendChild(tr);
    });

    els.eventsTbody.replaceChildren(frag);
  }

  function renderUsersTable() {
    const frag = document.createDocumentFragment();
    state.users.forEach((u) => {
      const tr = document.createElement('tr');

      const tdEmail = document.createElement('td');
      tdEmail.textContent = u.email;

      const tdName = document.createElement('td');
      tdName.textContent = u.name || '(Pending first sign-in)';

      const tdProvider = document.createElement('td');
      tdProvider.textContent = u.provider;

      const tdRole = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `role-badge ${u.role === 'admin' ? 'is-admin' : 'is-user'}`;
      badge.textContent = u.isSuperAdmin ? 'Super Admin' : u.role === 'admin' ? 'Admin' : 'User';
      tdRole.appendChild(badge);

      const tdAction = document.createElement('td');
      const isSelf = state.currentUser && u.id === state.currentUser.id;
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = u.role === 'admin' ? 'btn btn-danger-ghost' : 'btn btn-primary';
      toggleBtn.textContent = u.role === 'admin' ? 'Revoke Admin' : 'Make Admin';

      if (u.isSuperAdmin || (isSelf && u.role === 'admin')) {
        toggleBtn.disabled = true;
        toggleBtn.title = u.isSuperAdmin
          ? 'Super Admin (protected by SUPER_ADMIN_EMAILS)'
          : 'You cannot revoke your own admin access';
      } else {
        toggleBtn.addEventListener('click', async () => {
          const nextRole = u.role === 'admin' ? 'user' : 'admin';
          try {
            const res = await apiFetch(`/api/admin/users/${u.id}/role`, {
              method: 'PATCH',
              body: JSON.stringify({ role: nextRole }),
            });
            const idx = state.users.findIndex((x) => x.id === u.id);
            if (idx >= 0) state.users[idx] = res.user;
            renderUsersTable();
            showStatus(`Updated ${u.email} to ${nextRole}.`);
          } catch (err) {
            showStatus(err.message);
          }
        });
      }

      tdAction.appendChild(toggleBtn);
      tr.append(tdEmail, tdName, tdProvider, tdRole, tdAction);
      frag.appendChild(tr);
    });
    els.usersTbody.replaceChildren(frag);
  }

  function bindEvents() {
    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    });

    els.logoutBtn.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    });

    els.settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({
            site_title: els.setSiteTitle.value,
            module_subtitle: els.setModuleSubtitle.value,
            start_date: els.setStartDate.value,
            end_date: els.setEndDate.value,
            day_start: els.setDayStart.value,
            day_end: els.setDayEnd.value,
            ospe_revision_date: els.setOspeDate.value,
            footer_source: els.setFooterSource.value,
          }),
        });
        state.settings = res.settings;
        populateSettingsForm();
        showStatus('Site details saved to database.');
      } catch (err) {
        showStatus(err.message);
      }
    });

    els.eventForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = els.evId.value.trim();
      const payload = {
        date: els.evDate.value,
        type: els.evType.value,
        start: els.evStart.value.trim() || null,
        end: els.evEnd.value.trim() || null,
        subject: els.evSubject.value || null,
        venue: els.evVenue.value.trim(),
        title: els.evTitle.value.trim(),
        wholeBatch: true,
      };
      try {
        if (id) {
          const res = await apiFetch(`/api/admin/events/${encodeURIComponent(id)}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          const idx = state.events.findIndex((x) => x.id === id);
          if (idx >= 0) state.events[idx] = res.event;
          showStatus('Session updated.');
        } else {
          const res = await apiFetch('/api/admin/events', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          state.events.push(res.event);
          showStatus('New session added.');
        }
        resetEventForm();
        renderEventsTable();
      } catch (err) {
        showStatus(err.message);
      }
    });

    els.evCancelBtn.addEventListener('click', resetEventForm);
    els.eventsFilterInput.addEventListener('input', renderEventsTable);

    els.preapproveForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/api/admin/users/preapprove', {
          method: 'POST',
          body: JSON.stringify({
            email: els.preapproveEmail.value,
            name: els.preapproveName.value,
          }),
        });
        const idx = state.users.findIndex((x) => x.id === res.user.id);
        if (idx >= 0) state.users[idx] = res.user;
        else state.users.unshift(res.user);
        els.preapproveEmail.value = '';
        els.preapproveName.value = '';
        renderUsersTable();
        showStatus(`${res.user.email} is now pre-approved as Admin.`);
      } catch (err) {
        showStatus(err.message);
      }
    });
  }

  async function init() {
    applyTheme(getPreferredTheme(), false);
    bindEvents();

    if (window.location.pathname === '/admin/users') {
      switchTab('users');
    }

    try {
      const [meData, ttData, usersData] = await Promise.all([
        apiFetch('/api/auth/me'),
        apiFetch('/api/timetable'),
        apiFetch('/api/admin/users'),
      ]);

      state.currentUser = meData.user;
      state.settings = ttData.settings;
      state.events = ttData.events || [];
      state.users = usersData.users || [];

      els.adminAccountPill.textContent = state.currentUser.name || state.currentUser.email;
      populateSettingsForm();
      renderEventsTable();
      renderUsersTable();
    } catch (err) {
      showStatus(err.message);
    }
  }

  init();
})();
