// Client for hosted text-processing APIs with several free providers, automatic fallback and a call budget.
// A provider is active only when its API key is set (env): GEMINI_API_KEY, GROQ_API_KEY.
// Provider order: PROVIDER_ORDER (default "gemini,groq").
// Models: GEMINI_MODEL / GROQ_MODEL may hold one name or several separated by commas (tried in order).
// No key appears in URLs or logs. Prompts and answers are not printed.
//
// Rules that protect the free quota (every attempt, including failed ones, is counted):
//  - the same model is never retried; 404, 400, 5xx or a timeout moves straight to the next model
//  - 404 (unknown model) or 503 (overloaded) skips that model for the rest of the run
//  - 429 (quota used up) or 401/403 (bad key) skips that provider for the rest of the run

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
    if (this.used >= this.max) throw new BudgetExceeded(`call budget of ${this.max} reached`);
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
    // the "latest" alias keeps working when models are replaced; "lite" is less often overloaded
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
    // model names follow the production list at console.groq.com/docs/models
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
  try { return JSON.parse(t); } catch { /* try cutting at the braces */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* give up */ } }
  return null;
}

export function createClient(budget, env = process.env) {
  const order = (env.PROVIDER_ORDER || 'gemini,groq').split(',').map(s => s.trim());
  const list = order.map(n => PROVIDERS.find(p => p.name === n)).filter(p => p && p.key(env));
  const skipProvider = new Set(), skipModel = new Set();

  // Try the models of one provider in order. Returns { provider, model, obj } or null.
  async function tryProvider(p, system, user) {
    for (const model of p.models(env)) {
      if (skipProvider.has(p.name)) break;
      if (skipModel.has(`${p.name}:${model}`)) continue;
      budget.use();
      try {
        const obj = parseJson(await p.call(p.key(env), model, system, user));
        if (obj) {
          console.log(`[api] ${p.name}/${model} ok (${budget.used}/${budget.max})`);
          return { provider: p.name, model, obj };
        }
        console.warn(`[api] ${p.name}/${model}: answer is not valid JSON`);
      } catch (e) {
        console.warn(`[api] ${p.name}/${model}: ${e.message}`);
        if (e instanceof HttpError) {
          if (e.status === 404 || e.status === 503) skipModel.add(`${p.name}:${model}`);
          if (e.status === 429 || e.status === 401 || e.status === 403) { skipProvider.add(p.name); break; }
        }
      }
    }
    return null;
  }

  return {
    available: list.length > 0,
    providers: list.map(p => p.name),
    // Returns a JSON object from the first provider that answers, or null when all fail. Throws BudgetExceeded when the
    // budget is used up.
    async json(system, user) {
      for (const p of list) {
        const r = await tryProvider(p, system, user);
        if (r) return r.obj;
      }
      return null;
    },
    // Asks every active provider the same question independently. Returns one { provider, model, obj } per provider
    // that answered. Used when two providers must agree before an answer is trusted.
    async jsonEach(system, user) {
      const out = [];
      for (const p of list) {
        const r = await tryProvider(p, system, user);
        if (r) out.push(r);
      }
      return out;
    },
  };
}
