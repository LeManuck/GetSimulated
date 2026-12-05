// Rules for transistor entries in assets/js/parts.js. Used by the CI check (check.js) and by the part proposal job
// (propose.js). Ranges are deliberately wide: they catch obviously wrong values (a gain of 5, a 400 W TO-92), not
// datasheet differences.
export const TYPES = ['npn', 'pnp', 'nmos', 'pmos'];
export const PACKAGES = ['TO92', 'TO220'];
// Part codes are 3 to 12 upper-case letters and digits and may start with a digit (2N3904, 2N7000)
export const CODE_RE = /^[A-Z0-9]{3,12}$/;

export const isBjt = type => type === 'npn' || type === 'pnp';

const LEGS = { npn: 'BCE', pnp: 'BCE', nmos: 'GDS', pmos: 'GDS' };
const RANGE = { hfe: [20, 1000], vth: [0.5, 6], k: [0.001, 50], vgmax: [8, 30] };
const PMAX = { TO92: [0.2, 1.5], TO220: [0.5, 5] };
// Characters and words that must not appear in text that is written into a source file
const BAD_TEXT = /https?:|www\.|[<>`'"\\]|ignore|instruction|prompt/i;

export const legsFor = type => LEGS[type];

// The three leg letters must be a permutation of the letters for this kind (B, C, E or G, D, S)
export const pinsOk = (pins, type) =>
  typeof pins === 'string' && pins.length === 3 && [...pins].sort().join('') === [...LEGS[type]].sort().join('');

const within = (v, [a, b]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

export const noteOk = s => typeof s === 'string' && s.length >= 8 && s.length <= 80 && !BAD_TEXT.test(s);

// Returns a list of problems (empty when the entry is valid)
export function validateEntry(code, e) {
  if (!CODE_RE.test(code)) return ['invalid part code'];
  if (!e || typeof e !== 'object') return ['entry is not an object'];
  if (!TYPES.includes(e.type)) return ['unknown type'];
  if (!PACKAGES.includes(e.package)) return ['unknown package'];
  const p = [];
  if (!pinsOk(e.pins, e.type)) p.push(`pins must be a permutation of ${LEGS[e.type]}`);
  if (!within(e.pmax, PMAX[e.package])) p.push(`pmax must be between ${PMAX[e.package].join(' and ')} W for ${e.package}`);
  if (isBjt(e.type)) {
    if (!within(e.hfe, RANGE.hfe)) p.push(`hfe must be between ${RANGE.hfe.join(' and ')}`);
  } else {
    for (const key of ['vth', 'k', 'vgmax']) {
      if (!within(e[key], RANGE[key])) p.push(`${key} must be between ${RANGE[key].join(' and ')}`);
    }
  }
  if (!noteOk(e.note)) p.push('note must be 8 to 80 characters without quotes, links or markup');
  return p;
}
