(() => {
  'use strict';

  /* ==========================================================================
     Configuration Constants (Edit here to customize range, hours, or subjects)
     ========================================================================== */
  const START_DATE = '2026-11-09';
  const END_DATE = '2027-01-08';
  const DAY_START = '07:00';
  const DAY_END = '22:00';

  const CONFIG = {
    SITE_TITLE: 'Proper campaign 2027',
    START_DATE,
    END_DATE,
    DAY_START,
    DAY_END,
    DAY_START_HOUR: Number(DAY_START.split(':')[0]),
    DAY_END_HOUR: Number(DAY_END.split(':')[0]),
    ROW_HEIGHT_PX: 64,
    STORAGE_KEY: 'proper-campaign-2027-timetable-v1',
    THEME_STORAGE_KEY: 'proper-campaign-2027-theme',
    GROUPS_STORAGE_KEY: 'proper-campaign-2027-groups-v1',
    SUBJECTS: [
      { id: 'anatomy', name: 'Anatomy', color: '#3B82F6', textColor: '#FFFFFF', contrast: 'light' },
      { id: 'biochemistry', name: 'Biochemistry', color: '#22C55E', textColor: '#111827', contrast: 'dark' },
      { id: 'physiology', name: 'Physiology', color: '#F97316', textColor: '#111827', contrast: 'dark' },
      { id: 'microbiology', name: 'Microbiology', color: '#14B8A6', textColor: '#111827', contrast: 'dark' },
      { id: 'ospe', name: 'OSPE', color: '#EC4899', textColor: '#FFFFFF', contrast: 'light' },
      { id: 'kuppi', name: 'Kuppi', color: '#EAB308', textColor: '#111827', contrast: 'dark' },
      { id: 'seq', name: 'SEQ', color: '#EF4444', textColor: '#FFFFFF', contrast: 'light' },
    ],
  };

  const TYPE_LABELS = {
    LECTURE: 'Lecture',
    SDL: 'SDL',
    FLIP: 'Flip class',
    TUTORIAL: 'Tutorial',
    PBT: 'PBT',
    PRACTICAL: 'Practical',
    REVISION: 'Revision',
    EVAL: 'Evaluation',
  };

  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const SUBJECT_MAP = new Map(CONFIG.SUBJECTS.map((subject) => [subject.id, subject]));
  const MODULE_DATA = window.MODULE_SCHEDULE_DATA || {
    MODULE_META: {},
    TEACHING_WEEKS: [],
    LECTURERS: {},
    EVENTS: [],
  };

  /* ==========================================================================
     State
     ========================================================================== */
  const state = {
    view: 'home', // 'home' | 'day'
    selectedDate: null,
    laneMode: 'both', // 'both' | 'timetable' | 'plan'
    miniCalYear: null,
    miniCalMonth: null,
    clearConfirmArmed: false,
    clearConfirmTimer: null,
    statusTimer: null,
    schedule: {}, // User personal plan only: { [dateStr]: { [hour]: { subject, note } } }
    groups: {
      tutorial: 'All', // 'All' | 'A' | 'B' | 'C' | 'D'
      practical: 'All', // 'All' | 'A' | 'B' | 'C'
      onboarded: false,
    },
  };

  /* ==========================================================================
     DOM References
     ========================================================================== */
  const els = {
    brandLink: document.getElementById('brand-link'),
    moduleSubtitle: document.getElementById('module-subtitle'),
    footerSource: document.getElementById('footer-source'),
    jumpTodayBtn: document.getElementById('jump-today-btn'),
    settingsBtn: document.getElementById('settings-btn'),
    groupSummaryLabel: document.getElementById('group-summary-label'),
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
    dayAllDayBanner: document.getElementById('day-all-day-banner'),
    laneSegmented: document.getElementById('lane-segmented'),
    noOfficialNotice: document.getElementById('no-official-notice'),
    timeGridCard: document.getElementById('time-grid-card'),
    timeGutter: document.getElementById('time-gutter'),
    laneOfficial: document.getElementById('lane-official'),
    lanePlan: document.getElementById('lane-plan'),
    miniCalendar: document.getElementById('mini-calendar'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    detailDrawer: document.getElementById('detail-drawer'),
    drawerBadges: document.getElementById('drawer-badges'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerCloseBtn: document.getElementById('drawer-close-btn'),
    drawerBody: document.getElementById('drawer-body'),
    settingsBackdrop: document.getElementById('settings-backdrop'),
    settingsModal: document.getElementById('settings-modal'),
    settingsModalTitle: document.getElementById('settings-modal-title'),
    settingsCloseBtn: document.getElementById('settings-close-btn'),
    settingsForm: document.getElementById('settings-form'),
    tutorialGroupSelect: document.getElementById('tutorial-group-select'),
    practicalGroupSelect: document.getElementById('practical-group-select'),
    settingsShowAllBtn: document.getElementById('settings-show-all-btn'),
  };

  /* ==========================================================================
     Date & Time Helpers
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

  function timeToMinutes(timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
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
    return (date.getDay() + 6) % 7;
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

  function getTeachingWeekForDate(dateStr) {
    return MODULE_DATA.TEACHING_WEEKS.find((wk) => dateStr >= wk.start && dateStr <= wk.end) || null;
  }

  /* ==========================================================================
     Lecturer Resolution & Official Data Validation
     ========================================================================== */
  function resolveLecturerName(department, code) {
    if (!code) return '';
    const deptMap = department && MODULE_DATA.LECTURERS[department];
    if (deptMap && deptMap[code]) {
      return deptMap[code];
    }
    return code;
  }

  function validateOfficialData() {
    const events = MODULE_DATA.EVENTS || [];
    events.forEach((ev) => {
      if (!ev.date || !isDateInRange(ev.date)) {
        console.warn(`[Schedule Validation] Event "${ev.id}" has date outside range: ${ev.date}`);
      }
      if (ev.type !== 'EVAL') {
        if (!ev.start || !ev.end || timeToMinutes(ev.end) <= timeToMinutes(ev.start)) {
          console.warn(`[Schedule Validation] Event "${ev.id}" has invalid time range: ${ev.start}-${ev.end}`);
        }
      }
      if (ev.subject && !SUBJECT_MAP.has(ev.subject)) {
        console.warn(`[Schedule Validation] Event "${ev.id}" has unknown subject: ${ev.subject}`);
      }
      if (Array.isArray(ev.lecturers)) {
        ev.lecturers.forEach((code) => {
          const deptMap = ev.department && MODULE_DATA.LECTURERS[ev.department];
          if (!deptMap || !deptMap[code]) {
            console.warn(`[Schedule Validation] Event "${ev.id}" has unknown lecturer code "${code}" for department "${ev.department}"`);
          }
        });
      }
      if (Array.isArray(ev.groupDetails)) {
        ev.groupDetails.forEach((gd) => {
          if (gd.subject && !SUBJECT_MAP.has(gd.subject)) {
            console.warn(`[Schedule Validation] Event "${ev.id}" group ${gd.group} has unknown subject: ${gd.subject}`);
          }
          const dept = gd.department || ev.department;
          const deptMap = dept && MODULE_DATA.LECTURERS[dept];
          if (gd.lecturer && (!deptMap || !deptMap[gd.lecturer])) {
            console.warn(`[Schedule Validation] Event "${ev.id}" group ${gd.group} has unknown lecturer code "${gd.lecturer}" for department "${dept}"`);
          }
        });
      }
    });
  }

  /* ==========================================================================
     Official Event Queries & Group Filtering
     ========================================================================== */
  function getRawOfficialEventsForDate(dateStr) {
    return (MODULE_DATA.EVENTS || []).filter((ev) => ev.date === dateStr);
  }

  function hasAnyOfficialSession(dateStr) {
    return getRawOfficialEventsForDate(dateStr).some((ev) => ev.type !== 'EVAL');
  }

  function getAllDayEventsForDate(dateStr) {
    return getRawOfficialEventsForDate(dateStr).filter((ev) => ev.type === 'EVAL' || !ev.start || !ev.end);
  }

  function getFilteredOfficialItemsForDate(dateStr) {
    const raw = getRawOfficialEventsForDate(dateStr).filter((ev) => ev.type !== 'EVAL' && ev.start && ev.end);
    const items = [];
    const groupedBySlot = new Map();

    raw.forEach((ev) => {
      if (ev.wholeBatch || ev.type === 'SDL' || ev.type === 'LECTURE' || ev.type === 'FLIP' || ev.type === 'REVISION') {
        items.push({
          kind: 'single',
          id: ev.id,
          date: ev.date,
          start: ev.start,
          end: ev.end,
          type: ev.type,
          subject: ev.subject,
          subLabel: ev.subLabel,
          department: ev.department,
          title: ev.title,
          lecturers: ev.lecturers,
          venue: ev.venue,
          topics: ev.topics || [],
          note: ev.note || '',
          wholeBatch: true,
        });
        return;
      }

      if (ev.type === 'TUTORIAL' || ev.type === 'PBT') {
        const selectedTut = state.groups.tutorial;
        if (selectedTut !== 'All') {
          const match = (ev.groupDetails || []).find((g) => g.group === selectedTut);
          if (!match) return;
          items.push({
            kind: 'single',
            id: `${ev.id}-${match.group}`,
            date: ev.date,
            start: ev.start,
            end: ev.end,
            type: ev.type,
            subject: match.subject || ev.subject,
            subLabel: match.subLabel || ev.subLabel,
            department: match.department || ev.department,
            title: match.title || ev.title,
            lecturers: [match.lecturer],
            venue: match.venue,
            topics: match.topics || ev.topics || [],
            note: `Group ${match.group}`,
            groupLabel: `Group ${match.group}`,
            wholeBatch: false,
          });
        } else {
          const slotKey = `${ev.start}-${ev.end}`;
          if (!groupedBySlot.has(slotKey)) {
            groupedBySlot.set(slotKey, {
              kind: 'combined',
              id: `combined-${dateStr}-${slotKey}`,
              date: ev.date,
              start: ev.start,
              end: ev.end,
              type: ev.type,
              lines: [],
            });
          }
          const bucket = groupedBySlot.get(slotKey);
          (ev.groupDetails || []).forEach((g) => {
            bucket.lines.push({
              group: g.group,
              type: ev.type,
              title: g.title || ev.title,
              subject: g.subject || ev.subject,
              subLabel: g.subLabel || ev.subLabel,
              department: g.department || ev.department,
              lecturer: g.lecturer,
              venue: g.venue,
              topics: g.topics || ev.topics || [],
            });
          });
        }
        return;
      }

      if (ev.type === 'PRACTICAL') {
        const selectedPrac = state.groups.practical;
        if (selectedPrac !== 'All') {
          const match = (ev.groupDetails || []).find((g) => g.group === selectedPrac);
          if (match) {
            items.push({
              kind: 'single',
              id: `${ev.id}-${match.group}`,
              date: ev.date,
              start: ev.start,
              end: ev.end,
              type: 'PRACTICAL',
              subject: match.subject,
              subLabel: match.subLabel,
              department: match.department,
              title: match.title,
              lecturers: [match.lecturer],
              venue: match.venue,
              topics: match.topics || [],
              note: `${ev.title} \u00b7 Group ${match.group}`,
              groupLabel: `Group ${match.group}`,
              wholeBatch: false,
            });
          } else if ((ev.missingGroups || []).includes(selectedPrac)) {
            items.push({
              kind: 'no-practical',
              id: `${ev.id}-none-${selectedPrac}`,
              date: ev.date,
              start: ev.start,
              end: ev.end,
              type: 'PRACTICAL',
              title: 'No practical for your group',
              note: `Group ${selectedPrac} has no scheduled practical during ${ev.title}. This time is free for your own study plan.`,
            });
          }
        } else {
          const slotKey = `${ev.start}-${ev.end}`;
          if (!groupedBySlot.has(slotKey)) {
            groupedBySlot.set(slotKey, {
              kind: 'combined',
              id: `combined-${dateStr}-${slotKey}`,
              date: ev.date,
              start: ev.start,
              end: ev.end,
              type: 'PRACTICAL',
              sessionTitle: ev.title,
              missingGroups: ev.missingGroups || [],
              lines: [],
            });
          }
          const bucket = groupedBySlot.get(slotKey);
          (ev.groupDetails || []).forEach((g) => {
            bucket.lines.push({
              group: g.group,
              type: 'PRACTICAL',
              practicalCode: g.practicalCode,
              title: g.title,
              subject: g.subject,
              subLabel: g.subLabel,
              department: g.department,
              lecturer: g.lecturer,
              venue: g.venue,
              topics: g.topics || [],
            });
          });
        }
      }
    });

    groupedBySlot.forEach((bucket) => {
      bucket.lines.sort((a, b) => a.group.localeCompare(b.group));
      items.push(bucket);
    });

    items.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    return items;
  }

  function getOfficialSubjectsForDate(dateStr) {
    const items = getFilteredOfficialItemsForDate(dateStr);
    const ids = new Set();
    items.forEach((item) => {
      if (item.kind === 'single' && item.subject && SUBJECT_MAP.has(item.subject)) {
        ids.add(item.subject);
      } else if (item.kind === 'combined') {
        item.lines.forEach((line) => {
          if (line.subject && SUBJECT_MAP.has(line.subject)) {
            ids.add(line.subject);
          }
        });
      }
    });
    return CONFIG.SUBJECTS.filter((s) => ids.has(s.id));
  }

  /* ==========================================================================
     Storage: Personal Plan & Group Settings (Separate Keys)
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

  function loadGroups() {
    try {
      const raw = localStorage.getItem(CONFIG.GROUPS_STORAGE_KEY);
      if (!raw) return { tutorial: 'All', practical: 'All', onboarded: false };
      const parsed = JSON.parse(raw);
      const validTut = ['All', 'A', 'B', 'C', 'D'].includes(parsed.tutorial) ? parsed.tutorial : 'All';
      const validPrac = ['All', 'A', 'B', 'C'].includes(parsed.practical) ? parsed.practical : 'All';
      return {
        tutorial: validTut,
        practical: validPrac,
        onboarded: Boolean(parsed.onboarded),
      };
    } catch {
      return { tutorial: 'All', practical: 'All', onboarded: false };
    }
  }

  function saveGroups() {
    try {
      localStorage.setItem(CONFIG.GROUPS_STORAGE_KEY, JSON.stringify(state.groups));
    } catch {
      // Ignore storage errors
    }
    updateGroupSummaryBadge();
  }

  function updateGroupSummaryBadge() {
    const { tutorial, practical } = state.groups;
    if (tutorial === 'All' && practical === 'All') {
      els.groupSummaryLabel.textContent = 'Groups: All';
    } else {
      els.groupSummaryLabel.textContent = `Tut ${tutorial} · Prac ${practical}`;
    }
  }

  function getDayPlanEntries(dateStr) {
    return state.schedule[dateStr] || {};
  }

  function getPlanSubjectsForDate(dateStr) {
    const entries = getDayPlanEntries(dateStr);
    const ids = new Set();
    Object.values(entries).forEach((entry) => {
      if (entry && entry.subject && SUBJECT_MAP.has(entry.subject)) {
        ids.add(entry.subject);
      }
    });
    return CONFIG.SUBJECTS.filter((s) => ids.has(s.id));
  }

  function countPlanSlots(dateStr) {
    const entries = getDayPlanEntries(dateStr);
    return Object.values(entries).filter((entry) => entry && entry.subject && SUBJECT_MAP.has(entry.subject)).length;
  }

  function updatePlanSlot(dateStr, hour, updates) {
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

  function clearPlanDay(dateStr) {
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
     Rendering: Legends (8 Entries: 7 Subjects + SDL)
     ========================================================================== */
  function renderLegends() {
    const buildItems = () => {
      const items = CONFIG.SUBJECTS.map((subject) => {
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

      const sdlLi = document.createElement('li');
      sdlLi.className = 'legend-chip is-sdl';
      sdlLi.textContent = 'SDL (Self-directed)';
      items.push(sdlLi);

      return items;
    };

    els.homeLegend.replaceChildren(...buildItems());
    els.dayLegend.replaceChildren(...buildItems());
  }

  /* ==========================================================================
     Rendering: Calendar Month Grid (Week Rows with Teaching Week Labels)
     ========================================================================== */
  function buildMonthCalendar(year, month, selectedDateStr = null, isMini = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'calendar-month-inner';

    const weekdayRow = document.createElement('div');
    weekdayRow.className = 'calendar-weekdays';
    weekdayRow.setAttribute('role', 'row');
    WEEKDAYS.forEach((dayName) => {
      const header = document.createElement('div');
      header.className = 'weekday-header';
      header.setAttribute('role', 'columnheader');
      header.textContent = dayName;
      weekdayRow.appendChild(header);
    });
    wrapper.appendChild(weekdayRow);

    const weeksWrap = document.createElement('div');
    weeksWrap.className = 'calendar-weeks';
    weeksWrap.setAttribute('role', 'grid');

    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = getMondayFirstDayIndex(firstOfMonth);
    const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;
    const todayISO = getTodayISO();

    for (let weekStart = 0; weekStart < totalCells; weekStart += 7) {
      const rowCells = [];
      let teachingWeek = null;

      for (let col = 0; col < 7; col += 1) {
        const cellIndex = weekStart + col;
        const dayNum = cellIndex - leadingBlanks + 1;
        if (dayNum < 1 || dayNum > daysInMonth) {
          rowCells.push({ empty: true });
        } else {
          const dateStr = toISODate(new Date(year, month, dayNum));
          const tw = getTeachingWeekForDate(dateStr);
          if (tw && !teachingWeek) teachingWeek = tw;
          rowCells.push({ empty: false, dayNum, dateStr });
        }
      }

      const weekRow = document.createElement('div');
      weekRow.className = 'calendar-week-row';
      weekRow.setAttribute('role', 'row');

      if (teachingWeek) {
        weekRow.classList.add('is-teaching-week');
        if (!isMini) {
          const badge = document.createElement('span');
          badge.className = 'week-row-badge';
          badge.textContent = teachingWeek.label;
          weekRow.appendChild(badge);
        }
      }

      const cellsGrid = document.createElement('div');
      cellsGrid.className = 'calendar-week-cells';

      rowCells.forEach((cell) => {
        if (cell.empty) {
          const empty = document.createElement('div');
          empty.className = 'date-cell-empty';
          empty.setAttribute('aria-hidden', 'true');
          cellsGrid.appendChild(empty);
          return;
        }

        const { dayNum, dateStr } = cell;
        const inRange = isDateInRange(dateStr);
        const isToday = dateStr === todayISO;
        const isSelected = selectedDateStr === dateStr;
        const officialSubjects = inRange ? getOfficialSubjectsForDate(dateStr) : [];
        const planSubjects = inRange ? getPlanSubjectsForDate(dateStr) : [];
        const allDayEvents = inRange ? getAllDayEventsForDate(dateStr) : [];
        const isOspeRevision = dateStr === MODULE_DATA.MODULE_META.ospeRevisionDate;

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

        const dotTokens = [];
        officialSubjects.forEach((s) => dotTokens.push({ kind: 'official', subject: s }));
        planSubjects.forEach((s) => dotTokens.push({ kind: 'plan', subject: s }));

        const ariaParts = [formatFullDate(dateStr)];
        if (isToday) ariaParts.push('Today');
        if (officialSubjects.length) {
          ariaParts.push(`Official: ${officialSubjects.map((s) => s.name).join(', ')}`);
        }
        if (planSubjects.length) {
          ariaParts.push(`My plan: ${planSubjects.map((s) => s.name).join(', ')}`);
        }
        if (isOspeRevision) ariaParts.push('OSPE revision');
        if (allDayEvents.length) ariaParts.push(allDayEvents.map((e) => e.title).join(', '));
        btn.setAttribute('aria-label', ariaParts.join('. '));

        const numSpan = document.createElement('span');
        numSpan.className = 'date-number';
        numSpan.textContent = String(dayNum);

        const dotsWrap = document.createElement('span');
        dotsWrap.className = 'subject-dots';
        dotsWrap.setAttribute('aria-hidden', 'true');

        const visibleDots = dotTokens.slice(0, 4);
        const overflowCount = dotTokens.length - visibleDots.length;

        visibleDots.forEach((token) => {
          const dot = document.createElement('span');
          dot.className = `subject-dot is-${token.kind}`;
          if (token.kind === 'official') {
            dot.style.backgroundColor = token.subject.color;
          } else {
            dot.style.borderColor = token.subject.color;
          }
          dot.title = `${token.subject.name} (${token.kind === 'official' ? 'Official' : 'My plan'})`;
          dotsWrap.appendChild(dot);
        });

        if (overflowCount > 0) {
          const more = document.createElement('span');
          more.className = 'dots-more';
          more.textContent = `+${overflowCount}`;
          dotsWrap.appendChild(more);
        }

        btn.append(numSpan, dotsWrap);

        if (!isMini && isOspeRevision) {
          const ind = document.createElement('span');
          ind.className = 'cell-indicator cell-indicator-ospe';
          ind.textContent = 'OSPE rev';
          ind.title = 'OSPE revision';
          btn.appendChild(ind);
        }

        if (!isMini && allDayEvents.length > 0) {
          const evalInd = document.createElement('span');
          evalInd.className = 'cell-indicator cell-indicator-eval';
          evalInd.textContent = 'Eval';
          evalInd.title = allDayEvents[0].title;
          btn.appendChild(evalInd);
        }

        if (inRange) {
          btn.addEventListener('click', () => openDayView(dateStr));
        }

        cellsGrid.appendChild(btn);
      });

      weekRow.appendChild(cellsGrid);
      weeksWrap.appendChild(weekRow);
    }

    wrapper.appendChild(weeksWrap);
    return wrapper;
  }

  /* ==========================================================================
     Rendering: Screen 1 (Home View)
     ========================================================================== */
  function renderHomeView() {
    els.rangeSummary.textContent = `${formatShortDate(CONFIG.START_DATE)} \u2013 ${formatShortDate(CONFIG.END_DATE)} \u00b7 ${CONFIG.DAY_START}\u2013${CONFIG.DAY_END} daily`;

    const months = getMonthsInRange();
    const fragment = document.createDocumentFragment();

    months.forEach(({ year, month }) => {
      const card = document.createElement('article');
      card.className = 'month-card';
      card.setAttribute('aria-label', formatMonthYear(year, month));

      const title = document.createElement('h3');
      title.className = 'month-title';
      title.textContent = formatMonthYear(year, month);

      const grid = buildMonthCalendar(year, month, null, false);
      card.append(title, grid);
      fragment.appendChild(card);
    });

    els.monthsContainer.replaceChildren(fragment);
  }

  /* ==========================================================================
     Rendering: Screen 2 (Day View — Two-Lane Time Grid)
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
    const dateStr = state.selectedDate;
    const planCount = countPlanSlots(dateStr);
    const totalHours = CONFIG.DAY_END_HOUR - CONFIG.DAY_START_HOUR;
    const officialCount = getFilteredOfficialItemsForDate(dateStr).filter(
      (i) => i.kind !== 'no-practical'
    ).length;
    const isToday = dateStr === getTodayISO();
    const tw = getTeachingWeekForDate(dateStr);

    const parts = [];
    if (isToday) parts.push('Today');
    if (tw) parts.push(tw.label);
    parts.push(`${officialCount} official ${officialCount === 1 ? 'session' : 'sessions'}`);
    parts.push(`${planCount}/${totalHours} planned hours`);
    els.daySummary.textContent = parts.join(' \u00b7 ');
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

    const grid = buildMonthCalendar(year, month, state.selectedDate, true);
    els.miniCalendar.replaceChildren(header, grid);
  }

  function positionForTimeRange(startStr, endStr) {
    const dayStartMin = CONFIG.DAY_START_HOUR * 60;
    const startMin = timeToMinutes(startStr);
    const endMin = timeToMinutes(endStr);
    const topPx = ((startMin - dayStartMin) / 60) * CONFIG.ROW_HEIGHT_PX;
    const heightPx = ((endMin - startMin) / 60) * CONFIG.ROW_HEIGHT_PX;
    return { topPx, heightPx };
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

    // All-day banner (e.g. Module Evaluation on 2027-01-08)
    const allDayEvents = getAllDayEventsForDate(dateStr);
    if (allDayEvents.length > 0) {
      const frag = document.createDocumentFragment();
      allDayEvents.forEach((ev) => {
        const badge = document.createElement('span');
        badge.className = 'all-day-badge';
        badge.textContent = 'All day';
        const text = document.createElement('span');
        text.textContent = ev.title;
        frag.append(badge, text);
      });
      els.dayAllDayBanner.replaceChildren(frag);
      els.dayAllDayBanner.hidden = false;
    } else {
      els.dayAllDayBanner.hidden = true;
      els.dayAllDayBanner.replaceChildren();
    }

    const totalHours = CONFIG.DAY_END_HOUR - CONFIG.DAY_START_HOUR;
    const totalHeightPx = totalHours * CONFIG.ROW_HEIGHT_PX;

    // 1. Time Gutter
    const gutterFrag = document.createDocumentFragment();
    for (let hour = CONFIG.DAY_START_HOUR; hour < CONFIG.DAY_END_HOUR; hour += 1) {
      const div = document.createElement('div');
      div.className = 'gutter-hour';
      div.textContent = `${String(hour).padStart(2, '0')}:00`;
      gutterFrag.appendChild(div);
    }
    els.timeGutter.replaceChildren(gutterFrag);

    // 2. Lane 1 — Official Timetable
    const officialFrag = document.createDocumentFragment();
    els.laneOfficial.style.height = `${totalHeightPx}px`;

    const isTeachingDay = hasAnyOfficialSession(dateStr);
    els.noOfficialNotice.hidden = isTeachingDay;

    if (isTeachingDay) {
      const breaks = [
        { label: 'Tea', start: '10:00', end: '10:15', cls: 'is-tea' },
        { label: 'Lunch', start: '12:15', end: '13:15', cls: 'is-lunch' },
      ];
      breaks.forEach((brk) => {
        const { topPx, heightPx } = positionForTimeRange(brk.start, brk.end);
        const bar = document.createElement('div');
        bar.className = `break-bar ${brk.cls}`;
        bar.style.top = `${topPx}px`;
        bar.style.height = `${heightPx}px`;
        bar.textContent = `${brk.label} ${brk.start}\u2013${brk.end}`;
        officialFrag.appendChild(bar);
      });
    }

    const officialItems = getFilteredOfficialItemsForDate(dateStr);
    officialItems.forEach((item) => {
      const { topPx, heightPx } = positionForTimeRange(item.start, item.end);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'official-card';
      card.style.top = `${topPx + 1}px`;
      card.style.height = `${Math.max(heightPx - 2, 24)}px`;

      if (item.kind === 'no-practical') {
        card.classList.add('is-no-practical');
        card.setAttribute('aria-label', `${item.title}, ${item.start} to ${item.end}`);

        const titleEl = document.createElement('div');
        titleEl.className = 'card-title';
        titleEl.textContent = item.title;

        const metaEl = document.createElement('div');
        metaEl.className = 'card-meta';
        metaEl.textContent = `${item.start}\u2013${item.end} \u00b7 Free to plan`;

        card.append(titleEl, metaEl);
        card.addEventListener('click', () => openOfficialDetailDrawer(item));
        officialFrag.appendChild(card);
        return;
      }

      if (item.kind === 'combined') {
        card.classList.add('is-combined');
        const typeLabel = TYPE_LABELS[item.type] || item.type;
        card.setAttribute(
          'aria-label',
          `${typeLabel}, multiple groups, ${item.start} to ${item.end}. Press to view details`
        );

        const topRow = document.createElement('div');
        topRow.className = 'card-top-row';
        const badge = document.createElement('span');
        badge.className = 'card-type-badge';
        badge.textContent = item.sessionTitle ? `${item.sessionTitle} (${item.start}\u2013${item.end})` : `${typeLabel} (${item.start}\u2013${item.end})`;
        topRow.appendChild(badge);
        card.appendChild(topRow);

        const list = document.createElement('div');
        list.className = 'combined-group-list';

        item.lines.forEach((line) => {
          const subj = line.subject ? SUBJECT_MAP.get(line.subject) : null;
          const lineEl = document.createElement('div');
          lineEl.className = 'combined-group-line';
          if (subj) {
            lineEl.style.borderLeftColor = subj.color;
          }
          const subjLabel = subj ? (line.subLabel ? `${subj.name} (${line.subLabel})` : subj.name) : '';
          const prefix = line.practicalCode ? `Group ${line.group} \u00b7 ${line.practicalCode} ${subjLabel}` : `Group ${line.group} \u00b7 ${subjLabel}`;
          lineEl.textContent = `${prefix} \u00b7 ${line.lecturer} \u00b7 ${line.venue}`;
          list.appendChild(lineEl);
        });

        card.appendChild(list);
        card.addEventListener('click', () => openOfficialDetailDrawer(item));
        officialFrag.appendChild(card);
        return;
      }

      // Single official session
      const subj = item.subject ? SUBJECT_MAP.get(item.subject) : null;
      const typeLabel = TYPE_LABELS[item.type] || item.type;

      if (item.type === 'SDL') {
        card.classList.add('is-sdl');
      } else if (subj) {
        card.style.backgroundColor = subj.color;
        card.style.color = subj.textColor;
      }

      const subjectName = subj ? subj.name : 'Self-directed learning';
      card.setAttribute(
        'aria-label',
        `${typeLabel}, ${item.title}, ${item.start} to ${item.end}, ${subjectName}`
      );

      const topRow = document.createElement('div');
      topRow.className = 'card-top-row';
      const badge = document.createElement('span');
      badge.className = 'card-type-badge';
      badge.textContent = item.subLabel ? `${typeLabel} \u00b7 ${item.subLabel}` : typeLabel;
      topRow.appendChild(badge);

      const titleEl = document.createElement('div');
      titleEl.className = 'card-title';
      titleEl.textContent = item.title;

      card.append(topRow, titleEl);

      if (item.type !== 'SDL') {
        const metaParts = [];
        if (item.lecturers && item.lecturers.length) metaParts.push(item.lecturers.join(', '));
        if (item.venue) metaParts.push(item.venue);
        if (metaParts.length) {
          const metaEl = document.createElement('div');
          metaEl.className = 'card-meta';
          metaEl.textContent = metaParts.join(' \u00b7 ');
          card.appendChild(metaEl);
        }
      }

      card.addEventListener('click', () => openOfficialDetailDrawer(item));
      officialFrag.appendChild(card);
    });

    els.laneOfficial.replaceChildren(officialFrag);

    // 3. Lane 2 — My Plan (Hourly Slots)
    const planEntries = getDayPlanEntries(dateStr);
    const planFrag = document.createDocumentFragment();
    for (let hour = CONFIG.DAY_START_HOUR; hour < CONFIG.DAY_END_HOUR; hour += 1) {
      const entry = planEntries[String(hour)] || { subject: '', note: '' };
      const subj = entry.subject ? SUBJECT_MAP.get(entry.subject) : null;
      const timeRange = formatHourRange(hour);

      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = 'plan-slot-btn';
      slotBtn.dataset.hour = String(hour);

      if (subj) {
        slotBtn.classList.add('has-subject');
        slotBtn.style.backgroundColor = subj.color;
        slotBtn.style.color = subj.textColor;
      }

      const ariaText = subj
        ? `My plan ${timeRange}, ${subj.name}${entry.note ? `, note: ${entry.note}` : ''}. Press to edit`
        : `My plan ${timeRange}, empty. Press to assign subject`;
      slotBtn.setAttribute('aria-label', ariaText);

      const subjEl = document.createElement('span');
      if (subj) {
        subjEl.className = 'plan-slot-subject';
        subjEl.textContent = subj.name;
      } else {
        subjEl.className = 'plan-slot-placeholder';
        subjEl.textContent = '+ Plan';
      }
      slotBtn.appendChild(subjEl);

      if (entry.note && entry.note.trim()) {
        const noteEl = document.createElement('span');
        noteEl.className = 'plan-slot-note';
        noteEl.textContent = entry.note.trim();
        slotBtn.appendChild(noteEl);
      }

      slotBtn.addEventListener('click', () => openPlanSlotDrawer(dateStr, hour));
      planFrag.appendChild(slotBtn);
    }

    els.lanePlan.replaceChildren(planFrag);
    renderMiniCalendar();
  }

  /* ==========================================================================
     Detail Drawer: Official Session & SDL Quick-Fill
     ========================================================================== */
  function openDrawer() {
    els.drawerBackdrop.hidden = false;
    els.detailDrawer.hidden = false;
    els.drawerCloseBtn.focus();
  }

  function closeDrawer() {
    els.drawerBackdrop.hidden = true;
    els.detailDrawer.hidden = true;
  }

  function fillPlanForSDL(dateStr, startStr, endStr, subjectId) {
    const sdlStart = timeToMinutes(startStr);
    const sdlEnd = timeToMinutes(endStr);
    let filledCount = 0;

    for (let hour = CONFIG.DAY_START_HOUR; hour < CONFIG.DAY_END_HOUR; hour += 1) {
      const slotStart = hour * 60;
      const slotEnd = (hour + 1) * 60;
      const overlap = Math.min(sdlEnd, slotEnd) - Math.max(sdlStart, slotStart);
      if (overlap >= 30) {
        updatePlanSlot(dateStr, hour, { subject: subjectId });
        filledCount += 1;
      }
    }

    const subj = SUBJECT_MAP.get(subjectId);
    closeDrawer();
    renderDayView();
    showStatus(`Filled ${filledCount} ${filledCount === 1 ? 'hour' : 'hours'} with ${subj ? subj.name : subjectId}.`);
  }

  function openOfficialDetailDrawer(item) {
    els.drawerBadges.replaceChildren();
    const typeBadge = document.createElement('span');
    typeBadge.className = 'drawer-badge';
    typeBadge.textContent = TYPE_LABELS[item.type] || item.type;
    els.drawerBadges.appendChild(typeBadge);

    if (item.kind === 'single' && item.subject && SUBJECT_MAP.has(item.subject)) {
      const subj = SUBJECT_MAP.get(item.subject);
      const subjBadge = document.createElement('span');
      subjBadge.className = 'drawer-badge';
      subjBadge.style.backgroundColor = subj.color;
      subjBadge.style.color = subj.textColor;
      subjBadge.textContent = item.subLabel ? `${subj.name} \u00b7 ${item.subLabel}` : subj.name;
      els.drawerBadges.appendChild(subjBadge);
    }

    els.drawerTitle.textContent = item.kind === 'combined'
      ? (item.sessionTitle || `${TYPE_LABELS[item.type] || item.type} (All groups)`)
      : item.title;

    const bodyFrag = document.createDocumentFragment();
    const dl = document.createElement('dl');
    dl.className = 'detail-list';

    const addRow = (label, valueNodeOrText) => {
      const wrap = document.createElement('div');
      wrap.className = 'detail-row';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      if (typeof valueNodeOrText === 'string') {
        dd.textContent = valueNodeOrText;
      } else {
        dd.appendChild(valueNodeOrText);
      }
      wrap.append(dt, dd);
      dl.appendChild(wrap);
    };

    addRow('Date & time', `${formatFullDate(item.date)} \u00b7 ${item.start}\u2013${item.end}`);

    if (item.kind === 'single') {
      if (item.lecturers && item.lecturers.length) {
        const fullNames = item.lecturers
          .map((code) => `${resolveLecturerName(item.department, code)} (${code})`)
          .join(', ');
        addRow('Lecturer', fullNames);
      }
      if (item.venue) {
        addRow('Venue', item.venue);
      }
      if (item.topics && item.topics.length) {
        const ul = document.createElement('ul');
        ul.className = 'detail-topics';
        item.topics.forEach((t) => {
          const li = document.createElement('li');
          li.textContent = t;
          ul.appendChild(li);
        });
        addRow('Topics', ul);
      }
      if (item.note) {
        addRow('Notes', item.note);
      }
      bodyFrag.appendChild(dl);

      if (item.type === 'SDL') {
        const sdlBox = document.createElement('div');
        const heading = document.createElement('p');
        heading.className = 'picker-section-title';
        heading.textContent = 'Fill these hours with:';

        const opts = document.createElement('div');
        opts.className = 'picker-options';

        CONFIG.SUBJECTS.forEach((subj) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'picker-option';
          btn.style.backgroundColor = subj.color;
          btn.style.color = subj.textColor;
          btn.textContent = subj.name;
          btn.addEventListener('click', () => fillPlanForSDL(item.date, item.start, item.end, subj.id));
          opts.appendChild(btn);
        });

        sdlBox.append(heading, opts);
        bodyFrag.appendChild(sdlBox);
      }
    } else if (item.kind === 'no-practical') {
      addRow('Details', item.note);
      bodyFrag.appendChild(dl);
    } else if (item.kind === 'combined') {
      bodyFrag.appendChild(dl);

      const groupWrap = document.createElement('div');
      groupWrap.className = 'detail-group-cards';

      item.lines.forEach((line) => {
        const subj = line.subject ? SUBJECT_MAP.get(line.subject) : null;
        const card = document.createElement('div');
        card.className = 'detail-group-card';
        if (subj) card.style.borderLeftColor = subj.color;

        const h4 = document.createElement('h4');
        const subSuffix = line.subLabel ? ` (${line.subLabel})` : '';
        h4.textContent = `Group ${line.group} \u00b7 ${line.title}${subSuffix}`;
        card.appendChild(h4);

        const pLec = document.createElement('p');
        pLec.textContent = `Lecturer: ${resolveLecturerName(line.department, line.lecturer)} (${line.lecturer})`;
        card.appendChild(pLec);

        const pVenue = document.createElement('p');
        pVenue.textContent = `Venue: ${line.venue}`;
        card.appendChild(pVenue);

        if (line.topics && line.topics.length) {
          const pTopics = document.createElement('p');
          pTopics.textContent = `Topics: ${line.topics.join('; ')}`;
          card.appendChild(pTopics);
        }

        groupWrap.appendChild(card);
      });

      if (item.missingGroups && item.missingGroups.length) {
        const noteP = document.createElement('p');
        noteP.className = 'no-official-notice';
        noteP.textContent = `No practical scheduled for Group ${item.missingGroups.join(', ')}.`;
        groupWrap.appendChild(noteP);
      }

      bodyFrag.appendChild(groupWrap);
    }

    els.drawerBody.replaceChildren(bodyFrag);
    openDrawer();
  }

  /* ==========================================================================
     Detail Drawer: Personal Plan Hour Editor
     ========================================================================== */
  function openPlanSlotDrawer(dateStr, hour) {
    const entry = getDayPlanEntries(dateStr)[String(hour)] || { subject: '', note: '' };
    const timeRange = formatHourRange(hour);

    els.drawerBadges.replaceChildren();
    const badge = document.createElement('span');
    badge.className = 'drawer-badge';
    badge.textContent = 'My study plan';
    els.drawerBadges.appendChild(badge);

    els.drawerTitle.textContent = `${timeRange} \u00b7 ${formatShortDate(dateStr)}`;

    const bodyFrag = document.createDocumentFragment();

    const pickerWrap = document.createElement('div');
    const pickerTitle = document.createElement('p');
    pickerTitle.className = 'picker-section-title';
    pickerTitle.textContent = 'Assign subject';

    const opts = document.createElement('div');
    opts.className = 'picker-options';

    CONFIG.SUBJECTS.forEach((subj) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'picker-option';
      if (entry.subject === subj.id) btn.classList.add('is-active');
      btn.style.backgroundColor = subj.color;
      btn.style.color = subj.textColor;
      btn.textContent = subj.name;
      btn.setAttribute('aria-pressed', String(entry.subject === subj.id));
      btn.addEventListener('click', () => {
        updatePlanSlot(dateStr, hour, { subject: subj.id });
        renderDayView();
        openPlanSlotDrawer(dateStr, hour);
      });
      opts.appendChild(btn);
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'picker-option picker-clear';
    clearBtn.textContent = 'Clear slot';
    clearBtn.addEventListener('click', () => {
      updatePlanSlot(dateStr, hour, { subject: '', note: '' });
      renderDayView();
      closeDrawer();
    });
    opts.appendChild(clearBtn);

    pickerWrap.append(pickerTitle, opts);

    const noteWrap = document.createElement('div');
    const noteLabel = document.createElement('label');
    noteLabel.className = 'picker-section-title';
    noteLabel.setAttribute('for', 'drawer-note-input');
    noteLabel.style.display = 'block';
    noteLabel.textContent = 'Optional note';

    const noteInput = document.createElement('input');
    noteInput.id = 'drawer-note-input';
    noteInput.type = 'text';
    noteInput.className = 'slot-note-input';
    noteInput.value = entry.note || '';
    noteInput.placeholder = 'e.g. Haemostasis notes, Past paper';
    noteInput.addEventListener('input', (event) => {
      updatePlanSlot(dateStr, hour, { note: event.target.value });
      renderDayView();
    });

    noteWrap.append(noteLabel, noteInput);

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'btn btn-primary';
    doneBtn.textContent = 'Done';
    doneBtn.addEventListener('click', closeDrawer);

    bodyFrag.append(pickerWrap, noteWrap, doneBtn);
    els.drawerBody.replaceChildren(bodyFrag);
    openDrawer();
  }

  /* ==========================================================================
     Settings & First-Visit Group Dialog
     ========================================================================== */
  function openSettingsModal(isOnboarding = false) {
    els.settingsModalTitle.textContent = isOnboarding ? 'Which groups are you in?' : 'Group Settings';
    els.settingsShowAllBtn.textContent = isOnboarding ? 'Show all groups for now' : 'Reset to All';
    els.tutorialGroupSelect.value = state.groups.tutorial;
    els.practicalGroupSelect.value = state.groups.practical;
    els.settingsBackdrop.hidden = false;
    els.settingsModal.hidden = false;
    els.tutorialGroupSelect.focus();
  }

  function closeSettingsModal() {
    els.settingsBackdrop.hidden = true;
    els.settingsModal.hidden = true;
  }

  function refreshCurrentView() {
    if (state.view === 'day') {
      renderDayView();
    } else {
      renderHomeView();
    }
  }

  /* ==========================================================================
     Navigation
     ========================================================================== */
  function setLaneMode(mode) {
    state.laneMode = mode;
    els.timeGridCard.setAttribute('data-lane-mode', mode);
    els.laneSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      const active = btn.dataset.laneMode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  function openHomeView() {
    resetClearConfirm();
    closeDrawer();
    state.view = 'home';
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
    closeDrawer();
    state.view = 'day';
    state.selectedDate = dateStr;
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
     JSON Export / Import (Personal Plan Only)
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
    link.download = `proper-campaign-2027-my-plan-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showStatus('Personal study plan exported as JSON.');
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
        refreshCurrentView();
        showStatus('Personal study plan imported successfully.');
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
      clearPlanDay(state.selectedDate);
      resetClearConfirm();
      renderDayView();
      showStatus(`Cleared your personal study plan for ${formatShortDate(state.selectedDate)}.`);
    });

    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    });

    els.settingsBtn.addEventListener('click', () => openSettingsModal(false));
    els.settingsCloseBtn.addEventListener('click', () => {
      if (!state.groups.onboarded) {
        state.groups.onboarded = true;
        saveGroups();
      }
      closeSettingsModal();
    });
    els.settingsBackdrop.addEventListener('click', () => {
      if (!state.groups.onboarded) {
        state.groups.onboarded = true;
        saveGroups();
      }
      closeSettingsModal();
    });

    els.settingsForm.addEventListener('submit', (event) => {
      event.preventDefault();
      state.groups.tutorial = els.tutorialGroupSelect.value;
      state.groups.practical = els.practicalGroupSelect.value;
      state.groups.onboarded = true;
      saveGroups();
      closeSettingsModal();
      refreshCurrentView();
      showStatus(`Groups updated: Tutorial ${state.groups.tutorial}, Practical ${state.groups.practical}.`);
    });

    els.settingsShowAllBtn.addEventListener('click', () => {
      state.groups.tutorial = 'All';
      state.groups.practical = 'All';
      state.groups.onboarded = true;
      saveGroups();
      closeSettingsModal();
      refreshCurrentView();
    });

    els.laneSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLaneMode(btn.dataset.laneMode));
    });

    els.drawerCloseBtn.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);

    els.exportBtn.addEventListener('click', handleExport);
    els.importBtn.addEventListener('click', () => els.importFileInput.click());
    els.importFileInput.addEventListener('change', handleImportFile);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!els.detailDrawer.hidden) closeDrawer();
        if (!els.settingsModal.hidden) {
          if (!state.groups.onboarded) {
            state.groups.onboarded = true;
            saveGroups();
          }
          closeSettingsModal();
        }
      }
    });
  }

  function init() {
    validateOfficialData();
    if (MODULE_DATA.MODULE_META.subtitle) {
      els.moduleSubtitle.textContent = MODULE_DATA.MODULE_META.subtitle;
    }
    if (MODULE_DATA.MODULE_META.footer) {
      els.footerSource.textContent = MODULE_DATA.MODULE_META.footer;
    }

    state.schedule = loadSchedule();
    state.groups = loadGroups();
    updateGroupSummaryBadge();
    applyTheme(getPreferredTheme(), false);
    renderLegends();
    bindEvents();
    openHomeView();

    if (!state.groups.onboarded) {
      openSettingsModal(true);
    }
  }

  init();
})();
