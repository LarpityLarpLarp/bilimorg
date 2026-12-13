/* ==========================================================================
   Kostanay BIL v2 — Academics & Exam Registry Controller (academics.html)
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});
  let activeFilter = 'ALL';

  function renderRegistry() {
    const tbody = document.getElementById('exam-registry-body');
    if (!tbody || !KBIL.EXAM_REGISTRY) return;

    const lang = KBIL.i18n.getLang();
    const list = KBIL.EXAM_REGISTRY.filter(function (item) {
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'LANG') return item.code === 'PET' || item.code === 'TSS';
      return item.code === activeFilter;
    });

    tbody.innerHTML = list.map(function (ex) {
      const full = (ex.fullName && (ex.fullName[lang] || ex.fullName.ru)) || '';
      const grades = (ex.grades && (ex.grades[lang] || ex.grades.ru)) || '';
      const rules = (ex.rules && (ex.rules[lang] || ex.rules.ru)) || '';
      return (
        '<tr>' +
          '<td>' +
            '<strong style="color:var(--ink-strong);display:block">' + KBIL.esc(ex.name) + '</strong>' +
            '<span class="muted" style="font-size:.78rem">' + KBIL.esc(full) + '</span>' +
          '</td>' +
          '<td class="mono" style="white-space:nowrap">' + KBIL.esc(ex.date) + '</td>' +
          '<td>' + KBIL.esc(grades) + '</td>' +
          '<td class="muted">' + KBIL.esc(rules) + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function bindFilters() {
    const bar = document.getElementById('exam-filter-bar');
    if (!bar) return;
    bar.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-exam-filter]');
      if (!btn) return;
      activeFilter = btn.getAttribute('data-exam-filter') || 'ALL';
      bar.querySelectorAll('.chip').forEach(function (c) {
        c.classList.toggle('active', c === btn);
      });
      renderRegistry();
    });
  }

  document.addEventListener('kbil:lang', renderRegistry);
  document.addEventListener('DOMContentLoaded', function () {
    bindFilters();
    renderRegistry();
  });
})();
