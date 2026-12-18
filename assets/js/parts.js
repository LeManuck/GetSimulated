// GetSimulated: part library. GENERATED FILE: do not edit by hand.
// Source: library/parts/ (one JSON file per component in components/, field definitions in kinds/, physical packages
// in packages/, copy-ready examples in templates/). See library/parts/README.md.
// Regenerate with: cd library && node src/catalog/build.js   (done automatically when library/parts changes)
// Loaded before core.js, which builds its lookup tables from PARTDB.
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
    'BC548': { type: 'npn', package: 'TO92', pins: 'CBE', hfe: 295, hfeRange: [110, 800], hfeGroups: { 'A': [110, 220], 'B': [200, 450], 'C': [420, 800] }, pmax: 0.5, note: 'General-purpose NPN, Ic max 100 mA', reviewed: true }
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

// Part schema for the in-page import of user parts (userparts.js) and the package pictures (pictures.js): definitions of
// kinds, models and packages, and the catalog components as source data. Not used by the solver.
const PARTSCHEMA = {
 "kinds": {
  "bjt": {
   "kind": "bjt",
   "title": "Bipolar junction transistor (NPN, PNP)",
   "table": "transistors",
   "shape": "object",
   "keyQuote": true,
   "idPattern": "^[A-Z0-9]{3,12}$",
   "defaultModel": "bjt-ebers-moll",
   "fields": {
    "type": {
     "required": true,
     "enum": [
      "npn",
      "pnp"
     ],
     "doc": "Polarity of the transistor."
    },
    "package": {
     "required": true,
     "enum": "@packages",
     "doc": "Physical package; one of the files in library/parts/packages/."
    },
    "pins": {
     "required": true,
     "pins": "BCE",
     "doc": "Leg order from top to bottom as drawn, three letters B, C, E in some order. Equals left to right when the part is viewed from the flat side (TO-92) or the front (TO-220)."
    },
    "@model": true,
    "pmax": {
     "required": true,
     "number": "@package.pmax",
     "doc": "Maximum power in watts without a heatsink; the allowed range depends on the package."
    },
    "note": {
     "required": true,
     "text": {
      "min": 8,
      "max": 80
     },
     "doc": "One-line English description shown in the inspector. No quotes, links or markup."
    },
    "drawing": {
     "drawing": true,
     "doc": "Optional picture for the Picture view: a list of drawing steps (legs, box, circle, ellipse, polygon, polyline, line, text; fills may be gradients) that replaces the picture of the package. See library/parts/IMPORT.md."
    },
    "model": {
     "meta": true,
     "enum": "@models",
     "doc": "Which behaviour model the simulator uses (library/parts/models/). Optional: left out means the default model of the kind."
    },
    "order": {
     "meta": true,
     "number": [
      1,
      1000
     ],
     "doc": "Optional sort position in lists; parts without it come last, sorted by code."
    },
    "reviewed": {
     "boolean": true,
     "doc": "true once the leg order and values were checked against the datasheet."
    },
    "proposed": {
     "boolean": true,
     "doc": "true on entries added by the proposal job until they are reviewed."
    }
   }
  },
  "capacitor": {
   "kind": "capacitor",
   "title": "Capacitor type",
   "table": "capacitors",
   "shape": "object",
   "keyQuote": false,
   "idPrefix": "cap-",
   "idPattern": "^cap-[a-z]{2,12}$",
   "defaultModel": "capacitor-ideal",
   "fields": {
    "name": {
     "required": true,
     "text": {
      "min": 2,
      "max": 24
     },
     "doc": "English type name shown in the inspector (translated through lang-id.js)."
    },
    "short": {
     "required": true,
     "text": {
      "min": 2,
      "max": 12
     },
     "doc": "Short name used in canvas labels."
    },
    "@model": true,
    "model": {
     "meta": true,
     "enum": "@models",
     "doc": "Which behaviour model the simulator uses (library/parts/models/). Optional: left out means the default model of the kind."
    },
    "order": {
     "meta": true,
     "number": [
      1,
      1000
     ],
     "doc": "Optional sort position in lists; the first type is the default one."
    },
    "reviewed": {
     "boolean": true,
     "doc": "true once the values were checked."
    },
    "proposed": {
     "boolean": true,
     "doc": "true on entries added by the proposal job until they are reviewed."
    }
   }
  },
  "diode": {
   "kind": "diode",
   "title": "Diode",
   "table": "diodes",
   "shape": "array",
   "idAs": "code",
   "idPattern": "^[A-Z0-9]{3,12}$",
   "defaultModel": "diode-shockley",
   "fields": {
    "@model": true,
    "model": {
     "meta": true,
     "enum": "@models",
     "doc": "Which behaviour model the simulator uses (library/parts/models/). Optional: left out means the default model of the kind."
    },
    "order": {
     "meta": true,
     "number": [
      1,
      1000
     ],
     "doc": "Optional sort position in lists; the first diode is the default one."
    },
    "reviewed": {
     "boolean": true,
     "doc": "true once the value was checked against the datasheet."
    },
    "proposed": {
     "boolean": true,
     "doc": "true on entries added by the proposal job until they are reviewed."
    }
   }
  },
  "led": {
   "kind": "led",
   "title": "LED colour",
   "table": "leds",
   "shape": "array",
   "idPrefix": "led-",
   "idPattern": "^led-[a-z]{3,12}$",
   "defaultModel": "led-shockley",
   "fields": {
    "name": {
     "required": true,
     "text": {
      "min": 2,
      "max": 20
     },
     "doc": "English colour name shown in the inspector (translated through lang-id.js)."
    },
    "@model": true,
    "model": {
     "meta": true,
     "enum": "@models",
     "doc": "Which behaviour model the simulator uses (library/parts/models/). Optional: left out means the default model of the kind."
    },
    "order": {
     "meta": true,
     "number": [
      1,
      1000
     ],
     "doc": "Optional sort position in lists; the first colour is the default one."
    },
    "reviewed": {
     "boolean": true,
     "doc": "true once the value was checked."
    },
    "proposed": {
     "boolean": true,
     "doc": "true on entries added by the proposal job until they are reviewed."
    }
   }
  },
  "mosfet": {
   "kind": "mosfet",
   "title": "MOSFET (N-channel, P-channel)",
   "table": "transistors",
   "shape": "object",
   "keyQuote": true,
   "idPattern": "^[A-Z0-9]{3,12}$",
   "defaultModel": "mosfet-level1",
   "fields": {
    "type": {
     "required": true,
     "enum": [
      "nmos",
      "pmos"
     ],
     "doc": "Channel type."
    },
    "package": {
     "required": true,
     "enum": "@packages",
     "doc": "Physical package; one of the files in library/parts/packages/."
    },
    "pins": {
     "required": true,
     "pins": "GDS",
     "doc": "Leg order from top to bottom as drawn, three letters G, D, S in some order. Equals left to right when the part is viewed from the flat side (TO-92) or the front (TO-220)."
    },
    "@model": true,
    "pmax": {
     "required": true,
     "number": "@package.pmax",
     "doc": "Maximum power in watts without a heatsink; the allowed range depends on the package."
    },
    "note": {
     "required": true,
     "text": {
      "min": 8,
      "max": 80
     },
     "doc": "One-line English description shown in the inspector. No quotes, links or markup."
    },
    "drawing": {
     "drawing": true,
     "doc": "Optional picture for the Picture view: a list of drawing steps (legs, box, circle, ellipse, polygon, polyline, line, text; fills may be gradients) that replaces the picture of the package. See library/parts/IMPORT.md."
    },
    "model": {
     "meta": true,
     "enum": "@models",
     "doc": "Which behaviour model the simulator uses (library/parts/models/). Optional: left out means the default model of the kind."
    },
    "order": {
     "meta": true,
     "number": [
      1,
      1000
     ],
     "doc": "Optional sort position in lists; parts without it come last, sorted by code."
    },
    "reviewed": {
     "boolean": true,
     "doc": "true once the leg order and values were checked against the datasheet."
    },
    "proposed": {
     "boolean": true,
     "doc": "true on entries added by the proposal job until they are reviewed."
    }
   }
  }
 },
 "models": {
  "bjt-ebers-moll": {
   "model": "bjt-ebers-moll",
   "title": "Bipolar transistor, Ebers-Moll",
   "kinds": [
    "bjt"
   ],
   "implementedIn": "assets/js/core.js: bjtEval() and the bipolar branch of step()",
   "doc": "Large-signal Ebers-Moll model with a forward current gain that comes from the part. The gain can be the typical value, an end of the datasheet range or a datasheet gain group; the inspector lets the user choose.",
   "fixed": {
    "saturationCurrent": "1e-14 A",
    "thermalVoltage": "25.85 mV",
    "reverseBeta": 2
   },
   "fields": {
    "hfe": {
     "required": true,
     "number": [
      20,
      1000
     ],
     "doc": "Typical DC current gain; the simulator uses it by default."
    },
    "hfeRange": {
     "range": [
      20,
      2000
     ],
     "contains": "hfe",
     "doc": "Optional [min, max] gain from the datasheet. The inspector offers the minimum and the maximum. hfe must lie inside it."
    },
    "hfeGroups": {
     "groups": {
      "max": 6,
      "name": "^[A-Z0-9-]{1,6}$",
      "range": [
       20,
       2000
      ]
     },
     "doc": "Optional gain groups from the datasheet, for example { \"A\": [110, 220], \"B\": [200, 450] }. The inspector offers each group; the simulated gain is the middle of the range (geometric mean)."
    }
   }
  },
  "capacitor-ideal": {
   "model": "capacitor-ideal",
   "title": "Capacitor, ideal with working-voltage limit",
   "kinds": [
    "capacitor"
   ],
   "implementedIn": "assets/js/core.js: the capacitor branch of step(), pwr() and CAPV",
   "doc": "Ideal capacitor (backward Euler). A polarized capacitor also has a reverse protection diode inside, so reversed voltage is clamped near -1 V and heats the part. Above the working voltage the part overheats and explodes. The capacitance itself is typed by the user in the inspector.",
   "fixed": {
    "esr": "none",
    "reverseDiode": "about 1 V at 10 mA, polarized types only"
   },
   "fields": {
    "polarized": {
     "required": true,
     "boolean": true,
     "doc": "true for polarized types (pin 1 is plus); they get the reverse protection diode."
    },
    "vmax": {
     "required": true,
     "number": [
      1,
      1000
     ],
     "doc": "Maximum working voltage in volts."
    }
   }
  },
  "diode-shockley": {
   "model": "diode-shockley",
   "title": "Diode, Shockley equation",
   "kinds": [
    "diode"
   ],
   "implementedIn": "assets/js/core.js: the diode branch of step() and isat()",
   "doc": "Shockley diode with the saturation current calibrated so that the forward voltage is vf at 10 mA. Reverse current is almost zero; there is no reverse breakdown.",
   "fixed": {
    "emissionTimesThermalVoltage": "51.7 mV",
    "calibrationCurrent": "10 mA"
   },
   "fields": {
    "vf": {
     "required": true,
     "number": [
      0.1,
      1.5
     ],
     "doc": "Typical forward voltage in volts at about 10 mA."
    }
   }
  },
  "led-shockley": {
   "model": "led-shockley",
   "title": "LED, Shockley equation with light",
   "kinds": [
    "led"
   ],
   "implementedIn": "assets/js/core.js: the diode branch of step(); the glow colour is chosen from vf in assets/js/app.js (LED())",
   "doc": "Same equation as the diode model. The brightness follows the current (full at about 15 mA) and the colour of the glow follows vf (about 3 V and up is blue, 2.05 V green, 1.95 V yellow, below that red).",
   "fixed": {
    "emissionTimesThermalVoltage": "51.7 mV",
    "calibrationCurrent": "10 mA"
   },
   "fields": {
    "vf": {
     "required": true,
     "number": [
      1,
      4.5
     ],
     "doc": "Typical forward voltage in volts at about 10 mA."
    }
   }
  },
  "mosfet-level1": {
   "model": "mosfet-level1",
   "title": "MOSFET, level 1 (square law)",
   "kinds": [
    "mosfet"
   ],
   "implementedIn": "assets/js/core.js: fetEval() and the MOSFET branch of step()",
   "doc": "Level 1 square-law model with channel-length modulation. Drain and source swap when the voltage is reversed. The gate draws no current.",
   "fixed": {
    "channelLengthModulation": 0.02,
    "leakage": "1 nS drain to source"
   },
   "fields": {
    "vth": {
     "required": true,
     "number": [
      0.5,
      6
     ],
     "doc": "Gate threshold voltage in volts, as a positive number (also for P-channel)."
    },
    "k": {
     "required": true,
     "number": [
      0.001,
      50
     ],
     "doc": "Square-law constant in A/V^2. Derive it from the datasheet on-resistance: k = 1 / (2 x Rds(on) x (Vgs - Vth))."
    },
    "vgmax": {
     "required": true,
     "number": [
      8,
      30
     ],
     "doc": "Maximum gate-source voltage in volts, as a positive number. Above it the gate insulator breaks down (the part overheats and explodes)."
    }
   }
  }
 },
 "packages": {
  "TO220": {
   "package": "TO220",
   "title": "TO-220 package with metal tab",
   "pins": 3,
   "pmax": [
    0.5,
    5
   ],
   "note": "pmax is the allowed range in watts for a part without a heatsink. The picture is the drawing below; a part can replace it with its own drawing.",
   "drawing": [
    {
     "op": "legs",
     "to": 44,
     "color": "#c9d0dc",
     "width": 2.8
    },
    {
     "op": "box",
     "x": 84,
     "y": -36,
     "w": 18,
     "h": 72,
     "r": [
      0,
      7,
      7,
      0
     ],
     "fill": {
      "grad": [
       0,
       -36,
       0,
       36
      ],
      "stops": [
       [
        0,
        "#e3e8ef"
       ],
       [
        0.3,
        "#aab3c2"
       ],
       [
        0.5,
        "#d4dae4"
       ],
       [
        0.8,
        "#8f99aa"
       ],
       [
        1,
        "#c3cad6"
       ]
      ]
     }
    },
    {
     "op": "circle",
     "x": 95,
     "y": 0,
     "r": 5,
     "fill": {
      "radial": [
       95,
       0,
       5
      ],
      "stops": [
       [
        0,
        "#1a1d24"
       ],
       [
        0.75,
        "#2b303a"
       ],
       [
        1,
        "#6b7383"
       ]
      ]
     },
     "stroke": {
      "color": "rgba(0,0,0,.35)",
      "width": 1
     }
    },
    {
     "op": "box",
     "x": 40,
     "y": -36,
     "w": 46,
     "h": 72,
     "r": [
      3,
      0,
      0,
      3
     ],
     "fill": {
      "grad": [
       0,
       -36,
       0,
       36
      ],
      "stops": [
       [
        0,
        "#4a505c"
       ],
       [
        0.15,
        "#2f333c"
       ],
       [
        0.6,
        "#1b1d23"
       ],
       [
        1,
        "#0e0f12"
       ]
      ]
     }
    },
    {
     "op": "box",
     "x": 42,
     "y": -34,
     "w": 42,
     "h": 68,
     "r": [
      2,
      0,
      0,
      2
     ],
     "stroke": {
      "color": "rgba(255,255,255,.12)",
      "width": 1
     }
    },
    {
     "op": "box",
     "x": 42,
     "y": -34,
     "w": 40,
     "h": 24,
     "r": [
      2,
      0,
      0,
      0
     ],
     "fill": {
      "grad": [
       0,
       -34,
       0,
       -10
      ],
      "stops": [
       [
        0,
        "rgba(255,255,255,.2)"
       ],
       [
        1,
        "rgba(255,255,255,0)"
       ]
      ]
     }
    },
    {
     "op": "line",
     "x1": 84,
     "y1": -36,
     "x2": 84,
     "y2": 36,
     "stroke": {
      "color": "rgba(0,0,0,.45)",
      "width": 1.2
     }
    },
    {
     "op": "text",
     "x": 62,
     "y": -5,
     "size": 9,
     "fill": "#e2e8f0",
     "text": "@code"
    },
    {
     "op": "text",
     "x": 62,
     "y": 8,
     "size": 6.5,
     "fill": "#94a3b8",
     "text": "@type"
    }
   ]
  },
  "TO92": {
   "package": "TO92",
   "title": "TO-92 plastic package",
   "pins": 3,
   "pmax": [
    0.2,
    1.5
   ],
   "note": "pmax is the allowed range in watts for a part without a heatsink. The picture is the drawing below; a part can replace it with its own drawing.",
   "drawing": [
    {
     "op": "legs",
     "to": 36,
     "bend": 13,
     "spread": 15,
     "color": "#c9d0dc",
     "width": 2.8
    },
    {
     "op": "box",
     "x": 34,
     "y": -23,
     "w": 48,
     "h": 46,
     "r": [
      3,
      23,
      23,
      3
     ],
     "fill": {
      "grad": [
       0,
       -23,
       0,
       23
      ],
      "stops": [
       [
        0,
        "#4a505c"
       ],
       [
        0.18,
        "#2e323a"
       ],
       [
        0.6,
        "#1a1c21"
       ],
       [
        1,
        "#0c0d10"
       ]
      ]
     }
    },
    {
     "op": "box",
     "x": 36,
     "y": -21,
     "w": 44,
     "h": 42,
     "r": [
      2,
      21,
      21,
      2
     ],
     "stroke": {
      "color": "rgba(255,255,255,.16)",
      "width": 1
     }
    },
    {
     "op": "box",
     "x": 38,
     "y": -21,
     "w": 36,
     "h": 15,
     "r": [
      1,
      15,
      2,
      2
     ],
     "fill": {
      "grad": [
       0,
       -21,
       0,
       -6
      ],
      "stops": [
       [
        0,
        "rgba(255,255,255,.22)"
       ],
       [
        1,
        "rgba(255,255,255,0)"
       ]
      ]
     }
    },
    {
     "op": "box",
     "x": 34,
     "y": -23,
     "w": 4,
     "h": 46,
     "r": [
      3,
      0,
      0,
      3
     ],
     "fill": "rgba(255,255,255,.1)"
    },
    {
     "op": "text",
     "x": 57,
     "y": -4,
     "size": 8.5,
     "fill": "#e2e8f0",
     "text": "@code"
    },
    {
     "op": "text",
     "x": 57,
     "y": 8,
     "size": 6,
     "fill": "#94a3b8",
     "text": "@type"
    }
   ]
  }
 },
 "components": {
  "1N4007": {
   "kind": "diode",
   "vf": 0.68,
   "order": 2
  },
  "1N4148": {
   "kind": "diode",
   "vf": 0.72,
   "order": 1
  },
  "1N5819": {
   "kind": "diode",
   "vf": 0.3,
   "order": 3
  },
  "2N3904": {
   "kind": "bjt",
   "type": "npn",
   "package": "TO92",
   "pins": "EBC",
   "hfe": 150,
   "hfeRange": [
    100,
    300
   ],
   "pmax": 0.625,
   "note": "General-purpose NPN, Ic max 200 mA",
   "order": 1
  },
  "2N3906": {
   "kind": "bjt",
   "type": "pnp",
   "package": "TO92",
   "pins": "EBC",
   "hfe": 120,
   "hfeRange": [
    100,
    300
   ],
   "pmax": 0.625,
   "note": "General-purpose PNP, Ic max 200 mA",
   "order": 6
  },
  "2N7000": {
   "kind": "mosfet",
   "type": "nmos",
   "package": "TO92",
   "pins": "SGD",
   "vth": 2.1,
   "k": 0.0127,
   "vgmax": 20,
   "pmax": 0.4,
   "note": "N-channel MOSFET, Id max 200 mA",
   "order": 9
  },
  "BAT54": {
   "kind": "diode",
   "vf": 0.4,
   "order": 4
  },
  "BC337": {
   "kind": "bjt",
   "type": "npn",
   "package": "TO92",
   "pins": "CBE",
   "hfe": 250,
   "hfeRange": [
    100,
    630
   ],
   "hfeGroups": {
    "16": [
     100,
     250
    ],
    "25": [
     160,
     400
    ],
    "40": [
     250,
     630
    ]
   },
   "pmax": 0.625,
   "note": "NPN, Ic max 800 mA",
   "order": 3
  },
  "BC547": {
   "kind": "bjt",
   "type": "npn",
   "package": "TO92",
   "pins": "CBE",
   "hfe": 250,
   "hfeRange": [
    110,
    800
   ],
   "hfeGroups": {
    "A": [
     110,
     220
    ],
    "B": [
     200,
     450
    ],
    "C": [
     420,
     800
    ]
   },
   "pmax": 0.5,
   "note": "General-purpose NPN, Ic max 100 mA",
   "order": 2
  },
  "BC548": {
   "kind": "bjt",
   "type": "npn",
   "package": "TO92",
   "pins": "CBE",
   "hfe": 295,
   "hfeRange": [
    110,
    800
   ],
   "hfeGroups": {
    "A": [
     110,
     220
    ],
    "B": [
     200,
     450
    ],
    "C": [
     420,
     800
    ]
   },
   "pmax": 0.5,
   "note": "General-purpose NPN, Ic max 100 mA",
   "reviewed": true
  },
  "BC557": {
   "kind": "bjt",
   "type": "pnp",
   "package": "TO92",
   "pins": "CBE",
   "hfe": 250,
   "hfeRange": [
    125,
    800
   ],
   "hfeGroups": {
    "A": [
     125,
     250
    ],
    "B": [
     220,
     475
    ],
    "C": [
     420,
     800
    ]
   },
   "pmax": 0.5,
   "note": "General-purpose PNP, Ic max 100 mA",
   "order": 7
  },
  "BS170": {
   "kind": "mosfet",
   "type": "nmos",
   "package": "TO92",
   "pins": "DGS",
   "vth": 2.1,
   "k": 0.0127,
   "vgmax": 20,
   "pmax": 0.83,
   "note": "N-channel MOSFET, Id max 500 mA",
   "order": 10
  },
  "IRF540N": {
   "kind": "mosfet",
   "type": "nmos",
   "package": "TO220",
   "pins": "GDS",
   "vth": 3,
   "k": 1.6,
   "vgmax": 20,
   "pmax": 2,
   "note": "N-channel MOSFET, Id max 33 A",
   "order": 12
  },
  "IRF9540N": {
   "kind": "mosfet",
   "type": "pmos",
   "package": "TO220",
   "pins": "GDS",
   "vth": 3,
   "k": 0.6,
   "vgmax": 20,
   "pmax": 2,
   "note": "P-channel MOSFET, Id max 23 A",
   "order": 13
  },
  "IRLZ44N": {
   "kind": "mosfet",
   "type": "nmos",
   "package": "TO220",
   "pins": "GDS",
   "vth": 1.7,
   "k": 6.9,
   "vgmax": 16,
   "pmax": 2,
   "note": "Logic-level N-channel MOSFET, Id max 47 A",
   "order": 11
  },
  "PN2222A": {
   "kind": "bjt",
   "type": "npn",
   "package": "TO92",
   "pins": "EBC",
   "hfe": 200,
   "hfeRange": [
    100,
    300
   ],
   "pmax": 0.625,
   "note": "NPN, Ic max 600 mA",
   "order": 4
  },
  "TIP31C": {
   "kind": "bjt",
   "type": "npn",
   "package": "TO220",
   "pins": "BCE",
   "hfe": 50,
   "pmax": 2,
   "note": "Power NPN, Ic max 3 A (2 W without heatsink)",
   "order": 5
  },
  "TIP32C": {
   "kind": "bjt",
   "type": "pnp",
   "package": "TO220",
   "pins": "BCE",
   "hfe": 50,
   "pmax": 2,
   "note": "Power PNP, Ic max 3 A (2 W without heatsink)",
   "order": 8
  },
  "cap-cer": {
   "kind": "capacitor",
   "name": "Ceramic",
   "short": "Ceramic",
   "polarized": false,
   "vmax": 50,
   "order": 2
  },
  "cap-elco": {
   "kind": "capacitor",
   "name": "Electrolytic",
   "short": "Elco",
   "polarized": true,
   "vmax": 16,
   "order": 1
  },
  "cap-film": {
   "kind": "capacitor",
   "name": "Film / Mylar",
   "short": "Film",
   "polarized": false,
   "vmax": 63,
   "order": 4
  },
  "cap-tan": {
   "kind": "capacitor",
   "name": "Tantalum",
   "short": "Tantalum",
   "polarized": true,
   "vmax": 10,
   "order": 3
  },
  "led-blue": {
   "kind": "led",
   "name": "Blue",
   "vf": 3,
   "order": 4
  },
  "led-green": {
   "kind": "led",
   "name": "Green",
   "vf": 2.1,
   "order": 3
  },
  "led-red": {
   "kind": "led",
   "name": "Red",
   "vf": 1.8,
   "order": 1
  },
  "led-yellow": {
   "kind": "led",
   "name": "Yellow",
   "vf": 2,
   "order": 2
  }
 }
};

// Node.js (headless tests) can require this file; in the browser it is a plain global.
if (typeof module !== 'undefined' && module.exports) module.exports = PARTDB;
