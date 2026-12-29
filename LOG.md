# CHANGE LOG

> **REQUIRED:** every time the repository is reviewed OR changed (code, documents, configuration),
> add a new entry at the **very top** of this log, directly below this rule, newest first.
> Format: date, what was done, files touched, notes and issues.
> Entries for parts marked as reviewed are written automatically by `.github/workflows/part-reviewed.yml`.
> Rules for versions and cache: see the end of this file.

---

## 2026-12-30: v1.25.0, marked digit for the knob, setting for very small values, documents
**Changes** (branch `fix/display-floor`; changed: `assets/js/instruments.js`, `assets/js/settings.js`, `assets/js/version.js`, `library/src/instruments-test.js`, `LOG.md`, `README.md`, `README.id.md`, `library/parts/IMPORT.md`)
- **The digit that the knob changes is marked.** On the selected row of the generator's screen the value is drawn one character at a time and the digit that the knob changes has a yellow box and a line under it (`items()` and `valueText()` in `instruments.js`). The arrow keys move the mark one digit to the left (a larger step) or to the right; a step larger than the digits that are shown puts dim zeros in front of the number, and a minus sign stays in front of them. The small text "STEP ..." stays. Each setting got a `scale` (the frequency is shown in kHz from 1000 Hz on) so the mark lands on the right character.
- **Very small values.** `fmt()` is wrapped in `settings.js`: a voltage below 1 uV and a current below 0.1 nA are shown as 0, unless the new setting **Numbers > Show very small values** is on (it is on by default, so nothing is hidden unless the user turns it off) or the caller passes `true` as a third argument, `fmt(x, 'V', true)`, which always gives the exact value (meant for the measuring instruments that are planned). Only the display is rounded, never the calculation. The values come from floating nodes (for example behind a switched-off generator output), where the 1e-12 S leak to ground that the solver adds makes the equations ill-conditioned and rounding leaves a few hundred nanovolts while a signal runs elsewhere.
- **Documents.** This log (entries v1.19.0 to v1.25.0 were missing), both READMEs and `library/parts/IMPORT.md` now describe the bench instruments, the simulation settings, the new Picture view geometry and the deploy.
- **CI:** the instruments check also tests the marked digit (every setting at every step marks a digit; dim zeros and the minus sign).

**Verification**
- Not yet looked at in a browser. The CI check proves that the marked character is always a digit, not how the mark looks on the screen.

**Notes**
- The dates of v1.19.0 to v1.24.0 below are the days the changes were made; the entries were written afterwards.
- The width of a character on the screen is estimated, so the box can sit a pixel off for unusual characters.

---

## 2026-12-29: v1.24.0, function generator with two channels
**Changes** (branch `feature/fg-two-channels`; changed: `assets/js/instruments.js`, `assets/js/core.js`, `assets/js/settings.js`, `library/src/instruments-test.js`, `index.html`, `assets/js/version.js`)
- **Two channels that work at the same time.** Every channel has its own waveform, frequency, amplitude, offset, phase, duty or symmetry and output switch. Channel 1 is stored on the component, channel 2 in `c.c2` with the same fields. **CH1** and **CH2** show a channel big on the left of the screen (the other one shrinks into a small panel at the right, which can also be tapped); pressing the key of the channel on show again, or the blue switch on the screen, switches its output on or off. Channel 2 starts with its output off.
- **Three pins.** The generator now has GND, CH1 and CH2 pins: `term()` in `core.js` returns pins at 0, 3 and 5 squares for kind `F`, and `PIN.F` names them. Circuits that used the two-pin generator keep working (GND and CH1 did not move). In the netlist channel 2 is a second voltage source (a stand-in object that `build()` adds between GND and the CH2 pin, using the third node `e.e` that `core.js` already stored); both channels have the 0.2 A output limit.
- **Wave and Utility.** **Wave** turns the six tabs under the screen into the waveforms, **Utility** into the settings (Freq, Amp., Offset, the fourth setting and Reset). **Back** cancels a typed number and closes the Wave menu.
- **A typed number is kept** (in the usual unit of the setting) when the user moves to another row, tab or key, or presses the knob; a unit tab keeps it in that unit.
- **Power button** works: off = dark screen, keys do nothing but power, both outputs are open circuits. Inspector: power, channel, waveform, amplitude, frequency, offset, phase, duty or symmetry, output.
- **`settings.js`:** the current of a wire on the pins of the generator is right for GND, CH1 and CH2.
- **CI:** the instruments check covers the two channels (a second source in the netlist, its own unknown, connected to the CH2 pin), the menus, kept numbers, the power button and the hit areas of the new keys.

**Verification**
- Looked at in the browser by the maintainer after the deploy (screenshots): both channels, the menus and the power button work; a circuit on the CH2 pin with CH2 off shows only rounding residue (see v1.25.0).

**Notes**
- The oscilloscope reads channel 1 only; channel 2 can be seen through the voltage badge on its wire.
- Pin 3 of the generator is not drawn in the schematic view (the symbol is the circle with the waveform of channel 1).

---

## 2026-12-28: v1.23.1, dark body for the function generator
**Changes** (branch `feature/fg-dark`; changed: `assets/js/instruments.js`, `library/src/instruments-test.js`, `index.html`, `assets/js/version.js`)
- The light panel of v1.23.0 was too bright next to the dark power supply and left empty white areas. The picture was redrawn in the style of a small dark bench generator: a dark body, a big screen with the channel tab, the output switch and "Limit HighZ" on top, four rows (label cell and value cell), a picture of the wave, six tabs under the screen, the keys Back, Wave and Utility next to a knurled knob, arrows, a three-column keypad, CH1 and CH2, and a base with a power button, a sync connector, the ground lug and BNC connectors with a yellow (CH1) and a blue (CH2) ring. The instrument is about 12 x 8 squares.
- Rows can be tapped to select a setting. The tabs are under the screen instead of beside it, and the waveforms are chosen with the Wave key (a menu of six tabs) instead of six keys.

**Notes**
- Mode and Utility of the model became Back and (in v1.24.0) Utility; CH2, the sync connector and the power button were decoration in this version (the power button works since v1.24.0).

---

## 2026-12-28: v1.23.0, function generator with a screen, keypad and knob
**Changes** (branch `feature/fg-rigol`; changed: `assets/js/instruments.js`, `library/src/instruments-test.js`, `index.html`, `assets/js/version.js`)
- The function generator (kind `F`) was rewritten: the old one was a bench power supply with knobs (v1.18.0) and is now the **power supply** (v1.21.0). The new generator has a screen with the settings of the signal, soft keys, a number keypad, a rotary knob with two arrow keys and an Output key, and waveforms Sine, Square, Ramp, Pulse, Noise and DC (new: phase for a sine, duty for a square or pulse, symmetry for a ramp).
- Settings are typed on the keypad and finished with a unit key (the soft keys turn into the units while typing) or with a press on the knob; turning the knob changes the setting by steps of a power of ten that the arrow keys choose. Amplitude is shown in Vpp, the saved `val` stays the peak amplitude. The frequency goes from 0.1 Hz to 10 kHz, offset -10 to 10 V, amplitude up to 30 Vpp. Output off makes the generator an open circuit; the output current is limited to 0.2 A like the output protection of a real generator.
- Saves from v1.18.0 to v1.22.0 are converted when first used (`gv` = 2): the DC level becomes the offset and `tri` becomes `ramp`.
- The hit areas of the standing LED and capacitors (`BODY` in `instruments.js`) now cover the whole body of v1.19.0.
- **CI:** the instruments check was rewritten for the new generator (waveforms, keypad logic, screen texts, hooks into `build()` and `step()`, hit areas, drawing).

**Verification**
- CI passed. The maintainer looked at it after the deploy and found the light panel too bright (fixed in v1.23.1).

---

## 2026-12-27: v1.22.1 to v1.22.3, repairing the deploy to InfinityFree
**Changes** (`index.html`, `assets/js/version.js`, `.github/workflows/deploy.yml`, new: `.htaccess`)
- **Problem.** The live site showed the header but the app did not start: the free FTP server sometimes stalls on the data connection ("Timeout (data socket)"), and the upload action then left an empty `app.js` (and no `index.html` after a `clean_slate` run) on the server. Browsers kept the empty file, because its address did not change.
- **v1.22.1:** a red box on the page names the scripts that did not load or did not start (and the first error), because a phone has no console. `deploy.yml` got a `clean_slate` option and a check of the file sizes on the server.
- **v1.22.2:** every `?v=` raised once.
- **v1.22.3:** `deploy.yml` uploads with **lftp** (retries and reconnects, writes each file under a temporary name and renames it when complete), uploads `assets/` first and checks the size of every file on the server, uploads `index.html` and `.htaccess` only when all of `assets/` is correct, and repeats up to three rounds; the run is red if the server still differs. **Fingerprints:** the workflow replaces every `?v=...` of `index.html` by the first 10 characters of the SHA-1 of that file, so the address changes exactly when the file changes and nobody has to raise `?v=` by hand. `.htaccess` sets `Cache-Control: no-cache` for html, js and css, so a browser asks the server every time. The red-box script repairs a stale cache once (fetches every script again without the cache and reloads). A typo in the first line of `version.js` (`#` instead of `//`) failed the syntax check of CI on the pull request and was fixed before the merge.

**Verification**
- After the merge the run showed "All 21 files on the server have the same size as the repository" and the site started normally in an ordinary browser tab.

**Notes**
- The deploy needs the secrets `FTP_SERVER`, `FTP_USERNAME` and `FTP_PASSWORD`; the password was visible in a screenshot during this work and should be changed (and the secret updated).
- CI does not test `deploy.yml` or the head script of `index.html`; they were tested by deploying.

---

## 2026-12-26: v1.22.0, power supply in the style of a 30 V / 10 A bench box
**Changes** (branch `feature/psu-model`; changed: `assets/js/psu.js`, `assets/js/version.js`, `index.html`)
- **Measured values at once.** The display averaged over 50 ms of circuit time, which took many seconds of real time at a low speed, so the voltage seemed to follow the knob with a delay. DC now shows the value of this moment; AC shows the RMS value over the last whole period of the wave (and restarts when a setting changes).
- **New picture** after a common black 30 V / 10 A bench supply: a glass display with three rows of four seven-segment digits (V, A, W) and C.C / C.V lamps, V knobs (COARSE, FINE) on the top row and A knobs below, a hexagon with V or A between each pair, a row of DC / AC / frequency buttons, the buttons **OCP** and **OUTPUT**, a power button, a USB socket (decoration) and the terminals (black -, yellow GND, red +).
- **New functions:** OUTPUT (on or off; off is an open circuit), OCP (over-current protection: the output is switched off, with a message, instead of staying in constant-current mode), the power button (display dark, output open), and a current limit up to 10 A. The heating model rates it for 10 A, so the current limit protects it.

**Verification**
- Looked at in the browser by the maintainer after the deploy: the display follows the knobs and the buttons work.

---

## 2026-12-25: v1.21.0, bench power supply with DC, AC and a real current limit
**Changes** (branch `feature/power-supply`; new: `assets/js/psu.js`; changed: `assets/js/app.js`, `assets/js/pictures.js`, `assets/js/version.js`, `index.html`)
- **New part** Pick Parts > Power > **Power supply** (kind `P`): DC or AC (a sine at 50 or 60 Hz, RMS value set), voltage 0 to 30 V, **COARSE and FINE knobs** (whole volts and hundredths), and a **constant-current limit**: when the load asks for more than the limit, the output voltage is pulled down until the current equals the limit (the C.C lamp lights). It is registered from outside `core.js` like the generator (wraps `build()`, `step()`, `pwr()`, `whyOf()` and `ui()`).
- **`app.js`** has a registry for bench instruments, `INSTR`: the schematic symbol (a circle with a symbol) and the missing label in the Picture view now work for every registered kind, not only `F`. **`pictures.js`** publishes its table of looks and its renderer as `PICT.looks` and `PICT.paint`, so an instrument can add the look of its own kind without a change in `pictures.js`.
- Inspector: mode, voltage, current limit, frequency.

**Verification**
- Looked at in the browser by the maintainer after the deploy: it works, and led to the new model of v1.22.0.

**Notes**
- No CI test for `psu.js` yet.

---

## 2026-12-24: v1.20.0, simulation settings
**Changes** (branch `feature/sim-settings`; new: `assets/js/settings.js`; changed: `assets/js/app.js`, `assets/js/version.js`, `index.html`)
- The time-step selector in the header is replaced by a **Settings** button (a gear and the speed) and a dialog: **speed** 0.1x to 5x (the number of simulation steps per frame, `S.spf`, read by `loop()` in `app.js`), the **time step** (accuracy; the old selector, now hidden in the page because `app.js` still binds to it), what the **labels of components** show (name and value, voltage, current), and what the **wires** show (moving dots for the current, voltage and current badges). The choices are kept in this browser.
- **Wire values.** Voltage is the node voltage of the wire, read from the solver (`gauss()` is wrapped); the current is the current of the component pin that the wire is attached to, known when the end is the only wire on a pin. The dots move with a speed that grows with the current. The values come from the netlist, so the current of a wire at a junction is not shown.
- `app.js`: the label code skips the rows that are switched off and draws a smaller pill.

**Verification**
- Looked at in the browser by the maintainer after the deploy (screenshots of the button, the dialog and the badges).

**Notes**
- The moving dots cannot be judged from screenshots.

---

## 2026-12-23: v1.19.0, separate geometry for the standing LED and capacitors
**Changes** (branch `feature/separate-views`; new: `assets/js/views.js`; changed: `assets/js/core.js`, `assets/js/version.js`, `index.html`)
- In the Picture view the LED and the capacitors have **their own pin positions**: two legs that go straight down, one grid square apart, with the body above them (local grid points (1,0) and (2,0)); the body is drawn about 1.8 times larger so the legs stay inside its width. The Schematic view keeps the symbol between pins three squares apart. Which one applies is decided by `radial()` in `core.js` (`term()`, `ctr()` and the router's obstacles); `S.rv` is only set by the browser, so headless runs (CI) keep the old geometry.
- **`views.js`** draws the standing parts, wraps `build()` and watches `S.real`: when the view changes, the wires of these parts get the route that they had in that view (kept per link, `L.alt`), the end of a wire that ended on another wire stays on it, and pins that only touched each other become real wires (a touch in one view is not a touch in the other). A circuit that was just loaded (an example, the generator, a save, undo) gets that conversion once, flagged per part with `c.ad`.

**Verification**
- Looked at in the browser by the maintainer after the deploy (screenshots); the LED and capacitors stand on straight legs.

**Notes**
- An example that was laid out for the schematic can look odd in the Picture view (a rotated LED lies on its side and its label can cover another).

---

## 2026-12-20: v1.18.0, function generator, standing LED and capacitors
**Changes** (branch `feature/function-generator`; new: `assets/js/instruments.js`, `library/src/instruments-test.js`; changed: `assets/js/pictures.js`, `assets/js/app.js`, `assets/js/version.js`, `index.html`, `.github/workflows/ci.yml`, `LOG.md`)
- **Function generator** (new part: Pick Parts > Power, kind `F`). A bench instrument in the style of a bench power supply: black front panel, a seven-segment display with three rows (V = set level or amplitude, A = output current, W = power; in an AC mode the third row shows the frequency in Hz), four rotary knobs (LEVEL in whole volts, FINE in hundredths up to 0.99 V, FREQ logarithmic from 0.1 Hz to 10 kHz, OFFSET from -10 to +10 V), four mode buttons (DC, SIN, SQR, TRI), and a black (-), a decorative green GND and a red (+) terminal. Knobs turn by dragging around them (mouse or finger) or with the mouse wheel; the buttons are pressed. Level 0 to 30 V. DC mode gives the level; the AC modes give `offset + amplitude * wave`. The inspector has the same controls as fields (mode, level or amplitude, frequency, offset). The part is a voltage source with the same ideal 10 mohm internal resistance as the battery; the heating model treats it as a 5 A supply (explodes at about 5.6 A, for example a short circuit). Schematic view: a circle with the symbol of the chosen waveform.
- **LED and capacitors stand up.** In the Picture view the LED and the four capacitor types are drawn as standing parts with their two legs bent out to the pins, like on a breadboard: a 5 mm LED with a dome, a flange with a flat cathode side and a halo that grows with the current; an electrolytic can with a silver minus stripe and the value printed on it; a ceramic disc, a tantalum bead and a film box. Their labels go to the other side of the pin line (`RADIAL` in `app.js`) and a press on the body selects the part (the old hit area was only the pin line). Resistors, diodes, inductors, batteries, switches and the AC source stay on the line between their pins like their real axial form.
- **How the generator is added without touching `core.js` and `editor.js`.** `instruments.js` registers kind `F` in the tables `T`, `PIN`, `TC`, `IC`, `TH` and in `PICKER`, and wraps `build()` (gives the source its own unknown), `step()` (sets the output of the waveform for the step and restores the set level after it, so labels, saves and undo show the set value), `pwr()`, `whyOf()` and `ui()` (the inspector). The picture is a list of the drawing steps of `pictures.js` (`FG.ops`). Presses are caught in the capture phase before the editor, with the editor's own checks first (a pin or a handle of the selected wire still go to the editor). The component fields `wf`, `ofs`, `f` and `val` are saved with the circuit like any other field.
- **`app.js`** (small changes): label side of the radial parts, no label for the generator in the Picture view (the display shows the values), the schematic symbol, the plus and minus marks on the generator, and `RADIAL`.
- **CI** gets an instruments check (`library/src/instruments-test.js`): waveforms (DC, sine, square, triangle with offset), the knob mapping and its limits, the display format, the hooks into `build()` and `step()`, the hit areas and the inverse of `lw()`, and drawing in every mode, dead and alive, in four rotations. The pictures check now also draws the standing LED and capacitors.
- **Cache:** `?v` raised for `version.js`, `app.js` and `pictures.js`; `instruments.js` is new. The help tips have an entry for the generator, translated from `instruments.js`.

**Verification**
- Not yet looked at in a browser. The checks prove that the logic runs, not how it looks or feels: the maintainer should try the knobs with a mouse and with a finger, the wheel, the four modes, rotating and moving the instrument, a short circuit, and the oscilloscope on a square wave, in both themes.

**Notes**
- The instrument is about 6.5 grid squares tall and stands above its pins, so wires can run behind it; the router does not know its body. Rotating it turns the whole instrument.
- No current limit (C.C) knob yet, and the output is ideal (no 50 ohm output resistance). Frequencies above about 1 kHz need the time step set to Slow (10 us) to have enough samples per period.
- Moving the radial parts' labels only changes the Picture view; in the schematic view labels are where they were.
- The generator and the new looks are not catalog data; the radial looks are lists in `pictures.js` and the generator is code in `instruments.js`.
- Later versions: this generator became the power supply (v1.21.0); the function generator was rewritten in v1.23.0.

---

## 2026-12-18: v1.17.0, realistic pictures for every component
**Changes** (branch `feature/part-looks`; new: `library/src/pictures-test.js`; changed: `assets/js/pictures.js`, `assets/js/partcheck.js`, `library/parts/packages/TO92.json`, `library/parts/packages/TO220.json`, `library/parts/kinds/bjt.json`, `library/parts/kinds/mosfet.json`, `assets/js/parts.js` (generated), `assets/js/version.js`, `index.html`, `.github/workflows/ci.yml`, `library/parts/IMPORT.md`, `LOG.md`)
- **Picture view looks like the real parts.** Gradients, rim lights, gloss, outlines and soft drop shadows replace the flat shapes. Resistor: tan body with colour bands wrapped in cylinder shading. LED: glass dome with a radial gradient, flat cathode edge, highlights and a halo that grows with the current. Diodes: black epoxy with a silver cathode band; the 1N4148 is an amber glass body. Battery: dark casing with a red band, a metal terminal, a gloss and the voltage printed on it. AC source: bezel with a glowing sine. Capacitors: blue electrolytic can with a silver minus stripe and the value printed, orange ceramic disc, yellow tantalum bead with a dark plus stripe, red film box. Inductor: copper winding. Switch: housing with a metal lever and ball that moves with the state. Transistors: legs that converge towards the body like a real TO-92, black body with a rounded end, rim light and gloss, brushed metal tab with a hole on the TO-220, and a print with the code and the type (NPN, PNP, N-MOS, P-MOS).
- **Richer picture language** (same validated steps, more of them): gradient fills (linear and radial), outlines (`stroke`), `ellipse`, `polygon`, `polyline`, `line`, `leads` (two leads for two-pin parts), `bend` and `spread` on `legs`, `bold` and `@type` on `text`, `glow` for halos; up to 40 steps. The package pictures of TO-92 and TO-220 use them. Parts and packages can use all of it; the limits are checked by `checkDrawing()` in `partcheck.js` in the build, the browser import and the issue submissions.
- **One renderer for everything.** `pictures.js` now draws the transistors from data and builds the other components from lists of the same steps, so moving those lists into catalog files later needs no new renderer. Pin positions, body areas, labels and hit areas are unchanged. The built-in drawing in `app.js` is still the fallback, and the first error is logged to the console once.
- **CI** gets a pictures check (`library/src/pictures-test.js`): it loads `pictures.js` with a recording canvas and draws every component, transistor code, capacitor type, LED on and off and switch state in four rotations, and fails when a drawing throws or draws nothing.
- **Docs:** the steps, keys, limits and an example in `library/parts/IMPORT.md`.
- **Cache:** `?v` raised for `version.js`, `parts.js`, `partcheck.js` and `pictures.js`.

**Verification**
- Looked at in the browser by the maintainer after the deploy (both themes): the looks were found good. The LED was still drawn on the pin line like a schematic symbol; that is changed in v1.18.0.

**Notes**
- The pictures of the non-transistor components are not catalog data yet; they are lists in `pictures.js`.
- The schematic view is unchanged, and a new package still needs simulator code.

---

## 2026-12-17: v1.16.0, part pictures from data (PR #12)
**Changes** (new: `assets/js/pictures.js`; changed: `assets/js/partcheck.js`, `library/src/catalog/catalog.js`, `library/parts/kinds/bjt.json`, `library/parts/kinds/mosfet.json`, `library/parts/packages/TO92.json`, `library/parts/packages/TO220.json`, `assets/js/parts.js` (generated), `assets/js/version.js`, `index.html`, `library/parts/IMPORT.md`, `library/parts/README.md`, `LOG.md`)
- **Pictures are data.** In the Picture view a transistor is now drawn from a list of drawing steps (`legs`, `box`, `circle`, `text`) instead of fixed code. The default picture is the `drawing` in the package file; the TO-92 and TO-220 pictures moved from `app.js` into `packages/TO92.json` and `TO220.json` with the same shapes and colours. A part can replace it with its own optional `drawing` field (new in the `bjt` and `mosfet` kinds), for example another body colour or text. Coordinates are pixels in the part's own frame (x along the legs, y across them, legs at -24, 0 and 24); text stays upright when the part is rotated.
- **`assets/js/pictures.js`** (new, loaded after `app.js`) wraps `real()` and draws the steps of the part or its package. `app.js` is unchanged and its built-in drawing is the fallback when a drawing or `PARTSCHEMA` is missing or anything goes wrong.
- **Validation.** `checkDrawing()` in `partcheck.js` allows only the four steps with bounded numbers, colours (`#rgb`, `#rrggbb`, `rgba()`) and text (`@code` or up to 16 plain characters), at most 24 steps and exactly one `legs` step. The same code runs in the build, the CI check, the browser import and the issue submissions, so a picture can only carry shapes. New `validatePackage()` checks package files, including their drawing.
- **Component files keep colours intact.** `jsonVal()` in `catalog.js` no longer adds spaces inside strings, so a colour like `rgba(255,255,255,.12)` survives when proposals, the review marker or a submission rewrite a component file.
- **`parts.js`** carries the package pictures in `PARTSCHEMA`; the part pictures travel in `PARTDB` like any other field.
- **Docs:** *A picture of your own* in `library/parts/IMPORT.md` (steps, limits, example) and updated `library/parts/README.md`.
- **Cache:** `?v` raised for `version.js`, `parts.js` and `partcheck.js`; `pictures.js` is new.

**Verification**
- The catalog-build workflow validated the new package drawings and regenerated `parts.js`, which also runs the `partEntry` check. The picture in the browser still has to be looked at by the maintainer after the deploy: BC547 (TO-92) and IRF540N (TO-220) should look exactly as before.

**Notes**
- Only transistors have data pictures. LEDs, diodes and capacitors are still drawn by code from the colour or type, and the schematic symbols follow the pin order.
- A new package is still not data only: the simulator needs to know where its label sits and how far wires keep away (`core.js`, `app.js`), so only `TO92` and `TO220` are accepted.

---

## 2026-12-17: One log file again; version and cache rules at the end
**Changes** (`LOG.md`; removed: `LOG-ARCHIVE.md`)
- **One log.** The entries of the archive (2026-11-21 to 2026-11-29, v0.1.0 to v1.12.0) are back in this file, below the 2026-12-01 entries, and `LOG-ARCHIVE.md` is deleted. The line about the archive in the rule at the top is gone.
- **Original format.** The rule at the top is back to its original wording, plus one line that points to the rules at the end of this file. The *Releases* table and the longer rule paragraphs added on 2026-12-16 are removed; the version of a release is the one in its entry heading.
- **New short section** *Rules for versions and cache* at the very end of this file.
- The entries for v1.14.0 and v1.15.0 that were missing stay.

**Notes**
- Nothing checks automatically that a visible change bumps `APP_VERSION` or that the log names it. A CI step that compares `APP_VERSION` with the newest versioned entry could enforce the second half.
- The split into two files is still in git history (v1.13.0 entry).

---

## 2026-12-16: Cache-busting fix for v1.15.0, live site address in the READMEs
**Changes** (pushed to `main`; `index.html`, `README.md`, `README.id.md`, `LOG.md`)
- **Cache-busting.** The v1.15.0 release changed `assets/js/version.js` and `assets/js/userparts.js` but left their `?v=20261213` in `index.html`. The live site is served from InfinityFree and browsers cache scripts, so returning visitors could have kept the v1.14.0 files: badge `v1.14.0` and no *Send to catalog* button. Both links are now `?v=20261216`. The rule "raise `?v=` when a file in `assets/` changes" is now also in the rules at the end of this log and in the load-order comment in `index.html`.
- **Live address.** The READMEs said the live copy is on GitHub Pages. The live site is <https://getsimulated.page.gd>, uploaded by `deploy.yml` to InfinityFree over FTP. Both READMEs now name it in the overview and in quick start, and the hosting section lists InfinityFree first and GitHub Pages as an optional alternative (with the note that the FTP upload sometimes fails and can be started again with *Run workflow*).
- **READMEs brought up to date** with v1.13.0 to v1.15.0: a *Parts library* row in the features table; `version.js`, `partcheck.js` and `userparts.js` in the repository layout and the load order; the *Without touching the repository* paragraph under *Adding a part*; roadmap item for importing parts ticked, and a new item for pictures per part and packages as data. `README.id.md` mirrors every change.

**Notes**
- The live site could not be opened by an automated check (it answers automated requests with bot protection), so the result of the deploy was looked at in a browser by the maintainer: *Send to catalog* and the submission flow worked.

---

## 2026-12-16: v1.15.0, send parts to the public catalog (PR #11)
**Changes** (new: `.github/ISSUE_TEMPLATE/part-request.yml`, `.github/workflows/part-submissions.yml`, `library/src/parts/submit.js`; changed: `assets/js/userparts.js`, `assets/js/version.js`, `library/parts/IMPORT.md`)
- **Send to catalog.** Each part in *My parts* has a button that opens the GitHub issue form *Submit a part* with the part file already filled in (a GitHub account is needed).
- **Automatic handling.** `part-submissions.yml` runs when such an issue is opened or edited (title starts with `[Part]`). `submit.js` reads the issue text only as data (through an environment variable, never run), validates it with the same rules as the simulator (`partcheck.js`) and writes the component with `proposed: true` and a `_source` (issue number and author). The workflow then rebuilds the catalog, runs `build.js --check` and the solver checks (`check.js`), commits to `main`, starts the deploy and closes the issue with a comment. A problem is posted as a comment and the issue stays open; editing the issue checks it again.
- **Safety limits.** At most 5 parts per issue and 10 submitted parts per day for the whole repository (`library/data/submissions.json`). `reviewed` and `proposed` set by the sender are dropped; a code already in the catalog is refused. Text from the submission is quoted in a code block in comments, so it cannot become a link or a mention.
- **Docs:** `library/parts/IMPORT.md` describes the flow and the limits.

**Notes**
- Needs the repository setting Actions > General > Workflow permissions > Read and write permissions. The label `part-request` is optional; the workflow filters on the title.
- Tested end to end by the maintainer after the merge (a part sent from the Parts library was added to the catalog); see the entry above for the cache fix that was needed to see the release on the live site.
- Submitted parts are published without a person looking at them, so they are marked `proposed` (not checked against a datasheet) until a maintainer marks them `reviewed`.
- Adding a part this way is a data change and does not bump the version.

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
- **Log split.** Entries before 2026-12-01 moved to `LOG-ARCHIVE.md` so that this file stays short. (Merged back into this file on 2026-12-17.)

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
- (Replaced by an lftp upload on 2026-12-27, see v1.22.1 to v1.22.3.)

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
- Transistor leg orders and parameters in the catalog were entered from memory and are not verified against datasheets, including the gain ranges and groups. Thermal limits are rough estimates for teaching. Parts added by the proposal job or submitted through the Parts library stay `proposed` until a maintainer checks them against a datasheet and marks them `reviewed`.
- No reverse breakdown for LEDs and diodes, no Early effect, no junction capacitance, no MOSFET body diode, no Vceo/Vds ratings.
- Wire bends are not checked against other components; changing a transistor code on a wired circuit can silently miswire it. The router does not know the body of the standing LED and capacitors or of the bench instruments (function generator, power supply), which stand above their pins.
- The generator's BJT and MOSFET patterns are fixed to BC547 and BS170; parameters outside the tested examples are protected only by guard rails.
- The knowledge pack is not loaded by the simulator; Wikipedia is the only fact source. The catalog covers only kinds the solver knows (bipolar and MOSFET transistors, diodes, LEDs, capacitors) and TO-92 / TO-220 packages. Parts can be imported in the browser and submitted to the catalog, and transistors can carry their own picture; the pictures of the other components are lists of the same steps inside `pictures.js` (not catalog data yet), and a new package needs simulator code.
- The bench instruments are code, not catalog data (`instruments.js`, `psu.js`). Their outputs are ideal (no 50 ohm output resistance); the function generator limits each channel to 0.2 A and the power supply has a current limit (C.C) of its own. Above about 1 kHz the time step has to be set to Slow. The oscilloscope reads one signal (the selected component; channel 1 of the generator). There is no multimeter yet; `fmt(x, 'V', true)` gives exact values for it.
- Imported parts live in one browser only and need a page reload; submitted parts are published automatically without a person looking at them (see the v1.15.0 entry for the limits).
- The look and the feel of the Picture view and of the knobs can only be judged in a browser; the CI checks prove that every drawing runs and that the logic is right, not that it looks right. CI does not test `deploy.yml` or the script in the head of `index.html`.
- Values below 1 uV or 0.1 nA come from rounding in floating nodes (for example behind a switched-off output); the setting *Show very small values* hides them when it is turned off.

---

## Rules for versions and cache
- **Version:** `APP_VERSION` in `assets/js/version.js` (the badge in the header). Every change users can see bumps it: minor (1.x.0) for a feature, patch (1.x.y) for a fix, major (x.0.0) for a change that breaks saved circuits or parts.
- **In the log:** put the version in the entry heading, `## DATE: vX.Y.Z, title`.
- **No version** for changes without a visible effect: documents, workflows, tooling, and data-only changes (parts added or marked as reviewed, knowledge refresh).
- **Cache:** since v1.22.3 nobody raises `?v=` by hand. `deploy.yml` replaces every `?v=...` after `assets/.../name.js` in `index.html` by a fingerprint of that file (the first 10 characters of its SHA-1) when it uploads, `.htaccess` makes browsers ask the server every time, and the script in the head of `index.html` repairs a stale cache once. Keep the form `assets/.../name.js?v=something` in `index.html` so the workflow can find it. (The values in the repository are only placeholders.)
- **Deploy:** the upload goes through `deploy.yml` (lftp): `assets/` first, then `index.html` and `.htaccess`, with a size check after each step. To repair a broken server, run the workflow by hand with `clean_slate` ticked.
