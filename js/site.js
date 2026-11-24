(function () {
  'use strict';

  var doc = document.documentElement;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  // scalloped shapes in the spirit of Material 3 Expressive
  // Every shape uses the same number of points, so any two can morph into each other.
  var SHAPES = { cookie12: [12, 0.06], cookie8: [8, 0.1], cookie6: [6, 0.12], clover4: [4, 0.22], burst: [16, 0.045], circle: [1, 0], sunny: [8, 0.04] };
  function shapePath(name) {
    var s = SHAPES[name];
    if (!s) return null;
    var n = s[0], a = s[1], steps = 160, d = '';
    for (var i = 0; i < steps; i++) {
      var t = (i / steps) * Math.PI * 2;
      var r = (48 * (1 + a * Math.cos(n * t))) / (1 + a);
      d += (i ? 'L' : 'M') + (50 + r * Math.cos(t - Math.PI / 2)).toFixed(2) + ' ' + (50 + r * Math.sin(t - Math.PI / 2)).toFixed(2);
    }
    return d + 'Z';
  }
  window.AKShape = shapePath;
  $$('path[data-shape]').forEach(function (p) {
    var d = shapePath(p.getAttribute('data-shape'));
    if (d) p.setAttribute('d', d);
  });

  // shape morph on hover, where the browser can animate the CSS d property
  var canMorph = window.CSS && CSS.supports && CSS.supports('d', 'path("M0 0")');
  if (canMorph) {
    var MORPH = { cookie12: 'clover4', clover4: 'cookie12', cookie8: 'circle', cookie6: 'sunny', burst: 'cookie6' };
    $$('.now-list li').forEach(function (li) {
      var p = $('path[data-shape]', li);
      if (!p) return;
      var to = shapePath(MORPH[p.getAttribute('data-shape')]);
      if (!to) return;
      li.addEventListener('pointerenter', function () { p.style.d = 'path("' + to + '")'; });
      li.addEventListener('pointerleave', function () { p.style.d = ''; });
    });
  }

  window.AKWidgets && window.AKWidgets.init();
  var graph = window.AKGraph && window.AKGraph.init();

  var replay = $('#replay-intro');
  if (replay) replay.addEventListener('click', function () { window.AKIntro && window.AKIntro.replay(); });

  // top bar shadow
  var bar = $('#topbar');
  var dock = $('#dock');
  var lastY = window.scrollY;
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY;
      bar.classList.toggle('scrolled', y > 8);
      // floating toolbar: tuck away while scrolling down, come back on the way up
      if (dock) {
        if (y > lastY + 6 && y > 300) dock.classList.add('away');
        else if (y < lastY - 6 || y < 300) dock.classList.toggle('away', false);
        if (window.innerHeight + y >= document.documentElement.scrollHeight - 40) dock.classList.toggle('away', false);
      }
      lastY = y;
    });
  }, { passive: true });

  var started = false;
  function start() {
    if (started) return;
    started = true;

    if (!('IntersectionObserver' in window)) {
      $$('[data-view]').forEach(fire);
      graph && graph.start();
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        fire(en.target);
        io.unobserve(en.target);
      });
    }, { threshold: 0.35 });
    $$('[data-view]').forEach(function (el) { io.observe(el); });

    if (graph) {
      var gio = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { graph.start(); gio.disconnect(); }
      }, { threshold: 0.25 });
      gio.observe($('#graph'));
    }

    var navLinks = $$('.topnav a, .dock a');
    // sections without their own nav link highlight the closest one
    var ALIAS = { theslabguy: 'work', activities: 'education' };
    var nav = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = ALIAS[en.target.id] || en.target.id;
        navLinks.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + id;
          a.classList.toggle('active', on);
          if (on) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('main section[id]').forEach(function (s) { nav.observe(s); });
  }

  function fire(el) {
    el.classList.add('in');
    var W = window.AKWidgets || {};
    var kind = el.getAttribute('data-view');
    if (kind === 'mm' && W.mmView) W.mmView();
    if (kind === 'loom' && W.loomView) W.loomView();
    if (kind === 'rack' && W.rackView) W.rackView(el);
  }

  if (doc.classList.contains('intro-pending')) {
    document.addEventListener('ak:intro-reveal', function () { setTimeout(start, 300); }, { once: true });
    setTimeout(function () { if (!doc.classList.contains('intro-pending')) start(); }, 30500);
  } else {
    start();
  }
})();
