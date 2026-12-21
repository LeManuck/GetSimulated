// Test of assets/js/instruments.js (the function generator) in a node:vm context with small stand-ins for the globals of
// core.js and app.js. It checks the waveforms, the knob mapping, the 7-segment number format, the hooks into build() and
// step(), the hit areas of the controls, and that the instrument is drawn (with pictures.js) in every mode, dead or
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
check(run('T.F && T.F.v === 5 && T.F.f === 50 && PIN.F.length === 2 && TC.F && IC.F && TH.F.Pr > 0'), 'tables T, PIN, TC, IC, TH have no entry for F');
check(run('PICKER.some(p => p[0] === "F")'), 'the Pick Parts entry is missing');

// ---------- waveforms ----------
const w = JSON.parse(run(`(() => {
  const c = { t: 'F', wf: 'dc', val: 5, f: 50, ofs: 1 }, o = {};
  o.dc = FG.wave(c, 0.123);
  c.wf = 'sine';  o.sine = [FG.wave(c, 0), FG.wave(c, 1 / 200), FG.wave(c, 3 / 200)];
  c.wf = 'square'; o.sq = [FG.wave(c, 1 / 400), FG.wave(c, 3 / 200)];
  c.wf = 'tri';   o.tri = [FG.wave(c, 1 / 200), FG.wave(c, 3 / 200), FG.wave(c, 0)];
  return JSON.stringify(o);
})()`));
check(close(w.dc, 5), `DC output ${w.dc}, expected 5 (the offset must not apply)`);
check(close(w.sine[0], 1) && close(w.sine[1], 6) && close(w.sine[2], -4), `sine ${w.sine}, expected 1, 6, -4`);
check(close(w.sq[0], 6) && close(w.sq[1], -4), `square ${w.sq}, expected 6, -4`);
check(close(w.tri[0], 6) && close(w.tri[1], -4) && close(w.tri[2], 1), `triangle ${w.tri}, expected 6, -4, 1`);

// ---------- knobs ----------
for (const [val, f, ofs] of [[12.34, 50, 2.5], [0, 0.1, -10], [30, 10000, 10], [7.07, 1234, -3.3], [29.99, 1, 0]]) {
  const r = JSON.parse(run(`(() => {
    const c = { val: ${val}, f: ${f}, ofs: ${ofs} }, before = JSON.stringify(c), o = {};
    for (const id of ['lvl', 'fine', 'frq', 'ofs']) { const t = FG.knobT[id](c); o[id] = t; FG.knobPut[id](c, t); }
    return JSON.stringify({ before: JSON.parse(before), after: c, o });
  })()`));
  check(close(r.after.val, r.before.val, 0.0051), `level ${val} changed to ${r.after.val} by turning the knobs to where they already are`);
  check(Math.abs(Math.log10(r.after.f / r.before.f)) < 0.003, `frequency ${f} changed to ${r.after.f}`);
  check(close(r.after.ofs, r.before.ofs, 0.051), `offset ${ofs} changed to ${r.after.ofs}`);
  for (const [id, t] of Object.entries(r.o)) check(t >= 0 && t <= 1, `knob ${id} position ${t} is outside 0..1`);
}
check(run('(() => { const c = { val: 5.5, f: 50, ofs: 0 }; FG.knobPut.lvl(c, 1); return c.val; })()') <= 30, 'the level knob went above 30 V');
check(run('(() => { const c = { val: 30, f: 50, ofs: 0 }; FG.knobPut.fine(c, 1); return c.val; })()') <= 30, 'the fine knob went above 30 V');

// ---------- display format ----------
for (const [x, s] of [[0, '0.000'], [12.34, '12.34'], [123.4, '123.4'], [1234, '1234'], [9.9996, '10.00'], [99999, '9999'], [-2.5, '2.500']]) {
  const got = run(`FG.fmt4(${x})`);
  check(got === s, `fmt4(${x}) = ${got}, expected ${s}`);
}
check(run('FG.fmtV(2) === "02.00" && FG.fmtV(30) === "30.00" && FG.fmtV(123) === "99.99"'), 'fmtV formats wrongly');

// ---------- hooks into the solver ----------
run(`
  S.comps = [{ id: 1, t: 'F', x: 4, y: 9, r: 0, val: 5, f: 50, wf: 'sine', ofs: 0 }, { id: 2, t: 'G', x: 1, y: 1, r: 0 }];
  build();
  S.t = 1 / 200 - 1e-4;
  step();
`);
check(run('net.els.find(e => e.c.t === "F").k === 2 && net.N === 3'), 'build() did not give the generator its own unknown (e.k, net.N)');
check(close(run('seen[0]'), 5), `step() should see the output at S.t + dt (sine peak 5 V), saw ${run('seen[0]')}`);
check(run('S.comps[0].val') === 5, 'step() did not restore the set level');

// ---------- hit areas ----------
check(run('FG.controlAt({}, 8, -80)').id === 'lvl', 'the LEVEL knob is not found at its centre');
check(run('FG.controlAt({}, 64, -48)').id === 'ofs', 'the OFFSET knob is not found at its centre');
check(run('FG.controlAt({}, 36, -74)').m === 'sine', 'the SIN button is not found');
check(run('FG.controlAt({}, 36, -120)') === null, 'the display must not be a control');
// lw() of core.js maps the local point (-40, -5) of a part with rotation 1 at grid (2, 3) to world (53, 32)
check(run('(() => { const l = FG.toLocal({ x: 2, y: 3, r: 1 }, 53, 32); return l[0] + "," + l[1]; })()') === '-40,-5', 'toLocal does not invert the rotation of lw()');

// ---------- drawing ----------
for (const wf of ['dc', 'sine', 'square', 'tri']) {
  for (const dead of [false, true]) {
    for (const r of [0, 1, 2, 3]) {
      ctx.c = { t: 'F', x: 4, y: 9, r, val: 12.5, f: 1234, wf, ofs: -2, i: 0.25, v: 12.5, dead };
      state.fallback = 0;
      state.ops = 0;
      try { run('real(c, 72, 36)'); } catch (e) { problems.push(`generator ${wf} dead=${dead} r=${r}: threw ${e.message}`); continue; }
      if (state.fallback) problems.push(`generator ${wf} dead=${dead} r=${r}: fell back to the built-in drawing`);
      else if (!state.ops) problems.push(`generator ${wf} dead=${dead} r=${r}: drew nothing`);
    }
  }
}
problems.push(...state.warnings);

if (problems.length) {
  console.error('Instruments check failed:');
  for (const p of [...new Set(problems)]) console.error('  - ' + p);
  process.exit(1);
}
console.log('Instruments OK: waveforms, knobs, display format, solver hooks, hit areas and drawing');
