# Change & Debug History: Swiss Lever Escapement (`watch-escapement`)

| Version | Date/Time (KST) | Summary | Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `2026-12-22 16:26` | Initial Mode B scaffolding (`blueprint-plate`, `discrete-cycle`, `125 MS`), Gate 1 research & storyboard draft | Superseded |
| `v0.2` | `2026-12-22 16:28` | Gate 2 adversarial review (`BLOCKED` -> fixed `ETA 2824-2`, exact `50°` lift math `r_pin=1.177 / L_slot=4.623`, `±270°` amplitude, shared `hudTheme.js` 1-digit intro spacing) -> **PASS** | Superseded |
| `v0.3` | `2026-12-22 16:30` | Visual QA fixes from initial `preview`/`diag`: opened hairspring inner window (`r>=1.48`), aligned active tooth marker rake, reframed Shot 5 (`Z=28`, `HAIRSPRING` anchor lowered) | Superseded |
| `v1.0` | `2026-12-22 16:31` | Final full `1080×1920 30fps` render (`10.99 MB`, `23.4 fps`), auto-QA PASS, 1fps sheets verified, `watch-escapement.gif` exported (`2.08 MB`) | **Final Pass** |

---

## Detailed Trace

### `v0.2` — `2026-12-22 16:28 (KST)` — Gate 2 Adversarial Fact-Check Fixes
- **Symptom & Root Cause**: Independent Gate 2 subagent flagged 1 `CRITICAL`, 2 `HIGH`, 4 `MEDIUM`:
  1. `CRITICAL`: Reference caliber listed `NH35` (actually `3 Hz / 21,600 vph`, not `4 Hz`).
  2. `HIGH`: `r_pin=1.45 / L_slot=4.35` produced `37.2°` lift at `±6°` fork swing rather than stated `52°`.
  3. `HIGH`: Balance amplitude mismatched (`±160°` vs `±166°`) and was unrealistically low compared to healthy `270°–310°`.
  4. `MEDIUM`: `core/engine/hudTheme.js` `blueprint-plate` intro hardcoded `x + 96`, leaving a `78px` blank gap after 1-digit `"8"`.
- **Changes (`Before -> After`)**:
  - `research.md`, `facts.json`, `storyboard.md`: `NH35` -> `ETA 2824-2 / Sellita SW200-1`; `r_pin`: `1.45 -> 1.177`, `L_slot`: `4.35 -> 4.623` (exact `50°` lift at `±6°`); `balAngle`: `±166° -> ±270°` + coral-red index screw breaking 3-spoke symmetry.
  - `core/engine/hudTheme.js`: dynamic `textX = x + Math.max(38, valW + 14)` and right-aligned `HOW?` inside top drafting band.
  - `project.json`: replaced `pistonX` stub with `forkAngle`, `balAngle`, `escStepDeg`, `minAnchors: 12`, and semantic `blueprint-plate` palette/colors.
- **Verification**: Gate 2 signed `adversarialReview.status: "PASS"`.

### `v0.3` — `2026-12-22 16:30 (KST)` — Preview & Diagnostic Visual Polish
- **Symptom & Root Cause**: First `diag_sheet.png` showed (1) `HAIRSPRING` anchor at `(1.8, 1.8)` bleeding its blue leader line upward into the top editorial band in Shot 5 (`t=27.80s–29.50s`), (2) hairspring inner coils overlapping the crimson impulse pin in Shot 3, and (3) `activeToothMarker` offset slightly from the raked club tooth angle.
- **Changes (`Before -> After`)**:
  - `watchEscapementModel.js`: hairspring spiral `r: 0.72..2.87 -> 1.48..3.13` (open inner viewing window, `tubeRadius: 0.085 -> 0.068`); `HAIRSPRING` anchor `(1.8, 1.8) -> (2.25, -0.55)`; `activeToothAngle: 120° -> 120° - pitch*0.18`; `hairspringGroup.rotation.z: 0.16x -> 0.08x`.
  - `timeline.js`: Shot 5 camera `Z: 25.0 -> 28.0`, `lookY: 0.4 -> 0.6`; `HAIRSPRING` callout offset `(24, -16) -> (14, 18)`.
- **Verification**: Re-captured `diag_sheet.png` confirmed zero overlap across all 9 diagnostic timestamps.

### `v1.0` — `2026-12-22 16:31 (KST)` — Final Render, Auto-QA & GIF Export
- **Performance**: `1,200` frames in `51.2s` (**`avg 23.4 fps`**), MP4 `10.99 MB`, GIF `2.08 MB` (`270×480 @ 12fps`, `12.5s`).
- **Verification Evidence**:
  - `verify_engine.mjs`: **PASS** (12/12 anchors, 1,201 frames, 4/4 shot assertions + geometry checks)
  - `ffprobe`: `h264 1080x1920 30/1`, `aac 44100Hz 2ch`, `40.000s`
  - `soundtrack.wav`: `40.000s`, `44100Hz 2ch`, `peak=0.729`, **`RMS=0.154`**
  - 1fps QA sheets: `qa_sheet_01_20.png` & `qa_sheet_21_40.png` visually inspected (**PASS**).
- **Remaining Issues**: None.
