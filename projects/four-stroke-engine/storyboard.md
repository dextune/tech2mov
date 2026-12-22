# Storyboard: How 4-Stroke Engines Work (DOHC 3D Cutaway)

- **Project**: `four-stroke-engine`
- **Title**: `How 4-Stroke Engines Work`
- **Date**: `2026-12-20`
- **Mode**: `Mode B — Topic-based Co-design Scenario`
- **HUD Language**: `en` (English 5×7 bitmap font)
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15~0.24`, 0 peak clipping)
- **Cycle Spec**: `6,000 RPM` = `100` rev/s = `50 EXPLOSIONS A SECOND` = 1 cycle (`720°`) `20.0 MS` (`INTAKE · COMPRESS · POWER · EXHAUST`)

---

## 0. Planning Gate

- **Target Mechanism**: Single-cylinder DOHC (Dual Overhead Camshaft) 4-stroke gasoline internal combustion engine
- **Core Physical Fidelity**:
  1. **Exact slider-crank kinematics (no approximation)**: `y_pin = -5.2 + R·cos(θ) + √(L² - (R·sin(θ))²)` (`R=2.0`, `L=6.2`)
  2. **2:1 cam-to-crank reduction ratio**: While the crankshaft turns `720°` (2 revolutions), the DOHC intake/exhaust camshafts and 24T sprockets turn exactly `360°` (1 revolution) (`camAngle = crankAngle * 0.5`)
  3. **Zero valve-to-piston collision guarantee**: At max valve lift `0.85`, lowest valve head is `Y = 4.25 > 4.10` (TDC piston crown) -> `0` interference across entire cycle
  4. **Consistent right-handed rotation sign**: Clockwise rotation (`rotation.z = -θ`) matches the yellow HUD rotation arrow (`a0 > a1`, decreasing angle) 1:1

---

## 1. Coordinate Contract

| Item | Reference Coordinates / Values | Notes |
| :--- | :--- | :--- |
| Cylinder cutaway | Inner `R=2.15`, outer `R=2.75`, `Y ∈ [-2.35, +5.15]` | `createCutawayTube` + `rotateZ(+PI/2)` -> **`+Z` front fully open / `-Z` rear wall retained** |
| Crankshaft center | `(0.0, -5.2, 0.0)`, `R = 2.0`, `L = 6.2` | Clockwise rotation `rotation.z = -theta` (`0°=TDC`, `720°=1 cycle`) |
| Crank pin | `px = R·sin(θ)`, `py = -5.2 + R·cos(θ)` | Counterweight R `2.58` vs crankcase inner R `3.16` (clearance `0.58 >= 0.30`) |
| Piston stroke | TDC `y_pin=+3.0` (crown `+4.10`), BDC `y_pin=-1.0` (crown `+0.10`, skirt `-2.10`) | Combustion roof `Y=+5.10` -> TDC clearance `1.00` |
| Connecting rod | Big end `(px, py, 0)` -> small end `(0, y_pin, 0)`, angle `atan2(px, y_pin - py)` | Exact length `L=6.2` preserved |
| DOHC camshafts | Intake `(-1.55, +8.5, 0)`, exhaust `(+1.55, +8.5, 0)` | Egg-shaped cyan cam lobes (`#35e4f5`), `camAngle = crankAngle * 0.5` |
| 2:1 timing gears | Crank `R=0.72 (12T)`, cam `R=1.44 (24T)`, `Z=-1.48` | Gap between cam gears `0.22`; 28 moving chain links synchronized |
| Intake / exhaust valves | Intake `X=-1.35` (`710..720°, 0..205°`), exhaust `X=+1.35` (`515..720°, 0..10°`) | Lift `0..0.85`, lowest `Y=4.25 > 4.10`, blue spring (`#4ca4ff`) compression `scale.y ∈ [0.48, 1.0]` |
| Spark plug | `X=0.0`, `Y ∈ [5.10, 7.60]` (ground electrode lowest `Y=4.90`) | `crankDeg ∈ [352..374]` cyan-white electric arc + `sparkLight` |
| Voxel particles | `140` deterministic `mulberry32` cubes + `combustionLight` | Intake (cyan/blue) -> compression (cyan-gold) -> explosion (white-yellow/orange/red) -> exhaust (orange/gray) |

---

## 2. Full 3-Act & Detailed Sequence Timeline

| # | Window (s) | Speed Badge | Title / Intro Card | Bottom Stage & MS | Camera Framing | Core Mechanical Action | Callouts & Arrows | Synchronized SFX |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.00–3.00` | `REAL SPEED` -> auto `SLOW-MO 1/N` | *(Intro card)* `50 EXPLOSIONS A SECOND.` + `1.1s` `HOW?` | Hidden | Three-quarter full shot (`-11.5, 4.2, 34.5`) -> oblique 3D zoom to intake valve | Decelerates exactly `6.0` cycles from high speed and stops jump-free at `t=2.60s` TDC (`0°`) | - | 6-cycle decelerating engine pulses + TDC stop click (`2.58s`) |
| 2 | `3.00–10.50` | `SLOW-MO 1/N` *(auto diff)* | `1. INTAKE: CAM OPENS` / `AIR-FUEL DRAWS IN` | `INTAKE` (`0.00→5.00 MS`) | **Oblique 3D close-up** (`-8.2, 7.6, 16.4`) -> track piston descent | Intake cam lobe depresses tappet & blue valve spring (`lift 0→0.85`), cyan air-fuel charge enters cylinder from left port | `INTAKE CAM`, `VALVE SPRING`, `INTAKE VALVE`, `INTAKE PORT`, `PISTON` + inflow/downward arrows | Intake cam click (`3.25s`), intake air whoosh (`4.20s`) |
| 3 | `10.50–17.50` | `SLOW-MO 1/N` *(auto diff)* | `2. COMPRESS: BOTH VALVES` / `SEAL AND SQUEEZE MIX` | `COMPRESS` (`5.00→10.00 MS`) | Side cutaway (`0.5, 2.2, 22.0` -> `0.8, 3.8, 17.8`) | Both valves fully sealed (`lift=0`), piston rises BDC->TDC to compress, particles crowd & shift blue->cyan-gold | `VALVES SEALED`, `CHAMBER`, `PISTON` + upward yellow arrow | Valve close click (`10.65s`), compression pressure tension riser (`11.50s`) |
| 4 | `17.50–20.60` | `SLOW-MO 1/7,700` *(auto diff)* | `3. POWER: SPARK PLUG` / `IGNITES THE MIXTURE` | `POWER` (`10.00→10.40 MS`) | **Spark plug extreme oblique 3D close-up** (`3.8, 5.6, 11.4`) | `crankDeg ∈ [352..374]` cyan-white electric arc discharge and central flame kernel ignition | `SPARK PLUG`, `ELECTRIC ARC` | Electric arc zap (`17.75s`, `18.20s`), slow-mo explosion boom (`19.20s`) |
| 5 | `20.60–27.00` | `SLOW-MO 1/N` *(auto diff)* | `BLAST SHOVES PISTON` -> `ROD SPINS CRANKSHAFT` | `POWER` (`10.40→15.00 MS`) | Track cylinder descent -> crankshaft close-up (`2.4, -3.0, 21.5`) | White-yellow->orange->red combustion bloom (`combustionLight` peak) drives piston down; connecting rod spins crankshaft CW | `COMBUSTION`, `PISTON`, `CON ROD`, `CRANKSHAFT` + downward line & **CW arc arrow** | Combustion rumble + crank drive click (`24.00s`) |
| 6 | `27.00–31.80` | `SLOW-MO 1/N` *(auto diff)* | `4. EXHAUST: CAM OPENS` / `HOT GAS SHOOTS OUT` | `EXHAUST` (`15.00→18.08 MS`) | Right oblique exhaust valve/port (`7.6, 6.2, 16.8`) | Exhaust cam lobe opens exhaust valve (`lift 0→0.85`), rising piston expels orange-gray exhaust gas through right port | `EXHAUST CAM`, `EXHAUST VALVE`, `EXHAUST PORT` + exhaust outflow arrow | Exhaust cam click (`27.30s`), hot exhaust hiss (`28.50s`) |
| 7 | `31.80–34.80` | `SLOW-MO 1/N` *(auto diff)* | `2:1 TIMING GEARS` / `SYNC CAMS TO CRANK` | `EXHAUST` (`18.08→20.00 MS`) | Full shot zoom-out (`-7.8, 2.6, 31.5`) | Visualizes 2:1 sync rotation (crank 12T 2 rev : cam 24T 1 rev) and moving chain links | `2:1 CAM GEAR`, `CRANK GEAR` + cam CW arc arrow | Timing gear mesh clicks (`32.10s`, `33.40s`) |
| 8 | `34.80–37.80` | `▶ REAL SPEED` | None | Counter (`CYCLES 0 → 122`) | Medium three-quarter view (`-5.8, 1.4, 31.0`) | Continuous-phase acceleration `4 → 50 cycles/s` (6,000 RPM), rapid combustion flashes & gear rotation | - | 4->50Hz continuous engine roar + 50Hz rapid combustion pulses |
| 9 | `37.80–40.00` | `▶ REAL SPEED` | `4-STROKE CYCLE` / `50 EXPLOSIONS A SECOND` | Counter (`CYCLES 122 → 126`) | Three-quarter full shot zoom-out (`-11.5, 4.4, 35.0`) | Continuous-phase deceleration settle and ending title display | - | Decelerating engine pulses + mechanical settle click (`39.35s`) |

---

## 3. 3D Anchor Registry (14 Registered)

| # | Anchor Name | Parent Object | Purpose |
| :-: | :--- | :--- | :--- |
| 1 | `PISTON` | `pistonGroup` | Points to piston crown/skirt |
| 2 | `CON_ROD` | `conRodGroup` | Points to center of H-beam connecting rod |
| 3 | `CRANKSHAFT` | `root` | Points to crankshaft center / crank gear |
| 4 | `INTAKE_CAM` | `intakeCamGroup` | Points to left DOHC intake cam lobe |
| 5 | `EXHAUST_CAM` | `exhaustCamGroup` | Points to right DOHC exhaust cam lobe |
| 6 | `INTAKE_VALVE` | `intakeValveGroup` | Points to intake valve head/stem |
| 7 | `EXHAUST_VALVE` | `exhaustValveGroup` | Points to exhaust valve head/stem |
| 8 | `VALVE_SPRING` | `intakeSpringGroup` | Points to compressing blue coil valve spring |
| 9 | `SPARK_PLUG` | `sparkPlugGroup` | Points to center spark plug ceramic insulator |
| 10 | `SPARK_GAP` | `sparkArcGroup` | Points directly to spark plug electrode gap electric arc |
| 11 | `COMBUSTION` | `root` | Points to center flame region of combustion chamber |
| 12 | `INTAKE_PORT` | `root` | Points to left (`-X`) intake port runner |
| 13 | `EXHAUST_PORT` | `root` | Points to right (`+X`) exhaust port runner |
| 14 | `TIMING_GEAR` | `intakeSprocket` | Points to rear 2:1 timing sprocket gear |
