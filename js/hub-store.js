/* ==========================================================================
   Kostanay BIL v2.3 — Student Hub Workspace Store & Grade Calculator
   - Strict separation between Guest Demo and Live Accounts (ZERO demo leaks!)
   - Exact Senior 9A & Junior 7-8 45-min timetable models
   - Real BilimClass homework, attestations (quarter1..4), credit (Зачёт), & FO/BJB/TJB
   - Real bil.org.kz BTS, KBO, PET/KET, TSS exam results with per-subject breakdowns
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});
  const WORKSPACE_KEY = 'kbil_workspace_v2';

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createEmptyExams() {
    return {
      source: 'none',
      bts: [],
      kbo: { subject: null, rounds: [] },
      pet: null,
      tss: null,
      other: [],
    };
  }

  function createSeniorTimetable() {
    return {
      1: [
        { num: 1, nm: { kz: 'Қазақ тілі (ҚЗТЛ)', ru: 'Казахский язык (ҚЗТЛ)', en: 'Kazakh Language' }, rm: '202', teacher: { kz: 'Ахметова Г.С.', ru: 'Ахметова Г.С.', en: 'Akhmetova G.S.' }, st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Қазақ тілі (ҚЗТЛ)', ru: 'Казахский язык (ҚЗТЛ)', en: 'Kazakh Language' }, rm: '202', teacher: { kz: 'Ахметова Г.С.', ru: 'Ахметова Г.С.', en: 'Akhmetova G.S.' }, st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '113', teacher: { kz: 'Нұрланова А.Т.', ru: 'Нурланова А.Т.', en: 'Nurlanova A.T.' }, st: '10:35', en: '11:20' },
        { num: 4, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '113', teacher: { kz: 'Нұрланова А.Т.', ru: 'Нурланова А.Т.', en: 'Nurlanova A.T.' }, st: '11:25', en: '12:10' },
        { num: 5, nm: { kz: 'Информатика (ИНФ)', ru: 'Информатика (ИНФ)', en: 'Computer Science' }, rm: '407', teacher: { kz: 'Қайратұлы Д.', ru: 'Кайратулы Д.', en: 'Kairatuly D.' }, st: '12:15', en: '13:00' },
        { num: 6, nm: { kz: 'Орыс тілі мен әдебиеті', ru: 'Русский язык и литература', en: 'Russian Language & Lit.' }, rm: '404', teacher: { kz: 'Иванова Е.В.', ru: 'Иванова Е.В.', en: 'Ivanova E.V.' }, st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Орыс тілі мен әдебиеті', ru: 'Русский язык и литература', en: 'Russian Language & Lit.' }, rm: '404', teacher: { kz: 'Иванова Е.В.', ru: 'Иванова Е.В.', en: 'Ivanova E.V.' }, st: '14:40', en: '15:25' },
        { num: 8, nm: { kz: 'Graphic Design (Ф GD)', ru: 'Graphic Design (Ф GD)', en: 'Graphic Design Elective' }, rm: '407', teacher: { kz: 'Қайратұлы Д.', ru: 'Кайратулы Д.', en: 'Kairatuly D.' }, st: '15:30', en: '16:15' },
      ],
      2: [
        { num: 1, nm: { kz: 'Сынып сағаты (Сс)', ru: 'Классный час (Сс)', en: 'Homeroom' }, rm: '308', teacher: { kz: 'Секен Е.', ru: 'Секен Е.', en: 'Seken E.' }, st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Геометрия (ГМТ)', ru: 'Геометрия (ГМТ)', en: 'Geometry' }, rm: '308', teacher: { kz: 'Секен Е.', ru: 'Секен Е.', en: 'Seken E.' }, st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Қазақстан тарихы', ru: 'История Казахстана', en: 'History of Kazakhstan' }, rm: '303', teacher: { kz: 'Бекмағамбетова М.', ru: 'Бекмагамбетова М.', en: 'Bekmagambetova M.' }, st: '10:35', en: '11:20' },
        { num: 4, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: { kz: 'Йылмаз М.', ru: 'Йылмаз М.', en: 'Yilmaz M.' }, st: '11:25', en: '12:10' },
        { num: 5, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: { kz: 'Йылмаз М.', ru: 'Йылмаз М.', en: 'Yilmaz M.' }, st: '12:15', en: '13:00' },
        { num: 6, nm: { kz: 'Физика (ФИЗ)', ru: 'Физика (ФИЗ)', en: 'Physics' }, rm: '307', teacher: { kz: 'Оспанов Б.М.', ru: 'Оспанов Б.М.', en: 'Ospanov B.M.' }, st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Физика (ФИЗ)', ru: 'Физика (ФИЗ)', en: 'Physics' }, rm: '307', teacher: { kz: 'Оспанов Б.М.', ru: 'Оспанов Б.М.', en: 'Ospanov B.M.' }, st: '14:40', en: '15:25' },
      ],
      3: [
        { num: 1, nm: { kz: 'Биология (БИО)', ru: 'Биология (БИО)', en: 'Biology' }, rm: '209', teacher: { kz: 'Сейітова Д.К.', ru: 'Сеитова Д.К.', en: 'Seitova D.K.' }, st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Биология (БИО)', ru: 'Биология (БИО)', en: 'Biology' }, rm: '209', teacher: { kz: 'Сейітова Д.К.', ru: 'Сеитова Д.К.', en: 'Seitova D.K.' }, st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Химия (ХИМ)', ru: 'Химия (ХИМ)', en: 'Chemistry' }, rm: '208', teacher: { kz: 'Жұмабаева А.Е.', ru: 'Жумабаева А.Е.', en: 'Zhumabayeva A.E.' }, st: '10:35', en: '11:20' },
        { num: 4, nm: { kz: 'Химия (ХИМ)', ru: 'Химия (ХИМ)', en: 'Chemistry' }, rm: '208', teacher: { kz: 'Жұмабаева А.Е.', ru: 'Жумабаева А.Е.', en: 'Zhumabayeva A.E.' }, st: '11:25', en: '12:10' },
        { num: 5, nm: { kz: 'Қазақ әдебиеті (ҚЗӘД)', ru: 'Казахская литература', en: 'Kazakh Literature' }, rm: '202', teacher: { kz: 'Ахметова Г.С.', ru: 'Ахметова Г.С.', en: 'Akhmetova G.S.' }, st: '12:15', en: '13:00' },
        { num: 6, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: { kz: 'Йылмаз М.', ru: 'Йылмаз М.', en: 'Yilmaz M.' }, st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Құқық негіздері (ҚҚН)', ru: 'Основы права (ҚҚН)', en: 'Fundamentals of Law' }, rm: '304', teacher: { kz: 'Бекмағамбетова М.', ru: 'Бекмагамбетова М.', en: 'Bekmagambetova M.' }, st: '14:40', en: '15:25' },
        { num: 8, nm: { kz: 'Дүниежүзі тарихы (ДЖТ)', ru: 'Всемирная история (ДЖТ)', en: 'World History' }, rm: '304', teacher: { kz: 'Бекмағамбетова М.', ru: 'Бекмагамбетова М.', en: 'Bekmagambetova M.' }, st: '15:30', en: '16:15' },
      ],
      4: [
        { num: 1, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '113', teacher: { kz: 'Нұрланова А.Т.', ru: 'Нурланова А.Т.', en: 'Nurlanova A.T.' }, st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '113', teacher: { kz: 'Нұрланова А.Т.', ru: 'Нурланова А.Т.', en: 'Nurlanova A.T.' }, st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Алгебра (АЛГ)', ru: 'Алгебра (АЛГ)', en: 'Algebra' }, rm: '308', teacher: { kz: 'Секен Е.', ru: 'Секен Е.', en: 'Seken E.' }, st: '10:35', en: '11:20' },
        { num: 4, nm: { kz: 'Алгебра (АЛГ)', ru: 'Алгебра (АЛГ)', en: 'Algebra' }, rm: '308', teacher: { kz: 'Секен Е.', ru: 'Секен Е.', en: 'Seken E.' }, st: '11:25', en: '12:10' },
        { num: 5, nm: { kz: 'Көркем еңбек', ru: 'Художественный труд', en: 'Art & Design' }, rm: { kz: 'Еңбек каб.', ru: 'Каб. труда', en: 'Workshop' }, teacher: { kz: 'Төлеуов Н.', ru: 'Толеуов Н.', en: 'Toleuov N.' }, st: '12:15', en: '13:00' },
        { num: 6, nm: { kz: 'География (ГЕО)', ru: 'География (ГЕО)', en: 'Geography' }, rm: '406', teacher: { kz: 'Ержанова Л.С.', ru: 'Ержанова Л.С.', en: 'Yerzhanova L.S.' }, st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Дене шынықтыру (ДШ)', ru: 'Физическая культура (ДШ)', en: 'Physical Education' }, rm: { kz: 'Спорт зал', ru: 'Спортзал', en: 'Gym' }, teacher: { kz: 'Мұратов А.', ru: 'Муратов А.', en: 'Muratov A.' }, st: '14:40', en: '15:25' },
        { num: 8, nm: { kz: 'Дене шынықтыру (ДШ)', ru: 'Физическая культура (ДШ)', en: 'Physical Education' }, rm: { kz: 'Спорт зал', ru: 'Спортзал', en: 'Gym' }, teacher: { kz: 'Мұратов А.', ru: 'Муратов А.', en: 'Muratov A.' }, st: '15:30', en: '16:15' },
      ],
      5: [
        { num: 1, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '113', teacher: { kz: 'Нұрланова А.Т.', ru: 'Нурланова А.Т.', en: 'Nurlanova A.T.' }, st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '113', teacher: { kz: 'Нұрланова А.Т.', ru: 'Нурланова А.Т.', en: 'Nurlanova A.T.' }, st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Орыс тілі мен әдебиеті', ru: 'Русский язык и литература', en: 'Russian Language & Lit.' }, rm: '404', teacher: { kz: 'Иванова Е.В.', ru: 'Иванова Е.В.', en: 'Ivanova E.V.' }, st: '10:35', en: '11:20' },
        { num: 4, nm: { kz: 'Алгебра (АЛГ)', ru: 'Алгебра (АЛГ)', en: 'Algebra' }, rm: '308', teacher: { kz: 'Секен Е.', ru: 'Секен Е.', en: 'Seken E.' }, st: '11:25', en: '12:10' },
        { num: 5, nm: { kz: 'Дене шынықтыру (ДШ)', ru: 'Физическая культура (ДШ)', en: 'Physical Education' }, rm: { kz: 'Спорт зал', ru: 'Спортзал', en: 'Gym' }, teacher: { kz: 'Мұратов А.', ru: 'Муратов А.', en: 'Muratov A.' }, st: '12:15', en: '13:00' },
        { num: 6, nm: { kz: 'Қазақ әдебиеті (ҚЗӘД)', ru: 'Казахская литература', en: 'Kazakh Literature' }, rm: '202', teacher: { kz: 'Ахметова Г.С.', ru: 'Ахметова Г.С.', en: 'Akhmetova G.S.' }, st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Факультатив (Ф ЖҚ / ЗТ)', ru: 'Факультатив (Ф ЖҚ / ЗТ)', en: 'Elective Seminar' }, rm: '303', teacher: { kz: 'Бекмағамбетова М.', ru: 'Бекмагамбетова М.', en: 'Bekmagambetova M.' }, st: '14:40', en: '15:25' },
      ],
      6: [
        { num: 1, nm: { kz: 'ҚБО дайындық · Physics', ru: 'Олимпиадная физика (ҚБО)', en: 'KBO Olympiad Physics' }, rm: '307', teacher: { kz: 'Оспанов Б.М.', ru: 'Оспанов Б.М.', en: 'Ospanov B.M.' }, st: '09:30', en: '11:00' },
        { num: 2, nm: { kz: 'БТС практикум · Math', ru: 'Практикум к БТС-2 · Математика', en: 'BTS-2 Math Workshop' }, rm: '308', teacher: { kz: 'Секен Е.', ru: 'Секен Е.', en: 'Seken E.' }, st: '11:15', en: '12:30' },
        { num: 3, nm: { kz: 'KIOT & Robotics Club', ru: 'KIOT & Robotics Club', en: 'KIOT & Robotics Club' }, rm: '407', teacher: { kz: 'Қайратұлы Д.', ru: 'Кайратулы Д.', en: 'Kairatuly D.' }, st: '14:00', en: '15:30' },
      ],
    };
  }

  /* Exact Kostanay BIL Junior (Grades 7–8) Timetable */
  function createJuniorTimetable() {
    return {
      1: [
        { num: 1, nm: { kz: 'Химия (ХИМ)', ru: 'Химия (ХИМ)', en: 'Chemistry' }, rm: '208', teacher: '', st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Химия (ХИМ)', ru: 'Химия (ХИМ)', en: 'Chemistry' }, rm: '208', teacher: '', st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: '', st: '10:35', en: '11:15' },
        { num: 4, nm: { kz: 'Орыс тілі (ОРТЛ)', ru: 'Русский язык (ОРТЛ)', en: 'Russian Language' }, rm: '404', teacher: '', st: '11:20', en: '12:00' },
        { num: 5, nm: { kz: 'Орыс тілі (ОРТЛ)', ru: 'Русский язык (ОРТЛ)', en: 'Russian Language' }, rm: '404', teacher: '', st: '12:55', en: '13:40' },
        { num: 6, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '112', teacher: '', st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '112', teacher: '', st: '14:40', en: '15:25' },
      ],
      2: [
        { num: 1, nm: { kz: 'Сынып сағаты (Сс)', ru: 'Классный час (Сс)', en: 'Homeroom' }, rm: '204', teacher: '', st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '112', teacher: '', st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '112', teacher: '', st: '10:35', en: '11:15' },
        { num: 4, nm: { kz: 'Дүниежүзі тарихы (ДЖТ)', ru: 'Всемирная история (ДЖТ)', en: 'World History' }, rm: '304', teacher: '', st: '11:20', en: '12:00' },
        { num: 5, nm: { kz: 'Қазақстан тарихы', ru: 'История Казахстана', en: 'History of Kazakhstan' }, rm: '304', teacher: '', st: '12:55', en: '13:40' },
        { num: 6, nm: { kz: 'География (ГЕО)', ru: 'География (ГЕО)', en: 'Geography' }, rm: '406', teacher: '', st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Информатика (ИНФ)', ru: 'Информатика (ИНФ)', en: 'Computer Science' }, rm: '407', teacher: '', st: '14:40', en: '15:25' },
      ],
      3: [
        { num: 1, nm: { kz: 'Қазақ тілі мен әдебиеті (ҚЗТӘД)', ru: 'Казахский язык и литература', en: 'Kazakh Language & Lit.' }, rm: '202', teacher: '', st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Қазақ тілі мен әдебиеті (ҚЗТӘД)', ru: 'Казахский язык и литература', en: 'Kazakh Language & Lit.' }, rm: '202', teacher: '', st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Алгебра (АЛГ)', ru: 'Алгебра (АЛГ)', en: 'Algebra' }, rm: '308', teacher: '', st: '10:35', en: '11:15' },
        { num: 4, nm: { kz: 'Алгебра (АЛГ)', ru: 'Алгебра (АЛГ)', en: 'Algebra' }, rm: '308', teacher: '', st: '11:20', en: '12:00' },
        { num: 5, nm: { kz: 'Биология (БИО)', ru: 'Биология (БИО)', en: 'Biology' }, rm: '209', teacher: '', st: '12:55', en: '13:40' },
        { num: 6, nm: { kz: 'Биология (БИО)', ru: 'Биология (БИО)', en: 'Biology' }, rm: '209', teacher: '', st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: '', st: '14:40', en: '15:25' },
        { num: 8, nm: { kz: 'Тәрбие жұмысы (ТЖ)', ru: 'Воспитательный час (ТЖ)', en: 'Advisory' }, rm: '204', teacher: '', st: '15:30', en: '16:15' },
      ],
      4: [
        { num: 1, nm: { kz: 'Дене шынықтыру (ДШ)', ru: 'Физическая культура (ДШ)', en: 'Physical Education' }, rm: { kz: 'Күрес залы', ru: 'Зал борьбы', en: 'Wrestling Hall' }, teacher: '', st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Орыс әдебиеті (ОРӘД)', ru: 'Русская литература (ОРӘД)', en: 'Russian Literature' }, rm: '404', teacher: '', st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Орыс әдебиеті (ОРӘД)', ru: 'Русская литература (ОРӘД)', en: 'Russian Literature' }, rm: '404', teacher: '', st: '10:35', en: '11:15' },
        { num: 4, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: '', st: '11:20', en: '12:00' },
        { num: 5, nm: { kz: 'Физика (ФИЗ)', ru: 'Физика (ФИЗ)', en: 'Physics' }, rm: '307', teacher: '', st: '12:55', en: '13:40' },
        { num: 6, nm: { kz: 'Физика (ФИЗ)', ru: 'Физика (ФИЗ)', en: 'Physics' }, rm: '307', teacher: '', st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Түрік тілі (TUR)', ru: 'Турецкий язык (TUR)', en: 'Turkish (TUR)' }, rm: '302', teacher: '', st: '14:40', en: '15:25' },
        { num: 8, nm: { kz: 'Көркем еңбек', ru: 'Художественный труд', en: 'Art & Design' }, rm: { kz: 'Еңбек каб.', ru: 'Каб. труда', en: 'Workshop' }, teacher: '', st: '15:30', en: '16:15' },
      ],
      5: [
        { num: 1, nm: { kz: 'Алгебра (АЛГ)', ru: 'Алгебра (АЛГ)', en: 'Algebra' }, rm: '308', teacher: '', st: '08:30', en: '09:15' },
        { num: 2, nm: { kz: 'Геометрия (ГМТ)', ru: 'Геометрия (ГМТ)', en: 'Geometry' }, rm: '305', teacher: '', st: '09:20', en: '10:05' },
        { num: 3, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '112', teacher: '', st: '10:35', en: '11:15' },
        { num: 4, nm: { kz: 'Ағылшын тілі (ENG)', ru: 'Английский язык (ENG)', en: 'English (ENG)' }, rm: '112', teacher: '', st: '11:20', en: '12:00' },
        { num: 5, nm: { kz: 'Қазақ тілі мен әдебиеті (ҚЗТӘД)', ru: 'Казахский язык и литература', en: 'Kazakh Language & Lit.' }, rm: '202', teacher: '', st: '12:55', en: '13:40' },
        { num: 6, nm: { kz: 'Дене шынықтыру (ДШ)', ru: 'Физическая культура (ДШ)', en: 'Physical Education' }, rm: { kz: 'Спорт зал', ru: 'Спортзал', en: 'Gym' }, teacher: '', st: '13:50', en: '14:35' },
        { num: 7, nm: { kz: 'Дене шынықтыру (ДШ)', ru: 'Физическая культура (ДШ)', en: 'Physical Education' }, rm: { kz: 'Спорт зал', ru: 'Спортзал', en: 'Gym' }, teacher: '', st: '14:40', en: '15:25' },
        { num: 8, nm: { kz: 'Факультатив (Ф ЖҚ / ЗТ)', ru: 'Факультатив (Ф ЖҚ / ЗТ)', en: 'Elective Seminar' }, rm: '303', teacher: '', st: '15:30', en: '16:15' },
      ],
      6: [
        { num: 1, nm: { kz: 'Олимпиадалық секция · STEM', ru: 'Олимпиадная секция · STEM', en: 'Olympiad Club · STEM' }, rm: '307', teacher: '', st: '09:30', en: '11:00' },
        { num: 2, nm: { kz: 'БТС практикум', ru: 'Практикум к БТС', en: 'BTS Prep Workshop' }, rm: '308', teacher: '', st: '11:15', en: '12:30' },
      ],
    };
  }

  function createEmptyQuarters() {
    return {
      1: { fo: [], bjb: null, tjb: null },
      2: { fo: [], bjb: null, tjb: null },
      3: { fo: [], bjb: null, tjb: null },
      4: { fo: [], bjb: null, tjb: null },
    };
  }

  function createDefaultSubjects() {
    const list = [
      { id: 'alg', name: { kz: 'Алгебра', ru: 'Алгебра', en: 'Algebra' } },
      { id: 'geom', name: { kz: 'Геометрия', ru: 'Геометрия', en: 'Geometry' } },
      { id: 'phys', name: { kz: 'Физика', ru: 'Физика', en: 'Physics' } },
      { id: 'chem', name: { kz: 'Химия', ru: 'Химия', en: 'Chemistry' } },
      { id: 'bio', name: { kz: 'Биология', ru: 'Биология', en: 'Biology' } },
      { id: 'cs', name: { kz: 'Информатика', ru: 'Информатика', en: 'Computer Science' } },
      { id: 'eng', name: { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' } },
      { id: 'kaz', name: { kz: 'Қазақ тілі', ru: 'Казахский язык', en: 'Kazakh Language' } },
      { id: 'rus', name: { kz: 'Орыс тілі мен әдебиеті', ru: 'Русский язык и литература', en: 'Russian Language & Lit.' } },
      { id: 'tur', name: { kz: 'Түрік тілі', ru: 'Турецкий язык', en: 'Turkish' } },
      { id: 'hist', name: { kz: 'Қазақстан тарихы', ru: 'История Казахстана', en: 'History of Kazakhstan' } },
      { id: 'geo', name: { kz: 'География', ru: 'География', en: 'Geography' } },
    ];
    return list.map(function (s) {
      return {
        id: s.id,
        scoreType: 'mark',
        name: s.name,
        attestations: { 1: null, 2: null, 3: null, 4: null },
        q: createEmptyQuarters(),
      };
    });
  }

  function createEmptyLiveWorkspace(profile, source) {
    const p = profile || {};
    const gradeNum = Number(p.gradeNum) || 9;
    const track = KBIL.getBellTrack(gradeNum);
    const seedTemplate = source === 'bilorg';
    return {
      source: source || 'live',
      track,
      gradeNum,
      customTimetable: false,
      activeQuarter: String((p.currentQuarter && p.currentQuarter >= 1 && p.currentQuarter <= 4) ? p.currentQuarter : 2),
      tt: seedTemplate
        ? (track === 'junior' ? createJuniorTimetable() : createSeniorTimetable())
        : { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      subjects: seedTemplate ? createDefaultSubjects() : [],
      attendance: {
        pct: seedTemplate ? 100 : null,
        sick: 0,
        excused: 0,
        unexcused: 0,
        totalMiss: 0,
        bySubject: [],
      },
      hw: [],
      exams: createEmptyExams(),
    };
  }

  const DEMO_SCHEMA_VERSION = 4;

  /* Complete Guest Demo Senior 9A Workspace — ONLY used when explicitly in guest_demo mode */
  function createGuestDemoWorkspace() {
    return {
      schemaVersion: DEMO_SCHEMA_VERSION,
      source: 'guest_demo',
      track: 'senior',
      gradeNum: 9,
      activeQuarter: '2',
      tt: createSeniorTimetable(),
      subjects: [
        {
          id: 'alg',
          scoreType: 'mark',
          name: { kz: 'Алгебра', ru: 'Алгебра', en: 'Algebra' },
          attestations: { 1: '4', 2: null, 3: null, 4: null },
          q: {
            1: {
              fo: [
                { v: 9, d: '12.09', t: { kz: 'Теңдеулер жүйесі', ru: 'Системы уравнений', en: 'Systems of equations' } },
                { v: 8, d: '24.09', t: { kz: 'Теңсіздіктер', ru: 'Неравенства', en: 'Inequalities' } },
                { v: 9, d: '08.10', t: { kz: 'Комбинаторика', ru: 'Комбинаторика', en: 'Combinatorics' } },
              ],
              bjb: { s: 12, m: 15, t: { kz: 'БЖБ №1', ru: 'БЖБ №1', en: 'BJB #1' }, d: '14.10' },
              tjb: { s: 20, m: 25, t: { kz: 'ТЖБ 1-тоқсан', ru: 'ТЖБ 1 четв.', en: 'TJB Q1' }, d: '23.10' },
            },
            2: {
              fo: [
                { v: 10, d: '06.11', t: { kz: 'Арифметикалық прогрессия', ru: 'Арифметическая прогрессия', en: 'Arithmetic progression' } },
                { v: 8, d: '14.11', t: { kz: 'Геометриялық прогрессия', ru: 'Геометрическая прогрессия', en: 'Geometric progression' } },
                { v: 9, d: '22.11', t: { kz: 'n мүшенің қосындысы', ru: 'Сумма n членов', en: 'Sum of n terms' } },
                { v: 10, d: '03.12', t: { kz: 'Құрамдас есептер', ru: 'Комбинированные задачи', en: 'Combined problems' } },
              ],
              bjb: { s: 13, m: 15, t: { kz: 'БЖБ · Прогрессиялар', ru: 'БЖБ · Прогрессии', en: 'BJB · Progressions' }, d: '05.12' },
              tjb: { s: 21, m: 25, t: { kz: 'ТЖБ 2-тоқсан', ru: 'ТЖБ 2 четв.', en: 'TJB Q2' }, d: '12.12' },
            },
            3: { fo: [], bjb: null, tjb: null },
            4: { fo: [], bjb: null, tjb: null },
          },
        },
        {
          id: 'phys',
          scoreType: 'mark',
          name: { kz: 'Физика', ru: 'Физика', en: 'Physics' },
          attestations: { 1: '4', 2: null, 3: null, 4: null },
          q: {
            1: {
              fo: [
                { v: 8, d: '15.09', t: { kz: 'Кинематика', ru: 'Кинематика', en: 'Kinematics' } },
                { v: 9, d: '29.09', t: { kz: 'Векторлар', ru: 'Векторы', en: 'Vectors' } },
              ],
              bjb: { s: 12, m: 15, t: { kz: 'БЖБ · Кинематика', ru: 'БЖБ · Кинематика', en: 'BJB · Kinematics' }, d: '12.10' },
              tjb: { s: 19, m: 25, t: { kz: 'ТЖБ 1-тоқсан', ru: 'ТЖБ 1 четв.', en: 'TJB Q1' }, d: '22.10' },
            },
            2: {
              fo: [
                { v: 10, d: '08.11', t: { kz: 'Ньютон заңдары', ru: 'Законы Ньютона', en: 'Newton laws' } },
                { v: 9, d: '18.11', t: { kz: 'Бүкіләлемдік тартылыс', ru: 'Закон всемирного тяготения', en: 'Universal gravitation' } },
                { v: 7, d: '27.11', t: { kz: 'Импульстің сақталуы', ru: 'Сохранение импульса', en: 'Momentum conservation' } },
                { v: 10, d: '04.12', t: { kz: 'Зертханалық жұмыс', ru: 'Лабораторная работа', en: 'Lab work' } },
              ],
              bjb: { s: 14, m: 15, t: { kz: 'БЖБ · Динамика', ru: 'БЖБ · Динамика', en: 'BJB · Dynamics' }, d: '04.12' },
              tjb: { s: 22, m: 25, t: { kz: 'ТЖБ 2-тоқсан', ru: 'ТЖБ 2 четв.', en: 'TJB Q2' }, d: '11.12' },
            },
            3: { fo: [], bjb: null, tjb: null },
            4: { fo: [], bjb: null, tjb: null },
          },
        },
        {
          id: 'chem',
          scoreType: 'mark',
          name: { kz: 'Химия', ru: 'Химия', en: 'Chemistry' },
          attestations: { 1: '4', 2: null, 3: null, 4: null },
          q: {
            1: {
              fo: [
                { v: 7, d: '16.09', t: { kz: 'Электролиттік диссоциация', ru: 'Электролитическая диссоциация', en: 'Electrolytic dissociation' } },
                { v: 8, d: '02.10', t: { kz: 'Иондық теңдеулер', ru: 'Ионные уравнения', en: 'Ionic equations' } },
              ],
              bjb: { s: 11, m: 15, t: { kz: 'БЖБ №1', ru: 'БЖБ №1', en: 'BJB #1' }, d: '15.10' },
              tjb: { s: 18, m: 25, t: { kz: 'ТЖБ 1-тоқсан', ru: 'ТЖБ 1 четв.', en: 'TJB Q1' }, d: '24.10' },
            },
            2: {
              fo: [
                { v: 8, d: '10.11', t: { kz: 'Реакция жылдамдығы', ru: 'Скорость реакций', en: 'Reaction rates' } },
                { v: 6, d: '20.11', t: { kz: 'Химиялық тепе-теңдік', ru: 'Химическое равновесие', en: 'Chemical equilibrium' } },
                { v: 9, d: '29.11', t: { kz: 'Тотығу-тотықсыздану', ru: 'ОВР и баланс', en: 'Redox reactions' } },
                { v: 8, d: '06.12', t: { kz: 'Электролиз', ru: 'Электролиз', en: 'Electrolysis' } },
              ],
              bjb: { s: 12, m: 15, t: { kz: 'БЖБ · ОВР', ru: 'БЖБ · ОВР', en: 'BJB · Redox' }, d: '06.12' },
              tjb: { s: 19, m: 25, t: { kz: 'ТЖБ 2-тоқсан', ru: 'ТЖБ 2 четв.', en: 'TJB Q2' }, d: '11.12' },
            },
            3: { fo: [], bjb: null, tjb: null },
            4: { fo: [], bjb: null, tjb: null },
          },
        },
        {
          id: 'cs',
          scoreType: 'mark',
          name: { kz: 'Информатика', ru: 'Информатика', en: 'Computer Science' },
          attestations: { 1: '5', 2: null, 3: null, 4: null },
          q: {
            1: {
              fo: [{ v: 10, d: '18.09', t: 'Python' }, { v: 10, d: '04.10', t: { kz: 'Алгоритмдер', ru: 'Алгоритмы', en: 'Algorithms' } }],
              bjb: { s: 15, m: 15, t: { kz: 'БЖБ · Python', ru: 'БЖБ · Python', en: 'BJB · Python' }, d: '16.10' },
              tjb: { s: 24, m: 25, t: { kz: 'ТЖБ 1-тоқсан', ru: 'ТЖБ 1 четв.', en: 'TJB Q1' }, d: '24.10' },
            },
            2: {
              fo: [
                { v: 10, d: '07.11', t: { kz: 'Екі өлшемді массивтер', ru: 'Двумерные массивы', en: '2D Arrays' } },
                { v: 10, d: '19.11', t: { kz: 'Сұрыптау', ru: 'Сортировка', en: 'Sorting' } },
                { v: 9, d: '02.12', t: { kz: 'PyGame жобасы', ru: 'Проект PyGame', en: 'PyGame Project' } },
              ],
              bjb: { s: 15, m: 15, t: { kz: 'БЖБ · Алгоритмдер', ru: 'БЖБ · Алгоритмы', en: 'BJB · Algorithms' }, d: '05.12' },
              tjb: { s: 24, m: 25, t: { kz: 'ТЖБ 2-тоқсан', ru: 'ТЖБ 2 четв.', en: 'TJB Q2' }, d: '10.12' },
            },
            3: { fo: [], bjb: null, tjb: null },
            4: { fo: [], bjb: null, tjb: null },
          },
        },
        {
          id: 'eng',
          scoreType: 'mark',
          name: { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' },
          attestations: { 1: '5', 2: null, 3: null, 4: null },
          q: {
            1: {
              fo: [{ v: 9, d: '19.09', t: 'Reading' }, { v: 10, d: '05.10', t: 'Speaking' }],
              bjb: { s: 14, m: 15, t: 'Unit 1–2', d: '14.10' },
              tjb: { s: 23, m: 25, t: 'Term 1', d: '23.10' },
            },
            2: {
              fo: [
                { v: 10, d: '05.11', t: 'Academic Essay' },
                { v: 9, d: '17.11', t: 'Listening B1+' },
                { v: 10, d: '01.12', t: 'Use of English' },
              ],
              bjb: { s: 14, m: 15, t: 'Unit 3–4', d: '04.12' },
              tjb: { s: 21, m: 25, t: 'Term 2', d: '11.12' },
            },
            3: { fo: [], bjb: null, tjb: null },
            4: { fo: [], bjb: null, tjb: null },
          },
        },
        {
          id: 'kaz',
          scoreType: 'mark',
          name: { kz: 'Қазақ тілі', ru: 'Казахский язык', en: 'Kazakh Language' },
          attestations: { 1: '4', 2: null, 3: null, 4: null },
          q: {
            1: {
              fo: [{ v: 8, d: '20.09', t: { kz: 'Эссе', ru: 'Эссе', en: 'Essay' } }, { v: 9, d: '07.10', t: { kz: 'Синтаксис', ru: 'Синтаксис', en: 'Syntax' } }],
              bjb: { s: 13, m: 15, t: { kz: 'БЖБ №1', ru: 'БЖБ №1', en: 'BJB #1' }, d: '16.10' },
              tjb: { s: 20, m: 25, t: { kz: 'ТЖБ 1-тоқсан', ru: 'ТЖБ 1 четв.', en: 'TJB Q1' }, d: '23.10' },
            },
            2: {
              fo: [
                { v: 9, d: '11.11', t: { kz: 'Құрмалас сөйлем', ru: 'Сложное предложение', en: 'Compound sentence' } },
                { v: 8, d: '25.11', t: { kz: 'Мәтін талдау', ru: 'Анализ текста', en: 'Text analysis' } },
              ],
              bjb: { s: 13, m: 15, t: { kz: 'БЖБ №2', ru: 'БЖБ №2', en: 'BJB #2' }, d: '05.12' },
              tjb: { s: 21, m: 25, t: { kz: 'ТЖБ 2-тоқсан', ru: 'ТЖБ 2 четв.', en: 'TJB Q2' }, d: '12.12' },
            },
            3: { fo: [], bjb: null, tjb: null },
            4: { fo: [], bjb: null, tjb: null },
          },
        },
      ],
      attendance: {
        pct: 96.4,
        sick: 2,
        excused: 1,
        unexcused: 0,
        totalMiss: 3,
        bySubject: [
          { subject: { kz: 'Физика', ru: 'Физика', en: 'Physics' }, sick: 1, excused: 0, unexcused: 0, total: 1 },
          { subject: { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' }, sick: 1, excused: 0, unexcused: 0, total: 1 },
          { subject: { kz: 'Қазақ тілі', ru: 'Казахский язык', en: 'Kazakh Language' }, sick: 0, excused: 1, unexcused: 0, total: 1 },
        ],
      },
      hw: [
        {
          id: 'hw-1',
          subject: { kz: 'Физика', ru: 'Физика', en: 'Physics' },
          text: { kz: '§18 оқу, БТС-2 дайындығына 1–6 есептер', ru: 'Повторить §18, решить задачи 1–6 к БТС-2', en: 'Review §18 and solve problems 1–6 for BTS-2' },
          urgency: 'high',
          difficulty: 'hard',
          done: false,
          createdAt: '11.12',
          source: 'demo',
        },
        {
          id: 'hw-2',
          subject: { kz: 'Алгебра', ru: 'Алгебра', en: 'Algebra' },
          text: { kz: 'Геометриялық прогрессия: №241–246', ru: 'Геометрическая прогрессия: №241–246', en: 'Geometric progression exercises #241–246' },
          urgency: 'mid',
          difficulty: 'med',
          done: false,
          createdAt: '11.12',
          source: 'demo',
        },
        {
          id: 'hw-3',
          subject: { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' },
          text: { kz: 'Unit 4: 180 сөзден тұратын эссе', ru: 'Unit 4: эссе 180 слов (Education & Tech)', en: 'Unit 4: 180-word essay (Education & Tech)' },
          urgency: 'low',
          difficulty: 'easy',
          done: false,
          createdAt: '10.12',
          source: 'demo',
        },
        {
          id: 'hw-4',
          subject: { kz: 'Информатика', ru: 'Информатика', en: 'Computer Science' },
          text: { kz: 'Python-да жылдам сұрыптау кодын тапсыру', ru: 'Сдать код быстрой сортировки на Python', en: 'Submit QuickSort implementation in Python' },
          urgency: 'low',
          difficulty: 'med',
          done: true,
          createdAt: '08.12',
          source: 'demo',
        },
      ],
      exams: {
        source: 'demo',
        bts: [
          {
            name: 'БТС-1',
            date: '2026-10-15',
            total: 84,
            max: 100,
            pct: 84,
            percentile: 78.4,
            subjects: [
              { name: { kz: 'Математика', ru: 'Математика', en: 'Mathematics' }, score: 17, max: 20 },
              { name: { kz: 'Физика', ru: 'Физика', en: 'Physics' }, score: 18, max: 20 },
              { name: { kz: 'Химия', ru: 'Химия', en: 'Chemistry' }, score: 15, max: 20 },
              { name: { kz: 'Биология', ru: 'Биология', en: 'Biology' }, score: 16, max: 20 },
              { name: { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' }, score: 18, max: 20 },
            ],
          },
          {
            name: 'БТС-2',
            date: '2026-12-18',
            total: 89,
            max: 100,
            pct: 89,
            percentile: 86.2,
            subjects: [
              { name: { kz: 'Математика', ru: 'Математика', en: 'Mathematics' }, score: 18, max: 20 },
              { name: { kz: 'Физика', ru: 'Физика', en: 'Physics' }, score: 19, max: 20 },
              { name: { kz: 'Химия', ru: 'Химия', en: 'Chemistry' }, score: 16, max: 20 },
              { name: { kz: 'Биология', ru: 'Биология', en: 'Biology' }, score: 17, max: 20 },
              { name: { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' }, score: 19, max: 20 },
            ],
          },
        ],
        kbo: {
          subject: { kz: 'Физика', ru: 'Физика', en: 'Physics' },
          rounds: [
            { name: 'ҚБО-1', date: '2026-11-28', score: 78, totalScore: 39, totalMax: 50, weight7: 0.2, weightSenior: 0.3 },
            { name: 'ҚБО-2', date: '2027-01-24', score: null, totalScore: null, totalMax: null, weight7: 0.4, weightSenior: 0.35 },
            { name: 'ҚБО-3', date: '2027-04-11', score: null, totalScore: null, totalMax: null, weight7: 0.4, weightSenior: 0.35 },
          ],
        },
        pet: { name: 'PET-2 (8th Grade)', date: '2026-04-24', overall: 87, totalScore: 87, totalMax: 100, cefr: 'B1 · Pass with Merit', subjects: [] },
        tss: { name: 'TSS-1 (9 Sinif)', date: '2026-11-25', score: 82, totalScore: 82, totalMax: 100, level: 'Geçti (A2–B1)', subjects: [] },
        other: [],
      },
    };
  }

  function loadWorkspace() {
    const saved = KBIL.storage.get(WORKSPACE_KEY, null);
    const session = KBIL.auth ? KBIL.auth.getSession() : null;

    if (saved && typeof saved === 'object' && saved.tt) {
      /* Guard: never return guest_demo data if user is currently signed into a real account */
      if (session && session.mode !== 'guest_demo' && saved.source === 'guest_demo') {
        const clean = createEmptyLiveWorkspace(session.profile, session.mode);
        KBIL.storage.set(WORKSPACE_KEY, clean);
        return clean;
      }
      /* Auto-upgrade stale cached guest_demo workspaces (missing trilingual objects) while preserving personal HW */
      if (saved.source === 'guest_demo' && Number(saved.schemaVersion || 0) < DEMO_SCHEMA_VERSION) {
        const upgraded = createGuestDemoWorkspace();
        const personalHw = Array.isArray(saved.hw) ? saved.hw.filter((h) => h && h.source === 'personal') : [];
        if (personalHw.length) upgraded.hw = personalHw.concat(upgraded.hw);
        if (saved.track === 'junior' || saved.track === 'senior') upgraded.track = saved.track;
        if (saved.activeQuarter) upgraded.activeQuarter = String(saved.activeQuarter);
        KBIL.storage.set(WORKSPACE_KEY, upgraded);
        return upgraded;
      }
      return saved;
    }

    if (session && session.mode !== 'guest_demo') {
      const clean = createEmptyLiveWorkspace(session.profile, session.mode);
      KBIL.storage.set(WORKSPACE_KEY, clean);
      return clean;
    }

    const demo = createGuestDemoWorkspace();
    KBIL.storage.set(WORKSPACE_KEY, demo);
    return demo;
  }

  function saveWorkspace(ws) {
    KBIL.storage.set(WORKSPACE_KEY, ws);
    document.dispatchEvent(new CustomEvent('kbil:workspace', { detail: { workspace: ws } }));
    return ws;
  }

  function mapPctToGrade(pct) {
    if (pct >= 85) return 5;
    if (pct >= 65) return 4;
    if (pct >= 40) return 3;
    return 2;
  }

  function mapPetCefr(score) {
    if (score >= 90) return 'B2 · Distinction';
    if (score >= 85) return 'B1 · Pass with Merit';
    if (score >= 70) return 'Pass (B1)';
    if (score >= 45) return 'A2 Level';
    return 'Below A2';
  }

  function mapTssLevel(score) {
    if (score >= 90) return 'Üstün (B1)';
    if (score >= 85) return 'Yüksek (B1)';
    if (score >= 70) return 'Geçti (A2–B1)';
    if (score >= 45) return 'Orta (A2)';
    return 'A1';
  }

  KBIL.hubStore = {
    getWorkspace() {
      const pending = KBIL.storage.get('kbil_pending_bundle', null) || KBIL.storage.getSession('kbil_pending_bundle', null);
      if (pending) {
        KBIL.storage.remove('kbil_pending_bundle');
        KBIL.storage.removeSession('kbil_pending_bundle');
        const sess = KBIL.auth ? KBIL.auth.getSession() : null;
        this.applyBilimClassBundle(pending, sess ? sess.profile : null);
      }
      return loadWorkspace();
    },

    resetWorkspace() {
      KBIL.storage.remove(WORKSPACE_KEY);
    },

    loadGuestDemo(forceReset) {
      const cur = KBIL.storage.get(WORKSPACE_KEY, null);
      if (!forceReset && cur && cur.source === 'guest_demo') return cur;
      return saveWorkspace(createGuestDemoWorkspace());
    },

    applyBilimClassBundle(bundle, profile) {
      const existing = KBIL.storage.get(WORKSPACE_KEY, null);
      const isLiveExisting = existing && existing.source !== 'guest_demo';
      const base = isLiveExisting
        ? clone(existing)
        : createEmptyLiveWorkspace(profile, 'bilimclass');

      base.source = 'bilimclass';
      base.bilimSynced = true;
      base.bilimSyncedAt = new Date().toISOString();

      if (profile && profile.gradeNum) {
        base.gradeNum = Number(profile.gradeNum);
        base.track = KBIL.getBellTrack(base.gradeNum);
      }
      if (bundle && bundle.activeQuarter) {
        base.activeQuarter = String(bundle.activeQuarter);
      }

      if (bundle && bundle.tt && typeof bundle.tt === 'object') {
        const hasAny = Object.values(bundle.tt).some((arr) => Array.isArray(arr) && arr.length > 0);
        if (hasAny) {
          base.tt = bundle.tt;
          base.customTimetable = true;
        }
      }

      if (bundle && Array.isArray(bundle.subjects) && bundle.subjects.length) {
        base.subjects = bundle.subjects;
      }

      if (bundle && bundle.attendance) {
        base.attendance = bundle.attendance;
      }

      /* Merge personal user HW with real BilimClass homework (NEVER keep demo HW!) */
      const personalHw = isLiveExisting
        ? (existing.hw || []).filter((h) => h && h.source === 'personal')
        : [];
      const prevDoneById = new Map();
      if (isLiveExisting) {
        (existing.hw || []).forEach((h) => {
          if (h && h.id && h.done) prevDoneById.set(h.id, true);
        });
      }
      const syncedHw = Array.isArray(bundle && bundle.homework)
        ? bundle.homework.map((h) => Object.assign({}, h, { done: Boolean(h.done || prevDoneById.get(h.id)) }))
        : [];
      base.hw = personalHw.concat(syncedHw);

      /* Keep real bil.org.kz exams if already loaded, otherwise clean empty exams (NEVER demo exams!) */
      if (!(isLiveExisting && existing.exams && existing.exams.source === 'bilorg')) {
        base.exams = createEmptyExams();
      }

      return saveWorkspace(base);
    },

    applyBilOrgExams(examPayload, profile, isPrimaryLogin) {
      const existing = KBIL.storage.get(WORKSPACE_KEY, null);
      const keepExisting = existing && existing.source === 'bilimclass';

      /* If logging in via bil.org.kz alone (or upgrading from guest_demo), wipe ALL fake demo data
         and initialize with the real Junior/Senior Kostanay BIL timetable & editable subjects! */
      const ws = (isPrimaryLogin || !existing || existing.source === 'guest_demo') && !keepExisting
        ? createEmptyLiveWorkspace(profile, 'bilorg')
        : clone(existing);

      if (profile && profile.gradeNum && !keepExisting) {
        ws.gradeNum = Number(profile.gradeNum);
        ws.track = KBIL.getBellTrack(ws.gradeNum);
        if (!ws.customTimetable) {
          ws.tt = ws.track === 'junior' ? createJuniorTimetable() : createSeniorTimetable();
        }
      }

      const results = (examPayload && Array.isArray(examPayload.results)) ? examPayload.results : [];
      const btsList = [];
      const kboRounds = [];
      let petObj = null;
      let tssObj = null;
      const otherList = [];

      results.forEach((item) => {
        if (!item) return;
        const cat = String(item.category || '').toUpperCase();
        const pct = item.overallPct !== null && item.overallPct !== undefined ? Number(item.overallPct) : null;
        const tScore = item.totalScore !== null && item.totalScore !== undefined ? Number(item.totalScore) : null;
        const tMax = item.totalMax !== null && item.totalMax !== undefined ? Number(item.totalMax) : null;
        const subjects = Array.isArray(item.subjects) ? item.subjects : [];

        if (cat === 'BTS') {
          btsList.push({
            name: item.collectionName || 'БТС',
            date: item.date || '',
            total: tScore !== null ? tScore : pct,
            max: tMax !== null ? tMax : 100,
            pct,
            percentile: item.percentile !== undefined ? item.percentile : null,
            isAchieved: item.isAchieved,
            excellent: Boolean(item.excellent),
            subjects,
          });
        } else if (cat === 'KBO') {
          const idx = kboRounds.length;
          kboRounds.push({
            name: item.collectionName || ('ҚБО-' + (idx + 1)),
            date: item.date || '',
            score: pct,
            totalScore: tScore,
            totalMax: tMax,
            percentile: item.percentile !== undefined ? item.percentile : null,
            weight7: idx === 0 ? 0.2 : 0.4,
            weightSenior: idx === 0 ? 0.3 : 0.35,
            subjects,
          });
        } else if (cat === 'PET') {
          if (!petObj) {
            petObj = {
              name: item.collectionName || 'PET',
              date: item.date || '',
              overall: pct,
              totalScore: tScore,
              totalMax: tMax,
              cefr: pct !== null ? mapPetCefr(pct) : '—',
              subjects,
            };
          } else {
            otherList.push(item);
          }
        } else if (cat === 'TSS') {
          if (!tssObj) {
            tssObj = {
              name: item.collectionName || 'TSS',
              date: item.date || '',
              score: pct,
              totalScore: tScore,
              totalMax: tMax,
              level: pct !== null ? mapTssLevel(pct) : '—',
              subjects,
            };
          } else {
            otherList.push(item);
          }
        } else {
          otherList.push(item);
        }
      });

      const kboSubj = (profile && profile.olympiadSubject)
        ? profile.olympiadSubject
        : (kboRounds[0] && kboRounds[0].subjects && kboRounds[0].subjects[0] ? kboRounds[0].subjects[0].name : null);

      ws.exams = {
        source: 'bilorg',
        collectionsCount: examPayload ? Number(examPayload.collectionsCount || results.length) : 0,
        bts: btsList,
        kbo: {
          subject: kboSubj,
          rounds: kboRounds,
        },
        pet: petObj,
        tss: tssObj,
        other: otherList,
      };

      return saveWorkspace(ws);
    },

    clearBilOrgExams() {
      const ws = clone(loadWorkspace());
      if (ws.source === 'guest_demo') return ws;
      ws.exams = createEmptyExams();
      return saveWorkspace(ws);
    },

    setTrack(track) {
      const ws = clone(loadWorkspace());
      const nextTrack = track === 'junior' ? 'junior' : 'senior';
      const changed = ws.track !== nextTrack;
      ws.track = nextTrack;
      if (changed && ws.source === 'bilorg' && !ws.customTimetable) {
        ws.tt = nextTrack === 'junior' ? createJuniorTimetable() : createSeniorTimetable();
      }
      return saveWorkspace(ws);
    },

    setQuarter(q) {
      const ws = clone(loadWorkspace());
      ws.activeQuarter = String(q);
      return saveWorkspace(ws);
    },

    addLesson(dayKey, lesson) {
      const ws = clone(loadWorkspace());
      const key = String(dayKey);
      if (!ws.tt[key]) ws.tt[key] = [];
      const bells = KBIL.getBells(ws.track);
      const num = Number(lesson.num) || (ws.tt[key].length + 1);
      const bell = bells[num - 1] || bells[bells.length - 1] || { s: '08:30', e: '09:15' };
      ws.tt[key].push({
        num,
        nm: String(lesson.nm || '').trim() || (KBIL.t ? KBIL.t('sched_field_subject') : 'Subject'),
        rm: String(lesson.rm || '').trim(),
        teacher: String(lesson.teacher || '').trim(),
        st: lesson.st || bell.s,
        en: lesson.en || bell.e,
      });
      ws.tt[key].sort((a, b) => (Number(a.num) || 0) - (Number(b.num) || 0));
      ws.customTimetable = true;
      return saveWorkspace(ws);
    },

    deleteLesson(dayKey, index) {
      const ws = clone(loadWorkspace());
      const key = String(dayKey);
      if (Array.isArray(ws.tt[key])) {
        ws.tt[key].splice(index, 1);
        ws.customTimetable = true;
      }
      return saveWorkspace(ws);
    },

    saveSubjectQuarterMarks(subjId, qKey, { bjbS, tjbS, extraFo }) {
      const ws = clone(loadWorkspace());
      const subj = (ws.subjects || []).find((s) => s.id === subjId);
      if (!subj) return ws;
      const q = String(qKey || ws.activeQuarter || '2');
      if (!subj.q) subj.q = createEmptyQuarters();
      if (!subj.q[q]) subj.q[q] = { fo: [], bjb: null, tjb: null };
      const qObj = subj.q[q];
      const now = new Date();
      const dt = String(now.getDate()).padStart(2, '0') + '.' + String(now.getMonth() + 1).padStart(2, '0');

      if (Array.isArray(extraFo) && extraFo.length) {
        if (!Array.isArray(qObj.fo)) qObj.fo = [];
        extraFo.forEach((f) => {
          const val = Math.max(1, Math.min(10, Number(f.v) || 0));
          if (val >= 1) {
            qObj.fo.push({
              v: val,
              d: dt,
              t: { kz: 'ҚБ бағасы', ru: 'Формативная (ФО)', en: 'Formative (FO)' },
            });
          }
        });
      }

      if (bjbS !== null && bjbS !== undefined) {
        const bjbM = (qObj.bjb && qObj.bjb.m) || 15;
        qObj.bjb = {
          s: Math.max(0, Math.min(bjbM, Number(bjbS) || 0)),
          m: bjbM,
          t: (qObj.bjb && qObj.bjb.t) || { kz: 'БЖБ', ru: 'БЖБ', en: 'BJB' },
          d: (qObj.bjb && qObj.bjb.d) || dt,
        };
      }

      if (tjbS !== null && tjbS !== undefined) {
        const tjbM = (qObj.tjb && qObj.tjb.m) || 25;
        qObj.tjb = {
          s: Math.max(0, Math.min(tjbM, Number(tjbS) || 0)),
          m: tjbM,
          t: (qObj.tjb && qObj.tjb.t) || { kz: 'ТЖБ', ru: 'ТЖБ', en: 'TJB' },
          d: (qObj.tjb && qObj.tjb.d) || dt,
        };
      }

      return saveWorkspace(ws);
    },

    deleteFoMark(subjId, qKey, foIndex) {
      const ws = clone(loadWorkspace());
      const subj = (ws.subjects || []).find((s) => s.id === subjId);
      const q = String(qKey || ws.activeQuarter || '2');
      if (subj && subj.q && subj.q[q] && Array.isArray(subj.q[q].fo)) {
        subj.q[q].fo.splice(Number(foIndex), 1);
      }
      return saveWorkspace(ws);
    },

    addSubject(name) {
      const clean = String(name || '').trim().slice(0, 60);
      if (!clean) return loadWorkspace();
      const ws = clone(loadWorkspace());
      if (!Array.isArray(ws.subjects)) ws.subjects = [];
      ws.subjects.push({
        id: 'subj-' + Date.now(),
        scoreType: 'mark',
        name: clean,
        attestations: { 1: null, 2: null, 3: null, 4: null },
        q: createEmptyQuarters(),
      });
      return saveWorkspace(ws);
    },

    updateAttendance({ sick, excused, unexcused }) {
      const ws = clone(loadWorkspace());
      const s = Math.max(0, Math.min(200, parseInt(String(sick || 0), 10) || 0));
      const ex = Math.max(0, Math.min(200, parseInt(String(excused || 0), 10) || 0));
      const un = Math.max(0, Math.min(200, parseInt(String(unexcused || 0), 10) || 0));
      const totalMiss = s + ex + un;
      const pct = totalMiss === 0 ? 100 : Math.max(0, Math.round((1 - totalMiss / 120) * 1000) / 10);
      ws.attendance = Object.assign({}, ws.attendance || {}, {
        sick: s,
        excused: ex,
        unexcused: un,
        totalMiss,
        pct,
      });
      return saveWorkspace(ws);
    },

    addHomework({ subject, text, urgency, difficulty }) {
      const ws = clone(loadWorkspace());
      const now = new Date();
      const dt = String(now.getDate()).padStart(2, '0') + '.' + String(now.getMonth() + 1).padStart(2, '0');
      ws.hw.unshift({
        id: 'hw-' + Date.now(),
        subject: String(subject || '').trim() || (KBIL.t ? KBIL.t('sched_field_subject') : 'Subject'),
        text: String(text || '').trim(),
        urgency: urgency || 'mid',
        difficulty: difficulty || 'med',
        done: false,
        createdAt: dt,
        source: 'personal',
      });
      return saveWorkspace(ws);
    },

    toggleHomework(id) {
      const ws = clone(loadWorkspace());
      const item = ws.hw.find((h) => h.id === id);
      if (item) item.done = !item.done;
      return saveWorkspace(ws);
    },

    deleteHomework(id) {
      const ws = clone(loadWorkspace());
      ws.hw = ws.hw.filter((h) => h.id !== id);
      return saveWorkspace(ws);
    },

    getUniqueSubjects() {
      const ws = loadWorkspace();
      const set = new Set();
      Object.values(ws.tt || {}).forEach((dayArr) => {
        (dayArr || []).forEach((l) => {
          const localized = KBIL.localize(l && l.nm).trim();
          if (localized) set.add(localized);
        });
      });
      (ws.subjects || []).forEach((s) => {
        const localized = KBIL.localize(s && s.name).trim();
        if (localized) set.add(localized);
      });
      if (!set.size) {
        [
          { kz: 'Алгебра', ru: 'Алгебра', en: 'Algebra' },
          { kz: 'Физика', ru: 'Физика', en: 'Physics' },
          { kz: 'Химия', ru: 'Химия', en: 'Chemistry' },
          { kz: 'Биология', ru: 'Биология', en: 'Biology' },
          { kz: 'Информатика', ru: 'Информатика', en: 'Computer Science' },
          { kz: 'Ағылшын тілі', ru: 'Английский язык', en: 'English' },
          { kz: 'Қазақ тілі', ru: 'Казахский язык', en: 'Kazakh Language' },
          { kz: 'Орыс тілі', ru: 'Русский язык', en: 'Russian Language' },
          { kz: 'Түрік тілі', ru: 'Турецкий язык', en: 'Turkish' },
        ].forEach((n) => set.add(KBIL.localize(n)));
      }
      return Array.from(set);
    },

    /* Official Kazakhstan BIL Criteria Formula: 25% FO + 25% BJB + 50% TJB
       Also preserves official BilimClass quarter attestation (`attestations[qKey]` / `finalScore`) and `credit`/`no_score` types */
    calcSubjectQuarter(qObj, sim, subj, qKey) {
      const q = qObj || { fo: [], bjb: null, tjb: null };
      const scoreType = (subj && subj.scoreType) || 'mark';
      const rawAtt = (subj && subj.attestations && qKey && subj.attestations[String(qKey)]) || q.finalScore || null;
      const attStr = rawAtt !== null && rawAtt !== undefined && String(rawAtt).trim() !== '' ? String(rawAtt).trim() : null;

      const foList = (Array.isArray(q.fo) ? q.fo.map((x) => Number(x.v) || 0) : [])
        .concat(sim && Array.isArray(sim.extraFo) ? sim.extraFo.map((x) => Number(x.v) || 0) : []);

      const hasRealBjb = Boolean(q.bjb && q.bjb.m > 0);
      const hasRealTjb = Boolean(q.tjb && q.tjb.m > 0);

      const bjbM = (q.bjb && q.bjb.m) || 15;
      const tjbM = (q.tjb && q.tjb.m) || 25;

      const bjbS = sim && sim.bjbS !== undefined && sim.bjbS !== null
        ? Number(sim.bjbS)
        : (hasRealBjb ? Number(q.bjb.s) : null);

      const tjbS = sim && sim.tjbS !== undefined && sim.tjbS !== null
        ? Number(sim.tjbS)
        : (hasRealTjb ? Number(q.tjb.s) : null);

      const foAvg = foList.length ? (foList.reduce((a, b) => a + b, 0) / foList.length) : null;
      const foPct = foAvg !== null ? (foAvg / 10) * 25 : 0;
      const bjbPct = bjbS !== null ? (bjbS / Math.max(1, bjbM)) * 25 : 0;
      const tjbPct = tjbS !== null ? (tjbS / Math.max(1, tjbM)) * 50 : 0;

      const hasScoreData = foList.length > 0 || bjbS !== null || tjbS !== null;
      const weightSum = (foList.length ? 25 : 0) + (bjbS !== null ? 25 : 0) + (tjbS !== null ? 50 : 0);
      const earned = foPct + bjbPct + tjbPct;
      const pct = hasScoreData
        ? (weightSum === 100 ? earned : (earned / Math.max(1, weightSum)) * 100)
        : 0;
      const roundedPct = Math.round(pct * 10) / 10;

      /* Official credit ('1' = Pass/Зачёт) or attested mark ('2'..'5') */
      const isCreditPass = scoreType === 'credit' && (attStr === '1' || attStr === 'pass' || attStr === 'зачет' || attStr === 'зачёт');
      const attestedNum = (scoreType === 'mark' && attStr && /^[2-5]$/.test(attStr)) ? Number(attStr) : null;

      const baseWithoutTjb = foPct + bjbPct;
      const needTjb5 = Math.ceil((((85 - baseWithoutTjb) / 50) * tjbM) - 1e-9);
      const needTjb4 = Math.ceil((((65 - baseWithoutTjb) / 50) * tjbM) - 1e-9);

      return {
        hasData: hasScoreData,
        scoreType,
        isCreditPass,
        attestedGrade: attestedNum,
        pct: roundedPct,
        grade: hasScoreData ? mapPctToGrade(roundedPct) : attestedNum,
        foAvg: foAvg !== null ? Math.round(foAvg * 10) / 10 : null,
        bjbS,
        bjbM,
        tjbS,
        tjbM,
        needTjb5,
        needTjb4,
      };
    },

    calcOverallGpa(ws, qKey) {
      const q = String(qKey || ws.activeQuarter || '2');
      let sumGrade = 0;
      let sumPct = 0;
      let pctCount = 0;
      let count = 0;
      (ws.subjects || []).forEach((s) => {
        if (s.scoreType === 'credit' || s.scoreType === 'no_score') return;
        const c = this.calcSubjectQuarter(s.q && s.q[q], null, s, q);
        if (c.hasData) {
          sumGrade += c.grade;
          sumPct += c.pct;
          pctCount += 1;
          count += 1;
        } else if (c.attestedGrade) {
          sumGrade += c.attestedGrade;
          count += 1;
        }
      });
      if (!count) return { gpa: '—', avgPct: 0, count: 0 };
      return {
        gpa: (sumGrade / count).toFixed(2),
        avgPct: pctCount ? Math.round((sumPct / pctCount) * 10) / 10 : 0,
        count,
      };
    },
  };
})();
