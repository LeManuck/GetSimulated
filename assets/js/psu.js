// GetSimulated: bench power supply (component kind 'P'), a 30 V / 10 A bench supply in the style of the common black
// "PDS-3010M" boxes: a glass display with three rows of four seven-segment digits (V, A, W) and C.C / C.V lamps on the
// left; on the right COARSE and FINE knobs for the voltage (V) and for the current limit (A), the buttons OCP and OUTPUT,
// a power button; below them a USB socket (decoration) and the terminals - (black), GND (yellow) and + (red).
// A small row of buttons adds what a simple supply does not have: DC or AC output (a sine at 50 or 60 Hz).
//
// The current limit is real: when the load asks for more than the limit, the output voltage is pulled down until the
// current equals the limit (constant-current mode, the C.C lamp lights). With OCP on, the output is switched off instead.
// COARSE sets the whole volts (or amps), FINE the hundredths, so the two knobs together set a value like 12.34 V.
// The display shows what is measured at the output: in DC mode the value of this moment, in AC mode the RMS value over
// the last full period of the wave.
//
// Component fields (saved with the circuit): val = voltage in V (DC: the level, AC: the RMS value), 0 to 30; lim = current
// limit in A (AC: the RMS value), 0 to 10; ac = 0 | 1; f = 50 | 60 (AC only); out = output on (1) or off (0); pw = power
// on (1) or off (0); ocp = over-current protection on (1) or off (0). Output off and power off make the supply an open
// circuit, like the real thing.
// Registered from outside core.js like the other bench instruments: the tables of core.js get an entry for 'P' and
// build(), step(), pwr() and whyOf() are wrapped. The picture is a list of the drawing steps of pictures.js (PICT.looks.P).
// Pins are at x = 0 and x = 72 like every two-pin part; the instrument stands above them (local y from -162 to -8) and
// reaches 168 px to the left of the first pin. Loaded after instruments.js (and so after pictures.js and app.js).
const PSU = (() => {
  if (typeof T === 'undefined' || typeof PIN === 'undefined' || typeof TC === 'undefined' || typeof IC === 'undefined' || typeof TH === 'undefined' ||
      typeof PICKER === 'undefined' || typeof S === 'undefined' || typeof step !== 'function' || typeof build !== 'function' ||
      typeof PICT === 'undefined' || typeof INSTR === 'undefined') return null;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const R2 = Math.SQRT2;
  const VMAX = 30, AMAX = 10, SWEEP = 280; // SWEEP: degrees of travel of a knob

  if (typeof I18N !== 'undefined') {
    I18N.id = Object.assign(I18N.id || {}, {
      'Power supply': 'Catu daya',
      'Current limit': 'Batas arus',
      'Voltage (RMS)': 'Tegangan (RMS)',
      'Output': 'Keluaran',
      'Over-current protection (OCP)': 'Proteksi arus lebih (OCP)',
      'On': 'Hidup',
      'Off': 'Mati',
      'OCP: the current limit was reached, the output is switched off': 'OCP: batas arus tercapai, keluaran dimatikan',
      'Drag a knob or use the mouse wheel over it. COARSE sets the whole volts (or amps), FINE the hundredths. The V knobs set the voltage, the A knobs the current limit (C.C).': 'Seret knob atau pakai roda mouse di atasnya. COARSE mengatur bagian bulat (volt atau ampere), FINE mengatur per seratus. Knob V mengatur tegangan, knob A mengatur batas arus (C.C).'
    });
  }

  // ---------- registration in the tables of core.js and app.js ----------
  T.P = { n: loc('Power supply'), u: 'V', v: 5, p: [1, 3, 5, 9, 12, 24], f: 50 };
  PIN.P = [[loc('Terminal \u2212'), -1], [loc('Terminal +'), 1]];
  TC.P = '#ef4444';
  IC.P = 'M3 4h18v16H3zM6 8h12M7 14h3M14 14h3M12 12v4';
  TH.P = { Pr: 100, Tmax: 100 }; // 10 A through the 1 ohm heating model is 100 W: 85 C, so the current limit protects it
  PICKER.push(['P', 'Power supply', 'Power', 'power supply bench adjustable dc ac voltage current limit cc cv ocp output knob 30v 10a']);
  INSTR.P = {
    sym(c, m) {
      norm(c);
      if (!c.ac) { cx.moveTo(m - 6, -3); cx.lineTo(m + 6, -3); cx.moveTo(m - 6, 3); cx.lineTo(m + 6, 3); return; }
      cx.moveTo(m - 8, 0);
      for (let i = -8; i <= 8; i++) cx.lineTo(m + i, -5 * Math.sin(i / 8 * Math.PI));
    }
  };

  const norm = c => {
    c.ac = c.ac ? 1 : 0;
    c.out = c.out === 0 ? 0 : 1;
    c.pw = c.pw === 0 ? 0 : 1;
    c.ocp = c.ocp ? 1 : 0;
    if (!(c.val >= 0)) c.val = 5;
    if (!(c.lim >= 0)) c.lim = 1;
    if (c.f !== 50 && c.f !== 60) c.f = 50;
    return c;
  };
  const live = c => c.pw !== 0 && c.out !== 0; // the supply drives its terminals
  const target = (c, t) => (c.ac ? c.val * R2 * Math.sin(6.283185307179586 * c.f * t) : c.val);

  // ---------- behaviour in the solver ----------
  // Runtime state per supply (not saved): k = factor applied to the output while the current limit is active, cc = the
  // limit is active; for the AC display the sums of the period that is running and the result of the last full period
  const RUN = new WeakMap();
  const run = c => {
    let r = RUN.get(c);
    if (!r) { r = { k: 1, cc: false, per: -1, sv2: 0, si2: 0, sp: 0, n: 0, pub: null, sig: '' }; RUN.set(c, r); }
    return r;
  };

  const baseBuild = build;
  build = function (keep) {
    baseBuild(keep);
    if (!keep) for (const c of S.comps) if (c.t === 'P') RUN.delete(c);
    if (typeof net === 'undefined' || !net) return;
    // A supply that is off (output or power) is an open circuit: it is left out of the netlist
    for (const c of S.comps) if (c.t === 'P' && !live(norm(c))) { c.v = 0; c.i = 0; }
    net.els = net.els.filter(e => !(e.c.t === 'P' && !live(e.c)));
    // core.js numbers the extra unknowns of its own sources (V, A); the supply needs one as well
    for (const e of net.els) if (e.c.t === 'P' && e.k == null) e.k = net.N++;
  };

  // The waveform is evaluated at every solver step and c.val is restored afterwards, so labels, saves and undo show the
  // set value. After the step the current limit adjusts the factor k for the next step: for a resistive load one step is
  // enough, a capacitor is charged with the limit current. With OCP on, the output is switched off instead.
  const baseStep = step;
  step = function () {
    const ps = [];
    for (const c of S.comps) {
      if (c.t !== 'P' || c.dead || !live(norm(c))) continue;
      const r = run(c);
      ps.push(c, c.val, r);
      c.val = target(c, S.t + S.dt) * r.k;
    }
    try { baseStep(); } finally { for (let i = 0; i < ps.length; i += 3) ps[i].val = ps[i + 1]; }
    const trips = [];
    for (let i = 0; i < ps.length; i += 3) {
      const c = ps[i], r = ps[i + 2], lim = Math.max(1e-4, c.ac ? c.lim * R2 : c.lim), ai = Math.abs(c.i);
      if (c.ocp && ai > lim * 1.0001) { trips.push(c); continue; }
      if (ai > lim) { r.k = Math.max(1e-6, r.k * (1 + 0.8 * (lim / ai - 1))); r.cc = true; }
      else { if (r.k < 1) r.k = Math.min(1, r.k * 1.02 + 1e-6); r.cc = r.k < 0.98; }
      // AC: the display needs the RMS value of one whole period
      const sig = c.ac + '|' + c.val + '|' + c.lim + '|' + c.f, idx = c.ac ? Math.floor(S.t * c.f) : 0;
      if (r.sig !== sig) { r.sig = sig; r.pub = null; r.sv2 = r.si2 = r.sp = 0; r.n = 0; r.per = idx; }
      if (c.ac) {
        if (r.per !== idx) {
          if (r.n > 0) r.pub = { v: Math.sqrt(r.sv2 / r.n), a: Math.sqrt(r.si2 / r.n), w: Math.abs(r.sp / r.n) };
          r.per = idx; r.sv2 = r.si2 = r.sp = 0; r.n = 0;
        }
        r.sv2 += c.v * c.v; r.si2 += c.i * c.i; r.sp += c.v * c.i; r.n++;
      }
    }
    if (trips.length) {
      for (const c of trips) { c.out = 0; run(c).k = 1; }
      build(true);
      if (typeof note === 'function') note(loc('OCP: the current limit was reached, the output is switched off'));
      if (typeof ui === 'function') ui();
    }
  };

  const basePwr = pwr;
  pwr = c => (c.t === 'P' ? c.i * c.i : basePwr(c));
  const baseWhy = whyOf;
  whyOf = (c, P) => (c.t === 'P' ? loc('current {i} is too high (short circuit?)', { i: fmt(Math.abs(c.i), 'A') }) : baseWhy(c, P));

  // What the display shows, measured at the output: DC = the value of this moment, AC = RMS over the last full period
  const shown = c => {
    if (c.pw === 0) return { v: 0, a: 0, w: 0, cc: false, lit: false };
    if (c.out === 0) return { v: 0, a: 0, w: 0, cc: false, lit: true };
    const r = run(c);
    if (!c.ac) return { v: Math.abs(c.v), a: Math.abs(c.i), w: Math.abs(c.v * c.i), cc: r.cc, lit: true };
    const p = r.pub || (r.n ? { v: Math.sqrt(r.sv2 / r.n), a: Math.sqrt(r.si2 / r.n), w: Math.abs(r.sp / r.n) } : { v: 0, a: 0, w: 0 });
    return { v: p.v, a: p.a, w: p.w, cc: r.cc, lit: true };
  };

  // ---------- the picture ----------
  const lin = (x1, y1, x2, y2, stops) => ({ grad: [x1, y1, x2, y2], stops });
  const rad = (x, y, r, stops) => ({ radial: [x, y, r], stops });
  const vert = (y0, y1, stops) => lin(0, y0, 0, y1, stops);
  const METAL = [[0, '#8c95a6'], [0.35, '#eef1f6'], [0.6, '#c3cad7'], [1, '#7a8394']];
  const B = (x, y, w, h, r, fill, more) => Object.assign({ op: 'box', x, y, w, h, r, fill }, more);
  const C = (x, y, r, fill, more) => Object.assign({ op: 'circle', x, y, r, fill }, more);
  const TX = (x, y, size, fill, text) => ({ op: 'text', x, y, size, fill, text });
  const LN = (x1, y1, x2, y2, color, width) => ({ op: 'line', x1, y1, x2, y2, stroke: { color, width } });
  const PG = (points, fill, stroke) => ({ op: 'polygon', points, fill, stroke });
  const PL = (points, color, width) => ({ op: 'polyline', points, stroke: { color, width } });
  const arc = (cx0, cy0, r, a0, a1) => {
    const pts = [], n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 8));
    for (let i = 0; i <= n; i++) { const q = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push([cx0 + Math.sin(q) * r, cy0 - Math.cos(q) * r]); }
    return pts;
  };

  // Knobs: V on the top row, A below; COARSE on the left, FINE on the right
  const KN = {
    vc: { x: -31, y: -112, r: 12 }, vf: { x: 27, y: -112, r: 12 },
    ac: { x: -31, y: -72, r: 12 }, af: { x: 27, y: -72, r: 12 }
  };
  const frac = v => v - Math.floor(v + 1e-9);
  const knobT = {
    ac: c => clamp(Math.floor(c.lim + 1e-9) / AMAX, 0, 1),
    af: c => clamp(frac(c.lim) / 0.99, 0, 1),
    vc: c => clamp(Math.floor(c.val + 1e-9) / VMAX, 0, 1),
    vf: c => clamp(frac(c.val) / 0.99, 0, 1)
  };
  const r2 = v => Math.round(v * 100) / 100;
  const knobPut = {
    ac: (c, t) => { c.lim = r2(Math.min(AMAX, Math.round(t * AMAX) + frac(c.lim))); },
    af: (c, t) => { c.lim = r2(Math.min(AMAX, Math.floor(c.lim + 1e-9) + Math.round(t * 99) / 100)); },
    vc: (c, t) => { c.val = r2(Math.min(VMAX, Math.round(t * VMAX) + frac(c.val))); },
    vf: (c, t) => { c.val = r2(Math.min(VMAX, Math.floor(c.val + 1e-9) + Math.round(t * 99) / 100)); }
  };
  const knobStep = { ac: 1 / AMAX, af: 0.01 / 0.99, vc: 1 / VMAX, vf: 0.01 / 0.99 }; // one wheel notch

  // Buttons: x range and y centre. Mode row above the knobs; OCP, OUTPUT and power at the right of the knobs
  const BTN = {
    dc: { x: [-44, -20], y: -138 }, ac: { x: [-17, 7], y: -138 }, fq: { x: [10, 38], y: -138 },
    ocp: { x: [60, 82], y: -112 }, out: { x: [60, 82], y: -88 }
  };
  const PWR = { x: 71, y: -64, r: 9 };

  // Seven-segment digits, drawn at scale s
  const DIG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const hseg = (x, y, l) => [[x, y], [x + 1, y - 0.8], [x + l - 1, y - 0.8], [x + l, y], [x + l - 1, y + 0.8], [x + 1, y + 0.8]];
  const vseg = (x, y, l) => [[x, y], [x + 0.8, y + 1], [x + 0.8, y + l - 1], [x, y + l], [x - 0.8, y + l - 1], [x - 0.8, y + 1]];
  function digit(o, ox, oy, ch, s, lit) {
    const at = pts => pts.map(p => [ox + p[0] * s, oy + p[1] * s]);
    const g = {
      a: hseg(1.2, 0.8, 5.6), g: hseg(1.2, 7, 5.6), d: hseg(1.2, 13.2, 5.6),
      f: vseg(0.8, 1.6, 4.8), b: vseg(7.2, 1.6, 4.8), e: vseg(0.8, 8.4, 4.8), c: vseg(7.2, 8.4, 4.8)
    };
    const on = lit ? (DIG[ch] || '') : '';
    for (const k of 'abcdefg') {
      const l = on.includes(k);
      o.push(PG(at(g[k]), l ? '#ff3b30' : 'rgba(255,59,48,.1)', l ? { color: 'rgba(255,59,48,.45)', width: 1.2 } : undefined));
    }
  }
  // Four digits with the decimal point where it fits: 0.000, 12.34, 123.4, 1234
  function fmt4(x) {
    x = clamp(Math.abs(+x || 0), 0, 9999);
    let d = x < 10 ? 3 : x < 100 ? 2 : x < 1000 ? 1 : 0, s = x.toFixed(d);
    if (s.replace('.', '').length > 4) { d = Math.max(0, d - 1); s = x.toFixed(d); }
    return s;
  }
  const fmtV = x => clamp(+x || 0, 0, 99.99).toFixed(2).padStart(5, '0');
  const plain = v => String(+(+v).toFixed(2));

  function knob(o, id, t) {
    const k = KN[id], a0 = -140, a1 = -140 + SWEEP * t, a = a1 * Math.PI / 180;
    o.push(
      PL(arc(k.x, k.y, k.r + 3.6, -140, 140), 'rgba(255,255,255,.2)', 1.6),
      PL(arc(k.x, k.y, k.r + 3.6, a0, a1 + 0.01), '#f1f5f9', 2.4),
      C(k.x, k.y, k.r + 1.2, '#050608'),
      C(k.x, k.y, k.r, rad(k.x - k.r * 0.3, k.y - k.r * 0.4, k.r * 1.5, [[0, '#4a4f5a'], [0.5, '#22252b'], [1, '#0a0b0e']]), { stroke: { color: 'rgba(255,255,255,.16)', width: 0.8 } })
    );
    for (let i = 0; i < 18; i++) {
      const q = a + i * Math.PI / 9;
      o.push(LN(k.x + Math.sin(q) * (k.r - 3), k.y - Math.cos(q) * (k.r - 3), k.x + Math.sin(q) * (k.r - 0.6), k.y - Math.cos(q) * (k.r - 0.6), 'rgba(255,255,255,.1)', 1));
    }
    o.push(C(k.x + Math.sin(a) * (k.r - 3.6), k.y - Math.cos(a) * (k.r - 3.6), 1.7, '#f8fafc'));
  }

  // Small dark buttons for the mode row
  function button(o, b, label, on) {
    const [x0, x1] = b.x, y = b.y, w = x1 - x0;
    o.push(
      B(x0, y - 5.5, w, 11, 3, vert(y - 5.5, y + 5.5, on ? [[0, '#4a505c'], [1, '#2a2d34']] : [[0, '#2a2d34'], [1, '#15171b']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 0.8 } }),
      B(x0 + 2, y - 4, 2, 8, 1, on ? '#22c55e' : '#14532d'),
      TX(x0 + w / 2 + 2, y, 5.5, on ? '#f8fafc' : '#94a3b8', label)
    );
  }
  // Light buttons (OCP, OUTPUT) with a lamp
  function lightButton(o, b, label, on, lamp) {
    const [x0, x1] = b.x, y = b.y, w = x1 - x0;
    o.push(
      B(x0, y - 5.5, w, 11, 3.5, vert(y - 5.5, y + 5.5, [[0, '#f8fafc'], [1, '#c9ced8']]), { stroke: { color: 'rgba(0,0,0,.5)', width: 0.8 } }),
      C(x0 + 4, y, 1.4, on ? lamp : '#9ca3af'),
      TX(x0 + w / 2 + 2, y, 5, '#1f2937', label)
    );
  }

  function terminal(o, x, name, ring) {
    o.push(
      LN(x, -8, x, 0, 'rgba(0,0,0,.4)', 4.4), LN(x, -8, x, 0, '#c9d0dc', 3.2),
      C(x, -13, 7.6, ring, { stroke: { color: 'rgba(0,0,0,.5)', width: 0.8 } }),
      C(x, -13, 5, vert(-18, -8, METAL)),
      C(x, -13, 3, '#0b0c0f'),
      TX(x, -29, 5, '#cbd5e1', name)
    );
  }

  // The list of drawing steps of one supply, in its local frame
  function ops(c) {
    norm(c);
    const d = shown(c), o = [];
    o.push(
      B(-168, -162, 260, 154, 10, vert(-162, -8, [[0, '#2a2d34'], [0.1, '#1a1c21'], [1, '#0a0b0e']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 1 } }),
      B(-162, -156, 106, 142, 8, vert(-156, -14, [[0, '#14090a'], [1, '#050203']]), { stroke: { color: 'rgba(0,0,0,.9)', width: 1.4 } })
    );
    // Three rows of four digits: V, A, W
    [[fmtV(d.v), 'V'], [fmt4(d.a), 'A'], [fmt4(d.w), 'W']].forEach(([s, unit], i) => {
      const oy = -146 + i * 38;
      let x = -152;
      for (const ch of s) {
        if (ch === '.') o.push(C(x - 2.4, oy + 20.5, 1.6, d.lit ? '#ff3b30' : 'rgba(255,59,48,.1)'));
        else { digit(o, x, oy, ch, 1.5, d.lit); x += 15; }
      }
      o.push(TX(-70, oy + 11, 12, d.lit ? '#ff6b60' : 'rgba(255,107,96,.25)', unit));
    });
    o.push(
      PG([[-158, -154], [-96, -154], [-158, -66]], 'rgba(255,255,255,.04)'),
      TX(-66, -151, 4.6, d.lit ? '#ff6b60' : 'rgba(255,107,96,.25)', c.ac ? 'AC' : 'DC'),
      C(-136, -30, 2.2, d.lit && d.cc ? '#ff3b30' : '#3b0a0a'), TX(-136, -21, 5, '#cbd5e1', 'C.C'),
      C(-100, -30, 2.2, d.lit && !d.cc && c.out !== 0 ? '#ff3b30' : '#3b0a0a'), TX(-100, -21, 5, '#cbd5e1', 'C.V'),
      TX(24, -151, 4.4, '#cbd5e1', 'GETSIM  DC POWER SUPPLY GS-3010M  30V/10A')
    );
    button(o, BTN.dc, 'DC', !c.ac);
    button(o, BTN.ac, 'AC', !!c.ac);
    button(o, BTN.fq, c.f + 'Hz', !!c.ac);
    for (const id of ['vc', 'vf', 'ac', 'af']) knob(o, id, knobT[id](c));
    for (const [y, name] of [[-112, 'V'], [-72, 'A']]) {
      const hex = [];
      for (let i = 0; i < 6; i++) hex.push([-2 + Math.cos((i * 60 + 30) * Math.PI / 180) * 7.5, y + Math.sin((i * 60 + 30) * Math.PI / 180) * 7.5]);
      o.push(PG(hex, undefined, { color: '#cbd5e1', width: 0.9 }), TX(-2, y, 7, '#f8fafc', name), LN(-17, y, -9, y, '#cbd5e1', 0.8), LN(5, y, 13, y, '#cbd5e1', 0.8));
      o.push(TX(-31, y + 20, 5, '#cbd5e1', 'COARSE'), TX(27, y + 20, 5, '#cbd5e1', 'FINE'));
    }
    lightButton(o, BTN.ocp, 'OCP', !!c.ocp, '#f59e0b');
    lightButton(o, BTN.out, 'OUTPUT', c.out !== 0, '#22c55e');
    // Power button: a dark round button with a power symbol and a green ring while the supply is on
    o.push(
      C(PWR.x, PWR.y, PWR.r + 1.6, undefined, { stroke: { color: c.pw ? '#22c55e' : '#374151', width: 1.2 } }),
      C(PWR.x, PWR.y, PWR.r, rad(PWR.x - 2, PWR.y - 3, PWR.r * 1.5, [[0, '#3a3f4b'], [1, '#0c0d10']]), { stroke: { color: 'rgba(255,255,255,.18)', width: 0.8 } }),
      PL(arc(PWR.x, PWR.y + 0.5, 4.2, 40, 320), '#e5e7eb', 1.1),
      LN(PWR.x, PWR.y - 5, PWR.x, PWR.y, '#e5e7eb', 1.1)
    );
    // Terminal strip with the USB socket (decoration)
    o.push(
      B(-58, -48, 150, 40, 8, vert(-48, -8, [[0, '#14161b'], [1, '#0b0c0f']]), { stroke: { color: 'rgba(255,255,255,.08)', width: 0.8 } }),
      TX(-41, -40, 4, '#94a3b8', 'DC 5V/2A'),
      B(-50, -34, 18, 10, 1.5, vert(-34, -24, METAL), { stroke: { color: 'rgba(0,0,0,.5)', width: 0.8 } }), B(-47, -31, 12, 3.5, 0.5, '#0b0c0f'),
      TX(-41, -17, 4, '#94a3b8', 'USB')
    );
    terminal(o, 0, '\u2212', '#2b2f38');
    terminal(o, 36, 'GND', '#eab308');
    terminal(o, 72, '+', '#dc2626');
    if (c.dead) o.push(B(-168, -162, 260, 154, 10, 'rgba(10,10,10,.7)'), TX(-38, -84, 14, '#f97316', 'FAILED'));
    return o;
  }
  PICT.looks.P = ops;

  // ---------- interaction ----------
  // World pixel position -> the component's local frame (inverse of lw() in core.js)
  const toLocal = (c, px, py) => {
    const d = D[c.r], dx = px - c.x * G, dy = py - c.y * G;
    return [dx * d[0] + dy * d[1], -dx * d[1] + dy * d[0]];
  };
  const BODY = [-168, -162, 92, -6];

  function controlAt(c, lx, ly) {
    for (const [id, k] of Object.entries(KN)) if (Math.hypot(lx - k.x, ly - k.y) <= k.r + 3) return { type: 'knob', id };
    for (const [m, b] of Object.entries(BTN)) if (lx >= b.x[0] && lx <= b.x[1] && Math.abs(ly - b.y) <= 6) return { type: 'btn', m };
    if (Math.hypot(lx - PWR.x, ly - PWR.y) <= PWR.r + 2) return { type: 'btn', m: 'pw' };
    return null;
  }
  const angleAt = (k, lx, ly) => Math.atan2(lx - k.x, -(ly - k.y)) * 180 / Math.PI;
  // A button was pressed; returns true when the netlist has to be rebuilt (the supply was switched on or off)
  const press = (c, m) => {
    if (m === 'dc') c.ac = 0;
    else if (m === 'ac') c.ac = 1;
    else if (m === 'fq') { if (c.ac) c.f = c.f === 50 ? 60 : 50; }
    else if (m === 'ocp') c.ocp = c.ocp ? 0 : 1;
    else if (m === 'out') { c.out = c.out === 0 ? 1 : 0; run(c).k = 1; return true; }
    else if (m === 'pw') { c.pw = c.pw === 0 ? 1 : 0; run(c).k = 1; return true; }
    return false;
  };

  // The inspector: the preset rows of the generic source panel are replaced by the controls of the supply
  function panel() {
    const c = S.sel;
    if (!c || c.t !== 'P') return;
    norm(c);
    const sv = $('#sv'), group = sv && sv.closest('.prop-group');
    if (!group) return;
    for (const id of ['#sv', '#iv']) { const e = $(id); if (e && e.closest('.prop-row')) e.closest('.prop-row').remove(); }
    const row = (label, id, val, unit) => `<div class="prop-row"><label>${label}</label><input id="${id}" value="${val}" autocomplete="off"><span style="font-weight:600; min-width:20px;">${unit}</span></div>`;
    const sel = (v, cur) => (v === cur ? ' selected' : '');
    const onoff = (id, label, cur) => `<div class="prop-row"><label>${label}</label><select id="${id}"><option value="1"${sel(1, cur)}>${loc('On')}</option><option value="0"${sel(0, cur)}>${loc('Off')}</option></select></div>`;
    group.insertAdjacentHTML('afterbegin',
      onoff('psout', loc('Output'), c.out) +
      `<div class="prop-row"><label>${loc('Mode')}</label><select id="psm"><option value="0"${sel(0, c.ac)}>DC</option><option value="1"${sel(1, c.ac)}>AC</option></select></div>` +
      row(loc(c.ac ? 'Voltage (RMS)' : 'Voltage'), 'psv', plain(c.val), 'V') +
      row(loc('Current limit'), 'psl', plain(c.lim), 'A') +
      onoff('psocp', loc('Over-current protection (OCP)'), c.ocp) +
      (c.ac ? `<div class="prop-row"><label>${loc('Frequency')}</label><select id="psf"><option value="50"${sel(50, c.f)}>50 Hz</option><option value="60"${sel(60, c.f)}>60 Hz</option></select></div>` : '') +
      `<div class="temp-note" style="margin:6px 0">${loc('Drag a knob or use the mouse wheel over it. COARSE sets the whole volts (or amps), FINE the hundredths. The V knobs set the voltage, the A knobs the current limit (C.C).')}</div>`);
    const set = (id, fn, rebuild) => { const e = $(id); if (e) e.onchange = () => { snap(); fn(e.value); if (rebuild) build(true); ui(); }; };
    set('#psout', v => { c.out = +v ? 1 : 0; run(c).k = 1; }, true);
    set('#psm', v => { c.ac = +v ? 1 : 0; });
    set('#psv', v => { const x = parse(v); if (x >= 0 && x <= VMAX) c.val = r2(x); });
    set('#psl', v => { const x = parse(v); if (x >= 0 && x <= AMAX) c.lim = r2(x); });
    set('#psocp', v => { c.ocp = +v ? 1 : 0; });
    set('#psf', v => { c.f = +v === 60 ? 60 : 50; });
  }
  const baseUi = ui;
  ui = function () { baseUi.apply(this, arguments); try { panel(); } catch (e) { /* keep the generic panel */ } };

  // Knob turned: keep the inspector fields in step without rebuilding the panel
  function sync(c) {
    const put = (id, v) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; };
    put('#psv', plain(c.val));
    put('#psl', plain(c.lim));
  }
  const setKnob = (c, id, t) => { knobPut[id](c, clamp(t, 0, 1)); sync(c); };

  // The knob being turned is kept in S.pknob: instruments.js keeps its own knob in S.knob
  addEventListener('pointerdown', e => {
    if (e.target !== cv || S.tool !== 'sel' || !S.real || e.button > 0) return;
    const [px, py] = wp(e);
    if (S.sw != null && typeof wireHandle === 'function' && wireHandle(px, py)) return; // a handle of the selected wire
    if (typeof near === 'function' && near(px, py)) return; // a pin: the editor starts a wire
    for (let i = S.comps.length - 1; i >= 0; i--) {
      const c = S.comps[i];
      if (c.t !== 'P') continue;
      const [lx, ly] = toLocal(c, px, py);
      if (lx < BODY[0] || lx > BODY[2] || ly < BODY[1] || ly > BODY[3]) continue;
      e.stopImmediatePropagation();
      e.preventDefault();
      const chg = c !== S.sel;
      S.sel = c;
      S.sw = null;
      if (chg && typeof scopeReset === 'function') scopeReset();
      const h = controlAt(c, lx, ly);
      if (h && h.type === 'knob') {
        snap();
        norm(c);
        S.pknob = { c, id: h.id, last: angleAt(KN[h.id], lx, ly), acc: 0, t0: knobT[h.id](c) };
      } else if (h && h.type === 'btn') {
        snap();
        norm(c);
        if (press(c, h.m)) build(true);
      } else {
        S.drag = { c, o: [Math.round(px / G) - c.x, Math.round(py / G) - c.y] };
      }
      ui();
      return;
    }
  }, true);

  addEventListener('pointermove', e => {
    const k = S.pknob;
    if (!k) return;
    const [px, py] = wp(e), [lx, ly] = toLocal(k.c, px, py), a = angleAt(KN[k.id], lx, ly);
    let da = a - k.last;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    k.last = a;
    k.acc += da;
    setKnob(k.c, k.id, k.t0 + k.acc / SWEEP);
  });
  const endKnob = () => { S.pknob = null; };
  addEventListener('pointerup', endKnob);
  addEventListener('pointercancel', endKnob);

  let lastWheel = 0;
  addEventListener('wheel', e => {
    if (e.target !== cv || !S.real) return;
    const [px, py] = wp(e);
    for (let i = S.comps.length - 1; i >= 0; i--) {
      const c = S.comps[i];
      if (c.t !== 'P') continue;
      const [lx, ly] = toLocal(c, px, py), h = controlAt(c, lx, ly);
      if (!h || h.type !== 'knob') continue;
      e.preventDefault();
      e.stopImmediatePropagation();
      const now = performance.now();
      if (now - lastWheel > 800) snap();
      lastWheel = now;
      norm(c);
      setKnob(c, h.id, knobT[h.id](c) + (e.deltaY < 0 ? 1 : -1) * knobStep[h.id]);
      return;
    }
  }, { capture: true, passive: false });

  // app.js translated the page before these texts existed
  if (typeof applyI18n === 'function') applyI18n();

  return { ops, norm, live, target, shown, fmt4, fmtV, knobT, knobPut, knobStep, KN, BTN, PWR, controlAt, toLocal, BODY, press, LIMITS: { VMAX, AMAX } };
})();
