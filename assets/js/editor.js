// GetSimulated: editor. Canvas interaction (zoom, pan, select, wires), undo/redo, save/load and keyboard shortcuts.
// Uses globals from core.js and scope.js.

const dseg = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)) : 0;
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
};

// Leg and body lines of a transistor (local coordinates in pixels, before rotation) used for hit testing;
// wide enough for both the TO-92 and TO-220 packages
const HIT3 = [[0, -24, 40, -24], [0, 0, 40, 0], [0, 24, 40, 24], [62, -34, 62, 34], [44, 0, 100, 0]];

const hit = (px, py) => S.comps.find(c => {
  if (is3(c)) {
    return HIT3.some(([a, b, e, f]) => {
      const p = lw(c, a, b), q = lw(c, e, f);
      return dseg(px, py, p[0], p[1], q[0], q[1]) < 12;
    });
  }
  const [a, b] = term(c);
  return dseg(px, py, a[0] * G, a[1] * G, b[0] * G, b[1] * G) < (c.t == 'G' ? 16 : 12);
});

const wp = e => {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left - V.x) / V.z, (e.clientY - r.top - V.y) / V.z];
};

function zoom(k, X, Y) {
  const r = cv.getBoundingClientRect();
  const px = X == null ? r.width / 2 : X - r.left;
  const py = Y == null ? r.height / 2 : Y - r.top;
  const nz = Math.max(.4, Math.min(3, V.z * k));
  const f = nz / V.z;
  V.x = px - (px - V.x) * f;
  V.y = py - (py - V.y) * f;
  V.z = nz;
}

cv.addEventListener('wheel', e => {
  e.preventDefault();
  zoom(e.deltaY < 0 ? 1.1 : .9, e.clientX, e.clientY);
}, { passive: false });

function setTool(t) {
  if (t === 'del') {
    del();
    return;
  }
  S.tool = t;
  S.pv = null;
  S.wd = null;
  ui();
}

// Handles of the selected wire: end 1/2 (pins), bend points, and the midpoint of every straight segment
const R_END = 11, R_MID = 9;
function wireHandle(px, py) {
  const L = S.links[S.sw];
  if (!L || !L.pts) return null;
  const P = L.pts, n = P.length;
  const d = (x, y) => Math.hypot(px - x * G, py - y * G);
  if (d(P[0][0], P[0][1]) < R_END) return { kind: 'end', end: 0 };
  if (d(P[n - 1][0], P[n - 1][1]) < R_END) return { kind: 'end', end: 1 };
  for (let i = 1; i < n - 1; i++) if (d(P[i][0], P[i][1]) < R_END) return { kind: 'corner', idx: i };
  for (let i = 0; i < n - 1; i++) {
    if (d((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2) < R_MID) return { kind: 'mid', seg: i };
  }
  return null;
}

cv.addEventListener('pointerdown', e => {
  const [px, py] = wp(e);
  const gx = Math.round(px / G);
  const gy = Math.round(py / G);
  S.ptag = null;

  // Placement mode (after Pick Parts)
  if (S.tool != 'sel') {
    snap();
    const c = { id: ++S.nid, t: S.tool, x: gx, y: gy, r: S.rot, val: S.pv ?? T[S.tool].v, f: T[S.tool].f, on: true, ct: dct(S.tool) };
    S.comps.push(c);
    S.sel = c;
    S.sw = null;
    build();
    setTool('sel');
    return;
  }

  // 0. Selected wire: its end / bend / midpoint handles take priority
  if (S.sw != null) {
    const h = wireHandle(px, py);
    if (h) {
      if (h.kind == 'end') S.we = { lid: S.sw, end: h.end, cur: [px, py], tg: null, path: null, key: '' };
      else if (h.kind == 'corner') S.wc = { lid: S.sw, idx: h.idx };
      else S.wm = { lid: S.sw, seg: h.seg, x0: px, y0: py };
      return;
    }
  }

  // 1. Press on a component pin -> show the pin name and start dragging a new wire
  const th = near(px, py);
  if (th) {
    S.sel = null;
    S.sw = null;
    S.ptag = { c: th.c, t: th.t, until: Infinity };
    S.wd = { c: th.c, t: th.t, from: th.p, cur: [px, py], tg: null, path: null, key: '' };
    ui();
    return;
  }

  // 2. Press on a component -> select it and get ready to drag
  const c = hit(px, py);
  if (c) {
    const chg = c !== S.sel;
    S.sel = c;
    if (chg) scopeReset();
    S.sw = null;
    S.drag = { c, o: [gx - c.x, gy - c.y] };
    ui();
    return;
  }

  // 3. Press on a wire -> select it; empty area -> pan the view
  const w = S.wires.find(w => dseg(px, py, w[0][0] * G, w[0][1] * G, w[1][0] * G, w[1][1] * G) < 10);
  S.sel = null;
  S.sw = w ? w[2] : null;
  if (!w) S.pan = { x: e.clientX, y: e.clientY, vx: V.x, vy: V.y };
  ui();
});

addEventListener('pointermove', e => {
  if (S.pan) {
    V.x = S.pan.vx + e.clientX - S.pan.x;
    V.y = S.pan.vy + e.clientY - S.pan.y;
    return;
  }
  const w = S.wd;
  if (w) {
    const [px, py] = wp(e);
    w.cur = [px, py];
    const tg = target(px, py, w.c, w.t), k = tg ? JSON.stringify(tg.p) : '';
    if (k != w.key) {
      w.key = k;
      w.tg = tg;
      w.path = tg ? route(w.from, tg.p) : null;
    }
    return;
  }
  // Dragging a wire end: preview the automatic route to the target pin
  const we = S.we;
  if (we) {
    const [px, py] = wp(e);
    we.cur = [px, py];
    const L = S.links[we.lid];
    if (!L) return;
    const other = we.end == 0 ? L.pts[L.pts.length - 1] : L.pts[0];
    const tg = target(px, py, null, -1, we.lid), k = tg ? JSON.stringify(tg.p) : '';
    if (k != we.key) {
      we.key = k;
      we.tg = tg;
      we.path = tg ? route(other, tg.p, we.lid) : null;
    }
    return;
  }
  // Dragging a midpoint: insert a new bend point and keep dragging it
  const wm = S.wm;
  if (wm) {
    const [px, py] = wp(e);
    if (Math.hypot(px - wm.x0, py - wm.y0) < 6) return;
    const L = S.links[wm.lid];
    if (!L) return;
    snap();
    L.pts.splice(wm.seg + 1, 0, [Math.round(px / G), Math.round(py / G)]);
    rebuildWires();
    S.wc = { lid: wm.lid, idx: wm.seg + 1, s: 1 };
    S.wm = null;
    return;
  }
  // Dragging a bend point
  const wc = S.wc;
  if (wc) {
    const [px, py] = wp(e);
    const L = S.links[wc.lid];
    if (!L) return;
    const p = L.pts[wc.idx], gx = Math.round(px / G), gy = Math.round(py / G);
    if (p[0] != gx || p[1] != gy) {
      if (!wc.s) { wc.s = 1; snap(); }
      p[0] = gx;
      p[1] = gy;
    }
    return;
  }
  const d = S.drag;
  if (d) {
    const [px, py] = wp(e);
    const nx = Math.round(px / G) - d.o[0], ny = Math.round(py / G) - d.o[1];
    if (nx == d.c.x && ny == d.c.y) return;
    if (!d.s) { d.s = 1; snap(); }
    d.c.x = nx; d.c.y = ny;
    reroute(linksOf(d.c.id));
    build();
    return;
  }
  if (e.target === cv) {
    const [px, py] = wp(e), h = near(px, py);
    S.hv = h ? h.p : null;
    cv.style.cursor = h ? 'crosshair' : '';
  }
});

addEventListener('pointerup', () => {
  // The pin name stays visible for a moment after the pin is released
  if (S.ptag && S.ptag.until === Infinity) S.ptag.until = performance.now() + 2500;
  const w = S.wd, we = S.we, wc = S.wc;
  S.wd = S.we = S.wc = S.wm = null;
  S.drag = S.pan = null;

  // New wire from pin to pin
  if (w && w.tg) {
    const a = { c: w.c.id, t: w.t };
    const b = w.tg.c != null ? { c: w.tg.c, t: w.tg.t } : { p: w.tg.p };
    const pa = lp(a), pb = lp(b);
    if (K(pa) == K(pb)) { note(loc('Already connected')); return; }
    snap();
    const id = ++S.nid;
    S.links[id] = { a, b };
    reroute([id]);
    S.sw = id;
    S.sel = null;
    build();
    ui();
    note(loc('Wire connected'));
  } else if (w) {
    note(loc('Release on the target component pin to connect'));
  }

  // Wire end moved to another pin: the wire is re-routed automatically
  if (we) {
    const L = S.links[we.lid];
    if (!L) return;
    if (we.tg) {
      const spec = we.tg.c != null ? { c: we.tg.c, t: we.tg.t } : { p: we.tg.p };
      const key = we.end == 0 ? 'a' : 'b', old = L[key];
      const same = old.c != null ? (old.c == spec.c && old.t == spec.t) : (spec.c == null && old.p[0] == spec.p[0] && old.p[1] == spec.p[1]);
      if (same) { note(loc('The wire end stays on its original pin')); return; }
      const trial = { a: L.a, b: L.b };
      trial[key] = spec;
      if (K(lp(trial.a)) == K(lp(trial.b))) { note(loc('Both wire ends cannot be on the same pin')); return; }
      snap();
      L[key] = spec;
      reroute([we.lid]);
      build();
      ui();
      note(loc('Wire moved to the new pin'));
    } else {
      note(loc('Release on the target pin to move the wire'));
    }
  }

  // Bend point finished dragging: a point that is straight again merges back
  if (wc) {
    const L = S.links[wc.lid];
    if (L && wc.s) {
      tidy(L);
      rebuildWires();
      build();
      ui();
    }
  }
});

const state = () => JSON.stringify({ c: S.comps, l: S.links, n: S.nid });

const snap = () => {
  S.U.push(state());
  if (S.U.length > 50) S.U.shift();
  S.R = []; // Clear redo stack on new action
};

const note = t => {
  S.note = t;
  setTimeout(() => { S.note = ''; }, 2500);
};

function restore(j) {
  const o = JSON.parse(j);
  S.comps = o.c;
  S.comps.forEach(migrate); // old saves: transistor kinds U/M/N become 'Q' with the equivalent part code
  S.links = o.l || {};
  S.nid = Math.max(S.nid, o.n || 0);
  S.comps.forEach(c => { if (c.id == null) c.id = ++S.nid; });
  // Old saves: single wire segments become links with free ends
  (o.w || []).forEach(w => {
    if (w[2] == null || !S.links[w[2]]) {
      const id = ++S.nid;
      S.links[id] = { a: { p: [w[0][0], w[0][1]] }, b: { p: [w[1][0], w[1][1]] }, pts: [[w[0][0], w[0][1]], [w[1][0], w[1][1]]] };
    }
  });
  S.wires = [];
  rebuildWires();
  for (const id in S.links) {
    const L = S.links[id];
    if (!L.pts) {
      const a = lp(L.a), b = lp(L.b);
      if (!a || !b) { delete S.links[id]; continue; }
      L.pts = route(a, b, +id).map(p => [p[0], p[1]]);
      rebuildWires();
    }
  }
  S.sel = null;
  S.sw = null;
  S.drag = S.wd = S.we = S.wc = S.wm = null;
  build();
  ui();
}

function undo() {
  if (S.U.length) {
    S.R.push(state());
    if (S.R.length > 50) S.R.shift();
    restore(S.U.pop());
    note(loc('Undo'));
  } else {
    note(loc('Nothing to undo'));
  }
}

function redo() {
  if (S.R.length) {
    S.U.push(state());
    if (S.U.length > 50) S.U.shift();
    restore(S.R.pop());
    note(loc('Redo'));
  } else {
    note(loc('Nothing to redo'));
  }
}

function save() {
  try {
    localStorage.setItem('getsim', state());
    note(loc('Circuit saved in the browser'));
  } catch (e) {
    note(loc('Save failed'));
  }
}

function load() {
  try {
    const j = localStorage.getItem('getsim');
    if (j) { snap(); restore(j); note(loc('Circuit loaded')); }
    else note(loc('No saved circuit yet'));
  } catch (e) {
    note(loc('Load failed'));
  }
}

function rot() {
  S.rot = (S.rot + 1) % 4;
  if (S.sel) { snap(); S.sel.r = S.rot; reroute(linksOf(S.sel.id)); build(); }
  ui();
}

function del() {
  if (S.sel) {
    snap();
    linksOf(S.sel.id).forEach(k => delete S.links[k]);
    S.comps.splice(S.comps.indexOf(S.sel), 1);
    S.sel = null;
    rebuildWires();
    build();
    ui();
    note(loc('Component deleted'));
  } else if (S.sw != null) {
    snap();
    delete S.links[S.sw];
    S.sw = null;
    rebuildWires();
    build();
    ui();
    note(loc('Wire deleted'));
  } else {
    note(loc('Select a component or wire to delete first'));
  }
}

function exm(i) {
  snap();
  S.comps = []; S.wires = []; S.links = {};
  EX[i][1].forEach(([t, x, y, r, v, f, ct]) => S.comps.push({ id: ++S.nid, t, x, y, r, val: v ?? T[t].v, f: f ?? T[t].f, on: true, v: 0, i: 0, vd: 0, ct: ct ?? dct(t) }));
  EX[i][2].forEach(([a, ta, b, tb]) => {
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

addEventListener('keydown', e => {
  if (e.key == 'Escape') {
    pick(0);
    $('#modal-help').hidden = true;
    S.wd = S.we = S.wc = S.wm = null;
    if (S.tool != 'sel') setTool('sel');
  }
  if (!$('#pk').hidden || !$('#modal-help').hidden || e.target.tagName == 'INPUT' || e.target.tagName == 'SELECT') return;
  if (e.key == 'v' || e.key == 'V') setTool('sel');
  if (e.key == 'r' || e.key == 'R') rot();
  if (e.key == ' ' || e.code == 'Space') { e.preventDefault(); S.run = !S.run; ui(); }
  if ((e.ctrlKey || e.metaKey) && (e.key == 'y' || e.key == 'Y' || (e.shiftKey && (e.key == 'z' || e.key == 'Z')))) {
    e.preventDefault();
    redo();
  } else if ((e.ctrlKey || e.metaKey) && (e.key == 'z' || e.key == 'Z')) {
    e.preventDefault();
    undo();
  }
  if (e.key == 'Delete' || e.key == 'Backspace') del();
});
