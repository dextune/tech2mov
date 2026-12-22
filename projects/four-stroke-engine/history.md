# Debug & Iteration History: `four-stroke-engine`

> This document is the standard log tracking **versioned implementation, visual/audio debugging, numeric diffs (Before -> After), and QA verification evidence** for this code-driven 3D pixel video.  
> Logging rules follow `[SOP E]` in the workspace root [AGENTS.md](../../AGENTS.md).

---

## Summary Timeline

| Version | Date/Time (KST) | Key Changes / Resolved Issues | Deliverables / Verification Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `2026-12-20 23:56` | Built initial 3D DOHC 4-stroke cutaway model, timeline, and soundtrack; ran 1st headless/preview verification | Identified 3 defects in 1st visual review |
| `v0.2` | `2026-12-21 00:01` | Removed cam callout-to-title contact, resolved 2:1 timing gear CW arrow occlusion, boosted spark arc contrast, and added `SPARK_GAP` anchor | Preview & Diag Pass (0 defects) |
| `v1.0` | `2026-12-21 00:02` | Completed final `1080×1920 30fps` fast batch render and passed full 40-frame Audio/Visual QA | **Final Pass** |
| `v1.1` | `2026-12-22` | Motor Atlas section plates, re-cut camera coverage and machined cut faces | Source verified; sampled browser smoke only, no new video export |

---

## Detailed Change & Debugging Log

### `v0.1` — `2026-12-20 23:56 (KST)` — Initial 4-Stroke DOHC Cutaway Pipeline Build & 1st Verification
- **Goal / Symptom & Root Cause**:
  - Built a 40-second 3D cutaway Shorts pipeline for a single-cylinder DOHC 4-stroke gasoline engine (`6,000 RPM` = `50 EXPLOSIONS` per second, 1 cycle `720° = 20.0 MS`).
  - The 1st headless check (`verify_engine.mjs`) passed, but visual inspection of `--preview` and `--diag` identified 3 defects: (1) `INTAKE CAM`/`EXHAUST CAM` callouts touched the top title box, (2) the cam CW arc arrow during `2:1 TIMING GEARS` was occluded behind the top title box, and (3) unburned particles during the ignition arc (`17.6–20.2s`) switched immediately to high-brightness yellow (`compressGold`) right after `360°`, burying the electric arc while the `ELECTRIC ARC` callout pointed near the piston crown (`COMBUSTION`, `Y=4.35`).
- **Created/Modified Files & Key Values (`Initial Build`)**:
  - `engine/src/fourStrokeEngineModel.js`: `+Z` fully open vertical cylinder (`createCutawayTube` + `rotateZ(+PI/2)`, inner R `2.15`, outer R `2.75`), exact slider-crank (`R=2.0`, `L=6.2`, TDC `+3.0`/crown `+4.10`, BDC `-1.0`), DOHC dual cams (`±1.55, +8.5`, 2:1 `camAngle=crankAngle*0.5`, 12T/24T timing sprockets + 28-link chain), intake/exhaust valves (`±1.35`, max lift `0.85`, lowest `Y=4.25 > 4.10`, zero collision) + blue coil springs, spark plug electric arc (`352..374°`), 140 `mulberry32` voxel particles + dynamic `combustionLight`/`sparkLight`, and 13 registered 3D anchors.
  - `engine/src/timeline.js` & `engine/index.html`: 40.0s (`1200f @ 30fps`) pure function, `makeSlowMoBadge` automatic finite-difference `SLOW-MO 1/N`, 6-cycle opening with jump-free TDC stop, 4-stroke ultra-slow-mo 3D oblique close-ups, and `▶ REAL SPEED` 50Hz continuous ramp-up (`CYCLES`).
  - `scripts/generate_audio.py`: BPM 90 dark synthwave BGM + stroke-synchronized mechanical SFX, electric arc, explosion, and 50Hz pulse WAV (`40.00s`, `44100Hz 2ch`, `peak=0.745`, `RMS=0.167`).
  - `project.json`, `storyboard.md`, `project.md`, `scripts/assertions.mjs`: Registered kinematic contract (`bounds`, `minAnchors=12`) and 8 extreme-state assertions.
- **Verification Evidence**:
  - Headless verification: `node projects/four-stroke-engine/scripts/verify_engine.mjs` PASS (1201f scan, 13/13 anchors, 8 assertions passed, full-range min valve-to-piston clearance `+0.923`).
  - Preview / diagnostic sheets: `./episodes/ep01-four-stroke-engine/assets/preview/preview_sheet.png`, `./episodes/ep01-four-stroke-engine/assets/qa/diag_sheet.png` (0 JS console errors, 3 visual defects reported).
- **Render Performance / Audio Metrics**:
  - WAV: `soundtrack.wav` (`40.000s`, `44100Hz 2ch`, `peak=0.745`, `RMS=0.167`, 0 clipping). (Full render not yet executed.)
- **Remaining Issues / Next Actions**:
  - Resolve the 3 visual defects from 1st review (fixed in `v0.2`), then re-verify and run full render.

---

### `v0.2` — `2026-12-21 00:01 (KST)` — Fixed 3 Preview/Diag QA Defects & Passed Re-Verification
- **Observed Symptoms**:
  1. `INTAKE CAM` at `t=05.50s, 06.80s, 09.00s` (`INTAKE`) and `EXHAUST CAM` at `t=29.50s, 29.80s` (`EXHAUST`) callout boxes pressed against/touched the bottom border of the top title box.
  2. At `t=33.20s, 33.40s` (`2:1 TIMING GEARS`), the cam gear CW arc arrow was completely occluded behind the top title box and invisible, and the `2:1 CAM GEAR` callout sat tightly beneath the title box.
  3. At `t=17.60–20.20s` (`POWER` spark arc close-up), the entire combustion chamber turned solid bright yellow from the first frame, burying the cyan-white electric arc, and the `ELECTRIC ARC` leader line pointed near the piston crown (`Y=4.35`).
- **Root Cause**:
  1. In `timeline.js`, the upper cam callout `oy` values (`-28`/`-26`) placed labels too high, colliding with the top title box (`y=39..66`).
  2. The projected region of the cam gear CW arc arrow (`a0: 2.35 → a1: 0.85`, top of cam `Y≈10.45`) overlapped the top title box and was hidden behind it in HUD draw order.
  3. In `fourStrokeEngineModel.js`, all unburned particles switched to `compressGold` (`#ffe26a`) immediately after `crankDeg >= 360`, initial `flameFront` was too large (`spark * 0.35`), and the `ELECTRIC ARC` callout reused the `COMBUSTION` (`Y=4.35`) anchor.
- **Modified Files & Key Numeric Diffs (`Before → After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/timeline.js` | `INTAKE CAM` / `EXHAUST CAM` callouts | `ox:-34, oy:-28` / `ox:-52, oy:-26` | `ox:16, oy:10` / `ox:-78, oy:14` (shifted paired valve/spring down) | Remove contact with bottom edge of top title box |
| `engine/src/timeline.js` | `2:1 TIMING GEARS` camera, callout & CW arc | `lookY:1.4`, `2:1 CAM GEAR (ox:-42, oy:-24)`, `r:1.95, a0:2.35→a1:0.85` | `lookY:2.0`, `2:1 CAM GEAR (ox:20, oy:16)`, `r:1.85, a0:4.05→a1:2.65` | Clear title box occlusion and clarify CW arrow on left side of cam |
| `engine/src/fourStrokeEngineModel.js` | Ignition-phase unburned particles, flame front & `SPARK_GAP` | All `compressGold` from `360°`, immediate `flameFront` expansion, reused `COMBUSTION` | Keep unburned `mistBlue`/`mistCyan`, gradual expansion from `364°`/`366°`, added `SPARK_GAP` (`Y≈4.96`) | High contrast for cyan-white electric arc and gradual flame kernel growth |
| `engine/src/timeline.js` | `ELECTRIC ARC` callout anchor | `anchor: 'COMBUSTION', ox:-54, oy:22` | `anchor: 'SPARK_GAP', ox:-86, oy:20` | Point directly to spark plug electrode gap |

- **Verification Evidence**:
  - Headless verification: `node projects/four-stroke-engine/scripts/verify_engine.mjs` PASS (1201f scan, `14/14` anchor cross-checks, 8 custom assertions passed, min valve-to-piston clearance `+0.923`).
  - Preview / diagnostic sheets: visual inspection of `./episodes/ep01-four-stroke-engine/assets/preview/preview_sheet.png` (12 frames) and `./episodes/ep01-four-stroke-engine/assets/qa/diag_sheet.png` (12 frames: `1.5,5.5,6.8,9.0,17.8,18.4,18.8,19.4,20.2,29.8,33.2,33.4`) confirmed all 3 defects resolved, 0 JS console errors.
- **Render Performance / Audio Metrics**:
  - Preview/diagnostic captures complete (kept existing `soundtrack.wav`, `RMS=0.167`).
- **Remaining Issues / Next Actions**:
  - 0 preview/diag defects -> proceed to `v1.0` final `1080×1920 30fps` full render and auto/visual QA.

---

### `v1.0` — `2026-12-21 00:02 (KST)` — Final Render & 40-Frame Audio/Visual QA Complete
- **Goal / Background & Change Summary**:
  - With `v0.2` visual verification passed, generated final `1080×1920 30fps` H.264/AAC distribution video and completed full 1fps (40-frame) automated and visual QA.
- **Modified Files & Outputs**:
  - `exports/four-stroke-engine.mp4`: Generated final 40.0s 9:16 Shorts distribution video.
  - `episodes/ep01-four-stroke-engine/assets/qa/qa_sheet_01_20.png`, `qa_sheet_21_40.png`: Extracted and inspected full 1fps QA sheets.
  - `history.md`: Recorded `v0.1`, `v0.2`, `v1.0` SOP E history entries.
- **Render Performance & Output Metrics**:
  - **File**: `./exports/four-stroke-engine.mp4` (**27.31 MB**)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s` (0 black frames)
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s`
  - **WAV Metrics**: `soundtrack.wav` `40.000s`, `44100Hz`, `2ch`, `peak=0.745`, **RMS=0.167** (0 peak clipping, 0 mid-track silence >= 0.6s)
  - **Render Performance**: `1200 frames` / **21.7s** (avg **55.4 fps**)
- **Verification Evidence**:
  - Stage 0 headless verification: `node projects/four-stroke-engine/scripts/verify_engine.mjs` exit 0 PASS (`14/14` anchors, 1201f 0 `NaN`, 8 assertions PASS, min valve-to-piston clearance `+0.923`).
  - Stage 1 preview/diagnostic sheets: `./episodes/ep01-four-stroke-engine/assets/preview/preview_sheet.png`, `./episodes/ep01-four-stroke-engine/assets/qa/diag_sheet.png` PASS.
  - Stage 2 automated QA (`--with-qa`): `ffprobe` stream integrity, WAV peak/silence/RMS, and black-frame detection all PASS.
  - Stage 3 full visual inspection: all 40 frames across `./episodes/ep01-four-stroke-engine/assets/qa/qa_sheet_01_20.png` (1–20s) and `./episodes/ep01-four-stroke-engine/assets/qa/qa_sheet_21_40.png` (21–40s) passed (`+Z` cutaway fully open, slider-crank seated, 2:1 DOHC cam depression and blue spring compression, high-contrast electric arc and combustion bloom, clean spacing and direction on all callouts/arrows, 0 JS errors).
- **Reproduction Commands**:
  ```powershell
  node projects/four-stroke-engine/scripts/verify_engine.mjs
  python projects/four-stroke-engine/scripts/generate_audio.py --out projects/four-stroke-engine/episodes/ep01-four-stroke-engine/assets/soundtrack.wav
  python projects/four-stroke-engine/scripts/render_video.py --with-qa
  ```
- **Remaining Issues / Future Improvements**:
  - Currently 0 defects (`Final Pass`). Future extensions could add a Korean HUD (`--lang ko`) variant or an inline-4 firing order (1-3-4-2) follow-up episode.

---

### `v1.1` — `2026-12-22 (KST)` — Motor Atlas section plates (source revision)
- **Design**: Replaced the overlay stack with a full-engine opening between two fixed type bands. During the breakdown, one anchored leader identifies the part in focus; four sectional piston/port pictograms and a machine-time rule locate the current stroke. Cut to the electrode gap, piston, crank drive and exhaust on the existing events instead of panning across unrelated parts.
- **Illustration**: Split the port flanges around open throats; added exposed gasket leaves, plug thread lands, pierced cam wheels and bore section hatching. Sectioned the near crank cheek to reveal the rod end and journal against a turned counterweight. The new detailing is fixed to the block or its existing parent assembly.
- **Source files**: `engine/index.html`, `engine/src/sectionPlate.js` (new), `engine/src/timeline.js`, `engine/src/fourStrokeEngineModel.js`. No external art, dependencies, audio or export changes.
- **Numeric check**: `node /tmp/four-stroke-verify.mjs` (temporary project-scoped harness) compared 1,201 samples including the endpoint against the pre-edit timeline. Mechanical state, cycle timing/progress, speed readout and counter matched. All 14 anchors projected finite coordinates; every active detail leader targeted a point inside the camera gate. The project's seven extreme-state checks and full clearance scan passed (minimum valve gap `+0.923`).
- **Browser smoke**: Local Chromium/SwiftShader called the native `renderFrameDataUrl` API at 0 s and the 12 project preview times, without page or console errors. Revisiting frames 0 and 564 after other shots gave identical PNG bytes. Checked representative native frames and confirmed the portrait stage fits a `390×844` CSS viewport. No production render, contact sheet, ffprobe or audio QA performed for this revision; the existing MP4 is unchanged.

#### Final export evidence — 2026-12-22 10:29 KST
- Rendered the exact reviewed source from commit `1178c1e` with the project-local render entry point. All 1,200 frames rendered in 43.6 s (27.5 fps). The 7,178,612-byte MP4 is 1080×1920, 30 fps, H.264/yuv420p, 40.000 s, with 44.1 kHz stereo AAC. The 270×480 native visual is pixel-scaled for delivery.
- The independent delivery check verified stream properties, duration, and packet counts. A full FFmpeg decode reported no black run of at least 0.15 s or silence of at least 0.6 s under the tested thresholds. Encoded audio mean/peak: –15.5/–2.5 dB; regenerated source WAV RMS: 0.167. Checksums matched across all four rendering-source files before and after capture.
- The eight-second, intentionally silent side-by-side edit samples intake, compression, power and exhaust at matching timestamps. Its eight displayed frame pairs were visually reviewed; the separate full-resolution poster comes from 20.75 s. The existing baseline export was preserved.
