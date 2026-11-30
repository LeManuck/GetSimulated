// Klien LLM dengan beberapa penyedia gratis, pindah otomatis bila satu kena limit, dan batas jumlah panggilan.
// Penyedia aktif hanya yang API key-nya terisi (env): GEMINI_API_KEY, GROQ_API_KEY.
// Urutan: LLM_ORDER (bawaan "gemini,groq"). Model bisa diganti: GEMINI_MODEL, GROQ_MODEL.
// Tidak ada key di URL atau log. Isi prompt dan jawaban tidak dicetak.

export class BudgetExceeded extends Error {}

class HttpError extends Error {
  constructor(status, body) {
    super(`HTTP ${status}: ${String(body).slice(0, 200)}`);
    this.status = status;
  }
}

// Setiap percobaan (termasuk yang gagal) dihitung, karena penyedia gratis juga menghitung request yang gagal.
export class Budget {
  constructor(max) { this.max = max; this.used = 0; }
  use() {
    if (this.used >= this.max) throw new BudgetExceeded(`batas ${this.max} panggilan LLM tercapai`);
    this.used++;
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function post(url, headers, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new HttpError(res.status, await res.text());
  return res.json();
}

const PROVIDERS = [
  {
    name: 'gemini',
    key: env => env.GEMINI_API_KEY,
    model: env => env.GEMINI_MODEL || 'gemini-flash-latest', // alias; ganti lewat GEMINI_MODEL bila perlu
    async call(key, model, system, user) {
      const d = await post(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { 'x-goog-api-key': key },
        {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        },
      );
      return (d?.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('');
    },
  },
  {
    name: 'groq',
    key: env => env.GROQ_API_KEY,
    model: env => env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    async call(key, model, system, user) {
      const d = await post(
        'https://api.groq.com/openai/v1/chat/completions',
        { authorization: `Bearer ${key}` },
        {
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        },
      );
      return d?.choices?.[0]?.message?.content ?? '';
    },
  },
];

function parseJson(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try { return JSON.parse(t); } catch { /* coba potong di kurung kurawal */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* menyerah */ } }
  return null;
}

export function createLLM(budget, env = process.env) {
  const order = (env.LLM_ORDER || 'gemini,groq').split(',').map(s => s.trim());
  const list = order.map(n => PROVIDERS.find(p => p.name === n)).filter(p => p && p.key(env));

  return {
    available: list.length > 0,
    providers: list.map(p => p.name),
    // Mengembalikan objek JSON, atau null bila semua penyedia gagal. Melempar BudgetExceeded bila jatah habis.
    async json(system, user) {
      for (const p of list) {
        for (let attempt = 0; attempt < 2; attempt++) {
          budget.use();
          try {
            const obj = parseJson(await p.call(p.key(env), p.model(env), system, user));
            if (obj) {
              console.log(`[llm] ${p.name} ok (${budget.used}/${budget.max})`);
              return obj;
            }
            console.warn(`[llm] ${p.name}: jawaban bukan JSON valid`);
          } catch (e) {
            console.warn(`[llm] ${p.name}: ${e.message}`);
            // 429, 401, 403, 404, dst: coba penyedia berikutnya. Hanya galat jaringan atau 5xx yang diulang.
            if (e instanceof HttpError && e.status < 500 && e.status !== 408) break;
            await sleep(2000);
          }
        }
      }
      return null;
    },
  };
}
