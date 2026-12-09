# Part catalog

Every component the simulator knows lives here as plain JSON: **one file per component**. The files are the source; `assets/js/parts.js` is generated from them (you never edit that file). To add a part you copy a template, fill in the values from the datasheet and commit. Everything else happens automatically.

```
library/parts/
  kinds/        what a kind of component is: fields, ranges, where it ends up (bjt, mosfet, diode, led, capacitor)
  packages/     physical packages and the power range allowed for them (TO92, TO220)
  templates/    copy-ready example per kind (also validated, so they cannot go stale)
  components/   the actual parts, one file each: BC547.json, 1N4148.json, led-red.json, cap-elco.json
```

## Add or change a component

**Without installing anything (GitHub web editor, works on a phone):**
1. Open `library/parts/templates/` and the template of the kind you need (for example `bjt.template.json`). Copy its content.
2. Create a new file in `library/parts/components/` named after the part code, for example `BC639.json` (**Add file → Create new file**). Paste the content.
3. Delete the lines that start with an underscore (`_id`, `_help`) and fill in the values from the datasheet.
4. Commit. The workflow **Build part catalog** validates the file, regenerates `assets/js/parts.js`, runs the checks and (on `main`) redeploys the site. If the file is wrong, that run fails and lists what to fix (open **Actions → Build part catalog**).

To change an existing part, edit its file the same way.

**Locally:** `cd library && node src/catalog/build.js` validates everything and rewrites `assets/js/parts.js`; `node src/parts/check.js` also runs every transistor through the solver.

## Rules shared by all files
- The file name is the id: `BC547.json` has the id `BC547`. Ids of LEDs start with `led-` and of capacitor types with `cap-`.
- `kind` selects the template and the rules. Fields that are not listed for the kind are rejected (typos are caught), except keys that start with `_`.
- `order` (optional number) sets the position in lists. The first diode, LED colour and capacitor type are the defaults, so give those `order: 1`. Parts without it come last, sorted by id.
- `note` is a one-line English description; add an Indonesian translation to `assets/js/lang-id.js` if you want one (without it the English text is shown).
- `reviewed: true` means the values were checked against the datasheet. `proposed: true` marks parts added automatically that nobody checked yet. Parts with neither flag were entered by hand and are not checked either.

## Fields per kind

### `bjt`: bipolar transistor (`templates/bjt.template.json`)
| Field | Required | Meaning |
|---|---|---|
| `type` | yes | `npn` or `pnp` |
| `package` | yes | a file name in `packages/` (`TO92`, `TO220`) |
| `pins` | yes | leg order top to bottom as drawn: three letters `B`, `C`, `E` in some order. Equals left to right seen from the flat side (TO-92) or the front (TO-220) |
| `hfe` | yes | typical DC current gain (20 to 1000); used by default |
| `hfeRange` | no | `[min, max]` gain from the datasheet; `hfe` must lie inside it |
| `hfeGroups` | no | gain groups, for example `{ "A": [110, 220], "B": [200, 450] }` (at most 6); the inspector offers each group |
| `pmax` | yes | watts without a heatsink; the allowed range depends on the package |
| `note` | yes | one-line description |

### `mosfet`: MOSFET (`templates/mosfet.template.json`)
| Field | Required | Meaning |
|---|---|---|
| `type` | yes | `nmos` or `pmos` |
| `package`, `pins`, `pmax`, `note` | yes | as for `bjt`; `pins` uses the letters `G`, `D`, `S` |
| `vth` | yes | gate threshold in volts, positive (0.5 to 6) |
| `k` | yes | square-law constant in A/V² (0.001 to 50): `k = 1 / (2 × Rds(on) × (Vgs − Vth))` from the datasheet on-resistance |
| `vgmax` | yes | maximum gate-source voltage in volts (8 to 30) |

### `diode` (`templates/diode.template.json`)
`vf` (required): typical forward voltage in volts at about 10 mA (0.1 to 1.5).

### `led` (`templates/led.template.json`)
`name` (required): English colour name. `vf` (required): forward voltage in volts (1 to 4.5).

### `capacitor` (`templates/capacitor.template.json`)
`name` and `short` (required): full and short English name. `polarized` (required): `true` or `false`. `vmax` (required): working voltage in volts.

## What is not data yet
- **A new kind of component** (JFET, IC regulator, op-amp) needs a kind file *and* solver and drawing code, because a kind defines behaviour, not only numbers. Kind files describe the fields; the physics is in `assets/js/core.js` and the drawing in `assets/js/app.js`.
- **A new package** needs a file in `packages/` *and* a drawing in `app.js`. Until then only `TO92` and `TO220` are accepted.
- The part pictures are drawn by code from the package, so two parts with the same package look the same except for the printed code.

The weekly proposal job (see `library/README.md`) writes into this same format, so proposals and hand-made parts are indistinguishable once reviewed.
