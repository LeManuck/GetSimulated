// GetSimulated: circuit generator UI. Adds a "Generate Circuit" button to the header and a dialog with the parameter form,
// calculation steps, parts list, and a button that places the circuit on the canvas.
// The calculation logic lives in generator.js (GEN). This file is loaded last and wrapped in try/catch, so if anything
// fails the simulator keeps working normally.
(function () {
  'use strict';
  try {
    if (typeof GEN === 'undefined' || typeof S === 'undefined' || typeof exm === 'undefined') return;

    const pats = GEN.list();
    let last = null; // latest calculation result that is ready to be placed

    // ---------- styles (use the colour variables from style.css so they follow the light/dark theme) ----------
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

    // ---------- DOM helper (array children are flattened) ----------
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

    // ---------- place a spec on the canvas (same as exm() in editor.js) ----------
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

    // ---------- dialog ----------
    const sel = h('select', { id: 'gen-pat' }, pats.map(p => h('option', { value: p.id, text: p.title })));
    const desc = h('div', { class: 'gen-desc' });
    const form = h('div', { class: 'prop-group' });
    const out = h('div', { class: 'gen-out' });
    const btnCalc = h('button', { class: 'pri', text: loc('Calculate') });
    const btnPlace = h('button', { text: loc('Place on canvas') });
    btnPlace.hidden = true;

    const modal = h('div', { id: 'gen-modal', hidden: '' },
      h('div', { class: 'modal-box', role: 'dialog', 'aria-label': loc('Circuit generator') },
        h('div', { class: 'modal-header' },
          h('h3', { text: loc('Circuit Generator') }),
          h('button', { text: '✕', 'aria-label': loc('Close'), style: 'border:none;background:transparent;font-size:16px', onclick: () => { modal.hidden = true; } })),
        h('div', { class: 'modal-body' },
          h('div', { class: 'gen-row' }, h('label', { for: 'gen-pat', text: loc('Circuit pattern') }), sel),
          desc, form,
          h('div', { class: 'gen-actions' }, btnCalc, btnPlace),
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
      btnPlace.hidden = true;
    }

    function calculate() {
      const pat = pats.find(p => p.id === sel.value);
      const params = {};
      pat.params.forEach(pr => { params[pr.id] = document.getElementById('gen-' + pr.id).value; });
      const g = GEN.generate(pat.id, params);
      out.replaceChildren();
      last = null;
      btnPlace.hidden = true;
      if (!g.ok) {
        out.append(h('div', { class: 'gen-warn', text: g.error }));
        return;
      }
      last = g;
      btnPlace.hidden = false;
      out.append(
        h('div', { class: 'gen-calc' }, g.calc.map(l => h('div', { text: l }))),
        h('table', null,
          h('thead', null, h('tr', null, h('th', { text: 'Ref' }), h('th', { text: loc('Component') }), h('th', { text: loc('Value') }))),
          h('tbody', null, g.parts.map(p => h('tr', null, h('td', { text: p.ref }), h('td', { text: p.name }), h('td', { text: p.value }))))),
        ...g.warnings.map(w => h('div', { class: 'gen-warn', text: w })),
        h('div', { class: 'gen-note', text: loc('Each pattern is tested automatically in the GetSimulated solver (measured values must match the calculation and no component may explode) for several example parameter sets. Parameters outside those examples have not been tested one by one.') }));
    }

    function place() {
      if (!last) return;
      loadSpec(last.spec);
      modal.hidden = true;
      note(loc('Circuit "{title}" placed', { title: last.title }));
    }

    sel.addEventListener('change', renderForm);
    btnCalc.addEventListener('click', calculate);
    btnPlace.addEventListener('click', place);
    addEventListener('keydown', e => { if (e.key === 'Escape') modal.hidden = true; });
    renderForm();

    // ---------- header button ----------
    const button = h('button', { id: 'btn-gen', title: loc('Generate a circuit automatically from design formulas') },
      h('span', { text: '✨' }), h('span', { text: loc('Generate Circuit') }));
    button.addEventListener('click', () => { modal.hidden = false; });
    const ex = document.getElementById('ex');
    if (ex && ex.parentNode) ex.parentNode.insertBefore(button, ex);
  } catch (e) {
    console.warn('Circuit generator is not active:', e);
  }
})();
