/* ==========================================================================
   Kostanay BIL v2.2 — Home Page Controller (index.html)
   1) Signature Live Horizontal Bell Timeline Ribbon (#home-bell-ribbon)
   2) Live Auth (BilimClass + bil.org.kz) / Current Lesson + GPA Card (#home-auth-card)
   3) Interactive bil.org.kz Calendar (#bil-calendar-mount)
   4) Official Digital Portals (#home-portals)
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});

  function getEvents() {
    return Array.isArray(KBIL.EVENTS) ? KBIL.EVENTS : [];
  }
  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let selectedDateStr = null;
  let ribbonTrack = (KBIL.hubStore && KBIL.hubStore.getWorkspace().track) || 'senior';

  const MONTHS = {
    ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    kz: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  };

  const MONTHS_SHORT = {
    ru: ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'],
    kz: ['ҚАҢ', 'АҚП', 'НАУ', 'СӘУ', 'МАМ', 'МАУ', 'ШІЛ', 'ТАМ', 'ҚЫР', 'ҚАЗ', 'ҚАР', 'ЖЕЛ'],
    en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  };

  const WEEKDAYS = {
    ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    kz: ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс'],
    en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  };

  function toYMD(y, m, d) {
    return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  function eventsOnDate(ymd) {
    return getEvents().filter(function (ev) {
      return ymd >= ev.start && ymd <= (ev.end || ev.start);
    });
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

  /* ========================================================================
     1. Signature Live Bell Timeline Ribbon
     ======================================================================== */
  function renderHomeBellRibbon() {
    const mount = document.getElementById('home-bell-ribbon');
    if (!mount || !KBIL.renderBellRibbon) return;
    mount.innerHTML = KBIL.renderBellRibbon(ribbonTrack);
    mount.querySelectorAll('[data-ribbon-track]').forEach(function (btn) {
      btn.onclick = function () {
        ribbonTrack = btn.getAttribute('data-ribbon-track') === 'junior' ? 'junior' : 'senior';
        renderHomeBellRibbon();
      };
    });
  }

  /* ========================================================================
     2. Live Auth Card on Homepage (Hub Account + bil.org.kz + BilimClass Sync)
     ======================================================================== */
  function renderHomeAuthCard() {
    const host = document.getElementById('home-auth-card');
    if (!host) return;

    const session = KBIL.auth.getSession();
    const bilOrg = KBIL.auth.getBilOrgSession();

    if (session) {
      const ws = KBIL.hubStore ? KBIL.hubStore.getWorkspace() : null;
      const track = (ws && ws.track) || session.profile.track || 'senior';
      const dow = new Date().getDay();
      const dayKey = dow >= 1 && dow <= 6 ? String(dow) : '1';
      const todayLessons = (ws && ws.tt && ws.tt[dayKey]) || [];
      const live = KBIL.getLiveLessonStatus(todayLessons, track);
      const qKey = (ws && ws.activeQuarter) || '2';
      const gpaObj = ws && KBIL.hubStore ? KBIL.hubStore.calcOverallGpa(ws, qKey) : { gpa: '—', avgPct: 0 };

      let modeTag = KBIL.t('home_live_bilim_tag');
      if (session.mode === 'guest_demo') modeTag = KBIL.t('home_live_demo_tag');
      else if (session.mode === 'bilorg') modeTag = KBIL.t('home_live_bilorg_tag');

      let subText = '';
      if (live.state === 'lesson' && live.lesson) {
        subText = live.lesson.st + '–' + live.lesson.en + ' · ' + live.leftMin + ' ' + KBIL.t('home_left_min');
      } else if (live.nextLesson) {
        subText = KBIL.t('home_next_lesson') + ': ' + (KBIL.localize(live.nextLesson.nm) || ('#' + live.nextLesson.num)) + ' (' + live.nextLesson.st + ')';
      } else {
        subText = track === 'junior' ? 'Junior · 08:30–16:15' : 'Senior · 08:30–16:15';
      }

      const missingBilim = session.mode !== 'bilimclass' && !session.bilimSynced;
      const missingBilOrg = !(bilOrg && bilOrg.connected);

      host.innerHTML =
        '<div class="home-auth-head">' +
          '<div style="display:flex;align-items:center;gap:12px;min-width:0">' +
            '<span class="avatar-circle" style="width:38px;height:38px;font-size:.86rem">' + KBIL.esc(session.profile.initials) + '</span>' +
            '<div style="min-width:0">' +
              '<strong style="display:block;font-size:.98rem;color:var(--ink-strong)">' + KBIL.esc(KBIL.localize(session.profile.name)) + ' · ' + KBIL.esc(session.profile.gradeLabel) + '</strong>' +
              '<span class="muted" style="font-size:.78rem">' + KBIL.esc(modeTag) + '</span>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="home-logout-btn">' +
            KBIL.icon('logOut') + ' ' + KBIL.esc(KBIL.t('nav_logout')) +
          '</button>' +
        '</div>' +
        '<div class="home-live-summary">' +
          '<div class="live-lesson-box">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<span class="muted" style="font-size:.75rem;font-weight:600">' + KBIL.esc(KBIL.t('home_live_now')) + '</span>' +
              '<span class="mono muted" style="font-size:.75rem">' + KBIL.esc(live.clock) + '</span>' +
            '</div>' +
            '<strong style="display:block;margin-top:6px;font-size:1.02rem;color:var(--ink-strong)">' + KBIL.esc(formatStatusTitle(live)) + '</strong>' +
            '<div class="muted" style="font-size:.8rem;margin-top:3px">' + KBIL.esc(subText) + '</div>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + live.progressPct + '%"></div></div>' +
          '</div>' +
          '<div class="live-gpa-box">' +
            '<span class="muted" style="font-size:.75rem;font-weight:600">' + KBIL.esc(KBIL.t('home_live_gpa')) + '</span>' +
            '<div class="mono" style="font-size:1.65rem;font-weight:700;color:var(--ink-strong);margin-top:4px">' + KBIL.esc(gpaObj.gpa) + '</div>' +
            '<div class="muted mono" style="font-size:.76rem;margin-top:2px">' + KBIL.esc(gpaObj.avgPct ? (gpaObj.avgPct + '% · ' + qKey + ' ' + KBIL.t('grades_q_short')) : (qKey + ' ' + KBIL.t('grades_q_short'))) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="home-auth-actions" style="margin-top:16px">' +
          '<a class="btn btn-primary" href="hub.html" style="flex:1">' +
            KBIL.icon('arrowRight') + ' ' + KBIL.esc(KBIL.t('nav_open_hub')) +
          '</a>' +
          (missingBilOrg
            ? '<button type="button" class="btn btn-secondary" data-open-auth="bilorg">' +
                KBIL.icon('award') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilorg_btn')) +
              '</button>'
            : (missingBilim
                ? '<button type="button" class="btn btn-secondary" data-open-auth="bilim">' +
                    KBIL.icon('refresh') + ' ' + KBIL.esc(KBIL.t('hub_connect_bilim_btn')) +
                  '</button>'
                : '')) +
        '</div>';

      const logoutBtn = document.getElementById('home-logout-btn');
      if (logoutBtn) {
        logoutBtn.onclick = function () {
          KBIL.auth.logout();
          KBIL.toast(KBIL.t('auth_logged_out'));
        };
      }
      return;
    }

    host.innerHTML =
      '<div class="home-auth-head">' +
        '<div>' +
          '<h3 style="font-size:1.04rem">' + KBIL.esc(KBIL.t('home_auth_title')) + '</h3>' +
          '<p class="muted" style="font-size:.82rem;margin-top:3px">' + KBIL.esc(KBIL.t('home_auth_sub')) + '</p>' +
        '</div>' +
      '</div>' +
      '<div id="home-auth-panel-mount"></div>';

    if (KBIL.mountAuthPanel) {
      KBIL.mountAuthPanel(document.getElementById('home-auth-panel-mount'), {
        idPrefix: 'hl',
        initialTab: 'bilim',
        compact: true,
      });
    }
  }

  /* ========================================================================
     3. Interactive bil.org.kz Calendar
     ======================================================================== */
  function renderCalendar() {
    const mount = document.getElementById('bil-calendar-mount');
    if (!mount) return;

    const lang = KBIL.i18n.getLang();
    const months = MONTHS[lang] || MONTHS.ru;
    const monthsShort = MONTHS_SHORT[lang] || MONTHS_SHORT.ru;
    const wdays = WEEKDAYS[lang] || WEEKDAYS.ru;

    const nowDate = new Date();
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevDays = new Date(viewYear, viewMonth, 0).getDate();
    const todayStr = toYMD(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());

    let cellsHtml = '';
    for (let i = startOffset - 1; i >= 0; i--) {
      cellsHtml += '<div class="cal-day muted-day">' + (prevDays - i) + '</div>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = toYMD(viewYear, viewMonth, d);
      const hasEv = eventsOnDate(ymd).length > 0;
      const isToday = ymd === todayStr;
      const isSel = ymd === selectedDateStr;
      const cls = 'cal-day' + (isToday ? ' today' : '') + (isSel ? ' selected' : '');
      cellsHtml +=
        '<button type="button" class="' + cls + '" data-cal-date="' + ymd + '">' +
          '<span>' + d + '</span>' +
          (hasEv ? '<span class="cal-dot"></span>' : '') +
        '</button>';
    }

    const totalCells = startOffset + daysInMonth;
    const rem = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let k = 1; k <= rem; k++) {
      cellsHtml += '<div class="cal-day muted-day">' + k + '</div>';
    }

    let listEvents;
    let listTitle;
    if (selectedDateStr) {
      listEvents = eventsOnDate(selectedDateStr);
      listTitle = KBIL.t('cal_for_date') + ': ' + selectedDateStr;
    } else {
      const evs = getEvents();
      listEvents = evs.filter(function (ev) {
        return (ev.end || ev.start) >= todayStr;
      }).slice(0, 4);
      if (!listEvents.length) listEvents = evs.slice(0, 4);
      listTitle = KBIL.t('cal_all_upcoming');
    }

    const listHtml = listEvents.length
      ? listEvents.map(function (ev) {
          const parts = String(ev.start).split('-');
          const mIdx = Math.max(0, Math.min(11, (Number(parts[1]) || 1) - 1));
          const dd = parts[2] || '01';
          const title = KBIL.localize(ev.title) || 'BIL';
          const tag = KBIL.localize(ev.tag) || 'BIL';
          const range = KBIL.localize(ev.rangeLabel) || ev.start;
          return (
            '<div class="event-row">' +
              '<div class="event-date-box">' +
                '<small>' + KBIL.esc(monthsShort[mIdx]) + '</small>' +
                '<strong>' + KBIL.esc(dd) + '</strong>' +
              '</div>' +
              '<div style="min-width:0;flex:1">' +
                '<strong style="display:block;font-size:.86rem;color:var(--ink-strong)">' + KBIL.esc(title) + '</strong>' +
                '<div class="meta-line" style="margin-top:2px">' +
                  '<span>' + KBIL.esc(tag) + '</span>' +
                  '<span class="meta-sep">·</span>' +
                  '<span>' + KBIL.esc(range) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<p class="muted" style="font-size:.84rem">' + KBIL.esc(KBIL.t('cal_empty')) + '</p>';

    mount.innerHTML =
      '<div class="cal-widget">' +
        '<div class="cal-header">' +
          '<div>' +
            '<div class="section-meta" style="margin-bottom:2px">' + KBIL.esc(KBIL.t('cal_kicker')) + '</div>' +
            '<h3 style="font-size:1.05rem">' + KBIL.esc(months[viewMonth] + ' ' + viewYear) + '</h3>' +
          '</div>' +
          '<div class="cal-nav-btns">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="cal-today-btn">' + KBIL.esc(KBIL.t('cal_today')) + '</button>' +
            '<button type="button" class="icon-btn" id="cal-prev-btn" aria-label="Previous month">' + KBIL.icon('chevronLeft') + '</button>' +
            '<button type="button" class="icon-btn" id="cal-next-btn" aria-label="Next month">' + KBIL.icon('chevronRight') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="cal-weekdays">' +
          wdays.map(function (w) { return '<div>' + KBIL.esc(w) + '</div>'; }).join('') +
        '</div>' +
        '<div class="cal-days">' + cellsHtml + '</div>' +
        '<div class="event-list">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">' +
            '<span class="muted" style="font-size:.76rem;font-weight:600">' + KBIL.esc(listTitle) + '</span>' +
            '<a href="https://bil.org.kz" target="_blank" rel="noopener" style="font-size:.76rem;font-weight:600;display:inline-flex;align-items:center;gap:4px">' +
              KBIL.esc(KBIL.t('cal_open_portal')) + ' ' + KBIL.icon('externalLink') +
            '</a>' +
          '</div>' +
          listHtml +
        '</div>' +
      '</div>';

    document.getElementById('cal-prev-btn').onclick = function () {
      viewMonth -= 1;
      if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
      renderCalendar();
    };
    document.getElementById('cal-next-btn').onclick = function () {
      viewMonth += 1;
      if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
      renderCalendar();
    };
    document.getElementById('cal-today-btn').onclick = function () {
      const fresh = new Date();
      viewYear = fresh.getFullYear();
      viewMonth = fresh.getMonth();
      selectedDateStr = null;
      renderCalendar();
    };

    mount.querySelectorAll('[data-cal-date]').forEach(function (btn) {
      btn.onclick = function () {
        const dt = btn.getAttribute('data-cal-date');
        selectedDateStr = selectedDateStr === dt ? null : dt;
        renderCalendar();
      };
    });
  }

  /* ========================================================================
     4. Official Portals Grid
     ======================================================================== */
  function renderPortals() {
    const host = document.getElementById('home-portals');
    if (!host || !KBIL.ECOSYSTEM) return;
    host.innerHTML = KBIL.ECOSYSTEM.map(function (p) {
      const name = KBIL.localize(p.name);
      const sub = KBIL.localize(p.sub);
      return (
        '<a class="eco-tile" href="' + KBIL.esc(p.url) + '" target="_blank" rel="noopener">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
            '<strong>' + KBIL.esc(name) + '</strong>' +
            '<span class="muted">' + KBIL.icon('externalLink') + '</span>' +
          '</div>' +
          '<span class="eco-sub">' + KBIL.esc(sub) + '</span>' +
        '</a>'
      );
    }).join('');
  }

  document.addEventListener('kbil:lang', function () {
    renderHomeBellRibbon();
    renderHomeAuthCard();
    renderCalendar();
    renderPortals();
  });

  document.addEventListener('kbil:auth', renderHomeAuthCard);
  document.addEventListener('kbil:bilorg', renderHomeAuthCard);
  document.addEventListener('kbil:calendar', renderCalendar);

  document.addEventListener('DOMContentLoaded', function () {
    renderHomeBellRibbon();
    renderHomeAuthCard();
    renderCalendar();
    renderPortals();

    setInterval(function () {
      renderHomeBellRibbon();
      if (KBIL.auth && KBIL.auth.isAuthenticated()) {
        renderHomeAuthCard();
      }
    }, 30000);
  });
})();
