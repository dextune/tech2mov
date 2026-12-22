# Debug & Iteration History: `turbocharger`

> Standard log for tracking **versioned implementation, visual/audio debugging, numeric diffs (Before -> After), and QA verification evidence** for code-driven 3D pixel videos.  
> Follows `[SOP E]` in the workspace root [AGENTS.md](../../AGENTS.md).

---

## Summary Timeline

| Version | Timestamp (KST) | Key Change / Fix | Output / Verification Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `2026-12-22 11:04` | Initial Mode B scaffolding, 3D cutaway model, timeline, assertions, and audio synth | Stage 0 PASS (after badge mode fix) |
| `v0.2` | `2026-12-22 11:06` | Widened full-shot & wastegate camera framing, boosted brass bushing brightness | Preview Pass |
| `v1.0` | `2026-12-22 11:08` | Initial `1080×1920 30fps` render (pre-Gate 1/2 audit) | Superseded by `v2.0` |
| `v2.0` | `2026-12-22 11:28` | Pre-production Gate 1/2 research rebuild: unified CW swirl, tangential volutes, bottom-hinged `-X` wastegate, dual-film floating bearings + compressor-end thrust pad, `2.00 MS` continuous-flow HUD, authentic bypass SFX | Superseded by `v2.1` |
| `v2.1` | `2026-12-22 12:53` | Bespoke Minimalist Kinetic Shorts UI (`turboHud.js`): removed heavy boxes, added vertical HOT/BAR edge-tick meters, colored elbow pointers & slim bottom flow rail | **Final Pass** |

---

## Detailed Change & Debug Log

### `v0.1` — `2026-12-22 11:04 (KST)` — Initial Pipeline Setup
- **Goal / Background**:
  - Mode B original design for a single-scroll exhaust turbocharger with internal wastegate actuator and CHRA oil-film journal bearings (`150,000 RPM` = `2,500` spins/sec, `0.40 MS`/rev, 5 stages: `EXHAUST · TURBINE · SHAFT · COMPRESS · BOOST`).
- **Created / Modified Files**:
  - `project.json`: Locked 5 stages, `0.40 MS` cycle, 10 minimum anchors, and kinematic `bounds`.
  - `storyboard.md`, `project.md`: Locked coordinate contract, 3-act sequence timeline, and 12 3D anchors.
  - `engine/src/turbochargerModel.js`: Hot cast-iron turbine scroll + 10 curved Inconel blades, CHRA + brass floating journal bushings + oil film/feed/drain, cold aluminum compressor scroll + 5 full + 5 splitter billet blades, internal wastegate flapper + spring actuator + boost reference tube, seeded voxel gas/air/oil particles, dynamic point lights.
  - `engine/src/timeline.js`: Pure deterministic `evaluateTimeline(t)` with auto-differentiated `SLOW-MO 1/N`.
  - `scripts/assertions.mjs`: 7 extreme-state assertions (radial clearance, rotation sign, full-revolution span, wastegate open/closed, peak boost, 10+ anchors, NaN).
  - `scripts/generate_audio.py`: BPM 90 dark synthwave backing + turbine spool whine, exhaust pulses, bearing hum, compressor whoosh, and wastegate/BOV flutter.
- **Symptom & Fix during Stage 0**:
  - `verify_engine.mjs` caught 90 frames in Act 1 (`t < 3.0s`) where `speedBadge.mode` was `'SLOW'` with text `'150,000 RPM'` (failing `SLOW-MO 1/N` format). Changed `mode: 'SLOW'` -> `mode: 'REAL'`.
- **Verification Results**:
  - `node projects/turbocharger/scripts/verify_engine.mjs`: PASS (1201 frames, 12 anchors, all assertions passed).
  - `generate_audio.py`: `soundtrack.wav` (`40.00s`, `44100Hz 2ch`, `peak=0.692`, `RMS=0.157`).

---

### `v0.2` — `2026-12-22 11:06 (KST)` — First Preview Inspection & Framing Polish
- **Observed Symptoms**:
  1. Opening/finale full shots (`Z=58`) slightly cropped the outer exhaust downpipe and cold air bellmouth.
  2. Stage 5 `BOOST + GATE` (`Z=27.5–31`) cropped the boost outlet pipe and pushed `WASTEGATE` flush to the left edge.
  3. Floating brass journal bushings inside the dark CHRA appeared slightly dim.
- **Root Cause**:
  1. `9:16` vertical aspect (`0.5625`) required wider `Z` distance for the full horizontal assembly span (`X ∈ [-13.4, +13.4]`).
  2. Base Lambert brass lacked subtle emissive lift inside the shaded bearing housing.
- **Modified Files & Key Numeric Diffs (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/timeline.js` | Act 1 / Finale full-shot `Z` | `58.0` | `74.0` | Show full exhaust-to-intake silhouette |
| `engine/src/timeline.js` | Real-speed shot `Z` | `52.0` | `66.0` | Prevent edge clipping during boost counter |
| `engine/src/timeline.js` | Stage 5 `BOOST + GATE` `Z` | `27.5–31.0` | `42.0–44.0` | Frame wastegate, actuator, and boost outlet together |
| `engine/src/turbochargerModel.js` | `this.mat.brass` | base `0xeab028` | `0xf4be32`, `emissive: 0x261800` | Improve bearing visibility in CHRA cutaway |
| `tools/render_pipeline.py` | `PLAYWRIGHT_EXECUTABLE_PATH` | not read | optional env var | Allow using pre-installed local Chromium binary |

- **Verification Evidence**:
  - `node projects/turbocharger/scripts/verify_engine.mjs`: PASS
  - Preview sheet: `./episodes/ep01-turbocharger/assets/preview/preview_sheet.png` (13 frames, zero JS errors)

---

### `v1.0` — `2026-12-22 11:08 (KST)` — Final Render & Audio/Visual QA Complete
- **Render Performance & Output Metrics**:
  - **File**: `./exports/turbocharger.mp4` (`20.62 MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s`
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s`
  - **WAV (`soundtrack.wav`)**: `40.000s`, `44100Hz`, `2ch`, `peak=0.692`, `RMS=0.157`
  - **Render speed**: `1200 frames` / `67.8s` (avg `17.7 fps`)
- **Verification Evidence**:
  - Headless verification: `node projects/turbocharger/scripts/verify_engine.mjs` PASS
  - Automated QA (`--with-qa`): `[QA][PASS] All stream, audio, and 1fps contact sheet checks passed`
  - Full-duration QA sheets inspected:
    - `./episodes/ep01-turbocharger/assets/qa/qa_sheet_01_20.png`
    - `./episodes/ep01-turbocharger/assets/qa/qa_sheet_21_40.png`
- **Remaining Issues / Future Polish (`v1.1`)**:
  - During the late `BOOST + GATE` wide pullback (`34–35s`), `ACTUATOR` and `BOOST OUT` callout boxes sit slightly close together.
  - `EXHAUST_OUTLET` sits outside frame during the Stage 2 `TURBINE` macro close-up; could be hidden during tight zoom or offset inward.

---

### `v2.0` — `2026-12-22 11:28 (KST)` — Research & Gate 2 Adversarial Audit Rebuild (Final Pass)
- **Observed Symptoms / Root Causes Exposed by Adversarial Audit**:
  1. `v1.0` was built without `[SOP 0.5]` Gate 1/2 pre-production research and hit 5 engineering defects: wastegate bypass routed `+X` toward CHRA, opposing hot/cold swirl signs, sequential 5-stage reciprocating framing forced onto a continuous-flow turbomachine, cold-side BOV flutter SFX misapplied to hot-side wastegate, and `REAL SPEED` label on un-aliased `2.6 rev/s` spin.
  2. `verify_project.mjs` silently skipped `assertions.mjs` when `runCustomAssertions` was misnamed.
  3. Gate 2 independent adversarial audit (`Round 1 BLOCKED`) further caught 6 Critical + 5 High defects before coding: wastegate bottom-hinge sign lock, pushrod/exhaust inlet collision, non-tangential volute entry, `"COMPRESS"` 55px tab overflow, 9:16 frustum clipping, `0.40 MS` slow-mo timer freeze, center-mounted thrust bearing, and missing outer floating-bearing oil film.
- **Modified Files & Key Numeric Diffs (`v1.0 -> v2.0`)**:

| File | Item / Symbol | Before (`v1.0`) | After (`v2.0`) | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `research.md`, `facts.json` | Gate 1–2 artifacts | missing | 5 sourced claims, 6 verified traps, Gate 2 Round 2 `PASS` | Enforce primary-source fact-checking |
| `turbochargerModel.js` | CHRA & wheel spacing | `chraHalfW=4.2`, wheels `±8.2` | `chraHalfW=3.2`, wheels `±5.4`, shaft `R=0.56` | Flush real-world proportions (`1:8.1`) |
| `turbochargerModel.js` | Bearings | static bushings, center collar | dual oil films (`0.08`/`0.12`), `0.40×` floating bronze sleeves, compressor-end thrust pad (`X=+2.35`) | Authentic hydrodynamic CHRA anatomy |
| `turbochargerModel.js` | Volutes & swirl | top `+Z` inlet, opposing swirl | `-Z` rear tangential inlet (`-Y`), `+Z` front boost (`+Y`), unified CW `dα/dt < 0`, true backsweep (`twistZ=+0.96`) | 100% Euler turbomachinery consistency |
| `turbochargerModel.js` | Wastegate | `+X` bypass, no crank lever | bottom hinge `(-8.2, +2.2)`, `+36°` CCW opens flapper `-X` into downpipe, articulated crank arm + `-X` pushrod (`Z=+1.85`) | Collision-free mechanical linkage & `-X` downpipe merge |
| `timeline.js`, `project.json` | Taxonomy & HUD | `0.40 MS`, `"COMPRESS"`, `REAL SPEED` | `2.00 MS` (`5 REVS @ 150K RPM`), `"COMP"`, spatial zone titles, pure ASCII `150K RPM STROBE` + strobe rings | Continuous-flow honesty, zero tab overflow, zero clipped callouts |
| `scripts/generate_audio.py` | Wastegate SFX | `synth_bov_flutter` | `synth_wastegate_bypass_roar` + flapper clack | Eliminate wastegate/BOV confusion |
| `scripts/assertions.mjs` | Custom assertions | `runAssertions` (silently skipped) | `runCustomAssertions` (strictly enforced by `verify_project.mjs`) | Enforce clearances, `0.40×` sleeve ratio, `-X` bypass, strobe disclosure |

- **Render Performance & Output Metrics**:
  - **File**: `./exports/turbocharger.mp4` (`20.25 MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s`
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s`
  - **WAV (`soundtrack.wav`)**: `40.000s`, `44100Hz`, `2ch`, `peak=0.682`, `RMS=0.157`
  - **Render speed**: `1200 frames` / `58.7s` (avg `20.4 fps`)
- **Verification Evidence**:
  - Headless verification (`node projects/turbocharger/scripts/verify_engine.mjs`): **PASS** (`facts.json` PASS, 13/13 anchors, 1,201 frames, all `runCustomAssertions` PASS)
  - Automated QA (`--with-qa`): `[QA][PASS] All stream, audio, and 1fps contact sheet checks passed`
  - Full-duration visual QA sheets inspected: `qa_sheet_01_20.png`, `qa_sheet_21_40.png` — zero overlapping callouts, zero tab overflow, zero clipped framing, clear No-Text Readability throughout.
- **Remaining Issues**: None. Ready for commit/release.

---

### `v2.1` — `2026-12-22 12:53 (KST)` — Minimalist Kinetic Shorts UI (`turboHud.js`)
- **Goal / Symptom**:
  - Default shared `_shared/engine/hudCanvas.js` boxed panels looked too visually similar to the other three projects in the workspace.
- **Modified Files & Key Changes (`v2.0 -> v2.1`)**:
  - `engine/src/turboHud.js` (new): Bespoke `TurboMinimalHUD` reusing pure-ASCII 5×7 bitmap glyphs with zero heavy bordered panels:
    - Left vertical `HOT` / EGT (`520C–950C`) orange segmented edge-tick meter & right vertical `BAR` (`0.0–1.8`) cyan segmented edge-tick meter
    - Borderless top micro-status line + floating kinetic opening hook & titles with animated zone-colored razor accent rule
    - Borderless angled elbow-leader callouts with zone-colored anchor dots and underlines
    - Ultra-slim 2px bottom continuous-flow progress rail (`railW = 252px`, 5 zone nodes) & floating Act 3 `1.8 BAR` readout
  - `engine/index.html`: Wired `TurboMinimalHUD` for all rendering passes while keeping `_shared/engine/hudCanvas.js` untouched for other projects.
- **Render Performance & Output Metrics**:
  - **File**: `./exports/turbocharger.mp4` (`20.86 MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s`
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s` (`peak=0.682`, `RMS=0.157`)
  - **Render speed**: `1200 frames` / `62.2s` (avg `19.3 fps`)
- **Verification Evidence**:
  - `node projects/turbocharger/scripts/verify_engine.mjs`: **PASS**
  - `--with-qa`: `[QA][PASS] All stream, audio, and 1fps contact sheet checks passed`
  - Inspected `qa_sheet_01_20.png` and `qa_sheet_21_40.png` — distinct minimalist aesthetic, crisp 1px spacing on bottom rail, zero overlapping labels or clipped frames.
