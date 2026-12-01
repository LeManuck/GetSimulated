// Menjalankan solver GetSimulated (assets/js/core.js) tanpa browser.
// core.js dimuat apa adanya ke konteks node:vm dengan DOM palsu, jadi TIDAK ada salinan kode solver:
// perubahan di simulator otomatis ikut dipakai brain, dan core.js tidak perlu diubah.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/js/core.js');

// Kanvas palsu: semua pemanggilan gambar diabaikan
function fakeCanvas() {
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  return { getContext: () => ctx, style: {}, width: 0, height: 0, addEventListener() {} };
}

// Sama dengan exm() di editor.js: komponen = [jenis, x, y, putaran, nilai, frekuensi, kode/tipe],
// kabel = [indeksKomp, pin, indeksKomp, pin]. Gunakan null untuk "nilai bawaan".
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

export function createSim() {
  const notes = [];
  const box = {
    document: { querySelector: () => fakeCanvas() },
    devicePixelRatio: 1,
    // fungsi yang di browser disediakan scope.js / editor.js / app.js
    scopeReset() {},
    ui() {},
    note: m => notes.push(String(m)),
  };
  const ctx = vm.createContext(box);
  vm.runInContext(fs.readFileSync(CORE, 'utf8'), ctx, { filename: 'core.js' });

  const g = vm.runInContext('({ S, step, heatAcc, heatStep, build, pwr, thp, TAMB, getNet: () => net })', ctx);
  const loader = vm.runInContext(LOADER, ctx);
  const S = g.S;
  let frame = 0;

  // Satu langkah simulasi. Dengan heat=true suhu komponen ikut dihitung: satu pembaruan panas per 160 langkah
  // (16 ms waktu simulasi), perkiraan; laju sebenarnya di app.js bisa berbeda.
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
        if (!g.getNet()) break; // tidak ada GND: tidak ada jaringan
        stepOnce(heat);
        if (until && until(S)) break;
      }
    },
    time: () => S.t,
    comps: () => S.comps,
    dead: () => S.comps.filter(c => c.dead),
    // Suhu keadaan tunak (°C) dari daya sesaat saat ini, dan batas suhu rusak komponen; null bila tidak dimodelkan.
    // Hanya bermakna untuk rangkaian DC (daya sesaat = daya rata-rata).
    tss: c => { const th = g.thp(c); return th ? g.TAMB + g.pwr(c) * 60 / th.Pr : null; },
    tmax: c => { const th = g.thp(c); return th ? th.Tmax : null; },
  };
}
