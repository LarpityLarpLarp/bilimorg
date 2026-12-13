'use strict';

const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { handleBilimClassRequest } = require('./lib/bilimclass-proxy');
const { handleBilOrgRequest } = require('./lib/bilorg-proxy');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const PROXY_DEADLINE_MS = 14000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 35;
const rateBuckets = new Map();

/* Optional shared secret if this KZ server is also used as a remote relay by another host */
const INCOMING_RELAY_SECRET = String(process.env.BILIMCLASS_INCOMING_SECRET || '').trim();

/* Cached 60-second probe so diagnostics know whether api.bilimclass.kz is directly reachable */
let reachabilityCache = { checkedAt: 0, directReachable: null, status: 0 };
async function probeBilimClassReachability() {
  const relayConfigured = Boolean(String(process.env.BILIMCLASS_PROXY_URL || '').trim());
  if (relayConfigured) {
    return { directReachable: true, status: 200, viaRelay: true };
  }
  const now = Date.now();
  if (reachabilityCache.checkedAt && now - reachabilityCache.checkedAt < 60000 && reachabilityCache.directReachable !== null) {
    return { directReachable: reachabilityCache.directReachable, status: reachabilityCache.status, viaRelay: false };
  }
  const base = String(process.env.BILIMCLASS_API_BASE || 'https://api.bilimclass.kz').replace(/\/+$/, '');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(`${base}/api/v2/os/login`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://www.bilimclass.kz' },
      signal: ctrl.signal,
    });
    const text = await res.text().catch(() => '');
    const cfBlocked = res.status === 403 && /cloudflare|sorry, you have been blocked|attention required/i.test(text);
    const directReachable = !cfBlocked && res.status !== 403;
    reachabilityCache = { checkedAt: now, directReachable, status: res.status };
    return { directReachable, status: res.status, viaRelay: false };
  } catch (_err) {
    reachabilityCache = { checkedAt: now, directReachable: false, status: 0 };
    return { directReachable: false, status: 0, viaRelay: false };
  } finally {
    clearTimeout(timer);
  }
}

/* Upstream/validation statuses returned as HTTP 200 with structured JSON so reverse proxies
   never replace the JSON response body with generic HTML error pages */
const SAFE_JSON_WRAP_STATUSES = new Set([403, 422, 429, 502, 503, 504]);

const HTML_PAGES = [
  'index.html',
  'hub.html',
  'academics.html',
  'campus.html',
];

app.disable('x-powered-by');
app.set('trust proxy', 1);

/* Baseline security headers (omitting X-Frame-Options so embedded preview works cleanly) */
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '2mb' }));

/* Malformed JSON safeguard — always return structured JSON instead of Express HTML error */
app.use((err, _req, res, next) => {
  if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(400).json({
      ok: false,
      code: 'INVALID_JSON',
      retryable: false,
      error: 'Некорректный формат JSON в запросе.',
    });
  }
  return next(err);
});

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function timingSafeMatch(provided, expected) {
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function checkRateLimit(ip) {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [key, entry] of rateBuckets.entries()) {
      if (now > entry.resetAt) rateBuckets.delete(key);
    }
  }
  let entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, entry);
  }
  entry.count += 1;
  if (entry.count > RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function sendSafeJson(res, statusCode, payload) {
  if (res.headersSent || res.writableEnded) return;
  res.setHeader('Cache-Control', 'no-store');
  const httpStatus = SAFE_JSON_WRAP_STATUSES.has(statusCode) ? 200 : statusCode;
  res.status(httpStatus).json(payload);
}

/**
 * Executes an async proxy handler with a hard AbortController deadline and client-disconnect
 * cancellation so requests never freeze or hang indefinitely.
 */
async function runWithDeadline(req, res, timeoutMs, timeoutPayload, fn) {
  const controller = new AbortController();
  let finished = false;

  const onClose = () => {
    if (!finished) controller.abort();
  };
  res.on('close', onClose);

  let timer = null;
  try {
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve({ status: 504, body: timeoutPayload });
      }, timeoutMs);
    });

    const result = await Promise.race([fn(controller.signal), timeoutPromise]);
    finished = true;
    return result;
  } finally {
    finished = true;
    if (timer) clearTimeout(timer);
    res.off('close', onClose);
  }
}

const DEMO_STUDENT_PROFILE = Object.freeze({
  name: { kz: 'Әлихан Серіков', ru: 'Алихан Сериков', en: 'Alikhan Serikov' },
  initials: 'AS',
  gradeNum: 9,
  gradeLetter: 'A',
  gradeLabel: '9A',
  track: 'senior',
  schoolName: 'Қостанай БИЛ',
});

/**
 * Normalizes every BilimClass upstream response (401 invalid credentials, 422 validation/Turnstile,
 * 403 Cloudflare geo-block, 429 rate-limit, 502/504 outage) into a predictable, resilient JSON shape.
 */
function normalizeBilimClassProxyResult(result) {
  const status = Number(result && result.status) || 502;
  const rawBody = result && result.body && typeof result.body === 'object' ? result.body : {};

  if (rawBody.ok === true) {
    return { status: 200, body: rawBody };
  }

  let code = String(rawBody.code || '').trim();
  let error = String(rawBody.error || '').trim();
  let geoBlocked = false;
  let fallbackSuggested = false;

  if (status === 401 || code === 'INVALID_CREDENTIALS' || code === 'TOKEN_INVALID') {
    code = code || 'INVALID_CREDENTIALS';
    error = error || 'Неверный логин или пароль BilimClass. Проверьте данные и попробуйте снова.';
    fallbackSuggested = false;
  } else if (status === 403 || code === 'CLOUDFLARE_BLOCKED') {
    code = 'CLOUDFLARE_BLOCKED';
    geoBlocked = true;
    fallbackSuggested = true;
    error = error || 'BilimClass блокирует подключение с зарубежного сервера (Cloudflare). Для прямого входа по логину и паролю запустите сайт на сервере в Казахстане — а bil.org.kz работает прямо сейчас.';
  } else if (
    status === 422 ||
    code === 'TURNSTILE_REQUIRED' ||
    code === 'TURNSTILE_INVALID' ||
    code === 'TURNSTILE_EXPIRED'
  ) {
    code = code || 'TURNSTILE_REQUIRED';
    fallbackSuggested = true;
    error = error || 'BilimClass запросил дополнительную защиту Cloudflare с зарубежного сервера. На сервере в Казахстане прямой вход работает автоматически, а bil.org.kz доступен прямо сейчас.';
  } else if (status === 429 || code === 'RATE_LIMITED') {
    code = 'RATE_LIMITED';
    fallbackSuggested = true;
    error = error || 'Слишком много попыток входа. Подождите немного и попробуйте снова.';
  } else if (status === 504 || code === 'UPSTREAM_TIMEOUT') {
    code = 'UPSTREAM_TIMEOUT';
    fallbackSuggested = true;
    error = error || 'Сервер api.bilimclass.kz не ответил вовремя. Повторите попытку или войдите через bil.org.kz.';
  } else if (status >= 500 || code === 'UPSTREAM_UNAVAILABLE') {
    code = 'UPSTREAM_UNAVAILABLE';
    fallbackSuggested = true;
    error = error || 'Сервер api.bilimclass.kz временно недоступен. Попробуйте снова или войдите через bil.org.kz.';
  } else {
    code = code || 'LOGIN_FAILED';
    error = error || 'Не удалось выполнить вход в BilimClass.';
  }

  return {
    status,
    body: {
      ...rawBody,
      ok: false,
      code,
      upstreamStatus: rawBody.upstreamStatus || status,
      geoBlocked,
      fallbackSuggested,
      demoAvailable: true,
      recommendedFallback: fallbackSuggested ? ['bilorg', 'demo'] : ['retry', 'demo'],
      error,
    },
  };
}

/* Lightweight non-sensitive proxy health endpoint + optional live reachability probe */
app.get('/api/bilimclass/health', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const shouldProbe = String(req.query.probe || '') === '1';
  const probe = shouldProbe
    ? await probeBilimClassReachability()
    : {
        directReachable: reachabilityCache.directReachable,
        viaRelay: Boolean(String(process.env.BILIMCLASS_PROXY_URL || '').trim()),
      };
  res.status(200).json({
    ok: true,
    directReachable: probe.directReachable,
    viaRelay: probe.viaRelay,
    turnstileEnabled: Boolean(String(process.env.TURNSTILE_SECRET_KEY || '').trim()),
    turnstileSiteKey: String(process.env.TURNSTILE_SITE_KEY || '').trim() || null,
    relayConfigured: Boolean(String(process.env.BILIMCLASS_PROXY_URL || '').trim()),
    bilOrgAvailable: true,
    demoAvailable: true,
  });
});

/* Instant Guest Demo login endpoint (Senior 9A) */
app.post('/api/demo-login', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    ok: true,
    mode: 'guest_demo',
    syncedAt: new Date().toISOString(),
    profile: DEMO_STUDENT_PROFILE,
  });
});

/* Official BilimClass API proxy — stateless pass-through to https://api.bilimclass.kz */
app.post('/api/bilimclass', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (INCOMING_RELAY_SECRET) {
    const provided = req.headers['x-proxy-secret'];
    if (!timingSafeMatch(provided, INCOMING_RELAY_SECRET)) {
      return res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED_RELAY',
        error: 'Недействительный секрет прокси.',
      });
    }
  }

  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
  if (!body) {
    return sendSafeJson(res, 400, {
      ok: false,
      code: 'INVALID_INPUT',
      retryable: false,
      demoAvailable: true,
      error: 'Ожидается JSON-объект в теле запроса.',
    });
  }

  const action = String(body.action || '').toLowerCase();
  if (action === 'demo') {
    return res.status(200).json({
      ok: true,
      mode: 'guest_demo',
      syncedAt: new Date().toISOString(),
      profile: DEMO_STUDENT_PROFILE,
    });
  }

  const remoteIp = getClientIp(req);
  const limit = checkRateLimit(`bc:${remoteIp}`);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    const normalized = normalizeBilimClassProxyResult({
      status: 429,
      body: {
        ok: false,
        code: 'RATE_LIMITED',
        retryAfterSec: limit.retryAfterSec,
        retryable: true,
        error: `Слишком много запросов. Подождите ${limit.retryAfterSec} сек. и попробуйте снова.`,
      },
    });
    return sendSafeJson(res, normalized.status, normalized.body);
  }

  try {
    const rawResult = await runWithDeadline(
      req,
      res,
      PROXY_DEADLINE_MS,
      {
        ok: false,
        code: 'UPSTREAM_TIMEOUT',
        upstreamStatus: 504,
        retryable: true,
        error: 'Сервер api.bilimclass.kz не ответил за отведённое время. Повторите попытку или войдите через bil.org.kz.',
      },
      (signal) => handleBilimClassRequest(body, { signal, remoteIp })
    );
    const normalized = normalizeBilimClassProxyResult(rawResult);
    return sendSafeJson(res, normalized.status, normalized.body);
  } catch (_err) {
    const normalized = normalizeBilimClassProxyResult({
      status: 502,
      body: {
        ok: false,
        code: 'UPSTREAM_UNAVAILABLE',
        retryable: true,
        error: 'Внутренняя ошибка прокси BilimClass. Попробуйте снова или войдите через bil.org.kz.',
      },
    });
    return sendSafeJson(res, normalized.status, normalized.body);
  }
});

/* Official bil.org.kz API proxy — live exam results & calendar */
app.get('/api/bilorg', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const result = await runWithDeadline(
      req,
      res,
      PROXY_DEADLINE_MS,
      {
        ok: false,
        code: 'BILORG_UNAVAILABLE',
        retryable: true,
        error: 'Портал bil.org.kz не ответил вовремя.',
      },
      () => handleBilOrgRequest(req.query)
    );
    return sendSafeJson(res, result.status, result.body);
  } catch (_err) {
    return sendSafeJson(res, 502, {
      ok: false,
      code: 'BILORG_UNAVAILABLE',
      retryable: true,
      error: 'Внутренняя ошибка прокси bil.org.kz.',
    });
  }
});

app.post('/api/bilorg', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const remoteIp = getClientIp(req);
  const limit = checkRateLimit(`bo:${remoteIp}`);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    return sendSafeJson(res, 429, {
      ok: false,
      code: 'RATE_LIMITED',
      retryAfterSec: limit.retryAfterSec,
      retryable: true,
      error: `Слишком много запросов. Подождите ${limit.retryAfterSec} сек. и попробуйте снова.`,
    });
  }

  try {
    const result = await runWithDeadline(
      req,
      res,
      PROXY_DEADLINE_MS,
      {
        ok: false,
        code: 'BILORG_UNAVAILABLE',
        retryable: true,
        error: 'Портал bil.org.kz не ответил вовремя. Повторите попытку через пару секунд.',
      },
      () => handleBilOrgRequest(req.body)
    );
    return sendSafeJson(res, result.status, result.body);
  } catch (_err) {
    return sendSafeJson(res, 502, {
      ok: false,
      code: 'BILORG_UNAVAILABLE',
      retryable: true,
      error: 'Внутренняя ошибка прокси bil.org.kz.',
    });
  }
});

/* Static asset mounts (strictly public folders only, ETag revalidation prevents stale JS) */
app.use('/assets', express.static(path.join(__dirname, 'assets'), { maxAge: '1d', etag: true }));
app.use('/css', express.static(path.join(__dirname, 'css'), { maxAge: 0, etag: true }));
app.use('/js', express.static(path.join(__dirname, 'js'), { maxAge: 0, etag: true }));

app.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'index.html'));
});

for (const page of HTML_PAGES) {
  app.get(`/${page}`, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, page));
  });

  const slug = page.replace(/\.html$/, '');
  if (slug !== 'index') {
    app.get(`/${slug}`, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(__dirname, page));
    });
  }
}

app.get(['/admissions', '/admissions.html'], (_req, res) => {
  res.redirect(302, '/campus.html');
});

app.use((_req, res) => {
  res.status(404).send('Not Found');
});

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled rejection:', reason && reason.message ? reason.message : reason);
});

process.on('uncaughtException', (err) => {
  console.error('[server] Uncaught exception:', err && err.message ? err.message : err);
});

app.listen(PORT, HOST, () => {
  console.log(`Kostanay BIL server running at http://${HOST}:${PORT}`);
});
