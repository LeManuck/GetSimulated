// Solver bench for transistor entries. Every part is wired into a small switching circuit and run in the headless
// solver twice: driven (must conduct about the same load current) and not driven (must block).
// Pins are connected by index (0 = control, 1 = collector/drain, 2 = emitter/source) with explicit links, so the result
// does not depend on the leg order of the part under test.
import { createSim } from '../sim.js';
import { isBjt } from './schema.js';

const VS = 9;        // supply voltage
const RLOAD = 330;   // load resistor: a conducting part carries about (9 V - Vce or Vds) / 330 Ω = 27 mA
const RBASE = 1e4;   // base resistor for bipolar parts (about 0.8 mA of base current)
const RGATE = 1e3;   // gate resistor for MOSFETs (the gate draws no current)

// Components: 0 battery, 1 GND, 2 base/gate resistor, 3 load resistor, 4 part under test
function spec(code, type, drive) {
  const comps = [
    ['V', 4, 16, 3, VS], ['G', 4, 16, 0], ['R', 8, 9, 0, isBjt(type) ? RBASE : RGATE], ['R', 20, 5, 0, RLOAD],
    ['Q', 14, 12, 0, null, null, code],
  ];
  // Link format: [component, pin, component, pin]. Battery pin 1 is +, pin 0 is − (shared with GND).
  const wires = {
    npn: drive ? [[0, 1, 2, 0], [0, 1, 3, 0], [2, 1, 4, 0], [3, 1, 4, 1], [4, 2, 1, 0]] : [[0, 1, 3, 0], [3, 1, 4, 1], [4, 2, 1, 0]],
    pnp: drive ? [[0, 1, 4, 2], [4, 1, 3, 0], [3, 1, 1, 0], [4, 0, 2, 0], [2, 1, 1, 0]] : [[0, 1, 4, 2], [4, 1, 3, 0], [3, 1, 1, 0]],
    nmos: [[0, 1, 3, 0], [3, 1, 4, 1], [4, 2, 1, 0], drive ? [0, 1, 2, 0] : [1, 0, 2, 0], [2, 1, 4, 0]],
    pmos: [[0, 1, 4, 2], [4, 1, 3, 0], [3, 1, 1, 0], drive ? [1, 0, 2, 0] : [0, 1, 2, 0], [2, 1, 4, 0]],
  }[type];
  return { comps, wires };
}

function measure(code, entry, inject, drive) {
  const sim = createSim(inject ? { extraTransistors: { [code]: entry } } : {});
  sim.load(spec(code, entry.type, drive));
  sim.run(0.02);
  const q = sim.comps()[4];
  return { i: Math.abs(q.i), v: Math.abs(q.v) };
}

// inject: true for a candidate that is not in parts.js yet (it is added to the solver tables before the test)
export function exerciseTransistor(code, entry, { inject = false } = {}) {
  let on, off;
  try {
    on = measure(code, entry, inject, true);
    off = measure(code, entry, inject, false);
  } catch (e) {
    return { ok: false, problems: [`solver error: ${e.message}`] };
  }
  const problems = [];
  if (!(on.i > 0.018 && on.i < 0.030)) problems.push(`driven: load current ${(on.i * 1000).toFixed(2)} mA, expected about 27 mA`);
  if (!(on.v < 0.6)) problems.push(`driven: voltage across the part ${on.v.toFixed(2)} V, expected below 0.6 V`);
  if (!(off.i < 1e-6)) problems.push(`not driven: leakage ${(off.i * 1e6).toFixed(2)} µA, expected below 1 µA`);
  const r = x => +x.toPrecision(3);
  return { ok: problems.length === 0, problems, on: { i_A: r(on.i), v_V: r(on.v) }, off: { i_A: r(off.i) } };
}
