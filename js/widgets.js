(function () {
  'use strict';

  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = (window.AKWidgets = {});

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ---------- sparkles ----------
  var SPARK = '<svg viewBox="0 0 24 24"><path d="M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z"/></svg>';
  var SPARK_COLORS = ['#ffffff', '#ffd166', '#ff9a6b', '#8ea4ff', '#7fcf9b'];
  function sparkle(host, count, spread) {
    if (REDUCE) return;
    for (var i = 0; i < count; i++) {
      var s = document.createElement('span');
      s.className = 'spark';
      s.innerHTML = SPARK;
      s.firstChild.style.fill = SPARK_COLORS[i % SPARK_COLORS.length];
      host.appendChild(s);
      var ang = Math.random() * Math.PI * 2;
      var dist = spread * (0.55 + Math.random() * 0.6);
      var size = 0.5 + Math.random() * 0.9;
      var anim = s.animate([
        { transform: 'translate(0,0) scale(0) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + Math.cos(ang) * dist * 0.7 + 'px,' + Math.sin(ang) * dist * 0.7 + 'px) scale(' + size + ') rotate(90deg)', opacity: 1, offset: 0.6 },
        { transform: 'translate(' + Math.cos(ang) * dist + 'px,' + Math.sin(ang) * dist + 'px) scale(0) rotate(180deg)', opacity: 0 }
      ], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' });
      anim.onfinish = (function (el) { return function () { el.remove(); }; })(s);
    }
  }
  W.sparkle = sparkle;

  // ---------- slab carousel ----------
  function initSlab() {
    var btn = $('#slab');
    if (!btn) return;
    var body = $('.slab-body', btn);
    var img = $('#slab-img');
    var incoming = $('.slab-incoming', btn);
    var nameEl = $('#slab-name');
    var dots = $$('#slab-dots button');
    var stage = btn.parentNode;
    var SLABS = [
      { src: '/assets/slabs/charizard.webp', name: 'Mega Charizard X', alt: 'TheSlabGuy acrylic display with a Mega Charizard X card and custom background art' },
      { src: '/assets/slabs/latias-latios.webp', name: 'Latias & Latios', alt: 'TheSlabGuy acrylic display with a Latias and Latios card and a golden sky background' },
      { src: '/assets/slabs/lucario.webp', name: 'Lucario', alt: 'TheSlabGuy acrylic display with a Lucario card surrounded by flame art' },
      { src: '/assets/slabs/lycanroc.webp', name: 'Lycanroc', alt: 'TheSlabGuy acrylic display with a Lycanroc card and shattered-crystal background art' }
    ];
    var idx = 0;
    var busy = false;
    var suppressClick = false;
    var drag = null;

    var cache = SLABS.map(function (s) {
      var im = new Image();
      im.decoding = 'sync';
      im.src = s.src;
      return im;
    });

    function ready(n) {
      var im = cache[(n + SLABS.length) % SLABS.length];
      if (typeof im.decode === 'function') return im.decode().catch(function () {});
      if (im.complete) return Promise.resolve();
      return new Promise(function (res) { im.onload = im.onerror = function () { res(); }; });
    }

    function label() {
      btn.setAttribute('aria-label', 'Display ' + (idx + 1) + ' of ' + SLABS.length + ': ' + SLABS[idx].name + '. Tap for the next one, or swipe.');
    }

    function show(n, keepIncoming) {
      idx = (n + SLABS.length) % SLABS.length;
      var s = SLABS[idx];
      img.src = s.src;
      img.alt = s.alt;
      nameEl.textContent = s.name;
      dots.forEach(function (d, i) {
        var on = i === idx;
        d.classList.toggle('on', on);
        if (on) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
      if (!keepIncoming) incoming.src = SLABS[(idx + 1) % SLABS.length].src;
      label();
    }

    function release() {
      body.style.transform = '';
      body.style.opacity = '';
      body.style.transition = '';
      btn.classList.remove('is-dragging');
      busy = false;
    }

    function flip() {
      if (busy) return;
      var next = (idx + 1) % SLABS.length;
      if (REDUCE || !body.animate) { show(next); return; }
      busy = true;
      ready(next).then(function () {
        incoming.src = SLABS[next].src;
        var rx = getComputedStyle(btn).getPropertyValue('--rx').trim() || '0deg';
        btn.style.setProperty('--ry', '0deg');
        btn.style.setProperty('--rx', '0deg');
        var dur = 1000;
        body.animate([
          { transform: 'rotateX(' + rx + ') rotateY(0deg) rotateZ(0deg) scale(1)', easing: 'cubic-bezier(.55,0,.9,.45)' },
          { transform: 'rotateX(0deg) rotateY(90deg) rotateZ(-4deg) scale(1.1)', offset: 0.42 },
          { transform: 'rotateX(0deg) rotateY(270deg) rotateZ(4deg) scale(1.1)', offset: 0.42, easing: 'cubic-bezier(.15,.6,.3,1.25)' },
          { transform: 'rotateX(0deg) rotateY(360deg) rotateZ(0deg) scale(1)' }
        ], { duration: dur });
        var frontA = img.animate([
          { opacity: 1, offset: 0 },
          { opacity: 1, offset: 0.419 },
          { opacity: 0, offset: 0.42 },
          { opacity: 0, offset: 1 }
        ], { duration: dur, fill: 'forwards' });
        var backA = incoming.animate([
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.419 },
          { opacity: 1, offset: 0.42 },
          { opacity: 1, offset: 1 }
        ], { duration: dur, fill: 'forwards' });
        setTimeout(function () {
          show(next, true);
          sparkle(stage, 16, 190);
        }, dur * 0.42);
        frontA.onfinish = function () {
          incoming.src = SLABS[(idx + 1) % SLABS.length].src;
          frontA.cancel();
          backA.cancel();
          busy = false;
          sparkle(stage, 6, 120);
        };
      });
    }

    function slide(dir, target, fromPx) {
      if (busy) return;
      var next = target == null ? (idx + dir + SLABS.length) % SLABS.length : target;
      if (next === idx) return;
      if (target != null) dir = next > idx ? 1 : -1;
      if (REDUCE || !body.animate) { show(next); return; }
      busy = true;
      btn.classList.add('is-dragging');
      btn.style.setProperty('--ry', '0deg');
      btn.style.setProperty('--rx', '0deg');
      ready(next).then(function () {
        var from = fromPx ? 'translateX(' + fromPx + 'px) rotateY(' + (fromPx / -16).toFixed(2) + 'deg)' : 'translateX(0) rotateY(0deg)';
        body.style.transform = '';
        body.style.transition = 'none';
        var out = body.animate([
          { transform: from, opacity: 1 },
          { transform: 'translateX(' + (-dir * 78) + '%) rotateY(' + (dir * 22) + 'deg)', opacity: 0 }
        ], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
        out.onfinish = function () {
          show(next);
          out.cancel();
          var inn = body.animate([
            { transform: 'translateX(' + (dir * 64) + '%) rotateY(' + (-dir * 16) + 'deg)', opacity: 0 },
            { transform: 'translateX(0) rotateY(0deg)', opacity: 1 }
          ], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
          inn.onfinish = function () {
            inn.cancel();
            release();
          };
        };
      });
    }

    dots.forEach(function (d, i) {
      d.addEventListener('click', function () {
        if (i === idx || busy) return;
        slide(i > idx ? 1 : -1, i);
      });
    });

    btn.addEventListener('pointerdown', function (e) {
      if (busy || e.button > 0) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, swipe: false, moved: false };
    });
    btn.addEventListener('pointermove', function (e) {
      if (drag && e.pointerId === drag.id) {
        var dx = e.clientX - drag.x;
        var dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 8) drag.moved = true;
        if (!drag.swipe && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          drag.swipe = true;
          btn.classList.add('is-dragging');
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }
        if (drag.swipe) {
          body.style.transition = 'none';
          body.style.transform = 'translateX(' + dx + 'px) rotateY(' + (dx / -16).toFixed(2) + 'deg)';
        }
        return;
      }
      if (e.pointerType === 'touch' || busy) return;
      var r = btn.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      btn.style.setProperty('--ry', ((px - 0.5) * 22).toFixed(2) + 'deg');
      btn.style.setProperty('--rx', ((0.5 - py) * 16).toFixed(2) + 'deg');
      btn.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      btn.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    });
    btn.addEventListener('pointerup', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      var dy = e.clientY - drag.y;
      var swiped = drag.swipe && Math.abs(dx) > 42;
      var tapped = !drag.moved;
      drag = null;
      suppressClick = true;
      if (swiped) { slide(dx < 0 ? 1 : -1, null, dx); return; }
      if (tapped) { flip(); return; }
      body.style.transition = '';
      body.style.transform = '';
      btn.classList.remove('is-dragging');
    });
    btn.addEventListener('pointercancel', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      body.style.transition = '';
      body.style.transform = '';
      btn.classList.remove('is-dragging');
    });
    btn.addEventListener('pointerleave', function () {
      if (drag) return;
      btn.style.setProperty('--ry', '0deg');
      btn.style.setProperty('--rx', '0deg');
    });
    btn.addEventListener('click', function (e) {
      if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
      flip();
    });

    show(0);
    SLABS.forEach(function (_, i) { ready(i); });
  }

  // ---------- MakerMetrics import ----------
  var MM_DATA = [18, 22, 19, 27, 35, 48, 56, 51, 44, 38, 41, 47];
  var MM_FC = [52, 58];
  function initMM() {
    var demo = $('#mm-demo');
    if (!demo) return;
    var file = $('#mm-file'), dash = $('#mm-dash'), btn = $('#mm-import');
    var svg = $('.mm-chart', dash), bars = $('.bars', svg), trend = $('.trend', svg), fc = $('.fc', svg);
    var NS = 'http://www.w3.org/2000/svg';
    var step = 21, bw = 13, base = 112, max = 60;
    var pts = [];
    MM_DATA.forEach(function (v, i) {
      var h = (v / max) * 96;
      var x = 8 + i * step;
      var r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', x); r.setAttribute('y', base - h); r.setAttribute('width', bw); r.setAttribute('height', h); r.setAttribute('rx', 4);
      bars.appendChild(r);
      pts.push([x + bw / 2, base - h]);
    });
    trend.setAttribute('d', 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L'));
    var last = pts[pts.length - 1];
    var fpts = MM_FC.map(function (v, i) { return [last[0] + (i + 1) * step, base - (v / max) * 96]; });
    fc.setAttribute('d', 'M' + last[0] + ' ' + last[1] + ' L' + fpts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L'));
    var running = false;
    var label = $('.mm-label', btn);
    var loader = null;
    if (window.AKShape) {
      loader = document.createElementNS(NS, 'svg');
      loader.setAttribute('viewBox', '0 0 100 100');
      loader.setAttribute('class', 'loader');
      loader.setAttribute('aria-hidden', 'true');
      var lp = document.createElementNS(NS, 'path');
      lp.setAttribute('d', window.AKShape('cookie8'));
      loader.appendChild(lp);
      btn.insertBefore(loader, label);
    }
    // M3 Expressive loading indicator: the shape morphs through the shape set while it spins
    var morph = null;
    function loading(on) {
      btn.classList.toggle('is-loading', on);
      if (!loader) return;
      var p = loader.firstChild;
      if (on && !REDUCE && p.animate && window.CSS && CSS.supports('d', 'path("M0 0")')) {
        var seq = ['cookie8', 'clover4', 'burst', 'cookie6', 'circle', 'cookie8'].map(function (n) { return { d: 'path("' + window.AKShape(n) + '")' }; });
        try { morph = p.animate(seq, { duration: 2400, iterations: Infinity, easing: 'cubic-bezier(.3,1.4,.5,1)' }); } catch (e) { morph = null; }
      } else if (!on && morph) { morph.cancel(); morph = null; }
    }

    function count(el) {
      var to = +el.dataset.to, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
      if (REDUCE) { el.textContent = pre + to.toLocaleString('en-US') + suf; return; }
      var t0 = performance.now();
      (function tick(now) {
        var p = Math.min(1, (now - t0) / 1100);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = pre + Math.round(to * e).toLocaleString('en-US') + suf;
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    }

    function reset() {
      dash.dataset.state = 'empty';
      file.classList.remove('sent', 'done');
      $$('rect', bars).forEach(function (r) { r.classList.remove('up'); });
      trend.classList.remove('draw');
      fc.classList.remove('show');
      $$('.mm-kpis b', dash).forEach(function (b) { b.textContent = (b.dataset.prefix || '') + '0' + (b.dataset.suffix || ''); });
    }

    async function run() {
      if (running) return;
      running = true;
      btn.disabled = true;
      label.textContent = 'Syncing';
      loading(true);
      reset();
      await wait(REDUCE ? 0 : 250);
      file.classList.add('sent');
      await wait(REDUCE ? 0 : 450);
      dash.dataset.state = 'data';
      $$('.mm-kpis b', dash).forEach(count);
      var rects = $$('rect', bars);
      for (var i = 0; i < rects.length; i++) {
        rects[i].classList.add('up');
        if (!REDUCE) await wait(55);
      }
      trend.getBoundingClientRect();
      trend.classList.add('draw');
      await wait(REDUCE ? 0 : 900);
      fc.classList.add('show');
      file.classList.remove('sent');
      file.classList.add('done');
      loading(false);
      label.textContent = 'Sync again';
      btn.disabled = false;
      running = false;
    }

    btn.addEventListener('click', run);
    W.mmView = function () { run(); };
  }

  // ---------- Loom reconcile ----------
  function initLoom() {
    var list = $('#evidence');
    if (!list) return;
    var items = $$('li', list);
    var fill = $('#hyp-fill'), conf = $('#hyp-conf'), status = $('#hyp-status'), cap = $('#loom-cap'), runBtn = $('#loom-run');
    var tabFlat = $('#loom-tab-flat'), tabLoom = $('#loom-tab-loom');
    var paneFlat = $('#loom-flat'), paneLoom = $('#loom-graph');
    var chrono = items.slice().sort(function (a, b) { return a.dataset.date < b.dataset.date ? -1 : 1; });
    var token = 0;

    function setConf(v, neg) {
      conf.textContent = v.toFixed(2);
      fill.style.width = (v * 100).toFixed(0) + '%';
      fill.classList.toggle('down', !!neg);
    }
    function reset() {
      items.forEach(function (li, i) { li.style.setProperty('--pos', i); li.classList.remove('hit', 'neg'); });
      setConf(0.5);
      status.textContent = 'Proposed';
      status.classList.remove('active');
      cap.textContent = 'Evidence arrives in ingest order, not the order it happened.';
    }
    reset();

    async function run() {
      var my = ++token;
      reset();
      runBtn.textContent = 'Replay';
      await wait(REDUCE ? 0 : 900);
      if (my !== token) return;
      cap.textContent = 'Reconciling by when each event actually happened…';
      chrono.forEach(function (li, i) { li.style.setProperty('--pos', i); });
      await wait(REDUCE ? 0 : 1000);
      var v = 0.5;
      for (var i = 0; i < chrono.length; i++) {
        if (my !== token) return;
        var li = chrono[i];
        var d = parseFloat(li.dataset.delta);
        v = Math.max(0, Math.min(1, v + d));
        li.classList.add('hit');
        if (d < 0) li.classList.add('neg');
        setConf(v, d < 0);
        cap.textContent = li.querySelector('time').textContent + ': ' + (d < 0 ? 'contradicts, ' : 'supports, ') + (d < 0 ? '' : '+') + d.toFixed(2);
        await wait(REDUCE ? 0 : 750);
      }
      if (my !== token) return;
      setConf(v);
      status.textContent = 'Active';
      status.classList.add('active');
      cap.textContent = 'Five pieces of evidence, one contradiction. Confidence ' + v.toFixed(2) + '.';
    }

    function select(which) {
      var loom = which === 'loom';
      tabLoom.setAttribute('aria-selected', loom);
      tabFlat.setAttribute('aria-selected', !loom);
      paneLoom.hidden = !loom;
      paneFlat.hidden = loom;
      if (loom) run(); else token++;
    }
    tabFlat.addEventListener('click', function () { select('flat'); });
    tabLoom.addEventListener('click', function () { select('loom'); });
    [tabFlat, tabLoom].forEach(function (t) {
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          var other = t === tabFlat ? tabLoom : tabFlat;
          other.focus(); other.click();
        }
      });
    });
    runBtn.addEventListener('click', run);
    W.loomView = function () { if (!paneLoom.hidden) run(); };
  }

  // ---------- BIP-84 explorer ----------
  function initBip() {
    var root = $('#bip');
    if (!root) return;
    var explain = $('#bip-explain');
    var segs = $$('[data-seg]', root);
    var acctBtn = $('#bip-acct'), changeBtn = $('#bip-change'), indexBtn = $('#bip-index');
    var acctN = $('#bip-acct-n'), indexN = $('#bip-index-n'), toggle = $('#bip-change-toggle');
    var st = { account: 0, change: 0, index: 0, seg: 'purpose' };
    var HARD = ' The \u2032 means hardened: a leaked child key can\u2019t be used to work back up to its parent.';

    function text(seg) {
      switch (seg) {
        case 'm': return ['m · Master key', 'The root key, generated from the wallet\u2019s recovery phrase. Every address below comes from it.'];
        case 'purpose': return ['84\u2032 · Purpose', 'BIP-84, native SegWit. Addresses start with bc1q and cost less to spend than older formats.' + HARD];
        case 'coin': return ['0\u2032 · Coin type', '0 is Bitcoin mainnet. Testnet uses 1.' + HARD];
        case 'account': return [st.account + '\u2032 · Account', 'Account ' + (st.account + 1) + '. Accounts keep separate balances and histories under one recovery phrase.' + HARD];
        case 'change': return [st.change + ' · Chain', st.change === 0 ? '0 is the receiving chain: addresses you give out to get paid.' : '1 is the change chain: leftover coins come back here after you send a payment.'];
        case 'index': return [st.index + ' · Address index', 'Address ' + (st.index + 1) + ' on this chain. A fresh address for every payment makes your history harder to link together.'];
      }
    }
    function render() {
      acctBtn.textContent = st.account + '\u2032';
      changeBtn.textContent = st.change;
      indexBtn.textContent = st.index;
      acctN.textContent = st.account + 1;
      indexN.textContent = st.index + 1;
      toggle.checked = st.change === 1;
      segs.forEach(function (b) { b.classList.toggle('on', b.dataset.seg === st.seg); });
      var t = text(st.seg);
      explain.innerHTML = '<b></b><p></p>';
      explain.firstChild.textContent = t[0];
      explain.lastChild.textContent = t[1];
    }
    function bump(el) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
      setTimeout(function () { el.classList.remove('bump'); }, 250);
    }
    segs.forEach(function (b) {
      b.addEventListener('click', function () { st.seg = b.dataset.seg; render(); });
    });
    $$('[data-step]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.step;
        st[k] = Math.max(0, Math.min(k === 'account' ? 9 : 99, st[k] + (+b.dataset.dir)));
        st.seg = k;
        render();
        bump(k === 'account' ? acctBtn : indexBtn);
      });
    });
    toggle.addEventListener('change', function () {
      st.change = toggle.checked ? 1 : 0;
      st.seg = 'change';
      render();
      bump(changeBtn);
    });
    render();
  }

  // ---------- CTF ----------
  function rot13(s) {
    return s.replace(/[a-z]/gi, function (c) {
      var b = c <= 'Z' ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b);
    });
  }
  function initCtf() {
    var root = $('#ctf');
    if (!root) return;
    var out = $('#ctf-out'), stepsEl = $('#ctf-steps');
    var FLAG = 'jctf{6th_of_15_teams_in_9th_grade}';
    var CIPHER = btoa(rot13(FLAG)).split('').reverse().join('');
    var cur = CIPHER, steps = [];
    var NAMES = { reverse: 'Reverse', b64: 'From Base64', rot13: 'ROT13' };

    function render(msg) {
      out.textContent = msg || cur;
      stepsEl.textContent = 'Steps applied: ' + (steps.length ? steps.map(function (s) { return NAMES[s]; }).join(' → ') : 'none');
    }
    function bad(msg) {
      out.classList.remove('bad');
      void out.offsetWidth;
      out.classList.add('bad');
      out.textContent = msg;
      setTimeout(function () { out.classList.remove('bad'); render(); }, 1400);
    }
    render();

    $$('[data-op]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var op = b.dataset.op;
        if (op === 'reset') {
          cur = CIPHER; steps = [];
          root.classList.remove('won'); out.classList.remove('win');
          render();
          return;
        }
        if (root.classList.contains('won')) return;
        var next = cur;
        if (op === 'reverse') next = cur.split('').reverse().join('');
        else if (op === 'rot13') next = rot13(cur);
        else if (op === 'b64') {
          if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cur) || cur.length % 4) { bad('Not valid Base64 yet. Try a different step first.'); return; }
          try { next = atob(cur); } catch (e) { bad('Not valid Base64 yet.'); return; }
          if (/[^\x20-\x7e]/.test(next)) { bad('That decodes to unreadable bytes. Try another order.'); return; }
        }
        cur = next;
        steps.push(op);
        if (cur === FLAG) {
          root.classList.add('won');
          out.classList.add('win');
          render('Flag captured: ' + FLAG);
          sparkle($('.ctf-box', root), 18, 160);
          stepsEl.textContent = 'Solved in ' + steps.length + ' steps. Nice.';
          return;
        }
        render();
      });
    });
  }

  // ---------- DanceHeats preview ----------
  function initDH() {
    var root = $('#dh-demo');
    if (!root) return;
    var chips = $$('.dh-chip', root), rows = $$('#dh-list li', root), countEl = $('#dh-count');
    // comps per results system, from the live site's homepage
    var COUNTS = { ndca: 473, cm: 1, wdsf: 14, tt: 3 };
    function refresh(animate) {
      var on = {}, total = 0, n = 0;
      chips.forEach(function (c) { if (c.classList.contains('on')) { on[c.dataset.src] = 1; total += COUNTS[c.dataset.src]; n++; } });
      var shown = rows.filter(function (r) {
        var vis = !!on[r.dataset.src];
        if (vis && r.hidden && animate && !REDUCE) { r.classList.add('enter'); setTimeout(function () { r.classList.toggle('enter', false); }, 520); }
        r.hidden = !vis;
        return vis;
      });
      rows.forEach(function (r) { r.classList.toggle('first', false); r.classList.toggle('last', false); });
      if (shown.length) { shown[0].classList.add('first'); shown[shown.length - 1].classList.add('last'); }
      countEl.textContent = n ? total.toLocaleString('en-US') + (total === 1 ? ' competition' : ' competitions') + ' from ' + n + (n === 1 ? ' results system' : ' results systems') : 'Pick at least one results system';
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var on = !c.classList.contains('on');
        c.classList.toggle('on', on);
        c.setAttribute('aria-pressed', on);
        refresh(true);
      });
    });
    refresh(false);

    var tabC = $('#dh-tab-comps'), tabK = $('#dh-tab-career'), paneC = $('#dh-comps'), paneK = $('#dh-career');
    var bars = $('.dh-dances', root);
    function select(career) {
      tabK.setAttribute('aria-selected', career);
      tabC.setAttribute('aria-selected', !career);
      paneK.hidden = !career;
      paneC.hidden = career;
      if (career) {
        bars.classList.toggle('in', false);
        void bars.offsetWidth;
        requestAnimationFrame(function () { bars.classList.add('in'); });
      }
    }
    tabC.addEventListener('click', function () { select(false); });
    tabK.addEventListener('click', function () { select(true); });
    [tabC, tabK].forEach(function (t) {
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var o = t === tabC ? tabK : tabC; o.focus(); o.click(); }
      });
    });

    var theme = $('#dh-theme');
    theme.addEventListener('click', function () {
      var dark = root.dataset.theme !== 'dark';
      root.dataset.theme = dark ? 'dark' : 'light';
      theme.setAttribute('aria-pressed', dark);
    });
  }

  // ---------- Pistachio net worth chart ----------
  function initPistachio() {
    var root = $('#pis');
    if (!root) return;
    var svg = $('#pis-chart'), line = $('.pis-line', svg), area = $('.pis-area', svg), inv = $('.pis-inv', svg);
    var scrub = $('.pis-scrub', svg), dot = $('.pis-dot', svg);
    var valEl = $('#pis-val'), chgEl = $('#pis-chg'), dateEl = $('#pis-date');
    var ranges = $$('.pis-ranges button', root), eye = $('#pis-eye');

    // a made-up 14-month portfolio, like the app's built-in Demo Mode (seeded, so it's the same every visit)
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var END = new Date(2026, 10, 30), DAYS = 426, days = [];
    var invested = 12000, units = 12000, price = 1;
    for (var i = 0; i < DAYS; i++) {
      var d = new Date(END); d.setDate(END.getDate() - (DAYS - 1 - i));
      if (i > 0 && d.getDate() === 1) { invested += 1500; units += 1500 / price; }
      price *= 1 + (rnd() - 0.488) * 0.016;
      if (i === 160) price *= 0.93;
      days.push({ d: d, worth: units * price, inv: invested });
    }
    var W = 300, H = 140, pad = 8;
    var cur = [];
    var fmt = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
    var fmtD = function (d) { return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };

    function slice(r) {
      var n = { '1M': 30, '3M': 91, '1Y': 365 }[r];
      if (r === 'YTD') return days.filter(function (p) { return p.d.getFullYear() === END.getFullYear(); });
      return n ? days.slice(-n) : days;
    }
    function draw(r) {
      cur = slice(r);
      var lo = Infinity, hi = -Infinity;
      cur.forEach(function (p) { lo = Math.min(lo, p.worth, p.inv); hi = Math.max(hi, p.worth, p.inv); });
      var span = hi - lo || 1;
      cur.forEach(function (p, i) {
        p.x = cur.length > 1 ? (i / (cur.length - 1)) * W : W / 2;
        p.y = pad + (1 - (p.worth - lo) / span) * (H - pad * 2);
        p.iy = pad + (1 - (p.inv - lo) / span) * (H - pad * 2);
      });
      var dl = cur.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join('');
      line.setAttribute('d', dl);
      area.setAttribute('d', dl + 'L' + W + ' ' + H + 'L0 ' + H + 'Z');
      inv.setAttribute('d', cur.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.iy.toFixed(1); }).join(''));
      if (!REDUCE && line.animate) {
        line.animate([{ opacity: 0.2, transform: 'scaleY(.85)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,1.2,.4,1)' });
      }
      readout(null);
    }
    function readout(p) {
      var at = p || cur[cur.length - 1];
      // gain over what was put in, so deposits don't count as returns
      var chg = at.worth - at.inv;
      valEl.textContent = fmt(at.worth);
      chgEl.textContent = (chg < 0 ? '−' : '+') + fmt(Math.abs(chg)) + ' (' + (chg < 0 ? '−' : '+') + Math.abs(chg / at.inv * 100).toFixed(1) + '%) gain';
      chgEl.classList.toggle('neg', chg < 0);
      dateEl.textContent = p ? fmtD(p.d) : fmtD(at.d);
    }
    function at(e) {
      var r = svg.getBoundingClientRect();
      var x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      var p = cur[Math.round(x * (cur.length - 1))];
      scrub.setAttribute('x1', p.x); scrub.setAttribute('x2', p.x);
      dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y);
      readout(p);
    }
    var down = false;
    svg.addEventListener('pointerdown', function (e) { down = true; svg.classList.add('scrubbing'); at(e); });
    svg.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' || down) { svg.classList.add('scrubbing'); at(e); }
    });
    function stop() { down = false; svg.classList.remove('scrubbing'); readout(null); }
    svg.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') stop(); else down = false; });
    svg.addEventListener('pointerleave', stop);
    svg.addEventListener('pointercancel', stop);

    var range = 'ALL';
    ranges.forEach(function (b) {
      b.addEventListener('click', function () {
        range = b.dataset.r;
        ranges.forEach(function (x) {
          var on = x === b;
          x.classList.toggle('on', on);
          if (on) x.setAttribute('aria-pressed', 'true'); else x.removeAttribute('aria-pressed');
        });
        draw(range);
      });
    });
    eye.addEventListener('click', function () {
      var on = !root.classList.contains('blur');
      root.classList.toggle('blur', on);
      eye.setAttribute('aria-pressed', on);
    });
    draw(range);
  }

  // ---------- home lab ----------
  W.rackView = function (el) {
    $$('li i', el).forEach(function (i, n) { i.style.transitionDelay = (n * 130) + 'ms'; });
    el.classList.add('boot');
  };

  W.init = function () {
    initSlab();
    initMM();
    initDH();
    initPistachio();
    initLoom();
    initBip();
    initCtf();
  };
})();
