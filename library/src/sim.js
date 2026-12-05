// Runs the GetSimulated solver (assets/js/core.js) without a browser.
// The browser scripts are loaded unchanged into a node:vm context with a fake DOM, so there is no copy of the solver
// code: changes to the simulator are picked up automatically and core.js does not need to know about this harness.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/js');
// Same load order as index.html (only the scripts the solver depends on)
const SCRIPTS = ['i18n.js', 'parts.js', 'core.js'];

// Fake canvas: every drawing call is ignored
function fakeCanvas() {
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  return { getContext: () => ctx, style: {}, width: 0, height: 0, addEventListener() {} };
}

// Same as exm() in editor.js: component = [kind, x, y, rotation, value, frequency, part code/type],
// wire = [compIndex, pin, compIndex, pin]. Use null for "default value".
const LOADER = `(spec => {
  S.comps = []; S.wires = []; S.links = {}; S.fx = []; S.t = 0;
  for (const [t, x, y, r, v, f, ct] of spec.comps) {
    S.comps.push({ id: ++S.nid, t, x, y, r, val: v ?? T[t].v, f: f ?? T[t].f, on: true, v: 0, i: 0, vd: 0, ct: ct ?? dct(t) });
  }
  for (const [a, ta, b, tb] of spec.wires) {
    const id = ++S.nid;
    S.links[id] = { a: { c: S.comps[a].id, t: ta }, b: { c: S.comps[b].id, t: tb } };
    reroute([id]);
  }
  build();
})`;

// options.extraTransistors: extra entries merged into PARTDB.transistors before core.js builds its tables. Used to test a
// proposed part before it is written to parts.js.
export function createSim({ extraTransistors } = {}) {
  const notes = [];
  const box = {
    document: { querySelector: () => fakeCanvas() },
    devicePixelRatio: 1,
    // functions the browser provides through scope.js / editor.js / app.js
    scopeReset() {},
    ui() {},
    note: m => notes.push(String(m)),
  };
  const ctx = vm.createContext(box);
  for (const name of SCRIPTS) {
    vm.runInContext(fs.readFileSync(path.join(JS, name), 'utf8'), ctx, { filename: name });
    if (name === 'parts.js' && extraTransistors) {
      vm.runInContext(`Object.assign(PARTDB.transistors, ${JSON.stringify(extraTransistors)})`, ctx);
    }
  }

  const g = vm.runInContext('({ S, step, heatAcc, heatStep, build, pwr, thp, TAMB, getNet: () => net })', ctx);
  const loader = vm.runInContext(LOADER, ctx);
  const S = g.S;
  let frame = 0;

  // One simulation step. With heat=true component temperatures are updated too: one thermal update per 160 steps
  // (16 ms of simulated time), an approximation; the real rate in app.js may differ.
  const stepOnce = (heat = false) => {
    g.step();
    if (heat) {
      g.heatAcc();
      if (++frame % 160 === 0) g.heatStep(0.016);
    }
  };

  return {
    S,
    notes,
    load: spec => loader(JSON.parse(JSON.stringify(spec))),
    step: stepOnce,
    run(seconds, { heat = false, until } = {}) {
      const n = Math.round(seconds / S.dt);
      for (let i = 0; i < n; i++) {
        if (!g.getNet()) break; // no GND: no network
        stepOnce(heat);
        if (until && until(S)) break;
      }
    },
    time: () => S.t,
    comps: () => S.comps,
    dead: () => S.comps.filter(c => c.dead),
    // Steady-state temperature (°C) from the present instantaneous power, and the component's failure temperature;
    // null when the component has no thermal model. Only meaningful for DC circuits (instantaneous = average power).
    tss: c => { const th = g.thp(c); return th ? g.TAMB + g.pwr(c) * 60 / th.Pr : null; },
    tmax: c => { const th = g.thp(c); return th ? th.Tmax : null; },
  };
}
