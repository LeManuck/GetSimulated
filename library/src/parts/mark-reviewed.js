// Marks proposed parts as reviewed after a proposal pull request was merged. The review checklist in the pull request is
// the maintainer's statement that the part was checked against its datasheet: only codes whose box is ticked
// ("- [x] **CODE**") are changed; unticked boxes stay `proposed`. Also records the change at the top of LOG.md.
//
// Env: PR_BODY (text of the merged pull request), PR_NUMBER, GITHUB_OUTPUT (set by Actions).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, LIB, readJson, writeJson } from '../store.js';
import { CODE_RE } from './schema.js';

const body = process.env.PR_BODY || '';
const pr = process.env.PR_NUMBER || '?';
const day = new Date().toISOString().slice(0, 10);

const codesOf = re => [...body.matchAll(re)].map(m => m[1]).filter(c => CODE_RE.test(c));
const ticked = codesOf(/^\s*[-*]\s+\[[xX]\]\s+\*\*([A-Z0-9]{3,12})\*\*/gm);
const unticked = codesOf(/^\s*[-*]\s+\[ \]\s+\*\*([A-Z0-9]{3,12})\*\*/gm);
if (!ticked.length) { console.log('[reviewed] no ticked checklist items; nothing to do.'); process.exit(0); }

// 1. assets/js/parts.js: proposed: true -> reviewed: true on the entry line of each ticked code
const PARTS_JS = path.join(ROOT, 'assets/js/parts.js');
const lines = fs.readFileSync(PARTS_JS, 'utf8').split('\n');
const done = [];
for (const code of ticked) {
  const i = lines.findIndex(l => l.trimStart().startsWith(`'${code}':`));
  if (i >= 0 && lines[i].includes('proposed: true')) {
    lines[i] = lines[i].replace('proposed: true', 'reviewed: true');
    done.push(code);
  }
}
if (!done.length) { console.log('[reviewed] the ticked parts are not marked as proposed; nothing to do.'); process.exit(0); }
fs.writeFileSync(PARTS_JS, lines.join('\n'));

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
  '**Changes** (automatic, `.github/workflows/part-reviewed.yml`; files: `assets/js/parts.js`, `library/data/part-state.json`)',
  `- The review checklist of the merged proposal pull request was ticked for ${done.join(', ')} (leg order and parameters checked against the datasheet by the maintainer), so \`proposed: true\` became \`reviewed: true\`.`,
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
