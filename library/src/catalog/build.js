// Part catalog build: validates library/parts/ and regenerates assets/js/parts.js.
//   node src/catalog/build.js            validate, then write assets/js/parts.js
//   node src/catalog/build.js --validate validate only (CI)
//   node src/catalog/build.js --check    validate and fail when assets/js/parts.js is out of date
import fs from 'node:fs';
import { loadCatalog, validateCatalog, renderPartsJs, PARTS_JS } from './catalog.js';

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
