// GetSimulated: instruments. The function generator (component kind 'F'), modelled on a small bench generator with a dark
// body: a big screen with the settings of channel 1 and six tabs under it, a Wave key, a rotary knob with two arrow keys,
// a number keypad, a CH1 key, and a base with the output connectors (BNC) and a ground lug.
//
// How to use it: press Wave and choose a waveform tab (Sine, Square, Ramp, Pulse, Noise, DC). Choose Freq, Amp., Offset or the
// fourth setting (Phase for a sine, Duty for a square or pulse, Symm for a ramp) with its tab under the screen, or by tapping
// its row. Then either type a number on the keypad and finish with a unit tab (the tabs turn into the units while you type)
// or with a press on the knob (default unit), or turn the knob to change the value. The arrow keys choose the size of the
// step of the knob (a decade per press). Back throws away what was typed (and closes the Wave menu); Reset restores the
// settings; CH1 (or the switch on the screen) switches the signal on and off: off = the generator is an open circuit.
//
// The generator is registered here from outside core.js: the tables of core.js get an entry for 'F', and build(), step(),
// pwr() and whyOf() are wrapped so it behaves like a voltage source (the waveform is evaluated at every solver step; c.val
// is restored after the step, so labels and saves show the set value). Its output current is limited to 0.2 A like the
// output protection of a real generator, so a short circuit does not destroy it. The output is ideal (no 50 ohm output
// resistance). CH2, the sync connector and the power button of the picture are decoration.
//
// Component fields (saved with the circuit): wf = 'sine' | 'square' | 'ramp' | 'pulse' | 'noise' | 'dc'; val = PEAK
// amplitude in V (the screen shows 2 x val as Vpp); f = frequency in Hz, 0.1 to 10000; ofs = DC offset in V, -10 to 10
// (the output of the DC waveform); ph = phase in degrees; dty = duty cycle in % (square, pulse); sym = symmetry in % (ramp);
// out = 1 | 0 output on or off; gv = 2 marks the fields of this version (an older save, with the knob generator of v1.18 to
// v1.22, is converted when it is first used: its 'dc' level becomes the offset and 'tri' becomes 'ramp').
// The picture is a list of the drawing steps of pictures.js (FG.ops). Pins are at x = 0 (the ground lug) and x = 72 (the
// CH1 connector) like every two-pin part; the instrument stands above them (local y from -190 to -8) and reaches 142 px
// to the left of the first pin and 70 px to the right of the second.
const FG = (() => {
  if (typeof T === 'undefined' || typeof PIN === 'undefined' || typeof TC === 'undefined' || typeof IC === 'undefined' || typeof TH === 'undefined' ||
      typeof PICKER === 'undefined' || typeof S === 'undefined' || typeof step !== 'function' || typeof build !== 'function') return null;

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (v, d = 6) => Math.round(v * 10 ** d) / 10 ** d;
  const WFS = ['sine', 'square', 'ramp', 'pulse', 'noise', 'dc'];
  const WF_NAME = { sine: 'Sine', square: 'Square', ramp: 'Ramp', pulse: 'Pulse', noise: 'Noise', dc: 'DC' };
  const AMP_MAX = 30, OFS_MAX = 10, F_MIN = 0.1, F_MAX = 10000, I_MAX = 0.2; // AMP_MAX in Vpp

  if (typeof I18N !== 'undefined') {
    I18N.id = Object.assign(I18N.id || {}, {
      'Function generator': 'Generator fungsi',
      'Mode': 'Mode',
      'Waveform': 'Gelombang',
      'DC': 'DC',
      'Sine': 'Sinus',
      'Square': 'Kotak',
      'Ramp': 'Gigi gergaji',
      'Pulse': 'Pulsa',
      'Noise': 'Derau',
      'Amplitude (Vpp)': 'Amplitudo (Vpp)',
      'Offset': 'Offset DC',
      'Phase': 'Fase',
      'Duty cycle': 'Siklus kerja',
      'Symmetry': 'Simetri',
      'Output': 'Keluaran',
      'On': 'Hidup',
      'Off': 'Mati',
      'Press Wave and choose a waveform tab, choose Freq, Amp. or Offset with the tabs under the screen (or tap a row), then type a number on the keypad and press a unit tab, or turn the knob. The arrow keys change the step of the knob.': 'Tekan Wave dan pilih tab gelombang, pilih Freq, Amp., atau Offset dengan tab di bawah layar (atau ketuk barisnya), lalu ketik angka di keypad dan tekan tab satuan, atau putar knob. Tombol panah mengubah besar langkah knob.',
      '<b>Function generator:</b> a bench generator with a screen. Press Wave and choose a waveform; pick Freq, Amp. or Offset with the tabs under the screen or by tapping a row; type a number on the keypad and press a unit tab (or press the knob), or turn the knob. The arrow keys choose the step. CH1 switches the signal on and off, Back cancels a typed number, Reset restores the settings.': '<b>Generator fungsi:</b> generator meja dengan layar. Tekan Wave dan pilih gelombang; pilih Freq, Amp., atau Offset dengan tab di bawah layar atau dengan mengetuk barisnya; ketik angka di keypad lalu tekan tab satuan (atau tekan knob), atau putar knob. Tombol panah memilih besar langkah. CH1 menyalakan dan mematikan sinyal, Back membatalkan angka yang diketik, Reset mengembalikan pengaturan.'
    });
  }

  // ---------- registration in the tables of core.js and app.js ----------
  T.F = { n: loc('Function generator'), u: 'V', v: 2.5, p: [1, 2.5, 5, 10], f: 1000 };
  PIN.F = [[loc('Terminal −'), -1], [loc('Terminal +'), 1]];
  TC.F = '#f43f5e';
  IC.F = 'M3 5h18v14H3zM6 12q1.5-4 3 0t3 0t3 0M7 16h10';
  TH.F = { Pr: 25, Tmax: 100 }; // the output is limited to 0.2 A, so this is never reached
  PICKER.push(['F', 'Function generator', 'Power', 'function generator signal generator waveform sine square ramp triangle pulse noise dc keypad knob screen']);

  const norm = c => {
    if (c.gv !== 2) {
      // saved by v1.18 to v1.22: val was the level (dc) or the peak amplitude, 'tri' was the triangle wave
      if (c.wf === 'dc') { c.ofs = +c.val || 0; c.val = 2.5; }
      if (c.wf === 'tri') c.wf = 'ramp';
      c.gv = 2;
    }
    if (!WFS.includes(c.wf)) c.wf = 'sine';
    if (typeof c.ofs !== 'number' || !isFinite(c.ofs)) c.ofs = 0;
    if (typeof c.ph !== 'number' || !isFinite(c.ph)) c.ph = 0;
    if (typeof c.dty !== 'number' || !isFinite(c.dty)) c.dty = 50;
    if (typeof c.sym !== 'number' || !isFinite(c.sym)) c.sym = 50;
    if (!(c.f > 0)) c.f = 1000;
    if (!(c.val >= 0)) c.val = 2.5;
    c.out = c.out === 0 ? 0 : 1;
    return c;
  };

  // Shape of one period as a number from -1 to 1; th is the position in the period, 0 to 1
  function shape(c, th) {
    if (c.wf === 'sine') return Math.sin(TAU * th);
    if (c.wf === 'ramp') {
      // rises over the fraction s of the period and falls over the rest; at s = 50 % it is a triangle that starts at 0 V
      const s = clamp((c.sym ?? 50) / 100, 0, 1), q = (th + s / 2) % 1;
      return q < s ? (s > 0 ? -1 + 2 * q / s : 1) : (s < 1 ? 1 - 2 * (q - s) / (1 - s) : -1);
    }
    return th < clamp((c.dty ?? 50) / 100, 0, 1) ? 1 : -1; // square and pulse
  }

  // Output voltage at time t
  function wave(c, t) {
    if (c.wf === 'dc') return c.ofs;
    if (c.wf === 'noise') return c.ofs + c.val * (Math.random() * 2 - 1);
    let th = c.f * t + (c.ph || 0) / 360;
    th -= Math.floor(th);
    return c.ofs + c.val * shape(c, th);
  }

  // ---------- behaviour in the solver ----------
  const RUN = new WeakMap(); // factor k of the current limit, per generator (not saved)
  const run = c => {
    let r = RUN.get(c);
    if (!r) { r = { k: 1 }; RUN.set(c, r); }
    return r;
  };

  const baseBuild = build;
  build = function (keep) {
    baseBuild(keep);
    if (!keep) for (const c of S.comps) if (c.t === 'F') RUN.delete(c);
    if (typeof net === 'undefined' || !net) return;
    // A generator whose output is off is an open circuit: it is left out of the netlist
    for (const c of S.comps) if (c.t === 'F' && norm(c).out === 0) { c.v = 0; c.i = 0; }
    net.els = net.els.filter(e => !(e.c.t === 'F' && e.c.out === 0));
    // core.js numbers the extra unknowns of its own sources (V, A); the generator needs one as well
    for (const e of net.els) if (e.c.t === 'F' && e.k == null) e.k = net.N++;
  };

  const baseStep = step;
  step = function () {
    const saved = [];
    for (const c of S.comps) {
      if (c.t !== 'F' || c.dead || norm(c).out === 0) continue;
      const r = run(c);
      saved.push(c, c.val, r);
      c.val = wave(c, S.t + S.dt) * r.k; // c.val is the whole output voltage during the step
    }
    try { baseStep(); } finally { for (let i = 0; i < saved.length; i += 3) saved[i].val = saved[i + 1]; }
    for (let i = 0; i < saved.length; i += 3) {
      const c = saved[i], r = saved[i + 2], ai = Math.abs(c.i || 0);
      if (ai > I_MAX) r.k = Math.max(1e-6, r.k * (1 + 0.8 * (I_MAX / ai - 1)));
      else if (r.k < 1) r.k = Math.min(1, r.k * 1.02 + 1e-6);
    }
  };

  const basePwr = pwr;
  pwr = c => (c.t === 'F' ? c.i * c.i : basePwr(c));
  const baseWhy = whyOf;
  whyOf = (c, P) => (c.t === 'F' ? loc('current {i} is too high (short circuit?)', { i: fmt(Math.abs(c.i), 'A') }) : baseWhy(c, P));

  // ---------- the settings shown on the screen ----------
  // Each setting has a label, its units (the tabs while a number is typed), a default unit, the range of the decade of the
  // knob step, and functions to read, write and print it
  const fx = (v, d) => (+v).toFixed(d);
  const PAR = {
    freq: {
      label: 'Freq', units: [['MHz', 1e6], ['kHz', 1e3], ['Hz', 1], ['mHz', 1e-3]], def: 2, dec: [-1, 4],
      get: c => c.f, put: (c, x) => { c.f = rnd(clamp(x, F_MIN, F_MAX)); },
      text: c => (c.f >= 1000 ? fx(c.f / 1000, 4) + ' kHz' : fx(c.f, 3) + ' Hz')
    },
    ampl: {
      label: 'Amp.', units: [['Vpp', 1], ['mVpp', 1e-3]], def: 0, dec: [-3, 1],
      get: c => 2 * c.val, put: (c, x) => { c.val = rnd(clamp(x, 0, AMP_MAX) / 2); },
      text: c => fx(2 * c.val, 3) + ' Vpp'
    },
    offs: {
      label: 'Offset', units: [['Vdc', 1], ['mVdc', 1e-3]], def: 0, dec: [-3, 1],
      get: c => c.ofs, put: (c, x) => { c.ofs = rnd(clamp(x, -OFS_MAX, OFS_MAX)); },
      text: c => fx(c.ofs, 3) + ' Vdc'
    },
    ph: {
      label: 'Phase', units: [['°', 1]], def: 0, dec: [-1, 2],
      get: c => c.ph, put: (c, x) => { c.ph = rnd(((x % 360) + 360) % 360); },
      text: c => fx(c.ph, 1) + ' °'
    },
    dty: {
      label: 'Duty', units: [['%', 1]], def: 0, dec: [-1, 1],
      get: c => c.dty, put: (c, x) => { c.dty = rnd(clamp(x, 0, 100)); },
      text: c => fx(c.dty, 1) + ' %'
    },
    sym: {
      label: 'Symm', units: [['%', 1]], def: 0, dec: [-1, 1],
      get: c => c.sym, put: (c, x) => { c.sym = rnd(clamp(x, 0, 100)); },
      text: c => fx(c.sym, 1) + ' %'
    }
  };
  // The four rows of the screen; the fourth depends on the waveform
  const rows = c => ['freq', 'ampl', 'offs', c.wf === 'square' || c.wf === 'pulse' ? 'dty' : c.wf === 'ramp' ? 'sym' : 'ph'];
  // Does the waveform have this setting? (A DC output has only the offset, noise only amplitude and offset.)
  const avail = (c, i) => {
    const k = rows(c)[i];
    if (c.wf === 'dc') return k === 'offs';
    if (c.wf === 'noise') return k === 'ampl' || k === 'offs';
    if (k === 'ph') return c.wf === 'sine';
    return true;
  };
  const firstAvail = c => [0, 1, 2, 3].find(i => avail(c, i)) ?? 0;

  // State of the keypad and the screen of one generator (not saved): selected row, typed digits, the Wave menu ('wave' or
  // ''), step of the knob per setting (power of ten, in the unit of the setting), angle of the knob for the picture
  const UI = new WeakMap();
  const uiOf = c => {
    let u = UI.get(c);
    if (!u) { u = { sel: 0, buf: '', menu: '', dec: { freq: 2, ampl: -1, offs: -1, ph: 0, dty: 0, sym: 0 }, ang: 0 }; UI.set(c, u); }
    return u;
  };

  // The typed number is written to the selected setting, in unit number ix of that setting
  function commit(c, u, ix) {
    const p = PAR[rows(c)[u.sel]], unit = p.units[ix], x = parseFloat(u.buf);
    u.buf = '';
    if (!unit || !isFinite(x) || !avail(c, u.sel)) return false;
    p.put(c, x * unit[1]);
    return true;
  }

  function reset(c) {
    c.val = 2.5; c.f = 1000; c.ofs = 0; c.ph = 0; c.dty = 50; c.sym = 50;
  }

  function setWave(c, u, m) {
    c.wf = m;
    u.buf = '';
    u.menu = '';
    if (!avail(c, u.sel)) u.sel = firstAvail(c);
  }

  // A key was pressed (h as returned by controlAt). Returns true when the netlist has to be rebuilt (CH1).
  function act(c, h) {
    norm(c);
    const u = uiOf(c), key = rows(c)[u.sel], p = PAR[key];
    let rebuild = false;
    if (h.type === 'key') {
      u.menu = '';
      if (!avail(c, u.sel)) return false;
      if (h.k === 'pm') u.buf = u.buf[0] === '-' ? u.buf.slice(1) : '-' + u.buf;
      else if (h.k === '.') { if (!u.buf.includes('.') && u.buf.length < 9) u.buf += (u.buf === '' || u.buf === '-') ? '0.' : '.'; }
      else if (u.buf.replace('-', '').length < 8) u.buf += h.k;
    } else if (h.type === 'esc') {
      u.buf = '';
      u.menu = '';
    } else if (h.type === 'sk') {
      if (u.buf !== '') commit(c, u, h.i);
      else if (u.menu === 'wave') { if (WFS[h.i]) setWave(c, u, WFS[h.i]); }
      else if (h.i < 4 && avail(c, h.i)) u.sel = h.i;
    } else if (h.type === 'row') {
      if (avail(c, h.i)) { u.sel = h.i; u.buf = ''; u.menu = ''; }
    } else if (h.type === 'knobclick') {
      if (u.buf !== '') commit(c, u, p.def);
    } else if (h.type === 'wavekey') {
      u.buf = '';
      u.menu = u.menu === 'wave' ? '' : 'wave';
    } else if (h.type === 'wf') {
      setWave(c, u, h.m);
    } else if (h.type === 'reset') {
      reset(c);
      u.buf = '';
    } else if (h.type === 'out') {
      c.out = c.out === 0 ? 1 : 0;
      rebuild = true;
    } else if (h.type === 'arrow') {
      // left = a larger step (a more significant digit), right = a smaller one
      u.dec[key] = clamp(u.dec[key] - h.d, p.dec[0], p.dec[1]);
    }
    return rebuild;
  }

  // The knob turned by n clicks: the selected setting changes by n steps
  function turn(c, n) {
    norm(c);
    const u = uiOf(c);
    if (u.buf !== '' || !avail(c, u.sel)) return false;
    const key = rows(c)[u.sel], p = PAR[key];
    p.put(c, rnd(p.get(c) + n * 10 ** u.dec[key]));
    u.ang += n * 18;
    return true;
  }

  // ---------- layout (local pixels) ----------
  // Every pressable key: the six tabs under the screen, the rows of the screen, the switch on the screen, Back, Wave, Reset,
  // the arrows, the keypad and CH1
  const ROWY = i => -150 + 14 * i; // centre of row i of the screen
  const KEYS = [];
  for (let i = 0; i < 6; i++) KEYS.push({ type: 'sk', i, x: -130 + 26 * i, y: -92, w: 24, h: 11 });
  for (let i = 0; i < 4; i++) KEYS.push({ type: 'row', i, x: -130, y: ROWY(i) - 6, w: 80, h: 12 });
  KEYS.push({ type: 'out', sw: true, x: -108, y: -177, w: 24, h: 10 });
  KEYS.push({ type: 'esc', x: 42, y: -182, w: 24, h: 10 });
  KEYS.push({ type: 'wavekey', x: 42, y: -168, w: 24, h: 10 });
  KEYS.push({ type: 'reset', x: 42, y: -154, w: 24, h: 10 });
  KEYS.push({ type: 'arrow', d: -1, x: 84, y: -140, w: 16, h: 9 });
  KEYS.push({ type: 'arrow', d: 1, x: 106, y: -140, w: 16, h: 9 });
  [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['0', '.', 'pm']].forEach((row, r) => row.forEach((k, q) => KEYS.push({ type: 'key', k, x: 42 + 17 * q, y: -118 + 13 * r, w: 14, h: 11 })));
  KEYS.push({ type: 'out', x: 98, y: -118, w: 24, h: 12 });
  const KNOBC = { x: 104, y: -166, r: 16 };
  const BODY = { F: [-142, -190, 142, -6], D: [14, -72, 58, -2], C: [14, -72, 58, -2] };

  function controlAt(c, lx, ly) {
    if (Math.hypot(lx - KNOBC.x, ly - KNOBC.y) <= KNOBC.r + 2) return { type: 'knob' };
    for (const k of KEYS) if (lx >= k.x && lx <= k.x + k.w && ly >= k.y && ly <= k.y + k.h) return Object.assign({}, k);
    return null;
  }

  // ---------- the picture ----------
  const lin = (x1, y1, x2, y2, stops) => ({ grad: [x1, y1, x2, y2], stops });
  const rad = (x, y, r, stops) => ({ radial: [x, y, r], stops });
  const vert = (y0, y1, stops) => lin(0, y0, 0, y1, stops);
  const METAL = [[0, '#8c95a6'], [0.35, '#eef1f6'], [0.6, '#c3cad7'], [1, '#7a8394']];
  const DARK = [[0, '#3b414d'], [1, '#1a1d24']];
  const B = (x, y, w, h, r, fill, more) => Object.assign({ op: 'box', x, y, w, h, r, fill }, more);
  const C = (x, y, r, fill, more) => Object.assign({ op: 'circle', x, y, r, fill }, more);
  const TX = (x, y, size, fill, text) => ({ op: 'text', x, y, size, fill, text });
  const LN = (x1, y1, x2, y2, color, width) => ({ op: 'line', x1, y1, x2, y2, stroke: { color, width } });
  const PG = (points, fill, stroke) => ({ op: 'polygon', points, fill, stroke });
  const PL = (points, color, width) => ({ op: 'polyline', points, stroke: { color, width } });
  const arc = (x, y, r, a0, a1) => {
    const pts = [], n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 8));
    for (let i = 0; i <= n; i++) { const q = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push([x + Math.sin(q) * r, y - Math.cos(q) * r]); }
    return pts;
  };

  // A dark key; blue = a function key with a blue edge, lit = switched on
  function key(o, k, label, size, how) {
    const blue = how && how.blue, lit = how && how.lit;
    o.push(
      B(k.x, k.y, k.w, k.h, 2.5, vert(k.y, k.y + k.h, lit ? [[0, '#2f6df0'], [1, '#1d3f9e']] : DARK), { stroke: { color: blue ? '#3b82f6' : 'rgba(255,255,255,.16)', width: blue ? 1 : 0.7 } }),
      B(k.x + 1.2, k.y + 0.8, k.w - 2.4, 1.4, 0.7, 'rgba(255,255,255,.18)')
    );
    if (label) o.push(TX(k.x + k.w / 2, k.y + k.h / 2 + 0.4, size || 5, '#e5e7eb', label));
  }

  // A picture of the wave on the screen: two periods, at unit amplitude
  function preview(o, c) {
    const x0 = -45, y0 = -129, w = 36, h = 20, n = 56, pts = [];
    for (let i = 0; i <= n; i++) {
      let v = 0;
      if (c.wf === 'noise') { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; v = (s - Math.floor(s)) * 2 - 1; }
      else if (c.wf !== 'dc') v = shape(c, (i / n * 2) % 1);
      pts.push([x0 + w * i / n, y0 - v * h]);
    }
    o.push(LN(x0, y0, x0 + w, y0, 'rgba(255,255,255,.16)', 0.5), PL(pts, '#facc15', 1));
  }

  // One of the six tabs under the screen: the settings, the units while a number is typed, or the waveforms in the Wave menu
  function tab(o, c, u, k) {
    const typing = u.buf !== '';
    let label = '', on = false, ok = true;
    if (typing) { const un = PAR[rows(c)[u.sel]].units[k.i]; label = un ? un[0] : ''; }
    else if (u.menu === 'wave') { label = WF_NAME[WFS[k.i]] || ''; on = c.wf === WFS[k.i]; }
    else if (k.i < 4) { label = PAR[rows(c)[k.i]].label; ok = avail(c, k.i); on = u.sel === k.i && ok; }
    o.push(
      B(k.x, k.y, k.w, k.h, 2, vert(k.y, k.y + k.h, [[0, '#2b3445'], [1, '#141a25']]), { stroke: { color: 'rgba(148,163,184,.35)', width: 0.6 } }),
      B(k.x + 3, k.y + k.h - 2.4, k.w - 6, 1.4, 0.7, on ? '#facc15' : '#3b4252')
    );
    if (label) o.push(TX(k.x + k.w / 2, k.y + 4.6, 4.4, ok ? (on ? '#fde047' : '#e5e7eb') : '#4b5563', loc(label)));
  }

  function screen(o, c, u) {
    const typing = u.buf !== '';
    o.push(
      B(-132, -182, 162, 116, 4, vert(-182, -66, [[0, '#0b111c'], [1, '#05080f']])),
      // top line: the channel tab, the output switch and the load
      B(-130, -180, 34, 11, [3, 3, 0, 0], '#1a2130', { stroke: { color: '#facc15', width: 0.8 } }), TX(-113, -174.5, 5.5, '#fde047', 'CH1'),
      B(-108, -177, 24, 10, 5, c.out === 0 ? '#374151' : '#2563eb'), C(c.out === 0 ? -102 : -90, -172, 3.6, '#f8fafc'),
      B(-76, -178, 42, 11, 2, '#1a2130', { stroke: { color: 'rgba(148,163,184,.4)', width: 0.6 } }), TX(-55, -172.5, 4.4, '#cbd5e1', 'Limit HighZ'),
      // channel 2 (decoration)
      B(-2, -180, 32, 78, 2, '#0d1320', { stroke: { color: 'rgba(148,163,184,.25)', width: 0.6 } }), TX(14, -174.5, 5, '#64748b', 'CH2')
    );
    for (let i = 0; i < 4; i++) o.push(B(2, ROWY(i) - 4, 24, 8, 1.5, '#141b29'));
    rows(c).forEach((key_, i) => {
      const p = PAR[key_], y = ROWY(i), ok = avail(c, i), sel = u.sel === i;
      o.push(
        B(-130, y - 5.5, 26, 11, 2, ok ? '#cfd4dc' : '#2a303b'),
        TX(-117, y + 0.2, 4.6, ok ? '#111827' : '#6b7280', loc(p.label)),
        B(-102, y - 5.5, 52, 11, 2, '#070a11', { stroke: { color: sel && ok ? (typing ? '#fb923c' : '#facc15') : 'rgba(148,163,184,.3)', width: sel && ok ? 1 : 0.6 } }),
        TX(-76, y + 0.2, 5.2, ok ? '#ffffff' : '#4b5563', !ok ? '---' : sel && typing ? u.buf + '_' : p.text(c))
      );
    });
    o.push(B(-47, -156, 40, 54, 2, '#05070c', { stroke: { color: 'rgba(148,163,184,.25)', width: 0.6 } }));
    preview(o, c);
    const key2 = rows(c)[u.sel], p2 = PAR[key2];
    o.push(
      TX(-90, -74.5, 3.8, '#94a3b8', typing ? 'ENTER: unit tab' : u.menu === 'wave' ? 'WAVE' : avail(c, u.sel) ? 'STEP ' + (10 ** u.dec[key2]) + ' ' + p2.units[p2.def][0] : ''),
      TX(-14, -74.5, 3.8, '#64748b', 'GETSIM FG-1062')
    );
  }

  // A BNC connector: a ring in the colour of the channel, a metal shell, the dark insulator and the centre pin
  function bnc(o, x, y, ring, r) {
    o.push(
      C(x, y, r + 4, undefined, { stroke: { color: ring, width: 2.2 } }),
      C(x, y, r, vert(y - r, y + r, METAL), { stroke: { color: 'rgba(0,0,0,.5)', width: 0.8 } }),
      C(x, y, r * 0.62, '#0d0e12'),
      C(x, y, r * 0.26, vert(y - 3, y + 3, METAL))
    );
  }

  // The list of drawing steps of one generator, in its local frame (pins at x = 0 and x = 72)
  function ops(c) {
    norm(c);
    const u = uiOf(c), o = [];
    o.push(
      B(-140, -190, 280, 132, 12, vert(-190, -58, [[0, '#2c313a'], [0.1, '#1a1d23'], [1, '#0e1014']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 1 } }),
      B(-142, -56, 284, 48, 10, vert(-56, -8, [[0, '#222630'], [1, '#0c0e12']]), { stroke: { color: 'rgba(255,255,255,.1)', width: 0.8 } }),
      B(-134, -184, 166, 120, 6, '#04050a', { stroke: { color: 'rgba(255,255,255,.08)', width: 0.8 } })
    );
    screen(o, c, u);
    for (const k of KEYS) {
      if (k.type === 'sk') tab(o, c, u, k);
      else if (k.type === 'row' || k.sw) continue; // drawn with the screen
      else if (k.type === 'key') key(o, k, k.k === 'pm' ? '+/-' : k.k, k.k === 'pm' ? 4.4 : 6);
      else if (k.type === 'esc') key(o, k, 'Back', 4.4, { blue: true });
      else if (k.type === 'wavekey') key(o, k, 'Wave', 4.4, { blue: true, lit: u.menu === 'wave' });
      else if (k.type === 'reset') key(o, k, 'Reset', 4.4, { blue: true });
      else if (k.type === 'out') key(o, k, 'CH1', 5, { blue: true, lit: c.out !== 0 });
      else if (k.type === 'arrow') {
        key(o, k, '', 5, { blue: true });
        const cx0 = k.x + k.w / 2, cy0 = k.y + k.h / 2;
        o.push(PG(k.d < 0 ? [[cx0 + 2.5, cy0 - 3], [cx0 - 2.5, cy0], [cx0 + 2.5, cy0 + 3]] : [[cx0 - 2.5, cy0 - 3], [cx0 + 2.5, cy0], [cx0 - 2.5, cy0 + 3]], '#e5e7eb'));
      }
    }
    // CH2 key (decoration), the brand
    key(o, { x: 98, y: -102, w: 24, h: 12 }, 'CH2', 5, { blue: true });
    o.push(TX(54, -134, 6.5, '#e5e7eb', 'GETSIM'), TX(54, -125.5, 4.2, '#94a3b8', 'FG-1062'));
    // The rotary knob: the grooves turn with the value
    const a0 = u.ang * Math.PI / 180;
    o.push(
      C(KNOBC.x, KNOBC.y, KNOBC.r + 1.6, '#06070a', { stroke: { color: 'rgba(255,255,255,.2)', width: 0.8 } }),
      C(KNOBC.x, KNOBC.y, KNOBC.r, rad(KNOBC.x - 4, KNOBC.y - 6, KNOBC.r * 1.6, [[0, '#5a606c'], [0.5, '#2a2d34'], [1, '#101216']]))
    );
    for (let i = 0; i < 30; i++) {
      const q = a0 + i * Math.PI / 15;
      o.push(LN(KNOBC.x + Math.sin(q) * (KNOBC.r - 3), KNOBC.y - Math.cos(q) * (KNOBC.r - 3), KNOBC.x + Math.sin(q) * (KNOBC.r - 0.4), KNOBC.y - Math.cos(q) * (KNOBC.r - 0.4), 'rgba(255,255,255,.2)', 0.8));
    }
    o.push(C(KNOBC.x, KNOBC.y, KNOBC.r * 0.55, rad(KNOBC.x - 2, KNOBC.y - 3, KNOBC.r, [[0, '#3c414c'], [1, '#14161b']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 0.6 } }), C(KNOBC.x + Math.sin(a0) * KNOBC.r * 0.36, KNOBC.y - Math.cos(a0) * KNOBC.r * 0.36, 1.3, '#e5e7eb'));
    // The base: the power button (decoration), the sync connector (decoration), the ground lug, and the CH1 and CH2 connectors
    o.push(
      B(-124, -43, 24, 26, 5, vert(-43, -17, [[0, '#2a2f3a'], [1, '#13151a']]), { stroke: { color: '#3b82f6', width: 1.4 } }),
      PL(arc(-112, -29.5, 5, 40, 320), '#e5e7eb', 1.2), LN(-112, -35, -112, -29.5, '#e5e7eb', 1.2),
      LN(0, -21, 0, 0, 'rgba(0,0,0,.4)', 4.4), LN(0, -21, 0, 0, '#9aa3b2', 3.2),
      LN(72, -16, 72, 0, 'rgba(0,0,0,.4)', 4.4), LN(72, -16, 72, 0, '#9aa3b2', 3.2),
      C(0, -28, 6.8, vert(-35, -21, METAL), { stroke: { color: 'rgba(0,0,0,.45)', width: 0.8 } }), C(0, -28, 4.4, '#4b5563'), C(0, -28, 2, '#0b0c0f'),
      TX(0, -47, 4.6, '#cbd5e1', 'GND')
    );
    bnc(o, 36, -29, 'rgba(148,163,184,.5)', 7.5);
    bnc(o, 72, -29, '#facc15', 10);
    bnc(o, 108, -29, '#3b82f6', 10);
    o.push(TX(36, -47, 4, '#94a3b8', 'SYNC'), TX(72, -47, 4.6, '#cbd5e1', 'CH1'), TX(108, -47, 4.6, '#cbd5e1', 'CH2'));
    if (c.dead) o.push(B(-140, -190, 280, 132, 12, 'rgba(10,10,10,.7)'), TX(-4, -124, 16, '#f97316', 'FAILED'));
    return o;
  }

  // Schematic view: the waveform inside the circle (called by app.js while it builds the symbol path)
  function fgSymbol(c, m) {
    norm(c);
    if (c.wf === 'dc') { cx.moveTo(m - 6, -3); cx.lineTo(m + 6, -3); cx.moveTo(m - 6, 3); cx.lineTo(m + 6, 3); return; }
    if (c.wf === 'square') { cx.moveTo(m - 8, 4); cx.lineTo(m - 8, -4); cx.lineTo(m, -4); cx.lineTo(m, 4); cx.lineTo(m + 8, 4); return; }
    if (c.wf === 'pulse') { cx.moveTo(m - 8, 4); cx.lineTo(m - 4, 4); cx.lineTo(m - 4, -4); cx.lineTo(m, -4); cx.lineTo(m, 4); cx.lineTo(m + 8, 4); return; }
    if (c.wf === 'ramp') { cx.moveTo(m - 8, 0); cx.lineTo(m - 4, -5); cx.lineTo(m + 4, 5); cx.lineTo(m + 8, 0); return; }
    if (c.wf === 'noise') {
      cx.moveTo(m - 8, 1);
      for (const [dx, dy] of [[-6, -4], [-4, 3], [-2, -2], [0, 4], [2, -3], [4, 2], [6, -4], [8, 0]]) cx.lineTo(m + dx, dy);
      return;
    }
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
  const angleAt = (lx, ly) => Math.atan2(lx - KNOBC.x, -(ly - KNOBC.y)) * 180 / Math.PI;

  const parseSigned = s => {
    s = String(s).trim();
    return s[0] === '-' ? -parse(s.slice(1)) : parse(s);
  };
  const plain = v => String(+(+v).toFixed(3)); // 12.5, 0.5, 30: for the input fields of the inspector

  // The inspector: the preset rows of the generic source panel are replaced by the settings of the generator
  function panel() {
    const c = S.sel;
    if (!c || c.t !== 'F') return;
    norm(c);
    const sv = $('#sv'), group = sv && sv.closest('.prop-group');
    if (!group) return;
    for (const id of ['#sv', '#iv']) { const e = $(id); if (e && e.closest('.prop-row')) e.closest('.prop-row').remove(); }
    const opt = (v, n) => `<option value="${v}"${c.wf === v ? ' selected' : ''}>${loc(n)}</option>`;
    const row = (label, id, val, unit) => `<div class="prop-row"><label>${label}</label><input id="${id}" value="${val}" autocomplete="off"><span style="font-weight:600; min-width:20px;">${unit}</span></div>`;
    const fourth = rows(c)[3], has = k => avail(c, 3) && fourth === k;
    group.insertAdjacentHTML('afterbegin',
      `<div class="prop-row"><label>${loc('Waveform')}</label><select id="fgm">${opt('sine', 'Sine')}${opt('square', 'Square')}${opt('ramp', 'Ramp')}${opt('pulse', 'Pulse')}${opt('noise', 'Noise')}${opt('dc', 'DC')}</select></div>` +
      (c.wf === 'dc' ? '' : row(loc('Amplitude (Vpp)'), 'fga', plain(2 * c.val), 'Vpp')) +
      (c.wf === 'dc' || c.wf === 'noise' ? '' : row(loc('Frequency'), 'fgf', +c.f.toPrecision(5), 'Hz')) +
      row(loc('Offset'), 'fgo', plain(c.ofs), 'V') +
      (has('ph') ? row(loc('Phase'), 'fgx', plain(c.ph), '°') : '') +
      (has('dty') ? row(loc('Duty cycle'), 'fgx', plain(c.dty), '%') : '') +
      (has('sym') ? row(loc('Symmetry'), 'fgx', plain(c.sym), '%') : '') +
      `<div class="prop-row"><label>${loc('Output')}</label><select id="fgout"><option value="1"${c.out === 0 ? '' : ' selected'}>${loc('On')}</option><option value="0"${c.out === 0 ? ' selected' : ''}>${loc('Off')}</option></select></div>` +
      `<div class="temp-note" style="margin:6px 0">${loc('Press Wave and choose a waveform tab, choose Freq, Amp. or Offset with the tabs under the screen (or tap a row), then type a number on the keypad and press a unit tab, or turn the knob. The arrow keys change the step of the knob.')}</div>`);
    const set = (id, fn, rebuild) => { const e = $(id); if (e) e.onchange = () => { snap(); fn(e.value); if (rebuild) build(true); ui(); }; };
    set('#fgm', v => { c.wf = v; const u = uiOf(c); u.buf = ''; u.menu = ''; if (!avail(c, u.sel)) u.sel = firstAvail(c); });
    set('#fga', v => { const x = parseSigned(v); if (x >= 0) PAR.ampl.put(c, x); });
    set('#fgf', v => { const x = parseSigned(v); if (x > 0) PAR.freq.put(c, x); });
    set('#fgo', v => { const x = parseSigned(v); if (isFinite(x)) PAR.offs.put(c, x); });
    set('#fgx', v => { const x = parseSigned(v); if (isFinite(x)) PAR[fourth].put(c, x); });
    set('#fgout', v => { c.out = +v ? 1 : 0; run(c).k = 1; }, true);
  }
  const baseUi = ui;
  ui = function () { baseUi.apply(this, arguments); try { panel(); } catch (e) { /* keep the generic panel */ } };

  // A setting changed on the instrument: keep the inspector fields in step without rebuilding the panel
  function sync(c) {
    const put = (id, v) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; };
    put('#fga', plain(2 * c.val));
    put('#fgf', +c.f.toPrecision(5));
    put('#fgo', plain(c.ofs));
  }

  // A key of the instrument was pressed
  function press(c, h) {
    const u = uiOf(norm(c));
    const keeps = h.type === 'wf' || h.type === 'out' || h.type === 'reset' || (h.type === 'sk' && (u.buf !== '' || u.menu === 'wave')) || (h.type === 'knobclick' && u.buf !== '');
    if (keeps) snap();
    if (act(c, h)) build(true);
    sync(c);
  }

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
        norm(c);
        S.gknob = { c, last: angleAt(lx, ly), acc: 0, moved: 0, t0: performance.now(), snapped: false };
      } else if (h) {
        press(c, h);
      } else {
        S.drag = { c, o: [Math.round(px / G) - c.x, Math.round(py / G) - c.y] };
      }
      ui();
      return;
    }
  }, true);

  // Dragging around the knob turns it: one click of the knob for every 18 degrees
  addEventListener('pointermove', e => {
    const k = S.gknob;
    if (!k) return;
    const [px, py] = wp(e), [lx, ly] = toLocal(k.c, px, py), a = angleAt(lx, ly);
    let da = a - k.last;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    k.last = a;
    k.acc += da;
    k.moved += Math.abs(da);
    const n = Math.trunc(k.acc / 18);
    if (!n) return;
    k.acc -= n * 18;
    if (!k.snapped) { snap(); k.snapped = true; }
    if (turn(k.c, n)) sync(k.c);
  });
  // A short press on the knob without turning it is a click: it enters the typed number in the default unit
  const endKnob = () => {
    const k = S.gknob;
    S.gknob = null;
    if (k && k.moved < 6 && performance.now() - k.t0 < 600) { press(k.c, { type: 'knobclick' }); ui(); }
  };
  addEventListener('pointerup', endKnob);
  addEventListener('pointercancel', () => { S.gknob = null; });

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
      if (turn(c, e.deltaY < 0 ? 1 : -1)) sync(c);
      return;
    }
  }, { capture: true, passive: false });

  // app.js translated the page before these texts existed
  if (typeof applyI18n === 'function') applyI18n();

  return { wave, shape, ops, norm, act, turn, uiOf, rows, avail, PAR, KEYS, KNOBC, controlAt, toLocal, BODY, WFS, LIMITS: { AMP_MAX, OFS_MAX, F_MIN, F_MAX, I_MAX } };
})();
