(function () {
  'use strict';

  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var HUBS = [
    ['slab', 'TheSlabGuy', 'work'],
    ['dell', 'Dellicker Strategies', 'work'],
    ['rocket', 'NJIT Rocketry', 'work'],
    ['mm', 'MakerMetrics', 'proj'],
    ['dh', 'DanceHeats', 'proj'],
    ['pis', 'Pistachio', 'proj'],
    ['loom', 'Project LOOM', 'proj'],
    ['pi', 'Pi Home Lab', 'proj'],
    ['wallet', 'Bitcoin Wallet', 'proj'],
    ['trading', 'Trading Study', 'proj'],
    ['ctf', 'JerseyCTF', 'act'],
    ['njit', 'NJIT', 'act'],
    ['stevens', 'Stevens', 'act'],
    ['bergen', 'Bergen CC', 'act']
  ];
  var SKILLS = [
    ['Python', 'loom trading ctf bergen'],
    ['TypeScript', 'mm dh'],
    ['Stripe', 'mm'],
    ['OAuth / REST APIs', 'mm slab'],
    ['Access management', 'rocket pi'],
    ['Team leadership', 'rocket'],
    ['Ground support (EGSE)', 'rocket'],
    ['PHP', 'njit'],
    ['Reverse engineering', 'pi slab'],
    ['Next.js / React', 'mm dh'],
    ['Supabase / Postgres', 'mm dh'],
    ['HTML / CSS / JS', 'mm rocket njit stevens'],
    ['Vercel', 'mm dh'],
    ['Deno edge functions', 'dh'],
    ['Web scraping (polite)', 'dh'],
    ['Entity matching', 'dh loom'],
    ['Graph + vector DBs', 'loom'],
    ['LLM tooling / MCP', 'loom mm'],
    ['Git', 'mm dh pis loom trading wallet'],
    ['Docker', 'pi'],
    ['WireGuard', 'pi'],
    ['Cloudflare DNS', 'pi'],
    ['Linux', 'pi stevens'],
    ['Networking (Cisco)', 'njit bergen'],
    ['NIST / ISO 27001', 'dell'],
    ['Digital forensics', 'ctf bergen'],
    ['Steganography', 'ctf'],
    ['OSINT', 'ctf'],
    ['Cryptography', 'bergen wallet mm pis'],
    ['BIP-84', 'wallet'],
    ['Android Keystore', 'wallet pis'],
    ['Flutter / Dart', 'pis'],
    ['SQLite (Drift)', 'pis'],
    ['Double-entry accounting', 'pis slab'],
    ['Data visualization', 'pis mm dh'],
    ['Java', 'stevens njit'],
    ['Data structures', 'stevens'],
    ['Risk management', 'trading'],
    ['Unit economics', 'slab'],
    ['Etsy SEO', 'slab'],
    ['Presenting', 'dell'],
    ['Obsidian', 'pi loom']
  ];
  var COLORS = { work: '#ff9a6b', proj: '#8ea4ff', act: '#7fcf9b', skill: '#8f8b85' };

  function build() {
    var nodes = [], index = {}, links = [];
    HUBS.forEach(function (h) {
      index[h[0]] = nodes.length;
      nodes.push({ id: h[0], label: h[1], type: h[2], hub: true, deg: 0 });
    });
    SKILLS.forEach(function (s) {
      var i = nodes.length;
      nodes.push({ id: 's' + i, label: s[0], type: 'skill', hub: false, deg: 0 });
      s[1].split(' ').forEach(function (h) {
        var j = index[h];
        links.push([i, j]);
        nodes[i].deg++; nodes[j].deg++;
      });
    });
    nodes.forEach(function (n, i) {
      n.nb = [];
      n.r = n.hub ? Math.min(15, 7 + n.deg * 0.9) : Math.min(8, 3.6 + n.deg * 1.1);
    });
    links.forEach(function (l) { nodes[l[0]].nb.push(l[1]); nodes[l[1]].nb.push(l[0]); });
    return { nodes: nodes, links: links };
  }

  function srList(g) {
    var el = document.getElementById('graph-list');
    if (!el) return;
    var ul = document.createElement('ul');
    g.nodes.filter(function (n) { return !n.hub; }).forEach(function (n) {
      var li = document.createElement('li');
      li.textContent = n.label + ': used in ' + n.nb.map(function (j) { return g.nodes[j].label; }).join(', ');
      ul.appendChild(li);
    });
    el.appendChild(ul);
  }

  function init() {
    var canvas = document.getElementById('graph');
    if (!canvas) return null;
    var ctx = canvas.getContext('2d');
    var readout = document.getElementById('graph-readout');
    var g = build();
    srList(g);
    var N = g.nodes, L = g.links;
    var Wd = 0, Ht = 0, dpr = 1;
    var alpha = 1, raf = 0, running = false, started = false;
    var hover = -1, selected = -1, drag = -1, downAt = null, moved = false;

    function size() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      Wd = r.width; Ht = r.height;
      canvas.width = Math.round(Wd * dpr);
      canvas.height = Math.round(Ht * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function seed() {
      N.forEach(function (n, i) {
        var a = (i / N.length) * Math.PI * 2 * 3.1;
        var d = n.hub ? 20 : 40;
        n.x = Wd / 2 + Math.cos(a) * d * (0.5 + Math.random());
        n.y = Ht / 2 + Math.sin(a) * d * (0.5 + Math.random());
        n.vx = 0; n.vy = 0;
      });
    }

    function tick() {
      var cx = Wd / 2, cy = Ht / 2 + 6;
      var small = Wd < 600;
      var rep = small ? 1700 : 5200;
      var i, j, a, b, dx, dy, d2, d, f;
      for (i = 0; i < N.length; i++) {
        a = N[i];
        for (j = i + 1; j < N.length; j++) {
          b = N[j];
          dx = b.x - a.x; dy = b.y - a.y;
          d2 = dx * dx + dy * dy;
          if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; }
          if (d2 < 100) d2 = 100;
          if (d2 > 250000) continue;
          d = Math.sqrt(d2);
          f = (rep * (a.hub && b.hub ? 2.2 : 1)) / d2 * alpha;
          dx /= d; dy /= d;
          a.vx -= dx * f; a.vy -= dy * f;
          b.vx += dx * f; b.vy += dy * f;
        }
      }
      var rest = small ? 56 : 86;
      for (i = 0; i < L.length; i++) {
        a = N[L[i][0]]; b = N[L[i][1]];
        dx = b.x - a.x; dy = b.y - a.y;
        d = Math.sqrt(dx * dx + dy * dy) || 1;
        f = (d - rest) * 0.035 * alpha;
        dx /= d; dy /= d;
        a.vx += dx * f; a.vy += dy * f;
        b.vx -= dx * f; b.vy -= dy * f;
      }
      var gx = small ? 0.009 : 0.0025, gy = small ? 0.004 : 0.0065;
      for (i = 0; i < N.length; i++) {
        a = N[i];
        a.vx += (cx - a.x) * gx * alpha;
        a.vy += (cy - a.y) * gy * alpha;
        if (i === drag) { a.vx = 0; a.vy = 0; continue; }
        a.vx *= 0.8; a.vy *= 0.8;
        a.x += a.vx; a.y += a.vy;
        var pad = a.r + 8;
        a.x = Math.max(pad, Math.min(Wd - pad, a.x));
        a.y = Math.max(pad + 40, Math.min(Ht - pad - 40, a.y));
      }
      alpha = Math.max(drag >= 0 ? 0.25 : 0, alpha * 0.991);
    }

    function focusSet() {
      var f = selected >= 0 ? selected : hover;
      if (f < 0) return null;
      var s = {}; s[f] = 2;
      N[f].nb.forEach(function (j) { s[j] = 1; });
      return { id: f, set: s };
    }

    function draw() {
      ctx.clearRect(0, 0, Wd, Ht);
      var fs = focusSet();
      var i, n, l;
      ctx.lineWidth = 1;
      ctx.strokeStyle = fs ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      for (i = 0; i < L.length; i++) {
        l = L[i];
        if (fs && (l[0] === fs.id || l[1] === fs.id)) continue;
        ctx.moveTo(N[l[0]].x, N[l[0]].y);
        ctx.lineTo(N[l[1]].x, N[l[1]].y);
      }
      ctx.stroke();
      if (fs) {
        var fc = COLORS[N[fs.id].type === 'skill' ? 'skill' : N[fs.id].type];
        ctx.strokeStyle = N[fs.id].type === 'skill' ? '#e9e5dc' : fc;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (i = 0; i < L.length; i++) {
          l = L[i];
          if (l[0] !== fs.id && l[1] !== fs.id) continue;
          ctx.moveTo(N[l[0]].x, N[l[0]].y);
          ctx.lineTo(N[l[1]].x, N[l[1]].y);
        }
        ctx.stroke();
      }
      for (i = 0; i < N.length; i++) {
        n = N[i];
        var on = !fs || fs.set[i];
        ctx.globalAlpha = on ? 1 : 0.16;
        ctx.fillStyle = n.type === 'skill' && fs && fs.set[i] ? '#d8d3ca' : COLORS[n.type];
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
        if (fs && fs.id === i) {
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (i = 0; i < N.length; i++) {
        n = N[i];
        var lit = fs && fs.set[i];
        ctx.globalAlpha = !fs ? (n.hub ? 0.95 : 0.62) : lit ? 1 : 0.1;
        ctx.font = n.hub ? '600 13px Figtree, system-ui, sans-serif' : (lit ? '600 ' : '400 ') + '12px Figtree, system-ui, sans-serif';
        ctx.fillStyle = n.hub || lit ? '#f4f1eb' : '#b9b5ae';
        ctx.fillText(n.label, n.x, n.y + n.r + 5);
      }
      ctx.globalAlpha = 1;
    }

    function loop() {
      tick();
      draw();
      if (alpha > 0.004 || drag >= 0) raf = requestAnimationFrame(loop);
      else running = false;
    }
    function kick(a) {
      alpha = Math.max(alpha, a);
      if (!running) { running = true; raf = requestAnimationFrame(loop); }
    }

    function hit(x, y) {
      var best = -1, bd = 1e9;
      for (var i = 0; i < N.length; i++) {
        var dx = N[i].x - x, dy = N[i].y - y, d = dx * dx + dy * dy;
        var r = N[i].r + 10;
        if (d < r * r && d < bd) { bd = d; best = i; }
      }
      return best;
    }
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    }
    function updateReadout() {
      var f = selected >= 0 ? selected : hover;
      if (f < 0) { readout.textContent = selected < 0 ? 'Nothing selected' : ''; return; }
      var n = N[f];
      var names = n.nb.map(function (j) { return N[j].label; }).join(', ');
      readout.innerHTML = '';
      var b = document.createElement('b');
      b.textContent = n.label;
      readout.appendChild(b);
      readout.appendChild(document.createTextNode(n.hub ? ' uses ' + names : ' shows up in ' + names));
    }

    canvas.addEventListener('pointerdown', function (e) {
      var p = pos(e);
      var h = hit(p[0], p[1]);
      downAt = p; moved = false;
      if (h >= 0) {
        drag = h;
        canvas.setPointerCapture(e.pointerId);
        canvas.classList.add('dragging');
        kick(0.3);
      }
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = pos(e);
      if (drag >= 0) {
        if (downAt && Math.hypot(p[0] - downAt[0], p[1] - downAt[1]) > 4) moved = true;
        N[drag].x = p[0]; N[drag].y = p[1];
        kick(0.25);
        return;
      }
      if (e.pointerType === 'touch') return;
      var h = hit(p[0], p[1]);
      if (h !== hover) {
        hover = h;
        canvas.classList.toggle('pointing', h >= 0);
        updateReadout();
        if (!running) draw();
      }
    });
    function end(e) {
      var p = pos(e);
      if (drag >= 0) {
        canvas.releasePointerCapture && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId) && canvas.releasePointerCapture(e.pointerId);
        canvas.classList.remove('dragging');
      }
      if (!moved) {
        var h = hit(p[0], p[1]);
        selected = h === selected ? -1 : h;
        updateReadout();
        if (!running) draw();
      }
      drag = -1;
      downAt = null;
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', function () { drag = -1; canvas.classList.remove('dragging'); });
    canvas.addEventListener('pointerleave', function () {
      if (drag >= 0) return;
      hover = -1;
      canvas.classList.remove('pointing');
      updateReadout();
      if (!running) draw();
    });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (!started) return;
        var ow = Wd, oh = Ht;
        size();
        N.forEach(function (n) { n.x *= Wd / ow; n.y *= Ht / oh; });
        kick(0.3);
      }, 150);
    });

    return {
      start: function () {
        if (started) return;
        started = true;
        size();
        seed();
        if (REDUCE) {
          for (var k = 0; k < 400; k++) tick();
          alpha = 0;
          draw();
        } else {
          kick(1);
        }
      }
    };
  }

  window.AKGraph = { init: init };
})();
