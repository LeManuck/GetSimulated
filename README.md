# GetSimulated

A web-based electronic circuit simulator: static HTML, CSS and JavaScript with no dependencies and no server-side code. It runs in desktop and mobile browsers. The code is split into several files under `assets/` so browsers can cache them and the server only serves small static files. All simulation runs in the visitor's browser.

## Repository layout
```
index.html               page markup
assets/css/style.css     styles
assets/js/i18n.js        localisation helper: loc(), applyI18n(), active language
assets/js/lang-id.js     Indonesian dictionary (English strings are the source text)
assets/js/parts.js       part library: transistors, diodes, LED colours, capacitor types (data only)
assets/js/core.js        component tables, state, utilities, wire routing, MNA solver, transistor models, thermal and failure model
assets/js/scope.js       digital oscilloscope (acquisition, trigger, screen drawing)
assets/js/editor.js      canvas interaction, undo/redo, save/load, keyboard
assets/js/app.js         toolbar, Pick Parts, inspector, canvas drawing, explosion effects, main loop, boot
assets/js/generator.js   circuit generator: design formulas (also usable from Node)
assets/js/gen-ui.js      circuit generator dialog
assets/knowledge/        generated knowledge pack (data, not used by the simulator yet)
brain/                   headless solver harness, experiment lab and scheduled data update (see brain/README.md)
.github/workflows/       CI, scheduled data update and FTP deploy
```
The load order in `index.html` is required because the scripts share globals: `i18n.js`, `lang-id.js`, `parts.js`, `core.js`, `scope.js`, `editor.js`, `app.js`, `generator.js`, `gen-ui.js`.

## Features
- Components: battery, sine AC source, resistor, capacitor, inductor, LED (4 colours), diode (1N4148, 1N4007, 1N5819, BAT54), switch, GND and **transistor**.
- **Transistor: one component for every kind.** Choose "Transistor" in Pick Parts, then change the **Code** in the inspector (like choosing a diode type). The kind (NPN, PNP, N-MOSFET, P-MOSFET), package (TO-92 or TO-220), **leg order**, physical shape and electrical parameters follow the code of the real part (table below). Models: Ebers-Moll BJT (hFE per code) and level 1 square-law MOSFET (Vth and k per code). The inspector shows Vce, Ic, Vbe, Ib (BJT) or Vds, Id, Vgs (MOSFET).
- **Realistic shapes:** TO-92 is a black plastic body with a flat side and a half-round end; TO-220 is a box body with a metal tab with a hole. Three parallel metal legs are labelled with the part code. The leg order from top to bottom in the picture equals left to right when the part is viewed from the flat side (TO-92) or the front (TO-220); rotate with R. Schematic mode shows the standard symbol with the emitter arrow.
- **Heat and explosions:** every component has a temperature that rises with the power it absorbs (a small temperature indicator sits in the inspector under the value controls). A faulty circuit makes components hot and then **explode** (flash, sparks, smoke); the component becomes an open circuit until the circuit is fixed and **Reset Simulation** is pressed. Typical faults: a battery short circuit (+ directly to −), an LED without a resistor, a low-power resistor on a high voltage, a reversed electrolytic or tantalum capacitor, a capacitor above its working voltage, a transistor wired straight to a battery without a load, a MOSFET gate voltage above the part's limit. A reversed LED or diode does not explode: its current is almost zero, so it simply does not light.
- **Capacitor types:** electrolytic, ceramic, tantalum and film/mylar, selected in the inspector. The capacitance is typed manually (default 10 µF). **Electrolytic and tantalum capacitors are polarized** (pin 1 = +): when installed backwards the voltage is clamped near −1 V, current flows and a warning is shown. Ceramic and film capacitors are not polarized.
- **Pin names:** press a pin to see its name (+ / −, Anode / Cathode, Base / Collector / Emitter, Gate / Drain / Source, ...) as on the real component.
- **Pick Parts:** a component picker with search (including transistor codes), categories (Power, Passive, Semiconductor, Control) and a list of recently used parts.
- **Picture / Schematic view:** picture mode shows physical-looking parts (resistors with colour bands matching the value, glowing LEDs, diodes, batteries, capacitors by type, switches, TO-92 and TO-220 transistors); schematic mode shows circuit symbols.
- Values through presets or free typing (SI suffixes: p, n, u, m, k, M, G).
- Editor: drag components, wires (including T junctions), rotate, delete, undo/redo (Ctrl/Cmd+Z, Ctrl+Y), zoom and pan. Wires are created by dragging from one pin to another, routed automatically, and can be bent or moved to another pin.
- Voltage, current and power readout per component.
- **Digital oscilloscope:** 10 x 8 division screen, **Volt/div** (10 mV to 50 V), **Time/div** (100 µs to 500 ms), trigger (Auto / Normal / Single, rising or falling edge, level), **Y position**, Run/Stop and **Autoset**. Repeating signals look stationary because they are synchronised to the trigger. Measurements: Vpp, Max, Min and frequency.
- **Circuit generator** ("Generate Circuit" in the header): computes component values from design formulas and places the circuit on the canvas. Patterns: LED + resistor, voltage divider, RC charging, BC547 switch, BS170 switch and half-wave rectifier. Values are rounded to the E12 series. Each pattern is checked automatically in the headless solver for a few example parameter sets (see `brain/README.md`).
- Save/load (localStorage) and light/dark theme.
- **Languages:** Indonesian and English. The language follows `?lang=id|en`, then `localStorage['getsim-lang']`, then the browser language.

## Available transistor codes
Leg order is listed from top to bottom in the picture (= left to right seen from the flat side of a TO-92 or the front of a TO-220). B/G = Base/Gate, C/D = Collector/Drain, E/S = Emitter/Source. hFE, Vth and k are typical datasheet values (k is derived from Rds(on)), not guarantees.

| Code | Kind | Package | Legs (top → bottom) | hFE or Vth, k | Max power without heatsink |
|---|---|---|---|---|---|
| 2N3904 | NPN | TO-92 | E · B · C | hFE 150 | 0.625 W |
| BC547 | NPN | TO-92 | C · B · E | hFE 250 | 0.5 W |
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

Examples of different leg orders: 2N3904 (E-B-C) and BC547 (C-B-E) are both NPN TO-92 but their collector legs are on opposite sides; 2N7000 (S-G-D) and BS170 (D-G-S) are both N-MOSFET TO-92 with drain and source swapped. Connect wires by pin name, not by position, to avoid wiring mistakes.

The leg orders were entered from memory of the datasheets and have not been checked against the original documents; compare them with the datasheet before using them as a reference for real hardware.

## Adding a part
Transistors, diodes, LED colours and capacitor types are plain data in `assets/js/parts.js` (the field reference is at the top of that file). Adding a part of an existing kind is one new entry; `core.js`, the picker and the inspector build their tables from it. A new part needs a one-line `note`; add an Indonesian translation of that note to `assets/js/lang-id.js` if you want it translated (missing translations fall back to English). A new component *kind* (for example a JFET) still needs solver and drawing code.

## Component limits (thermal model)
At rated power the temperature rises 60 °C above ambient (25 °C); heating has a time constant of about 1.5 s. A component explodes when it reaches its limit.

| Component | Rated power | Explodes at | Notes |
|---|---|---|---|
| Resistor | 0.25 W | 170 °C | |
| Inductor | 0.5 W (winding loss 0.5 Ω × I²) | 160 °C | |
| LED | 0.06 W | 120 °C | fails from excessive forward current (about 50 mA and up); installed backwards it just does not light |
| Diode | 1 W | 150 °C | |
| Capacitor | 0.25 W | 105 °C | reversed polarity (electrolytic/tantalum) and over-voltage heat it quickly (electrolytic 16 V, ceramic 50 V, tantalum 10 V, film 63 V) |
| Battery / AC source | 2 W (internal resistance loss 1 Ω × I²) | 100 °C | high current or a short circuit; about 1.6 A is enough to eventually explode it |
| Transistor (all codes) | max power without heatsink × 60/125 (BJT: Vce × Ic + Vbe × Ib; MOSFET: Vds × Id) | 150 °C | MOSFET: a gate voltage above the code's limit (16 V for IRLZ44N, 20 V for the others) breaks down the gate insulator and heats it quickly |

These values are approximations for learning, not datasheet data for any specific part. Reverse breakdown of LEDs and diodes, the Early effect in BJTs, maximum Vceo/Vds ratings and the MOSFET body diode are not modelled.

## Running
Open `index.html` in a browser (the `assets/` folder must sit next to it), or use GitHub Pages / InfinityFree (see below).

## Hosting with GitHub Pages
1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch `main`, folder `/ (root)`, then **Save**.
4. Wait 1-2 minutes; the address is usually `https://<account>.github.io/GetSimulated/`.

## Automatic deploy to InfinityFree
Every push to `main` runs `.github/workflows/deploy.yml`, which uploads the repository contents (`index.html` and `assets/`) to the `htdocs` folder over FTP.

One-time setup:
1. In the InfinityFree panel open **Accounts → Manage → FTP Details** and note the hostname, username and password.
2. In GitHub open **Settings → Secrets and variables → Actions → Repository secrets** and add three secrets: `FTP_SERVER` (the FTP hostname, not the site domain), `FTP_USERNAME` and `FTP_PASSWORD`.
3. Push to `main`, or run it manually from **Actions → Deploy to InfinityFree → Run workflow**.

`README.md`, `LOG.md`, `brain/` and `.github/` are not uploaded. The workflow keeps one tracking file (`.ftp-deploy-sync-state.json`) in `htdocs` so only changed files are uploaded.

Cache note: the CSS and JS links in `index.html` carry a `?v=...` parameter. Change it whenever a file in `assets/` changes so visitors' browsers fetch the new version.

## Technical notes
Modified Nodal Analysis, backward Euler transient simulation, Newton-Raphson for diodes, LEDs, BJTs and MOSFETs. Change history and known limitations are in `LOG.md`.

## Repository rule
Every review or change **must** be recorded at the very top of `LOG.md`.
