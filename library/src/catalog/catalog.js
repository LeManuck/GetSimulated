// GetSimulated part catalog: loads the JSON files in library/parts/, validates them against the kind and model
// definitions and renders assets/js/parts.js (PARTDB). Shared by the build script, the CI check, the proposal job and the
// review marker.
//
// library/parts/
//   kinds/       what a kind of component is (package, pins, type, status flags) and which model it uses by default
//   models/      how a kind behaves in the solver: the values a part provides for that behaviour and the constants that are
//                fixed inside the solver. A component file can choose a model with "model"; left out means the default.
//   packages/    physical packages (TO92, TO220) and the power range allowed for them
//   components/  one JSON file per component, named after its id (BC547.json, led-red.json, cap-elco.json)
//   templates/   copy-ready, commented examples per kind; they are validated too, so they cannot go stale
// Files may contain // comments (they are stripped before parsing).
import fs from 'node:fs';
import path from 'node:path';
import { LIB, ROOT } from '../store.js';

export const DIR = path.join(LIB, 'parts');
export const PARTS_JS = path.join(ROOT, 'assets/js/parts.js');
// Characters and words that must not appear in text that is written into a source file
export const BAD_TEXT = /https?:|www\.|[<>`'"\\]|ignore|instruction|prompt/i;

// JSON with // line comments. A // inside a string is kept.
export function parseJsonc(text) {
  let out = '', inStr = false, esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      out += ch;
      if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; out += ch; continue; }
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    out += ch;
  }
  return JSON.parse(out);
}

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

// ---------- kinds, models and fields ----------
const modelsOfKind = (cat, kind) => Object.values(cat.models).filter(m => Array.isArray(m.kinds) && m.kinds.includes(kind)).map(m => m.model);

// The model a component uses: its own "model" or the default of its kind
export const modelOf = (cat, comp) => cat.models[comp.model ?? cat.kinds[comp.kind]?.defaultModel];

// Fields of a component = the fields of its kind with the fields of its model spliced in at the "@model" position
export function fieldsOf(kind, model) {
  const out = {};
  for (const [name, spec] of Object.entries(kind.fields || {})) {
    if (name === '@model') Object.assign(out, model?.fields || {});
    else out[name] = spec;
  }
  return out;
}

// ---------- validation ----------
const within = (v, [a, b]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
export const rangeIn = (r, bounds) => Array.isArray(r) && r.length === 2 && within(r[0], bounds) && within(r[1], bounds) && r[0] <= r[1];
export const pinsIn = (pins, letters) => typeof pins === 'string' && pins.length === 3 && [...pins].sort().join('') === [...letters].sort().join('');

// Returns a message when the value is wrong, otherwise null
function checkField(spec, v, comp, cat) {
  if (spec.boolean) return typeof v === 'boolean' ? null : 'must be true or false';
  if (spec.enum) {
    const list = spec.enum === '@packages' ? Object.keys(cat.packages) : spec.enum === '@models' ? modelsOfKind(cat, comp.kind) : spec.enum;
    return list.includes(v) ? null : `must be one of ${list.join(', ')}`;
  }
  if (spec.pins) return pinsIn(v, spec.pins) ? null : `must be three letters, a permutation of ${spec.pins}`;
  if (spec.number) {
    const range = spec.number === '@package.pmax' ? cat.packages[comp.package]?.pmax : spec.number;
    if (!range) return 'cannot be checked because the package is unknown';
    return within(v, range) ? null : `must be a number between ${range[0]} and ${range[1]}`;
  }
  if (spec.range) {
    if (!rangeIn(v, spec.range)) return `must be [min, max] with ${spec.range[0]} <= min <= max <= ${spec.range[1]}`;
    const c = spec.contains ? comp[spec.contains] : undefined;
    if (typeof c === 'number' && (c < v[0] * 0.99 || c > v[1] * 1.01)) return `${spec.contains} must lie inside the range`;
    return null;
  }
  if (spec.groups) {
    const g = spec.groups;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return 'must be an object of [min, max] pairs';
    const keys = Object.keys(v);
    if (!keys.length || keys.length > g.max) return `must hold 1 to ${g.max} groups`;
    const re = new RegExp(g.name);
    for (const k of keys) {
      if (!re.test(k)) return `invalid group name "${k}"`;
      if (!rangeIn(v[k], g.range)) return `group ${k} must be [min, max] within ${g.range.join(' to ')}`;
    }
    return null;
  }
  if (spec.text) {
    const t = spec.text;
    return typeof v === 'string' && v.length >= t.min && v.length <= t.max && !BAD_TEXT.test(v)
      ? null : `must be ${t.min} to ${t.max} characters without quotes, links or markup`;
  }
  return null;
}

// Returns a list of problems (empty when the component is valid)
export function validateComponent(id, comp, cat) {
  if (!comp || typeof comp !== 'object' || Array.isArray(comp)) return ['not a JSON object'];
  const kind = cat.kinds[comp.kind];
  if (!kind || !kind.fields) return [`unknown kind "${comp.kind}"`];
  const modelId = comp.model ?? kind.defaultModel;
  const model = cat.models[modelId];
  if (!model || !modelsOfKind(cat, comp.kind).includes(modelId)) {
    return [`unknown model "${modelId}" for kind ${comp.kind} (available: ${modelsOfKind(cat, comp.kind).join(', ') || 'none'})`];
  }
  const fields = fieldsOf(kind, model);
  const p = [];
  if (!new RegExp(kind.idPattern).test(id)) p.push(`id "${id}" does not match ${kind.idPattern}`);
  for (const key of Object.keys(comp)) {
    if (key !== 'kind' && !key.startsWith('_') && !(key in fields)) p.push(`unknown field "${key}" for kind ${comp.kind} with model ${modelId}`);
  }
  for (const [name, spec] of Object.entries(fields)) {
    const v = comp[name];
    if (v === undefined) {
      if (spec.required) p.push(`missing field "${name}"`);
      continue;
    }
    const bad = checkField(spec, v, comp, cat);
    if (bad) p.push(`${name}: ${bad}`);
  }
  return p;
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
    if (pk.package !== name) errors.push(`packages/${name}.json: "package" must be "${name}"`);
    if (!Array.isArray(pk.pmax) || pk.pmax.length !== 2) errors.push(`packages/${name}.json: "pmax" must be [min, max]`);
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
const jsonVal = v => (v !== null && typeof v === 'object'
  ? JSON.stringify(v).replace(/,/g, ', ').replace(/:/g, ': ').replace(/^\{/, '{ ').replace(/\}$/, ' }')
  : JSON.stringify(v));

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
  return `${HEADER.join('\n')}\nconst PARTDB = {\n  schema: 1,\n\n${sections.join(',\n\n')}\n};\n${FOOTER}`;
}
