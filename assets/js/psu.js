// GetSimulated: bench power supply (component kind 'P'), modelled on a NICE-POWER style supply: a black front panel, a
// three-row seven-segment display (V, A, W) with C.V / C.C lamps, four knobs (COARSE and FINE for the current limit on
// the left and for the voltage on the right), a USB socket for decoration, and three terminals (black -, green GND, red +).
// It gives DC or AC (a sine, 50 or 60 Hz) and has a real current limit: when the load asks for more than the limit, the
// output voltage is pulled down until the current equals the limit (constant-current mode, the C.C lamp lights).
//
// Component fields (saved with the circuit): val = voltage in V (DC: the level, AC: the RMS value), 0 to 30; lim = current
// limit in A (AC: the RMS value), 0 to 5; ac = 0 | 1; f = 50 | 60 (AC only).
// Registered from outside core.js like the other bench instruments: the tables of core.js get an entry for 'P' and
// build(), step(), pwr() and whyOf() are wrapped. The picture is a list of the drawing steps of pictures.js (PICT.looks.P).
// Pins are at x = 0 and x = 72 like every two-pin part; the instrument stands above them (local y from -180 to -8).
// Loaded after instruments.js (and so after pictures.js and app.js).
const PSU = (() => {
  if (typeof T === 'undefined' || typeof PIN === 'undefined' || typeof TC === 'undefined' || typeof IC === 'undefined' || typeof TH === 'undefined' ||
      typeof PICKER === 'undefined' || typeof S === 'undefined' || typeof step !== 'function' || typeof build !== 'function' ||
      typeof PICT === 'undefined' || typeof INSTR === 'undefined') return null;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const R2 = Math.SQRT2;
  const VMAX = 30, AMAX = 5, SWEEP = 280; // SWEEP: degrees of travel of a knob
  const TAU_D = 0.05; // the display averages over 50 ms of circuit time

  if (typeof I18N !== 'undefined') {
    I18N.id = Object.assign(I18N.id || {}, {
      'Power supply': 'Catu daya',
      'Current limit': 'Batas arus',
      'Voltage (RMS)': 'Tegangan (RMS)',
      'Drag a knob or use the mouse wheel over it: the left knobs set the current limit (C.C), the right knobs the voltage. Press DC or AC to change the output.': 'Seret knob atau pakai roda mouse di atasnya: knob kiri mengatur batas arus (C.C), knob kanan mengatur tegangan. Tekan DC atau AC untuk mengganti keluaran.'
    });
  }

  // ---------- registration in the tables of core.js and app.js ----------
  T.P = { n: loc('Power supply'), u: 'V', v: 5, p: [1, 3, 5, 9, 12, 24], f: 50 };
  PIN.P = [[loc('Terminal \u2212'), -1], [loc('Terminal +'), 1]];
  TC.P = '#ef4444';
  IC.P = 'M3 4h18v16H3zM6 8h12M7 14h3M14 14h3M12 12v4';
  TH.P = { Pr: 25, Tmax: 100 }; // 5 A through the 1 ohm heating model is 25 W: 85 C, so the current limit protects it
  PICKER.push(['P', 'Power supply', 'Power', 'power supply bench adjustable dc ac voltage current limit cc cv nice-power knob']);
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
    if (!(c.val >= 0)) c.val = 5;
    if (!(c.lim >= 0)) c.lim = 1;
    if (c.f !== 50 && c.f !== 60) c.f = 50;
    return c;
  };
  const target = (c, t) => (c.ac ? c.val * R2 * Math.sin(6.283185307179586 * c.f * t) : c.val);

  // ---------- behaviour in the solver ----------
  // Runtime state per supply (not saved): k = factor applied to the output while the current limit is active,
  // v2, i2, p = running averages for the display, cc = the limit is active
  const RUN = new WeakMap();
  const run = c => {
    let r = RUN.get(c);
    if (!r) { r = { k: 1, v2: 0, i2: 0, p: 0, cc: false }; RUN.set(c, r); }
    return r;
  };

  const baseBuild = build;
  build = function (keep) {
    baseBuild(keep);
    if (!keep) for (const c of S.comps) if (c.t === 'P') RUN.delete(c);
    // core.js numbers the extra unknowns of its own sources (V, A); the supply needs one as well
    if (typeof net !== 'undefined' && net) for (const e of net.els) if (e.c.t === 'P' && e.k == null) e.k = net.N++;
  };

  // The waveform is evaluated at every solver step and c.val is restored afterwards, so labels, saves and undo show the
  // set value. After the step the current limit adjusts the factor k for the next step: for a resistive load one step is
  // enough, a capacitor is charged with the limit current.
  const baseStep = step;
  step = function () {
    const ps = [];
    for (const c of S.comps) {
      if (c.t !== 'P' || c.dead) continue;
      norm(c);
      const r = run(c);
      ps.push(c, c.val, r);
      c.val = target(c, S.t + S.dt) * r.k;
    }
    try { baseStep(); } finally { for (let i = 0; i < ps.length; i += 3) ps[i].val = ps[i + 1]; }
    const a = Math.min(1, S.dt / TAU_D);
    for (let i = 0; i < ps.length; i += 3) {
      const c = ps[i], r = ps[i + 2], lim = Math.max(1e-4, c.ac ? c.lim * R2 : c.lim), ai = Math.abs(c.i);
      r.v2 += (c.v * c.v - r.v2) * a;
      r.i2 += (c.i * c.i - r.i2) * a;
      r.p += (c.v * c.i - r.p) * a;
      if (ai > lim) { r.k = Math.max(1e-6, r.k * (1 + 0.8 * (lim / ai - 1))); r.cc = true; }
      else { if (r.k < 1) r.k = Math.min(1, r.k * 1.02 + 1e-6); r.cc = r.k < 0.98; }
    }
  };

  const basePwr = pwr;
  pwr = c => (c.t === 'P' ? c.i * c.i : basePwr(c));
  const baseWhy = whyOf;
  whyOf = (c, P) => (c.t === 'P' ? loc('current {i} is too high (short circuit?)', { i: fmt(Math.abs(c.i), 'A') }) : baseWhy(c, P));

  // What the display shows: RMS voltage, RMS current and real power at the output
  const shown = c => {
    const r = run(c);
    return { v: Math.sqrt(Math.max(0, r.v2)), a: Math.sqrt(Math.max(0, r.i2)), w: Math.abs(r.p), cc: r.cc };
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

  // Knobs: left = current (A), right = voltage (V); coarse on the top row, fine on the bottom row
  const KN = {
    ac: { x: 6, y: -74, r: 11 }, vc: { x: 66, y: -74, r: 11 },
    af: { x: 6, y: -42, r: 11 }, vf: { x: 66, y: -42, r: 11 }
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

  // Mode buttons in a row under the display: DC, AC, and the AC frequency
  const BTN = { dc: [4, 28], ac: [32, 56], fq: [60, 84] }, BTN_Y = -93;

  // Seven-segment digits
  const DIG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const hseg = (x, y, l) => [[x, y], [x + 1, y - 0.8], [x + l - 1, y - 0.8], [x + l, y], [x + l - 1, y + 0.8], [x + 1, y + 0.8]];
  const vseg = (x, y, l) => [[x, y], [x + 0.8, y + 1], [x + 0.8, y + l - 1], [x, y + l], [x - 0.8, y + l - 1], [x - 0.8, y + 1]];
  function digit(o, ox, oy, ch) {
    const g = {
      a: hseg(ox + 1.2, oy + 0.8, 5.6), g: hseg(ox + 1.2, oy + 7, 5.6), d: hseg(ox + 1.2, oy + 13.2, 5.6),
      f: vseg(ox + 0.8, oy + 1.6, 4.8), b: vseg(ox + 7.2, oy + 1.6, 4.8), e: vseg(ox + 0.8, oy + 8.4, 4.8), c: vseg(ox + 7.2, oy + 8.4, 4.8)
    };
    const on = DIG[ch] || '';
    for (const k of 'abcdefg') {
      const lit = on.includes(k);
      o.push(PG(g[k], lit ? '#ff3b30' : 'rgba(255,59,48,.1)', lit ? { color: 'rgba(255,59,48,.4)', width: 1.4 } : undefined));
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
    const k = KN[id], a = (-140 + SWEEP * t) * Math.PI / 180;
    for (let i = 0; i <= 10; i++) {
      const q = (-140 + 28 * i) * Math.PI / 180;
      o.push(LN(k.x + Math.sin(q) * (k.r + 2.5), k.y - Math.cos(q) * (k.r + 2.5), k.x + Math.sin(q) * (k.r + 4.5), k.y - Math.cos(q) * (k.r + 4.5), 'rgba(255,255,255,.3)', 0.8));
    }
    o.push(
      C(k.x, k.y, k.r + 1.2, '#06070a'),
      C(k.x, k.y, k.r, rad(k.x - k.r * 0.3, k.y - k.r * 0.4, k.r * 1.4, [[0, '#5b616e'], [0.5, '#2a2d34'], [1, '#0d0e12']]), { stroke: { color: 'rgba(255,255,255,.18)', width: 0.8 } })
    );
    for (let i = 0; i < 16; i++) {
      const q = a + i * Math.PI / 8;
      o.push(LN(k.x + Math.sin(q) * (k.r - 3), k.y - Math.cos(q) * (k.r - 3), k.x + Math.sin(q) * (k.r - 0.6), k.y - Math.cos(q) * (k.r - 0.6), 'rgba(255,255,255,.12)', 1));
    }
    o.push(LN(k.x, k.y, k.x + Math.sin(a) * (k.r - 1.5), k.y - Math.cos(a) * (k.r - 1.5), '#f8fafc', 1.8), C(k.x, k.y, k.r * 0.3, '#1c1f26'));
  }

  function button(o, x0, x1, label, on) {
    const y = BTN_Y, w = x1 - x0;
    o.push(
      B(x0, y - 5.5, w, 11, 3, vert(y - 5.5, y + 5.5, on ? [[0, '#4a505c'], [1, '#2a2d34']] : [[0, '#2a2d34'], [1, '#15171b']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 0.8 } }),
      B(x0 + 2, y - 4, 2, 8, 1, on ? '#22c55e' : '#14532d'),
      TX(x0 + w / 2 + 2, y, 5.5, on ? '#f8fafc' : '#94a3b8', label)
    );
  }

  function terminal(o, x, name, cap) {
    o.push(
      LN(x, -8, x, 0, 'rgba(0,0,0,.4)', 4.4), LN(x, -8, x, 0, '#c9d0dc', 3.2),
      C(x, -13, 6.8, vert(-20, -6, METAL), { stroke: { color: 'rgba(0,0,0,.4)', width: 0.8 } }),
      C(x, -13, 4.6, rad(x - 1, -14, 6, [[0, cap[0]], [1, cap[1]]])),
      C(x, -13, 2, '#0b0c0f'),
      TX(x, -23.5, 5, '#cbd5e1', name)
    );
  }

  // The list of drawing steps of one supply, in its local frame
  function ops(c) {
    norm(c);
    const d = shown(c), o = [];
    o.push(
      B(-16, -180, 104, 172, 8, vert(-180, -8, [[0, '#30343c'], [0.15, '#1c1f26'], [1, '#0b0c0f']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 1 } }),
      B(-9, -176, 90, 64, 4, vert(-176, -112, [[0, '#1a0a0a'], [1, '#050202']]), { stroke: { color: 'rgba(0,0,0,.8)', width: 1.2 } })
    );
    const rows = [[fmtV(d.v), 'V'], [fmt4(d.a), 'A'], [fmt4(d.w), 'W']];
    rows.forEach(([s, unit], i) => {
      const oy = -172 + i * 19;
      let x = 9;
      for (const ch of s) {
        if (ch === '.') o.push(C(x - 1.6, oy + 13, 1.1, '#ff3b30'));
        else { digit(o, x, oy, ch); x += 11; }
      }
      o.push(TX(66, oy + 8, 8, '#ff6b60', unit));
    });
    // C.V and C.C lamps at the left of the display, like the real supply
    o.push(
      C(1, -170, 1.8, d.cc ? '#3b0a0a' : '#ff3b30'), TX(1, -163, 4.4, '#cbd5e1', 'C.V'),
      C(1, -151, 1.8, d.cc ? '#ff3b30' : '#3b0a0a'), TX(1, -144, 4.4, '#cbd5e1', 'C.C'),
      TX(76, -170, 4.6, '#ff6b60', c.ac ? 'AC' : 'DC'),
      PG([[-8, -175], [46, -175], [10, -113], [-8, -113]], 'rgba(255,255,255,.05)'),
      TX(36, -106, 6, '#e2e8f0', 'GETSIM-POWER')
    );
    button(o, BTN.dc[0], BTN.dc[1], 'DC', !c.ac);
    button(o, BTN.ac[0], BTN.ac[1], 'AC', !!c.ac);
    button(o, BTN.fq[0], BTN.fq[1], c.f + 'Hz', !!c.ac);
    for (const id of ['ac', 'vc', 'af', 'vf']) knob(o, id, knobT[id](c));
    o.push(
      TX(36, -74, 5, '#cbd5e1', 'COARSE'), TX(36, -42, 5, '#cbd5e1', 'FINE'),
      TX(6, -58, 8, '#f8fafc', 'A'), TX(66, -58, 8, '#f8fafc', 'V'),
      B(27, -63, 18, 8, 1.5, '#1f2430', { stroke: { color: 'rgba(255,255,255,.2)', width: 0.8 } }), B(29, -61, 14, 3, 0.5, '#0b0c0f'),
      TX(36, -51, 4, '#94a3b8', '5V/2A')
    );
    terminal(o, 0, '\u2212', ['#4b5563', '#0b0c0f']);
    terminal(o, 36, 'GND', ['#22c55e', '#14532d']);
    terminal(o, 72, '+', ['#f87171', '#7f1d1d']);
    if (c.dead) o.push(B(-16, -180, 104, 172, 8, 'rgba(10,10,10,.7)'), TX(36, -94, 12, '#f97316', 'FAILED'));
    return o;
  }
  PICT.looks.P = ops;

  // ---------- interaction ----------
  // World pixel position -> the component's local frame (inverse of lw() in core.js)
  const toLocal = (c, px, py) => {
    const d = D[c.r], dx = px - c.x * G, dy = py - c.y * G;
    return [dx * d[0] + dy * d[1], -dx * d[1] + dy * d[0]];
  };
  const BODY = [-16, -180, 88, -6];

  function controlAt(c, lx, ly) {
    for (const [id, k] of Object.entries(KN)) if (Math.hypot(lx - k.x, ly - k.y) <= k.r + 3) return { type: 'knob', id };
    if (Math.abs(ly - BTN_Y) <= 6) {
      for (const [m, [a, b]] of Object.entries(BTN)) if (lx >= a && lx <= b) return { type: 'btn', m };
    }
    return null;
  }
  const angleAt = (k, lx, ly) => Math.atan2(lx - k.x, -(ly - k.y)) * 180 / Math.PI;
  const press = (c, m) => {
    if (m === 'dc') c.ac = 0;
    else if (m === 'ac') c.ac = 1;
    else if (c.ac) c.f = c.f === 50 ? 60 : 50;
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
    group.insertAdjacentHTML('afterbegin',
      `<div class="prop-row"><label>${loc('Mode')}</label><select id="psm"><option value="0"${sel(0, c.ac)}>DC</option><option value="1"${sel(1, c.ac)}>AC</option></select></div>` +
      row(loc(c.ac ? 'Voltage (RMS)' : 'Voltage'), 'psv', plain(c.val), 'V') +
      row(loc('Current limit'), 'psl', plain(c.lim), 'A') +
      (c.ac ? `<div class="prop-row"><label>${loc('Frequency')}</label><select id="psf"><option value="50"${sel(50, c.f)}>50 Hz</option><option value="60"${sel(60, c.f)}>60 Hz</option></select></div>` : '') +
      `<div class="temp-note" style="margin:6px 0">${loc('Drag a knob or use the mouse wheel over it: the left knobs set the current limit (C.C), the right knobs the voltage. Press DC or AC to change the output.')}</div>`);
    const set = (id, fn) => { const e = $(id); if (e) e.onchange = () => { snap(); fn(e.value); ui(); }; };
    set('#psm', v => { c.ac = +v ? 1 : 0; });
    set('#psv', v => { const x = parse(v); if (x >= 0 && x <= VMAX) c.val = r2(x); });
    set('#psl', v => { const x = parse(v); if (x >= 0 && x <= AMAX) c.lim = r2(x); });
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
        press(c, h.m);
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

  return { ops, norm, target, shown, fmt4, fmtV, knobT, knobPut, knobStep, KN, BTN, controlAt, toLocal, BODY, press, LIMITS: { VMAX, AMAX } };
})();
