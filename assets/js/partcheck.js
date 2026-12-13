// GetSimulated: part check. The rules that decide whether a part file is valid, shared by the Node build scripts
// (library/src/catalog/catalog.js) and the browser import (userparts.js), so both accept exactly the same files.
// Pure functions without file or DOM access: the catalog is passed in as { kinds, models, packages }.
// Loaded in the browser after parts.js (which carries PARTSCHEMA) and before userparts.js and core.js.
const PartCheck = (() => {
  // Characters and words that must not appear in text that is written into a source file or a page
  const BAD_TEXT = /https?:|www\.|[<>`'"\\]|ignore|instruction|prompt/i;

  // JSON with // line comments. A // inside a string is kept. A leading byte order mark is ignored.
  function parseJsonc(text) {
    text = String(text).replace(/^\uFEFF/, '');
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

  // ---------- kinds, models and fields ----------
  const modelsOfKind = (cat, kind) => Object.values(cat.models).filter(m => Array.isArray(m.kinds) && m.kinds.includes(kind)).map(m => m.model);

  // The model a component uses: its own "model" or the default of its kind
  const modelOf = (cat, comp) => cat.models[comp.model ?? cat.kinds[comp.kind]?.defaultModel];

  // Fields of a component = the fields of its kind with the fields of its model spliced in at the "@model" position
  function fieldsOf(kind, model) {
    const out = {};
    for (const [name, spec] of Object.entries(kind.fields || {})) {
      if (name === '@model') Object.assign(out, model?.fields || {});
      else out[name] = spec;
    }
    return out;
  }

  // ---------- validation ----------
  const within = (v, [a, b]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
  const rangeIn = (r, bounds) => Array.isArray(r) && r.length === 2 && within(r[0], bounds) && within(r[1], bounds) && r[0] <= r[1];
  const pinsIn = (pins, letters) => typeof pins === 'string' && pins.length === 3 && [...pins].sort().join('') === [...letters].sort().join('');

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
  function validateComponent(id, comp, cat) {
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

  // ---------- PARTDB entry ----------
  // The PARTDB entry of a valid component, the same one that renderPartsJs (catalog.js) writes to parts.js:
  //   table  the PARTDB table (transistors, diodes, leds, capacitors)
  //   shape  'object' (entry stored under key) or 'array' (entry appended)
  //   key    id without the kind's prefix (cap-elco -> elco)
  //   entry  the values: the fields of the kind and model that are not meta fields, plus "model" when it is not the default
  // build.js checks that this agrees with the generated parts.js for every catalog component.
  function partEntry(cat, id, comp) {
    const k = cat.kinds[comp.kind];
    const entry = {};
    if (k.shape === 'array' && k.idAs) entry[k.idAs] = id;
    if (comp.model && comp.model !== k.defaultModel) entry.model = comp.model;
    for (const [n, s] of Object.entries(fieldsOf(k, modelOf(cat, comp)))) {
      if (!s.meta && comp[n] !== undefined) entry[n] = comp[n];
    }
    return {
      table: k.table,
      shape: k.shape,
      key: k.idPrefix && id.startsWith(k.idPrefix) ? id.slice(k.idPrefix.length) : id,
      entry
    };
  }

  return { BAD_TEXT, parseJsonc, modelsOfKind, modelOf, fieldsOf, rangeIn, pinsIn, validateComponent, partEntry };
})();

// Node.js (build scripts) can require this file; in the browser it is a plain global.
if (typeof module !== 'undefined' && module.exports) module.exports = PartCheck;
