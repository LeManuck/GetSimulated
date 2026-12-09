# CHANGE LOG

> **REQUIRED:** every time the repository is reviewed OR changed (code, documents, configuration),
> add a new entry at the **very top** of this log, directly below this rule, newest first.
> Format: date, what was done, files touched, notes and issues.
> Entries for parts marked as reviewed are written automatically by `.github/workflows/part-reviewed.yml`.

---

## 2026-12-06: Part catalog: one JSON file per component
**Changes** (branch `feature/part-catalog`; new: `library/parts/**`, `library/src/catalog/catalog.js`, `library/src/catalog/build.js`, `.github/workflows/catalog-build.yml`; changed: `assets/js/parts.js`, `library/src/parts/schema.js`, `propose.js`, `mark-reviewed.js`, `.github/workflows/ci.yml`, `part-proposals.yml`, `part-reviewed.yml`, `library/README.md`, `README.md`, `README.id.md`)
- **Catalog:** every component is now a JSON file in `library/parts/components/` (14 transistors, 4 diodes, 4 LED colours, 4 capacitor types, moved from `parts.js` with the same values and the same order). `kinds/` define the fields, ranges and where each kind ends up (`bjt`, `mosfet`, `diode`, `led`, `capacitor`), `packages/` list the physical packages (`TO92`, `TO220`) with the power range allowed for them, and `templates/` hold one copy-ready example per kind. Templates are validated too, so they cannot go stale.
- **`assets/js/parts.js` is now generated** from the catalog by `library/src/catalog/build.js` (header says so). The simulator itself did not change: `core.js` still reads `PARTDB`, and the output has the same shape and order as before.
- **Validation:** `catalog.js` checks every file against its kind (required fields, unknown fields, enums, number ranges, pin letters, gain ranges and groups, text rules, id = file name). `schema.js` no longer holds its own copy of the rules; it derives them from `kinds/bjt.json` and `mosfet.json`.
- **Automation:** `catalog-build.yml` runs on every push that touches `library/parts/`: it validates the catalog, regenerates `parts.js`, commits it to the same branch, starts CI and, on `main`, redeploys. So adding or changing a part means editing one JSON file, even in the GitHub web editor on a phone. `ci.yml` validates the catalog instead of comparing generated output.
- **Proposals and review marking:** `propose.js` writes `library/parts/components/<CODE>.json` (with `"proposed": true`) and regenerates `parts.js`; the `proposed-parts` markers in `parts.js` are gone. `mark-reviewed.js` edits the component file (`proposed` becomes `reviewed: true`) and regenerates `parts.js`. Both workflows commit `library/parts/components`.
- **Docs:** `library/parts/README.md` (how to add or change a part, field tables per kind, what is not data yet), updated `library/README.md`, `README.md` and `README.id.md`.

**Notes**
- Not yet verified in CI at the time of writing: the generated `parts.js` was written by hand to match the generator output exactly; `catalog-build.yml` regenerates it on the first push to `main` if it differs.
- A new kind of component (JFET, IC regulator, op-amp) or a new package still needs solver and drawing code; the catalog only covers kinds the solver already knows. Planned as a next step: kinds defined as data with a macro model.
- The weekly proposal job and the review marker were changed together with this; both run for the first time against the new layout at the next proposal.

---

## 2026-12-06: Automatic review marking for proposed parts; BC548 reviewed
**Changes** (pushed to `main`; files: `.github/workflows/part-reviewed.yml` and `library/src/parts/mark-reviewed.js` (new); `library/src/parts/propose.js`, `library/README.md`, `assets/js/parts.js`, `library/data/part-state.json`)
- **Automation:** when a part proposal pull request (branch `parts/proposal-*`) is merged, `part-reviewed.yml` reads its review checklist. For every ticked box `proposed: true` becomes `reviewed: true` in `parts.js`, the part is marked reviewed in `part-state.json`, an entry is added at the top of this log, and the site is redeployed. Unticked parts stay `proposed`. Ticking a box is the maintainer's statement that the part was checked against its datasheet.
- **Proposal pull request text:** the job now explains this in the pull request body and the checklist items say that ticking the box marks the part as reviewed.
- **BC548** (merged in PR #7) was marked as reviewed by hand, because it was merged before this automation existed.
- Docs: `library/README.md` describes the new workflow and step.

**Notes**
- The workflow only acts on merged pull requests whose head branch starts with `parts/proposal-`; a merge without ticked boxes changes nothing.
- Not yet exercised: it runs for the first time when the next proposal pull request is merged. If it fails, the part stays `proposed` and can be fixed by hand.

---

## 2026-12-06: Gain choices (hFE range and groups) for bipolar transistors
**Changes** (PR #6; files: `assets/js/parts.js`, `core.js`, `app.js`, `lang-id.js`, `index.html`, `library/src/parts/schema.js`, `library/src/parts/propose.js`)
- **Data:** a bipolar entry in `parts.js` can now carry `hfeRange: [min, max]` and `hfeGroups: { A: [min, max], ... }` next to the typical `hfe`. Added from the usual datasheet figures for BC547 (groups A, B, C; range 110–800), BC557 (A, B, C; 125–800), BC337 (groups 16, 25, 40; 100–630) and ranges for 2N3904, 2N3906 and PN2222A (100–300). TIP31C and TIP32C have no range yet. These figures are from memory and unchecked, like the rest of the part data.
- **Simulator:** `core.js` builds gain choices per BJT (`gc`: typical, minimum and maximum of the range, and one per group; a group's gain is the middle of its range, geometric mean) and per-choice variants (`vr`). `tp(c)` returns the variant picked in `c.hg`, so the solver and the thermal model need no other change. The choice is stored with the component (saves, undo and redo include it).
- **Inspector:** a transistor with more than one choice shows a **Gain (hFE)** selector under the code selector, for example "Group B · 200–450 (≈300)". Changing it keeps the simulation running; changing the transistor code resets the choice to typical. The oscilloscope badge no longer depends on the variant.
- **Rules and proposals:** `schema.js` validates `hfeRange` and `hfeGroups` (bounds 20–2000, min <= max, at most 6 groups, `hfe` inside the range). The proposal job asks for `hfe_min`, `hfe_max` and `hfe_groups`; the range and groups are kept only when every provider gives them and the ends agree within 1.5x, otherwise the entry gets the typical value only and the pull request says so.
- **Cache:** `index.html` script versions are `?v=20261206`.

**Notes**
- Gain groups are only for bipolar parts; MOSFETs are unchanged.

---

## 2026-12-05: `brain/` renamed to `library/`, English migration, part proposal pipeline
**Changes** (PR #4; files: all of `library/**`, `assets/js/parts.js`, `assets/knowledge/pack.json`, `.github/workflows/*.yml`, `README.md`, `README.id.md`)
- **Rename:** `brain/` is now `library/`. Workflows: `brain-ci.yml` became `ci.yml`, `learn.yml` became `knowledge-update.yml`; `deploy.yml` excludes `library/**` and `README*.md`. `llm.js` became `providers.js`; environment variables `LLM_BUDGET` and `LLM_ORDER` became `API_BUDGET` and `PROVIDER_ORDER` (secret names are unchanged).
- **English migration:** extraction prompt, canonical component names (now lowercase English), validation patterns, log output and comments are English. The fact store, topic state and knowledge pack were **reset** (about 80 Indonesian facts, all `unverified`; they remain in git history). The daily job rebuilds them in English, 3 topics per run.
- **Part proposal pipeline** (`library/src/parts/`, `.github/workflows/part-proposals.yml`, `library/part-queue.json`): weekly, the next candidate code is proposed by every active provider independently; a part is accepted only when two providers agree (leg order, gain or threshold, on-resistance, gate limit, power), passes `schema.js` and the solver bench in `bench.js` (driven and not driven circuit, wired by pin index so leg order does not matter), and is then written into `parts.js` between the `proposed-parts` markers with `proposed: true`. The workflow opens a pull request with a review checklist and starts CI on the branch explicitly. Rejected candidates are recorded in `library/data/part-state.json` and not retried.
- **CI:** `ci.yml` also runs `node src/parts/check.js`, which validates every transistor, diode, LED colour and capacitor type and runs each transistor through the bench.
- **`parts.js`:** `proposed-parts` markers added and the `proposed` field documented.

**Follow-up fixes found while testing** (pushed to `main`)
- Part codes that start with a digit (2N3904, 2N7000) were rejected by the code pattern; fixed.
- The first manual proposal run rejected BC548: both providers answered `null` for the gain because the datasheet gives gain groups, not one number. Package names are now matched ignoring punctuation, the power rating is optional (package default, reported in the pull request), the reason an answer is unusable is logged and stored, and a gain range is accepted instead of a single value.

**Notes**
- Needs a one-time repository setting: Settings > Actions > General > Workflow permissions > "Allow GitHub Actions to create and approve pull requests". Both `GEMINI_API_KEY` and `GROQ_API_KEY` must be set for part proposals.
- Proposed values come from text-processing providers, not from a datasheet. Every proposal must be checked against the manufacturer datasheet before merging.
- Only kinds `npn`, `pnp`, `nmos`, `pmos` and packages `TO92`, `TO220` are supported. New parts without an Indonesian note translation show in English.
- CI passed on the pull request after the part code fix. The first proposal (BC548, PR #7) was merged after the review checklist was ticked.

---

## 2026-12-05: Documentation rewritten in English
**Changes** (pushed to `main`; files: `README.md`, `brain/README.md`, `LOG.md`)
- README, the `brain/` README and this log are now in English. The log was condensed from per-change reports into a changelog; entries no longer carry author names.
- README updated for the current layout: part library, localisation, circuit generator, and an "Adding a part" section.

**Notes**
- Earlier versions of these files remain in the git history.
- No code, workflow or data file was touched.

---

## 2026-12-05: Part library data file, English source and localisation (PR #3)
**Changes** (files: `assets/js/parts.js`, `assets/js/i18n.js`, `assets/js/lang-id.js` (new); `assets/js/core.js`, `scope.js`, `editor.js`, `app.js`, `generator.js`, `gen-ui.js`, `index.html`, `brain/src/sim.js`, `experiments.js`, `smoke.js`, `.github/workflows/*.yml`)
- **Part library:** transistors, diodes, LED colours and capacitor types moved from `core.js` into plain data in `parts.js` (`PARTDB`). `core.js` builds `TR`, `T.D`, `T.J`, `CAPT` and `CAPV` from it, so adding a part of an existing kind is a single data entry.
- **English source and localisation:** all code, comments, identifiers and workflow labels are English. User-facing text goes through `loc()` (`i18n.js`); the Indonesian dictionary is `lang-id.js`. Markup uses `data-i18n`, `data-i18n-html`, `data-i18n-title` and `data-i18n-ph`. The language follows `?lang=`, `localStorage['getsim-lang']`, then the browser language (Indonesian browsers see the same UI as before; others see English).
- **Generator and experiments:** pattern ids and parameters are English (`led`, `divider`, `rc`, `bjt`, `mosfet`, `rectifier`; `color: red|yellow|green|blue`). Experiment ids and result keys are English; `sim.js` loads `i18n.js` and `parts.js` before `core.js`.
- **CI and workflows:** CI now syntax-checks every `assets/js/*.js` before running the experiments and also triggers on any change under `assets/js/`. Workflows have English names and use the standard `github-actions[bot]` identity with commit message `chore(data): refresh knowledge pack`. `index.html` script versions are `?v=20261204`.

**Verification**
- Simulator CI passed on the merged branch (syntax check + 12 headless experiments). The UI was checked manually in the browser after deploy; no problems were found.

**Notes**
- The `brain/` folder kept its name and its fact pipeline at that point; its prompts and stored data were still Indonesian (migrated in the entry above).
- Leg orders in `parts.js` are still unchecked against datasheets (see Known limitations). Entries can carry `reviewed: true` once checked.
- New part notes without an Indonesian translation show in English.

---

## 2026-12-03: "Example circuits" dropdown hidden
**Changes** (`index.html`)
- The `#ex` select is hidden (`hidden` + `display:none`) because "Generate Circuit" replaces it. The element is kept because `app.js` fills it at startup and the first example (LED + resistor) is loaded as the initial canvas. `EX` in `core.js` is unchanged.

**Notes**
- Removing the dropdown, its setup code in `app.js` and possibly `EX` entirely is not done; the initial canvas must first stop depending on `EX`.

---

## 2026-12-02: Circuit generator with 6 patterns, tested in the solver
**Changes** (PR #2; new: `assets/js/generator.js`, `assets/js/gen-ui.js`; changed: `index.html`, `brain/src/*`, `brain/README.md`)
- **`generator.js`:** pure-formula circuit generator, usable as a browser script (`GEN`) or from Node. `GEN.generate(id, params)` returns components and wires in the same format as `EX`, a parts list, calculation steps, warnings and the expected values. Resistors and capacitors are rounded to the E12 series (up when the current must not exceed the target, down for base resistors). Layouts reuse coordinates proven in the example circuits.
- **Patterns:** LED + resistor, voltage divider (best E12 pair), RC charging, BC547 LED switch (forced hFE 10), BS170 LED switch (100 kΩ gate pulldown), half-wave rectifier.
- **Guard rails:** parameter ranges are validated; resistor power above 0.4 W or LED power above 0.08 W is rejected (simulator limits are 0.25 W and 0.06 W); rectifier surge current above 3 A is rejected; the MOSFET pattern is rejected when the estimated Vds exceeds 0.5 V.
- **`gen-ui.js`:** header button and dialog with pattern choice, parameter form, calculation steps, parts table, warnings and "Place on canvas" (undoable). Loaded last and wrapped in try/catch so a failure cannot break the simulator.
- **`gen-*` experiments:** each pattern is generated for 2-3 parameter sets, run in the headless solver with the thermal model on, and checked against the calculation (LED current within 5%, divider Vout within 1%, τ within 3%, saturation voltages, rectifier output and ripple); no component may explode and DC circuits must stay below 90% of their failure temperature.
- **Data pipeline tidy-up:** component names normalised, `quantity` values only accepted when written in the fact sentence, old facts cleaned and merged (reviewed flags kept), and models that return 503 are skipped for the rest of a run.

**Notes**
- The generator does not use the knowledge pack or any external service.
- BJT and MOSFET patterns are fixed to BC547 and BS170 because the wiring layout depends on leg order.
- Parameters outside the tested examples are protected only by the guard rails.

---

## 2026-12-01: Data pipeline fixes after the first scheduled run
**Changes** (`brain/src/llm.js`, `brain/src/learn.js`)
- Each provider now has an ordered model list (Groq: `openai/gpt-oss-20b`, `openai/gpt-oss-120b`; Gemini: `gemini-flash-latest`, `gemini-flash-lite-latest`); `GEMINI_MODEL` / `GROQ_MODEL` accept comma-separated lists.
- No repeated attempts on the same model: 404/400/5xx/timeouts move to the next model; a 404 skips the model for the run; 429, 401 or 403 skips the provider for the run. Call timeout reduced from 60 s to 40 s. Error messages are one line.
- A run stops after 2 consecutive failed topics so the call budget is not wasted; failed topics are not marked as processed.

**Notes**
- The first run had both keys working but processed no topic (Gemini 503s, Groq 404 on a model name that did not exist). After the fix, the next run processed 3 topics (25 facts) with 6/6 experiments passing.
- Free quotas are small; `LLM_BUDGET` (default 8) and `MAX_TOPICS` (default 3) in `learn.yml` control usage.

---

## 2026-12-01: Solver fix: battery internal resistance sign (`core.js`)
**Problem:** the experiment lab found that an LED wired straight across a battery never overheated.

**Cause:** in `step()` the internal resistance line was `A[k][k] -= .01`, which makes the terminal voltage rise under load (`E + 0.01 × I`) instead of falling. Light loads hide it; with an LED directly on the battery there was no stable solution (Newton oscillated for 120 iterations per step and the final current stayed small).

**Changes** (PR #1; `assets/js/core.js`, `index.html`, `brain/src/experiments.js`)
- `A[k][k] -= .01` became `A[k][k] += .01`. Terminal voltage now drops slightly under load (9 V into 10 Ω gives about 8.991 V), the displayed short-circuit current is +900 A (was −900 A), and an LED on a battery converges and fails as expected. The built-in examples are practically unchanged.
- New experiment `battery-internal-resistance` detects the same bug directly.

**Verification:** the experiment lab passed 6/6 after the fix, with the LED-without-resistor experiment failing the components at 0.016 s of simulated time.

**Notes:** this changed simulator behaviour, not only the tooling.

---

## 2026-12-01: Knowledge tooling in `brain/` with a scheduled workflow
**Changes** (PR #1; new: `brain/**`, `.github/workflows/brain-ci.yml`, `.github/workflows/learn.yml`; changed: `.github/workflows/deploy.yml`)
- **`sim.js`:** loads `assets/js/core.js` unchanged into `node:vm` with a fake DOM, so the solver runs without a browser and without a copy of its code. The circuit loader mirrors `exm()`.
- **`experiments.js`:** experiments comparing solver output with theory (voltage divider, RC time constant, LED + resistor, BC547 saturated switch, LED without a resistor). Used as the CI smoke test and as the `experiments` section of the knowledge pack.
- **`llm.js`, `wiki.js`, `extract.js`, `store.js`, `learn.js`:** Wikipedia (official API) is the only source. Facts are extracted by a hosted text-processing API (Gemini, Groq as fallback) with a call budget, validated strictly (schema, length, no links or markup, instruction-pattern filter), and stored in `brain/data/facts.json` with status `unverified` / `cross-checked` / `reviewed`. `assets/knowledge/pack.json` is the data contract for the simulator and only changes when its content changes. `topics.json` holds 50 starting topics.
- **`brain-ci.yml`:** smoke test on pushes and PRs touching `brain/**` or `core.js`. **`learn.yml`:** daily at 03:17 UTC and on demand; smoke test, collect, commit to `main`, then trigger `deploy.yml` with `gh workflow run` (commits made with `GITHUB_TOKEN` do not trigger other workflows). Optional secrets: `GEMINI_API_KEY`, `GROQ_API_KEY`.
- **`deploy.yml`:** `brain/**` added to the upload exclusions.

**Notes**
- Not built yet: a pack loader in the simulator, user telemetry, sources other than Wikipedia.
- The pack is a growing fact base, not model training. Web facts stay `unverified` until cross-checked or marked `reviewed`; experiments only prove solver behaviour, not the truth of web facts.
- Wikipedia text is CC BY-SA 4.0; each fact stores a link to its source.

---

## 2026-11-29: v1.12.0, single Transistor component with real part codes
**Changes** (`core.js`, `editor.js`, `app.js`, `index.html`, `README.md`)
- One component kind `Q` ("Transistor") replaces the separate kinds from v1.11. The code is stored in `c.ct`; the `TR` table holds kind, package, leg order, hFE or Vth and k, maximum gate voltage and maximum power without heatsink.
- 13 codes: NPN 2N3904, BC547, BC337, PN2222A, TIP31C; PNP 2N3906, BC557, TIP32C; N-MOSFET 2N7000, BS170, IRLZ44N, IRF540N; P-MOSFET IRF9540N. The set deliberately contains pairs with different leg orders (2N3904 vs BC547, 2N7000 vs BS170).
- `term()` places the middle leg at (x, y) and maps leg letters to electrical pins through `SLOT` (control 0, C/D 1, E/S 2), so the solver, pin names and wires keep the same numbering. TO-92 and TO-220 drawings, body centre, label position, hit area and routing obstacles follow the package. Schematic symbols follow the leg order (`ucd`, `dcu`, `cud` patterns in `sch3()`).
- Per-code parameters: hFE 50 to 250, Vth and k derived from datasheet Rds(on), maximum gate voltage (16 V for IRLZ44N, 20 V otherwise), thermal limit from maximum power without heatsink (`thp()`: Pr = pm × 60/125, Tmax 150 °C).
- Inspector: grouped code selector (NPN, PNP, N-MOSFET, P-MOSFET) with a description, package, leg order and hFE or Vth; changing the code moves the legs, re-routes attached wires and restarts the simulation. Pick Parts has one "Transistor" entry.
- `migrate()` converts v1.11 saves (kinds `U`, `M`, `N`) to `Q` with an equivalent code; attached wires must be checked after loading.
- The NPN and MOSFET example circuits use BC547 (C-B-E) and BS170 (D-G-S).

**Notes**
- Parameters are typical values and the models stay simple: no Early effect, junction capacitance, Vceo/Vds limits, maximum collector current or MOSFET body diode. TO-220 power without heatsink is taken as 2 W.
- Changing the code on a wired circuit moves the legs and can silently miswire it; check pin names by pressing the pins.

---

## 2026-11-28: v1.11.1, TO-92 shapes for transistors and MOSFETs
**Changes** (`core.js`, `editor.js`, `app.js`, `index.html`, `README.md`)
- Pin geometry replaced: three parallel legs in a row like a real TO-92 package (24 px apart), middle leg = pin 0 at (x, y), upper leg = pin 1, lower leg = pin 2, body to the right. Pin numbering (0 = B/G, 1 = C/D, 2 = E/S) is unchanged, so the solver is untouched.
- Physical drawing (black body with a flat leg side and a half-round end, part code on the body); schematic symbol drawn on the right with right-angle connections, emitter arrow out for NPN and in for PNP, substrate arrow for MOSFET channel type.
- Labels above the body, `ctr()` for the body centre (explosion and smoke effects), 12-square routing obstacle `B3`, hit testing through `HIT3`.
- The transistor examples were repositioned for the new pin layout; electrical values are unchanged.

**Notes**
- v1.11 saves with transistors still load, but their pins moved, so attached wires need checking.

---

## 2026-11-27: v1.11.0, three-leg components: BJT and MOSFET
**Changes** (`core.js`, `editor.js`, `app.js`, `index.html`, `README.md`)
- Three-leg infrastructure: pin order 0 = Base/Gate, 1 = Collector/Drain, 2 = Emitter/Source; `build()` stores the third node in `e.e`; wire routing avoids the body; hit testing uses the body lines.
- **BJT (Ebers-Moll):** Is = 1e-14 A, Vt = 25.85 mV, reverse beta 2, linearised exponential above 40, Newton step limited to +0.1 V / −0.5 V. NPN and PNP share the same equations through the polarity factor.
- **MOSFET (level 1, square law):** channel-length modulation 0.02, continuous cutoff/linear/saturation regions, symmetric drain and source, 1 nS leakage for stability, no gate current, Newton step limited to 3 V.
- Thermal and failure model for transistors: BJT power Vce × Ic + Vbe × Ib; MOSFET power Vds × Id, with a gate voltage above the limit breaking down the gate insulator.
- Inspector extra line (Vce/Ic/Vbe/Ib or Vds/Id/Vgs), pin names, Pick Parts entries and two example circuits.

**Notes**
- Not modelled: Early effect, junction capacitance (no high-frequency response), MOSFET body diode, Darlington, JFET, op-amp. With constant hFE the saturation Vce is about 0.1 V or less, slightly below datasheet values.

---

## 2026-11-27: v1.10.2, reversed LED/diode no longer explodes
**Changes** (`core.js`, `index.html`, `README.md`)
- Removed the extra 0.5 W heating of a reversed LED above 5 V and the matching failure message. A reversed LED or diode is heated only by v × i, so it simply does not light.
- Still exploding: reversed electrolytic/tantalum capacitors, capacitors above working voltage, battery short circuits, LED without a resistor (excess forward current), overloaded resistors, inductors and diodes.

**Notes**
- There is no reverse breakdown model; a reversed LED at high voltage is not damaged.

---

## 2026-11-27: v1.10.1, battery short circuit now explodes
**Problem:** with the + and − terminals joined by a wire, the terminal voltage is 0 V, so heating computed from terminal voltage × current stayed at 0 W even though about 900 A flowed.

**Changes** (`core.js`, `index.html`, `README.md`)
- Battery and AC source heating now uses internal-resistance loss (1 Ω × I²), for the thermal model only (the solver keeps 10 mΩ). Rated power lowered from 5 W to 2 W (failure at 100 °C unchanged), so about 1.6 A or more eventually explodes the source; light loads are unaffected.
- The inspector's temperature line shows this effective power, which can differ from the DMM "Power (P)" card for batteries.

---

## 2026-11-26: v1.10.0, thermal model, explosions, temperature indicator
**Changes** (`core.js`, `app.js`, `style.css`, `index.html`, `README.md`)
- Every component (resistor, inductor, LED, diode, capacitor, battery, AC source) has a temperature `c.T`. Effective power is averaged over 50 simulation steps per frame; the temperature approaches `25 °C + P × 60 / Prated` with a 1.5 s time constant. Switches and GND are not modelled.
- Explosion at the limit temperature: flash, 36 sparks, smoke for about 6 s, charred cross, label "FAILED / exploded" and a cause message. A failed component becomes an open circuit; the netlist is rebuilt with `build(true)` without restarting the simulation.
- Inspector temperature bar (green to red), orange glow behind hot components from 55 °C, a status warning above 80% of the failure temperature, and a failed-component box.
- `build()` without arguments now also restores failed components and cools everything (restarts the simulation), so editing, undo/redo, load, Reset Simulation and choosing an example replace failed parts with new ones.

**Notes**
- Simplified physics: 10 mΩ battery resistance, no fuses, no temperature effect on values, ideal inductors explode when connected straight to a DC source. Temperature only changes while the simulation runs. Limits live in the `TH` and `CAPV` tables and `THAU` in `core.js`. Effects are capped at about 400 particles.

---

## 2026-11-25: `index.html` split into CSS and several JS files
**Changes** (`index.html`; new: `assets/css/style.css`, `assets/js/core.js`, `scope.js`, `editor.js`, `app.js`; `README.md`)
- The single 85 KB page became an HTML skeleton plus a stylesheet and four classic scripts loaded in order: `core.js`, `scope.js`, `editor.js`, `app.js`. Code was moved as-is without logic changes. The scripts share globals, so inline `onclick` handlers keep working.
- Reason: browsers can cache the files and the server only serves small static files. CSS/JS links carry `?v=...` for cache busting.
- `deploy.yml` needed no change (it already uploads everything except `.git*`, `.github/`, `README.md`, `LOG.md`).

**Notes**
- The script order is mandatory; `app.js` contains the boot code and must be last. To recover quickly from a bad deploy, restore `index.html` from commit `a7e6160`, which still contains all code in one file.

---

## 2026-11-25: Automatic deploy to InfinityFree
**Changes** (`.github/workflows/deploy.yml`, `README.md`)
- Every push to `main` (or a manual run) uploads the repository to `/htdocs/` over FTP with `SamKirkland/FTP-Deploy-Action@v4.3.5`. Excluded: `.git*`, `.github/`, `README.md`, `LOG.md`. Secrets `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` are set by the repository owner. A failed first upload is retried once after 20 s; concurrent runs are queued.
- The action keeps a tracking file `.ftp-deploy-sync-state.json` in `htdocs` so only changed files are uploaded.

**Notes**
- If the InfinityFree FTP refuses connections from GitHub's servers, the hostname or `server-dir` may need adjusting after reading the Actions log. Files added on the server outside the repository are not tracked.

---

## 2026-11-24: v1.9.0, capacitor polarity, pin names, simpler guide
**Changes** (`index.html`, `README.md`)
- Polarized capacitors (electrolytic, tantalum) are modelled as an ideal capacitor with an internal reverse-protection diode (anode pin 2, cathode pin 1, about 1 V at 10 mA). Installed correctly they behave normally; reversed, the voltage is clamped near −1 V, current flows and a status warning appears below −0.5 V. While the diode is clearly off (< 0.3 V) no extra solver iterations are used.
- Pin names appear when a pin is pressed (kept for 2.5 s after release; the target pin also shows its name while connecting). Red balloon for positive, blue for negative, grey for neutral; constant size when zooming.
- Quick Guide and Help were shortened.

**Verification:** the polarity model was tested separately in Node (correct polarity charges to 5.000 V; reversed clamps at −0.953 V with −4.05 mA from 5 V through 1 kΩ; non-polarized reaches −5.000 V).

**Notes**
- The reversed model is only a clamp: no working-voltage limit, ESR or leakage in this version (a working-voltage limit came with v1.10.0).

---

## 2026-11-24: v1.8.0, stable oscilloscope with trigger, Volt/div and Time/div
**Changes** (`index.html`, `README.md`)
- Samples are taken at the Time/div rate (600 points per screen, linear interpolation between steps) into a pre-trigger buffer. When the signal crosses the trigger level on the selected edge, one 600-point frame is captured with the trigger point at the screen centre; the frame is only replaced on a new trigger, so repeating signals look stationary. Sub-sample correction puts the crossing exactly at the centre.
- Volt/div 10 mV to 50 V, Time/div 100 µs to 500 ms, 10 x 8 graticule. Trigger modes Auto / Normal / Single, rising/falling edge, level slider, Y position, Run/Stop, Autoset. Header states AUTO, TRIG'D, WAIT, STOP, PAUSE, STANDBY; readout of Vpp, Max, Min and frequency with off-screen and time/div warnings.

**Verification:** the acquisition logic was tested in Node with synthetic signals (50 Hz sine triggers stably and measures 50 Hz; 9 V DC is flat in Auto; Single stops after one frame).

**Notes**
- The rectifier example never crosses the default 0 V level, so Auto draws untriggered frames until Autoset moves the level.
- Trigger resolution is limited by the simulation step; there is no roll mode, AC/DC coupling, horizontal position or cursors.

---

## 2026-11-23: v1.7.0, capacitor types with manual value
**Changes** (`index.html`, `README.md`)
- Capacitors have a type (electrolytic, ceramic, tantalum, film/mylar) stored in `ct`, so it survives undo/redo, save/load and the examples. Old saves without a type are treated as electrolytic.
- The capacitance is typed manually (default 10 µF); the preset selector was removed for capacitors.
- Picture and schematic drawings per type; polarized types use the polarized symbol. Labels show the type.

**Notes**
- Pin 1 = (+) for capacitors, unlike the battery whose (+) is on pin 2.

---

## 2026-11-22: v1.6.0, bendable wires and movable wire ends
**Changes** (`index.html`)
- Wires are stored as polylines (`pts`); segments are derived from them. A selected wire shows handles: both ends, bend points and a midpoint on every straight segment.
- Dragging a midpoint inserts a bend point; a bend point that becomes straight is merged again (`tidy`). Dragging a wire end to another pin shows a route preview and re-routes automatically; releasing on empty space or the same pin changes nothing; both ends on the same pin are rejected.
- Moving or rotating a component re-routes its wires (manual bends are reset). Saves store `pts`; v1.5 saves are re-routed on load and v1.4 saves are converted to wires with free ends.

**Verification:** `node --check` passed; a headless pointer-event simulation covered selecting, bending, straightening, moving an end, moving components, undo/redo, loading old saves and simulation (LED 1.84 V / 21.7 mA).

**Notes**
- Manual bends are not checked against other components; a wire bent over another pin connects to it electrically. T-junction wires can detach if the parent wire is re-routed.

---

## 2026-11-22: v1.5.0, wires by dragging from a pin, automatic routing
**Changes** (`index.html`)
- The Wire tool was removed: wires are created by pressing and dragging from a pin to another pin (or a point on another wire for a T junction) in Select mode. Releasing on empty space cancels.
- Automatic orthogonal routing (Dijkstra on the grid) avoids component bodies, other components' legs and other wires' endpoints, and avoids crossings where possible.
- Wires are stored as links (pin A to pin B) and re-routed when components move or rotate. Selecting a wire highlights its whole route; the inspector shows "From ... To ...". Undo/redo and save/load include links and component ids; old saves still load.
- Removed: `findPinAt`, `addOrthogonalWire`, `simplifyWires`, `dragCorner`, `reconnectingWire` and the tap-tap mode. Esc also cancels component placement.

**Verification:** `node --check` passed; a headless run of the three examples gave sensible values (LED 1.84 V / 21.7 mA; RC to 8.84 V after 0.4 s) and covered routing around bodies, moving, rotating, deleting, undo/redo and old saves.

---

## 2026-11-22: v1.4.0, strict pin-to-pin wiring with live preview
**Changes** (`index.html`)
- Wires can only start and end on component pins or valid wire junctions; tap-to-tap and drag-and-drop wiring; live orthogonal route preview with a green snap ring; wire endpoints can be moved to another pin and snap back if not released on a valid pin; pins are highlighted while the wire tool is active.

---

## 2026-11-22: v1.3.2, wire detaching fix
**Changes** (`index.html`)
- Wire ends attached to component terminals are locked and cannot be pulled into empty space by accident; corner points shared between wires move together so wires never separate.

---

## 2026-11-22: v1.3.1, collinear wire merging
**Changes** (`index.html`)
- Straight wire segments that join without a branch are merged into one segment, so a straight line has exactly one midpoint handle; a bent wire that is straightened again merges back into one.

---

## 2026-11-22: v1.3.0, redo, wire re-routing, selection-based delete, merged parts
**Changes** (`index.html`)
- Redo button and Ctrl+Y / Ctrl+Shift+Z; placing a component switches back to Select; wires can be selected (three handles, dragging the midpoint bends the wire); Delete/Backspace remove the selected component or wire.
- LED colours and diode types are merged into one "LED" and one "Diode" entry; the colour or type is chosen in the inspector.

---

## 2026-11-22: v1.2.0, modern workbench UI, oscilloscope, pill labels
**Changes** (`index.html`)
- New header (brand and version badge, run/pause with status indicator, digital clock, time-step selector, theme and help buttons), left tool dock, pill-shaped value labels on the canvas, engineering-mat grid, CRT-style oscilloscope with graticule and glowing trace, digital-multimeter style inspector, Pick Parts modal with search and category chips, keyboard shortcuts (V, W, R, Delete/Backspace, Space, Ctrl+Z, Esc).
- The simulation engine (MNA, backward Euler, Newton-Raphson) was kept unchanged.

---

## 2026-11-22: v1.1.0, Pick Parts, picture view, GitHub Pages guide
**Changes** (`index.html`, `README.md`)
- Pick Parts sheet with search and categories (Power, Passive, Semiconductor, Control); LED and diode variants appear per colour or code. Left palette reduced to tools, Pick Parts, the four most recent parts and actions.
- Picture / Schematic view (picture is the default): resistor colour bands computed from the value, glowing LED dome, diode with cathode band, battery, capacitor, inductor, AC source, lever switch. GND stays a schematic symbol.
- README gained the new features and the GitHub Pages steps (Pages must be enabled manually in Settings).

**Notes**
- Picture mode uses canvas `roundRect` (Chrome 99+, Safari 16+, Firefox 112+). Drawing is on canvas, not SVG; there is no breadboard mode.

---

## 2026-11-22: v1.0.0, product look
**Changes** (`index.html`, `README.md`)
- Rewritten interface: branded header, component palette with icons and groups, property panel, canvas with status chip; the palette becomes a horizontal strip on phones. Property panel with value selector/typing, rotate and delete buttons, live voltage/current/power; zoom (buttons, wheel) and pan; sharp canvas on retina displays; light/dark theme; example circuits menu (LED + resistor, RC charging, half-wave rectifier); coloured symbols per kind and selection highlight; warning chips.
- The simulation engine was unchanged. Backspace now also deletes the selected component.

**Notes**
- Not built yet at that time: transistors, two-finger pinch zoom, image/file export, multiple save slots, PWA install.

---

## 2026-11-21: v0.3.1, diode chosen by part code
**Changes** (`index.html`)
- The diode selector lists part codes: 1N4148 (Vf 0.72 V), 1N4007 (0.68 V), 1N5819 Schottky (0.3 V), BAT54 Schottky (0.4 V); Vf is an estimate at about 10 mA. The canvas label shows the code or LED colour.

**Notes**
- The diode model is simple (Shockley, one calibration point); no Zener breakdown or per-type current limit.

---

## 2026-11-21: v0.3.0, drag bug fix, undo, save/load, diode
**Changes** (`index.html`)
- Fixed: dragging a component whose terminal touched a wire used to split that wire permanently. Wires are never changed automatically now; T junctions are computed virtually when the netlist is built (`onSeg`, replacing `splitAt`).
- Added undo (button or Ctrl/Cmd+Z, 50 steps), save/load through browser `localStorage` (one slot), and a plain diode (same Shockley model as the LED, no light).

---

## 2026-11-21: v0.2.0, dragging, T junctions, AC source
**Changes** (`index.html`)
- Drag components, T-junction wires with green junction dots, sine AC source (1 Hz to 1 kHz), mini oscilloscope.

**Notes**
- Wires that cross without an end at the crossing point are intentionally not connected.

---

## 2026-11-21: Initial upload
**Changes**
- Created the public `GetSimulated` repository with `index.html`, `README.md` and `LOG.md`.

---

## 2026-11-21: v0.1.0, first prototype
**Changes**
- Single-file simulator without dependencies. Solver: Modified Nodal Analysis, Gaussian elimination, transient simulation (backward Euler). Components: battery, resistor, capacitor, inductor, LED (Shockley + Newton-Raphson), switch, GND. Values through presets or free typing (SI suffixes). Grid editor, wires, rotate, delete, mini oscilloscope. Example circuit: 9 V battery, 330 Ω resistor, red LED.

---

## Known limitations (current)
- Transistor leg orders and parameters in the catalog were entered from memory and are not verified against datasheets, including the gain ranges and groups. Thermal limits are rough estimates for teaching. Parts added by the proposal job stay `proposed` until their review box is ticked in the pull request.
- No reverse breakdown for LEDs and diodes, no Early effect, no junction capacitance, no MOSFET body diode, no Vceo/Vds ratings.
- Wire bends are not checked against other components; changing a transistor code on a wired circuit can silently miswire it.
- The generator's BJT and MOSFET patterns are fixed to BC547 and BS170; parameters outside the tested examples are protected only by guard rails.
- The knowledge pack is not loaded by the simulator; Wikipedia is the only fact source. The catalog covers only kinds the solver knows (bipolar and MOSFET transistors, diodes, LEDs, capacitors) and TO-92 / TO-220 packages.
