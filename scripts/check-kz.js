#!/usr/bin/env node
/**
 * Kostanay BIL — Kazakhstan Server & BilimClass Reachability Check
 * Run with: npm run check:kz
 *
 * Verifies:
 *  1. Server public egress IP & country (must be KZ for direct BilimClass API)
 *  2. Reachability of https://api.bilimclass.kz/api/v2/os/login (Cloudflare WAF vs open API)
 *  3. Reachability of https://api.bil.org.kz:8443/api/v1/auth/login
 *  4. Optional BILIMCLASS_PROXY_URL relay health (if configured in .env)
 */

'use strict';

const fs = require('fs');
const path = require('path');

function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore unreadable .env
  }
}

loadEnvFile();

const BILIM_BASE = (process.env.BILIMCLASS_API_BASE || 'https://api.bilimclass.kz').replace(/\/+$/, '');
const BILORG_URL = 'https://api.bil.org.kz:8443/api/v1/auth/login/';
const RELAY_URL = (process.env.BILIMCLASS_PROXY_URL || '').trim().replace(/\/+$/, '');

async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text().catch(() => '');
    return { ok: true, status: res.status, headers: res.headers, text };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      headers: null,
      text: '',
      error: err && err.name === 'AbortError' ? 'timeout' : (err && err.message) || 'network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

function isCloudflareBlock(status, headers, body) {
  if (status !== 403 && status !== 503) return false;
  const server = headers && headers.get ? (headers.get('server') || '').toLowerCase() : '';
  const cfMitigated = headers && headers.get ? (headers.get('cf-mitigated') || '') : '';
  const lower = String(body || '').toLowerCase();
  return (
    Boolean(cfMitigated) ||
    server.includes('cloudflare') ||
    lower.includes('just a moment') ||
    lower.includes('cf-browser-verification') ||
    lower.includes('cloudflare')
  );
}

async function checkEgressIp() {
  const res = await fetchWithTimeout('https://ipinfo.io/json', {
    headers: { Accept: 'application/json', 'User-Agent': 'KostanayBIL-CheckKZ/1.0' },
  }, 4500);
  if (!res.ok || res.status !== 200) {
    return { ip: 'unknown', country: 'unknown', city: '', org: '', ok: false };
  }
  try {
    const data = JSON.parse(res.text);
    return {
      ok: true,
      ip: data.ip || 'unknown',
      country: data.country || 'unknown',
      city: data.city || '',
      org: data.org || '',
    };
  } catch {
    return { ip: 'unknown', country: 'unknown', city: '', org: '', ok: false };
  }
}

async function checkBilimClass() {
  const url = `${BILIM_BASE}/api/v2/os/login`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Origin: 'https://bilimclass.kz',
        Referer: 'https://bilimclass.kz/',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({}),
    },
    7000
  );

  if (!res.ok) {
    return { reachable: false, cloudflare: false, status: 0, detail: res.error };
  }
  if (isCloudflareBlock(res.status, res.headers, res.text)) {
    return { reachable: false, cloudflare: true, status: res.status, detail: 'Cloudflare WAF 403/503' };
  }
  // 400 / 401 / 422 means we passed Cloudflare and reached the live BilimClass auth handler
  const passedWaf = [200, 400, 401, 405, 422].includes(res.status);
  return {
    reachable: passedWaf,
    cloudflare: false,
    status: res.status,
    detail: passedWaf ? `API отвечает (HTTP ${res.status})` : `Неожиданный HTTP ${res.status}`,
  };
}

async function checkBilOrg() {
  const res = await fetchWithTimeout(
    BILORG_URL,
    {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    },
    7000
  );
  if (!res.ok) {
    return { reachable: false, status: 0, detail: res.error };
  }
  const ok = [200, 400, 401, 422].includes(res.status);
  return {
    reachable: ok,
    status: res.status,
    detail: ok ? `API отвечает (HTTP ${res.status})` : `HTTP ${res.status}`,
  };
}

async function checkRelay() {
  if (!RELAY_URL) return null;
  const healthUrl = RELAY_URL.endsWith('/api/bilimclass')
    ? `${RELAY_URL}/health`
    : `${RELAY_URL}/api/bilimclass/health`;
  const res = await fetchWithTimeout(healthUrl, { headers: { Accept: 'application/json' } }, 5000);
  if (!res.ok) {
    return { reachable: false, status: 0, url: healthUrl, detail: res.error };
  }
  return {
    reachable: res.status >= 200 && res.status < 300,
    status: res.status,
    url: healthUrl,
    detail: `HTTP ${res.status}`,
  };
}

async function main() {
  console.log('============================================================');
  console.log(' Kostanay BIL — Диагностика сервера для BilimClass / BIL');
  console.log('============================================================');

  const [egress, bilim, bilorg, relay] = await Promise.all([
    checkEgressIp(),
    checkBilimClass(),
    checkBilOrg(),
    checkRelay(),
  ]);

  const isKz = String(egress.country || '').toUpperCase() === 'KZ';
  const loc = [egress.country, egress.city].filter(Boolean).join(', ') || 'unknown';
  console.log(`[1/3] Внешний IP сервера : ${egress.ip} (${loc})${egress.org ? ` — ${egress.org}` : ''}`);
  if (egress.ok && !isKz) {
    console.log('      ! Внимание: сервер находится вне Казахстана. BilimClass обычно пропускает только IP из KZ.');
  } else if (isKz) {
    console.log('      OK: IP-адрес в Казахстане (KZ).');
  }

  console.log(
    `[2/3] BilimClass API     : ${
      bilim.reachable ? 'ДОСТУПЕН' : bilim.cloudflare ? 'ЗАБЛОКИРОВАН CLOUDFLARE' : 'НЕДОСТУПЕН'
    } — ${bilim.detail}`
  );
  console.log(
    `[3/3] bil.org.kz API     : ${bilorg.reachable ? 'ДОСТУПЕН' : 'НЕДОСТУПЕН'} — ${bilorg.detail}`
  );

  if (relay) {
    console.log(
      `[KZ Relay]               : ${relay.reachable ? 'ДОСТУПЕН' : 'НЕДОСТУПЕН'} (${relay.url}) — ${relay.detail}`
    );
  }

  console.log('------------------------------------------------------------');
  if (bilim.reachable) {
    console.log('ИТОГ: Сервер ГОТОВ — прямой вход учеников по логину и паролю BilimClass работает.');
  } else if (relay && relay.reachable) {
    console.log('ИТОГ: Настроен KZ-relay — вход BilimClass пойдёт через него.');
  } else if (bilim.cloudflare) {
    console.log('ИТОГ: Текущий сервер блокируется Cloudflare (не KZ IP).');
    console.log('      Запустите этот же проект на VPS в Казахстане или сервере лицея — см. DEPLOY_KZ.md.');
  } else {
    console.log('ИТОГ: Не удалось связаться с api.bilimclass.kz. Проверьте интернет/DNS на сервере.');
  }
  console.log('============================================================');
}

main().catch((err) => {
  console.error('Ошибка диагностики:', err && err.message ? err.message : err);
  process.exit(0);
});
