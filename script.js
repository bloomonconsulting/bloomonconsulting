// Bloom On Consulting - shared behavior
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  if (!reduce) root.classList.add('js-motion');

  // Nav line appears once the page scrolls
  var nav = document.getElementById('nav');
  if (nav) {
    var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Full-screen mobile menu with scroll lock
  var ham = document.getElementById('hamburger');
  var links = document.getElementById('navLinks');
  if (ham && links) {
    var setMenu = function (open) {
      links.classList.toggle('open', open);
      ham.classList.toggle('open', open);
      ham.setAttribute('aria-expanded', open);
      ham.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    ham.addEventListener('click', function () { setMenu(!links.classList.contains('open')); });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });
  }

  // FAQ accordion
  document.querySelectorAll('.q-item').forEach(function (item) {
    var btn = item.querySelector('.q-btn');
    var ans = item.querySelector('.q-a');
    if (!btn || !ans) return;
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function () {
      var isOpen = item.classList.contains('open');
      document.querySelectorAll('.q-item').forEach(function (i) {
        i.classList.remove('open');
        var b = i.querySelector('.q-btn');
        if (b) b.setAttribute('aria-expanded', 'false');
        var a = i.querySelector('.q-a');
        if (a) a.style.maxHeight = null;
      });
      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        ans.style.maxHeight = ans.scrollHeight + 'px';
      }
    });
  });

  // ---- Motion: the bloom travels between stops, the stem grows, underlines draw ----
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var visible = function (el) { return el.offsetParent !== null; };

  var live = document.getElementById('bloomLive');
  var liveHome = live ? live.parentNode : null;
  var spinners = [].slice.call(document.querySelectorAll('.scroll-spin'));
  var stemGrid = document.querySelector('.how-grid');
  var stemPath = stemGrid ? stemGrid.querySelector('.stem path') : null;
  var stops = [], base = 0, vh = window.innerHeight, pointerTurn = 0, lastSize = 0;

  var measure = function () {
    vh = window.innerHeight;
    if (!live || reduce) return;
    stops = [].slice.call(document.querySelectorAll('[data-bloom-stop]')).filter(visible).map(function (el) {
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY, s: r.width };
    });
    if (!stops.length) {
      // No stops on screen (for example the home page is hidden): put the bloom back where it started.
      if (live.parentNode !== liveHome) liveHome.appendChild(live);
      live.classList.remove('is-live');
      live.style.cssText = '';
      return;
    }
    base = 0;
    stops.forEach(function (s, i) {
      base = Math.max(base, s.s);
      s.key = i === 0 ? Math.max(0, Math.min(s.y - vh / 2, 0)) : Math.max(stops[i - 1].key + 1, s.y - vh / 2);
    });
    if (live.parentNode !== document.body) document.body.appendChild(live);
    live.classList.add('is-live');
    lastSize = 0;
  };

  var update = function () {
    var y = window.scrollY;
    if (live && !reduce && stops.length) {
      var i = 0;
      while (i < stops.length - 1 && y >= stops[i + 1].key) i++;
      var a = stops[i], b = stops[i + 1], t = 0;
      if (b) {
        var win = Math.min(b.key - a.key, vh * 0.9);
        t = ease(clamp((y - (b.key - win)) / win));
      } else { b = a; }
      var x = a.x + (b.x - a.x) * t;
      var yy = (a.y - y) + ((b.y - y) - (a.y - y)) * t;
      var s = a.s + (b.s - a.s) * t;
      // Size the bloom itself and land it on whole pixels, so the drawing stays sharp at every stop
      var size = Math.round(s);
      if (size !== lastSize) { live.style.width = live.style.height = size + 'px'; lastSize = size; }
      live.style.transform = 'translate(' + Math.round(x - size / 2) + 'px,' + Math.round(yy - size / 2) + 'px)';
      live.style.setProperty('--rot', (y * 0.09 + pointerTurn).toFixed(2));
    }
    if (!reduce) {
      for (var k = 0; k < spinners.length; k++) spinners[k].style.setProperty('--spin', (y * 0.05).toFixed(2));
      if (stemPath && visible(stemGrid)) {
        var r = stemGrid.getBoundingClientRect();
        stemPath.style.strokeDashoffset = 1 - clamp((vh * 0.72 - r.top) / r.height);
      }
    }
  };

  var ticking = false;
  var requestUpdate = function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  };
  var refresh = function () { measure(); update(); };
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  refresh();

  // The bloom turns a little toward the pointer on screens with a mouse
  if (live && !reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', function (e) {
      pointerTurn = (e.clientX / window.innerWidth - 0.5) * 14 + (e.clientY / vh - 0.5) * 8;
      requestUpdate();
    }, { passive: true });
  }

  // Things that play once when they come into view
  var once = document.querySelectorAll('.mark-line, .beat');
  if (once.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      once.forEach(function (el) { el.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -22% 0px' });
      once.forEach(function (el) { io.observe(el); });
    }
  }

  // Book button that stays visible on phones after scrolling
  var bookLink = document.querySelector('.nav-cta a.btn');
  if (bookLink) {
    var mb = bookLink.cloneNode(true);
    mb.className = 'btn btn-gold mobile-book';
    mb.setAttribute('aria-hidden', 'true');
    mb.setAttribute('tabindex', '-1');
    document.body.appendChild(mb);
    var bookBand = document.getElementById('book');
    var bandVisible = false;
    if (bookBand && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { bandVisible = en[0].isIntersecting; toggleMb(); }).observe(bookBand);
    }
    var toggleMb = function () { mb.classList.toggle('show', window.scrollY > 500 && !bandVisible && !document.getElementById('cookieNotice')); };
    window.addEventListener('scroll', toggleMb, { passive: true });
    toggleMb();
  }

  // Count clicks on booking links so it is clear which pages lead to calls
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || typeof window.gtag !== 'function') return;
    var href = a.getAttribute('href') || '';
    if (/(^|\/)book$/.test(href) || href.indexOf('calendar.google.com') !== -1) {
      window.gtag('event', 'book_click', { link_text: (a.textContent || '').trim(), page_path: location.pathname });
    }
  });

  // Current year in the footer
  var yr = document.getElementById('year');
  if (yr) yr.textContent = new Date().getFullYear();

  // Cookie choice for Google Analytics
  var KEY = 'bloomConsent';
  var getChoice = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  var setChoice = function (v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', { analytics_storage: v === 'denied' ? 'denied' : 'granted' });
    }
  };
  var showNotice = function () {
    if (document.getElementById('cookieNotice')) return;
    var box = document.createElement('div');
    box.className = 'cookie-notice';
    box.id = 'cookieNotice';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Cookie choice');
    box.innerHTML = '<p>This site uses Google Analytics cookies to see which pages are helpful. <a href="/privacy">Privacy Policy</a></p>' +
      '<div class="cookie-actions"><button type="button" class="btn btn-outline" data-choice="denied">Decline</button>' +
      '<button type="button" class="btn btn-gold" data-choice="granted">Accept</button></div>';
    box.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        setChoice(b.getAttribute('data-choice'));
        box.remove();
      });
    });
    document.body.appendChild(box);
  };
  if (!getChoice()) showNotice();
  document.querySelectorAll('[data-consent-reset]').forEach(function (b) {
    b.addEventListener('click', function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      showNotice();
    });
  });
})();
