// Part catalog build: validates library/parts/ and regenerates assets/js/parts.js.
//   node src/catalog/build.js            validate, then write assets/js/parts.js
//   node src/catalog/build.js --validate validate only (CI)
//   node src/catalog/build.js --check    validate and fail when assets/js/parts.js is out of date
import fs from 'node:fs';
import { loadCatalog, validateCatalog, renderPartsJs, partEntry, PARTS_JS } from './catalog.js';

const mode = process.argv.includes('--check') ? 'check' : process.argv.includes('--validate') ? 'validate' : 'write';
const cat = loadCatalog();
const errors = validateCatalog(cat);
if (errors.length) {
  console.error('Catalog problems:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

const count = Object.keys(cat.components).length;
const out = renderPartsJs(cat);

// The in-page import (userparts.js) builds PARTDB entries with partEntry(); make sure that agrees with the generated
// parts.js for every catalog component, so an imported part behaves exactly like a catalog part.
const stable = v => (Array.isArray(v) ? v.map(stable)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])])) : v);
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
const generated = new Function(`${out}\nreturn PARTDB;`)();
const mismatch = [];
for (const [id, c] of Object.entries(cat.components)) {
  const { table, shape, key, entry } = partEntry(cat, id, c);
  const found = shape === 'array' ? (generated[table] || []).some(e => same(e, entry)) : same(generated[table]?.[key], entry);
  if (!found) mismatch.push(id);
}
if (mismatch.length) {
  console.error(`PartCheck.partEntry disagrees with the generated parts.js for: ${mismatch.join(', ')}`);
  process.exit(1);
}

if (mode === 'validate') {
  console.log(`Catalog OK: ${count} components, ${Object.keys(cat.kinds).length} kinds, ${Object.keys(cat.templates).length} templates`);
} else if (mode === 'check') {
  if (fs.readFileSync(PARTS_JS, 'utf8') !== out) {
    console.error('assets/js/parts.js is out of date. Run: cd library && node src/catalog/build.js');
    process.exit(1);
  }
  console.log(`Catalog OK: ${count} components, assets/js/parts.js is up to date`);
} else {
  const changed = !fs.existsSync(PARTS_JS) || fs.readFileSync(PARTS_JS, 'utf8') !== out;
  if (changed) fs.writeFileSync(PARTS_JS, out);
  console.log(`Catalog OK: ${count} components; assets/js/parts.js ${changed ? 'regenerated' : 'already up to date'}`);
}
