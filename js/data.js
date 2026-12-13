/* ==========================================================================
   Kostanay BIL v2 — Official BIL Platform Events, Exam Registry & Portals
   Supports live hydration via /api/bilorg?action=calendar with verified fallback.
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});

  /* Verified Calendar Events from bil.org.kz */
  KBIL.EVENTS = [
    {
      id: 'ev-kiot',
      start: '2026-11-25',
      end: '2026-12-15',
      tone: 'rose',
      tag: { kz: 'STEM / IT', ru: 'STEM / IT', en: 'STEM / IT' },
      title: { kz: 'KIOT advanced', ru: 'KIOT advanced', en: 'KIOT advanced (IoT & Robotics)' },
      rangeLabel: { kz: '25 қараша – 15 желтоқсан', ru: '25 ноября – 15 декабря', en: 'Nov 25 – Dec 15' },
      status: { kz: 'Қазір', ru: 'Идёт', en: 'Active' },
    },
    {
      id: 'ev-ubt2',
      start: '2026-12-07',
      end: '2026-12-11',
      tone: 'sky',
      tag: { kz: 'ҰБТ', ru: 'ЕНТ', en: 'UNT' },
      title: { kz: '10 сыныптар Байқау ҰБТ-2 сынағы', ru: '10 классы · Пробное ЕНТ-2', en: 'Grade 10 Practice UNT-2' },
      rangeLabel: { kz: '7 – 11 желтоқсан', ru: '7 – 11 декабря', en: 'Dec 7 – 11' },
      status: { kz: 'Қазір', ru: 'Идёт', en: 'Active' },
    },
    {
      id: 'ev-histweek',
      start: '2026-12-07',
      end: '2026-12-11',
      tone: 'mint',
      tag: { kz: 'Апталық', ru: 'Неделя', en: 'Subject Week' },
      title: { kz: 'Тарих және География апталығы', ru: 'Неделя истории и географии', en: 'History & Geography Week' },
      rangeLabel: { kz: '7 – 11 желтоқсан', ru: '7 – 11 декабря', en: 'Dec 7 – 11' },
      status: { kz: 'Қазір', ru: 'Идёт', en: 'Active' },
    },
    {
      id: 'ev-parents',
      start: '2026-12-12',
      end: '2026-12-12',
      tone: 'sky',
      tag: { kz: 'Форум', ru: 'Форум', en: 'Forum' },
      title: { kz: 'Республикалық ата-ана форумы', ru: 'Республиканский форум родителей БИЛ', en: 'Republican BIL Parents Forum' },
      rangeLabel: { kz: '12 желтоқсан', ru: '12 декабря', en: 'Dec 12' },
      status: { kz: 'Бүгін', ru: 'Скоро', en: 'Upcoming' },
    },
    {
      id: 'ev-bts2',
      start: '2026-12-18',
      end: '2026-12-18',
      tone: 'sky',
      tag: { kz: 'БТС', ru: 'БТС', en: 'BTS' },
      title: { kz: 'БТС-2 · Білім Тексеру Сынағы', ru: 'БТС-2 · Білім Тексеру Сынағы (7–10 классы)', en: 'BTS-2 · Quarter 2 Benchmark (Grades 7–10)' },
      rangeLabel: { kz: '18 желтоқсан', ru: '18 декабря', en: 'Dec 18' },
      status: { kz: 'Жоспарда', ru: 'По графику', en: 'Scheduled' },
    },
    {
      id: 'ev-kbo2',
      start: '2027-01-24',
      end: '2027-01-24',
      tone: 'mint',
      tag: { kz: 'ҚБО', ru: 'ҚБО', en: 'KBO' },
      title: { kz: 'ҚБО-2 · Қазақстан Білім Олимпиадасы', ru: 'ҚБО-2 · Казахстанская Билим Олимпиада (II этап)', en: 'KBO-2 · Kazakhstan Bilim Olympiad Round II' },
      rangeLabel: { kz: '24 қаңтар', ru: '24 января', en: 'Jan 24' },
      status: { kz: 'Жоспарда', ru: 'По графику', en: 'Scheduled' },
    },
    {
      id: 'ev-bts3',
      start: '2027-02-27',
      end: '2027-02-27',
      tone: 'sky',
      tag: { kz: 'БТС', ru: 'БТС', en: 'BTS' },
      title: { kz: 'БТС-3 · Білім Тексеру Сынағы', ru: 'БТС-3 · Білім Тексеру Сынағы (7–10 классы)', en: 'BTS-3 · Academic Benchmark Exam (Grades 7–10)' },
      rangeLabel: { kz: '27 ақпан', ru: '27 февраля', en: 'Feb 27' },
      status: { kz: 'Жоспарда', ru: 'По графику', en: 'Scheduled' },
    },
    {
      id: 'ev-kbo3',
      start: '2027-04-11',
      end: '2027-04-11',
      tone: 'mint',
      tag: { kz: 'ҚБО', ru: 'ҚБО', en: 'KBO' },
      title: { kz: 'ҚБО-3 · Республикалық финал', ru: 'ҚБО-3 · Республиканский финал БИЛ', en: 'KBO-3 · National BIL Final' },
      rangeLabel: { kz: '11 сәуір', ru: '11 апреля', en: 'Apr 11' },
      status: { kz: 'Жоспарда', ru: 'По графику', en: 'Scheduled' },
    },
    {
      id: 'ev-bts4',
      start: '2027-05-05',
      end: '2027-05-06',
      tone: 'sky',
      tag: { kz: 'БТС', ru: 'БТС', en: 'BTS' },
      title: { kz: 'БТС-4 · Жылдық қорытынды сынақ', ru: 'БТС-4 · Итоговый годовой срез (5–6 мая)', en: 'BTS-4 · Annual Final Benchmark (May 5–6)' },
      rangeLabel: { kz: '5 – 6 мамыр', ru: '5 – 6 мая', en: 'May 5 – 6' },
      status: { kz: 'Жоспарда', ru: 'По графику', en: 'Scheduled' },
    },
  ];

  /* Verified instant calendar provider + optional live bil.org.kz hydration after student login */
  KBIL.abortPendingBackground = function () {};

  KBIL.hydrateLiveCalendar = function (liveEvents) {
    if (!Array.isArray(liveEvents) || !liveEvents.length) return;
    const mapped = liveEvents.map(function (ev) {
      return {
        id: ev.id || ('bo-' + ev.start),
        start: ev.start,
        end: ev.end || ev.start,
        tone: 'sky',
        tag: { kz: 'bil.org.kz', ru: 'bil.org.kz', en: 'bil.org.kz' },
        title: { kz: ev.title, ru: ev.title, en: ev.title },
        rangeLabel: { kz: ev.start, ru: ev.start, en: ev.start },
        status: { kz: 'bil.org.kz', ru: 'bil.org.kz', en: 'bil.org.kz' },
      };
    });
    const existingIds = new Set(KBIL.EVENTS.map(function (e) { return e.id; }));
    mapped.forEach(function (m) {
      if (!existingIds.has(m.id)) KBIL.EVENTS.push(m);
    });
    KBIL.EVENTS.sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    document.dispatchEvent(new CustomEvent('kbil:calendar'));
  };

  KBIL.fetchLiveCalendar = async function () {
    return { live: false, events: KBIL.EVENTS };
  };

  /* Official BIL Exam Collections from bil.org.kz */
  KBIL.EXAM_REGISTRY = [
    {
      code: 'KBO',
      name: 'ҚБО-1',
      fullName: {
        kz: 'Қазақстан Білім Олимпиадасы · I кезең',
        ru: 'Қазақстан Білім Олимпиадасы · I этап',
        en: 'Kazakhstan Bilim Olympiad · Round I',
      },
      date: '2026-11-28',
      grades: { kz: '7–11 сынып (пән кодтары 0107–5311)', ru: '7–11 классы (коды предметов 0107–5311)', en: 'Grades 7–11 (subject codes 0107–5311)' },
      rules: { kz: 'Салмағы: 7-сынып — 20%, 8–11 сынып — 30%', ru: 'Вес этапа: 7 кл. — 20%, 8–11 кл. — 30%', en: 'Weight: Grade 7 — 20%, Grades 8–11 — 30%' },
    },
    {
      code: 'KBO',
      name: 'ҚБО-2',
      fullName: {
        kz: 'Қазақстан Білім Олимпиадасы · II кезең',
        ru: 'Қазақстан Білім Олимпиадасы · II этап',
        en: 'Kazakhstan Bilim Olympiad · Round II',
      },
      date: '2027-01-24',
      grades: { kz: '7–11 сынып · Олимпиадалық резерв', ru: '7–11 классы · Олимпиадный резерв', en: 'Grades 7–11 · Olympiad Reserve' },
      rules: { kz: 'Салмағы: 7-сынып — 40%, 8–11 сынып — 35%', ru: 'Вес этапа: 7 кл. — 40%, 8–11 кл. — 35%', en: 'Weight: Grade 7 — 40%, Grades 8–11 — 35%' },
    },
    {
      code: 'KBO',
      name: 'ҚБО-3',
      fullName: {
        kz: 'Қазақстан Білім Олимпиадасы · III финал',
        ru: 'Қазақстан Білім Олимпиадасы · III финал',
        en: 'Kazakhstan Bilim Olympiad · Round III Final',
      },
      date: '2027-04-11',
      grades: { kz: '7–11 сынып · БИЛ мектептері рейтингі', ru: '7–11 классы · Итоговый рейтинг лицеев БИЛ', en: 'Grades 7–11 · National BIL School Ranking' },
      rules: { kz: 'Салмағы: 7-сынып — 40%, 8–11 сынып — 35%', ru: 'Вес этапа: 7 кл. — 40%, 8–11 кл. — 35%', en: 'Weight: Grade 7 — 40%, Grades 8–11 — 35%' },
    },
    {
      code: 'BTS',
      name: 'БТС-1',
      fullName: {
        kz: 'Білім Тексеру Сынағы · 1-тоқсан',
        ru: 'Білім Тексеру Сынағы · 1 четверть',
        en: 'Bilim Tekseru Synagy · Quarter 1',
      },
      date: '2026-10-15',
      grades: { kz: '7–10 сынып (Қазақ және Орыс топтары)', ru: '7–10 классы (Казахская и Русская группы)', en: 'Grades 7–10 (Kazakh & Russian tracks)' },
      rules: { kz: '100 балл · Өту шегі: 50% (кемінде 4 балл/пән)', ru: '100 баллов · Порог: 50% (мин. 4 балла/предмет)', en: '100-pt scale · Pass: 50% (min 4 pts/subject)' },
    },
    {
      code: 'BTS',
      name: 'БТС-2',
      fullName: {
        kz: 'Білім Тексеру Сынағы · 2-тоқсан',
        ru: 'Білім Тексеру Сынағы · 2 четверть',
        en: 'Bilim Tekseru Synagy · Quarter 2',
      },
      date: '2026-12-18',
      grades: { kz: '7–10 сынып (кодтар 2071kz/ru – 2102kz/ru)', ru: '7–10 классы (коды 2071kz/ru – 2102kz/ru)', en: 'Grades 7–10 (codes 2071kz/ru – 2102kz/ru)' },
      rules: { kz: 'Өту шегі: 50% · Мектеп рейтингіне есептеледі', ru: 'Порог: 50% · Учитывается в рейтинге лицеев', en: 'Pass: 50% · Counts toward BIL network rating' },
    },
    {
      code: 'BTS',
      name: 'БТС-3',
      fullName: {
        kz: 'Білім Тексеру Сынағы · 3-тоқсан',
        ru: 'Білім Тексеру Сынағы · 3 четверть',
        en: 'Bilim Tekseru Synagy · Quarter 3',
      },
      date: '2027-02-27',
      grades: { kz: '7–10 сынып (кодтар 3071kz/ru – 3102kz/ru)', ru: '7–10 классы (коды 3071kz/ru – 3102kz/ru)', en: 'Grades 7–10 (codes 3071kz/ru – 3102kz/ru)' },
      rules: { kz: 'Өту шегі: 50% · Пәндер бойынша динамика', ru: 'Порог: 50% · Анализ динамики по предметам', en: 'Pass: 50% · Subject progress tracking' },
    },
    {
      code: 'BTS',
      name: 'БТС-4',
      fullName: {
        kz: 'Білім Тексеру Сынағы · Жылдық қорытынды',
        ru: 'Білім Тексеру Сынағы · Итоговый годовой',
        en: 'Bilim Tekseru Synagy · Annual Final',
      },
      date: '2027-05-05',
      grades: { kz: '7–10 сынып · 2 күндік қорытынды сессия (5–6 мамыр)', ru: '7–10 классы · 2-дневная итоговая сессия (5–6 мая)', en: 'Grades 7–10 · 2-day final session (May 5–6)' },
      rules: { kz: 'Өту шегі: 50% · Жылдық білім бақылауы', ru: 'Порог: 50% · Годовой срез знаний', en: 'Pass: 50% · Annual mastery check' },
    },
    {
      code: 'PET',
      name: 'PET-1 & PET-2',
      fullName: {
        kz: 'Cambridge English · 8-сынып тіл емтиханы',
        ru: 'Cambridge English · Экзамен 8 класса',
        en: 'Cambridge English Assessment (Grade 8)',
      },
      date: '2027-04-24',
      grades: { kz: '8-сынып · Ағылшын тілі (2 бөлім: коэфф. 0.833 және 1.0)', ru: '8 класс · Английский язык (2 части: коэф. 0.833 и 1.0)', en: 'Grade 8 · English CEFR (2 papers: weights 0.833 & 1.0)' },
      rules: { kz: '0–44 Fail · 45+ A2 · 70+ Pass · 85+ B1 · 90+ B2', ru: '0–44 Fail · 45+ A2 · 70+ Pass · 85+ B1 · 90+ B2', en: '0–44 Fail · 45+ A2 · 70+ Pass · 85+ B1 · 90+ B2' },
    },
    {
      code: 'TSS',
      name: 'TSS-1 (8–9 Sinif)',
      fullName: {
        kz: 'Türkçe Seviye Sınavı · Түрік тілі емтиханы',
        ru: 'Türkçe Seviye Sınavı · Экзамен по турецкому языку',
        en: 'Türkçe Seviye Sınavı · Turkish Level Exam',
      },
      date: '2026-11-25',
      grades: { kz: '8–9 сынып · Түрік тілі деңгейлік сынағы', ru: '8–9 классы · Уровневый экзамен по турецкому языку', en: 'Grades 8–9 · Turkish Proficiency Exam' },
      rules: { kz: '45+ Orta (A2) · 70+ Geçti · 85+ Yüksek · 90+ Üstün (B1)', ru: '45+ Orta (A2) · 70+ Geçti · 85+ Yüksek · 90+ Üstün (B1)', en: '45+ Orta (A2) · 70+ Pass · 85+ High · 90+ Distinction (B1)' },
    },
  ];

  /* Core Official Student Portals */
  KBIL.ECOSYSTEM = [
    {
      name: { kz: 'BIL Platform', ru: 'BIL Platform', en: 'BIL Platform' },
      sub: { kz: 'bil.org.kz · БТС, ҚБО және мектеп күнтізбесі', ru: 'bil.org.kz · БТС, ҚБО и календарь событий', en: 'bil.org.kz · BTS, KBO, and school calendar' },
      url: 'https://bil.org.kz',
    },
    {
      name: { kz: 'BilimClass', ru: 'BilimClass', en: 'BilimClass' },
      sub: { kz: 'bilimclass.kz · Электрондық күнделік пен бағалар', ru: 'bilimclass.kz · Электронный журнал и оценки', en: 'bilimclass.kz · Electronic gradebook' },
      url: 'https://www.bilimclass.kz',
    },
    {
      name: { kz: 'EduPage Қостанай', ru: 'EduPage Костанай', en: 'EduPage Kostanay' },
      sub: { kz: 'kostanaybilim.edupage.org · Сабақ кестесі', ru: 'kostanaybilim.edupage.org · Расписание уроков', en: 'kostanaybilim.edupage.org · Class timetable' },
      url: 'https://kostanaybilim.edupage.org',
    },
    {
      name: { kz: '«Білім-Инновация» қоры', ru: 'Фонд «Білім-Инновация»', en: 'Bilim-Innovation Foundation' },
      sub: { kz: 'bil.edu.kz · Лицейлер желісінің ресми сайты', ru: 'bil.edu.kz · Официальный сайт сети лицеев', en: 'bil.edu.kz · Official BIL school network' },
      url: 'https://bil.edu.kz',
    },
  ];
})();
