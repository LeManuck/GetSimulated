// GetSimulated: instruments. The function generator (component kind 'F'), modelled on a bench function/arbitrary waveform
// generator with a colour screen: a screen with the settings of the signal, five soft keys next to it, waveform keys
// (Sine, Square, Ramp, Pulse, Noise, DC), a number keypad, a rotary knob with two arrow keys, an Output key and the output
// connector (BNC) with a ground post.
//
// How to use it: pick a waveform key; press a soft key to choose Freq, Ampl, Offset or the fourth setting (Phase for a sine,
// Duty for a square or pulse, Symm for a ramp); then either type a number on the keypad and finish with a unit soft key
// (the soft keys turn into the units while you type) or with a press on the knob (default unit), or turn the knob to change
// the value. The arrow keys choose the size of the step of the knob (a decade per press). BACK throws away what was typed.
// Output switches the signal on and off (off = the generator is an open circuit). The fifth soft key resets the settings.
//
// The generator is registered here from outside core.js: the tables of core.js get an entry for 'F', and build(), step(),
// pwr() and whyOf() are wrapped so it behaves like a voltage source (the waveform is evaluated at every solver step; c.val
// is restored after the step, so labels and saves show the set value). Its output current is limited to 0.2 A like the
// output protection of a real generator, so a short circuit does not destroy it. The output is ideal (no 50 ohm output
// resistance).
//
// Component fields (saved with the circuit): wf = 'sine' | 'square' | 'ramp' | 'pulse' | 'noise' | 'dc'; val = PEAK
// amplitude in V (the screen shows 2 x val as Vpp); f = frequency in Hz, 0.1 to 10000; ofs = DC offset in V, -10 to 10
// (the output of the DC waveform); ph = phase in degrees; dty = duty cycle in % (square, pulse); sym = symmetry in % (ramp);
// out = 1 | 0 output on or off; gv = 2 marks the fields of this version (an older save, with the knob generator of v1.18 to
// v1.22, is converted when it is first used: its 'dc' level becomes the offset and 'tri' becomes 'ramp').
// The picture is a list of the drawing steps of pictures.js (FG.ops). Pins are at x = 0 (the ground post) and x = 72 (the
// output connector) like every two-pin part; the instrument stands above them (local y from -136 to -8) and reaches 206 px
// to the left of the first pin.
const FG = (() => {
  if (typeof T === 'undefined' || typeof PIN === 'undefined' || typeof TC === 'undefined' || typeof IC === 'undefined' || typeof TH === 'undefined' ||
      typeof PICKER === 'undefined' || typeof S === 'undefined' || typeof step !== 'function' || typeof build !== 'function') return null;

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (v, d = 6) => Math.round(v * 10 ** d) / 10 ** d;
  const WFS = ['sine', 'square', 'ramp', 'pulse', 'noise', 'dc'];
  const WF_KEY = { sine: 'SIN', square: 'SQR', ramp: 'RMP', pulse: 'PLS', noise: 'NSE', dc: 'DC' };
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
      'Pick a waveform key, choose Freq, Ampl or Offset with the blue keys next to the screen, then type a number on the keypad and press a unit key, or turn the knob. The arrow keys change the step of the knob.': 'Pilih tombol gelombang, pilih Freq, Ampl, atau Offset dengan tombol biru di samping layar, lalu ketik angka di keypad dan tekan tombol satuan, atau putar knob. Tombol panah mengubah besar langkah knob.',
      '<b>Function generator:</b> a bench generator with a screen. Choose Sine, Square, Ramp, Pulse, Noise or DC; pick Freq, Ampl or Offset with the blue keys next to the screen; type a number on the keypad and press a unit key (or press the knob), or turn the knob. The arrow keys choose the step. Output switches the signal on and off.': '<b>Generator fungsi:</b> generator meja dengan layar. Pilih Sine, Square, Ramp, Pulse, Noise, atau DC; pilih Freq, Ampl, atau Offset dengan tombol biru di samping layar; ketik angka di keypad lalu tekan tombol satuan (atau tekan knob), atau putar knob. Tombol panah memilih besar langkah. Output menyalakan dan mematikan sinyal.'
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
      c.val = wave(c, S.t + S.dt) * r.k;
      // wave() adds the offset and the amplitude; c.val is the whole output now, so it is not scaled twice below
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
  // Each setting has a label, its units (the soft keys while a number is typed), a default unit, the range of the decade
  // of the knob step, and functions to read, write and print it
  const fx = (v, d) => (+v).toFixed(d);
  const PAR = {
    freq: {
      label: 'Freq', units: [['MHz', 1e6], ['kHz', 1e3], ['Hz', 1], ['mHz', 1e-3]], def: 2, dec: [-1, 4],
      get: c => c.f, put: (c, x) => { c.f = rnd(clamp(x, F_MIN, F_MAX)); },
      text: c => (c.f >= 1000 ? fx(c.f / 1000, 4) + ' kHz' : fx(c.f, 3) + ' Hz')
    },
    ampl: {
      label: 'Ampl', units: [['Vpp', 1], ['mVpp', 1e-3]], def: 0, dec: [-3, 1],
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

  // State of the keypad and the screen of one generator (not saved): selected row, typed digits, step of the knob per
  // setting (power of ten, in the unit of the setting), angle of the knob for the picture
  const UI = new WeakMap();
  const uiOf = c => {
    let u = UI.get(c);
    if (!u) { u = { sel: 0, buf: '', dec: { freq: 2, ampl: -1, offs: -1, ph: 0, dty: 0, sym: 0 }, ang: 0 }; UI.set(c, u); }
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

  // A key was pressed (h as returned by controlAt). Returns true when the netlist has to be rebuilt (Output).
  function act(c, h) {
    norm(c);
    const u = uiOf(c), key = rows(c)[u.sel], p = PAR[key];
    let rebuild = false;
    if (h.type === 'key') {
      if (!avail(c, u.sel)) return false;
      if (h.k === 'pm') u.buf = u.buf[0] === '-' ? u.buf.slice(1) : '-' + u.buf;
      else if (h.k === '.') { if (!u.buf.includes('.') && u.buf.length < 9) u.buf += (u.buf === '' || u.buf === '-') ? '0.' : '.'; }
      else if (u.buf.replace('-', '').length < 8) u.buf += h.k;
    } else if (h.type === 'esc') {
      u.buf = '';
    } else if (h.type === 'sk') {
      if (u.buf !== '') commit(c, u, h.i);
      else if (h.i < 4) { if (avail(c, h.i)) u.sel = h.i; }
      else reset(c);
    } else if (h.type === 'knobclick') {
      if (u.buf !== '') commit(c, u, p.def);
    } else if (h.type === 'wf') {
      c.wf = h.m;
      u.buf = '';
      if (!avail(c, u.sel)) u.sel = firstAvail(c);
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
  // Every pressable key: the soft keys next to the screen, the waveform keys, the keypad, BACK, Output and the arrows
  const SKY = i => -112 + 12 * i; // centre of soft key i; the rows of the screen line up with the first four
  const KEYS = [];
  for (let i = 0; i < 5; i++) KEYS.push({ type: 'sk', i, x: -101, y: SKY(i) - 4, w: 14, h: 8 });
  WFS.forEach((m, i) => KEYS.push({ type: 'wf', m, x: -82 + 12.6 * i, y: -122, w: 11, h: 9 }));
  [['1', '2', '3', 'pm'], ['4', '5', '6', '0'], ['7', '8', '9', '.']].forEach((row, r) => row.forEach((k, q) => KEYS.push({ type: 'key', k, x: -66 + 13 * q, y: -106 + 11 * r, w: 11, h: 9 })));
  KEYS.push({ type: 'esc', x: -66, y: -70, w: 24, h: 8 });
  KEYS.push({ type: 'out', x: 58, y: -58, w: 28, h: 8 });
  KEYS.push({ type: 'arrow', d: -1, x: 76, y: -72, w: 14, h: 9 });
  KEYS.push({ type: 'arrow', d: 1, x: 98, y: -72, w: 14, h: 9 });
  const KNOBC = { x: 92, y: -100, r: 17 };
  const BODY = { F: [-206, -136, 136, -6], D: [14, -72, 58, -2], C: [14, -72, 58, -2] };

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
  const BLUE = [[0, '#cfdcf0'], [1, '#8fa9cc']], WHITE = [[0, '#ffffff'], [1, '#d3d8e0']];
  const B = (x, y, w, h, r, fill, more) => Object.assign({ op: 'box', x, y, w, h, r, fill }, more);
  const C = (x, y, r, fill, more) => Object.assign({ op: 'circle', x, y, r, fill }, more);
  const TX = (x, y, size, fill, text) => ({ op: 'text', x, y, size, fill, text });
  const LN = (x1, y1, x2, y2, color, width) => ({ op: 'line', x1, y1, x2, y2, stroke: { color, width } });
  const PG = (points, fill, stroke) => ({ op: 'polygon', points, fill, stroke });
  const PL = (points, color, width) => ({ op: 'polyline', points, stroke: { color, width } });

  function key(o, k, stops, txtColor, label, size) {
    o.push(
      B(k.x, k.y, k.w, k.h, 2.2, vert(k.y, k.y + k.h, stops), { stroke: { color: 'rgba(0,0,0,.38)', width: 0.7 } }),
      B(k.x + 1, k.y + 0.8, k.w - 2, 1.6, 0.8, 'rgba(255,255,255,.55)')
    );
    if (label) o.push(TX(k.x + k.w / 2, k.y + k.h / 2 + 0.4, size || 5, txtColor, label));
  }

  // A picture of the wave on the screen: two periods, at unit amplitude
  function preview(o, c) {
    const x0 = -190, y0 = -63, w = 56, h = 6.5, n = 56, pts = [];
    for (let i = 0; i <= n; i++) {
      let v = 0;
      if (c.wf === 'noise') { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; v = (s - Math.floor(s)) * 2 - 1; }
      else if (c.wf !== 'dc') v = shape(c, (i / n * 2) % 1);
      pts.push([x0 + w * i / n, y0 - v * h]);
    }
    o.push(LN(x0, y0, x0 + w, y0, 'rgba(255,255,255,.18)', 0.5), PL(pts, '#facc15', 1));
  }

  function screen(o, c, u) {
    const typing = u.buf !== '';
    o.push(
      B(-194, -128, 90, 76, 3, '#0b0d11', { stroke: { color: 'rgba(0,0,0,.6)', width: 1 } }),
      B(-192, -126, 86, 72, 2, vert(-126, -54, [[0, '#06090e'], [1, '#02040a']])),
      B(-192, -126, 86, 8, [2, 2, 0, 0], '#0f2a3d'),
      TX(-184, -122, 5, '#fde047', 'CH1'), TX(-163, -122, 4.2, '#93c5fd', 'GETSIM FG'), TX(-141, -122, 3.8, '#94a3b8', 'HighZ'),
      B(-130, -125, 22, 6, 2, c.out === 0 ? '#374151' : '#166534'), TX(-119, -122, 4, '#f8fafc', c.out === 0 ? 'OFF' : 'ON')
    );
    rows(c).forEach((key_, i) => {
      const p = PAR[key_], y = SKY(i), ok = avail(c, i), sel = u.sel === i;
      if (sel && ok) o.push(B(-163, y - 4.5, 38, 9, 1.5, typing ? '#7c2d12' : '#155e75'));
      o.push(TX(-178, y, 5, ok ? (sel ? '#fde047' : '#e5e7eb') : '#4b5563', p.label));
      o.push(TX(-144, y, 5.5, ok ? '#ffffff' : '#4b5563', !ok ? '---' : sel && typing ? u.buf + '_' : p.text(c)));
    });
    // The menu at the right of the screen, next to the soft keys: the settings, or the units while a number is typed
    for (let i = 0; i < 5; i++) {
      const y = SKY(i);
      let label = '', on = false;
      if (typing) { const un = PAR[rows(c)[u.sel]].units[i]; label = un ? un[0] : ''; }
      else if (i < 4) { label = PAR[rows(c)[i]].label; on = u.sel === i && avail(c, i); }
      else label = 'Reset';
      if (!label) continue;
      o.push(
        B(-124, y - 4, 18, 8, 1.5, on ? '#1e3a5f' : '#0f1a26', { stroke: { color: on ? '#fde047' : 'rgba(148,163,184,.35)', width: 0.6 } }),
        TX(-115, y, 4.2, on ? '#fde047' : '#cbd5e1', label)
      );
    }
    preview(o, c);
    const key2 = rows(c)[u.sel], p2 = PAR[key2];
    o.push(
      TX(-146, -57.5, 3.8, '#94a3b8', typing ? 'ENTER: unit key' : avail(c, u.sel) ? 'STEP ' + (10 ** u.dec[key2]) + ' ' + p2.units[p2.def][0] : '')
    );
  }

  function terminal(o, x, name, cap) {
    o.push(
      LN(x, -8, x, 0, 'rgba(0,0,0,.4)', 4.4), LN(x, -8, x, 0, '#9aa3b2', 3.2),
      C(x, -14, 6.8, vert(-21, -7, METAL), { stroke: { color: 'rgba(0,0,0,.4)', width: 0.8 } }),
      C(x, -14, 4.6, rad(x - 1, -15, 6, [[0, cap[0]], [1, cap[1]]])),
      C(x, -14, 2, '#0b0c0f'),
      TX(x, -26, 4.6, '#374151', name)
    );
  }

  // The list of drawing steps of one generator, in its local frame (pins at x = 0 and x = 72)
  function ops(c) {
    norm(c);
    const u = uiOf(c), o = [];
    o.push(
      B(-200, -136, 330, 128, 10, vert(-136, -8, [[0, '#f6f7f9'], [0.5, '#e3e6eb'], [1, '#c5cad3']]), { stroke: { color: 'rgba(0,0,0,.3)', width: 1 } }),
      B(-207, -128, 12, 112, 6, vert(-128, -16, [[0, '#a3a9b4'], [1, '#6b7280']])),
      B(125, -128, 12, 112, 6, vert(-128, -16, [[0, '#a3a9b4'], [1, '#6b7280']])),
      TX(-30, -130.5, 5, '#374151', 'GETSIM  FG-1062   Function Generator'),
      TX(-96, -40, 4.2, '#4b5563', '')
    );
    screen(o, c, u);
    for (const k of KEYS) {
      if (k.type === 'sk') key(o, k, BLUE, '#1f2937', '');
      else if (k.type === 'wf') {
        key(o, k, BLUE, '#1f2937', WF_KEY[k.m], 4.2);
        if (c.wf === k.m) o.push(B(k.x, k.y, k.w, k.h, 2.2, 'rgba(250,204,21,.5)'), B(k.x + 2, k.y + k.h - 2, k.w - 4, 1.2, 0.6, '#ca8a04'));
      } else if (k.type === 'key') key(o, k, WHITE, '#111827', k.k === 'pm' ? '+/-' : k.k, k.k === 'pm' ? 4.2 : 5.5);
      else if (k.type === 'esc') key(o, k, BLUE, '#1f2937', 'BACK', 4.2);
      else if (k.type === 'out') {
        key(o, k, c.out === 0 ? [[0, '#f5ecc9'], [1, '#d6c68a']] : [[0, '#fde68a'], [1, '#f2b705']], '#1f2937', 'Output', 4.6);
        o.push(C(k.x + k.w - 4, k.y + k.h / 2, 1.3, c.out === 0 ? '#9ca3af' : '#16a34a'));
      } else if (k.type === 'arrow') {
        key(o, k, BLUE, '#1f2937', '');
        const cx0 = k.x + k.w / 2, cy0 = k.y + k.h / 2;
        o.push(PG(k.d < 0 ? [[cx0 + 2.5, cy0 - 3], [cx0 - 2.5, cy0], [cx0 + 2.5, cy0 + 3]] : [[cx0 - 2.5, cy0 - 3], [cx0 + 2.5, cy0], [cx0 - 2.5, cy0 + 3]], '#1f2937'));
      }
    }
    // The rotary knob: grooves turn with the value
    const a0 = u.ang * Math.PI / 180;
    o.push(
      C(KNOBC.x, KNOBC.y, KNOBC.r + 2, vert(KNOBC.y - 20, KNOBC.y + 20, [[0, '#f8fafc'], [1, '#b6bcc8']]), { stroke: { color: 'rgba(0,0,0,.3)', width: 0.8 } }),
      C(KNOBC.x, KNOBC.y, KNOBC.r, rad(KNOBC.x - 5, KNOBC.y - 6, KNOBC.r * 1.5, [[0, '#ffffff'], [0.7, '#e2e5ea'], [1, '#b8bec9']]))
    );
    for (let i = 0; i < 24; i++) {
      const q = a0 + i * Math.PI / 12;
      o.push(LN(KNOBC.x + Math.sin(q) * (KNOBC.r - 2.5), KNOBC.y - Math.cos(q) * (KNOBC.r - 2.5), KNOBC.x + Math.sin(q) * (KNOBC.r - 0.4), KNOBC.y - Math.cos(q) * (KNOBC.r - 0.4), 'rgba(0,0,0,.28)', 0.9));
    }
    o.push(C(KNOBC.x, KNOBC.y, KNOBC.r * 0.55, rad(KNOBC.x - 2, KNOBC.y - 3, KNOBC.r, [[0, '#f1f3f6'], [1, '#c9ced8']]), { stroke: { color: 'rgba(0,0,0,.18)', width: 0.6 } }), C(KNOBC.x + Math.sin(a0) * KNOBC.r * 0.38, KNOBC.y - Math.cos(a0) * KNOBC.r * 0.38, 1.3, '#6b7280'));
    // Left of the bottom row: the power switch and a USB socket (decoration)
    o.push(
      B(-188, -44, 14, 22, 2, '#f3f4f6', { stroke: { color: 'rgba(0,0,0,.4)', width: 0.8 } }), B(-185, -41, 8, 8, 1.5, vert(-41, -33, [[0, '#9ca3af'], [1, '#6b7280']])),
      TX(-181, -28, 4.5, '#374151', 'O  –'),
      B(-160, -37, 18, 8, 1.2, vert(-37, -29, METAL), { stroke: { color: 'rgba(0,0,0,.45)', width: 0.8 } }), B(-157, -34, 12, 3, 0.5, '#0b0c0f'),
      TX(-151, -24, 4, '#4b5563', 'USB')
    );
    // Output connector (BNC) of channel 1 on the right, and the ground post on the left of the output pins
    o.push(
      LN(72, -20, 72, 0, 'rgba(0,0,0,.4)', 4.4), LN(72, -20, 72, 0, '#9aa3b2', 3.2),
      C(72, -31, 14, 'rgba(250,204,21,.92)', { stroke: { color: 'rgba(0,0,0,.25)', width: 0.8 } }),
      C(72, -31, 9.5, vert(-41, -21, METAL), { stroke: { color: 'rgba(0,0,0,.45)', width: 0.8 } }),
      C(72, -31, 5.6, '#f1f5f9', { stroke: { color: 'rgba(0,0,0,.3)', width: 0.6 } }), C(72, -31, 2.2, '#b7791f'),
      LN(62.6, -31, 64.5, -31, '#4b5563', 1.4), LN(79.5, -31, 81.4, -31, '#4b5563', 1.4),
      TX(48, -31, 5, '#374151', 'CH1')
    );
    terminal(o, 0, 'GND', ['#4b5563', '#0b0c0f']);
    if (c.dead) o.push(B(-200, -136, 330, 128, 10, 'rgba(10,10,10,.7)'), TX(-30, -80, 14, '#f97316', 'FAILED'));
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
      `<div class="temp-note" style="margin:6px 0">${loc('Pick a waveform key, choose Freq, Ampl or Offset with the blue keys next to the screen, then type a number on the keypad and press a unit key, or turn the knob. The arrow keys change the step of the knob.')}</div>`);
    const set = (id, fn, rebuild) => { const e = $(id); if (e) e.onchange = () => { snap(); fn(e.value); if (rebuild) build(true); ui(); }; };
    set('#fgm', v => { c.wf = v; const u = uiOf(c); if (!avail(c, u.sel)) u.sel = firstAvail(c); });
    set('#fga', v => { const x = parseSigned(v); if (x >= 0) PAR.ampl.put(c, x); });
    set('#fgf', v => { const x = parseSigned(v); if (x > 0) PAR.freq.put(c, x); });
    set('#fgo', v => { const x = parseSigned(v); if (isFinite(x)) PAR.offs.put(c, x); });
    set('#fgx', v => { const x = parseSigned(v); if (isFinite(x)) PAR[fourth].put(c, x); });
    set('#fgout', v => { c.out = +v ? 1 : 0; run(c).k = 1; }, true);
  }
  const plain = v => String(+(+v).toFixed(3)); // 12.5, 0.5, 30: for the input fields of the inspector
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
    if (h.type === 'wf' || h.type === 'out' || (h.type === 'sk' && (u.buf !== '' || h.i === 4)) || (h.type === 'knobclick' && u.buf !== '')) snap();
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
