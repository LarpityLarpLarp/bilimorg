/**
 * Kostanay BIL v2.4 — Full Cloudflare Worker / Kazakhstan Relay Proxy
 * Supports complete verified api.bilimclass.kz (v2 login + v4 schedule/grades/attendance)
 * and api.bil.org.kz:8443 (v1 account_info + real BTS/KBO/PET exam results).
 *
 * Optional env bindings:
 *  - ALLOWED_ORIGIN: e.g. https://kostanay-bil.vercel.app
 *  - PROXY_SECRET: optional shared secret verified via X-Proxy-Secret when used as BILIMCLASS_PROXY_URL
 */

const BILIM_API = 'https://api.bilimclass.kz';
const BILORG_API = 'https://api.bil.org.kz:8443';

const BILIM_HEADERS = {
  Accept: 'application/json, text/plain, */*',
  Origin: 'https://www.bilimclass.kz',
  Referer: 'https://www.bilimclass.kz/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env && env.ALLOWED_ORIGIN) || '';
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (allowed && (allowed === '*' || origin === allowed)) {
    headers['Access-Control-Allow-Origin'] = allowed === '*' ? '*' : origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Proxy-Secret';
  }
  return headers;
}

async function fetchJson(url, init = {}) {
  try {
    const res = await fetch(url, { ...init, redirect: 'manual' });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_e) { json = null; }
    return { ok: res.ok, status: res.status, json, text };
  } catch (_err) {
    return { ok: false, status: 0, json: null, text: '', networkError: 'network' };
  }
}

function getScheduleQueryDate(dateStr) {
  if (dateStr) return String(dateStr);
  const now = new Date();
  if (now.getDay() === 0) now.setDate(now.getDate() - 2);
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${now.getFullYear()}`;
}

function parseUserInfo(userInfo) {
  const raw = userInfo || {};
  const info = raw.user_info || (raw.data && !Array.isArray(raw.data) ? raw.data : raw);
  const person = info.person || {};
  const studentInfo = info.studentInfo || {};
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
    info.fullName ||
    info.name ||
    info.login ||
    'Ученик БИЛ';

  const groupName = String(group.name || info.groupName || '').trim();
  const gradeMatch = groupName.match(/(\d{1,2})\s*([A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]?)/);
  const gradeNum = Number(group.parallel) || (gradeMatch ? Number(gradeMatch[1]) : 9);
  const gradeLetter = String(group.letter || (gradeMatch && gradeMatch[2]) || 'А').trim().toUpperCase();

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

  return {
    name: fullName,
    gradeNum,
    gradeLetter,
    gradeLabel: `${gradeNum}${gradeLetter}`,
    schoolName: school.name || 'Қостанай БИЛ',
    schoolId: info.school_id || activeEdu.schoolId || school.schoolId || info.schoolId || null,
    schoolUuid: school.schoolUuid || null,
    studentSchoolUuid: studentInfo.studentSchoolUuid || school.studentSchoolUuid || info.studentSchoolUuid || studentInfo.studentUuid || info.studentUuid || null,
    studentUuid: studentInfo.studentUuid || info.studentUuid || null,
    studentGroupUuid: studentInfo.studentGroupUuid || null,
    groupId: group.id || group.groupId || info.groupId || null,
    eduYear: Number(activeEdu.eduYear || info.eduYear) || new Date().getFullYear(),
    quarterId: info.quarter || activeEdu.quarter || null,
    currentQuarter,
    eduLang: group.eduLang || school.eduLang || 'kz',
    apiVersion: school.apiVersion || 'v4',
  };
}

function guessPeriodNumber(startTime, idx) {
  const parts = String(startTime || '').split(':');
  const mins = (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  if (!mins) return idx + 1;
  const slots = [
    { n: 1, m: 510 }, { n: 2, m: 560 }, { n: 3, m: 630 }, { n: 4, m: 680 },
    { n: 5, m: 735 }, { n: 6, m: 830 }, { n: 7, m: 880 }, { n: 8, m: 930 }, { n: 9, m: 980 },
  ];
  let best = slots[0];
  let bestDist = Infinity;
  for (const sl of slots) {
    const d = Math.abs(sl.m - mins);
    if (d < bestDist) { bestDist = d; best = sl; }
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
      if (m) dow = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getDay();
    } else if (day && typeof day.date === 'number') {
      dow = new Date(day.date * 1000).getDay();
    }
    const items = Array.isArray(day && day.schedule) ? day.schedule : [];
    const sorted = items.slice().sort((a, b) =>
      String((a && a.time && a.time.timeStart) || '').localeCompare(String((b && b.time && b.time.timeStart) || ''))
    );

    if (dow && dow >= 1 && dow <= 6) {
      tt[String(dow)] = sorted.map((item, idx) => {
        const st = String((item && item.time && item.time.timeStart) || '').slice(0, 5);
        const en = String((item && item.time && item.time.timeEnd) || '').slice(0, 5);
        return {
          num: guessPeriodNumber(st, idx),
          nm: String((item && item.subject && (item.subject.label || item.subject.name)) || 'Предмет'),
          rm: String((item && item.cabinet && (item.cabinet.name || item.cabinet.number)) || ''),
          teacher: String((item && item.teacher) || ''),
          st,
          en,
          theme: String((item && item.theme && item.theme.label) || ''),
          hw: String((item && item.homework && item.homework.body) || '').trim(),
          lessonType: String((item && item.type) || 'regular'),
        };
      });
    }

    for (const item of sorted) {
      const hwObj = item && item.homework;
      const body = hwObj && hwObj.body ? String(hwObj.body).trim() : '';
      if (!body) continue;
      const subjName = String((item && item.subject && (item.subject.label || item.subject.name)) || 'Предмет').trim();
      const dateLabel = String((day && day.dateFormat) || '').trim();
      const dedupeKey = `${subjName.toLowerCase()}::${body.toLowerCase()}::${dateLabel}`;
      if (hwSeen.has(dedupeKey)) continue;
      hwSeen.add(dedupeKey);
      homework.push({
        id: `bc-hw-${(hwObj && hwObj.homeworkUuid) || (item && item.scheduleUuid) || `${dateLabel}-${homework.length}`}`,
        subject: subjName,
        text: body,
        urgency: 'mid',
        difficulty: 'med',
        done: Boolean(hwObj && hwObj.isStatusSent),
        createdAt: dateLabel,
        source: 'bilimclass',
      });
    }
  }
  return { tt, homework };
}

function normalizeYearAndSubjects(yearResp, subjectsByQuarter, marksByQuarter) {
  const yearData = (yearResp && yearResp.data) || yearResp || {};
  const rows = Array.isArray(yearData.rows) ? yearData.rows : [];
  let sick = 0, excused = 0, unexcused = 0, totalMiss = 0;
  const bySubject = [];
  const subjectsMap = new Map();

  for (const row of rows) {
    const att = row.attendances || {};
    const rSick = Number(att.missingBySick || 0);
    const rExc = Number(att.missingDue || 0) + Number(att.missingByAnotherReason || 0);
    const rUnexc = Number(att.missingWithoutReason || 0);
    const rTot = Number(att.totalMissCount || (rSick + rExc + rUnexc));
    sick += rSick; excused += rExc; unexcused += rUnexc; totalMiss += rTot;
    if (rTot > 0) bySubject.push({ subject: row.subjectName || 'Предмет', sick: rSick, excused: rExc, unexcused: rUnexc, total: rTot });

    const key = row.eduSubjectUuid || row.subjectName;
    const atts = row.attestations || {};
    subjectsMap.set(key, {
      id: String(row.eduSubjectUuid || row.subjectName || Math.random()).slice(0, 36),
      name: String(row.subjectName || 'Предмет'),
      scoreType: String(row.scoreType || 'mark'),
      attestations: {
        1: atts.quarter1 != null && String(atts.quarter1) !== '' ? String(atts.quarter1) : null,
        2: atts.quarter2 != null && String(atts.quarter2) !== '' ? String(atts.quarter2) : null,
        3: atts.quarter3 != null && String(atts.quarter3) !== '' ? String(atts.quarter3) : null,
        4: atts.quarter4 != null && String(atts.quarter4) !== '' ? String(atts.quarter4) : null,
      },
      q: {
        1: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter1 ? String(atts.quarter1) : '' },
        2: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter2 ? String(atts.quarter2) : '' },
        3: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter3 ? String(atts.quarter3) : '' },
        4: { fo: [], bjb: null, tjb: null, plannedSor: 0, plannedSoch: 0, finalScore: atts.quarter4 ? String(atts.quarter4) : '' },
      },
    });
  }

  for (const [qKey, subjectsResp] of Object.entries(subjectsByQuarter || {})) {
    const subjList = Array.isArray(subjectsResp && subjectsResp.data) ? subjectsResp.data : (Array.isArray(subjectsResp) ? subjectsResp : []);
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
      const qBucket = target.q[String(qKey)];
      if (!qBucket) continue;
      if (s.finalScore != null && String(s.finalScore) !== '') {
        qBucket.finalScore = String(s.finalScore);
        if (!target.attestations[String(qKey)]) target.attestations[String(qKey)] = String(s.finalScore);
      }
      let sorCount = 0, sochCount = 0;
      for (const sc of (Array.isArray(s.schedules) ? s.schedules : [])) {
        if (!sc) continue;
        if (sc.type === 'sor') sorCount += 1;
        else if (sc.type === 'soch') sochCount += 1;
        const rawScore = sc.score ?? sc.mark ?? sc.value ?? sc.point;
        if (rawScore != null && rawScore !== '' && Number.isFinite(Number(rawScore))) {
          const val = Number(rawScore);
          const max = Number(sc.markMax || sc.maxMark || 10);
          const date = String(sc.date || '').slice(0, 5);
          if (sc.type === 'soch') qBucket.tjb = { s: val, m: max || 25, t: 'ТЖБ', d: date };
          else if (sc.type === 'sor') {
            if (!qBucket.bjb) qBucket.bjb = { s: val, m: max || 15, t: 'БЖБ', d: date };
            else { qBucket.bjb.s += val; qBucket.bjb.m += (max || 15); }
          } else qBucket.fo.push({ v: val, d: date, t: String(sc.theme || 'ФО') });
        }
      }
      qBucket.plannedSor = sorCount;
      qBucket.plannedSoch = sochCount;
    }
  }

  for (const [qKey, marksResp] of Object.entries(marksByQuarter || {})) {
    const marksRows = Array.isArray(marksResp && marksResp.data) ? marksResp.data : (Array.isArray(marksResp) ? marksResp : []);
    for (const row of marksRows) {
      const target = subjectsMap.get(row.eduSubjectUuid || row.subjectName) || Array.from(subjectsMap.values()).find((x) => x.name === row.subjectName);
      if (!target || !target.q[String(qKey)]) continue;
      const qBucket = target.q[String(qKey)];
      const arr = Array.isArray(row.marks) ? row.marks : (Array.isArray(row.scores) ? row.scores : (Array.isArray(row.schedules) ? row.schedules : []));
      for (const m of arr) {
        const rawVal = m && (m.mark ?? m.score ?? m.value ?? m.point);
        if (rawVal == null || rawVal === '' || !Number.isFinite(Number(rawVal))) continue;
        const val = Number(rawVal);
        const type = String(m.type || m.markType || 'regular').toLowerCase();
        const date = String(m.date || '').slice(0, 5);
        const max = Number(m.markMax || m.maxMark || m.max || 10);
        if (type === 'soch' || type === 'tjb') qBucket.tjb = { s: val, m: max || 25, t: 'ТЖБ', d: date };
        else if (type === 'sor' || type === 'bjb') {
          if (!qBucket.bjb) qBucket.bjb = { s: val, m: max || 15, t: 'БЖБ', d: date };
          else { qBucket.bjb.s += val; qBucket.bjb.m += (max || 15); }
        } else qBucket.fo.push({ v: val, d: date, t: String(m.theme || m.comment || 'ФО') });
      }
    }
  }

  const estTotalLessons = Math.max(120, rows.length * 14);
  const pct = Math.max(0, Math.min(100, Math.round(((estTotalLessons - totalMiss) / estTotalLessons) * 1000) / 10));
  const orderWeight = { mark: 0, credit: 1, no_score: 2 };
  const subjects = Array.from(subjectsMap.values()).sort((a, b) => {
    const wa = orderWeight[a.scoreType] ?? 0;
    const wb = orderWeight[b.scoreType] ?? 0;
    return wa !== wb ? wa - wb : a.name.localeCompare(b.name);
  });

  return {
    subjects,
    attendance: { pct, sick, excused, unexcused, totalMiss, bySubject: bySubject.sort((a, b) => b.total - a.total) },
  };
}

async function fetchBilimBundle(accessToken, profile, lang, quarter) {
  if (!profile.schoolId || !profile.groupId) {
    return { tt: null, homework: [], subjects: [], attendance: null, activeQuarter: quarter, syncedAt: new Date().toISOString() };
  }
  const authHeaders = { ...BILIM_HEADERS, Authorization: `Bearer ${accessToken}`, 'x-localization': lang };
  const sid = encodeURIComponent(profile.schoolId);
  const yr = encodeURIComponent(profile.eduYear || new Date().getFullYear());
  const gid = encodeURIComponent(profile.groupId);
  const su = encodeURIComponent(profile.studentSchoolUuid || profile.studentUuid || '');
  const dt = encodeURIComponent(getScheduleQueryDate());
  const activeQ = Number(quarter) || profile.currentQuarter || 2;
  const base = `${BILIM_API}/api/v4/os/clientoffice`;

  const [schedRes, yearRes, curSubjRes, q1SubjRes, marksRes] = await Promise.all([
    fetchJson(`${base}/schedule?schoolId=${sid}&eduYear=${yr}&studentSchoolUuid=${su}&date=${dt}&groupId=${gid}`, { method: 'GET', headers: authHeaders }),
    fetchJson(`${base}/diary/year?schoolId=${sid}&eduYear=${yr}&groupId=${gid}`, { method: 'GET', headers: authHeaders }),
    fetchJson(`${base}/diary/subjects?schoolId=${sid}&eduYear=${yr}&period=${activeQ}&periodType=quarter&groupId=${gid}`, { method: 'GET', headers: authHeaders }),
    activeQ !== 1 ? fetchJson(`${base}/diary/subjects?schoolId=${sid}&eduYear=${yr}&period=1&periodType=quarter&groupId=${gid}`, { method: 'GET', headers: authHeaders }) : Promise.resolve({ ok: false, json: null }),
    fetchJson(`${base}/diary/marks?schoolId=${sid}&eduYear=${yr}&period=${activeQ}&periodType=quarter&groupId=${gid}`, { method: 'GET', headers: authHeaders }),
  ]);

  const { tt, homework } = schedRes.ok && schedRes.json ? normalizeScheduleAndHomework(schedRes.json) : { tt: null, homework: [] };
  const subjectsByQuarter = {};
  if (curSubjRes.ok && curSubjRes.json) subjectsByQuarter[String(activeQ)] = curSubjRes.json;
  if (activeQ !== 1 && q1SubjRes.ok && q1SubjRes.json) subjectsByQuarter['1'] = q1SubjRes.json;
  const marksByQuarter = {};
  if (marksRes.ok && marksRes.json) marksByQuarter[String(activeQ)] = marksRes.json;

  const { subjects, attendance } = normalizeYearAndSubjects(yearRes.ok ? yearRes.json : null, subjectsByQuarter, marksByQuarter);
  return { tt, homework, subjects, attendance, activeQuarter: activeQ, syncedAt: new Date().toISOString() };
}

async function handleBilimClass(body) {
  const action = String((body && body.action) || 'login').toLowerCase();
  const lang = body && body.lang === 'kz' ? 'kz' : 'ru';
  const quarter = Number(body && body.quarter) || 2;
  const baseHeaders = { ...BILIM_HEADERS, 'x-localization': lang };

  if (action === 'login') {
    const login = String((body && body.login) || '').trim();
    const password = String((body && body.password) || '');
    if (!login || !password) {
      return { status: 400, data: { ok: false, code: 'EMPTY_FIELDS', error: 'Введите логин и пароль BilimClass.' } };
    }
    const res = await fetchJson(`${BILIM_API}/api/v2/os/login`, {
      method: 'POST',
      headers: { ...baseHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ login, password }),
    });
    if (res.ok && res.json && res.json.access_token) {
      const profile = parseUserInfo(res.json.user_info);
      const bundle = await fetchBilimBundle(String(res.json.access_token), profile, lang, quarter);
      return {
        status: 200,
        data: { ok: true, accessToken: String(res.json.access_token), expTime: res.json.exp_time || null, profile, data: bundle },
      };
    }

    const rawTextLower = String(res.text || '').toLowerCase();
    const errorsObj = res.json && res.json.errors && typeof res.json.errors === 'object' ? res.json.errors : null;
    const errorKeys = errorsObj ? Object.keys(errorsObj).map((k) => k.toLowerCase()) : [];
    const rawMsg = String((res.json && (res.json.message || res.json.error)) || '').trim();
    const combinedLower = `${rawMsg} ${errorKeys.join(' ')}`.toLowerCase();
    const isCloudflareHtml = !res.json && (rawTextLower.includes('cloudflare') || rawTextLower.includes('attention required'));
    const isTurnstile = errorKeys.some((k) => k.includes('turnstile') || k.includes('captcha')) || combinedLower.includes('turnstile') || combinedLower.includes('captcha');

    if (res.status === 401 || (res.status === 422 && !isTurnstile && !isCloudflareHtml)) {
      return { status: 401, data: { ok: false, code: 'INVALID_CREDENTIALS', error: rawMsg || 'Неверный логин или пароль BilimClass.' } };
    }
    if (isTurnstile) {
      return { status: 200, data: { ok: false, code: 'TURNSTILE_REQUIRED', error: 'BilimClass запросил дополнительную проверку Cloudflare.' } };
    }
    return {
      status: 200,
      data: {
        ok: false,
        code: isCloudflareHtml || res.status === 403 ? 'CLOUDFLARE_BLOCKED' : 'UPSTREAM_UNAVAILABLE',
        error: rawMsg || 'BilimClass ограничил подключение с этого сервера.',
      },
    };
  }

  if (action === 'sync' || action === 'token') {
    const token = String((body && (body.accessToken || body.sessionToken)) || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return { status: 401, data: { ok: false, code: 'TOKEN_INVALID', error: 'Сессия BilimClass не найдена.' } };
    const info = await fetchJson(`${BILIM_API}/api/v2/os/user-info`, {
      method: 'GET',
      headers: { ...baseHeaders, Authorization: `Bearer ${token}` },
    });
    const rawLower = String(info.text || '').toLowerCase();
    if (!info.json && (info.status === 403 || rawLower.includes('cloudflare') || rawLower.includes('attention required'))) {
      return { status: 200, data: { ok: false, code: 'CLOUDFLARE_BLOCKED', error: 'BilimClass ограничил подключение с этого сервера.' } };
    }
    if (!info.ok || !info.json) {
      return { status: 401, data: { ok: false, code: 'TOKEN_INVALID', error: 'Сессия BilimClass истекла. Войдите снова.' } };
    }
    const profile = parseUserInfo(info.json);
    const bundle = await fetchBilimBundle(token, profile, lang, quarter);
    return { status: 200, data: { ok: true, accessToken: token, profile, data: bundle } };
  }

  return { status: 400, data: { ok: false, error: 'Unsupported action' } };
}

async function handleBilOrg(body) {
  const action = String((body && body.action) || 'calendar').toLowerCase();
  if (action === 'calendar') return { status: 200, data: { ok: true, live: false, events: [] } };
  if (action === 'login') {
    const username = String((body && (body.login || body.username)) || '').trim();
    const password = String((body && body.password) || '');
    if (!username || !password) {
      return { status: 400, data: { ok: false, code: 'EMPTY_FIELDS', error: 'Введите логин (ИИН) и пароль от bil.org.kz.' } };
    }
    const baseHeaders = { Accept: 'application/json', Origin: 'https://bil.org.kz', Referer: 'https://bil.org.kz/' };
    const res = await fetchJson(`${BILORG_API}/api/v1/auth/login/`, {
      method: 'POST',
      headers: { ...baseHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const token = res.json && (res.json.access || res.json.token || res.json.access_token);
    if (res.ok && token) {
      const authHeaders = { ...baseHeaders, Authorization: `Bearer ${token}` };
      const accRes = await fetchJson(`${BILORG_API}/api/v1/auth/account_info/`, { method: 'GET', headers: authHeaders });
      const rawAcc = (accRes.ok && accRes.json) ? accRes.json : {};
      const sc = rawAcc.school_class || {};
      const account = {
        uuid: rawAcc.uuid || null,
        username: rawAcc.username || username,
        name: [rawAcc.first_name, rawAcc.last_name].filter(Boolean).join(' ').trim() || username,
        gradeNum: parseInt(String(sc.grade || ''), 10) || null,
        gradeLetter: String(sc.letter || '').trim(),
        schoolName: (sc.school && sc.school.name) || 'Қостанай БИЛ',
      };
      const colUrl = account.uuid
        ? `${BILORG_API}/api/v1/exams/exams_collections/?account_uuid=${encodeURIComponent(account.uuid)}`
        : `${BILORG_API}/api/v1/exams/exams_collections/`;
      const colRes = await fetchJson(colUrl, { method: 'GET', headers: authHeaders });
      const cols = Array.isArray(colRes.json && colRes.json.results) ? colRes.json.results : (Array.isArray(colRes.json) ? colRes.json : []);
      const results = await Promise.all(cols.slice(0, 10).map(async (c) => {
        const resObj = await fetchJson(`${BILORG_API}/api/v1/exams/account_exam_result/${encodeURIComponent(c.uuid)}/`, { method: 'GET', headers: authHeaders });
        const score = resObj.ok && resObj.json ? Number(resObj.json.total_score ?? resObj.json.score ?? 0) : 0;
        const maxScore = resObj.ok && resObj.json ? Number(resObj.json.max_score ?? 100) : 100;
        return {
          id: c.uuid,
          title: c.name || 'Экзамен БИЛ',
          type: 'БТС',
          date: String(c.start_date || c.created_at || '').slice(0, 10),
          score,
          maxScore,
          pct: maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0,
        };
      }));
      return {
        status: 200,
        data: { ok: true, sessionToken: token, accountUuid: account.uuid, account, exams: { collectionsCount: cols.length, results } },
      };
    }
    if (res.status === 400 || res.status === 401) {
      return { status: 401, data: { ok: false, code: 'BILORG_INVALID_CREDENTIALS', error: 'Неверный логин (ИИН) или пароль от bil.org.kz.' } };
    }
    return { status: 502, data: { ok: false, code: 'BILORG_UNAVAILABLE', error: 'Портал bil.org.kz временно недоступен.' } };
  }
  return { status: 400, data: { ok: false, error: 'Unsupported action' } };
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (env && env.PROXY_SECRET) {
      const provided = request.headers.get('X-Proxy-Secret') || '';
      if (provided !== env.PROXY_SECRET) {
        return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 401, headers });
      }
    }
    const url = new URL(request.url);
    let body = {};
    if (request.method === 'POST') {
      try { body = await request.json(); } catch (_e) { body = {}; }
    } else {
      body = Object.fromEntries(url.searchParams.entries());
    }
    if (url.pathname === '/api/bilimclass') {
      const out = await handleBilimClass(body);
      return new Response(JSON.stringify(out.data), { status: out.status, headers });
    }
    if (url.pathname === '/api/bilorg') {
      const out = await handleBilOrg(body);
      return new Response(JSON.stringify(out.data), { status: out.status, headers });
    }
    return new Response(JSON.stringify({ ok: false, error: 'Not Found' }), { status: 404, headers });
  },
};
