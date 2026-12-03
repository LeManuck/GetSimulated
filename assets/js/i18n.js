// GetSimulated: minimal localisation.
// Source strings in the code are English. loc(text, vars) returns the translation for the active language, or the
// English text when no translation exists. Dictionaries are registered in I18N (see lang-id.js).
// Loaded first, before lang-id.js, parts.js and core.js. The language is fixed for the page lifetime.

const I18N = {};

const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'id' || q === 'en') return q;
    const s = localStorage.getItem('getsim-lang');
    if (s === 'id' || s === 'en') return s;
  } catch (e) { /* no browser environment (headless run) */ }
  const nav = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en';
  return nav.toLowerCase().startsWith('id') ? 'id' : 'en';
})();

// Translate a string and substitute {name} placeholders from vars.
function loc(text, vars) {
  const d = I18N[LANG];
  let out = d && d[text] != null ? d[text] : text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return out;
}

// Translate static markup:
//   data-i18n       text content          data-i18n-html  inner HTML (for strings that contain tags)
//   data-i18n-title title attribute       data-i18n-ph    placeholder attribute
function applyI18n(root) {
  root = root || document;
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = loc(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = loc(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = loc(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = loc(el.dataset.i18nPh); });
  if (document.documentElement) document.documentElement.lang = LANG;
}
