// Smoke test of assets/js/pictures.js: loads it into a node:vm context with a recording canvas and draws every kind of
// component (every transistor code, diode, capacitor type, LED on and off, switch open and closed, rotated and not).
// It fails when a drawing throws (pictures.js then falls back to the built-in drawing) or draws nothing. It cannot judge
// how a picture looks; that is checked by eye in the browser. The browser globals that app.js and core.js provide are
// replaced by small stand-ins with the same names.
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
const ctx = vm.createContext({ cx, state, console: { warn: (...a) => state.warnings.push(a.map(String).join(' ')) } });

vm.runInContext(js('parts.js'), ctx, { filename: 'parts.js' });
vm.runInContext(`
  const TR = {};
  for (const [k, e] of Object.entries(PARTDB.transistors)) TR[k] = { k: e.type, pk: e.package };
  const TR_DEF = 'BC547';
  const BC = ['#111', '#7a4a21', '#d32f2f', '#f57c00', '#fbc02d', '#2e7d32', '#1976d2', '#7b1fa2', '#808080', '#fff'];
  const LED = () => '255,59,59';
  const fmt = (v, u) => v + u;
  const T = { J: { nm: PARTDB.diodes.map(d => d.code), p: PARTDB.diodes.map(d => d.vf) } };
  const capKey = c => c.ct || 'elco';
  function real() { state.fallback++; }
`, ctx);
vm.runInContext(js('pictures.js'), ctx, { filename: 'pictures.js' });

const D = require_diodes();
function require_diodes() { return vm.runInContext('PARTDB.diodes', ctx); }

const comps = [
  { name: 'resistor 1k', c: { t: 'R', val: 1000 } },
  { name: 'resistor 4.7', c: { t: 'R', val: 4.7 } },
  { name: 'resistor 0.47', c: { t: 'R', val: 0.47 } },
  { name: 'resistor 2.2M', c: { t: 'R', val: 2.2e6 } },
  { name: 'LED on', c: { t: 'D', val: 2.1, i: 0.02 } },
  { name: 'LED off', c: { t: 'D', val: 1.8, i: 0 } },
  ...D.map(d => ({ name: 'diode ' + d.code, c: { t: 'J', val: d.vf } })),
  { name: 'battery', c: { t: 'V', val: 9 } },
  { name: 'AC source', c: { t: 'A', val: 5, f: 50 } },
  ...['elco', 'cer', 'tan', 'film'].map(ct => ({ name: 'capacitor ' + ct, c: { t: 'C', val: 1e-5, ct } })),
  { name: 'inductor', c: { t: 'L', val: 1e-3 } },
  { name: 'switch on', c: { t: 'S', on: true } },
  { name: 'switch off', c: { t: 'S', on: false } },
  ...Object.keys(vm.runInContext('PARTDB.transistors', ctx)).map(ct => ({ name: 'transistor ' + ct, c: { t: 'Q', ct } })),
];

const problems = [];
for (const { name, c } of comps) {
  for (const r of [0, 1, 2, 3]) {
    ctx.c = Object.assign({}, c, { r });
    state.fallback = 0;
    state.ops = 0;
    try { vm.runInContext('real(c, 72, 36)', ctx); } catch (e) { problems.push(`${name} (r=${r}): threw ${e.message}`); continue; }
    if (state.fallback) problems.push(`${name} (r=${r}): fell back to the built-in drawing`);
    else if (!state.ops) problems.push(`${name} (r=${r}): drew nothing`);
  }
}
problems.push(...state.warnings);

if (problems.length) {
  console.error('Pictures check failed:');
  for (const p of [...new Set(problems)]) console.error('  - ' + p);
  process.exit(1);
}
console.log(`Pictures OK: ${comps.length} components drawn in 4 rotations`);
