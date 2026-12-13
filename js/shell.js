/* ==========================================================================
   Kostanay BIL v2.2 — Public Editorial Shell + Instant Zero-Freeze Navigation
   Separates Public Pages (Home / Academics / Campus) from standalone Student Hub
   ========================================================================== */
(function () {
  'use strict';

  const KBIL = (window.KBIL = window.KBIL || {});

  /* Global Toast */
  let toastTimer = null;
  KBIL.toast = function (msg) {
    let el = document.getElementById('kbil-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'kbil-toast';
      el.className = 'site-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = String(msg || '');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 3000);
  };

  /* Helper: 3-Position Theme Switcher HTML */
  KBIL.renderThemeSwitcher = function (compact) {
    const mode = KBIL.theme.getMode();
    const items = [
      { id: 'system', icon: 'monitor', label: KBIL.t('theme_system') },
      { id: 'light', icon: 'sun', label: KBIL.t('theme_light') },
      { id: 'dark', icon: 'moon', label: KBIL.t('theme_dark') },
    ];
    return (
      '<div class="seg-group" role="group" aria-label="Theme">' +
      items.map(function (it) {
        return (
          '<button type="button" class="seg-btn' + (mode === it.id ? ' active' : '') + '" data-theme-set="' + it.id + '" title="' + KBIL.esc(it.label) + '">' +
          KBIL.icon(it.icon) +
          (compact ? '' : '<span>' + KBIL.esc(it.label) + '</span>') +
          '</button>'
        );
      }).join('') +
      '</div>'
    );
  };

  /* Helper: Trilingual KZ / RU / EN Switcher HTML */
  KBIL.renderLangSwitcher = function () {
    const lang = KBIL.i18n.getLang();
    return (
      '<div class="seg-group" role="group" aria-label="Language">' +
      ['kz', 'ru', 'en'].map(function (code) {
        return (
          '<button type="button" class="seg-btn' + (lang === code ? ' active' : '') + '" data-lang-set="' + code + '">' +
          code.toUpperCase() +
          '</button>'
        );
      }).join('') +
      '</div>'
    );
  };

  /* Sync theme buttons in-place without rebuilding header/sidebar DOM */
  function syncThemeControlsInPlace() {
    const mode = KBIL.theme.getMode();
    document.querySelectorAll('.seg-group [data-theme-set]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-theme-set') === mode);
    });
  }

  /* ========================================================================
     Unified 2-Tab Official Auth Panel (BilimClass | bil.org.kz)
     Used by Homepage Card, Hub Gate, and Frosted Auth Modal
     ======================================================================== */
  KBIL.mountAuthPanel = function (container, opts) {
    if (!container) return;
    const options = opts || {};
    const uid = options.idPrefix || ('ap-' + Math.random().toString(36).slice(2, 7));
    const compact = Boolean(options.compact);

    let tab = options.initialTab === 'bilorg' ? 'bilorg' : 'bilim';
    let rememberMe = true;
    let errorMsg = '';
    let errorCode = '';
    let prefillBilim = '';
    let prefillBilOrg = '';

    function render() {
      const tabsHtml =
        '<div class="auth-provider-tabs" role="tablist">' +
          '<button type="button" class="auth-provider-tab' + (tab === 'bilim' ? ' active' : '') + '" data-ap-tab="bilim">' +
            KBIL.esc(KBIL.t('auth_tab_bilim')) +
          '</button>' +
          '<button type="button" class="auth-provider-tab' + (tab === 'bilorg' ? ' active' : '') + '" data-ap-tab="bilorg">' +
            KBIL.esc(KBIL.t('auth_tab_bilorg')) +
          '</button>' +
        '</div>';

      const isServerBlocked = tab === 'bilim' && (
        errorCode === 'CLOUDFLARE_BLOCKED' ||
        errorCode === 'TURNSTILE_REQUIRED' ||
        errorCode === 'UPSTREAM_TIMEOUT' ||
        errorCode === 'UPSTREAM_UNAVAILABLE'
      );

      const errorHtml = errorMsg
        ? '<div class="home-auth-error" style="margin-bottom:12px">' +
            '<div>' + KBIL.esc(errorMsg) + '</div>' +
            (isServerBlocked
              ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
                  '<button type="button" class="btn btn-primary btn-sm" id="' + uid + '-err-bilorg">' +
                    KBIL.icon('award') + ' ' + KBIL.esc(KBIL.t('auth_switch_bilorg')) +
                  '</button>' +
                  '<button type="button" class="btn btn-secondary btn-sm" id="' + uid + '-err-guest">' +
                    KBIL.icon('user') + ' ' + KBIL.esc(KBIL.t('auth_btn_guest')) +
                  '</button>' +
                  '<a class="btn btn-ghost btn-sm" href="https://www.bilimclass.kz/" target="_blank" rel="noopener">' +
                    KBIL.icon('externalLink') + ' ' + KBIL.esc(KBIL.t('auth_open_bilim_official')) +
                  '</a>' +
                '</div>'
              : '') +
          '</div>'
        : '';

      const gridCls = compact ? 'home-auth-grid' : 'home-auth-form';
      const isBilOrg = tab === 'bilorg';

      const bodyHtml =
        errorHtml +
        '<form id="' + uid + '-form" class="home-auth-form">' +
          '<div class="' + gridCls + '">' +
            '<div class="field">' +
              '<label for="' + uid + '-login">' + KBIL.esc(KBIL.t(isBilOrg ? 'auth_bilorg_login_lbl' : 'auth_login_lbl')) + '</label>' +
              '<input class="input" id="' + uid + '-login" type="text"' +
                (isBilOrg ? ' inputmode="numeric"' : '') +
                ' autocomplete="username" autocapitalize="none" spellcheck="false"' +
                ' value="' + KBIL.esc(isBilOrg ? prefillBilOrg : prefillBilim) + '"' +
                ' placeholder="' + KBIL.esc(KBIL.t(isBilOrg ? 'auth_bilorg_login_ph' : 'auth_login_ph')) + '" required>' +
            '</div>' +
            '<div class="field">' +
              '<label for="' + uid + '-pass">' + KBIL.esc(KBIL.t('auth_pass_lbl')) + '</label>' +
              '<input class="input" id="' + uid + '-pass" type="password" autocomplete="current-password" required>' +
            '</div>' +
          '</div>' +
          '<label class="auth-remember-row" style="display:inline-flex;align-items:center;gap:8px;font-size:.8rem;color:var(--ink-muted);cursor:pointer;user-select:none">' +
            '<input type="checkbox" id="' + uid + '-remember"' + (rememberMe ? ' checked' : '') + '>' +
            '<span>' + KBIL.esc(KBIL.t('auth_remember')) + '</span>' +
          '</label>' +
          (isBilOrg
            ? '<p class="muted" style="font-size:.77rem;margin:0">' + KBIL.esc(KBIL.t('auth_bilorg_hint')) + '</p>'
            : '') +
          '<div class="home-auth-actions" style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="submit" class="btn btn-primary" id="' + uid + '-submit" style="flex:1;min-height:42px">' +
              KBIL.icon(isBilOrg ? 'award' : 'logIn') + ' ' + KBIL.esc(KBIL.t(isBilOrg ? 'auth_bilorg_submit' : 'auth_btn_submit')) +
            '</button>' +
            '<button type="button" class="btn btn-secondary" id="' + uid + '-guest" style="min-height:42px">' +
              KBIL.icon('user') + ' ' + KBIL.esc(KBIL.t('auth_btn_guest')) +
            '</button>' +
          '</div>' +
        '</form>';

      container.innerHTML = tabsHtml + bodyHtml;

      /* Tab Switching */
      container.querySelectorAll('[data-ap-tab]').forEach(function (btn) {
        btn.onclick = function () {
          const inp = document.getElementById(uid + '-login');
          if (inp) {
            if (tab === 'bilorg') prefillBilOrg = inp.value;
            else prefillBilim = inp.value;
          }
          const remEl = document.getElementById(uid + '-remember');
          if (remEl) rememberMe = remEl.checked;
          tab = btn.getAttribute('data-ap-tab') === 'bilorg' ? 'bilorg' : 'bilim';
          errorMsg = '';
          errorCode = '';
          render();
        };
      });

      /* Guest Demo */
      function enterDemo() {
        KBIL.auth.loginGuestDemo(true);
        KBIL.toast(KBIL.t('auth_welcome_demo'));
        if (typeof options.onSuccess === 'function') options.onSuccess('guest_demo');
      }
      const guestBtn = document.getElementById(uid + '-guest');
      if (guestBtn) guestBtn.onclick = enterDemo;
      const errGuest = document.getElementById(uid + '-err-guest');
      if (errGuest) errGuest.onclick = enterDemo;

      /* Switch to bil.org.kz on BilimClass server error */
      const errBilOrg = document.getElementById(uid + '-err-bilorg');
      if (errBilOrg) {
        errBilOrg.onclick = function () {
          tab = 'bilorg';
          errorMsg = '';
          errorCode = '';
          render();
        };
      }

      /* Form Submit — Real BilimClass or Real bil.org.kz */
      const form = document.getElementById(uid + '-form');
      if (form) {
        form.onsubmit = async function (e) {
          e.preventDefault();
          const btn = document.getElementById(uid + '-submit');
          const lg = document.getElementById(uid + '-login').value;
          const pw = document.getElementById(uid + '-pass').value;
          const remEl = document.getElementById(uid + '-remember');
          rememberMe = remEl ? remEl.checked : true;

          if (tab === 'bilorg') prefillBilOrg = lg;
          else prefillBilim = lg;

          if (btn) {
            btn.disabled = true;
            btn.textContent = KBIL.t('auth_btn_loading');
          }
          errorMsg = '';
          errorCode = '';

          const res = tab === 'bilorg'
            ? await KBIL.auth.connectBilOrg({ login: lg, password: pw, rememberMe })
            : await KBIL.auth.loginBilimClass({ login: lg, password: pw, rememberMe });

          if (res.ok) {
            KBIL.toast(KBIL.t(tab === 'bilorg' ? 'auth_welcome_bilorg' : 'auth_welcome_live'));
            if (typeof options.onSuccess === 'function') options.onSuccess(tab);
          } else {
            errorMsg = res.error;
            errorCode = res.code || '';
            render();
          }
        };
      }
    }

    render();
  };

  /* ========================================================================
     Frosted Auth Modal (wraps KBIL.mountAuthPanel)
     ======================================================================== */
  function ensureAuthModal() {
    let wrap = document.getElementById('kbil-auth-modal');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'kbil-auth-modal';
      wrap.className = 'modal-backdrop';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      document.body.appendChild(wrap);
      wrap.addEventListener('click', function (e) {
        if (e.target === wrap) KBIL.closeAuthModal();
      });
    }
    return wrap;
  }

  KBIL.openAuthModal = function (initialMode) {
    const wrap = ensureAuthModal();
    wrap.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head">' +
          '<div>' +
            '<h3>' + KBIL.esc(KBIL.t('home_auth_title')) + '</h3>' +
            '<p class="muted" style="font-size:.82rem;margin-top:4px">' + KBIL.esc(KBIL.t('home_auth_sub')) + '</p>' +
          '</div>' +
          '<button type="button" class="icon-btn" id="kbil-modal-close" aria-label="Close">' + KBIL.icon('x') + '</button>' +
        '</div>' +
        '<div id="kbil-modal-auth-mount"></div>' +
      '</div>';

    document.getElementById('kbil-modal-close').onclick = KBIL.closeAuthModal;
    KBIL.mountAuthPanel(document.getElementById('kbil-modal-auth-mount'), {
      idPrefix: 'km',
      initialTab: initialMode === 'bilorg' ? 'bilorg' : 'bilim',
      compact: false,
      onSuccess: function () {
        KBIL.closeAuthModal();
        if (document.body.getAttribute('data-page') !== 'hub') {
          renderPublicShell();
        }
      },
    });
    wrap.classList.add('open');
    document.body.classList.add('modal-open');
  };

  KBIL.closeAuthModal = function () {
    const wrap = document.getElementById('kbil-auth-modal');
    if (wrap) wrap.classList.remove('open');
    document.body.classList.remove('modal-open');
  };

  function closeMobileDrawer() {
    const mobDrawer = document.getElementById('hdr-mobile-drawer');
    const mobToggle = document.getElementById('hdr-mobile-toggle');
    if (mobDrawer) mobDrawer.classList.remove('open');
    if (mobToggle) mobToggle.setAttribute('aria-expanded', 'false');
  }

  /* ========================================================================
     Public Top Header & Footer (Student Hub separated as right-side App CTA)
     ======================================================================== */
  function renderPublicShell() {
    if (document.body.classList.contains('hub-app-body')) return;

    const top = document.getElementById('site-shell-top');
    const bottom = document.getElementById('site-shell-bottom');
    const page = document.body.getAttribute('data-page') || 'home';
    const lang = KBIL.i18n.getLang();
    const session = KBIL.auth.getSession();

    const publicNavItems = [
      { id: 'home', href: 'index.html', label: KBIL.t('nav_home') },
      { id: 'academics', href: 'academics.html', label: KBIL.t('nav_academics') },
      { id: 'campus', href: 'campus.html', label: KBIL.t('nav_campus') },
    ];

    if (top) {
      top.innerHTML =
        '<header class="site-header">' +
          '<div class="container header-inner">' +
            '<a class="brand-link" href="index.html">' +
              KBIL.logoHtml(34) +
              '<span class="brand-wordmark">' + KBIL.esc(KBIL.CONFIG.brandName[lang] || 'Қостанай БИЛ') + '</span>' +
            '</a>' +
            '<nav class="main-nav" aria-label="Main">' +
              publicNavItems.map(function (n) {
                return '<a class="nav-link' + (page === n.id ? ' active' : '') + '" href="' + n.href + '">' + KBIL.esc(n.label) + '</a>';
              }).join('') +
            '</nav>' +
            '<div class="header-actions">' +
              '<div class="hdr-desktop-only">' + KBIL.renderThemeSwitcher(true) + '</div>' +
              '<div class="hdr-desktop-only">' + KBIL.renderLangSwitcher() + '</div>' +
              '<span class="header-sep" aria-hidden="true"></span>' +
              (session
                ? '<a class="profile-btn" href="hub.html" title="' + KBIL.esc(KBIL.t('nav_open_hub')) + '">' +
                    '<span class="avatar-circle">' + KBIL.esc(session.profile.initials) + '</span>' +
                    '<span>' + KBIL.esc(KBIL.t('nav_hub')) + ' · ' + KBIL.esc(session.profile.gradeLabel) + '</span>' +
                  '</a>'
                : '<a class="hub-launch-btn" href="hub.html">' +
                    '<span>' + KBIL.esc(KBIL.t('nav_hub')) + '</span>' +
                    KBIL.icon('arrowRight') +
                  '</a>') +
              '<button type="button" class="mobile-menu-btn" id="hdr-mobile-toggle" aria-label="Menu" aria-expanded="false">' + KBIL.icon('menu') + '</button>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<div class="mobile-drawer" id="hdr-mobile-drawer">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
            KBIL.renderThemeSwitcher(false) +
            KBIL.renderLangSwitcher() +
          '</div>' +
          '<nav class="mobile-drawer-nav">' +
            publicNavItems.map(function (n) {
              return '<a class="nav-link' + (page === n.id ? ' active' : '') + '" href="' + n.href + '">' + KBIL.esc(n.label) + '</a>';
            }).join('') +
          '</nav>' +
          '<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">' +
            '<a class="btn btn-primary" href="hub.html" style="width:100%">' +
              KBIL.esc(KBIL.t('nav_open_hub')) + ' ' + KBIL.icon('arrowRight') +
            '</a>' +
          '</div>' +
        '</div>';

      const mobToggle = document.getElementById('hdr-mobile-toggle');
      const mobDrawer = document.getElementById('hdr-mobile-drawer');
      if (mobToggle && mobDrawer) {
        mobToggle.onclick = function () {
          const nextOpen = !mobDrawer.classList.contains('open');
          mobDrawer.classList.toggle('open', nextOpen);
          mobToggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        };
        mobDrawer.querySelectorAll('a').forEach(function (link) {
          link.addEventListener('click', closeMobileDrawer);
        });
      }
    }

    if (bottom) {
      bottom.innerHTML =
        '<footer class="site-footer">' +
          '<div class="container">' +
            '<div class="footer-grid">' +
              '<div class="footer-col">' +
                '<a class="brand-link" href="index.html">' +
                  KBIL.logoHtml(32) +
                  '<span class="brand-wordmark">' + KBIL.esc(KBIL.CONFIG.brandName[lang] || 'Қостанай БИЛ') + '</span>' +
                '</a>' +
                '<p class="muted" style="margin-top:10px;font-size:.84rem;max-width:340px">' + KBIL.esc(KBIL.t('footer_desc')) + '</p>' +
              '</div>' +
              '<div class="footer-col">' +
                '<h4>' + KBIL.esc(KBIL.t('footer_pages')) + '</h4>' +
                '<ul class="footer-links">' +
                  publicNavItems.map(function (n) {
                    return '<li><a href="' + n.href + '">' + KBIL.esc(n.label) + '</a></li>';
                  }).join('') +
                  '<li><a href="hub.html">' + KBIL.esc(KBIL.t('nav_hub')) + '</a></li>' +
                '</ul>' +
              '</div>' +
              '<div class="footer-col">' +
                '<h4>' + KBIL.esc(KBIL.t('footer_contacts')) + '</h4>' +
                '<ul class="footer-links">' +
                  '<li>' + KBIL.esc(KBIL.t('footer_addr')) + '</li>' +
                  '<li><a href="tel:+77142550411">+7 (7142) 55-04-11</a></li>' +
                  '<li><a href="https://bil.org.kz" target="_blank" rel="noopener">bil.org.kz</a> · <a href="https://www.bilimclass.kz" target="_blank" rel="noopener">bilimclass.kz</a></li>' +
                '</ul>' +
              '</div>' +
            '</div>' +
            '<div class="footer-bottom">' +
              '<span>' + KBIL.esc(KBIL.t('footer_copy')) + '</span>' +
              '<span class="mono">08:30–16:15 · Кітап оқу 10:05–10:30 · Junior 12:00–12:50 · Senior 13:00–13:50</span>' +
            '</div>' +
          '</div>' +
        '</footer>';
    }
  }

  document.addEventListener('click', function (e) {
    const mobDrawer = document.getElementById('hdr-mobile-drawer');
    if (mobDrawer && mobDrawer.classList.contains('open')) {
      if (!e.target.closest('#hdr-mobile-drawer') && !e.target.closest('#hdr-mobile-toggle')) {
        closeMobileDrawer();
      }
    }

    const themeBtn = e.target.closest('[data-theme-set]');
    if (themeBtn) {
      KBIL.theme.set(themeBtn.getAttribute('data-theme-set'));
      return;
    }
    const langBtn = e.target.closest('[data-lang-set]');
    if (langBtn) {
      KBIL.i18n.setLang(langBtn.getAttribute('data-lang-set'));
      return;
    }
    const openAuthBtn = e.target.closest('[data-open-auth]');
    if (openAuthBtn) {
      closeMobileDrawer();
      KBIL.openAuthModal(openAuthBtn.getAttribute('data-open-auth') || 'bilim');
      return;
    }

    /* Abort any in-flight background requests before navigating so page jumps are instant */
    const anchor = e.target.closest('a[href]');
    if (anchor && !anchor.target && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      const href = anchor.getAttribute('href') || '';
      if (href && !href.startsWith('#') && !/^(https?:|mailto:|tel:)/i.test(href)) {
        if (KBIL.abortPendingBackground) KBIL.abortPendingBackground();
      }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      KBIL.closeAuthModal();
      closeMobileDrawer();
    }
  });

  /* In-place theme sync prevents header/footer DOM rebuilds on theme switch */
  document.addEventListener('kbil:theme', syncThemeControlsInPlace);
  document.addEventListener('kbil:lang', function () {
    KBIL.i18n.apply();
    renderPublicShell();
  });
  document.addEventListener('kbil:auth', renderPublicShell);

  document.addEventListener('DOMContentLoaded', function () {
    KBIL.i18n.apply();
    renderPublicShell();
  });

  KBIL.renderPublicShell = renderPublicShell;
})();
