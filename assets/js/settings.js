// GetSimulated: simulation settings. Replaces the time-step selector in the header with a Settings button and dialog:
//   Speed          how many simulation steps run per frame (S.spf, read by loop() in app.js), 0.1x to 5x
//   Time step      the accuracy of the solver (S.dt), the same choice the old selector had
//   On components  what the label of each component shows: name and value, voltage, current (S.opt, read by draw())
//   On wires       moving dots for the current, and a small badge with the voltage and/or current of each wire
//   Numbers        show very small values (below 1 uV and 0.1 nA); on by default, switch it off to show them as 0
// The choices are kept in this browser (localStorage). The old <select id="dt"> stays in the page, hidden, because
// app.js still binds to it.
// Wire voltage is the node voltage of the wire (read from the solver result through gauss()); wire current is the
// current of the component pin the wire is attached to, so it is only known for a wire whose end is the only wire on
// its pin. A wire on a junction shows the voltage only.
// Display floor: fmt() (core.js) is wrapped so that, when the setting Numbers is off, voltages below 1 uV and currents below
// 0.1 nA are shown as 0. A caller can always ask for the exact value with a third argument: fmt(x, 'V', true) (a measuring
// instrument should do that). Only the display changes, never the calculation.
// Loaded after instruments.js: it wraps gauss(), draw() and fmt().
(() => {
  if (typeof S === 'undefined' || typeof draw !== 'function' || typeof gauss !== 'function' || typeof cx === 'undefined') return;

  const KEY = 'getsim-settings';
  const DEF = { spd: 1, dt: '1e-4', name: 1, v: 1, i: 1, flow: 1, wv: 0, wi: 0, tiny: 1 };
  const SPEEDS = [0.1, 0.25, 0.5, 1, 2, 5];
  const cfg = Object.assign({}, DEF);
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage unavailable */ }
  if (!SPEEDS.includes(cfg.spd)) cfg.spd = 1;
  if (!['1e-5', '1e-4', '1e-3'].includes(cfg.dt)) cfg.dt = '1e-4';

  // Display floor. The solver ties every node to ground with a tiny conductance (1e-12 S); a part that is switched off (an
  // output of a generator, a supply) leaves the nodes behind it floating, so their equations are ill-conditioned and rounding
  // leaves a few hundred nanovolts or picoamperes there while a signal is running elsewhere. A real instrument would show 0,
  // so with the setting off everything below the floor is shown as 0.
  if (typeof fmt === 'function') {
    const fmt0 = fmt;
    fmt = function (x, u, raw) {
      if (!raw && !cfg.tiny && ((u === 'V' && Math.abs(x) < 1e-6) || (u === 'A' && Math.abs(x) < 1e-10))) x = 0;
      return fmt0(x, u);
    };
  }

  try {
    if (typeof I18N !== 'undefined' && I18N.id) {
      Object.assign(I18N.id, {
        'Simulation settings': 'Pengaturan simulasi',
        'Settings': 'Pengaturan',
        'Speed': 'Kecepatan',
        'Time step (accuracy)': 'Langkah waktu (ketelitian)',
        'On components': 'Pada komponen',
        'Name and value': 'Nama dan nilai',
        'Voltage': 'Tegangan',
        'Current': 'Arus',
        'On wires': 'Pada kabel',
        'Current flow (moving dots)': 'Aliran arus (titik bergerak)',
        'Voltage on wires': 'Tegangan pada kabel',
        'Current on wires': 'Arus pada kabel',
        'Numbers': 'Angka',
        'Show very small values (below 1 µV or 0.1 nA)': 'Tampilkan nilai yang sangat kecil (di bawah 1 µV atau 0,1 nA)',
        'Switch it off to show them as 0. Only the display is rounded; the calculation is not changed. Values this small are usually rounding residue of parts that are connected to nothing, for example a switched-off output.': 'Matikan untuk menampilkannya sebagai 0. Hanya tampilannya yang dibulatkan; hitungannya tidak berubah. Nilai sekecil itu biasanya sisa pembulatan dari bagian yang tidak tersambung ke apa pun, misalnya keluaran yang dimatikan.',
        'Reset to defaults': 'Kembalikan ke bawaan',
        'Close': 'Tutup',
        'of circuit time per second': 'waktu rangkaian per detik',
        'Use 10µs above about 1 kHz.': 'Pakai 10µs di atas sekitar 1 kHz.',
        'The current of a wire is only known when its end is the only wire on a pin; at a junction only the voltage is shown.': 'Arus kabel hanya diketahui bila ujungnya satu-satunya kabel pada sebuah pin; pada percabangan hanya tegangan yang ditampilkan.'
      });
    }
  } catch (e) { /* the dictionary is optional */ }

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* ignore */ } };
  const dtSel = document.getElementById('dt');
  let spdTag = null, info = null, segs = [];
  function apply() {
    S.opt = { name: cfg.name, v: cfg.v, i: cfg.i };
    S.spf = Math.max(1, Math.round(50 * cfg.spd));
    S.dt = +cfg.dt;
    if (dtSel) dtSel.value = cfg.dt;
    if (spdTag) spdTag.textContent = cfg.spd + '\u00d7';
    if (info) info.textContent = '\u2248 ' + fmt(S.spf * S.dt * 60, 's') + ' ' + loc('of circuit time per second');
    segs.forEach(([b, v]) => b.classList.toggle('pri', v === cfg.spd));
  }

  // ---------- dialog ----------
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    }
    kids.flat().forEach(c => { if (c != null) el.append(c); });
    return el;
  };
  const css = document.createElement('style');
  css.textContent = `
    #set-modal{position:fixed;inset:0;background:rgba(15,23,42,.65);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:100;padding:16px}
    #set-modal[hidden]{display:none}
    #set-modal .modal-box{max-width:420px;max-height:92vh;overflow:auto}
    #set-modal .set-h{font-size:11px;font-weight:600;text-transform:uppercase;color:var(--mu);margin:14px 0 6px}
    #set-modal .set-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
    #set-modal .set-row button{flex:1;min-width:48px}
    #set-modal label.set-chk{display:flex;align-items:center;gap:8px;padding:6px 0;font-size:13px}
    #set-modal .set-note{font-size:11px;color:var(--mu);line-height:1.5;margin-top:6px}
    #btn-set{display:inline-flex;align-items:center;gap:6px}
  `;
  document.head.appendChild(css);

  const chk = (key, label) => {
    const i = h('input', { type: 'checkbox' });
    i.checked = !!cfg[key];
    i.addEventListener('change', () => { cfg[key] = i.checked ? 1 : 0; apply(); save(); });
    return h('label', { class: 'set-chk' }, i, h('span', { text: label }));
  };

  const dtBox = h('select', { id: 'set-dt' }, [['1e-5', '10\u00b5s (Slow)'], ['1e-4', '100\u00b5s (Normal)'], ['1e-3', '1ms (Fast)']].map(([v, l]) => h('option', { value: v, text: loc(l) })));
  dtBox.value = cfg.dt;
  dtBox.addEventListener('change', () => { cfg.dt = dtBox.value; apply(); save(); });
  info = h('div', { class: 'set-note' });
  segs = SPEEDS.map(v => {
    const b = h('button', { text: v + '\u00d7' });
    b.addEventListener('click', () => { cfg.spd = v; apply(); save(); });
    return [b, v];
  });

  const body = h('div', { class: 'modal-body' });
  function fill() {
    dtBox.value = cfg.dt;
    body.replaceChildren(
      h('div', { class: 'set-h', text: loc('Speed') }),
      h('div', { class: 'set-row' }, segs.map(s => s[0])),
      info,
      h('div', { class: 'set-h', text: loc('Time step (accuracy)') }),
      dtBox,
      h('div', { class: 'set-note', text: loc('Use 10\u00b5s above about 1 kHz.') }),
      h('div', { class: 'set-h', text: loc('On components') }),
      chk('name', loc('Name and value')), chk('v', loc('Voltage')), chk('i', loc('Current')),
      h('div', { class: 'set-h', text: loc('On wires') }),
      chk('flow', loc('Current flow (moving dots)')), chk('wv', loc('Voltage on wires')), chk('wi', loc('Current on wires')),
      h('div', { class: 'set-note', text: loc('The current of a wire is only known when its end is the only wire on a pin; at a junction only the voltage is shown.') }),
      h('div', { class: 'set-h', text: loc('Numbers') }),
      chk('tiny', loc('Show very small values (below 1 \u00b5V or 0.1 nA)')),
      h('div', { class: 'set-note', text: loc('Switch it off to show them as 0. Only the display is rounded; the calculation is not changed. Values this small are usually rounding residue of parts that are connected to nothing, for example a switched-off output.') }),
      h('div', { class: 'set-row', style: 'margin-top:14px' },
        h('button', { text: loc('Reset to defaults'), onclick: () => { Object.assign(cfg, DEF); apply(); save(); fill(); } }),
        h('button', { class: 'pri', text: loc('Close'), onclick: () => { modal.hidden = true; } })));
    apply();
  }
  const modal = h('div', { id: 'set-modal', hidden: '' },
    h('div', { class: 'modal-box', role: 'dialog', 'aria-label': loc('Simulation settings') },
      h('div', { class: 'modal-header' },
        h('h3', { text: loc('Simulation settings') }),
        h('button', { text: '\u2715', 'aria-label': loc('Close'), style: 'border:none;background:transparent;font-size:16px', onclick: () => { modal.hidden = true; } })),
      body));
  modal.addEventListener('pointerdown', e => { if (e.target === modal) modal.hidden = true; });
  addEventListener('keydown', e => { if (e.key === 'Escape') modal.hidden = true; });
  document.body.appendChild(modal);

  spdTag = h('span', { id: 'set-spd', text: '1\u00d7' });
  const btn = h('button', { id: 'btn-set', title: loc('Simulation settings') }, h('span', { text: '\u2699' }), spdTag);
  btn.addEventListener('click', () => { fill(); modal.hidden = false; });
  if (dtSel && dtSel.parentNode) {
    dtSel.hidden = true;
    dtSel.style.display = 'none';
    dtSel.parentNode.insertBefore(btn, dtSel);
  }
  fill();

  // ---------- what the solver found, for the wires ----------
  let X = null;
  const gauss0 = gauss;
  gauss = function (A, N) { X = gauss0(A, N); return X; };

  // Voltage of a component pin (V, relative to GND)
  function pinV(c, t) {
    if (c.t === 'G') return X ? 0 : null;
    const e = net && X ? net.els.find(q => q.c === c) : null;
    if (!e) return null;
    const n = t === 0 ? e.a : t === 1 ? e.b : e.e;
    return n == null ? null : n < 0 ? 0 : X[n];
  }
  // Current that flows out of a component pin into its wire (A)
  function out(c, t) {
    if (c.t === 'G') return null;
    if (c.dead) return 0;
    // The function generator: pin 0 is GND (the sum of both channels returns there), pin 1 is CH1, pin 2 is CH2
    if (c.t === 'F') return t === 0 ? -((c.i || 0) + (c.i2 || 0)) : t === 1 ? (c.i || 0) : (c.i2 || 0);
    if (c.t === 'Q') {
      const into = isB(c) ? [c.ib, c.i, -(c.i + c.ib)][t] : [0, c.i, -c.i][t];
      return -into;
    }
    return t === 0 ? -c.i : c.i;
  }
  // Voltage and current of every wire (link)
  function wires() {
    const cnt = {}, key = e => e.c + ':' + e.t, res = {};
    for (const id in S.links) for (const e of [S.links[id].a, S.links[id].b]) if (e.c != null) cnt[key(e)] = (cnt[key(e)] || 0) + 1;
    for (const id in S.links) {
      const L = S.links[id];
      if (!L.pts || L.pts.length < 2) continue;
      let I = null, V = null;
      for (const [e, sg] of [[L.a, 1], [L.b, -1]]) {
        if (e.c == null) continue;
        const c = cb(e.c);
        if (!c) continue;
        if (V == null) V = pinV(c, e.t);
        if (I == null && cnt[key(e)] === 1) { const o = out(c, e.t); if (o != null) I = sg * o; }
      }
      res[id] = { I, V };
    }
    return res;
  }

  // ---------- drawing on top of the canvas ----------
  const SP = 18; // distance between the dots, pixels
  function dots(P, I, now) {
    const len = [];
    let tot = 0;
    for (let k = 0; k + 1 < P.length; k++) { const d = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); len.push(d); tot += d; }
    if (tot < 4) return;
    const spd = 24 + 22 * Math.min(6, Math.max(0, Math.log10(Math.abs(I)) + 6));
    const off = (now * spd) % SP;
    for (let d = off; d < tot; d += SP) {
      let s = I > 0 ? d : tot - d, k = 0;
      while (k < len.length - 1 && s > len[k]) { s -= len[k]; k++; }
      const f = len[k] ? s / len[k] : 0;
      cx.beginPath();
      cx.arc(P[k][0] + (P[k + 1][0] - P[k][0]) * f, P[k][1] + (P[k + 1][1] - P[k][1]) * f, 2.4, 0, 7);
      cx.fillStyle = '#facc15';
      cx.fill();
      cx.strokeStyle = 'rgba(0,0,0,.45)';
      cx.lineWidth = 0.8;
      cx.stroke();
    }
  }
  function badge(P, text, dark, fg) {
    let best = 0, bl = -1;
    for (let k = 0; k + 1 < P.length; k++) { const d = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); if (d > bl) { bl = d; best = k; } }
    const x = (P[best][0] + P[best + 1][0]) / 2, y = (P[best][1] + P[best + 1][1]) / 2;
    cx.font = '600 10px ui-monospace, "SF Mono", Consolas, monospace';
    const w = cx.measureText(text).width + 10;
    cx.beginPath();
    cx.roundRect(x - w / 2, y - 8, w, 16, 5);
    cx.fillStyle = dark ? 'rgba(15,23,42,.9)' : 'rgba(255,255,255,.92)';
    cx.fill();
    cx.strokeStyle = dark ? 'rgba(51,65,85,.6)' : 'rgba(203,213,225,.9)';
    cx.lineWidth = 1;
    cx.stroke();
    cx.fillStyle = fg;
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(text, x, y + 0.5);
  }
  function overlay() {
    if (!cfg.flow && !cfg.wv && !cfg.wi) return;
    const w = wires(), now = performance.now() / 1000;
    const root = document.documentElement, dark = root.dataset.theme == 'dark' || (matchMedia('(prefers-color-scheme: dark)').matches && root.dataset.theme != 'light');
    const fg = getComputedStyle(root).getPropertyValue('--fg').trim() || (dark ? '#e2e8f0' : '#0f172a');
    cx.save();
    cx.setTransform(DPR * V.z, 0, 0, DPR * V.z, DPR * V.x, DPR * V.y);
    cx.shadowBlur = 0;
    cx.setLineDash([]);
    for (const id in w) {
      const { I, V: vv } = w[id], P = S.links[id].pts.map(p => [p[0] * G, p[1] * G]);
      if (cfg.flow && S.run && I != null && Math.abs(I) > 1e-7) dots(P, I, now);
      const parts = [];
      if (cfg.wv && vv != null) parts.push(fmt(vv, 'V'));
      if (cfg.wi && I != null) parts.push(fmt(Math.abs(I), 'A'));
      if (parts.length) badge(P, parts.join(' \u00b7 '), dark, fg);
    }
    cx.restore();
  }

  let warned = false;
  const draw0 = draw;
  draw = function () {
    draw0();
    try { overlay(); } catch (err) { if (!warned) { warned = true; console.warn('settings.js: wire overlay off,', err); } }
  };
})();
