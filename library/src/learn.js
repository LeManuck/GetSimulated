// Orchestrator: pick topics -> fetch source -> extract facts -> merge into the store -> run experiments -> publish pack.
// Env: GEMINI_API_KEY / GROQ_API_KEY (optional), MAX_TOPICS (default 3), API_BUDGET (default 8 calls).
// Without API keys the script still runs the experiments and rebuilds the pack.
import path from 'node:path';
import { createClient, Budget, BudgetExceeded } from './providers.js';
import { fetchWikipedia } from './wiki.js';
import { SYSTEM, buildUser, validateFacts, cleanFact } from './extract.js';
import { runAll } from './experiments.js';
import { LIB, ROOT, readJson, writeJson, mergeFacts, cleanStore, buildPack } from './store.js';

const MAX_TOPICS = Number(process.env.MAX_TOPICS || 3);
const MAX_FAILS = 2; // stop after this many consecutive failed topics (the provider is probably having an outage)
const budget = new Budget(Number(process.env.API_BUDGET || 8));
const client = createClient(budget);
const now = new Date().toISOString();
const day = now.slice(0, 10);

const P = {
  topics: path.join(LIB, 'topics.json'),
  facts: path.join(LIB, 'data/facts.json'),
  state: path.join(LIB, 'data/state.json'),
  exps: path.join(LIB, 'data/experiments.json'),
  pack: path.join(ROOT, 'assets/knowledge/pack.json'),
};

const topics = readJson(P.topics, { topics: [] }).topics;
const store = readJson(P.facts, { facts: [] });
const state = readJson(P.state, { topics: {} });
const keyOf = t => `${t.lang || 'en'}:${t.title}`;

// Tidy old facts (canonical component names, drop numbers not written in the sentence, merge duplicates)
const cleaned = cleanStore(store, cleanFact);
if (cleaned.changed || cleaned.merged) {
  console.log(`[learn] tidied stored facts: ${cleaned.changed} changed, ${cleaned.merged} merged`);
}

if (!client.available) {
  console.log('[learn] no API keys; running the experiments only.');
} else {
  console.log(`[learn] active providers: ${client.providers.join(', ')}; at most ${MAX_TOPICS} topics, ${budget.max} calls`);
  // The topic that has gone longest without being processed (or never) goes first
  const queue = [...topics]
    .sort((a, b) => (state.topics[keyOf(a)]?.last || '').localeCompare(state.topics[keyOf(b)]?.last || ''))
    .slice(0, MAX_TOPICS);

  let fails = 0;
  for (const t of queue) {
    try {
      const page = await fetchWikipedia(t.title, t.lang || 'en');
      if (!page) {
        console.warn(`[learn] ${t.title}: page not found`);
        state.topics[keyOf(t)] = { last: now, note: 'page not found' };
        continue;
      }
      const raw = await client.json(SYSTEM, buildUser(page.title, page.text));
      if (!raw) {
        console.warn(`[learn] ${t.title}: extraction failed, will retry on the next schedule`);
        if (++fails >= MAX_FAILS) {
          console.log(`[learn] ${MAX_FAILS} topics failed in a row; stopping so the quota is not wasted`);
          break;
        }
        continue;
      }
      fails = 0;
      const facts = validateFacts(raw);
      const { added, seen } = mergeFacts(store, facts, { title: `${page.title} (Wikipedia)`, url: page.url }, day);
      state.topics[keyOf(t)] = { last: now, facts: facts.length };
      console.log(`[learn] ${t.title}: ${facts.length} facts passed validation (${added} new, ${seen} already known)`);
    } catch (e) {
      if (e instanceof BudgetExceeded) {
        console.log(`[learn] ${e.message}; stopping`);
        break;
      }
      console.warn(`[learn] ${t.title}: ${e.message}`);
    }
  }
}

// Simulation lab: prove basic behaviour in the solver, including the circuit generator
const experiments = runAll();
for (const e of experiments) console.log(`[lab] ${e.ok ? 'pass' : 'FAIL'} ${e.id}`);

writeJson(P.facts, store);
writeJson(P.state, state);
writeJson(P.exps, experiments);

// Knowledge pack for the simulator. "generated" only changes when the content changes.
const pack = buildPack(store, experiments);
const prev = readJson(P.pack, null);
const strip = p => JSON.stringify({ ...p, generated: null });
pack.generated = prev && strip(prev) === strip(pack) ? prev.generated : now;
writeJson(P.pack, pack);
console.log(`[learn] pack: ${pack.stats.facts} facts, experiments ${pack.stats.experimentsOk}/${pack.stats.experimentsTotal} passed`);
