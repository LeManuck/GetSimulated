// GetSimulated: circuit generator. Computes component values from design formulas and produces a ready-to-use circuit
// (components + wires in the same format as EX in core.js). Pure formulas, so every result can be checked.
//
// Used in two places:
//  - browser: gen-ui.js loads this file as a plain script (GEN is a global);
//  - Node:    library/src/experiments.js requires it and verifies each result in the headless solver
//             (measured values must match the calculation and no component may explode).
// Each pattern's layout uses coordinates already proven in the example circuits (EX); only component values change.
(function (root) {
  'use strict';

  class GenError extends Error {}

  // Localisation: use the page's loc() when present (browser); plain English with placeholder substitution otherwise
  const L = typeof root.loc === 'function' ? root.loc : (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s);

  const NV = 2 * 0.02585; // diode constant, same as core.js
  const R_INT = 0.01;     // battery internal resistance in the solver (core.js, step())
  const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  const STD_W = [0.125, 0.25, 0.5, 1, 2, 5, 10];
  // LED Vf in the simulator = forward voltage at 10 mA (same as the LED colour choices in the inspector)
  const COLOR = { red: 1.8, yellow: 2.0, green: 2.1, blue: 3.0 };
  const COLOR_OPT = [['red', L('Red (Vf 1.8 V)')], ['yellow', L('Yellow (Vf 2.0 V)')], ['green', L('Green (Vf 2.1 V)')], ['blue', L('Blue (Vf 3.0 V)')]];
  // BS170 MOSFET (same as the transistor table in parts.js)
  const BS170 = { k: 0.0127, vt: 2.1 };

  // ---------- Helpers ----------
  const n = (x, d = 3) => String(+Number(x).toPrecision(d));

  function eng(x, u) {
    const a = Math.abs(x);
    if (a === 0) return '0' + u;
    for (const [s, p] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]) {
      if (a >= s * 0.9999) return n(x / s) + p + u;
    }
    return x.toExponential(1) + u;
  }

  // Nearest E12 series value: mode 'up' (>= x), 'down' (<= x) or 'near'
  function series(x, mode) {
    if (!(x > 0) || !Number.isFinite(x)) throw new GenError(L('The calculation produced an invalid value'));
    const dec = Math.pow(10, Math.floor(Math.log10(x)));
    const c = [];
    for (const d of [dec / 10, dec, dec * 10]) for (const m of E12) c.push(+(m * d).toPrecision(3));
    c.sort((a, b) => a - b);
    const eps = 1e-9;
    if (mode === 'up') return c.find(v => v >= x * (1 - eps));
    if (mode === 'down') return [...c].reverse().find(v => v <= x * (1 + eps));
    let best = c[0];
    for (const v of c) if (Math.abs(Math.log(v / x)) < Math.abs(Math.log(best / x))) best = v;
    return best;
  }

  // Current of an LED with a series resistor from Vd = Vf10 + NV*ln(I/10mA) (same diode model as the solver)
  function ledCurrent(vs, r, vf) {
    let i = Math.max((vs - vf) / r, 1e-6);
    for (let k = 0; k < 300; k++) {
      const nx = (vs - (vf + NV * Math.log(i / 0.01))) / r;
      i += 0.7 * ((nx > 1e-9 ? nx : i / 2) - i);
    }
    return i;
  }

  const stdW = p => STD_W.find(w => w >= p) || Math.ceil(p);

  // Component power limits in the simulator: resistor 0.25 W (fails around 0.6 W), LED 0.06 W (fails around 0.095 W)
  function guardR(p, name, warnings) {
    if (p > 0.4) throw new GenError(L('{name} must withstand {p}, which is too much for the simulator (0.25 W resistor). Lower the current or voltage.', { name, p: eng(p, 'W') }));
    if (p > 0.25) warnings.push(L('{name} dissipates {p}: use a resistor rated {w} W or more. In the simulator the resistor will look hot.', { name, p: eng(p, 'W'), w: stdW(p * 2) }));
  }
  function guardLed(vf, i, warnings) {
    const p = (vf + NV * Math.log(i / 0.01)) * i;
    if (p > 0.08) throw new GenError(L('LED power {p} is too high for the simulator (0.06 W LED). Lower the LED current.', { p: eng(p, 'W') }));
    if (p > 0.06) warnings.push(L('LED power {p} is above 0.06 W: the LED will look hot in the simulator.', { p: eng(p, 'W') }));
  }

  // Read and validate parameters against the schema; numbers may use a decimal comma
  function read(params, schema) {
    const out = {};
    for (const s of schema) {
      const raw = params && params[s.id] !== undefined && params[s.id] !== '' ? params[s.id] : s.def;
      if (s.options) {
        if (!s.options.some(o => o[0] === raw)) throw new GenError(L('{label}: unknown option', { label: s.label }));
        out[s.id] = raw;
        continue;
      }
      const v = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(',', '.'));
      if (!Number.isFinite(v)) throw new GenError(L('{label} must be a number', { label: s.label }));
      if (v < s.min || v > s.max) throw new GenError(L('{label} must be between {min} and {max} {unit}', { label: s.label, min: s.min, max: s.max, unit: s.unit }));
      out[s.id] = v;
    }
    return out;
  }

  const P_VS = (min, max, def) => ({ id: 'vs', label: L('Source voltage'), unit: 'V', def, min, max });
  const P_I = (max, def) => ({ id: 'i', label: L('LED current'), unit: 'mA', def, min: 1, max });
  const P_COLOR = { id: 'color', label: L('LED colour'), def: 'red', options: COLOR_OPT };

  // ---------- Patterns ----------
  const patterns = {
    led: {
      title: L('LED with current-limiting resistor'),
      desc: L('Battery, series resistor and LED. R = (Vs − Vf) / I, rounded up to the next E12 value so the current never exceeds the target.'),
      params: [P_VS(3, 24, 9), P_I(30, 15), P_COLOR],
      build(P) {
        const vs = P.vs, i = P.i / 1000, vf = COLOR[P.color], warnings = [];
        if (vs < vf + 0.5) throw new GenError(L('The source voltage is too low for a {color} LED (Vf {vf} V). Minimum {min} V.', { color: L(P.color), vf, min: n(vf + 0.5) }));
        const rIdeal = (vs - vf) / i;
        const r = series(rIdeal, 'up');
        const iSim = ledCurrent(vs, r + R_INT, vf);
        guardR(iSim * iSim * r, L('Resistor'), warnings);
        guardLed(vf, iSim, warnings);
        return {
          spec: { comps: [['V', 4, 9, 3, vs], ['R', 4, 6, 0, r], ['D', 7, 6, 1, vf], ['G', 4, 9, 0]], wires: [[2, 1, 3, 0]] },
          parts: [
            { ref: 'V1', name: L('Battery'), value: eng(vs, 'V') },
            { ref: 'R1', name: L('Resistor'), value: eng(r, 'Ω') + ' (E12)' },
            { ref: 'D1', name: L('LED {color}', { color: L(P.color) }), value: 'Vf ' + vf + ' V' },
          ],
          calc: [
            `R = (Vs − Vf) / I = (${n(vs)} − ${vf}) / ${n(P.i)} mA = ${eng(rIdeal, 'Ω')}`,
            L('Rounded up to the next E12 value: {r}', { r: eng(r, 'Ω') }),
            L('Actual current ≈ {i} mA', { i: n(iSim * 1000) }),
            L('Resistor power ≈ {p}', { p: eng(iSim * iSim * r, 'W') }),
          ],
          warnings,
          expect: { i: iSim, r },
        };
      },
    },

    divider: {
      title: L('Voltage divider'),
      desc: L('Two series resistors. Finds the E12 pair whose output voltage is closest to the requested value, with the divider current close to the chosen one.'),
      params: [
        { id: 'vin', label: L('Input voltage'), unit: 'V', def: 9, min: 1, max: 24 },
        { id: 'vout', label: L('Output voltage'), unit: 'V', def: 3.3, min: 0.1, max: 23.9 },
        { id: 'i', label: L('Divider current'), unit: 'mA', def: 1, min: 0.05, max: 10 },
      ],
      build(P) {
        const vin = P.vin, vout = P.vout, warnings = [];
        if (vout >= vin - 0.05) throw new GenError(L('The output voltage must be lower than the input voltage'));
        const rTot = vin / (P.i / 1000);
        const cands = [];
        for (let dec = 10; dec <= 1e5; dec *= 10) for (const m of E12) cands.push(+(m * dec).toPrecision(3));
        cands.push(1e6);
        let best = null;
        for (const r1 of cands) {
          for (const r2 of cands) {
            const s = r1 + r2;
            if (s < rTot / 2 || s > rTot * 2) continue;
            const v = vin * r2 / s;
            const cost = Math.abs(v - vout) / vout + 1e-4 * Math.abs(Math.log(s / rTot));
            if (!best || cost < best.cost) best = { r1, r2, v, cost };
          }
        }
        if (!best) throw new GenError(L('No suitable E12 resistor pair; change the divider current'));
        const iAct = vin / (best.r1 + best.r2);
        guardR(iAct * iAct * Math.max(best.r1, best.r2), L('Resistor'), warnings);
        const err = (best.v - vout) / vout * 100;
        if (Math.abs(err) > 3) warnings.push(L('The output voltage is off by {err}% because of the limited E12 values.', { err: n(err, 2) }));
        warnings.push(L('A load on the output lowers the voltage; the load resistance should be at least 10x R2.'));
        return {
          spec: { comps: [['V', 4, 9, 3, vin], ['R', 4, 6, 0, best.r1], ['R', 7, 6, 1, best.r2], ['G', 4, 9, 0]], wires: [[2, 1, 3, 0]] },
          parts: [
            { ref: 'V1', name: L('Battery'), value: eng(vin, 'V') },
            { ref: 'R1', name: L('Upper resistor'), value: eng(best.r1, 'Ω') + ' (E12)' },
            { ref: 'R2', name: L('Lower resistor'), value: eng(best.r2, 'Ω') + ' (E12)' },
          ],
          calc: [
            L('Vout = Vin × R2 / (R1 + R2) with R1 + R2 ≈ Vin / I = {rtot}', { rtot: eng(rTot, 'Ω') }),
            L('Best E12 pair: R1 = {r1}, R2 = {r2}', { r1: eng(best.r1, 'Ω'), r2: eng(best.r2, 'Ω') }),
            L('Vout = {vin} × {r2} / {sum} = {v} V (error {err}%)', { vin: n(vin), r2: eng(best.r2, 'Ω'), sum: eng(best.r1 + best.r2, 'Ω'), v: n(best.v), err: n(err, 2) }),
            L('Divider current ≈ {i} mA', { i: n(iAct * 1000) }),
          ],
          warnings,
          expect: { vout: best.v, i: iAct },
        };
      },
    },

    rc: {
      title: L('Capacitor charging (RC)'),
      desc: L('A resistor in series with a capacitor, with a switch. Time constant τ = R × C: the capacitor reaches 63.2% of the supply voltage after τ.'),
      params: [
        P_VS(1, 12, 9),
        { id: 'tau', label: L('Time constant τ'), unit: 'ms', def: 100, min: 5, max: 1000 },
        { id: 'r', label: L('Resistor'), unit: 'Ω', def: 1000, min: 100, max: 100000 },
      ],
      build(P) {
        const warnings = [];
        const r = series(P.r, 'near');
        const tauT = P.tau / 1000;
        const c = series(tauT / r, 'near');
        const tau = r * c;
        if (Math.abs(tau - tauT) / tauT > 0.1) warnings.push(L('The actual τ is {tau} because of the limited E12 values (requested {req}).', { tau: eng(tau, 's'), req: eng(tauT, 's') }));
        warnings.push(L('Electrolytic capacitor: pin 1 (+) must face the resistor, as in the RC example.'));
        return {
          spec: { comps: [['V', 4, 9, 3, P.vs], ['S', 4, 6, 0], ['R', 7, 6, 0, r], ['C', 10, 6, 1, c], ['G', 4, 9, 0]], wires: [[3, 1, 4, 0]] },
          parts: [
            { ref: 'V1', name: L('Battery'), value: eng(P.vs, 'V') },
            { ref: 'S1', name: L('Switch'), value: '' },
            { ref: 'R1', name: L('Resistor'), value: eng(r, 'Ω') + ' (E12)' },
            { ref: 'C1', name: L('Electrolytic capacitor'), value: eng(c, 'F') + ' (E12)' },
          ],
          calc: [
            `C = τ / R = ${eng(tauT, 's')} / ${eng(r, 'Ω')} = ${eng(tauT / r, 'F')}`,
            L('Nearest E12 value: {c}', { c: eng(c, 'F') }),
            L('Actual τ = R × C = {tau}', { tau: eng(tau, 's') }),
            L('The capacitor reaches {v1} V (63.2%) after {t1} and ≈ {v2} V after {t2}', { v1: n(P.vs * (1 - Math.exp(-1))), t1: eng(tau, 's'), v2: n(P.vs * (1 - Math.exp(-5))), t2: eng(5 * tau, 's') }),
          ],
          warnings,
          expect: { tau, r, c },
        };
      },
    },

    bjt: {
      title: L('NPN transistor switch (BC547) for an LED'),
      desc: L('A switch turns an LED on through a BC547 transistor. The transistor is driven into saturation with a forced hFE of 10: Ib = Ic / 10, Rb = (Vs − 0.7) / Ib (rounded down).'),
      params: [P_VS(3.3, 24, 9), P_I(30, 15), P_COLOR],
      build(P) {
        const vs = P.vs, ic = P.i / 1000, vf = COLOR[P.color], warnings = [];
        const VCE = 0.2;
        if (vs < vf + VCE + 0.5) throw new GenError(L('The source voltage is too low for a {color} LED. Minimum {min} V.', { color: L(P.color), min: n(vf + VCE + 0.5) }));
        const rcIdeal = (vs - vf - VCE) / ic;
        const rc = series(rcIdeal, 'up');
        const iSim = ledCurrent(vs - 0.1, rc + R_INT, vf);
        guardR(iSim * iSim * rc, L('Collector resistor'), warnings);
        guardLed(vf, iSim, warnings);
        const ib = ic / 10;
        const rbIdeal = (vs - 0.7) / ib;
        const rb = series(rbIdeal, 'down');
        const ibAct = (vs - 0.7) / rb;
        if ((vs - 0.7) * (vs - 0.7) / rb > 0.25) warnings.push(L('The base resistor dissipates more than 0.25 W.'));
        return {
          spec: {
            comps: [['V', 4, 12, 3, vs], ['G', 4, 12, 0], ['S', 4, 9, 0], ['R', 7, 9, 0, rb], ['Q', 10, 9, 0, null, null, 'BC547'], ['D', 10, 5, 1, vf], ['R', 10, 2, 1, rc]],
            wires: [[0, 1, 6, 0], [4, 2, 1, 0]],
          },
          parts: [
            { ref: 'V1', name: L('Battery'), value: eng(vs, 'V') },
            { ref: 'S1', name: L('Switch'), value: '' },
            { ref: 'R1', name: L('Base resistor'), value: eng(rb, 'Ω') + ' (E12)' },
            { ref: 'Q1', name: L('NPN transistor'), value: L('BC547 (legs C-B-E)') },
            { ref: 'R2', name: L('Collector resistor'), value: eng(rc, 'Ω') + ' (E12)' },
            { ref: 'D1', name: L('LED {color}', { color: L(P.color) }), value: 'Vf ' + vf + ' V' },
          ],
          calc: [
            L('Rc = (Vs − Vf − Vce(sat)) / Ic = ({vs} − {vf} − {vce}) / {i} mA = {ideal} → {rc} (E12, rounded up)', { vs: n(vs), vf, vce: VCE, i: n(P.i), ideal: eng(rcIdeal, 'Ω'), rc: eng(rc, 'Ω') }),
            L('LED current ≈ {i} mA', { i: n(iSim * 1000) }),
            L('Ib = Ic / 10 = {ib} mA; Rb = (Vs − 0.7) / Ib = {ideal} → {rb} (E12, rounded down)', { ib: n(ib * 1000), ideal: eng(rbIdeal, 'Ω'), rb: eng(rb, 'Ω') }),
            L('Actual base current ≈ {i} mA', { i: n(ibAct * 1000) }),
          ],
          warnings,
          expect: { ic: iSim, rc, rb },
        };
      },
    },

    mosfet: {
      title: L('N-MOSFET switch (BS170) for an LED'),
      desc: L('A switch applies voltage to the gate of a BS170. The gate draws no current, so a 100 kΩ resistor to GND is enough to keep the gate from floating when the switch is open.'),
      params: [P_VS(5, 18, 9), P_I(25, 15), P_COLOR],
      build(P) {
        const vs = P.vs, id = P.i / 1000, vf = COLOR[P.color], warnings = [];
        if (vs < vf + 0.8) throw new GenError(L('The source voltage is too low for a {color} LED. Minimum {min} V.', { color: L(P.color), min: n(vf + 0.8) }));
        const rcIdeal = (vs - vf - 0.1) / id;
        const rc = series(rcIdeal, 'up');
        const iSim = ledCurrent(vs - 0.05, rc + R_INT, vf);
        guardR(iSim * iSim * rc, L('Drain resistor'), warnings);
        guardLed(vf, iSim, warnings);
        const vov = vs - BS170.vt;
        const disc = vov * vov - iSim / BS170.k;
        if (disc <= 0) throw new GenError(L('The BS170 cannot carry that much current at this gate voltage'));
        const vds = vov - Math.sqrt(disc);
        if (vds > 0.5) throw new GenError(L('BS170 Vds ≈ {vds} V is too high (the MOSFET is not fully on). Raise the voltage or lower the current.', { vds: n(vds) }));
        return {
          spec: {
            comps: [['V', 1, 12, 3, vs], ['G', 1, 12, 0], ['S', 1, 9, 0], ['Q', 7, 9, 0, null, null, 'BS170'], ['D', 7, 5, 1, vf], ['R', 7, 2, 1, rc], ['R', 4, 9, 1, 1e5]],
            wires: [[0, 1, 5, 0], [2, 1, 3, 0], [3, 2, 1, 0], [6, 1, 1, 0]],
          },
          parts: [
            { ref: 'V1', name: L('Battery'), value: eng(vs, 'V') },
            { ref: 'S1', name: L('Switch'), value: '' },
            { ref: 'Q1', name: L('N-MOSFET'), value: L('BS170 (legs D-G-S)') },
            { ref: 'R1', name: L('Drain resistor'), value: eng(rc, 'Ω') + ' (E12)' },
            { ref: 'R2', name: L('Gate resistor to GND'), value: '100kΩ' },
            { ref: 'D1', name: L('LED {color}', { color: L(P.color) }), value: 'Vf ' + vf + ' V' },
          ],
          calc: [
            L('Rd = (Vs − Vf − Vds) / Id = ({vs} − {vf} − 0.1) / {i} mA = {ideal} → {rc} (E12, rounded up)', { vs: n(vs), vf, i: n(P.i), ideal: eng(rcIdeal, 'Ω'), rc: eng(rc, 'Ω') }),
            L('LED current ≈ {i} mA', { i: n(iSim * 1000) }),
            L('Vgs = {vgs} V, BS170 Vth ≈ {vth} V → Vds ≈ {vds} V (linear region, MOSFET fully on)', { vgs: n(vs), vth: BS170.vt, vds: n(vds) }),
          ],
          warnings,
          expect: { id: iSim, rc, vdsMax: 0.5 },
        };
      },
    },

    rectifier: {
      title: L('Half-wave rectifier with smoothing capacitor'),
      desc: L('AC source, diode, capacitor and load. C = 1 / (f × R × ripple), rounded up to the next E12 value. Output voltage ≈ Vpeak − 0.75 V.'),
      params: [
        { id: 'vp', label: L('AC peak voltage'), unit: 'V', def: 5, min: 2, max: 12 },
        { id: 'f', label: L('Frequency'), unit: 'Hz', def: 50, min: 20, max: 1000 },
        { id: 'r', label: L('Load resistance'), unit: 'Ω', def: 1000, min: 100, max: 100000 },
        { id: 'ripple', label: L('Maximum ripple'), unit: '%', def: 10, min: 2, max: 30 },
      ],
      build(P) {
        const warnings = [];
        const r = series(P.r, 'near');
        const cIdeal = 1 / (P.f * r * P.ripple / 100);
        const c = series(cIdeal, 'up');
        const rip = 1 / (P.f * r * c);
        // A large capacitor draws a C × dV/dt surge while charging; the simulator's AC source (I² × 1 Ω) could explode
        const surge = c * 2 * Math.PI * P.f * P.vp;
        if (surge > 3) throw new GenError(L('The initial surge current ≈ {surge} A is too high for the simulator AC source. Allow more ripple, use a higher load resistance, or raise the frequency.', { surge: n(surge) }));
        warnings.push(L('The simulator AC source is ideal (10 mΩ internal resistance); real circuits differ in voltage and surge current.'));
        return {
          spec: {
            comps: [['A', 4, 9, 3, P.vp, P.f], ['J', 4, 6, 0], ['R', 7, 6, 1, r], ['C', 10, 6, 1, c], ['G', 4, 9, 0]],
            wires: [[2, 0, 3, 0], [3, 1, 2, 1], [2, 1, 4, 0]],
          },
          parts: [
            { ref: 'V1', name: L('AC source'), value: L('{vp} V peak, {f} Hz', { vp: n(P.vp), f: n(P.f) }) },
            { ref: 'D1', name: L('Diode'), value: '1N4148' },
            { ref: 'R1', name: L('Load'), value: eng(r, 'Ω') + ' (E12)' },
            { ref: 'C1', name: L('Electrolytic capacitor'), value: eng(c, 'F') + ' (E12)' },
          ],
          calc: [
            L('C = 1 / (f × R × ripple) = 1 / ({f} × {r} × {rp}) = {ideal} → {c} (E12, rounded up)', { f: n(P.f), r: eng(r, 'Ω'), rp: n(P.ripple / 100), ideal: eng(cIdeal, 'F'), c: eng(c, 'F') }),
            L('Actual ripple ≈ {r}%', { r: n(rip * 100, 2) }),
            L('Output voltage ≈ {v} V (Vpeak − diode drop)', { v: n(P.vp - 0.75) }),
            L('Initial surge current ≈ {i} A', { i: n(surge) }),
          ],
          warnings,
          expect: { vmax: P.vp - 0.75, ripple: rip },
        };
      },
    },
  };

  // ---------- API ----------
  function list() {
    return Object.keys(patterns).map(id => ({ id, title: patterns[id].title, desc: patterns[id].desc, params: patterns[id].params }));
  }

  // Returns { ok: true, id, title, spec, parts, calc, warnings, expect } or { ok: false, error }
  function generate(id, params) {
    const pat = patterns[id];
    if (!pat) return { ok: false, error: L('Unknown pattern "{id}"', { id }) };
    try {
      return { ok: true, id, title: pat.title, ...pat.build(read(params || {}, pat.params)) };
    } catch (e) {
      if (e instanceof GenError) return { ok: false, error: e.message };
      throw e;
    }
  }

  const api = { version: 1, list, generate, series, ledCurrent, eng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GEN = api;
})(typeof window !== 'undefined' ? window : globalThis);
