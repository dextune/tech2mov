# Storyboard: <Video Title>

- **Project**: `<topic-slug>`
- **Entry Mode**: `Mode A (Reference-Driven)` | `Mode B (Topic Co-Design)`
- **Date**: `YYYY-MM-DD`
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **HUD Language**: `en` (default)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15–0.24`)

---

## 0. Planning Brief (Planning Gate)
- **Source / Reference Analysis Summary (Mode A)**: *(Enter `N/A — Mode B original design` if no reference video. Otherwise link `assets/ref_analysis/reference_analysis.md` and note kinematic errors to fix / third-party elements to remove.)*
- **Co-Design Decisions (Mode B)**:
  - **Specific variant / mechanism**: *(e.g., 4-stroke DOHC single-cylinder gasoline engine)*
  - **Cycle duration & stages**: *(e.g., 2 revolutions at `6,000 RPM` = `20.0 MS`, 4 stages `INTAKE · COMPRESS · IGNITE · EXHAUST`)*
  - **Highlight oblique / tracking cuts**: *(e.g., spark plug flame propagation close-up, camshaft-valve 3D oblique cut)*

---

## 1. 3-Act Structure
1. **Opening Hook (`0.0s – 3.0s`)**: Full-shot high-speed demonstration -> key question card (`HOW?`) -> ultra-slow-motion zoom-in
2. **Step-by-Step Breakdown (`3.0s – 34.8s`)**: Divide 1 cycle into 4–6 stages with part close-ups, 3D oblique angles, real-time tracking, callouts, yellow arrows, auto-calculated `SLOW-MO 1/N`, and millisecond gauge
3. **Real-Speed Payoff & Finale (`34.8s – 40.0s`)**: Switch to `▶ REAL SPEED` -> show counter -> reset/reload action -> full-shot zoom-out & closing title

---

## 2. Kinematic & Coordinate Contract (Shared by Model, Timeline & `project.json`)

| Item | Reference Value / Range | Notes |
| :--- | :--- | :--- |
| **Reference Axis** | *(e.g., primary travel axis `Y=0.15, Z=0.00`)* | Cutaway opens `+Z` front face |
| **Travel Stroke & Clearance** | *(e.g., `pistonX ∈ [-2.40, +2.60]`, inner clearance `>= 0.3`)* | Register identically in `project.json` `bounds` |
| **Rotation Pivot & Sign** | *(e.g., `+θ=CCW`, `-θ=CW`, pivot `(x,y,z)`)* | Matches HUD curved arrow (`a0->a1`) |
| **Causal Trigger Coordinate** | *(e.g., port/sensor `X=16.25`, eject point `X=0.25`)* | Triggers effect/ejection upon crossing |
| **Handoff Flag** | *(e.g., `magHideTop`)* | Prevents duplication/teleportation |

---

## 3. Sequence-by-Sequence Timeline

| Interval (s) | Speed Badge | Title Text (Line 1 / Line 2) | Bottom Stage & Time | Camera Framing | Core Mechanical Action | Callouts & Arrows | Synced SFX |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `0.0–3.0` | `SLOW-MO 1/N` | *(Opening card)* | Hidden | Quarter-view full shot -> zoom-in | Real speed demo -> smooth slowdown | - | High-speed mechanical SFX |
| `3.0–7.0` | `SLOW-MO 1/N` | `LINE 1` / `LINE 2` | Stage 1 (`0.00 MS`) | Side close-up | *(Action 1)* | `PART A` + arrow | Click / ignite |
| `7.0–12.0` | `SLOW-MO 1/N` | `LINE 1` / `LINE 2` | Stage 2 | Real-time tracking | *(Action 2)* | `PART B` + arrow | Blast / pressure |
| `12.0–18.0` | `SLOW-MO 1/N` | `LINE 1` / `LINE 2` | Stage 3 | **3D oblique angle** | *(Action 3)* | `PART C` + rotation arrow | Mechanical spin |
| `18.0–26.0` | `SLOW-MO 1/N` | `LINE 1` / `LINE 2` | Stage 4 | Side return | *(Action 4)* | `PART D` | Exhaust / return |
| `26.0–34.8` | `SLOW-MO 1/N` | `LINE 1` / `LINE 2` | Stage 5–6 | Mechanism close-up | *(Action 5–6)* | `PART E`, `PART F` | Reload / lock |
| `34.8–37.0` | `▶ REAL SPEED` | None | Show counter | Medium shot | 1:1 period high-speed continuous cycle | - | Rapid cycle SFX |
| `37.0–40.0` | `▶ REAL SPEED` | *(Closing title)* | Counter reset | Full-shot zoom-out | Reset/replace and return home | - | Latch / completion SFX |

---

## 4. 3D Anchor List (`<subject>Model.js`)

| Anchor Name | Attached Part | Local Coords `(x, y, z)` | Usage / Sequence |
| :--- | :--- | :--- | :--- |
| `ANCHOR_1` | *(Part name)* | `(0.0, 0.0, 0.0)` | *(Sequence note)* |
| `ANCHOR_2` | *(Part name)* | `(0.0, 0.0, 0.0)` | *(Sequence note)* |
