# Storyboard: How Turbochargers Work (3D Cutaway v2.0)

- **Project**: `turbocharger`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `continuous-flow`
- **Research & Fact-Check Gate**: `./research.md` · `./facts.json`
- **Date**: `2026-12-22`
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **HUD Language**: `en` (pure ASCII 5×7 bitmap font)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15–0.24`)

---

## 0. Planning Brief & Continuous-Flow Metaphor
- **Target Variant**: Single-scroll automotive exhaust turbocharger with internal turbine-side bypass wastegate, bottom-hinged crank-arm pneumatic actuator, and oil-lubricated CHRA (fully-floating bronze journal bearings + compressor-end thrust bearing; water jacket omitted for cutaway clarity).
- **Bottom HUD Metaphor (`continuous-flow`)**:
  - All five zones operate **simultaneously and continuously**.
  - Bottom tabs use compact `<= 7`-char pure-ASCII labels fitting the `49px` 5-tab budget (`EXHAUST` `48px`, `TURBINE` `48px`, `SHAFT` `34px`, `COMP` `27px`, `BOOST` `34px`) — zero pixel overflow!
  - Time window across Act 2 (`3.0–34.8s`) spans **`2.00 MS` (`5 REVS @ 150K RPM`, `0.40 MS / REV`)** -> `SLOW-MO 1/16,000`, so the shaft spins **5 full continuous revolutions** (~1 rev/shot), the floating bronze bearings rotate **2 full turns** (`~146°` in Shot 4), and the `0.00 -> 2.00 MS` gauge ticks smoothly every ~4 frames (`totalLabel: "5 REVS (2.0 MS)"`).
  - Note on Shot 6 wastegate response: real pneumatic wastegates open over `~50–150 ms`; Shot 6 labels the valve action as `PRESSURE CONTROL` (demonstrating actuator linkage mechanics at exaggerated actuation response while shaft remains at continuous slow-mo).
- **Real-Speed Visual Honesty**:
  - `2,500 rev/s` exceeds the `30 fps` Nyquist limit (`15 Hz`) by `166×`. Act 3 renders fast strobe rotation + glowing radial motion-blur discs and uses pure-ASCII badge `{ mode: 'REAL', text: '150K RPM STROBE' }` (`hudCanvas.js` automatically draws the pixel play triangle when `mode === 'REAL'`).

---

## 1. 3-Act Structure
1. **Act 1 — Opening Hook (`0.0–3.0s`)**: Wide establishing cutaway (`Z=72`, full assembly span `22.8` units = `77%` of `29.5`-unit frustum width) contrasting hot cast-iron turbine (left) vs wider cold aluminum compressor (right) -> intro card **`2.5K SPINS A SECOND. HOW?`** -> smooth deceleration zoom into hot scroll.
2. **Act 2 — Continuous-Flow Spatial Breakdown (`3.0–34.8s`)**: Five spatial zones highlighted left-to-right during `5` continuous shaft revolutions (`2.00 MS`): `HOT SIDE: EXHAUST` -> `HOT SIDE: TURBINE` -> `CENTER: OIL CHRA` -> `COLD SIDE: COMPRESSOR` -> `CONTROL: BOOST + GATE`.
3. **Act 3 — High-Speed Strobe Showcase & Finale (`34.8–40.0s`)**: `{ mode: 'REAL', text: '150K RPM STROBE' }` with glowing radial motion-blur discs & live `1.8 BAR` boost gauge -> clean zoom-out finale.

---

## 2. Kinematic & Coordinate Contract (Single Locked Table — Shared Across Model, Timeline, `facts.json` & `project.json`)

| Item | Locked Coordinates / Values | Notes |
| :--- | :--- | :--- |
| **Compact CHRA & Shaft** | `Y = 0.0, Z = 0.0`, `shaftRadius = 0.56`, `chraHalfW = 3.2` (`X ∈ [-3.2, +3.2]`) | Heat shield at `X = -3.5`, compressor seal backplate at `X = +3.5` (zero empty gap) |
| **Dual-Film Floating Journals** | Bronze sleeves at `X = -1.7` and `X = +0.5` (`R_in = 0.64, R_out = 1.28`) inside `chraBoreR = 1.40` | Inner oil film `0.08`, outer oil film `0.12`; both sleeves rotate at `0.40 × shaftAngle` |
| **Compressor-End Thrust Bearing** | Stationary bronze thrust pad + rotating steel collar at `X = +2.35` (`X ∈ [+2.05, +2.65]`) | Leaves central gravity oil drain cavity (`X = -0.6, Y = -4.6`) completely open |
| **Radial-Inflow Turbine (Left)** | Wheel center `X = -5.4`, wheel `R = 4.05`, housing inner `R = 4.55` (clearance `0.50 >= 0.30`) | Inboard `-Z` tangential downward exhaust inlet (`X = -5.2, Y = +8.6 -> +3.8, Z = -3.4`); outboard `-X` downpipe (`X = -7.2 -> -11.4`) |
| **Backswept Compressor (Right)** | Wheel center `X = +5.4`, wheel `R = 4.55`, housing inner `R = 5.05` (clearance `0.50 >= 0.30`) | Outboard `+X` axial intake (`X = +11.4 -> +6.4`); backswept tips curve `+Z` at `+Y`; inboard `+Z` tangential upward boost outlet (`X = +5.2, Y = +4.2 -> +8.6, Z = +1.6`, cutaway open on `+Z`) |
| **Unified Rotation Sign** | `d(shaftAngle)/dt < 0` (CW viewed from `+X` compressor inlet) | Identical `dα/dt < 0` on shaft, hot spiral (`-Z` down -> `+Z` up), cold spiral (`+Z` up), and all `arc3D` arrows (`a0 > a1`) |
| **Bottom-Hinged Internal Wastegate** | Bypass channel branches `(-5.6, +3.6, -1.2)` leftward (`-X`) to poppet seat `(-8.2, +3.4, 0.0)` merging into downpipe (`X = -8.5 -> -11.4`). Cross-axis pivot locked BELOW seat at **`(-8.2, +2.2, 0.0)`**: flapper arm points `+Y` (`+2.2 -> +3.4`), external crank arm points `+Y` (`+2.2 -> +4.8`, `Z = +1.70`) | Boost pushes canister diaphragm (`X = +1.4, Y = +5.0, Z = +1.85`) **`-X`**, compressing `-X` spring and extending pushrod (`Y = +4.8, Z = +1.85`, clear of `-Z` inlet at `Z = -3.4`) **`-X`** -> **`+36°` CCW** torque swinging flapper **`-X`** into downpipe WITH exhaust backpressure |

---

## 3. Shot-by-Shot Visual Composition Sheet (270×480, `fov=40°`, `W = 0.4095·d`; Safe Zones: Top HUD `0–75px`, Stage `75–415px`, Bottom Bar `415–480px`)

| Shot | Window (s) | Speed Badge / Title (Pure ASCII) | Bottom Stage | Camera `pos` -> `look` (`fov`) & Width Check | Callout Quadrant Budget (All inside `[20..250, 75..415]`) | No-Text Causal Proof | Synced SFX |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.0–3.0` | `mode:'REAL'`, `150K RPM STROBE` / Intro Card | Hidden | `(1.5, 2.5, 72)` -> `(0, 0.6, 0)` (`40°`): `W=29.5` vs `22.8` span (`77%` fill) | Bottom-left (`HOT TURBINE`), Bottom-right (`COMPRESSOR`) | Hot orange left vs wider cold cyan right spinning together | Spool whine decelerating smoothly |
| 2 | `3.0–9.0` | `SLOW-MO 1/16,000` / `HOT SIDE: EXHAUST` + `GAS ENTERS BACK VOLUTE` | `EXHAUST` (`0.00–0.40 MS`) | `(-5.8, 3.8, 34)` -> `(-5.4, 1.8, 0)` (`40°`): `W=13.9` (`~68%` fill) | Top-right (`EXHAUST INLET`), Bottom-right (`HOT VOLUTE`) | Glowing gas drops down `-Z` tangent & sweeps UP across `+Z` cutaway | Cast-iron low exhaust pulse + gas rush |
| 3 | `9.0–16.0` | `SLOW-MO 1/16,000` / `HOT SIDE: TURBINE` + `INFLOW SPINS WHEEL CW` | `TURBINE` (`0.40–0.80 MS`) | **3D oblique** `(-1.6, 2.6, 30)` -> `(-6.8, 0.2, 0)` (`40°`): `W=12.3` (`~70%` fill; covers `-11.0..-2.5`) | Top-right (`INCONEL BLADES`), Bottom-left (`DOWNPIPE OUT`) | Radial inflow turns 90° out left downpipe while spinning wheel CW | Metallic turbine resonance + exhaust rush |
| 4 | `16.0–22.5` | `SLOW-MO 1/16,000` / `CENTER: OIL CHRA` + `FLOATING + THRUST BEARINGS` | `SHAFT` (`0.80–1.20 MS`) | **Tracking** `(-0.4..+0.8, 2.0, 24)` -> `(0.2, 0.3, 0)` (`40°`): `W=9.8` (`~70%` fill; covers `-4.5..+4.9`) | Top-left (`OIL FEED`), Bottom-left (`FLOATING BEARING`), Bottom-right (`THRUST PAD`) | Fast steel shaft rotates inside slower (`0.4×`) dual-film bronze sleeves + compressor-end thrust pad | Smooth hydrodynamic bearing hum + oil pulse |
| 5 | `22.5–28.8` | `SLOW-MO 1/16,000` / `COLD SIDE: COMPRESSOR` + `BACKSWEPT BLADES PUMP` | `COMP` (`1.20–1.60 MS`) | **3D oblique** `(1.8, 2.6, 31)` -> `(6.8, 0.2, 0)` (`40°`): `W=12.7` (`~72%` fill; covers `+2.0..+11.6`) | Top-left (`BACKSWEPT WHEEL`), Bottom-right (`COLD AIR IN`) | Cold cyan air pulled axially right (`+X`), flung CW radially outward | Clean centrifugal intake suction whoosh |
| 6 | `28.8–34.8` | `SLOW-MO 1/16,000` / `CONTROL: BOOST + GATE` + `BYPASS LIMITS TURBINE` | `BOOST` (`1.60–2.00 MS`) | Wide oblique `(-1.2, 4.6, 56)` -> `(-1.2, 2.6, 0)` (`40°`): `W=22.9` (`~80%` fill; covers `-11.5..+9.0`) | Far-left (`WASTEGATE`), Top-center (`ACTUATOR`), Far-right (`BOOST OUT`) | Boost pushes diaphragm `-X` -> crank arm pivots `+36°` CCW -> excess hot gas bypasses `-X` into downpipe | Metallic flapper clack + high-pressure **exhaust bypass roar/hiss** (zero BOV flutter) |
| 7 | `34.8–37.4` | `mode:'REAL'`, `150K RPM STROBE` | Counter (`1.8 BAR`) | `(1.2, 2.5, 62)` -> `(0, 0.8, 0)` (`40°`): `W=25.4` (`~86%` fill) | Top-right (`2,500 REV/S`) | Translucent radial motion-blur strobe rings + continuous full boost | Full-boost 150k RPM whine + wastegate steady bleed |
| 8 | `37.4–40.0` | `mode:'REAL'`, `150K RPM STROBE` / `TURBOCHARGER` + `CONTINUOUS FLOW POWER` | Hidden | `(1.5, 2.5, 72)` -> `(0, 0.6, 0)` (`40°`): `W=29.5` (`77%` fill) | None | Clean silhouette resolve | Synthwave resolve + spool down |

---

## 4. 3D Anchor List (`turbochargerModel.js`, 13 Anchors)

| Anchor Name | Attached Part | Local Coords `(x, y, z)` | Active Shots |
| :--- | :--- | :--- | :--- |
| `EXHAUST_INLET` | Rear `-Z` tangential exhaust inlet | `(-5.2, 7.2, -2.4)` | Shot 2 |
| `TURBINE_HOUSING` | Cast-iron turbine scroll | `(-5.4, -4.3, 1.5)` | Shot 2 |
| `TURBINE_WHEEL` | Inconel radial-inflow wheel | `(-5.4, 0.5, 1.8)` | Shot 1, 3 |
| `EXHAUST_OUTLET` | Axial downpipe exit (`-X`) | `(-10.0, -0.8, 0.9)` | Shot 3 |
| `SHAFT` | Central steel shaft | `(-0.4, 0.5, 1.0)` | Shot 4 |
| `JOURNAL_BEARING` | Floating bronze sleeve (left) | `(-1.7, -0.7, 1.3)` | Shot 4 |
| `THRUST_BEARING` | Compressor-end thrust pad/collar | `(2.35, -0.8, 1.2)` | Shot 4 |
| `OIL_FEED` | Top oil gallery feed port | `(-0.4, 4.1, 0.8)` | Shot 4 |
| `COMPRESSOR_WHEEL` | Backswept billet wheel | `(5.4, 0.5, 1.8)` | Shot 1, 5 |
| `AIR_INLET` | Axial cold intake bellmouth (`+X`) | `(10.2, -0.4, 0.9)` | Shot 5 |
| `BOOST_OUTLET` | Front `+Z` tangential boost pipe | `(5.2, 7.2, 1.5)` | Shot 6, 7 |
| `WASTEGATE` | Bottom-hinged bypass flapper (`-X`) | `(-8.4, 3.6, 1.0)` | Shot 6 |
| `ACTUATOR` | Pneumatic canister & crank arm | `(1.4, 5.4, 1.9)` | Shot 6 |
