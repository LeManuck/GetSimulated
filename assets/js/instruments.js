// GetSimulated: instruments. The function generator (component kind 'F'): a bench instrument that gives DC or a
// sine, square or triangle wave, with a seven-segment display (V, A, W or Hz) and rotary knobs you turn with the mouse or
// a finger. It is registered here from outside core.js: the tables of core.js get an entry for 'F', and build(), step(),
// pwr() and whyOf() are wrapped so the generator behaves like a voltage source (the waveform is evaluated at every
// solver step; c.val is the level or amplitude and is restored after the step, so labels and saves show the set value).
//
// Component fields (saved with the circuit): val = level (DC) or amplitude (AC) in V, 0 to 30; wf = 'dc' | 'sine' |
// 'square' | 'tri'; f = frequency in Hz, 0.1 to 10000; ofs = DC offset in V, -10 to 10 (AC modes).
// Knobs: LEVEL (whole volts), FINE (hundredths up to 0.99 V), FREQ (logarithmic) and OFFSET. Terminals: pin 1 black (-),
// pin 2 red (+), the green GND post is decoration (the circuit needs a GND component as usual).
// The picture is a list of the drawing steps of pictures.js (FG.ops). Pins are at x = 0 and x = 72 like every two-pin part;
// the instrument stands above them (local y from -164 to -8).
const FG = (() => {
  if (typeof T === 'undefined' || typeof PIN === 'undefined' || typeof TC === 'undefined' || typeof IC === 'undefined' || typeof TH === 'undefined' ||
      typeof PICKER === 'undefined' || typeof S === 'undefined' || typeof step !== 'function' || typeof build !== 'function') return null;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const MODES = ['dc', 'sine', 'square', 'tri'];
  const MODE_TXT = { dc: 'DC', sine: 'SIN', square: 'SQR', tri: 'TRI' };
  const LVL_MAX = 30, F_MIN = 0.1, F_MAX = 10000, OFS_MAX = 10;
  const SWEEP = 280; // degrees of travel of a knob

  if (typeof I18N !== 'undefined') {
    I18N.id = Object.assign(I18N.id || {}, {
      'Function generator': 'Generator fungsi',
      'Mode': 'Mode',
      'DC': 'DC',
      'Sine': 'Sinus',
      'Square': 'Kotak',
      'Triangle': 'Segitiga',
      'Voltage': 'Tegangan',
      'Amplitude': 'Amplitudo',
      'Offset': 'Offset DC',
      'Drag a knob on the instrument or use the mouse wheel over it. Press a mode button to change the waveform.': 'Seret knob pada alat atau pakai roda mouse di atasnya. Tekan tombol mode untuk mengganti bentuk gelombang.',
      '<b>Function generator:</b> gives DC or a sine, square or triangle wave. Drag the knobs (LEVEL, FINE, FREQ, OFFSET) or use the mouse wheel over them, and press DC, SIN, SQR or TRI to choose the output.': '<b>Generator fungsi:</b> menghasilkan DC atau gelombang sinus, kotak, atau segitiga. Seret knob (LEVEL, FINE, FREQ, OFFSET) atau pakai roda mouse di atasnya, lalu tekan DC, SIN, SQR, atau TRI untuk memilih keluaran.'
    });
  }

  // ---------- registration in the tables of core.js and app.js ----------
  T.F = { n: loc('Function generator'), u: 'V', v: 5, p: [1, 3, 5, 9, 12, 24], f: 50 };
  PIN.F = [[loc('Terminal \u2212'), -1], [loc('Terminal +'), 1]];
  TC.F = '#f43f5e';
  IC.F = 'M3 5h18v14H3zM6 12q1.5-4 3 0t3 0t3 0M7 16h10';
  TH.F = { Pr: 25, Tmax: 100 }; // a 5 A bench supply: about 5.6 A through the 1 ohm heating model explodes it
  PICKER.push(['F', 'Function generator', 'Power', 'function generator signal generator power supply bench dc ac sine square triangle waveform knob']);

  const norm = c => {
    if (!MODES.includes(c.wf)) c.wf = 'sine';
    if (typeof c.ofs !== 'number' || !isFinite(c.ofs)) c.ofs = 0;
    if (!(c.f > 0)) c.f = 50;
    if (!(c.val >= 0)) c.val = 5;
    return c;
  };

  // Output voltage at time t
  function wave(c, t) {
    if (c.wf === 'dc') return c.val;
    const s = Math.sin(6.283185307179586 * c.f * t);
    const w = c.wf === 'square' ? (s >= 0 ? 1 : -1) : c.wf === 'tri' ? 2 / Math.PI * Math.asin(s) : s;
    return c.ofs + c.val * w;
  }

  // ---------- behaviour in the solver ----------
  const baseBuild = build;
  build = function (keep) {
    baseBuild(keep);
    // core.js numbers the extra unknowns of its own sources (V, A); the generator needs one as well
    if (typeof net !== 'undefined' && net) for (const e of net.els) if (e.c.t === 'F' && e.k == null) e.k = net.N++;
  };

  const baseStep = step;
  step = function () {
    const saved = [];
    for (const c of S.comps) {
      if (c.t !== 'F' || c.dead) continue;
      norm(c);
      saved.push(c, c.val);
      c.val = wave(c, S.t + S.dt);
    }
    try { baseStep(); } finally { for (let i = 0; i < saved.length; i += 2) saved[i].val = saved[i + 1]; }
  };

  const basePwr = pwr;
  pwr = c => (c.t === 'F' ? c.i * c.i : basePwr(c));
  const baseWhy = whyOf;
  whyOf = (c, P) => (c.t === 'F' ? loc('current {i} is too high (short circuit?)', { i: fmt(Math.abs(c.i), 'A') }) : baseWhy(c, P));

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

  const KNOB = {
    lvl: { x: 8, y: -80, r: 11, label: 'LEVEL' },
    frq: { x: 64, y: -80, r: 11, label: 'FREQ' },
    fine: { x: 8, y: -48, r: 9, label: 'FINE' },
    ofs: { x: 64, y: -48, r: 9, label: 'OFFSET' }
  };
  const frac = v => v - Math.floor(v + 1e-9);
  // Position of each knob as 0..1 and how a 0..1 position changes the component
  const knobT = {
    lvl: c => clamp(Math.floor(c.val + 1e-9) / LVL_MAX, 0, 1),
    fine: c => clamp(frac(c.val) / 0.99, 0, 1),
    frq: c => clamp((Math.log10(c.f) + 1) / 5, 0, 1),
    ofs: c => clamp((c.ofs + OFS_MAX) / (2 * OFS_MAX), 0, 1)
  };
  const knobPut = {
    lvl: (c, t) => { c.val = Math.round(Math.min(LVL_MAX, Math.round(t * LVL_MAX) + frac(c.val)) * 100) / 100; },
    fine: (c, t) => { c.val = Math.round(Math.min(LVL_MAX, Math.floor(c.val + 1e-9) + Math.round(t * 99) / 100) * 100) / 100; },
    frq: (c, t) => { c.f = clamp(+(10 ** (t * 5 - 1)).toPrecision(3), F_MIN, F_MAX); },
    ofs: (c, t) => { c.ofs = Math.round((t * 2 * OFS_MAX - OFS_MAX) * 10) / 10; }
  };
  const knobStep = { lvl: 1 / LVL_MAX, fine: 0.01 / 0.99, frq: 0.01, ofs: 0.5 / (2 * OFS_MAX) }; // one wheel notch

  const BTN_Y = i => -88 + 14 * i; // mode buttons: centre column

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
  const plain = v => String(+(+v).toFixed(2)); // 12.5, 0.5, 30: for the input fields of the inspector

  const DISP = new WeakMap(); // smoothed current and power for the display (not saved with the circuit)
  const disp = c => {
    let d = DISP.get(c);
    if (!d) { d = { a: 0, p: 0 }; DISP.set(c, d); }
    return d;
  };

  function knob(o, id, t, dim) {
    const k = KNOB[id], a = (-140 + SWEEP * t) * Math.PI / 180;
    for (let i = 0; i <= 10; i++) {
      const q = (-140 + 28 * i) * Math.PI / 180;
      o.push(LN(k.x + Math.sin(q) * (k.r + 2.5), k.y - Math.cos(q) * (k.r + 2.5), k.x + Math.sin(q) * (k.r + 4.5), k.y - Math.cos(q) * (k.r + 4.5), 'rgba(255,255,255,.35)', 0.8));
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
    if (dim) o.push(C(k.x, k.y, k.r + 1, 'rgba(0,0,0,.45)'));
    o.push(TX(k.x, k.y + k.r + 6, 5, '#cbd5e1', k.label));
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

  // The list of drawing steps of one generator, in its local frame (pins at x = 0 and x = 72)
  function ops(c) {
    norm(c);
    const d = disp(c);
    d.a += (Math.abs(c.i || 0) - d.a) * 0.15;
    d.p += (Math.abs((c.v || 0) * (c.i || 0)) - d.p) * 0.15;
    const dc = c.wf === 'dc', o = [];
    o.push(
      B(-16, -164, 104, 156, 8, vert(-164, -8, [[0, '#30343c'], [0.15, '#1c1f26'], [1, '#0b0c0f']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 1 } }),
      B(-9, -158, 90, 56, 4, vert(-158, -102, [[0, '#1a0a0a'], [1, '#050202']]), { stroke: { color: 'rgba(0,0,0,.8)', width: 1.2 } })
    );
    const rows = [[fmtV(c.val), 'V'], [fmt4(d.a), 'A'], dc ? [fmt4(d.p), 'W'] : [fmt4(c.f), 'Hz']];
    rows.forEach(([s, unit], i) => {
      const oy = -152 + i * 17;
      let x = -4;
      for (const ch of s) {
        if (ch === '.') o.push(C(x - 1.6, oy + 13, 1.1, '#ff3b30'));
        else { digit(o, x, oy, ch); x += 11; }
      }
      o.push(TX(61, oy + 8, 8, '#ff6b60', unit));
    });
    o.push(
      TX(66, -155, 4.6, '#ff6b60', MODE_TXT[c.wf]),
      PG([[-8, -157], [46, -157], [10, -104], [-8, -104]], 'rgba(255,255,255,.05)'),
      TX(36, -97, 5.5, '#e2e8f0', 'GETSIM FUNC GEN')
    );
    knob(o, 'lvl', knobT.lvl(c), false);
    knob(o, 'frq', knobT.frq(c), dc);
    knob(o, 'fine', knobT.fine(c), false);
    knob(o, 'ofs', knobT.ofs(c), dc);
    MODES.forEach((m, i) => {
      const y = BTN_Y(i), on = c.wf === m;
      o.push(
        B(24, y - 5.5, 24, 11, 3, vert(y - 5.5, y + 5.5, on ? [[0, '#4a505c'], [1, '#2a2d34']] : [[0, '#2a2d34'], [1, '#15171b']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 0.8 } }),
        B(26, y - 4, 2, 8, 1, on ? '#22c55e' : '#14532d'),
        TX(39, y, 5.5, on ? '#f8fafc' : '#94a3b8', MODE_TXT[m])
      );
    });
    terminal(o, 0, '\u2212', ['#4b5563', '#0b0c0f']);
    terminal(o, 36, 'GND', ['#22c55e', '#14532d']);
    terminal(o, 72, '+', ['#f87171', '#7f1d1d']);
    if (c.dead) o.push(B(-16, -164, 104, 156, 8, 'rgba(10,10,10,.7)'), TX(36, -86, 12, '#f97316', 'FAILED'));
    return o;
  }

  // Schematic view: the waveform inside the circle (called by app.js while it builds the symbol path)
  function fgSymbol(c, m) {
    norm(c);
    if (c.wf === 'dc') { cx.moveTo(m - 6, -3); cx.lineTo(m + 6, -3); cx.moveTo(m - 6, 3); cx.lineTo(m + 6, 3); return; }
    if (c.wf === 'square') {
      cx.moveTo(m - 8, 4); cx.lineTo(m - 8, -4); cx.lineTo(m, -4); cx.lineTo(m, 4); cx.lineTo(m + 8, 4);
      return;
    }
    if (c.wf === 'tri') { cx.moveTo(m - 8, 0); cx.lineTo(m - 4, -5); cx.lineTo(m + 4, 5); cx.lineTo(m + 8, 0); return; }
    cx.moveTo(m - 8, 0);
    for (let i = -8; i <= 8; i++) cx.lineTo(m + i, -5 * Math.sin(i / 8 * Math.PI));
  }
  globalThis.fgSymbol = fgSymbol;

  // ---------- interaction ----------
  // World pixel position -> the component's local frame (inverse of lw() in core.js)
  const toLocal = (c, px, py) => {
    const d = D[c.r], dx = px - c.x * G, dy = py - c.y * G;
    return [dx * d[0] + dy * d[1], -dx * d[1] + dy * d[0]];
  };
  // Where a press on a component's body (local frame) selects it: the instrument, and the radial parts of pictures.js
  const BODY = { F: [-16, -164, 88, -6], D: [22, -44, 50, -5], C: [22, -44, 50, -5] };

  function controlAt(c, lx, ly) {
    for (const [id, k] of Object.entries(KNOB)) if (Math.hypot(lx - k.x, ly - k.y) <= k.r + 3) return { type: 'knob', id };
    for (let i = 0; i < MODES.length; i++) {
      if (lx >= 24 && lx <= 48 && Math.abs(ly - BTN_Y(i)) <= 6) return { type: 'mode', m: MODES[i] };
    }
    return null;
  }

  const angleAt = (k, lx, ly) => Math.atan2(lx - k.x, -(ly - k.y)) * 180 / Math.PI;

  const parseSigned = s => {
    s = String(s).trim();
    return s[0] === '-' ? -parse(s.slice(1)) : parse(s);
  };

  // The inspector: the preset rows of the generic source panel are replaced by the controls of the generator
  function panel() {
    const c = S.sel;
    if (!c || c.t !== 'F') return;
    norm(c);
    const sv = $('#sv'), group = sv && sv.closest('.prop-group');
    if (!group) return;
    for (const id of ['#sv', '#iv']) { const e = $(id); if (e && e.closest('.prop-row')) e.closest('.prop-row').remove(); }
    const ac = c.wf !== 'dc';
    const opt = (v, n) => `<option value="${v}"${c.wf === v ? ' selected' : ''}>${loc(n)}</option>`;
    const row = (label, id, val, unit) => `<div class="prop-row"><label>${label}</label><input id="${id}" value="${val}" autocomplete="off"><span style="font-weight:600; min-width:20px;">${unit}</span></div>`;
    group.insertAdjacentHTML('afterbegin',
      `<div class="prop-row"><label>${loc('Mode')}</label><select id="fgm">${opt('dc', 'DC')}${opt('sine', 'Sine')}${opt('square', 'Square')}${opt('tri', 'Triangle')}</select></div>` +
      row(loc(ac ? 'Amplitude' : 'Voltage'), 'fgl', plain(c.val), 'V') +
      (ac ? row(loc('Frequency'), 'fgf', +c.f.toPrecision(4), 'Hz') + row(loc('Offset'), 'fgo', c.ofs, 'V') : '') +
      `<div class="temp-note" style="margin:6px 0">${loc('Drag a knob on the instrument or use the mouse wheel over it. Press a mode button to change the waveform.')}</div>`);
    const set = (id, fn) => { const e = $(id); if (e) e.onchange = () => { snap(); fn(e.value); ui(); }; };
    set('#fgm', v => { c.wf = v; });
    set('#fgl', v => { const x = parseSigned(v); if (x >= 0 && x <= LVL_MAX) c.val = Math.round(x * 100) / 100; });
    set('#fgf', v => { const x = parseSigned(v); if (x >= F_MIN && x <= F_MAX) c.f = x; });
    set('#fgo', v => { const x = parseSigned(v); if (x >= -OFS_MAX && x <= OFS_MAX) c.ofs = Math.round(x * 10) / 10; });
  }
  const baseUi = ui;
  ui = function () { baseUi.apply(this, arguments); try { panel(); } catch (e) { /* keep the generic panel */ } };

  // Knob turned: keep the inspector fields in step without rebuilding the panel
  function sync(c) {
    const put = (id, v) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; };
    put('#fgl', plain(c.val));
    put('#fgf', +c.f.toPrecision(4));
    put('#fgo', c.ofs);
  }
  const setKnob = (c, id, t) => { knobPut[id](c, clamp(t, 0, 1)); sync(c); };

  addEventListener('pointerdown', e => {
    if (e.target !== cv || S.tool !== 'sel' || !S.real || e.button > 0) return;
    const [px, py] = wp(e);
    if (S.sw != null && typeof wireHandle === 'function' && wireHandle(px, py)) return; // a handle of the selected wire
    if (typeof near === 'function' && near(px, py)) return; // a pin: the editor starts a wire
    for (let i = S.comps.length - 1; i >= 0; i--) {
      const c = S.comps[i], box = BODY[c.t];
      if (!box) continue;
      const [lx, ly] = toLocal(c, px, py);
      if (lx < box[0] || lx > box[2] || ly < box[1] || ly > box[3]) continue;
      e.stopImmediatePropagation();
      e.preventDefault();
      const chg = c !== S.sel;
      S.sel = c;
      S.sw = null;
      if (chg && typeof scopeReset === 'function') scopeReset();
      const h = c.t === 'F' ? controlAt(c, lx, ly) : null;
      if (h && h.type === 'knob') {
        snap();
        norm(c);
        S.knob = { c, id: h.id, last: angleAt(KNOB[h.id], lx, ly), acc: 0, t0: knobT[h.id](c) };
      } else if (h && h.type === 'mode') {
        snap();
        c.wf = h.m;
      } else {
        S.drag = { c, o: [Math.round(px / G) - c.x, Math.round(py / G) - c.y] };
      }
      ui();
      return;
    }
  }, true);

  addEventListener('pointermove', e => {
    const k = S.knob;
    if (!k) return;
    const [px, py] = wp(e), [lx, ly] = toLocal(k.c, px, py), a = angleAt(KNOB[k.id], lx, ly);
    let da = a - k.last;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    k.last = a;
    k.acc += da;
    setKnob(k.c, k.id, k.t0 + k.acc / SWEEP);
  });
  const endKnob = () => { S.knob = null; };
  addEventListener('pointerup', endKnob);
  addEventListener('pointercancel', endKnob);

  let lastWheel = 0;
  addEventListener('wheel', e => {
    if (e.target !== cv || !S.real) return;
    const [px, py] = wp(e);
    for (let i = S.comps.length - 1; i >= 0; i--) {
      const c = S.comps[i];
      if (c.t !== 'F') continue;
      const [lx, ly] = toLocal(c, px, py), h = controlAt(c, lx, ly);
      if (!h || h.type !== 'knob') continue;
      e.preventDefault();
      e.stopImmediatePropagation();
      const now = performance.now();
      if (now - lastWheel > 800) snap();
      lastWheel = now;
      norm(c);
      const t = knobT[h.id](c);
      setKnob(c, h.id, t + (e.deltaY < 0 ? 1 : -1) * knobStep[h.id]);
      return;
    }
  }, { capture: true, passive: false });

  // app.js translated the page before these texts existed
  if (typeof applyI18n === 'function') applyI18n();

  return { wave, ops, norm, fmt4, fmtV, knobT, knobPut, knobStep, KNOB, MODES, controlAt, toLocal, BODY, LIMITS: { LVL_MAX, F_MIN, F_MAX, OFS_MAX } };
})();
