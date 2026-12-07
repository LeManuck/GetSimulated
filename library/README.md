# GetSimulated library tooling

Tooling that sits next to the simulator but is separate from it. It reads `assets/js/core.js` (solver), `assets/js/parts.js` (generated part data) and `assets/js/generator.js` (circuit generator), and writes to `library/data/`, `assets/knowledge/` and, for part proposals, to `library/parts/` through a pull request. This folder is **not** uploaded to InfinityFree.

```
library/
  parts/                  the part catalog: one JSON file per component (see library/parts/README.md)
    kinds/ packages/ templates/ components/
  part-queue.json         candidate part codes for the proposal job (maintainer-curated)
  topics.json             Wikipedia topics for the fact collection job
  data/                   facts.json, state.json, experiments.json, part-state.json
  src/sim.js              runs the browser solver in Node (node:vm with a fake DOM)
  src/experiments.js      experiment lab: solver output compared with theory, generator checks
  src/smoke.js            runs every experiment (CI)
  src/learn.js            fact collection job
  src/providers.js        client for the hosted text-processing APIs (fallback, call budget)
  src/wiki.js, extract.js, store.js
  src/catalog/catalog.js  loads and validates the catalog, renders assets/js/parts.js
  src/catalog/build.js    regenerates assets/js/parts.js (also --validate, --check)
  src/parts/schema.js     rules for transistor entries (derived from parts/kinds/)
  src/parts/bench.js      solver bench: driven / not driven circuit for each part
  src/parts/check.js      CI check of the whole part library
  src/parts/propose.js    part proposal job
  src/parts/mark-reviewed.js   marks ticked parts as reviewed after a proposal pull request is merged
```

## Workflows
| Workflow | When | What it does |
|---|---|---|
| `ci.yml` | push / pull request touching `assets/js` or `library` | syntax check of the browser scripts, catalog validation, experiments, part library check |
| `catalog-build.yml` | push touching `library/parts` | validate the catalog, regenerate `assets/js/parts.js`, run CI, redeploy on `main` |
| `knowledge-update.yml` | daily 03:17 UTC | collect facts, run experiments, commit the knowledge pack, redeploy |
| `part-proposals.yml` | Mondays 04:23 UTC | propose the next part from the queue and open a **pull request** |
| `part-reviewed.yml` | a proposal pull request is merged | mark the parts whose checklist box is ticked as reviewed, log it, redeploy |

## Fact collection (`knowledge-update.yml`)
1. **Smoke test:** the `core.js` solver runs without a browser and every experiment is checked against theory.
2. **Tidy:** stored facts are normalised (canonical component names, `quantity` values that are not written in the sentence are dropped, duplicates merged).
3. **Collect:** pick the topic that was processed longest ago (`topics.json`), fetch the text from Wikipedia, extract facts with a hosted text-processing API (`src/extract.js`), validate strictly, merge into `data/facts.json`.
4. **Lab:** experiment results go to `data/experiments.json`: behaviour proven in the simulator.
5. **Publish:** `assets/knowledge/pack.json` is rebuilt; if anything changed the workflow commits it and triggers `deploy.yml`.

Fact status: `unverified` (one source) → `cross-checked` (2+ sources) → `reviewed` (set `"reviewed": true` in `data/facts.json` after checking).

## Part proposals (`part-proposals.yml`)
Goal: grow the part catalog over time without a person typing every entry, but without letting unchecked data reach the live site.

1. The next candidate is taken from `part-queue.json` (code, kind and package are written by the maintainer and are trusted hints). Supported kinds: `npn`, `pnp`, `nmos`, `pmos`; packages: `TO92`, `TO220`.
2. **Every active provider is asked independently** for the part's leg order, gain (single value, range and gain groups) or threshold, on-resistance and power rating (with the Wikipedia page for the code as optional context). At least two providers must be configured.
3. A proposal is accepted only if the answers **agree**: identical leg order, gain within 2x, threshold within 0.4 V, on-resistance within 2x, gate limit within 25%, power within 50% (when stated). The gain range and groups are kept only when every provider gives them and the ends agree within 1.5x. The MOSFET constant `k` is computed from the on-resistance, not guessed.
4. The entry must pass the **schema** (`schema.js`, derived from `parts/kinds/`) and the **solver bench** (`bench.js`): the part is wired into a switching circuit and must conduct about 27 mA when driven and block when not driven.
5. The entry is written as `library/parts/components/<CODE>.json` with `"proposed": true`, `assets/js/parts.js` is regenerated, and the workflow opens a **pull request** with a review checklist. CI is started on the branch explicitly.
6. **Review and merge:** check each part against its datasheet, **tick its box** in the pull request, then merge. After the merge `part-reviewed.yml` replaces `"proposed": true` with `"reviewed": true` in the file of every ticked part, regenerates `parts.js`, writes an entry at the top of `LOG.md` and redeploys. Parts with an unticked box stay `proposed`.
7. Rejected candidates are recorded in `data/part-state.json` with the reason and are not retried; delete the entry there to retry.

> [!IMPORTANT]
> The values come from text-processing providers, not from a datasheet. Two providers agreeing makes a wrong leg order much less likely, but not impossible. **Ticking a box is your statement that you checked that part against the manufacturer datasheet.** Do not tick it otherwise.

One-time setup: in the repository open **Settings → Actions → General → Workflow permissions** and enable **Allow GitHub Actions to create and approve pull requests**. Both `GEMINI_API_KEY` and `GROQ_API_KEY` must be set as secrets.

## Running locally
```
cd library
node src/catalog/build.js                          # validate the catalog and regenerate assets/js/parts.js
node src/smoke.js                                  # experiments only, no key needed
node src/parts/check.js                            # part library check, no key needed
GEMINI_API_KEY=... node src/learn.js               # collect facts (3 topics, at most 8 calls)
GEMINI_API_KEY=... GROQ_API_KEY=... node src/parts/propose.js   # propose the next part
```
Requires Node 20+. No dependencies.

## Secrets and settings
`GEMINI_API_KEY`, `GROQ_API_KEY` (optional for fact collection, both required for part proposals). Default models: Gemini `gemini-flash-latest` then `gemini-flash-lite-latest`; Groq `openai/gpt-oss-20b` then `openai/gpt-oss-120b`. Override with `GEMINI_MODEL` / `GROQ_MODEL` (several names separated by commas are tried in order) and the provider order with `PROVIDER_ORDER`. Limits: `MAX_TOPICS`, `MAX_PARTS` and `API_BUDGET` (set in the workflows). A model that returns 503 or 404 is skipped for the rest of the run; a provider that returns 429, 401 or 403 is skipped entirely.

## Limitations
- The only fact source is Wikipedia (CC BY-SA 4.0; every fact keeps a link to its source). Datasheets and forums are not used (robots.txt and copyright need to be checked first).
- Wikipedia facts are sentences, not structured part data; part proposals therefore rely on the providers' own knowledge, which is why they go through a pull request.
- Parts with other packages (SOT-23, TO-3, metal can) or other kinds (JFET, Darlington, ICs) are not supported by the simulator yet.
- There is no user telemetry and the simulator does not load the knowledge pack yet.
- Web text is treated as untrusted data, but no system is immune to prompt injection; that is why output is validated and facts start as `unverified`.
