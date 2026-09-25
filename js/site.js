(function () {
  'use strict';

  var doc = document.documentElement;
  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HOVER = window.matchMedia('(hover: hover)').matches;
  var NS = 'http://www.w3.org/2000/svg';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  // ---------- counters ----------
  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var target = parseFloat(el.dataset.count);
    var pre = el.dataset.prefix || '';
    var suf = el.dataset.suffix || '';
    if (REDUCE) { el.textContent = pre + target.toLocaleString('en-US') + suf; return; }
    var dur = target > 1000 ? 1800 : 1200;
    var t0 = performance.now();
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      el.textContent = pre + Math.round(target * e).toLocaleString('en-US') + suf;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ---------- scramble ----------
  var SETS = {
    def: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&',
    hex: '0123456789abcdef',
    flag: 'abcdefghijklmnopqrstuvwxyz0123456789_{}'
  };
  function scramble(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var final = el.textContent;
    if (REDUCE) return;
    var set = SETS[el.dataset.charset] || SETS.def;
    var dur = 900 + final.length * 30;
    var t0 = performance.now();
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      var out = '';
      for (var i = 0; i < final.length; i++) {
        var lock = (i / final.length) * 0.7 + 0.25;
        var ch = final[i];
        if (p >= lock || ch === ' ' || ch === '·') out += ch;
        else out += set[(Math.random() * set.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = final;
    }
    requestAnimationFrame(step);
  }

  // ---------- typing ----------
  function type(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var text = el.dataset.type;
    if (REDUCE) { el.textContent = text; return; }
    var i = 0;
    (function next() {
      el.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(next, 55 + Math.random() * 60);
    })();
  }

  function trigger(root) {
    $$('[data-count]', root).forEach(countUp);
    $$('[data-scramble]', root).forEach(scramble);
    $$('[data-type]', root).forEach(type);
  }

  // ---------- observers ----------
  function initObservers() {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal, .viz').forEach(function (el) { el.classList.add('in', 'live'); });
      trigger(document);
      return;
    }

    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        if (!en.target.querySelector('.viz')) trigger(en.target);
        revealIO.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach(function (el) { revealIO.observe(el); });

    var vizIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          if (!en.target.classList.contains('in')) {
            en.target.classList.add('in');
            var card = en.target.closest('.card') || en.target;
            setTimeout(function () { trigger(card); }, 350);
          }
          en.target.classList.add('live');
        } else {
          en.target.classList.remove('live');
        }
      });
    }, { threshold: 0.35 });
    $$('.viz').forEach(function (el) { vizIO.observe(el); });

    // active nav
    var links = {};
    $$('.site-nav a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = links[en.target.id];
        if (!a) return;
        if (en.isIntersecting) {
          $$('.site-nav a.active').forEach(function (x) { x.classList.remove('active'); });
          a.classList.add('active');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { navIO.observe(s); });
  }

  // ---------- rail ----------
  function initRail() {
    var rail = $('.rail');
    if (!rail) return;
    var ticking = false;
    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? window.scrollY / max : 0;
      rail.style.setProperty('--p', p.toFixed(4));
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // ---------- patch panel ----------
  function initPatch() {
    var panel = $('#patch');
    if (!panel) return;
    var svg = $('#patch-cables');
    var readout = $('#patch-readout');
    var skills = $$('[data-skill]', panel);
    var nodeEls = {};
    $$('[data-node]', panel).forEach(function (b) { nodeEls[b.dataset.node] = b; });
    var links = [];
    skills.forEach(function (s) {
      s.dataset.uses.split(/\s+/).forEach(function (u) {
        if (nodeEls[u]) links.push({ s: s, n: nodeEls[u], path: null, len: 0 });
      });
    });
    var defaultText = readout.innerHTML;
    var pinned = null;
    var active = [];
    var pkts = null;
    var raf = 0;

    function layout() {
      var pr = panel.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + pr.width + ' ' + pr.height);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var g = document.createElementNS(NS, 'g');
      links.forEach(function (l) {
        var a = l.s.getBoundingClientRect();
        var b = l.n.getBoundingClientRect();
        var x1 = a.right - pr.left + 3, y1 = a.top + a.height / 2 - pr.top;
        var x2 = b.left - pr.left - 3, y2 = b.top + b.height / 2 - pr.top;
        var dx = (x2 - x1) * 0.55;
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + (x1 + dx) + ' ' + y1 + ' ' + (x2 - dx) + ' ' + y2 + ' ' + x2 + ' ' + y2);
        g.appendChild(p);
        l.path = p;
        l.len = 0;
      });
      svg.appendChild(g);
      pkts = document.createElementNS(NS, 'g');
      svg.appendChild(pkts);
      if (active.length) apply(active, true);
    }

    function names(list) {
      return list.map(function (x) { return x.textContent.trim(); }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    }

    function apply(sel, keepReadout) {
      active = sel;
      links.forEach(function (l) { l.path.classList.toggle('on', sel.indexOf(l) >= 0); });
      skills.concat(Object.keys(nodeEls).map(function (k) { return nodeEls[k]; })).forEach(function (b) { b.classList.remove('on'); });
      sel.forEach(function (l) { l.s.classList.add('on'); l.n.classList.add('on'); });
      panel.classList.toggle('has-active', sel.length > 0);
      startPackets();
      if (keepReadout) return;
    }

    function showSkill(btn) {
      var sel = links.filter(function (l) { return l.s === btn; });
      apply(sel);
      readout.innerHTML = '<b>' + esc(btn.textContent) + '</b> → ' + esc(names(sel.map(function (l) { return l.n; })).join(', '));
    }
    function showNode(btn) {
      var sel = links.filter(function (l) { return l.n === btn; });
      apply(sel);
      readout.innerHTML = '<b>' + esc(btn.textContent) + '</b> ← ' + sel.length + ' skills: ' + esc(names(sel.map(function (l) { return l.s; })).join(', '));
    }
    function clear() {
      if (pinned) { (pinned.dataset.skill !== undefined ? showSkill : showNode)(pinned); return; }
      apply([]);
      readout.innerHTML = defaultText;
    }
    function esc(s) { return s.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

    function startPackets() {
      cancelAnimationFrame(raf);
      while (pkts && pkts.firstChild) pkts.removeChild(pkts.firstChild);
      if (!active.length || REDUCE) return;
      var dots = active.map(function (l) {
        if (!l.len) l.len = l.path.getTotalLength();
        var c = document.createElementNS(NS, 'rect');
        c.setAttribute('width', 5); c.setAttribute('height', 5); c.setAttribute('rx', 1);
        c.setAttribute('class', 'pkt');
        pkts.appendChild(c);
        return { l: l, c: c, off: Math.random() };
      });
      var t0 = performance.now();
      var dirToNode = active[0] && active.every(function (l) { return l.s === active[0].s; });
      (function loop(now) {
        var base = ((now - t0) / 1400) % 1;
        dots.forEach(function (d) {
          var p = (base + d.off) % 1;
          if (!dirToNode) p = 1 - p;
          var pt = d.l.path.getPointAtLength(p * d.l.len);
          d.c.setAttribute('x', pt.x - 2.5);
          d.c.setAttribute('y', pt.y - 2.5);
        });
        raf = requestAnimationFrame(loop);
      })(t0);
    }

    function bind(btn, show) {
      if (HOVER) {
        btn.addEventListener('mouseenter', function () { show(btn); });
        btn.addEventListener('mouseleave', clear);
      }
      btn.addEventListener('focus', function () { show(btn); });
      btn.addEventListener('blur', clear);
      btn.addEventListener('click', function () {
        if (pinned === btn) { pinned = null; btn.setAttribute('aria-pressed', 'false'); clear(); return; }
        if (pinned) pinned.setAttribute('aria-pressed', 'false');
        pinned = btn;
        btn.setAttribute('aria-pressed', 'true');
        show(btn);
      });
    }
    skills.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); bind(b, showSkill); });
    Object.keys(nodeEls).forEach(function (k) { nodeEls[k].setAttribute('aria-pressed', 'false'); bind(nodeEls[k], showNode); });

    layout();
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(layout, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(layout, 60); }).observe(panel);
  }

  // ---------- boot ----------
  var started = false;
  function start() {
    if (started) return;
    started = true;
    initObservers();
    initRail();
  }

  initPatch();

  var replay = $('#replay-intro');
  if (replay) replay.addEventListener('click', function () { window.AKIntro && window.AKIntro.replay(); });

  if (doc.classList.contains('intro-pending')) {
    document.addEventListener('ak:intro-done', function () { setTimeout(start, 150); }, { once: true });
    setTimeout(function () { if (!doc.classList.contains('intro-pending')) start(); }, 22500);
  } else {
    start();
  }
})();
