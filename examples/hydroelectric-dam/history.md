# Engineering Change & QA Debug History — `hydroelectric-dam`

All timestamps are recorded in `Asia/Seoul` (`KST`, `YYYY-MM-DD HH:mm`).

---

## v0.1 — Gate 1 Research, Gate 2 Independent Adversarial Audit Fixes & Scaffolding (`2026-12-22 18:10 KST`)

- **Symptom & Root Cause**:
  - Independent Gate 2 adversarial review (`research` subagent) flagged 3 `CRITICAL`, 4 `HIGH`, and 5 `MEDIUM` engineering/geometry issues in the initial pre-production draft before coding:
    1. `[C1]` Draft tube exit top lip (`Y = -4.10`) sat above tailrace water (`Y = -5.50`), breaking the liquid seal, while runner elevation sat `16.4 m` above tailrace (exceeding barometric cavitation limit).
    2. `[C2]` `11` runner blades at `300 RPM (5 Hz) / 30 fps` aliased **backward** (`55 - 60 = -5 Hz`), while `24` identical rotor poles strobe-locked at `60 Hz = 2 × 30 fps`.
    3. `[C3]` Straight penstock aimed directly at `TURB_CENTER` pierced the scroll, wicket ring, runner, and shaft with zero tangential swirl.
    4. `[H1–H4]` Pressurized constant-bore penstock flow described as accelerating downward instead of steady velocity + rising static pressure; wicket-gate swept trailing-edge clearance omitted vane half-chord; scroll sat `0.07` units from dam toe; `POWERHOUSE` anchor missing + `DRAFT_UBE` typo; full shots (`Z = 50..54`) clipped horizontal scene edges at `40°` FOV.
- **Modified Files & Key Numeric Diffs (`Before -> After`)**:
  - `research.md`, `facts.json`, `storyboard.md`, `project.json`:
    - Elevation scale: `Y_res +8.5 / Y_tail -5.5 (14.0u)` -> `Y_res +9.0 / Y_tail -3.5 (12.5u = 100 m)`, `TURB_CENTER`: `(+5.4, -3.2)` -> `(+6.2, -3.5)` ($H_s = 0\text{ m}$), `DRAFT_EXIT`: `(+10.8, -5.8, R=1.70)` -> `(+11.2, -5.6, R=1.35)` (`top lip -4.25 < -3.50`, `6 m` submerged).
    - Runner blades: `11` (`-5 Hz` backward) -> **`13`** (`+5.0 Hz` forward CW) + 2 contrasting rotor spider arms (`10 Hz`) + 1 brass/white phase stripe & shaft keyway (`5 Hz`).
    - Penstock geometry: straight center hit -> `-51.2°` leg to `(+3.2, -3.5, -2.25)` + horizontal `-Z` tangential feeder stopping at `X = +4.65` into outer scroll volute (`-Z -> +X -> +Z -> -X` CW).
    - Clearances: wicket pivot `1.75` / runner `1.38` -> wicket pivot `1.95` (half-chord `0.34`, max open `50°`, `r_min = 1.704`) / runner `1.25` (`swept clearance = 0.454 >= 0.30`), scroll `R_in = 2.45` (`outer clearance = 0.229 >= 0.15`), dam-to-scroll `0.07` -> `1.56`.
    - Part-load & intake gate: `wicketOpen [0.35, 1.0]` -> `[0.50, 1.00]`; `gateLift [0.0, 1.0]` -> parked open `1.0` (isolation gate).
    - Anchors: `13` (`minAnchors: 13`, missing `POWERHOUSE`) -> `15` (`minAnchors: 14`, fixed `DRAFT_TUBE`).
    - Added `arcXZ` horizontal-plane 3D arrow helper to `core/engine/hudTheme.js`.
- **Verification Evidence**:
  - Independent `research` subagent re-verified all 4 files and issued Gate 2 **`PASS`** (`facts.json` updated to `adversarialReview.status: "PASS"`).
- **Render Performance**: N/A (pre-production gate).
- **Next Actions**: Implement `hydroelectricDamModel.js`, `timeline.js`, `assertions.mjs`, `generate_audio.py`, and run Stage 0 & Stage 1 visual QA.

---

## v0.2 — Stage 0 Glyph Fix & Stage 1 Preview/Diagnostic Visual QA Polish (`2026-12-22 18:14 KST`)

- **Symptom & Root Cause**:
  1. Initial `verify_engine.mjs` caught unsupported `FONT_5X7` glyph `|` in `roundsCounter.label = "300 RPM | 60 HZ"` (`f1128`).
  2. Visual inspection of initial `preview_sheet.png` and `diag_sheet.png` revealed: (a) orange copper stator bottom peeked behind Shot 4's top title (`TORQUE UP, RPM LOCKED`), (b) `STEP-UP XFMR` overlapped HV grid sparks in Shot 6, (c) `24-POLE ROTOR` and `COPPER STATOR` sat on top of the stator/rotor mesh in Shot 5, (d) `13-BLADE RUNNER` touched the yellow CW rotation arrow in Shot 4, (e) wide shots (`Z = 66`) left extra black space below bedrock, and (f) wicket gate opening benefited from an upper rotating cyan operating ring + brass levers.
- **Modified Files & Key Numeric Diffs (`Before -> After`)**:
  - `engine/src/timeline.js`:
    - `roundsCounter.label`: `"300 RPM | 60 HZ"` -> `"300 RPM - 60 HZ"`.
    - Shot 4 camera: `[8.6, -1.5, 17.8] -> [6.2, -3.5, 0]` -> `[8.5, -2.5, 16.6] -> [6.2, -4.65, 0]` (moves orange stator completely off top of frame).
    - Wide shots: `Z = 66 / 64 / 68, lookY = 0.8` -> `Z = 60.5 / 59.5 / 62.5, lookY = 0.2`.
    - Callout offsets: `PENSTOCK (16,22) -> (26,-12)`, `FRANCIS_RUNNER (16,-18) -> (20,-54)`, `ROTOR_POLES (-48,-38) -> (-48,-82)`, `STATOR_COILS (8,34) -> (-36,74)`, `TRANSFORMER (-28,-32) -> (-88,-32)`, Shot 7 `ROTOR_POLES (12,-32) -> (-62,-52)`.
  - `engine/src/hydroelectricDamModel.js`:
    - Added rotating cyan upper wicket-gate operating ring + brass pin levers, increased vane thickness `0.15 -> 0.19`, and added darker sub-bedrock rock stratum (`Y = -10.7`) for clean 9:16 vertical grounding.
- **Verification Evidence**:
  - `node projects/hydroelectric-dam/scripts/verify_engine.mjs`: `PASS` (`15` anchors, `1,201` frames, `0` issues).
  - Visually verified updated `episodes/ep01-hydroelectric-dam/assets/preview/preview_sheet.png` and `assets/qa/diag_sheet.png`.
- **Render Performance**: Preview/diag capture `< 4s`.
- **Next Actions**: Execute full `1080×1920 30fps` batch render (`--with-qa`), inspect 1fps QA sheets, and export highlight GIF.

---

## v1.0 — Full 1080×1920 Render, Auto-QA, 1fps Visual Inspection & Highlight GIF (`2026-12-22 18:16 KST`)

- **Symptom & Root Cause**: Final production render, automated stream/audio anomaly verification, full 40-frame visual inspection, and README highlight GIF export.
- **Modified Files & Key Numeric Diffs (`Before -> After`)**:
  - Generated `episodes/ep01-hydroelectric-dam/assets/soundtrack.wav` (`40.000s`, `44100Hz 2ch`, `peak=0.702`, `RMS=0.171`).
  - Exported `exports/hydroelectric-dam.mp4` (`1080×1920`, `30fps`, `40.0s`, `16.68 MB`) and `exports/hydroelectric-dam.gif` (`270×480 @ 12fps`, `6.0s`, `0.94 MB`).
  - Updated workspace `package.json`, `README.md`, and `AGENTS.md`.
- **Verification Evidence**:
  - `verify_engine.mjs`: `PASS` (`hydro-dam clearances OK (runner=0.45, gap=0.35, submerge=0.75), 5.00 revs locked 300 RPM while 45->100 MW`).
  - `ffprobe`: Video `h264 1080x1920 30/1 duration=40.000000s`; Audio `aac 44100Hz 2ch duration=40.000000s`; `0` black frames; `0` silent dropouts.
  - Visual inspection of `episodes/ep01-hydroelectric-dam/assets/qa/qa_sheet_01_20.png` and `qa_sheet_21_40.png`: all 40 frames passed cleanly with zero text overlaps, clean negative space, clear `45 -> 100 MW` wicket-gate surge at constant `300 RPM`, and submerged draft tube seal.
- **Render Performance**: `1,200` frames in `61.8s` (`avg 19.4 fps`, peak `23.0 fps`), `16.68 MB` MP4, `0.94 MB` GIF, audio `RMS = 0.171`.
- **Remaining Issues / Next Actions**: None — `v1.0` complete and ready for repository showcase.
