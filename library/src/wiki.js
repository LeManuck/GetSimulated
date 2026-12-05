// Learning source v1: Wikipedia through the official API (free, no key, CC BY-SA licence).
// Only short fact summaries in our own sentences plus a source link are stored, never a copy of the article.
// Other sources (datasheets, forums) are intentionally absent: robots.txt and copyright need to be checked first.
const UA = 'GetSimulatedLibrary/1.0 (+https://github.com/LeManuck/GetSimulated)';
const CUT = /\n==+\s*(See also|References|External links|Further reading|Notes|Bibliography)\s*==+/i;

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
