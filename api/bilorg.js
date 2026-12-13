'use strict';

const { handleBilOrgRequest } = require('../lib/bilorg-proxy');

const SAFE_JSON_WRAP_STATUSES = new Set([429, 502, 503, 504]);
const DEADLINE_MS = 14000;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  let timer = null;
  try {
    const payload = req.method === 'GET' ? (req.query || { action: 'calendar' }) : (req.body && typeof req.body === 'object' ? req.body : {});
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve({
          status: 504,
          body: { ok: false, code: 'BILORG_UNAVAILABLE', retryable: true, error: 'Портал bil.org.kz не ответил вовремя.' },
        });
      }, DEADLINE_MS);
    });
    const result = await Promise.race([handleBilOrgRequest(payload), timeoutPromise]);
    const safeStatus = SAFE_JSON_WRAP_STATUSES.has(result.status) ? 200 : result.status;
    return res.status(safeStatus).json(result.body);
  } catch (_err) {
    return res.status(200).json({ ok: false, code: 'BILORG_UNAVAILABLE', retryable: true, error: 'Внутренняя ошибка прокси bil.org.kz.' });
  } finally {
    if (timer) clearTimeout(timer);
  }
};
