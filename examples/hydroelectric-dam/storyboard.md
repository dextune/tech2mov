# Storyboard & Shot-by-Shot Composition Sheet: Hydroelectric Dam (`hydroelectric-dam`)

- **Facility Spec**: `100 M` net head (`9.8 BAR`), concrete gravity dam, `100 MW` high-specific-speed Francis reaction turbine (`113 m³/s`, `~90%` efficiency, $N_s = 300$, $H_s = 0\text{ m}$), `24`-pole `60 Hz` synchronous generator locked at **`300 RPM`** (`5.0 rev/s`, `200 ms/rev`)
- **Duration**: `40.0s` @ `30fps` (`1,200` frames)
- **Native / Output Resolution**: `270×480` -> `1080×1920` (`4×` nearest-neighbor)
- **UI Preset**: `thermal-telemetry` (re-themed declaratively into Hydro-Electric Telemetry: left bar **`HEAD 9.8 BAR`** cyan, right bar **`POWER 100 MW`** gold; `safeZone`: `x: 12..258`, `y: 72..414`)
- **Taxonomy**: `continuous-flow` (`HEAD · GATE · TURB · GEN · GRID`, strictly linear `5 REVS = 1,000 MS` @ `300 RPM`, `SLOW-MO 1/32` across Act 2)
- **HUD Language**: `en` (pure ASCII `FONT_5X7`)
- **BGM**: `BPM 90` 8-bit dark synthwave + hydro flow, hydraulic wicket-gate servo, turbine rumble & 60 Hz generator hum SFX

---

## 0. Coordinate Contract (Locked, `1 unit = 8.0 m`)

| Parameter | Locked Value | Verification Rule |
| :--- | :--- | :--- |
| **Upstream Reservoir** | `X: -11.5 .. -2.6`, `Y: -7.2 .. +9.0` (`ΔY = 12.5` = `100 m` net head above tailrace `Y = -3.5`) | Linear depth color gradient + horizontal hydrostatic depth pressure arrows |
| **Concrete Gravity Dam & Spillway** | Upstream wall `X = -2.6`, crest `X: -2.6 .. -1.1` at `Y = +9.8`, downstream slope `(-1.1, +9.8) -> (+2.6, -7.2)`; recessed spillway ogee sill at `Y = +7.4` with closed radial Tainter gate `Y: +7.4 .. +9.4` | Wide triangular base resists horizontal hydrostatic thrust; spillway gate holds back `+9.0` reservoir water |
| **Intake Gate & Pressurized Penstock** | Isolation intake gate at `(-2.35, +3.6, 0.0)` parked open (`gateLift = 1.0`); `+Z`-open penstock (`R_in = 0.85, R_out = 1.10`) inclined `(-2.5, +3.6, 0.0) -> (+3.2, -3.5, -2.25)` (`-51.2°` XY) into horizontal `-Z` tangential scroll inlet `(+3.2, -3.5, -2.25) -> (+5.2, -3.5, -2.25)` | Constant conduit velocity ($v = Q/A$) with linearly rising static pressure toward `9.8 BAR`; never intersects wicket ring, runner, or shaft |
| **Francis Turbine Pivot** | `TURB_CENTER = (+6.2, -3.5, 0.0)` ($H_s = 0\text{ m}$ at tailrace level), Scroll `R_in = 2.45 / R_out = 2.85` (1.56-unit clearance from dam slope), Wicket pivot ring `r = 1.95` (`8` CW-pitched vanes, half-chord `0.34`, `18°..50°`), Runner `r = 1.25` (**`13` curved blades** + brass/white phase stripe) | Swept inner tip `r_min = 1.704 -> 1.704 - 1.25 = 0.454 >= 0.30`; outer tip `r_max = 2.221 -> 2.45 - 2.221 = 0.229 >= 0.15`; `wicketOpen` bounded `[0.50, 1.00]` |
| **Submerged Diverging Draft Tube** | Axial exit `(+6.2, -4.4, 0.0)` (`R_in = 1.05`) -> 90° elbow `(+7.6, -5.6, 0.0)` -> diverging exit `(+11.2, -5.6, 0.0)` (`R_exit = 1.35`) into Tailrace (`Y = -3.5`, bed `Y = -7.2`) | Top lip `Y = -4.25 < -3.50` (`6 m` fully submerged air-tight seal); exit particles visibly slow down as area expands |
| **Shaft & Synchronous Generator** | Rigid vertical shaft `X = +6.2, Y: -3.5 .. +4.8` (`r = 0.42`, keyway stripe); `GEN_CENTER = (+6.2, +2.6, 0.0)`, 24-pole Rotor (core `r = 1.55`, pole-shoe outer tip `r = 1.95`, 2 contrasting spider arms + 1 phase marker), Stator `R_in = 2.30 / R_out = 2.95` | Pole-tip air gap `2.30 - 1.95 = 0.35 >= 0.30`; `shaftAngle` identical 1:1 on runner & rotor (`d(shaftAngle)/dt < 0`, strictly constant `300 RPM`) |
| **Transformer & Grid** | Step-up transformer at `(+9.6, +4.4, 0.0)` + high-voltage lines `(+9.6, +6.6) -> (+12.4, +8.4)` | Electric pulse density & stator glow scale smoothly with `powerMw` (`[45, 100]`) |

---

## 1. 3-Act Shot-by-Shot Composition Sheet

| Shot | Time (`s`) | Camera `[x, y, z] -> look [x, y, z]` | Stage / Fill | Max Callouts (Quadrant) | No-Text Causal Proof |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Hook** | `0.0–3.0` | `[0.5, 1.0, 66.0] -> [0.5, 0.8, 0]` | Full dam cutaway (`~89%` W, zero edge clipping) | `RESERVOIR` (mid-L, `y>105`), `POWERHOUSE` (bot-R) | `100 MEGAWATTS / FROM GRAVITY. / HOW?` — full cutaway flows continuously into glowing grid |
| **2. Hydrostatic Head** | `3.0–9.0` | `[-3.2, 1.6, 38.0] -> [-3.0, 1.4, 0]` | Reservoir + entire triangular dam wall (`~80%`) | `100M HEAD` (top-L), `GRAVITY WALL` (bot-R), `SPILLWAY` (top-R) | Horizontal pressure arrows grow linearly with depth (`DEPTH = PRESSURE / P = RHO G H (9.8 BAR)`), resisted by wide concrete base |
| **3. Intake & Penstock** | `9.0–15.5` | `[-0.2, 1.2, 26.0] -> [0.8, 0.4, 0]` | Tracking along pressurized steel penstock (`~76%`) | `INTAKE GATE` (top-L), `PENSTOCK` (bot-R) | Isolation gate parked fully open; steady-speed conduit flow pressurizes linearly toward `9.8 BAR` down to tangential scroll inlet |
| **4. Francis Turbine & Wicket Gates** | `15.5–22.5` | `[8.6, -1.6, 17.5] -> [6.2, -3.5, 0.0]` | 3D oblique macro on scroll, cyan vanes, 13-blade runner & elbow (`~78%`) | `WICKET GATES` (top-L), `FRANCIS RUNNER` (mid-R), `DRAFT TUBE` (bot-R) | Cyan wicket gates pivot open (`0.50 -> 1.00`, `45 -> 100 MW`) accelerating tangential swirl while runner stays **locked at 300 RPM** and discharges into submerged draft tube |
| **5. Synchronous Generator** | `22.5–29.0` | `[7.8, 3.0, 17.0] -> [6.2, 2.6, 0.0]` | 3D oblique macro on 24-pole rotor + spider + copper stator (`~76%`) | `24-POLE ROTOR` (top-L), `COPPER STATOR` (bot-R) | Rigid shaft spins 24 alternating magnets inside copper coils, driving golden electric pulses into busbars |
| **6. Grid & Pressure Recovery** | `29.0–34.8` | `[5.6, 1.4, 36.0] -> [6.2, 1.2, 0]` | Powerhouse + transformer + submerged tailrace (`~80%`) | `TRANSFORMER` (top-R), `TAILRACE` (bot-R) | Golden pulses shoot out high-voltage grid lines while calm slowed water exits the submerged diverging draft tube |
| **7. True Real Speed (`300 RPM`)** | `34.8–37.6` | `[0.5, 1.0, 64.0] -> [0.5, 0.8, 0]` | Full cutaway showcase (`~91%` W, zero edge clipping) | `300 RPM LOCKED` (mid-R) | Honest `REAL SPEED` (`300 RPM` = `5 rev/s`), forward-CW 13-blade runner + rotor spider arms, steady `100 MW` readout |
| **8. Finale** | `37.6–40.0` | `[0.5, 1.0, 68.0] -> [0.5, 0.8, 0]` | Pull-back establishing shot | *(none — clean title)* | `HYDROELECTRIC DAM` / `100 MW FROM GRAVITY` |

---

## 2. 3D Anchor Registry (15 Anchors)

| Anchor Name | Parent Object | Role |
| :--- | :--- | :--- |
| `RESERVOIR` | `root` | Upstream 100 m water column (`-7.2, +3.0, 0`) |
| `GRAVITY_WALL` | `root` | Triangular concrete gravity dam wall (`+0.2, -1.5, +1.0`) |
| `SPILLWAY` | `root` | Recessed crest spillway Tainter gate (`-1.5, +8.4, +0.6`) |
| `INTAKE_GATE` | `intakeGateMesh` | Vertical steel penstock isolation gate (`-2.35, +4.4, +0.5`) |
| `PENSTOCK` | `root` | Inclined pressurized steel conduit (`+0.6, 0.0, -0.4`) |
| `SCROLL_CASE` | `root` | Tangential spiral volute housing (`+4.0, -3.5, +0.6`) |
| `WICKET_GATES` | `root` | 8 CW-pitched pivoting cyan guide vanes (`+5.0, -3.2, +1.5`) |
| `FRANCIS_RUNNER` | `runnerGroup` | 13-blade mixed-flow runner (`+6.2, -3.5, +0.8`) |
| `DRAFT_TUBE` | `root` | Fully submerged diverging pressure-recovery elbow (`+7.6, -5.6, +0.4`) |
| `MAIN_SHAFT` | `shaftGroup` | Vertical rigid turbine-to-generator shaft (`+6.2, -0.4, +0.5`) |
| `ROTOR_POLES` | `rotorGroup` | 24-pole synchronous rotor with spider markers (`+6.2, +2.6, +1.4`) |
| `STATOR_COILS` | `root` | Cutaway copper stator windings (`+8.5, +2.6, +1.2`) |
| `POWERHOUSE` | `root` | Generator & turbine powerhouse assembly (`+6.4, -0.6, +1.5`) |
| `TRANSFORMER` | `root` | Step-up transformer & HV grid lines (`+9.6, +5.4, +0.4`) |
| `TAILRACE` | `root` | Calm downstream discharge river (`+10.5, -3.6, +0.5`) |
