// Smoke test: run every experiment in the headless solver. Exits with code 1 if any experiment fails.
import { runAll } from './experiments.js';

const results = runAll();
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}`);
  console.log('   measured:', JSON.stringify(r.measured));
  console.log('   expected:', JSON.stringify(r.expected));
  if (r.error) console.log('   error   :', r.error);
}
const failed = results.filter(r => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} experiments passed`);
process.exit(failed ? 1 : 0);
