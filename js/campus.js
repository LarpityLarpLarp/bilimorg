/* ==========================================================================
   Kostanay BIL v2.1 — Campus Page Controller (campus.html)
   - Live Bell Timeline Ribbon (#campus-bell-ribbon)
   - Dynamically localized Junior & Senior 45-min Bell Tables
   - Copy-address and copy-phone actions with localized toast feedback
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});
  let campusRibbonTrack = 'senior';

  function renderBellTable(tbodyId, track) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const bells = KBIL.getBells(track);
    const breaks = KBIL.BELL_BREAKS[track];
    const minShort = KBIL.t('home_left_min');
    let html = '';

    bells.forEach(function (b) {
      const mins = Math.max(0, KBIL.timeToMin(b.e) - KBIL.timeToMin(b.s));
      html +=
        '<tr>' +
          '<td class="mono" style="width:42px;font-weight:700">' + b.n + '</td>' +
          '<td class="mono">' + b.s + ' – ' + b.e + '</td>' +
          '<td class="muted mono">' + mins + ' ' + KBIL.esc(minShort) + '</td>' +
        '</tr>';

      const br = breaks.find(function (x) { return x.after === b.n; });
      if (br) {
        const brTitle = br.type === 'big_break'
          ? KBIL.t('bell_big_break_row')
          : (track === 'junior' ? KBIL.t('bell_lunch_j_row') : KBIL.t('bell_lunch_s_row'));
        html +=
          '<tr class="break-row">' +
            '<td colspan="3"><strong class="mono">' + br.s + ' – ' + br.e + '</strong> · ' + KBIL.esc(brTitle) + '</td>' +
          '</tr>';
      }
    });

    tbody.innerHTML = html;
  }

  function renderCampusRibbon() {
    const mount = document.getElementById('campus-bell-ribbon');
    if (!mount || !KBIL.renderBellRibbon) return;
    mount.innerHTML = KBIL.renderBellRibbon(campusRibbonTrack);
    mount.querySelectorAll('[data-ribbon-track]').forEach(function (btn) {
      btn.onclick = function () {
        campusRibbonTrack = btn.getAttribute('data-ribbon-track') === 'junior' ? 'junior' : 'senior';
        renderCampusRibbon();
      };
    });
  }

  function renderCampusBells() {
    renderCampusRibbon();
    renderBellTable('campus-bells-junior', 'junior');
    renderBellTable('campus-bells-senior', 'senior');
  }

  document.addEventListener('kbil:lang', renderCampusBells);

  document.addEventListener('DOMContentLoaded', function () {
    renderCampusBells();
    setInterval(renderCampusRibbon, 30000);

    const copyAddrBtn = document.getElementById('btn-copy-address');
    if (copyAddrBtn) {
      copyAddrBtn.addEventListener('click', function () {
        if (KBIL.copyText) KBIL.copyText(KBIL.t('footer_addr'));
        if (KBIL.toast) KBIL.toast(KBIL.t('camp_copied'));
      });
    }

    const copyPhoneBtn = document.getElementById('btn-copy-phone');
    if (copyPhoneBtn) {
      copyPhoneBtn.addEventListener('click', function () {
        const phone = (KBIL.CONFIG && KBIL.CONFIG.phone) || '+7 (7142) 55-04-11';
        if (KBIL.copyText) KBIL.copyText(phone);
        if (KBIL.toast) KBIL.toast(KBIL.t('camp_copied'));
      });
    }
  });
})();
