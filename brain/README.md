# GetSimulated knowledge tools

Tooling that sits next to the simulator but is separate from it. The simulator will read a single JSON file (`assets/knowledge/pack.json`); these tools only read `assets/js/core.js` (solver), `assets/js/parts.js` and `assets/js/generator.js` (circuit generator) and write to `brain/data/` and `assets/knowledge/`. This folder is **not** uploaded to InfinityFree.

## How it works (one run, daily via `.github/workflows/learn.yml`)
1. **Smoke test:** the `core.js` solver runs without a browser (`src/sim.js`) and every experiment is checked against theory.
2. **Tidy:** stored facts are normalised (canonical component names, `quantity` values that are not written in the sentence are dropped, duplicates are merged).
3. **Collect:** pick the topic that was processed longest ago (`topics.json`), fetch the text from Wikipedia, extract facts with a hosted text-processing API (`src/extract.js`), validate strictly, then merge into `data/facts.json`.
4. **Lab:** experiment results are stored in `data/experiments.json`. This is behaviour proven in the simulator.
5. **Publish:** `assets/knowledge/pack.json` is rebuilt. If anything changed the workflow commits it and triggers `deploy.yml`.

## Experiments (`src/experiments.js`)
- **Basic:** voltage divider, battery internal resistance, RC time constant, LED + resistor, BC547 as a saturated switch, LED without a resistor explodes.
- **`gen-*`:** test the circuit generator (`assets/js/generator.js`). For a few example parameter sets per pattern (LED, voltage divider, RC, BC547 switch, BS170 switch, rectifier) the circuit is produced by `GEN.generate`, run in the solver with the thermal model enabled, then checked: measured values match the calculation, no component explodes, and (DC circuits) the steady-state temperature is below 90% of the failure temperature. Parameters outside those examples are not tested one by one.

## Fact status
`unverified` (one source) → `cross-checked` (2+ sources) → `reviewed` (set `"reviewed": true` in `data/facts.json` after checking). The simulator should only show `unverified` facts with an "unverified" label.

## Running locally
```
cd brain
node src/smoke.js                       # no key needed, experiments only
GEMINI_API_KEY=... node src/learn.js    # process 3 topics (at most 8 API calls)
```
Requires Node 20+. No dependencies.

## GitHub secrets (optional)
`GEMINI_API_KEY`, `GROQ_API_KEY`. Default models: Gemini `gemini-flash-latest` then `gemini-flash-lite-latest`; Groq `openai/gpt-oss-20b` then `openai/gpt-oss-120b`. Override with `GEMINI_MODEL` / `GROQ_MODEL` (several names separated by commas are tried in order) and the provider order with `LLM_ORDER`. Usage limits: `MAX_TOPICS` and `LLM_BUDGET` (in `learn.yml`). A model that returns 503 or 404 is skipped for the rest of the run; a provider that returns 429/401/403 is skipped entirely.

## Limitations
- The only source is Wikipedia. Datasheets and forums are not used (robots.txt and copyright need to be checked first). Wikipedia text is CC BY-SA 4.0; every fact keeps a link to its source.
- Wikipedia facts are sentences. Features such as PCB layout would need a structured part library (footprint, pins, ratings), which does not exist yet.
- Stored facts, the topic list and the canonical component names are currently Indonesian.
- There is no user telemetry and the simulator does not load the pack yet.
- Web text is treated as untrusted data, but no system is immune to prompt injection; that is why output is validated and facts start as `unverified`.
