# Storyboard: <Video Title>

- **Project**: `<topic-slug>`
- **Entry Mode**: `Mode A (Reference-Driven)` | `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `discrete-cycle` | `continuous-flow` | `transient-event`
- **Research & Fact-Check Gate**: `./research.md` · `./facts.json` *(must be `PASS` before coding)*
- **Date**: `YYYY-MM-DD`
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **HUD Language**: `en` (default)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15–0.24`)

---

## 0. Planning Brief & Taxonomy Metaphor
- **Source / Reference Analysis Summary (Mode A)**: *(Enter `N/A — Mode B original design` if no reference video. Otherwise link `assets/ref_analysis/reference_analysis.md` and list engineering errors corrected.)*
- **Co-Design Decisions (Mode B)**:
  - **Specific variant / mechanism**: *(Exact variant from `research.md`)*
  - **Bottom HUD Metaphor**:
    - `discrete-cycle`: Single-cycle elapsed time (`0.00 -> totalMs`) across sequential stages
    - `continuous-flow`: Spatial energy-path highlight (`PATH 1 -> PATH 5`) while coupled rotating bodies stay in continuous motion; display continuous period/RPM honestly
    - `transient-event`: Input -> Force Transfer -> Peak Load -> Release timeline
  - **Real-Speed Visual Honesty**: *(If physical frequency > 15 Hz at 30fps, state exact strobe/motion-cue disclosure)*

---

## 1. 3-Act Structure
1. **Opening Hook (`0.0s – 3.0s`)**: Full-shot establishing silhouette -> key hook metric + `HOW?` -> smooth slowdown zoom-in
2. **Step-by-Step Visual Breakdown (`3.0s – 34.8s`)**: Follow the causal energy chain with 3D oblique macro cuts, tracking shots, verified callouts, directional arrows, and auto-computed speed badge
3. **Real-Speed Payoff & Finale (`34.8s – 40.0s`)**: High-speed continuous showcase + live counter -> full-shot zoom-out & closing title

---

## 2. Kinematic & Coordinate Contract (Shared by Model, Timeline, `facts.json` & `project.json`)

| Item | Reference Value / Range | Notes |
| :--- | :--- | :--- |
| **Reference Axis** | *(Primary travel/spin axis)* | Cutaway opens `+Z` front face |
| **Travel Stroke / Clearance** | *(Exact min/max & inner clearance `>= 0.3`)* | Register identically in `project.json` `bounds` |
| **Rotation Pivot & Sign** | *(e.g. `+θ=CCW`, `-θ=CW`, shared across coupled bodies)* | Must match HUD curved arrows & flow vectors |
| **Causal Trigger / Flow Dest** | *(Exact coordinates & downstream destinations)* | Enforce in `scripts/assertions.mjs` |
| **Handoff / Linkage Rules** | *(Visibility flags or articulated lever kinematics)* | Prevent teleportation or detached floating parts |

---

## 3. Shot-by-Shot Visual Composition Sheet (9:16 Safe Zones: Top HUD `0–75px`, Stage `75–415px`, Bottom Bar `415–480px`)

| Shot | Window (s) | Badge / HUD Title | Bottom Stage | Camera Target & Frame Fill (%) | Callout Quadrant Budget (Max 2–3) | No-Text Causal Proof (What visually moves what?) | Synced SFX (Physically Accurate) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.0–3.0` | Intro Card | Hidden | Full silhouette (`~75%` width) | Bottom-left, Bottom-right | Establishing contrast & motion speed | High-speed mechanical bed |
| 2 | `3.0–9.0` | `1. ...` | Stage 1 | Close-up (`~65%` stage) | Top-right, Bottom-left | *(Single clear visual cause -> effect)* | *(Verified SFX 1)* |
| 3 | `9.0–16.0` | `2. ...` | Stage 2 | **3D oblique macro** (`~70%`) | Mid-right, Bottom-left | *(Single clear visual cause -> effect)* | *(Verified SFX 2)* |
| 4 | `16.0–22.5` | `3. ...` | Stage 3 | **Tracking shot** (`~65%`) | Top-right, Bottom-left | *(Single clear visual cause -> effect)* | *(Verified SFX 3)* |
| 5 | `22.5–28.8` | `4. ...` | Stage 4 | **3D oblique macro** (`~70%`) | Top-left, Bottom-right | *(Single clear visual cause -> effect)* | *(Verified SFX 4)* |
| 6 | `28.8–34.8` | `5. ...` | Stage 5 | Wide oblique (`~80%`) | Left, Top-center, Right | *(Single clear visual cause -> effect)* | *(Verified SFX 5)* |
| 7 | `34.8–37.4` | Real-speed / Strobe | Counter | Medium-full (`~80%`) | Top-right (max 1) | Continuous coupled high-speed operation | High-speed continuous SFX |
| 8 | `37.4–40.0` | Closing Title | Hidden | Full-shot zoom-out (`~75%`) | None | Clean silhouette resolve | Resolve + spool/settle |

---

## 4. 3D Anchor List (`<subject>Model.js`)

| Anchor Name | Attached Part | Local Coords `(x, y, z)` | Active Shots |
| :--- | :--- | :--- | :--- |
| `ANCHOR_1` | *(Part name)* | `(0.0, 0.0, 0.0)` | *(Shot #)* |
| `ANCHOR_2` | *(Part name)* | `(0.0, 0.0, 0.0)` | *(Shot #)* |
