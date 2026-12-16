// GetSimulated: user parts ("Parts library"). A visitor can import component files into this browser and use them like
// catalog parts, without any server and without waiting for anyone.
//
// File format (.gspart): the same JSON as a file in library/parts/components/ (// comments are allowed), with the part
// code in "_id". A file can also hold an array of such objects. The buttons in the dialog give a commented blank file per
// kind and an editable copy of any catalog part.
//
// Parts are validated with the same rules as the catalog (partcheck.js + PARTSCHEMA from parts.js), stored in
// localStorage and merged into PARTDB below, before core.js builds its tables. Rules for imported parts:
//   - the catalog wins: an id that exists in the catalog is refused (and skipped if the catalog gets it later)
//   - "reviewed" and "proposed" are dropped: nothing imported counts as checked against a datasheet
//   - only the validated fields reach PARTDB; other "_" keys are dropped except a short "_source"
// "Send to catalog" opens the GitHub issue form with the part file filled in; the workflow part-submissions.yml checks it
// again and adds it to the public catalog automatically (as a proposed part).
// Load order: parts.js -> partcheck.js -> userparts.js -> core.js.
const UserParts = (() => {
  if (typeof PARTSCHEMA === 'undefined' || typeof PartCheck === 'undefined' || typeof document === 'undefined') return null;

  const REPO = 'https://github.com/LeManuck/GetSimulated';
  const KEY = 'getsim-userparts', MAX_PARTS = 100, MAX_FILE = 100000, MAX_URL = 7000;
  const cat = { kinds: PARTSCHEMA.kinds, models: PARTSCHEMA.models, packages: PARTSCHEMA.packages };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  if (typeof I18N !== 'undefined') {
    I18N.id = Object.assign(I18N.id || {}, {
      'Parts library': 'Pustaka komponen',
      'Parts library: import your own components': 'Pustaka komponen: impor komponen buatan sendiri',
      'Import a part file': 'Impor file komponen',
      'Or paste the file content here': 'Atau tempel isi file di sini',
      'Check and add': 'Periksa dan tambahkan',
      'Get a file to edit': 'Ambil file untuk diedit',
      'Blank file for': 'File kosong untuk',
      'Copy of': 'Salinan dari',
      'Download': 'Unduh',
      'My parts': 'Komponen saya',
      'No parts imported yet.': 'Belum ada komponen yang diimpor.',
      'Remove': 'Hapus',
      'Send to catalog': 'Kirim ke katalog',
      'Opens a GitHub issue with the part file filled in. Needs a GitHub account. A valid part is added to the public catalog automatically, as a proposed part.': 'Membuka isu GitHub dengan file komponen sudah terisi. Perlu akun GitHub. Komponen yang valid ditambahkan otomatis ke katalog publik sebagai komponen usulan.',
      'This part is too long to send from here. Copy its file into the issue form yourself.': 'Komponen ini terlalu panjang untuk dikirim dari sini. Salin filenya ke formulir isu sendiri.',
      'Reload now': 'Muat ulang sekarang',
      'Added {n} part(s). Reload the page to use them (save your circuit first).': 'Ditambahkan {n} komponen. Muat ulang halaman untuk memakainya (simpan rangkaian dulu).',
      'Removed. Reload the page to apply (save your circuit first).': 'Dihapus. Muat ulang halaman untuk menerapkan (simpan rangkaian dulu).',
      'not loaded': 'tidak dimuat',
      'Nothing to import.': 'Tidak ada yang diimpor.',
      'File too large.': 'File terlalu besar.',
      'Too many parts (limit {n}).': 'Terlalu banyak komponen (batas {n}).',
      'Could not save: browser storage is full or blocked.': 'Gagal menyimpan: penyimpanan browser penuh atau diblokir.',
      'Parts are stored in this browser only. Imported parts have not been checked against a datasheet.': 'Komponen hanya disimpan di browser ini. Komponen hasil impor belum dicek ke datasheet.',
      'Part code. Change it to a new, unused code.': 'Kode komponen. Ganti dengan kode baru yang belum dipakai.'
    });
  }

  // ---------- storage ----------
  const read = () => {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  };
  const write = o => {
    try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
  };

  // Keep only what may be stored: the part values and a short _source
  const clean = comp => {
    const o = {};
    for (const [k, v] of Object.entries(comp)) {
      if (k === 'reviewed' || k === 'proposed') continue;
      if (k.startsWith('_')) { if (k === '_source' && typeof v === 'string') o[k] = v.slice(0, 200); continue; }
      o[k] = v;
    }
    return o;
  };

  // Parse and validate the text of a part file. Returns { ok: [{ id, comp }], errors: [message] }
  function check(text) {
    let data;
    try { data = PartCheck.parseJsonc(text); } catch (e) { return { ok: [], errors: ['Invalid JSON: ' + e.message] }; }
    const list = Array.isArray(data) ? data : [data];
    if (!list.length || list.length > 20) return { ok: [], errors: ['A file holds 1 to 20 parts.'] };
    const ok = [], errors = [];
    list.forEach((c, i) => {
      const id = c && typeof c === 'object' && !Array.isArray(c) ? c._id : undefined;
      const tag = typeof id === 'string' ? id : '#' + (i + 1);
      if (typeof id !== 'string') { errors.push(`${tag}: missing "_id" (the part code, for example "BC639")`); return; }
      if (has(PARTSCHEMA.components, id)) { errors.push(`${tag}: this code is already in the catalog, use another "_id"`); return; }
      const comp = clean(c);
      const problems = PartCheck.validateComponent(id, comp, cat);
      if (problems.length) problems.forEach(m => errors.push(`${tag}: ${m}`));
      else ok.push({ id, comp });
    });
    return { ok, errors };
  }

  // Put a validated part into PARTDB. Returns false when its slot is taken.
  function merge(id, comp) {
    const { table, shape, key, entry } = PartCheck.partEntry(cat, id, comp);
    const t = PARTDB[table];
    if (!t) return false;
    if (shape === 'array') t.push(entry);
    else if (!has(t, key)) t[key] = entry;
    else return false;
    return true;
  }

  // Merge the stored parts now, before core.js builds its tables
  const loaded = [], skipped = [];
  const stored = read();
  for (const id of Object.keys(stored)) {
    const comp = stored[id];
    const fine = !has(PARTSCHEMA.components, id) && comp && typeof comp === 'object' &&
      PartCheck.validateComponent(id, comp, cat).length === 0 && merge(id, comp);
    (fine ? loaded : skipped).push(id);
  }

  // ---------- files to download ----------
  const HEAD = '// GetSimulated part file (.gspart): JSON with // comments.\n' +
    '// Set "_id" to a new part code, change the values from the datasheet, then import it in the Parts library.\n';

  // Text of a part file with a short explanation after every value
  function render(id, comp, idDoc) {
    const kind = cat.kinds[comp.kind], fields = PartCheck.fieldsOf(kind, PartCheck.modelOf(cat, comp));
    const keys = ['kind'];
    if (comp.model !== undefined) keys.push('model');
    for (const k of Object.keys(fields)) {
      if (!fields[k].meta && k !== 'reviewed' && k !== 'proposed' && comp[k] !== undefined) keys.push(k);
    }
    const rows = [['_id', id, idDoc], ...keys.map(k => [k, comp[k], k === 'kind' ? kind.title : fields[k] && fields[k].doc])];
    const lines = rows.map(([k, v, d], i) =>
      `  ${JSON.stringify(k)}: ${JSON.stringify(v)}${i < rows.length - 1 ? ',' : ''}${d ? ' // ' + String(d).replace(/\s+/g, ' ') : ''}`);
    return `${HEAD}{\n${lines.join('\n')}\n}\n`;
  }

  // A plausible value for a required field of a blank file
  function sample(spec, comp) {
    if (spec.enum) return Array.isArray(spec.enum) ? spec.enum[0] : spec.enum === '@packages' ? Object.keys(cat.packages)[0] : undefined;
    if (spec.pins) return spec.pins;
    if (spec.number) {
      const r = spec.number === '@package.pmax' ? (cat.packages[comp.package] || {}).pmax : spec.number;
      return r ? Math.round((r[0] + r[1]) / 2 * 100) / 100 : 0;
    }
    if (spec.range) return [spec.range[0], spec.range[1]];
    if (spec.text) return 'Edit this text'.slice(0, spec.text.max).padEnd(spec.text.min, 'x');
    if (spec.boolean) return false;
    return undefined;
  }

  const idDoc = 'Part code. Change it to a new, unused code.';
  const sampleId = kind => ['MYPART1', 'MYDIODE', 'MYDIODE1', 'led-mine', 'cap-mine'].find(s => new RegExp(kind.idPattern).test(s)) || '';

  function skeleton(kindName) {
    const kind = cat.kinds[kindName], fields = PartCheck.fieldsOf(kind, cat.models[kind.defaultModel]);
    const comp = { kind: kindName };
    for (const [n, s] of Object.entries(fields)) {
      if (!s.required) continue;
      const v = sample(s, comp);
      if (v !== undefined) comp[n] = v;
    }
    return render(sampleId(kind), comp, idDoc);
  }

  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // The GitHub issue form with the part file filled in (field id part_file in .github/ISSUE_TEMPLATE/part-request.yml)
  const submitUrl = (id, comp) => `${REPO}/issues/new?template=part-request.yml&title=${encodeURIComponent('[Part] ' + id)}` +
    `&part_file=${encodeURIComponent(JSON.stringify(Object.assign({ _id: id }, comp), null, 2))}`;

  // ---------- dialog ----------
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e[k] = v;
      else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null) e.append(c);
    return e;
  };

  const css = `
#up{position:fixed;inset:0;background:rgba(15,23,42,.65);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:100;padding:16px}
#up[hidden]{display:none}
#up h4{font-size:13px;margin:0 0 6px}
#up textarea{width:100%;font:12px/1.4 ui-monospace,Consolas,monospace;color:var(--fg);background:var(--pn);border:1px solid var(--ln);border-radius:var(--radius-sm);padding:8px;user-select:text;-webkit-user-select:text;resize:vertical}
#up .up-sec{display:flex;flex-direction:column;gap:8px;padding-bottom:12px;border-bottom:1px solid var(--ln)}
#up .up-line{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#up .up-line select{flex:1;min-width:0}
#up .up-row{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 8px;border:1px solid var(--ln);border-radius:var(--radius-sm);background:var(--bg)}
#up .up-row small{color:var(--mu);margin-left:auto}
#up .up-err{color:var(--er);font-size:12px;user-select:text;-webkit-user-select:text}
#up .up-ok{color:var(--wr);font-size:12.5px}
#up .up-note{color:var(--mu);font-size:11.5px}
#btn-up{padding:6px 8px}
`;

  let modal, listBox, outBox;

  const note = (box, cls, text) => box.append(el('div', { class: cls }, text));
  const close = () => { modal.hidden = true; };
  const reloadBtn = () => el('button', { class: 'pri', onclick: () => location.reload() }, loc('Reload now'));

  function send(id) {
    const comp = read()[id];
    if (!comp) return;
    const url = submitUrl(id, comp);
    if (url.length > MAX_URL) { outBox.replaceChildren(); note(outBox, 'up-err', loc('This part is too long to send from here. Copy its file into the issue form yourself.')); return; }
    window.open(url, '_blank', 'noopener');
  }

  function renderList() {
    listBox.replaceChildren();
    const all = read(), ids = Object.keys(all);
    if (!ids.length) { listBox.append(el('div', { class: 'up-note' }, loc('No parts imported yet.'))); return; }
    for (const id of ids) {
      const c = all[id], k = c && cat.kinds[c.kind], bad = skipped.includes(id);
      listBox.append(el('div', { class: 'up-row' },
        el('b', {}, id),
        el('small', {}, (k ? loc(k.title) : '') + (bad ? ' · ' + loc('not loaded') : '')),
        bad ? null : el('button', { onclick: () => send(id) }, loc('Send to catalog')),
        el('button', { onclick: () => remove(id) }, loc('Remove'))));
    }
  }

  function remove(id) {
    const all = read();
    delete all[id];
    outBox.replaceChildren();
    if (!write(all)) { note(outBox, 'up-err', loc('Could not save: browser storage is full or blocked.')); return; }
    note(outBox, 'up-ok', loc('Removed. Reload the page to apply (save your circuit first).'));
    outBox.append(reloadBtn());
    renderList();
  }

  function add(text) {
    outBox.replaceChildren();
    if (text.length > MAX_FILE) { note(outBox, 'up-err', loc('File too large.')); return; }
    if (!text.trim()) { note(outBox, 'up-err', loc('Nothing to import.')); return; }
    const r = check(text);
    if (r.errors.length) { r.errors.forEach(m => note(outBox, 'up-err', m)); return; }
    const all = read();
    const fresh = r.ok.filter(p => !has(all, p.id)).length;
    if (Object.keys(all).length + fresh > MAX_PARTS) { note(outBox, 'up-err', loc('Too many parts (limit {n}).', { n: MAX_PARTS })); return; }
    for (const p of r.ok) all[p.id] = p.comp;
    if (!write(all)) { note(outBox, 'up-err', loc('Could not save: browser storage is full or blocked.')); return; }
    note(outBox, 'up-ok', loc('Added {n} part(s). Reload the page to use them (save your circuit first).', { n: r.ok.length }));
    outBox.append(reloadBtn());
    renderList();
  }

  function build() {
    const area = el('textarea', { rows: '8', spellcheck: 'false', placeholder: loc('Or paste the file content here') });
    const file = el('input', { type: 'file', accept: '.gspart,.json,.txt,text/plain,application/json' });
    file.onchange = async () => {
      const f = file.files[0];
      if (!f) return;
      outBox.replaceChildren();
      if (f.size > MAX_FILE) { note(outBox, 'up-err', loc('File too large.')); return; }
      area.value = await f.text();
    };
    outBox = el('div', { class: 'up-line', style: 'flex-direction:column;align-items:stretch' });
    listBox = el('div', { style: 'display:flex;flex-direction:column;gap:6px' });

    const kindSel = el('select', {}, Object.keys(cat.kinds).map(k => el('option', { value: k }, loc(cat.kinds[k].title))));
    const partSel = el('select', {}, Object.keys(PARTSCHEMA.components).map(id => el('option', { value: id }, id)));

    modal = el('div', { id: 'up', hidden: '' },
      el('div', { class: 'modal-box' },
        el('div', { class: 'modal-header' },
          el('h3', {}, loc('Parts library')),
          el('button', { onclick: close, style: 'border:none;background:transparent;font-size:16px' }, '✕')),
        el('div', { class: 'modal-body' },
          el('div', { class: 'up-sec' },
            el('h4', {}, loc('Import a part file')),
            file, area,
            el('div', { class: 'up-line' }, el('button', { class: 'pri', onclick: () => add(area.value) }, loc('Check and add'))),
            outBox),
          el('div', { class: 'up-sec' },
            el('h4', {}, loc('Get a file to edit')),
            el('div', { class: 'up-line' },
              el('span', { class: 'up-note' }, loc('Blank file for')), kindSel,
              el('button', { onclick: () => download(`new-${kindSel.value}.gspart`, skeleton(kindSel.value)) }, loc('Download'))),
            el('div', { class: 'up-line' },
              el('span', { class: 'up-note' }, loc('Copy of')), partSel,
              el('button', { onclick: () => download(`${partSel.value}-copy.gspart`, render(partSel.value + 'X', PARTSCHEMA.components[partSel.value], idDoc)) }, loc('Download')))),
          el('div', { class: 'up-sec', style: 'border-bottom:none' },
            el('h4', {}, loc('My parts')),
            listBox,
            el('div', { class: 'up-note' }, loc('Parts are stored in this browser only. Imported parts have not been checked against a datasheet.')),
            el('div', { class: 'up-note' }, loc('Opens a GitHub issue with the part file filled in. Needs a GitHub account. A valid part is added to the public catalog automatically, as a proposed part.'))))));
    // Typing in the dialog must not trigger the editor shortcuts (R rotates, Space pauses, Delete deletes)
    modal.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    document.body.append(el('style', {}, css), modal);
    renderList();
  }

  function open() {
    if (!modal) build();
    renderList();
    modal.hidden = false;
  }

  const btn = el('button', { id: 'btn-up', title: loc('Parts library: import your own components'), onclick: open });
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 19h16"/></svg>';
  const nav = document.querySelector('.nav-actions');
  if (nav) nav.insertBefore(btn, document.getElementById('vw') || null);

  return { check, loaded, skipped };
})();
