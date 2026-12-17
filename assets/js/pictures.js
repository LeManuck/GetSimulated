// GetSimulated: pictures from data. The Picture view of a transistor is drawn from a list of drawing steps (legs, box,
// circle, text) instead of fixed code: the part's own "drawing" if it has one, otherwise the "drawing" of its package
// (library/parts/packages/). Both come from the part catalog, so a new picture needs no code. The steps are validated by
// partcheck.js (checkDrawing) in the build and in the browser import, so only shapes with bounded numbers and colours get
// here. If anything is missing or goes wrong, the built-in drawing in app.js is used.
// Loaded after app.js: it wraps real(), the function that draws one component in the Picture view.
(() => {
  if (typeof real !== 'function' || typeof PARTDB === 'undefined' || typeof PARTSCHEMA === 'undefined' || typeof TR === 'undefined') return;

  // The steps to draw for a transistor component, or undefined
  function stepsOf(c) {
    const code = TR[c.ct] ? c.ct : TR_DEF, e = PARTDB.transistors[code];
    if (!e) return null;
    const pk = PARTSCHEMA.packages[e.package];
    return { code, ops: e.drawing || (pk && pk.drawing) };
  }

  // Draw the steps in the component's local frame (the caller has translated and rotated the canvas). The first filled
  // shape keeps the selection glow, like the built-in drawing; the text stays upright when the part is rotated.
  function paint(ops, c, code) {
    for (const s of ops) {
      if (s.op === 'legs') {
        cx.save();
        cx.shadowBlur = 0;
        cx.strokeStyle = s.color || '#b6bcc8';
        cx.lineWidth = s.width || 2.6;
        cx.lineCap = 'round';
        cx.beginPath();
        for (const y of [-24, 0, 24]) { cx.moveTo(0, y); cx.lineTo(s.to, y); }
        cx.stroke();
        cx.restore();
      } else if (s.op === 'box') {
        cx.beginPath();
        cx.roundRect(s.x, s.y, s.w, s.h, s.r === undefined ? 0 : s.r);
        cx.fillStyle = s.fill;
        cx.fill();
        cx.shadowBlur = 0;
      } else if (s.op === 'circle') {
        cx.beginPath();
        cx.arc(s.x, s.y, s.r, 0, 7);
        cx.fillStyle = s.fill;
        cx.fill();
        cx.shadowBlur = 0;
      } else if (s.op === 'text') {
        cx.save();
        cx.translate(s.x, s.y);
        cx.rotate(-c.r * Math.PI / 2);
        cx.font = `bold ${s.size || 8}px system-ui`;
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillStyle = s.fill || '#cbd5e1';
        cx.fillText(s.text === undefined || s.text === '@code' ? code : s.text, 0, 0);
        cx.restore();
      }
    }
    cx.beginPath();
  }

  const builtIn = real;
  real = function (c, L, m) {
    if (c.t === 'Q') {
      try {
        const s = stepsOf(c);
        if (s && Array.isArray(s.ops)) { paint(s.ops, c, s.code); return; }
      } catch (e) { /* fall back to the built-in drawing */ }
    }
    builtIn(c, L, m);
  };
})();
