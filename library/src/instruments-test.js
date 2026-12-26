// Test of assets/js/instruments.js (the function generator) in a node:vm context with small stand-ins for the globals of
// core.js and app.js. It checks the waveforms, the keypad and knob logic, the text of the settings, the hooks into build()
// and step(), the hit areas of the keys, and that the instrument is drawn (with pictures.js) in every waveform, dead or
// alive, in four rotations. It cannot judge how the instrument looks; that is checked by eye in the browser.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './store.js';

const js = f => fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8');
const state = { ops: 0, fallback: 0, warnings: [] };
const store = { shadowBlur: 0, shadowOffsetY: 0 };
const cx = new Proxy(store, {
  get(t, k) {
    if (k in t) return t[k];
    return () => { state.ops++; return /Gradient$/.test(String(k)) ? { addColorStop() {} } : undefined; };
  },
  set(t, k, v) { t[k] = v; return true; },
});
const ctx = vm.createContext({
  cx, state,
  console: { warn: (...a) => state.warnings.push(a.map(String).join(' ')) },
  performance: { now: () => 0 },
  addEventListener() {},
  document: { activeElement: null },
});
const run = code => vm.runInContext(code, ctx);

run(js('parts.js'));
run(`
  const TR = {};
  for (const [k, e] of Object.entries(PARTDB.transistors)) TR[k] = { k: e.type, pk: e.package };
  const TR_DEF = 'BC547';
  const BC = ['#111', '#7a4a21', '#d32f2f', '#f57c00', '#fbc02d', '#2e7d32', '#1976d2', '#7b1fa2', '#808080', '#fff'];
  const LED = () => '255,59,59';
  const fmt = (v, u) => v + u;
  const parse = s => parseFloat(s);
  const loc = s => s;
  const T = { J: { nm: PARTDB.diodes.map(d => d.code), p: PARTDB.diodes.map(d => d.vf) } };
  const PIN = {}, TC = {}, IC = {}, TH = {}, PICKER = [];
  const capKey = c => c.ct || 'elco';
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let G = 24;
  const $ = () => null;
  const cv = {};
  const S = { comps: [], tool: 'sel', real: true, dt: 1e-4, t: 0, sw: null, sel: null };
  const wp = () => [0, 0];
  const near = () => null;
  const snap = () => {};
  let net = null;
  let seen = null;
  function build() { net = { n: 2, N: 2, els: S.comps.filter(c => c.t !== 'G').map(c => ({ c, a: 0, b: 1 })) }; }
  function step() { seen = S.comps.filter(c => c.t === 'F').map(c => c.val); }
  function pwr() { return -1; }
  function whyOf() { return 'base'; }
  function ui() {}
  function real() { state.fallback++; }
`);
run(js('pictures.js'));
run(js('instruments.js'));

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };
const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

check(run('FG !== null && typeof FG === "object"'), 'FG was not created (a global it needs is missing)');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

// ---------- registration ----------
check(run('T.F && T.F.v === 2.5 && T.F.f === 1000 && PIN.F.length === 2 && TC.F && IC.F && TH.F.Pr > 0'), 'tables T, PIN, TC, IC, TH have no entry for F');
check(run('PICKER.some(p => p[0] === "F")'), 'the Pick Parts entry is missing');

// ---------- settings of older saves ----------
const mig = JSON.parse(run(`(() => {
  const a = { wf: 'dc', val: 7, f: 50 }, b = { wf: 'tri', val: 3, f: 50 }, c = {};
  FG.norm(a); FG.norm(b); FG.norm(c);
  return JSON.stringify({ a, b, c });
})()`));
check(mig.a.wf === 'dc' && mig.a.ofs === 7 && mig.a.gv === 2, `an old DC generator became ${JSON.stringify(mig.a)}, expected the level as the offset`);
check(mig.b.wf === 'ramp' && mig.b.val === 3, `an old triangle generator became ${JSON.stringify(mig.b)}, expected a ramp`);
check(mig.c.wf === 'sine' && mig.c.val === 2.5 && mig.c.f === 1000 && mig.c.out === 1, `a new generator got ${JSON.stringify(mig.c)}`);

// ---------- waveforms ----------
const w = JSON.parse(run(`(() => {
  const c = { t: 'F', gv: 2, wf: 'dc', val: 5, f: 50, ofs: 1, ph: 0, dty: 50, sym: 50 }, o = {};
  o.dc = FG.wave(c, 0.123);
  c.wf = 'sine';   o.sine = [FG.wave(c, 0), FG.wave(c, 1 / 200), FG.wave(c, 3 / 200)];
  c.wf = 'square'; o.sq = [FG.wave(c, 1 / 400), FG.wave(c, 3 / 200)];
  c.wf = 'ramp';   o.ramp = [FG.wave(c, 1 / 200), FG.wave(c, 3 / 200), FG.wave(c, 0)];
  c.wf = 'pulse';  c.dty = 25; o.pulse = [FG.wave(c, 1 / 800), FG.wave(c, 6 / 1000)];
  c.wf = 'sine';   c.ph = 90; o.phase = FG.wave(c, 0);
  c.wf = 'noise';  o.noise = []; for (let i = 0; i < 300; i++) o.noise.push(FG.wave(c, i * 1e-4));
  return JSON.stringify(o);
})()`));
check(close(w.dc, 1), `DC output ${w.dc}, expected the offset 1`);
check(close(w.sine[0], 1) && close(w.sine[1], 6) && close(w.sine[2], -4), `sine ${w.sine}, expected 1, 6, -4`);
check(close(w.sq[0], 6) && close(w.sq[1], -4), `square ${w.sq}, expected 6, -4`);
check(close(w.ramp[0], 6) && close(w.ramp[1], -4) && close(w.ramp[2], 1), `ramp ${w.ramp}, expected 6, -4, 1`);
check(close(w.pulse[0], 6) && close(w.pulse[1], -4), `pulse ${w.pulse}, expected 6, -4`);
check(close(w.phase, 6), `sine with 90 degrees of phase starts at ${w.phase}, expected 6`);
check(w.noise.every(v => v >= -4 - 1e-9 && v <= 6 + 1e-9) && new Set(w.noise.map(v => v.toFixed(3))).size > 100, 'noise stays outside offset +- amplitude or is not random');

// ---------- keypad and knob ----------
const keys = JSON.parse(run(`(() => {
  const c = { t: 'F', gv: 2, wf: 'sine', val: 2.5, f: 1000, ofs: 0, ph: 0, dty: 50, sym: 50, out: 1 }, o = {};
  const press = (type, x) => FG.act(c, Object.assign({ type }, x));
  const typeNum = s => { for (const ch of s) press('key', { k: ch }); };
  press('sk', { i: 1 }); typeNum('12.5'); o.buf = FG.uiOf(c).buf; press('sk', { i: 0 }); o.ampl = c.val;                 // 12.5 Vpp
  press('sk', { i: 0 }); typeNum('25'); press('sk', { i: 2 }); o.f1 = c.f;                                                // 25 Hz
  typeNum('3'); press('sk', { i: 1 }); o.f2 = c.f;                                                                       // 3 kHz
  press('sk', { i: 2 }); press('key', { k: 'pm' }); typeNum('1.5'); press('sk', { i: 0 }); o.ofs = c.ofs;                 // -1.5 V
  press('sk', { i: 1 }); typeNum('100'); press('knobclick'); o.cap = c.val;                                              // clamped to 30 Vpp
  press('sk', { i: 0 }); typeNum('1'); press('esc'); o.cleared = FG.uiOf(c).buf; o.fKept = c.f;
  press('sk', { i: 0 }); o.dec0 = FG.uiOf(c).dec.freq; press('arrow', { d: -1 }); o.dec1 = FG.uiOf(c).dec.freq;
  c.f = 3000; o.turn = FG.turn(c, 2); o.fTurn = c.f;
  press('row', { i: 2 }); o.rowSel = FG.uiOf(c).sel; press('row', { i: 0 });
  press('wavekey'); o.menuOpen = FG.uiOf(c).menu; press('sk', { i: 2 }); o.wfMenu = c.wf; o.menuClosed = FG.uiOf(c).menu;     // Wave, third tab = Ramp
  press('wavekey'); press('esc'); o.menuEsc = FG.uiOf(c).menu;
  press('wf', { m: 'dc' }); o.sel = FG.uiOf(c).sel; o.availDc = [0, 1, 2, 3].map(i => FG.avail(c, i));
  press('wf', { m: 'noise' }); o.availNoise = [0, 1, 2, 3].map(i => FG.avail(c, i));
  press('wf', { m: 'square' }); o.row3 = FG.rows(c)[3];
  press('wf', { m: 'ramp' }); o.row3r = FG.rows(c)[3];
  press('wf', { m: 'sine' }); o.row3s = FG.rows(c)[3];
  o.outBefore = c.out; o.rebuild = press('out'); o.outAfter = c.out;
  press('reset'); o.reset = [c.val, c.f, c.ofs];
  return JSON.stringify(o);
})()`));
check(keys.buf === '12.5', `typed digits gave "${keys.buf}", expected 12.5`);
check(close(keys.ampl, 6.25), `12.5 Vpp gave a peak amplitude of ${keys.ampl}, expected 6.25`);
check(close(keys.f1, 25), `25 Hz gave ${keys.f1}`);
check(close(keys.f2, 3000), `3 kHz gave ${keys.f2}`);
check(close(keys.ofs, -1.5), `-1.5 Vdc gave ${keys.ofs}`);
check(close(keys.cap, 15), `100 Vpp gave a peak amplitude of ${keys.cap}, expected the limit of 15 V (30 Vpp)`);
check(keys.cleared === '' && close(keys.fKept, 3000), 'Back did not throw away the typed number, or changed the setting');
check(keys.dec0 === 2 && keys.dec1 === 3, `the left arrow changed the step from 10^${keys.dec0} to 10^${keys.dec1}, expected 2 to 3`);
check(keys.turn === true && close(keys.fTurn, 5000), `turning the knob two clicks at a step of 1000 Hz gave ${keys.fTurn}, expected 5000`);
check(keys.rowSel === 2, `tapping row 2 selected row ${keys.rowSel}`);
check(keys.menuOpen === 'wave' && keys.wfMenu === 'ramp' && keys.menuClosed === '', `the Wave menu: open=${keys.menuOpen}, third tab gave ${keys.wfMenu}, menu after choosing="${keys.menuClosed}"; expected wave, ramp, empty`);
check(keys.menuEsc === '', 'Back did not close the Wave menu');
check(JSON.stringify(keys.availDc) === '[false,false,true,false]', `DC: available ${keys.availDc}; only the offset should be left`);
check(keys.sel === 2, `after choosing DC the selected row is ${keys.sel}, expected the offset row 2`);
check(JSON.stringify(keys.availNoise) === '[false,true,true,false]', `noise: available ${keys.availNoise}, expected only amplitude and offset`);
check(keys.row3 === 'dty' && keys.row3r === 'sym' && keys.row3s === 'ph', `the fourth row is ${keys.row3}, ${keys.row3r}, ${keys.row3s}; expected dty, sym, ph`);
check(keys.outBefore === 1 && keys.outAfter === 0 && keys.rebuild === true, 'the CH1 key does not switch the output off and ask for a rebuild');
check(close(keys.reset[0], 2.5) && close(keys.reset[1], 1000) && close(keys.reset[2], 0), `Reset gave ${keys.reset}, expected 2.5, 1000, 0`);

// ---------- text of the settings ----------
const txt = JSON.parse(run(`(() => {
  const c = { t: 'F', gv: 2, wf: 'sine', val: 2.5, f: 1000, ofs: -1.5, ph: 90, dty: 25, sym: 50, out: 1 };
  const t = k => FG.PAR[k].text(c);
  const o = [t('freq'), t('ampl'), t('offs'), t('ph'), t('dty')];
  c.f = 25; o.push(t('freq'));
  return JSON.stringify(o);
})()`));
check(JSON.stringify(txt) === JSON.stringify(['1.0000 kHz', '5.000 Vpp', '-1.500 Vdc', '90.0 °', '25.0 %', '25.000 Hz']), `the screen texts are ${JSON.stringify(txt)}`);

// ---------- hooks into the solver ----------
run(`
  S.comps = [{ id: 1, t: 'F', x: 4, y: 9, r: 0, val: 5, f: 50, wf: 'sine', ofs: 0, gv: 2, out: 1 }, { id: 2, t: 'G', x: 1, y: 1, r: 0 }];
  build();
  S.t = 1 / 200 - 1e-4;
  step();
`);
check(run('net.els.find(e => e.c.t === "F").k === 2 && net.N === 3'), 'build() did not give the generator its own unknown (e.k, net.N)');
check(close(run('seen[0]'), 5), `step() should see the output at S.t + dt (sine peak 5 V), saw ${run('seen[0]')}`);
check(run('S.comps[0].val') === 5, 'step() did not restore the set amplitude');
run('S.comps[0].out = 0; build();');
check(run('!net.els.some(e => e.c.t === "F")'), 'a generator whose output is off is still in the netlist');

// ---------- hit areas ----------
const at = (x, y) => run(`FG.controlAt({}, ${x}, ${y})`);
check((at(-118, -86.5) || {}).type === 'sk' && at(-118, -86.5).i === 0, 'the first tab under the screen is not found');
check((at(12, -86.5) || {}).i === 5, 'the sixth tab under the screen is not found');
check((at(-80, -150) || {}).type === 'row' && at(-80, -150).i === 0 && (at(-80, -108) || {}).i === 3, 'the rows of the screen are not found');
check((at(-96, -172) || {}).type === 'out', 'the switch on the screen is not found');
check((at(66, -99.5) || {}).k === '5' && (at(66, -73.5) || {}).k === '.' && (at(83, -73.5) || {}).k === 'pm' && (at(49, -112.5) || {}).k === '7', 'the keypad keys 7, 5, point and +/- are not found');
check((at(54, -177) || {}).type === 'esc' && (at(54, -163) || {}).type === 'wavekey' && (at(54, -149) || {}).type === 'reset', 'the Back, Wave and Reset keys are not found');
check((at(110, -112) || {}).type === 'out', 'the CH1 key is not found');
check((at(92, -135.5) || {}).d === -1 && (at(114, -135.5) || {}).d === 1, 'the arrow keys are not found');
check((at(104, -166) || {}).type === 'knob', 'the knob is not found at its centre');
check(at(-30, -125) === null, 'the picture of the wave on the screen must not be a control');
// lw() of core.js maps the local point (-40, -5) of a part with rotation 1 at grid (2, 3) to world (53, 32)
check(run('(() => { const l = FG.toLocal({ x: 2, y: 3, r: 1 }, 53, 32); return l[0] + "," + l[1]; })()') === '-40,-5', 'toLocal does not invert the rotation of lw()');
// no two keys may overlap
const K = JSON.parse(run('JSON.stringify(FG.KEYS)'));
for (let i = 0; i < K.length; i++) {
  for (let j = i + 1; j < K.length; j++) {
    const a = K[i], b = K[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) problems.push(`keys ${JSON.stringify(a)} and ${JSON.stringify(b)} overlap`);
  }
}

// ---------- drawing ----------
for (const wf of ['dc', 'sine', 'square', 'ramp', 'pulse', 'noise']) {
  for (const dead of [false, true]) {
    for (const r of [0, 1, 2, 3]) {
      ctx.c = { t: 'F', x: 4, y: 9, r, val: 2.5, f: 1234, wf, ofs: -2, i: 0.05, v: 5, dead, out: r === 2 ? 0 : 1 };
      state.fallback = 0;
      state.ops = 0;
      try { run('real(c, 72, 36)'); } catch (e) { problems.push(`generator ${wf} dead=${dead} r=${r}: threw ${e.message}`); continue; }
      if (state.fallback) problems.push(`generator ${wf} dead=${dead} r=${r}: fell back to the built-in drawing`);
      else if (!state.ops) problems.push(`generator ${wf} dead=${dead} r=${r}: drew nothing`);
    }
  }
}
// the screen in its other states: a number being typed, the Wave menu open
for (const [buf, menu] of [['12.5', ''], ['', 'wave']]) {
  ctx.c = { t: 'F', x: 4, y: 9, r: 0, val: 2.5, f: 1234, wf: 'sine', ofs: 0, i: 0, v: 0, out: 1 };
  run(`(() => { const u = FG.uiOf(c); u.buf = ${JSON.stringify(buf)}; u.menu = ${JSON.stringify(menu)}; })()`);
  state.fallback = 0;
  try { run('real(c, 72, 36)'); } catch (e) { problems.push(`screen with buf="${buf}" menu="${menu}": threw ${e.message}`); continue; }
  if (state.fallback) problems.push(`screen with buf="${buf}" menu="${menu}": fell back to the built-in drawing`);
}
problems.push(...state.warnings);

if (problems.length) {
  console.error('Instruments check failed:');
  for (const p of [...new Set(problems)]) console.error('  - ' + p);
  process.exit(1);
}
console.log('Instruments OK: waveforms, keypad and knob, screen texts, solver hooks, hit areas and drawing');
