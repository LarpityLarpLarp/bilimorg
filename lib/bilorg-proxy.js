'use strict';

/**
 * Kostanay BIL v2.3 — Verified bil.org.kz API Proxy (https://api.bil.org.kz:8443)
 *
 * Verified live endpoints from bil.org.kz web application:
 *  - POST /api/v1/auth/login/                                    -> JWT access/refresh or session cookie
 *  - GET  /api/v1/auth/account_info/                             -> Real student profile (uuid, name, grade, letter, school)
 *  - GET  /api/v1/exams/exams_collections/?account_uuid=...      -> Student's participated exam collections
 *  - GET  /api/v1/exams/account_exam_result/{collectionUuid}/    -> REAL scores, percentiles & per-subject breakdowns
 *  - GET  /api/v1/exams/exam_collection_subjects/{collectionUuid}/ -> Subject UUID -> Subject name map
 *  - GET  /api/v1/exams/exams_results/?exam_collection=...       -> Fallback exam result IDs
 *  - GET  /api/v1/exams/exams_results/{resultUuid}               -> Single result detail with real correct/wrong counts
 *  - GET  /api/v1/common/calendar_event/?page=1&page_size=100    -> Official BIL calendar events (authenticated)
 */

const BILORG_API = 'https://api.bil.org.kz:8443';
const TIMEOUT_MS = 12000;

const BASE_HEADERS = {
  Accept: 'application/json, text/plain, */*',
  Origin: 'https://bil.org.kz',
  Referer: 'https://bil.org.kz/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

function decodeJwtPayload(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    return JSON.parse(Buffer.from(b64 + pad, 'base64').toString('utf8'));
  } catch (_e) {
    return null;
  }
}

function extractCookieHeader(headers) {
  try {
    if (typeof headers.getSetCookie === 'function') {
      const list = headers.getSetCookie();
      if (Array.isArray(list) && list.length) {
        return list.map((c) => String(c).split(';')[0]).filter(Boolean).join('; ');
      }
    }
    const raw = headers.get('set-cookie');
    if (!raw) return '';
    return raw
      .split(/,(?=\s*[A-Za-z0-9_\-]+=)/)
      .map((c) => c.split(';')[0].trim())
      .filter(Boolean)
      .join('; ');
  } catch (_e) {
    return '';
  }
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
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
    const cookieHeader = extractCookieHeader(res.headers);
    return { ok: res.ok, status: res.status, json, text, cookieHeader };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      json: null,
      text: '',
      cookieHeader: '',
      networkError: err && err.name === 'AbortError' ? 'timeout' : 'network',
    };
  } finally {
    clearTimeout(timer);
  }
}

function buildAuthHeaders(auth) {
  const headers = { ...BASE_HEADERS };
  if (auth && auth.token) {
    headers.Authorization = `Bearer ${auth.token}`;
  }
  if (auth && auth.cookie) {
    headers.Cookie = auth.cookie;
  }
  return headers;
}

function parseAccountInfo(raw, fallbackUsername) {
  if (!raw || typeof raw !== 'object') {
    return {
      uuid: null,
      username: fallbackUsername || '',
      name: fallbackUsername || '',
      gradeNum: null,
      gradeLetter: '',
      schoolName: 'Қостанай БИЛ',
    };
  }
  const sc = raw.school_class || {};
  const school = sc.school || raw.school || {};
  const fullName = [raw.first_name, raw.last_name].filter(Boolean).join(' ').trim() ||
    raw.full_name || raw.username || fallbackUsername || '';
  const gradeParsed = parseInt(String(sc.grade || raw.grade || ''), 10);
  return {
    uuid: raw.uuid || raw.id || null,
    username: raw.username || fallbackUsername || '',
    name: fullName,
    gradeNum: Number.isFinite(gradeParsed) ? gradeParsed : null,
    gradeLetter: String(sc.letter || raw.letter || '').trim(),
    schoolName: school.name || 'Қостанай БИЛ',
    olympiadSubject: raw.olympiad_subject && typeof raw.olympiad_subject === 'object'
      ? (raw.olympiad_subject.name || '')
      : (typeof raw.olympiad_subject === 'string' ? raw.olympiad_subject : ''),
  };
}

function classifyCollection(col) {
  const typeCode = String((col.exam_type && col.exam_type.code) || col.type_code || '').toUpperCase();
  const typeName = String((col.exam_type && col.exam_type.name) || '').toUpperCase();
  const colName = String(col.name || '').toUpperCase();

  if (colName.includes('PET') || colName.includes('KET') || colName.includes('IELTS')) return 'PET';
  if (colName.includes('TSS') || colName.includes('TÜRK') || colName.includes('TURK')) return 'TSS';
  if (typeCode === 'KBO' || typeName.includes('ҚБО') || typeName.includes('КБО') || colName.includes('ҚБО') || colName.includes('КБО') || colName.includes('KBO')) return 'KBO';
  if (typeCode === 'BTS' || typeName.includes('БТС') || colName.includes('БТС') || colName.includes('BTS')) return 'BTS';
  return typeCode || 'OTHER';
}

/* Parse a single account_exam_result row using the exact bil.org.kz Result-C9vbm05o.js field convention */
function parseAccountExamRow(row, col, subjectsList) {
  const isWeighted = Boolean(col && col.configuration_data && col.configuration_data.is_weighted);
  const subjectNameByUuid = new Map();
  if (Array.isArray(subjectsList)) {
    for (const s of subjectsList) {
      if (s && s.uuid) {
        const sName = s.name || s.title || (s.subject && (s.subject.name || s.subject.title)) || String(s.uuid);
        subjectNameByUuid.set(String(s.uuid), sName);
      }
    }
  }

  /* Discover all subject UUIDs present in row keys like `<uuid>-number_of_correct` or `<uuid>-points_earned` */
  const scoreSuffix = isWeighted ? '-points_earned' : '-number_of_correct';
  const maxSuffix = isWeighted ? '-points_possible' : '-number_of_question';
  const fallbackScoreSuffix = isWeighted ? '-number_of_correct' : '-points_earned';
  const fallbackMaxSuffix = isWeighted ? '-number_of_question' : '-points_possible';

  const subjUuids = new Set();
  for (const key of Object.keys(row || {})) {
    if (key.endsWith(scoreSuffix)) subjUuids.add(key.slice(0, -scoreSuffix.length));
    else if (key.endsWith(maxSuffix)) subjUuids.add(key.slice(0, -maxSuffix.length));
    else if (key.endsWith(fallbackScoreSuffix)) subjUuids.add(key.slice(0, -fallbackScoreSuffix.length));
    else if (key.endsWith(fallbackMaxSuffix)) subjUuids.add(key.slice(0, -fallbackMaxSuffix.length));
  }

  const subjects = [];
  let sumScore = 0;
  let sumMax = 0;

  for (const uuid of subjUuids) {
    const rawS = row[`${uuid}${scoreSuffix}`] ?? row[`${uuid}${fallbackScoreSuffix}`];
    const rawM = row[`${uuid}${maxSuffix}`] ?? row[`${uuid}${fallbackMaxSuffix}`];
    if (rawS === null || rawS === undefined) continue;
    const score = Number(rawS);
    const max = Number(rawM);
    if (!Number.isFinite(score)) continue;
    const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
    sumScore += score;
    sumMax += safeMax;
    const percentile = row.percentiles && typeof row.percentiles[uuid] === 'number'
      ? Math.round(row.percentiles[uuid] * 10) / 10
      : null;
    subjects.push({
      uuid,
      name: subjectNameByUuid.get(uuid) || uuid.slice(0, 8),
      score: Math.round(score * 10) / 10,
      max: safeMax || Math.max(20, Math.ceil(score)),
      pct: safeMax > 0 ? Math.round((score / safeMax) * 100) : null,
      percentile,
    });
  }

  /* Resolve overall total score, max, and percentage */
  let totalScore = null;
  let totalMax = null;
  let overallPct = null;

  if (isWeighted && Number.isFinite(Number(row.total_points)) && Number(row.total_points_possible) > 0) {
    totalScore = Math.round(Number(row.total_points) * 10) / 10;
    totalMax = Math.round(Number(row.total_points_possible) * 10) / 10;
    overallPct = Math.round((totalScore / totalMax) * 1000) / 10;
  } else if (Number.isFinite(Number(row.total_correct)) && sumMax > 0) {
    totalScore = Number(row.total_correct);
    totalMax = sumMax;
    overallPct = Math.round((totalScore / totalMax) * 1000) / 10;
  } else if (sumMax > 0) {
    totalScore = Math.round(sumScore * 10) / 10;
    totalMax = sumMax;
    overallPct = Math.round((totalScore / totalMax) * 1000) / 10;
  } else if (Number.isFinite(Number(row.total_overall))) {
    const ov = Number(row.total_overall);
    overallPct = ov > 0 && ov <= 1 ? Math.round(ov * 1000) / 10 : Math.round(ov * 10) / 10;
    totalScore = Number.isFinite(Number(row.total_correct)) ? Number(row.total_correct) : overallPct;
    totalMax = 100;
  } else if (Number.isFinite(Number(row.overall_result))) {
    const ov = Number(row.overall_result);
    overallPct = ov > 0 && ov <= 1 ? Math.round(ov * 1000) / 10 : Math.round(ov * 10) / 10;
    totalScore = Number.isFinite(Number(row.number_of_correct)) ? Number(row.number_of_correct) : overallPct;
    totalMax = 100;
  }

  const rawTotalPctile = row.percentiles
    ? (typeof row.percentiles.total === 'number'
        ? row.percentiles.total
        : (typeof row.percentiles.school_percentile === 'number'
            ? row.percentiles.school_percentile
            : (typeof row.percentiles.overall_percentile === 'number' ? row.percentiles.overall_percentile : null)))
    : null;
  const totalPercentile = rawTotalPctile !== null ? Math.round(rawTotalPctile * 10) / 10 : null;

  return {
    collectionUuid: col.uuid,
    collectionName: col.name || 'Exam',
    category: classifyCollection(col),
    date: col.planning_date || '',
    academicYear: col.academic_year || '',
    isWeighted,
    totalScore,
    totalMax,
    overallPct,
    percentile: totalPercentile,
    isAchieved: row.is_achieved !== undefined ? Boolean(row.is_achieved) : null,
    excellent: Boolean(row.excellent),
    subjects,
    rawAccount: row.school_class ? row : null,
  };
}

async function fetchAccountProfile(auth, fallbackUsername) {
  const res = await fetchJson(`${BILORG_API}/api/v1/auth/account_info/`, {
    method: 'GET',
    headers: buildAuthHeaders(auth),
  });
  if (res.ok && res.json && typeof res.json === 'object') {
    return parseAccountInfo(res.json, fallbackUsername);
  }
  return null;
}

async function fetchCollectionResultForAccount(auth, col, accountUuid) {
  const headers = buildAuthHeaders(auth);
  const colUuid = encodeURIComponent(col.uuid);
  const accParam = accountUuid ? `&account=${encodeURIComponent(accountUuid)}` : '';

  /* 1. Primary verified endpoint: /exams/account_exam_result/{collectionUuid}/ */
  const [aerRes, subjRes] = await Promise.all([
    fetchJson(`${BILORG_API}/api/v1/exams/account_exam_result/${colUuid}/?exam_collection=${colUuid}${accParam}&page_size=20`, {
      method: 'GET',
      headers,
      timeout: 9000,
    }),
    fetchJson(`${BILORG_API}/api/v1/exams/exam_collection_subjects/${colUuid}/?page_size=100`, {
      method: 'GET',
      headers,
      timeout: 8000,
    }),
  ]);

  const subjectsList = (subjRes.ok && subjRes.json && (subjRes.json.results || (Array.isArray(subjRes.json) ? subjRes.json : []))) || [];

  if (aerRes.ok && aerRes.json) {
    const rows = Array.isArray(aerRes.json.results)
      ? aerRes.json.results
      : (Array.isArray(aerRes.json) ? aerRes.json : (aerRes.json.uuid ? [aerRes.json] : []));

    /* Ensure we only pick the row belonging to this exact account when accountUuid is known */
    let matched = rows[0] || null;
    if (accountUuid && rows.length > 1) {
      matched = rows.find((r) => String(r.account_id || r.account || r.uuid) === String(accountUuid)) || rows[0];
    }
    if (matched) {
      return parseAccountExamRow(matched, col, subjectsList);
    }
  }

  /* 2. Fallback: /exams/exams_results/?exam_collection=... -> fetch detail /exams/exams_results/{resultUuid} */
  const listRes = await fetchJson(`${BILORG_API}/api/v1/exams/exams_results/?exam_collection=${colUuid}${accParam}&page_size=20`, {
    method: 'GET',
    headers,
    timeout: 8000,
  });

  if (!listRes.ok || !listRes.json) return null;
  const listRows = Array.isArray(listRes.json.results) ? listRes.json.results : [];
  if (!listRows.length) return null;

  /* Fetch detail for up to 3 papers in this collection (e.g. PET paper 1 + paper 2, or BTS day 1 + day 2) */
  let totalCorrect = 0;
  let totalQuestions = 0;
  const paperDetails = [];

  for (const item of listRows.slice(0, 3)) {
    if (!item || !item.uuid) continue;
    const det = await fetchJson(`${BILORG_API}/api/v1/exams/exams_results/${encodeURIComponent(item.uuid)}`, {
      method: 'GET',
      headers,
      timeout: 7000,
    });
    const d = (det.ok && det.json) ? det.json : item;
    const keys = Array.isArray(d.answer_keys) ? d.answer_keys : [];
    const corr = keys.length
      ? keys.filter((k) => Boolean(k && k.is_correct)).length
      : Number(d.number_of_correct || 0);
    const total = keys.length
      ? keys.length
      : (Number(d.number_of_correct || 0) + Number(d.number_of_wrong || 0));

    totalCorrect += corr;
    totalQuestions += total;
    paperDetails.push({
      code: (d.exam && (d.exam.code || d.exam.title)) || (item.exam && item.exam.code) || '',
      correct: corr,
      total,
      overall: Number(d.overall_result || 0),
    });
  }

  const pct = totalQuestions > 0
    ? Math.round((totalCorrect / totalQuestions) * 1000) / 10
    : (paperDetails[0] && paperDetails[0].overall > 0
      ? (paperDetails[0].overall <= 1 ? Math.round(paperDetails[0].overall * 1000) / 10 : Math.round(paperDetails[0].overall * 10) / 10)
      : null);

  return {
    collectionUuid: col.uuid,
    collectionName: col.name || 'Exam',
    category: classifyCollection(col),
    date: col.planning_date || '',
    academicYear: col.academic_year || '',
    isWeighted: false,
    totalScore: totalQuestions > 0 ? totalCorrect : null,
    totalMax: totalQuestions > 0 ? totalQuestions : null,
    overallPct: pct,
    percentile: null,
    isAchieved: null,
    excellent: false,
    subjects: paperDetails
      .filter((p) => p.total > 0)
      .map((p, idx) => ({
        uuid: `paper-${idx}`,
        name: p.code || `Paper ${idx + 1}`,
        score: p.correct,
        max: p.total,
        pct: Math.round((p.correct / p.total) * 100),
        percentile: null,
      })),
    rawAccount: listRows[0] && listRows[0].account ? listRows[0].account : null,
  };
}

async function fetchAccountExamResults(auth, accountUuid) {
  const headers = buildAuthHeaders(auth);

  /* Prefer collections filtered to this student via ?account_uuid=... */
  let colsRes = accountUuid
    ? await fetchJson(`${BILORG_API}/api/v1/exams/exams_collections/?account_uuid=${encodeURIComponent(accountUuid)}&page_size=100`, {
        method: 'GET',
        headers,
      })
    : { ok: false, json: null };

  let collections = (colsRes.ok && colsRes.json && Array.isArray(colsRes.json.results))
    ? colsRes.json.results
    : [];

  if (!collections.length) {
    colsRes = await fetchJson(`${BILORG_API}/api/v1/exams/exams_collections/?page_size=100`, {
      method: 'GET',
      headers,
    });
    collections = (colsRes.ok && colsRes.json && Array.isArray(colsRes.json.results))
      ? colsRes.json.results
      : [];
  }

  /* Sort newest first and only inspect collections with results shown (up to 16 recent collections) */
  const candidates = collections
    .filter((c) => c && c.uuid && c.show_results !== false)
    .sort((a, b) => String(b.planning_date || '').localeCompare(String(a.planning_date || '')))
    .slice(0, 16);

  const parsedResults = [];
  const batchSize = 4;
  for (let i = 0; i < candidates.length; i += batchSize) {
    const chunk = candidates.slice(i, i + batchSize);
    const chunkRes = await Promise.all(
      chunk.map((col) => fetchCollectionResultForAccount(auth, col, accountUuid))
    );
    for (const item of chunkRes) {
      if (item) parsedResults.push(item);
    }
  }

  return {
    collectionsCount: collections.length,
    results: parsedResults,
  };
}

async function fetchAuthenticatedCalendar(auth) {
  const res = await fetchJson(`${BILORG_API}/api/v1/common/calendar_event/?page=1&page_size=100`, {
    method: 'GET',
    headers: buildAuthHeaders(auth),
    timeout: 7000,
  });
  if (!res.ok || !res.json || !Array.isArray(res.json.results)) return [];
  return res.json.results
    .filter((ev) => ev && ev.name)
    .slice(0, 25)
    .map((ev) => ({
      id: ev.uuid || `bo-${ev.planning_date || ''}-${ev.name}`,
      start: String(ev.planning_date || ev.start_date || '').slice(0, 10),
      end: String(ev.end_date || ev.planning_date || ev.start_date || '').slice(0, 10),
      title: String(ev.name || ''),
    }))
    .filter((ev) => ev.start);
}

async function attemptBilOrgLogin(login, password) {
  const cleanUser = String(login || '').trim();
  const rawPass = String(password || '');
  if (!cleanUser || !rawPass) {
    return { status: 400, body: { ok: false, code: 'EMPTY_FIELDS', error: 'Введите логин (ИИН) и пароль от bil.org.kz.' } };
  }

  const res = await fetchJson(`${BILORG_API}/api/v1/auth/login/`, {
    method: 'POST',
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: cleanUser, password: rawPass }),
  });

  if (res.networkError || res.status === 0) {
    return {
      status: 502,
      body: { ok: false, code: 'BILORG_UNAVAILABLE', error: 'Сервер api.bil.org.kz:8443 временно недоступен.' },
    };
  }

  if (res.ok && (res.json || res.cookieHeader)) {
    const token = res.json && (res.json.access || res.json.token || res.json.access_token || (res.json.data && res.json.data.access));
    const auth = { token: token || '', cookie: res.cookieHeader || '' };

    if (auth.token || auth.cookie) {
      const jwtPayload = auth.token ? decodeJwtPayload(auth.token) : null;
      let account = await fetchAccountProfile(auth, cleanUser);

      let accountUuid = (account && account.uuid) ||
        (res.json && (res.json.uuid || res.json.account_uuid || (res.json.user && res.json.user.uuid))) ||
        (jwtPayload && (jwtPayload.user_id || jwtPayload.account_uuid || jwtPayload.uuid || jwtPayload.sub)) ||
        null;

      const exams = await fetchAccountExamResults(auth, accountUuid);

      /* If /auth/account_info/ didn't return profile details, enrich from first exam result account */
      if ((!account || !account.gradeNum) && exams.results.length) {
        const firstAcc = exams.results.find((r) => r.rawAccount);
        if (firstAcc && firstAcc.rawAccount) {
          account = parseAccountInfo(firstAcc.rawAccount, cleanUser);
          if (!accountUuid && account.uuid) accountUuid = account.uuid;
        }
      }

      if (!account) {
        account = parseAccountInfo(null, cleanUser);
      }

      const calendarEvents = await fetchAuthenticatedCalendar(auth);

      /* Strip rawAccount before sending clean payload to browser */
      const cleanResults = exams.results.map(({ rawAccount, ...rest }) => rest);

      return {
        status: 200,
        body: {
          ok: true,
          sessionToken: auth.token || '',
          accountUuid,
          account,
          exams: {
            collectionsCount: exams.collectionsCount,
            results: cleanResults,
          },
          calendarEvents,
        },
      };
    }
  }

  const detail = String((res.json && (res.json.detail || res.json.message || res.json.error)) || '').trim();
  const detailLower = detail.toLowerCase();

  if (detailLower.includes('password_change') || detailLower.includes('old_password')) {
    return {
      status: 403,
      body: { ok: false, code: 'BILORG_PASSWORD_CHANGE_REQUIRED', error: 'На сайте bil.org.kz требуется сменить временный пароль.' },
    };
  }

  if (res.status === 400 || res.status === 401 || detailLower.includes('no_active_account') || detailLower.includes('invalid') || detailLower.includes('credentials')) {
    return {
      status: 401,
      body: { ok: false, code: 'BILORG_INVALID_CREDENTIALS', error: 'Неверный логин (ИИН) или пароль от bil.org.kz.' },
    };
  }

  return {
    status: 502,
    body: { ok: false, code: 'BILORG_UNAVAILABLE', error: detail || 'Не удалось выполнить вход на bil.org.kz.' },
  };
}

async function handleBilOrgRequest(payload) {
  const body = payload && typeof payload === 'object' ? payload : {};
  const action = String(body.action || 'calendar').toLowerCase();

  if (action === 'calendar') {
    return {
      status: 200,
      body: { ok: true, live: false, events: [] },
    };
  }

  if (action === 'login') {
    return attemptBilOrgLogin(body.login || body.username, body.password);
  }

  if (action === 'exams') {
    const token = String(body.sessionToken || body.token || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return { status: 401, body: { ok: false, code: 'BILORG_TOKEN_REQUIRED', error: 'Не указан токен bil.org.kz.' } };
    }
    const auth = { token, cookie: '' };
    const account = await fetchAccountProfile(auth, '');
    const accountUuid = String(body.accountUuid || (account && account.uuid) || '').trim() || null;
    const exams = await fetchAccountExamResults(auth, accountUuid);
    const cleanResults = exams.results.map(({ rawAccount, ...rest }) => rest);
    return {
      status: 200,
      body: {
        ok: true,
        account,
        exams: { collectionsCount: exams.collectionsCount, results: cleanResults },
      },
    };
  }

  return {
    status: 400,
    body: { ok: false, code: 'UNSUPPORTED_ACTION', error: 'Неизвестное действие для /api/bilorg.' },
  };
}

module.exports = {
  handleBilOrgRequest,
  parseAccountExamRow,
  parseAccountInfo,
  classifyCollection,
};
