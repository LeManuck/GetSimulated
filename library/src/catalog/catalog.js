// GetSimulated part catalog: loads the JSON files in library/parts/, validates them against the kind and model
// definitions and renders assets/js/parts.js (PARTDB and PARTSCHEMA). Shared by the build script, the CI check, the
// proposal job and the review marker.
//
// library/parts/
//   kinds/       what a kind of component is (package, pins, type, status flags) and which model it uses by default
//   models/      how a kind behaves in the solver: the values a part provides for that behaviour and the constants that are
//                fixed inside the solver. A component file can choose a model with "model"; left out means the default.
//   packages/    physical packages (TO92, TO220), the power range allowed for them and their picture ("drawing")
//   components/  one JSON file per component, named after its id (BC547.json, led-red.json, cap-elco.json)
//   templates/   copy-ready, commented examples per kind; they are validated too, so they cannot go stale
// Files may contain // comments (they are stripped before parsing).
//
// The validation rules live in assets/js/partcheck.js, which the browser loads too (the in-page import of user parts),
// so that the build and the browser accept exactly the same files.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { LIB, ROOT } from '../store.js';

const PartCheck = createRequire(import.meta.url)(path.join(ROOT, 'assets/js/partcheck.js'));
export const { BAD_TEXT, parseJsonc, modelOf, fieldsOf, rangeIn, pinsIn, validateComponent, validatePackage, partEntry } = PartCheck;
const { modelsOfKind } = PartCheck;

export const DIR = path.join(LIB, 'parts');
export const PARTS_JS = path.join(ROOT, 'assets/js/parts.js');

function readDir(sub, suffix, errors) {
  const dir = path.join(DIR, sub), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith(suffix)) continue;
    try {
      out[f.slice(0, -suffix.length)] = parseJsonc(fs.readFileSync(path.join(dir, f), 'utf8'));
    } catch (e) {
      errors.push(`${sub}/${f}: invalid JSON (${e.message})`);
    }
  }
  return out;
}

export function loadCatalog() {
  const errors = [];
  return {
    kinds: readDir('kinds', '.json', errors),
    models: readDir('models', '.json', errors),
    packages: readDir('packages', '.json', errors),
    components: readDir('components', '.json', errors),
    templates: readDir('templates', '.template.json', errors),
    errors,
  };
}

// Returns a list of error messages for the whole catalog (empty when everything is valid)
export function validateCatalog(cat) {
  const errors = [...cat.errors];
  for (const [name, k] of Object.entries(cat.kinds)) {
    if (k.kind !== name) errors.push(`kinds/${name}.json: "kind" must be "${name}"`);
    for (const key of ['table', 'shape', 'idPattern', 'fields', 'defaultModel']) {
      if (k[key] === undefined) errors.push(`kinds/${name}.json: missing "${key}"`);
    }
    if (k.defaultModel && !modelsOfKind(cat, name).includes(k.defaultModel)) {
      errors.push(`kinds/${name}.json: defaultModel "${k.defaultModel}" is not a model for this kind`);
    }
  }
  for (const [name, m] of Object.entries(cat.models)) {
    if (m.model !== name) errors.push(`models/${name}.json: "model" must be "${name}"`);
    if (!Array.isArray(m.kinds) || !m.kinds.length) errors.push(`models/${name}.json: "kinds" must list at least one kind`);
    else for (const k of m.kinds) if (!cat.kinds[k]) errors.push(`models/${name}.json: unknown kind "${k}"`);
    if (!m.fields || typeof m.fields !== 'object') errors.push(`models/${name}.json: missing "fields"`);
  }
  for (const [name, pk] of Object.entries(cat.packages)) {
    for (const m of validatePackage(name, pk)) errors.push(`packages/${name}.json: ${m}`);
  }
  for (const [id, c] of Object.entries(cat.components)) {
    for (const m of validateComponent(id, c, cat)) errors.push(`components/${id}.json: ${m}`);
  }
  for (const [name, t] of Object.entries(cat.templates)) {
    if (!t._id) { errors.push(`templates/${name}.template.json: missing "_id"`); continue; }
    for (const m of validateComponent(t._id, t, cat)) errors.push(`templates/${name}.template.json: ${m}`);
  }
  return errors;
}

// ---------- component files ----------
// Values on one line: ranges, groups and lists of steps. Spacing is added outside strings only, so a colour such as
// rgba(255,255,255,.12) is never changed.
const jsonVal = v => {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(jsonVal).join(', ')}]`;
  return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${jsonVal(x)}`).join(', ')} }`;
};

// Stable, readable JSON for a component file: "kind" first, then the fields in the order of the kind definition, with
// ranges and groups on one line. Comments in an existing file are not kept.
export function formatComponent(cat, comp) {
  const fields = fieldsOf(cat.kinds[comp.kind], modelOf(cat, comp));
  const keys = ['kind', ...Object.keys(fields).filter(k => comp[k] !== undefined)];
  for (const k of Object.keys(comp)) if (!keys.includes(k)) keys.push(k);
  return `{\n${keys.map(k => `  ${JSON.stringify(k)}: ${jsonVal(comp[k])}`).join(',\n')}\n}\n`;
}

export function writeComponent(cat, id, comp) {
  fs.mkdirSync(path.join(DIR, 'components'), { recursive: true });
  fs.writeFileSync(path.join(DIR, 'components', `${id}.json`), formatComponent(cat, comp));
}

// ---------- assets/js/parts.js ----------
const HEADER = [
  '// GetSimulated: part library. GENERATED FILE: do not edit by hand.',
  '// Source: library/parts/ (one JSON file per component in components/, field definitions in kinds/, physical packages',
  '// in packages/, copy-ready examples in templates/). See library/parts/README.md.',
  '// Regenerate with: cd library && node src/catalog/build.js   (done automatically when library/parts changes)',
  '// Loaded before core.js, which builds its lookup tables from PARTDB.',
];
const FOOTER = [
  '',
  '// Node.js (headless tests) can require this file; in the browser it is a plain global.',
  "if (typeof module !== 'undefined' && module.exports) module.exports = PARTDB;",
  '',
].join('\n');
const TABLES = ['transistors', 'diodes', 'leds', 'capacitors'];

const q = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
function val(v) {
  if (typeof v === 'string') return q(v);
  if (Array.isArray(v)) return `[${v.map(val).join(', ')}]`;
  if (v !== null && typeof v === 'object') return `{ ${Object.entries(v).map(([k, x]) => `${q(k)}: ${val(x)}`).join(', ')} }`;
  return String(v);
}

const byOrder = (a, b) => (a[1].order ?? 1e6) - (b[1].order ?? 1e6) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

// The kind, model and package definitions and the catalog components as data, for the in-page import of user parts
// (userparts.js uses it with partcheck.js to validate a file and to offer the existing parts as a starting point) and
// for the pictures of the packages (pictures.js). PARTDB above is derived from the same files; build.js checks that
// PartCheck.partEntry agrees with it.
function schemaBlock(cat) {
  const data = { kinds: cat.kinds, models: cat.models, packages: cat.packages, components: cat.components };
  return [
    '',
    '// Part schema for the in-page import of user parts (userparts.js) and the package pictures (pictures.js): definitions of',
    '// kinds, models and packages, and the catalog components as source data. Not used by the solver.',
    `const PARTSCHEMA = ${JSON.stringify(data, null, 1)};`,
    '',
  ].join('\n');
}

// The model is written to PARTDB only when a component chose one other than the default of its kind (so the simulator
// can switch on it); otherwise the output stays as small as before.
export function renderPartsJs(cat) {
  const sections = TABLES.map(table => {
    const entries = Object.entries(cat.components).filter(([, c]) => cat.kinds[c.kind]?.table === table).sort(byOrder);
    const kind = Object.values(cat.kinds).find(k => k.table === table);
    const isArray = kind?.shape === 'array';
    const lines = entries.map(([id, c]) => {
      const k = cat.kinds[c.kind];
      const short = k.idPrefix && id.startsWith(k.idPrefix) ? id.slice(k.idPrefix.length) : id;
      const fields = Object.entries(fieldsOf(k, modelOf(cat, c))).filter(([n, s]) => !s.meta && c[n] !== undefined).map(([n]) => `${n}: ${val(c[n])}`);
      if (c.model && c.model !== k.defaultModel) fields.unshift(`model: ${q(c.model)}`);
      if (isArray) return `    { ${[...(k.idAs ? [`${k.idAs}: ${q(id)}`] : []), ...fields].join(', ')} }`;
      return `    ${k.keyQuote ? q(short) : short}: { ${fields.join(', ')} }`;
    });
    const [open, close] = isArray ? ['[', ']'] : ['{', '}'];
    return lines.length ? `  ${table}: ${open}\n${lines.join(',\n')}\n  ${close}` : `  ${table}: ${open}${close}`;
  });
  return `${HEADER.join('\n')}\nconst PARTDB = {\n  schema: 1,\n\n${sections.join(',\n\n')}\n};\n${schemaBlock(cat)}${FOOTER}`;
}
