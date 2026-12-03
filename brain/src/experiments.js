// Experiment lab: each experiment builds a circuit in the GetSimulated solver, runs it, and compares the result with
// the theoretical value. The results are used in two ways:
//  1. as a CI smoke test: a failure means the solver regressed or its model changed;
//  2. as the "experiments" section of the knowledge pack: behaviour proven in the simulator, not just stated on the web.
// Coordinates and pin numbers match the example circuits in EX (assets/js/core.js).
//
// The second part of this file ("gen-*" experiments) tests the CIRCUIT GENERATOR (assets/js/generator.js): a generated
// circuit must behave as calculated in the solver, must not explode, and must not run too hot.
import { createRequire } from 'node:module';
import { createSim } from './sim.js';

const GEN = createRequire(import.meta.url)('../../assets/js/generator.js');

const NV = 2 * 0.02585; // same as the diode constant in core.js
const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b);
const r4 = x => (Number.isFinite(x) ? +x.toPrecision(4) : null);

// Current of an LED with a series resistor: solve Vd = Vf10 + NV*ln(I/10mA) iteratively
function ledCurrent(vs, r, vf10) {
  let i = (vs - vf10) / r;
  for (let k = 0; k < 200; k++) i = (vs - (vf10 + NV * Math.log(i / 0.01))) / r;
  return i;
}

export const EXPERIMENTS = [
  {
    id: 'voltage-divider',
    covers: ['resistor', 'voltage divider', "ohm's law"],
    claim: 'A 1 kΩ and a 2 kΩ resistor in series across a 9 V battery: the midpoint voltage is 6 V and the current is 3 mA.',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['R', 4, 6, 0, 1000], ['R', 7, 6, 1, 2000], ['G', 4, 9, 0]],
        wires: [[2, 1, 3, 0]],
      });
      sim.run(0.01);
      const [, r1, r2] = sim.comps();
      return {
        ok: near(r2.v, 6, 0.005) && near(r1.i, 0.003, 0.005),
        measured: { midpoint_V: r4(r2.v), current_A: r4(r1.i) },
        expected: { midpoint_V: 6, current_A: 0.003 },
      };
    },
  },
  {
    id: 'battery-internal-resistance',
    covers: ['battery', 'internal resistance', 'terminal voltage'],
    claim: 'A 9 V battery with 10 mΩ internal resistance loaded by a 10 Ω resistor: the terminal voltage drops slightly below 9 V (about 8.991 V), it does not rise.',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['R', 4, 6, 1, 10], ['G', 4, 9, 0]],
        wires: [],
      });
      sim.run(0.01);
      const r = sim.comps()[1];
      const exp = 9 * 10 / (10 + 0.01);
      return {
        ok: near(r.v, exp, 0.0002),
        measured: { terminal_V: r4(r.v) },
        expected: { terminal_V: r4(exp) },
      };
    },
  },
  {
    id: 'rc-time-constant',
    covers: ['capacitor', 'rc', 'time constant'],
    claim: 'A 1 kΩ resistor and a 100 µF capacitor from 9 V: the capacitor reaches 63.2% of the voltage after about 0.1 s (τ = R × C).',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['S', 4, 6, 0], ['R', 7, 6, 0, 1000], ['C', 10, 6, 1, 1e-4], ['G', 4, 9, 0]],
        wires: [[3, 1, 4, 0]],
      });
      const C = sim.comps()[3];
      const goal = 9 * (1 - Math.exp(-1));
      let t = null;
      for (let i = 0; i < 8000; i++) {
        sim.step();
        if (C.v >= goal) { t = sim.time(); break; }
      }
      return {
        ok: t != null && near(t, 0.1, 0.02),
        measured: { tau_s: r4(t) },
        expected: { tau_s: 0.1 },
      };
    },
  },
  {
    id: 'led-with-resistor',
    covers: ['led', 'current-limiting resistor'],
    claim: 'A red LED (Vf about 1.8 V) with a 330 Ω resistor on 9 V carries about 21 mA.',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['R', 4, 6, 0, 330], ['D', 7, 6, 1, 1.8], ['G', 4, 9, 0]],
        wires: [[2, 1, 3, 0]],
      });
      sim.run(0.05);
      const led = sim.comps()[2];
      const exp = ledCurrent(9, 330.01, 1.8); // 0.01 Ω = battery internal resistance in the solver
      return {
        ok: near(led.i, exp, 0.02),
        measured: { current_A: r4(led.i) },
        expected: { current_A: r4(exp) },
      };
    },
  },
  {
    id: 'bc547-saturated-switch',
    covers: ['transistor', 'bjt', 'bc547', 'transistor switch'],
    claim: 'A BC547 used as a switch (base through 10 kΩ, LED + 330 Ω load on 9 V) saturates: Vce below 0.3 V and a collector current of about 21 mA.',
    run(sim) {
      sim.load({
        comps: [
          ['V', 4, 12, 3, 9], ['G', 4, 12, 0], ['S', 4, 9, 0], ['R', 7, 9, 0, 1e4],
          ['Q', 10, 9, 0, null, null, 'BC547'], ['D', 10, 5, 1], ['R', 10, 2, 1, 330],
        ],
        wires: [[0, 1, 6, 0], [4, 2, 1, 0]],
      });
      sim.run(0.02);
      const q = sim.comps()[4];
      return {
        ok: q.v > 0 && q.v < 0.3 && q.i > 0.015 && q.i < 0.028 && q.ib > 0,
        measured: { vce_V: r4(q.v), ic_A: r4(q.i), ib_A: r4(q.ib) },
        expected: { vce_max_V: 0.3, ic_range_A: [0.015, 0.028] },
      };
    },
  },
  {
    id: 'led-without-resistor-explodes',
    covers: ['led', 'safety', 'current-limiting resistor'],
    claim: 'An LED connected straight across a 9 V battery without a resistor overheats and explodes.',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['D', 4, 6, 1, 1.8], ['G', 4, 9, 0]],
        wires: [],
      });
      sim.run(3, { heat: true, until: S => S.comps.some(c => c.dead) });
      const dead = sim.dead();
      const led = sim.comps()[1];
      return {
        ok: dead.length >= 1,
        measured: {
          failed_components: dead.map(c => c.t),
          exploded_at_s: r4(sim.time()),
          // diagnostics if it fails: LED current and temperature at the end
          led_current_A: r4(led.i),
          led_temperature_C: r4(led.T),
        },
        expected: { min_failed: 1 },
      };
    },
  },
];

// ---------- Circuit generator experiments ----------
// Each case: the circuit is produced by GEN.generate, run with the thermal model enabled, then checked:
//  (1) measured values match the generator's calculation, (2) no component explodes,
//  (3) for DC circuits, the steady-state temperature of every component is below 90% of its failure temperature.
function hot(sim) {
  const out = [];
  for (const c of sim.comps()) {
    const t = sim.tss(c), m = sim.tmax(c);
    if (t != null && t > 0.9 * m) out.push({ kind: c.t, temperature_C: r4(t), limit_C: m });
  }
  return out;
}

function genExperiment({ id, pattern, claim, covers, cases, measure }) {
  return {
    id,
    covers,
    claim,
    run() {
      const results = [];
      for (const params of cases) {
        const g = GEN.generate(pattern, params);
        if (!g.ok) { results.push({ params, ok: false, error: g.error }); continue; }
        const sim = createSim();
        sim.load(g.spec);
        const r = measure(sim, g, params);
        const failed = sim.dead().map(c => c.t);
        const overheated = r.dc ? hot(sim) : [];
        results.push({
          params,
          ok: r.ok && failed.length === 0 && overheated.length === 0,
          ...r.measured,
          expected: r.expected,
          ...(failed.length ? { failed } : {}),
          ...(overheated.length ? { overheated } : {}),
        });
      }
      return {
        ok: results.every(h => h.ok),
        measured: results,
        expected: 'measured values match the generator calculation, no component fails or overheats',
      };
    },
  };
}

EXPERIMENTS.push(
  genExperiment({
    id: 'gen-led',
    pattern: 'led',
    covers: ['led', 'current-limiting resistor', 'circuit generator'],
    claim: 'The LED + resistor generator produces a circuit whose current matches the calculation and does not run too hot.',
    cases: [
      { vs: 9, i: 15, color: 'red' },
      { vs: 5, i: 10, color: 'green' },
      { vs: 12, i: 20, color: 'blue' },
    ],
    measure(sim, g) {
      sim.run(0.05, { heat: true });
      const led = sim.comps()[2];
      return {
        dc: true,
        ok: near(led.i, g.expect.i, 0.05),
        measured: { current_A: r4(led.i) },
        expected: { current_A: r4(g.expect.i) },
      };
    },
  }),
  genExperiment({
    id: 'gen-divider',
    pattern: 'divider',
    covers: ['voltage divider', 'resistor', 'circuit generator'],
    claim: 'The voltage divider generator picks an E12 resistor pair whose output voltage matches the calculation.',
    cases: [
      { vin: 9, vout: 3.3, i: 1 },
      { vin: 12, vout: 5, i: 2 },
      { vin: 5, vout: 3.3, i: 0.5 },
    ],
    measure(sim, g) {
      sim.run(0.02, { heat: true });
      const r2 = sim.comps()[2];
      return {
        dc: true,
        ok: near(r2.v, g.expect.vout, 0.01),
        measured: { vout_V: r4(r2.v) },
        expected: { vout_V: r4(g.expect.vout) },
      };
    },
  }),
  genExperiment({
    id: 'gen-rc',
    pattern: 'rc',
    covers: ['capacitor', 'rc', 'time constant', 'circuit generator'],
    claim: 'The RC generator produces a time constant that matches R × C.',
    cases: [
      { vs: 9, tau: 100, r: 1000 },
      { vs: 5, tau: 50, r: 4700 },
    ],
    measure(sim, g, p) {
      const C = sim.comps()[3];
      const goal = p.vs * (1 - Math.exp(-1));
      const maxSteps = Math.ceil((4 * g.expect.tau) / 1e-4);
      let t = null;
      for (let i = 0; i < maxSteps; i++) {
        sim.step(true);
        if (C.v >= goal) { t = sim.time(); break; }
      }
      return {
        ok: t != null && near(t, g.expect.tau, 0.03),
        measured: { tau_s: r4(t) },
        expected: { tau_s: r4(g.expect.tau) },
      };
    },
  }),
  genExperiment({
    id: 'gen-bjt',
    pattern: 'bjt',
    covers: ['transistor', 'bjt', 'bc547', 'transistor switch', 'circuit generator'],
    claim: 'The BC547 switch generator produces a saturated transistor (Vce below 0.3 V) with an LED current that matches the calculation.',
    cases: [
      { vs: 9, i: 15, color: 'red' },
      { vs: 5, i: 10, color: 'green' },
    ],
    measure(sim, g) {
      sim.run(0.02, { heat: true });
      const q = sim.comps()[4];
      return {
        dc: true,
        ok: q.v > 0 && q.v < 0.3 && near(q.i, g.expect.ic, 0.1) && q.ib > 0,
        measured: { vce_V: r4(q.v), ic_A: r4(q.i), ib_A: r4(q.ib) },
        expected: { vce_max_V: 0.3, ic_A: r4(g.expect.ic) },
      };
    },
  }),
  genExperiment({
    id: 'gen-mosfet',
    pattern: 'mosfet',
    covers: ['mosfet', 'bs170', 'mosfet switch', 'circuit generator'],
    claim: 'The BS170 MOSFET switch generator produces a fully conducting MOSFET (Vds below 0.5 V) with an LED current that matches the calculation.',
    cases: [
      { vs: 9, i: 15, color: 'red' },
      { vs: 5, i: 10, color: 'yellow' },
    ],
    measure(sim, g) {
      sim.run(0.02, { heat: true });
      const q = sim.comps()[3];
      return {
        dc: true,
        ok: q.v > 0 && q.v < 0.5 && near(q.i, g.expect.id, 0.1),
        measured: { vds_V: r4(q.v), id_A: r4(q.i) },
        expected: { vds_max_V: 0.5, id_A: r4(g.expect.id) },
      };
    },
  }),
  genExperiment({
    id: 'gen-rectifier',
    pattern: 'rectifier',
    covers: ['rectifier', 'diode', 'capacitor', 'circuit generator'],
    claim: 'The half-wave rectifier generator produces an output of about Vpeak − 0.75 V with ripple matching the calculation.',
    cases: [
      { vp: 5, f: 50, r: 1000, ripple: 10 },
      { vp: 9, f: 60, r: 2200, ripple: 5 },
    ],
    measure(sim, g, p) {
      const C = sim.comps()[3];
      const total = 5000; // 0.5 s
      const win = Math.round(2 / (p.f * 1e-4)); // last two periods
      let vmax = -Infinity, vmin = Infinity;
      for (let i = 0; i < total; i++) {
        sim.step(true);
        if (i >= total - win) { vmax = Math.max(vmax, C.v); vmin = Math.min(vmin, C.v); }
      }
      const rip = (vmax - vmin) / vmax;
      return {
        ok: vmax > p.vp - 1.3 && vmax < p.vp - 0.3 && rip <= 1.6 * g.expect.ripple,
        measured: { vmax_V: r4(vmax), ripple: r4(rip) },
        expected: { vmax_V: r4(g.expect.vmax), ripple_max: r4(1.6 * g.expect.ripple) },
      };
    },
  }),
);

// Each experiment gets a fresh simulator so no state leaks between experiments
export function runAll() {
  return EXPERIMENTS.map(e => {
    const base = { id: e.id, claim: e.claim, covers: e.covers };
    try {
      return { ...base, ...e.run(createSim()) };
    } catch (err) {
      return { ...base, ok: false, error: String(err && err.message || err) };
    }
  });
}
