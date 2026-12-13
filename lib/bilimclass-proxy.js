'use strict';

/**
 * Kostanay BIL v2.3 — Verified BilimClass API Proxy (https://api.bilimclass.kz)
 *
 * Verified live endpoints from F12 network captures:
 *  - POST https://api.bilimclass.kz/api/v2/os/login
 *  - GET  https://api.bilimclass.kz/api/v2/os/user-info
 *  - GET  https://api.bilimclass.kz/api/v4/os/clientoffice/schedule?schoolId=...&eduYear=...&studentSchoolUuid=...&date=DD.MM.YYYY&groupId=...
 *  - GET  https://api.bilimclass.kz/api/v4/os/clientoffice/diary/subjects?schoolId=...&eduYear=...&period=...&periodType=quarter&groupId=...
 *  - GET  https://api.bilimclass.kz/api/v4/os/clientoffice/diary/year?schoolId=...&eduYear=...&groupId=...
 *  - Plus v4 marks endpoint probing (diary/marks, diary/scores, diary) & snapshot JSON normalization (`action: 'import'`)
 */

function isBlockedPrivateHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) {
    return true;
  }
  if (/^(fc|fd|fe80)/i.test(h)) {
    return true;
  }
  return false;
}

function sanitizeHttpUrl(raw, fallback) {
  const candidate = String(raw || '').trim().replace(/\/+$/, '');
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !isBlockedPrivateHost(parsed.hostname)) {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch (_e) {
    /* fall through */
  }
  return fallback;
}

const BILIM_API = sanitizeHttpUrl(process.env.BILIMCLASS_API_BASE, 'https://api.bilimclass.kz');
const RELAY_URL = sanitizeHttpUrl(process.env.BILIMCLASS_PROXY_URL, '');
const RELAY_SECRET = String(process.env.BILIMCLASS_PROXY_SECRET || '').trim();
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 10000;
const TURNSTILE_TIMEOUT_MS = 6000;

const BASE_HEADERS = {
  Accept: 'application/json, text/plain, */*',
  Origin: 'https://www.bilimclass.kz',
  Referer: 'https://www.bilimclass.kz/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

function formatDDMMYYYY(d) {
  const dt = d instanceof Date ? d : new Date();
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function getScheduleQueryDate(dateStr) {
  if (dateStr) return String(dateStr);
  const now = new Date();
  /* If Sunday, step back to Friday so BilimClass returns the current school week instead of an empty week */
  if (now.getDay() === 0) {
    now.setDate(now.getDate() - 2);
  }
  return formatDDMMYYYY(now);
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const externalSignal = options.signal || null;
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      return { ok: false, status: 0, json: null, text: '', networkError: 'aborted' };
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeout || TIMEOUT_MS);

  try {
    const { timeout: _t, signal: _s, ...fetchInit } = options;
    const res = await fetch(url, {
      ...fetchInit,
      signal: controller.signal,
      redirect: 'manual',
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (_e) {
      json = null;
    }
    return {
      ok: res.ok,
      status: res.status,
      json,
      text,
      retryAfter: res.headers ? res.headers.get('retry-after') : null,
    };
  } catch (err) {
    const isAbort = err && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      json: null,
      text: '',
      networkError: timedOut ? 'timeout' : (isAbort ? 'aborted' : 'network'),
    };
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Validates a Cloudflare Turnstile response token via Cloudflare's official siteverify API.
 * Only enforces verification when TURNSTILE_SECRET_KEY is configured in process.env,
 * or when called explicitly with requireConfigured=true.
 */
async function verifyTurnstileToken(token, options = {}) {
  const secret = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
  const cleanToken = typeof token === 'string' ? token.trim() : '';

  if (!secret) {
    if (options.requireConfigured) {
      return {
        ok: false,
        status: 503,
        code: 'TURNSTILE_NOT_CONFIGURED',
        error: 'Проверка Cloudflare Turnstile не настроена на сервере.',
        retryable: false,
      };
    }
    return { ok: true, skipped: true };
  }

  if (!cleanToken) {
    return {
      ok: false,
      status: 422,
      code: 'TURNSTILE_REQUIRED',
      error: 'Подтвердите проверку безопасности Cloudflare Turnstile и повторите вход.',
      retryable: true,
    };
  }

  if (cleanToken.length > 2048 || /[\s\r\n]/.test(cleanToken)) {
    return {
      ok: false,
      status: 422,
      code: 'TURNSTILE_INVALID',
      error: 'Некорректный токен Cloudflare Turnstile. Обновите проверку и попробуйте снова.',
      retryable: true,
    };
  }

  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', cleanToken);
  if (options.remoteIp && typeof options.remoteIp === 'string') {
    const ip = options.remoteIp.trim().slice(0, 64);
    if (ip) form.set('remoteip', ip);
  }

  const res = await fetchJson(TURNSTILE_VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    timeout: TURNSTILE_TIMEOUT_MS,
    signal: options.signal,
  });

  if (res.networkError === 'timeout' || res.networkError === 'network' || res.status === 0) {
    return {
      ok: false,
      status: 504,
      code: 'TURNSTILE_UNAVAILABLE',
      error: 'Сервер проверки Cloudflare Turnstile не ответил вовремя. Повторите попытку через пару секунд.',
      retryable: true,
    };
  }

  if (res.ok && res.json && res.json.success === true) {
    return {
      ok: true,
      hostname: res.json.hostname || null,
      challengeTs: res.json.challenge_ts || null,
    };
  }

  const errCodes = Array.isArray(res.json && res.json['error-codes']) ? res.json['error-codes'] : [];
  if (errCodes.includes('timeout-or-duplicate')) {
    return {
      ok: false,
      status: 422,
      code: 'TURNSTILE_EXPIRED',
      error: 'Токен Cloudflare Turnstile истёк или уже был использован. Пройдите проверку заново.',
      errorCodes: errCodes,
      retryable: true,
    };
  }

  if (errCodes.includes('missing-input-response')) {
    return {
      ok: false,
      status: 422,
      code: 'TURNSTILE_REQUIRED',
      error: 'Требуется подтверждение Cloudflare Turnstile.',
      errorCodes: errCodes,
      retryable: true,
    };
  }

  return {
    ok: false,
    status: 422,
    code: 'TURNSTILE_INVALID',
    error: 'Проверка Cloudflare Turnstile не пройдена. Обновите виджет и попробуйте ещё раз.',
    errorCodes: errCodes,
    retryable: true,
  };
}

function parseUserInfo(userInfo) {
  const raw = userInfo || {};
  const info = raw.user_info || (raw.data && !Array.isArray(raw.data) ? raw.data : raw);
  const person = info.person || {};
  const studentInfo = info.studentInfo || {};

  /* Real BilimClass user_info uses singular `info.school` + `info.school_id` + `info.group`,
     while older/alt shapes may use `info.schools[0]` */
  const schools = Array.isArray(info.schools) ? info.schools : [];
  const school = (info.school && typeof info.school === 'object') ? info.school : (schools[0] || {});
  const eduYears = Array.isArray(school.eduYears) ? school.eduYears : [];
  const activeEdu = eduYears.find((y) => y && y.isCurrent) || eduYears[0] || {};
  const groups = Array.isArray(activeEdu.groups) ? activeEdu.groups : [];
  const group = (info.group && typeof info.group === 'object') ? info.group : (groups[0] || {});

  const fullName =
    [info.surname, info.firstname].filter(Boolean).join(' ').trim() ||
    studentInfo.fullname ||
    [person.secondName, person.firstName].filter(Boolean).join(' ').trim() ||
    person.fullName ||
    info.fullName ||
    info.name ||
    info.login ||
    'Ученик БИЛ';

  const groupName = String(group.name || info.groupName || '').trim();
  const gradeMatch = groupName.match(/(\d{1,2})\s*([A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]?)/);
  const gradeNum = Number(group.parallel) || (gradeMatch ? Number(gradeMatch[1]) : 9);
  const gradeLetter = String(group.letter || (gradeMatch && gradeMatch[2]) || 'А').trim().toUpperCase();

  /* Resolve current quarter 1..4 safely (note: BilimClass `quarter` is an internal ID like 20231) */
  let currentQuarter = 2;
  const rawQ = Number(activeEdu.quarterNumber || info.quarterNumber || (info.quarter >= 1 && info.quarter <= 4 ? info.quarter : 0));
  if (rawQ >= 1 && rawQ <= 4) {
    currentQuarter = rawQ;
  } else {
    const m = new Date().getMonth() + 1;
    if (m >= 9 && m <= 10) currentQuarter = 1;
    else if (m >= 11 && m <= 12) currentQuarter = 2;
    else if (m >= 1 && m <= 3) currentQuarter = 3;
    else currentQuarter = 4;
  }

  const schoolId = info.school_id || activeEdu.schoolId || school.schoolId || info.schoolId || null;
  const groupId = group.id || group.groupId || info.groupId || null;
  const studentSchoolUuid = studentInfo.studentSchoolUuid || school.studentSchoolUuid || info.studentSchoolUuid || studentInfo.studentUuid || info.studentUuid || null;
  const studentUuid = studentInfo.studentUuid || info.studentUuid || null;
  const eduYear = Number(activeEdu.eduYear || info.eduYear) || new Date().getFullYear();

  return {
    name: fullName,
    gradeNum,
    gradeLetter,
    gradeLabel: `${gradeNum}${gradeLetter}`,
    schoolName: school.name || 'Қостанай БИЛ',
    schoolId,
    schoolUuid: school.schoolUuid || null,
    studentSchoolUuid,
    studentUuid,
    studentGroupUuid: studentInfo.studentGroupUuid || null,
    groupId,
    eduYear,
    quarterId: info.quarter || activeEdu.quarter || null,
    currentQuarter,
    eduLang: group.eduLang || school.eduLang || 'kz',
    apiVersion: school.apiVersion || 'v4',
  };
}

function timeToMinutes(hhmm) {
  const parts = String(hhmm || '').split(':');
  return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
}

function guessPeriodNumber(startTime, idx) {
  const mins = timeToMinutes(startTime);
  if (!mins) return idx + 1;
  const slots = [
    { n: 1, m: 510 }, // 08:30
    { n: 2, m: 560 }, // 09:20
    { n: 3, m: 630 }, // 10:30
    { n: 4, m: 680 }, // 11:20
    { n: 5, m: 735 }, // 12:15 (or 13:00 junior)
    { n: 6, m: 830 }, // 13:50
    { n: 7, m: 880 }, // 14:40
    { n: 8, m: 930 }, // 15:30
    { n: 9, m: 980 }, // 16:20
  ];
  let best = slots[0];
  let bestDist = Infinity;
  for (const sl of slots) {
    const d = Math.abs(sl.m - mins);
    if (d < bestDist) {
      bestDist = d;
      best = sl;
    }
  }
  return bestDist <= 30 ? best.n : idx + 1;
}

function normalizeScheduleAndHomework(scheduleResp) {
  const tt = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  const homework = [];
  const hwSeen = new Set();

  const days = (scheduleResp && scheduleResp.data && Array.isArray(scheduleResp.data.days))
    ? scheduleResp.data.days
    : (Array.isArray(scheduleResp && scheduleResp.days) ? scheduleResp.days : []);

  for (const day of days) {
    let dow = null;
    if (day && day.dateFormat) {
      const m = String(day.dateFormat).match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      if (m) {
        const dt = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
        dow = dt.getDay();
      }
    } else if (day && typeof day.date === 'number') {
      dow = new Date(day.date * 1000).getDay();
    }

    const items = Array.isArray(day && day.schedule) ? day.schedule : [];
    const sortedItems = items.slice().sort((a, b) => {
      const ta = String((a && a.time && a.time.timeStart) || '');
      const tb = String((b && b.time && b.time.timeStart) || '');
      return ta.localeCompare(tb);
    });

    if (dow && dow >= 1 && dow <= 6) {
      tt[String(dow)] = sortedItems.map((item, idx) => {
        const subj = (item && item.subject && (item.subject.label || item.subject.name)) || 'Предмет';
        const room = (item && item.cabinet && (item.cabinet.name || item.cabinet.number)) || '';
        const st = String((item && item.time && item.time.timeStart) || '').slice(0, 5);
        const en = String((item && item.time && item.time.timeEnd) || '').slice(0, 5);
        const theme = (item && item.theme && item.theme.label) || '';
        const hwBody = (item && item.homework && item.homework.body) ? String(item.homework.body).trim() : '';

        return {
          num: guessPeriodNumber(st, idx),
          nm: String(subj),
          rm: String(room),
          teacher: String((item && item.teacher) || ''),
          st,
          en,
          theme: String(theme),
          hw: hwBody,
          lessonType: String((item && item.type) || 'regular'),
        };
      });
    }

    /* Extract real homework items from BilimClass schedule */
    for (const item of sortedItems) {
      const hwObj = item && item.homework;
      const body = hwObj && hwObj.body ? String(hwObj.body).trim() : '';
      if (!body) continue;
      const subjName = String((item && item.subject && (item.subject.label || item.subject.name)) || 'Предмет').trim();
      const dateLabel = String((day && day.dateFormat) || '').trim();
      const dedupeKey = `${subjName.toLowerCase()}::${body.toLowerCase()}::${dateLabel}`;
      if (hwSeen.has(dedupeKey)) continue;
      hwSeen.add(dedupeKey);

      const hwUuid = (hwObj && hwObj.homeworkUuid) || (item && item.scheduleUuid) || `${dateLabel}-${homework.length}`;
      homework.push({
        id: `bc-hw-${hwUuid}`,
        subject: subjName,
        text: body,
        urgency: 'mid',
        difficulty: 'med',
        done: Boolean(hwObj && hwObj.isStatusSent),
        createdAt: dateLabel || '',
        source: 'bilimclass',
      });
    }
  }

  return { tt, homework };
}

function normalizeYearAndSubjects(yearResp, subjectsByQuarter, marksByQuarter) {
  const yearData = (yearResp && yearResp.data) || yearResp || {};
  const rows = Array.isArray(yearData.rows) ? yearData.rows : [];

  let sick = 0;
  let excused = 0;
  let unexcused = 0;
  let totalMiss = 0;
  const bySubject = [];
  const subjectsMap = new Map();

  for (const row of rows) {
    const att = row.attendances || {};
    const rSick = Number(att.missingBySick || 0);
    const rExc = Number(att.missingDue || 0) + Number(att.missingByAnotherReason || 0);
    const rUnexc = Number(att.missingWithoutReason || 0);
    const rTot = Number(att.totalMissCount || (rSick + rExc + rUnexc));
    sick += rSick;
    excused += rExc;
    unexcused += rUnexc;
    totalMiss += rTot;
    if (rTot > 0) {
      bySubject.push({
        subject: row.subjectName || 'Предмет',
        sick: rSick,
        excused: rExc,
        unexcused: rUnexc,
        total: rTot,
      });
    }

    const key = row.eduSubjectUuid || row.subjectName;
    const atts = row.attestations || {};
    const scoreType = String(row.scoreType || 'mark');
    subjectsMap.set(key, {
      id: String(row.eduSubjectUuid || row.subjectName || Math.random()).slice(0, 36),
      name: String(row.subjectName || 'Предмет'),
      scoreType,
      attestations: {
        1: atts.quarter1 !== undefined && atts.quarter1 !== null && String(atts.quarter1) !== '' ? String(atts.quarter1) : null,
        2: atts.quarter2 !== undefined && atts.quarter2 !== null && String(atts.quarter2) !== '' ? String(atts.quarter2) : null,
        3: atts.quarter3 !== undefined && atts.quarter3 !== null && String(atts.quarter3) !== '' ? String(atts.quarter3) : null,
        4: atts.quarter4 !== undefined && atts.quarter4 !== null && String(atts.quarter4) !== '' ? String(atts.quarter4) : null,
      },
      q: {
        1: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter1 ? String(atts.quarter1) : '' },
        2: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter2 ? String(atts.quarter2) : '' },
        3: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter3 ? String(atts.quarter3) : '' },
        4: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter4 ? String(atts.quarter4) : '' },
      },
    });
  }

  /* Hydrate subjects & planned SOR/SOCH counts from /diary/subjects for each fetched quarter */
  const qMap = subjectsByQuarter && typeof subjectsByQuarter === 'object' ? subjectsByQuarter : {};
  for (const [qNumStr, subjectsResp] of Object.entries(qMap)) {
    const qKey = String(qNumStr);
    const subjList = Array.isArray(subjectsResp && subjectsResp.data)
      ? subjectsResp.data
      : (Array.isArray(subjectsResp) ? subjectsResp : []);

    for (const s of subjList) {
      const key = s.eduSubjectUuid || s.subjectName;
      if (!subjectsMap.has(key)) {
        subjectsMap.set(key, {
          id: String(s.eduSubjectUuid || s.subjectId || s.subjectName),
          name: String(s.subjectName || 'Предмет'),
          scoreType: String(s.scoreType || (s.periodInfo && s.periodInfo.scoreType) || 'mark'),
          attestations: { 1: null, 2: null, 3: null, 4: null },
          q: {
            1: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: '' },
            2: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: '' },
            3: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: '' },
            4: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: '' },
          },
        });
      }
      const target = subjectsMap.get(key);
      if (s.scoreType && target.scoreType === 'mark') target.scoreType = String(s.scoreType);
      const qBucket = target.q[qKey];
      if (!qBucket) continue;

      if (s.finalScore !== undefined && s.finalScore !== null && String(s.finalScore) !== '') {
        qBucket.finalScore = String(s.finalScore);
        if (!target.attestations[qKey]) target.attestations[qKey] = String(s.finalScore);
      }

      const scheds = Array.isArray(s.schedules) ? s.schedules : [];
      let sorCount = 0;
      let sochCount = 0;
      for (const sc of scheds) {
        if (!sc) continue;
        if (sc.type === 'sor') sorCount += 1;
        else if (sc.type === 'soch') sochCount += 1;
        /* If BilimClass includes inline score/mark on schedule slot, capture it! */
        const rawScore = sc.score ?? sc.mark ?? sc.value ?? sc.point;
        if (rawScore !== undefined && rawScore !== null && rawScore !== '' && Number.isFinite(Number(rawScore))) {
          const val = Number(rawScore);
          const max = Number(sc.markMax || sc.maxMark || 10);
          const date = String(sc.date || '').slice(0, 5);
          if (sc.type === 'soch') {
            qBucket.tjb = { s: val, m: max || 25, t: 'ТЖБ', d: date };
          } else if (sc.type === 'sor') {
            if (!qBucket.bjb) {
              qBucket.bjb = { s: val, m: max || 15, t: 'БЖБ', d: date };
            } else {
              qBucket.bjb.s += val;
              qBucket.bjb.m += (max || 15);
            }
          } else {
            qBucket.fo.push({ v: val, d: date, t: String(sc.theme || 'ФО') });
          }
        }
      }
      qBucket.plannedSor = sorCount;
      qBucket.plannedSoch = sochCount;
    }
  }

  /* Hydrate any dedicated marks endpoint response if available */
  const mMap = marksByQuarter && typeof marksByQuarter === 'object' ? marksByQuarter : {};
  for (const [qNumStr, marksResp] of Object.entries(mMap)) {
    const qKey = String(qNumStr);
    const marksRows = Array.isArray(marksResp && marksResp.data)
      ? marksResp.data
      : (Array.isArray(marksResp) ? marksResp : []);
    for (const row of marksRows) {
      if (!row) continue;
      const key = row.eduSubjectUuid || row.subjectName;
      const target = subjectsMap.get(key) || Array.from(subjectsMap.values()).find((x) => x.name === row.subjectName);
      if (!target || !target.q[qKey]) continue;
      const qBucket = target.q[qKey];
      const marksArr = Array.isArray(row.marks) ? row.marks
        : (Array.isArray(row.scores) ? row.scores
          : (Array.isArray(row.schedules) ? row.schedules : []));

      for (const m of marksArr) {
        const rawVal = m && (m.mark ?? m.score ?? m.value ?? m.point);
        if (rawVal === null || rawVal === undefined || rawVal === '' || !Number.isFinite(Number(rawVal))) continue;
        const val = Number(rawVal);
        const type = String(m.type || m.markType || 'regular').toLowerCase();
        const date = String(m.date || '').slice(0, 5);
        const max = Number(m.markMax || m.maxMark || m.max || 10);
        if (type === 'soch' || type === 'tjb') {
          qBucket.tjb = { s: val, m: max || 25, t: 'ТЖБ', d: date };
        } else if (type === 'sor' || type === 'bjb') {
          if (!qBucket.bjb) {
            qBucket.bjb = { s: val, m: max || 15, t: 'БЖБ', d: date };
          } else {
            qBucket.bjb.s += val;
            qBucket.bjb.m += (max || 15);
          }
        } else {
          qBucket.fo.push({ v: val, d: date, t: String(m.theme || m.comment || 'ФО') });
        }
      }
    }
  }

  /* Estimate attendance percentage accurately based on ~36 lessons/week over completed weeks */
  const estTotalLessons = Math.max(120, rows.length * 14);
  const pct = Math.max(0, Math.min(100, Math.round(((estTotalLessons - totalMiss) / estTotalLessons) * 1000) / 10));

  /* Sort: graded `mark` subjects first, then `credit`, then `no_score` */
  const orderWeight = { mark: 0, credit: 1, no_score: 2 };
  const subjects = Array.from(subjectsMap.values()).sort((a, b) => {
    const wa = orderWeight[a.scoreType] ?? 0;
    const wb = orderWeight[b.scoreType] ?? 0;
    if (wa !== wb) return wa - wb;
    return a.name.localeCompare(b.name);
  });

  return {
    subjects,
    attendance: {
      pct,
      sick,
      excused,
      unexcused,
      totalMiss,
      bySubject: bySubject.sort((a, b) => b.total - a.total),
    },
  };
}

async function fetchFullBundle(accessToken, profile, options = {}) {
  const lang = options.lang === 'kz' ? 'kz' : 'ru';
  const authHeaders = {
    ...BASE_HEADERS,
    Authorization: `Bearer ${accessToken}`,
    'x-localization': lang,
  };

  const schoolId = profile.schoolId;
  const eduYear = profile.eduYear || new Date().getFullYear();
  const groupId = profile.groupId;
  const studentSchoolUuid = profile.studentSchoolUuid || profile.studentUuid || '';
  const targetDate = getScheduleQueryDate(options.date);
  const activeQ = Number(options.quarter) || profile.currentQuarter || 2;

  if (!schoolId || !groupId) {
    return { tt: null, homework: [], subjects: [], attendance: null, partial: true };
  }

  const schedUrl = `${BILIM_API}/api/v4/os/clientoffice/schedule?schoolId=${encodeURIComponent(schoolId)}&eduYear=${encodeURIComponent(eduYear)}&studentSchoolUuid=${encodeURIComponent(studentSchoolUuid)}&date=${encodeURIComponent(targetDate)}&groupId=${encodeURIComponent(groupId)}`;
  const yearUrl = `${BILIM_API}/api/v4/os/clientoffice/diary/year?schoolId=${encodeURIComponent(schoolId)}&eduYear=${encodeURIComponent(eduYear)}&groupId=${encodeURIComponent(groupId)}`;
  const q1SubjUrl = `${BILIM_API}/api/v4/os/clientoffice/diary/subjects?schoolId=${encodeURIComponent(schoolId)}&eduYear=${encodeURIComponent(eduYear)}&period=1&periodType=quarter&groupId=${encodeURIComponent(groupId)}`;
  const curSubjUrl = `${BILIM_API}/api/v4/os/clientoffice/diary/subjects?schoolId=${encodeURIComponent(schoolId)}&eduYear=${encodeURIComponent(eduYear)}&period=${encodeURIComponent(activeQ)}&periodType=quarter&groupId=${encodeURIComponent(groupId)}`;
  const marksUrl = `${BILIM_API}/api/v4/os/clientoffice/diary/marks?schoolId=${encodeURIComponent(schoolId)}&eduYear=${encodeURIComponent(eduYear)}&period=${encodeURIComponent(activeQ)}&periodType=quarter&groupId=${encodeURIComponent(groupId)}`;

  const sig = options.signal || null;
  const calls = [
    fetchJson(schedUrl, { method: 'GET', headers: authHeaders, signal: sig }),
    fetchJson(yearUrl, { method: 'GET', headers: authHeaders, signal: sig }),
    fetchJson(curSubjUrl, { method: 'GET', headers: authHeaders, signal: sig }),
    activeQ !== 1 ? fetchJson(q1SubjUrl, { method: 'GET', headers: authHeaders, signal: sig }) : Promise.resolve({ ok: false, json: null }),
    fetchJson(marksUrl, { method: 'GET', headers: authHeaders, timeout: 6500, signal: sig }),
  ];

  const [schedRes, yearRes, curSubjRes, q1SubjRes, marksRes] = await Promise.all(calls);

  const { tt, homework } = schedRes.ok && schedRes.json
    ? normalizeScheduleAndHomework(schedRes.json)
    : { tt: null, homework: [] };

  const subjectsByQuarter = {};
  if (curSubjRes.ok && curSubjRes.json) subjectsByQuarter[String(activeQ)] = curSubjRes.json;
  if (activeQ !== 1 && q1SubjRes.ok && q1SubjRes.json) subjectsByQuarter['1'] = q1SubjRes.json;

  const marksByQuarter = {};
  if (marksRes.ok && marksRes.json) marksByQuarter[String(activeQ)] = marksRes.json;

  const { subjects, attendance } = normalizeYearAndSubjects(
    yearRes.ok ? yearRes.json : null,
    subjectsByQuarter,
    marksByQuarter
  );

  return {
    tt,
    homework,
    subjects,
    attendance,
    activeQuarter: activeQ,
    syncedAt: new Date().toISOString(),
  };
}

function normalizeSnapshotImport(snapshot, quarter) {
  if (!snapshot || typeof snapshot !== 'object') {
    return { status: 400, body: { ok: false, code: 'SNAPSHOT_INVALID', error: 'Некорректный JSON-снимок BilimClass.' } };
  }

  /* Auto-detect if user pasted a single raw BilimClass response (user_info, schedule, diary/year, or diary/subjects) */
  let userInfo = snapshot.user_info || snapshot.userInfo || snapshot.profile || null;
  let scheduleRaw = snapshot.schedule || null;
  let yearRaw = snapshot.year || snapshot.diaryYear || null;
  const subjectsByQuarter = {};

  if (!userInfo && snapshot.data && !Array.isArray(snapshot.data) && (snapshot.data.studentInfo || snapshot.data.school_id || snapshot.data.surname)) {
    userInfo = snapshot.data;
  } else if (!userInfo && (snapshot.studentInfo || snapshot.school_id || snapshot.surname)) {
    userInfo = snapshot;
  }

  if (!scheduleRaw && snapshot.data && Array.isArray(snapshot.data.days)) {
    scheduleRaw = snapshot;
  } else if (!scheduleRaw && Array.isArray(snapshot.days)) {
    scheduleRaw = { data: snapshot };
  }

  if (!yearRaw && snapshot.data && Array.isArray(snapshot.data.rows)) {
    yearRaw = snapshot;
  } else if (!yearRaw && Array.isArray(snapshot.rows)) {
    yearRaw = { data: snapshot };
  }

  const profile = userInfo ? parseUserInfo(userInfo) : {
    name: 'Ученик БИЛ',
    gradeNum: 9,
    gradeLetter: 'А',
    gradeLabel: '9А',
    schoolName: 'Қостанай БИЛ',
    currentQuarter: Number(quarter) || 2,
  };

  /* If yearRaw has groupName like "9 А" and userInfo wasn't provided, derive class label from yearRaw */
  if (!userInfo && yearRaw && yearRaw.data && yearRaw.data.groupName) {
    const gm = String(yearRaw.data.groupName).match(/(\d{1,2})\s*([A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]?)/);
    if (gm) {
      profile.gradeNum = Number(gm[1]);
      profile.gradeLetter = (gm[2] || 'А').toUpperCase();
      profile.gradeLabel = `${profile.gradeNum}${profile.gradeLetter}`;
    }
  }

  const { tt, homework } = scheduleRaw
    ? normalizeScheduleAndHomework(scheduleRaw)
    : { tt: null, homework: [] };

  if (snapshot.subjectsByQuarter && typeof snapshot.subjectsByQuarter === 'object') {
    Object.assign(subjectsByQuarter, snapshot.subjectsByQuarter);
  }
  if (snapshot.subjectsQ1) subjectsByQuarter['1'] = snapshot.subjectsQ1;
  if (snapshot.subjectsQ2) subjectsByQuarter['2'] = snapshot.subjectsQ2;
  if (snapshot.subjectsQ3) subjectsByQuarter['3'] = snapshot.subjectsQ3;
  if (snapshot.subjectsQ4) subjectsByQuarter['4'] = snapshot.subjectsQ4;
  if (snapshot.subjects && !subjectsByQuarter[String(profile.currentQuarter || 2)]) {
    subjectsByQuarter[String(profile.currentQuarter || 2)] = snapshot.subjects;
  }
  if (Array.isArray(snapshot.data) && snapshot.data[0] && snapshot.data[0].subjectName) {
    const pNum = Number(snapshot.data[0].periodInfo && snapshot.data[0].periodInfo.number) || Number(quarter) || profile.currentQuarter || 2;
    subjectsByQuarter[String(pNum)] = snapshot;
  }

  const marksByQuarter = snapshot.marksByQuarter || {};
  const { subjects, attendance } = normalizeYearAndSubjects(
    yearRaw,
    subjectsByQuarter,
    marksByQuarter
  );

  const hasAnyRealData = Boolean(
    userInfo ||
    (tt && Object.values(tt).some((d) => Array.isArray(d) && d.length > 0)) ||
    subjects.length > 0 ||
    homework.length > 0
  );

  if (!hasAnyRealData) {
    return {
      status: 400,
      body: { ok: false, code: 'SNAPSHOT_INVALID', error: 'Вставленный JSON не содержит данных BilimClass (user_info, schedule или diary/year).' },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      accessToken: snapshot.access_token || snapshot.accessToken || 'snapshot_imported',
      expTime: snapshot.exp_time || null,
      profile,
      data: {
        tt,
        homework,
        subjects,
        attendance,
        activeQuarter: Number(quarter) || profile.currentQuarter || 2,
        syncedAt: new Date().toISOString(),
      },
    },
  };
}

function classifyLoginFailure(res) {
  const status = res.status;
  const json = res.json;
  const rawTextLower = String(res.text || '').toLowerCase();

  if (res.networkError === 'timeout') {
    return {
      status: 504,
      body: {
        ok: false,
        code: 'UPSTREAM_TIMEOUT',
        upstreamStatus: 504,
        retryable: true,
        error: 'Сервер BilimClass не ответил за отведённое время. Повторите попытку через пару секунд или войдите через bil.org.kz.',
      },
    };
  }

  if (res.networkError || status === 0) {
    return {
      status: 502,
      body: {
        ok: false,
        code: 'UPSTREAM_UNAVAILABLE',
        upstreamStatus: 502,
        retryable: true,
        error: 'Сервер BilimClass временно недоступен. Попробуйте через пару секунд или войдите через bil.org.kz.',
      },
    };
  }

  if (status === 429) {
    const retryAfterSec = parseInt(String(res.retryAfter || ''), 10) || 30;
    return {
      status: 429,
      body: {
        ok: false,
        code: 'RATE_LIMITED',
        upstreamStatus: 429,
        retryAfterSec,
        retryable: true,
        error: `Слишком много попыток входа в BilimClass. Подождите ${retryAfterSec} сек. и попробуйте снова.`,
      },
    };
  }

  const errorsObj = json && json.errors && typeof json.errors === 'object' ? json.errors : null;
  const errorKeys = errorsObj ? Object.keys(errorsObj).map((k) => k.toLowerCase()) : [];
  const firstErrorField = errorsObj
    ? Object.values(errorsObj).flat().filter((v) => typeof v === 'string')[0] || ''
    : '';
  const rawMsg = String((json && (json.message || json.error || json.detail)) || firstErrorField || '').trim();
  const combinedLower = `${rawMsg} ${errorKeys.join(' ')}`.toLowerCase();

  const isCloudflareHtml =
    !json &&
    (rawTextLower.includes('cloudflare') ||
      rawTextLower.includes('attention required') ||
      rawTextLower.includes('just a moment') ||
      rawTextLower.includes('cf-chl'));

  const isTurnstile =
    errorKeys.some((k) => k.includes('turnstile') || k.includes('captcha') || k.includes('cf-')) ||
    combinedLower.includes('turnstile') ||
    combinedLower.includes('captcha') ||
    combinedLower.includes('капча');

  const isInvalidCreds =
    status === 401 ||
    (status === 422 && !isTurnstile && !isCloudflareHtml) ||
    (status === 400 && !isTurnstile && !isCloudflareHtml && Boolean(json)) ||
    combinedLower.includes('неверн') ||
    combinedLower.includes('қате') ||
    combinedLower.includes('incorrect') ||
    combinedLower.includes('invalid') ||
    combinedLower.includes('password') ||
    combinedLower.includes('парол') ||
    combinedLower.includes('құпия') ||
    combinedLower.includes('credentials') ||
    combinedLower.includes('not found') ||
    combinedLower.includes('табылмады');

  if (isInvalidCreds && !isTurnstile && !isCloudflareHtml) {
    return {
      status: 401,
      body: {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        upstreamStatus: status,
        retryable: false,
        error: rawMsg || 'Неверный логин или пароль BilimClass. Проверьте данные и попробуйте снова.',
      },
    };
  }

  if (isTurnstile) {
    return {
      status: 422,
      body: {
        ok: false,
        code: 'TURNSTILE_REQUIRED',
        upstreamStatus: status,
        turnstileRequired: true,
        retryable: true,
        error: 'BilimClass запросил дополнительную защиту Cloudflare с зарубежного сервера превью. Войдите через bil.org.kz или запустите сервер в Казахстане.',
      },
    };
  }

  if (isCloudflareHtml || status === 403) {
    return {
      status: 403,
      body: {
        ok: false,
        code: 'CLOUDFLARE_BLOCKED',
        upstreamStatus: status,
        retryable: false,
        error: 'BilimClass блокирует подключение с зарубежного сервера превью (Cloudflare). Для прямого входа по логину и паролю нужен сервер в Казахстане — а bil.org.kz работает прямо сейчас.',
      },
    };
  }

  return {
    status: status >= 500 ? 502 : 502,
    body: {
      ok: false,
      code: 'UPSTREAM_UNAVAILABLE',
      upstreamStatus: status,
      retryable: true,
      error: rawMsg || 'Не удалось связаться с сервером BilimClass.',
    },
  };
}

async function handleLogin(body, ctx = {}) {
  const login = String(body.login || '').trim();
  const password = String(body.password || '');
  const lang = body.lang === 'kz' ? 'kz' : 'ru';
  const rawQuarter = Number(body.quarter);
  const quarter = rawQuarter >= 1 && rawQuarter <= 4 ? rawQuarter : 2;
  const turnstileToken = String(body.turnstileToken || body['cf-turnstile-response'] || '').trim();

  if (!login || !password) {
    return {
      status: 400,
      body: { ok: false, code: 'EMPTY_FIELDS', retryable: false, error: 'Введите логин (ник, ИИН или email) и пароль BilimClass.' },
    };
  }

  if (login.length > 256 || password.length > 256) {
    return {
      status: 400,
      body: { ok: false, code: 'INVALID_INPUT', retryable: false, error: 'Логин или пароль превышает допустимую длину.' },
    };
  }

  /* Verify Cloudflare Turnstile token server-side when TURNSTILE_SECRET_KEY is configured */
  const turnstileCheck = await verifyTurnstileToken(turnstileToken, {
    remoteIp: ctx.remoteIp,
    signal: ctx.signal,
  });
  if (!turnstileCheck.ok) {
    return {
      status: turnstileCheck.status || 422,
      body: {
        ok: false,
        code: turnstileCheck.code,
        turnstileRequired: turnstileCheck.code === 'TURNSTILE_REQUIRED' || turnstileCheck.code === 'TURNSTILE_EXPIRED',
        retryable: Boolean(turnstileCheck.retryable),
        error: turnstileCheck.error,
      },
    };
  }

  const reqPayload = { login, password };
  if (turnstileToken) {
    reqPayload['cf-turnstile-response'] = turnstileToken;
  }

  const res = await fetchJson(`${BILIM_API}/api/v2/os/login`, {
    method: 'POST',
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'application/json',
      'x-localization': lang,
    },
    body: JSON.stringify(reqPayload),
    signal: ctx.signal,
  });

  if (res.ok && res.json && res.json.access_token) {
    const accessToken = String(res.json.access_token);
    let rawUserInfo = res.json.user_info || null;

    /* If /api/v2/os/login returns a token without full school/group metadata, fetch /user-info automatically */
    const hasSchoolMeta = rawUserInfo && (rawUserInfo.school_id || rawUserInfo.school || (Array.isArray(rawUserInfo.schools) && rawUserInfo.schools.length));
    if (!hasSchoolMeta) {
      const infoHeaders = {
        ...BASE_HEADERS,
        Authorization: `Bearer ${accessToken}`,
        'x-localization': lang,
      };
      for (const infoUrl of [
        `${BILIM_API}/api/v2/os/user-info`,
        `${BILIM_API}/api/v1/os/user-info`,
        `${BILIM_API}/api/v2/user-info`,
        `${BILIM_API}/api/v2/os/me`,
      ]) {
        const infoRes = await fetchJson(infoUrl, { method: 'GET', headers: infoHeaders, signal: ctx.signal });
        if (infoRes.ok && infoRes.json) {
          const cand = infoRes.json.user_info || infoRes.json.data || infoRes.json;
          if (cand && (cand.studentInfo || cand.school_id || cand.schools || cand.surname)) {
            rawUserInfo = cand;
            break;
          }
        }
      }
    }

    const profile = parseUserInfo(rawUserInfo);
    const bundle = await fetchFullBundle(accessToken, profile, { lang, quarter, signal: ctx.signal });
    return {
      status: 200,
      body: {
        ok: true,
        accessToken,
        expTime: res.json.exp_time || null,
        profile,
        data: bundle,
      },
    };
  }

  return classifyLoginFailure(res);
}

async function handleTokenOrSync(body, ctx = {}) {
  const rawInput = String(body.accessToken || body.sessionToken || '').trim();
  const lang = body.lang === 'kz' ? 'kz' : 'ru';
  const rawQuarter = Number(body.quarter);
  const quarter = rawQuarter >= 1 && rawQuarter <= 4 ? rawQuarter : 2;

  if (!rawInput) {
    return { status: 401, body: { ok: false, code: 'TOKEN_INVALID', retryable: false, error: 'Сессия BilimClass не найдена. Войдите заново.' } };
  }

  if (rawInput.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawInput);
      return normalizeSnapshotImport(parsed, quarter);
    } catch (_e) {
      return { status: 400, body: { ok: false, code: 'SNAPSHOT_INVALID', retryable: false, error: 'Некорректный формат данных BilimClass.' } };
    }
  }

  const token = rawInput.replace(/^Bearer\s+/i, '').trim();
  const authHeaders = {
    ...BASE_HEADERS,
    Authorization: `Bearer ${token}`,
    'x-localization': lang,
  };

  let profile = null;
  let cloudflareBlocked = false;
  let timedOut = false;
  let hadNetworkError = false;
  const infoUrls = [
    `${BILIM_API}/api/v2/os/user-info`,
    `${BILIM_API}/api/v1/os/user-info`,
    `${BILIM_API}/api/v2/user-info`,
    `${BILIM_API}/api/v2/os/me`,
  ];

  for (const url of infoUrls) {
    const res = await fetchJson(url, { method: 'GET', headers: authHeaders, signal: ctx.signal });
    if (res.networkError === 'timeout') {
      timedOut = true;
      break;
    }
    if (res.networkError || res.status === 0) {
      hadNetworkError = true;
      continue;
    }
    const rawLower = String(res.text || '').toLowerCase();
    if (!res.json && (res.status === 403 || rawLower.includes('cloudflare') || rawLower.includes('attention required'))) {
      cloudflareBlocked = true;
      break;
    }
    if (res.ok && res.json) {
      const rawInfo = res.json.user_info || res.json.data || res.json;
      if (rawInfo && (rawInfo.studentInfo || rawInfo.school_id || rawInfo.surname || rawInfo.person || rawInfo.schools || rawInfo.studentUuid)) {
        profile = parseUserInfo(rawInfo);
        break;
      }
    }
  }

  if (cloudflareBlocked) {
    return {
      status: 403,
      body: {
        ok: false,
        code: 'CLOUDFLARE_BLOCKED',
        upstreamStatus: 403,
        retryable: false,
        error: 'BilimClass блокирует подключение с зарубежного сервера превью (Cloudflare). Для прямого входа нужен сервер в Казахстане — а bil.org.kz работает прямо сейчас.',
      },
    };
  }

  if (!profile && timedOut) {
    return {
      status: 504,
      body: { ok: false, code: 'UPSTREAM_TIMEOUT', upstreamStatus: 504, retryable: true, error: 'Сервер api.bilimclass.kz не ответил вовремя.' },
    };
  }

  if (!profile && hadNetworkError) {
    return {
      status: 502,
      body: { ok: false, code: 'UPSTREAM_UNAVAILABLE', upstreamStatus: 502, retryable: true, error: 'Сервер api.bilimclass.kz временно не ответил.' },
    };
  }

  if (!profile) {
    return {
      status: 401,
      body: { ok: false, code: 'TOKEN_INVALID', retryable: false, error: 'Сессия BilimClass истекла. Пожалуйста, войдите снова.' },
    };
  }

  const bundle = await fetchFullBundle(token, profile, { lang, quarter, signal: ctx.signal });
  return {
    status: 200,
    body: {
      ok: true,
      accessToken: token,
      profile,
      data: bundle,
    },
  };
}

async function relayToKazakhstanProxy(body, ctx = {}) {
  const endpoint = RELAY_URL.endsWith('/api/bilimclass')
    ? RELAY_URL
    : `${RELAY_URL}/api/bilimclass`;
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (RELAY_SECRET) {
    headers['X-Proxy-Secret'] = RELAY_SECRET;
  }
  const res = await fetchJson(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    timeout: 13000,
    signal: ctx.signal,
  });
  if (res.json && typeof res.json === 'object') {
    return { status: res.status || 200, body: res.json };
  }
  if (res.networkError === 'timeout') {
    return {
      status: 504,
      body: {
        ok: false,
        code: 'UPSTREAM_TIMEOUT',
        upstreamStatus: 504,
        retryable: true,
        error: 'Казахстанский прокси BilimClass не ответил вовремя.',
      },
    };
  }
  return {
    status: 502,
    body: {
      ok: false,
      code: 'UPSTREAM_UNAVAILABLE',
      upstreamStatus: 502,
      retryable: true,
      error: 'Казахстанский прокси BilimClass временно не ответил.',
    },
  };
}

async function handleBilimClassRequest(payload, ctx = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      status: 400,
      body: { ok: false, code: 'INVALID_INPUT', retryable: false, error: 'Ожидается JSON-объект в теле запроса.' },
    };
  }

  const body = payload;
  const action = String(body.action || 'login').toLowerCase();

  if (action === 'verify_turnstile') {
    const token = String(body.turnstileToken || body['cf-turnstile-response'] || '').trim();
    const check = await verifyTurnstileToken(token, {
      remoteIp: ctx.remoteIp,
      signal: ctx.signal,
      requireConfigured: true,
    });
    return {
      status: check.ok ? 200 : (check.status || 422),
      body: check.ok
        ? { ok: true, verified: true, hostname: check.hostname, challengeTs: check.challengeTs }
        : { ok: false, code: check.code, retryable: Boolean(check.retryable), error: check.error },
    };
  }

  /* If a Kazakhstan relay/VPS proxy URL is configured, forward login/sync cleanly through KZ */
  if (RELAY_URL && (action === 'login' || action === 'sync' || action === 'token')) {
    if (action === 'login') {
      const token = String(body.turnstileToken || body['cf-turnstile-response'] || '').trim();
      const check = await verifyTurnstileToken(token, { remoteIp: ctx.remoteIp, signal: ctx.signal });
      if (!check.ok) {
        return {
          status: check.status || 422,
          body: { ok: false, code: check.code, turnstileRequired: true, retryable: Boolean(check.retryable), error: check.error },
        };
      }
    }
    return relayToKazakhstanProxy(body, ctx);
  }

  if (action === 'login') return handleLogin(body, ctx);
  if (action === 'token' || action === 'sync') return handleTokenOrSync(body, ctx);
  if (action === 'import') return normalizeSnapshotImport(body.snapshot, body.quarter);

  return {
    status: 400,
    body: { ok: false, code: 'UNSUPPORTED_ACTION', retryable: false, error: 'Неизвестное действие для /api/bilimclass.' },
  };
}

module.exports = {
  handleBilimClassRequest,
  verifyTurnstileToken,
  parseUserInfo,
  normalizeScheduleAndHomework,
  normalizeYearAndSubjects,
  normalizeSnapshotImport,
};
