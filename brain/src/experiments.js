// Lab eksperimen: tiap eksperimen membangun rangkaian di solver GetSimulated, menjalankannya, lalu membandingkan
// hasilnya dengan perhitungan teori. Hasilnya dipakai dua cara:
//  1. smoke test di CI: kalau gagal, berarti solver rusak (regresi) atau modelnya berubah;
//  2. bagian "experiments" di knowledge pack: perilaku yang terbukti di simulator, bukan sekadar kata web.
// Koordinat dan nomor pin sama dengan contoh rangkaian di EX (assets/js/core.js).
//
// Bagian kedua file ini (eksperimen "gen-*") menguji PEMBUAT RANGKAIAN (assets/js/generator.js): rangkaian yang
// dihasilkan harus berperilaku sesuai perhitungannya di solver, tidak meledak, dan tidak terlalu panas.
import { createRequire } from 'node:module';
import { createSim } from './sim.js';

const GEN = createRequire(import.meta.url)('../../assets/js/generator.js');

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

// ---------- Eksperimen pembuat rangkaian ----------
// Tiap kasus: rangkaian dibuat oleh GEN.generate, dijalankan dengan model panas aktif, lalu diperiksa:
//  (1) nilai terukur cocok dengan perhitungan pembuat, (2) tidak ada komponen yang meledak,
//  (3) untuk rangkaian DC, suhu keadaan tunak semua komponen di bawah 90% suhu rusaknya.
function hot(sim) {
  const out = [];
  for (const c of sim.comps()) {
    const t = sim.tss(c), m = sim.tmax(c);
    if (t != null && t > 0.9 * m) out.push({ jenis: c.t, suhu_C: r4(t), batas_C: m });
  }
  return out;
}

function genExperiment({ id, pattern, claim, covers, cases, measure }) {
  return {
    id,
    covers,
    claim,
    run() {
      const hasil = [];
      for (const params of cases) {
        const g = GEN.generate(pattern, params);
        if (!g.ok) { hasil.push({ params, ok: false, error: g.error }); continue; }
        const sim = createSim();
        sim.load(g.spec);
        const r = measure(sim, g, params);
        const rusak = sim.dead().map(c => c.t);
        const panas = r.dc ? hot(sim) : [];
        hasil.push({
          params,
          ok: r.ok && rusak.length === 0 && panas.length === 0,
          ...r.measured,
          harapan: r.expected,
          ...(rusak.length ? { rusak } : {}),
          ...(panas.length ? { terlalu_panas: panas } : {}),
        });
      }
      return {
        ok: hasil.every(h => h.ok),
        measured: hasil,
        expected: 'nilai terukur sesuai perhitungan pembuat, tidak ada komponen rusak atau terlalu panas',
      };
    },
  };
}

EXPERIMENTS.push(
  genExperiment({
    id: 'gen-led',
    pattern: 'led',
    covers: ['led', 'resistor pembatas arus', 'pembuat rangkaian'],
    claim: 'Pembuat rangkaian LED + resistor menghasilkan rangkaian yang arusnya sesuai perhitungan dan tidak terlalu panas.',
    cases: [
      { vs: 9, i: 15, warna: 'merah' },
      { vs: 5, i: 10, warna: 'hijau' },
      { vs: 12, i: 20, warna: 'biru' },
    ],
    measure(sim, g) {
      sim.run(0.05, { heat: true });
      const led = sim.comps()[2];
      return {
        dc: true,
        ok: near(led.i, g.expect.i, 0.05),
        measured: { arus_A: r4(led.i) },
        expected: { arus_A: r4(g.expect.i) },
      };
    },
  }),
  genExperiment({
    id: 'gen-pembagi',
    pattern: 'pembagi',
    covers: ['pembagi tegangan', 'resistor', 'pembuat rangkaian'],
    claim: 'Pembuat pembagi tegangan memilih pasangan resistor E12 yang tegangan keluarannya sesuai perhitungan.',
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
    covers: ['kapasitor', 'rc', 'konstanta waktu', 'pembuat rangkaian'],
    claim: 'Pembuat rangkaian RC menghasilkan konstanta waktu yang sesuai R × C.',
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
        measured: { tau_detik: r4(t) },
        expected: { tau_detik: r4(g.expect.tau) },
      };
    },
  }),
  genExperiment({
    id: 'gen-bjt',
    pattern: 'bjt',
    covers: ['transistor', 'bjt', 'bc547', 'saklar transistor', 'pembuat rangkaian'],
    claim: 'Pembuat saklar BC547 menghasilkan transistor yang jenuh (Vce di bawah 0,3 V) dengan arus LED sesuai perhitungan.',
    cases: [
      { vs: 9, i: 15, warna: 'merah' },
      { vs: 5, i: 10, warna: 'hijau' },
    ],
    measure(sim, g) {
      sim.run(0.02, { heat: true });
      const q = sim.comps()[4];
      return {
        dc: true,
        ok: q.v > 0 && q.v < 0.3 && near(q.i, g.expect.ic, 0.1) && q.ib > 0,
        measured: { vce_V: r4(q.v), ic_A: r4(q.i), ib_A: r4(q.ib) },
        expected: { vce_maks_V: 0.3, ic_A: r4(g.expect.ic) },
      };
    },
  }),
  genExperiment({
    id: 'gen-mosfet',
    pattern: 'mosfet',
    covers: ['mosfet', 'bs170', 'saklar mosfet', 'pembuat rangkaian'],
    claim: 'Pembuat saklar MOSFET BS170 menghasilkan MOSFET yang menghantar penuh (Vds di bawah 0,5 V) dengan arus LED sesuai perhitungan.',
    cases: [
      { vs: 9, i: 15, warna: 'merah' },
      { vs: 5, i: 10, warna: 'kuning' },
    ],
    measure(sim, g) {
      sim.run(0.02, { heat: true });
      const q = sim.comps()[3];
      return {
        dc: true,
        ok: q.v > 0 && q.v < 0.5 && near(q.i, g.expect.id, 0.1),
        measured: { vds_V: r4(q.v), id_A: r4(q.i) },
        expected: { vds_maks_V: 0.5, id_A: r4(g.expect.id) },
      };
    },
  }),
  genExperiment({
    id: 'gen-penyearah',
    pattern: 'penyearah',
    covers: ['penyearah', 'dioda', 'kapasitor', 'pembuat rangkaian'],
    claim: 'Pembuat penyearah setengah gelombang menghasilkan tegangan keluaran sekitar Vpuncak − 0,75 V dengan riak sesuai perhitungan.',
    cases: [
      { vp: 5, f: 50, r: 1000, ripple: 10 },
      { vp: 9, f: 60, r: 2200, ripple: 5 },
    ],
    measure(sim, g, p) {
      const C = sim.comps()[3];
      const total = 5000; // 0,5 detik
      const win = Math.round(2 / (p.f * 1e-4)); // dua periode terakhir
      let vmax = -Infinity, vmin = Infinity;
      for (let i = 0; i < total; i++) {
        sim.step(true);
        if (i >= total - win) { vmax = Math.max(vmax, C.v); vmin = Math.min(vmin, C.v); }
      }
      const rip = (vmax - vmin) / vmax;
      return {
        ok: vmax > p.vp - 1.3 && vmax < p.vp - 0.3 && rip <= 1.6 * g.expect.ripple,
        measured: { vmax_V: r4(vmax), riak: r4(rip) },
        expected: { vmax_V: r4(g.expect.vmax), riak_maks: r4(1.6 * g.expect.ripple) },
      };
    },
  }),
);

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
