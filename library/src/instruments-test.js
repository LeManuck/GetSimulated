// Test of assets/js/instruments.js (the function generator) in a node:vm context with small stand-ins for the globals of
// core.js and app.js. It checks the waveforms, the keypad and knob logic (typed numbers, the two channels, the Wave and
// Utility menus, the power button), the text of the settings and the digit that is marked for the knob, the hooks into
// build() and step() (the second channel is a second source in the netlist), the hit areas of the keys, and that the
// instrument is drawn (with pictures.js) in every waveform, dead or alive, in four rotations, with the power off and with
// channel 2 on show. It cannot judge how the instrument looks; that is checked by eye in the browser.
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
  let seen = null, seenSh = null;
  // like core.js: one element per component (a, b and, for a part with three pins, e)
  function build() { net = { n: 2, N: 2, els: S.comps.filter(c => c.t !== 'G').map(c => ({ c, a: 0, b: 1, e: 2 })) }; }
  function step() {
    seen = S.comps.filter(c => c.t === 'F').map(c => c.val);
    seenSh = net.els.filter(e => e.c.t === 'F' && !S.comps.includes(e.c)).map(e => e.c.val);
  }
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
check(run('T.F && T.F.v === 2.5 && T.F.f === 1000 && PIN.F.length === 3 && TC.F && IC.F && TH.F.Pr > 0'), 'tables T, PIN (three pins), TC, IC, TH have no entry for F');
check(run('PICKER.some(p => p[0] === "F")'), 'the Pick Parts entry is missing');

// ---------- settings of older saves ----------
const mig = JSON.parse(run(`(() => {
  const a = { wf: 'dc', val: 7, f: 50 }, b = { wf: 'tri', val: 3, f: 50 }, c = {};
  FG.norm(a); FG.norm(b); FG.norm(c);
  return JSON.stringify({ a, b, c });
})()`));
check(mig.a.wf === 'dc' && mig.a.ofs === 7 && mig.a.gv === 2, `an old DC generator became ${JSON.stringify(mig.a)}, expected the level as the offset`);
check(mig.b.wf === 'ramp' && mig.b.val === 3, `an old triangle generator became ${JSON.stringify(mig.b)}, expected a ramp`);
check(mig.c.wf === 'sine' && mig.c.val === 2.5 && mig.c.f === 1000 && mig.c.out === 1 && mig.c.pw === 1, `a new generator got ${JSON.stringify(mig.c)}`);
check(mig.c.c2 && mig.c.c2.wf === 'sine' && mig.c.c2.out === 0, `channel 2 of a new generator is ${JSON.stringify(mig.c.c2)}, expected a sine with the output off`);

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

// ---------- keypad, knob, channels, menus, power ----------
const keys = JSON.parse(run(`(() => {
  const c = { t: 'F', gv: 2, wf: 'sine', val: 2.5, f: 1000, ofs: 0, ph: 0, dty: 50, sym: 50, out: 1 }, o = {};
  const press = (type, x) => FG.act(c, Object.assign({ type }, x));
  const typeNum = s => { for (const ch of s) press('key', { k: ch }); };
  const u = () => FG.uiOf(c);
  press('sk', { i: 1 }); typeNum('12.5'); o.buf = u().buf; press('sk', { i: 0 }); o.ampl = c.val;                         // 12.5 Vpp
  press('sk', { i: 0 }); typeNum('25'); press('sk', { i: 2 }); o.f1 = c.f;                                                // 25 Hz
  typeNum('3'); press('sk', { i: 1 }); o.f2 = c.f;                                                                       // 3 kHz
  press('sk', { i: 2 }); press('key', { k: 'pm' }); typeNum('1.5'); press('sk', { i: 0 }); o.ofs = c.ofs;                 // -1.5 V
  press('sk', { i: 1 }); typeNum('100'); press('knobclick'); o.cap = c.val;                                              // clamped to 30 Vpp
  press('sk', { i: 0 }); typeNum('1'); press('esc'); o.cleared = u().buf; o.fKept = c.f;
  o.dec0 = u().dec.freq; press('arrow', { d: -1 }); o.dec1 = u().dec.freq;
  c.f = 3000; o.turn = FG.turn(c, 2); o.fTurn = c.f;
  // a typed number is kept when the user moves on
  typeNum('7'); press('row', { i: 1 }); o.kept = c.f; o.keptSel = u().sel; o.keptBuf = u().buf;
  typeNum('9'); press('wavekey'); o.keptWave = c.val; press('wavekey');
  press('row', { i: 2 }); o.rowSel = u().sel; press('row', { i: 0 });
  // the Wave menu and the Utility menu
  press('wavekey'); o.menuOpen = u().menu; press('sk', { i: 2 }); o.wfMenu = c.wf; o.menuClosed = u().menu;           // third tab = Ramp
  press('wavekey'); press('utility'); o.menuUtil = u().menu;
  press('wavekey'); press('esc'); o.menuEsc = u().menu;
  press('wf', { m: 'dc' }); o.sel = u().sel; o.availDc = [0, 1, 2, 3].map(i => FG.avail(c, i));
  press('wf', { m: 'noise' }); o.availNoise = [0, 1, 2, 3].map(i => FG.avail(c, i));
  press('wf', { m: 'square' }); o.row3 = FG.rows(c)[3];
  press('wf', { m: 'ramp' }); o.row3r = FG.rows(c)[3];
  press('wf', { m: 'sine' }); o.row3s = FG.rows(c)[3];
  // two channels
  press('ch', { n: 2 }); o.ch = u().ch;
  press('sk', { i: 1 }); typeNum('4'); press('sk', { i: 0 }); o.c2val = c.c2.val; o.c1val = c.val;
  o.c2out0 = c.c2.out; o.rb2 = press('ch', { n: 2 }); o.c2out1 = c.c2.out;
  press('chpanel'); o.chBack = u().ch;
  o.rb1 = press('ch', { n: 1 }); o.c1outToggled = c.out; press('ch', { n: 1 });
  o.outBefore = c.out; o.rebuild = press('out'); o.outAfter = c.out; press('out');
  // the power button
  o.pwRebuild = press('power'); o.pwOff = c.pw; o.keyOff = press('key', { k: '5' }); o.bufOff = u().buf; press('power'); o.pwOn = c.pw;
  press('sk', { i: 4 }); o.reset = [c.val, c.f, c.ofs];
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
check(close(keys.kept, 7) && keys.keptSel === 1 && keys.keptBuf === '', `a typed 7 was not kept when moving to another row: f=${keys.kept}, row=${keys.keptSel}, buffer="${keys.keptBuf}"; expected 7 Hz, row 1, empty`);
check(close(keys.keptWave, 4.5), `a typed 9 was not kept when pressing Wave: peak amplitude ${keys.keptWave}, expected 4.5`);
check(keys.rowSel === 2, `tapping row 2 selected row ${keys.rowSel}`);
check(keys.menuOpen === 'wave' && keys.wfMenu === 'ramp' && keys.menuClosed === '', `the Wave menu: open=${keys.menuOpen}, third tab gave ${keys.wfMenu}, menu after choosing="${keys.menuClosed}"; expected wave, ramp, empty`);
check(keys.menuUtil === '' && keys.menuEsc === '', 'Utility or Back did not close the Wave menu');
check(JSON.stringify(keys.availDc) === '[false,false,true,false]', `DC: available ${keys.availDc}; only the offset should be left`);
check(keys.sel === 2, `after choosing DC the selected row is ${keys.sel}, expected the offset row 2`);
check(JSON.stringify(keys.availNoise) === '[false,true,true,false]', `noise: available ${keys.availNoise}, expected only amplitude and offset`);
check(keys.row3 === 'dty' && keys.row3r === 'sym' && keys.row3s === 'ph', `the fourth row is ${keys.row3}, ${keys.row3r}, ${keys.row3s}; expected dty, sym, ph`);
check(keys.ch === 2, `the CH2 key left channel ${keys.ch} on show`);
check(close(keys.c2val, 2) && close(keys.c1val, 4.5), `4 Vpp on channel 2 gave c2 ${keys.c2val} and left channel 1 at ${keys.c1val}; expected 2 and 4.5`);
check(keys.c2out0 === 0 && keys.rb2 === true && keys.c2out1 === 1, `pressing CH2 again: output ${keys.c2out0} to ${keys.c2out1}, rebuild ${keys.rb2}; expected 0 to 1 and a rebuild`);
check(keys.chBack === 1, `tapping the small panel of the other channel left channel ${keys.chBack} on show, expected 1`);
check(keys.rb1 === true && keys.c1outToggled === 0, `pressing CH1 again: output ${keys.c1outToggled}, rebuild ${keys.rb1}; expected 0 and a rebuild`);
check(keys.outBefore === 1 && keys.outAfter === 0 && keys.rebuild === true, 'the switch on the screen does not switch the output off and ask for a rebuild');
check(keys.pwRebuild === true && keys.pwOff === 0 && keys.keyOff === false && keys.bufOff === '' && keys.pwOn === 1, `the power button: off=${keys.pwOff}, a key while off gave ${keys.keyOff}/"${keys.bufOff}", on=${keys.pwOn}`);
check(close(keys.reset[0], 2.5) && close(keys.reset[1], 1000) && close(keys.reset[2], 0), `the Reset tab gave ${keys.reset}, expected 2.5, 1000, 0`);

// ---------- text of the settings ----------
const txt = JSON.parse(run(`(() => {
  const c = { t: 'F', gv: 2, wf: 'sine', val: 2.5, f: 1000, ofs: -1.5, ph: 90, dty: 25, sym: 50, out: 1 };
  const t = k => FG.PAR[k].text(c);
  const o = [t('freq'), t('ampl'), t('offs'), t('ph'), t('dty')];
  c.f = 25; o.push(t('freq'));
  return JSON.stringify(o);
})()`));
check(JSON.stringify(txt) === JSON.stringify(['1.0000 kHz', '5.000 Vpp', '-1.500 Vdc', '90.0 °', '25.0 %', '25.000 Hz']), `the screen texts are ${JSON.stringify(txt)}`);

// ---------- the digit that the knob changes ----------
const cur = JSON.parse(run(`(() => {
  const o = {};
  const t = (text, dec, scale) => {
    const r = FG.items(text, dec, scale), it = r.list[r.cur];
    return [r.cur, it ? it.ch : null, it ? !!it.dim : null, r.list.length];
  };
  o.k2 = t('1.0000 kHz', 2, 1000);   // a step of 100 Hz is the first decimal of the kHz value
  o.k3 = t('1.0000 kHz', 3, 1000);   // 1 kHz is the units digit
  o.k4 = t('1.0000 kHz', 4, 1000);   // 10 kHz: a dim zero is put in front
  o.hz0 = t('25.000 Hz', 0, 1);
  o.hzm1 = t('25.000 Hz', -1, 1);
  o.neg1 = t('-1.500 Vdc', 1, 1);    // the minus sign stays in front of the dim zero
  // every setting, every step, several values: the marked character is a digit
  const c = { t: 'F', gv: 2, wf: 'sine', val: 2.5, f: 1000, ofs: -1.5, ph: 90, dty: 25, sym: 50, out: 1 };
  const bad = [];
  for (const f of [0.1, 25, 999.999, 1000, 10000]) {
    c.f = f;
    for (const k of Object.keys(FG.PAR)) {
      const p = FG.PAR[k];
      for (let d = p.dec[0]; d <= p.dec[1]; d++) {
        const r = FG.items(p.text(c), d, p.scale(c));
        if (!(r.cur >= 0 && /[0-9]/.test(r.list[r.cur].ch))) bad.push(k + ' f=' + f + ' step=10^' + d);
      }
    }
  }
  o.bad = bad;
  return JSON.stringify(o);
})()`));
check(JSON.stringify(cur.k2) === JSON.stringify([2, '0', false, 10]), `step 100 Hz on 1.0000 kHz marks ${JSON.stringify(cur.k2)}, expected the first decimal [2,"0",false,10]`);
check(JSON.stringify(cur.k3) === JSON.stringify([0, '1', false, 10]), `step 1 kHz on 1.0000 kHz marks ${JSON.stringify(cur.k3)}, expected the units digit [0,"1",false,10]`);
check(JSON.stringify(cur.k4) === JSON.stringify([0, '0', true, 11]), `step 10 kHz on 1.0000 kHz marks ${JSON.stringify(cur.k4)}, expected a dim zero in front [0,"0",true,11]`);
check(JSON.stringify(cur.hz0) === JSON.stringify([1, '5', false, 9]) && JSON.stringify(cur.hzm1) === JSON.stringify([3, '0', false, 9]), `25.000 Hz: step 1 Hz marks ${JSON.stringify(cur.hz0)}, step 0.1 Hz marks ${JSON.stringify(cur.hzm1)}`);
check(JSON.stringify(cur.neg1) === JSON.stringify([1, '0', true, 11]), `step 10 V on -1.500 Vdc marks ${JSON.stringify(cur.neg1)}, expected a dim zero after the minus sign [1,"0",true,11]`);
check(cur.bad.length === 0, `the marked character is not a digit for: ${cur.bad.slice(0, 6).join('; ')}`);

// ---------- hooks into the solver ----------
run(`
  S.comps = [{ id: 1, t: 'F', x: 4, y: 9, r: 0, val: 5, f: 50, wf: 'sine', ofs: 0, gv: 2, out: 1 }, { id: 2, t: 'G', x: 1, y: 1, r: 0 }];
  build();
  S.t = 1 / 200 - 1e-4;
  step();
`);
check(run('net.els.filter(e => e.c.t === "F").length === 1 && net.els.find(e => e.c.t === "F").k === 2 && net.N === 3'), 'build() did not give channel 1 its own unknown (e.k, net.N)');
check(close(run('seen[0]'), 5), `step() should see the output at S.t + dt (sine peak 5 V), saw ${run('seen[0]')}`);
check(run('S.comps[0].val') === 5, 'step() did not restore the set amplitude');
// channel 2 is a second source in the netlist
run(`
  S.comps[0].c2.out = 1; S.comps[0].c2.val = 2; S.comps[0].c2.f = 50; S.comps[0].c2.wf = 'sine';
  build();
  S.t = 1 / 200 - 1e-4;
  step();
`);
check(run('JSON.stringify(net.els.filter(e => e.c.t === "F").map(e => e.k))') === '[2,3]' && run('net.N') === 4, 'channel 2 is not a second source with its own unknown in the netlist');
check(run('net.els.filter(e => e.c.t === "F" && e.c !== S.comps[0]).length === 1 && net.els.find(e => e.c !== S.comps[0] && e.c.t === "F").b === 2'), 'the source of channel 2 is not connected to the CH2 pin (e.e)');
check(close(run('seenSh[0]'), 2), `the source of channel 2 should see its own output (peak 2 V), saw ${run('seenSh[0]')}`);
check(run('S.comps[0].c2.val') === 2, 'step() changed the set amplitude of channel 2');
run('S.comps[0].out = 0; build();');
check(run('net.els.filter(e => e.c.t === "F").length === 1 && net.els.find(e => e.c.t === "F").c !== S.comps[0]'), 'with the output of channel 1 off only channel 2 should be left in the netlist');
run('S.comps[0].pw = 0; build();');
check(run('!net.els.some(e => e.c.t === "F")'), 'a generator that is powered off is still in the netlist');

// ---------- hit areas ----------
const at = (x, y) => run(`FG.controlAt({}, ${x}, ${y})`);
check((at(-118, -86.5) || {}).type === 'sk' && at(-118, -86.5).i === 0, 'the first tab under the screen is not found');
check((at(-14, -86.5) || {}).i === 4 && (at(12, -86.5) || {}).i === 5, 'the fifth and sixth tabs under the screen are not found');
check((at(-80, -150) || {}).type === 'row' && at(-80, -150).i === 0 && (at(-80, -108) || {}).i === 3, 'the rows of the screen are not found');
check((at(-82, -172) || {}).type === 'out', 'the switch on the screen is not found');
check((at(14, -140) || {}).type === 'chpanel', 'the small panel of the other channel is not found');
check((at(66, -99.5) || {}).k === '5' && (at(66, -73.5) || {}).k === '.' && (at(83, -73.5) || {}).k === 'pm' && (at(49, -112.5) || {}).k === '7', 'the keypad keys 7, 5, point and +/- are not found');
check((at(54, -177) || {}).type === 'esc' && (at(54, -163) || {}).type === 'wavekey' && (at(54, -149) || {}).type === 'utility', 'the Back, Wave and Utility keys are not found');
check((at(110, -112) || {}).type === 'ch' && at(110, -112).n === 1 && (at(110, -96) || {}).n === 2, 'the CH1 and CH2 keys are not found');
check((at(-112, -30) || {}).type === 'power', 'the power button is not found');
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
// the screen in its other states: a number being typed, the Wave menu open, channel 2 on show with its output on, power off
for (const [buf, menu, ch, pw] of [['12.5', '', 1, 1], ['', 'wave', 1, 1], ['', '', 2, 1], ['', 'wave', 2, 1], ['3', '', 2, 1], ['', '', 1, 0]]) {
  ctx.c = { t: 'F', x: 4, y: 9, r: 0, val: 2.5, f: 1234, wf: 'sine', ofs: 0, i: 0, v: 0, out: 1, pw, c2: { wf: 'square', val: 1, f: 50, ofs: 0, out: 1 } };
  run(`(() => { const u = FG.uiOf(c); u.buf = ${JSON.stringify(buf)}; u.menu = ${JSON.stringify(menu)}; u.ch = ${ch}; })()`);
  state.fallback = 0;
  try { run('real(c, 72, 36)'); } catch (e) { problems.push(`screen with buf="${buf}" menu="${menu}" ch=${ch} pw=${pw}: threw ${e.message}`); continue; }
  if (state.fallback) problems.push(`screen with buf="${buf}" menu="${menu}" ch=${ch} pw=${pw}: fell back to the built-in drawing`);
}
problems.push(...state.warnings);

if (problems.length) {
  console.error('Instruments check failed:');
  for (const p of [...new Set(problems)]) console.error('  - ' + p);
  process.exit(1);
}
console.log('Instruments OK: waveforms, keypad and knob, marked digit, channels and menus, power, screen texts, solver hooks, hit areas and drawing');
