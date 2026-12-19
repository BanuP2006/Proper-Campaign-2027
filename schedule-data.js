(() => {
  'use strict';

  /* ==========================================================================
     Blood, Lymph & Immunology Module – Batch 37 – 2026 Phase I
     Official Faculty Schedule Data (Read-Only)
     ========================================================================== */

  const MODULE_META = {
    subtitle: 'Blood, Lymph & Immunology \u00b7 Batch 37 \u00b7 Phase I',
    footer: 'Source: Blood, Lymph & Immunology Module \u2013 Batch 37 \u2013 2026 Phase I timetable',
    ospeRevisionDate: '2027-01-08',
  };

  const TEACHING_WEEKS = [
    { label: 'Wk 1', start: '2026-11-09', end: '2026-11-13' },
    { label: 'Wk 2', start: '2026-12-14', end: '2026-12-18' },
    { label: 'Wk 3', start: '2026-12-28', end: '2027-01-01' },
    { label: 'Wk 4', start: '2027-01-04', end: '2027-01-08' },
  ];

  // Keyed by department first because "DW" maps to two different lecturers
  const LECTURERS = {
    Anatomy: {
      AK: 'Prof. Aranjan Karunanayake',
      VA: 'Prof. Vasitha Abeysuriya',
      KAS: 'Dr. K.A. Salvin',
      PF: 'Dr. P. Fernando',
      LR: 'Dr. L. Ranaweera',
      SRS: 'Dr. Shirom Siriwardena',
      PP: 'Dr. P. Padeniya',
      SW: 'Dr. Sameera Wijewardana',
    },
    Physiology: {
      ND: 'Prof. N.M. Devanarayana',
      DDS: 'Prof. Deepthi de Silva',
      DK: 'Prof. Dulani Kottahachchi',
      DW: 'Dr. Dilesha Wadasingha',
      TW: 'Dr. Tania Warnakulasuriya',
      DL: 'Dr. Dunya Luke',
    },
    Biochemistry: {
      SC: 'Prof. Sureka Chakrawarthy',
      WS: 'Dr. W. Subasinghe',
      TBW: 'Dr. Thusitha Wickremasinghe',
      NY: 'Dr. J.W.N. Yasara',
      DG: 'Dr. K.A.D.C. Gunasekara',
    },
    Microbiology: {
      LW: 'Prof. Lakmini Wijesuriya',
      NB: 'Dr. N. Badanasinghe',
      CP: 'Dr. Chethana Pemasiri',
      IF: 'Dr. Indira Fonseka',
      DW: 'Dr. Dharunee Weerakoon',
      GG: 'Dr. Gayana Gunnarathna',
    },
  };

  const PRACTICAL_DEFS = {
    P1: {
      code: 'P1',
      number: 1,
      title: 'Practical 1 \u2013 Physiology',
      subject: 'physiology',
      subLabel: '',
      department: 'Physiology',
      lecturer: 'DK',
      venue: 'Physiology Lab',
      topics: [
        'Taking finger prick blood',
        'Making and staining a blood film',
        'Packed cell volume / Osmotic fragility',
      ],
    },
    P2: {
      code: 'P2',
      number: 2,
      title: 'Practical 2 \u2013 Anatomy',
      subject: 'anatomy',
      subLabel: 'Histology',
      department: 'Anatomy',
      lecturer: 'LR',
      venue: 'Virtual Lab',
      topics: [
        'Examination of normal blood film',
        'Immature and abnormal red cells and white cells (histology)',
      ],
    },
    P3: {
      code: 'P3',
      number: 3,
      title: 'Practical 3 \u2013 Anatomy',
      subject: 'anatomy',
      subLabel: 'Gross Anatomy',
      department: 'Anatomy',
      lecturer: 'KAS',
      venue: 'Anatomy Dissection Theatre',
      topics: ['Lymphoid organs (gross anatomy)'],
    },
    P4: {
      code: 'P4',
      number: 4,
      title: 'Practical 4 \u2013 Physiology',
      subject: 'physiology',
      subLabel: '',
      department: 'Physiology',
      lecturer: 'DL',
      venue: 'Physiology Lab',
      topics: [
        'Examination of blood film',
        'White cell count',
        'Differential count/ESR',
      ],
    },
    P5: {
      code: 'P5',
      number: 5,
      title: 'Practical 5 \u2013 Biochemistry',
      subject: 'biochemistry',
      subLabel: '',
      department: 'Biochemistry',
      lecturer: 'NY',
      venue: 'Biochemistry Lab',
      topics: ['Hb and serum iron analysis'],
    },
    P6: {
      code: 'P6',
      number: 6,
      title: 'Practical 6 \u2013 Anatomy',
      subject: 'anatomy',
      subLabel: 'Histology',
      department: 'Anatomy',
      lecturer: 'PP',
      venue: 'Health Data Science Unit Laboratory 02 / Virtual Lab',
      topics: ['Lymphoid organs (histology)'],
    },
    P7: {
      code: 'P7',
      number: 7,
      title: 'Practical 7 \u2013 Physiology',
      subject: 'physiology',
      subLabel: '',
      department: 'Physiology',
      lecturer: 'TW',
      venue: 'Physiology Lab',
      topics: [
        'Bleeding time, Clotting time, Hess test',
        'Blood grouping and cross-matching',
      ],
    },
    P8: {
      code: 'P8',
      number: 8,
      title: 'Practical 8 \u2013 Biochemistry',
      subject: 'biochemistry',
      subLabel: '',
      department: 'Biochemistry',
      lecturer: 'WS',
      venue: 'Biochemistry Lab',
      topics: ['Tests for jaundice'],
    },
  };

  let eventCounter = 1;
  function nextId(prefix) {
    const id = `${prefix}-${eventCounter}`;
    eventCounter += 1;
    return id;
  }

  function makeLecture(date, start, end, subject, department, title, lecturers, venue = 'Main Auditorium', subLabel = '') {
    return {
      id: nextId('lec'),
      date,
      start,
      end,
      type: 'LECTURE',
      subject,
      subLabel,
      department,
      title,
      lecturers: Array.isArray(lecturers) ? lecturers : [lecturers],
      venue,
      topics: [],
      groupDetails: [],
      missingGroups: [],
      wholeBatch: true,
      note: '',
    };
  }

  function makeSDL(date, start, end) {
    return {
      id: nextId('sdl'),
      date,
      start,
      end,
      type: 'SDL',
      subject: null,
      subLabel: '',
      department: '',
      title: 'SDL \u2013 self-directed learning',
      lecturers: [],
      venue: '',
      topics: [],
      groupDetails: [],
      missingGroups: [],
      wholeBatch: true,
      note: '',
    };
  }

  function makeFlip(date, start, end, subject, department, title, lecturers, venue) {
    return {
      id: nextId('flip'),
      date,
      start,
      end,
      type: 'FLIP',
      subject,
      subLabel: '',
      department,
      title,
      lecturers: Array.isArray(lecturers) ? lecturers : [lecturers],
      venue,
      topics: [],
      groupDetails: [],
      missingGroups: [],
      wholeBatch: true,
      note: '',
    };
  }

  function makeTutorialSlot(code, title, type, subject, department, date, start, end, topics, groupPairs, subLabel = '') {
    return {
      id: nextId(code.toLowerCase()),
      date,
      start,
      end,
      type,
      subject,
      subLabel,
      department,
      title,
      lecturers: [],
      venue: '',
      topics,
      groupDetails: groupPairs.map(([group, lecturer, venue]) => ({
        group,
        lecturer,
        venue,
        subject,
        subLabel,
        department,
        title,
        topics,
      })),
      missingGroups: [],
      wholeBatch: false,
      note: '',
    };
  }

  function makePracticalRotation(date, sessionLabel, assignments, missingGroups = []) {
    const groupDetails = assignments.map(([group, pCode]) => {
      const def = PRACTICAL_DEFS[pCode];
      return {
        group,
        practicalCode: def.code,
        title: def.title,
        subject: def.subject,
        subLabel: def.subLabel,
        department: def.department,
        lecturer: def.lecturer,
        venue: def.venue,
        topics: def.topics,
      };
    });

    return {
      id: nextId('prac'),
      date,
      start: '13:15',
      end: '16:15',
      type: 'PRACTICAL',
      subject: null,
      subLabel: '',
      department: '',
      title: `Practical ${sessionLabel}`,
      lecturers: [],
      venue: '',
      topics: [],
      groupDetails,
      missingGroups,
      wholeBatch: false,
      note: '',
    };
  }

  const EVENTS = [
    /* ================= WEEK 1: 2026-11-09 to 2026-11-13 ================= */
    // 2026-11-09 Mon
    makeLecture('2026-11-09', '08:00', '09:00', 'physiology', 'Physiology', 'Introduction to the module', 'ND'),
    makeLecture('2026-11-09', '09:00', '10:00', 'anatomy', 'Anatomy', 'Morphology of stem cells', 'AK'),
    makeLecture('2026-11-09', '10:15', '11:15', 'biochemistry', 'Biochemistry', 'Haemoglobin \u2013 I', 'NY'),
    makeLecture('2026-11-09', '11:15', '12:15', 'biochemistry', 'Biochemistry', 'Haemoglobin \u2013 II', 'NY'),
    makeSDL('2026-11-09', '13:15', '16:15'),

    // 2026-11-10 Tue
    makeLecture('2026-11-10', '08:00', '09:00', 'physiology', 'Physiology', 'Erythropoiesis', 'TW'),
    makeLecture('2026-11-10', '09:00', '10:00', 'anatomy', 'Anatomy', 'RBC \u2013 structure and function', 'PF'),
    makeLecture('2026-11-10', '10:15', '11:15', 'anatomy', 'Anatomy', 'White blood cells', 'LR'),
    makeSDL('2026-11-10', '11:15', '12:15'),
    makeSDL('2026-11-10', '13:15', '16:15'),

    // 2026-11-11 Wed
    makeLecture('2026-11-11', '08:00', '09:00', 'biochemistry', 'Biochemistry', 'Plasma Proteins I', 'SC'),
    makeLecture('2026-11-11', '09:00', '10:00', 'biochemistry', 'Biochemistry', 'Plasma Proteins II', 'SC'),
    makeLecture('2026-11-11', '10:15', '11:15', 'physiology', 'Physiology', 'Red Cell indices and ESR', 'TW'),
    makeSDL('2026-11-11', '11:15', '12:15'),
    makeSDL('2026-11-11', '13:15', '16:15'),

    // 2026-11-12 Thu
    makeSDL('2026-11-12', '08:00', '09:00'),
    makeLecture('2026-11-12', '09:00', '10:00', 'physiology', 'Physiology', 'Anaemia 1', 'DL'),
    makeLecture('2026-11-12', '10:15', '11:15', 'physiology', 'Physiology', 'Anaemia 2', 'DL'),
    makeSDL('2026-11-12', '11:15', '12:15'),
    makeSDL('2026-11-12', '13:15', '16:15'),

    // 2026-11-13 Fri
    makeLecture('2026-11-13', '08:00', '09:00', 'physiology', 'Physiology', 'Anaemia 3', 'DL'),
    makeLecture('2026-11-13', '09:00', '10:00', 'physiology', 'Physiology', 'Anaemia 4', 'DL'),
    makeLecture('2026-11-13', '10:15', '11:15', 'anatomy', 'Anatomy', 'Lymphoid Organs I \u2013 Histology (flip class session)', 'PP', 'Main Auditorium', 'Histology'),
    makeLecture('2026-11-13', '11:15', '12:15', 'anatomy', 'Anatomy', 'Lymphoid Organs II \u2013 Histology (flip class session)', 'PP', 'Main Auditorium', 'Histology'),
    makeSDL('2026-11-13', '13:15', '16:15'),

    /* ================= WEEK 2: 2026-12-14 to 2026-12-18 ================= */
    // 2026-12-14 Mon
    makeLecture('2026-12-14', '08:00', '09:00', 'biochemistry', 'Biochemistry', 'Haem synthesis and porphyrias', 'SC'),
    makeLecture('2026-12-14', '09:00', '10:00', 'biochemistry', 'Biochemistry', 'Iron Metabolism \u2013 1', 'WS'),
    makeTutorialSlot(
      'T1', 'Tutorial 1 \u2013 Anatomy', 'TUTORIAL', 'anatomy', 'Anatomy',
      '2026-12-14', '10:15', '11:15',
      ['Haemopoiesis', 'Red cell structure and function'],
      [['A', 'AK', 'A20-003'], ['B', 'KAS', 'A20-004']]
    ),
    makeTutorialSlot(
      'T2', 'Tutorial 2 \u2013 Physiology', 'TUTORIAL', 'physiology', 'Physiology',
      '2026-12-14', '10:15', '11:15',
      ['Anemia'],
      [['C', 'DW', 'A20-005'], ['D', 'DL', 'A20-107']]
    ),
    makeTutorialSlot(
      'T1', 'Tutorial 1 \u2013 Anatomy', 'TUTORIAL', 'anatomy', 'Anatomy',
      '2026-12-14', '11:15', '12:15',
      ['Haemopoiesis', 'Red cell structure and function'],
      [['C', 'AK', 'A20-003'], ['D', 'KAS', 'A20-004']]
    ),
    makeTutorialSlot(
      'T2', 'Tutorial 2 \u2013 Physiology', 'TUTORIAL', 'physiology', 'Physiology',
      '2026-12-14', '11:15', '12:15',
      ['Anemia'],
      [['A', 'DW', 'A20-005'], ['B', 'DL', 'A20-107']]
    ),
    makeSDL('2026-12-14', '13:15', '16:15'),

    // 2026-12-15 Tue
    makeLecture('2026-12-15', '08:00', '09:00', 'physiology', 'Physiology', 'Introduction to Haemostasis', 'ND'),
    makeLecture('2026-12-15', '09:00', '10:00', 'physiology', 'Physiology', 'Platelet structure and function', 'ND'),
    makeLecture('2026-12-15', '10:15', '11:15', 'biochemistry', 'Biochemistry', 'Iron Metabolism \u2013 2', 'WS'),
    makeLecture('2026-12-15', '11:15', '12:15', 'biochemistry', 'Biochemistry', 'B12 Metabolism', 'WS'),
    makePracticalRotation('2026-12-15', 'Session 1', [['A', 'P3'], ['B', 'P2'], ['C', 'P1']]),

    // 2026-12-16 Wed
    makeLecture('2026-12-16', '08:00', '09:00', 'physiology', 'Physiology', 'Clotting Mechanisms', 'ND'),
    makeLecture('2026-12-16', '09:00', '10:00', 'physiology', 'Physiology', 'Anticlotting mechanisms and Fibrinolytic System', 'ND'),
    makeLecture('2026-12-16', '10:15', '11:15', 'biochemistry', 'Biochemistry', 'Red cell catabolism and Jaundice \u2013 I', 'SC'),
    makeLecture('2026-12-16', '11:15', '12:15', 'biochemistry', 'Biochemistry', 'Red cell catabolism and Jaundice \u2013 II', 'SC'),
    makePracticalRotation('2026-12-16', 'Session 1', [['A', 'P1'], ['B', 'P3'], ['C', 'P2']]),

    // 2026-12-17 Thu (11:15-12:15 intentionally blank)
    makeFlip('2026-12-17', '08:00', '09:00', 'physiology', 'Physiology', 'Flip Classroom Session 1 \u2013 Lessons: Haemostatic Abnormalities (online)', 'ND', 'Online'),
    makeFlip('2026-12-17', '09:00', '10:00', 'physiology', 'Physiology', 'Flip Classroom Session 1 \u2013 Lessons: Haemostatic Abnormalities (online)', 'ND', 'Online'),
    makeFlip('2026-12-17', '10:15', '11:15', 'physiology', 'Physiology', 'Flip Classroom Session 1 \u2013 Lessons: Haemostatic Abnormalities (online)', 'ND', 'Online'),
    makePracticalRotation('2026-12-17', 'Session 1', [['A', 'P2'], ['B', 'P1'], ['C', 'P3']]),

    // 2026-12-18 Fri
    makeSDL('2026-12-18', '08:00', '09:00'),
    makeSDL('2026-12-18', '09:00', '10:00'),
    makeTutorialSlot(
      'T3', 'Tutorial 3 \u2013 Biochemistry', 'TUTORIAL', 'biochemistry', 'Biochemistry',
      '2026-12-18', '10:15', '11:15',
      ['Hb structure', 'Iron and B12 metabolism'],
      [['A', 'NY', 'A20-003'], ['B', 'WS', 'A20-004']]
    ),
    makeTutorialSlot(
      'T3', 'Tutorial 3 \u2013 Biochemistry', 'TUTORIAL', 'biochemistry', 'Biochemistry',
      '2026-12-18', '11:15', '12:15',
      ['Hb structure', 'Iron and B12 metabolism'],
      [['C', 'NY', 'A20-003'], ['D', 'WS', 'A20-004']]
    ),
    makeSDL('2026-12-18', '13:15', '16:15'),

    /* ================= WEEK 3: 2026-12-28 to 2027-01-01 ================= */
    // 2026-12-28 Mon
    makeSDL('2026-12-28', '08:00', '09:00'),
    makeLecture('2026-12-28', '09:00', '10:00', 'biochemistry', 'Biochemistry', 'Immunoglobulins \u2013 structure and function', 'TBW'),
    makeTutorialSlot(
      'T4', 'Tutorial 4 \u2013 Biochemistry', 'TUTORIAL', 'biochemistry', 'Biochemistry',
      '2026-12-28', '10:15', '11:15',
      ['Hb synthesis & porphyria, red cell catabolism', 'Jaundice and Plasma proteins'],
      [['C', 'SC', 'A20-005'], ['D', 'DG', 'A20-107']]
    ),
    makeTutorialSlot(
      'T5', 'Tutorial 5 \u2013 Anatomy', 'TUTORIAL', 'anatomy', 'Anatomy',
      '2026-12-28', '10:15', '11:15',
      ['Lymphoid organs'],
      [['A', 'LR', 'A20-003'], ['B', 'PF', 'A20-004']]
    ),
    makeTutorialSlot(
      'T4', 'Tutorial 4 \u2013 Biochemistry', 'TUTORIAL', 'biochemistry', 'Biochemistry',
      '2026-12-28', '11:15', '12:15',
      ['Hb synthesis & porphyria, red cell catabolism', 'Jaundice and Plasma proteins'],
      [['A', 'SC', 'A20-005'], ['B', 'DG', 'A20-107']]
    ),
    makeTutorialSlot(
      'T5', 'Tutorial 5 \u2013 Anatomy', 'TUTORIAL', 'anatomy', 'Anatomy',
      '2026-12-28', '11:15', '12:15',
      ['Lymphoid organs'],
      [['C', 'LR', 'A20-003'], ['D', 'PF', 'A20-004']]
    ),
    makeFlip('2026-12-28', '13:15', '16:15', 'physiology', 'Physiology', 'Flip Classroom Session 2 \u2013 Lessons: Haemostatic Abnormalities (online) + Quiz', 'ND', 'Online'),

    // 2026-12-29 Tue (11:15-12:15 intentionally blank)
    makeSDL('2026-12-29', '08:00', '09:00'),
    makeSDL('2026-12-29', '09:00', '10:00'),
    makeFlip('2026-12-29', '10:15', '11:15', 'physiology', 'Physiology', 'Flip Classroom Session 3 \u2013 Haemostatic Abnormalities: discussion and problem-solving (physical)', 'ND', '(venue not stated)'),
    makePracticalRotation('2026-12-29', 'Session 2', [['A', 'P5'], ['B', 'P6'], ['C', 'P4']]),

    // 2026-12-30 Wed
    makeLecture('2026-12-30', '08:00', '09:00', 'physiology', 'Physiology', 'Principles of transfusion I', 'TW'),
    makeLecture('2026-12-30', '09:00', '10:00', 'physiology', 'Physiology', 'Principles of transfusion II', 'TW'),
    makeSDL('2026-12-30', '10:15', '11:15'),
    makeSDL('2026-12-30', '11:15', '12:15'),
    makePracticalRotation('2026-12-30', 'Session 2', [['A', 'P4'], ['B', 'P5'], ['C', 'P6']]),

    // 2026-12-31 Thu
    makeSDL('2026-12-31', '08:00', '09:00'),
    makeSDL('2026-12-31', '09:00', '10:00'),
    makeTutorialSlot(
      'T6', 'Tutorial 6 \u2013 Physiology', 'TUTORIAL', 'physiology', 'Physiology',
      '2026-12-31', '10:15', '11:15',
      ['Clotting and Bleeding'],
      [['A', 'DK', 'A20-003'], ['B', 'ND', 'A20-004']]
    ),
    makeTutorialSlot(
      'T6', 'Tutorial 6 \u2013 Physiology', 'TUTORIAL', 'physiology', 'Physiology',
      '2026-12-31', '11:15', '12:15',
      ['Clotting and Bleeding'],
      [['C', 'DK', 'A20-003'], ['D', 'ND', 'A20-004']]
    ),
    makePracticalRotation('2026-12-31', 'Session 2', [['A', 'P6'], ['B', 'P4'], ['C', 'P5']]),

    // 2027-01-01 Fri
    makeSDL('2027-01-01', '08:00', '09:00'),
    {
      id: nextId('t7'),
      date: '2027-01-01',
      start: '09:00',
      end: '12:15',
      type: 'TUTORIAL',
      subject: 'physiology',
      subLabel: '',
      department: 'Physiology',
      title: 'Tutorial 7 \u2013 Blood module revision tutorial and question discussion (all physiology content)',
      lecturers: ['ND'],
      venue: 'Main Auditorium',
      topics: ['All physiology content'],
      groupDetails: [],
      missingGroups: [],
      wholeBatch: true,
      note: 'Whole batch session',
    },
    makeSDL('2027-01-01', '13:15', '16:15'),

    /* ================= WEEK 4: 2027-01-04 to 2027-01-08 ================= */
    // 2027-01-04 Mon (13:15-16:15 intentionally blank)
    makeSDL('2027-01-04', '08:00', '09:00'),
    makeLecture('2027-01-04', '09:00', '10:00', 'microbiology', 'Microbiology', 'Overview of the immune system', 'NB'),
    makeLecture('2027-01-04', '10:15', '11:15', 'microbiology', 'Microbiology', 'Innate Immunity', 'NB'),
    makeLecture('2027-01-04', '11:15', '12:15', 'microbiology', 'Microbiology', 'Complement', 'IF'),

    // 2027-01-05 Tue
    makeSDL('2027-01-05', '08:00', '09:00'),
    makeLecture('2027-01-05', '09:00', '10:00', 'microbiology', 'Microbiology', 'Cytokines and Acute Phase Proteins', 'LW'),
    makeLecture('2027-01-05', '10:15', '11:15', 'microbiology', 'Microbiology', 'Lymphocyte subsets & Antigen presentation', 'GG'),
    makeLecture('2027-01-05', '11:15', '12:15', 'microbiology', 'Microbiology', 'Antigen presentation and cell mediated immune response', 'NB'),
    makePracticalRotation('2027-01-05', 'Session 3', [['A', 'P7'], ['C', 'P8']], ['B']),

    // 2027-01-06 Wed
    makeLecture('2027-01-06', '08:00', '09:00', 'microbiology', 'Microbiology', 'Humoral Immune Response', 'NB'),
    makeLecture('2027-01-06', '09:00', '10:00', 'microbiology', 'Microbiology', 'Immune Regulation', 'IF'),
    makeTutorialSlot(
      'T8', 'Tutorial 8 \u2013 Microbiology', 'TUTORIAL', 'microbiology', 'Microbiology',
      '2027-01-06', '10:15', '11:15',
      ['Innate immunity', 'Complement and cytokines'],
      [['A', 'DW', 'A20-003'], ['B', 'LW', 'A20-004']],
      'Immunology'
    ),
    makeTutorialSlot(
      'T8', 'Tutorial 8 \u2013 Microbiology', 'TUTORIAL', 'microbiology', 'Microbiology',
      '2027-01-06', '11:15', '12:15',
      ['Innate immunity', 'Complement and cytokines'],
      [['C', 'LW', 'A20-003'], ['D', 'DW', 'A20-004']],
      'Immunology'
    ),
    makePracticalRotation('2027-01-06', 'Session 3', [['B', 'P7'], ['A', 'P8']], ['C']),

    // 2027-01-07 Thu
    makeTutorialSlot(
      'T9', 'Tutorial 9 \u2013 Microbiology', 'TUTORIAL', 'microbiology', 'Microbiology',
      '2027-01-07', '08:00', '09:00',
      ['Antibody response', 'Cell mediated immune response'],
      [['A', 'GG', 'A20-003'], ['B', 'NB', 'A20-004']],
      'Immunology'
    ),
    makeTutorialSlot(
      'T9', 'Tutorial 9 \u2013 Microbiology', 'TUTORIAL', 'microbiology', 'Microbiology',
      '2027-01-07', '09:00', '10:00',
      ['Antibody response', 'Cell mediated immune response'],
      [['D', 'NB', 'A20-003'], ['C', 'GG', 'A20-004']],
      'Immunology'
    ),
    makeTutorialSlot(
      'PBT', 'Problem-Based Tutorial \u2013 Physiology', 'PBT', 'physiology', 'Physiology',
      '2027-01-07', '10:15', '11:15',
      ['Anaemia and blood transfusion'],
      [['A', 'TW', 'A20-003'], ['B', 'DL', 'A20-004']]
    ),
    makeTutorialSlot(
      'PBT', 'Problem-Based Tutorial \u2013 Physiology', 'PBT', 'physiology', 'Physiology',
      '2027-01-07', '11:15', '12:15',
      ['Anaemia and blood transfusion'],
      [['C', 'TW', 'A20-003'], ['D', 'DL', 'A20-004']]
    ),
    makePracticalRotation('2027-01-07', 'Session 3', [['C', 'P7'], ['B', 'P8']], ['A']),

    // 2027-01-08 Fri
    {
      id: nextId('rev'),
      date: '2027-01-08',
      start: '08:00',
      end: '12:15',
      type: 'REVISION',
      subject: 'ospe',
      subLabel: '',
      department: 'Physiology',
      title: 'Revision OSPE \u2013 Blood module (all practicals)',
      lecturers: ['ND'],
      venue: 'Main Auditorium',
      topics: ['All practicals'],
      groupDetails: [],
      missingGroups: [],
      wholeBatch: true,
      note: 'Whole batch session',
    },
    makeSDL('2027-01-08', '13:15', '16:15'),
    {
      id: nextId('eval'),
      date: '2027-01-08',
      start: null,
      end: null,
      type: 'EVAL',
      subject: null,
      subLabel: '',
      department: '',
      title: 'Module Evaluation (time not specified)',
      lecturers: [],
      venue: '',
      topics: [],
      groupDetails: [],
      missingGroups: [],
      wholeBatch: true,
      note: 'Scheduled on 2027-01-08; time not specified in source timetable.',
    },
  ];

  window.MODULE_SCHEDULE_DATA = {
    MODULE_META,
    TEACHING_WEEKS,
    LECTURERS,
    EVENTS,
  };
})();
