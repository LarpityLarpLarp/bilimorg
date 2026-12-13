'use strict';

const { handleBilimClassRequest } = require('../lib/bilimclass-proxy');

const SAFE_JSON_WRAP_STATUSES = new Set([403, 422, 429, 502, 503, 504]);
const DEADLINE_MS = 14000;

const DEMO_STUDENT_PROFILE = Object.freeze({
  name: { kz: 'Әлихан Серіков', ru: 'Алихан Сериков', en: 'Alikhan Serikov' },
  initials: 'AS',
  gradeNum: 9,
  gradeLetter: 'A',
  gradeLabel: '9A',
  track: 'senior',
  schoolName: 'Қостанай БИЛ',
});

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Method Not Allowed' });
  }

  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
  if (!body) {
    return res.status(400).json({ ok: false, code: 'INVALID_INPUT', demoAvailable: true, error: 'Ожидается JSON-объект в теле запроса.' });
  }

  if (String(body.action || '').toLowerCase() === 'demo') {
    return res.status(200).json({ ok: true, mode: 'guest_demo', syncedAt: new Date().toISOString(), profile: DEMO_STUDENT_PROFILE });
  }

  const controller = new AbortController();
  const fwd = req.headers['x-forwarded-for'];
  const remoteIp = typeof fwd === 'string' && fwd.trim()
    ? fwd.split(',')[0].trim().slice(0, 64)
    : String(req.socket?.remoteAddress || '').slice(0, 64);

  let timer = null;
  try {
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve({
          status: 504,
          body: {
            ok: false,
            code: 'UPSTREAM_TIMEOUT',
            upstreamStatus: 504,
            retryable: true,
            fallbackSuggested: true,
            demoAvailable: true,
            error: 'Сервер BilimClass не ответил за отведённое время. Войдите через bil.org.kz или откройте демо-режим Senior 9А.',
          },
        });
      }, DEADLINE_MS);
    });

    const result = await Promise.race([
      handleBilimClassRequest(body, { signal: controller.signal, remoteIp }),
      timeoutPromise,
    ]);
    const outBody = result.body && result.body.ok === false
      ? {
          ...result.body,
          upstreamStatus: result.body.upstreamStatus || result.status,
          geoBlocked: result.status === 403 || result.body.code === 'CLOUDFLARE_BLOCKED',
          fallbackSuggested: result.status !== 401 && result.body.code !== 'INVALID_CREDENTIALS',
          demoAvailable: true,
        }
      : result.body;
    const safeStatus = SAFE_JSON_WRAP_STATUSES.has(result.status) ? 200 : result.status;
    return res.status(safeStatus).json(outBody);
  } catch (_err) {
    return res.status(200).json({
      ok: false,
      code: 'UPSTREAM_UNAVAILABLE',
      upstreamStatus: 502,
      retryable: true,
      fallbackSuggested: true,
      demoAvailable: true,
      error: 'Внутренняя ошибка прокси BilimClass.',
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
};
