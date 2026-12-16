# CHANGE LOG

> **REQUIRED:** every time the repository is reviewed OR changed (code, documents, configuration),
> add a new entry at the **very top** of this log, directly below this rule, newest first.
> Format: date, what was done, files touched, notes and issues.
>
> **Versions:** the version lives in `assets/js/version.js` (`APP_VERSION`, shown as the badge in the header) and follows
> semantic versioning: **minor** (1.x.0) for a feature users can see, **patch** (1.x.y) for a fix, **major** (x.0.0) for a
> change that breaks saved circuits or parts. Every release that changes what users see bumps `APP_VERSION` **and** has its
> entry here, with the version in the heading (`## DATE: vX.Y.Z, title`) and a new row in the releases table below.
> Changes without a visible effect (documents, tooling, workflows) and data-only changes (parts added or marked as
> reviewed, knowledge refresh) have no version.
>
> **Cache:** the live site (InfinityFree) and visitors' browsers cache the scripts. When a file in `assets/` changes, raise its
> `?v=` in `index.html` in the same change; otherwise returning visitors keep the old file.
>
> Entries for parts marked as reviewed are written automatically by `.github/workflows/part-reviewed.yml`.
> Entries before 2026-12-01 are in [LOG-ARCHIVE.md](LOG-ARCHIVE.md).

### Releases

| Version | Date | What changed for users |
|---|---|---|
| 1.15.0 | 2026-12-16 | **Send to catalog**: a part from the Parts library can be submitted to the public catalog through a GitHub issue; valid parts are added automatically as proposed |
| 1.14.0 | 2026-12-13 | **Parts library**: import your own components from `.gspart` files (or paste), get a commented blank file or a copy of a catalog part, use them like catalog parts |
| 1.13.0 | 2026-12-06 | Header badge shows the real version; covers everything since 1.12.0: English source and localisation, circuit generator, hFE gain choices, part catalog and behaviour models |

---

## 2026-12-16: Cache-busting fix for v1.15.0, live site address in the READMEs
**Changes** (pushed to `main`; `index.html`, `README.md`, `README.id.md`, `LOG.md`)
- **Cache-busting.** The v1.15.0 release changed `assets/js/version.js` and `assets/js/userparts.js` but left their `?v=20261213` in `index.html`. The live site is served from InfinityFree and browsers cache scripts, so returning visitors could have kept the v1.14.0 files: badge `v1.14.0` and no *Send to catalog* button. Both links are now `?v=20261216`. The rule "raise `?v=` when a file in `assets/` changes" is now also in the header of this log and in the load-order comment in `index.html`.
- **Live address.** The READMEs said the live copy is on GitHub Pages. The live site is <https://getsimulated.page.gd>, uploaded by `deploy.yml` to InfinityFree over FTP. Both READMEs now name it in the overview and in quick start, and the hosting section lists InfinityFree first and GitHub Pages as an optional alternative (with the note that the FTP upload sometimes fails and can be started again with *Run workflow*).
- **READMEs brought up to date** with v1.13.0 to v1.15.0: a *Parts library* row in the features table; `version.js`, `partcheck.js` and `userparts.js` in the repository layout and the load order; the *Without touching the repository* paragraph under *Adding a part*; roadmap item for importing parts ticked, and a new item for pictures per part and packages as data. `README.id.md` mirrors every change.

**Notes**
- The live site could not be opened by an automated check (it answers automated requests with bot protection), so the result of the deploy has to be looked at in a browser: badge `v1.15.0` and the *Send to catalog* button in the Parts library.
- The v1.15.0 workflow `part-submissions.yml` has still not run end to end.

---

## 2026-12-16: Log format: version rule and releases table
**Changes** (`LOG.md`)
- The rule at the top now says how versions work: when to bump `APP_VERSION` (minor, patch, major), that the version goes in the entry heading, and that data-only and tooling changes carry no version.
- New **Releases** table with one row per version, newest first. It starts at 1.13.0; earlier versions are not listed (the badge was stuck at v1.12 before that).
- Added the missing entries for v1.14.0 and v1.15.0 below.

**Notes**
- Nothing checks automatically that a feature bumps the version or that the log names it. A CI step that compares `APP_VERSION` with the newest versioned log entry could enforce the second half.

---

## 2026-12-16: v1.15.0, send parts to the public catalog (PR #11)
**Changes** (new: `.github/ISSUE_TEMPLATE/part-request.yml`, `.github/workflows/part-submissions.yml`, `library/src/parts/submit.js`; changed: `assets/js/userparts.js`, `assets/js/version.js`, `library/parts/IMPORT.md`)
- **Send to catalog.** Each part in *My parts* has a button that opens the GitHub issue form *Submit a part* with the part file already filled in (a GitHub account is needed).
- **Automatic handling.** `part-submissions.yml` runs when such an issue is opened or edited (title starts with `[Part]`). `submit.js` reads the issue text only as data (through an environment variable, never run), validates it with the same rules as the simulator (`partcheck.js`) and writes the component with `proposed: true` and a `_source` (issue number and author). The workflow then rebuilds the catalog, runs `build.js --check` and the solver checks (`check.js`), commits to `main`, starts the deploy and closes the issue with a comment. A problem is posted as a comment and the issue stays open; editing the issue checks it again.
- **Safety limits.** At most 5 parts per issue and 10 submitted parts per day for the whole repository (`library/data/submissions.json`). `reviewed` and `proposed` set by the sender are dropped; a code already in the catalog is refused. Text from the submission is quoted in a code block in comments, so it cannot become a link or a mention.
- **Docs:** `library/parts/IMPORT.md` describes the flow and the limits.

**Notes**
- Needs the repository setting Actions > General > Workflow permissions > Read and write permissions. The label `part-request` is optional; the workflow filters on the title.
- Not yet exercised end to end: the workflow can only run once it is on `main`. CI at merge time covered syntax and the catalog, not `submit.js` or the workflow.
- Submitted parts are published without a person looking at them, so they are marked `proposed` (not checked against a datasheet) until a maintainer marks them `reviewed`.
- Adding a part this way is a data change and does not bump the version.
- The `?v=` of `version.js` and `userparts.js` was not raised in this release; fixed in the entry above.

---

## 2026-12-13: v1.14.0, Parts library: import `.gspart` files (PR #10)
**Changes** (new: `assets/js/partcheck.js`, `assets/js/userparts.js`, `library/parts/IMPORT.md`; changed: `library/src/catalog/catalog.js`, `library/src/catalog/build.js`, `assets/js/parts.js` (generated), `index.html`, `assets/js/version.js`)
- **Parts library dialog.** A header button opens a dialog to import a part file (choose a file or paste text), check it and add it. The part is stored in this browser (`localStorage`) and used like a catalog part after a reload. The dialog also gives a commented blank file per kind (built from the kind definition, so it is always current) and an editable copy of any catalog part, and lists the imported parts with a remove button.
- **File format `.gspart`:** the same JSON as a file in `library/parts/components/`, with the part code in `"_id"` and `//` comments allowed; a file may hold several parts.
- **One set of rules.** The validation moved out of `catalog.js` into `assets/js/partcheck.js`, which the build scripts and the browser both use, so both accept exactly the same files. `catalog.js` imports it and keeps its exports. `partEntry()` builds the `PARTDB` entry of a component; `build.js` now fails when it disagrees with the generated `parts.js` for any catalog component.
- **`parts.js`** also carries `PARTSCHEMA` (kinds, models, packages and the catalog components as data), generated by `catalog.js`.
- **Rules for imported parts:** the catalog wins (a code that exists in the catalog is refused, and skipped if the catalog gets it later); `reviewed` and `proposed` are dropped, so nothing imported counts as checked against a datasheet; only validated fields reach `PARTDB`. Typing in the dialog does not trigger the editor shortcuts. Indonesian texts are registered from `userparts.js` into `I18N.id`.
- **Load order in `index.html`:** `parts.js`, `partcheck.js`, `userparts.js`, then `core.js`, because `core.js` builds its tables from `PARTDB` when it loads.

**Verification**
- CI passed on the pull request, including the new `build.js` check; the catalog-build workflow regenerated `parts.js` without trouble. The dialog was tried in the browser by the maintainer after the deploy; no problems were reported.

**Notes**
- Imported parts are private to one browser. The page has to be reloaded after adding or removing a part, because the lookup tables are built at load; save the circuit first.
- A part still uses the drawing of its package (`TO92`, `TO220`). Pictures per part, packages as data, new kinds of component and SPICE models are not done.

---

## 2026-12-06: v1.13.0, behaviour models, commented templates, version badge
**Changes** (branch `feature/part-catalog`; new: `library/parts/models/*.json`, `assets/js/version.js`, `LOG-ARCHIVE.md`; changed: `library/parts/kinds/*.json`, `library/parts/templates/*.json`, `library/parts/README.md`, `library/src/catalog/catalog.js`, `library/src/parts/schema.js`, `index.html`, `LOG.md`)
- **Models are now separate from kinds.** A kind (`kinds/`) defines the physical part (type, package, pins, power, note, status flags); a model (`models/`) defines the behaviour: the values it needs and the constants fixed inside the solver. Five models, one per kind: `bjt-ebers-moll`, `mosfet-level1`, `diode-shockley`, `led-shockley`, `capacitor-ideal`. A component file can choose a model with `"model"` (left out = default of its kind); `parts.js` only carries a `model` when it differs from the default, so the generated file is unchanged today. Each model file names where it is implemented in `core.js`.
- **Commented templates.** The five templates now explain every value with a `//` comment, show which model they use and which values belong to it. Catalog files may contain `//` comments (a small JSON-with-comments parser strips them); a part file copied from a template can keep them. The automatic review marking rewrites a proposed part's file without comments.
- **Version badge.** The header badge was a hard-coded `v1.12` in `index.html`. It now comes from `assets/js/version.js` (`APP_VERSION`), set to 1.13.0, which covers everything since 1.12.0: English source and localisation, the circuit generator, the hFE gain choices and the part catalog. Bump `APP_VERSION` for every user-visible release and name the version in the log entry.
- **Log split.** Entries before 2026-12-01 moved to `LOG-ARCHIVE.md` so that this file stays short.

**Notes**
- Choosing a model only matters once a kind has more than one; every kind has exactly one today. A second model needs a model file and the matching code in `core.js`.
- Resistors, inductors, batteries, AC sources and switches are not in the catalog yet.

---

## 2026-12-06: Part catalog: one JSON file per component
**Changes** (branch `feature/part-catalog`; new: `library/parts/**`, `library/src/catalog/catalog.js`, `library/src/catalog/build.js`, `.github/workflows/catalog-build.yml`; changed: `assets/js/parts.js`, `library/src/parts/schema.js`, `propose.js`, `mark-reviewed.js`, `.github/workflows/ci.yml`, `part-proposals.yml`, `part-reviewed.yml`, `library/README.md`, `README.md`, `README.id.md`)
- **Catalog:** every component is now a JSON file in `library/parts/components/` (14 transistors, 4 diodes, 4 LED colours, 4 capacitor types, moved from `parts.js` with the same values and the same order). `kinds/` define the fields, ranges and where each kind ends up (`bjt`, `mosfet`, `diode`, `led`, `capacitor`), `packages/` list the physical packages (`TO92`, `TO220`) with the power range allowed for them, and `templates/` hold one copy-ready example per kind. Templates are validated too, so they cannot go stale.
- **`assets/js/parts.js` is now generated** from the catalog by `library/src/catalog/build.js` (header says so). The simulator itself did not change: `core.js` still reads `PARTDB`, and the output has the same shape and order as before.
- **Validation:** `catalog.js` checks every file against its kind (required fields, unknown fields, enums, number ranges, pin letters, gain ranges and groups, text rules, id = file name). `schema.js` no longer holds its own copy of the rules; it derives them from the kind and model files.
- **Automation:** `catalog-build.yml` runs on every push that touches `library/parts/`: it validates the catalog, regenerates `parts.js`, commits it to the same branch, starts CI and, on `main`, redeploys. So adding or changing a part means editing one JSON file, even in the GitHub web editor on a phone. `ci.yml` validates the catalog instead of comparing generated output.
- **Proposals and review marking:** `propose.js` writes `library/parts/components/<CODE>.json` (with `"proposed": true`) and regenerates `parts.js`; the `proposed-parts` markers in `parts.js` are gone. `mark-reviewed.js` edits the component file (`proposed` becomes `reviewed: true`) and regenerates `parts.js`. Both workflows commit `library/parts/components`.
- **Docs:** `library/parts/README.md` (how to add or change a part, field tables per kind, what is not data yet), updated `library/README.md`, `README.md` and `README.id.md`.

**Notes**
- Not yet verified in CI at the time of writing: the generated `parts.js` was written by hand to match the generator output exactly; `catalog-build.yml` regenerates it on the first push to `main` if it differs.
- A new kind of component (JFET, IC regulator, op-amp) or a new package still needs solver and drawing code; the catalog only covers kinds the solver already knows.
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

## Known limitations (current)
- Transistor leg orders and parameters in the catalog were entered from memory and are not verified against datasheets, including the gain ranges and groups. Thermal limits are rough estimates for teaching. Parts added by the proposal job or submitted through the Parts library stay `proposed` until a maintainer checks them against a datasheet and marks them `reviewed`.
- No reverse breakdown for LEDs and diodes, no Early effect, no junction capacitance, no MOSFET body diode, no Vceo/Vds ratings.
- Wire bends are not checked against other components; changing a transistor code on a wired circuit can silently miswire it.
- The generator's BJT and MOSFET patterns are fixed to BC547 and BS170; parameters outside the tested examples are protected only by guard rails.
- The knowledge pack is not loaded by the simulator; Wikipedia is the only fact source. The catalog covers only kinds the solver knows (bipolar and MOSFET transistors, diodes, LEDs, capacitors) and TO-92 / TO-220 packages. Parts can be imported in the browser and submitted to the catalog, but a part still uses the drawing of its package.
- Imported parts live in one browser only and need a page reload; submitted parts are published automatically without a person looking at them (see the v1.15.0 entry for the limits).
