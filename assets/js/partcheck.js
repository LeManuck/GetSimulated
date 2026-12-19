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

  // ---------- pictures ----------
  // A picture is a list of drawing steps for the Picture view (pictures.js draws them). Coordinates are pixels in the
  // part's own frame: x runs along the legs from the pin ends towards the body, y across them; a part with three legs has
  // them at y = -24, 0 and 24, a part with two leads has them on y = 0 from x = 0 to x = 72. Only the steps and keys
  // below are allowed, so a picture can never carry anything but shapes with bounded numbers and colours.
  //   legs      three legs (transistors); optional bend/spread make the outer legs converge towards the body
  //   leads     two leads on y = 0 (a, b = where the body starts and ends, to = the other pin)
  //   box, circle, ellipse, polygon   filled and/or outlined shapes
  //   polyline, line                  outlines only
  //   text      @code = the part code, @type = NPN / PNP / N-MOS / P-MOS, or up to 16 plain characters
  // A fill is a colour or a linear / radial gradient; a stroke is { color, width }.
  const HEXCOL = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
  const RGBACOL = /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(?:0|1|0?\.\d{1,3})\s*\)$/;
  const isColor = v => typeof v === 'string' && (HEXCOL.test(v) || (RGBACOL.test(v) && RGBACOL.exec(v).slice(1, 4).every(n => +n <= 255)));
  const PTX = [-20, 160], PTY = [-60, 60], GEO = [-160, 160];

  const validPts = (p, [min, max]) => Array.isArray(p) && p.length >= min && p.length <= max &&
    p.every(q => Array.isArray(q) && q.length === 2 && within(q[0], PTX) && within(q[1], PTY));
  const validStroke = s => !!s && typeof s === 'object' && !Array.isArray(s) &&
    Object.keys(s).every(k => k === 'color' || k === 'width') && isColor(s.color) && (s.width === undefined || within(s.width, [0.2, 6]));
  function validGrad(g) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) return false;
    if (!Object.keys(g).every(k => k === 'grad' || k === 'radial' || k === 'stops')) return false;
    if (!!g.grad === !!g.radial) return false;
    const geo = g.grad
      ? Array.isArray(g.grad) && g.grad.length === 4 && g.grad.every(n => within(n, GEO))
      : Array.isArray(g.radial) && g.radial.length === 3 && within(g.radial[0], GEO) && within(g.radial[1], GEO) && within(g.radial[2], [0.5, 160]);
    if (!geo || !Array.isArray(g.stops) || g.stops.length < 2 || g.stops.length > 5) return false;
    let last = 0;
    return g.stops.every(s => {
      const ok = Array.isArray(s) && s.length === 2 && within(s[0], [0, 1]) && s[0] >= last && isColor(s[1]);
      if (ok) last = s[0];
      return ok;
    });
  }

  const DX = { req: true, num: PTX }, DY = { req: true, num: PTY };
  const FILL = { fill: true }, STROKE = { stroke: true }, GLOW = { bool: true };
  const DRAW = {
    legs: { to: { req: true, num: [10, 60] }, color: { col: true }, width: { num: [1, 5] }, bend: { num: [0, 60] }, spread: { num: [4, 24] } },
    leads: { a: { req: true, num: [0, 160] }, b: { req: true, num: [0, 160] }, to: { req: true, num: [10, 160] }, color: { col: true }, width: { num: [1, 5] } },
    box: { x: DX, y: DY, w: { req: true, num: [1, 120] }, h: { req: true, num: [1, 120] }, r: { rad: true }, fill: FILL, stroke: STROKE, glow: GLOW },
    circle: { x: DX, y: DY, r: { req: true, num: [0.5, 60] }, fill: FILL, stroke: STROKE, glow: GLOW },
    ellipse: { x: DX, y: DY, rx: { req: true, num: [0.5, 60] }, ry: { req: true, num: [0.5, 60] }, fill: FILL, stroke: STROKE, glow: GLOW },
    polygon: { points: { req: true, pts: [3, 32] }, fill: FILL, stroke: STROKE },
    polyline: { points: { req: true, pts: [2, 32] }, stroke: { req: true, stroke: true } },
    line: { x1: DX, y1: DY, x2: DX, y2: DY, stroke: { req: true, stroke: true } },
    text: { x: DX, y: DY, size: { num: [4, 16] }, fill: { col: true }, text: { str: true }, bold: { bool: true } }
  };
  const SHAPES = ['box', 'circle', 'ellipse', 'polygon'];

  function checkDrawValue(rule, x) {
    if (rule.num) return within(x, rule.num) ? null : `must be a number between ${rule.num[0]} and ${rule.num[1]}`;
    if (rule.col) return isColor(x) ? null : 'must be a colour like #1a2b3c or rgba(255,255,255,.12)';
    if (rule.fill) return isColor(x) || validGrad(x) ? null : 'must be a colour or a gradient { "grad": [x1, y1, x2, y2] or "radial": [x, y, r], "stops": [[0, colour], [1, colour]] }';
    if (rule.stroke) return validStroke(x) ? null : 'must be { "color": colour, "width": 0.2 to 6 }';
    if (rule.pts) return validPts(x, rule.pts) ? null : `must be ${rule.pts[0]} to ${rule.pts[1]} points [x, y]`;
    if (rule.bool) return typeof x === 'boolean' ? null : 'must be true or false';
    if (rule.rad) {
      return within(x, [0, 60]) || (Array.isArray(x) && x.length === 4 && x.every(n => within(n, [0, 60])))
        ? null : 'must be a number or four numbers (top-left, top-right, bottom-right, bottom-left) between 0 and 60';
    }
    if (rule.str) {
      return typeof x === 'string' && /^(?:@code|@type|[A-Za-z0-9 .+-]{1,16})$/.test(x)
        ? null : 'must be @code, @type or up to 16 letters, digits, spaces, . + -';
    }
    return null;
  }

  // Returns a message when the picture is wrong, otherwise null. mode 'three' = a part with three legs (exactly one
  // "legs" step, no "leads"), mode 'two' = a part with two leads (exactly one "leads" step, no "legs").
  function checkDrawing(v, mode = 'three') {
    if (!Array.isArray(v) || v.length < 1 || v.length > 40) return 'must be a list of 1 to 40 drawing steps';
    let legs = 0, leads = 0;
    for (const [i, s] of v.entries()) {
      const at = `step ${i + 1}`;
      if (!s || typeof s !== 'object' || Array.isArray(s)) return `${at}: must be an object`;
      const spec = Object.hasOwn(DRAW, s.op) ? DRAW[s.op] : null;
      if (!spec) return `${at}: unknown "op" (use ${Object.keys(DRAW).join(', ')})`;
      for (const k of Object.keys(s)) {
        if (k !== 'op' && !Object.hasOwn(spec, k)) return `${at}: unknown key "${k}" for ${s.op}`;
      }
      for (const [k, rule] of Object.entries(spec)) {
        if (s[k] === undefined) {
          if (rule.req) return `${at}: ${s.op} needs "${k}"`;
          continue;
        }
        const bad = checkDrawValue(rule, s[k]);
        if (bad) return `${at}: ${k} ${bad}`;
      }
      if (SHAPES.includes(s.op) && s.fill === undefined && s.stroke === undefined) return `${at}: ${s.op} needs "fill" or "stroke"`;
      if (s.op === 'legs') legs++;
      if (s.op === 'leads') leads++;
    }
    if (mode === 'two') return leads === 1 && legs === 0 ? null : 'must contain exactly one "leads" step and no "legs" step';
    return legs === 1 && leads === 0 ? null : 'must contain exactly one "legs" step and no "leads" step';
  }

  // Returns a message when the value is wrong, otherwise null
  function checkField(spec, v, comp, cat) {
    if (spec.boolean) return typeof v === 'boolean' ? null : 'must be true or false';
    if (spec.drawing) return checkDrawing(v, spec.drawing === 'two' ? 'two' : 'three');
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

  // Returns a list of problems of a package file (empty when it is valid)
  function validatePackage(id, pk) {
    if (!pk || typeof pk !== 'object' || Array.isArray(pk)) return ['not a JSON object'];
    const p = [];
    if (pk.package !== id) p.push(`"package" must be "${id}"`);
    if (!Array.isArray(pk.pmax) || pk.pmax.length !== 2) p.push('"pmax" must be [min, max]');
    if (pk.drawing !== undefined) {
      const bad = checkDrawing(pk.drawing, 'three');
      if (bad) p.push(`drawing: ${bad}`);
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

  return { BAD_TEXT, parseJsonc, modelsOfKind, modelOf, fieldsOf, rangeIn, pinsIn, checkDrawing, validateComponent, validatePackage, partEntry };
})();

// Node.js (build scripts) can require this file; in the browser it is a plain global.
if (typeof module !== 'undefined' && module.exports) module.exports = PartCheck;
