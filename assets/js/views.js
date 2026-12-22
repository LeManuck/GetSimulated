// GetSimulated: separate Picture and Schematic geometry for the LED and the capacitors.
// In the Picture view these parts stand on two legs that go straight down, one grid square apart (pins at local grid
// points (1,0) and (2,0), the body above them). In the Schematic view they keep the symbol between pins three squares
// apart. core.js decides the pin positions (radial() and term()); this file draws the standing parts, moves the wires
// when the view changes, and turns pins that only touched each other into real wires, because a touch in one view
// is not a touch in the other. Loaded after pictures.js (it wraps real() and build()); needs core.js and editor.js.
// Headless runs (CI) never load it, so S.rv stays unset there and the old geometry applies.
(() => {
  if (typeof S === 'undefined' || typeof real !== 'function' || typeof radial !== 'function' || typeof cx === 'undefined') return;
  const TAU = Math.PI * 2, dep = c => !!c && (c.t == 'D' || c.t == 'C');
  const lit = a => (a > 0 ? Math.min(1, a) : 0);
  const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);

  // ---------- drawing ----------
  const sh = (trace, fill, line, w) => {
    cx.save(); cx.shadowBlur = 0; cx.beginPath(); trace();
    if (fill) { cx.fillStyle = fill; cx.fill(); }
    if (line) { cx.strokeStyle = line; cx.lineWidth = w || 1; cx.lineJoin = 'round'; cx.stroke(); }
    cx.restore();
  };
  // The main body keeps the selection glow when selected, otherwise it gets a soft drop shadow
  const bd = (trace, fill, sel) => {
    cx.save(); cx.beginPath(); trace();
    if (!sel) { cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 5; cx.shadowOffsetY = 2; }
    cx.fillStyle = fill; cx.fill(); cx.restore();
  };
  const R = (x, y, w, h, r) => () => cx.roundRect(x, y, w, h, r);
  const O = (x, y, rx, ry) => () => cx.ellipse(x, y, rx, ry, 0, 0, TAU);
  const grad = (g, st) => { st.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const lg = (x1, y1, x2, y2, st) => grad(cx.createLinearGradient(x1, y1, x2, y2), st);
  const rg = (x, y, r, st) => grad(cx.createRadialGradient(x, y, 0, x, y, r), st);
  const tx = (c, x, y, size, col, s) => {
    cx.save(); cx.shadowBlur = 0; cx.translate(x, y); cx.rotate(-c.r * Math.PI / 2);
    cx.font = `bold ${size}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillStyle = col; cx.fillText(s, 0, 0); cx.restore();
  };
  const METAL = [[0, '#8c95a6'], [0.35, '#eef1f6'], [0.6, '#c3cad7'], [1, '#7a8394']];

  // Two straight legs from the pins (24,0) and (48,0) up to the body
  const legs = yb => {
    cx.save(); cx.shadowBlur = 0; cx.lineCap = 'round';
    for (const [w, col] of [[4, 'rgba(0,0,0,.35)'], [2.6, '#c9d0dc'], [0.9, 'rgba(255,255,255,.6)']]) {
      cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath();
      for (const x of [24, 48]) { cx.moveTo(x, 0); cx.lineTo(x, yb); }
      cx.stroke();
    }
    cx.restore();
  };

  // Bodies are drawn with their bottom edge at y = 0 and the part standing up (negative y)
  const BODY = {
    led(c, sel) {
      const a = lit(c.i / 0.015), r = typeof LED === 'function' ? LED(c) : '255,59,59';
      if (a > 0.02) sh(() => cx.arc(36, -28, 42, 0, TAU), rg(36, -28, 42, [[0, `rgba(${r},${a * 0.6})`], [1, `rgba(${r},0)`]]));
      bd(R(21, -46, 30, 42, [15, 15, 2, 2]), lg(21, 0, 51, 0, [[0, `rgba(${r},.82)`], [0.4, `rgba(${r},1)`], [1, `rgba(${r},.68)`]]), sel);
      sh(R(21, -46, 30, 42, [15, 15, 2, 2]), null, `rgba(${r},1)`, 1);
      sh(O(36, -30, 8, 15), `rgba(255,255,255,${0.12 + 0.5 * a})`);
      sh(R(26, -42, 3.6, 22, 2), 'rgba(255,255,255,.4)');
      sh(O(30, -40, 3.4, 4.4), 'rgba(255,255,255,.75)');
      sh(R(17, -6, 38, 6, 2), lg(0, -6, 0, 0, [[0, `rgba(${r},.95)`], [1, `rgba(${r},.55)`]]), 'rgba(0,0,0,.25)', 0.8);
      sh(R(51, -6, 4, 6, 0), 'rgba(0,0,0,.28)'); // flat side of the flange = cathode (pin 2, right)
    },
    elco(c, sel) {
      bd(R(18, -54, 36, 54, [4, 4, 3, 3]), lg(18, 0, 54, 0, [[0, '#0e1c4d'], [0.3, '#3a5fc8'], [0.55, '#2447a8'], [1, '#0a1538']]), sel);
      sh(R(44, -54, 10, 54, [0, 4, 3, 0]), lg(44, 0, 54, 0, METAL));
      sh(O(36, -53, 18, 3.4), lg(18, 0, 54, 0, METAL));
      sh(R(18, -4, 36, 3, 0), '#0b1020');
      [-42, -30, -18].forEach(y => tx(c, 49, y, 9, '#1e3a8a', '\u2212'));
      tx(c, 29, -28, 8, '#e2e8f0', fmt(c.val, 'F'));
      tx(c, 25, -44, 9, '#e2e8f0', '+');
    },
    cer(c, sel) {
      bd(() => cx.arc(36, -18, 18, 0, TAU), rg(32, -24, 24, [[0, '#ffd691'], [0.6, '#e3a64a'], [1, '#b9792a']]), sel);
      sh(() => cx.arc(36, -18, 18, 0, TAU), null, 'rgba(0,0,0,.28)', 1);
      sh(O(29, -25, 3, 6), 'rgba(255,255,255,.4)');
      tx(c, 37, -16, 7, '#5a3a10', fmt(c.val, 'F'));
    },
    tan(c, sel) {
      bd(R(20, -46, 32, 46, [16, 16, 6, 6]), rg(34, -32, 30, [[0, '#ffe58a'], [0.6, '#f0b429'], [1, '#b57a0d']]), sel);
      sh(R(20, -46, 8, 46, [16, 0, 0, 6]), '#3b2a05');
      tx(c, 24, -34, 9, '#fde68a', '+');
      sh(O(42, -30, 3, 7), 'rgba(255,255,255,.35)');
    },
    film(c, sel) {
      bd(R(20, -44, 32, 44, 3), lg(0, -44, 0, 0, [[0, '#f0705a'], [0.3, '#d9452f'], [1, '#8f2517']]), sel);
      sh(R(20, -44, 6, 44, [3, 0, 0, 3]), 'rgba(255,255,255,.28)');
      sh(R(20, -44, 32, 12, [3, 3, 0, 0]), lg(0, -44, 0, -32, [[0, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]));
      tx(c, 37, -22, 8, 'rgba(255,255,255,.8)', 'MKT');
    },
  };

  let warned = false;
  const prev = real;
  real = function (c, L, m) {
    if (radial(c)) {
      const sel = cx.shadowBlur > 0;
      cx.save();
      try {
        const k = c.t == 'D' ? 'led' : (typeof capKey === 'function' ? capKey(c) : 'elco');
        legs(-20);
        cx.translate(0, -20);
        (BODY[k] || BODY.elco)(c, sel);
        return;
      } catch (err) {
        if (!warned) { warned = true; console.warn('views.js: using the older drawing,', err); }
      } finally { cx.restore(); cx.beginPath(); }
    }
    prev(c, L, m);
  };

  // ---------- pins that only touched each other become wires ----------
  const hasLink = (c1, t1, c2, t2) => Object.values(S.links).some(L => L.a.c != null && L.b.c != null &&
    ((L.a.c == c1.id && L.a.t == t1 && L.b.c == c2.id && L.b.t == t2) || (L.a.c == c2.id && L.a.t == t2 && L.b.c == c1.id && L.b.t == t1)));
  // Pairs of pins from different components that sit on the same point (one of them satisfying pred) and have no wire
  function contacts(pred) {
    const at = {}, out = [];
    for (const c of S.comps) term(c).forEach((p, t) => { if (!(c.t == 'G' && t == 1)) (at[K(p)] = at[K(p)] || []).push([c, t]); });
    for (const k in at) {
      const a = at[k];
      for (let i = 0; i < a.length; i++) {
        for (let j = i + 1; j < a.length; j++) {
          const [c1, t1] = a[i], [c2, t2] = a[j];
          if (c1 === c2 || !(pred(c1) || pred(c2)) || hasLink(c1, t1, c2, t2)) continue;
          out.push([c1, t1, c2, t2]);
        }
      }
    }
    return out;
  }
  const addLinks = list => list.map(([c1, t1, c2, t2]) => {
    const id = ++S.nid;
    S.links[id] = { a: { c: c1.id, t: t1 }, b: { c: c2.id, t: t2 } };
    return id;
  });
  const flat = f => { const was = S.rv; S.rv = false; try { return f(); } finally { S.rv = was; } };

  // Re-route every link whose route no longer starts and ends on its pins (after a change of geometry)
  function fix() {
    for (const id in S.links) {
      const L = S.links[id], a = lp(L.a), b = lp(L.b), P = L.pts;
      if (!a || !b) { delete S.links[id]; continue; }
      if (!P || K(P[0]) != K(a) || K(P[P.length - 1]) != K(b)) { delete L.alt; reroute([+id]); }
    }
  }

  // A circuit that was just loaded (example, generator, saved file, undo) was drawn with the old geometry: its touching
  // pins become wires and the routes are redone. Components that already went through a build keep the flag c.ad.
  let seen = null;
  const build0 = build;
  build = function (keep) {
    if (S.comps !== seen) {
      seen = S.comps;
      try {
        flat(() => addLinks(contacts(c => dep(c) && !c.ad)));
        fix();
      } catch (e) { console.warn('views.js:', e); }
    }
    S.comps.forEach(c => { if (dep(c)) c.ad = 1; });
    return build0(keep);
  };

  // ---------- switching view: every wire of a standing part gets the route it had in that view ----------
  const nearest = (p, id) => {
    let best = null, bd2 = 1e9;
    for (const w of S.wires) {
      if (w[2] === id) continue;
      const q = [clamp(p[0], Math.min(w[0][0], w[1][0]), Math.max(w[0][0], w[1][0])), clamp(p[1], Math.min(w[0][1], w[1][1]), Math.max(w[0][1], w[1][1]))];
      const d = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
      if (d < bd2) { bd2 = d; best = q; }
    }
    return best;
  };
  function swapView() {
    const ids = Object.keys(S.links).map(Number), todo = [];
    for (const id of ids) {
      const L = S.links[id], a = lp(L.a), b = lp(L.b);
      if (!a || !b) { delete S.links[id]; continue; }
      if (!(dep(cb(L.a.c)) || dep(cb(L.b.c)))) continue;
      const alt = L.alt;
      L.alt = L.pts;
      if (alt && alt.length > 1 && K(alt[0]) == K(a) && K(alt[alt.length - 1]) == K(b)) L.pts = alt;
      else { L.pts = undefined; todo.push(id); }
    }
    rebuildWires();
    todo.forEach(id => reroute([id]));
    // A wire that ended on the middle of another wire stays on that wire, even if the wire moved
    for (const id of ids) {
      const L = S.links[id];
      if (!L) continue;
      let moved = false;
      for (const k of ['a', 'b']) {
        const e = L[k];
        if (e.p && !S.wires.some(w => w[2] !== id && onSeg(e.p, w[0], w[1]))) {
          const q = nearest(e.p, id);
          if (q) { e.p = q; moved = true; }
        }
      }
      if (moved) reroute([id]);
    }
    build(true);
  }

  S.rv = true;
  let cur = S.real;
  Object.defineProperty(S, 'real', {
    enumerable: true,
    configurable: true,
    get: () => cur,
    set(v) {
      if (!!v === !!cur) { cur = v; return; }
      try { addLinks(contacts(dep)); } catch (e) { console.warn('views.js:', e); } // touches of this view, before they move
      cur = v;
      try { swapView(); } catch (e) { console.warn('views.js:', e); }
    }
  });

  // The first example was placed by app.js before this file loaded
  try { build(); } catch (e) { console.warn('views.js:', e); }
})();
