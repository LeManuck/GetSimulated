# Part files (.gspart) and the Parts library

A `.gspart` file is one component as JSON, the same format as a file in `library/parts/components/`, with two differences: the part code is written inside the file as `"_id"`, and `//` comments are allowed. A file may also hold an array of such objects (up to 20 in the browser, 5 per submission).

```
// GetSimulated part file (.gspart): JSON with // comments.
{
  "_id": "BC639",            // Part code
  "kind": "bjt",
  "type": "npn",
  "package": "TO92",
  "pins": "ECB",
  "hfe": 100,
  "pmax": 0.8,
  "note": "NPN medium power transistor"
}
```

The values above only show the shape; the allowed ranges come from `library/parts/kinds/` and `packages/`, and the validator tells you which field is wrong.

## Use a part in the browser (no account, no waiting)

1. Open the **Parts library** button in the header (download icon).
2. Press **Download** next to *Blank file for* a kind, or *Copy of* an existing part. Both give a commented file: every value has a one-line explanation.
3. Edit the values and the `_id`, then choose the file (or paste its content) and press **Check and add**. Problems are listed with the field name.
4. Reload the page. The part now appears in Pick Parts and in the inspector like any catalog part.

Imported parts are stored in this browser only (`localStorage`). They are validated with the same rules as the catalog (`assets/js/partcheck.js`), `reviewed` and `proposed` are dropped (nothing imported counts as checked against a datasheet), and a code that exists in the catalog is refused: the catalog always wins.

## Share a part with everyone (needs a GitHub account)

In *My parts* press **Send to catalog**. It opens the GitHub issue form *Submit a part* with the file filled in; press **Submit new issue**. Then everything is automatic (`.github/workflows/part-submissions.yml`, `library/src/parts/submit.js`):

1. The file is validated with the catalog rules. Problems are posted as a comment and the issue stays open; edit the issue to check again.
2. If it is valid, the catalog is rebuilt and the solver checks (`node src/parts/check.js`) run for every part.
3. If everything passes, the part is committed to `main` as **proposed** (`_source` records the issue and the author), the site is deployed, and the issue is closed with a comment.

Limits: 5 parts per issue and 10 submitted parts per day for the whole repository (`library/data/submissions.json`). Submitted parts stay `proposed` until a maintainer checks them against a datasheet and marks them `reviewed`.

## A picture of your own (optional)

In the Picture view a transistor is drawn from a list of **drawing steps**. By default it is the picture of its package (`drawing` in `library/parts/packages/TO92.json` or `TO220.json`). A part can replace it with its own `"drawing"`, for example a different body colour or other text. Steps are drawn in order, later steps on top. Coordinates are pixels in the part's own frame: `x` runs along the legs from the pin ends towards the body, `y` across them, and the three legs sit at `y = -24, 0, 24`. Exactly one `legs` step is required. The other components (resistor, LED, capacitor and so on) are built from the same steps inside `assets/js/pictures.js`.

| Step (`op`) | Keys |
|---|---|
| `legs` | `to` (end of the legs, 10 to 60); optional `bend` (x where the outer legs start to converge) and `spread` (their y at `to`, 4 to 24), `color`, `width` (1 to 5) |
| `box` | `x`, `y`, `w`, `h`; optional `r` (corner radius: one number, or four for top-left, top-right, bottom-right, bottom-left), `fill`, `stroke`, `glow` |
| `circle` | `x`, `y`, `r`; `fill` and/or `stroke`, optional `glow` |
| `ellipse` | `x`, `y`, `rx`, `ry`; `fill` and/or `stroke`, optional `glow` |
| `polygon` | `points` (3 to 32 pairs `[x, y]`); `fill` and/or `stroke` |
| `polyline` | `points` (2 to 32 pairs), `stroke` |
| `line` | `x1`, `y1`, `x2`, `y2`, `stroke` |
| `text` | `x`, `y`, optional `size` (4 to 16), `fill`, `bold`; `text` is `@code` (the part code), `@type` (NPN, PNP, N-MOS, P-MOS) or up to 16 letters, digits, spaces and `. + -` |

A **fill** is a colour or a gradient: linear `{ "grad": [x1, y1, x2, y2], "stops": [[0, "#fff"], [1, "#000"]] }` or radial `{ "radial": [x, y, r], "stops": [...] }`, with 2 to 5 stops whose offsets rise from 0 to 1. A **stroke** is `{ "color": ..., "width": 0.2 to 6 }`. Colours are `#rgb`, `#rrggbb` or `rgba(r,g,b,a)`. `x` is between -20 and 160, `y` between -60 and 60, at most 40 steps. Anything else is refused with the step number and key, in the browser and in the build. The first filled shape gets the soft shadow (or the selection glow); `glow: true` marks a shape that is a halo and gets neither. Text stays upright when the part is rotated.

Example: a TO-92 transistor with a blue body and a rim light.

```
"drawing": [
  { "op": "legs", "to": 36, "bend": 13, "spread": 15, "color": "#c9d0dc", "width": 2.8 },
  { "op": "box", "x": 34, "y": -23, "w": 48, "h": 46, "r": [3, 23, 23, 3],
    "fill": { "grad": [0, -23, 0, 23], "stops": [[0, "#3b5bb5"], [0.2, "#1e3a8a"], [1, "#0b1740"]] } },
  { "op": "box", "x": 36, "y": -21, "w": 44, "h": 42, "r": [2, 21, 21, 2], "stroke": { "color": "rgba(255,255,255,.2)", "width": 1 } },
  { "op": "text", "x": 57, "y": 0, "size": 8.5, "fill": "#e2e8f0", "text": "@code" }
]
```

Keep the body inside the area of its package (TO-92: `x` up to 82, TO-220: up to 102): the simulator keeps wires and labels clear of that area. The schematic view is not affected; it follows the pin order.

## How it fits together

| File | Role |
|---|---|
| `assets/js/partcheck.js` | The validation rules (also for pictures), used by the build scripts **and** the browser, so both accept exactly the same files |
| `assets/js/parts.js` | Generated. `PARTDB` (what the solver uses) and `PARTSCHEMA` (kinds, models, packages and the catalog components as data) |
| `assets/js/userparts.js` | The dialog; merges the stored parts into `PARTDB` before `core.js` builds its tables |
| `assets/js/pictures.js` | Draws the Picture view of every component from drawing steps: the data of the part or its package for transistors, built-in lists for the rest |
| `library/src/pictures-test.js` | CI check: every component is drawn in four rotations without errors |
| `.github/ISSUE_TEMPLATE/part-request.yml` | The *Submit a part* form |
| `.github/workflows/part-submissions.yml` | Validates, tests, publishes and answers on the issue |

`node src/catalog/build.js` also checks that `PartCheck.partEntry()` (what the browser builds) agrees with the generated `parts.js` for every catalog component.

## Not yet

- Pictures of resistors, LEDs, diodes, capacitors, inductors, batteries, AC sources and switches live in `pictures.js` as lists of the same steps; moving them into the catalog (so they can be customised per part) is the next step. The schematic view is not data either.
- A new package: it needs its place in the simulator (label and wire clearance), so only `TO92` and `TO220` are accepted; their pictures are data.
- Filling in a part from only its code with AI (the proposal pipeline `propose.js` could be used for that).
- New kinds of component and SPICE models: they need solver code.
