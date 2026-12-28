// GetSimulated: instruments. The function generator (component kind 'F'), modelled on a small two-channel bench generator
// with a dark body: a big screen with the settings of the channel on show and six tabs under it, the keys Back, Wave and
// Utility, a rotary knob with two arrow keys, a number keypad, the keys CH1 and CH2, a power button, and a base with the
// output connectors (BNC) and a ground lug.
//
// How to use it:
//   CH1 / CH2   show that channel on the screen (the other one shrinks to the right of the screen). Press the key of the channel
//               on show once more, or the blue switch on the screen, to switch the output of that channel on or off.
//   Wave        the six tabs under the screen become the waveforms (Sine, Square, Ramp, Pulse, Noise, DC).
//   Utility     the tabs become the settings: Freq, Amp., Offset, the fourth setting (Phase for a sine, Duty for a square or
//               pulse, Symm for a ramp) and Reset. A setting can also be chosen by tapping its row on the screen.
//   Numbers     type a number on the keypad. It is kept (in the usual unit of the setting) when you move to another setting or
//               another key, or press the knob; a unit tab (the tabs turn into the units while you type) keeps it in that unit.
//               Back throws the typed number away.
//   Knob        turn it to change the setting on show, in steps of the digit that is marked on the screen (a yellow box and
//               line under that digit); the arrow keys move the mark one digit to the left (a larger step) or to the right.
//   Power       the round button in the base switches the whole instrument on and off (off = both outputs are open circuits).
//
// Both channels work at the same time. The component has three pins: GND (the shell of both connectors), CH1 and CH2.
// The generator is registered here from outside core.js: the tables of core.js get an entry for 'F', and build(), step(),
// pwr() and whyOf() are wrapped. Channel 1 is the component itself, like a voltage source; channel 2 is a second voltage source
// (a stand-in object, RUN.sh) that build() adds to the netlist between the GND pin and the CH2 pin. The waveform of each
// channel is evaluated at every solver step; c.val is restored after the step, so labels and saves show the set value. The
// output current of each channel is limited to 0.2 A like the output protection of a real generator, so a short circuit does
// not destroy it. The outputs are ideal (no 50 ohm output resistance). The sync connector is decoration.
//
// Component fields (saved with the circuit). Channel 1 is stored on the component itself, channel 2 in c.c2 with the same
// fields: wf = 'sine' | 'square' | 'ramp' | 'pulse' | 'noise' | 'dc'; val = PEAK amplitude in V (the screen shows 2 x val as
// Vpp); f = frequency in Hz, 0.1 to 10000; ofs = DC offset in V, -10 to 10 (the output of the DC waveform); ph = phase in
// degrees; dty = duty cycle in % (square, pulse); sym = symmetry in % (ramp); out = 1 | 0 output on or off. On the component:
// pw = 1 | 0 power on or off; gv = 2 marks the fields of this version (an older save, with the knob generator of v1.18 to v1.22,
// is converted when it is first used: its 'dc' level becomes the offset and 'tri' becomes 'ramp'). After a step c.i, c.v are
// the current and voltage of channel 1 and c.i2, c.v2 those of channel 2.
// The picture is a list of the drawing steps of pictures.js (FG.ops). The pins are at x = 0 (ground lug), x = 72 (CH1) and
// x = 120 (CH2) like the grid of core.js (pin 3 squares and 5 squares from the first one); the instrument stands above them
// (local y from -190 to -8) and reaches 142 px to the left of the first pin and 22 px to the right of the last one.
const FG = (() => {
  if (typeof T === 'undefined' || typeof PIN === 'undefined' || typeof TC === 'undefined' || typeof IC === 'undefined' || typeof TH === 'undefined' ||
      typeof PICKER === 'undefined' || typeof S === 'undefined' || typeof step !== 'function' || typeof build !== 'function') return null;

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (v, d = 6) => Math.round(v * 10 ** d) / 10 ** d;
  const WFS = ['sine', 'square', 'ramp', 'pulse', 'noise', 'dc'];
  const WF_NAME = { sine: 'Sine', square: 'Square', ramp: 'Ramp', pulse: 'Pulse', noise: 'Noise', dc: 'DC' };
  const AMP_MAX = 30, OFS_MAX = 10, F_MIN = 0.1, F_MAX = 10000, I_MAX = 0.2; // AMP_MAX in Vpp
  const COL = { 1: '#facc15', 2: '#60a5fa' }; // channel 1 yellow, channel 2 blue, like the rings of the connectors

  if (typeof I18N !== 'undefined') {
    I18N.id = Object.assign(I18N.id || {}, {
      'Function generator': 'Generator fungsi',
      'Mode': 'Mode',
      'Channel': 'Kanal',
      'Power': 'Daya',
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
      'Ground (GND)': 'Ground (GND)',
      'Channel 1 output (CH1)': 'Keluaran kanal 1 (CH1)',
      'Channel 2 output (CH2)': 'Keluaran kanal 2 (CH2)',
      'Press Wave to choose a waveform and Utility to choose Freq, Amp. or Offset (or tap a row). Type a number on the keypad: it is kept when you move to another setting, or press a unit tab or the knob. Turn the knob to change a value. CH1 and CH2 show a channel; press the one on show again to switch its output on or off.': 'Tekan Wave untuk memilih gelombang dan Utility untuk memilih Freq, Amp., atau Offset (atau ketuk barisnya). Ketik angka di keypad: angka tersimpan saat kamu pindah ke pengaturan lain, atau tekan tab satuan atau knob. Putar knob untuk mengubah nilai. CH1 dan CH2 menampilkan satu kanal; tekan lagi kanal yang tampil untuk menyalakan atau mematikan keluarannya.',
      '<b>Function generator:</b> two channels (GND, CH1 and CH2 pins). CH1 and CH2 show a channel; press the one on show again, or the blue switch on the screen, to switch its output on or off. Wave chooses the waveform, Utility the settings (Freq, Amp., Offset ...). Type a number on the keypad: it is kept when you move to another setting, or press a unit tab or the knob. Turn the knob to change a value; the arrow keys choose the step. Back cancels a typed number. The power button switches the instrument on and off.': '<b>Generator fungsi:</b> dua kanal (pin GND, CH1, dan CH2). CH1 dan CH2 menampilkan satu kanal; tekan lagi kanal yang tampil, atau saklar biru di layar, untuk menyalakan atau mematikan keluarannya. Wave memilih gelombang, Utility memilih pengaturan (Freq, Amp., Offset ...). Ketik angka di keypad: angka tersimpan saat kamu pindah ke pengaturan lain, atau tekan tab satuan atau knob. Putar knob untuk mengubah nilai; tombol panah memilih besar langkah. Back membatalkan angka yang diketik. Tombol power menyalakan dan mematikan alat.'
    });
  }

  // ---------- registration in the tables of core.js and app.js ----------
  T.F = { n: loc('Function generator'), u: 'V', v: 2.5, p: [1, 2.5, 5, 10], f: 1000 };
  PIN.F = [[loc('Ground (GND)'), -1], [loc('Channel 1 output (CH1)'), 1], [loc('Channel 2 output (CH2)'), 1]];
  TC.F = '#f43f5e';
  IC.F = 'M3 5h18v14H3zM6 12q1.5-4 3 0t3 0t3 0M7 16h10';
  TH.F = { Pr: 25, Tmax: 100 }; // the output is limited to 0.2 A, so this is never reached
  PICKER.push(['F', 'Function generator', 'Power', 'function generator signal generator waveform sine square ramp triangle pulse noise dc keypad knob screen two channels']);

  // The settings of one channel; ch is the component itself (channel 1) or c.c2 (channel 2)
  const normCh = (h, out) => {
    if (!WFS.includes(h.wf)) h.wf = 'sine';
    if (typeof h.ofs !== 'number' || !isFinite(h.ofs)) h.ofs = 0;
    if (typeof h.ph !== 'number' || !isFinite(h.ph)) h.ph = 0;
    if (typeof h.dty !== 'number' || !isFinite(h.dty)) h.dty = 50;
    if (typeof h.sym !== 'number' || !isFinite(h.sym)) h.sym = 50;
    if (!(h.f > 0)) h.f = 1000;
    if (!(h.val >= 0)) h.val = 2.5;
    h.out = h.out === undefined ? out : (h.out === 0 ? 0 : 1);
    return h;
  };
  const norm = c => {
    if (c.gv !== 2) {
      // saved by v1.18 to v1.22: val was the level (dc) or the peak amplitude, 'tri' was the triangle wave
      if (c.wf === 'dc') { c.ofs = +c.val || 0; c.val = 2.5; }
      if (c.wf === 'tri') c.wf = 'ramp';
      c.gv = 2;
    }
    normCh(c, 1);
    if (!c.c2 || typeof c.c2 !== 'object') c.c2 = {};
    normCh(c.c2, 0); // channel 2 starts with its output off, like the real instrument
    c.pw = c.pw === 0 ? 0 : 1;
    return c;
  };

  // Shape of one period as a number from -1 to 1; th is the position in the period, 0 to 1
  function shape(h, th) {
    if (h.wf === 'sine') return Math.sin(TAU * th);
    if (h.wf === 'ramp') {
      // rises over the fraction s of the period and falls over the rest; at s = 50 % it is a triangle that starts at 0 V
      const s = clamp((h.sym ?? 50) / 100, 0, 1), q = (th + s / 2) % 1;
      return q < s ? (s > 0 ? -1 + 2 * q / s : 1) : (s < 1 ? 1 - 2 * (q - s) / (1 - s) : -1);
    }
    return th < clamp((h.dty ?? 50) / 100, 0, 1) ? 1 : -1; // square and pulse
  }

  // Output voltage of one channel at time t
  function wave(h, t) {
    if (h.wf === 'dc') return h.ofs;
    if (h.wf === 'noise') return h.ofs + h.val * (Math.random() * 2 - 1);
    let th = h.f * t + (h.ph || 0) / 360;
    th -= Math.floor(th);
    return h.ofs + h.val * shape(h, th);
  }

  // ---------- behaviour in the solver ----------
  // Runtime state per generator (not saved): k1, k2 = factors of the current limit of the two channels, sh = the stand-in
  // object for channel 2 in the netlist
  const RUN = new WeakMap();
  const run = c => {
    let r = RUN.get(c);
    if (!r) { r = { k1: 1, k2: 1, sh: { t: 'F', val: 0, i: 0, v: 0, ch2: true } }; RUN.set(c, r); }
    r.sh.x = c.x; r.sh.y = c.y; r.sh.r = c.r;
    return r;
  };
  const live1 = c => c.pw !== 0 && c.out !== 0;
  const live2 = c => c.pw !== 0 && !!c.c2 && c.c2.out !== 0;

  const baseBuild = build;
  build = function (keep) {
    baseBuild(keep);
    if (!keep) for (const c of S.comps) if (c.t === 'F') RUN.delete(c);
    if (typeof net === 'undefined' || !net) return;
    const extra = [];
    for (const c of S.comps) {
      if (c.t !== 'F') continue;
      norm(c);
      const r = run(c), el = net.els.find(e => e.c === c);
      if (!live1(c)) { c.v = 0; c.i = 0; }
      if (!live2(c)) { c.v2 = 0; c.i2 = 0; }
      if (!el) continue;
      // channel 2 is a second source between the GND pin and the CH2 pin (pin 3 of the component, el.e)
      if (live2(c) && el.e !== undefined) extra.push({ c: r.sh, a: el.a, b: el.e });
      // a channel or the whole instrument that is off is an open circuit: it is left out of the netlist
      if (!live1(c)) net.els = net.els.filter(e => e !== el);
    }
    net.els.push(...extra);
    // core.js numbers the extra unknowns of its own sources (V, A); each channel needs one as well
    for (const e of net.els) if (e.c.t === 'F' && e.k == null) e.k = net.N++;
  };

  const baseStep = step;
  step = function () {
    const saved = [];
    for (const c of S.comps) {
      if (c.t !== 'F' || c.dead) continue;
      norm(c);
      const r = run(c), t = S.t + S.dt;
      saved.push(c, c.val, r);
      if (live1(c)) c.val = wave(c, t) * r.k1; // c.val is the whole output voltage during the step
      if (live2(c)) r.sh.val = wave(c.c2, t) * r.k2;
    }
    try { baseStep(); } finally { for (let i = 0; i < saved.length; i += 3) saved[i].val = saved[i + 1]; }
    for (let i = 0; i < saved.length; i += 3) {
      const c = saved[i], r = saved[i + 2];
      if (live1(c)) {
        const ai = Math.abs(c.i || 0);
        if (ai > I_MAX) r.k1 = Math.max(1e-6, r.k1 * (1 + 0.8 * (I_MAX / ai - 1)));
        else if (r.k1 < 1) r.k1 = Math.min(1, r.k1 * 1.02 + 1e-6);
      }
      if (live2(c)) {
        c.i2 = r.sh.i || 0; c.v2 = r.sh.v || 0;
        const ai = Math.abs(c.i2);
        if (ai > I_MAX) r.k2 = Math.max(1e-6, r.k2 * (1 + 0.8 * (I_MAX / ai - 1)));
        else if (r.k2 < 1) r.k2 = Math.min(1, r.k2 * 1.02 + 1e-6);
      }
    }
  };

  const basePwr = pwr;
  pwr = c => (c.t === 'F' ? c.i * c.i : basePwr(c));
  const baseWhy = whyOf;
  whyOf = (c, P) => (c.t === 'F' ? loc('current {i} is too high (short circuit?)', { i: fmt(Math.abs(c.i), 'A') }) : baseWhy(c, P));

  // ---------- the settings shown on the screen ----------
  // Each setting has a label, its units (the tabs while a number is typed), a default unit, the range of the decade of the
  // knob step, the factor between the unit that the screen shows and the base unit of the setting (scale: the frequency is
  // shown in kHz from 1000 Hz on), and functions to read, write and print it. They work on a channel h.
  const fx = (v, d) => (+v).toFixed(d);
  const PAR = {
    freq: {
      label: 'Freq', units: [['MHz', 1e6], ['kHz', 1e3], ['Hz', 1], ['mHz', 1e-3]], def: 2, dec: [-1, 4],
      scale: h => (h.f >= 1000 ? 1e3 : 1),
      get: h => h.f, put: (h, x) => { h.f = rnd(clamp(x, F_MIN, F_MAX)); },
      text: h => (h.f >= 1000 ? fx(h.f / 1000, 4) + ' kHz' : fx(h.f, 3) + ' Hz')
    },
    ampl: {
      label: 'Amp.', units: [['Vpp', 1], ['mVpp', 1e-3]], def: 0, dec: [-3, 1], scale: () => 1,
      get: h => 2 * h.val, put: (h, x) => { h.val = rnd(clamp(x, 0, AMP_MAX) / 2); },
      text: h => fx(2 * h.val, 3) + ' Vpp'
    },
    offs: {
      label: 'Offset', units: [['Vdc', 1], ['mVdc', 1e-3]], def: 0, dec: [-3, 1], scale: () => 1,
      get: h => h.ofs, put: (h, x) => { h.ofs = rnd(clamp(x, -OFS_MAX, OFS_MAX)); },
      text: h => fx(h.ofs, 3) + ' Vdc'
    },
    ph: {
      label: 'Phase', units: [['°', 1]], def: 0, dec: [-1, 2], scale: () => 1,
      get: h => h.ph, put: (h, x) => { h.ph = rnd(((x % 360) + 360) % 360); },
      text: h => fx(h.ph, 1) + ' °'
    },
    dty: {
      label: 'Duty', units: [['%', 1]], def: 0, dec: [-1, 1], scale: () => 1,
      get: h => h.dty, put: (h, x) => { h.dty = rnd(clamp(x, 0, 100)); },
      text: h => fx(h.dty, 1) + ' %'
    },
    sym: {
      label: 'Symm', units: [['%', 1]], def: 0, dec: [-1, 1], scale: () => 1,
      get: h => h.sym, put: (h, x) => { h.sym = rnd(clamp(x, 0, 100)); },
      text: h => fx(h.sym, 1) + ' %'
    }
  };
  // The four rows of the screen; the fourth depends on the waveform
  const rows = h => ['freq', 'ampl', 'offs', h.wf === 'square' || h.wf === 'pulse' ? 'dty' : h.wf === 'ramp' ? 'sym' : 'ph'];
  // Does the waveform have this setting? (A DC output has only the offset, noise only amplitude and offset.)
  const avail = (h, i) => {
    const k = rows(h)[i];
    if (h.wf === 'dc') return k === 'offs';
    if (h.wf === 'noise') return k === 'ampl' || k === 'offs';
    if (k === 'ph') return h.wf === 'sine';
    return true;
  };
  const firstAvail = h => [0, 1, 2, 3].find(i => avail(h, i)) ?? 0;

  // The text of a setting as a list of characters, with the digit that the knob changes marked (cur = its index, or -1).
  // dec = the step of the knob as a power of ten in the base unit of the setting, scale = base units per shown unit. A step
  // that is larger than the number of digits that is shown gets dim zeros in front of the number, so there is always a digit
  // to mark; a minus sign stays in front of those zeros.
  function items(text, dec, scale) {
    const neg = text[0] === '-', body = neg ? text.slice(1) : text;
    const p = body.indexOf('.'), e = dec - Math.round(Math.log10(scale));
    const idx = p < 0 ? -1 : e >= 0 ? p - 1 - e : p - e;
    const pad = p < 0 ? 0 : Math.max(0, -idx);
    const list = [];
    if (neg) list.push({ ch: '-' });
    for (let i = 0; i < pad; i++) list.push({ ch: '0', dim: true });
    for (const ch of body) list.push({ ch });
    let cur = p < 0 ? -1 : (neg ? 1 : 0) + idx + pad;
    if (!(cur >= 0 && cur < list.length && /[0-9]/.test(list[cur].ch))) cur = -1;
    return { list, cur };
  }

  // State of the keypad and the screen of one generator (not saved): the channel on show, the selected row, the typed digits,
  // the Wave menu ('wave' or '' for the settings), step of the knob per setting (power of ten, in the unit of the setting),
  // angle of the knob for the picture
  const UI = new WeakMap();
  const uiOf = c => {
    let u = UI.get(c);
    if (!u) { u = { ch: 1, sel: 0, buf: '', menu: '', dec: { freq: 2, ampl: -1, offs: -1, ph: 0, dty: 0, sym: 0 }, ang: 0 }; UI.set(c, u); }
    return u;
  };
  const chOf = (c, u) => (u.ch === 2 ? c.c2 : c);

  // The typed number is written to the selected setting of channel h, in unit number ix of that setting
  function commit(h, u, ix) {
    const p = PAR[rows(h)[u.sel]], unit = p.units[ix], x = parseFloat(u.buf);
    u.buf = '';
    if (!unit || !isFinite(x) || !avail(h, u.sel)) return false;
    p.put(h, x * unit[1]);
    return true;
  }

  function reset(h) {
    h.val = 2.5; h.f = 1000; h.ofs = 0; h.ph = 0; h.dty = 50; h.sym = 50;
  }

  function setWave(h, u, m) {
    h.wf = m;
    u.buf = '';
    u.menu = '';
    if (!avail(h, u.sel)) u.sel = firstAvail(h);
  }

  // A key was pressed (h as returned by controlAt). Returns true when the netlist has to be rebuilt (an output or the power
  // was switched).
  function act(c, k) {
    norm(c);
    const u = uiOf(c);
    if (c.pw === 0 && k.type !== 'power') return false; // the instrument is off
    const h = chOf(c, u);
    let rebuild = false;
    if (k.type === 'key') {
      u.menu = '';
      if (!avail(h, u.sel)) return false;
      if (k.k === 'pm') u.buf = u.buf[0] === '-' ? u.buf.slice(1) : '-' + u.buf;
      else if (k.k === '.') { if (!u.buf.includes('.') && u.buf.length < 9) u.buf += (u.buf === '' || u.buf === '-') ? '0.' : '.'; }
      else if (u.buf.replace('-', '').length < 8) u.buf += k.k;
      return false;
    }
    if (k.type === 'esc') { u.buf = ''; u.menu = ''; return false; }
    if (k.type === 'sk' && u.buf !== '') { commit(h, u, k.i); return false; } // a unit tab keeps the number in that unit
    // Every other key keeps a number that was typed (in the usual unit of the setting) and then does its own work
    if (u.buf !== '') commit(h, u, PAR[rows(h)[u.sel]].def);
    if (k.type === 'sk') {
      if (u.menu === 'wave') { if (WFS[k.i]) setWave(h, u, WFS[k.i]); }
      else if (k.i < 4) { if (avail(h, k.i)) u.sel = k.i; }
      else if (k.i === 4) reset(h);
    } else if (k.type === 'row') {
      if (avail(h, k.i)) { u.sel = k.i; u.menu = ''; }
    } else if (k.type === 'wavekey') {
      u.menu = u.menu === 'wave' ? '' : 'wave';
    } else if (k.type === 'utility') {
      u.menu = '';
    } else if (k.type === 'wf') {
      setWave(h, u, k.m);
    } else if (k.type === 'reset') {
      reset(h);
    } else if (k.type === 'out') {
      h.out = h.out === 0 ? 1 : 0;
      rebuild = true;
    } else if (k.type === 'ch' || k.type === 'chpanel') {
      const n = k.type === 'ch' ? k.n : 3 - u.ch;
      if (k.type === 'ch' && n === u.ch) {
        h.out = h.out === 0 ? 1 : 0; // the key of the channel on show again: output on or off
        rebuild = true;
      } else {
        u.ch = n;
        u.menu = '';
        const h2 = chOf(c, u);
        if (!avail(h2, u.sel)) u.sel = firstAvail(h2);
      }
    } else if (k.type === 'arrow') {
      // left = a larger step (a more significant digit), right = a smaller one
      const key = rows(h)[u.sel], p = PAR[key];
      u.dec[key] = clamp(u.dec[key] - k.d, p.dec[0], p.dec[1]);
    } else if (k.type === 'power') {
      c.pw = c.pw === 0 ? 1 : 0;
      u.menu = '';
      rebuild = true;
    }
    return rebuild;
  }

  // The knob turned by n clicks: the selected setting of the channel on show changes by n steps
  function turn(c, n) {
    norm(c);
    const u = uiOf(c), h = chOf(c, u);
    if (c.pw === 0 || u.buf !== '' || !avail(h, u.sel)) return false;
    const key = rows(h)[u.sel], p = PAR[key];
    p.put(h, rnd(p.get(h) + n * 10 ** u.dec[key]));
    u.ang += n * 18;
    return true;
  }

  // ---------- layout (local pixels) ----------
  // Every pressable key: the six tabs under the screen, the rows of the screen, the switch on the screen, the small panel of the
  // other channel, Back, Wave, Utility, the arrows, the keypad, CH1, CH2 and the power button
  const ROWY = i => -150 + 14 * i; // centre of row i of the screen
  const KEYS = [];
  for (let i = 0; i < 6; i++) KEYS.push({ type: 'sk', i, x: -130 + 26 * i, y: -92, w: 24, h: 11 });
  for (let i = 0; i < 4; i++) KEYS.push({ type: 'row', i, x: -130, y: ROWY(i) - 6, w: 80, h: 12 });
  KEYS.push({ type: 'out', sw: true, x: -94, y: -177, w: 24, h: 10 });
  KEYS.push({ type: 'chpanel', x: -2, y: -180, w: 32, h: 78 });
  KEYS.push({ type: 'esc', x: 42, y: -182, w: 24, h: 10 });
  KEYS.push({ type: 'wavekey', x: 42, y: -168, w: 24, h: 10 });
  KEYS.push({ type: 'utility', x: 42, y: -154, w: 24, h: 10 });
  KEYS.push({ type: 'arrow', d: -1, x: 84, y: -140, w: 16, h: 9 });
  KEYS.push({ type: 'arrow', d: 1, x: 106, y: -140, w: 16, h: 9 });
  [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['0', '.', 'pm']].forEach((row, r) => row.forEach((k, q) => KEYS.push({ type: 'key', k, x: 42 + 17 * q, y: -118 + 13 * r, w: 14, h: 11 })));
  KEYS.push({ type: 'ch', n: 1, x: 98, y: -118, w: 24, h: 12 });
  KEYS.push({ type: 'ch', n: 2, x: 98, y: -102, w: 24, h: 12 });
  KEYS.push({ type: 'power', x: -124, y: -43, w: 24, h: 26 });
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
  function preview(o, h, color) {
    const x0 = -45, y0 = -129, w = 36, hh = 20, n = 56, pts = [];
    for (let i = 0; i <= n; i++) {
      let v = 0;
      if (h.wf === 'noise') { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; v = (s - Math.floor(s)) * 2 - 1; }
      else if (h.wf !== 'dc') v = shape(h, (i / n * 2) % 1);
      pts.push([x0 + w * i / n, y0 - v * hh]);
    }
    o.push(LN(x0, y0, x0 + w, y0, 'rgba(255,255,255,.16)', 0.5), PL(pts, color, 1));
  }

  // One of the six tabs under the screen: the settings (and Reset), the units while a number is typed, or the waveforms in the
  // Wave menu
  function tab(o, h, u, k, color) {
    const typing = u.buf !== '';
    let label = '', on = false, ok = true;
    if (typing) { const un = PAR[rows(h)[u.sel]].units[k.i]; label = un ? un[0] : ''; }
    else if (u.menu === 'wave') { label = WF_NAME[WFS[k.i]] || ''; on = h.wf === WFS[k.i]; }
    else if (k.i < 4) { label = PAR[rows(h)[k.i]].label; ok = avail(h, k.i); on = u.sel === k.i && ok; }
    else if (k.i === 4) label = 'Reset';
    o.push(
      B(k.x, k.y, k.w, k.h, 2, vert(k.y, k.y + k.h, [[0, '#2b3445'], [1, '#141a25']]), { stroke: { color: 'rgba(148,163,184,.35)', width: 0.6 } }),
      B(k.x + 3, k.y + k.h - 2.4, k.w - 6, 1.4, 0.7, on ? color : '#3b4252')
    );
    if (label) o.push(TX(k.x + k.w / 2, k.y + 4.6, 4.4, ok ? (on ? color : '#e5e7eb') : '#4b5563', loc(label)));
  }

  // A value on the screen, one character at a time so that the digit that the knob changes can be marked with a box and a
  // line under it. The width of a character is estimated (the drawing steps only know centred text).
  const ADV = { '.': 0.3, ' ': 0.32, '-': 0.38, '\u00b0': 0.45, '%': 0.8, m: 0.9, M: 0.85, H: 0.66, V: 0.64, W: 0.9, p: 0.58, k: 0.54, z: 0.5, d: 0.58, c: 0.52, _: 0.5 };
  const adv = (ch, size) => (ADV[ch] ?? 0.58) * size;
  function valueText(o, list, cur, xc, y, size, color, markColor) {
    let tot = 0;
    for (const it of list) tot += adv(it.ch, size);
    let x = xc - tot / 2;
    list.forEach((it, i) => {
      const w = adv(it.ch, size);
      if (i === cur) o.push(B(x - 0.3, y - 4.6, w + 0.6, 9.2, 1, 'rgba(250,204,21,.22)'), B(x, y + 3.7, w, 1.1, 0.5, markColor));
      if (it.ch !== ' ') o.push(TX(x + w / 2, y + 0.2, size, it.dim ? '#4b5563' : color, it.ch));
      x += w;
    });
  }

  function screen(o, c, u) {
    const h = chOf(c, u), oh = u.ch === 1 ? c.c2 : c, color = COL[u.ch], ocolor = COL[3 - u.ch], typing = u.buf !== '';
    o.push(
      B(-132, -182, 162, 116, 4, vert(-182, -66, [[0, '#0b111c'], [1, '#05080f']])),
      // top line: the channel on show, the output switch of that channel and the load
      B(-130, -180, 32, 11, [3, 3, 0, 0], '#1a2130', { stroke: { color, width: 0.8 } }), TX(-114, -174.5, 5.5, color, 'CH' + u.ch),
      B(-94, -177, 24, 10, 5, h.out === 0 ? '#374151' : '#2563eb'), C(h.out === 0 ? -88.5 : -75.5, -172, 3.6, '#f8fafc'),
      B(-64, -178, 56, 11, 2, '#1a2130', { stroke: { color: 'rgba(148,163,184,.4)', width: 0.6 } }), TX(-36, -172.5, 4.4, '#cbd5e1', 'Limit HighZ'),
      // the other channel, small, at the right of the screen
      B(-2, -180, 32, 78, 2, '#0d1320', { stroke: { color: ocolor, width: 0.6 } }), TX(7, -174.5, 5, ocolor, 'CH' + (3 - u.ch)),
      C(23, -174.5, 2.2, oh.out === 0 ? '#4b5563' : '#22c55e')
    );
    rows(oh).forEach((key_, i) => {
      const ok = avail(oh, i);
      o.push(B(2, ROWY(i) - 4, 24, 8, 1.5, '#141b29'), TX(14, ROWY(i) + 0.2, 3.3, oh.out === 0 || !ok ? '#4b5563' : '#cbd5e1', ok ? PAR[key_].text(oh) : '---'));
    });
    rows(h).forEach((key_, i) => {
      const p = PAR[key_], y = ROWY(i), ok = avail(h, i), sel = u.sel === i, entering = sel && typing;
      o.push(
        B(-130, y - 5.5, 26, 11, 2, ok ? '#cfd4dc' : '#2a303b'),
        TX(-117, y + 0.2, 4.6, ok ? '#111827' : '#6b7280', loc(p.label)),
        B(-102, y - 5.5, 52, 11, 2, '#070a11', { stroke: { color: sel && ok ? (typing ? '#fb923c' : color) : 'rgba(148,163,184,.3)', width: sel && ok ? 1 : 0.6 } })
      );
      // the value; on the selected row the digit that the knob changes is marked
      let list, cur = -1;
      if (!ok) list = [...'---'].map(ch => ({ ch }));
      else if (entering) list = [...(u.buf + '_')].map(ch => ({ ch }));
      else { const it = items(p.text(h), u.dec[key_], p.scale(h)); list = it.list; cur = sel ? it.cur : -1; }
      valueText(o, list, cur, -76, y, 5.2, ok ? '#ffffff' : '#4b5563', color);
    });
    o.push(B(-47, -156, 40, 54, 2, '#05070c', { stroke: { color: 'rgba(148,163,184,.25)', width: 0.6 } }));
    preview(o, h, color);
    const key2 = rows(h)[u.sel], p2 = PAR[key2];
    o.push(
      TX(-90, -74.5, 3.8, '#94a3b8', typing ? 'ENTER: unit tab or knob' : u.menu === 'wave' ? 'WAVE' : avail(h, u.sel) ? 'STEP ' + (10 ** u.dec[key2]) + ' ' + p2.units[p2.def][0] : ''),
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

  // The list of drawing steps of one generator, in its local frame (pins at x = 0, 72 and 120)
  function ops(c) {
    norm(c);
    const u = uiOf(c), on = c.pw !== 0, h = chOf(c, u), o = [];
    o.push(
      B(-140, -190, 280, 132, 12, vert(-190, -58, [[0, '#2c313a'], [0.1, '#1a1d23'], [1, '#0e1014']]), { stroke: { color: 'rgba(255,255,255,.14)', width: 1 } }),
      B(-142, -56, 284, 48, 10, vert(-56, -8, [[0, '#222630'], [1, '#0c0e12']]), { stroke: { color: 'rgba(255,255,255,.1)', width: 0.8 } }),
      B(-134, -184, 166, 120, 6, '#04050a', { stroke: { color: 'rgba(255,255,255,.08)', width: 0.8 } })
    );
    if (on) screen(o, c, u);
    else o.push(B(-132, -182, 162, 116, 4, '#020306'));
    for (const k of KEYS) {
      if (k.type === 'sk') { if (on) tab(o, h, u, k, COL[u.ch]); }
      else if (k.type === 'row' || k.type === 'chpanel' || k.type === 'power' || k.sw) continue; // drawn with the screen or the base
      else if (k.type === 'key') key(o, k, k.k === 'pm' ? '+/-' : k.k, k.k === 'pm' ? 4.4 : 6);
      else if (k.type === 'esc') key(o, k, 'Back', 4.4, { blue: true });
      else if (k.type === 'wavekey') key(o, k, 'Wave', 4.4, { blue: true, lit: on && u.menu === 'wave' });
      else if (k.type === 'utility') key(o, k, 'Utility', 4, { blue: true, lit: on && u.menu === '' });
      else if (k.type === 'ch') {
        const hc = k.n === 2 ? c.c2 : c;
        key(o, k, 'CH' + k.n, 5, { blue: true, lit: on && u.ch === k.n });
        o.push(C(k.x + k.w - 3.5, k.y + 3, 1.3, on && hc.out !== 0 ? '#22c55e' : '#4b5563'));
      } else if (k.type === 'arrow') {
        key(o, k, '', 5, { blue: true });
        const cx0 = k.x + k.w / 2, cy0 = k.y + k.h / 2;
        o.push(PG(k.d < 0 ? [[cx0 + 2.5, cy0 - 3], [cx0 - 2.5, cy0], [cx0 + 2.5, cy0 + 3]] : [[cx0 - 2.5, cy0 - 3], [cx0 + 2.5, cy0], [cx0 - 2.5, cy0 + 3]], '#e5e7eb'));
      }
    }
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
    // The base: the power button, the sync connector (decoration), the ground lug, and the CH1 and CH2 connectors
    o.push(
      B(-124, -43, 24, 26, 5, vert(-43, -17, [[0, '#2a2f3a'], [1, '#13151a']]), { stroke: { color: on ? '#3b82f6' : '#4b5563', width: 1.4 } }),
      PL(arc(-112, -29.5, 5, 40, 320), on ? '#e5e7eb' : '#6b7280', 1.2), LN(-112, -35, -112, -29.5, on ? '#e5e7eb' : '#6b7280', 1.2),
      LN(0, -21, 0, 0, 'rgba(0,0,0,.4)', 4.4), LN(0, -21, 0, 0, '#9aa3b2', 3.2),
      LN(72, -16, 72, 0, 'rgba(0,0,0,.4)', 4.4), LN(72, -16, 72, 0, '#9aa3b2', 3.2),
      LN(120, -16, 120, 0, 'rgba(0,0,0,.4)', 4.4), LN(120, -16, 120, 0, '#9aa3b2', 3.2),
      C(0, -28, 6.8, vert(-35, -21, METAL), { stroke: { color: 'rgba(0,0,0,.45)', width: 0.8 } }), C(0, -28, 4.4, '#4b5563'), C(0, -28, 2, '#0b0c0f'),
      TX(0, -47, 4.6, '#cbd5e1', 'GND')
    );
    bnc(o, 36, -29, 'rgba(148,163,184,.5)', 7.5);
    bnc(o, 72, -29, COL[1], 10);
    bnc(o, 120, -29, '#3b82f6', 10);
    o.push(TX(36, -47, 4, '#94a3b8', 'SYNC'), TX(72, -47, 4.6, '#cbd5e1', 'CH1'), TX(120, -47, 4.6, '#cbd5e1', 'CH2'));
    if (c.dead) o.push(B(-140, -190, 280, 132, 12, 'rgba(10,10,10,.7)'), TX(-4, -124, 16, '#f97316', 'FAILED'));
    return o;
  }

  // Schematic view: the waveform of channel 1 inside the circle (called by app.js while it builds the symbol path)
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
    const u = uiOf(c), h = chOf(c, u);
    const opt = (v, n) => `<option value="${v}"${h.wf === v ? ' selected' : ''}>${loc(n)}</option>`;
    const row = (label, id, val, unit) => `<div class="prop-row"><label>${label}</label><input id="${id}" value="${val}" autocomplete="off"><span style="font-weight:600; min-width:20px;">${unit}</span></div>`;
    const onoff = (id, label, cur) => `<div class="prop-row"><label>${label}</label><select id="${id}"><option value="1"${cur ? ' selected' : ''}>${loc('On')}</option><option value="0"${cur ? '' : ' selected'}>${loc('Off')}</option></select></div>`;
    const fourth = rows(h)[3], has = k => avail(h, 3) && fourth === k;
    group.insertAdjacentHTML('afterbegin',
      onoff('fgpw', loc('Power'), c.pw !== 0) +
      `<div class="prop-row"><label>${loc('Channel')}</label><select id="fgc"><option value="1"${u.ch === 1 ? ' selected' : ''}>CH1</option><option value="2"${u.ch === 2 ? ' selected' : ''}>CH2</option></select></div>` +
      `<div class="prop-row"><label>${loc('Waveform')}</label><select id="fgm">${opt('sine', 'Sine')}${opt('square', 'Square')}${opt('ramp', 'Ramp')}${opt('pulse', 'Pulse')}${opt('noise', 'Noise')}${opt('dc', 'DC')}</select></div>` +
      (h.wf === 'dc' ? '' : row(loc('Amplitude (Vpp)'), 'fga', plain(2 * h.val), 'Vpp')) +
      (h.wf === 'dc' || h.wf === 'noise' ? '' : row(loc('Frequency'), 'fgf', +h.f.toPrecision(5), 'Hz')) +
      row(loc('Offset'), 'fgo', plain(h.ofs), 'V') +
      (has('ph') ? row(loc('Phase'), 'fgx', plain(h.ph), '°') : '') +
      (has('dty') ? row(loc('Duty cycle'), 'fgx', plain(h.dty), '%') : '') +
      (has('sym') ? row(loc('Symmetry'), 'fgx', plain(h.sym), '%') : '') +
      onoff('fgout', loc('Output'), h.out !== 0) +
      `<div class="temp-note" style="margin:6px 0">${loc('Press Wave to choose a waveform and Utility to choose Freq, Amp. or Offset (or tap a row). Type a number on the keypad: it is kept when you move to another setting, or press a unit tab or the knob. Turn the knob to change a value. CH1 and CH2 show a channel; press the one on show again to switch its output on or off.')}</div>`);
    const set = (id, fn, rebuild) => { const e = $(id); if (e) e.onchange = () => { snap(); fn(e.value); if (rebuild) build(true); ui(); }; };
    set('#fgpw', v => { c.pw = +v ? 1 : 0; }, true);
    set('#fgc', v => { u.ch = +v === 2 ? 2 : 1; u.menu = ''; u.buf = ''; const h2 = chOf(c, u); if (!avail(h2, u.sel)) u.sel = firstAvail(h2); });
    set('#fgm', v => { setWave(h, u, v); });
    set('#fga', v => { const x = parseSigned(v); if (x >= 0) PAR.ampl.put(h, x); });
    set('#fgf', v => { const x = parseSigned(v); if (x > 0) PAR.freq.put(h, x); });
    set('#fgo', v => { const x = parseSigned(v); if (isFinite(x)) PAR.offs.put(h, x); });
    set('#fgx', v => { const x = parseSigned(v); if (isFinite(x)) PAR[fourth].put(h, x); });
    set('#fgout', v => { h.out = +v ? 1 : 0; const r = run(c); r.k1 = r.k2 = 1; }, true);
  }
  const baseUi = ui;
  ui = function () { baseUi.apply(this, arguments); try { panel(); } catch (e) { /* keep the generic panel */ } };

  // A setting changed on the instrument: keep the inspector fields in step without rebuilding the panel
  function sync(c) {
    const h = chOf(c, uiOf(c));
    const put = (id, v) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; };
    put('#fga', plain(2 * h.val));
    put('#fgf', +h.f.toPrecision(5));
    put('#fgo', plain(h.ofs));
  }

  // A key of the instrument was pressed (this also saves a number that was typed, so an undo step is kept)
  function press(c, k) {
    const u = uiOf(norm(c));
    const flushes = u.buf !== '' && k.type !== 'key' && k.type !== 'esc';
    const changes = k.type === 'wf' || k.type === 'out' || k.type === 'reset' || k.type === 'power' || (k.type === 'ch' && k.n === u.ch) ||
      (k.type === 'sk' && (u.menu === 'wave' || k.i === 4)) || (k.type === 'knobclick' && u.buf !== '');
    if (flushes || changes) snap();
    if (act(c, k)) build(true);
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
      const k = c.t === 'F' ? controlAt(c, lx, ly) : null;
      if (k && k.type === 'knob') {
        norm(c);
        S.gknob = { c, last: angleAt(lx, ly), acc: 0, moved: 0, t0: performance.now(), snapped: false };
      } else if (k) {
        press(c, k);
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
  // A short press on the knob without turning it is a click: it keeps the typed number in the usual unit of the setting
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
      const [lx, ly] = toLocal(c, px, py), k = controlAt(c, lx, ly);
      if (!k || k.type !== 'knob') continue;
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

  return { wave, shape, ops, norm, act, turn, items, uiOf, chOf, rows, avail, PAR, KEYS, KNOBC, controlAt, toLocal, BODY, WFS, LIMITS: { AMP_MAX, OFS_MAX, F_MIN, F_MAX, I_MAX } };
})();
