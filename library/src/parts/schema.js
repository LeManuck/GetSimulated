// Rules for transistor entries, derived from the kind and model definitions in library/parts/ (kinds/bjt.json, kinds/
// mosfet.json and models/bjt-ebers-moll.json) so that there is one source of truth. Used by the CI check (check.js), the
// solver bench and the part proposal job (propose.js). Ranges are deliberately wide: they catch obviously wrong values (a
// gain of 5, a 400 W TO-92), not datasheet differences.
import { loadCatalog, validateComponent, pinsIn, rangeIn, BAD_TEXT } from '../catalog/catalog.js';

const cat = loadCatalog();
const bjt = cat.kinds.bjt, mos = cat.kinds.mosfet;
const gain = cat.models['bjt-ebers-moll'].fields;

export const TYPES = [...bjt.fields.type.enum, ...mos.fields.type.enum];
export const PACKAGES = Object.keys(cat.packages);
// Part codes are 3 to 12 upper-case letters and digits and may start with a digit (2N3904, 2N7000)
export const CODE_RE = new RegExp(bjt.idPattern);
// Gain group names, for example A, B, C or 16, 25, 40
export const GROUP_RE = new RegExp(gain.hfeGroups.groups.name);

export const isBjt = type => bjt.fields.type.enum.includes(type);
export const legsFor = type => (isBjt(type) ? bjt : mos).fields.pins.pins;

// The three leg letters must be a permutation of the letters for this kind (B, C, E or G, D, S)
export const pinsOk = (pins, type) => pinsIn(pins, legsFor(type));

export const noteOk = s => typeof s === 'string' && s.length >= bjt.fields.note.text.min && s.length <= bjt.fields.note.text.max && !BAD_TEXT.test(s);

// A gain range is [min, max] with both ends inside the bounds and min <= max
export const rangeOk = r => rangeIn(r, gain.hfeRange.range);

// Returns a list of problems (empty when the entry is valid). The entry has the fields of a component file without "kind".
export function validateEntry(code, e) {
  const type = e && e.type;
  const kind = TYPES.includes(type) ? (isBjt(type) ? 'bjt' : 'mosfet') : null;
  if (!kind) return ['unknown type'];
  return validateComponent(code, { kind, ...e }, cat);
}
