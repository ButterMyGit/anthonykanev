(function () {
  'use strict';

  var doc = document.documentElement;
  var first = document.getElementById('brand-first');
  var last = document.getElementById('brand-last');

  var GLYPHS = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЮЯ#$%&@<>/\\=+01';
  var LAST_LAT = 'KANEV';
  var LAST_CYR = 'КЪНЕВ';

  function markSeen() { try { sessionStorage.setItem('ak-intro', '1'); } catch (e) {} }

  // random glyphs → Cyrillic in Bulgarian flag colors → Latin
  function scrambleLast(duration) {
    return new Promise(function (resolve) {
      last.classList.add('on', 'flag');
      var t0 = performance.now();
      var flicker = 0;
      function step(now) {
        var p = Math.min(1, (now - t0) / duration);
        var out = '';
        for (var i = 0; i < 5; i++) {
          var lockCyr = 0.1 + i * 0.05;
          var lockLat = 0.68 + i * 0.05;
          if (p >= lockLat) out += LAST_LAT[i];
          else if (p >= lockCyr) out += LAST_CYR[i];
          else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        last.textContent = out;
        if (now - flicker > 90) {
          flicker = now;
          last.classList.toggle('split', p < 0.3 || p > 0.62 ? Math.random() < 0.6 : Math.random() < 0.15);
        }
        if (p < 1) requestAnimationFrame(step);
        else {
          last.textContent = LAST_LAT;
          last.classList.remove('flag', 'split');
          resolve();
        }
      }
      requestAnimationFrame(step);
    });
  }

  // radial wipe from the name out to the page
  function wipe(duration) {
    return new Promise(function (resolve) {
      var introEl = document.getElementById('intro');
      var r = first.getBoundingClientRect();
      var cx = r.left + r.width * 0.75, cy = r.top + r.height / 2;
      var W = window.innerWidth, H = window.innerHeight;
      var maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 120;
      introEl.classList.add('revealing');
      doc.classList.add('revealing');
      doc.classList.remove('intro-pending');
      doc.classList.add('intro-done');
      first.classList.add('on');
      last.classList.add('on');
      document.dispatchEvent(new CustomEvent('ak:intro-reveal'));
      var t0 = performance.now();
      function step(now) {
        var p = Math.min(1, (now - t0) / duration);
        var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        var rad = e * maxR;
        var m = 'radial-gradient(circle at ' + cx + 'px ' + cy + 'px, transparent ' + rad + 'px, #000 ' + (rad + 90) + 'px)';
        introEl.style.webkitMaskImage = m;
        introEl.style.maskImage = m;
        if (p < 1) requestAnimationFrame(step);
        else {
          introEl.remove();
          doc.classList.remove('revealing');
          document.dispatchEvent(new CustomEvent('ak:intro-done'));
          resolve();
        }
      }
      requestAnimationFrame(step);
    });
  }

  window.AKIntro = {
    replay: function () {
      try { sessionStorage.removeItem('ak-intro'); } catch (e) {}
      history.replaceState(null, '', location.pathname);
      window.scrollTo(0, 0);
      location.reload();
    }
  };

  if (!doc.classList.contains('intro-pending')) return;

  var introEl = document.getElementById('intro');
  var canvas = document.getElementById('intro-canvas');
  var ctx = canvas.getContext('2d');
  var skipBtn = document.getElementById('intro-skip');
  var hudPhase = document.getElementById('hud-phase');
  var hudNodes = document.getElementById('hud-nodes');
  var hudLinks = document.getElementById('hud-links');
  var hudPps = document.getElementById('hud-pps');
  var hudLog = document.getElementById('hud-log');
  var hudClock = document.getElementById('hud-clock');

  var W = window.innerWidth;
  var H = window.innerHeight;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var MOBILE = W < 700;
  var TOUCH = window.matchMedia('(pointer: coarse)').matches;

  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  var FONT = '"Unbounded", "Arial Black", sans-serif';
  var TEXT = 'ANTHONY';

  // ---------- timeline (ms) ----------
  var T = {
    endpoint: 700,
    router: 2300,
    link1: 3000,
    packet1: 3700,
    heroes: 5200,
    mesh: 7600,
    meshDur: 4600,
    pulse: 12600,
    pulseDur: 1500,
    settle: 14000,
    settleDur: 1600
  };
  T.end = T.settle + T.settleDur;

  var LOG = [
    [250, 'boot', 'ak-net 2026.09 · cold start'],
    [1000, 'link', 'endpoint detected: you (' + (TOUCH && MOBILE ? 'phone' : 'laptop') + ')'],
    [2400, 'dhcp', 'gateway 10.0.0.1 offered lease 10.0.0.24'],
    [3800, 'icmp', 'echo reply from gateway · 1.1 ms'],
    [5300, 'arp', 'switch, piserver, vault answered'],
    [6200, 'wg0', 'tunnel up · WireGuard handshake ok'],
    [7000, 'dns', 'edge resolver online · cloudflare'],
    [7800, 'mesh', 'peers discovered, converging…'],
    [9600, 'route', 'learning paths…'],
    [11400, 'route', 'topology stable'],
    [12700, 'bcast', 'flooding hello from you'],
    [13500, 'ok', 'identity resolved → ANTHONY']
  ];
  var PHASES = [
    [0, 'booting'], [700, 'endpoint'], [2300, 'gateway handshake'], [5200, 'discovering peers'],
    [7600, 'mesh converging'], [12600, 'resolving identity'], [13500, 'anthony']
  ];

  var t = 0;
  var last_ts = 0;
  var raf = 0;
  var done = false;
  var settled = false;

  // ---------- geometry ----------
  var N = 0;
  var PX, PY, U, V, TA, TS, FD, OX, OY, CURL, HOP, STATE, SX, SY, HX, HY;
  var edges = [];         // [a, b, arriveTime, len]
  var adj = [];
  var heroes = [];
  var backbone = [];
  var nameCx = W / 2, nameCy = H / 2;
  var F = 100, x0 = 0, y0 = 0;
  var maxHop = 1;
  var z0 = 3;
  var z1 = 1.6;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function prog(t0, dur) { return clamp((t - t0) / dur, 0, 1); }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function easeIO(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function smooth(p) { return p * p * (3 - 2 * p); }

  function rand(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var r = Math.imul(s ^ (s >>> 15), 1 | s);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rnd = rand(20260924);

  function build() {
    var m = document.createElement('canvas').getContext('2d');
    m.font = '800 100px ' + FONT;
    var mt = m.measureText(TEXT);
    var inkW100 = mt.actualBoundingBoxLeft + mt.actualBoundingBoxRight;
    var inkH100 = mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent;
    var maxW = W * (MOBILE ? 0.9 : 0.8);
    var maxH = H * (MOBILE ? 0.2 : 0.34);
    F = Math.min((maxW / inkW100) * 100, (maxH / inkH100) * 100);
    var s = F / 100;
    var inkW = inkW100 * s;
    var asc = mt.actualBoundingBoxAscent * s;
    var desc = mt.actualBoundingBoxDescent * s;
    x0 = (W - inkW) / 2 + mt.actualBoundingBoxLeft * s;
    y0 = H / 2 + (asc - desc) / 2;

    var off = document.createElement('canvas');
    off.width = W; off.height = H;
    var o = off.getContext('2d');
    o.fillStyle = '#fff';
    o.font = '800 ' + F + 'px ' + FONT;
    o.fillText(TEXT, x0, y0);
    var img = o.getImageData(0, 0, W, H).data;

    var top = Math.floor(y0 - asc) - 2, bot = Math.ceil(y0 + desc) + 2;
    var left = Math.floor(x0 - mt.actualBoundingBoxLeft * s) - 2, right = Math.ceil(left + inkW) + 4;
    var filled = 0;
    for (var yy = top; yy < bot; yy += 2) for (var xx = left; xx < right; xx += 2) {
      if (xx >= 0 && yy >= 0 && xx < W && yy < H && img[(yy * W + xx) * 4 + 3] > 128) filled++;
    }
    var area = filled * 4;
    var target = MOBILE ? 760 : (W * H > 1.6e6 ? 1500 : 1150);
    var sp = Math.max(2.8, Math.sqrt(area / target) * 1.07);

    var px = [], py = [];
    var row = 0;
    for (var gy = top; gy < bot; gy += sp * 0.866, row++) {
      var offx = (row % 2) * sp * 0.5;
      for (var gx = left + offx; gx < right; gx += sp) {
        var jx = gx + (rnd() - 0.5) * sp * 0.5;
        var jy = gy + (rnd() - 0.5) * sp * 0.5;
        var ix = Math.round(jx), iy = Math.round(jy);
        if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
        if (img[(iy * W + ix) * 4 + 3] > 140) { px.push(jx); py.push(jy); }
      }
    }
    N = px.length;
    PX = new Float32Array(px); PY = new Float32Array(py);
    U = new Float32Array(N); V = new Float32Array(N);
    for (var i = 0; i < N; i++) { U[i] = (PX[i] - x0) / F; V[i] = (PY[i] - y0) / F; }

    // bounding box
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (i = 0; i < N; i++) {
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PY[i] < minY) minY = PY[i]; if (PY[i] > maxY) maxY = PY[i];
    }
    nameCx = (minX + maxX) / 2; nameCy = (minY + maxY) / 2;

    // spatial hash → neighbor edges
    var cell = sp * 1.5;
    var grid = new Map();
    function key(cx, cy) { return cx * 73856093 ^ cy * 19349663; }
    for (i = 0; i < N; i++) {
      var k = key(Math.floor(PX[i] / cell), Math.floor(PY[i] / cell));
      var b = grid.get(k); if (!b) grid.set(k, b = []); b.push(i);
    }
    adj = new Array(N);
    for (i = 0; i < N; i++) adj[i] = [];
    var r2 = (sp * 1.42) * (sp * 1.42);
    var seen = new Set();
    for (i = 0; i < N; i++) {
      var cx = Math.floor(PX[i] / cell), cy = Math.floor(PY[i] / cell);
      var cands = [];
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
        var bb = grid.get(key(cx + dx, cy + dy)); if (!bb) continue;
        for (var j = 0; j < bb.length; j++) {
          var n = bb[j]; if (n === i) continue;
          var ddx = PX[n] - PX[i], ddy = PY[n] - PY[i], d2 = ddx * ddx + ddy * ddy;
          if (d2 < r2) cands.push([d2, n]);
        }
      }
      cands.sort(function (a, b) { return a[0] - b[0]; });
      for (j = 0; j < Math.min(4, cands.length); j++) {
        var nb = cands[j][1];
        var ek = i < nb ? i * 100000 + nb : nb * 100000 + i;
        if (seen.has(ek)) continue;
        seen.add(ek);
        edges.push([i, nb, 0, Math.sqrt(cands[j][0])]);
        adj[i].push(nb); adj[nb].push(i);
      }
    }
    // a sprinkle of longer "backhaul" links
    var extra = Math.floor(N * 0.035);
    for (var e = 0; e < extra; e++) {
      var a = (rnd() * N) | 0;
      var best = -1, bd = 1e9;
      for (var tries = 0; tries < 24; tries++) {
        var c = (rnd() * N) | 0;
        var ddx2 = PX[c] - PX[a], ddy2 = PY[c] - PY[a];
        var dd = Math.sqrt(ddx2 * ddx2 + ddy2 * ddy2);
        if (dd > sp * 3 && dd < sp * 9 && dd < bd) { bd = dd; best = c; }
      }
      if (best >= 0) { edges.push([a, best, 0, bd, 1]); adj[a].push(best); adj[best].push(a); }
    }

    // heroes (hand-placed devices inside the letters)
    var HERO_DEF = [
      [0.035, 0.9, TOUCH && MOBILE ? 'phone' : 'laptop', 'you'],
      [0.078, 0.1, 'router', 'gateway'],
      [0.2, 0.55, 'switch', 'switch'],
      [0.335, 0.08, 'pi', 'piserver'],
      [0.37, 0.92, 'server', 'vault'],
      [0.115, 0.66, MOBILE ? 'laptop' : 'phone', 'client'],
      [0.47, 0.12, 'cloud', 'edge'],
      [0.53, 0.66, 'camera', 'iot']
    ];
    var used = new Set();
    HERO_DEF.forEach(function (h) {
      var tx = lerp(minX, maxX, h[0]), ty = lerp(minY, maxY, h[1]);
      var bi = -1, bdist = 1e12;
      for (var q = 0; q < N; q++) {
        if (used.has(q)) continue;
        var ex = PX[q] - tx, ey = PY[q] - ty, dq = ex * ex + ey * ey;
        if (dq < bdist) { bdist = dq; bi = q; }
      }
      used.add(bi);
      heroes.push({ i: bi, type: h[2], label: h[3], t: 0 });
    });
    heroes[0].t = T.endpoint;
    heroes[1].t = T.router;
    var ht = T.heroes;
    for (var hq = 2; hq < heroes.length; hq++) {
      heroes[hq].t = ht;
      ht += Math.max(170, 420 * Math.pow(0.84, hq - 2));
    }
    var BB = [[0, 1, T.link1], [1, 2, 0], [1, 5, 0], [2, 3, 0], [2, 4, 0], [3, 6, 0], [4, 7, 0], [6, 7, 0]];
    BB.forEach(function (bb2) {
      var a2 = heroes[bb2[0]], b2 = heroes[bb2[1]];
      var start = bb2[2] || Math.max(a2.t, b2.t) + 250;
      backbone.push({ a: a2.i, b: b2.i, t: start });
      adj[a2.i].push(b2.i); adj[b2.i].push(a2.i);
    });

    var h0 = heroes[0].i, h1 = heroes[1].i;
    var d01 = Math.hypot(PX[h1] - PX[h0], PY[h1] - PY[h0]);
    z0 = clamp((Math.min(W, H) * 0.34) / Math.max(d01, 1), 1.6, 5.5);
    z1 = Math.max(1.35, z0 * 0.5);

    // BFS hop distance from "you"
    HOP = new Int16Array(N).fill(-1);
    var queue = [h0]; HOP[h0] = 0;
    for (var qi = 0; qi < queue.length; qi++) {
      var u = queue[qi];
      for (var w = 0; w < adj[u].length; w++) {
        var vv = adj[u][w];
        if (HOP[vv] < 0) { HOP[vv] = HOP[u] + 1; queue.push(vv); }
      }
    }
    maxHop = 1;
    for (i = 0; i < N; i++) { if (HOP[i] < 0) HOP[i] = 0; if (HOP[i] > maxHop) maxHop = HOP[i]; }

    // spawn order: multi-source BFS from heroes with shuffled ties
    var order = [];
    var visited = new Uint8Array(N);
    var frontier = heroes.map(function (h) { visited[h.i] = 1; return h.i; });
    while (frontier.length) {
      var next = [];
      for (var f = 0; f < frontier.length; f++) {
        var nodes = adj[frontier[f]];
        for (var g = 0; g < nodes.length; g++) {
          var nn = nodes[g];
          if (!visited[nn]) { visited[nn] = 1; next.push(nn); }
        }
      }
      for (var sh = next.length - 1; sh > 0; sh--) { var r = (rnd() * (sh + 1)) | 0; var tmp = next[sh]; next[sh] = next[r]; next[r] = tmp; }
      order = order.concat(next);
      frontier = next;
    }
    for (i = 0; i < N; i++) if (!visited[i]) order.push(i);

    TS = new Float32Array(N); FD = new Float32Array(N); TA = new Float32Array(N);
    OX = new Float32Array(N); OY = new Float32Array(N); CURL = new Float32Array(N);
    STATE = new Uint8Array(N);
    SX = new Float32Array(N); SY = new Float32Array(N);
    HX = new Float32Array(N); HY = new Float32Array(N);
    var diag = Math.hypot(W, H);
    heroes.forEach(function (h) { TS[h.i] = h.t; FD[h.i] = 0; TA[h.i] = h.t; });
    var M = order.length;
    for (var oi = 0; oi < M; oi++) {
      var id = order[oi];
      var fr = oi / M;
      TS[id] = T.mesh + T.meshDur * Math.pow(fr, 0.62);
      FD[id] = lerp(1150, 420, fr);
      TA[id] = TS[id] + FD[id];
      var ang = rnd() * Math.PI * 2;
      var dist = diag * lerp(0.9, 0.62, fr) * (0.75 + rnd() * 0.5);
      OX[id] = Math.cos(ang) * dist; OY[id] = Math.sin(ang) * dist;
      CURL[id] = (rnd() - 0.5) * 1.6;
    }

    for (e = 0; e < edges.length; e++) {
      edges[e][2] = Math.max(TA[edges[e][0]], TA[edges[e][1]]);
    }
    edges.sort(function (a, b) { return a[2] - b[2]; });
  }

  // ---------- camera ----------
  function camera() {
    var h0 = heroes[0].i, h1 = heroes[1].i;
    var fx = PX[h0], fy = PY[h0], z = z0 * 1.12;
    var p1 = smooth(prog(T.endpoint, 1400));
    z = lerp(z0 * 1.12, z0, p1);
    var p2 = easeIO(prog(T.router - 200, 2400));
    fx = lerp(fx, (PX[h0] + PX[h1]) / 2, p2);
    fy = lerp(fy, (PY[h0] + PY[h1]) / 2, p2);
    var cx = 0, cy = 0;
    for (var k = 0; k < 6; k++) { cx += PX[heroes[k].i]; cy += PY[heroes[k].i]; }
    cx /= 6; cy /= 6;
    var p3 = easeIO(prog(T.heroes - 400, 2800));
    fx = lerp(fx, cx, p3); fy = lerp(fy, cy, p3);
    z = lerp(z, z1, p3);
    var p4 = easeIO(prog(T.mesh - 400, T.meshDur * 0.52));
    fx = lerp(fx, W / 2, p4); fy = lerp(fy, H / 2, p4);
    z = Math.exp(lerp(Math.log(z), Math.log(1), p4));
    return [fx, fy, z];
  }

  // ---------- packets ----------
  var packets = [];
  var arrivedEdges = [];
  var partial = [];
  var eIdx = 0;
  var spawnAcc = 0;
  var ppsShown = 0;
  var MAX_PK = MOBILE ? 110 : 240;

  function addPacket(a, b, dur, bright) {
    if (packets.length >= MAX_PK) return;
    packets.push({ a: a, b: b, t0: t, dur: dur, hops: 0, bright: bright || 0 });
  }

  // ---------- icons ----------
  function icon(type, x, y, s, p) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var L = s * 9;
    ctx.setLineDash([L * p, L]);
    ctx.beginPath();
    var h = s / 2;
    switch (type) {
      case 'laptop':
        ctx.rect(-h * 0.8, -h * 0.75, s * 0.8, h * 1.05);
        ctx.moveTo(-h * 1.05, h * 0.42); ctx.lineTo(h * 1.05, h * 0.42); ctx.lineTo(h * 0.85, h * 0.62); ctx.lineTo(-h * 0.85, h * 0.62); ctx.closePath();
        break;
      case 'phone':
        roundRect(-h * 0.5, -h * 0.95, s * 0.5, s * 0.95, s * 0.08);
        ctx.moveTo(-h * 0.15, h * 0.72); ctx.lineTo(h * 0.15, h * 0.72);
        break;
      case 'router':
        roundRect(-h, -h * 0.05, s, h * 0.7, s * 0.08);
        ctx.moveTo(-h * 0.55, -h * 0.05); ctx.lineTo(-h * 0.75, -h * 0.85);
        ctx.moveTo(h * 0.55, -h * 0.05); ctx.lineTo(h * 0.75, -h * 0.85);
        ctx.moveTo(-h * 0.6, h * 0.32); ctx.lineTo(-h * 0.45, h * 0.32);
        ctx.moveTo(-h * 0.25, h * 0.32); ctx.lineTo(-h * 0.1, h * 0.32);
        break;
      case 'switch':
        roundRect(-h * 1.1, -h * 0.3, s * 1.1, h * 0.7, s * 0.06);
        for (var k = 0; k < 6; k++) { var px = -h * 0.85 + k * h * 0.34; ctx.rect(px, -h * 0.05, h * 0.18, h * 0.18); }
        break;
      case 'pi':
        roundRect(-h, -h * 0.65, s, s * 0.65, s * 0.06);
        ctx.rect(-h * 0.2, -h * 0.25, h * 0.5, h * 0.5);
        for (var g = 0; g < 7; g++) { ctx.moveTo(-h * 0.8 + g * h * 0.24, -h * 0.5); ctx.lineTo(-h * 0.8 + g * h * 0.24 + 0.01, -h * 0.5); }
        ctx.rect(h * 0.55, h * 0.1, h * 0.35, h * 0.4);
        break;
      case 'server':
        roundRect(-h * 0.75, -h, s * 0.75, h * 0.62, s * 0.05);
        roundRect(-h * 0.75, -h * 0.3, s * 0.75, h * 0.62, s * 0.05);
        roundRect(-h * 0.75, h * 0.4, s * 0.75, h * 0.62, s * 0.05);
        ctx.moveTo(h * 0.35, -h * 0.7); ctx.lineTo(h * 0.5, -h * 0.7);
        ctx.moveTo(h * 0.35, 0); ctx.lineTo(h * 0.5, 0);
        ctx.moveTo(h * 0.35, h * 0.7); ctx.lineTo(h * 0.5, h * 0.7);
        break;
      case 'cloud':
        ctx.moveTo(-h * 0.9, h * 0.4);
        ctx.bezierCurveTo(-h * 1.4, h * 0.4, -h * 1.2, -h * 0.4, -h * 0.6, -h * 0.3);
        ctx.bezierCurveTo(-h * 0.5, -h * 1.0, h * 0.5, -h * 1.0, h * 0.55, -h * 0.25);
        ctx.bezierCurveTo(h * 1.3, -h * 0.4, h * 1.4, h * 0.4, h * 0.9, h * 0.4);
        ctx.closePath();
        break;
      case 'camera':
        roundRect(-h * 0.9, -h * 0.4, s * 0.7, h * 0.8, s * 0.08);
        ctx.moveTo(-h * 0.2, 0); ctx.arc(-h * 0.2 - h * 0.001, 0, h * 0.22, 0, Math.PI * 2);
        ctx.moveTo(h * 0.5, -h * 0.25); ctx.lineTo(h, -h * 0.5); ctx.lineTo(h, h * 0.5); ctx.lineTo(h * 0.5, h * 0.25);
        break;
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(34,211,238,0.12)';
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(165,243,252,0.95)';
    ctx.stroke();
    ctx.restore();

    function roundRect(rx, ry, rw, rh, rr) {
      ctx.moveTo(rx + rr, ry);
      ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rr);
      ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rr);
      ctx.arcTo(rx, ry + rh, rx, ry, rr);
      ctx.arcTo(rx, ry, rx + rw, ry, rr);
      ctx.closePath();
    }
  }

  // ---------- HUD ----------
  var logIdx = 0, phaseIdx = 0, hudTick = 0;
  function hud(nodes, links) {
    while (logIdx < LOG.length && t >= LOG[logIdx][0]) {
      var L = LOG[logIdx];
      var li = document.createElement('li');
      if (L[1] === 'ok') li.className = 'ok';
      var text = L[2];
      if (L[1] === 'route' && text === 'learning paths…') text = 'learning paths… ' + links.toLocaleString('en-US') + ' so far';
      li.innerHTML = '<span class="t">[' + (L[0] / 1000).toFixed(2).padStart(5, '0') + ']</span><span class="k">' + L[1] + '</span>' + text;
      hudLog.appendChild(li);
      while (hudLog.children.length > 6) hudLog.removeChild(hudLog.firstChild);
      logIdx++;
    }
    while (phaseIdx < PHASES.length && t >= PHASES[phaseIdx][0]) {
      hudPhase.textContent = PHASES[phaseIdx][1];
      phaseIdx++;
    }
    if (t - hudTick > 90) {
      hudTick = t;
      hudNodes.textContent = nodes.toLocaleString('en-US');
      hudLinks.textContent = links.toLocaleString('en-US');
      hudPps.textContent = Math.round(ppsShown).toLocaleString('en-US');
      hudClock.textContent = 't+' + (t / 1000).toFixed(2).padStart(5, '0');
    }
  }

  // ---------- header target ----------
  function headerTargets() {
    var rect = first.getBoundingClientRect();
    var f = parseFloat(getComputedStyle(first).fontSize);
    var probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    first.appendChild(probe);
    var by = probe.getBoundingClientRect().bottom;
    first.removeChild(probe);
    var bx = rect.left;
    for (var i = 0; i < N; i++) { HX[i] = bx + U[i] * f; HY[i] = by + V[i] * f; }
  }

  // ---------- frame ----------
  var settleStarted = false;

  function frame(ts) {
    if (done) return;
    var dt = last_ts ? Math.min(ts - last_ts, 50) : 16;
    last_ts = ts;
    t += dt;

    var cam = camera();
    var fx = cam[0], fy = cam[1], z = cam[2];
    var hw = W / 2, hh = H / 2;

    var sp = 0;
    if (t >= T.settle) {
      if (!settleStarted) {
        settleStarted = true;
        headerTargets();
        introEl.classList.add('settling');
        markSeen();
      }
      sp = easeIO(prog(T.settle, T.settleDur));
    }

    // positions
    var arrived = 0;
    for (var i = 0; i < N; i++) {
      var wx = PX[i], wy = PY[i];
      if (t < TS[i]) { STATE[i] = 0; continue; }
      if (t < TA[i]) {
        STATE[i] = 1;
        var p = easeOut((t - TS[i]) / FD[i]);
        var k = 1 - p;
        var ang = CURL[i] * k;
        var ca = Math.cos(ang), sa = Math.sin(ang);
        var ox = OX[i] * k, oy = OY[i] * k;
        wx += ox * ca - oy * sa;
        wy += ox * sa + oy * ca;
      } else { STATE[i] = 2; arrived++; }
      var sx = (wx - fx) * z + hw, sy = (wy - fy) * z + hh;
      if (sp > 0) { sx = lerp(sx, HX[i], sp); sy = lerp(sy, HY[i], sp); }
      SX[i] = sx; SY[i] = sy;
    }

    // edges become live
    while (eIdx < edges.length && edges[eIdx][2] <= t) { partial.push(edges[eIdx]); eIdx++; }

    ctx.clearRect(0, 0, W, H);

    var fade = 1 - sp;
    var iconK = 1 - smooth(prog(T.mesh + 400, 1600));

    // backbone links
    ctx.lineWidth = 1.3;
    for (var b = 0; b < backbone.length; b++) {
      var bb = backbone[b];
      var bp = prog(bb.t, 650);
      if (bp <= 0) continue;
      var ax = SX[bb.a], ay = SY[bb.a], bx = SX[bb.b], by = SY[bb.b];
      ctx.strokeStyle = 'rgba(34,211,238,' + (0.25 + 0.5 * iconK) * fade + ')';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(lerp(ax, bx, easeOut(bp)), lerp(ay, by, easeOut(bp)));
      ctx.stroke();
      if (bp < 1) {
        ctx.fillStyle = 'rgba(207,250,254,' + fade + ')';
        ctx.fillRect(lerp(ax, bx, easeOut(bp)) - 2, lerp(ay, by, easeOut(bp)) - 2, 4, 4);
      }
    }

    // mesh edges
    var still = [];
    var lw = clamp(0.55 * Math.sqrt(z), 0.5, 1.2) * lerp(1, 0.4, sp);
    ctx.lineWidth = lw;
    ctx.strokeStyle = 'rgba(34,211,238,' + 0.3 * fade + ')';
    ctx.beginPath();
    for (var e = 0; e < arrivedEdges.length; e++) {
      var E = arrivedEdges[e];
      ctx.moveTo(SX[E[0]], SY[E[0]]);
      ctx.lineTo(SX[E[1]], SY[E[1]]);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(165,243,252,' + 0.75 * fade + ')';
    ctx.beginPath();
    for (e = 0; e < partial.length; e++) {
      var P = partial[e];
      var pp = (t - P[2]) / 260;
      if (pp >= 1) { arrivedEdges.push(P); continue; }
      still.push(P);
      var a0 = TA[P[0]] <= TA[P[1]] ? P[0] : P[1];
      var a1 = a0 === P[0] ? P[1] : P[0];
      ctx.moveTo(SX[a0], SY[a0]);
      ctx.lineTo(lerp(SX[a0], SX[a1], pp), lerp(SY[a0], SY[a1], pp));
    }
    ctx.stroke();
    partial = still;

    // pulse
    var pulseP = prog(T.pulse, T.pulseDur);
    var front = pulseP * (maxHop + 6) - 3;
    var pulsing = pulseP > 0 && pulseP < 1;
    if (pulsing) {
      ctx.strokeStyle = 'rgba(207,250,254,' + 0.85 * fade + ')';
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      for (e = 0; e < arrivedEdges.length; e++) {
        var E2 = arrivedEdges[e];
        var hh2 = (HOP[E2[0]] + HOP[E2[1]]) / 2;
        if (Math.abs(hh2 - front) < 1.2) {
          ctx.moveTo(SX[E2[0]], SY[E2[0]]);
          ctx.lineTo(SX[E2[1]], SY[E2[1]]);
        }
      }
      ctx.stroke();
    }

    // nodes
    var r = Math.max(clamp(0.9 * Math.sqrt(z), 1, 2.4) * lerp(1, 0.7, sp), 1.1);
    ctx.fillStyle = sp > 0 ? 'rgba(' + Math.round(lerp(165, 230, sp)) + ',' + Math.round(lerp(243, 237, sp)) + ',' + Math.round(lerp(252, 243, sp)) + ',0.95)' : 'rgba(165,243,252,0.9)';
    ctx.beginPath();
    for (i = 0; i < N; i++) {
      if (STATE[i] !== 2) continue;
      ctx.rect(SX[i] - r / 2, SY[i] - r / 2, r, r);
    }
    ctx.globalAlpha = sp > 0.78 ? 1 - smooth((sp - 0.78) / 0.22) : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (pulsing) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (i = 0; i < N; i++) {
        if (STATE[i] !== 2) continue;
        var dh = Math.abs(HOP[i] - front);
        if (dh < 1.5) { var rr = r * (2.4 - dh); ctx.rect(SX[i] - rr / 2, SY[i] - rr / 2, rr, rr); }
      }
      ctx.fill();
    }

    // in-flight streaks
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(34,211,238,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    var flying = 0;
    for (i = 0; i < N; i++) {
      if (STATE[i] !== 1) continue;
      flying++;
      var pr = (t - TS[i]) / FD[i];
      var tail = (1 - pr) * 0.05 + 0.015;
      var k2 = 1 - easeOut(Math.max(0, pr - tail));
      var ang2 = CURL[i] * k2;
      var c2 = Math.cos(ang2), s2 = Math.sin(ang2);
      var tx = PX[i] + OX[i] * k2 * c2 - OY[i] * k2 * s2;
      var ty = PY[i] + OX[i] * k2 * s2 + OY[i] * k2 * c2;
      ctx.moveTo((tx - fx) * z + hw, (ty - fy) * z + hh);
      ctx.lineTo(SX[i], SY[i]);
    }
    ctx.stroke();
    ctx.fillStyle = '#cffafe';
    ctx.beginPath();
    for (i = 0; i < N; i++) if (STATE[i] === 1) ctx.rect(SX[i] - 1.2, SY[i] - 1.2, 2.4, 2.4);
    ctx.fill();

    // scripted packets
    var hA = heroes[0].i, hB = heroes[1].i;
    if (!frame.p1 && t >= T.packet1) { frame.p1 = 1; addPacket(hA, hB, 900, 1); }
    if (!frame.p2 && t >= T.packet1 + 1000) { frame.p2 = 1; addPacket(hB, hA, 750, 1); }
    if (!frame.p3 && t >= T.packet1 + 1700) { frame.p3 = 1; addPacket(hA, hB, 520, 1); }
    for (b = 0; b < backbone.length; b++) {
      var bk = backbone[b];
      if (!bk.sent && t >= bk.t + 650 && b > 0) { bk.sent = 1; addPacket(bk.a, bk.b, 600, 1); }
    }

    // ambient packet spawning
    var rate = 0;
    if (t > T.heroes && t < T.settle) {
      rate = Math.min(MOBILE ? 90 : 220, 2 + arrivedEdges.length * 0.06 + backbone.length * 0.6);
      spawnAcc += rate * dt / 1000;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        if (arrivedEdges.length > 20 && Math.random() < 0.9) {
          var Ed = arrivedEdges[(Math.random() * arrivedEdges.length) | 0];
          var fwd = Math.random() < 0.5;
          addPacket(fwd ? Ed[0] : Ed[1], fwd ? Ed[1] : Ed[0], 0);
        } else {
          var bq = backbone[(Math.random() * backbone.length) | 0];
          if (t > bq.t + 650) addPacket(bq.a, bq.b, 0);
        }
      }
    }
    ppsShown = lerp(ppsShown, rate * 7.3, 0.08);

    // draw packets
    var keep = [];
    ctx.fillStyle = '#e0fcff';
    ctx.strokeStyle = 'rgba(165,243,252,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    var dotPath = new Path2D();
    for (var q = 0; q < packets.length; q++) {
      var pk = packets[q];
      var ax2 = SX[pk.a], ay2 = SY[pk.a], bx2 = SX[pk.b], by2 = SY[pk.b];
      if (!pk.dur) {
        var len = Math.hypot(bx2 - ax2, by2 - ay2);
        pk.dur = clamp(len / (t < T.mesh ? 420 : 780) * 1000, 90, 900);
      }
      var pq = (t - pk.t0) / pk.dur;
      if (pq >= 1) {
        if (pk.hops < 4 && t < T.settle && Math.random() < 0.55 && adj[pk.b].length) {
          var nb = adj[pk.b][(Math.random() * adj[pk.b].length) | 0];
          if (STATE[nb] === 2 && nb !== pk.a) {
            pk.a = pk.b; pk.b = nb; pk.t0 = t; pk.dur = 0; pk.hops++;
            keep.push(pk);
          }
        }
        continue;
      }
      keep.push(pk);
      var ep = pk.bright ? easeIO(pq) : pq;
      var qx = lerp(ax2, bx2, ep), qy = lerp(ay2, by2, ep);
      var tq = Math.max(0, ep - 0.22);
      ctx.moveTo(lerp(ax2, bx2, tq), lerp(ay2, by2, tq));
      ctx.lineTo(qx, qy);
      var sz = pk.bright ? 4.5 : 2.2;
      dotPath.rect(qx - sz / 2, qy - sz / 2, sz, sz);
    }
    packets = keep;
    ctx.globalAlpha = fade;
    ctx.stroke();
    ctx.fill(dotPath);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // hero icons + labels
    if (iconK > 0.01 && fade > 0) {
      var S = clamp(Math.min(W, H) * 0.055, 26, 48) * (0.35 + 0.65 * iconK);
      ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      for (var hq = 0; hq < heroes.length; hq++) {
        var he = heroes[hq];
        var hp = prog(he.t, hq === 0 ? 1300 : 700);
        if (hp <= 0) continue;
        var hx = SX[he.i], hy = SY[he.i];
        ctx.fillStyle = 'rgba(3,5,7,' + 0.92 * iconK + ')';
        ctx.beginPath();
        ctx.arc(hx, hy, S * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = iconK;
        icon(he.type, hx, hy, S, easeOut(hp));
        ctx.globalAlpha = iconK * smooth(prog(he.t + 300, 500));
        ctx.fillStyle = hq === 0 ? '#e6edf3' : 'rgba(138,152,166,1)';
        ctx.fillText(he.label, hx, hy + S * 0.78 + 14);
        ctx.globalAlpha = 1;
      }
      // halo on "you"
      if (t < T.mesh + 600) {
        var hx0 = SX[heroes[0].i], hy0 = SY[heroes[0].i];
        var cyc = ((t - T.endpoint) % 1600) / 1600;
        if (t > T.endpoint + 400) {
          ctx.strokeStyle = 'rgba(34,211,238,' + (1 - cyc) * 0.5 * iconK + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(hx0, hy0, S * (0.8 + cyc * 1.6), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // cursor blink before first device
    if (t < T.endpoint) {
      if (((t / 400) | 0) % 2 === 0) {
        ctx.fillStyle = 'rgba(34,211,238,0.9)';
        ctx.fillRect(W / 2 - 5, H / 2 - 9, 10, 18);
      }
    }

    // DOM crossfade near end of settle
    if (sp > 0.78 && !first.classList.contains('on')) first.classList.add('on');

    hud(arrived, arrivedEdges.length + backbone.filter(function (x) { return t > x.t; }).length);

    if (t >= T.end && !settled) {
      settled = true;
      finish(false);
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  // ---------- finish / skip ----------
  function finish(skipped) {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    markSeen();
    removeListeners();
    first.classList.add('on');
    introEl.classList.add('settling');
    skipBtn.remove();
    if (skipped) {
      canvas.style.transition = 'opacity .3s ease';
      canvas.style.opacity = '0';
    } else {
      ctx.clearRect(0, 0, W, H);
    }
    scrambleLast(skipped ? 700 : 1500).then(function () {
      return wipe(skipped ? 600 : 1100);
    });
  }

  function onKey(e) { if (e.key === 'Tab') return; finish(true); }
  function onSkip() { finish(true); }
  function onResize() {
    if (Math.abs(window.innerWidth - W) > 40 || Math.abs(window.innerHeight - H) > 160) finish(true);
  }
  function removeListeners() {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('wheel', onSkip);
    window.removeEventListener('touchmove', onSkip);
    window.removeEventListener('resize', onResize);
    introEl.removeEventListener('pointerdown', onSkip);
  }

  skipBtn.addEventListener('click', onSkip);
  window.addEventListener('keydown', onKey);
  window.addEventListener('wheel', onSkip, { passive: true });
  window.addEventListener('touchmove', onSkip, { passive: true });
  window.addEventListener('resize', onResize);
  introEl.addEventListener('pointerdown', onSkip);

  // ---------- start ----------
  var fontReady = document.fonts && document.fonts.load
    ? Promise.race([
        Promise.all([document.fonts.load('800 100px "Unbounded"'), document.fonts.load('500 11px "IBM Plex Mono"')]),
        new Promise(function (r) { setTimeout(r, 2500); })
      ])
    : Promise.resolve();

  fontReady.then(function () {
    if (done) return;
    try { build(); } catch (err) { finish(true); return; }
    if (N < 20) { finish(true); return; }
    raf = requestAnimationFrame(frame);
  });
})();
