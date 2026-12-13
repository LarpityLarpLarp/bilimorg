/* ==========================================================================
   Kostanay BIL v2.3 — Authentication & Session Manager
   - Direct BilimClass Proxy Login + Direct Browser Fallback (if CORS allows)
   - Zero-Cloudflare BilimClass Snapshot Import + Bearer Token Sync
   - Direct bil.org.kz Login (real /auth/account_info/ + /exams/account_exam_result/)
   - Guest Demo Senior 9A · Passwords are NEVER stored anywhere
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});
  const SESSION_KEY = 'kbil_session_v2';
  const BILORG_KEY = 'kbil_bilorg_v2';
  const BILIM_API = 'https://api.bilimclass.kz';

  function loadStored(key) {
    return KBIL.storage.get(key, null) || KBIL.storage.getSession(key, null);
  }

  function saveStored(key, value, rememberMe) {
    KBIL.storage.remove(key);
    KBIL.storage.removeSession(key);
    if (!value) return;
    if (rememberMe) {
      KBIL.storage.set(key, value);
    } else {
      KBIL.storage.setSession(key, value);
    }
  }

  function computeInitials(name) {
    const parts = String(name || 'БИЛ').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return String(name || 'БИЛ').slice(0, 2).toUpperCase();
  }

  /* Helper: Attempt direct browser-to-BilimClass login from student's own Kazakhstan IP
     if our cloud preview server hit Cloudflare WAF (works whenever api.bilimclass.kz allows CORS) */
  async function tryDirectBrowserBilimClass(login, password, lang, quarter) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(function () { ctrl.abort(); }, 7000);
      const res = await fetch(BILIM_API + '/api/v2/os/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-localization': lang === 'kz' ? 'kz' : 'ru',
        },
        body: JSON.stringify({ login, password }),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      const json = await res.json().catch(function () { return null; });
      if (res.ok && json && json.access_token) {
        const snap = await fetchDirectBilimSnapshot(json.access_token, json.user_info, lang, quarter);
        return { ok: true, snapshot: snap };
      }
      if (res.status === 401 || res.status === 422 || res.status === 400) {
        const msg = json && (json.message || json.error || '');
        const lower = String(msg).toLowerCase();
        if (lower.includes('turnstile') || lower.includes('captcha')) {
          return { ok: false, code: 'TURNSTILE_REQUIRED' };
        }
        return { ok: false, code: 'INVALID_CREDENTIALS', error: msg };
      }
      return { ok: false, code: 'CLOUDFLARE_BLOCKED' };
    } catch (_corsOrNetworkErr) {
      return { ok: false, code: 'CORS_OR_CLOUDFLARE' };
    }
  }

  async function fetchDirectBilimSnapshot(token, userInfo, lang, quarter) {
    const headers = {
      Accept: 'application/json',
      Authorization: 'Bearer ' + token,
      'x-localization': lang === 'kz' ? 'kz' : 'ru',
    };
    let info = userInfo || null;
    if (!info) {
      for (const path of ['/api/v2/os/user-info', '/api/v1/os/user-info', '/api/v2/user-info', '/api/v2/os/me']) {
        try {
          const r = await fetch(BILIM_API + path, { headers });
          if (r.ok) {
            const j = await r.json().catch(function () { return null; });
            const cand = j && (j.user_info || j.data || j);
            if (cand && (cand.studentInfo || cand.school_id || cand.surname || cand.schools)) {
              info = cand;
              break;
            }
          }
        } catch (_e) { /* try next */ }
      }
    }
    const school = (info && info.school && typeof info.school === 'object')
      ? info.school
      : ((info && Array.isArray(info.schools) && info.schools[0]) || {});
    const eduYears = Array.isArray(school.eduYears) ? school.eduYears : [];
    const activeEdu = eduYears.find(function (y) { return y && y.isCurrent; }) || eduYears[0] || {};
    const group = (info && info.group && typeof info.group === 'object')
      ? info.group
      : ((Array.isArray(activeEdu.groups) ? activeEdu.groups[0] : null) || {});
    const studentInfo = (info && info.studentInfo) || {};

    const schoolId = (info && info.school_id) || activeEdu.schoolId || school.schoolId;
    const eduYear = activeEdu.eduYear || new Date().getFullYear();
    const groupId = group.id || group.groupId;
    const studentSchoolUuid = studentInfo.studentSchoolUuid || school.studentSchoolUuid || (info && info.studentUuid) || '';

    const now = new Date();
    if (now.getDay() === 0) now.setDate(now.getDate() - 2);
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dateStr = dd + '.' + mm + '.' + now.getFullYear();

    const safeGet = async function (url) {
      try {
        const res = await fetch(url, { headers });
        return res.ok ? await res.json() : null;
      } catch (_e) {
        return null;
      }
    };

    const base = BILIM_API + '/api/v4/os/clientoffice';
    const [schedule, year, subjectsQ1, subjectsQ2, subjectsQ3, subjectsQ4] = schoolId && groupId
      ? await Promise.all([
          safeGet(base + '/schedule?schoolId=' + schoolId + '&eduYear=' + eduYear + '&studentSchoolUuid=' + encodeURIComponent(studentSchoolUuid) + '&date=' + dateStr + '&groupId=' + groupId),
          safeGet(base + '/diary/year?schoolId=' + schoolId + '&eduYear=' + eduYear + '&groupId=' + groupId),
          safeGet(base + '/diary/subjects?schoolId=' + schoolId + '&eduYear=' + eduYear + '&period=1&periodType=quarter&groupId=' + groupId),
          safeGet(base + '/diary/subjects?schoolId=' + schoolId + '&eduYear=' + eduYear + '&period=2&periodType=quarter&groupId=' + groupId),
          safeGet(base + '/diary/subjects?schoolId=' + schoolId + '&eduYear=' + eduYear + '&period=3&periodType=quarter&groupId=' + groupId),
          safeGet(base + '/diary/subjects?schoolId=' + schoolId + '&eduYear=' + eduYear + '&period=4&periodType=quarter&groupId=' + groupId),
        ])
      : [null, null, null, null, null, null];

    const marksByQuarter = {};
    const qKey = String(Number(quarter) || 2);
    const activeSubjectsRaw = { '1': subjectsQ1, '2': subjectsQ2, '3': subjectsQ3, '4': subjectsQ4 }[qKey];
    const subjList = activeSubjectsRaw && Array.isArray(activeSubjectsRaw.data) ? activeSubjectsRaw.data : [];
    if (schoolId && groupId && subjList.length) {
      const mMap = {};
      await Promise.all(subjList.slice(0, 20).map(async function (item) {
        const sid = item && (item.subjectId || item.id);
        if (!sid) return;
        const mRes = await safeGet(
          base + '/diary/marks?schoolId=' + schoolId + '&eduYear=' + eduYear +
          '&period=' + qKey + '&periodType=quarter&groupId=' + groupId + '&subjectId=' + sid
        );
        if (mRes) mMap[String(sid)] = mRes;
      }));
      marksByQuarter[qKey] = mMap;
    }

    return {
      access_token: token,
      user_info: info,
      schedule,
      year,
      subjectsQ1,
      subjectsQ2,
      subjectsQ3,
      subjectsQ4,
      marksByQuarter,
    };
  }

  let cachedBilimStatus = null;
  let pendingBilimStatus = null;

  KBIL.auth = {
    getSession() {
      const s = loadStored(SESSION_KEY);
      if (s && s.mode === 'guest_demo' && s.profile && typeof s.profile.name === 'string') {
        s.profile.name = { kz: 'Әлихан Серіков', ru: 'Алихан Сериков', en: 'Alikhan Serikov' };
        s.profile.initials = 'AS';
        s.profile.gradeLabel = '9A';
        saveStored(SESSION_KEY, s, s.rememberMe !== false);
      }
      return s;
    },

    isAuthenticated() {
      return Boolean(this.getSession());
    },

    isGuestDemo() {
      const s = this.getSession();
      return Boolean(s && s.mode === 'guest_demo');
    },

    getBilOrgSession() {
      return loadStored(BILORG_KEY);
    },

    _commitSession(session, rememberMe) {
      saveStored(SESSION_KEY, session, Boolean(rememberMe));
      document.dispatchEvent(new CustomEvent('kbil:auth', { detail: { session } }));
      return session;
    },

    _commitBilOrg(bilOrg, rememberMe) {
      saveStored(BILORG_KEY, bilOrg, Boolean(rememberMe));
      document.dispatchEvent(new CustomEvent('kbil:bilorg', { detail: { bilOrg } }));
      return bilOrg;
    },

    _mapAuthError(code, fallbackText) {
      if (code === 'INVALID_CREDENTIALS') return KBIL.t('auth_err_invalid');
      if (code === 'TURNSTILE_REQUIRED') return KBIL.t('auth_err_turnstile');
      if (code === 'TURNSTILE_INVALID') return KBIL.t('auth_err_turnstile_invalid');
      if (code === 'TURNSTILE_EXPIRED') return KBIL.t('auth_err_turnstile_expired');
      if (code === 'TURNSTILE_UNAVAILABLE') return KBIL.t('auth_err_timeout');
      if (code === 'CLOUDFLARE_BLOCKED') return KBIL.t('auth_err_cloudflare');
      if (code === 'RATE_LIMITED') return fallbackText || KBIL.t('auth_err_rate_limit');
      if (code === 'UPSTREAM_TIMEOUT') return KBIL.t('auth_err_timeout');
      if (code === 'EMPTY_FIELDS') return KBIL.t('auth_err_empty');
      if (code === 'UPSTREAM_UNAVAILABLE') return KBIL.t('auth_err_network');
      return fallbackText || KBIL.t('auth_err_network');
    },

    /* Cached probe to check whether api.bilimclass.kz is directly reachable from this server */
    async checkBilimClassStatus(force) {
      if (cachedBilimStatus && !force) return cachedBilimStatus;
      if (pendingBilimStatus && !force) return pendingBilimStatus;
      pendingBilimStatus = KBIL.apiFetch('/api/bilimclass/health?probe=1', { method: 'GET' })
        .then(function (resp) {
          const d = (resp && resp.data) || {};
          cachedBilimStatus = {
            checked: true,
            directReachable: Boolean(d.directReachable),
            viaRelay: Boolean(d.viaRelay),
          };
          return cachedBilimStatus;
        })
        .catch(function () {
          return { checked: true, directReachable: false, viaRelay: false };
        })
        .finally(function () {
          pendingBilimStatus = null;
        });
      return pendingBilimStatus;
    },

    getCachedBilimClassStatus() {
      return cachedBilimStatus;
    },

    _finalizeBilimClassLogin(respData, rememberMe) {
      const profile = respData.profile || {};
      const gradeNum = Number(profile.gradeNum) || 9;

      const session = {
        mode: 'bilimclass',
        rememberMe: Boolean(rememberMe),
        accessToken: respData.accessToken || '',
        expTime: respData.expTime || null,
        syncedAt: new Date().toISOString(),
        profile: {
          name: profile.name || 'Ученик БИЛ',
          initials: computeInitials(profile.name),
          gradeNum,
          gradeLetter: profile.gradeLetter || 'А',
          gradeLabel: gradeNum + String(profile.gradeLetter || 'А'),
          track: KBIL.getBellTrack(gradeNum),
          schoolName: profile.schoolName || 'Қостанай БИЛ',
          schoolId: profile.schoolId || null,
          groupId: profile.groupId || null,
          eduYear: profile.eduYear || new Date().getFullYear(),
          currentQuarter: profile.currentQuarter || 2,
        },
      };

      this._commitSession(session, rememberMe);

      if (KBIL.hubStore && respData.data) {
        KBIL.hubStore.applyBilimClassBundle(respData.data, session.profile);
      } else if (respData.data) {
        saveStored('kbil_pending_bundle', respData.data, Boolean(rememberMe));
      }

      return { ok: true, session, bundle: respData.data };
    },

    /* Direct BilimClass login via server proxy -> automatic direct browser fallback if server hits Cloudflare */
    async loginBilimClass({ login, password, rememberMe, quarter, turnstileToken }) {
      const cleanLogin = String(login || '').trim();
      const rawPassword = String(password || '');
      if (!cleanLogin || !rawPassword) {
        return { ok: false, code: 'EMPTY_FIELDS', error: KBIL.t('auth_err_empty') };
      }

      const lang = KBIL.i18n ? KBIL.i18n.getLang() : 'ru';
      const reqBody = {
        action: 'login',
        login: cleanLogin,
        password: rawPassword,
        quarter: Number(quarter) || 2,
        lang,
      };
      if (turnstileToken) {
        reqBody.turnstileToken = String(turnstileToken).trim();
      }

      let resp;
      try {
        resp = await KBIL.apiFetch('/api/bilimclass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqBody),
        });
      } catch (_e) {
        return { ok: false, code: 'UPSTREAM_UNAVAILABLE', error: KBIL.t('auth_err_network') };
      }

      if (resp.ok && resp.data && resp.data.ok) {
        return this._finalizeBilimClassLogin(resp.data, rememberMe);
      }

      const code = (resp.data && resp.data.code) || 'LOGIN_FAILED';

      /* If our foreign cloud server was blocked by Cloudflare, try direct browser login from the user's KZ IP */
      if (code === 'CLOUDFLARE_BLOCKED' || code === 'TURNSTILE_REQUIRED') {
        const direct = await tryDirectBrowserBilimClass(cleanLogin, rawPassword, lang, quarter);
        if (direct.ok && direct.snapshot) {
          return this.importBilimClassSnapshot({ snapshot: direct.snapshot, rememberMe, quarter });
        }
        if (direct.code === 'INVALID_CREDENTIALS' || direct.code === 'TURNSTILE_REQUIRED') {
          return {
            ok: false,
            code: direct.code,
            error: this._mapAuthError(direct.code, direct.error),
          };
        }
      }

      return {
        ok: false,
        code,
        error: this._mapAuthError(code, resp.data && resp.data.error),
      };
    },

    /* Import BilimClass JSON snapshot (from 1-click script, DevTools copy, or direct browser fetch) */
    async importBilimClassSnapshot({ snapshot, rawJson, rememberMe, quarter }) {
      const input = snapshot !== undefined ? snapshot : rawJson;
      let parsed = input;
      if (typeof input === 'string') {
        const trimmed = input.trim();
        try {
          parsed = JSON.parse(trimmed);
        } catch (_e) {
          /* Try extracting outer JSON object if console output had extra wrapper text */
          const firstBrace = trimmed.indexOf('{');
          const lastBrace = trimmed.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace > firstBrace) {
            try {
              parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
            } catch (_e2) {
              return { ok: false, code: 'SNAPSHOT_INVALID', error: KBIL.t('auth_err_network') };
            }
          } else {
            return { ok: false, code: 'SNAPSHOT_INVALID', error: KBIL.t('auth_err_network') };
          }
        }
      }
      let resp;
      try {
        resp = await KBIL.apiFetch('/api/bilimclass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'import',
            snapshot: parsed,
            quarter: Number(quarter) || 2,
          }),
        });
      } catch (_e) {
        return { ok: false, code: 'UPSTREAM_UNAVAILABLE', error: KBIL.t('auth_err_network') };
      }

      if (!resp.ok || !resp.data || !resp.data.ok) {
        const code = (resp.data && resp.data.code) || 'SNAPSHOT_INVALID';
        return { ok: false, code, error: this._mapAuthError(code, resp.data && resp.data.error) };
      }

      return this._finalizeBilimClassLogin(resp.data, rememberMe);
    },

    /* Fallback Bearer token OR JSON snapshot sync */
    async loginBilimClassToken({ accessToken, rememberMe, quarter }) {
      const raw = String(accessToken || '').trim();
      if (!raw) {
        return { ok: false, code: 'EMPTY_FIELDS', error: KBIL.t('auth_err_empty') };
      }

      if (raw.startsWith('{')) {
        return this.importBilimClassSnapshot({ snapshot: raw, rememberMe, quarter });
      }

      const cleanToken = raw.replace(/^Bearer\s+/i, '').trim();
      const lang = KBIL.i18n ? KBIL.i18n.getLang() : 'ru';
      let resp;
      try {
        resp = await KBIL.apiFetch('/api/bilimclass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'sync',
            accessToken: cleanToken,
            quarter: Number(quarter) || 2,
            lang,
          }),
        });
      } catch (_e) {
        return { ok: false, error: KBIL.t('auth_err_network') };
      }

      if (resp.ok && resp.data && resp.data.ok) {
        return this._finalizeBilimClassLogin(resp.data, rememberMe);
      }

      const code = (resp.data && resp.data.code) || 'TOKEN_INVALID';

      if (code === 'CLOUDFLARE_BLOCKED') {
        try {
          const snap = await fetchDirectBilimSnapshot(cleanToken, null, lang, quarter);
          if (snap && (snap.user_info || snap.schedule || snap.year)) {
            return this.importBilimClassSnapshot({ snapshot: snap, rememberMe, quarter });
          }
        } catch (_e) {
          /* ignore CORS block */
        }
      }

      return {
        ok: false,
        code,
        error: this._mapAuthError(code, resp.data && resp.data.error),
      };
    },

    /* Re-sync current BilimClass session */
    async syncBilimClass(quarter) {
      const session = this.getSession();
      if (!session || session.mode !== 'bilimclass' || !session.accessToken || session.accessToken === 'snapshot_imported') {
        return { ok: false, error: KBIL.t('auth_sync_demo_hint') };
      }
      return this.loginBilimClassToken({
        accessToken: session.accessToken,
        rememberMe: session.rememberMe,
        quarter: quarter || 2,
      });
    },

    /* Instant Guest Demo Mode (Senior 9А) for Curator Review */
    loginGuestDemo(rememberMe) {
      KBIL.storage.remove(BILORG_KEY);
      KBIL.storage.removeSession(BILORG_KEY);
      const session = {
        mode: 'guest_demo',
        rememberMe: rememberMe !== false,
        syncedAt: new Date().toISOString(),
        profile: {
          name: { kz: 'Әлихан Серіков', ru: 'Алихан Сериков', en: 'Alikhan Serikov' },
          initials: 'AS',
          gradeNum: 9,
          gradeLetter: 'A',
          gradeLabel: '9A',
          track: 'senior',
          schoolName: 'Қостанай БИЛ',
        },
      };
      this._commitSession(session, session.rememberMe);
      document.dispatchEvent(new CustomEvent('kbil:bilorg', { detail: { bilOrg: null } }));
      if (KBIL.hubStore) {
        KBIL.hubStore.loadGuestDemo(true);
      }
      return { ok: true, session };
    },

    /* Direct or Secondary bil.org.kz Login (ZERO demo data leaks!) */
    async connectBilOrg({ login, password, rememberMe }) {
      const cleanLogin = String(login || '').trim();
      const rawPassword = String(password || '');
      if (!cleanLogin || !rawPassword) {
        return { ok: false, code: 'EMPTY_FIELDS', error: KBIL.t('bilorg_err_empty') };
      }

      let resp;
      try {
        resp = await KBIL.apiFetch('/api/bilorg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'login',
            login: cleanLogin,
            password: rawPassword,
          }),
        });
      } catch (_e) {
        return { ok: false, code: 'BILORG_UNAVAILABLE', error: KBIL.t('bilorg_err_failed') };
      }

      if (!resp.ok || !resp.data || !resp.data.ok) {
        const code = resp.data && resp.data.code;
        const msg = code === 'BILORG_INVALID_CREDENTIALS'
          ? KBIL.t('bilorg_err_invalid')
          : code === 'BILORG_PASSWORD_CHANGE_REQUIRED'
            ? KBIL.t('bilorg_err_pass_change')
            : code === 'RATE_LIMITED'
              ? (resp.data && resp.data.error) || KBIL.t('auth_err_rate_limit')
              : KBIL.t('bilorg_err_failed');
        return { ok: false, code, error: msg };
      }

      const acc = resp.data.account || {};
      const bilOrg = {
        connected: true,
        accountUuid: resp.data.accountUuid || acc.uuid || null,
        sessionToken: resp.data.sessionToken || '',
        username: acc.username || cleanLogin,
        name: acc.name || acc.username || cleanLogin,
        olympiadSubject: acc.olympiadSubject || '',
        syncedAt: new Date().toISOString(),
      };

      const existing = this.getSession();
      const persist = rememberMe !== undefined ? Boolean(rememberMe) : (!existing || existing.rememberMe !== false);
      this._commitBilOrg(bilOrg, persist);

      const isPrimary = !existing || existing.mode === 'guest_demo' || existing.mode === 'bilorg';
      let hubProfile = existing && existing.profile ? existing.profile : null;

      if (isPrimary) {
        const gradeNum = Number(acc.gradeNum) || 9;
        const letter = String(acc.gradeLetter || 'A').trim();
        const displayName = acc.name || cleanLogin;
        hubProfile = {
          name: displayName,
          initials: computeInitials(displayName),
          gradeNum,
          gradeLetter: letter,
          gradeLabel: gradeNum + letter,
          track: KBIL.getBellTrack(gradeNum),
          schoolName: acc.schoolName || 'Қостанай БИЛ',
          olympiadSubject: acc.olympiadSubject || '',
        };
        const hubSession = {
          mode: 'bilorg',
          rememberMe: persist,
          syncedAt: new Date().toISOString(),
          profile: hubProfile,
        };
        this._commitSession(hubSession, persist);
      } else if (hubProfile && acc.olympiadSubject) {
        hubProfile = Object.assign({}, hubProfile, { olympiadSubject: acc.olympiadSubject });
      }

      if (KBIL.hubStore && resp.data.exams) {
        KBIL.hubStore.applyBilOrgExams(resp.data.exams, hubProfile, isPrimary);
      }

      if (KBIL.hydrateLiveCalendar && Array.isArray(resp.data.calendarEvents) && resp.data.calendarEvents.length) {
        KBIL.hydrateLiveCalendar(resp.data.calendarEvents);
      }

      return { ok: true, bilOrg, exams: resp.data.exams };
    },

    disconnectBilOrg() {
      this._commitBilOrg(null, false);
      if (KBIL.hubStore) {
        KBIL.hubStore.clearBilOrgExams();
      }
    },

    /* Full Sign Out — clears all tokens, sessions, and workspace cache */
    logout() {
      KBIL.storage.remove(SESSION_KEY);
      KBIL.storage.removeSession(SESSION_KEY);
      KBIL.storage.remove(BILORG_KEY);
      KBIL.storage.removeSession(BILORG_KEY);
      KBIL.storage.remove('kbil_pending_bundle');
      KBIL.storage.removeSession('kbil_pending_bundle');
      if (KBIL.hubStore) KBIL.hubStore.resetWorkspace();
      document.dispatchEvent(new CustomEvent('kbil:auth', { detail: { session: null } }));
      document.dispatchEvent(new CustomEvent('kbil:bilorg', { detail: { bilOrg: null } }));
    },
  };
})();
