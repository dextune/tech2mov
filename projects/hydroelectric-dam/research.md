# Pre-Production Research: Hydroelectric Gravity Dam (`hydroelectric-dam`)

- **Date**: `2026-12-22`
- **Machine Taxonomy**: `continuous-flow` (Reservoir head -> Penstock -> Wicket Gates & Francis Runner -> Draft Tube & Tailrace -> Synchronous Generator -> Grid occur simultaneously)
- **UI Preset**: `thermal-telemetry` (declaratively re-themed via `project.json` into Hydro-Electric dual live bars: `HEAD 9.8 BAR` in cyan | `POWER 100 MW` in electric gold)
- **Target Facility**: Medium-head (`100 m` net head, `~102 m` gross head allowing `~2%` penstock friction loss) **concrete gravity hydroelectric dam** with a single **100 MW high-specific-speed Francis reaction turbine** ($N_s = 300$, zero-submergence setting $H_s = 0\text{ m}$) and **24-pole, 60 Hz synchronous generator** (`300 RPM`)

---

## 1. Primary-Source Engineering Specifications

| Parameter | Verified Real-World Value | Video Representation | Primary Source |
| :--- | :--- | :--- | :--- |
| Effective net hydraulic head ($H$) | `100 m` net head (medium-head Francis range) | `ΔY = 12.5` world units (`1 unit = 8.0 m`; reservoir `Y=+9.0` to tailrace `Y=-3.5`) | USBR EM-20 *Selecting Hydraulic Reaction Turbines*; https://www.energy.gov/eere/water/types-hydropower-turbines |
| Hydrostatic gauge pressure ($P$) | $P = \rho g H = 1000 \times 9.81 \times 100 = 981\text{ kPa} \approx \mathbf{9.8\text{ BAR}}$ | `HEAD 9.8 BAR` live bar + linear depth-gradient arrows on upstream face | https://en.wikipedia.org/wiki/Hydrostatics |
| Rated flow ($Q$), penstock speed & efficiency ($\eta$) | $Q = 113\text{ m}^3/\text{s}$, $D \approx 5.1\text{ m}$ ($v = Q/A \approx 5.5\text{ m/s}$ steady inside conduit), $\eta \approx 0.90$ (`88–93%` typical; `~90%` constant approximation) | Wicket gates modulate `wicketOpen: 0.50 -> 1.00` (accounts for `~10%` speed-no-load + part-load curve), raising output `45 -> 100 MW` | IEC 60041; https://en.wikipedia.org/wiki/Hydroelectricity |
| Electrical power output ($P_{\text{out}}$) | $\eta \rho g Q H = 0.90 \times 1000 \times 9.81 \times 113 \times 100 = 99.8\text{ MW} \approx \mathbf{100\text{ MW}}$ | `POWER 45 -> 100 MW` live bar & Act 3 `100 MW` readout | https://en.wikipedia.org/wiki/Hydroelectricity |
| Synchronous speed ($N$) & load angle ($\delta$) | $N = 120 f / p = 120 \times 60 / 24 = \mathbf{300\text{ RPM}}$ (`5.0 rev/s`, `200 ms/rev`); high-specific-speed Francis ($N_s = 300$, $H_s = 0\text{ m}$); $P = \frac{EV}{X_s}\sin\delta$ | `5 REVS = 1,000 MS` strictly linear across Act 2 (`SLOW-MO 1/32`); opening wicket gates increases torque & load angle $\delta$ while RPM stays locked at `300 RPM` | https://en.wikipedia.org/wiki/Synchronous_motor; USBR EM-20 |
| Francis mixed-flow & cavitation-safe submergence | Radial-tangential entry via spiral scroll + wicket gates -> axial downward exit into fully submerged diverging draft tube | `+Z` cutaway scroll -> 8 pivoting cyan wicket gates -> 13-blade runner at tailrace level (`Y=-3.5`) -> submerged elbow draft tube (`top lip Y=-4.25 < -3.50`) | USBR EM-20; https://en.wikipedia.org/wiki/Francis_turbine |
| Act 3 Nyquist & rotational aliasing (`30 fps`) | Shaft `5.0 Hz` (`60°/frame`) `< 15 Hz` Nyquist; `13` runner blades give $13 \times 5 = 65\text{ Hz} \implies 65 - 60 = \mathbf{+5.0\text{ Hz}}$ (`+4.6°/frame` **forward CW**); `24` poles (`12` pole-pairs) strobe-lock at $12 \times 5 = 60\text{ Hz} = 2 \times 30\text{ fps}$ | True `REAL SPEED` (`300 RPM`); `13` runner blades alias strictly **forward CW**, while 2 bold contrasting rotor spider arms (`10 Hz < 15 Hz`) + 1 brass/white phase stripe & shaft keyway (`5 Hz < 15 Hz`) make CW rotation unmistakable | https://en.wikipedia.org/wiki/Nyquist%E2%80%93Shannon_sampling_theorem |

---

## 2. Visual Anatomy, Z-Layering & Unified Flow/Rotation Contract

### World Coordinate Architecture (`+Z` Front-Open Cross-Section, `1 unit = 8.0 m`)
1. **Upstream Reservoir (`X: -11.5 .. -2.6`, `Y: -7.2 .. +9.0`)**: Linear depth color gradient + horizontal hydrostatic pressure arrows scaling linearly with depth ($P \propto h$).
2. **Concrete Gravity Dam (`X: -2.6 .. +2.6`, `Y: -7.2 .. +9.8`)**:
   - Vertical upstream face (`X = -2.6`), crest (`X: -2.6 .. -1.1`, `Y = +9.8`), triangular downstream slope `(-1.1, +9.8) -> (+2.6, -7.2)`.
   - **Recessed Spillway Ogee Crest**: Sill at `Y = +7.4` (below reservoir surface `Y = +9.0`), with closed radial Tainter gate spanning `Y = +7.4 .. +9.4` at `X = -1.6` holding back the top water column during normal generation.
3. **Intake Isolation Gate & Pressurized Penstock**:
   - Vertical steel **Intake Gate** at `(-2.35, +3.6, 0.0)` parked **fully open (`gateLift = 1.0`)** inside its slot during continuous generation (isolation/emergency shutoff gate, never throttled for load control).
   - `+Z`-open pressurized steel **Penstock** (`R_in = 0.85, R_out = 1.10`; visually widened vs real `~5.1 m` bore for `270x480` readability): inclined leg from `(-2.5, +3.6, 0.0)` down to lower elbow `(+3.2, -3.5, -2.25)` (`-51.2°` XY inclination), turning into a **horizontal `-Z` tangential entry** `(+3.2, -3.5, -2.25) -> (+5.2, -3.5, -2.25)` meeting the back (`-Z`) outer wall of the spiral scroll case flush without ever intersecting the wicket ring, runner, or shaft.
   - Inside the constant-bore pressurized conduit, mean water velocity is **constant** ($v = Q/A \approx 5.5\text{ m/s}$) while **static pressure rises linearly with depth toward `9.8 BAR`**; fluid accelerates into high-velocity CW tangential swirl through the converging spiral scroll and wicket-gate nozzles.
4. **Francis Reaction Turbine (`TURB_CENTER = (+6.2, -3.5, 0.0)`, $H_s = 0\text{ m}$ at Tailrace Elevation)**:
   - `+Z`-open **Spiral Scroll Case** (`R_in = 2.45, R_out = 2.85`, leftmost edge `X = +3.35`, leaving `1.56` units separation from the dam downstream slope at `X = +1.79`).
   - `8` pivoting cyan **Wicket Gates** on pivot ring `r_pivot = 1.95` (vane half-chord `0.34`, opening angle `18° -> 50°` as `wicketOpen: 0.50 -> 1.00`, trailing edge pitched **tangentially CW**). At worst-case wide-open `50°`, minimum inner tip radius is `1.704` (`1.704 - 1.25 = 0.454 >= 0.30` clearance to runner) and maximum outer tip radius is `2.221` (`2.45 - 2.221 = 0.229 >= 0.15` clearance to scroll inner wall).
   - Vertical-axis **Francis Runner** (`r_runner = 1.25`, **`13` curved blades** + bright brass/white crown phase stripe), spinning **CW looking from `+Y` (`rotation.y = shaftAngle < 0`)**.
   - Fully submerged diverging `+Z`-open **Elbow Draft Tube**: exits runner axially downward from `(+6.2, -4.4, 0.0)` (`R_in = 1.05`), bends 90° through `(+7.6, -5.6, 0.0)`, and expands horizontally to `(+11.2, -5.6, 0.0)` (`R_exit = 1.35`). Top lip is at `Y = -4.25 < -3.50` (**`6.0 m` fully submerged below tailrace surface**, preserving the liquid seal for Bernoulli pressure recovery); bottom lip is at `Y = -6.95 > -7.20` riverbed.
5. **Vertical Steel Shaft & Synchronous Generator (`GEN_CENTER = (+6.2, +2.6, 0.0)`)**:
   - Rigid vertical shaft (`r = 0.42`, `X = +6.2`, `Y: -3.5 .. +4.8`) with high-contrast vertical keyway stripe, locked 1:1 to `shaftAngle`.
   - **24-pole Magnetic Rotor** (core `r = 1.55`, outermost pole-shoe tip radius `r_rotor_tip = 1.95`, `Y: +1.3 .. +3.9`) with 2 bold contrasting rotor spider arms (`10 Hz`) + 1 bright brass/white phase marker (`5 Hz`) spinning cleanly inside cutaway **Copper Stator** (`R_stator_in = 2.30, R_stator_out = 2.95`, radial air gap `2.30 - 1.95 = 0.35 >= 0.30`).
6. **Step-Up Transformer & High-Voltage Grid (`X: +9.6 .. +12.5`, `Y: +4.4 .. +8.4`)**: Copper busbars, transformer tank, porcelain bushings, and golden electric energy pulses scaling with `powerMw`.

### Unified Rotation & Flow Rule
- Water flows strictly **left -> right & downward**: Reservoir (`-X`) -> Penstock (`+X, -Y` constant speed, rising pressure) -> horizontal `-Z` tangential entry into Spiral Scroll (`+6.2, -3.5`) wrapping **`-Z -> +X -> +Z -> -X` (CW from `+Y`)** -> CW-pitched Wicket Gates accelerate tangential swirl -> drives 13-blade Francis Runner and rigidly coupled 24-pole Generator Rotor **CW from `+Y` (`rotation.y = shaftAngle < 0`, locked at constant `300 RPM`)** -> axial downward exit through submerged diverging Draft Tube -> calm Tailrace (`Y = -3.5`, `+X`).

---

## 3. Misconceptions & Viewer Comment Traps (6 Verified Traps)

| # | Common Misconception | Real Engineering Truth | How Our Video Prevents It |
| :--- | :--- | :--- | :--- |
| 1 | "A wider lake creates higher water pressure on the dam." | Hydrostatic pressure depends **strictly on depth ($P = \rho g h$)**, not reservoir length/width. | Shot 2 title (`DEPTH = PRESSURE / P = RHO G H (9.8 BAR)`) + linear depth arrows on the triangular base. |
| 2 | "Opening the gates makes the turbine spin faster." | A grid-tied synchronous turbine stays **locked at constant synchronous RPM** (`300 RPM` for 24 poles @ `60 Hz`); more flow increases **torque, load angle $\delta$, and electrical MW**, not RPM. | Shot 4 opens cyan wicket gates (`0.50 -> 1.00`) while Act 2 `SLOW-MO 1/32` remains strictly linear (`300 RPM` constant) and `POWER` rises `45 -> 100 MW`. |
| 3 | "Water speeds up as it falls down a closed penstock." | In a full, constant-diameter pressurized penstock ($Q = A v$), mean velocity is **constant** (`~5.5 m/s`) while **static pressure rises linearly with depth**; acceleration occurs at the converging scroll and wicket-gate nozzles. | Shot 3 flows evenly spaced particles at steady conduit speed while pressure gradient brightens toward `9.8 BAR`, then accelerates inside the spiral/wicket vanes. |
| 4 | "The draft tube is just an open drain pipe above the river." | The diverging draft tube must exit **fully submerged below tailrace level** to act as an airtight **Bernoulli diffuser** that slows exit water, recovers static pressure, and prevents runner cavitation. | Cutaway clearly submerges the entire diverging exit (`top lip -4.25 < -3.50`) and slows exiting water particles. |
| 5 | "Francis turbines are simple open-air waterwheels." | Francis turbines are **submerged pressurized mixed-flow reaction turbines** (radial-tangential entry via spiral scroll + wicket gates, axial downward exit). | Cutaway shows pressurized tangential volute, pivoting cyan wicket gates, radial-to-axial turn, and submerged draft tube. |
| 6 | "Hydro dams spin at thousands of RPM like steam/gas turbines." | Large hydro units spin slowly (**`100–500 RPM`**) with many magnetic poles (`24` poles -> `300 RPM` @ `60 Hz`) for huge torque and `~90%` efficiency. | Act 3 runs at honest **`300 RPM`** (`5 rev/s`) with 13 forward-aliased runner blades and sub-Nyquist rotor spider markers. |
