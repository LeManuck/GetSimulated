// Sumber belajar v1: Wikipedia lewat API resmi (gratis, tanpa key, berlisensi CC BY-SA).
// Yang disimpan hanya ringkasan fakta dalam kalimat sendiri plus tautan sumber, bukan salinan artikel.
// Sumber lain (datasheet, forum) sengaja belum ada: perlu cek robots.txt dan hak cipta dulu.
const UA = 'GetSimulatedBrain/1.0 (+https://github.com/LeManuck/GetSimulated)';
const CUT = /\n==+\s*(See also|References|External links|Further reading|Notes|Bibliography|Referensi|Pranala luar|Lihat pula|Catatan)\s*==+/i;

const clean = t => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\n{3,}/g, '\n\n').trim();

export async function fetchWikipedia(title, lang = 'en', maxChars = 8000) {
  const url = `https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({
    action: 'query', prop: 'extracts', explaintext: '1', redirects: '1',
    format: 'json', formatversion: '2', titles: title,
  });
  const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`wikipedia http ${res.status}`);
  const page = (await res.json())?.query?.pages?.[0];
  if (!page || page.missing || !page.extract) return null;

  let text = page.extract;
  const cut = text.search(CUT);
  if (cut >= 0) text = text.slice(0, cut);
  return {
    title: page.title,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
    text: clean(text).slice(0, maxChars),
  };
}
