// Klien LLM dengan beberapa penyedia gratis, pindah otomatis bila satu gagal, dan batas jumlah panggilan.
// Penyedia aktif hanya yang API key-nya terisi (env): GEMINI_API_KEY, GROQ_API_KEY.
// Urutan penyedia: LLM_ORDER (bawaan "gemini,groq").
// Model: GEMINI_MODEL / GROQ_MODEL boleh berisi satu nama atau beberapa dipisah koma (dicoba berurutan).
// Tidak ada key di URL atau log. Isi prompt dan jawaban tidak dicetak.
//
// Aturan hemat jatah (tiap percobaan, termasuk yang gagal, dihitung):
//  - tidak ada pengulangan model yang sama; 404, 400, 5xx, atau timeout -> langsung model berikutnya
//  - 404 (model tidak ada) atau 503 (kelebihan beban) -> model itu dilewati untuk sisa putaran
//  - 429 (kuota habis) atau 401/403 (key salah) -> penyedia itu dilewati untuk sisa putaran

export class BudgetExceeded extends Error {}

class HttpError extends Error {
  constructor(status, body) {
    super(`HTTP ${status}: ${String(body).replace(/\s+/g, ' ').slice(0, 200)}`);
    this.status = status;
  }
}

export class Budget {
  constructor(max) { this.max = max; this.used = 0; }
  use() {
    if (this.used >= this.max) throw new BudgetExceeded(`batas ${this.max} panggilan LLM tercapai`);
    this.used++;
  }
}

async function post(url, headers, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(40000),
  });
  if (!res.ok) throw new HttpError(res.status, await res.text());
  return res.json();
}

const csv = (v, def) => (v ? v.split(',').map(s => s.trim()).filter(Boolean) : def);

const PROVIDERS = [
  {
    name: 'gemini',
    key: env => env.GEMINI_API_KEY,
    // alias "latest" supaya tidak ketinggalan saat model diganti; "lite" lebih jarang kena 503
    models: env => csv(env.GEMINI_MODEL, ['gemini-flash-latest', 'gemini-flash-lite-latest']),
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
    // nama model mengikuti daftar produksi di console.groq.com/docs/models
    models: env => csv(env.GROQ_MODEL, ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']),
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
  const skipProvider = new Set(), skipModel = new Set();

  return {
    available: list.length > 0,
    providers: list.map(p => p.name),
    // Mengembalikan objek JSON, atau null bila semua penyedia gagal. Melempar BudgetExceeded bila jatah habis.
    async json(system, user) {
      for (const p of list) {
        for (const model of p.models(env)) {
          if (skipProvider.has(p.name)) break;
          if (skipModel.has(`${p.name}:${model}`)) continue;
          budget.use();
          try {
            const obj = parseJson(await p.call(p.key(env), model, system, user));
            if (obj) {
              console.log(`[llm] ${p.name}/${model} ok (${budget.used}/${budget.max})`);
              return obj;
            }
            console.warn(`[llm] ${p.name}/${model}: jawaban bukan JSON valid`);
          } catch (e) {
            console.warn(`[llm] ${p.name}/${model}: ${e.message}`);
            if (e instanceof HttpError) {
              if (e.status === 404 || e.status === 503) skipModel.add(`${p.name}:${model}`);
              if (e.status === 429 || e.status === 401 || e.status === 403) { skipProvider.add(p.name); break; }
            }
          }
        }
      }
      return null;
    },
  };
}
