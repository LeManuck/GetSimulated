// GetSimulated: antarmuka pembuat rangkaian. Menambah tombol "Buat Rangkaian" di header dan jendela berisi form parameter,
// hasil perhitungan, daftar komponen, serta tombol untuk memasang rangkaian ke kanvas.
// Logika perhitungan ada di generator.js (GEN). File ini dimuat paling akhir dan dibungkus try/catch, jadi bila ada
// kesalahan, simulator tetap berjalan normal.
(function () {
  'use strict';
  try {
    if (typeof GEN === 'undefined' || typeof S === 'undefined' || typeof exm === 'undefined') return;

    const pats = GEN.list();
    let last = null; // hasil perhitungan terakhir yang siap dipasang

    // ---------- gaya (memakai variabel warna dari style.css supaya ikut tema terang/gelap) ----------
    const css = document.createElement('style');
    css.textContent = `
      #gen-modal{position:fixed;inset:0;background:rgba(15,23,42,.65);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:100;padding:16px}
      #gen-modal[hidden]{display:none}
      #gen-modal .modal-box{max-width:560px}
      #gen-modal .gen-row{display:flex;align-items:center;gap:8px}
      #gen-modal .gen-row label{font-size:11.5px;color:var(--mu);min-width:130px}
      #gen-modal .gen-row input,#gen-modal .gen-row select{flex:1;min-width:0}
      #gen-modal .gen-unit{font-size:11.5px;color:var(--mu);min-width:30px}
      #gen-modal .gen-desc{font-size:12px;color:var(--mu);line-height:1.5}
      #gen-modal .gen-out{display:flex;flex-direction:column;gap:10px;user-select:text;-webkit-user-select:text}
      #gen-modal .gen-calc{background:var(--bg);border:1px solid var(--ln);border-radius:var(--radius-sm);padding:10px;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;line-height:1.6}
      #gen-modal table{width:100%;border-collapse:collapse;font-size:12.5px}
      #gen-modal td,#gen-modal th{padding:6px 4px;border-bottom:1px solid var(--ln);text-align:left}
      #gen-modal th{color:var(--mu);font-size:11px;font-weight:600;text-transform:uppercase}
      #gen-modal .gen-warn{background:var(--wb);color:var(--wf);border:1px solid #f59e0b;border-radius:var(--radius-sm);padding:8px 10px;font-size:12px;line-height:1.5}
      #gen-modal .gen-note{font-size:11px;color:var(--mu)}
      #gen-modal .gen-actions{display:flex;gap:8px;flex-wrap:wrap}
    `;
    document.head.appendChild(css);

    // ---------- pembantu DOM (anak yang berupa array diratakan) ----------
    const h = (tag, attrs, ...kids) => {
      const el = document.createElement(tag);
      for (const k in attrs || {}) {
        if (k === 'class') el.className = attrs[k];
        else if (k === 'text') el.textContent = attrs[k];
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), attrs[k]);
        else el.setAttribute(k, attrs[k]);
      }
      kids.flat().forEach(c => { if (c != null) el.append(c); });
      return el;
    };

    // ---------- memasang spesifikasi ke kanvas (sama dengan exm() di editor.js) ----------
    function loadSpec(spec) {
      snap();
      S.comps = []; S.wires = []; S.links = {};
      spec.comps.forEach(([t, x, y, r, v, f, ct]) => S.comps.push({ id: ++S.nid, t, x, y, r, val: v ?? T[t].v, f: f ?? T[t].f, on: true, v: 0, i: 0, vd: 0, ct: ct ?? dct(t) }));
      spec.wires.forEach(([a, ta, b, tb]) => {
        const id = ++S.nid;
        S.links[id] = { a: { c: S.comps[a].id, t: ta }, b: { c: S.comps[b].id, t: tb } };
        reroute([id]);
      });
      S.sel = null;
      S.sw = null;
      V.z = 1; V.x = V.y = 0;
      build();
      ui();
    }

    // ---------- jendela ----------
    const sel = h('select', { id: 'gen-pat' }, pats.map(p => h('option', { value: p.id, text: p.title })));
    const desc = h('div', { class: 'gen-desc' });
    const form = h('div', { class: 'prop-group' });
    const out = h('div', { class: 'gen-out' });
    const btnHitung = h('button', { class: 'pri', text: 'Hitung' });
    const btnPasang = h('button', { text: 'Pasang di kanvas' });
    btnPasang.hidden = true;

    const modal = h('div', { id: 'gen-modal', hidden: '' },
      h('div', { class: 'modal-box', role: 'dialog', 'aria-label': 'Pembuat rangkaian' },
        h('div', { class: 'modal-header' },
          h('h3', { text: 'Pembuat Rangkaian' }),
          h('button', { text: '✕', 'aria-label': 'Tutup', style: 'border:none;background:transparent;font-size:16px', onclick: () => { modal.hidden = true; } })),
        h('div', { class: 'modal-body' },
          h('div', { class: 'gen-row' }, h('label', { for: 'gen-pat', text: 'Pola rangkaian' }), sel),
          desc, form,
          h('div', { class: 'gen-actions' }, btnHitung, btnPasang),
          out)));
    modal.addEventListener('pointerdown', e => { if (e.target === modal) modal.hidden = true; });
    document.body.appendChild(modal);

    function renderForm() {
      const pat = pats.find(p => p.id === sel.value);
      desc.textContent = pat.desc;
      form.replaceChildren(...pat.params.map(pr => {
        const id = 'gen-' + pr.id;
        let input;
        if (pr.options) {
          input = h('select', { id }, pr.options.map(([v, l]) => h('option', { value: v, text: l })));
          input.value = pr.def;
        } else {
          input = h('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', value: String(pr.def) });
        }
        return h('div', { class: 'gen-row' }, h('label', { for: id, text: pr.label }), input, h('span', { class: 'gen-unit', text: pr.unit || '' }));
      }));
      out.replaceChildren();
      last = null;
      btnPasang.hidden = true;
    }

    function hitung() {
      const pat = pats.find(p => p.id === sel.value);
      const params = {};
      pat.params.forEach(pr => { params[pr.id] = document.getElementById('gen-' + pr.id).value; });
      const g = GEN.generate(pat.id, params);
      out.replaceChildren();
      last = null;
      btnPasang.hidden = true;
      if (!g.ok) {
        out.append(h('div', { class: 'gen-warn', text: g.error }));
        return;
      }
      last = g;
      btnPasang.hidden = false;
      out.append(
        h('div', { class: 'gen-calc' }, g.calc.map(l => h('div', { text: l }))),
        h('table', null,
          h('thead', null, h('tr', null, h('th', { text: 'Ref' }), h('th', { text: 'Komponen' }), h('th', { text: 'Nilai' }))),
          h('tbody', null, g.parts.map(p => h('tr', null, h('td', { text: p.ref }), h('td', { text: p.name }), h('td', { text: p.value }))))),
        ...g.warnings.map(w => h('div', { class: 'gen-warn', text: w })),
        h('div', { class: 'gen-note', text: 'Pola ini diuji otomatis di solver GetSimulated (nilai terukur harus cocok dengan perhitungan dan tidak ada komponen yang meledak) untuk beberapa contoh parameter. Parameter di luar contoh itu belum diuji satu per satu.' }));
    }

    function pasang() {
      if (!last) return;
      loadSpec(last.spec);
      modal.hidden = true;
      note('Rangkaian "' + last.title + '" dipasang');
    }

    sel.addEventListener('change', renderForm);
    btnHitung.addEventListener('click', hitung);
    btnPasang.addEventListener('click', pasang);
    addEventListener('keydown', e => { if (e.key === 'Escape') modal.hidden = true; });
    renderForm();

    // ---------- tombol di header ----------
    const tombol = h('button', { id: 'btn-gen', title: 'Buat rangkaian otomatis dari rumus desain' },
      h('span', { text: '✨' }), h('span', { text: 'Buat Rangkaian' }));
    tombol.addEventListener('click', () => { modal.hidden = false; });
    const ex = document.getElementById('ex');
    if (ex && ex.parentNode) ex.parentNode.insertBefore(tombol, ex);
  } catch (e) {
    console.warn('Pembuat rangkaian tidak aktif:', e);
  }
})();
