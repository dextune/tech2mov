# Storyboard: How Mechanical Watches Work

- **Project**: `watch-escapement`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Date**: `2026-12-20`
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **HUD Language**: `en` (English 5×7 bitmap dot font)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15~0.24`)

---

## 0. Planning Brief (Planning Gate)
- **Source / Reference Analysis Summary (Mode A)**: N/A — Mode B pure topic-driven design
- **Core Co-Design Agreements (Mode B)**:
  - **Target Mechanism / Variant**: **28,800 vph (4 Hz, 8 beats per second / 1 beat = 125.0 MS) Swiss Lever Escapement**
  - **Single-Cycle Physical Duration & Stages**: 1 beat `125.0 MS` — breaks down the dramatic contrast central to mechanical horology between **ultra-short unlocking/impulse (`4.0 MS`: `UNLOCK` → `IMPULSE` → `DROP`)** and **long free harmonic oscillation (`121.0 MS`: `SWING`)** across 4 stages (`UNLOCK · IMPULSE · DROP · SWING`)
  - **Highlight 3D / Tracking Cuts**:
    1. `9.5–17.5s` **IMPULSE 3D oblique extreme close-up (`Z ≈ 11.2`)**: A club-tooth brass wheel sliding across the angled red entry ruby impulse plane to transfer energy
    2. `25.0–34.8s` **SWING live breathing blue hairspring cut**: Real-time vertex-buffer deformation visibly expands and contracts the spiral coils in proportion to balance wheel amplitude (`±2.20 rad`) as it reverses direction
    3. `34.8–37.8s` **▶ REAL SPEED 8Hz real-time demonstration**: Mainspring, intermediate gear, escape wheel, pallet fork, balance wheel, and 8Hz sweep seconds hand driven continuously for 24 beats at exact 1:1 physical timing

---

## 1. Three-Act Structure
1. **Act 1 — Opening Hook (`0.00s – 3.00s`)**: Full cutaway movement three-quarter view (`Z=55`) running at 8Hz real speed → `8 TICKS A SECOND. / NO BATTERY. HOW?` intro card → C1 continuous deceleration landing squarely on even beat 14 start (`ms=0.00`) while zooming into the escapement close-up
2. **Act 2 — Slow-Motion Stage Breakdown (`3.00s – 34.80s`)**: Dissects a single beat (`125.0 MS`) across 4 stages (`UNLOCK` → `IMPULSE` → `DROP` → `SWING`). Displays auto-differentiated `SLOW-MO 1/N` badge (`1/5,400` → `1/5,700` → `1/5,400` → `1/81`), millisecond timeline gauge, 3D-projected callouts, and sign-matched rotation arrows
3. **Act 3 — Real-Speed Demo & Finale (`34.80s – 40.00s`)**: Switches to `▶ REAL SPEED` → exact 8 beats/sec (`0.125s/beat`, 24 beats in 3.0s = `288°` advance) + `BEATS` counter + 8Hz sweep seconds hand (`6°/sec`) → zooms out to three-quarter full shot & ending title (`SWISS LEVER ESCAPEMENT / 8 TICKS A SECOND`)

---

## 2. Kinematic & Coordinate Contract (Shared Spec: Model ↔ Timeline ↔ `project.json`)

| Item | Reference Value / Range | Notes |
| :--- | :--- | :--- |
| **Z-Layer Separation** | Mainplate `-1.50` / barrel `-0.85` / intermediate gear `-0.50` / escape wheel, fork, impulse pin `0.00` / balance wheel `+0.35` / hairspring `+0.58` / balance cock `+0.96` / seconds hand `+1.18` | `+Z` front-open cutaway; zero inter-layer interference |
| **Mainspring Barrel (`MAINSPRING`)** | Pivot `(-4.2, -7.2, -0.85)`, `32-tooth` outer ring (`R_pitch ≈ 2.76`), inner 4.5-turn blue coil | Continuous clockwise (`-θ`, CW) torque supply |
| **Intermediate Gear (`GEAR_TRAIN`)** | Pivot `(-6.3, -4.1, -0.50)`, `28-tooth` brass wheel (`R_pitch ≈ 2.80`) + `10-leaf` pinion (`R_pitch ≈ 0.98`, `z=-0.85`) | Exact mesh between barrel and escape pinion (`R=0.73`), counter-clockwise (`+θ`, CCW) |
| **15-Tooth Escape Wheel (`ESCAPE_WHEEL`)** | Pivot `(-3.8, -1.6, 0.00)`, `R_pitch = 3.20`, `R_tip = 3.65`, tooth pitch `24°` (`0.4189 rad`) | Clockwise (`-θ`, CW), advances **exact `-12.00°` (`-π/15 rad`) per beat** |
| **Pallet Fork & Ruby Jewels** | Pivot `(+0.4, +0.4, 0.00)`, `palletAngleRad ∈ [-0.21, +0.21]` (`±12.03°`, `bounds: [-0.22, 0.22]`) | `rotation.z = -palletAngleRad`; `-0.21` left banking pin (entry ruby locks `R=3.17`, exit clear `R=4.20`), `+0.21` right banking pin (exit ruby locks `R=3.17`, entry clear `R=4.20`) |
| **Balance Wheel & Impulse Pin** | Pivot `(+3.6, +3.6, +0.35)`, `R = 3.10`, `balanceAngleRad ∈ [-2.20, +2.20]` (`bounds: [-2.25, 2.25]`) | Cyan impulse pin `r = 1.05` (at `-135°`), 100% IK engagement inside fork U-notch for `|θ_B| ≤ 0.907 rad`, then free simple harmonic motion (SHM) |
| **Live Breathing Hairspring (`HAIRSPRING`)** | Pivot `(+3.6, +3.6, +0.58)`, `R = 0.42..2.05`, `4.5-turn` dynamic buffer ribbon | `breathScale = 1 - 0.145 * (balanceAngleRad / 2.2)` live radial contraction/expansion |
| **Seconds Hand (`SECONDS_HAND`)** | Pivot `(0.0, 0.0, +1.18)`, `R = 7.6..9.5` cutaway outer pointer | Standard `6°/sec` = `-0.75°` sweep per 8Hz beat |
| **Causal Impact & Continuity** | DROP impact at `ms = 3.216` (`t = 20.80s`) triggers exit ruby locking-face micro-spark | C0 position/angle continuity at `t = 3.00s` (Act 1→2) and `t = 34.80s` (Act 2→3) |

---

## 3. Detailed Sequence Timeline

| Range (s) | Speed Badge | Title Copy (Line 1 / Line 2) | Bottom Stage & Time | Camera Framing (`pos` / `fov`) | Core Mechanical Action | Callouts & Arrows | Synchronized SFX |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `0.00–3.00` | `REAL` → `SLOW-MO 1/N` | *(Intro card: `8 TICKS A SECOND.` / `NO BATTERY. HOW?`)* | Hidden | Three-quarter full shot (`Z=55`) → close-up zoom-in | 8Hz real-speed motion → C1 deceleration → lands at even beat 14 start | `MAINSPRING`, `BALANCE WHEEL`, `8HZ SWEEP` | 8Hz watch tick/tock → decelerating ticks |
| `3.00–9.50` | `SLOW-MO 1/5,400` | `IMPULSE PIN STRIKES` / `AND UNLOCKS THE FORK` | `UNLOCK` (`0.00→1.20 MS`) | Close-up (`Z=19.2`) | Cyan impulse pin strikes fork U-notch and lifts entry ruby off the tooth | `IMPULSE PIN`, `PALLET FORK`, `ENTRY RUBY` + CCW/CW arc arrows | `4.80s` metallic unlock click |
| `9.50–17.50` | `SLOW-MO 1/5,700` | `BRASS TOOTH PUSHES` / `THE ANGLED RUBY JEWEL` | `IMPULSE` (`1.20→2.60 MS`) | **3D oblique extreme close-up (`Z=11.0`)** | Brass tooth slides along angled red entry ruby plane transferring energy to fork & balance | `RUBY IMPULSE`, `ESCAPE WHEEL`, `PALLET FORK` + CW arc/impulse arrows | `12.00s` ruby impulse crystal ping |
| `17.50–25.00` | `SLOW-MO 1/5,400` | `WHEEL ADVANCES 12 DEG` / `EXIT RUBY LOCKS IT DEAD` | `DROP` (`2.60→4.00 MS`) | Close-up (`Z=18.8`) | Wheel completes exact `12°` advance; exit ruby catches next tooth + right banking pin impact spark | `EXIT RUBY`, `BANKING PIN`, `15-TOOTH WHEEL` + CW arc arrow | `20.80s` crisp ruby "TICK" lock impact |
| `25.00–34.80` | `SLOW-MO 1/81` | `HAIRSPRING STORES` / `AND REVERSES THE SWING` | `SWING` (`4.00→125.0 MS`) | Oblique close-up (`Z=20.2`) | Balance wheel reaches `+2.20 rad` apex → blue hairspring breathes inward and reverses swing | `BALANCE WHEEL`, `HAIRSPRING`, `RUBY BEARING` + CCW→CW reversal arrows | `26.50s` / `30.20s` hairspring elastic resonance |
| `34.80–37.80` | `▶ REAL SPEED` | None | `BEATS` counter (`1→24`) | Medium full shot (`Z=44.5`) | Exact `8.0 Hz` (`125 MS/beat`) 24-beat continuous drive + 8Hz seconds hand sweep | `MAINSPRING`, `GEAR TRAIN`, `SECONDS HAND` | 24-shot `0.125s`-spaced 28,800 vph tick-tock |
| `37.80–40.00` | `▶ REAL SPEED` | `SWISS LEVER ESCAPEMENT` / `8 TICKS A SECOND` | `BEATS: 24` | Three-quarter full shot zoom-out (`Z=55`) | Continuous 8Hz pulse across full movement finale | `28800 VPH` | Fading 8Hz ticks + BGM fade-out |

---

## 4. 3D Anchor Inventory (`watchEscapementModel.js`, 13 total)

| Anchor Name | Attached Component | Local Coords `(x, y, z)` | Purpose / Active Sequence |
| :--- | :--- | :--- | :--- |
| `MAINSPRING` | `barrelGroup` | `(0.0, 0.0, 0.35)` | Opening (`0–2.2s`), real speed (`34.8–37.8s`) |
| `GEAR_TRAIN` | `interGearGroup` | `(0.0, 0.0, 0.35)` | Real speed (`34.8–37.8s`) |
| `ESCAPE_WHEEL` | `root` (outer static ref) | `(-5.6, -1.0, 0.25)` | `IMPULSE`, `DROP` |
| `ENTRY_JEWEL` | `entryJewelGroup` | `(0.0, 0.0, 0.24)` | `UNLOCK`, `IMPULSE` |
| `EXIT_JEWEL` | `exitJewelGroup` | `(0.0, 0.0, 0.24)` | `DROP` |
| `PALLET_FORK` | `palletForkGroup` | `(0.95, 0.95, 0.25)` | `UNLOCK`, `IMPULSE` |
| `BANKING_PIN` | `rightBankingPin` | `(0.0, 0.0, 0.45)` | `DROP` |
| `IMPULSE_PIN` | `impulsePinMesh` | `(0.0, 0.0, 0.35)` | `UNLOCK` |
| `BALANCE_WHEEL` | `balanceStaticAnchorGroup` | `(0.0, 3.05, 0.25)` | Opening, `SWING` |
| `HAIRSPRING` | `balanceStaticAnchorGroup` | `(-1.35, 0.85, 0.38)` | `SWING` |
| `SECONDS_HAND` | `secondsHandGroup` | `(8.95, 0.0, 0.20)` | Opening, real speed |
| `MOVEMENT_PLATE` | `mainPlate` | `(6.6, -5.2, 0.45)` | Finale (`37.8–40.0s`) |
| `BALANCE_BRIDGE` | `balanceBridgeGroup` | `(5.65, 5.15, 1.12)` | `SWING` (bonus ruby bearing callout) |
