/* ==========================================================================
   Kostanay BIL v2.1 — Core Config, Official BIL Emblems, 3-Position Theme,
   Exact Junior (7–8) & Senior (9–11) 45-Min Bell Schedules & Trilingual Helper
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});

  KBIL.CONFIG = {
    apiBase: '',
    workerUrl: '',
    defaultLang: 'ru',
    defaultThemeMode: 'system',
    phone: '+7 (7142) 55-04-11',
    email: 'kostanaybil@mail.kz',
    brandName: {
      kz: 'Қостанай БИЛ',
      ru: 'Қостанай БИЛ',
      en: 'Kostanay BIL',
    },
  };

  /* Safe HTML Escaping for all user/API-supplied strings */
  KBIL.esc = function (val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  /* Resolve either a plain string (live API) or a { kz, ru, en } object (demo/static) */
  KBIL.localize = function (val) {
    if (val == null) return '';
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    if (typeof val === 'object') {
      const lang = KBIL.i18n ? KBIL.i18n.getLang() : KBIL.CONFIG.defaultLang;
      return String(val[lang] || val.ru || val.en || val.kz || '');
    }
    return '';
  };

  /* Safe Storage Helpers */
  KBIL.storage = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (_e) {
        return fallback;
      }
    },
    set(key, val) {
      try {
        localStorage.setItem(key, JSON.stringify(val));
      } catch (_e) {
        /* ignore quota / privacy mode errors */
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch (_e) {
        /* ignore */
      }
    },
    getSession(key, fallback) {
      try {
        const raw = sessionStorage.getItem(key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (_e) {
        return fallback;
      }
    },
    setSession(key, val) {
      try {
        sessionStorage.setItem(key, JSON.stringify(val));
      } catch (_e) {
        /* ignore */
      }
    },
    removeSession(key) {
      try {
        sessionStorage.removeItem(key);
      } catch (_e) {
        /* ignore */
      }
    },
  };

  /* Official Light / Transparent Dark BIL Emblem Markup */
  KBIL.logoHtml = function (size) {
    const px = Number(size) || 34;
    return (
      '<span class="brand-logo-wrap" style="width:' + px + 'px;height:' + px + 'px">' +
      '<img class="brand-logo-light" src="assets/images/logo-light.png" alt="Қостанай БИЛ" width="' + px + '" height="' + px + '">' +
      '<img class="brand-logo-dark" src="assets/images/logo-dark.png" alt="Қостанай БИЛ" width="' + px + '" height="' + px + '">' +
      '</span>'
    );
  };

  /* ========================================================================
     3-Position Theme Controller: system (default) | light | dark
     ======================================================================== */
  const THEME_KEY = 'kbil_theme_mode';
  const mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  KBIL.theme = {
    getMode() {
      const saved = KBIL.storage.get(THEME_KEY, null);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
      try {
        const legacy = (localStorage.getItem('kbil_theme') || '').replace(/"/g, '');
        if (legacy === 'light' || legacy === 'dark') return legacy;
      } catch (_e) {
        /* ignore */
      }
      return 'system';
    },
    resolve(mode) {
      const m = mode || this.getMode();
      if (m === 'light' || m === 'dark') return m;
      return mql && mql.matches ? 'dark' : 'light';
    },
    apply(mode) {
      const effective = this.resolve(mode);
      document.documentElement.setAttribute('data-theme', effective);
      document.documentElement.setAttribute('data-theme-mode', mode || this.getMode());
      return effective;
    },
    set(mode) {
      const safe = mode === 'light' || mode === 'dark' ? mode : 'system';
      KBIL.storage.set(THEME_KEY, safe);
      const effective = this.apply(safe);
      document.dispatchEvent(new CustomEvent('kbil:theme', { detail: { mode: safe, effective } }));
      return effective;
    },
  };

  KBIL.theme.apply(KBIL.theme.getMode());

  if (mql && typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', function () {
      if (KBIL.theme.getMode() === 'system') {
        const effective = KBIL.theme.apply('system');
        document.dispatchEvent(new CustomEvent('kbil:theme', { detail: { mode: 'system', effective } }));
      }
    });
  }

  /* ========================================================================
     Official Kostanay BIL Bell Schedules (Single Source of Truth)
     Shared Kitap oqu (Reading): 10:05–10:30 (25 min)
     Junior (7–8): Lunch 12:00–12:50 (50 min) · 8 lessons until 16:15
     Senior (9–11): Lunch 13:00–13:50 (50 min) · 8 lessons until 16:15
     ======================================================================== */
  KBIL.BELLS_JUNIOR = [
    { n: 1, s: '08:30', e: '09:15' },
    { n: 2, s: '09:20', e: '10:05' },
    { n: 3, s: '10:35', e: '11:15' },
    { n: 4, s: '11:20', e: '12:00' },
    { n: 5, s: '12:55', e: '13:40' },
    { n: 6, s: '13:50', e: '14:35' },
    { n: 7, s: '14:40', e: '15:25' },
    { n: 8, s: '15:30', e: '16:15' },
  ];

  KBIL.BELLS_SENIOR = [
    { n: 1, s: '08:30', e: '09:15' },
    { n: 2, s: '09:20', e: '10:05' },
    { n: 3, s: '10:35', e: '11:20' },
    { n: 4, s: '11:25', e: '12:10' },
    { n: 5, s: '12:15', e: '13:00' },
    { n: 6, s: '13:50', e: '14:35' },
    { n: 7, s: '14:40', e: '15:25' },
    { n: 8, s: '15:30', e: '16:15' },
  ];

  KBIL.BELL_BREAKS = {
    junior: [
      { after: 2, s: '10:05', e: '10:30', type: 'big_break', mins: 25 },
      { after: 4, s: '12:00', e: '12:50', type: 'lunch', mins: 50 },
    ],
    senior: [
      { after: 2, s: '10:05', e: '10:30', type: 'big_break', mins: 25 },
      { after: 5, s: '13:00', e: '13:50', type: 'lunch', mins: 50 },
    ],
  };

  KBIL.getBellTrack = function (gradeNum) {
    const g = Number(gradeNum);
    if (g === 7 || g === 8) return 'junior';
    return 'senior';
  };

  KBIL.getBells = function (track) {
    return track === 'junior' ? KBIL.BELLS_JUNIOR : KBIL.BELLS_SENIOR;
  };

  KBIL.timeToMin = function (hhmm) {
    const parts = String(hhmm || '00:00').split(':');
    return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  };

  KBIL.formatClock = function (date) {
    const d = date || new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  /* Compute live lesson / break / lunch status for today */
  KBIL.getLiveLessonStatus = function (dayLessons, track) {
    const now = new Date();
    const dow = now.getDay();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const bells = KBIL.getBells(track || 'senior');
    const breaks = KBIL.BELL_BREAKS[track === 'junior' ? 'junior' : 'senior'];
    const lessons = Array.isArray(dayLessons) ? dayLessons : [];

    if (dow === 0) {
      return {
        state: 'weekend',
        clock: KBIL.formatClock(now),
        curMin,
        progressPct: 0,
        leftMin: 0,
        lesson: null,
        nextLesson: null,
      };
    }

    const slots = lessons.length
      ? lessons.map(function (item, idx) {
          const fallbackBell = bells[(item.num || idx + 1) - 1] || bells[idx] || { n: idx + 1, s: '08:30', e: '09:15' };
          const st = item.st || fallbackBell.s;
          const en = item.en || fallbackBell.e;
          return {
            num: item.num || fallbackBell.n,
            st,
            en,
            sMin: KBIL.timeToMin(st),
            eMin: KBIL.timeToMin(en),
            nm: KBIL.localize(item.nm),
            rm: KBIL.localize(item.rm || ''),
            teacher: KBIL.localize(item.teacher || ''),
          };
        })
      : bells.map(function (b) {
          return {
            num: b.n,
            st: b.s,
            en: b.e,
            sMin: KBIL.timeToMin(b.s),
            eMin: KBIL.timeToMin(b.e),
            nm: '',
            rm: '',
            teacher: '',
          };
        });

    slots.sort(function (a, b) {
      return a.sMin - b.sMin;
    });

    for (let i = 0; i < slots.length; i++) {
      const sl = slots[i];
      if (curMin >= sl.sMin && curMin < sl.eMin) {
        const dur = Math.max(1, sl.eMin - sl.sMin);
        const pct = Math.min(100, Math.max(0, Math.round(((curMin - sl.sMin) / dur) * 100)));
        return {
          state: 'lesson',
          clock: KBIL.formatClock(now),
          curMin,
          progressPct: pct,
          leftMin: sl.eMin - curMin,
          lesson: sl,
          nextLesson: slots[i + 1] || null,
        };
      }
    }

    for (let j = 0; j < breaks.length; j++) {
      const br = breaks[j];
      const bs = KBIL.timeToMin(br.s);
      const be = KBIL.timeToMin(br.e);
      if (curMin >= bs && curMin < be) {
        const nextSl = slots.find(function (x) {
          return x.sMin >= be;
        }) || null;
        return {
          state: br.type,
          clock: KBIL.formatClock(now),
          curMin,
          progressPct: Math.round(((curMin - bs) / Math.max(1, be - bs)) * 100),
          leftMin: be - curMin,
          breakRange: br.s + '–' + br.e,
          lesson: null,
          nextLesson: nextSl,
        };
      }
    }

    if (slots.length && curMin < slots[0].sMin) {
      return {
        state: 'before',
        clock: KBIL.formatClock(now),
        curMin,
        progressPct: 0,
        leftMin: slots[0].sMin - curMin,
        lesson: null,
        nextLesson: slots[0],
      };
    }

    const upcoming = slots.find(function (x) {
      return x.sMin > curMin;
    });
    if (upcoming) {
      return {
        state: 'break',
        clock: KBIL.formatClock(now),
        curMin,
        progressPct: 50,
        leftMin: upcoming.sMin - curMin,
        lesson: null,
        nextLesson: upcoming,
      };
    }

    return {
      state: 'after',
      clock: KBIL.formatClock(now),
      curMin,
      progressPct: 100,
      leftMin: 0,
      lesson: null,
      nextLesson: null,
    };
  };

  /* Reusable Signature Element: Live Horizontal Bell Timeline Ribbon */
  KBIL.renderBellRibbon = function (track, titleOverride) {
    const safeTrack = track === 'junior' ? 'junior' : 'senior';
    const bells = KBIL.getBells(safeTrack);
    const breaks = KBIL.BELL_BREAKS[safeTrack];
    const live = KBIL.getLiveLessonStatus([], safeTrack);
    const curMin = live.curMin;

    let statusText = '';
    if (live.state === 'lesson' && live.lesson) {
      statusText = live.lesson.num + ' ' + KBIL.t('bell_lesson_unit') + ' · ' + live.lesson.st + '–' + live.lesson.en + ' (' + live.leftMin + ' ' + KBIL.t('home_left_min') + ')';
    } else if (live.state === 'big_break') {
      statusText = KBIL.t('state_big_break') + ' · ' + live.breakRange;
    } else if (live.state === 'lunch') {
      statusText = KBIL.t('state_lunch') + ' · ' + live.breakRange;
    } else if (live.state === 'break' && live.nextLesson) {
      statusText = KBIL.t('state_break') + ' · ' + KBIL.t('home_next_lesson') + ' ' + live.nextLesson.st;
    } else if (live.state === 'before' && live.nextLesson) {
      statusText = KBIL.t('state_before') + ' · 08:30';
    } else if (live.state === 'weekend') {
      statusText = KBIL.t('state_weekend');
    } else {
      statusText = KBIL.t('state_after');
    }

    const segments = [];
    bells.forEach(function (b) {
      const sMin = KBIL.timeToMin(b.s);
      const eMin = KBIL.timeToMin(b.e);
      const isAct = live.state !== 'weekend' && curMin >= sMin && curMin < eMin;
      const isPass = live.state !== 'weekend' && curMin >= eMin;
      const pct = isAct ? Math.round(((curMin - sMin) / Math.max(1, eMin - sMin)) * 100) : 0;
      segments.push(
        '<div class="bell-seg' + (isAct ? ' is-active' : '') + (isPass ? ' is-passed' : '') + '" title="' + KBIL.esc(b.n + ' ' + KBIL.t('bell_lesson_unit') + ' · ' + b.s + '–' + b.e) + '">' +
          (isAct ? '<div class="bell-seg-fill" style="width:' + pct + '%"></div>' : '') +
          '<span class="bell-seg-num">' + b.n + '</span>' +
          '<span class="bell-seg-time">' + b.s + '</span>' +
        '</div>'
      );

      const br = breaks.find(function (x) { return x.after === b.n; });
      if (br) {
        const bs = KBIL.timeToMin(br.s);
        const be = KBIL.timeToMin(br.e);
        const brAct = live.state !== 'weekend' && curMin >= bs && curMin < be;
        const brPass = live.state !== 'weekend' && curMin >= be;
        const brPct = brAct ? Math.round(((curMin - bs) / Math.max(1, be - bs)) * 100) : 0;
        const brLabel = br.type === 'lunch' ? KBIL.t('ribbon_lunch_short') : KBIL.t('ribbon_break_short');
        segments.push(
          '<div class="bell-seg ' + (br.type === 'lunch' ? 'is-lunch' : 'is-break') + (brAct ? ' is-active' : '') + (brPass ? ' is-passed' : '') + '" title="' + KBIL.esc(brLabel + ' · ' + br.s + '–' + br.e) + '">' +
            (brAct ? '<div class="bell-seg-fill" style="width:' + brPct + '%"></div>' : '') +
            '<span class="bell-seg-num">' + KBIL.esc(brLabel) + '</span>' +
            '<span class="bell-seg-time">' + br.s + '</span>' +
          '</div>'
        );
      }
    });

    return (
      '<div class="bell-ribbon">' +
        '<div class="bell-ribbon-top">' +
          '<div class="bell-ribbon-status">' +
            '<span class="meta-line">' +
              '<span>' + KBIL.esc(titleOverride || KBIL.t('ribbon_kicker')) + '</span>' +
              '<span class="meta-sep">·</span>' +
              '<span class="mono">' + KBIL.esc(live.clock) + '</span>' +
            '</span>' +
            '<strong>' + KBIL.esc(statusText) + '</strong>' +
          '</div>' +
          '<div class="seg-group" role="group">' +
            '<button type="button" class="seg-btn' + (safeTrack === 'junior' ? ' active' : '') + '" data-ribbon-track="junior">' + KBIL.esc(KBIL.t('sched_junior')) + '</button>' +
            '<button type="button" class="seg-btn' + (safeTrack === 'senior' ? ' active' : '') + '" data-ribbon-track="senior">' + KBIL.esc(KBIL.t('sched_senior')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="bell-ribbon-track">' + segments.join('') + '</div>' +
      '</div>'
    );
  };

  /* API Helper with optional Worker / Kazakhstan Proxy base URL + hard timeout safeguard */
  KBIL.apiFetch = async function (path, options) {
    const base = (KBIL.CONFIG.workerUrl || KBIL.CONFIG.apiBase || '').replace(/\/+$/, '');
    const url = base + path;
    const opts = Object.assign({}, options || {});
    const timeoutMs = Number(opts.timeout) || 16000;
    delete opts.timeout;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timedOut = false;
    let timer = null;
    if (controller && !opts.signal) {
      opts.signal = controller.signal;
      timer = setTimeout(function () {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
    }

    try {
      const res = await fetch(url, opts);
      let data = null;
      try {
        data = await res.json();
      } catch (_e) {
        data = { ok: false, code: 'UPSTREAM_UNAVAILABLE', error: 'Invalid server response.' };
      }
      return { status: res.status, ok: res.ok, data };
    } catch (err) {
      return {
        status: timedOut ? 504 : 0,
        ok: false,
        data: {
          ok: false,
          code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE',
          retryable: true,
          error: timedOut ? 'Request timed out.' : String((err && err.message) || 'Network error.'),
        },
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  /* Iframe-safe clipboard copy helper (Clipboard API -> execCommand fallback) */
  KBIL.copyText = async function (text) {
    const val = String(text || '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(val);
        return true;
      } catch (_e) {
        /* Fallback for cross-origin iframe Permissions-Policy */
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_e) {
      return false;
    }
  };
})();
