// Marks proposed parts as reviewed after a proposal pull request was merged. The review checklist in the pull request is
// the maintainer's statement that the part was checked against its datasheet: only codes whose box is ticked
// ("- [x] **CODE**") are changed; unticked boxes stay `proposed`. Also records the change at the top of LOG.md.
//
// Env: PR_BODY (text of the merged pull request), PR_NUMBER, GITHUB_OUTPUT (set by Actions).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, LIB, readJson, writeJson } from '../store.js';
import { CODE_RE } from './schema.js';
import { loadCatalog, validateCatalog, renderPartsJs, writeComponent, PARTS_JS } from '../catalog/catalog.js';

const body = process.env.PR_BODY || '';
const pr = process.env.PR_NUMBER || '?';
const day = new Date().toISOString().slice(0, 10);

const codesOf = re => [...body.matchAll(re)].map(m => m[1]).filter(c => CODE_RE.test(c));
const ticked = codesOf(/^\s*[-*]\s+\[[xX]\]\s+\*\*([A-Z0-9]{3,12})\*\*/gm);
const unticked = codesOf(/^\s*[-*]\s+\[ \]\s+\*\*([A-Z0-9]{3,12})\*\*/gm);
if (!ticked.length) { console.log('[reviewed] no ticked checklist items; nothing to do.'); process.exit(0); }

// 1. library/parts/components/<CODE>.json: proposed -> reviewed, then regenerate assets/js/parts.js
const cat = loadCatalog();
const done = [];
for (const code of ticked) {
  const c = cat.components[code];
  if (c && c.proposed === true) {
    delete c.proposed;
    c.reviewed = true;
    writeComponent(cat, code, c);
    done.push(code);
  }
}
if (!done.length) { console.log('[reviewed] the ticked parts are not marked as proposed; nothing to do.'); process.exit(0); }
const errors = validateCatalog(cat);
if (errors.length) throw new Error('catalog invalid after marking: ' + errors.join('; '));
fs.writeFileSync(PARTS_JS, renderPartsJs(cat));

// 2. library/data/part-state.json
const statePath = path.join(LIB, 'data/part-state.json');
const state = readJson(statePath, { parts: {} });
for (const code of done) state.parts[code] = { ...(state.parts[code] || {}), status: 'reviewed', reviewed: day };
writeJson(statePath, state);

// 3. LOG.md: new entry directly below the rule block (after the first "---" separator)
const logPath = path.join(ROOT, 'LOG.md');
const log = fs.readFileSync(logPath, 'utf8');
const entry = [
  `## ${day}: ${done.join(', ')} marked as reviewed (pull request #${pr})`,
  '**Changes** (automatic, `.github/workflows/part-reviewed.yml`; files: `library/parts/components/*.json`, `assets/js/parts.js`, `library/data/part-state.json`)',
  `- The review checklist of the merged proposal pull request was ticked for ${done.join(', ')} (leg order and parameters checked against the datasheet by the maintainer), so \`proposed\` was replaced by \`reviewed: true\` in the component file.`,
  '',
  '**Notes**',
  `- Unticked items stay proposed: ${unticked.length ? unticked.join(', ') : 'none'}.`,
  '',
  '---',
  '',
].join('\n');
const marker = '\n---\n\n';
const at = log.indexOf(marker);
if (at < 0) throw new Error('LOG.md separator not found');
const cut = at + marker.length;
fs.writeFileSync(logPath, log.slice(0, cut) + entry + log.slice(cut));

console.log(`[reviewed] marked as reviewed: ${done.join(', ')}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'changed=true\n');
