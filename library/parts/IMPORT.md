# Part files (.gspart) and the Parts library

A `.gspart` file is one component as JSON, the same format as a file in `library/parts/components/`, with two differences: the part code is written inside the file as `"_id"`, and `//` comments are allowed. A file may also hold an array of such objects (up to 20).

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

## Use a part in the browser (no account, no waiting)

1. Open the **Parts library** button in the header (download icon).
2. Press **Download** next to *Blank file for* a kind, or *Copy of* an existing part. Both give a commented file: every value has a one-line explanation.
3. Edit the values and the `_id`, then choose the file (or paste its content) and press **Check and add**. Problems are listed with the field name.
4. Reload the page. The part now appears in Pick Parts and in the inspector like any catalog part.

Imported parts are stored in this browser only (`localStorage`). They are validated with the same rules as the catalog (`assets/js/partcheck.js`), `reviewed` and `proposed` are dropped (nothing imported counts as checked against a datasheet), and a code that exists in the catalog is refused: the catalog always wins.

## How it fits together

| File | Role |
|---|---|
| `assets/js/partcheck.js` | The validation rules, used by the build scripts **and** the browser, so both accept exactly the same files |
| `assets/js/parts.js` | Generated. `PARTDB` (what the solver uses) and `PARTSCHEMA` (kinds, models, packages and the catalog components as data) |
| `assets/js/userparts.js` | The dialog; merges the stored parts into `PARTDB` before `core.js` builds its tables |

`node src/catalog/build.js` also checks that `PartCheck.partEntry()` (what the browser builds) agrees with the generated `parts.js` for every catalog component.

## Not yet

- Sending a part to the public catalog (an Issue that a workflow turns into a commit).
- Pictures per part and packages as data: a part still uses the drawing of its package (`TO92`, `TO220`).
- New kinds of component and SPICE models: they need solver code.
