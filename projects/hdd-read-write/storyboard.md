# Storyboard: How HDD Read/Write Heads Work (`hdd-read-write`)

- **Project**: `hdd-read-write`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `continuous-flow`
- **UI Preset**: `classic-boxed` *(retro dark-navy bordered panels + 5-tab bar — distinct from `minimal-kinetic` & `blueprint-plate`!)*
- **Research & Fact-Check Gate**: `./research.md` · `./facts.json`
- **Date**: `2026-12-22`
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **HUD Language**: `en` (pure ASCII 5×7 bitmap font)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15–0.24`)

---

## 0. Planning Brief & Dual-Stage Metaphor
- **Target Model**: 7,200 RPM Desktop PMR Hard Disk Drive (`8.33 MS / REV`, `120 rev/s`).
- **HUD Tabs (`classic-boxed`, 49px/tab budget)**: `SPIN` (`27px`) · `FLOAT` (`34px`) · `SEEK` (`27px`) · `READ` (`27px`) · `WRITE` (`34px`) — ZERO overflow!
- **Dual-Stage 3D Cutaway**:
  - **Stage A (Macro Platter & VCM, `X ≈ 0`)**: Shots 1, 2, 4, 7, 8 — spinning platter (`CW` from `+Z`), spindle hub, concentric tracks, copper VCM coil + magnet yoke swinging the actuator arm cleanly over track radius `R ∈ [2.7, 5.9]`.
  - **Stage B (Magnified Nano Cross-Section, `X = +36`, `NOT TO SCALE`)**: Shots 3, 5, 6 — slider-local side elevation viewed from right of the arm facing platter center (`leading tip = +X`, `trailing pivot = -X`). Platter layers and entrained air sweep right-to-left (`+X -> -X`) beneath the stationary tapered slider (`TMR READ` upstream `+X`, `WRITE COIL` downstream `-X` trailing edge; exaggerated horizontal spacing).
- **Real-Speed Honesty**: `120 Hz` (`4.0` revs/frame @ `30fps`) disclosed via pure-ASCII `{ mode: 'REAL', text: '7200 RPM STROBE' }` + translucent platter motion-blur ring.

---

## 1. 3-Act Structure
1. **Act 1 — Opening Hook (`0.0–3.0s`)**: Wide establishing Stage A cutaway (`Z=56`) -> **`120`** `SPINS` / `A SECOND.` -> **`HOW?`**
2. **Act 2 — Continuous-Flow Spatial Breakdown (`3.0–34.8s`, `0.00 -> 8.33 MS`, 1 full continuous revolution!)**:
   - `SPIN` (`3.0–8.5s`, Stage A): `7,200 RPM` spindle motor spins platter CW (`dθ/dt < 0`)
   - `FLOAT` (`8.5–15.0s`, **Stage B Nano Cut**): Tapered slider floats on **`~5-10 NM AIR GAP`** hydrodynamic cushion (`NOT TO SCALE`)
   - `SEEK` (`15.0–21.5s`, Stage A): Copper **VCM coil** pivots actuator arm radially across tracks (`Lorentz force`)
   - `READ` (`21.5–28.0s`, **Stage B Nano Cut**): Separate **TMR Read Sensor** detects vertical `FLUX N/S` transitions via quantum tunneling
   - `WRITE` (`28.0–34.8s`, **Stage B Nano Cut**): **Inductive Write Coil & Pole** fires glowing amber flux loop down through **`SUL` mirror** to flip vertical PMR domains!
3. **Act 3 — Strobe Showcase & Finale (`34.8–40.0s`)**: Back to Stage A -> **`7200 RPM STROBE`** + **`RPM 7200`** counter -> zoom-out finale **`PMR HARD DISK DRIVE` / `120 REVS A SECOND`**.

---

## 2. Kinematic & Coordinate Contract

| Item | Locked Coordinates / Values | Notes |
| :--- | :--- | :--- |
| **Stage A Platter** | Center `(-1.6, 0.4, 0.0)`, `R = 6.6`, spindle hub `R = 1.65` | `rotation.z = platterAngle` strictly decreasing (CW from `+Z`) |
| **Stage A VCM Pivot** | `(6.6, -5.2, 0.55)` (`9.93` from platter center, clear of `R=6.6`!) | Upper `-alpha` branch `armAngle ∈ [109.72°, 130.33°]`; rear copper coil sweeps `289.72°–310.33°` symmetrically inside magnet yoke at **`300.0°` (`(8.0, -7.6, 0.4)`)**; `L_arm = 8.95`, `R ∈ [2.7, 5.9]` |
| **Stage B Nano Cross-Section** | Centered at `X = +36.0, Y = 0.0, Z = 0.0` (slider-local view: `+X` leading, `-X` trailing) | Platter layers & entrained air sweep right-to-left (`+X -> -X`) beneath stationary slider |
| **Stage B Vertical Layers (`Y`)** | Substrate `[-3.2, -2.1]`, **`SUL` mirror `[-2.1, -1.4]`**, Hard PMR `[-1.4, -0.6]`, **Air Gap `[-0.6, +0.25]` (`0.85`!)**, Slider `[+0.25, +3.6]` | Slider bottom `+0.25` strictly above platter top `-0.6` (`gap = 0.85`, ZERO contact!) |
| **Stage B Transducers** | **`TMR_READ` upstream (`X = 36.2`)**, **`WRITE_COIL` downstream trailing edge (`X = 34.8`)** | Separate elements; horizontal spacing exaggerated for pixel clarity |
| **Bounds (`project.json`)** | `armSweep ∈ [0, 1]`, `airGapHeight ∈ [0.6, 1.0]`, `writePulse ∈ [0, 1]`, `readPulse ∈ [0, 1]`, `seekActive ∈ [0, 1]` | Enforced across all 1,201 frames |

---

## 3. Shot-by-Shot Visual Composition Sheet (`270×480`, `fov=40°`, `classic-boxed` safe zone: `x:6..264, y:70..420`)

| Shot | Window (s) | Badge / Title | Bottom Stage | Camera `pos` -> `look` (`fov`) | Callouts (Max 3) | No-Text Causal Proof | Synced SFX |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.0–3.0` | `mode:'REAL'`, `7200 RPM STROBE` / Intro (`120` `SPINS` `A SECOND.`) | Hidden | `(0.8, -0.6, 56)` -> `(0.6, -0.8, 0)` (`40°`): `W=22.9` | `PLATTER`, `VCM_ARM` | Platter spins smoothly beneath hovering actuator arm | Spindle whine spinning down |
| 2 | `3.0–8.5` | `SLOW-MO 1/N` / `SPINDLE MOTOR` + `7,200 RPM (8.33 MS/REV)` | `SPIN` (`0.00–1.67 MS`) | `(-1.6, 0.4, 42)` -> `(-1.6, 0.4, 0)` (`40°`): `W=17.2` | `SPINDLE`, `PLATTER` | Spindle rotates platter & concentric tracks CW | Smooth brushless motor hum |
| 3 | `8.5–15.0` | `SLOW-MO 1/N` / `AIR BEARING SLIDER` + `FLIES 5-10 NM (NOT TO SCALE)` | `FLOAT` (`1.67–3.33 MS`) | `(36.0, 0.2, 26)` -> `(36.0, -0.2, 0)` (`40°`): `W=10.6` | `SLIDER`, `AIR GAP`, `PMR LAYER` | Tapered ski compresses cyan air wedge, floating clear of moving platter | Crisp laminar air whoosh |
| 4 | `15.0–21.5` | `SLOW-MO 1/N` / `VOICE COIL MOTOR` + `LORENTZ FORCE SEEKS TRACK` | `SEEK` (`3.33–5.00 MS`) | `(3.2, -3.2, 46)` -> `(2.0, -2.6, 0)` (`40°`): `W=18.8` | `VCM COIL`, `VCM ARM`, `SLIDER` | Energized copper coil swings actuator arm cleanly across platter tracks | Sharp voice-coil seek clicks |
| 5 | `21.5–28.0` | `SLOW-MO 1/N` / `TMR READ SENSOR` + `FLUX TRANSITIONS (NOT TO SCALE)` | `READ` (`5.00–6.67 MS`) | `(36.2, 0.0, 22)` -> `(35.8, -0.4, 0)` (`40°`): `W=9.0` | `TMR READ`, `FLUX N/S` | Vertical N/S grains sweep beneath upstream TMR MTJ triggering cyan read pulses | Crisp digital read pings |
| 6 | `28.0–34.8` | `SLOW-MO 1/N` / `INDUCTIVE WRITE` + `SUL MIRROR (NOT TO SCALE)` | `WRITE` (`6.67–8.33 MS`) | `(35.2, 0.2, 24)` -> `(35.5, -0.4, 0)` (`40°`): `W=9.8` | `WRITE COIL`, `SUL LAYER`, `FLUX N/S` | Amber flux loop plunges through recording layer, mirrors in `SUL`, flips domain polarity! | Low inductive pulse hum + flip click |
| 7 | `34.8–37.4` | `mode:'REAL'`, `7200 RPM STROBE` | Hidden, Counter `RPM` / `7200` | `(0.8, -0.6, 52)` -> `(0.6, -0.8, 0)` (`40°`) | `SLIDER_MACRO` | Translucent strobe blur ring + rapid VCM seeking | High-speed 120Hz spindle hum + rapid seek chatter |
| 8 | `37.4–40.0` | `mode:'REAL'`, `7200 RPM STROBE` / `PMR HARD DISK DRIVE` + `120 REVS A SECOND` | Hidden | `(0.8, -0.6, 56)` -> `(0.6, -0.8, 0)` (`40°`) | None | Clean full-drive resolve | Synthwave resolve + spool down |

---

## 4. 3D Anchor List (`hddReadWriteModel.js`, 12 Anchors)

| Anchor Name | Attached Part | Local Coords `(x, y, z)` | Active Shots |
| :--- | :--- | :--- | :--- |
| `PLATTER` | Stage A spinning PMR platter | `(-5.2, 3.2, 0.3)` | Shot 1, 2 |
| `SPINDLE` | Stage A brushless spindle hub | `(-1.6, 0.4, 0.7)` | Shot 2 |
| `VCM_ARM` | Stage A actuator arm mid-beam | parented to `armGroup` (`x=4.5`) | Shot 1, 4 |
| `VCM_COIL` | Stage A copper voice coil | parented to `armGroup` (`x=-2.2`) | Shot 4 |
| `SLIDER_MACRO` | Stage A hovering slider tip | parented to `armGroup` (`x=8.95`) | Shot 4, 7 |
| `SLIDER` | Stage B magnified slider block | `(36.0, 2.2, 0.9)` | Shot 3 |
| `AIR_GAP` | Stage B glowing hydrodynamic cushion | `(36.0, -0.18, 0.9)` | Shot 3 |
| `TMR_READ` | Stage B upstream TMR MTJ read head | `(36.2, 0.8, 1.0)` | Shot 5 |
| `WRITE_COIL` | Stage B downstream trailing-edge write coil | `(34.8, 1.6, 1.0)` | Shot 6 |
| `PMR_LAYER` | Stage B Co-alloy hard recording layer | `(34.4, -1.0, 0.9)` | Shot 3 |
| `SUL_LAYER` | Stage B soft magnetic underlayer mirror | `(36.0, -1.75, 0.9)` | Shot 6 |
| `FLUX_DOMAINS` | Stage B vertical N/S magnetic pillars | `(36.0, -1.0, 1.0)` | Shot 5, 6 |
