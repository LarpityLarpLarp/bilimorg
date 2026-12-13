/* ==========================================================================
   Kostanay BIL v2.1 — Standalone Student Hub App Controller (hub.html)
   - Dedicated app chrome with prominent ← Back to Main Site link
   - 100% KZ / RU / EN localized UI & demo workspace data via KBIL.localize()
   - Zero nested <button> tags in grade cards (.fo-cubes-row sibling)
   - Jitter-free #grades-search (updates only #grades-grid-mount)
   - Clean empty Q3/Q4 calculator behavior (starts cleanly without fabricating 80%)
   - Exact BilimClass login error handling (never flips to token on wrong password)
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});

  const SECTIONS = [
    { id: 'today', icon: 'today', navKey: 'hub_nav_today', botKey: 'hub_bot_today' },
    { id: 'schedule', icon: 'clock', navKey: 'hub_nav_schedule', botKey: 'hub_bot_schedule' },
    { id: 'grades', icon: 'grades', navKey: 'hub_nav_grades', botKey: 'hub_bot_grades' },
    { id: 'tasks', icon: 'clipboard', navKey: 'hub_nav_tasks', botKey: 'hub_bot_tasks' },
    { id: 'exams', icon: 'award', navKey: 'hub_nav_exams', botKey: 'hub_bot_exams' },
  ];

  function getCurrentDow() {
    return new Date().getDay();
  }

  const initialDow = getCurrentDow();
  let activeSection = resolveHashSection();
  let activeDay = initialDow >= 1 && initialDow <= 6 ? String(initialDow) : '1';
  let openGradeId = null;
  let gradeSearch = '';
  let gradeSims = {};
  let hwFilter = 'all';
  let showAddLesson = false;
  let showAddSubject = false;
  let editingAttendance = false;
  let syncingBilim = false;
  let bilOrgError = '';
  let bilOrgLoading = false;

  function resolveHashSection() {
    const h = String(window.location.hash || '').replace('#', '').toLowerCase();
    return SECTIONS.some(function (s) { return s.id === h; }) ? h : 'today';
  }

  function setSection(secId) {
    if (!SECTIONS.some(function (s) { return s.id === secId; })) return;
    activeSection = secId;
    try {
      window.history.replaceState(null, '', '#' + secId);
    } catch (_e) {
      /* ignore */
    }
    renderChrome();
    renderMain(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function formatStatusTitle(st) {
    if (st.state === 'lesson') {
      const nm = st.lesson ? KBIL.localize(st.lesson.nm) : '';
      return nm || ('#' + (st.lesson ? st.lesson.num : 1));
    }
    if (st.state === 'big_break') return KBIL.t('state_big_break');
    if (st.state === 'lunch') return KBIL.t('state_lunch');
    if (st.state === 'break') return KBIL.t('state_break');
    if (st.state === 'before') return KBIL.t('state_before');
    if (st.state === 'after') return KBIL.t('state_after');
    return KBIL.t('state_weekend');
  }

  function getFoCubeClass(val) {
    const n = Number(val) || 0;
    if (n >= 8) return 'fo-high';
    if (n >= 5) return 'fo-mid';
    return 'fo-low';
  }

  /* Resolve lesson bell time dynamically from track when not pinned (e.g. demo or added lessons) */
  function resolveLessonTime(les, idx, ws, dayKey) {
    if (dayKey === '6' && les.st && les.en) {
      return { st: les.st, en: les.en };
    }
    const bells = KBIL.getBells(ws.track);
    const slotNum = Number(les.num) || (idx + 1);
    const bell = bells[slotNum - 1] || (KBIL.BELLS_SENIOR && KBIL.BELLS_SENIOR[slotNum - 1]) || bells[bells.length - 1] || { s: '08:30', e: '09:15' };
    if (ws.source === 'guest_demo' || !les.st || !les.en) {
      return { st: bell.s, en: bell.e };
    }
    return { st: les.st, en: les.en };
  }

  /* ========================================================================
     Sidebar & Mobile Top / Bottom Bars (Standalone App Chrome)
     ======================================================================== */
  function renderChrome() {
    const sb = document.getElementById('hub-sidebar');
    const mobTop = document.getElementById('hub-mobile-top');
    const botBar = document.getElementById('hub-bottom-bar');

    const session = KBIL.auth.getSession();
    const ws = KBIL.hubStore.getWorkspace();
    const lang = KBIL.i18n.getLang();
    const openHwCount = (ws.hw || []).filter(function (x) { return !x.done; }).length;
    const currentSec = SECTIONS.find(function (s) { return s.id === activeSection; }) || SECTIONS[0];

    let modeBadge = '';
    if (session) {
      if (session.mode === 'guest_demo') modeBadge = KBIL.t('hub_mode_demo');
      else if (session.mode === 'bilorg') modeBadge = KBIL.t('hub_mode_bilorg');
      else modeBadge = KBIL.t('hub_mode_live');
    }

    if (sb) {
      sb.innerHTML =
        '<a class="hub-sb-back" href="index.html">' +
          KBIL.icon('arrowLeft') + ' <span>' + KBIL.esc(KBIL.t('hub_back_site')) + '</span>' +
        '</a>' +
        '<div class="hub-sb-brand">' +
          KBIL.logoHtml(36) +
          '<div class="hub-sb-brand-text">' +
            '<strong>' + KBIL.esc(KBIL.t('hub_title')) + '</strong>' +
            '<span>' + KBIL.esc(KBIL.CONFIG.brandName[lang] || 'Қостанай БИЛ') + '</span>' +
          '</div>' +
        '</div>' +
        (session
          ? '<div class="hub-sb-profile">' +
              '<span class="avatar-circle">' + KBIL.esc(session.profile.initials) + '</span>' +
              '<div class="hub-sb-profile-info">' +
                '<strong>' + KBIL.esc(KBIL.localize(session.profile.name)) + '</strong>' +
                '<span>' + KBIL.esc(session.profile.gradeLabel + ' · ' + modeBadge) + '</span>' +
              '</div>' +
            '</div>'
          : '') +
        '<nav class="hub-sb-nav">' +
          SECTIONS.map(function (s) {
            const countHtml = s.id === 'tasks' && openHwCount
              ? '<span class="nav-count">' + openHwCount + '</span>'
              : '';
            return (
              '<button type="button" class="hub-nav-item' + (activeSection === s.id ? ' active' : '') + '" data-hub-sec="' + s.id + '">' +
                KBIL.icon(s.icon) +
                '<span>' + KBIL.esc(KBIL.t(s.navKey)) + '</span>' +
                countHtml +
              '</button>'
            );
          }).join('') +
        '</nav>' +
        '<div class="hub-sb-footer">' +
          '<div class="hub-sb-controls">' +
            KBIL.renderThemeSwitcher(true) +
            KBIL.renderLangSwitcher() +
          '</div>' +
          (session && session.mode === 'bilimclass' && session.accessToken && session.accessToken !== 'snapshot_imported'
            ? '<button type="button" class="btn btn-secondary btn-sm" id="sb-sync-btn" ' + (syncingBilim ? 'disabled' : '') + '>' +
                KBIL.icon('refresh') + ' ' + KBIL.esc(syncingBilim ? KBIL.t('hub_syncing') : KBIL.t('hub_sync')) +
              '</button>'
            : '<button type="button" class="btn btn-secondary btn-sm" id="sb-login-btn">' +
                KBIL.icon(session ? 'refresh' : 'logIn') + ' ' + KBIL.esc(session ? KBIL.t('hub_connect_bilim_btn') : KBIL.t('nav_login')) +
              '</button>') +
          (session
            ? '<div class="hub-sb-links">' +
                '<button type="button" class="btn btn-ghost btn-sm" id="sb-logout-btn" style="width:100%;justify-content:flex-start;padding:0 10px">' +
                  KBIL.icon('logOut') + ' ' + KBIL.esc(KBIL.t('nav_logout')) +
                '</button>' +
              '</div>'
            : '') +
        '</div>';
    }

    if (mobTop) {
      const nextTheme = KBIL.theme.getMode() === 'system' ? 'light' : (KBIL.theme.getMode() === 'light' ? 'dark' : 'system');
      const themeIcon = KBIL.theme.getMode() === 'system' ? 'monitor' : (KBIL.theme.getMode() === 'light' ? 'sun' : 'moon');
      const nextLang = lang === 'ru' ? 'kz' : (lang === 'kz' ? 'en' : 'ru');
      mobTop.innerHTML =
        '<div style="display:flex;align-items:center;gap:9px;min-width:0">' +
          '<a class="icon-btn" href="index.html" aria-label="' + KBIL.esc(KBIL.t('hub_back_site')) + '" title="' + KBIL.esc(KBIL.t('hub_back_site')) + '">' +
            KBIL.icon('arrowLeft') +
          '</a>' +
          KBIL.logoHtml(28) +
          '<strong style="font-family:var(--font-display);font-size:.95rem;color:var(--ink-strong);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
            KBIL.esc(KBIL.t(currentSec.navKey)) +
          '</strong>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px">' +
          '<button type="button" class="icon-btn" id="mob-theme-btn" data-theme-set="' + nextTheme + '" aria-label="Theme">' + KBIL.icon(themeIcon) + '</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-lang-set="' + nextLang + '" style="min-height:36px;padding:0 9px">' + lang.toUpperCase() + '</button>' +
          (session
            ? '<button type="button" class="icon-btn" id="mob-logout-btn" aria-label="' + KBIL.esc(KBIL.t('nav_logout')) + '">' + KBIL.icon('logOut') + '</button>'
            : '<button type="button" class="btn btn-primary btn-sm" id="mob-login-btn" style="min-height:36px">' + KBIL.esc(KBIL.t('nav_login')) + '</button>') +
        '</div>';
    }

    if (botBar) {
      botBar.innerHTML =
        '<div class="hub-bottom-grid">' +
          SECTIONS.map(function (s) {
            return (
              '<button type="button" class="hub-bot-btn' + (activeSection === s.id ? ' active' : '') + '" data-hub-sec="' + s.id + '">' +
                KBIL.icon(s.icon) +
                '<span>' + KBIL.esc(KBIL.t(s.botKey)) + '</span>' +
              '</button>'
            );
          }).join('') +
        '</div>';
    }

    document.querySelectorAll('[data-hub-sec]').forEach(function (btn) {
      btn.onclick = function () {
        setSection(btn.getAttribute('data-hub-sec'));
      };
    });

    const sbLogin = document.getElementById('sb-login-btn');
    if (sbLogin) sbLogin.onclick = function () { KBIL.openAuthModal('bilim'); };
    const mobLogin = document.getElementById('mob-login-btn');
    if (mobLogin) mobLogin.onclick = function () { KBIL.openAuthModal('bilim'); };

    const sbLogout = document.getElementById('sb-logout-btn');
    if (sbLogout) sbLogout.onclick = handleLogout;
    const mobLogout = document.getElementById('mob-logout-btn');
    if (mobLogout) mobLogout.onclick = handleLogout;

    const sbSync = document.getElementById('sb-sync-btn');
    if (sbSync) sbSync.onclick = handleSync;
  }

  /* In-place theme sync prevents sidebar/header flash when switching themes */
  function syncHubThemeInPlace() {
    const mode = KBIL.theme.getMode();
    document.querySelectorAll('.seg-group [data-theme-set]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-theme-set') === mode);
    });
    const mobBtn = document.getElementById('mob-theme-btn');
    if (mobBtn) {
      const nextTheme = mode === 'system' ? 'light' : (mode === 'light' ? 'dark' : 'system');
      const themeIcon = mode === 'system' ? 'monitor' : (mode === 'light' ? 'sun' : 'moon');
      mobBtn.setAttribute('data-theme-set', nextTheme);
      mobBtn.innerHTML = KBIL.icon(themeIcon);
    }
  }

  /* Update sidebar open-HW counter in-place without rebuilding sidebar */
  function syncSidebarHwCount() {
    const ws = KBIL.hubStore.getWorkspace();
    const openHwCount = (ws.hw || []).filter(function (x) { return !x.done; }).length;
    const tasksBtn = document.querySelector('#hub-sidebar [data-hub-sec="tasks"]');
    if (!tasksBtn) return;
    let badge = tasksBtn.querySelector('.nav-count');
    if (openHwCount > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'nav-count';
        tasksBtn.appendChild(badge);
      }
      badge.textContent = String(openHwCount);
    } else if (badge) {
      badge.remove();
    }
  }

  function resetTransientState() {
    openGradeId = null;
    gradeSearch = '';
    gradeSims = {};
    hwFilter = 'all';
    showAddLesson = false;
    showAddSubject = false;
    editingAttendance = false;
    bilOrgError = '';
    syncedQuarters = {};
  }

  let syncedQuarters = {};

  function handleLogout() {
    resetTransientState();
    KBIL.auth.logout();
    KBIL.toast(KBIL.t('auth_logged_out'));
  }

  async function handleSync() {
    if (syncingBilim) return;
    syncingBilim = true;
    renderChrome();
    const ws = KBIL.hubStore.getWorkspace();
    const res = await KBIL.auth.syncBilimClass(ws.activeQuarter);
    syncingBilim = false;
    if (res.ok) {
      syncedQuarters[String(ws.activeQuarter)] = true;
      KBIL.toast(KBIL.t('auth_welcome_live'));
    } else {
      KBIL.toast(res.error || KBIL.t('auth_err_network'));
    }
    renderAll(false);
  }

  /* ========================================================================
     Auth Gate (Official Portal Auth Panel: BilimClass | bil.org.kz)
     ======================================================================== */
  function renderAuthGate(shouldAnimate) {
    return (
      '<div' + (shouldAnimate ? ' class="fade-in"' : '') + ' style="max-width:540px;margin:20px auto 0">' +
        '<div style="display:flex;align-items:center;gap:14px;margin-bottom:20px">' +
          KBIL.logoHtml(48) +
          '<div>' +
            '<h1 style="font-size:1.55rem">' + KBIL.esc(KBIL.t('home_auth_title')) + '</h1>' +
            '<p class="muted" style="font-size:.88rem;margin-top:2px">' + KBIL.esc(KBIL.t('home_auth_sub')) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="panel" id="hub-gate-panel-mount"></div>' +
      '</div>'
    );
  }

  function bindAuthGate() {
    const mount = document.getElementById('hub-gate-panel-mount');
    if (mount && KBIL.mountAuthPanel) {
      KBIL.mountAuthPanel(mount, {
        idPrefix: 'hg',
        initialTab: 'bilim',
        compact: false,
      });
    }
  }

  /* ========================================================================
     SECTION 1: TODAY
     ======================================================================== */
  function renderToday(ws, session, shouldAnimate) {
    const dowNow = getCurrentDow();
    const dayKey = dowNow >= 1 && dowNow <= 6 ? String(dowNow) : '1';
    const rawLessons = (ws.tt && ws.tt[dayKey]) || [];
    const todayLessons = rawLessons.map(function (les, idx) {
      const t = resolveLessonTime(les, idx, ws, dayKey);
      return Object.assign({}, les, { st: t.st, en: t.en });
    });

    const live = KBIL.getLiveLessonStatus(todayLessons, ws.track);
    const gpaObj = KBIL.hubStore.calcOverallGpa(ws, ws.activeQuarter);
    const att = ws.attendance || { pct: 100, totalMiss: 0 };
    const openHw = (ws.hw || []).filter(function (x) { return !x.done; });
    const urgentSorted = openHw.slice().sort(function (a, b) {
      const order = { high: 0, mid: 1, low: 2 };
      return (order[a.urgency] || 1) - (order[b.urgency] || 1);
    }).slice(0, 4);

    let subDetail = '';
    if (live.state === 'lesson' && live.lesson) {
      subDetail = live.lesson.st + '–' + live.lesson.en +
        (live.lesson.rm ? ' · ' + KBIL.t('sched_room') + ' ' + live.lesson.rm : '') +
        ' · ' + live.leftMin + ' ' + KBIL.t('home_left_min');
    } else if (live.nextLesson) {
      subDetail = KBIL.t('home_next_lesson') + ': ' + (KBIL.localize(live.nextLesson.nm) || ('#' + live.nextLesson.num)) + ' (' + live.nextLesson.st + ')';
    } else {
      subDetail = ws.track === 'junior' ? 'Junior · 08:30–16:15' : 'Senior · 08:30–16:15';
    }

    const upcomingList = todayLessons.slice(0, 5);
    const bilOrg = KBIL.auth.getBilOrgSession();
    const hasBilim = session.mode === 'bilimclass' || Boolean(session.bilimSynced);
    const hasBilOrg = Boolean(bilOrg && bilOrg.connected);

    const connectBannerHtml = (!hasBilim || !hasBilOrg)
      ? '<div class="connect-prompt">' +
          '<div style="min-width:0;flex:1">' +
            '<strong style="display:block;font-size:.94rem;color:var(--ink-strong)">' + KBIL.esc(KBIL.t('hub_connect_title')) + '</strong>' +
            '<p class="muted" style="font-size:.82rem;margin-top:3px">' + KBIL.esc(KBIL.t('hub_connect_desc')) + '</p>' +
          '</div>' +
          '<div class="connect-prompt-actions">' +
            (hasBilOrg
              ? '<span style="font-size:.8rem;font-weight:600;color:var(--ok-ink);display:inline-flex;align-items:center;gap:5px">' + KBIL.icon('check') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilorg_ok')) + '</span>'
              : '<button type="button" class="btn btn-primary btn-sm" data-open-auth="bilorg">' + KBIL.icon('award') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilorg_btn')) + '</button>') +
            (hasBilim
              ? '<span style="font-size:.8rem;font-weight:600;color:var(--ok-ink);display:inline-flex;align-items:center;gap:5px">' + KBIL.icon('check') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilim_ok')) + '</span>'
              : '<button type="button" class="btn btn-secondary btn-sm" data-open-auth="bilim">' + KBIL.icon('refresh') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilim_btn')) + '</button>') +
          '</div>' +
        '</div>'
      : '';

    const wrapCls = shouldAnimate ? ' class="fade-in"' : '';
    const st1 = shouldAnimate ? ' stagger-1' : '';
    const st2 = shouldAnimate ? ' stagger-2' : '';
    const st3 = shouldAnimate ? ' stagger-3' : '';
    const st4 = shouldAnimate ? ' stagger-4' : '';

    return (
      '<div' + wrapCls + '>' +
        '<div class="hub-page-header">' +
          '<div>' +
            '<h1>' + KBIL.esc(KBIL.t('hub_nav_today')) + '</h1>' +
            '<p class="muted" style="font-size:.88rem;margin-top:4px">' + KBIL.esc(KBIL.t('today_sub')) + '</p>' +
          '</div>' +
          '<div class="meta-line mono">' +
            '<span>' + KBIL.esc(session.profile.gradeLabel) + '</span>' +
            '<span class="meta-sep">·</span>' +
            '<span>' + KBIL.esc(ws.track === 'junior' ? 'Junior' : 'Senior') + '</span>' +
            '<span class="meta-sep">·</span>' +
            '<span>' + KBIL.esc(live.clock) + '</span>' +
          '</div>' +
        '</div>' +

        connectBannerHtml +

        '<div class="today-grid">' +
          '<div class="panel' + st1 + '">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<span class="muted" style="font-size:.78rem;font-weight:600">' + KBIL.esc(KBIL.t('today_now_card')) + '</span>' +
              '<span class="mono muted" style="font-size:.78rem">' + KBIL.esc(live.clock) + '</span>' +
            '</div>' +
            '<h2 style="margin-top:10px;font-size:1.5rem">' + KBIL.esc(formatStatusTitle(live)) + '</h2>' +
            '<p class="muted" style="font-size:.88rem;margin-top:4px">' + KBIL.esc(subDetail) + '</p>' +
            '<div class="progress-track" style="margin-top:18px"><div class="progress-fill" style="width:' + live.progressPct + '%"></div></div>' +
          '</div>' +

          '<div class="panel' + st2 + '" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px">' +
            '<div>' +
              '<span class="muted" style="font-size:.78rem;font-weight:600">' + KBIL.esc(KBIL.t('today_gpa_lbl')) + '</span>' +
              '<div class="kpi-big" style="margin-top:6px">' + KBIL.esc(gpaObj.gpa) + '</div>' +
              '<span class="muted mono" style="font-size:.78rem">' + KBIL.esc(gpaObj.avgPct ? (gpaObj.avgPct + '% · ' + ws.activeQuarter + ' ' + KBIL.t('grades_q_short')) : '—') + '</span>' +
            '</div>' +
            '<div style="display:flex;gap:18px;padding-top:12px;border-top:1px solid var(--border)">' +
              '<div><div class="mono" style="font-weight:700;color:var(--ink-strong)">' + KBIL.esc(att.pct !== null && att.pct !== undefined ? (att.pct + '%') : '—') + '</div><div class="muted" style="font-size:.74rem">' + KBIL.esc(KBIL.t('today_att_lbl')) + '</div></div>' +
              '<div><div class="mono" style="font-weight:700;color:var(--ink-strong)">' + openHw.length + '</div><div class="muted" style="font-size:.74rem">' + KBIL.esc(KBIL.t('today_hw_open')) + '</div></div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div style="margin-bottom:16px">' +
          KBIL.renderBellRibbon(ws.track) +
        '</div>' +

        '<div class="today-subgrid">' +
          '<div class="panel' + st3 + '">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<h3 style="font-size:1rem">' + KBIL.esc(KBIL.t('today_upcoming')) + '</h3>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-hub-jump="schedule">' + KBIL.esc(KBIL.t('today_view_all')) + '</button>' +
            '</div>' +
            (upcomingList.length
              ? '<div class="mini-list">' +
                  upcomingList.map(function (les) {
                    const isNow = live.state === 'lesson' && live.lesson && live.lesson.num === les.num;
                    const nm = KBIL.localize(les.nm);
                    const rm = KBIL.localize(les.rm);
                    const tc = KBIL.localize(les.teacher);
                    return (
                      '<div class="mini-row"' + (isNow ? ' style="border-color:var(--brand);background:var(--brand-soft)"' : '') + '>' +
                        '<div style="min-width:0">' +
                          '<strong style="font-size:.86rem;color:var(--ink-strong);display:block">' + KBIL.esc(nm) + '</strong>' +
                          '<span class="muted" style="font-size:.76rem">' + KBIL.esc((rm ? KBIL.t('sched_room') + ' ' + rm + (tc ? ' · ' : '') : '') + tc) + '</span>' +
                        '</div>' +
                        '<span class="mono muted" style="font-size:.78rem;white-space:nowrap">' + KBIL.esc(les.st + '–' + les.en) + '</span>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>'
              : '<p class="muted" style="font-size:.86rem;margin-top:12px">' + KBIL.esc(KBIL.t('today_no_lessons')) + '</p>') +
          '</div>' +

          '<div class="panel' + st4 + '">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<h3 style="font-size:1rem">' + KBIL.esc(KBIL.t('today_urgent_hw')) + '</h3>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-hub-jump="tasks">' + KBIL.esc(KBIL.t('today_view_all')) + '</button>' +
            '</div>' +
            (urgentSorted.length
              ? '<div class="mini-list">' +
                  urgentSorted.map(function (item) {
                    const urgCls = item.urgency === 'high' ? 'hw-urg-high' : (item.urgency === 'mid' ? 'hw-urg-mid' : 'hw-urg-low');
                    const urgLbl = KBIL.t('hw_urg_' + item.urgency);
                    return (
                      '<div class="mini-row">' +
                        '<div style="display:flex;align-items:flex-start;gap:10px;min-width:0;flex:1">' +
                          '<button type="button" class="hw-check" data-hw-toggle="' + KBIL.esc(item.id) + '" aria-label="Toggle"></button>' +
                          '<div style="min-width:0">' +
                            '<strong style="font-size:.84rem;color:var(--ink-strong);display:block">' + KBIL.esc(KBIL.localize(item.subject)) + '</strong>' +
                            '<span class="muted" style="font-size:.8rem">' + KBIL.esc(KBIL.localize(item.text)) + '</span>' +
                          '</div>' +
                        '</div>' +
                        '<span class="' + urgCls + '" style="font-size:.74rem;white-space:nowrap">' + KBIL.esc(urgLbl) + '</span>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>'
              : '<p class="muted" style="font-size:.86rem;margin-top:12px">' + KBIL.esc(KBIL.t('today_no_hw')) + '</p>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     SECTION 2: SCHEDULE (JUNIOR 7–8 / SENIOR 9–11 EXACT 45-MIN BELLS)
     ======================================================================== */
  function renderSchedule(ws, shouldAnimate) {
    const bells = KBIL.getBells(ws.track);
    const breaks = KBIL.BELL_BREAKS[ws.track === 'junior' ? 'junior' : 'senior'];
    const dayLabels = KBIL.t('sched_days');
    const rawLessons = (ws.tt && ws.tt[activeDay]) || [];
    const resolvedLessons = rawLessons.map(function (les, idx) {
      const t = resolveLessonTime(les, idx, ws, activeDay);
      return Object.assign({}, les, { st: t.st, en: t.en });
    });
    const live = KBIL.getLiveLessonStatus(resolvedLessons, ws.track);
    const isToday = String(getCurrentDow()) === activeDay;

    let rowsHtml = '';
    if (resolvedLessons.length) {
      const shownBreaks = {};
      function renderBreakMarker(br) {
        const brLbl = br.type === 'big_break'
          ? KBIL.t('sched_big_break_lbl')
          : (ws.track === 'junior' ? KBIL.t('sched_lunch_j_lbl') : KBIL.t('sched_lunch_s_lbl'));
        return (
          '<div class="break-marker">' +
            '<span>' + KBIL.esc(brLbl) + '</span>' +
            '<span class="mono">' + KBIL.esc(br.s + ' – ' + br.e) + '</span>' +
          '</div>'
        );
      }

      resolvedLessons.forEach(function (les, idx) {
        const slotNum = Number(les.num) || (idx + 1);
        const nextLes = resolvedLessons[idx + 1];
        const nextSlot = nextLes ? (Number(nextLes.num) || (idx + 2)) : null;

        if (activeDay !== '6') {
          breaks.forEach(function (br) {
            if (!shownBreaks[br.type] && slotNum > br.after) {
              shownBreaks[br.type] = true;
              rowsHtml += renderBreakMarker(br);
            }
          });
        }

        const isNow = isToday && live.state === 'lesson' && live.lesson && live.lesson.num === les.num;
        const nm = KBIL.localize(les.nm);
        const rm = KBIL.localize(les.rm);
        const tc = KBIL.localize(les.teacher);

        rowsHtml +=
          '<div class="lesson-row' + (isNow ? ' is-now' : '') + '">' +
            '<div class="lesson-num">' + KBIL.esc(slotNum) + '</div>' +
            '<div class="lesson-time">' + KBIL.esc(les.st + ' – ' + les.en) + '</div>' +
            '<div style="min-width:0">' +
              '<strong style="display:block;font-size:.93rem;color:var(--ink-strong)">' + KBIL.esc(nm) + '</strong>' +
              '<div class="meta-line" style="margin-top:2px">' +
                (rm ? '<span>' + KBIL.esc(KBIL.t('sched_room') + ' ' + rm) + '</span>' : '') +
                (rm && tc ? '<span class="meta-sep">·</span>' : '') +
                (tc ? '<span>' + KBIL.esc(tc) + '</span>' : '') +
              '</div>' +
            '</div>' +
            '<button type="button" class="icon-btn" data-del-lesson="' + idx + '" aria-label="Delete">' + KBIL.icon('trash') + '</button>' +
          '</div>';

        if (activeDay !== '6') {
          breaks.forEach(function (br) {
            if (!shownBreaks[br.type] && slotNum === br.after && (nextSlot === null || nextSlot > br.after)) {
              shownBreaks[br.type] = true;
              rowsHtml += renderBreakMarker(br);
            }
          });
        }
      });
    } else {
      const noScheduleMsg = KBIL.t('sched_empty_day');
      rowsHtml =
        '<div class="panel-subtle" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
          '<span class="muted" style="font-size:.86rem">' + KBIL.esc(noScheduleMsg) + '</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-open-auth="bilim">' + KBIL.icon('refresh') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilim_btn')) + '</button>' +
        '</div>';
    }

    const lunchSummary = ws.track === 'junior' ? '12:00–12:50' : '13:00–13:50';

    return (
      '<div' + (shouldAnimate ? ' class="fade-in"' : '') + '>' +
        '<div class="hub-page-header">' +
          '<div>' +
            '<h1>' + KBIL.esc(KBIL.t('hub_nav_schedule')) + '</h1>' +
            '<p class="muted" style="font-size:.88rem;margin-top:4px">' + KBIL.esc(KBIL.t('sched_sub')) + '</p>' +
          '</div>' +
          '<div class="seg-group" role="group">' +
            '<button type="button" class="seg-btn' + (ws.track === 'junior' ? ' active' : '') + '" data-track-set="junior">' + KBIL.esc(KBIL.t('sched_junior')) + '</button>' +
            '<button type="button" class="seg-btn' + (ws.track === 'senior' ? ' active' : '') + '" data-track-set="senior">' + KBIL.esc(KBIL.t('sched_senior')) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="sched-toolbar">' +
          '<div class="day-tabs">' +
            ['1', '2', '3', '4', '5', '6'].map(function (dKey, i) {
              const cls = 'day-tab' + (activeDay === dKey ? ' active' : '') + (dKey === '6' ? ' sat-tab' : '');
              return '<button type="button" class="' + cls + '" data-day-set="' + dKey + '">' + KBIL.esc(dayLabels[i] || dKey) + '</button>';
            }).join('') +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="toggle-add-lesson">' +
            KBIL.icon('plus') + ' ' + KBIL.esc(KBIL.t('sched_add_btn')) +
          '</button>' +
        '</div>' +

        (activeDay === '6'
          ? '<div class="hub-notice-bar"><span>' + KBIL.esc(KBIL.t('sched_sat_note')) + '</span></div>'
          : '') +

        (showAddLesson
          ? '<form class="panel fade-in" id="add-lesson-form" style="margin-bottom:16px">' +
              '<div class="hw-form-grid">' +
                '<div class="field"><label>' + KBIL.esc(KBIL.t('sched_field_num')) + '</label><input class="input mono" id="al-num" type="number" min="1" max="' + bells.length + '" value="' + Math.min(bells.length, rawLessons.length + 1) + '" required></div>' +
                '<div class="field"><label>' + KBIL.esc(KBIL.t('sched_field_subject')) + '</label><input class="input" id="al-nm" type="text" placeholder="' + KBIL.esc(KBIL.t('sched_ph_subject')) + '" required></div>' +
                '<div class="field"><label>' + KBIL.esc(KBIL.t('sched_room')) + '</label><input class="input" id="al-rm" type="text" placeholder="307"></div>' +
                '<div class="field"><label>' + KBIL.esc(KBIL.t('sched_field_teacher')) + '</label><input class="input" id="al-tc" type="text" placeholder="' + KBIL.esc(KBIL.t('sched_ph_teacher')) + '"></div>' +
                '<button type="submit" class="btn btn-primary">' + KBIL.icon('plus') + '</button>' +
              '</div>' +
            '</form>'
          : '') +

        '<div class="lesson-list">' + rowsHtml + '</div>' +

        '<div class="panel" style="margin-top:20px">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
            '<h3 style="font-size:.96rem">' + KBIL.esc(KBIL.t('sched_bells_ref')) + ' · ' + KBIL.esc(ws.track === 'junior' ? KBIL.t('sched_junior') : KBIL.t('sched_senior')) + '</h3>' +
            '<span class="meta-line mono">10:05–10:30 · ' + KBIL.esc(lunchSummary) + '</span>' +
          '</div>' +
          '<div class="bells-grid">' +
            bells.map(function (b) {
              return (
                '<div class="bell-cell">' +
                  '<span class="muted" style="font-size:.72rem">' + KBIL.esc(b.n + ' ' + KBIL.t('bell_lesson_unit')) + '</span>' +
                  '<strong class="mono" style="font-size:.86rem;color:var(--ink-strong)">' + b.s + ' – ' + b.e + '</strong>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     SECTION 3: GRADES + FO CUBES (NO NESTED BUTTONS) + JITTER-FREE SEARCH
     ======================================================================== */
  function renderGradesCardsHtml(ws) {
    const qKey = String(ws.activeQuarter || '2');
    const filterTerm = gradeSearch.trim().toLowerCase();

    const filtered = (ws.subjects || []).filter(function (s) {
      if (!filterTerm) return true;
      const locName = KBIL.localize(s.name).toLowerCase();
      return locName.includes(filterTerm);
    });

    if (!(ws.subjects && ws.subjects.length)) {
      return (
        '<div class="panel-subtle" style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
          '<span class="muted" style="font-size:.88rem">' + KBIL.esc(KBIL.t('grades_connect_bilim_empty')) + '</span>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-open-auth="bilim">' + KBIL.icon('refresh') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilim_btn')) + '</button>' +
        '</div>'
      );
    }

    if (!filtered.length) {
      return '<div class="panel-subtle muted" style="grid-column:1/-1;font-size:.88rem">' + KBIL.esc(KBIL.t('grades_no_match')) + '</div>';
    }

    return filtered.map(function (subj) {
      const qObj = (subj.q && subj.q[qKey]) || { fo: [], bjb: null, tjb: null };
      const simKey = subj.id + '_' + qKey;
      const sim = gradeSims[simKey] || null;
      const calc = KBIL.hubStore.calcSubjectQuarter(qObj, sim, subj, qKey);
      const isOpen = openGradeId === subj.id;
      const realFo = Array.isArray(qObj.fo) ? qObj.fo : [];
      const extraFo = sim && Array.isArray(sim.extraFo) ? sim.extraFo : [];
      const bjbStr = calc.bjbS !== null ? (calc.bjbS + '/' + calc.bjbM) : ('—/' + calc.bjbM);
      const tjbStr = calc.tjbS !== null ? (calc.tjbS + '/' + calc.tjbM) : ('—/' + calc.tjbM);
      const subjName = KBIL.localize(subj.name);

      const cubesHtml = realFo.length || extraFo.length
        ? realFo.map(function (f) {
            const topic = KBIL.localize(f.t);
            return '<span class="fo-cube ' + getFoCubeClass(f.v) + '" title="' + KBIL.esc((f.d ? f.d + ' · ' : '') + topic) + '">' + KBIL.esc(f.v) + '</span>';
          }).join('') +
          extraFo.map(function (f, idx) {
            return '<button type="button" class="fo-cube fo-sim" data-sim-rm-fo="' + KBIL.esc(subj.id) + ':' + idx + '" title="' + KBIL.esc(KBIL.t('grades_calc_rm_fo')) + '">' + KBIL.esc(f.v) + '</button>';
          }).join('')
        : '<span class="muted" style="font-size:.78rem">' + KBIL.esc(KBIL.t('grades_no_fo')) + '</span>';

      let expandHtml = '';
      if (isOpen) {
        const need5Text = calc.needTjb5 <= 0
          ? KBIL.t('grades_secured')
          : (calc.needTjb5 > calc.tjbM ? KBIL.t('grades_unreachable') : (calc.needTjb5 + ' / ' + calc.tjbM));
        const need4Text = calc.needTjb4 <= 0
          ? KBIL.t('grades_secured')
          : (calc.needTjb4 > calc.tjbM ? KBIL.t('grades_unreachable') : (calc.needTjb4 + ' / ' + calc.tjbM));

        expandHtml =
          '<div class="grade-expand">' +
            '<div class="grade-expand-grid">' +
              '<div>' +
                '<strong style="font-size:.86rem;color:var(--ink-strong)">' + KBIL.esc(KBIL.t('grades_real_marks')) + '</strong>' +
                '<div class="marks-log">' +
                  (qObj.tjb
                    ? '<div class="mark-log-row"><span><strong>' + KBIL.esc(KBIL.t('grades_tjb_lbl')) + '</strong> · ' + KBIL.esc(KBIL.localize(qObj.tjb.t)) + ' <span class="muted">' + KBIL.esc(qObj.tjb.d || '') + '</span></span><strong class="mono">' + qObj.tjb.s + '/' + qObj.tjb.m + '</strong></div>'
                    : '') +
                  (qObj.bjb
                    ? '<div class="mark-log-row"><span><strong>' + KBIL.esc(KBIL.t('grades_bjb_lbl')) + '</strong> · ' + KBIL.esc(KBIL.localize(qObj.bjb.t)) + ' <span class="muted">' + KBIL.esc(qObj.bjb.d || '') + '</span></span><strong class="mono">' + qObj.bjb.s + '/' + qObj.bjb.m + '</strong></div>'
                    : '') +
                  realFo.map(function (f, foIdx) {
                    return (
                      '<div class="mark-log-row">' +
                        '<span><span class="muted mono" style="margin-right:8px">' + KBIL.esc(f.d || '—') + '</span>' + KBIL.esc(KBIL.localize(f.t) || KBIL.t('grades_fo_lbl')) + '</span>' +
                        '<div style="display:inline-flex;align-items:center;gap:6px">' +
                          '<span class="fo-cube ' + getFoCubeClass(f.v) + '" style="min-width:26px;height:26px;font-size:.76rem">' + KBIL.esc(f.v) + '</span>' +
                          (ws.source !== 'guest_demo'
                            ? '<button type="button" class="icon-btn" style="width:24px;height:24px" data-real-rm-fo="' + KBIL.esc(subj.id) + ':' + foIdx + '" aria-label="Delete">' + KBIL.icon('x') + '</button>'
                            : '') +
                        '</div>' +
                      '</div>'
                    );
                  }).join('') +
                  (!realFo.length && !qObj.bjb && !qObj.tjb
                    ? '<p class="muted" style="font-size:.82rem">' + KBIL.esc(KBIL.t('grades_calc_empty_hint')) + '</p>'
                    : '') +
                '</div>' +
              '</div>' +

              (calc.scoreType === 'credit' || calc.scoreType === 'no_score'
                ? '<div class="calc-panel"><p class="muted" style="font-size:.84rem;margin:0">' + KBIL.esc(KBIL.t('grades_credit_note')) + '</p></div>'
                : '<div class="calc-panel">' +
                    '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
                      '<strong style="font-size:.86rem;color:var(--ink-strong)">' + KBIL.esc(KBIL.t('grades_calc_title')) + '</strong>' +
                      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
                        (sim && ws.source !== 'guest_demo'
                          ? '<button type="button" class="btn btn-primary btn-sm" data-sim-save="' + KBIL.esc(subj.id) + '">' +
                              KBIL.icon('check') + ' ' + KBIL.esc(KBIL.t('grades_save_btn')) +
                            '</button>'
                          : '') +
                        '<button type="button" class="btn btn-ghost btn-sm" data-sim-reset="' + KBIL.esc(subj.id) + '">' +
                          KBIL.icon('rotateCcw') + ' ' + KBIL.esc(KBIL.t('grades_calc_reset')) +
                        '</button>' +
                      '</div>' +
                    '</div>' +

                    '<div class="stepper-row">' +
                      '<span style="font-size:.84rem">' + KBIL.esc(KBIL.t('grades_bjb_lbl')) + ' (25%)</span>' +
                      '<div class="stepper-ctrl">' +
                        '<button type="button" class="step-btn" data-sim-step="' + KBIL.esc(subj.id) + ':bjb:-1">−</button>' +
                        '<span class="mono" style="min-width:54px;text-align:center;font-weight:700">' + KBIL.esc(bjbStr) + '</span>' +
                        '<button type="button" class="step-btn" data-sim-step="' + KBIL.esc(subj.id) + ':bjb:1">+</button>' +
                      '</div>' +
                    '</div>' +

                    '<div class="stepper-row">' +
                      '<span style="font-size:.84rem">' + KBIL.esc(KBIL.t('grades_tjb_lbl')) + ' (50%)</span>' +
                      '<div class="stepper-ctrl">' +
                        '<button type="button" class="step-btn" data-sim-step="' + KBIL.esc(subj.id) + ':tjb:-1">−</button>' +
                        '<span class="mono" style="min-width:54px;text-align:center;font-weight:700">' + KBIL.esc(tjbStr) + '</span>' +
                        '<button type="button" class="step-btn" data-sim-step="' + KBIL.esc(subj.id) + ':tjb:1">+</button>' +
                      '</div>' +
                    '</div>' +

                    '<div>' +
                      '<span class="muted" style="font-size:.78rem;display:block;margin-bottom:6px">' + KBIL.esc(KBIL.t('grades_calc_add_fo')) + '</span>' +
                      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
                        [10, 9, 8, 7, 6, 5].map(function (v) {
                          return '<button type="button" class="step-btn" style="width:auto;padding:0 10px;font-size:.8rem" data-sim-add-fo="' + KBIL.esc(subj.id) + ':' + v + '">+' + v + '</button>';
                        }).join('') +
                      '</div>' +
                    '</div>' +

                    '<div class="calc-hints">' +
                      '<div><span class="muted">' + KBIL.esc(KBIL.t('grades_need_5')) + '</span> <strong class="mono" style="color:var(--ok-ink)">' + KBIL.esc(need5Text) + '</strong></div>' +
                      '<div><span class="muted">' + KBIL.esc(KBIL.t('grades_need_4')) + '</span> <strong class="mono" style="color:var(--info-ink)">' + KBIL.esc(need4Text) + '</strong></div>' +
                    '</div>' +
                  '</div>') +
            '</div>' +
          '</div>';
      }

      let topRightPrimary = '—';
      let topRightSecondary = '—';
      let gradeCls = 'g-4';
      if (calc.scoreType === 'credit') {
        topRightPrimary = calc.isCreditPass ? KBIL.t('grades_credit_pass') : '—';
        topRightSecondary = calc.isCreditPass ? 'BilimClass' : '—';
        gradeCls = 'g-5';
      } else if (calc.scoreType === 'no_score') {
        topRightPrimary = '—';
        topRightSecondary = KBIL.t('grades_no_score');
        gradeCls = 'g-4';
      } else if (calc.hasData) {
        topRightPrimary = calc.pct + '%';
        topRightSecondary = KBIL.t('grades_grade_word') + ' ' + calc.grade;
        gradeCls = 'g-' + (calc.grade || 4);
      } else if (calc.attestedGrade) {
        topRightPrimary = KBIL.t('grades_grade_word') + ' ' + calc.attestedGrade;
        topRightSecondary = KBIL.t('grades_quarter_final');
        gradeCls = 'g-' + calc.attestedGrade;
      }

      /* CRITICAL FIX: .fo-cubes-row is a sibling AFTER </button>, so no <button> is nested inside <button>! */
      return (
        '<article class="grade-card' + (isOpen ? ' is-open' : '') + '">' +
          '<button type="button" class="grade-card-head" data-grade-toggle="' + KBIL.esc(subj.id) + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
            '<div class="grade-card-top">' +
              '<div>' +
                '<strong style="font-size:1rem;color:var(--ink-strong)">' + KBIL.esc(subjName) + '</strong>' +
                '<div class="grade-sum-row" style="margin-top:5px">' +
                  '<span>' + KBIL.esc(KBIL.t('grades_bjb_lbl')) + ' <strong>' + KBIL.esc(bjbStr) + '</strong></span>' +
                  '<span>' + KBIL.esc(KBIL.t('grades_tjb_lbl')) + ' <strong>' + KBIL.esc(tjbStr) + '</strong></span>' +
                  (sim ? '<span style="color:var(--brand);font-weight:600">' + KBIL.esc(KBIL.t('grades_calc_sim_badge')) + '</span>' : '') +
                '</div>' +
              '</div>' +
              '<div class="grade-pct-block">' +
                '<div class="grade-pct">' + KBIL.esc(topRightPrimary) + '</div>' +
                '<div class="grade-letter ' + gradeCls + '">' + KBIL.esc(topRightSecondary) + '</div>' +
              '</div>' +
            '</div>' +
          '</button>' +
          '<div class="fo-cubes-row">' + cubesHtml + '</div>' +
          expandHtml +
        '</article>'
      );
    }).join('');
  }

  function renderGrades(ws, shouldAnimate) {
    const qKey = String(ws.activeQuarter || '2');
    const gpaObj = KBIL.hubStore.calcOverallGpa(ws, qKey);

    return (
      '<div' + (shouldAnimate ? ' class="fade-in"' : '') + '>' +
        '<div class="hub-page-header">' +
          '<div>' +
            '<h1>' + KBIL.esc(KBIL.t('hub_nav_grades')) + '</h1>' +
            '<p class="muted" style="font-size:.88rem;margin-top:4px">' + KBIL.esc(KBIL.t('grades_sub')) + '</p>' +
          '</div>' +
          '<div class="mono" style="font-size:1.15rem;font-weight:700;color:var(--ink-strong)">GPA ' + KBIL.esc(gpaObj.gpa) + '</div>' +
        '</div>' +

        '<div class="sched-toolbar">' +
          '<div class="seg-group" role="group">' +
            ['1', '2', '3', '4'].map(function (q) {
              return '<button type="button" class="seg-btn' + (qKey === q ? ' active' : '') + '" data-q-set="' + q + '">' + q + ' ' + KBIL.esc(KBIL.t('grades_q_short')) + '</button>';
            }).join('') +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
            '<input class="input" id="grades-search" type="search" value="' + KBIL.esc(gradeSearch) + '" placeholder="' + KBIL.esc(KBIL.t('grades_search_ph')) + '" style="max-width:220px;min-height:36px">' +
            (ws.source !== 'guest_demo'
              ? '<button type="button" class="btn btn-secondary btn-sm" id="toggle-add-subject">' +
                  KBIL.icon('plus') + ' ' + KBIL.esc(KBIL.t('grades_add_subj_btn')) +
                '</button>'
              : '') +
          '</div>' +
        '</div>' +

        (showAddSubject && ws.source !== 'guest_demo'
          ? '<form class="panel fade-in" id="add-subject-form" style="margin-bottom:16px;display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' +
              '<div class="field" style="flex:1;min-width:200px">' +
                '<label for="as-name">' + KBIL.esc(KBIL.t('sched_field_subject')) + '</label>' +
                '<input class="input" id="as-name" type="text" placeholder="' + KBIL.esc(KBIL.t('grades_add_subj_ph')) + '" required>' +
              '</div>' +
              '<button type="submit" class="btn btn-primary">' + KBIL.icon('plus') + ' ' + KBIL.esc(KBIL.t('grades_add_subj_btn')) + '</button>' +
            '</form>'
          : '') +

        '<div class="grades-grid" id="grades-grid-mount">' + renderGradesCardsHtml(ws) + '</div>' +
      '</div>'
    );
  }

  function bindGradeCardsEvents(ws) {
    const grid = document.getElementById('grades-grid-mount');
    if (!grid) return;

    grid.querySelectorAll('[data-grade-toggle]').forEach(function (btn) {
      btn.onclick = function () {
        const id = btn.getAttribute('data-grade-toggle');
        openGradeId = openGradeId === id ? null : id;
        grid.innerHTML = renderGradesCardsHtml(ws);
        bindGradeCardsEvents(ws);
      };
    });

    function cleanupSimIfUnchanged(subjId, qKey) {
      const key = subjId + '_' + qKey;
      const sim = gradeSims[key];
      if (!sim) return;
      const subj = (ws.subjects || []).find(function (s) { return s.id === subjId; });
      const qObj = (subj && subj.q && subj.q[qKey]) || {};
      const realCalc = KBIL.hubStore.calcSubjectQuarter(qObj, null, subj, qKey);
      const extraLen = Array.isArray(sim.extraFo) ? sim.extraFo.length : 0;
      if (extraLen === 0 && sim.bjbS === realCalc.bjbS && sim.tjbS === realCalc.tjbS) {
        delete gradeSims[key];
      }
    }

    grid.querySelectorAll('[data-sim-step]').forEach(function (btn) {
      btn.onclick = function () {
        const parts = btn.getAttribute('data-sim-step').split(':');
        const subjId = parts[0];
        const field = parts[1];
        const delta = Number(parts[2]);
        const qKey = String(ws.activeQuarter);
        const subj = (ws.subjects || []).find(function (s) { return s.id === subjId; });
        const qObj = (subj && subj.q && subj.q[qKey]) || {};
        const calc = KBIL.hubStore.calcSubjectQuarter(qObj, null, subj, qKey);
        const entry = ensureSim(ws, subjId);
        if (field === 'bjb') {
          if (entry.sim.bjbS === null && delta < 0) {
            cleanupSimIfUnchanged(subjId, qKey);
            return;
          }
          const cur = entry.sim.bjbS !== null && entry.sim.bjbS !== undefined ? Number(entry.sim.bjbS) : 0;
          entry.sim.bjbS = Math.max(0, Math.min(calc.bjbM, cur + delta));
        } else {
          if (entry.sim.tjbS === null && delta < 0) {
            cleanupSimIfUnchanged(subjId, qKey);
            return;
          }
          const cur = entry.sim.tjbS !== null && entry.sim.tjbS !== undefined ? Number(entry.sim.tjbS) : 0;
          entry.sim.tjbS = Math.max(0, Math.min(calc.tjbM, cur + delta));
        }
        cleanupSimIfUnchanged(subjId, qKey);
        grid.innerHTML = renderGradesCardsHtml(ws);
        bindGradeCardsEvents(ws);
      };
    });

    grid.querySelectorAll('[data-sim-add-fo]').forEach(function (btn) {
      btn.onclick = function () {
        const parts = btn.getAttribute('data-sim-add-fo').split(':');
        const entry = ensureSim(ws, parts[0]);
        entry.sim.extraFo.push({ v: Number(parts[1]) });
        grid.innerHTML = renderGradesCardsHtml(ws);
        bindGradeCardsEvents(ws);
      };
    });

    grid.querySelectorAll('[data-sim-rm-fo]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        const parts = btn.getAttribute('data-sim-rm-fo').split(':');
        const qKey = String(ws.activeQuarter);
        const key = parts[0] + '_' + qKey;
        if (gradeSims[key] && Array.isArray(gradeSims[key].extraFo)) {
          gradeSims[key].extraFo.splice(Number(parts[1]), 1);
          cleanupSimIfUnchanged(parts[0], qKey);
        }
        grid.innerHTML = renderGradesCardsHtml(ws);
        bindGradeCardsEvents(ws);
      };
    });

    grid.querySelectorAll('[data-sim-reset]').forEach(function (btn) {
      btn.onclick = function () {
        const key = btn.getAttribute('data-sim-reset') + '_' + String(ws.activeQuarter);
        delete gradeSims[key];
        grid.innerHTML = renderGradesCardsHtml(ws);
        bindGradeCardsEvents(ws);
      };
    });

    grid.querySelectorAll('[data-sim-save]').forEach(function (btn) {
      btn.onclick = function () {
        const subjId = btn.getAttribute('data-sim-save');
        const qKey = String(ws.activeQuarter);
        const key = subjId + '_' + qKey;
        const sim = gradeSims[key];
        if (!sim) return;
        KBIL.hubStore.saveSubjectQuarterMarks(subjId, qKey, sim);
        delete gradeSims[key];
        KBIL.toast(KBIL.t('grades_saved_toast'));
        renderMain(false);
      };
    });

    grid.querySelectorAll('[data-real-rm-fo]').forEach(function (btn) {
      btn.onclick = function () {
        const parts = btn.getAttribute('data-real-rm-fo').split(':');
        KBIL.hubStore.deleteFoMark(parts[0], String(ws.activeQuarter), Number(parts[1]));
        renderMain(false);
      };
    });
  }

  /* ========================================================================
     SECTION 4: ATTENDANCE + PERSONAL HOMEWORK NOTES
     ======================================================================== */
  function renderTasks(ws, shouldAnimate) {
    const att = ws.attendance || { pct: 100, sick: 0, excused: 0, unexcused: 0, totalMiss: 0, bySubject: [] };
    const subjects = KBIL.hubStore.getUniqueSubjects();
    const list = (ws.hw || []).filter(function (item) {
      if (hwFilter === 'active') return !item.done;
      if (hwFilter === 'urgent') return !item.done && item.urgency === 'high';
      if (hwFilter === 'done') return item.done;
      return true;
    });

    return (
      '<div' + (shouldAnimate ? ' class="fade-in"' : '') + '>' +
        '<div class="hub-page-header">' +
          '<div>' +
            '<h1>' + KBIL.esc(KBIL.t('hub_nav_tasks')) + '</h1>' +
            '<p class="muted" style="font-size:.88rem;margin-top:4px">' + KBIL.esc(KBIL.t('tasks_sub')) + '</p>' +
          '</div>' +
        '</div>' +

        '<div class="panel" style="margin-bottom:18px">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
            '<h2 style="font-size:1.1rem">' + KBIL.esc(KBIL.t('att_title')) + '</h2>' +
            '<div style="display:flex;align-items:center;gap:12px">' +
              '<span class="mono" style="font-size:1.3rem;font-weight:700;color:var(--ok-ink)">' + KBIL.esc(att.pct !== null && att.pct !== undefined ? (att.pct + '%') : '—') + ' <span class="muted" style="font-size:.78rem;font-weight:500">' + KBIL.esc(KBIL.t('att_pct_lbl')) + '</span></span>' +
              (ws.source !== 'guest_demo'
                ? '<button type="button" class="btn btn-ghost btn-sm" id="att-edit-toggle">' + KBIL.icon('sliders') + ' ' + KBIL.esc(KBIL.t('att_edit_btn')) + '</button>'
                : '') +
            '</div>' +
          '</div>' +
          (editingAttendance && ws.source !== 'guest_demo'
            ? '<form id="att-edit-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;align-items:end;margin-top:14px">' +
                '<div class="field"><label for="ae-sick">' + KBIL.esc(KBIL.t('att_sick')) + '</label><input class="input mono" id="ae-sick" type="number" min="0" max="200" value="' + (att.sick || 0) + '"></div>' +
                '<div class="field"><label for="ae-exc">' + KBIL.esc(KBIL.t('att_excused')) + '</label><input class="input mono" id="ae-exc" type="number" min="0" max="200" value="' + (att.excused || 0) + '"></div>' +
                '<div class="field"><label for="ae-unexc">' + KBIL.esc(KBIL.t('att_unexcused')) + '</label><input class="input mono" id="ae-unexc" type="number" min="0" max="200" value="' + (att.unexcused || 0) + '"></div>' +
                '<button type="submit" class="btn btn-primary">' + KBIL.icon('check') + ' ' + KBIL.esc(KBIL.t('att_save_btn')) + '</button>' +
              '</form>'
            : (att.pct === null || att.pct === undefined
                ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:12px">' +
                    '<span class="muted" style="font-size:.84rem">' + KBIL.esc(KBIL.t('att_connect_bilim_empty')) + '</span>' +
                    '<button type="button" class="btn btn-secondary btn-sm" data-open-auth="bilim">' + KBIL.icon('refresh') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilim_btn')) + '</button>' +
                  '</div>'
                : '<div class="att-grid">' +
                    '<div class="att-stat"><strong>' + att.sick + '</strong><span>' + KBIL.esc(KBIL.t('att_sick')) + '</span></div>' +
                    '<div class="att-stat"><strong>' + att.excused + '</strong><span>' + KBIL.esc(KBIL.t('att_excused')) + '</span></div>' +
                    '<div class="att-stat"><strong>' + att.unexcused + '</strong><span>' + KBIL.esc(KBIL.t('att_unexcused')) + '</span></div>' +
                    '<div class="att-stat"><strong>' + att.totalMiss + '</strong><span>' + KBIL.esc(KBIL.t('att_total')) + '</span></div>' +
                  '</div>' +
                  (Array.isArray(att.bySubject) && att.bySubject.length
                    ? '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">' +
                        '<span class="muted" style="font-size:.78rem;font-weight:600">' + KBIL.esc(KBIL.t('att_by_subj')) + '</span>' +
                        '<div class="mini-list">' +
                          att.bySubject.map(function (r) {
                            return (
                              '<div class="mini-row">' +
                                '<strong style="font-size:.84rem;color:var(--ink-strong)">' + KBIL.esc(KBIL.localize(r.subject)) + '</strong>' +
                                '<span class="mono muted" style="font-size:.78rem">' + r.total + ' (' + KBIL.esc(KBIL.t('att_sick')) + ': ' + r.sick + ', ' + KBIL.esc(KBIL.t('att_excused')) + ': ' + r.excused + ')</span>' +
                              '</div>'
                            );
                          }).join('') +
                        '</div>' +
                      '</div>'
                    : '<p class="muted" style="font-size:.82rem;margin-top:12px">' + KBIL.esc(KBIL.t('att_perfect')) + '</p>'))) +
        '</div>' +

        '<div class="panel">' +
          '<h2 style="font-size:1.1rem">' + KBIL.esc(KBIL.t('hw_title')) + '</h2>' +
          '<p class="muted" style="font-size:.82rem;margin-top:4px;margin-bottom:14px">' + KBIL.esc(KBIL.t('hw_sub_note')) + '</p>' +

          '<form id="hw-add-form" class="hw-form-grid" style="margin-bottom:16px">' +
            '<div class="field">' +
              '<label for="hw-subj">' + KBIL.esc(KBIL.t('hw_lesson_lbl')) + '</label>' +
              '<select class="select" id="hw-subj">' +
                subjects.map(function (s) {
                  return '<option value="' + KBIL.esc(s) + '">' + KBIL.esc(s) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label for="hw-text">' + KBIL.esc(KBIL.t('hw_text_lbl')) + '</label>' +
              '<input class="input" id="hw-text" type="text" placeholder="' + KBIL.esc(KBIL.t('hw_text_ph')) + '" required>' +
            '</div>' +
            '<div class="field">' +
              '<label for="hw-urg">' + KBIL.esc(KBIL.t('hw_urg_lbl')) + '</label>' +
              '<select class="select" id="hw-urg">' +
                '<option value="high">' + KBIL.esc(KBIL.t('hw_urg_high')) + '</option>' +
                '<option value="mid" selected>' + KBIL.esc(KBIL.t('hw_urg_mid')) + '</option>' +
                '<option value="low">' + KBIL.esc(KBIL.t('hw_urg_low')) + '</option>' +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label for="hw-diff">' + KBIL.esc(KBIL.t('hw_diff_lbl')) + '</label>' +
              '<select class="select" id="hw-diff">' +
                '<option value="easy">' + KBIL.esc(KBIL.t('hw_diff_easy')) + '</option>' +
                '<option value="med" selected>' + KBIL.esc(KBIL.t('hw_diff_med')) + '</option>' +
                '<option value="hard">' + KBIL.esc(KBIL.t('hw_diff_hard')) + '</option>' +
              '</select>' +
            '</div>' +
            '<button type="submit" class="btn btn-primary">' + KBIL.icon('plus') + ' ' + KBIL.esc(KBIL.t('hw_add_btn')) + '</button>' +
          '</form>' +

          '<div class="filter-bar" style="margin-bottom:14px">' +
            [
              { id: 'all', key: 'hw_flt_all' },
              { id: 'active', key: 'hw_flt_active' },
              { id: 'urgent', key: 'hw_flt_urgent' },
              { id: 'done', key: 'hw_flt_done' },
            ].map(function (f) {
              return '<button type="button" class="chip' + (hwFilter === f.id ? ' active' : '') + '" data-hw-flt="' + f.id + '">' + KBIL.esc(KBIL.t(f.key)) + '</button>';
            }).join('') +
          '</div>' +

          '<div style="display:flex;flex-direction:column;gap:8px">' +
            (list.length
              ? list.map(function (item) {
                  const urgCls = item.urgency === 'high' ? 'hw-urg-high' : (item.urgency === 'mid' ? 'hw-urg-mid' : 'hw-urg-low');
                  return (
                    '<div class="hw-item' + (item.done ? ' is-done' : '') + '">' +
                      '<button type="button" class="hw-check' + (item.done ? ' checked' : '') + '" data-hw-toggle="' + KBIL.esc(item.id) + '" aria-label="Toggle">' +
                        (item.done ? KBIL.icon('check') : '') +
                      '</button>' +
                      '<div style="min-width:0;flex:1">' +
                        '<strong style="font-size:.9rem;color:var(--ink-strong)">' + KBIL.esc(KBIL.localize(item.subject)) + '</strong>' +
                        '<p style="font-size:.86rem;margin-top:2px' + (item.done ? ';text-decoration:line-through' : '') + '">' + KBIL.esc(KBIL.localize(item.text)) + '</p>' +
                        '<div class="meta-line" style="margin-top:5px">' +
                          '<span class="' + urgCls + '">' + KBIL.esc(KBIL.t('hw_urg_' + item.urgency)) + '</span>' +
                          '<span class="meta-sep">·</span>' +
                          '<span>' + KBIL.esc(KBIL.t('hw_diff_' + item.difficulty)) + '</span>' +
                          (item.source === 'bilimclass' ? '<span class="meta-sep">·</span><span style="color:var(--brand);font-weight:600">' + KBIL.esc(KBIL.t('hw_from_bilim')) + '</span>' : '') +
                          '<span class="meta-sep">·</span>' +
                          '<span class="mono">' + KBIL.esc(item.createdAt || '') + '</span>' +
                        '</div>' +
                      '</div>' +
                      '<button type="button" class="icon-btn" data-hw-del="' + KBIL.esc(item.id) + '" aria-label="Delete">' + KBIL.icon('trash') + '</button>' +
                    '</div>'
                  );
                }).join('')
              : '<p class="muted" style="font-size:.86rem">' + KBIL.esc(KBIL.t('today_no_hw')) + '</p>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     SECTION 5: BIL EXAMS (COUNTDOWN + BIL.ORG.KZ + BTS/KBO/PET/TSS)
     ======================================================================== */
  function findNextExam() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const sorted = (KBIL.EXAM_REGISTRY || []).slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });
    const next = sorted.find(function (e) { return e.date >= todayStr; }) || sorted[sorted.length - 1];
    if (!next) return null;
    const diffMs = new Date(next.date + 'T00:00:00').getTime() - new Date(todayStr + 'T00:00:00').getTime();
    const days = Math.max(0, Math.round(diffMs / 86400000));
    return { exam: next, days };
  }

  function renderExams(ws, shouldAnimate) {
    const nextInfo = findNextExam();
    const bilOrg = KBIL.auth.getBilOrgSession();
    const isConnected = Boolean(bilOrg && bilOrg.connected);
    const ex = ws.exams || {};
    const bts = Array.isArray(ex.bts) ? ex.bts : [];
    const kbo = ex.kbo || { subject: null, rounds: [] };
    const pet = ex.pet || null;
    const tss = ex.tss || null;
    const emptyExamHint = isConnected ? KBIL.t('exams_no_results') : KBIL.t('exams_connect_prompt');

    const isGrade7 = Number(ws.gradeNum) === 7;
    const scoredKboRounds = (kbo.rounds || []).filter(function (r) {
      return r && r.score !== null && r.score !== undefined;
    });
    const kboWeighted = scoredKboRounds.reduce(function (acc, r) {
      const w = isGrade7 ? (r.weight7 || 0.33) : (r.weightSenior || 0.33);
      return acc + r.score * w;
    }, 0);

    return (
      '<div' + (shouldAnimate ? ' class="fade-in"' : '') + '>' +
        '<div class="hub-page-header">' +
          '<div>' +
            '<h1>' + KBIL.esc(KBIL.t('hub_nav_exams')) + '</h1>' +
            '<p class="muted" style="font-size:.88rem;margin-top:4px">' + KBIL.esc(KBIL.t('exams_sub')) + '</p>' +
          '</div>' +
        '</div>' +

        (nextInfo
          ? '<div class="exam-countdown">' +
              '<div>' +
                '<span class="muted" style="font-size:.78rem;font-weight:600">' + KBIL.esc(KBIL.t('exams_next_lbl')) + '</span>' +
                '<h2 style="font-size:1.3rem;margin-top:4px">' + KBIL.esc(nextInfo.exam.name) + ' · ' + KBIL.esc(KBIL.localize(nextInfo.exam.fullName)) + '</h2>' +
                '<span class="mono muted" style="font-size:.82rem">' + KBIL.esc(nextInfo.exam.date) + '</span>' +
              '</div>' +
              '<div style="text-align:right">' +
                '<div class="kpi-big" style="color:var(--brand)">' + nextInfo.days + '</div>' +
                '<span class="muted" style="font-size:.78rem">' + KBIL.esc(KBIL.t('exams_days_left')) + '</span>' +
              '</div>' +
            '</div>'
          : '') +

        '<div class="panel" style="margin-bottom:16px">' +
          '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
            '<div>' +
              '<h3 style="font-size:1rem">' + KBIL.esc(KBIL.t('exams_bilorg_title')) + '</h3>' +
              '<p class="muted" style="font-size:.82rem;margin-top:3px">' +
                KBIL.esc(isConnected ? (KBIL.t('exams_bilorg_connected') + ' (' + (bilOrg.name || bilOrg.username || 'bil.org.kz') + ')') : KBIL.t('exams_bilorg_desc')) +
              '</p>' +
            '</div>' +
            (isConnected
              ? '<button type="button" class="btn btn-outline btn-sm" id="bilorg-disconnect">' + KBIL.esc(KBIL.t('exams_bilorg_disconnect')) + '</button>'
              : '') +
          '</div>' +
          (!isConnected
            ? (bilOrgError ? '<div class="home-auth-error" style="margin-top:10px">' + KBIL.esc(bilOrgError) + '</div>' : '') +
              '<form id="bilorg-form" class="bilorg-form-grid">' +
                '<div class="field"><label for="bo-login">' + KBIL.esc(KBIL.t('exams_bilorg_login')) + '</label><input class="input" id="bo-login" type="text" placeholder="' + KBIL.esc(KBIL.t('auth_bilorg_login_ph')) + '" required></div>' +
                '<div class="field"><label for="bo-pass">' + KBIL.esc(KBIL.t('auth_pass_lbl')) + '</label><input class="input" id="bo-pass" type="password" required></div>' +
                '<button type="submit" class="btn btn-primary" ' + (bilOrgLoading ? 'disabled' : '') + '>' + KBIL.esc(bilOrgLoading ? KBIL.t('auth_btn_loading') : KBIL.t('exams_bilorg_connect')) + '</button>' +
              '</form>'
            : '') +
        '</div>' +

        '<div class="exam-cards-grid">' +
          '<div class="panel">' +
            '<h3 style="font-size:1rem;margin-bottom:14px">' + KBIL.esc(KBIL.t('exams_bts_title')) + '</h3>' +
            (bts.length
              ? '<div style="display:flex;flex-direction:column;gap:14px">' +
                  bts.map(function (b) {
                    const scoreDisp = (b.total !== null && b.total !== undefined)
                      ? (b.total + ' / ' + (b.max || 100) + (b.pct !== null && b.pct !== undefined && b.max !== 100 ? (' (' + b.pct + '%)') : ''))
                      : (b.pct !== null && b.pct !== undefined ? (b.pct + '%') : '—');
                    return (
                      '<div class="panel-subtle">' +
                        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
                          '<div>' +
                            '<strong style="color:var(--ink-strong)">' + KBIL.esc(b.name) + '</strong> ' +
                            '<span class="mono muted" style="font-size:.76rem">' + KBIL.esc(b.date || '') + '</span>' +
                            (b.percentile !== null && b.percentile !== undefined
                              ? ' <span class="mono" style="font-size:.74rem;color:var(--brand)">· ' + KBIL.esc(KBIL.t('exams_percentile')) + ' ' + KBIL.esc(b.percentile) + '%</span>'
                              : '') +
                          '</div>' +
                          '<strong class="mono" style="font-size:1rem;color:var(--ink-strong)">' + KBIL.esc(scoreDisp) + '</strong>' +
                        '</div>' +
                        (Array.isArray(b.subjects) && b.subjects.length
                          ? '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
                              b.subjects.map(function (sbj) {
                                const pct = sbj.pct !== null && sbj.pct !== undefined
                                  ? Math.min(100, Math.round(sbj.pct))
                                  : Math.min(100, Math.round((sbj.score / Math.max(1, sbj.max || 20)) * 100));
                                return (
                                  '<div class="exam-subj-bar">' +
                                    '<span class="muted">' + KBIL.esc(KBIL.localize(sbj.name)) + '</span>' +
                                    '<span class="mono" style="text-align:right;font-weight:600">' + KBIL.esc(sbj.score + '/' + (sbj.max || 20)) + '</span>' +
                                    '<div class="bar-rail"><div class="bar-val" style="width:' + pct + '%"></div></div>' +
                                  '</div>'
                                );
                              }).join('') +
                            '</div>'
                          : '') +
                      '</div>'
                    );
                  }).join('') +
                '</div>'
              : '<p class="muted" style="font-size:.84rem">' + KBIL.esc(emptyExamHint) + '</p>') +
          '</div>' +

          '<div style="display:flex;flex-direction:column;gap:14px">' +
            '<div class="panel">' +
              '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">' +
                '<h3 style="font-size:1rem">' + KBIL.esc(KBIL.t('exams_kbo_title')) + '</h3>' +
                (kbo.subject ? '<span class="mono muted" style="font-size:.78rem">' + KBIL.esc(KBIL.localize(kbo.subject)) + '</span>' : '') +
              '</div>' +
              '<p class="muted" style="font-size:.78rem;margin-top:4px">' + KBIL.esc(isGrade7 ? KBIL.t('exams_weight_7') : KBIL.t('exams_weight_senior')) + '</p>' +
              ((kbo.rounds && kbo.rounds.length)
                ? '<div class="mini-list">' +
                    kbo.rounds.map(function (r) {
                      const valStr = r.score !== null && r.score !== undefined
                        ? (r.score + '%' + (r.totalScore !== null && r.totalScore !== undefined && r.totalMax ? (' (' + r.totalScore + '/' + r.totalMax + ')') : ''))
                        : '—';
                      return (
                        '<div class="mini-row">' +
                          '<div><strong style="font-size:.86rem;color:var(--ink-strong)">' + KBIL.esc(r.name) + '</strong> <span class="mono muted" style="font-size:.76rem">' + KBIL.esc(r.date || '') + '</span></div>' +
                          '<strong class="mono">' + KBIL.esc(valStr) + '</strong>' +
                        '</div>'
                      );
                    }).join('') +
                  '</div>' +
                  '<div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:.84rem">' +
                    '<span class="muted">' + KBIL.esc(KBIL.t('exams_total') + ' (' + KBIL.t('exams_weighted') + ')') + '</span>' +
                    '<strong class="mono">' + (scoredKboRounds.length ? (kboWeighted.toFixed(1) + '%') : '—') + '</strong>' +
                  '</div>'
                : '<p class="muted" style="font-size:.84rem;margin-top:10px">' + KBIL.esc(emptyExamHint) + '</p>') +
            '</div>' +

            '<div class="panel">' +
              '<h3 style="font-size:1rem;margin-bottom:10px">' + KBIL.esc(KBIL.t('exams_pet_title')) + '</h3>' +
              (pet && (pet.overall !== null && pet.overall !== undefined || pet.totalScore !== null && pet.totalScore !== undefined)
                ? '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
                    '<div>' +
                      '<div class="kpi-big" style="font-size:1.65rem">' + KBIL.esc(pet.overall !== null && pet.overall !== undefined ? (pet.overall + '%') : (pet.totalScore + '/' + (pet.totalMax || 100))) + '</div>' +
                      '<span class="muted" style="font-size:.8rem">' + KBIL.esc((pet.name || 'PET') + (pet.date ? (' · ' + pet.date) : '') + (pet.totalScore !== null && pet.totalMax ? (' · ' + pet.totalScore + '/' + pet.totalMax) : '')) + '</span>' +
                    '</div>' +
                    '<strong style="color:var(--ok-ink);font-size:.9rem">' + KBIL.esc(pet.cefr || '—') + '</strong>' +
                  '</div>'
                : '<p class="muted" style="font-size:.84rem">' + KBIL.esc(emptyExamHint) + '</p>') +
            '</div>' +

            '<div class="panel">' +
              '<h3 style="font-size:1rem;margin-bottom:10px">' + KBIL.esc(KBIL.t('exams_tss_title')) + '</h3>' +
              (tss && (tss.score !== null && tss.score !== undefined || tss.totalScore !== null && tss.totalScore !== undefined)
                ? '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
                    '<div>' +
                      '<div class="kpi-big" style="font-size:1.65rem">' + KBIL.esc(tss.score !== null && tss.score !== undefined ? (tss.score + '%') : (tss.totalScore + '/' + (tss.totalMax || 100))) + '</div>' +
                      '<span class="muted" style="font-size:.8rem">' + KBIL.esc((tss.name || 'TSS') + (tss.date ? (' · ' + tss.date) : '') + (tss.totalScore !== null && tss.totalMax ? (' · ' + tss.totalScore + '/' + tss.totalMax) : '')) + '</span>' +
                    '</div>' +
                    '<strong style="color:var(--info-ink);font-size:.9rem">' + KBIL.esc(tss.level || '—') + '</strong>' +
                  '</div>'
                : '<p class="muted" style="font-size:.84rem">' + KBIL.esc(emptyExamHint) + '</p>') +
            '</div>' +

            (Array.isArray(ex.other) && ex.other.length
              ? '<div class="panel">' +
                  '<h3 style="font-size:1rem;margin-bottom:10px">' + KBIL.esc(KBIL.t('exams_other_title')) + '</h3>' +
                  '<div class="mini-list">' +
                    ex.other.map(function (o) {
                      const oScore = o.overallPct !== null && o.overallPct !== undefined
                        ? (o.overallPct + '%' + (o.totalScore !== null && o.totalMax ? (' (' + o.totalScore + '/' + o.totalMax + ')') : ''))
                        : (o.totalScore !== null && o.totalMax ? (o.totalScore + '/' + o.totalMax) : '—');
                      return (
                        '<div class="mini-row">' +
                          '<div><strong style="font-size:.86rem;color:var(--ink-strong)">' + KBIL.esc(o.collectionName || o.name || 'Exam') + '</strong> <span class="mono muted" style="font-size:.76rem">' + KBIL.esc(o.date || '') + '</span></div>' +
                          '<strong class="mono">' + KBIL.esc(oScore) + '</strong>' +
                        '</div>'
                      );
                    }).join('') +
                  '</div>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     Master Render & Event Wiring (Zero Full-Page Flash on Option Changes)
     ======================================================================== */
  function renderMain(shouldAnimate) {
    const mount = document.getElementById('hub-main-mount');
    if (!mount) return;
    const anim = Boolean(shouldAnimate);

    const session = KBIL.auth.getSession();
    if (!session) {
      mount.innerHTML = renderAuthGate(anim);
      bindAuthGate();
      return;
    }

    const ws = KBIL.hubStore.getWorkspace();
    let html = '';
    if (activeSection === 'today') html = renderToday(ws, session, anim);
    else if (activeSection === 'schedule') html = renderSchedule(ws, anim);
    else if (activeSection === 'grades') html = renderGrades(ws, anim);
    else if (activeSection === 'tasks') html = renderTasks(ws, anim);
    else if (activeSection === 'exams') html = renderExams(ws, anim);

    mount.innerHTML = html;
    bindMainEvents(ws);
  }

  /* Clean simulation initializer: starts from real values or null (never fabricates 80% silently) */
  function ensureSim(ws, subjId) {
    const qKey = String(ws.activeQuarter || '2');
    const key = subjId + '_' + qKey;
    if (!gradeSims[key]) {
      const subj = (ws.subjects || []).find(function (s) { return s.id === subjId; });
      const qObj = (subj && subj.q && subj.q[qKey]) || {};
      const calc = KBIL.hubStore.calcSubjectQuarter(qObj, null, subj, qKey);
      gradeSims[key] = {
        bjbS: calc.bjbS !== null ? calc.bjbS : null,
        tjbS: calc.tjbS !== null ? calc.tjbS : null,
        extraFo: [],
      };
    }
    return { key, sim: gradeSims[key] };
  }

  function bindMainEvents(ws) {
    const mount = document.getElementById('hub-main-mount');
    if (!mount) return;

    mount.querySelectorAll('[data-hub-jump]').forEach(function (btn) {
      btn.onclick = function () { setSection(btn.getAttribute('data-hub-jump')); };
    });

    /* Bell Ribbon track switcher inside Today — updates in-place with zero flash */
    mount.querySelectorAll('[data-ribbon-track]').forEach(function (btn) {
      btn.onclick = function () {
        KBIL.hubStore.setTrack(btn.getAttribute('data-ribbon-track'));
        renderMain(false);
      };
    });

    /* Schedule controls — update in-place with zero flash */
    mount.querySelectorAll('[data-track-set]').forEach(function (btn) {
      btn.onclick = function () {
        KBIL.hubStore.setTrack(btn.getAttribute('data-track-set'));
        renderMain(false);
      };
    });
    mount.querySelectorAll('[data-day-set]').forEach(function (btn) {
      btn.onclick = function () {
        activeDay = btn.getAttribute('data-day-set');
        renderMain(false);
      };
    });
    const toggleAdd = document.getElementById('toggle-add-lesson');
    if (toggleAdd) {
      toggleAdd.onclick = function () {
        showAddLesson = !showAddLesson;
        renderMain(false);
      };
    }
    const addLessonForm = document.getElementById('add-lesson-form');
    if (addLessonForm) {
      addLessonForm.onsubmit = function (e) {
        e.preventDefault();
        KBIL.hubStore.addLesson(activeDay, {
          num: document.getElementById('al-num').value,
          nm: document.getElementById('al-nm').value,
          rm: document.getElementById('al-rm').value,
          teacher: document.getElementById('al-tc').value,
        });
        showAddLesson = false;
        renderMain(false);
      };
    }
    mount.querySelectorAll('[data-del-lesson]').forEach(function (btn) {
      btn.onclick = function () {
        KBIL.hubStore.deleteLesson(activeDay, Number(btn.getAttribute('data-del-lesson')));
        renderMain(false);
      };
    });

    /* Grades controls — update in-place with zero flash */
    mount.querySelectorAll('[data-q-set]').forEach(function (btn) {
      btn.onclick = function () {
        const nextQ = String(btn.getAttribute('data-q-set') || '1');
        KBIL.hubStore.setQuarter(nextQ);
        openGradeId = null;
        renderMain(false);

        const session = KBIL.auth.getSession();
        if (session && session.mode === 'bilimclass' && session.accessToken && session.accessToken !== 'snapshot_imported' && !syncedQuarters[nextQ] && !syncingBilim) {
          const curWs = KBIL.hubStore.getWorkspace();
          const hasDetailed = (curWs.subjects || []).some(function (s) {
            const qd = s.q && s.q[nextQ];
            return qd && ((qd.fo && qd.fo.length) || qd.bjb || qd.tjb);
          });
          syncedQuarters[nextQ] = true;
          if (!hasDetailed) {
            syncingBilim = true;
            renderChrome();
            KBIL.auth.syncBilimClass(nextQ).finally(function () {
              syncingBilim = false;
              renderAll(false);
            });
          }
        }
      };
    });

    /* Jitter-free search: only re-renders #grades-grid-mount, keeping input focus & scroll stable */
    const searchInput = document.getElementById('grades-search');
    if (searchInput) {
      searchInput.oninput = function () {
        gradeSearch = searchInput.value;
        const grid = document.getElementById('grades-grid-mount');
        if (grid) {
          grid.innerHTML = renderGradesCardsHtml(ws);
          bindGradeCardsEvents(ws);
        }
      };
    }

    const toggleAddSubj = document.getElementById('toggle-add-subject');
    if (toggleAddSubj) {
      toggleAddSubj.onclick = function () {
        showAddSubject = !showAddSubject;
        renderMain(false);
      };
    }
    const addSubjForm = document.getElementById('add-subject-form');
    if (addSubjForm) {
      addSubjForm.onsubmit = function (e) {
        e.preventDefault();
        const nm = document.getElementById('as-name') ? document.getElementById('as-name').value : '';
        if (nm.trim()) {
          KBIL.hubStore.addSubject(nm);
          KBIL.toast(KBIL.t('grades_subj_added'));
        }
        showAddSubject = false;
        renderMain(false);
      };
    }

    const attToggle = document.getElementById('att-edit-toggle');
    if (attToggle) {
      attToggle.onclick = function () {
        editingAttendance = !editingAttendance;
        renderMain(false);
      };
    }
    const attForm = document.getElementById('att-edit-form');
    if (attForm) {
      attForm.onsubmit = function (e) {
        e.preventDefault();
        KBIL.hubStore.updateAttendance({
          sick: document.getElementById('ae-sick').value,
          excused: document.getElementById('ae-exc').value,
          unexcused: document.getElementById('ae-unexc').value,
        });
        editingAttendance = false;
        KBIL.toast(KBIL.t('att_saved_toast'));
        renderMain(false);
      };
    }

    if (activeSection === 'grades') {
      bindGradeCardsEvents(ws);
    }

    /* HW & Tasks controls — update main + sidebar badge in-place with zero flash */
    const hwForm = document.getElementById('hw-add-form');
    if (hwForm) {
      hwForm.onsubmit = function (e) {
        e.preventDefault();
        KBIL.hubStore.addHomework({
          subject: document.getElementById('hw-subj').value,
          text: document.getElementById('hw-text').value,
          urgency: document.getElementById('hw-urg').value,
          difficulty: document.getElementById('hw-diff').value,
        });
        KBIL.toast(KBIL.t('hw_added'));
        syncSidebarHwCount();
        renderMain(false);
      };
    }
    mount.querySelectorAll('[data-hw-flt]').forEach(function (btn) {
      btn.onclick = function () {
        hwFilter = btn.getAttribute('data-hw-flt');
        renderMain(false);
      };
    });
    mount.querySelectorAll('[data-hw-toggle]').forEach(function (btn) {
      btn.onclick = function () {
        KBIL.hubStore.toggleHomework(btn.getAttribute('data-hw-toggle'));
        syncSidebarHwCount();
        renderMain(false);
      };
    });
    mount.querySelectorAll('[data-hw-del]').forEach(function (btn) {
      btn.onclick = function () {
        KBIL.hubStore.deleteHomework(btn.getAttribute('data-hw-del'));
        syncSidebarHwCount();
        renderMain(false);
      };
    });

    /* BIL Exams / bil.org.kz controls */
    const boForm = document.getElementById('bilorg-form');
    if (boForm) {
      boForm.onsubmit = async function (e) {
        e.preventDefault();
        const boLogin = document.getElementById('bo-login') ? document.getElementById('bo-login').value : '';
        const boPass = document.getElementById('bo-pass') ? document.getElementById('bo-pass').value : '';
        bilOrgLoading = true;
        bilOrgError = '';
        renderMain(false);
        const res = await KBIL.auth.connectBilOrg({
          login: boLogin,
          password: boPass,
        });
        bilOrgLoading = false;
        if (res.ok) {
          KBIL.toast(KBIL.t('exams_bilorg_connected'));
        } else {
          bilOrgError = res.error;
        }
        renderChrome();
        renderMain(false);
      };
    }
    const boDisc = document.getElementById('bilorg-disconnect');
    if (boDisc) {
      boDisc.onclick = function () {
        KBIL.auth.disconnectBilOrg();
        renderChrome();
        renderMain(false);
      };
    }
  }

  function renderAll(shouldAnimate) {
    renderChrome();
    renderMain(Boolean(shouldAnimate));
  }

  document.addEventListener('kbil:theme', syncHubThemeInPlace);
  document.addEventListener('kbil:lang', function () { renderAll(false); });
  document.addEventListener('kbil:auth', function () {
    resetTransientState();
    renderAll(false);
  });
  document.addEventListener('kbil:bilorg', function () { renderAll(false); });
  window.addEventListener('hashchange', function () {
    activeSection = resolveHashSection();
    renderAll(true);
  });

  document.addEventListener('DOMContentLoaded', function () {
    renderAll(true);
    setInterval(function () {
      if (!KBIL.auth.isAuthenticated()) return;
      if (showAddLesson || showAddSubject || editingAttendance) return;
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
        return;
      }
      if (activeSection === 'today' || activeSection === 'schedule') {
        renderMain(false);
      }
    }, 30000);
  });
})();
