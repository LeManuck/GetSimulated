// Smoke test: jalankan semua eksperimen di solver headless. Keluar dengan kode 1 bila ada yang gagal.
import { runAll } from './experiments.js';

const results = runAll();
for (const r of results) {
  console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.id}`);
  console.log('   terukur :', JSON.stringify(r.measured));
  console.log('   harapan :', JSON.stringify(r.expected));
  if (r.error) console.log('   error   :', r.error);
}
const gagal = results.filter(r => !r.ok).length;
console.log(`\n${results.length - gagal}/${results.length} eksperimen lulus`);
process.exit(gagal ? 1 : 0);
