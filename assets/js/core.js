// GetSimulated: core. Component tables, state, utilities, wire routing, MNA solver, and the thermal/failure model.
// Loaded after i18n.js and parts.js; the other scripts (scope.js, editor.js, app.js) use the globals defined here.

let G = 24;
const $ = s => document.querySelector(s);
const cv = $('#cv'), cx = cv.getContext('2d'), sc = $('#sc'), sx = sc.getContext('2d');
const DPR = Math.min(devicePixelRatio || 1, 2);
const V = { z: 1, x: 0, y: 0 };
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// ---------- Transistors: one component kind 'Q'; the actual part code is chosen through c.ct ----------
// The table is built from PARTDB.transistors (parts.js). Fields:
//   k  kind (npn, pnp, nmos, pmos)        pk  package (TO92, TO220)
//   o  leg order from top to bottom as drawn: B/G = control, C/D = upper side of the symbol, E/S = lower side
//   bf typical hFE (BJT)                  vt  threshold voltage in V (MOSFET)
//   kk square-law constant in A/V^2 (MOSFET, derived from datasheet Rds(on))
//   vg maximum gate-source voltage in V   pm  maximum power without a heatsink in W
//   d  one-line description
//   gc gain choices of a BJT, [{ key, bf, range? }]: 'typ', 'min' and 'max' (when the datasheet gives a range) and one
//      entry per datasheet gain group
//   vr per-choice variants of this entry (same fields, different bf); tp() returns the variant picked in c.hg
const mid = r => Math.round(Math.sqrt(r[0] * r[1])); // gain of a group = middle of its range (geometric mean)
function gainChoices(p) {
  const o = [{ key: 'typ', bf: p.hfe }];
  if (p.hfeRange) o.push({ key: 'min', bf: p.hfeRange[0] }, { key: 'max', bf: p.hfeRange[1] });
  for (const [g, r] of Object.entries(p.hfeGroups || {})) o.push({ key: g, bf: mid(r), range: r });
  return o;
}
const TR = {};
for (const [code, p] of Object.entries(PARTDB.transistors)) {
  const e = { k: p.type, pk: p.package, o: p.pins, pm: p.pmax, d: loc(p.note) };
  if (p.hfe != null) e.bf = p.hfe;
  if (p.vth != null) { e.vt = p.vth; e.kk = p.k; e.vg = p.vgmax; }
  if (p.hfe != null) {
    e.gc = gainChoices(p);
    e.vr = Object.fromEntries(e.gc.map(g => [g.key, { ...e, bf: g.bf }]));
  }
  TR[code] = e;
}
const TR_DEF = '2N3904';
// The table entry for a transistor component; for a BJT with a chosen gain (c.hg) it is the matching variant
const tp = c => {
  const t = TR[c.ct] || TR[TR_DEF];
  return (c.hg && t.vr && t.vr[c.hg]) || t;
};
const is3 = c => c.t == 'Q';
const isB = c => c.t == 'Q' && (tp(c).k == 'npn' || tp(c).k == 'pnp');
const isF = c => c.t == 'Q' && (tp(c).k == 'nmos' || tp(c).k == 'pmos');
const pol = c => (tp(c).k == 'npn' || tp(c).k == 'nmos') ? 1 : -1; // +1 NPN / N-channel, -1 PNP / P-channel
const SLOT = { B: 0, G: 0, C: 1, D: 1, E: 2, S: 2 }; // leg letter -> electrical pin index (0 = control, 1 = C/D, 2 = E/S)
const dct = t => t == 'C' ? 'elco' : t == 'Q' ? TR_DEF : undefined; // initial c.ct per component kind
const bmx = c => tp(c).pk == 'TO220' ? 66 : 58; // body centre along the leg axis (local pixels)

// Saves from v1.11 stored transistors as kinds U, M, N; convert them to 'Q' with the equivalent part code
function migrate(c) {
  const m = { U: '2N3906', M: '2N7000', N: 'IRF9540N' };
  if (c.t in m) { c.ct = m[c.t]; c.t = 'Q'; }
  if (c.t == 'Q' && !TR[c.ct]) c.ct = TR_DEF;
}

const T = {
  V: { n: loc('Battery'), u: 'V', v: 9, p: [1.5, 3, 3.3, 5, 9, 12] },
  A: { n: loc('AC source'), u: 'V', v: 5, p: [1, 3, 5, 9, 12], f: 50, fp: [1, 10, 50, 60, 100, 500, 1000] },
  R: { n: loc('Resistor'), u: 'Ω', v: 330, p: [10, 100, 220, 330, 470, 1e3, 2200, 4700, 1e4, 1e5, 1e6] },
  C: { n: loc('Capacitor'), u: 'F', v: 1e-5 },
  L: { n: loc('Inductor'), u: 'H', v: .01, p: [1e-3, .01, .1, 1] },
  D: { n: loc('LED'), u: 'V', v: PARTDB.leds[0].vf, p: PARTDB.leds.map(x => x.vf), nm: PARTDB.leds.map(x => loc(x.name)) },
  J: { n: loc('Diode'), u: 'V', v: PARTDB.diodes[0].vf, p: PARTDB.diodes.map(x => x.vf), nm: PARTDB.diodes.map(x => x.code) },
  S: { n: loc('Switch') },
  G: { n: 'GND' },
  Q: { n: loc('Transistor'), u: '', v: 0 }
};

// Capacitor types (stored on the component as c.ct), built from PARTDB.capacitors.
// pol = polarized: pin 1 = (+), pin 2 = (−). Polarized capacitors (electrolytic, tantalum) are simulated with a reverse
// protection diode inside (see step()). s = short name used in canvas labels. The capacitance is typed manually
// (default 10 µF).
const CAPT = {};
const CAPV = {}; // maximum working voltage per capacitor type (V)
for (const [k, p] of Object.entries(PARTDB.capacitors)) {
  CAPT[k] = { n: loc(p.name), s: loc(p.short), pol: p.polarized };
  CAPV[k] = p.vmax;
}
const capKey = c => CAPT[c.ct] ? c.ct : 'elco';
const ctype = c => CAPT[capKey(c)];

// Pin names per component (index 0 = pin 1, 1 = pin 2, 2 = pin 3) and polarity: +1 positive, -1 negative, 0 neutral
const PIN = {
  V: [[loc('− Negative'), -1], [loc('+ Positive'), 1]],
  A: [[loc('Terminal −'), -1], [loc('Terminal +'), 1]],
  R: [[loc('Pin 1'), 0], [loc('Pin 2'), 0]],
  L: [[loc('Pin 1'), 0], [loc('Pin 2'), 0]],
  S: [[loc('Contact 1'), 0], [loc('Contact 2'), 0]],
  D: [[loc('Anode (+)'), 1], [loc('Cathode (−)'), -1]],
  J: [[loc('Anode (+)'), 1], [loc('Cathode (−)'), -1]],
  G: [['GND', 0], ['GND', 0]]
};
// Transistor pin names by kind (index 0 = control, 1 = C/D, 2 = E/S)
const PIN3 = {
  npn: [[loc('Base (B)'), 0], [loc('Collector (C)'), 1], [loc('Emitter (E)'), -1]],
  pnp: [[loc('Base (B)'), 0], [loc('Collector (C)'), -1], [loc('Emitter (E)'), 1]],
  nmos: [[loc('Gate (G)'), 0], [loc('Drain (D)'), 1], [loc('Source (S)'), -1]],
  pmos: [[loc('Gate (G)'), 0], [loc('Drain (D)'), -1], [loc('Source (S)'), 1]]
};
const pinInfo = (c, t) => c.t == 'C'
  ? (ctype(c).pol ? [[loc('+ Positive'), 1], [loc('− Negative'), -1]] : [[loc('Pin 1'), 0], [loc('Pin 2'), 0]])[t]
  : c.t == 'Q' ? PIN3[tp(c).k][t] : PIN[c.t][t];

const TC = {
  V: '#ef4444', A: '#ef4444', R: '#f59e0b', C: '#3b82f6', L: '#8b5cf6', D: '#10b981', J: '#f97316', S: '#64748b', G: '#64748b',
  Q: '#0ea5e9'
};

const IC = {
  sel: 'M5 3l12 8-5 1-3 5z',
  wire: 'M4 18h8V6h8',
  del: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  rot: 'M21 12a9 9 0 1 1-9-9c2.5 0 4.8 1 6.5 2.6L21 8M21 3v5h-5',
  V: 'M2 12h8M10 6v12M14 9v6M14 12h8',
  A: 'M2 12h4M18 12h4M6 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0M8 12q2-4 4 0t4 0',
  R: 'M2 12h4l2-5 3 10 3-10 3 10 2-5h3',
  C: 'M2 12h8M10 5v14M14 5v14M14 12h8',
  L: 'M2 12h3c0-5 5-5 5 0c0-5 5-5 5 0c0-5 5-5 5 0h-1',
  D: 'M2 12h6M8 6v12l8-6zM16 6v12M16 12h6M18 4l3-2M20 8l3-2',
  J: 'M2 12h6M8 6v12l8-6zM16 6v12M16 12h6',
  S: 'M2 12h6M16 12h6M8 12l8-6',
  G: 'M12 4v8M5 12h14M8 16h8M10 20h4',
  Q: 'M2 12h7M9 6v12M9 10l8-5M9 14l8 5M12.1 17.8l3.4.2-1.7-3'
};

const ico = (k, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${TC[k] || 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k]}"/></svg>`;

// Example circuits: [name, components, wires]. Component = [kind, x, y, rotation, value, frequency, part code/type].
// Wire = [compIndex, pin, compIndex, pin] (pin 0 = leg a, 1 = leg b; transistor: 0 = control, 1 = C/D, 2 = E/S).
// Transistor: the point (x, y) is the middle leg; the other two legs are one grid square above and below it (rotation 0),
// with the body to the right. The top-middle-bottom leg order follows the part code (see TR).
const EX = [
  [loc('LED + resistor'), [['V', 4, 9, 3], ['R', 4, 6, 0], ['D', 7, 6, 1], ['G', 4, 9, 0]], [[2, 1, 3, 0]]],
  [loc('Capacitor charging (RC)'), [['V', 4, 9, 3, 9], ['S', 4, 6, 0], ['R', 7, 6, 0, 1000], ['C', 10, 6, 1, 1e-4], ['G', 4, 9, 0]], [[3, 1, 4, 0]]],
  [loc('Half-wave rectifier'), [['A', 4, 9, 3, 5], ['J', 4, 6, 0], ['R', 7, 6, 1, 1000], ['C', 10, 6, 1, 1e-5], ['G', 4, 9, 0]], [[2, 0, 3, 0], [3, 1, 2, 1], [2, 1, 4, 0]]],
  // The switch turns the LED on through a BC547 (legs C-B-E from the top): a small base current (about 0.8 mA) controls the LED current (about 21 mA)
  [loc('NPN transistor as a switch'), [['V', 4, 12, 3, 9], ['G', 4, 12, 0], ['S', 4, 9, 0], ['R', 7, 9, 0, 1e4], ['Q', 10, 9, 0, undefined, undefined, 'BC547'], ['D', 10, 5, 1], ['R', 10, 2, 1, 330]], [[0, 1, 6, 0], [4, 2, 1, 0]]],
  // The switch feeds the gate of a BS170 (legs D-G-S from the top); a 100 kΩ resistor pulls the gate to GND when the switch is open
  [loc('N-MOSFET as a switch'), [['V', 1, 12, 3, 9], ['G', 1, 12, 0], ['S', 1, 9, 0], ['Q', 7, 9, 0, undefined, undefined, 'BS170'], ['D', 7, 5, 1], ['R', 7, 2, 1, 330], ['R', 4, 9, 1, 1e5]], [[0, 1, 5, 0], [2, 1, 3, 0], [3, 2, 1, 0], [6, 1, 1, 0]]]
];

const S = {
  comps: [],
  wires: [],
  links: {},
  nid: 0,
  tool: 'sel',
  sel: null,
  sw: null,
  we: null,
  wc: null,
  wm: null,
  rot: 0,
  run: true,
  t: 0,
  dt: 1e-4,
  U: [],
  R: [],
  real: true,
  pv: null,
  rc: [3, 6, 0, 2],
  wd: null,
  hv: null,
  ptag: null,
  fx: []
};
const WP = () => S.wires.flatMap(w => [w[0], w[1]]);
let net = null;

function fmt(x, u) {
  if (x == null || isNaN(x)) return '';
  const a = Math.abs(x);
  if (a < 1e-15) return '0' + u;
  for (const [s, p] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]) {
    if (a >= s * .9999) return +(x / s).toPrecision(3) + p + u;
  }
  return x.toExponential(1) + u;
}

function parse(s) {
  const m = String(s).trim().match(/^([\d.]+(?:e[-+]?\d+)?)\s*([pnuµmkKMG]?)/);
  if (!m) return NaN;
  return +m[1] * ({ p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1);
}

// Standing parts: in the Picture view the LED and the capacitors stand on two legs that go straight down. Their pins are
// one square apart, at local grid points (1,0) and (2,0), and the body is above them (v < 0). The Schematic view keeps the
// symbol between pins three squares apart. S.rv is set by views.js (the browser); without it (headless CI) the geometry
// is the same in both views.
const radial = c => !!(S.rv && S.real && (c.t == 'D' || c.t == 'C'));

// Pin positions in grid coordinates. Two-leg components: pin 2 is 3 squares away in the rotation direction.
// The function generator (kind F, instruments.js) has three pins on that line: GND at the origin, CH1 3 squares away and
// CH2 5 squares away.
// Transistors (parallel legs in a row, like the real part): the middle leg is at (x, y); the upper and lower legs are one
// square to the side; the body is in front of the legs. The letter of each leg comes from the part code (tp(c).o) and the
// result is ordered by electrical pin index (0 = control, 1 = C/D, 2 = E/S).
const term = c => {
  const a = [c.x, c.y], d = D[c.r];
  if (is3(c)) {
    const o = tp(c).o, P = [null, null, null];
    for (let i = 0; i < 3; i++) {
      const v = i - 1;
      P[SLOT[o[i]]] = [c.x - v * d[1], c.y + v * d[0]];
    }
    return P;
  }
  if (radial(c)) return [[c.x + d[0], c.y + d[1]], [c.x + d[0] * 2, c.y + d[1] * 2]];
  if (c.t == 'F') return [a, [c.x + d[0] * 3, c.y + d[1] * 3], [c.x + d[0] * 5, c.y + d[1] * 5]];
  return [a, c.t == 'G' ? a : [c.x + d[0] * 3, c.y + d[1] * 3]];
};
const K = p => p[0] + ',' + p[1];

// Local component point (pixels, before rotation) to world pixel coordinates
const lw = (c, x, y) => {
  const d = D[c.r];
  return [c.x * G + x * d[0] - y * d[1], c.y * G + x * d[1] + y * d[0]];
};

// Body centre of a component in world pixels (used for the explosion effect)
const ctr = c => is3(c) ? lw(c, bmx(c), 0) : radial(c) ? lw(c, 36, -45) : [(c.x + D[c.r][0] * 1.5) * G, (c.y + D[c.r][1] * 1.5) * G];

function onSeg(p, a, b) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) == 0 &&
         p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
         p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
}

// ---------- Wires: pin-to-pin links with automatic routing ----------
const cb = id => S.comps.find(c => c.id == id);
const lp = e => {
  if (e.c == null) return e.p;
  const c = cb(e.c);
  return c ? term(c)[e.t] : null;
};
const linksOf = id => Object.keys(S.links).filter(k => S.links[k].a.c == id || S.links[k].b.c == id).map(Number);

// Squares (local, in grid units) covered by a transistor's legs and body so that wires do not cross it
const B3 = [[1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1], [4, -1], [4, 0], [4, 1]];

// Dijkstra on the grid: orthogonal moves, avoiding component bodies, other components' legs and other wires' endpoints
function route(a, b, ex) {
  const ka = K(a), kb = K(b);
  if (ka == kb) return [a];
  const blk = new Set(), pen = new Set(), xs = [a[0], b[0]], ys = [a[1], b[1]], bk = (x, y) => blk.add(x + ',' + y);
  for (const c of S.comps) {
    const d = D[c.r];
    if (c.t == 'G') bk(c.x - d[1], c.y + d[0]);
    else if (is3(c)) for (const [u, v] of B3) bk(c.x + u * d[0] - v * d[1], c.y + u * d[1] + v * d[0]);
    else if (radial(c)) { for (const u of [1, 2]) for (const v of [-1, -2, -3]) bk(c.x + u * d[0] - v * d[1], c.y + u * d[1] + v * d[0]); }
    else { bk(c.x + d[0], c.y + d[1]); bk(c.x + 2 * d[0], c.y + 2 * d[1]); }
    for (const p of term(c)) {
      xs.push(p[0]); ys.push(p[1]);
      if (K(p) != ka && K(p) != kb) blk.add(K(p));
    }
  }
  for (const w of S.wires) {
    if (w[2] === ex) continue;
    for (const p of [w[0], w[1]]) {
      xs.push(p[0]); ys.push(p[1]);
      if (K(p) != ka && K(p) != kb) blk.add(K(p));
    }
    const dx = Math.sign(w[1][0] - w[0][0]), dy = Math.sign(w[1][1] - w[0][1]);
    if ((!dx || !dy) && (dx || dy)) {
      for (let x = w[0][0] + dx, y = w[0][1] + dy; x != w[1][0] || y != w[1][1]; x += dx, y += dy) pen.add(x + ',' + y);
    }
  }
  const x0 = Math.min(...xs) - 4, x1 = Math.max(...xs) + 4, y0 = Math.min(...ys) - 4, y1 = Math.max(...ys) + 4;
  const dist = new Map(), prev = new Map(), h = [], sk = (x, y, d) => x + ',' + y + ',' + d;
  const push = (f, s) => {
    h.push([f, s]);
    let i = h.length - 1;
    while (i) {
      const p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  };
  const pop = () => {
    const t = h[0], l = h.pop();
    if (h.length) {
      h[0] = l;
      let i = 0;
      for (;;) {
        let m = i;
        const a = 2 * i + 1, b = a + 1;
        if (a < h.length && h[a][0] < h[m][0]) m = a;
        if (b < h.length && h[b][0] < h[m][0]) m = b;
        if (m == i) break;
        [h[m], h[i]] = [h[i], h[m]];
        i = m;
      }
    }
    return t;
  };
  dist.set(sk(a[0], a[1], 4), 0);
  push(0, [a[0], a[1], 4]);
  let goal = null, it = 0;
  while (h.length && it++ < 40000) {
    const [f, [x, y, d]] = pop(), k = sk(x, y, d);
    if (f > dist.get(k)) continue;
    if (x == b[0] && y == b[1]) { goal = k; break; }
    for (let n = 0; n < 4; n++) {
      const nx = x + D[n][0], ny = y + D[n][1];
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
      const nk = nx + ',' + ny;
      if (blk.has(nk)) continue;
      const turn = d != 4 && n != d;
      if (turn && pen.has(x + ',' + y)) continue;
      const c = f + 1 + (turn ? 3 : 0) + (pen.has(nk) ? 10 : 0), s = sk(nx, ny, n);
      if (c < (dist.get(s) ?? 1e9)) { dist.set(s, c); prev.set(s, k); push(c, [nx, ny, n]); }
    }
  }
  if (!goal) return [a, [b[0], a[1]], b];
  const pts = [];
  for (let k = goal; k; k = prev.get(k)) {
    const [x, y] = k.split(',').map(Number);
    pts.push([x, y]);
  }
  pts.reverse();
  const o = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i - 1], q = pts[i], r = pts[i + 1];
    if ((q[0] - p[0]) * (r[1] - q[1]) != (q[1] - p[1]) * (r[0] - q[0])) o.push(q);
  }
  o.push(pts[pts.length - 1]);
  return o;
}

// Wire segments are derived from each link's point list (pts); points are shared between segments so dragging one
// updates the drawing immediately
function rebuildWires() {
  S.wires = [];
  for (const id in S.links) {
    const L = S.links[id];
    if (!L.pts) continue;
    for (let i = 0; i + 1 < L.pts.length; i++) S.wires.push([L.pts[i], L.pts[i + 1], +id]);
  }
}

// Re-route automatically (removes manual bends)
function reroute(ids) {
  for (const id of ids) {
    const L = S.links[id];
    if (!L) continue;
    const a = lp(L.a), b = lp(L.b);
    if (!a || !b) { delete S.links[id]; continue; }
    L.pts = route(a, b, +id).map(p => [p[0], p[1]]);
    rebuildWires();
  }
  rebuildWires();
}

// Tidy bend points: remove duplicates and points that are already straight (segments merge again)
function tidy(L) {
  const P = L.pts;
  for (let i = P.length - 2; i >= 1; i--) {
    const p = P[i - 1], q = P[i], r = P[i + 1];
    const straight = (q[0] - p[0]) * (r[1] - q[1]) == (q[1] - p[1]) * (r[0] - q[0]);
    if (straight) P.splice(i, 1);
  }
}

// Nearest component pin to a canvas point
const near = (px, py) => {
  let r = null;
  for (const c of S.comps) {
    term(c).forEach((p, i) => {
      if (!(c.t == 'G' && i == 1) && Math.hypot(px - p[0] * G, py - p[1] * G) < 10) r = { c, t: i, p };
    });
  }
  return r;
};

// Connection target: another component's pin, or a point in the middle of an existing wire
function target(px, py, c0, t0, ex) {
  let best = null, bd = 14;
  for (const c of S.comps) {
    term(c).forEach((p, t) => {
      if ((c === c0 && t == t0) || (c.t == 'G' && t == 1)) return;
      const d = Math.hypot(px - p[0] * G, py - p[1] * G);
      if (d < bd) { bd = d; best = { c: c.id, t, p }; }
    });
  }
  if (best) return best;
  const gx = Math.round(px / G), gy = Math.round(py / G), p = [gx, gy];
  if (Math.hypot(px - gx * G, py - gy * G) < 10) {
    for (const w of S.wires) {
      if (w[2] === ex) continue;
      if ((w[0][0] == w[1][0] || w[0][1] == w[1][1]) && onSeg(p, w[0], w[1])) return { p };
    }
  }
  return null;
}

// build() rebuilds the netlist and RESTARTS the simulation from zero (voltages, currents, temperatures; failed components
// are replaced with new ones). build(true) only rebuilds the netlist (used when a component explodes) and keeps the
// simulation running.
function build(keep) {
  const par = {}, f = k => par[k] === k ? k : (par[k] = f(par[k])), add = k => { if (!(k in par)) par[k] = k; };
  S.comps.forEach(c => term(c).forEach(p => add(K(p))));
  S.wires.forEach(w => { add(K(w[0])); add(K(w[1])); par[f(K(w[0]))] = f(K(w[1])); });
  for (const p of [...S.comps.flatMap(term), ...WP()]) {
    for (const w of S.wires) {
      if (onSeg(p, w[0], w[1])) par[f(K(p))] = f(K(w[0]));
    }
  }
  if (!keep) {
    S.comps.forEach(c => {
      c.v = 0; c.i = 0; c.vd = 0; c.T = TAMB; c.P = 0; c.pa = c.pn = 0; c.dead = false; c.why = ''; c.smk = 0;
      c.q1 = c.q2 = 0; c.vbe = c.ib = c.vgs = 0; // transistor junction state
    });
    S.t = 0; scopeReset();
  }
  const gc = S.comps.find(c => c.t == 'G');
  if (!gc) { net = null; return; }
  const gr = f(K(term(gc)[0])), idx = {};
  let n = 0, m = 0;
  for (const k of Object.keys(par)) {
    const r = f(k);
    if (!(r in idx)) idx[r] = r === gr ? -1 : n++;
  }
  const nd = p => idx[f(K(p))];
  net = {
    n,
    // failed (exploded) components are treated as open circuits
    els: S.comps.filter(c => c.t != 'G' && !c.dead).map(c => {
      const tp3 = term(c), e = { c, a: nd(tp3[0]), b: nd(tp3[1]) };
      if (tp3.length > 2) e.e = nd(tp3[2]); // pin 3: emitter / source (the function generator: the CH2 pin)
      if (c.t == 'V' || c.t == 'A') e.k = m++;
      return e;
    })
  };
  net.els.forEach(e => { if (e.k != null) e.k += n; });
  net.N = n + m;
}

function gauss(A, N) {
  for (let i = 0; i < N; i++) {
    let p = i;
    for (let r = i + 1; r < N; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    const d = A[i][i] || 1e-18;
    for (let r = i + 1; r < N; r++) {
      const f = A[r][i] / d;
      if (f) for (let c = i; c <= N; c++) A[r][c] -= f * A[i][c];
    }
  }
  const x = new Float64Array(N);
  for (let i = N - 1; i >= 0; i--) {
    let s = A[i][N];
    for (let c = i + 1; c < N; c++) s -= A[i][c] * x[c];
    x[i] = s / (A[i][i] || 1e-18);
  }
  return x;
}

const NV = 2 * .02585, isat = c => .01 / Math.exp(c.val / NV);
const ISR = .01 / Math.exp(1 / NV); // reverse diode of a polarized capacitor: about 1 V at 10 mA

// ---------- Transistor models ----------
// BJT: Ebers-Moll (Is = 1e-14 A, Vt = 25.85 mV, reverse beta = 2, forward hFE from the TR table or the gain chosen in
// c.hg). Junction state (already multiplied by the polarity): c.q1 = Vbe, c.q2 = Vbc. The exponential is linearised above
// 40 to avoid overflow.
// MOSFET: level 1 (square law) with k and Vth from the TR table and channel-length modulation 0.02; symmetric (drain and
// source swap when the voltage is reversed). State: c.q1 = Vg - Vs, c.q2 = Vd - Vs (actual node voltages).
const QT = .02585, QIS = 1e-14, QBR = 2, FLAM = .02;
const E40 = Math.exp(40);
const eexp = x => x < 40 ? Math.exp(x) : E40 * (1 + x - 40);
const deexp = x => x < 40 ? Math.exp(x) : E40;

function bjtEval(c) {
  const e1 = eexp(c.q1 / QT), e2 = eexp(c.q2 / QT);
  const IF = QIS * (e1 - 1), IR = QIS * (e2 - 1);
  return {
    ic: IF - IR * (1 + 1 / QBR),
    ib: IF / tp(c).bf + IR / QBR,
    gF: QIS / QT * deexp(c.q1 / QT),
    gR: QIS / QT * deexp(c.q2 / QT)
  };
}

function fetEval(c) {
  const P = tp(c), FK = P.kk, s = pol(c), vgs0 = s * c.q1, vds0 = s * c.q2, sw = vds0 < 0;
  const vgs = sw ? s * (c.q1 - c.q2) : vgs0, vds = sw ? -vds0 : vds0, vov = vgs - P.vt;
  let id = 0, gm = 0, gds = 0;
  if (vov > 0) {
    const m = 1 + FLAM * vds;
    if (vds < vov) {
      id = FK * (2 * vov * vds - vds * vds) * m;
      gm = 2 * FK * vds * m;
      gds = FK * ((2 * vov - 2 * vds) * m + (2 * vov * vds - vds * vds) * FLAM);
    } else {
      id = FK * vov * vov * m;
      gm = 2 * FK * vov * m;
      gds = FK * vov * vov * FLAM;
    }
  }
  return { s, sw, id: id + 1e-9 * vds, gm, gds: gds + 1e-9 }; // 1e-9: small leakage keeps the solver stable
}

function step() {
  const { n, els, N } = net, dt = S.dt;
  let x;
  for (let it = 0; it < 120; it++) {
    const A = Array.from({ length: N }, () => new Float64Array(N + 1));
    const g = (a, b, y) => {
      if (a >= 0) A[a][a] += y;
      if (b >= 0) A[b][b] += y;
      if (a >= 0 && b >= 0) { A[a][b] -= y; A[b][a] -= y; }
    };
    const cs = (a, b, i) => { if (a >= 0) A[a][N] -= i; if (b >= 0) A[b][N] += i; };
    for (let i = 0; i < n; i++) A[i][i] += 1e-12;
    for (const e of els) {
      const c = e.c, a = e.a, b = e.b;
      if (c.t == 'R') g(a, b, 1 / c.val);
      else if (c.t == 'S') g(a, b, c.on ? 1e3 : 1e-9);
      else if (c.t == 'C') {
        const y = c.val / dt; g(a, b, y); cs(a, b, -y * c.v);
        if (ctype(c).pol) {
          // Polarized: a parallel protection diode (anode pin 2, cathode pin 1) clamps reverse voltage at about −1 V
          const ex = Math.exp(c.vd / NV), gd = ISR * ex / NV + 1e-12;
          g(b, a, gd); cs(b, a, ISR * (ex - 1) - gd * c.vd);
        }
      }
      else if (c.t == 'L') { g(a, b, dt / c.val); cs(a, b, c.i); }
      else if (c.t == 'D' || c.t == 'J') {
        const Is = isat(c), ex = Math.exp(c.vd / NV), gd = Is * ex / NV + 1e-12;
        g(a, b, gd); cs(a, b, Is * (ex - 1) - gd * c.vd);
      } else if (isB(c)) {
        // Pins: a = base, b = collector, e.e = emitter. Terminal currents are linearised in Vbe and Vbc (companion model).
        const s = pol(c), bf = tp(c).bf, ev = bjtEval(c), ns = [a, b, e.e];
        const aB = s * ev.gF / bf, bB = s * ev.gR / QBR, iB = s * ev.ib;
        const aC = s * ev.gF, bC = -s * ev.gR * (1 + 1 / QBR), iC = s * ev.ic;
        const rows = [[ns[0], aB, bB, iB], [ns[1], aC, bC, iC], [ns[2], -(aB + aC), -(bB + bC), -(iB + iC)]];
        for (const [nk, ak, bk, i0] of rows) {
          if (nk < 0) continue;
          if (ns[0] >= 0) A[nk][ns[0]] += s * (ak + bk);
          if (ns[2] >= 0) A[nk][ns[2]] -= s * ak;
          if (ns[1] >= 0) A[nk][ns[1]] -= s * bk;
          A[nk][N] -= i0 - ak * c.q1 - bk * c.q2;
        }
      } else if (isF(c)) {
        // Pins: a = gate, b = drain, e.e = source. The gate draws no current.
        const ev = fetEval(c), ns = [a, b, e.e], v1 = c.q1, v2 = c.q2, s = ev.s;
        let rowD, rowS, ieD, ieS;
        if (!ev.sw) {
          rowD = [ev.gm, ev.gds, -(ev.gm + ev.gds)];
          ieD = s * ev.id - ev.gm * v1 - ev.gds * v2;
          rowS = rowD.map(q => -q);
          ieS = -ieD;
        } else {
          rowS = [ev.gm, -(ev.gm + ev.gds), ev.gds];
          ieS = s * ev.id - ev.gm * (v1 - v2) + ev.gds * v2;
          rowD = rowS.map(q => -q);
          ieD = -ieS;
        }
        for (const [nk, co, ie] of [[ns[1], rowD, ieD], [ns[2], rowS, ieS]]) {
          if (nk < 0) continue;
          for (let j = 0; j < 3; j++) if (ns[j] >= 0) A[nk][ns[j]] += co[j];
          A[nk][N] -= ie;
        }
      } else {
        const k = e.k;
        if (b >= 0) { A[b][k] -= 1; A[k][b] += 1; }
        if (a >= 0) { A[a][k] += 1; A[k][a] -= 1; }
        // 10 mΩ internal resistance. x[k] is the current leaving the + terminal, so the terminal voltage is
        // E − 0.01 × current. The sign matters: with the opposite sign an LED wired straight across a battery has no
        // stable solution and never heats up.
        A[k][k] += .01;
        A[k][N] = c.t == 'A' ? c.val * Math.sin(6.283185 * c.f * (S.t + dt)) : c.val;
      }
    }
    x = gauss(A, N);
    let conv = true;
    for (const e of els) {
      if (e.c.t == 'D' || e.c.t == 'J') {
        const c = e.c, v = (e.a >= 0 ? x[e.a] : 0) - (e.b >= 0 ? x[e.b] : 0);
        if (Math.abs(v - c.vd) > 1e-6) conv = false;
        c.vd += Math.max(-.5, Math.min(.1, v - c.vd));
      } else if (e.c.t == 'C' && ctype(e.c).pol) {
        // While the reverse diode is clearly off (< 0.3 V), just follow the voltage without extra iterations
        const c = e.c, v = (e.b >= 0 ? x[e.b] : 0) - (e.a >= 0 ? x[e.a] : 0);
        if (v < .3 && c.vd < .3) c.vd = v;
        else {
          if (Math.abs(v - c.vd) > 1e-6) conv = false;
          c.vd += Math.max(-.5, Math.min(.1, v - c.vd));
        }
      } else if (isB(e.c)) {
        const c = e.c, s = pol(c);
        const xb = e.a >= 0 ? x[e.a] : 0, xc = e.b >= 0 ? x[e.b] : 0, xe = e.e >= 0 ? x[e.e] : 0;
        const n1 = s * (xb - xe), n2 = s * (xb - xc);
        if (Math.abs(n1 - c.q1) > 1e-6 || Math.abs(n2 - c.q2) > 1e-6) conv = false;
        c.q1 += Math.max(-.5, Math.min(.1, n1 - c.q1));
        c.q2 += Math.max(-.5, Math.min(.1, n2 - c.q2));
      } else if (isF(e.c)) {
        const c = e.c;
        const xg = e.a >= 0 ? x[e.a] : 0, xd = e.b >= 0 ? x[e.b] : 0, xs = e.e >= 0 ? x[e.e] : 0;
        const n1 = xg - xs, n2 = xd - xs;
        if (Math.abs(n1 - c.q1) > 1e-6 || Math.abs(n2 - c.q2) > 1e-6) conv = false;
        c.q1 += Math.max(-3, Math.min(3, n1 - c.q1));
        c.q2 += Math.max(-3, Math.min(3, n2 - c.q2));
      }
    }
    if (conv) break;
  }
  for (const e of els) {
    const c = e.c, v = (e.a >= 0 ? x[e.a] : 0) - (e.b >= 0 ? x[e.b] : 0);
    if (c.t == 'R') c.i = v / c.val;
    else if (c.t == 'S') c.i = v * (c.on ? 1e3 : 1e-9);
    else if (c.t == 'C') {
      c.i = c.val / dt * (v - c.v);
      if (ctype(c).pol) { const id = ISR * (Math.exp(c.vd / NV) - 1); if (id > 0) c.i -= id; } // reverse diode current: pin 2 to pin 1
      c.v = v;
      continue;
    }
    else if (c.t == 'L') c.i = c.i + dt / c.val * v;
    else if (c.t == 'D' || c.t == 'J') c.i = isat(c) * (Math.exp(c.vd / NV) - 1);
    else if (isB(c)) {
      // c.v = Vce, c.i = Ic (into the collector); c.vbe and c.ib are kept for display and heating
      const ev = bjtEval(c), s = pol(c);
      const xb = e.a >= 0 ? x[e.a] : 0, xc = e.b >= 0 ? x[e.b] : 0, xe = e.e >= 0 ? x[e.e] : 0;
      c.i = s * ev.ic; c.ib = s * ev.ib; c.v = xc - xe; c.vbe = xb - xe;
      continue;
    }
    else if (isF(c)) {
      // c.v = Vds, c.i = Id (into the drain), c.vgs = Vgs
      const ev = fetEval(c);
      const xg = e.a >= 0 ? x[e.a] : 0, xd = e.b >= 0 ? x[e.b] : 0, xs = e.e >= 0 ? x[e.e] : 0;
      c.i = ev.sw ? -ev.s * ev.id : ev.s * ev.id; c.v = xd - xs; c.vgs = xg - xs;
      continue;
    }
    else { c.i = x[e.k]; c.v = -v; continue; }
    c.v = v;
  }
  S.t += dt;
}

// ---------- Heat and component failure ----------
// Every component has a temperature (c.T). Absorbed power heats it and the temperature falls again as power drops.
// Pr = rated power (W): at this power the temperature rises 60 °C above ambient. Tmax = failure temperature (the
// component explodes). An exploded component (c.dead) is treated as an open circuit until the circuit is edited or the
// simulation is reset.
const TAMB = 25;
const THAU = 1.5; // heating time constant, real seconds
const TH = {
  R: { Pr: .25, Tmax: 170 },
  L: { Pr: .5, Tmax: 160 },
  D: { Pr: .06, Tmax: 120 },
  J: { Pr: 1, Tmax: 150 },
  C: { Pr: .25, Tmax: 105 },
  V: { Pr: 2, Tmax: 100 },
  A: { Pr: 2, Tmax: 100 }
};
// Thermal limits per component. Transistor: maximum power without a heatsink (pm) at a junction temperature of 150 °C
// with 25 °C ambient, so the 60 °C rise happens at pm x 60 / 125. The capacitor voltage limits (CAPV) are built from
// PARTDB above.
const thp = c => c.t == 'Q' ? { Pr: tp(c).pm * 60 / 125, Tmax: 150 } : TH[c.t];

// Effective heating power (W).
// Battery / AC source: internal resistance loss (1 Ω x I²), NOT terminal voltage x current. When shorted, the terminal
// voltage is ~0 V so v x i = 0 even though hundreds of amperes flow; the internal resistance is what heats up. Used for
// heat only (the electrical calculation in the solver still uses 10 mΩ).
// Inductor: copper loss (0.5 Ω winding resistance).
// A reversed LED or diode is not burned: the reverse current is almost zero, so it simply does not light (as in reality
// at low voltage). There is no reverse breakdown model yet.
// Capacitor: reversed polarity and over-voltage heat it quickly.
// Bipolar transistor: Vce x Ic + Vbe x Ib. MOSFET: Vds x Id, and a gate voltage above the part's limit breaks down the
// gate insulator.
function pwr(c) {
  const v = c.v, i = c.i, p = Math.abs(v * i);
  if (c.t == 'V' || c.t == 'A') return i * i;
  if (c.t == 'L') return i * i * .5;
  if (isB(c)) return p + Math.abs(c.vbe * c.ib);
  if (isF(c)) {
    let q = p;
    const vg = tp(c).vg;
    if (Math.abs(c.vgs) > vg) q += thp(c).Pr * 4 * (c.vgs / vg) ** 2;
    return q;
  }
  if (c.t == 'C') {
    let q = p;
    if (ctype(c).pol && v < -.7) q += 20 * Math.abs(i);
    const vm = CAPV[capKey(c)];
    if (Math.abs(v) > vm) q += TH.C.Pr * 4 * (v / vm) ** 2;
    return q;
  }
  return p;
}

// Called every simulation step: accumulate the average power per component
function heatAcc() {
  for (const e of net.els) {
    const c = e.c;
    if (!thp(c)) continue;
    c.pa = (c.pa || 0) + pwr(c);
    c.pn = (c.pn || 0) + 1;
  }
}

function whyOf(c, P) {
  const v = Math.abs(c.v), i = Math.abs(c.i);
  if (c.t == 'C') {
    const vm = CAPV[capKey(c)];
    if (v > vm) return loc('voltage {v} exceeds the {max}V limit', { v: fmt(v, 'V'), max: vm });
    if (ctype(c).pol && c.v < -.7) return loc('installed backwards (wrong polarity)');
    return loc('overheated');
  }
  if (isF(c) && Math.abs(c.vgs) > tp(c).vg) return loc('gate voltage {v} exceeds the {max}V limit', { v: fmt(Math.abs(c.vgs), 'V'), max: tp(c).vg });
  if (c.t == 'V' || c.t == 'A') return loc('current {i} is too high (short circuit?)', { i: fmt(i, 'A') });
  if (c.t == 'D' || c.t == 'J' || c.t == 'L') return loc('current {i} is too high', { i: fmt(i, 'A') });
  return loc('power {p} exceeds the {rated} rating', { p: fmt(P, 'W'), rated: fmt(thp(c).Pr, 'W') });
}

// Called once per frame (dt = real seconds): update temperatures and explode components that pass their limit
function heatStep(dt) {
  if (!net) return;
  const k = 1 - Math.exp(-dt / THAU);
  for (const e of net.els) {
    const c = e.c, th = thp(c);
    if (!th || c.dead || !c.pn) continue;
    let P = c.pa / c.pn;
    c.pa = c.pn = 0;
    if (!isFinite(P)) P = 1e6;
    c.P = P;
    if (c.T == null) c.T = TAMB;
    c.T += (TAMB + P * 60 / th.Pr - c.T) * k;
    if (c.T >= th.Tmax) boom(c, whyOf(c, P));
  }
}

function boom(c, why) {
  c.dead = true;
  c.why = why;
  c.v = c.i = c.vd = 0;
  c.T = thp(c).Tmax;
  c.smk = 6;
  const [x, y] = ctr(c);
  S.fx.push({ k: 'flash', x, y, life: .4, max: .4 });
  for (let i = 0; i < 36; i++) {
    const a = Math.random() * 6.283, s = 80 + Math.random() * 220, l = .5 + Math.random() * .6;
    S.fx.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: l, max: l });
  }
  for (let i = 0; i < 14; i++) {
    const l = 1.6 + Math.random() * 1.4;
    S.fx.push({ k: 'smoke', x: x + (Math.random() - .5) * 14, y: y + (Math.random() - .5) * 10, vx: (Math.random() - .5) * 20, vy: -20 - Math.random() * 30, life: l, max: l, r: 6 + Math.random() * 6 });
  }
  build(true);
  note(loc('💥 {name} exploded: {why}', { name: T[c.t].n + (c.t == 'Q' ? ' ' + c.ct : ''), why }));
  if (S.sel === c) ui();
}

// Explosion effect animation: sparks, flash and smoke (a thin stream of smoke keeps coming from a failed component for
// a few seconds)
function updFx(dt) {
  const f = S.fx;
  for (let i = f.length - 1; i >= 0; i--) {
    const p = f[i];
    p.life -= dt;
    if (p.life <= 0) { f.splice(i, 1); continue; }
    if (p.k != 'flash') { p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.k == 'spark') p.vy += 400 * dt;
  }
  if (f.length > 400) return;
  for (const c of S.comps) {
    if (!c.dead || !(c.smk > 0)) continue;
    c.smk -= dt;
    if (Math.random() < dt * 6) {
      const q = ctr(c), l = 1.4 + Math.random();
      f.push({ k: 'smoke', x: q[0] + (Math.random() - .5) * 10, y: q[1], vx: (Math.random() - .5) * 10, vy: -18 - Math.random() * 14, life: l, max: l, r: 4 + Math.random() * 4 });
    }
  }
}
