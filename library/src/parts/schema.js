// Rules for transistor entries in assets/js/parts.js. Used by the CI check (check.js) and by the part proposal job
// (propose.js). Ranges are deliberately wide: they catch obviously wrong values (a gain of 5, a 400 W TO-92), not
// datasheet differences.
export const TYPES = ['npn', 'pnp', 'nmos', 'pmos'];
export const PACKAGES = ['TO92', 'TO220'];
// Part codes are 3 to 12 upper-case letters and digits and may start with a digit (2N3904, 2N7000)
export const CODE_RE = /^[A-Z0-9]{3,12}$/;
// Gain group names, for example A, B, C or 16, 25, 40
export const GROUP_RE = /^[A-Z0-9-]{1,6}$/;

export const isBjt = type => type === 'npn' || type === 'pnp';

const LEGS = { npn: 'BCE', pnp: 'BCE', nmos: 'GDS', pmos: 'GDS' };
const RANGE = { hfe: [20, 1000], vth: [0.5, 6], k: [0.001, 50], vgmax: [8, 30] };
const HFE_BOUNDS = [20, 2000]; // limits for the ends of a gain range or group
const PMAX = { TO92: [0.2, 1.5], TO220: [0.5, 5] };
// Characters and words that must not appear in text that is written into a source file
const BAD_TEXT = /https?:|www\.|[<>`'"\\]|ignore|instruction|prompt/i;

export const legsFor = type => LEGS[type];

// The three leg letters must be a permutation of the letters for this kind (B, C, E or G, D, S)
export const pinsOk = (pins, type) =>
  typeof pins === 'string' && pins.length === 3 && [...pins].sort().join('') === [...LEGS[type]].sort().join('');

const within = (v, [a, b]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

export const noteOk = s => typeof s === 'string' && s.length >= 8 && s.length <= 80 && !BAD_TEXT.test(s);

// A gain range is [min, max] with both ends inside the bounds and min <= max
export const rangeOk = r => Array.isArray(r) && r.length === 2 && within(r[0], HFE_BOUNDS) && within(r[1], HFE_BOUNDS) && r[0] <= r[1];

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
    if (e.hfeRange !== undefined) {
      if (!rangeOk(e.hfeRange)) p.push('hfeRange must be [min, max] with 20 <= min <= max <= 2000');
      else if (e.hfe < e.hfeRange[0] * 0.99 || e.hfe > e.hfeRange[1] * 1.01) p.push('hfe must lie inside hfeRange');
    }
    if (e.hfeGroups !== undefined) {
      const g = e.hfeGroups;
      const keys = g && typeof g === 'object' && !Array.isArray(g) ? Object.keys(g) : [];
      if (!keys.length || keys.length > 6) p.push('hfeGroups must hold 1 to 6 groups');
      for (const k of keys) {
        if (!GROUP_RE.test(k)) p.push(`hfeGroups: invalid group name ${k}`);
        else if (!rangeOk(g[k])) p.push(`hfeGroups: group ${k} must be [min, max] with 20 <= min <= max <= 2000`);
      }
    }
  } else {
    for (const key of ['vth', 'k', 'vgmax']) {
      if (!within(e[key], RANGE[key])) p.push(`${key} must be between ${RANGE[key].join(' and ')}`);
    }
    if (e.hfeRange !== undefined || e.hfeGroups !== undefined) p.push('gain fields are only for bipolar parts');
  }
  if (!noteOk(e.note)) p.push('note must be 8 to 80 characters without quotes, links or markup');
  return p;
}
