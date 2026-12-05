// CI check for the part library (assets/js/parts.js): schema rules for every transistor, the driven / not-driven solver
// bench, and basic sanity for diodes, LED colours and capacitor types. Exits with code 1 on any problem.
import { createRequire } from 'node:module';
import { validateEntry } from './schema.js';
import { exerciseTransistor } from './bench.js';

const db = createRequire(import.meta.url)('../../../assets/js/parts.js');
let failed = 0;
const fail = (name, problems) => { failed++; console.log(`FAIL  ${name}`); for (const p of problems) console.log(`      - ${p}`); };

for (const [code, e] of Object.entries(db.transistors)) {
  const problems = validateEntry(code, e);
  if (problems.length) { fail(code, problems); continue; }
  const r = exerciseTransistor(code, e);
  if (!r.ok) { fail(code, r.problems); continue; }
  console.log(`PASS  ${code} (${e.type} ${e.package} ${e.pins}${e.proposed ? ', proposed' : ''}): driven ${JSON.stringify(r.on)}, off ${JSON.stringify(r.off)}`);
}

for (const d of db.diodes) {
  const ok = /^[A-Z0-9]{3,12}$/.test(d.code) && d.vf > 0.1 && d.vf < 1.5;
  if (ok) console.log(`PASS  diode ${d.code}`); else fail(`diode ${d.code}`, ['code or forward voltage out of range']);
}
for (const l of db.leds) {
  const ok = typeof l.name === 'string' && l.vf > 1 && l.vf < 4.5;
  if (ok) console.log(`PASS  led ${l.name}`); else fail(`led ${l.name}`, ['name or forward voltage out of range']);
}
for (const [k, c] of Object.entries(db.capacitors)) {
  const ok = typeof c.name === 'string' && typeof c.short === 'string' && typeof c.polarized === 'boolean' && c.vmax > 0;
  if (ok) console.log(`PASS  capacitor ${k}`); else fail(`capacitor ${k}`, ['missing field or invalid working voltage']);
}

console.log(failed ? `\n${failed} problem(s) found` : '\nAll part checks passed');
process.exit(failed ? 1 : 0);
