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

## How it fits together

| File | Role |
|---|---|
| `assets/js/partcheck.js` | The validation rules, used by the build scripts **and** the browser, so both accept exactly the same files |
| `assets/js/parts.js` | Generated. `PARTDB` (what the solver uses) and `PARTSCHEMA` (kinds, models, packages and the catalog components as data) |
| `assets/js/userparts.js` | The dialog; merges the stored parts into `PARTDB` before `core.js` builds its tables |
| `.github/ISSUE_TEMPLATE/part-request.yml` | The *Submit a part* form |
| `.github/workflows/part-submissions.yml` | Validates, tests, publishes and answers on the issue |

`node src/catalog/build.js` also checks that `PartCheck.partEntry()` (what the browser builds) agrees with the generated `parts.js` for every catalog component.

## Not yet

- Pictures per part and packages as data: a part still uses the drawing of its package (`TO92`, `TO220`).
- Filling in a part from only its code with AI (the proposal pipeline `propose.js` could be used for that).
- New kinds of component and SPICE models: they need solver code.
