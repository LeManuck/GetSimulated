# Part catalog

Every component the simulator knows lives here as plain JSON: **one file per component**. The files are the source; `assets/js/parts.js` is generated from them (you never edit that file). To add a part you copy a template, fill in the values from the datasheet and commit. Everything else happens automatically.

```
library/parts/
  kinds/        what a kind of part is: package, pins, type, status flags, and its default model (bjt, mosfet, diode, led, capacitor)
  models/       how a kind behaves in the solver: the values a part provides for that behaviour and the constants fixed inside the solver
  packages/     physical packages, the power range allowed for them and their picture (TO92, TO220)
  templates/    copy-ready, commented example per kind (also validated, so they cannot go stale)
  components/   the actual parts, one file each: BC547.json, 1N4148.json, led-red.json, cap-elco.json
```

## Kind and model: two separate things
Like a SPICE library, a part has a **kind** (what it physically is) and a **model** (how it is calculated):

| | Defines | Example |
|---|---|---|
| `kinds/bjt.json` | the physical part: `type`, `package`, `pins`, `pmax`, `note`, status flags | a BC547 is an NPN in a TO-92 with the legs C-B-E |
| `models/bjt-ebers-moll.json` | the behaviour and the values it needs | the Ebers-Moll model needs `hfe` (and optionally `hfeRange`, `hfeGroups`) |

A component file picks a model with `"model"`; left out it uses the default model of its kind. Each model file lists the values it needs, what they mean, and the constants that are fixed inside the solver (`fixed`) and therefore not editable per part. The template of each kind shows exactly those values with a comment on every line.

| Kind | Models today | Where the behaviour is implemented |
|---|---|---|
| `bjt` | `bjt-ebers-moll` (default) | `assets/js/core.js`: `bjtEval()` and `step()` |
| `mosfet` | `mosfet-level1` (default) | `core.js`: `fetEval()` and `step()` |
| `diode` | `diode-shockley` (default) | `core.js`: the diode branch of `step()` |
| `led` | `led-shockley` (default) | `core.js` (same equation) and `app.js` (glow colour) |
| `capacitor` | `capacitor-ideal` (default) | `core.js`: the capacitor branch of `step()` |

Every kind has one model for now. A second model for a kind (for example a simplified switch-like transistor) is a new file in `models/` **plus** the matching code in `core.js`; the catalog already accepts a `"model"` in the component files and writes it into `parts.js` when it differs from the default, so the solver can switch on it.

## Add or change a component

**Without installing anything (GitHub web editor, works on a phone):**
1. Open `library/parts/templates/` and the template of the kind you need (for example `bjt.template.json`). Copy its content.
2. Create a new file in `library/parts/components/` named after the part code, for example `BC639.json` (**Add file → Create new file**). Paste the content.
3. Delete the line with `_id`, adjust the values from the datasheet and keep or delete the `//` comments (both are fine).
4. Commit. The workflow **Build part catalog** validates the file, regenerates `assets/js/parts.js`, runs the checks and (on `main`) redeploys the site. If the file is wrong, that run fails and lists what to fix (open **Actions → Build part catalog**).

To change an existing part, edit its file the same way. Files may contain `//` comments; the automatic review marking rewrites a proposed part's file without comments.

**Locally:** `cd library && node src/catalog/build.js` validates everything and rewrites `assets/js/parts.js`; `node src/parts/check.js` also runs every transistor through the solver.

Parts can also be imported in the browser and sent to the catalog from the site (Parts library); see [`IMPORT.md`](IMPORT.md).

## Rules shared by all files
- The file name is the id: `BC547.json` has the id `BC547`. Ids of LEDs start with `led-` and of capacitor types with `cap-`.
- `kind` selects the template and the rules. Fields that the kind and its model do not list are rejected (typos are caught), except keys that start with `_`.
- `order` (optional number) sets the position in lists. The first diode, LED colour and capacitor type are the defaults, so give those `order: 1`. Parts without it come last, sorted by id.
- `note` is a one-line English description; add an Indonesian translation to `assets/js/lang-id.js` if you want one (without it the English text is shown).
- `reviewed: true` means the values were checked against the datasheet. `proposed: true` marks parts added automatically that nobody checked yet. Parts with neither flag were entered by hand and are not checked either.

## Values per kind
The authoritative list, with ranges and explanations, is in the `fields` of `kinds/*.json` and `models/*.json`; the templates show the same in context.

| Kind | From the kind | From the model |
|---|---|---|
| `bjt` | `type` (npn, pnp), `package`, `pins` (B, C, E), `pmax`, `note`; optional `drawing` | `hfe`; optional `hfeRange`, `hfeGroups` |
| `mosfet` | `type` (nmos, pmos), `package`, `pins` (G, D, S), `pmax`, `note`; optional `drawing` | `vth`, `k`, `vgmax` |
| `diode` | (none) | `vf` |
| `led` | `name` | `vf` |
| `capacitor` | `name`, `short` | `polarized`, `vmax` |

## Pictures
The Picture view of a transistor is drawn from a list of drawing steps (`legs`, `box`, `circle`, `text`). The default picture is the `drawing` in the package file (`packages/TO92.json`, `TO220.json`); a part can replace it with its own `drawing` field. The steps and their limits are described in [`IMPORT.md`](IMPORT.md#a-picture-of-your-own-optional) and checked by `assets/js/partcheck.js`; `assets/js/pictures.js` draws them.

## What is not data yet
- **A new kind of component** (JFET, IC regulator, op-amp) needs a kind file, at least one model file *and* solver and drawing code, because a model defines behaviour, not only numbers.
- **A new package** needs a file in `packages/` *and* a place for it in the simulator (where the label sits and how far wires keep away, in `core.js` and `app.js`). Until then only `TO92` and `TO220` are accepted; their pictures are data.
- **Pictures of LEDs, diodes and capacitors** are still drawn by code from the colour or type, and the schematic symbols follow the pin order.
- Resistors, inductors, batteries, AC sources and switches are not in the catalog yet; their presets are still in `core.js`.

The weekly proposal job (see `library/README.md`) writes into this same format, so proposals and hand-made parts are indistinguishable once reviewed.
