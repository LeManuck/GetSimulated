// GetSimulated: application. Toolbar, Pick Parts, inspector panel, canvas drawing, simulation loop and boot.
// Loaded last; uses globals from i18n.js, core.js, scope.js and editor.js.

// Tools (wires are created by dragging from a pin, so there is no Wire tool)
const TOOLS = [
  ['sel', 'Select', 'V'],
  ['rot', 'Rotate', 'R'],
  ['del', 'Delete', 'Del']
];

$('#main-tools').innerHTML = TOOLS.map(([k, n, kbd]) => {
  n = loc(n);
  if (k == 'rot') {
    return `<button class="tool-btn" onclick="rot()" title="${loc('Rotate selected component (R)')}">${ico(k, 18)}<span>${n}</span><kbd>${kbd}</kbd></button>`;
  }
  if (k == 'del') {
    return `<button class="tool-btn" onclick="del()" title="${loc('Delete selected component / wire (Del)')}">${ico(k, 18)}<span>${n}</span><kbd>${kbd}</kbd></button>`;
  }
  return `<button class="tool-btn" data-k="${k}" onclick="setTool('${k}')" title="${n} (${kbd})">${ico(k, 18)}<span>${n}</span><kbd>${kbd}</kbd></button>`;
}).join('');

$('#ex').innerHTML = `<option value="">${loc('Example circuits…')}</option>` + EX.map((e, i) => `<option value="${i}">${e[0]}</option>`).join('');
$('#ex').onchange = e => { if (e.target.value !== '') exm(+e.target.value); e.target.value = ''; };

$('#dt').onchange = e => S.dt = +e.target.value;

$('#run').onclick = () => { S.run = !S.run; ui(); };

$('#btn-help').onclick = () => { $('#modal-help').hidden = !$('#modal-help').hidden; };

$('#th').onclick = () => {
  const d = document.documentElement;
  const cur = d.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  d.dataset.theme = cur === 'dark' ? 'light' : 'dark';
};

// Oscilloscope controls
$('#sc-vdiv').innerHTML = VD.map(v => `<option value="${v}">${fmt(v, 'V')}</option>`).join('');
$('#sc-tdiv').innerHTML = TD.map(v => `<option value="${v}">${fmt(v, 's')}</option>`).join('');
$('#sc-vdiv').onchange = e => { SC.vdiv = +e.target.value; scopeUi(); };
$('#sc-tdiv').onchange = e => { SC.tdiv = +e.target.value; scopeReset(); };
$('#sc-mode').onchange = e => { SC.mode = e.target.value; scopeUi(); };
$('#sc-edge').onchange = e => { SC.edge = +e.target.value; };
$('#sc-lv').oninput = e => { SC.lv = +e.target.value; scopeUi(); };
$('#sc-pos').oninput = e => { SC.pos = +e.target.value; scopeUi(); };
$('#sc-run').onclick = () => {
  if (SC.st == 'stop') { SC.st = 'arm'; SC.cnt = 0; }
  else { SC.st = 'stop'; SC.fr = null; }
  scopeUi();
};
$('#sc-auto').onclick = scopeAuto;

// Category keys are English identifiers; they are translated only when displayed
const CATS = ['All', 'Power', 'Passive', 'Semiconductor', 'Control'];

// One picker entry per component kind: all LED colours and all diode codes live behind a single LED / Diode entry, and
// every transistor behind a single Transistor entry. [kind, name, category, search keywords].
// Search matches the displayed name and category, the English keywords and their translation.
const PICKER = [
  ['V', 'Battery', 'Power', 'battery dc power supply voltage source'],
  ['A', 'AC source', 'Power', 'ac sine generator alternating power'],
  ['G', 'GND', 'Power', 'ground reference zero'],
  ['R', 'Resistor', 'Passive', 'resistance ohm resistance'],
  ['C', 'Capacitor', 'Passive', 'capacitor farad electrolytic ceramic tantalum film mylar mkt'],
  ['L', 'Inductor', 'Passive', 'coil inductor henry'],
  ['D', 'LED', 'Semiconductor', 'light led diode emitting red yellow green blue'],
  ['J', 'Diode', 'Semiconductor', 'diode rectifier 1n4148 1n4007 schottky 1n5819 bat54'],
  ['S', 'Switch', 'Control', 'switch button on off'],
  ['Q', 'Transistor', 'Semiconductor', 'transistor bjt mosfet fet npn pnp n-channel p-channel 2n3904 2n3906 bc547 bc557 bc337 pn2222a tip31 tip32 2n7000 bs170 irlz44 irf540 irf9540 switch amplifier base collector emitter gate drain source']
];

let Q = '', CT = 'All';

function pick(o) {
  $('#pk').hidden = !o;
  if (o) {
    $('#q').value = Q = '';
    CT = 'All';
    rp();
    setTimeout(() => $('#q').focus(), 50);
  }
}

function rp() {
  $('#cc').innerHTML = CATS.map(c => `<button class="${c == CT ? 'on' : ''}" onclick="CT='${c}';rp()">${loc(c)}</button>`).join('');
  const q = Q.toLowerCase().trim();
  const list = PICKER.map((p, i) => [p, i]).filter(([p]) => (CT == 'All' || p[2] == CT) && (!q || (loc(p[1]) + ' ' + loc(p[2]) + ' ' + p[3] + ' ' + loc(p[3])).toLowerCase().includes(q)));
  $('#pl').innerHTML = list.length ? list.map(([p, i]) => `
    <button class="part-card" onclick="usePart(${i})">
      ${ico(p[0], 24)}
      <div class="part-card-info">
        <b>${loc(p[1])}</b>
        <small>${loc(p[2])}</small>
      </div>
    </button>`).join('') : `<p style="color:var(--mu); padding:10px;">${loc('No matching components.')}</p>`;
}

function rcb() {
  $('#rc').innerHTML = S.rc.map(i => {
    const p = PICKER[i];
    return `<button class="part-recent-btn" onclick="usePart(${i})">${ico(p[0], 18)} <span>${loc(p[1])}</span> <small>${loc(p[2])}</small></button>`;
  }).join('');
}

function usePart(i) {
  const p = PICKER[i];
  S.tool = p[0];
  S.pv = null; // default value comes from the component kind
  S.wd = null;
  S.rc = [i, ...S.rc.filter(x => x != i)].slice(0, 4);
  pick(0);
  rcb();
  ui();
}

$('#q').oninput = e => { Q = e.target.value; rp(); };
$('#pk').onclick = e => { if (e.target.id == 'pk') pick(0); };
$('#modal-help').onclick = e => { if (e.target.id == 'modal-help') $('#modal-help').hidden = true; };

$('#vw').onclick = () => { S.real = !S.real; ui(); };

const pinName = e => {
  if (e.c == null) return loc('point on another wire');
  const c = cb(e.c);
  return c ? `${T[c.t].n} (${pinInfo(c, e.t)[0]})` : '?';
};

// Transistor code groups in the inspector selector
const KG = [['npn', 'NPN transistor'], ['pnp', 'PNP transistor'], ['nmos', 'N-channel MOSFET'], ['pmos', 'P-channel MOSFET']];

// Label of one gain choice in the inspector: typical, the ends of the datasheet range, or a datasheet gain group
const gainLabel = g => g.key == 'typ' ? loc('Typical') + ' · ' + g.bf
  : g.key == 'min' ? loc('Minimum of range') + ' · ' + g.bf
  : g.key == 'max' ? loc('Maximum of range') + ' · ' + g.bf
  : loc('Group {g}', { g: g.key }) + ' · ' + g.range[0] + '–' + g.range[1] + ' (≈' + g.bf + ')';

function ui() {
  document.querySelectorAll('#main-tools [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k == S.tool));
  $('#run-icon').textContent = S.run ? '⏸' : '▶';
  $('#run-label').textContent = S.run ? loc('Pause') : loc('Run');
  $('#run').classList.toggle('pri', S.run);
  $('#clock-pill').classList.toggle('paused', !S.run);
  $('#vw-label').textContent = S.real ? loc('Picture') : loc('Schematic');

  const c = S.sel, w = S.sw, p = $('#pn');

  if (!c && w == null) {
    $('#dso-comp-badge').textContent = '-';
    p.innerHTML = `
      <div class="card">
        <div class="card-header">
          <span class="card-title">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            ${loc('Quick Guide')}
          </span>
        </div>
        <div class="guide-box">
          ${loc('Press <strong>Pick Parts</strong> to choose a component, then click the canvas to place it.')}
          <ul class="guide-list">
            <li>${loc('<b>Press and drag from a pin</b> (the blue dot at the end of a component) to another component\'s pin to connect a wire.')}</li>
            <li>${loc('Click a wire to select it: <b>drag the midpoint of a segment to bend it</b>, or drag its end to another pin. Press <strong>Delete (Del)</strong> to remove it.')}</li>
            <li>${loc('A faulty circuit (short circuit, reversed capacitor, no resistor) makes components <b>overheat and explode</b>.')}</li>
            <li>${loc('Choose <b>Transistor</b>, then change its code (2N3904, BC547, IRF540N and more) in this panel; leg order and package follow the real part.')}</li>
          </ul>
        </div>
      </div>`;
    return;
  }

  // Selected wire inspector
  if (!c && w != null) {
    $('#dso-comp-badge').textContent = loc('Wire');
    const lk = S.links[w];
    p.innerHTML = `
      <div class="card">
        <div class="card-header">
          <span class="card-title">${ico('wire', 18)} ${loc('Selected Wire')}</span>
          <span style="font-size:11px; padding:2px 8px; border-radius:999px; background:var(--ac-subtle); color:var(--ac); font-weight:600;">${loc('Wire')}</span>
        </div>
        <div class="guide-box">
          ${lk ? `${loc('From:')} <b>${pinName(lk.a)}</b><br>${loc('To:')} <b>${pinName(lk.b)}</b>` : loc('Wire segment from an old save.')}
          <small style="color:var(--mu); display:block; margin-top:8px;">
            ${loc('Drag the point in the middle of a segment to bend the wire. Drag a wire end to another pin to move it.')}
          </small>
        </div>
        <div style="margin-top:12px;">
          <button style="width:100%; border-color:var(--er); color:var(--er); font-weight:600;" onclick="del()">
            ${loc('Delete Wire (Del)')}
          </button>
        </div>
      </div>`;
    return;
  }

  // Selected component inspector
  const t = T[c.t];
  $('#dso-comp-badge').textContent = c.t == 'Q' ? (TR[c.ct] ? c.ct : TR_DEF) : t.n;
  const labelPreset = c.t == 'D' ? loc('LED colour') : c.t == 'J' ? loc('Diode type') : loc('Preset value');

  let h = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">${ico(c.t, 18)} ${t.n}</span>
        <span style="font-size:11px; padding:2px 8px; border-radius:999px; background:var(--ac-subtle); color:var(--ac); font-weight:600;">${loc('Selected')}</span>
      </div>`;

  if (c.dead) {
    h += `<div class="dead-box"><b>${loc('💥 Component failed')}</b><br>${t.n} ${c.t == 'Q' ? c.ct + ' ' : ''}${c.why}.<br>${loc('Fix the circuit, then press <b>Reset Simulation</b>.')}</div>`;
  }
  h += '<div class="prop-group">';

  if (c.t == 'S') {
    h += `<button class="${c.on ? 'on' : ''}" style="width:100%; min-height:36px;" onclick="S.sel.on=!S.sel.on;ui()">
            ${c.on ? loc('Status: Closed (ON / Connected)') : loc('Status: Open (OFF / Disconnected)')}
          </button>`;
  } else if (c.t == 'C') {
    // Capacitor: the selector is only for the type; the capacitance is typed manually (default 10 µF)
    const ck = capKey(c);
    h += `<div class="prop-row">
            <label>${loc('Type')}</label>
            <select id="ctp">
              ${Object.keys(CAPT).map(k => `<option value="${k}" ${k == ck ? 'selected' : ''}>${CAPT[k].n}</option>`).join('')}
            </select>
          </div>
          <div class="prop-row">
            <label>${loc('Capacitance')}</label>
            <input id="iv" value="${fmt(c.val, '')}" placeholder="${loc('Example: 10u, 470n, 100p')}">
            <span style="font-weight:600; min-width:20px;">${t.u}</span>
          </div>`;
  } else if (c.t == 'Q') {
    // Transistor: pick a real part code; kind, package, leg order and parameters follow the code. A bipolar part with
    // several gain choices (datasheet range or gain groups) also gets a gain selector.
    const P = tp(c), key = TR[c.ct] ? c.ct : TR_DEF;
    const gcs = isB(c) ? (TR[key].gc || []) : [];
    const gcur = c.hg && TR[key].vr && TR[key].vr[c.hg] ? c.hg : 'typ';
    const gainRow = gcs.length > 1
      ? `<div class="prop-row">
            <label>${loc('Gain (hFE)')}</label>
            <select id="qhg">
              ${gcs.map(g => `<option value="${g.key}" ${g.key == gcur ? 'selected' : ''}>${gainLabel(g)}</option>`).join('')}
            </select>
          </div>`
      : '';
    h += `<div class="prop-row">
            <label>${loc('Code')}</label>
            <select id="qtp">
              ${KG.map(([k, n]) => `<optgroup label="${loc(n)}">${Object.keys(TR).filter(x => TR[x].k == k).map(x => `<option value="${x}" ${x == key ? 'selected' : ''}>${x}</option>`).join('')}</optgroup>`).join('')}
            </select>
          </div>
          ${gainRow}
          <div class="temp-note" style="padding-left:0; margin:0;">
            ${P.d}.<br>${loc('Package')} ${P.pk == 'TO220' ? 'TO-220' : 'TO-92'} · ${loc('legs top to bottom:')} <b>${P.o.split('').join(' · ')}</b> · ${isB(c) ? 'hFE ' + P.bf : 'Vth ' + P.vt + ' V'}
          </div>`;
  } else if (c.t != 'G') {
    const m = t.p.includes(c.val);
    h += `<div class="prop-row">
            <label>${labelPreset}</label>
            <select id="sv">
              ${t.p.map((v, i) => `<option value="${v}" ${v == c.val ? 'selected' : ''}>${t.nm ? t.nm[i] + ' ' : ''}${fmt(v, t.u)}</option>`).join('')}
              <option value="x" ${m ? '' : 'selected'}>${loc('Custom')}</option>
            </select>
          </div>
          <div class="prop-row">
            <label>${loc('Value input')}</label>
            <input id="iv" value="${fmt(c.val, '')}" placeholder="${loc('Example: 10k, 4.7u')}">
            <span style="font-weight:600; min-width:20px;">${t.u}</span>
          </div>`;
    if (c.t == 'A') {
      h += `<div class="prop-row">
              <label>${loc('Frequency')}</label>
              <select id="fv">
                ${t.fp.map(v => `<option value="${v}" ${v == c.f ? 'selected' : ''}>${fmt(v, 'Hz')}</option>`).join('')}
              </select>
            </div>`;
    }
  }

  // Small temperature indicator next to the value controls (updated every frame in loop())
  if (thp(c)) {
    h += `<div class="temp-row" title="${loc('Component temperature')}">
            <label>${loc('Temperature')}</label>
            <div class="temp-bar"><i id="tf"></i></div>
            <b id="tt">${Math.round(c.T ?? TAMB)}°C</b>
          </div>
          <div class="temp-note" id="tl"></div>`;
  }
  h += '</div>';

  if (c.t != 'G') {
    h += `
      <div class="dmm-grid">
        <div class="dmm-card"><small>${loc('Voltage (V)')}</small><b id="rv">0V</b></div>
        <div class="dmm-card"><small>${loc('Current (I)')}</small><b id="ri">0A</b></div>
        <div class="dmm-card"><small>${loc('Power (P)')}</small><b id="rp">0W</b></div>
      </div>`;
    if (is3(c)) {
      // Transistor: the card voltage and current are Vce / Ic or Vds / Id; the rest goes in this line
      h += '<div class="temp-note" id="tx" style="padding-left:0; margin:-6px 0 10px;"></div>';
    }
  }

  h += `
    <div style="display:flex; gap:6px; margin-top:10px;">
      <button style="flex:1;" onclick="rot()" title="${loc('Rotate 90° (R)')}">${loc('↻ Rotate (R)')}</button>
      <button style="flex:1; border-color:var(--er); color:var(--er); font-weight:600;" onclick="del()" title="${loc('Delete (Del)')}">${loc('Delete (Del)')}</button>
    </div>
  </div>`;

  p.innerHTML = h;

  if ($('#sv')) {
    $('#sv').onchange = e => {
      if (e.target.value != 'x') { snap(); c.val = +e.target.value; ui(); }
      else $('#iv').focus();
    };
  }
  if ($('#iv')) {
    $('#iv').onchange = e => {
      const v = parse(e.target.value);
      if (v > 0) { snap(); c.val = v; }
      ui();
    };
  }
  if ($('#fv')) $('#fv').onchange = e => { c.f = +e.target.value; ui(); };
  if ($('#ctp')) $('#ctp').onchange = e => { snap(); c.ct = e.target.value; ui(); };
  // Changing the transistor code moves the legs, so attached wires are re-routed and the simulation restarts. The gain
  // choice belongs to the old code, so it goes back to typical.
  if ($('#qtp')) $('#qtp').onchange = e => { snap(); c.ct = e.target.value; c.hg = undefined; reroute(linksOf(c.id)); build(); ui(); };
  // Changing the gain only changes a parameter of the model: the simulation keeps running
  if ($('#qhg')) $('#qhg').onchange = e => { snap(); c.hg = e.target.value == 'typ' ? undefined : e.target.value; ui(); };
}

function fit() {
  cv.width = cv.clientWidth * DPR;
  cv.height = cv.clientHeight * DPR;
  sc.width = sc.clientWidth * DPR;
  sc.height = sc.clientHeight * DPR;
}
new ResizeObserver(fit).observe(cv);
new ResizeObserver(fit).observe(sc);

const LED = c => c.val >= 2.8 ? '77,163,255' : c.val >= 2.05 ? '67,224,107' : c.val >= 1.95 ? '255,200,30' : '255,59,59';
const BC = ['#111', '#7a4a21', '#d32f2f', '#f57c00', '#fbc02d', '#2e7d32', '#1976d2', '#7b1fa2', '#808080', '#fff'];
// Radial parts stand on one side of their pin line in the Picture view (pictures.js); their label goes to the other side
const RADIAL = { D: 1, C: 1 };
// Bench instruments (the function generator in instruments.js, the power supply in psu.js) register here. They are drawn
// as a big picture in the Picture view (no label), and as a circle with a symbol in the Schematic view: sym(c, m) adds
// the symbol to the current path, m is the middle of the part.
const INSTR = { F: { sym: (c, m) => { if (typeof fgSymbol == 'function') fgSymbol(c, m); } } };

// Open arrow head with its tip at (x, y) pointing in direction (ux, uy); appends to the path being built
function arw(x, y, ux, uy) {
  const nx = -uy, ny = ux;
  cx.moveTo(x - ux * 9 + nx * 4.5, y - uy * 9 + ny * 4.5);
  cx.lineTo(x, y);
  cx.lineTo(x - ux * 9 - nx * 4.5, y - uy * 9 - ny * 4.5);
}

// Transistor schematic symbol. The physical legs sit in a row (top, middle, bottom) according to the part code, so the
// standard symbol is drawn on the right and each pin is joined to the matching terminal with right-angle lines.
// Leg roles from top to bottom: c = control (B/G), u = upper side of the symbol (C/D), d = lower side (E/S).
//   'ucd'  control in the middle, C/D on top  -> standard symbol
//   'dcu'  control in the middle, E/S on top  -> symbol mirrored vertically
//   'cud'  control on top (e.g. B-C-E or G-D-S) -> symbol shifted up, the C/D and control paths cross once
function sch3(c) {
  const o = tp(c).o, role = ch => 'BG'.includes(ch) ? 'c' : 'CD'.includes(ch) ? 'u' : 'd';
  const r = role(o[0]) + role(o[1]) + role(o[2]);
  const npn = pol(c) > 0, bjt = isB(c);
  cx.save();
  if (r == 'dcu') cx.scale(1, -1);
  if (r != 'cud') {
    if (bjt) {
      cx.moveTo(0, 0); cx.lineTo(44, 0);
      cx.moveTo(44, -16); cx.lineTo(44, 16);
      cx.moveTo(0, -24); cx.lineTo(62, -24); cx.lineTo(44, -8);
      cx.moveTo(0, 24); cx.lineTo(62, 24); cx.lineTo(44, 8);
      const ux = 18 / 24.08, uy = 16 / 24.08;
      if (npn) arw(44 + 18 * .85, 8 + 16 * .85, ux, uy); else arw(44 + 18 * .22, 8 + 16 * .22, -ux, -uy);
    } else {
      cx.moveTo(0, 0); cx.lineTo(40, 0);
      cx.moveTo(40, -16); cx.lineTo(40, 16);
      cx.moveTo(48, -16); cx.lineTo(48, -9);
      cx.moveTo(48, -4); cx.lineTo(48, 4);
      cx.moveTo(48, 9); cx.lineTo(48, 16);
      cx.moveTo(0, -24); cx.lineTo(62, -24); cx.lineTo(62, -13); cx.lineTo(48, -13);
      cx.moveTo(0, 24); cx.lineTo(62, 24); cx.lineTo(62, 13); cx.lineTo(48, 13);
      cx.moveTo(48, 0); cx.lineTo(62, 0); cx.lineTo(62, 13);
      if (npn) arw(50, 0, -1, 0); else arw(61, 0, 1, 0);
    }
  } else if (bjt) {
    cx.moveTo(0, -24); cx.lineTo(20, -24); cx.lineTo(20, -12); cx.lineTo(44, -12);
    cx.moveTo(44, -28); cx.lineTo(44, 4);
    cx.moveTo(0, 0); cx.lineTo(8, 0); cx.lineTo(8, -36); cx.lineTo(62, -36); cx.lineTo(44, -20);
    cx.moveTo(0, 24); cx.lineTo(62, 24); cx.lineTo(62, 12); cx.lineTo(44, -4);
    const ux = 18 / 24.08, uy = 16 / 24.08;
    if (npn) arw(44 + 18 * .85, -4 + 16 * .85, ux, uy); else arw(44 + 18 * .22, -4 + 16 * .22, -ux, -uy);
  } else {
    cx.moveTo(0, -24); cx.lineTo(20, -24); cx.lineTo(20, -12); cx.lineTo(40, -12);
    cx.moveTo(40, -28); cx.lineTo(40, 4);
    cx.moveTo(48, -28); cx.lineTo(48, -21);
    cx.moveTo(48, -16); cx.lineTo(48, -8);
    cx.moveTo(48, -3); cx.lineTo(48, 4);
    cx.moveTo(0, 0); cx.lineTo(8, 0); cx.lineTo(8, -36); cx.lineTo(62, -36); cx.lineTo(62, -25); cx.lineTo(48, -25);
    cx.moveTo(0, 24); cx.lineTo(62, 24); cx.lineTo(62, 1); cx.lineTo(48, 1);
    cx.moveTo(48, -12); cx.lineTo(62, -12); cx.lineTo(62, 1);
    if (npn) arw(50, -12, -1, 0); else arw(61, -12, 1, 0);
  }
  cx.restore();
}

function real(c, L, m) {
  const ld = (a, b) => {
    cx.save(); cx.shadowBlur = 0; cx.strokeStyle = '#98a2b3'; cx.lineWidth = 2.5;
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(a, 0); cx.moveTo(b, 0); cx.lineTo(L, 0);
    cx.stroke(); cx.restore();
  };
  const rr = (x, y, w, h, r, f) => {
    cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fillStyle = f; cx.fill();
  };
  // Upright text (counter-rotated) so it stays readable when the component is rotated
  const up = (s, x, y, col, px) => {
    cx.save(); cx.translate(x, y); cx.rotate(-c.r * Math.PI / 2);
    cx.font = `bold ${px}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillStyle = col; cx.fillText(s, 0, 0); cx.restore();
  };
  const t = c.t;

  if (t == 'R') {
    ld(20, 52); rr(20, -7, 32, 14, 6, '#e3c9a0'); cx.shadowBlur = 0;
    let e = Math.floor(Math.log10(c.val)), d = Math.round(c.val / 10 ** (e - 1));
    if (d >= 100) { d = 10; e++; }
    [BC[d / 10 | 0], BC[d % 10], e - 1 >= 0 ? BC[e - 1] : e == 0 ? '#c9a227' : '#b8b8b8', '#c9a227'].forEach((k, i) => {
      cx.fillStyle = k; cx.fillRect(25 + i * 7, -7, 3.5, 14);
    });
  } else if (t == 'D') {
    const a = Math.min(1, Math.max(0, c.i) / .015), r = LED(c);
    ld(m - 11, m + 11);
    if (a > .02) {
      cx.save(); cx.shadowBlur = 0; cx.fillStyle = `rgba(${r},${a * .55})`;
      cx.beginPath(); cx.arc(m, 0, 26, 0, 7); cx.fill(); cx.restore();
    }
    cx.beginPath(); cx.arc(m, 0, 11, 0, 7);
    cx.fillStyle = `rgba(${r},${.38 + .62 * a})`; cx.fill();
    cx.shadowBlur = 0; cx.strokeStyle = `rgb(${r})`; cx.lineWidth = 1.5; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,.55)';
    cx.beginPath(); cx.ellipse(m - 3, -4, 3, 2, -.6, 0, 7); cx.fill();
  } else if (t == 'J') {
    ld(m - 14, m + 14); rr(m - 14, -5, 28, 10, 2, '#2b2b2f'); cx.shadowBlur = 0;
    cx.fillStyle = '#d0d0d6'; cx.fillRect(m + 7, -5, 4, 10);
  } else if (t == 'V') {
    ld(m - 16, m + 20); rr(m - 16, -10, 32, 20, 4, '#2b2f3a'); cx.shadowBlur = 0;
    cx.fillStyle = '#ef4444'; cx.fillRect(m - 6, -10, 8, 20);
    rr(m + 16, -4, 4, 8, 1, '#c8ccd4');
  } else if (t == 'C') {
    const lbl = (s, x, col, px) => up(s, x, 0, col, px);
    const ck = capKey(c);
    if (ck == 'elco') {
      // Electrolytic: blue cylinder, (−) stripe on the pin 2 side, (+) mark on the pin 1 side
      ld(m - 12, m + 12); rr(m - 12, -11, 24, 22, 4, '#1e3a8a'); cx.shadowBlur = 0;
      rr(m + 6, -11, 6, 22, [0, 4, 4, 0], '#cfd8e8');
      lbl('−', m + 9, '#1e3a8a', 11);
      lbl('+', m - 6, '#e2e8f0', 11);
    } else if (ck == 'cer') {
      // Ceramic: orange disc
      ld(m - 6, m + 6); rr(m - 6, -11, 12, 22, 6, '#e0a84a'); cx.shadowBlur = 0;
      rr(m - 3, -7, 2, 14, 1, 'rgba(255,255,255,.4)');
    } else if (ck == 'tan') {
      // Tantalum: yellow bead, dark stripe and (+) mark on the pin 1 side
      ld(m - 9, m + 9); rr(m - 9, -9, 18, 18, 7, '#f0b429'); cx.shadowBlur = 0;
      rr(m - 9, -9, 6, 18, [7, 0, 0, 7], '#3b2a05');
      lbl('+', m - 6, '#ffffff', 10);
    } else {
      // Film / Mylar: red box
      ld(m - 9, m + 9); rr(m - 9, -11, 18, 22, 3, '#d9452f'); cx.shadowBlur = 0;
      rr(m - 9, -11, 4, 22, [3, 0, 0, 3], 'rgba(255,255,255,.3)');
    }
  } else if (t == 'L') {
    ld(20, 52); rr(20, -8, 32, 16, 5, '#b87333'); cx.shadowBlur = 0;
    cx.strokeStyle = '#7a4a1c'; cx.lineWidth = 1.5; cx.beginPath();
    for (let x = 26; x < 50; x += 5) { cx.moveTo(x, -8); cx.lineTo(x, 8); }
    cx.stroke();
  } else if (t == 'A') {
    ld(m - 15, m + 15); cx.beginPath(); cx.arc(m, 0, 15, 0, 7);
    cx.fillStyle = '#e8ecf5'; cx.fill(); cx.shadowBlur = 0;
    cx.strokeStyle = '#5a6478'; cx.lineWidth = 2; cx.stroke();
    cx.strokeStyle = '#ef4444'; cx.beginPath(); cx.moveTo(m - 9, 0);
    for (let i = -9; i <= 9; i++) cx.lineTo(m + i, -6 * Math.sin(i / 9 * Math.PI));
    cx.stroke();
  } else if (t == 'S') {
    const k = c.on ? 9 : -9;
    ld(22, 50); rr(22, -6, 28, 14, 4, '#3a3f4b'); cx.shadowBlur = 0;
    cx.strokeStyle = '#e8ecf5'; cx.lineWidth = 4; cx.beginPath();
    cx.moveTo(m, 0); cx.lineTo(m + k, -12); cx.stroke();
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(m + k, -12, 3, 0, 7); cx.fill();
  } else if (t == 'Q') {
    // Real package. Three parallel metal legs in a row (top, middle, bottom; order follows the part code) enter a black
    // plastic body labelled with the part code.
    //   TO-92 : body with a flat leg side and a half-round end.
    //   TO-220: box body with a metal tab with a hole at the end.
    const t220 = tp(c).pk == 'TO220', code = TR[c.ct] ? c.ct : TR_DEF;
    cx.save(); cx.shadowBlur = 0; cx.strokeStyle = '#b6bcc8'; cx.lineWidth = 2.6; cx.lineCap = 'round';
    cx.beginPath();
    for (const y of [-24, 0, 24]) { cx.moveTo(0, y); cx.lineTo(t220 ? 44 : 36, y); }
    cx.stroke(); cx.restore();
    if (t220) {
      rr(84, -36, 18, 72, [0, 7, 7, 0], '#b6bcc8'); cx.shadowBlur = 0;
      cx.fillStyle = '#4b5563'; cx.beginPath(); cx.arc(95, 0, 4.5, 0, 7); cx.fill();
      rr(40, -36, 46, 72, [3, 0, 0, 3], '#23262d');
      rr(40, -36, 5, 72, [3, 0, 0, 3], 'rgba(255,255,255,.1)');
      up(code, 63, 0, '#cbd5e1', 8);
    } else {
      rr(34, -23, 48, 46, [3, 23, 23, 3], '#23262d'); cx.shadowBlur = 0;
      rr(34, -23, 5, 46, [3, 0, 0, 3], 'rgba(255,255,255,.12)');
      up(code, 58, 0, '#cbd5e1', 8);
    }
  }
  cx.beginPath();
}

function draw() {
  const st = getComputedStyle(document.documentElement);
  const fg = st.getPropertyValue('--fg').trim();
  const mu = st.getPropertyValue('--mu').trim();
  const dot = st.getPropertyValue('--dot').trim();
  const ac = st.getPropertyValue('--ac').trim();
  const wr = st.getPropertyValue('--wr').trim();
  const isDark = document.documentElement.dataset.theme == 'dark' || (matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme != 'light');

  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.clearRect(0, 0, cv.width, cv.height);

  cx.setTransform(DPR * V.z, 0, 0, DPR * V.z, DPR * V.x, DPR * V.y);
  cx.lineCap = cx.lineJoin = 'round';

  // Grid
  cx.fillStyle = dot;
  const W = cv.clientWidth, H = cv.clientHeight;
  const startX = Math.floor(-V.x / V.z / G), endX = Math.ceil((W - V.x) / V.z / G);
  const startY = Math.floor(-V.y / V.z / G), endY = Math.ceil((H - V.y) / V.z / G);

  for (let x = startX; x <= endX; x++) {
    for (let y = startY; y <= endY; y++) {
      const isMajor = (x % 5 === 0 && y % 5 === 0);
      const dotSize = isMajor ? 3 : 1.8;
      cx.fillRect(x * G - dotSize / 2, y * G - dotSize / 2, dotSize, dotSize);
    }
  }

  // Wires (the whole route of one wire is highlighted together)
  const sw = S.sw, dim = !!S.we;
  S.wires.forEach(w => {
    const isSel = sw != null && w[2] === sw;
    cx.beginPath();
    cx.moveTo(w[0][0] * G, w[0][1] * G);
    cx.lineTo(w[1][0] * G, w[1][1] * G);
    cx.globalAlpha = isSel && dim ? 0.3 : 1;
    if (isSel) {
      cx.strokeStyle = ac;
      cx.lineWidth = 3.6;
      cx.shadowColor = ac;
      cx.shadowBlur = 8;
    } else {
      cx.strokeStyle = wr;
      cx.lineWidth = 2.6;
      cx.shadowBlur = 0;
    }
    cx.stroke();
    cx.shadowBlur = 0;
    cx.globalAlpha = 1;
  });

  // Handles of the selected wire: ends 1 & 2 (pins), bend points, midpoint of every straight segment
  const SL = S.sw != null ? S.links[S.sw] : null;
  if (SL && SL.pts && !S.we) {
    const P = SL.pts, n = P.length;
    const dotAt = (x, y, r, fill, edge) => {
      cx.beginPath(); cx.arc(x * G, y * G, r, 0, 7);
      cx.fillStyle = fill; cx.fill();
      cx.strokeStyle = edge; cx.lineWidth = 2; cx.stroke();
    };
    for (let i = 0; i < n - 1; i++) dotAt((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2, 3.5, '#ffffff', ac);
    for (let i = 1; i < n - 1; i++) dotAt(P[i][0], P[i][1], 5, ac, '#ffffff');
    dotAt(P[0][0], P[0][1], 7, '#ffffff', ac);
    dotAt(P[n - 1][0], P[n - 1][1], 7, '#ffffff', ac);
  }

  // Components
  cx.lineWidth = 2;
  const L = 3 * G, m = 1.5 * G;

  for (const c of S.comps) {
    const col = c === S.sel ? ac : TC[c.t];
    cx.strokeStyle = cx.fillStyle = col;
    cx.shadowColor = ac;
    cx.shadowBlur = c === S.sel ? 12 : 0;
    cx.save();
    cx.translate(c.x * G, c.y * G);
    cx.rotate(c.r * Math.PI / 2);

    // Body centre (for the heat glow and the failed mark): a transistor's body is to the right of its legs
    const bm = is3(c) ? bmx(c) : m;

    // Orange glow behind a component that is getting hot (brighter closer to the failure limit)
    const th = thp(c);
    const hh = th && !c.dead ? Math.min(1, Math.max(0, ((c.T ?? TAMB) - 55) / (th.Tmax - 55))) : 0;
    if (hh > 0) {
      cx.save();
      cx.shadowBlur = 0;
      const gr = cx.createRadialGradient(bm, 0, 4, bm, 0, 34);
      gr.addColorStop(0, `rgba(255,90,20,${.55 * hh})`);
      gr.addColorStop(1, 'rgba(255,90,20,0)');
      cx.fillStyle = gr;
      cx.beginPath(); cx.arc(bm, 0, 34, 0, 7); cx.fill();
      cx.restore();
    }
    cx.beginPath();

    if (S.real && c.t != 'G') real(c, L, m);
    else if (c.t == 'G') {
      cx.moveTo(0, 0); cx.lineTo(0, 10);
      cx.moveTo(-12, 10); cx.lineTo(12, 10);
      cx.moveTo(-8, 15); cx.lineTo(8, 15);
      cx.moveTo(-4, 20); cx.lineTo(4, 20);
    } else if (c.t == 'R') {
      cx.moveTo(0, 0); cx.lineTo(G, 0);
      cx.rect(G, -7, G, 14);
      cx.moveTo(2 * G, 0); cx.lineTo(L, 0);
    } else if (c.t == 'C') {
      if (ctype(c).pol) {
        // Polarized: straight plate (+) at pin 1, curved plate (−) at pin 2
        cx.moveTo(0, 0); cx.lineTo(m - 3, 0);
        cx.moveTo(m - 3, -12); cx.lineTo(m - 3, 12);
        cx.moveTo(m + 3, -12); cx.quadraticCurveTo(m + 9, 0, m + 3, 12);
        cx.moveTo(m + 6, 0); cx.lineTo(L, 0);
      } else {
        cx.moveTo(0, 0); cx.lineTo(m - 3, 0);
        cx.moveTo(m - 3, -12); cx.lineTo(m - 3, 12);
        cx.moveTo(m + 3, -12); cx.lineTo(m + 3, 12);
        cx.moveTo(m + 3, 0); cx.lineTo(L, 0);
      }
    } else if (c.t == 'L') {
      cx.moveTo(0, 0); cx.lineTo(14, 0);
      for (let i = 0; i < 4; i++) cx.arc(20 + i * 12, 0, 6, Math.PI, 0);
      cx.lineTo(L, 0);
    } else if (c.t == 'V') {
      cx.moveTo(0, 0); cx.lineTo(m - 4, 0);
      cx.moveTo(m - 4, -7); cx.lineTo(m - 4, 7);
      cx.moveTo(m + 4, -14); cx.lineTo(m + 4, 14);
      cx.moveTo(m + 4, 0); cx.lineTo(L, 0);
    } else if (c.t == 'A') {
      cx.moveTo(0, 0); cx.lineTo(m - 13, 0);
      cx.moveTo(m + 13, 0); cx.arc(m, 0, 13, 0, 7);
      cx.moveTo(m - 8, 0);
      for (let i = -8; i <= 8; i++) cx.lineTo(m + i, -6 * Math.sin(i / 8 * Math.PI));
      cx.moveTo(m + 13, 0); cx.lineTo(L, 0);
    } else if (INSTR[c.t]) {
      // Bench instrument: a circle with the symbol of the instrument inside (INSTR[kind].sym)
      cx.moveTo(0, 0); cx.lineTo(m - 13, 0);
      cx.moveTo(m + 13, 0); cx.arc(m, 0, 13, 0, 7);
      INSTR[c.t].sym(c, m);
      cx.moveTo(m + 13, 0); cx.lineTo(L, 0);
    } else if (c.t == 'D' || c.t == 'J') {
      const a = c.t == 'D' ? Math.min(1, Math.max(0, c.i) / .015) : 0;
      if (a > .02) {
        cx.fillStyle = `rgba(${LED(c)},${a * .8})`;
        cx.beginPath(); cx.arc(m, 0, 24, 0, 7); cx.fill();
        cx.fillStyle = col; cx.beginPath();
      }
      cx.moveTo(0, 0); cx.lineTo(G, 0);
      cx.moveTo(G, -10); cx.lineTo(G, 10);
      cx.lineTo(2 * G, 0); cx.closePath();
      cx.moveTo(2 * G, -10); cx.lineTo(2 * G, 10);
      cx.moveTo(2 * G, 0); cx.lineTo(L, 0);
    } else if (c.t == 'S') {
      cx.moveTo(0, 0); cx.lineTo(G, 0);
      cx.moveTo(2 * G, 0); cx.lineTo(L, 0);
      cx.moveTo(G, 0); cx.lineTo(c.on ? 2 * G : 2 * G - 4, c.on ? 0 : -14);
    } else if (c.t == 'Q') {
      sch3(c);
    }
    cx.stroke();
    cx.shadowBlur = 0;
    if (c.t == 'V' || c.t == 'A' || INSTR[c.t]) {
      cx.font = 'bold 11px system-ui';
      cx.fillText('+', L - 10, -8);
      cx.fillText('−', 4, -8);
    }
    if (c.t == 'C' && !S.real && ctype(c).pol) {
      cx.font = 'bold 11px system-ui';
      cx.fillText('+', m - 14, -6);
    }

    // A component that has exploded: charred, with a cross
    if (c.dead) {
      cx.save();
      cx.fillStyle = 'rgba(15,15,15,.8)';
      cx.beginPath(); cx.arc(bm, 0, 15, 0, 7); cx.fill();
      cx.strokeStyle = '#f97316';
      cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(bm - 7, -7); cx.lineTo(bm + 7, 7);
      cx.moveTo(bm + 7, -7); cx.lineTo(bm - 7, 7);
      cx.stroke();
      cx.restore();
    }
    cx.restore();

    if (c.t == 'G') continue;
    // A bench instrument shows its own values on its display in the Picture view
    if (INSTR[c.t] && S.real) continue;

    // Component text labels on semi-transparent pill badges
    const d = D[c.r];
    const t3 = is3(c);
    let tx, ty, hz;
    if (t3) {
      // Transistor: label above the body (rotates with it), away from the legs; TO-220 is taller so its label sits higher
      const q = tp(c).pk == 'TO220' ? lw(c, 70, -56) : lw(c, 60, -44);
      tx = q[0]; ty = q[1]; hz = true;
    } else {
      const mx = (c.x + d[0] * 1.5) * G;
      const my = (c.y + d[1] * 1.5) * G;
      hz = d[1] == 0;
      tx = hz ? mx : mx + 16;
      ty = hz ? my - 20 : my - 4;
    }
    const nI = T[c.t].nm ? T[c.t].p.indexOf(c.val) : -1;
    const pre = c.t == 'C' ? ctype(c).s + ' ' : nI >= 0 ? T[c.t].nm[nI] + ' ' : '';
    const l1 = c.dead ? loc('FAILED') : t3 ? (TR[c.ct] ? c.ct : TR_DEF) : c.t == 'S' ? (c.on ? 'ON' : 'OFF') : pre + fmt(c.val, T[c.t].u) + (c.t == 'A' ? ' ' + fmt(c.f, 'Hz') : '');

    // What the label shows follows the simulation settings (settings.js): name and value, voltage, current
    const O = S.opt || { name: 1, v: 1, i: 1 };
    const l2 = c.dead ? loc('exploded') : [O.v ? fmt(c.v, 'V') : '', O.i ? fmt(c.i, 'A') : ''].filter(Boolean).join('  ');
    const rows = [];
    if (O.name || c.dead) rows.push([l1, 600, 11.5, c.dead ? '#f97316' : fg]);
    if (l2) rows.push([l2, 500, 10, mu]);
    if (!rows.length) continue;

    let bw = 0;
    for (const [s, wt, px] of rows) {
      cx.font = `${wt} ${px}px ui-monospace, "SF Mono", Consolas, monospace`;
      bw = Math.max(bw, cx.measureText(s).width);
    }
    const boxW = bw + 12;
    const boxH = rows.length == 2 ? 28 : 17;
    let boxX = hz ? tx - boxW / 2 : tx - 4;
    let boxY = ty - 12;
    // Radial parts (LED, capacitors) stand on one side of the pin line in the Picture view; the label goes to the other
    // side: below the line when it is horizontal and the part stands up, left of the line when it is vertical
    if (S.real && RADIAL[c.t] && (c.r == 0 || c.r == 1)) {
      const q = ctr(c);
      if (hz) { boxY = q[1] + 6; ty = boxY + 12; }
      else { boxX = q[0] - 12 - boxW; tx = boxX + 4; }
    }

    // Draw a clean background pill so labels never clash with wires
    cx.save();
    cx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.9)';
    cx.strokeStyle = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';
    cx.lineWidth = 1;
    cx.beginPath();
    cx.roundRect(boxX, boxY, boxW, boxH, 6);
    cx.fill();
    cx.stroke();

    cx.textAlign = hz ? 'center' : 'left';
    rows.forEach(([s, wt, px, col], k) => {
      cx.fillStyle = col;
      cx.font = `${wt} ${px}px ui-monospace, "SF Mono", Consolas, monospace`;
      cx.fillText(s, tx, ty + 12 * k);
    });
    cx.restore();
  }

  // Terminals (halo on every pin while dragging a wire)
  for (const c of S.comps) {
    for (const p of term(c)) {
      if (S.wd || S.we) {
        cx.fillStyle = 'rgba(37, 99, 235, 0.22)';
        cx.beginPath();
        cx.arc(p[0] * G, p[1] * G, 7, 0, 7);
        cx.fill();
      }
      cx.fillStyle = ac;
      cx.beginPath();
      cx.arc(p[0] * G, p[1] * G, 3.5, 0, 7);
      cx.fill();
    }
  }

  // Junction dots
  const cn = {};
  WP().forEach(p => cn[K(p)] = (cn[K(p)] || 0) + 1);
  S.comps.forEach(c => term(c).forEach(p => cn[K(p)] = (cn[K(p)] || 0) + 1));
  S.wires.forEach(w => [...S.comps.flatMap(term), ...WP()].forEach(p => {
    if (K(p) != K(w[0]) && K(p) != K(w[1]) && onSeg(p, w[0], w[1])) cn[K(p)] = (cn[K(p)] || 0) + 2;
  }));
  cx.fillStyle = wr;
  for (const k in cn) {
    if (cn[k] > 2) {
      const [x, y] = k.split(',');
      cx.beginPath();
      cx.arc(x * G, y * G, 5, 0, 7);
      cx.fill();
    }
  }

  // Ring on a pin under the cursor, and the wire preview while dragging
  cx.strokeStyle = ac;
  cx.lineWidth = 2;
  if (S.hv && !S.wd) {
    cx.beginPath();
    cx.arc(S.hv[0] * G, S.hv[1] * G, 8, 0, 7);
    cx.stroke();
  }
  const wd = S.wd;
  if (wd) {
    cx.save();
    cx.strokeStyle = wd.tg ? '#10b981' : ac;
    cx.lineWidth = 2.6;
    cx.setLineDash([6, 5]);
    cx.beginPath();
    if (wd.path) wd.path.forEach((p, i) => i ? cx.lineTo(p[0] * G, p[1] * G) : cx.moveTo(p[0] * G, p[1] * G));
    else { cx.moveTo(wd.from[0] * G, wd.from[1] * G); cx.lineTo(wd.cur[0], wd.cur[1]); }
    cx.stroke();
    cx.restore();
    cx.beginPath();
    cx.arc(wd.from[0] * G, wd.from[1] * G, 8, 0, 7);
    cx.stroke();
    if (wd.tg) {
      cx.fillStyle = 'rgba(16, 185, 129, 0.35)';
      cx.strokeStyle = '#10b981';
      cx.beginPath();
      cx.arc(wd.tg.p[0] * G, wd.tg.p[1] * G, 10, 0, 7);
      cx.fill();
      cx.stroke();
    }
  }

  // Preview while a wire end is dragged to another pin
  const we = S.we;
  if (we && S.links[we.lid]) {
    const L = S.links[we.lid], other = we.end == 0 ? L.pts[L.pts.length - 1] : L.pts[0];
    cx.save();
    cx.strokeStyle = we.tg ? '#10b981' : ac;
    cx.lineWidth = 3;
    cx.setLineDash([6, 5]);
    cx.beginPath();
    if (we.path) we.path.forEach((p, i) => i ? cx.lineTo(p[0] * G, p[1] * G) : cx.moveTo(p[0] * G, p[1] * G));
    else { cx.moveTo(other[0] * G, other[1] * G); cx.lineTo(we.cur[0], we.cur[1]); }
    cx.stroke();
    cx.restore();
    if (we.tg) {
      cx.fillStyle = 'rgba(16, 185, 129, 0.35)';
      cx.strokeStyle = '#10b981';
      cx.lineWidth = 2;
      cx.beginPath();
      cx.arc(we.tg.p[0] * G, we.tg.p[1] * G, 10, 0, 7);
      cx.fill();
      cx.stroke();
    }
  }

  // Explosion effects: flash, sparks and smoke
  for (const p of S.fx) {
    const f = p.life / p.max;
    cx.save();
    cx.shadowBlur = 0;
    if (p.k == 'flash') {
      const r = 20 + (1 - f) * 60;
      const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(255,240,180,${f})`);
      g.addColorStop(.5, `rgba(255,140,30,${f * .6})`);
      g.addColorStop(1, 'rgba(255,80,0,0)');
      cx.fillStyle = g;
      cx.beginPath(); cx.arc(p.x, p.y, r, 0, 7); cx.fill();
    } else if (p.k == 'spark') {
      cx.globalAlpha = Math.min(1, f * 1.5);
      cx.fillStyle = f > .5 ? '#fde047' : '#fb923c';
      cx.beginPath(); cx.arc(p.x, p.y, 2.2, 0, 7); cx.fill();
    } else {
      cx.globalAlpha = f * .45;
      cx.fillStyle = '#6b7280';
      cx.beginPath(); cx.arc(p.x, p.y, p.r * (1 + (1 - f) * 1.6), 0, 7); cx.fill();
    }
    cx.restore();
  }

  // Pin names: shown while a pin is pressed (and the target pin while connecting), and for a moment after release
  const tags = [], pt = S.ptag;
  if (pt && S.comps.includes(pt.c) && performance.now() < pt.until) tags.push([pt.c, pt.t]);
  if (S.wd && S.wd.tg && S.wd.tg.c != null) { const tc = cb(S.wd.tg.c); if (tc) tags.push([tc, S.wd.tg.t]); }
  if (S.we && S.we.tg && S.we.tg.c != null) { const tc = cb(S.we.tg.c); if (tc) tags.push([tc, S.we.tg.t]); }
  for (const [tc, ti] of tags) {
    const [name, pol] = pinInfo(tc, ti), p = term(tc)[ti];
    cx.save();
    cx.translate(p[0] * G, p[1] * G);
    cx.scale(1 / V.z, 1 / V.z); // constant size when zooming
    cx.font = '600 11px system-ui, -apple-system, sans-serif';
    const bw = cx.measureText(name).width + 16;
    cx.fillStyle = pol > 0 ? '#ef4444' : pol < 0 ? '#2563eb' : '#475569';
    cx.beginPath();
    cx.roundRect(-bw / 2, -34, bw, 20, 6);
    cx.moveTo(-5, -14); cx.lineTo(0, -8); cx.lineTo(5, -14);
    cx.fill();
    cx.fillStyle = '#ffffff';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(name, 0, -24);
    cx.restore();
  }

  drawScope();
}

function loop() {
  const now = performance.now(), dtf = Math.min(.1, (now - (S.lt || now)) / 1000);
  S.lt = now;

  if (S.run && net) {
    // Steps per frame: 50 at normal speed; the Speed setting (settings.js) changes S.spf
    for (let i = 0, n = S.spf || 50; i < n; i++) {
      step();
      heatAcc();
      if (S.sel) scopeFeed();
    }
    heatStep(dtf);
  }
  updFx(dtf);

  // Update clock
  $('#clock-text').textContent = fmt(S.t, 's');

  // Status & warning badge
  const hot = S.comps.some(c => !c.dead && thp(c) && (c.T ?? TAMB) > .8 * thp(c).Tmax);
  const w = !net ? loc('Add a GND component so the simulation can run') :
            S.comps.some(c => c.dead) ? loc('A component has failed. Fix the circuit, then press Reset Simulation') :
            S.comps.some(c => c.t == 'D' && c.i > .03) ? loc('Warning: LED overcurrent (>30mA)') :
            S.comps.some(c => c.t == 'C' && ctype(c).pol && c.v < -.5) ? loc('Warning: polarized capacitor installed backwards') :
            hot ? loc('Warning: a component is close to failing from heat') : '';
  const sb = $('#st');
  sb.className = w ? 'w' : '';
  const idle = S.tool != 'sel' ? loc('Tap the canvas to place {name} (Esc to cancel)', { name: T[S.tool].n }) : loc('Canvas ready');
  sb.innerHTML = (S.note ? `<span>${S.note}</span>` : '') +
                 (w ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> ${w}` :
                      (S.note ? '' : `<span style="color:var(--mu)">${idle}</span>`));

  const c = S.sel;
  if (c && $('#rv')) {
    $('#rv').textContent = fmt(c.v, 'V');
    $('#ri').textContent = fmt(c.i, 'A');
    $('#rp').textContent = fmt(Math.abs(c.v * c.i), 'W');
  }
  if (c && $('#tx')) {
    $('#tx').textContent = isB(c)
      ? `Vce ${fmt(c.v, 'V')} · Ic ${fmt(c.i, 'A')} · Vbe ${fmt(c.vbe, 'V')} · Ib ${fmt(c.ib, 'A')}`
      : `Vds ${fmt(c.v, 'V')} · Id ${fmt(c.i, 'A')} · Vgs ${fmt(c.vgs, 'V')}`;
  }

  // Temperature indicator of the selected component
  if (c && thp(c) && $('#tt')) {
    const th = thp(c), t0 = c.T ?? TAMB;
    const f = Math.max(0, Math.min(1, (t0 - TAMB) / (th.Tmax - TAMB)));
    $('#tt').textContent = c.dead ? loc('Failed') : Math.round(t0) + '°C';
    $('#tf').style.width = (c.dead ? 100 : Math.max(3, f * 100)) + '%';
    $('#tf').style.background = c.dead ? '#475569' : `hsl(${Math.round(120 - 120 * f)}, 80%, 45%)`;
    $('#tl').textContent = c.t == 'C'
      ? loc('Voltage {v} of max {max}V · fails at {t}°C', { v: fmt(Math.abs(c.v), 'V'), max: CAPV[capKey(c)], t: th.Tmax })
      : loc('Power {p} · rated {r} · fails at {t}°C', { p: fmt(c.P || 0, 'W'), r: fmt(th.Pr, 'W'), t: th.Tmax });
  }

  draw();
  requestAnimationFrame(loop);
}

// Initial boot
applyI18n();
exm(0);
S.U = [];
S.R = [];
rcb();
fit();
loop();
