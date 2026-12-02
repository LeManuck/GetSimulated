// Orkestrator: pilih topik -> ambil sumber -> ekstrak fakta (LLM) -> gabung ke penyimpanan -> jalankan eksperimen -> terbitkan pack.
// Env: GEMINI_API_KEY / GROQ_API_KEY (opsional), MAX_TOPICS (bawaan 3), LLM_BUDGET (bawaan 8 panggilan).
// Tanpa API key, skrip tetap menjalankan eksperimen dan menyusun ulang pack.
import path from 'node:path';
import { createLLM, Budget, BudgetExceeded } from './llm.js';
import { fetchWikipedia } from './wiki.js';
import { SYSTEM, buildUser, validateFacts, cleanFact } from './extract.js';
import { runAll } from './experiments.js';
import { BRAIN, ROOT, readJson, writeJson, mergeFacts, cleanStore, buildPack } from './store.js';

const MAX_TOPICS = Number(process.env.MAX_TOPICS || 3);
const MAX_FAILS = 2; // berhenti bila sekian topik berturut-turut gagal (kemungkinan penyedia sedang gangguan)
const budget = new Budget(Number(process.env.LLM_BUDGET || 8));
const llm = createLLM(budget);
const now = new Date().toISOString();
const day = now.slice(0, 10);

const P = {
  topics: path.join(BRAIN, 'topics.json'),
  facts: path.join(BRAIN, 'data/facts.json'),
  state: path.join(BRAIN, 'data/state.json'),
  exps: path.join(BRAIN, 'data/experiments.json'),
  pack: path.join(ROOT, 'assets/knowledge/pack.json'),
};

const topics = readJson(P.topics, { topics: [] }).topics;
const store = readJson(P.facts, { facts: [] });
const state = readJson(P.state, { topics: {} });
const keyOf = t => `${t.lang || 'en'}:${t.title}`;

// Rapikan fakta lama (nama komponen baku, buang angka yang tidak tertulis di kalimatnya, gabung duplikat)
const cleaned = cleanStore(store, cleanFact);
if (cleaned.changed || cleaned.merged) {
  console.log(`[learn] merapikan fakta lama: ${cleaned.changed} diubah, ${cleaned.merged} digabung`);
}

if (!llm.available) {
  console.log('[learn] tidak ada API key; hanya menjalankan eksperimen.');
} else {
  console.log(`[learn] penyedia aktif: ${llm.providers.join(', ')}; maks ${MAX_TOPICS} topik, ${budget.max} panggilan LLM`);
  // Topik yang paling lama belum dipelajari (atau belum pernah) didahulukan
  const queue = [...topics]
    .sort((a, b) => (state.topics[keyOf(a)]?.last || '').localeCompare(state.topics[keyOf(b)]?.last || ''))
    .slice(0, MAX_TOPICS);

  let fails = 0;
  for (const t of queue) {
    try {
      const page = await fetchWikipedia(t.title, t.lang || 'en');
      if (!page) {
        console.warn(`[learn] ${t.title}: halaman tidak ditemukan`);
        state.topics[keyOf(t)] = { last: now, note: 'halaman tidak ditemukan' };
        continue;
      }
      const raw = await llm.json(SYSTEM, buildUser(page.title, page.text));
      if (!raw) {
        console.warn(`[learn] ${t.title}: LLM gagal, dicoba lagi di jadwal berikutnya`);
        if (++fails >= MAX_FAILS) {
          console.log(`[learn] ${MAX_FAILS} topik berturut-turut gagal; berhenti supaya jatah tidak terbuang`);
          break;
        }
        continue;
      }
      fails = 0;
      const facts = validateFacts(raw);
      const { added, seen } = mergeFacts(store, facts, { title: `${page.title} (Wikipedia)`, url: page.url }, day);
      state.topics[keyOf(t)] = { last: now, facts: facts.length };
      console.log(`[learn] ${t.title}: ${facts.length} fakta lolos validasi (${added} baru, ${seen} sudah ada)`);
    } catch (e) {
      if (e instanceof BudgetExceeded) {
        console.log(`[learn] ${e.message}; berhenti`);
        break;
      }
      console.warn(`[learn] ${t.title}: ${e.message}`);
    }
  }
}

// Lab simulasi: buktikan perilaku dasar di solver, termasuk pembuat rangkaian
const experiments = runAll();
for (const e of experiments) console.log(`[lab] ${e.ok ? 'lulus' : 'GAGAL'} ${e.id}`);

writeJson(P.facts, store);
writeJson(P.state, state);
writeJson(P.exps, experiments);

// Knowledge pack untuk simulator. "generated" hanya berubah bila isinya berubah.
const pack = buildPack(store, experiments);
const prev = readJson(P.pack, null);
const strip = p => JSON.stringify({ ...p, generated: null });
pack.generated = prev && strip(prev) === strip(pack) ? prev.generated : now;
writeJson(P.pack, pack);
console.log(`[learn] pack: ${pack.stats.facts} fakta, eksperimen ${pack.stats.experimentsOk}/${pack.stats.experimentsTotal} lulus`);
