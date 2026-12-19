// GetSimulated: pictures from data. The Picture view is drawn from lists of drawing steps (legs, leads, box, circle,
// ellipse, polygon, polyline, line, text) with gradients, outlines and soft shadows, so every part looks like the real
// thing: a transistor from the "drawing" of the part or of its package (library/parts/packages/), the other components
// from the lists built below. The steps are the same language that partcheck.js validates for data pictures, so the
// built-in looks can move into the catalog later without a new renderer. If anything is missing or goes wrong, the
// built-in drawing in app.js is used.
// Loaded after app.js: it wraps real(), the function that draws one component in the Picture view. Every component
// keeps the pin positions and the body area it had, so wires, labels and hit areas are unchanged.
(() => {
  if (typeof real !== 'function' || typeof PARTDB === 'undefined' || typeof PARTSCHEMA === 'undefined' || typeof TR === 'undefined' || typeof cx === 'undefined') return;

  const TAU = Math.PI * 2;
  const TYPE = { npn: 'NPN', pnp: 'PNP', nmos: 'N-MOS', pmos: 'P-MOS' };
  const fmtv = (v, u) => (typeof fmt === 'function' ? fmt(v, u) : v + u);
  const lit = a => (a > 0 ? Math.min(1, a) : 0);

  // ---------- builders for the steps ----------
  const lin = (x1, y1, x2, y2, stops) => ({ grad: [x1, y1, x2, y2], stops });
  const rad = (x, y, r, stops) => ({ radial: [x, y, r], stops });
  const vert = (y0, y1, stops) => lin(0, y0, 0, y1, stops);
  const METAL = [[0, '#8c95a6'], [0.35, '#eef1f6'], [0.6, '#c3cad7'], [1, '#7a8394']];
  const GLOSS = (y0, y1, a) => vert(y0, y1, [[0, `rgba(255,255,255,${a})`], [1, 'rgba(255,255,255,0)']]);
  const B = (x, y, w, h, r, fill, more) => Object.assign({ op: 'box', x, y, w, h, r, fill }, more);
  const C = (x, y, r, fill, more) => Object.assign({ op: 'circle', x, y, r, fill }, more);
  const E = (x, y, rx, ry, fill, more) => Object.assign({ op: 'ellipse', x, y, rx, ry, fill }, more);
  const LN = (x1, y1, x2, y2, color, width) => ({ op: 'line', x1, y1, x2, y2, stroke: { color, width } });
  const TX = (x, y, size, fill, text) => ({ op: 'text', x, y, size, fill, text });
  const LD = (a, b) => ({ op: 'leads', a, b, to: 72, color: '#c9d0dc', width: 2.6 });

  // ---------- renderer ----------
  // The caller has translated and rotated the canvas to the component's frame. The first filled body shape keeps the
  // selection glow when the component is selected and otherwise gets a soft drop shadow; text stays upright.
  function paint(ops, c, code, type) {
    const sel = cx.shadowBlur > 0;
    let shaded = false;

    const fillOf = f => {
      if (typeof f === 'string') return f;
      const g = f.grad
        ? cx.createLinearGradient(f.grad[0], f.grad[1], f.grad[2], f.grad[3])
        : cx.createRadialGradient(f.radial[0], f.radial[1], 0, f.radial[0], f.radial[1], f.radial[2]);
      for (const [o, col] of f.stops) g.addColorStop(o, col);
      return g;
    };

    // Metal leads and legs: dark edge, body colour and a thin highlight
    const metal = (s, trace) => {
      const w = s.width || 2.6;
      cx.save();
      cx.shadowBlur = 0;
      cx.lineCap = cx.lineJoin = 'round';
      trace(0.6); cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = w + 1.4; cx.stroke();
      trace(0); cx.strokeStyle = s.color || '#c9d0dc'; cx.lineWidth = w; cx.stroke();
      trace(-w * 0.18); cx.strokeStyle = 'rgba(255,255,255,.6)'; cx.lineWidth = w * 0.32; cx.stroke();
      cx.restore();
    };
    const legs = s => metal(s, dy => {
      cx.beginPath();
      for (const y of [-24, 0, 24]) {
        const e = y === 0 || s.spread === undefined ? y : Math.sign(y) * s.spread;
        cx.moveTo(0, y + dy);
        if (s.bend !== undefined && e !== y) cx.lineTo(s.bend, y + dy);
        cx.lineTo(s.to, e + dy);
      }
    });
    const leads = s => metal(s, dy => {
      cx.beginPath();
      if (s.a > 0) { cx.moveTo(0, dy); cx.lineTo(s.a, dy); }
      if (s.to > s.b) { cx.moveTo(s.b, dy); cx.lineTo(s.to, dy); }
    });

    const shape = s => {
      cx.beginPath();
      if (s.op === 'box') cx.roundRect(s.x, s.y, s.w, s.h, s.r === undefined ? 0 : s.r);
      else if (s.op === 'circle') cx.arc(s.x, s.y, s.r, 0, TAU);
      else if (s.op === 'ellipse') cx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, TAU);
      else if (s.op === 'polygon' || s.op === 'polyline') {
        s.points.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])));
        if (s.op === 'polygon') cx.closePath();
      } else if (s.op === 'line') { cx.moveTo(s.x1, s.y1); cx.lineTo(s.x2, s.y2); }
      else return;
      const body = s.fill !== undefined && !s.glow && !shaded;
      cx.save();
      if (body) {
        shaded = true;
        if (!sel) { cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 5; cx.shadowOffsetY = 2; }
      } else {
        cx.shadowBlur = 0;
        cx.shadowOffsetY = 0;
      }
      if (s.fill !== undefined) { cx.fillStyle = fillOf(s.fill); cx.fill(); }
      cx.shadowBlur = 0;
      cx.shadowOffsetY = 0;
      if (s.stroke) {
        cx.lineWidth = s.stroke.width || 1;
        cx.strokeStyle = s.stroke.color;
        cx.lineCap = cx.lineJoin = 'round';
        cx.stroke();
      }
      cx.restore();
    };

    const text = s => {
      cx.save();
      cx.shadowBlur = 0;
      cx.translate(s.x, s.y);
      cx.rotate(-c.r * Math.PI / 2);
      cx.font = `${s.bold === false ? '500' : 'bold'} ${s.size || 8}px system-ui`;
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillStyle = s.fill || '#cbd5e1';
      cx.fillText(s.text === undefined || s.text === '@code' ? code : s.text === '@type' ? type : s.text, 0, 0);
      cx.restore();
    };

    cx.save();
    try {
      for (const s of ops) {
        if (s.op === 'legs') legs(s);
        else if (s.op === 'leads') leads(s);
        else if (s.op === 'text') text(s);
        else shape(s);
      }
    } finally {
      cx.restore();
    }
    cx.beginPath();
  }

  // ---------- transistors: the picture comes from data ----------
  function transistor(c) {
    const code = TR[c.ct] ? c.ct : TR_DEF, e = PARTDB.transistors[code];
    if (!e) return null;
    const pk = PARTSCHEMA.packages[e.package];
    return { ops: e.drawing || (pk && pk.drawing), code, type: TYPE[e.type] || '' };
  }

  // ---------- the other components ----------
  // Every body sits in the same area as before (pins at x = 0 and x = 72, centre x = 36).
  function resistor(c) {
    if (!(c.val > 0)) return null;
    let e = Math.floor(Math.log10(c.val)), d = Math.round(c.val / 10 ** (e - 1));
    if (d >= 100) { d = 10; e++; }
    const bands = [BC[d / 10 | 0], BC[d % 10], e - 1 >= 0 ? (BC[e - 1] || '#808080') : e === 0 ? '#c9a227' : '#b8b8b8', '#c9a227'];
    const ops = [
      LD(18, 54),
      B(18, -6.5, 36, 13, 5, vert(-6.5, 6.5, [[0, '#f1dcb3'], [0.45, '#dcbb86'], [1, '#a98557']])),
    ];
    [25, 30, 35, 42].forEach((x, i) => ops.push(B(x, -6.5, 3.2, 13, 0, bands[i])));
    ops.push(
      B(18, -6.5, 2.4, 13, [5, 0, 0, 5], 'rgba(0,0,0,.14)'),
      B(51.6, -6.5, 2.4, 13, [0, 5, 5, 0], 'rgba(0,0,0,.14)'),
      B(18, -6.5, 36, 13, 5, vert(-6.5, 6.5, [[0, 'rgba(255,255,255,.5)'], [0.3, 'rgba(255,255,255,.08)'], [0.65, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.32)']]))
    );
    return ops;
  }

  function led(c) {
    const a = lit(c.i / 0.015), r = typeof LED === 'function' ? LED(c) : '255,59,59';
    const ops = [LD(23, 49)];
    if (a > 0.02) ops.push(C(36, 0, 32, rad(36, 0, 32, [[0, `rgba(${r},${a * 0.6})`], [1, `rgba(${r},0)`]]), { glow: true }));
    ops.push(
      C(36, 0, 13, rad(33, -3, 17, [[0, `rgba(255,255,255,${0.3 + 0.5 * a})`], [0.45, `rgba(${r},${0.6 + 0.4 * a})`], [1, `rgba(${r},1)`]]), { stroke: { color: `rgba(${r},1)`, width: 1.4 } }),
      { op: 'circle', x: 36, y: 0, r: 11, stroke: { color: 'rgba(0,0,0,.22)', width: 1 } },
      B(47, -8, 2.4, 16, 1, 'rgba(0,0,0,.3)'),
      E(32, -5.5, 4.5, 2.6, 'rgba(255,255,255,.75)'),
      E(40, 5, 2, 1.2, 'rgba(255,255,255,.25)')
    );
    return ops;
  }

  function diode(c) {
    const nI = typeof T !== 'undefined' && T.J && T.J.nm ? T.J.p.indexOf(c.val) : -1;
    const glass = nI >= 0 && T.J.nm[nI] === '1N4148';
    const body = glass
      ? vert(-5.5, 5.5, [[0, '#f2c27a'], [0.3, '#d9923a'], [0.6, '#a8631d'], [1, '#6e3d10']])
      : vert(-5.5, 5.5, [[0, '#4b4f59'], [0.3, '#2a2d34'], [0.7, '#15161a'], [1, '#0b0c0e']]);
    const ops = [LD(22, 50), B(22, -5.5, 28, 11, 3.2, body)];
    if (glass) ops.push(B(28, -2.2, 14, 4.4, 1, 'rgba(20,20,20,.65)'));
    ops.push(
      B(42, -5.5, 4.6, 11, 0, glass ? '#17181c' : vert(-5.5, 5.5, METAL)),
      B(24, -4.6, 24, 2.2, 1.1, 'rgba(255,255,255,.25)')
    );
    return ops;
  }

  function battery(c) {
    return [
      LD(18, 60),
      B(18, -11, 36, 22, 4, vert(-11, 11, [[0, '#4b5262'], [0.25, '#2b303b'], [0.7, '#181b22'], [1, '#0c0e12']])),
      B(40, -11, 8, 22, 0, vert(-11, 11, [[0, '#ff8a8a'], [0.3, '#ef4444'], [1, '#7f1d1d']])),
      B(20, -9.8, 32, 6, 2.5, GLOSS(-9.8, -3.8, 0.28)),
      B(54, -4.2, 6, 8.4, 1.6, vert(-4.2, 4.2, METAL)),
      TX(29, 0, 8, '#e5e7eb', fmtv(c.val, 'V')),
    ];
  }

  function acSource() {
    const pts = [];
    for (let i = -9; i <= 9; i++) pts.push([36 + i, -6 * Math.sin(i / 9 * Math.PI)]);
    return [
      LD(21, 51),
      C(36, 0, 15, rad(33, -4, 19, [[0, '#ffffff'], [0.65, '#e1e6f0'], [1, '#a9b3c6']]), { stroke: { color: '#4a5468', width: 2 } }),
      { op: 'circle', x: 36, y: 0, r: 12.2, stroke: { color: 'rgba(0,0,0,.14)', width: 1 } },
      { op: 'polyline', points: pts, stroke: { color: '#ef4444', width: 2.2 } },
      E(31, -9, 5, 2.4, 'rgba(255,255,255,.55)'),
    ];
  }

  function capacitor(c) {
    const k = typeof capKey === 'function' ? capKey(c) : (c.ct || 'elco');
    if (k === 'cer') {
      return [
        LD(30, 42),
        E(36, 0, 7, 11, rad(34, -4, 14, [[0, '#ffd691'], [0.6, '#e3a64a'], [1, '#b9792a']]), { stroke: { color: 'rgba(0,0,0,.28)', width: 1 } }),
        E(33.5, -5, 1.8, 4.5, 'rgba(255,255,255,.4)'),
      ];
    }
    if (k === 'tan') {
      return [
        LD(27, 45),
        B(27, -9.5, 18, 19, 8, rad(34, -4, 16, [[0, '#ffe58a'], [0.6, '#f0b429'], [1, '#b57a0d']])),
        B(27, -9.5, 5, 19, [8, 0, 0, 8], '#3b2a05'),
        TX(29.5, 0, 7, '#fde68a', '+'),
        E(38, -5, 2.4, 4, 'rgba(255,255,255,.35)'),
      ];
    }
    if (k === 'film') {
      return [
        LD(27, 45),
        B(27, -11, 18, 22, 3, vert(-11, 11, [[0, '#f0705a'], [0.3, '#d9452f'], [1, '#8f2517']])),
        B(27, -11, 4, 22, [3, 0, 0, 3], 'rgba(255,255,255,.28)'),
        B(27, -11, 18, 7, [3, 3, 0, 0], GLOSS(-11, -4, 0.25)),
        TX(37, 1, 5.5, 'rgba(255,255,255,.75)', 'MKT'),
      ];
    }
    // Electrolytic: blue can, silver (-) stripe on the pin 2 side, (+) mark on the pin 1 side, the value printed on it
    return [
      LD(24, 48),
      B(24, -11.5, 24, 23, 4, vert(-11.5, 11.5, [[0, '#0e1c4d'], [0.25, '#2447a8'], [0.45, '#4167d0'], [0.75, '#1d3a8c'], [1, '#0a1538']])),
      B(40, -11.5, 8, 23, [0, 4, 4, 0], vert(-11.5, 11.5, [[0, '#9aa3b5'], [0.4, '#eef1f6'], [1, '#8b94a6']])),
      TX(44, -6, 7, '#1e3a8a', '\u2212'), TX(44, 0, 7, '#1e3a8a', '\u2212'), TX(44, 6, 7, '#1e3a8a', '\u2212'),
      B(24, -11.5, 3, 23, [4, 0, 0, 4], 'rgba(255,255,255,.18)'),
      TX(32, 2.5, 6.5, '#e2e8f0', fmtv(c.val, 'F')),
      TX(29.5, -6.5, 7, '#e2e8f0', '+'),
    ];
  }

  function inductor() {
    const ops = [
      LD(18, 54),
      B(18, -8.5, 36, 17, 6, vert(-8.5, 8.5, [[0, '#f2b27a'], [0.3, '#c47a36'], [0.7, '#8f5420'], [1, '#5d3413']])),
    ];
    for (let i = 0; i < 9; i++) ops.push(LN(22.5 + i * 3.4, -8, 22.5 + i * 3.4, 8, 'rgba(70,35,8,.5)', 1.3));
    ops.push(B(20, -7, 32, 4, 2, 'rgba(255,255,255,.25)'));
    return ops;
  }

  function toggle(c) {
    const k = c.on ? 9 : -9;
    return [
      LD(22, 50),
      B(22, -6, 28, 14, 4, vert(-6, 8, [[0, '#586072'], [0.4, '#3a3f4b'], [1, '#242831']])),
      C(36, 0, 3.4, rad(35, -1, 4, [[0, '#ffffff'], [1, '#8b93a5']])),
      LN(36, 0, 36 + k, -13, '#6b7385', 5.2),
      LN(36, 0, 36 + k, -13, '#e6e9ef', 3.4),
      C(36 + k, -13, 3.6, rad(35 + k, -14, 4, [[0, '#ffffff'], [1, '#9aa3b5']])),
    ];
  }

  const looks = { R: resistor, D: led, J: diode, V: battery, A: acSource, C: capacitor, L: inductor, S: toggle };

  const builtIn = real;
  let warned = false;
  real = function (c, L, m) {
    try {
      if (c.t === 'Q') {
        const s = transistor(c);
        if (s && Array.isArray(s.ops)) { paint(s.ops, c, s.code, s.type); return; }
      } else if (looks[c.t]) {
        const ops = looks[c.t](c);
        if (ops) { paint(ops, c, '', ''); return; }
      }
    } catch (err) {
      if (!warned) { warned = true; console.warn('pictures.js: using the built-in drawing,', err); }
    }
    builtIn(c, L, m);
  };
})();
