/* Copyright 2025-2027 Zaimuddin Hassan & Contributors
 * Skrip kongsi untuk penukar tema (cerah/gelap) dan menu mudah alih dokumentasi nizom RPH.
 */
(function () {
  var STORAGE_KEY = 'nizom_gh_pages_theme';
  var root = document.documentElement;
  var metaScheme = document.querySelector('meta[name="color-scheme"]');
  var themeBtn = document.getElementById('themeToggle');
  var sunIcon = document.getElementById('themeIconSun');
  var moonIcon = document.getElementById('themeIconMoon');
  var mobileBtn = document.getElementById('mobileToggle');
  var navLinks = document.getElementById('navLinks');

  function getSystemScheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function getStoredScheme() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      return val === 'light' || val === 'dark' ? val : null;
    } catch (e) {
      return null;
    }
  }

  function applyScheme(stored) {
    var resolved = stored || getSystemScheme();
    if (metaScheme) {
      metaScheme.content = stored || 'light dark';
    }
    if (stored) {
      root.setAttribute('data-theme', stored);
    } else {
      root.removeAttribute('data-theme');
    }
    if (sunIcon && moonIcon) {
      var isDark = resolved === 'dark';
      sunIcon.style.display = isDark ? 'block' : 'none';
      moonIcon.style.display = isDark ? 'none' : 'block';
    }
    if (themeBtn) {
      themeBtn.setAttribute(
        'aria-label',
        resolved === 'dark' ? 'Tukar kepada tema cerah' : 'Tukar kepada tema gelap'
      );
    }
  }

  applyScheme(getStoredScheme());

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var currentRendered = getStoredScheme() || getSystemScheme();
      var target = currentRendered === 'dark' ? 'light' : 'dark';
      var sys = getSystemScheme();
      try {
        if (target === sys) {
          localStorage.removeItem(STORAGE_KEY);
          applyScheme(null);
        } else {
          localStorage.setItem(STORAGE_KEY, target);
          applyScheme(target);
        }
      } catch (e) {
        applyScheme(target);
      }
    });
  }

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onSystemChange = function () {
      if (!getStoredScheme()) {
        applyScheme(null);
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onSystemChange);
    }
  }

  window.addEventListener('storage', function (ev) {
    if (ev.key === STORAGE_KEY) {
      applyScheme(getStoredScheme());
    }
  });

  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener('click', function () {
      var isOpen = navLinks.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navLinks.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }
})();
