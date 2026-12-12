/* Ulver Financial — Vanilla JavaScript Enhancements
 * Handles slider, mobile nav, scroll bar, accordions, breadcrumbs back-link,
 * cookie consent, and consent-aware GTM/GA4 click & lead tracking (no PII, no scroll tracking).
 */
(function () {
  'use strict';

  var CONSENT_KEY = 'uf_cookie_consent_v1';
  window.dataLayer = window.dataLayer || [];

  function getConsent() {
    try {
      return localStorage.getItem(CONSENT_KEY);
    } catch (e) {
      return null;
    }
  }

  function setConsent(value) {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch (e) {}
    var granted = value === 'accepted' ? 'granted' : 'denied';
    window.dataLayer.push({
      event: 'consent_update',
      analytics_storage: granted
    });
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: granted,
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
    }
  }

  function pushEvent(name, params) {
    if (getConsent() !== 'accepted') return;
    var payload = Object.assign({ event: name }, params || {});
    window.dataLayer.push(payload);
  }

  // 1. Automatic copyright year
  var yearEls = document.querySelectorAll('[data-current-year]');
  var currentYear = String(new Date().getFullYear());
  yearEls.forEach(function (el) {
    el.textContent = currentYear;
  });

  // 2. Cookie consent banner
  var banner = document.getElementById('cookie-banner');
  if (banner) {
    var existing = getConsent();
    if (!existing) {
      banner.hidden = false;
    } else if (existing === 'accepted') {
      setConsent('accepted');
    }
    var acceptBtn = banner.querySelector('[data-cookie-accept]');
    var declineBtn = banner.querySelector('[data-cookie-decline]');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () {
        setConsent('accepted');
        banner.hidden = true;
      });
    }
    if (declineBtn) {
      declineBtn.addEventListener('click', function () {
        setConsent('declined');
        banner.hidden = true;
      });
    }
  }

  // 3. Phone & email click tracking (separate events, no PII)
  document.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (href.indexOf('tel:') === 0) {
      pushEvent('phone_click', {
        event_category: 'contact',
        link_location: link.getAttribute('data-track-loc') || 'page'
      });
    } else if (href.indexOf('mailto:') === 0) {
      pushEvent('email_click', {
        event_category: 'contact',
        link_location: link.getAttribute('data-track-loc') || 'page'
      });
    }
  });

  // 4. Reliable AI Contact Flow consultation lead tracking (no form answers / PII)
  var leadTracked = false;
  window.addEventListener('message', function (event) {
    if (!event || !event.origin || event.origin.indexOf('aicontactflow.com') === -1) return;
    var data = event.data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch (err) { return; }
    }
    if (!data || typeof data !== 'object') return;
    var type = String(data.type || data.event || data.status || '').toLowerCase();
    if (!leadTracked && (type.indexOf('submit') !== -1 || type.indexOf('success') !== -1 || data.submitted === true)) {
      leadTracked = true;
      pushEvent('consultation_lead', {
        event_category: 'lead',
        form_source: 'aicontactflow',
        page_path: window.location.pathname
      });
    }
  });

  // 5. Mobile navigation drawer
  var menuBtn = document.querySelector('[data-menu-toggle]');
  var drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    var setDrawer = function (open) {
      drawer.hidden = !open;
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    menuBtn.addEventListener('click', function () {
      setDrawer(drawer.hidden);
    });
    drawer.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setDrawer(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.hidden) setDrawer(false);
    });
  }

  // 6. Mobile fixed bottom bar on scroll (hidden at top)
  var mobileBar = document.querySelector('[data-mobile-bar]');
  if (mobileBar) {
    var onScroll = function () {
      var show = window.scrollY > 120;
      mobileBar.classList.toggle('is-visible', show);
      mobileBar.setAttribute('aria-hidden', show ? 'false' : 'true');
      document.body.classList.toggle('has-mobile-bar', show);
      mobileBar.querySelectorAll('a').forEach(function (a) {
        a.setAttribute('tabindex', show ? '0' : '-1');
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // 7. Three-panel Hero Slider
  var slider = document.querySelector('[data-hero-slider]');
  if (slider) {
    var slides = Array.prototype.slice.call(slider.querySelectorAll('[data-slide]'));
    var dots = Array.prototype.slice.call(slider.querySelectorAll('[data-slide-dot]'));
    var counter = slider.querySelector('[data-slide-counter]');
    var live = slider.querySelector('[data-slide-live]');
    var pauseBtn = slider.querySelector('[data-slider-pause]');
    var prevBtn = slider.querySelector('[data-slider-prev]');
    var nextBtn = slider.querySelector('[data-slider-next]');
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var index = 0;
    var paused = reduced;
    var timer = null;

    var renderSlide = function (nextIdx) {
      index = (nextIdx + slides.length) % slides.length;
      slides.forEach(function (s, idx) {
        var active = idx === index;
        s.classList.toggle('is-active', active);
        s.setAttribute('aria-hidden', active ? 'false' : 'true');
        s.querySelectorAll('a, button').forEach(function (el) {
          el.setAttribute('tabindex', active ? '0' : '-1');
        });
      });
      dots.forEach(function (d, idx) {
        d.setAttribute('aria-current', idx === index ? 'true' : 'false');
      });
      if (counter) counter.textContent = '0' + (index + 1) + ' / 0' + slides.length;
      if (live) live.textContent = 'Slide ' + (index + 1) + ' of ' + slides.length;
    };

    var schedule = function () {
      if (timer) clearTimeout(timer);
      if (!paused && !reduced) {
        timer = setTimeout(function () {
          renderSlide(index + 1);
          schedule();
        }, 7000);
      }
    };

    var updatePauseUI = function () {
      if (!pauseBtn) return;
      pauseBtn.disabled = reduced;
      pauseBtn.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
      pauseBtn.innerHTML = paused
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    };

    dots.forEach(function (d, idx) {
      d.addEventListener('click', function () {
        renderSlide(idx);
        schedule();
      });
    });
    if (prevBtn) prevBtn.addEventListener('click', function () { renderSlide(index - 1); schedule(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { renderSlide(index + 1); schedule(); });
    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        if (reduced) return;
        paused = !paused;
        updatePauseUI();
        schedule();
      });
    }
    slider.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); renderSlide(index - 1); schedule(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); renderSlide(index + 1); schedule(); }
    });

    renderSlide(0);
    updatePauseUI();
    schedule();
  }

  // 8. Accessible FAQ accordions
  document.querySelectorAll('[data-faq-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panelId = btn.getAttribute('aria-controls');
      var panel = panelId ? document.getElementById(panelId) : null;
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      var icon = btn.querySelector('.faq-icon');
      if (icon) icon.textContent = expanded ? '+' : '−';
      if (panel) panel.hidden = expanded;
    });
  });

  // 9. Dynamic "Back to [page name]" link on interior pages
  var backLink = document.querySelector('[data-back-link]');
  if (backLink && document.referrer) {
    try {
      var refUrl = new URL(document.referrer);
      if (refUrl.origin === window.location.origin && refUrl.pathname !== window.location.pathname) {
        var refPath = refUrl.pathname.replace(/index\.html$/, '');
        if (!refPath.endsWith('/')) refPath += '/';
        var knownMap = {
          '/': 'Home',
          '/about/': 'About',
          '/services/': 'Services',
          '/contact/': 'Contact',
          '/service-areas/': 'Service Areas',
          '/privacy/': 'Privacy Policy',
          '/services/certified-public-accountant/': 'Certified Public Accountant',
          '/services/accountant/': 'Accountant',
          '/services/tax-consultant/': 'Tax Consultant',
          '/services/accounting-firm/': 'Accounting Firm'
        };
        var label = knownMap[refPath];
        if (!label && refPath.indexOf('/service-areas/') === 0) {
          var parts = refPath.split('/').filter(Boolean);
          if (parts.length === 3) {
            label = parts[2].split('-').map(function (w) {
              return w === 'by' || w === 'the' ? w : w.charAt(0).toUpperCase() + w.slice(1);
            }).join(' ');
          }
        }
        if (label) {
          backLink.setAttribute('href', refPath);
          var textSpan = backLink.querySelector('[data-back-label]');
          if (textSpan) textSpan.textContent = 'Back to ' + label;
        }
      }
    } catch (e) {}
  }
})();
