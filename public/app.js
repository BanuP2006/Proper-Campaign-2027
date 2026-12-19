(() => {
  'use strict';

  /* ==========================================================================
     Read-Only User Interface (/) — Observe Only
     Loads live settings & official events from /api/timetable
     ========================================================================== */
  const THEME_STORAGE_KEY = 'proper-campaign-2027-theme';
  const GROUPS_STORAGE_KEY = 'proper-campaign-2027-groups-v1';
  const ROW_HEIGHT_PX = 64;

  const SUBJECTS = [
    { id: 'anatomy', name: 'Anatomy', color: '#3B82F6', textColor: '#FFFFFF' },
    { id: 'biochemistry', name: 'Biochemistry', color: '#22C55E', textColor: '#111827' },
    { id: 'physiology', name: 'Physiology', color: '#F97316', textColor: '#111827' },
    { id: 'microbiology', name: 'Microbiology', color: '#14B8A6', textColor: '#111827' },
    { id: 'ospe', name: 'OSPE', color: '#EC4899', textColor: '#FFFFFF' },
    { id: 'kuppi', name: 'Kuppi', color: '#EAB308', textColor: '#111827' },
    { id: 'seq', name: 'SEQ', color: '#EF4444', textColor: '#FFFFFF' },
  ];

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
  const SUBJECT_MAP = new Map(SUBJECTS.map((s) => [s.id, s]));

  const state = {
    user: null,
    settings: {
      site_title: 'Proper campaign 2027',
      module_subtitle: 'Blood, Lymph & Immunology \u00b7 Batch 37 \u00b7 Phase I',
      footer_source: 'Source: Blood, Lymph & Immunology Module \u2013 Batch 37 \u2013 2026 Phase I timetable',
      start_date: '2026-11-09',
      end_date: '2027-01-08',
      day_start: '07:00',
      day_end: '22:00',
      ospe_revision_date: '2027-01-08',
    },
    teachingWeeks: [],
    lecturers: {},
    events: [],
    view: 'home',
    selectedDate: null,
    miniCalYear: null,
    miniCalMonth: null,
    statusTimer: null,
    groups: { tutorial: 'All', practical: 'All' },
  };

  const els = {
    adminPreviewBar: document.getElementById('admin-preview-bar'),
    brandLink: document.getElementById('brand-link'),
    siteTitle: document.getElementById('site-title'),
    moduleSubtitle: document.getElementById('module-subtitle'),
    footerSource: document.getElementById('footer-source'),
    jumpTodayBtn: document.getElementById('jump-today-btn'),
    settingsBtn: document.getElementById('settings-btn'),
    groupSummaryLabel: document.getElementById('group-summary-label'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIcon: document.getElementById('theme-icon'),
    themeLabel: document.getElementById('theme-label'),
    userAccountPill: document.getElementById('user-account-pill'),
    logoutBtn: document.getElementById('logout-btn'),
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
    dayHeading: document.getElementById('day-heading'),
    daySummary: document.getElementById('day-summary'),
    dayAllDayBanner: document.getElementById('day-all-day-banner'),
    noOfficialNotice: document.getElementById('no-official-notice'),
    timeGutter: document.getElementById('time-gutter'),
    laneOfficial: document.getElementById('lane-official'),
    miniCalendar: document.getElementById('mini-calendar'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    detailDrawer: document.getElementById('detail-drawer'),
    drawerBadges: document.getElementById('drawer-badges'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerCloseBtn: document.getElementById('drawer-close-btn'),
    drawerBody: document.getElementById('drawer-body'),
    settingsBackdrop: document.getElementById('settings-backdrop'),
    settingsModal: document.getElementById('settings-modal'),
    settingsCloseBtn: document.getElementById('settings-close-btn'),
    settingsForm: document.getElementById('settings-form'),
    tutorialGroupSelect: document.getElementById('tutorial-group-select'),
    practicalGroupSelect: document.getElementById('practical-group-select'),
    settingsShowAllBtn: document.getElementById('settings-show-all-btn'),
  };

  /* ==========================================================================
     Date / Time Helpers
     ========================================================================== */
  function parseISODate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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
    return dateStr >= state.settings.start_date && dateStr <= state.settings.end_date;
  }

  function timeToMinutes(timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  }

  function getDayStartHour() {
    return Number((state.settings.day_start || '07:00').split(':')[0]);
  }

  function getDayEndHour() {
    return Number((state.settings.day_end || '22:00').split(':')[0]);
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
    return parseISODate(dateStr).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function formatMonthYear(year, month) {
    return new Date(year, month, 1).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
    });
  }

  function getMondayFirstDayIndex(date) {
    return (date.getDay() + 6) % 7;
  }

  function getMonthsInRange() {
    const start = parseISODate(state.settings.start_date);
    const end = parseISODate(state.settings.end_date);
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
    return state.teachingWeeks.find((wk) => dateStr >= wk.start && dateStr <= wk.end) || null;
  }

  function resolveLecturerName(department, code) {
    if (!code) return '';
    const deptMap = department && state.lecturers[department];
    return (deptMap && deptMap[code]) || code;
  }

  /* ==========================================================================
     Theme & Group Filter Preferences
     ========================================================================== */
  const SUN_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  const MOON_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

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

  function loadGroups() {
    try {
      const raw = localStorage.getItem(GROUPS_STORAGE_KEY);
      if (!raw) return { tutorial: 'All', practical: 'All' };
      const parsed = JSON.parse(raw);
      return {
        tutorial: ['All', 'A', 'B', 'C', 'D'].includes(parsed.tutorial) ? parsed.tutorial : 'All',
        practical: ['All', 'A', 'B', 'C'].includes(parsed.practical) ? parsed.practical : 'All',
      };
    } catch {
      return { tutorial: 'All', practical: 'All' };
    }
  }

  function saveGroups() {
    try {
      localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(state.groups));
    } catch {
      // ignore
    }
    updateGroupSummaryBadge();
  }

  function updateGroupSummaryBadge() {
    const { tutorial, practical } = state.groups;
    els.groupSummaryLabel.textContent =
      tutorial === 'All' && practical === 'All'
        ? 'Groups: All'
        : `Tut ${tutorial} \u00b7 Prac ${practical}`;
  }

  function showStatus(msg) {
    if (state.statusTimer) clearTimeout(state.statusTimer);
    els.statusBanner.textContent = msg;
    els.statusBanner.hidden = false;
    state.statusTimer = setTimeout(() => {
      els.statusBanner.hidden = true;
    }, 3500);
  }

  /* ==========================================================================
     Official Events Filtering
     ========================================================================== */
  function getRawEventsForDate(dateStr) {
    return state.events.filter((ev) => ev.date === dateStr);
  }

  function hasAnyOfficialSession(dateStr) {
    return getRawEventsForDate(dateStr).some((ev) => ev.type !== 'EVAL');
  }

  function getAllDayEventsForDate(dateStr) {
    return getRawEventsForDate(dateStr).filter((ev) => ev.type === 'EVAL' || !ev.start || !ev.end);
  }

  function getFilteredItemsForDate(dateStr) {
    const raw = getRawEventsForDate(dateStr).filter((ev) => ev.type !== 'EVAL' && ev.start && ev.end);
    const items = [];
    const groupedBySlot = new Map();

    raw.forEach((ev) => {
      if (ev.wholeBatch || ev.type === 'SDL' || ev.type === 'LECTURE' || ev.type === 'FLIP' || ev.type === 'REVISION') {
        items.push({ kind: 'single', ...ev });
        return;
      }

      if (ev.type === 'TUTORIAL' || ev.type === 'PBT') {
        if (state.groups.tutorial !== 'All') {
          const match = (ev.groupDetails || []).find((g) => g.group === state.groups.tutorial);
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
        if (state.groups.practical !== 'All') {
          const match = (ev.groupDetails || []).find((g) => g.group === state.groups.practical);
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
            });
          } else if ((ev.missingGroups || []).includes(state.groups.practical)) {
            items.push({
              kind: 'no-practical',
              id: `${ev.id}-none-${state.groups.practical}`,
              date: ev.date,
              start: ev.start,
              end: ev.end,
              type: 'PRACTICAL',
              title: 'No practical for your group',
              note: `Group ${state.groups.practical} has no scheduled practical during ${ev.title}.`,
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

  function getSubjectsForDate(dateStr) {
    const items = getFilteredItemsForDate(dateStr);
    const ids = new Set();
    items.forEach((item) => {
      if (item.kind === 'single' && item.subject && SUBJECT_MAP.has(item.subject)) {
        ids.add(item.subject);
      } else if (item.kind === 'combined') {
        item.lines.forEach((line) => {
          if (line.subject && SUBJECT_MAP.has(line.subject)) ids.add(line.subject);
        });
      }
    });
    return SUBJECTS.filter((s) => ids.has(s.id));
  }

  /* ==========================================================================
     Rendering: Legends & Calendar
     ========================================================================== */
  function renderLegends() {
    const build = () => {
      const items = SUBJECTS.map((subject) => {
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
    els.homeLegend.replaceChildren(...build());
    els.dayLegend.replaceChildren(...build());
  }

  function buildMonthCalendar(year, month, selectedDateStr = null, isMini = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'calendar-month-inner';

    const weekdayRow = document.createElement('div');
    weekdayRow.className = 'calendar-weekdays';
    WEEKDAYS.forEach((dayName) => {
      const header = document.createElement('div');
      header.className = 'weekday-header';
      header.textContent = dayName;
      weekdayRow.appendChild(header);
    });
    wrapper.appendChild(weekdayRow);

    const weeksWrap = document.createElement('div');
    weeksWrap.className = 'calendar-weeks';

    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = getMondayFirstDayIndex(firstOfMonth);
    const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;
    const todayISO = getTodayISO();

    for (let weekStart = 0; weekStart < totalCells; weekStart += 7) {
      const rowCells = [];
      let teachingWeek = null;

      for (let col = 0; col < 7; col += 1) {
        const dayNum = weekStart + col - leadingBlanks + 1;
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
          cellsGrid.appendChild(empty);
          return;
        }

        const { dayNum, dateStr } = cell;
        const inRange = isDateInRange(dateStr);
        const isToday = dateStr === todayISO;
        const isSelected = selectedDateStr === dateStr;
        const subjects = inRange ? getSubjectsForDate(dateStr) : [];
        const allDayEvents = inRange ? getAllDayEventsForDate(dateStr) : [];
        const isOspeRev = dateStr === state.settings.ospe_revision_date;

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
        if (isSelected) btn.classList.add('is-selected');

        const numSpan = document.createElement('span');
        numSpan.className = 'date-number';
        numSpan.textContent = String(dayNum);

        const dotsWrap = document.createElement('span');
        dotsWrap.className = 'subject-dots';
        dotsWrap.setAttribute('aria-hidden', 'true');

        subjects.slice(0, 4).forEach((s) => {
          const dot = document.createElement('span');
          dot.className = 'subject-dot is-official';
          dot.style.backgroundColor = s.color;
          dotsWrap.appendChild(dot);
        });
        if (subjects.length > 4) {
          const more = document.createElement('span');
          more.className = 'dots-more';
          more.textContent = `+${subjects.length - 4}`;
          dotsWrap.appendChild(more);
        }

        btn.append(numSpan, dotsWrap);

        if (!isMini && isOspeRev) {
          const ind = document.createElement('span');
          ind.className = 'cell-indicator cell-indicator-ospe';
          ind.textContent = 'OSPE rev';
          btn.appendChild(ind);
        }
        if (!isMini && allDayEvents.length > 0) {
          const evalInd = document.createElement('span');
          evalInd.className = 'cell-indicator cell-indicator-eval';
          evalInd.textContent = 'Eval';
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

  function renderHomeView() {
    els.rangeSummary.textContent = `${formatShortDate(state.settings.start_date)} \u2013 ${formatShortDate(state.settings.end_date)} \u00b7 ${state.settings.day_start}\u2013${state.settings.day_end} daily`;

    const months = getMonthsInRange();
    const fragment = document.createDocumentFragment();
    months.forEach(({ year, month }) => {
      const card = document.createElement('article');
      card.className = 'month-card';
      const title = document.createElement('h3');
      title.className = 'month-title';
      title.textContent = formatMonthYear(year, month);
      card.append(title, buildMonthCalendar(year, month, null, false));
      fragment.appendChild(card);
    });
    els.monthsContainer.replaceChildren(fragment);
  }

  /* ==========================================================================
     Rendering: Day View (Read-Only Official Timetable)
     ========================================================================== */
  function positionForTimeRange(startStr, endStr) {
    const dayStartMin = getDayStartHour() * 60;
    const startMin = timeToMinutes(startStr);
    const endMin = timeToMinutes(endStr);
    return {
      topPx: ((startMin - dayStartMin) / 60) * ROW_HEIGHT_PX,
      heightPx: ((endMin - startMin) / 60) * ROW_HEIGHT_PX,
    };
  }

  function renderMiniCalendar() {
    const months = getMonthsInRange();
    const currentIndex = months.findIndex((m) => m.year === state.miniCalYear && m.month === state.miniCalMonth);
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
    prevBtn.disabled = safeIndex <= 0;
    prevBtn.addEventListener('click', () => {
      state.miniCalYear = months[safeIndex - 1].year;
      state.miniCalMonth = months[safeIndex - 1].month;
      renderMiniCalendar();
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'mini-cal-btn';
    nextBtn.textContent = '\u203A';
    nextBtn.disabled = safeIndex >= months.length - 1;
    nextBtn.addEventListener('click', () => {
      state.miniCalYear = months[safeIndex + 1].year;
      state.miniCalMonth = months[safeIndex + 1].month;
      renderMiniCalendar();
    });

    nav.append(prevBtn, nextBtn);
    header.append(title, nav);
    els.miniCalendar.replaceChildren(header, buildMonthCalendar(year, month, state.selectedDate, true));
  }

  function renderDayView() {
    const dateStr = state.selectedDate;
    if (!dateStr) return;

    els.dayHeading.textContent = formatFullDate(dateStr);
    const items = getFilteredItemsForDate(dateStr);
    const count = items.filter((i) => i.kind !== 'no-practical').length;
    const tw = getTeachingWeekForDate(dateStr);
    const summaryParts = [];
    if (dateStr === getTodayISO()) summaryParts.push('Today');
    if (tw) summaryParts.push(tw.label);
    summaryParts.push(`${count} official ${count === 1 ? 'session' : 'sessions'}`);
    els.daySummary.textContent = summaryParts.join(' \u00b7 ');

    els.prevDayBtn.disabled = !isDateInRange(addDays(dateStr, -1));
    els.nextDayBtn.disabled = !isDateInRange(addDays(dateStr, 1));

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
    }

    const startH = getDayStartHour();
    const endH = getDayEndHour();
    const totalHeightPx = (endH - startH) * ROW_HEIGHT_PX;

    const gutterFrag = document.createDocumentFragment();
    for (let hour = startH; hour < endH; hour += 1) {
      const div = document.createElement('div');
      div.className = 'gutter-hour';
      div.textContent = `${String(hour).padStart(2, '0')}:00`;
      gutterFrag.appendChild(div);
    }
    els.timeGutter.replaceChildren(gutterFrag);

    const officialFrag = document.createDocumentFragment();
    els.laneOfficial.style.height = `${totalHeightPx}px`;

    const isTeachingDay = hasAnyOfficialSession(dateStr);
    els.noOfficialNotice.hidden = isTeachingDay;

    if (isTeachingDay) {
      [
        { label: 'Tea', start: '10:00', end: '10:15', cls: 'is-tea' },
        { label: 'Lunch', start: '12:15', end: '13:15', cls: 'is-lunch' },
      ].forEach((brk) => {
        const { topPx, heightPx } = positionForTimeRange(brk.start, brk.end);
        const bar = document.createElement('div');
        bar.className = `break-bar ${brk.cls}`;
        bar.style.top = `${topPx}px`;
        bar.style.height = `${heightPx}px`;
        bar.textContent = `${brk.label} ${brk.start}\u2013${brk.end}`;
        officialFrag.appendChild(bar);
      });
    }

    items.forEach((item) => {
      const { topPx, heightPx } = positionForTimeRange(item.start, item.end);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'official-card';
      card.style.top = `${topPx + 1}px`;
      card.style.height = `${Math.max(heightPx - 2, 24)}px`;

      if (item.kind === 'no-practical') {
        card.classList.add('is-no-practical');
        const titleEl = document.createElement('div');
        titleEl.className = 'card-title';
        titleEl.textContent = item.title;
        card.appendChild(titleEl);
        card.addEventListener('click', () => openDetailDrawer(item));
        officialFrag.appendChild(card);
        return;
      }

      if (item.kind === 'combined') {
        card.classList.add('is-combined');
        const typeLabel = TYPE_LABELS[item.type] || item.type;
        const topRow = document.createElement('div');
        topRow.className = 'card-top-row';
        const badge = document.createElement('span');
        badge.className = 'card-type-badge';
        badge.textContent = item.sessionTitle
          ? `${item.sessionTitle} (${item.start}\u2013${item.end})`
          : `${typeLabel} (${item.start}\u2013${item.end})`;
        topRow.appendChild(badge);
        card.appendChild(topRow);

        const list = document.createElement('div');
        list.className = 'combined-group-list';
        item.lines.forEach((line) => {
          const subj = line.subject ? SUBJECT_MAP.get(line.subject) : null;
          const lineEl = document.createElement('div');
          lineEl.className = 'combined-group-line';
          if (subj) lineEl.style.borderLeftColor = subj.color;
          const subjLabel = subj ? (line.subLabel ? `${subj.name} (${line.subLabel})` : subj.name) : '';
          const prefix = line.practicalCode
            ? `Group ${line.group} \u00b7 ${line.practicalCode} ${subjLabel}`
            : `Group ${line.group} \u00b7 ${subjLabel}`;
          lineEl.textContent = `${prefix} \u00b7 ${line.lecturer} \u00b7 ${line.venue}`;
          list.appendChild(lineEl);
        });
        card.appendChild(list);
        card.addEventListener('click', () => openDetailDrawer(item));
        officialFrag.appendChild(card);
        return;
      }

      const subj = item.subject ? SUBJECT_MAP.get(item.subject) : null;
      const typeLabel = TYPE_LABELS[item.type] || item.type;
      if (item.type === 'SDL') {
        card.classList.add('is-sdl');
      } else if (subj) {
        card.style.backgroundColor = subj.color;
        card.style.color = subj.textColor;
      }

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

      card.addEventListener('click', () => openDetailDrawer(item));
      officialFrag.appendChild(card);
    });

    els.laneOfficial.replaceChildren(officialFrag);
    renderMiniCalendar();
  }

  /* ==========================================================================
     Read-Only Session Detail Drawer
     ========================================================================== */
  function openDetailDrawer(item) {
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

    els.drawerTitle.textContent =
      item.kind === 'combined'
        ? item.sessionTitle || `${TYPE_LABELS[item.type] || item.type} (All groups)`
        : item.title;

    const frag = document.createDocumentFragment();
    const dl = document.createElement('dl');
    dl.className = 'detail-list';

    const addRow = (label, value) => {
      const row = document.createElement('div');
      row.className = 'detail-row';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      if (typeof value === 'string') dd.textContent = value;
      else dd.appendChild(value);
      row.append(dt, dd);
      dl.appendChild(row);
    };

    addRow('Date & time', `${formatFullDate(item.date)} \u00b7 ${item.start}\u2013${item.end}`);

    if (item.kind === 'single') {
      if (item.lecturers && item.lecturers.length) {
        addRow(
          'Lecturer',
          item.lecturers.map((c) => `${resolveLecturerName(item.department, c)} (${c})`).join(', ')
        );
      }
      if (item.venue) addRow('Venue', item.venue);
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
      if (item.note) addRow('Notes', item.note);
      frag.appendChild(dl);
    } else if (item.kind === 'no-practical') {
      addRow('Details', item.note);
      frag.appendChild(dl);
    } else if (item.kind === 'combined') {
      frag.appendChild(dl);
      const wrap = document.createElement('div');
      wrap.className = 'detail-group-cards';
      item.lines.forEach((line) => {
        const subj = line.subject ? SUBJECT_MAP.get(line.subject) : null;
        const card = document.createElement('div');
        card.className = 'detail-group-card';
        if (subj) card.style.borderLeftColor = subj.color;
        const h4 = document.createElement('h4');
        h4.textContent = `Group ${line.group} \u00b7 ${line.title}${line.subLabel ? ` (${line.subLabel})` : ''}`;
        const pLec = document.createElement('p');
        pLec.textContent = `Lecturer: ${resolveLecturerName(line.department, line.lecturer)} (${line.lecturer})`;
        const pVenue = document.createElement('p');
        pVenue.textContent = `Venue: ${line.venue}`;
        card.append(h4, pLec, pVenue);
        if (line.topics && line.topics.length) {
          const pTopics = document.createElement('p');
          pTopics.textContent = `Topics: ${line.topics.join('; ')}`;
          card.appendChild(pTopics);
        }
        wrap.appendChild(card);
      });
      frag.appendChild(wrap);
    }

    els.drawerBody.replaceChildren(frag);
    els.drawerBackdrop.hidden = false;
    els.detailDrawer.hidden = false;
    els.drawerCloseBtn.focus();
  }

  function closeDrawer() {
    els.drawerBackdrop.hidden = true;
    els.detailDrawer.hidden = true;
  }

  /* ==========================================================================
     Navigation & Events
     ========================================================================== */
  function openHomeView() {
    closeDrawer();
    state.view = 'home';
    els.dayView.hidden = true;
    els.homeView.hidden = false;
    renderHomeView();
  }

  function openDayView(dateStr) {
    if (!isDateInRange(dateStr)) {
      showStatus(`Date ${dateStr} is outside the module range.`);
      return;
    }
    closeDrawer();
    state.view = 'day';
    state.selectedDate = dateStr;
    const parsed = parseISODate(dateStr);
    state.miniCalYear = parsed.getFullYear();
    state.miniCalMonth = parsed.getMonth();
    els.homeView.hidden = true;
    els.dayView.hidden = false;
    renderDayView();
  }

  function bindEvents() {
    els.brandLink.addEventListener('click', (e) => {
      e.preventDefault();
      openHomeView();
    });
    els.jumpTodayBtn.addEventListener('click', () => {
      const today = getTodayISO();
      if (isDateInRange(today)) openDayView(today);
      else showStatus(`Today (${formatShortDate(today)}) is outside the module range.`);
    });
    els.backBtn.addEventListener('click', openHomeView);
    els.prevDayBtn.addEventListener('click', () => {
      const prev = addDays(state.selectedDate, -1);
      if (isDateInRange(prev)) openDayView(prev);
    });
    els.nextDayBtn.addEventListener('click', () => {
      const next = addDays(state.selectedDate, 1);
      if (isDateInRange(next)) openDayView(next);
    });

    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    });

    els.settingsBtn.addEventListener('click', () => {
      els.tutorialGroupSelect.value = state.groups.tutorial;
      els.practicalGroupSelect.value = state.groups.practical;
      els.settingsBackdrop.hidden = false;
      els.settingsModal.hidden = false;
    });
    const closeSettings = () => {
      els.settingsBackdrop.hidden = true;
      els.settingsModal.hidden = true;
    };
    els.settingsCloseBtn.addEventListener('click', closeSettings);
    els.settingsBackdrop.addEventListener('click', closeSettings);
    els.settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      state.groups.tutorial = els.tutorialGroupSelect.value;
      state.groups.practical = els.practicalGroupSelect.value;
      saveGroups();
      closeSettings();
      if (state.view === 'day') renderDayView();
      else renderHomeView();
    });
    els.settingsShowAllBtn.addEventListener('click', () => {
      state.groups = { tutorial: 'All', practical: 'All' };
      saveGroups();
      closeSettings();
      if (state.view === 'day') renderDayView();
      else renderHomeView();
    });

    els.drawerCloseBtn.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);

    els.logoutBtn.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDrawer();
        closeSettings();
      }
    });
  }

  async function init() {
    applyTheme(getPreferredTheme(), false);
    state.groups = loadGroups();
    updateGroupSummaryBadge();
    renderLegends();
    bindEvents();

    const [meRes, ttRes] = await Promise.all([
      fetch('/api/auth/me'),
      fetch('/api/timetable'),
    ]);

    if (meRes.status === 401 || ttRes.status === 401) {
      window.location.href = '/login';
      return;
    }

    const meData = await meRes.json();
    const ttData = await ttRes.json();

    state.user = meData.user;
    state.settings = ttData.settings;
    state.teachingWeeks = ttData.teachingWeeks || [];
    state.lecturers = ttData.lecturers || {};
    state.events = ttData.events || [];

    document.title = state.settings.site_title;
    els.siteTitle.textContent = state.settings.site_title;
    els.moduleSubtitle.textContent = state.settings.module_subtitle;
    els.footerSource.textContent = state.settings.footer_source;
    els.userAccountPill.textContent = state.user.name || state.user.email;
    els.userAccountPill.title = `${state.user.email} (${state.user.role})`;

    if (state.user.role === 'admin') {
      els.adminPreviewBar.hidden = false;
    }

    openHomeView();
  }

  init();
})();
