# CHANGE LOG: archive (2026-11-21 to 2026-11-29)

Older entries moved out of `LOG.md` to keep it short. New entries always go at the top of `LOG.md`.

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
