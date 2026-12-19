(() => {
  'use strict';

  /* ==========================================================================
     Configuration Constants (Edit here to customize range, hours, or subjects)
     ========================================================================== */
  const CONFIG = {
    SITE_TITLE: 'Proper campaign 2027',
    START_DATE: '2026-12-01', // YYYY-MM-DD (includes Dec 2026 + Q1 2027)
    END_DATE: '2027-03-31',   // YYYY-MM-DD
    DAY_START_HOUR: 6,        // 06:00
    DAY_END_HOUR: 22,         // 22:00 (last slot is 21:00-22:00)
    STORAGE_KEY: 'proper-campaign-2027-timetable-v1',
    THEME_STORAGE_KEY: 'proper-campaign-2027-theme',
    SUBJECTS: [
      { id: 'anatomy', name: 'Anatomy', color: '#3B82F6', textColor: '#FFFFFF', contrast: 'light' },
      { id: 'biochemistry', name: 'Biochemistry', color: '#22C55E', textColor: '#111827', contrast: 'dark' },
      { id: 'physiology', name: 'Physiology', color: '#F97316', textColor: '#111827', contrast: 'dark' },
      { id: 'ospe', name: 'OSPE', color: '#EC4899', textColor: '#FFFFFF', contrast: 'light' },
      { id: 'kuppi', name: 'Kuppi', color: '#EAB308', textColor: '#111827', contrast: 'dark' },
      { id: 'seq', name: 'SEQ', color: '#EF4444', textColor: '#FFFFFF', contrast: 'light' },
    ],
  };

  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const SUBJECT_MAP = new Map(CONFIG.SUBJECTS.map((subject) => [subject.id, subject]));

  /* ==========================================================================
     State
     ========================================================================== */
  const state = {
    view: 'home', // 'home' | 'day'
    selectedDate: null, // 'YYYY-MM-DD'
    miniCalYear: null,
    miniCalMonth: null, // 0-indexed
    openSlotHour: null,
    clearConfirmArmed: false,
    clearConfirmTimer: null,
    statusTimer: null,
    schedule: {}, // { [dateStr]: { [hour]: { subject: string, note: string } } }
  };

  /* ==========================================================================
     DOM References
     ========================================================================== */
  const els = {
    brandLink: document.getElementById('brand-link'),
    jumpTodayBtn: document.getElementById('jump-today-btn'),
    exportBtn: document.getElementById('export-btn'),
    importBtn: document.getElementById('import-btn'),
    importFileInput: document.getElementById('import-file-input'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIcon: document.getElementById('theme-icon'),
    themeLabel: document.getElementById('theme-label'),
    statusBanner: document.getElementById('status-banner'),
    homeView: document.getElementById('home-view'),
    dayView: document.getElementById('day-view'),
    rangeSummary: document.getElementById('range-summary'),
    homeLegend: document.getElementById('home-legend'),
    dayLegend: document.getElementById('day-legend'),
    monthsContainer: document.getElementById('months-container'),
    backBtn: document.getElementById('back-btn'),
    prevDayBtn: document.getElementById('prev-day-btn'),
    nextDayBtn: document.getElementById('next-day-btn'),
    clearDayBtn: document.getElementById('clear-day-btn'),
    dayHeading: document.getElementById('day-heading'),
    daySummary: document.getElementById('day-summary'),
    slotsList: document.getElementById('slots-list'),
    miniCalendar: document.getElementById('mini-calendar'),
  };

  /* ==========================================================================
     Date Helpers (Local Calendar Dates, Timezone-Safe)
     ========================================================================== */
  function parseISODate(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTodayISO() {
    return toISODate(new Date());
  }

  function addDays(dateStr, delta) {
    const d = parseISODate(dateStr);
    d.setDate(d.getDate() + delta);
    return toISODate(d);
  }

  function isDateInRange(dateStr) {
    return dateStr >= CONFIG.START_DATE && dateStr <= CONFIG.END_DATE;
  }

  function getMonthsInRange() {
    const start = parseISODate(CONFIG.START_DATE);
    const end = parseISODate(CONFIG.END_DATE);
    const months = [];
    let year = start.getFullYear();
    let month = start.getMonth();

    while (year < end.getFullYear() || (year === end.getFullYear() && month <= end.getMonth())) {
      months.push({ year, month });
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
    return months;
  }

  function formatFullDate(dateStr) {
    const date = parseISODate(dateStr);
    const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' });
    const day = date.getDate();
    const month = date.toLocaleDateString('en-GB', { month: 'long' });
    const year = date.getFullYear();
    return `${weekday}, ${day} ${month} ${year}`;
  }

  function formatShortDate(dateStr) {
    const date = parseISODate(dateStr);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatMonthYear(year, month) {
    return new Date(year, month, 1).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    });
  }

  function formatHourRange(hour) {
    const start = String(hour).padStart(2, '0');
    const end = String(hour + 1).padStart(2, '0');
    return `${start}:00\u2013${end}:00`;
  }

  function getMondayFirstDayIndex(date) {
    // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> convert to 0 = Mon ... 6 = Sun
    return (date.getDay() + 6) % 7;
  }

  /* ==========================================================================
     Storage & Schedule Helpers
     ========================================================================== */
  function loadSchedule() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveSchedule() {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state.schedule));
    } catch {
      showStatus('Could not save to localStorage (storage may be full or restricted).');
    }
  }

  function getDayEntries(dateStr) {
    return state.schedule[dateStr] || {};
  }

  function getDaySubjects(dateStr) {
    const entries = getDayEntries(dateStr);
    const presentIds = new Set();
    Object.values(entries).forEach((entry) => {
      if (entry && entry.subject && SUBJECT_MAP.has(entry.subject)) {
        presentIds.add(entry.subject);
      }
    });
    return CONFIG.SUBJECTS.filter((subject) => presentIds.has(subject.id));
  }

  function countScheduledSlots(dateStr) {
    const entries = getDayEntries(dateStr);
    return Object.values(entries).filter((entry) => entry && entry.subject && SUBJECT_MAP.has(entry.subject)).length;
  }

  function updateSlot(dateStr, hour, updates) {
    const key = String(hour);
    const dayData = { ...(state.schedule[dateStr] || {}) };
    const existing = dayData[key] || { subject: '', note: '' };
    const next = {
      subject: updates.subject !== undefined ? updates.subject : existing.subject,
      note: updates.note !== undefined ? updates.note : existing.note,
    };

    if (!next.subject && !next.note.trim()) {
      delete dayData[key];
    } else {
      dayData[key] = next;
    }

    if (Object.keys(dayData).length === 0) {
      delete state.schedule[dateStr];
    } else {
      state.schedule[dateStr] = dayData;
    }

    saveSchedule();
  }

  function clearDay(dateStr) {
    delete state.schedule[dateStr];
    saveSchedule();
  }

  /* ==========================================================================
     Theme Management
     ========================================================================== */
  const SUN_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  const MOON_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(CONFIG.THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage errors
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme, persist = false) {
    document.documentElement.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    els.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    els.themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    els.themeIcon.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    els.themeLabel.textContent = isDark ? 'Light' : 'Dark';

    if (persist) {
      try {
        localStorage.setItem(CONFIG.THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors
      }
    }
  }

  /* ==========================================================================
     Status Banner
     ========================================================================== */
  function showStatus(message) {
    if (state.statusTimer) clearTimeout(state.statusTimer);
    els.statusBanner.textContent = message;
    els.statusBanner.hidden = false;
    state.statusTimer = setTimeout(() => {
      els.statusBanner.hidden = true;
    }, 3500);
  }

  /* ==========================================================================
     Rendering: Legends
     ========================================================================== */
  function renderLegends() {
    const buildItems = () =>
      CONFIG.SUBJECTS.map((subject) => {
        const li = document.createElement('li');
        li.className = 'legend-chip';
        li.style.backgroundColor = subject.color;
        li.style.color = subject.textColor;

        const swatch = document.createElement('span');
        swatch.className = 'legend-swatch';
        swatch.setAttribute('aria-hidden', 'true');

        const text = document.createElement('span');
        text.textContent = subject.name;

        li.append(swatch, text);
        return li;
      });

    els.homeLegend.replaceChildren(...buildItems());
    els.dayLegend.replaceChildren(...buildItems());
  }

  /* ==========================================================================
     Rendering: Calendar Month Grid Builder (Shared by Home & Mini Calendar)
     ========================================================================== */
  function buildMonthCalendarGrid(year, month, selectedDateStr = null) {
    const grid = document.createElement('div');
    grid.className = 'calendar-grid';
    grid.setAttribute('role', 'grid');

    WEEKDAYS.forEach((dayName) => {
      const header = document.createElement('div');
      header.className = 'weekday-header';
      header.setAttribute('role', 'columnheader');
      header.textContent = dayName;
      grid.appendChild(header);
    });

    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = getMondayFirstDayIndex(firstOfMonth);
    const todayISO = getTodayISO();

    for (let i = 0; i < leadingBlanks; i += 1) {
      const empty = document.createElement('div');
      empty.className = 'date-cell-empty';
      empty.setAttribute('aria-hidden', 'true');
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = toISODate(new Date(year, month, day));
      const inRange = isDateInRange(dateStr);
      const isToday = dateStr === todayISO;
      const isSelected = selectedDateStr === dateStr;
      const subjects = inRange ? getDaySubjects(dateStr) : [];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'date-cell';
      btn.dataset.date = dateStr;

      if (!inRange) {
        btn.classList.add('is-out-of-range');
        btn.disabled = true;
        btn.tabIndex = -1;
      }
      if (isToday) {
        btn.classList.add('is-today');
        btn.setAttribute('aria-current', 'date');
      }
      if (isSelected) {
        btn.classList.add('is-selected');
      }

      const subjectLabel = subjects.length
        ? `, scheduled: ${subjects.map((s) => s.name).join(', ')}`
        : ', no subjects scheduled';
      btn.setAttribute('aria-label', `${formatFullDate(dateStr)}${isToday ? ' (Today)' : ''}${subjectLabel}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'date-number';
      numSpan.textContent = String(day);

      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'subject-dots';
      dotsWrap.setAttribute('aria-hidden', 'true');

      subjects.forEach((subject) => {
        const dot = document.createElement('span');
        dot.className = 'subject-dot';
        dot.style.backgroundColor = subject.color;
        dot.title = subject.name;
        dotsWrap.appendChild(dot);
      });

      btn.append(numSpan, dotsWrap);

      if (inRange) {
        btn.addEventListener('click', () => openDayView(dateStr));
      }

      grid.appendChild(btn);
    }

    return grid;
  }

  /* ==========================================================================
     Rendering: Screen 1 (Home View)
     ========================================================================== */
  function renderHomeView() {
    els.rangeSummary.textContent = `${formatShortDate(CONFIG.START_DATE)} \u2013 ${formatShortDate(CONFIG.END_DATE)} \u00b7 ${String(CONFIG.DAY_START_HOUR).padStart(2, '0')}:00\u2013${String(CONFIG.DAY_END_HOUR).padStart(2, '0')}:00 daily`;

    const months = getMonthsInRange();
    const fragment = document.createDocumentFragment();

    months.forEach(({ year, month }) => {
      const card = document.createElement('article');
      card.className = 'month-card';
      card.setAttribute('aria-label', formatMonthYear(year, month));

      const title = document.createElement('h3');
      title.className = 'month-title';
      title.textContent = formatMonthYear(year, month);

      const grid = buildMonthCalendarGrid(year, month);
      card.append(title, grid);
      fragment.appendChild(card);
    });

    els.monthsContainer.replaceChildren(fragment);
  }

  /* ==========================================================================
     Rendering: Screen 2 (Day View)
     ========================================================================== */
  function resetClearConfirm() {
    state.clearConfirmArmed = false;
    if (state.clearConfirmTimer) {
      clearTimeout(state.clearConfirmTimer);
      state.clearConfirmTimer = null;
    }
    els.clearDayBtn.classList.remove('confirming');
    els.clearDayBtn.textContent = 'Clear day';
  }

  function updateDaySummary() {
    const count = countScheduledSlots(state.selectedDate);
    const total = CONFIG.DAY_END_HOUR - CONFIG.DAY_START_HOUR;
    const isToday = state.selectedDate === getTodayISO();
    const todayPrefix = isToday ? 'Today \u00b7 ' : '';
    els.daySummary.textContent = `${todayPrefix}${count} of ${total} hours scheduled`;
  }

  function renderMiniCalendar() {
    const months = getMonthsInRange();
    const currentIndex = months.findIndex(
      (m) => m.year === state.miniCalYear && m.month === state.miniCalMonth
    );
    const safeIndex = currentIndex >= 0 ? currentIndex : 0;
    const { year, month } = months[safeIndex];
    state.miniCalYear = year;
    state.miniCalMonth = month;

    const header = document.createElement('div');
    header.className = 'mini-cal-header';

    const title = document.createElement('h3');
    title.className = 'mini-cal-title';
    title.textContent = formatMonthYear(year, month);

    const nav = document.createElement('div');
    nav.className = 'mini-cal-nav';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'mini-cal-btn';
    prevBtn.textContent = '\u2039';
    prevBtn.setAttribute('aria-label', 'Previous month');
    prevBtn.disabled = safeIndex <= 0;
    prevBtn.addEventListener('click', () => {
      if (safeIndex > 0) {
        state.miniCalYear = months[safeIndex - 1].year;
        state.miniCalMonth = months[safeIndex - 1].month;
        renderMiniCalendar();
      }
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'mini-cal-btn';
    nextBtn.textContent = '\u203A';
    nextBtn.setAttribute('aria-label', 'Next month');
    nextBtn.disabled = safeIndex >= months.length - 1;
    nextBtn.addEventListener('click', () => {
      if (safeIndex < months.length - 1) {
        state.miniCalYear = months[safeIndex + 1].year;
        state.miniCalMonth = months[safeIndex + 1].month;
        renderMiniCalendar();
      }
    });

    nav.append(prevBtn, nextBtn);
    header.append(title, nav);

    const grid = buildMonthCalendarGrid(year, month, state.selectedDate);
    els.miniCalendar.replaceChildren(header, grid);
  }

  function renderDayView() {
    const dateStr = state.selectedDate;
    if (!dateStr) return;

    els.dayHeading.textContent = formatFullDate(dateStr);
    updateDaySummary();

    const prevDate = addDays(dateStr, -1);
    const nextDate = addDays(dateStr, 1);
    els.prevDayBtn.disabled = !isDateInRange(prevDate);
    els.nextDayBtn.disabled = !isDateInRange(nextDate);

    const entries = getDayEntries(dateStr);
    const fragment = document.createDocumentFragment();

    for (let hour = CONFIG.DAY_START_HOUR; hour < CONFIG.DAY_END_HOUR; hour += 1) {
      const entry = entries[String(hour)] || { subject: '', note: '' };
      const subject = entry.subject ? SUBJECT_MAP.get(entry.subject) : null;
      const isOpen = state.openSlotHour === hour;
      const timeRange = formatHourRange(hour);

      const li = document.createElement('li');
      li.className = 'slot-item';
      if (subject) {
        li.classList.add('has-subject', subject.contrast === 'dark' ? 'text-dark' : 'text-light');
        li.style.backgroundColor = subject.color;
        li.style.color = subject.textColor;
      }
      if (isOpen) {
        li.classList.add('is-open');
      }

      const slotMain = document.createElement('div');
      slotMain.className = 'slot-main';

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'slot-trigger';
      trigger.setAttribute('aria-expanded', String(isOpen));
      trigger.setAttribute(
        'aria-label',
        `${timeRange}, ${subject ? subject.name : 'No subject assigned'}. Click to choose subject`
      );

      const timeSpan = document.createElement('span');
      timeSpan.className = 'slot-time';
      timeSpan.textContent = timeRange;

      const subjectWrap = document.createElement('span');
      subjectWrap.className = 'slot-subject-display';

      const subjectText = document.createElement('span');
      if (subject) {
        subjectText.textContent = subject.name;
      } else {
        subjectText.textContent = 'Select subject';
        subjectText.className = 'slot-placeholder';
      }

      const chevron = document.createElement('span');
      chevron.className = 'slot-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.textContent = '\u25BE';

      subjectWrap.append(subjectText, chevron);
      trigger.append(timeSpan, subjectWrap);

      trigger.addEventListener('click', () => {
        state.openSlotHour = state.openSlotHour === hour ? null : hour;
        renderDayView();
      });

      const noteWrap = document.createElement('div');
      noteWrap.className = 'slot-note-wrap';

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.className = 'slot-note-input';
      noteInput.value = entry.note || '';
      noteInput.placeholder = 'Optional note (e.g. Upper limb, Past paper)';
      noteInput.setAttribute('aria-label', `Note for ${timeRange}`);
      noteInput.addEventListener('input', (event) => {
        updateSlot(dateStr, hour, { note: event.target.value });
      });

      noteWrap.appendChild(noteInput);
      slotMain.append(trigger, noteWrap);
      li.appendChild(slotMain);

      if (isOpen) {
        const picker = document.createElement('div');
        picker.className = 'slot-picker';
        picker.setAttribute('role', 'group');
        picker.setAttribute('aria-label', `Choose subject for ${timeRange}`);

        const pickerLabel = document.createElement('p');
        pickerLabel.className = 'picker-label';
        pickerLabel.textContent = 'Assign subject:';

        const optionsWrap = document.createElement('div');
        optionsWrap.className = 'picker-options';

        CONFIG.SUBJECTS.forEach((subj) => {
          const optBtn = document.createElement('button');
          optBtn.type = 'button';
          optBtn.className = 'picker-option';
          if (subject && subject.id === subj.id) {
            optBtn.classList.add('is-active');
          }
          optBtn.style.backgroundColor = subj.color;
          optBtn.style.color = subj.textColor;
          optBtn.textContent = subj.name;
          optBtn.setAttribute('aria-pressed', String(Boolean(subject && subject.id === subj.id)));
          optBtn.addEventListener('click', () => {
            updateSlot(dateStr, hour, { subject: subj.id });
            state.openSlotHour = null;
            renderDayView();
          });
          optionsWrap.appendChild(optBtn);
        });

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'picker-option picker-clear';
        clearBtn.textContent = 'Clear slot';
        clearBtn.addEventListener('click', () => {
          updateSlot(dateStr, hour, { subject: '' });
          state.openSlotHour = null;
          renderDayView();
        });
        optionsWrap.appendChild(clearBtn);

        picker.append(pickerLabel, optionsWrap);
        li.appendChild(picker);
      }

      fragment.appendChild(li);
    }

    els.slotsList.replaceChildren(fragment);
    renderMiniCalendar();
  }

  /* ==========================================================================
     Navigation
     ========================================================================== */
  function openHomeView() {
    resetClearConfirm();
    state.view = 'home';
    state.openSlotHour = null;
    els.dayView.hidden = true;
    els.homeView.hidden = false;
    renderHomeView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openDayView(dateStr) {
    if (!isDateInRange(dateStr)) {
      showStatus(`Date ${dateStr} is outside the configured range.`);
      return;
    }
    resetClearConfirm();
    state.view = 'day';
    state.selectedDate = dateStr;
    state.openSlotHour = null;
    const parsed = parseISODate(dateStr);
    state.miniCalYear = parsed.getFullYear();
    state.miniCalMonth = parsed.getMonth();

    els.homeView.hidden = true;
    els.dayView.hidden = false;
    renderDayView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function jumpToToday() {
    const today = getTodayISO();
    if (isDateInRange(today)) {
      openDayView(today);
    } else {
      openHomeView();
      showStatus(`Today (${formatShortDate(today)}) is outside the configured study range.`);
    }
  }

  /* ==========================================================================
     JSON Export / Import
     ========================================================================== */
  function handleExport() {
    const payload = {
      app: CONFIG.SITE_TITLE,
      exportedAt: new Date().toISOString(),
      schedule: state.schedule,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `proper-campaign-2027-timetable-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showStatus('Timetable exported as JSON.');
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed && typeof parsed.schedule === 'object' ? parsed.schedule : parsed;
        if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
          throw new Error('Invalid format');
        }

        const sanitized = {};
        Object.entries(incoming).forEach(([dateKey, dayVal]) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !dayVal || typeof dayVal !== 'object') return;
          const cleanDay = {};
          Object.entries(dayVal).forEach(([hourKey, slotVal]) => {
            if (!slotVal || typeof slotVal !== 'object') return;
            const subject = typeof slotVal.subject === 'string' && SUBJECT_MAP.has(slotVal.subject) ? slotVal.subject : '';
            const note = typeof slotVal.note === 'string' ? slotVal.note : '';
            if (subject || note.trim()) {
              cleanDay[hourKey] = { subject, note };
            }
          });
          if (Object.keys(cleanDay).length > 0) {
            sanitized[dateKey] = cleanDay;
          }
        });

        state.schedule = sanitized;
        saveSchedule();
        if (state.view === 'day') {
          renderDayView();
        } else {
          renderHomeView();
        }
        showStatus('Timetable imported successfully.');
      } catch {
        showStatus('Import failed: please select a valid timetable JSON file.');
      } finally {
        els.importFileInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  /* ==========================================================================
     Event Bindings & Init
     ========================================================================== */
  function bindEvents() {
    els.brandLink.addEventListener('click', (event) => {
      event.preventDefault();
      openHomeView();
    });

    els.jumpTodayBtn.addEventListener('click', jumpToToday);
    els.backBtn.addEventListener('click', openHomeView);

    els.prevDayBtn.addEventListener('click', () => {
      if (!state.selectedDate) return;
      const prev = addDays(state.selectedDate, -1);
      if (isDateInRange(prev)) openDayView(prev);
    });

    els.nextDayBtn.addEventListener('click', () => {
      if (!state.selectedDate) return;
      const next = addDays(state.selectedDate, 1);
      if (isDateInRange(next)) openDayView(next);
    });

    els.clearDayBtn.addEventListener('click', () => {
      if (!state.selectedDate) return;
      if (!state.clearConfirmArmed) {
        state.clearConfirmArmed = true;
        els.clearDayBtn.classList.add('confirming');
        els.clearDayBtn.textContent = 'Confirm clear?';
        state.clearConfirmTimer = setTimeout(resetClearConfirm, 4000);
        return;
      }
      clearDay(state.selectedDate);
      resetClearConfirm();
      state.openSlotHour = null;
      renderDayView();
      showStatus(`Cleared all slots for ${formatShortDate(state.selectedDate)}.`);
    });

    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    });

    els.exportBtn.addEventListener('click', handleExport);
    els.importBtn.addEventListener('click', () => els.importFileInput.click());
    els.importFileInput.addEventListener('change', handleImportFile);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.openSlotHour !== null) {
        state.openSlotHour = null;
        renderDayView();
      }
    });
  }

  function init() {
    state.schedule = loadSchedule();
    applyTheme(getPreferredTheme(), false);
    renderLegends();
    bindEvents();
    openHomeView();
  }

  init();
})();
