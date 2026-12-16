<div align="center">

# ⚡ GetSimulated

**Interactive electronic circuit simulator that runs entirely in your browser**

[![Simulator CI](https://github.com/LeManuck/GetSimulated/actions/workflows/ci.yml/badge.svg)](https://github.com/LeManuck/GetSimulated/actions/workflows/ci.yml)
![Dependencies](https://img.shields.io/badge/dependencies-none-brightgreen)
![Built with](https://img.shields.io/badge/built%20with-HTML%20%7C%20CSS%20%7C%20JavaScript-f7df1e)
![Solver](https://img.shields.io/badge/solver-MNA%20%2B%20Newton--Raphson-blue)
![Languages](https://img.shields.io/badge/UI-English%20%7C%20Indonesian-lightgrey)

**English** | [Bahasa Indonesia](README.id.md)

[Overview](#-overview) • [Features](#-features) • [Quick start](#-quick-start) • [Parts](#-supported-parts) • [Architecture](#-architecture) • [Development](#-development) • [Roadmap](#-roadmap)

</div>

---

## 📖 Overview

GetSimulated is a web-based circuit simulator: static HTML, CSS and JavaScript with **no dependencies and no server-side code**. Everything, including the solver, runs in the visitor's browser on desktop and mobile. Place parts, wire them up, watch voltages and currents on the oscilloscope, and see what happens when a circuit is wrong: components heat up and **explode**.

> [!NOTE]
> The live site is <https://getsimulated.page.gd>, deployed automatically from `main` over FTP (see [Hosting and deploy](#-development)). You can also just open `index.html` locally.

---

## ✨ Features

| Category | Highlights |
|---|---|
| 🧲 **Simulation** | Modified Nodal Analysis, backward Euler transient simulation, Newton-Raphson for diodes, LEDs, BJTs and MOSFETs. |
| 🔌 **Parts** | Battery, AC source, resistor, capacitor (4 types), inductor, LED (4 colours), diode (4 codes), switch, GND and **14 real transistor codes** with correct leg order and package. Every part is a JSON file in an editable [part catalog](library/parts/README.md). |
| 📥 **Parts library** | Import your own parts from `.gspart` files in the browser, start from a commented blank file or a copy of a catalog part, and send a part to the public catalog with one button (needs a GitHub account). See [`library/parts/IMPORT.md`](library/parts/IMPORT.md). |
| 🔥 **Heat and failure** | Every part has a temperature. Short circuits, an LED without a resistor, reversed polarized capacitors or an over-voltage make parts overheat and explode, with flash, sparks and smoke. |
| 🪛 **Editor** | Drag from a pin to wire, automatic routing, bendable wires, T junctions, rotate, undo/redo, zoom and pan, save/load in the browser. |
| 📈 **Oscilloscope** | 10 × 8 divisions, Volt/div and Time/div, Auto/Normal/Single trigger, edge and level, Y position, Autoset, Vpp/Max/Min/frequency readout. |
| 🧮 **Circuit generator** | Computes component values from design formulas (E12 rounding) and places the circuit on the canvas: LED + resistor, voltage divider, RC charging, BC547 switch, BS170 switch, half-wave rectifier. |
| 🖼️ **Two views** | Picture view (colour-banded resistors, glowing LEDs, TO-92 / TO-220 transistors) and Schematic view with standard symbols. |
| 🌐 **Languages** | English and Indonesian, light and dark theme. |

---

## 🚀 Quick start

1. Open the [live site](https://getsimulated.page.gd), or download the repository and open `index.html` (keep the `assets/` folder next to it).
2. Press **Pick Parts**, choose a component and click the canvas to place it.
3. **Press and drag from a pin** (the blue dot at the end of a part) to another pin to connect a wire.
4. Select a part to see its voltage, current, power and temperature. Press **Reset Simulation** after fixing a failed circuit.

**Useful details**

- Keyboard: `V` select, `R` rotate, `Delete` remove, `Space` run/pause, `Ctrl+Z` / `Ctrl+Y` undo/redo, `Esc` cancel.
- Press a pin to see its name (Anode/Cathode, Base/Collector/Emitter, Gate/Drain/Source, ...).
- Values accept SI suffixes: `p n u m k M G` (for example `4.7k`, `100n`).
- Language: add `?lang=en` or `?lang=id` to the address; otherwise the browser language is used.

> [!IMPORTANT]
> Transistor leg orders and parameters are typical values and have **not** been checked against the original datasheets. Compare them with the datasheet before using them as a reference for real hardware.

---

## 🔩 Supported parts

The list below is a snapshot. The source of truth is the folder [`library/parts/components/`](library/parts/components/): one JSON file per part.

<details>
<summary><b>Transistor codes</b> (click to expand)</summary>

Leg order is listed from top to bottom in the picture (= left to right seen from the flat side of a TO-92 or the front of a TO-220). B/G = Base/Gate, C/D = Collector/Drain, E/S = Emitter/Source. hFE, Vth and k are typical datasheet values (k is derived from Rds(on)), not guarantees. Bipolar parts with a gain range or gain groups (for example BC547 groups A, B, C) offer a **Gain (hFE)** selector in the inspector.

| Code | Kind | Package | Legs (top → bottom) | hFE or Vth, k | Max power without heatsink |
|---|---|---|---|---|---|
| 2N3904 | NPN | TO-92 | E · B · C | hFE 150 | 0.625 W |
| BC547 | NPN | TO-92 | C · B · E | hFE 250 | 0.5 W |
| BC548 | NPN | TO-92 | C · B · E | hFE 295 | 0.5 W |
| BC337 | NPN | TO-92 | C · B · E | hFE 250 | 0.625 W |
| PN2222A | NPN | TO-92 | E · B · C | hFE 200 | 0.625 W |
| TIP31C | Power NPN | TO-220 | B · C · E | hFE 50 | 2 W |
| 2N3906 | PNP | TO-92 | E · B · C | hFE 120 | 0.625 W |
| BC557 | PNP | TO-92 | C · B · E | hFE 250 | 0.5 W |
| TIP32C | Power PNP | TO-220 | B · C · E | hFE 50 | 2 W |
| 2N7000 | N-MOSFET | TO-92 | S · G · D | Vth 2.1 V, k 0.0127 | 0.4 W |
| BS170 | N-MOSFET | TO-92 | D · G · S | Vth 2.1 V, k 0.0127 | 0.83 W |
| IRLZ44N | Logic-level N-MOSFET | TO-220 | G · D · S | Vth 1.7 V, k 6.9 | 2 W |
| IRF540N | N-MOSFET | TO-220 | G · D · S | Vth 3 V, k 1.6 | 2 W |
| IRF9540N | P-MOSFET | TO-220 | G · D · S | Vth 3 V (P-channel), k 0.6 | 2 W |

Different leg orders are deliberate: 2N3904 (E-B-C) and BC547 (C-B-E) are both NPN TO-92 with opposite collector legs; 2N7000 (S-G-D) and BS170 (D-G-S) are both N-MOSFET TO-92 with drain and source swapped. Wire by pin name, not by position.

Parts added later by the proposal job or submitted through the Parts library (see below) carry `"proposed": true` in their file until someone checks them against a datasheet, and are not listed in this table.

</details>

<details>
<summary><b>Other parts</b></summary>

- **LED colours:** red (Vf 1.8 V), yellow (2.0 V), green (2.1 V), blue (3.0 V).
- **Diodes:** 1N4148 (0.72 V), 1N4007 (0.68 V), 1N5819 Schottky (0.3 V), BAT54 Schottky (0.4 V); Vf at about 10 mA.
- **Capacitors:** electrolytic (16 V), ceramic (50 V), tantalum (10 V), film/mylar (63 V). Electrolytic and tantalum are polarized (pin 1 = +): reversed, the voltage is clamped near −1 V, current flows and a warning is shown. The capacitance is typed manually (default 10 µF).

</details>

<details>
<summary><b>Thermal model and failure limits</b></summary>

At rated power the temperature rises 60 °C above ambient (25 °C), with a heating time constant of about 1.5 s. A part explodes when it reaches its limit and then behaves as an open circuit until the circuit is edited or reset.

| Component | Rated power | Explodes at | Notes |
|---|---|---|---|
| Resistor | 0.25 W | 170 °C | |
| Inductor | 0.5 W (winding loss 0.5 Ω × I²) | 160 °C | |
| LED | 0.06 W | 120 °C | fails from excessive forward current (about 50 mA and up); reversed it just does not light |
| Diode | 1 W | 150 °C | |
| Capacitor | 0.25 W | 105 °C | reversed polarity and over-voltage heat it quickly |
| Battery / AC source | 2 W (internal resistance loss 1 Ω × I²) | 100 °C | about 1.6 A is enough to eventually explode it |
| Transistor | max power without heatsink × 60/125 | 150 °C | MOSFET: gate voltage above the code's limit breaks down the gate insulator |

These values are approximations for learning, not datasheet data. Reverse breakdown, the Early effect, Vceo/Vds ratings and the MOSFET body diode are not modelled.

</details>

---

## 🏗️ Architecture

Everything runs in the browser; the server only serves static files. The scripts share globals, so the load order in `index.html` is required.

<details>
<summary><b>Repository layout</b></summary>

```
index.html               page markup
assets/css/style.css     styles
assets/js/i18n.js        localisation helper: loc(), applyI18n(), active language
assets/js/lang-id.js     Indonesian dictionary (English strings are the source text)
assets/js/version.js     APP_VERSION and the header badge
assets/js/parts.js       part data for the simulator (GENERATED from library/parts/, do not edit by hand)
assets/js/partcheck.js   part validation rules, shared by the build scripts and the browser
assets/js/userparts.js   Parts library dialog: imports user parts into the browser, sends parts to the catalog
assets/js/core.js        component tables, state, wire routing, MNA solver, transistor models, thermal model
assets/js/scope.js       digital oscilloscope
assets/js/editor.js      canvas interaction, undo/redo, save/load, keyboard
assets/js/app.js         toolbar, Pick Parts, inspector, drawing, effects, main loop, boot
assets/js/generator.js   circuit generator: design formulas (also usable from Node)
assets/js/gen-ui.js      circuit generator dialog
assets/knowledge/        generated knowledge pack (data, not used by the simulator yet)
library/parts/           the part catalog: kinds, models, packages, templates and one JSON file per component
library/                 headless solver harness, experiment lab, scheduled data update, part proposals and submissions
.github/workflows/       CI, catalog build, scheduled data update, part proposals and submissions, FTP deploy
```

Load order: `i18n.js`, `lang-id.js`, `version.js`, `parts.js`, `partcheck.js`, `userparts.js`, `core.js`, `scope.js`, `editor.js`, `app.js`, `generator.js`, `gen-ui.js`.

</details>

### Adding a part

Parts of an existing kind (bipolar transistor, MOSFET, diode, LED colour, capacitor type) are plain JSON files in [`library/parts/components/`](library/parts/components/), one file per part. To add one, copy the matching template from [`library/parts/templates/`](library/parts/templates/), name the new file after the part code, fill in the datasheet values and commit; this works in the GitHub web editor, even on a phone. A workflow validates the file, regenerates `assets/js/parts.js` and redeploys, and tells you what to fix if a value is out of range. Field reference and rules: [`library/parts/README.md`](library/parts/README.md).

**Without touching the repository:** the *Parts library* button in the header imports a part file (`.gspart`) into your browser, and *Send to catalog* submits it as a GitHub issue; a valid part is added to the public catalog automatically, marked as proposed. Format and flow: [`library/parts/IMPORT.md`](library/parts/IMPORT.md).

A new *kind* of component (for example a JFET or a voltage regulator IC) or a new package still needs solver and drawing code, because a kind defines behaviour, not only numbers.

**Automatic proposals:** a weekly workflow takes the next code from [`library/part-queue.json`](library/part-queue.json), lets two independent providers propose its data, verifies it in the solver and opens a **pull request** with a review checklist. Nothing is merged automatically, and the values are not taken from a datasheet, so every proposal must be checked against the real datasheet; ticking the box in the pull request marks the part as reviewed automatically after the merge. Details: [`library/README.md`](library/README.md).

---

## 🛠️ Development

```bash
cd library
node src/catalog/build.js  # validates library/parts and regenerates assets/js/parts.js
node src/smoke.js          # runs every experiment in the headless solver (Node 20+, no dependencies)
node src/parts/check.js    # validates every part and runs each transistor in a driven / not driven circuit
```

The smoke test loads the browser scripts into a `node:vm` context with a fake DOM, builds each circuit, runs it and compares the result with theory. It also checks every circuit the generator produces. CI runs a syntax check of all `assets/js/*.js` files, the catalog validation and both tests on every push and pull request.

More about the experiment lab, the scheduled data update and part proposals: [`library/README.md`](library/README.md).

<details>
<summary><b>Hosting and deploy</b></summary>

**InfinityFree (the live site, automatic):** every push to `main` runs `.github/workflows/deploy.yml`, which uploads `index.html` and `assets/` to `htdocs` over FTP; the site is served at <https://getsimulated.page.gd>. One-time setup: note the FTP details in the InfinityFree panel (Accounts → Manage → FTP Details) and add the repository secrets `FTP_SERVER` (the FTP hostname, not the site domain), `FTP_USERNAME` and `FTP_PASSWORD`. `README*.md`, `LOG.md`, `library/` and `.github/` are not uploaded. The upload sometimes fails briefly; the workflow retries once, and **Run workflow** in the Actions tab starts it again.

**GitHub Pages (optional alternative):** Settings → Pages → *Deploy from a branch* → `main` / root. The address is usually `https://<account>.github.io/GetSimulated/`.

**Cache:** the CSS and JS links in `index.html` carry a `?v=...` parameter. Raise it for every file in `assets/` that changes, in the same change, so returning visitors fetch the new version instead of a cached one.

</details>

---

## 🗺️ Roadmap

Ideas, not promises:

- [ ] Verify transistor leg orders and parameters against datasheets and mark parts as reviewed
- [ ] Component kinds defined as data (IC regulators, op-amps) with a macro model in the solver
- [x] Import a user-made part in the browser (Parts library, v1.14.0) and send it to the public catalog (v1.15.0)
- [ ] Pictures per part and packages defined as data, so a new package needs no drawing code
- [ ] More generator patterns and more part codes
- [ ] Reverse breakdown for LEDs and diodes, Early effect, MOSFET body diode
- [ ] Use the knowledge pack inside the simulator

---

## 🤝 Contributing

Pull requests are welcome, including new parts: copy a template from `library/parts/templates/`. Please keep code and comments in English and route user-facing text through `loc()`.

> [!IMPORTANT]
> Every review or change must be recorded at the very top of [`LOG.md`](LOG.md).

---

<div align="center">

**English** | [Bahasa Indonesia](README.id.md)

</div>
