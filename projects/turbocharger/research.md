# Engineering & Visual Anatomy Research: How Turbochargers Work (`turbocharger`)

> Mandatory Pre-Production Research Artifact (`[SOP 0.5] Gate 1`).  
> Must pass **Independent Adversarial Fact-Check (`Gate 2`)** before `v2.0` code implementation.

- **Date**: `2026-12-22`
- **Machine Taxonomy**: `continuous-flow` (steady-flow radial-inflow turbine + backswept centrifugal compressor rigidly coupled on a common shaft)
- **Target Variant**: Single-scroll automotive exhaust turbocharger with internal turbine-side bypass wastegate, pneumatic diaphragm actuator + crank-arm linkage, and oil-lubricated journal-bearing CHRA (hydrodynamic oil film & thermal oil cooling; water jacket omitted for cutaway clarity) with fully-floating bronze journal bearings and compressor-end thrust bearing.

---

## 1. Verified Physical & Operating Specifications (Primary Sources)

| Parameter | Verified Value / Range | Unit | Primary Source / Reference |
| :--- | :--- | :--- | :--- |
| Typical automotive shaft speed | `100,000 – 250,000` (featured: `150,000`) | `RPM` (`2,500 rev/s`, `0.40 MS/rev`) | DieselNet Turbocharger Fundamentals; MotoIQ Turbo Dynamics |
| Slow-mo reference window | `2.00` (`5.0` continuous shaft revolutions @ `150,000 RPM`) | `MS` (`0.40 MS / REV`) | Derived from `150,000 RPM` (`~1/16,000` slow-mo across `31.8s` Act 2) |
| Gasoline exhaust gas temp (EGT) | `900 – 1,050` | `°C` | Banks Power / BR-Turbo Wastegate Engineering |
| Manifold boost pressure | `0.8 – 1.8` gauge (`1.8 – 2.8` absolute) | `BAR` (featured peak: `1.8 BAR` gauge) | DieselNet / Garrett Performance Overview |
| CHRA oil feed pressure | `1.5 – 4.0` (vertical gravity drain) | `BAR` | DieselNet Hydrodynamic Lubrication; MotoIQ |
| Floating journal bearing speed | `~20% – 45%` of shaft RPM (featured: `40%`) | `% shaft ω` | GCG Turbochargers Floating Bearing Mechanics |
| Real-speed 30fps aliasing check | `2,500 Hz` vs `30 fps` (`83.3 revs/frame`) | `Nyquist = 15 Hz` | Physically aliased at 30fps -> disclose `150K RPM STROBE` + radial motion-blur discs in Act 3 |

---

## 2. Visual Anatomy, Proportions & Spatial Topology (Single Locked Coordinate System)

### Real-World Proportions (Model-to-Reality Ratio Check)
| Component Pair | Real-World Ratio | Model Target Ratio | Notes |
| :--- | :--- | :--- | :--- |
| Shaft Dia : Compressor Wheel Dia | `~1 : 9` to `1 : 11` | `1 : 8.1` (`R=0.56` vs `R=4.55`) | Compact steel shaft clearly legible at `270×480` |
| Turbine Wheel : Compressor Wheel | Compressor outer dia > Turbine outer dia | `4.05 : 4.55` (`0.89`) | Wider aluminum cold scroll vs compact cast-iron hot scroll |
| CHRA Axial Span : Wheel Dia | Compact central span (`~0.7–0.9×` wheel dia) | `6.4 : 9.1` (`0.70`, `X ∈ [-3.2, +3.2]`) | Heat shield at `-3.5`, compressor backplate at `+3.5` (flush assembly, zero empty shaft gap) |
| Floating Journal Dual Oil Films | Inner & outer hydrodynamic squeeze films | Inner `R=0.56..0.64` (`0.08`), Sleeve `R=0.64..1.28`, Outer `R=1.28..1.40` (`0.12`) inside `chraBoreR=1.40` | Both inner and outer blue oil films visible; sleeves rotate at `0.40 × shaftAngle` |
| Thrust Bearing Location | Compressor-end of CHRA (outboard of compressor journal) | Stationary bronze thrust pad + steel thrust collar at `X = +2.15..+2.65` | Leaves central oil drain sump (`X = -0.6..0.0`) unobstructed above vertical gravity drain |

### 3D Motion, Rotation Sign & Fluid/Force Flow Topology
- **Cutaway Section Plane**: `+Z` front open, `-Z` back wall intact.
  - Z-order rear-to-front: Blueprint grid (`-10.5`) -> Rear tangential exhaust inlet (`Z = -3.4`) & rear scroll back walls (`-4.5..-0.5`) -> Shaft, wheels, floating journal sleeves, compressor-end thrust bearing (`0.0`) -> Cut-face flanges & streamline particles (`+0.3..+1.3`) -> Front wastegate actuator canister, pushrod (`Z = +1.85`), and crank arm (`Z = +1.70`) with `>= 0.5` clearance from all pipes.
- **Unified Rotation Convention (Right-Hand Rule)**:
  - **Viewing from compressor inlet (`+X`) toward turbine (`-X`)**: **Clockwise (`CW`)** -> `rotorGroup.rotation.x = shaftAngle` **strictly decreases** (`d(shaftAngle)/dt < 0`).
  - Unit tangent along `(y, z) = (R cos α, R sin α)` with `dα/dt < 0`:
    - Back (`-Z`, `α = -π/2`): moves **DOWN (`-Y`)**
    - Bottom (`-Y`, `α = -π`): moves **FORWARD (`+Z`)**
    - Front (`+Z`, `α = +π/2`): moves **UP (`+Y`)**
    - Top (`+Y`, `α = 0`): moves **BACK (`-Z`)**
  - **Compressor Backswept Blades**: At top (`+Y`), CW motion moves toward `-Z`, so backswept outer tips curve **toward `+Z`** (trailing behind CW spin) for wider surge-to-choke stability.
- **Fluid / Force Vector Map (100% Tangential & Collision-Free)**:
  1. **Hot Exhaust Inlet & Radial-Inflow Turbine (Inboard `X = -5.4`)**:
     - Exhaust drops **downward (`-Y`)** down the vertical inlet duct placed **inboard and tangentially on the `-Z` rear side** (`X = -5.2, Y = +8.6 -> +3.8, Z = -3.4`), matching the `-Y` downward CW tangent on the `-Z` back wall!
     - Gas sweeps across the bottom and spirals **UP (`+Y`) across the open `+Z` front cutaway** (`dα/dt < 0`) radially inward (`R: 4.35 -> 1.55`) through the 10 curved Inconel blades, turning 90° to exit **axially left (`-X`)** through the downpipe (`X = -7.2 -> -11.4`).
  2. **Internal Wastegate Bypass & Locked Bottom-Hinge Kinematics (`Option A`, `+36°` CCW)**:
     - Internal bypass duct branches from the hot volute (`X = -5.6, Y = +3.6, Z = -1.2`) **leftward (`-X`)** to the poppet seat inside the turbine exit cone (`X = -8.2, Y = +3.4, Z = 0.0`), merging directly into the downpipe (`X = -8.5 -> -11.4`) — **never** toward the CHRA (`X > -5.5`).
     - **Locked Hinge Pivot (`Option A`)**: Cross-axis shaft pivot is fixed **BELOW** the poppet seat at **`(-8.2, +2.2, 0.0)`**. Both the internal flapper arm (`Y = +2.2 -> +3.4`, `Z = 0.0`) and external front crank arm (`Y = +2.2 -> +4.8`, `Z = +1.70`) point **`+Y`** above the pivot!
     - **Sign & Force Verification**: Boost pressure enters the `+X` chamber of the pneumatic canister (`X = +1.4, Y = +5.0, Z = +1.85`), pushes the diaphragm **`-X`** compressing the blue preload spring on the `-X` side, and extends the pushrod (`Y = +4.8, Z = +1.85`, cleanly clear of `-Z` exhaust inlet at `Z = -3.4`) **`-X`** against the crank arm (`r = (0, +2.6, 0)`): torque $\vec{r}\times\vec{F} = +LF\hat{z}$ (**`+36°` CCW** viewed from `+Z`), swinging the flapper **`-X`** into the downpipe (`X ≈ -8.9`) **in the exact same direction as `-X` exhaust backpressure**!
  3. **Cold Intake & Centrifugal Compressor (Inboard `X = +5.4`)**:
     - Ambient air enters **axially left (`+X -> wheel`, `X = +11.4 -> +6.4`)** into the compressor inducer, accelerates **CW (`dα/dt < 0`) radially outward** (`R: 1.4 -> 4.65`) off backswept exducer tips into the diffuser, moving **UP (`+Y`) on the `+Z` front tangent**, and discharges vertically upward through the inboard boost outlet pipe (`X = +5.2, Y = +4.2 -> +8.6, Z = +1.6` cutaway-open on `+Z`).
  4. **CHRA Hydrodynamic Lubrication**:
     - Pressurized oil (`1.5–4.0 bar`) enters top feed port (`X = -0.4, Y = +4.2`), distributes to rear journal (`X = -1.7`), front journal (`X = +0.5`), and compressor-end thrust bearing (`X = +2.35`), then falls freely through the unobstructed central drain sump (`X = -0.6, Y = -4.6`).

---

## 3. Common Misconceptions & Viewer Comment Traps (6 Verified Traps)

| # | Common Misconception / Trap | Physical Reality | How Our Visuals & Audio Avoid It | Status |
| :-: | :--- | :--- | :--- | :-: |
| 1 | Confusing **Wastegate** (hot exhaust side) with **Blow-Off Valve / BOV** (cold intake side) | Wastegate bypasses hot exhaust around the turbine into the downpipe; BOV vents cold intake boost on throttle lift. | Model wastegate on turbine exit cone bypassing leftward (`-X`) into downpipe; synthesize high-pressure exhaust bypass roar/hiss SFX (zero BOV flutter). | `☑` |
| 2 | Treating a turbocharger as a sequential 5-step reciprocating cycle | Turbochargers are continuous steady-flow machines; all zones operate simultaneously on every revolution. | Use `continuous-flow` taxonomy: `2.00 MS` (`5 REVS @ 150K RPM`), continuous rotation in every shot, spatial zone headers (`HOT SIDE`, `CENTER`, `COLD SIDE`, `CONTROL`), never numbered `1..5` cycle steps. | `☑` |
| 3 | Opposite swirl/rotation or non-tangential volute entry | Both wheels are locked on one shaft (`dα/dt < 0` CW from `+X`); exhaust must enter tangentially with CW swirl. | Place downward exhaust inlet on `-Z` back wall (`-Y` tangent), compressor discharge on `+Z` front wall (`+Y` tangent), unify `dα/dt < 0` on shaft, spirals, and `arc3D` arrows; assert in `assertions.mjs`. | `☑` |
| 4 | Wastegate venting toward CHRA or flapper rotating into casting seat | Internal wastegate merges downstream into downpipe (`-X`); flapper opens with `-X` backpressure. | Lock bottom hinge `(-8.2, +2.2)` so `-X` pushrod & backpressure both rotate `+36°` CCW into downpipe; assert bypass particles strictly `X <= -5.6` moving `-X` into `X < -8.5`. | `☑` |
| 5 | Claiming slow animation is "150,000 RPM Real Speed" without aliasing disclosure | `2,500 rev/s` vs `30 fps` (`83.3 rev/frame`) is heavily Nyquist-aliased (`>15 Hz`). | Render glowing motion-blur strobe discs in Act 3 and label pure-ASCII badge `150K RPM STROBE` (`mode: 'REAL'`). | `☑` |
| 6 | Center-mounted thrust bearing or static single-film journal bushings | Real turbos mount thrust bearing on the **compressor end**; fully-floating bronze sleeves spin at `~20–45%` shaft speed on dual inner+outer oil films. | Mount stationary thrust pad + collar at `X = +2.35`, model inner (`0.08`) + outer (`0.12`) oil films inside `chraBoreR = 1.40`, and rotate both bronze sleeves at `0.40 × shaftAngle` (turning `~146°` visibly in Shot 4). | `☑` |

---

## 4. Independent Adversarial Fact-Check Sign-off (`Gate 2`)

- **Reviewer**: Independent Adversarial Fact-Checker (`research` subagent)
- **Round 1 Verdict (`2026-12-22 11:22 KST`)**: `BLOCKED` (6 Critical, 5 High, 3 Medium) — all C1–C6, H1–H5, and M1–M3 resolved in Round 2 revision above.
- **Round 2 Verdict (`2026-12-22 11:25 KST`)**: **`PASS`** — Zero Critical or High issues remain; cleared for `v2.0` implementation.
