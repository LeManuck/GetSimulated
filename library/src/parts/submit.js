// Public part submissions: turns a "Submit a part" issue into catalog components (workflow part-submissions.yml).
// The issue text is untrusted data: it is only parsed as JSON and validated with the catalog rules, never executed.
// Writes the accepted components (marked proposed) to library/parts/components/ and a comment text to REPLY_FILE; the
// workflow then rebuilds assets/js/parts.js, runs the solver checks and publishes.
//
// Env: ISSUE_BODY, ISSUE_NUMBER, ISSUE_AUTHOR, REPLY_FILE, DAILY_LIMIT (default 10 submitted parts per UTC day),
//      GITHUB_OUTPUT (set by Actions; gets accepted=CODE1,CODE2).
import fs from 'node:fs';
import path from 'node:path';
import { LIB, readJson, writeJson } from '../store.js';
import { loadCatalog, validateCatalog, parseJsonc, validateComponent, writeComponent, fieldsOf, modelOf } from '../catalog/catalog.js';

const body = (process.env.ISSUE_BODY || '').replace(/\r\n/g, '\n');
const number = String(process.env.ISSUE_NUMBER || '?').replace(/[^0-9?]/g, '');
const author = String(process.env.ISSUE_AUTHOR || 'unknown').replace(/[^A-Za-z0-9-]/g, '').slice(0, 39) || 'unknown';
const limit = Number(process.env.DAILY_LIMIT || 10);
const replyFile = process.env.REPLY_FILE || 'reply.md';
const MAX_PER_ISSUE = 5, MAX_CHARS = 20000;
const day = new Date().toISOString().slice(0, 10);

// Text that comes from the submission is shown inside a code block, so it cannot become links or mentions
const fence = lines => ['```', ...lines.map(l => String(l).replace(/`/g, "'").slice(0, 300)), '```'].join('\n');

function finish(accepted, text) {
  fs.writeFileSync(replyFile, text + '\n');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `accepted=${accepted.join(',')}\n`);
  console.log(`[submit] ${accepted.length ? 'accepted ' + accepted.join(', ') : 'nothing accepted'}`);
  process.exit(0);
}
const reject = (...lines) => finish([], ['Nothing was added.', '', fence(lines), '', 'Fix the part file and edit this issue: it is checked again automatically.'].join('\n'));

// The issue form puts the textarea under its label as "### Part file (.gspart)"
const m = body.match(/(?:^|\n)###\s+Part file[^\n]*\n([\s\S]*?)(?:\n###\s|$)/);
let text = m ? m[1].trim() : '';
text = text.replace(/^```[A-Za-z]*\n/, '').replace(/\n```$/, '').trim();
if (!text || text === '_No response_') reject('No part file found. Paste the content of the .gspart file into the "Part file" box.');
if (text.length > MAX_CHARS) reject('The part file is too large.');

let data;
try { data = parseJsonc(text); } catch (e) { reject('Invalid JSON: ' + e.message); }
const list = Array.isArray(data) ? data : [data];
if (!list.length || list.length > MAX_PER_ISSUE) reject(`A submission holds 1 to ${MAX_PER_ISSUE} parts.`);

const cat = loadCatalog();
const errors = [], accepted = [], seen = new Set();
for (const [i, c] of list.entries()) {
  const id = c && typeof c === 'object' && !Array.isArray(c) ? c._id : undefined;
  const tag = typeof id === 'string' ? id : `#${i + 1}`;
  if (typeof id !== 'string') { errors.push(`${tag}: missing "_id" (the part code, for example "BC639")`); continue; }
  if (Object.hasOwn(cat.components, id) || seen.has(id)) { errors.push(`${tag}: this code is already in the catalog`); continue; }
  seen.add(id);
  // Only the part values are taken over: no review flags, no other private keys
  const comp = {};
  for (const [k, v] of Object.entries(c)) {
    if (k.startsWith('_') || k === 'reviewed' || k === 'proposed' || k === '__proto__') continue;
    comp[k] = v;
  }
  const kind = cat.kinds[comp.kind];
  if (kind && fieldsOf(kind, modelOf(cat, comp)).proposed) comp.proposed = true;
  comp._source = `issue #${number} by @${author}`;
  const problems = validateComponent(id, comp, cat);
  if (problems.length) errors.push(...problems.map(p => `${tag}: ${p}`));
  else accepted.push([id, comp]);
}
if (errors.length) reject(...errors);

const statePath = path.join(LIB, 'data/submissions.json');
const state = readJson(statePath, { day, count: 0 });
const used = state.day === day ? state.count : 0;
if (used + accepted.length > limit) reject(`The daily limit of ${limit} submitted parts was reached. Please try again tomorrow.`);

for (const [id, comp] of accepted) cat.components[id] = comp;
const problems = validateCatalog(cat);
if (problems.length) reject(...problems);

for (const [id, comp] of accepted) writeComponent(cat, id, comp);
writeJson(statePath, { day, count: used + accepted.length });

const ids = accepted.map(([id]) => id);
finish(ids, [
  `Added to the catalog: ${ids.map(id => `\`${id}\``).join(', ')}.`,
  '',
  'The part is marked as **proposed**: its values have not been checked against a datasheet yet. It appears on the site after the next deploy, about a minute from now. Thank you!',
].join('\n'));
