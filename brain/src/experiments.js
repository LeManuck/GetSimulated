// Lab eksperimen: tiap eksperimen membangun rangkaian di solver GetSimulated, menjalankannya, lalu membandingkan
// hasilnya dengan perhitungan teori. Hasilnya dipakai dua cara:
//  1. smoke test di CI: kalau gagal, berarti solver rusak (regresi) atau modelnya berubah;
//  2. bagian "experiments" di knowledge pack: perilaku yang terbukti di simulator, bukan sekadar kata web.
// Koordinat dan nomor pin sama dengan contoh rangkaian di EX (assets/js/core.js).
import { createSim } from './sim.js';

const NV = 2 * 0.02585; // sama dengan konstanta dioda di core.js
const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b);
const r4 = x => (Number.isFinite(x) ? +x.toPrecision(4) : null);

// Arus LED + resistor seri: selesaikan Vd = Vf10 + NV*ln(I/10mA) secara iteratif
function ledCurrent(vs, r, vf10) {
  let i = (vs - vf10) / r;
  for (let k = 0; k < 200; k++) i = (vs - (vf10 + NV * Math.log(i / 0.01))) / r;
  return i;
}

export const EXPERIMENTS = [
  {
    id: 'pembagi-tegangan',
    covers: ['resistor', 'pembagi tegangan', 'hukum ohm'],
    claim: 'Resistor 1 kΩ dan 2 kΩ seri pada baterai 9 V: tegangan di titik tengah 6 V dan arus 3 mA.',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['R', 4, 6, 0, 1000], ['R', 7, 6, 1, 2000], ['G', 4, 9, 0]],
        wires: [[2, 1, 3, 0]],
      });
      sim.run(0.01);
      const [, r1, r2] = sim.comps();
      return {
        ok: near(r2.v, 6, 0.005) && near(r1.i, 0.003, 0.005),
        measured: { v_tengah_V: r4(r2.v), arus_A: r4(r1.i) },
        expected: { v_tengah_V: 6, arus_A: 0.003 },
      };
    },
  },
  {
    id: 'hambatan-dalam-baterai',
    covers: ['baterai', 'hambatan dalam', 'tegangan terminal'],
    claim: 'Baterai 9 V dengan hambatan dalam 10 mΩ yang dibebani resistor 10 Ω: tegangan terminalnya turun sedikit di bawah 9 V (sekitar 8,991 V), tidak naik.',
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
        measured: { v_terminal_V: r4(r.v) },
        expected: { v_terminal_V: r4(exp) },
      };
    },
  },
  {
    id: 'konstanta-waktu-rc',
    covers: ['kapasitor', 'rc', 'konstanta waktu'],
    claim: 'Resistor 1 kΩ dan kapasitor 100 µF dari 9 V: kapasitor mencapai 63,2% tegangan setelah sekitar 0,1 detik (τ = R × C).',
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
        measured: { tau_detik: r4(t) },
        expected: { tau_detik: 0.1 },
      };
    },
  },
  {
    id: 'led-dengan-resistor',
    covers: ['led', 'resistor pembatas arus'],
    claim: 'LED merah (Vf sekitar 1,8 V) dengan resistor 330 Ω pada 9 V mengalirkan arus sekitar 21 mA.',
    run(sim) {
      sim.load({
        comps: [['V', 4, 9, 3, 9], ['R', 4, 6, 0, 330], ['D', 7, 6, 1, 1.8], ['G', 4, 9, 0]],
        wires: [[2, 1, 3, 0]],
      });
      sim.run(0.05);
      const led = sim.comps()[2];
      const exp = ledCurrent(9, 330.01, 1.8); // 0,01 Ω = hambatan dalam baterai di solver
      return {
        ok: near(led.i, exp, 0.02),
        measured: { arus_A: r4(led.i) },
        expected: { arus_A: r4(exp) },
      };
    },
  },
  {
    id: 'bc547-saklar-jenuh',
    covers: ['transistor', 'bjt', 'bc547', 'saklar transistor'],
    claim: 'BC547 sebagai saklar (basis lewat 10 kΩ, beban LED + 330 Ω pada 9 V) masuk jenuh: Vce di bawah 0,3 V dan arus kolektor sekitar 21 mA.',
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
        expected: { vce_maks_V: 0.3, ic_kisaran_A: [0.015, 0.028] },
      };
    },
  },
  {
    id: 'led-tanpa-resistor-meledak',
    covers: ['led', 'keselamatan', 'resistor pembatas arus'],
    claim: 'LED yang dipasang langsung ke baterai 9 V tanpa resistor membuat komponen terlalu panas dan meledak.',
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
          komponen_rusak: dead.map(c => c.t),
          meledak_pada_detik: r4(sim.time()),
          // diagnostik bila gagal: arus dan suhu LED di akhir
          arus_led_A: r4(led.i),
          suhu_led_C: r4(led.T),
        },
        expected: { minimal_rusak: 1 },
      };
    },
  },
];

// Tiap eksperimen memakai simulator baru agar tidak ada keadaan yang bocor antar eksperimen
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
