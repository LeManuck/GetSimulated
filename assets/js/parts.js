// GetSimulated: part library.
// Data only: no solver or UI code lives here. Loaded before core.js, which builds its lookup tables from PARTDB.
// Adding a part of an existing kind means adding one entry below; nothing else needs to change.
//
// Transistors (key = part code)
//   type      npn | pnp | nmos | pmos
//   package   TO92 | TO220
//   pins      leg order from top to bottom as drawn. Equals left-to-right when the part is viewed from the flat side
//             (TO-92) or the front (TO-220). B/G = control, C/D = upper side of the symbol, E/S = lower side.
//   hfe       typical DC current gain, used by default (BJT only)
//   hfeRange  optional [min, max] gain from the datasheet (BJT only). The inspector offers the minimum and the maximum.
//   hfeGroups optional gain groups from the datasheet, for example { A: [110, 220], B: [200, 450] } (BJT only). The
//             inspector offers each group; the simulated gain is the middle of the group's range (geometric mean).
//   vth       gate threshold voltage in V (MOSFET only)
//   k         square-law constant in A/V^2, derived from the datasheet Rds(on) (MOSFET only)
//   vgmax     maximum gate-source voltage in V (MOSFET only)
//   pmax      maximum power without a heatsink in W (typical datasheet value, not a guarantee)
//   note      one-line description shown in the inspector (English source text, translated at display time)
//   reviewed  optional; true once pin order and parameters were checked against a datasheet
//   proposed  optional; true on entries added by the scheduled proposal job (library/src/parts/propose.js) until a
//             person has checked them against a datasheet. When the proposal pull request is merged with its review
//             box ticked, .github/workflows/part-reviewed.yml replaces it with reviewed: true automatically.
//
// The rules for an entry are enforced by library/src/parts/schema.js and the solver bench in CI
// (cd library && node src/parts/check.js).
//
// Diodes: code and typical forward voltage at about 10 mA.
// LEDs: colour name and typical forward voltage.
// Capacitor types: display names, polarity and maximum working voltage.
const PARTDB = {
  schema: 1,

  transistors: {
    '2N3904': { type: 'npn', package: 'TO92', pins: 'EBC', hfe: 150, hfeRange: [100, 300], pmax: 0.625, note: 'General-purpose NPN, Ic max 200 mA' },
    'BC547': { type: 'npn', package: 'TO92', pins: 'CBE', hfe: 250, hfeRange: [110, 800], hfeGroups: { 'A': [110, 220], 'B': [200, 450], 'C': [420, 800] }, pmax: 0.5, note: 'General-purpose NPN, Ic max 100 mA' },
    'BC337': { type: 'npn', package: 'TO92', pins: 'CBE', hfe: 250, hfeRange: [100, 630], hfeGroups: { '16': [100, 250], '25': [160, 400], '40': [250, 630] }, pmax: 0.625, note: 'NPN, Ic max 800 mA' },
    'PN2222A': { type: 'npn', package: 'TO92', pins: 'EBC', hfe: 200, hfeRange: [100, 300], pmax: 0.625, note: 'NPN, Ic max 600 mA' },
    'TIP31C': { type: 'npn', package: 'TO220', pins: 'BCE', hfe: 50, pmax: 2, note: 'Power NPN, Ic max 3 A (2 W without heatsink)' },
    '2N3906': { type: 'pnp', package: 'TO92', pins: 'EBC', hfe: 120, hfeRange: [100, 300], pmax: 0.625, note: 'General-purpose PNP, Ic max 200 mA' },
    'BC557': { type: 'pnp', package: 'TO92', pins: 'CBE', hfe: 250, hfeRange: [125, 800], hfeGroups: { 'A': [125, 250], 'B': [220, 475], 'C': [420, 800] }, pmax: 0.5, note: 'General-purpose PNP, Ic max 100 mA' },
    'TIP32C': { type: 'pnp', package: 'TO220', pins: 'BCE', hfe: 50, pmax: 2, note: 'Power PNP, Ic max 3 A (2 W without heatsink)' },
    '2N7000': { type: 'nmos', package: 'TO92', pins: 'SGD', vth: 2.1, k: 0.0127, vgmax: 20, pmax: 0.4, note: 'N-channel MOSFET, Id max 200 mA' },
    'BS170': { type: 'nmos', package: 'TO92', pins: 'DGS', vth: 2.1, k: 0.0127, vgmax: 20, pmax: 0.83, note: 'N-channel MOSFET, Id max 500 mA' },
    'IRLZ44N': { type: 'nmos', package: 'TO220', pins: 'GDS', vth: 1.7, k: 6.9, vgmax: 16, pmax: 2, note: 'Logic-level N-channel MOSFET, Id max 47 A' },
    'IRF540N': { type: 'nmos', package: 'TO220', pins: 'GDS', vth: 3, k: 1.6, vgmax: 20, pmax: 2, note: 'N-channel MOSFET, Id max 33 A' },
    'IRF9540N': { type: 'pmos', package: 'TO220', pins: 'GDS', vth: 3, k: 0.6, vgmax: 20, pmax: 2, note: 'P-channel MOSFET, Id max 23 A' },
    // >>> proposed-parts (entries between these markers are written by library/src/parts/propose.js; do not remove the markers)
    'BC548': { type: 'npn', package: 'TO92', pins: 'CBE', hfe: 295, hfeRange: [110, 800], hfeGroups: { 'A': [110, 220], 'B': [200, 450], 'C': [420, 800] }, pmax: 0.5, note: 'General-purpose NPN, Ic max 100 mA', reviewed: true },
    // <<< proposed-parts
  },

  diodes: [
    { code: '1N4148', vf: 0.72 },
    { code: '1N4007', vf: 0.68 },
    { code: '1N5819', vf: 0.3 },
    { code: 'BAT54', vf: 0.4 }
  ],

  leds: [
    { name: 'Red', vf: 1.8 },
    { name: 'Yellow', vf: 2 },
    { name: 'Green', vf: 2.1 },
    { name: 'Blue', vf: 3 }
  ],

  capacitors: {
    elco: { name: 'Electrolytic', short: 'Elco', polarized: true, vmax: 16 },
    cer: { name: 'Ceramic', short: 'Ceramic', polarized: false, vmax: 50 },
    tan: { name: 'Tantalum', short: 'Tantalum', polarized: true, vmax: 10 },
    film: { name: 'Film / Mylar', short: 'Film', polarized: false, vmax: 63 }
  }
};

// Node.js (headless tests) can require this file; in the browser it is a plain global.
if (typeof module !== 'undefined' && module.exports) module.exports = PARTDB;
