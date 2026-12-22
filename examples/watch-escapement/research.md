# Pre-Production Research: Swiss Lever Escapement (`watch-escapement`)

- **Date**: `2026-12-22`
- **Machine Taxonomy**: `discrete-cycle` (`1 beat = 125 MS = 1/8 s`; 1 full oscillation = 2 beats = `250 MS` = `4 Hz`)
- **UI Preset**: `blueprint-plate` (solid drafting editorial bands, `SEC A-A` / `FIG.01`, elbow callouts)
- **Target Device**: Modern 4 Hz **Swiss lever escapement** (`28,800 vph`, ETA 2824-2 / Sellita SW200-1 class — exact `50°` lift angle)

---

## 1. Primary-Source Engineering Specifications

| Parameter | Verified Real-World Value | Video Representation | Primary Source |
| :--- | :--- | :--- | :--- |
| Beat frequency | `28,800 vph` = `8 beats/s` = **`4 Hz`** full oscillation | `125 MS / BEAT` (`8 BEATS A SECOND`) | https://en.wikipedia.org/wiki/Lever_escapement |
| Escape wheel teeth | **`15` club-shaped teeth** (`24°` pitch) | Exact 15 modeled club teeth (`360/15 = 24°`) | https://en.wikipedia.org/wiki/Lever_escapement |
| Pallet span | **`2.5` teeth = `60°`** arc between entry & exit stones | Entry at `120.0°`, Exit at `60.0°` (`60.0°` span) | https://www.abbeyclock.com/escapement.html |
| Wheel advance per beat | Half tooth pitch = **`12°` CW** per beat | `-12°` CW net advance + `+1.2°` CCW recoil | https://en.wikipedia.org/wiki/Lever_escapement |
| Draw angle (locking) | **`11°–15°`** (pulls lever tight against banking pin) | Visible `+1.2°` CCW recoil during `UNLOCK` | https://en.wikipedia.org/wiki/Lever_escapement |
| Pallet fork total swing | **`~10°–12°`** between fixed banking pins | `±6.0°` (`12°` total swing) touching pins | https://en.wikipedia.org/wiki/Lever_escapement |
| Balance lift angle | **`50°`** (ETA 2824-2 / Sellita SW200-1 class) | **`±25.0°` (`50°`)** exact with `r_pin=1.177`, `L_slot=4.623` | https://www.decalibre.com/lift-angle/ |
| Healthy amplitude | **`270°–310°`** (horizontal dial-up/down) | **`±270°` (`±4.71 rad`)** authentic amplitude | https://www.decalibre.com/amplitude/ |
| Lock depth | `~1–2%` of wheel radius | `0.285` (`6.2%`, visually exaggerated for 270×480 clarity) | https://en.wikipedia.org/wiki/Lever_escapement |
| Act 3 Nyquist check | `8 Hz` beats / `4 Hz` balance vs `30 fps` (`15 Hz` Nyquist) | True `REAL SPEED` (`3.75 frames/beat`; slight cadence judder & sub-frame `<33ms` recoil/drop transitions disclosed) | https://en.wikipedia.org/wiki/Nyquist%E2%80%93Shannon_sampling_theorem |

---

## 2. Visual Anatomy, Z-Layering & Unified Rotation Contract

### Exact Axis Layout (Portrait 9:16, Facing `+Z` Camera)
1. **Escape Wheel (`ESC_CENTER = (0, -5.2, 0.0)`)**: `R_outer = 4.60`, `R_root = 3.25`, `15` club teeth, rotates **CW (`-θ`)** under constant mainspring torque.
2. **Pallet Fork (`PALLET_CENTER = (0, +0.2, 0.35)`)**:
   - Distance `d(ESC, PAL) = 5.40` (vs ideal right-angle tangent `5.312`; `+0.088` offset is well within pallet geometry).
   - Entry ruby stone (left, `-X`) at local `(-2.30, -1.42)` & Exit ruby stone (right, `+X`) at local `(+2.30, -1.42)` → world `(±2.30, -1.22)`, `r_esc = 4.597`, span **`60.05°` (`2.50` teeth)**.
   - Upper fork slot length **`L_slot = 4.623`** (slot center at `y = +4.823` when vertical).
   - Swings **`±6.0°` (`12°` total)** between fixed banking pins at `(±0.81, +3.40, 0.35)`, `r = 0.18`; fork stem half-width at `ly = 3.20` is **`0.294`** (`width = 0.588`) for exact pin contact at `±6.0°`.
   - Guard pin / safety dart at `Z = +0.10`, length **`L_guard = 4.55`** (clears `R = 0.88` safety roller rim at `y = 5.12`, enters crescent notch only near `0°`).
3. **Balance Wheel & Roller (`BAL_CENTER = (0, +6.0, 0.55)`)**:
   - `d(PAL, BAL) = 5.80` (`r_pin + L_slot = 1.177 + 4.623 = 5.800` exact!).
   - Lift-angle proof: `tan(6°) = 1.177·sin(25°) / (5.80 - 1.177·cos(25°))` → exact **`fork = ±6.00°` at `bal = ±25.00°` (`50.0°` lift arc)**!
   - Safety roller (`Z = +0.10`, `r = 0.88` with crescent notch at `-Y`)
   - Roller table (`Z = +0.25`, `r = 1.32`) + crimson ruby impulse pin (`Z = +0.35`, **`r_pin = 1.177`**)
   - Balance rim (`Z = +0.65`, `R = 4.65`) with 3 slim open spokes **plus a vivid coral-red index screw** to break 3-fold symmetry and prevent rotational aliasing perception at `226°/frame` peak speed!
   - Blued-steel spiral hairspring (`Z = +0.85`, 5.5 coils, breathing radially with `balAngle`).
4. **Brass Mainplate (`Z = -0.90` .. `-0.40`)**: Matte dark-slate/steel background recess so brass wheels, blued-steel hairspring, and crimson ruby jewels read effortlessly without text.

### Coupled Sign Check (Right-Hand `+Z` Out of Screen)
- **Beat 0 (`TICK`, even)**: Balance swings **CCW (`-270° → +270°`)** → impulse pin moves **`+X`** through fork slot across `[-25°, +25°]` → drives fork **CW (`+6° → -6°`)** → Entry (left) pallet lifts out (`r_esc: 4.315 → 4.880`) → escape wheel recoils `+1.2°` CCW then drives **`-13.2°` CW** (net `-12.0°`) → Exit (right) pallet catches & locks (`r_esc: 4.880 → 4.315`)!
- **Beat 1 (`TOCK`, odd)**: Exact mirror (balance **CW**, fork **CCW**, Exit lifts out, escape wheel recoils `+1.2°` CCW then drives **`-13.2°` CW**, Entry locks!).

---

## 3. Misconceptions & Viewer Comment Traps (6 Verified Traps)

| # | Common Misconception | Real Engineering Truth | How Our Video Prevents It |
| :--- | :--- | :--- | :--- |
| 1 | "The escapement keeps time." | The **balance wheel + hairspring** oscillator keeps time; the escapement rations energy and counts swings. | Callouts & title distinguish `OSCILLATOR` (balance+hairspring) from escapement lock/impulse. |
| 2 | "Tick-tock is the balance wheel swinging." | Each "tick" is a rapid cluster of **escapement micro-impacts** (unlock tap, impulse, **drop/lock on ruby pallet**, and **banking pin stop**), NOT free swing. | Sharp high-Q ruby click fires at `DROP` lock impact + banking stop, silent during free supplementary arc. |
| 3 | "28,800 vph means 28,800 full swings/hour." | `28,800 vph` = **8 beats (half-swings)/sec** = **14,400 full oscillations/hour (`4 Hz`)**. | Intro card reads `8 BEATS A SECOND` and bottom bar tracks `1 BEAT (125 MS)`. |
| 4 | "The escape wheel moves continuously forward." | It advances in **discrete `12°` CW steps** — and briefly **recoils slightly CCW** during unlocking due to the draw angle. | Timeline animates explicit `+1.2°` draw recoil during `UNLOCK` before `-13.2°` CW impulse/drop. |
| 5 | "Higher beat rate always means better accuracy." | Higher beat helps shock recovery & smoother sweep, but accuracy depends on regulation, tolerances, and materials. | We state `4 HZ / 28,800 VPH` neutrally without claiming higher beat = always more accurate. |
| 6 | "The pallet fork touches the roller jewel all the time." | It is a **detached escapement**: outside the `50°` lift arc (`±25°`), the balance swings **completely free** up to `±270°`. | During `LOCK`, the ruby pin clearly leaves the fork slot while the fork sits pinned against the banking pin. |
