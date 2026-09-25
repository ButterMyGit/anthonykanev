(function () {
  'use strict';

  var doc = document.documentElement;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  // scalloped shapes in the spirit of Material 3 Expressive
  var SHAPES = { cookie12: [12, 0.06], cookie8: [8, 0.1], clover4: [4, 0.22], burst: [16, 0.045] };
  $$('path[data-shape]').forEach(function (p) {
    var s = SHAPES[p.getAttribute('data-shape')];
    if (!s) return;
    var n = s[0], a = s[1], steps = 160, d = '';
    for (var i = 0; i < steps; i++) {
      var t = (i / steps) * Math.PI * 2;
      var r = (48 * (1 + a * Math.cos(n * t))) / (1 + a);
      d += (i ? 'L' : 'M') + (50 + r * Math.cos(t - Math.PI / 2)).toFixed(2) + ' ' + (50 + r * Math.sin(t - Math.PI / 2)).toFixed(2);
    }
    p.setAttribute('d', d + 'Z');
  });

  window.AKWidgets && window.AKWidgets.init();
  var graph = window.AKGraph && window.AKGraph.init();

  var replay = $('#replay-intro');
  if (replay) replay.addEventListener('click', function () { window.AKIntro && window.AKIntro.replay(); });

  // top bar shadow
  var bar = $('#topbar');
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      bar.classList.toggle('scrolled', window.scrollY > 8);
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

    var links = {};
    $$('.topnav a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var nav = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        $$('.topnav a.active').forEach(function (x) { x.classList.remove('active'); });
        var id = en.target.id === 'activities' ? 'education' : en.target.id;
        if (links[id]) links[id].classList.add('active');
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
