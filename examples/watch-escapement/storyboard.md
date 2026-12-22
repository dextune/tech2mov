# Storyboard & Shot-by-Shot Composition Sheet: Swiss Lever Escapement (`watch-escapement`)

- **Reference Caliber**: `ETA 2824-2 / Sellita SW200-1` class (`28,800 vph`, `4 Hz`, `50°` lift angle, `±270°` healthy amplitude)
- **Duration**: `40.0s` @ `30fps` (`1,200` frames)
- **Native / Output Resolution**: `270×480` → `1080×1920` (`4×` nearest-neighbor)
- **UI Preset**: `blueprint-plate` (`safeZone`: `x: 10..260`, `y: 76..416`; top band `0..70`, bottom band `422..480`)
- **Taxonomy**: `discrete-cycle` (`LOCK · UNLOCK · IMPULSE · DROP`, `1 BEAT = 125 MS`)
- **HUD Language**: `en` (pure ASCII `FONT_5X7`)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, RMS `0.15–0.24`)

---

## 0. Coordinate Contract (Locked — Gate 2 Verified)

| Parameter | Locked Value | Verification Rule |
| :--- | :--- | :--- |
| **Escape Wheel Pivot** | `(0.0, -5.2, 0.0)`, `R_outer = 4.60`, `R_root = 3.25`, `15` teeth | `escAngle` strictly steps `-12°` CW net/beat (`+1.2°` recoil on unlock) |
| **Pallet Fork Pivot** | `(0.0, +0.2, 0.35)`, arm tips `(±2.30, -1.42)` local (`60.05°` = `2.5` teeth span) | `forkAngle` bounded `[-0.11, +0.11]` rad (`±6.0°`); stem half-width `0.294` at `ly=3.20` |
| **Banking Pins** | `(±0.81, +3.40, 0.35)`, `r = 0.18` | Fork tail touches pin cleanly at `±6.0°` |
| **Guard Pin / Safety Dart** | Attached to `forkGroup`, `L_guard = 4.55`, `Z = +0.10` | Clears safety roller `r = 0.88` (rim at `y = 5.12`) outside crescent notch |
| **Balance & Roller Pivot** | `(0.0, +6.0, 0.55)`, `R_bal = 4.65`, `R_roller = 1.32`, `r_pin = 1.177`, `L_slot = 4.623` | `balAngle` bounded `[-4.75, +4.75]` rad (`±270°`); exact **`50°` (`±25°`)** lift arc at `±6.0°` fork swing! |
| **Anti-Aliasing Index Mark** | Coral-red poise/timing screw on balance rim at local `(0, +4.40, +0.72)` | Breaks 3-spoke symmetry so CW/CCW direction reads clearly in Act 3 |
| **Clearances** | Escape-to-balance outer rim gap = `1.95` | Zero rim overlap; fork sits at `Z=+0.35` between plate & balance |
| **Rotation Sign** | `+θ = CCW`, `-θ = CW` (`+Z` out of screen) | Beat 0: balance CCW → fork CW (`+6°→-6°`) → escape CW (`-12°` net) |

---

## 1. 3-Act Shot-by-Shot Composition Sheet

| Shot | Time (`s`) | Camera `[x, y, z] -> look [x, y, z]` | Stage / Fill | Max Callouts (Quadrant) | No-Text Causal Proof |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Hook** | `0.0–3.0` | `[0, 0.4, 43] -> [0, 0.4, 0]` | Wide vertical stack (`~78%` H) | `BALANCE WHEEL` (top-R), `ESCAPE WHEEL` (bot-R) | Whole 3-tier assembly ticks cleanly at `8 BEATS A SECOND` |
| **2. Lock** | `3.0–10.5` | `[-0.4, -0.8, 22.0] -> [-0.3, -0.6, 0]` | Macro on pallet & escape wheel (`~72%`) | `ENTRY RUBY` (lower-L), `BANKING PIN` (upper-L) | Left ruby traps club tooth while balance swings **detached** above |
| **3. Unlock & Recoil** | `10.5–18.5` | `[0.6, 3.8, 17.5] -> [0.0, 3.2, 0.2]` | 3D oblique macro on roller jewel & fork slot (`~70%`) | `IMPULSE PIN` (top-R), `FORK SLOT` (mid-L) | Crimson pin strikes fork slot → lifts left ruby, escape recoils `+1.2°` CCW |
| **4. Impulse** | `18.5–27.0` | `[0.3, -0.6, 20.0] -> [0.0, -0.8, 0.2]` | Close-up across both ruby stones (`~75%`) | `EXIT RUBY` (upper-R), `CLUB TOOTH` (lower-R) | Escape tooth slides across inclined ruby face kicking fork CW & pin `+X` |
| **5. Drop & Opposite Lock** | `27.0–34.8` | `[0, 0.5, 25.0] -> [0, 0.4, 0.2]` | Full escapement + lower balance (`~74%`) | `SAFETY DART` (mid-L), `HAIRSPRING` (top-R) | Tooth drops free (`12°` CW net), right ruby catches & locks against right pin |
| **6. True Real Speed** | `34.8–37.6` | `[0, 0.4, 41.0] -> [0, 0.4, 0]` | Full vertical stack (`~80%`) | `4 HZ OSCILLATOR` (top-R) | True `REAL SPEED` (`8 ticks/sec`), `BEATS` counter ticks up |
| **7. Finale** | `37.6–40.0` | `[0, 0.4, 45.0] -> [0, 0.4, 0]` | Pull-back establishing shot | *(none — clean title)* | `SWISS LEVER ESCAPEMENT` / `8 BEATS EVERY SECOND` |

---

## 2. 3D Anchor Registry (12 Anchors)

| Anchor Name | Parent Object | Role |
| :--- | :--- | :--- |
| `BALANCE_WHEEL` | `balanceGroup` | Outer brass oscillating rim |
| `HAIRSPRING` | `root` | Coaxial blued-steel spiral spring |
| `ROLLER_TABLE` | `balanceGroup` | Impulse roller disk |
| `IMPULSE_PIN` | `balanceGroup` | Crimson ruby driving pin (`r=1.177`) |
| `GUARD_PIN` | `forkGroup` | Safety dart facing safety roller |
| `FORK_SLOT` | `forkGroup` | Upper notched horn receiving pin (`L=4.623`) |
| `BANKING_PIN_L` | `root` | Left stop pin limiting `+6°` swing |
| `BANKING_PIN_R` | `root` | Right stop pin limiting `-6°` swing |
| `ENTRY_RUBY` | `forkGroup` | Left crimson locking/impulse stone |
| `EXIT_RUBY` | `forkGroup` | Right crimson locking/impulse stone |
| `ESCAPE_WHEEL` | `escapeGroup` | 15-tooth brass club-tooth wheel |
| `CLUB_TOOTH` | `escapeGroup` | Highlighted active tooth |
