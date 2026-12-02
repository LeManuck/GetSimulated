// GetSimulated: pembuat rangkaian. Menghitung nilai komponen dari rumus desain, lalu menghasilkan rangkaian siap pakai
// (komponen + kabel dalam format yang sama dengan EX di core.js). TANPA LLM: murni rumus, bisa diperiksa benar atau salah.
//
// Dipakai di dua tempat:
//  - browser: gen-ui.js memuat file ini sebagai skrip biasa (GEN tersedia sebagai variabel global);
//  - Node:    brain/src/experiments.js memuatnya lewat require, lalu membuktikan tiap hasil di solver headless
//             (nilai terukur harus cocok dengan perhitungan, dan tidak boleh ada komponen yang meledak).
// Tata letak tiap pola memakai koordinat yang sudah terbukti di contoh rangkaian (EX), hanya nilai komponennya yang berubah.
(function (root) {
  'use strict';

  class GenError extends Error {}

  const NV = 2 * 0.02585; // konstanta dioda di core.js
  const R_INT = 0.01;     // hambatan dalam baterai di solver (core.js, step())
  const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  const STD_W = [0.125, 0.25, 0.5, 1, 2, 5, 10];
  // Vf LED di simulator = tegangan maju pada 10 mA (sama dengan pilihan warna LED di Inspektor)
  const WARNA = { merah: 1.8, kuning: 2.0, hijau: 2.1, biru: 3.0 };
  const WARNA_OPT = [['merah', 'Merah (Vf 1.8 V)'], ['kuning', 'Kuning (Vf 2.0 V)'], ['hijau', 'Hijau (Vf 2.1 V)'], ['biru', 'Biru (Vf 3.0 V)']];
  // MOSFET BS170 (sama dengan tabel TR di core.js)
  const BS170 = { k: 0.0127, vt: 2.1 };

  // ---------- Pembantu ----------
  const n = (x, d = 3) => String(+Number(x).toPrecision(d));

  function eng(x, u) {
    const a = Math.abs(x);
    if (a === 0) return '0' + u;
    for (const [s, p] of [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]) {
      if (a >= s * 0.9999) return n(x / s) + p + u;
    }
    return x.toExponential(1) + u;
  }

  // Nilai deret E12 terdekat: mode 'up' (>= x), 'down' (<= x), atau 'near'
  function series(x, mode) {
    if (!(x > 0) || !Number.isFinite(x)) throw new GenError('Perhitungan menghasilkan nilai yang tidak valid');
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

  // Arus LED + resistor seri dari Vd = Vf10 + NV*ln(I/10mA) (model dioda yang sama dengan solver)
  function ledCurrent(vs, r, vf) {
    let i = Math.max((vs - vf) / r, 1e-6);
    for (let k = 0; k < 300; k++) {
      const nx = (vs - (vf + NV * Math.log(i / 0.01))) / r;
      i += 0.7 * ((nx > 1e-9 ? nx : i / 2) - i);
    }
    return i;
  }

  const stdW = p => STD_W.find(w => w >= p) || Math.ceil(p);

  // Batas daya komponen di simulator: resistor 0.25 W (rusak sekitar 0.6 W), LED 0.06 W (rusak sekitar 0.095 W)
  function guardR(p, nama, warnings) {
    if (p > 0.4) throw new GenError(`${nama} harus menahan ${eng(p, 'W')}, terlalu besar untuk simulator (resistor 0.25 W). Turunkan arus atau tegangan.`);
    if (p > 0.25) warnings.push(`${nama} menahan ${eng(p, 'W')}: pakai resistor ${stdW(p * 2)} W atau lebih. Di simulator resistor akan terlihat panas.`);
  }
  function guardLed(vf, i, warnings) {
    const p = (vf + NV * Math.log(i / 0.01)) * i;
    if (p > 0.08) throw new GenError(`Daya LED ${eng(p, 'W')} terlalu besar untuk simulator (LED 0.06 W). Turunkan arus LED.`);
    if (p > 0.06) warnings.push(`Daya LED ${eng(p, 'W')} di atas 0.06 W: LED akan terlihat panas di simulator.`);
  }

  // Baca dan validasi parameter menurut skema; nilai angka boleh memakai koma desimal
  function read(params, schema) {
    const out = {};
    for (const s of schema) {
      const raw = params && params[s.id] !== undefined && params[s.id] !== '' ? params[s.id] : s.def;
      if (s.options) {
        if (!s.options.some(o => o[0] === raw)) throw new GenError(`${s.label}: pilihan tidak dikenal`);
        out[s.id] = raw;
        continue;
      }
      const v = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(',', '.'));
      if (!Number.isFinite(v)) throw new GenError(`${s.label} harus berupa angka`);
      if (v < s.min || v > s.max) throw new GenError(`${s.label} harus antara ${s.min} dan ${s.max} ${s.unit}`);
      out[s.id] = v;
    }
    return out;
  }

  const P_VS = (min, max, def) => ({ id: 'vs', label: 'Tegangan sumber', unit: 'V', def, min, max });
  const P_I = (max, def) => ({ id: 'i', label: 'Arus LED', unit: 'mA', def, min: 1, max });
  const P_WARNA = { id: 'warna', label: 'Warna LED', def: 'merah', options: WARNA_OPT };

  // ---------- Pola ----------
  const patterns = {
    led: {
      title: 'LED + resistor pembatas arus',
      desc: 'Baterai, resistor seri, dan LED. R = (Vs − Vf) / I, dibulatkan ke atas ke nilai E12 supaya arus tidak melebihi target.',
      params: [P_VS(3, 24, 9), P_I(30, 15), P_WARNA],
      build(P) {
        const vs = P.vs, i = P.i / 1000, vf = WARNA[P.warna], warnings = [];
        if (vs < vf + 0.5) throw new GenError(`Tegangan sumber terlalu rendah untuk LED ${P.warna} (Vf ${vf} V). Minimal ${n(vf + 0.5)} V.`);
        const rIdeal = (vs - vf) / i;
        const r = series(rIdeal, 'up');
        const iSim = ledCurrent(vs, r + R_INT, vf);
        guardR(iSim * iSim * r, 'Resistor', warnings);
        guardLed(vf, iSim, warnings);
        return {
          spec: { comps: [['V', 4, 9, 3, vs], ['R', 4, 6, 0, r], ['D', 7, 6, 1, vf], ['G', 4, 9, 0]], wires: [[2, 1, 3, 0]] },
          parts: [
            { ref: 'V1', name: 'Baterai', value: eng(vs, 'V') },
            { ref: 'R1', name: 'Resistor', value: eng(r, 'Ω') + ' (E12)' },
            { ref: 'D1', name: 'LED ' + P.warna, value: 'Vf ' + vf + ' V' },
          ],
          calc: [
            `R = (Vs − Vf) / I = (${n(vs)} − ${vf}) / ${n(P.i)} mA = ${eng(rIdeal, 'Ω')}`,
            `Dibulatkan ke atas ke nilai E12: ${eng(r, 'Ω')}`,
            `Arus sebenarnya ≈ ${n(iSim * 1000)} mA`,
            `Daya resistor ≈ ${eng(iSim * iSim * r, 'W')}`,
          ],
          warnings,
          expect: { i: iSim, r },
        };
      },
    },

    pembagi: {
      title: 'Pembagi tegangan',
      desc: 'Dua resistor seri. Mencari pasangan nilai E12 yang paling dekat dengan tegangan keluaran yang diminta, dengan arus pembagi mendekati nilai yang dipilih.',
      params: [
        { id: 'vin', label: 'Tegangan masukan', unit: 'V', def: 9, min: 1, max: 24 },
        { id: 'vout', label: 'Tegangan keluaran', unit: 'V', def: 3.3, min: 0.1, max: 23.9 },
        { id: 'i', label: 'Arus pembagi', unit: 'mA', def: 1, min: 0.05, max: 10 },
      ],
      build(P) {
        const vin = P.vin, vout = P.vout, warnings = [];
        if (vout >= vin - 0.05) throw new GenError('Tegangan keluaran harus lebih kecil dari tegangan masukan');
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
        if (!best) throw new GenError('Tidak ada pasangan resistor E12 yang cocok; ubah arus pembagi');
        const iAct = vin / (best.r1 + best.r2);
        guardR(iAct * iAct * Math.max(best.r1, best.r2), 'Resistor', warnings);
        const err = (best.v - vout) / vout * 100;
        if (Math.abs(err) > 3) warnings.push(`Tegangan keluaran meleset ${n(err, 2)}% karena keterbatasan nilai E12.`);
        warnings.push('Beban pada keluaran menurunkan tegangan; hambatan beban sebaiknya minimal 10x R2.');
        return {
          spec: { comps: [['V', 4, 9, 3, vin], ['R', 4, 6, 0, best.r1], ['R', 7, 6, 1, best.r2], ['G', 4, 9, 0]], wires: [[2, 1, 3, 0]] },
          parts: [
            { ref: 'V1', name: 'Baterai', value: eng(vin, 'V') },
            { ref: 'R1', name: 'Resistor atas', value: eng(best.r1, 'Ω') + ' (E12)' },
            { ref: 'R2', name: 'Resistor bawah', value: eng(best.r2, 'Ω') + ' (E12)' },
          ],
          calc: [
            `Vout = Vin × R2 / (R1 + R2) dengan R1 + R2 ≈ Vin / I = ${eng(rTot, 'Ω')}`,
            `Pasangan E12 terbaik: R1 = ${eng(best.r1, 'Ω')}, R2 = ${eng(best.r2, 'Ω')}`,
            `Vout = ${n(vin)} × ${eng(best.r2, 'Ω')} / ${eng(best.r1 + best.r2, 'Ω')} = ${n(best.v)} V (selisih ${n(err, 2)}%)`,
            `Arus pembagi ≈ ${n(iAct * 1000)} mA`,
          ],
          warnings,
          expect: { vout: best.v, i: iAct },
        };
      },
    },

    rc: {
      title: 'Pengisian kapasitor (RC)',
      desc: 'Resistor seri dengan kapasitor, dengan saklar. Konstanta waktu τ = R × C: kapasitor mencapai 63,2% tegangan setelah τ.',
      params: [
        P_VS(1, 12, 9),
        { id: 'tau', label: 'Konstanta waktu τ', unit: 'ms', def: 100, min: 5, max: 1000 },
        { id: 'r', label: 'Resistor', unit: 'Ω', def: 1000, min: 100, max: 100000 },
      ],
      build(P) {
        const warnings = [];
        const r = series(P.r, 'near');
        const tauT = P.tau / 1000;
        const c = series(tauT / r, 'near');
        const tau = r * c;
        if (Math.abs(tau - tauT) / tauT > 0.1) warnings.push(`τ sebenarnya ${eng(tau, 's')} karena keterbatasan nilai E12 (diminta ${eng(tauT, 's')}).`);
        warnings.push('Kapasitor elektrolit: pin 1 (+) harus ke arah resistor, seperti pada contoh RC.');
        return {
          spec: { comps: [['V', 4, 9, 3, P.vs], ['S', 4, 6, 0], ['R', 7, 6, 0, r], ['C', 10, 6, 1, c], ['G', 4, 9, 0]], wires: [[3, 1, 4, 0]] },
          parts: [
            { ref: 'V1', name: 'Baterai', value: eng(P.vs, 'V') },
            { ref: 'S1', name: 'Saklar', value: '' },
            { ref: 'R1', name: 'Resistor', value: eng(r, 'Ω') + ' (E12)' },
            { ref: 'C1', name: 'Kapasitor elektrolit', value: eng(c, 'F') + ' (E12)' },
          ],
          calc: [
            `C = τ / R = ${eng(tauT, 's')} / ${eng(r, 'Ω')} = ${eng(tauT / r, 'F')}`,
            `Nilai E12 terdekat: ${eng(c, 'F')}`,
            `τ sebenarnya = R × C = ${eng(tau, 's')}`,
            `Kapasitor mencapai ${n(P.vs * (1 - Math.exp(-1)))} V (63,2%) setelah ${eng(tau, 's')} dan ≈ ${n(P.vs * (1 - Math.exp(-5)))} V setelah ${eng(5 * tau, 's')}`,
          ],
          warnings,
          expect: { tau, r, c },
        };
      },
    },

    bjt: {
      title: 'Saklar transistor NPN (BC547) untuk LED',
      desc: 'Saklar menyalakan LED lewat transistor BC547. Transistor dijenuhkan dengan hFE paksa 10: Ib = Ic / 10, Rb = (Vs − 0,7) / Ib (dibulatkan ke bawah).',
      params: [P_VS(3.3, 24, 9), P_I(30, 15), P_WARNA],
      build(P) {
        const vs = P.vs, ic = P.i / 1000, vf = WARNA[P.warna], warnings = [];
        const VCE = 0.2;
        if (vs < vf + VCE + 0.5) throw new GenError(`Tegangan sumber terlalu rendah untuk LED ${P.warna}. Minimal ${n(vf + VCE + 0.5)} V.`);
        const rcIdeal = (vs - vf - VCE) / ic;
        const rc = series(rcIdeal, 'up');
        const iSim = ledCurrent(vs - 0.1, rc + R_INT, vf);
        guardR(iSim * iSim * rc, 'Resistor kolektor', warnings);
        guardLed(vf, iSim, warnings);
        const ib = ic / 10;
        const rbIdeal = (vs - 0.7) / ib;
        const rb = series(rbIdeal, 'down');
        const ibAct = (vs - 0.7) / rb;
        if ((vs - 0.7) * (vs - 0.7) / rb > 0.25) warnings.push('Resistor basis menahan lebih dari 0.25 W.');
        return {
          spec: {
            comps: [['V', 4, 12, 3, vs], ['G', 4, 12, 0], ['S', 4, 9, 0], ['R', 7, 9, 0, rb], ['Q', 10, 9, 0, null, null, 'BC547'], ['D', 10, 5, 1, vf], ['R', 10, 2, 1, rc]],
            wires: [[0, 1, 6, 0], [4, 2, 1, 0]],
          },
          parts: [
            { ref: 'V1', name: 'Baterai', value: eng(vs, 'V') },
            { ref: 'S1', name: 'Saklar', value: '' },
            { ref: 'R1', name: 'Resistor basis', value: eng(rb, 'Ω') + ' (E12)' },
            { ref: 'Q1', name: 'Transistor NPN', value: 'BC547 (kaki C-B-E)' },
            { ref: 'R2', name: 'Resistor kolektor', value: eng(rc, 'Ω') + ' (E12)' },
            { ref: 'D1', name: 'LED ' + P.warna, value: 'Vf ' + vf + ' V' },
          ],
          calc: [
            `Rc = (Vs − Vf − Vce(sat)) / Ic = (${n(vs)} − ${vf} − ${VCE}) / ${n(P.i)} mA = ${eng(rcIdeal, 'Ω')} → ${eng(rc, 'Ω')} (E12, ke atas)`,
            `Arus LED ≈ ${n(iSim * 1000)} mA`,
            `Ib = Ic / 10 = ${n(ib * 1000)} mA; Rb = (Vs − 0,7) / Ib = ${eng(rbIdeal, 'Ω')} → ${eng(rb, 'Ω')} (E12, ke bawah)`,
            `Arus basis sebenarnya ≈ ${n(ibAct * 1000)} mA`,
          ],
          warnings,
          expect: { ic: iSim, rc, rb },
        };
      },
    },

    mosfet: {
      title: 'Saklar MOSFET N (BS170) untuk LED',
      desc: 'Saklar memberi tegangan ke gate BS170. Gate tidak menarik arus, jadi cukup resistor 100 kΩ ke GND agar gate tidak mengambang saat saklar dibuka.',
      params: [P_VS(5, 18, 9), P_I(25, 15), P_WARNA],
      build(P) {
        const vs = P.vs, id = P.i / 1000, vf = WARNA[P.warna], warnings = [];
        if (vs < vf + 0.8) throw new GenError(`Tegangan sumber terlalu rendah untuk LED ${P.warna}. Minimal ${n(vf + 0.8)} V.`);
        const rcIdeal = (vs - vf - 0.1) / id;
        const rc = series(rcIdeal, 'up');
        const iSim = ledCurrent(vs - 0.05, rc + R_INT, vf);
        guardR(iSim * iSim * rc, 'Resistor drain', warnings);
        guardLed(vf, iSim, warnings);
        const vov = vs - BS170.vt;
        const disc = vov * vov - iSim / BS170.k;
        if (disc <= 0) throw new GenError('BS170 tidak sanggup mengalirkan arus sebesar itu pada tegangan gate ini');
        const vds = vov - Math.sqrt(disc);
        if (vds > 0.5) throw new GenError(`Vds BS170 ≈ ${n(vds)} V, terlalu tinggi (MOSFET tidak penuh menghantar). Naikkan tegangan atau turunkan arus.`);
        return {
          spec: {
            comps: [['V', 1, 12, 3, vs], ['G', 1, 12, 0], ['S', 1, 9, 0], ['Q', 7, 9, 0, null, null, 'BS170'], ['D', 7, 5, 1, vf], ['R', 7, 2, 1, rc], ['R', 4, 9, 1, 1e5]],
            wires: [[0, 1, 5, 0], [2, 1, 3, 0], [3, 2, 1, 0], [6, 1, 1, 0]],
          },
          parts: [
            { ref: 'V1', name: 'Baterai', value: eng(vs, 'V') },
            { ref: 'S1', name: 'Saklar', value: '' },
            { ref: 'Q1', name: 'MOSFET N', value: 'BS170 (kaki D-G-S)' },
            { ref: 'R1', name: 'Resistor drain', value: eng(rc, 'Ω') + ' (E12)' },
            { ref: 'R2', name: 'Resistor gate ke GND', value: '100kΩ' },
            { ref: 'D1', name: 'LED ' + P.warna, value: 'Vf ' + vf + ' V' },
          ],
          calc: [
            `Rd = (Vs − Vf − Vds) / Id = (${n(vs)} − ${vf} − 0,1) / ${n(P.i)} mA = ${eng(rcIdeal, 'Ω')} → ${eng(rc, 'Ω')} (E12, ke atas)`,
            `Arus LED ≈ ${n(iSim * 1000)} mA`,
            `Vgs = ${n(vs)} V, Vth BS170 ≈ ${BS170.vt} V → Vds ≈ ${n(vds)} V (daerah linear, MOSFET menghantar penuh)`,
          ],
          warnings,
          expect: { id: iSim, rc, vdsMax: 0.5 },
        };
      },
    },

    penyearah: {
      title: 'Penyearah setengah gelombang + kapasitor penghalus',
      desc: 'Sumber AC, dioda, kapasitor, dan beban. C = 1 / (f × R × riak), dibulatkan ke atas ke nilai E12. Tegangan keluaran ≈ Vpuncak − 0,75 V.',
      params: [
        { id: 'vp', label: 'Tegangan puncak AC', unit: 'V', def: 5, min: 2, max: 12 },
        { id: 'f', label: 'Frekuensi', unit: 'Hz', def: 50, min: 20, max: 1000 },
        { id: 'r', label: 'Hambatan beban', unit: 'Ω', def: 1000, min: 100, max: 100000 },
        { id: 'ripple', label: 'Riak maksimum', unit: '%', def: 10, min: 2, max: 30 },
      ],
      build(P) {
        const warnings = [];
        const r = series(P.r, 'near');
        const cIdeal = 1 / (P.f * r * P.ripple / 100);
        const c = series(cIdeal, 'up');
        const rip = 1 / (P.f * r * c);
        // Kapasitor besar menarik arus lonjakan C × dV/dt saat pengisian awal; sumber AC simulator (I² × 1 Ω) bisa meledak
        const surge = c * 2 * Math.PI * P.f * P.vp;
        if (surge > 3) throw new GenError(`Arus lonjakan awal ≈ ${n(surge)} A, terlalu besar untuk sumber AC simulator. Naikkan riak atau hambatan beban, atau naikkan frekuensi.`);
        warnings.push('Sumber AC di simulator ideal (hambatan dalam 10 mΩ); pada rangkaian nyata tegangan dan arus lonjakan berbeda.');
        return {
          spec: {
            comps: [['A', 4, 9, 3, P.vp, P.f], ['J', 4, 6, 0], ['R', 7, 6, 1, r], ['C', 10, 6, 1, c], ['G', 4, 9, 0]],
            wires: [[2, 0, 3, 0], [3, 1, 2, 1], [2, 1, 4, 0]],
          },
          parts: [
            { ref: 'V1', name: 'Sumber AC', value: `${n(P.vp)} V puncak, ${n(P.f)} Hz` },
            { ref: 'D1', name: 'Dioda', value: '1N4148' },
            { ref: 'R1', name: 'Beban', value: eng(r, 'Ω') + ' (E12)' },
            { ref: 'C1', name: 'Kapasitor elektrolit', value: eng(c, 'F') + ' (E12)' },
          ],
          calc: [
            `C = 1 / (f × R × riak) = 1 / (${n(P.f)} × ${eng(r, 'Ω')} × ${n(P.ripple / 100)}) = ${eng(cIdeal, 'F')} → ${eng(c, 'F')} (E12, ke atas)`,
            `Riak sebenarnya ≈ ${n(rip * 100, 2)}%`,
            `Tegangan keluaran ≈ ${n(P.vp - 0.75)} V (Vpuncak − drop dioda)`,
            `Arus lonjakan awal ≈ ${n(surge)} A`,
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

  // Mengembalikan { ok: true, id, title, spec, parts, calc, warnings, expect } atau { ok: false, error }
  function generate(id, params) {
    const pat = patterns[id];
    if (!pat) return { ok: false, error: `Pola "${id}" tidak dikenal` };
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
