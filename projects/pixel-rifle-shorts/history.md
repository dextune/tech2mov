# Debug & Iteration History: `pixel-rifle-shorts`

> **Target Video**: `HOW AUTOMATIC RIFLES WORK` (AK-47 3D Cutaway, 40.0s, `1080×1920`, `30fps`)  
> **Final Output**: [how-automatic-rifles-work.mp4](./exports/how-automatic-rifles-work.mp4)

---

## Summary Timeline

| Version | Date/Time (KST) | Key Changes / Issue Resolution | Output / Verification Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `2026-12-20 22:10` | Reference video analysis & initial 3D engine, shader, HUD, and audio setup | 1st Preview extracted (4 defects found) |
| `v0.2` | `2026-12-20 22:16` | Fixed inverted cutaway direction, pulled back 9:16 camera Z, tuned lighting/Bayer dither/particles | 2nd Preview Pass |
| `v0.3` | `2026-12-20 22:19` | Expanded opening/ending full-shot margins, aligned locking collar, 1st full render (`21.15 MB`) | Found `8.0s` bullet tracking lag during 40-frame QA |
| `v0.4` | `2026-12-20 22:21` | Synced live bullet-X camera tracking for `6.5~9.95s` & final re-render (`21.17 MB`) | **Final Audio & Visual QA Pass** |
| `v0.5` | `2026-12-20 22:26` | Migrated from `flow-movie` to standalone `c:\project-sub\pixel-movie` workspace & codified standards | Preview verified after migration |
| `v0.6` | `2026-12-20 23:09` | Option A AK-47 cutaway precision overhaul (clearances, rotating bolt, gas port, ejector, 30-rd follower, 12 RPS, audio, HUD) | **Final Audio & Visual QA Pass (`24.08 MB`)** |
| `v0.7` | `2026-12-20 23:16` | Promoted lessons to workspace standards (`AGENTS.md`, `README.md`, `_templates/`) & automated QA pipeline (`verify_engine.mjs`, `render_video.py`) | **Pipeline QA Pass** |
| `v0.8` | `2026-12-20 23:34` | Extracted shared core (`_shared/`), dual-mode CLI (`tools/analyze_reference.py`, `init_project.py`), generic contract verifier (`verify_project.mjs`), and batch clip renderer (`render_pipeline.py`) | **Shared Pipeline Pass** |

---

## Detailed Change & Debug Log

### `v0.1` — `2026-12-20 22:10 (KST)` — Reference Analysis & Initial Pipeline Setup
- **Reference video analysis (`ffprobe` + `ffmpeg` + Python)**:
  - Source spec: `1080×1920` (`9:16`), `30fps`, `1200 frames` (`40.00s`), `H.264 + AAC 44100Hz stereo`
  - Pixel grid analysis: Adjacent-pixel differential periodicity on the center crop of `frame_04.png` peaked at `step=4` (`dx=9.15, dy=10.20`) -> confirmed **native `270×480` render followed by 4× nearest-neighbor upscale**.
  - Visual style: Ordered Bayer 4×4 dithering, depth-based 1px dark outline, flame/gas pixel bloom, 3D perspective camera.
  - Audio spectrum analysis: `20–120Hz` accounted for `80.6%`, strong transient spacing `1.333s / 2.667s` -> confirmed **BPM 90 dark synthwave / 8-bit sub-bass + synced mechanical SFX**.
- **Initial implementation files**:
  - `engine/src/pixelShader.js`: 3-Pass WebGLRenderTarget pipeline (Bloom Extract+H-Blur -> V-Blur -> Depth Outline + Bayer 4×4 Dither + Quantize)
  - `engine/src/rifleModel.js`: AK-47 cutaway 3D assembly, 2 display stands, perspective grid floor, 30-rd curved magazine, rotating bolt (`TEETH`/`CLAW`), hammer/spring/auto-sear (`CATCH`), 140-cube voxel particle pool, 3D anchor projector
  - `engine/src/timeline.js`: 40.0s 11-sequence deterministic pure function `evaluateTimeline(t)`
  - `engine/src/hudCanvas.js`: Built-in 5×7 bitmap pixel font HUD (speed badge, intro card, typing title, 3D callouts, yellow arrows, bottom `0.00 MS / OF 83 MS` 6-stage bar, `ROUNDS` counter)
  - `engine/index.html`: `270×480` WebGL2 + 2D HUD composite host (`window.renderFrameDataUrl`)
  - `scripts/generate_audio.py`: BPM 90 8-bit BGM + timeline-synced SFX synthesizer (`soundtrack.wav`, `40.0s`, `44100Hz stereo`, `RMS=0.159`)
  - `scripts/render_video.py`: Local HTTP server + Playwright Chromium WebGL2 capture + FFmpeg pipe encoder (supports `--preview` and full render)
- **Initial environment issue & fix**:
  - PowerShell inline Python command hit backslash escaping errors -> separated into a multiline string variable (`js = '''...'''`) and confirmed Playwright WebGL2 support (`WebGL 2.0 (OpenGL ES 3.0 Chromium)`).

---

### `v0.2` — `2026-12-20 22:16 (KST)` — 1st Preview Inspection & 4 Core Defect Fixes
- **Observed symptoms (visual review of 1st `preview_sheet.png`)**:
  1. At `7.5s` (`BULLET`), the copper bullet was hidden behind the barrel wall; at `18.2s` (`TEETH`), the barrel locking collar occluded the cyan lugs.
  2. At `0.2s`, `4.1s`, `22.0s`, and `35.8s`, framing was zoomed too tight horizontally, cropping the stock, hammer, and stands.
  3. Overall 3D steel/brass tones were darker than reference and Bayer 4×4 checkerboard dithering was too subtle.
  4. At `10.6s` (`GAS PORT`), flame voxel cubes were too large and clumped together.
- **Root Cause**:
  1. `createCutawayTube()` applied `geo.rotateY(+Math.PI / 2)` to `ExtrudeGeometry`, mapping 2D `+X` to `-Z` (back wall) and `-X` to `+Z` (front face). The original `thetaStart = +Math.PI * 0.42` closed the front (`+Z`) and opened the back (`-Z`).
  2. On a `270×480` portrait frame (`aspect = 0.5625`), horizontal FOV is `0.5625×` narrower than Three.js vertical FOV, but `camZ` had been set to `11~29` using landscape intuition.
  3. Lighting (`Ambient 0.75`, `Key 1.35`) and shader quantization (`levels = 18`, `dither = 1.15`) were too soft for crisp 8-bit dither contrast.
  4. Gas port particle scale (`0.24~0.66`) was oversized for close-up shots.
- **Modified files & key numeric diffs (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/rifleModel.js` | `createCutawayTube` default `thetaStart` | `+Math.PI * 0.5` | `-Math.PI * 0.58` | Open front (`+Z`), keep back wall (`-Z`) |
| `engine/src/rifleModel.js` | `barrelOuter`, `barrelInner`, `gasTube` `thetaStart` | `+0.42π` / `+0.44π` | `-0.58π` / `-0.56π` | Expose bullet and piston rod inside bores |
| `engine/src/rifleModel.js` | `collarGeo` (`thetaStart`, `thetaLength`) | `+0.28π, 1.48π` | `-0.65π, 1.30π` | Expose rotating bolt `TEETH` from front |
| `engine/src/rifleModel.js` | `caseGeo` (chamber case cutaway) | `+0.45π` | `-0.55π` | Expose powder inside chamber |
| `engine/src/rifleModel.js` | `AmbientLight` / `keyLight` / `fillLight` | `0.75 / 1.35 / 0.55` | `1.15 / 1.75 / 0.72` | Match reference bright steel/brass tone |
| `engine/src/rifleModel.js` | Material palette (`steelMid`, `brass`, `copper`, `wood`) | `0x5d6777 / 0xdca024 / 0xd6743c / 0x85491e` | `0x768296 / 0xeab028 / 0xec864b / 0x995522` | Stronger part contrast & readability |
| `engine/src/rifleModel.js` | Gas port / barrel particle size | `0.22~0.66` | `0.14~0.42` + lower residual gas | Crisper pixel spark granularity |
| `engine/src/pixelShader.js` | `levels` / `dither` factor | `18.0` / `1.15 / levels` | `13.0` / `1.45 / levels` | Clear Bayer 4×4 checkerboard dithering |
| `engine/src/timeline.js` | `CAM_KEYS` full `camZ` & `fov` | `Z: 6.1~29.5`, `fov: 36~42` | `Z: 9.0~53.0`, `fov: 38~44` | Eliminate horizontal cropping in 9:16 |

- **Verification evidence**:
  - Visual check of 2nd `episodes/ep01-automatic-rifle/assets/preview/preview_sheet.png` -> all 10 keyframes passed cutaway orientation, framing, callouts, and arrows.

---

### `v0.3` — `2026-12-20 22:19 (KST)` — Full-Shot Framing Polish & 1st Full Render (40-Frame QA)
- **Modified files & key numeric diffs (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/timeline.js` | `0.0s / 40.0s` full-shot `camX, camY, camZ` | `-9.5, 4.5, 52.0~53.0` | `-14.0, 5.5, 68.0` | Frame full silhouette from stock buttplate to muzzle & both stands |
| `engine/src/rifleModel.js` | `collar.position.x` | `3.95` | `3.62` | Align locking collar directly behind `TEETH` |
| `engine/src/rifleModel.js` | `GridHelper` colors | `0x2e3b52 / 0x1e2738` | `0x3b4d6b / 0x26334a` | Improve perspective floor grid visibility |

- **1st full render metrics**:
  - `1200/1200 frames`, `24.7s` elapsed (`54.1 fps`), `21.15 MB`
  - `ffprobe`: `h264 1080×1920 30/1 40.000000s` + `aac 44100Hz 2ch 40.000000s`
- **Issue found during 40-frame full QA sheet review (`qa_sheet_01_20.png`, `qa_sheet_21_40.png`)**:
  - **Symptom**: At `8.0s`, the copper bullet (`BULLET`) drifted near the left edge of the frame and clipped.
  - **Root Cause**: `mech.bulletX` followed nonlinear acceleration `accel = Math.pow(u, 1.35)`, while camera X followed `smoothstep` interpolation across `CAM_KEYS`, creating a mid-shot (`~8.0s`) phase lag.

---

### `v0.4` — `2026-12-20 22:21 (KST)` — Live Bullet Camera Tracking Fix & Final QA Pass
- **Modified files & key numeric diffs (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/timeline.js` | Sequence 3 (`6.5~9.99s`) `camera.pos[0]`, `camera.look[0]` | Fixed `CAM_KEYS` interpolation | Live `trackX = clamp(mech.bulletX, 7.6, 22.6)` | Keep bullet centered regardless of acceleration curve |

- **Final render metrics**:
  - **File**: [how-automatic-rifles-work.mp4](./exports/how-automatic-rifles-work.mp4) (`21.17 MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s`
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s`, `RMS=0.159`
  - **Render performance**: `1200 frames` / `24.4s` (`54.3 fps`)
- **Verification evidence**:
  - Single-frame verification at `8.0s`: [verify_08s.png](./episodes/ep01-automatic-rifle/assets/qa/verify_08s.png) — copper bullet (`BULLET`), propellant gas, wood handguard cutaway, piston rod, and `0.62 MS / FIRE` HUD perfectly centered (**QA Pass**).

---

### `v0.5` — `2026-12-20 22:26 (KST)` — Standalone Workspace Migration & Documentation
- **Changes**:
  - Separated from the Google Flow workspace (`c:\project-sub\flow-movie`) and migrated the full project to `c:\project-sub\pixel-movie\projects\pixel-rifle-shorts`.
  - Created root [AGENTS.md](../../AGENTS.md), [README.md](../../README.md), and `_templates/` (`project.md`, `storyboard.md`, `history.md`), establishing the debug history rule (`[SOP E]`).
- **Verification evidence**:
  - Ran `python c:\project-sub\pixel-movie\projects\pixel-rifle-shorts\scripts\render_video.py --preview` after migration (`preview_sheet.png` regenerated cleanly).
  - Verified complete removal of legacy `c:\project-sub\flow-movie\projects\pixel-rifle-shorts`.
- **Future expansion candidates**:
  - Add Korean HUD font/text mode option (`?lang=ko` / `--lang ko`).
  - Consider promoting shared core (`pixelShader.js`, `hudCanvas.js`, `render_video.py`) to root `_shared/` when adding topics 2–3.

---

### `v0.6` — `2026-12-20 23:09 (KST)` — Option A AK-47 Cutaway Precision Overhaul & Final QA
- **Symptoms & Root Causes**:
  - **Initial mechanical/visual defects (Option A overhaul scope)**:
    1. Gas block occluded the front of the barrel (`Y=0.15`), hiding the bullet during `8.0~8.8s`, and `gasPortIntensity` / muzzle flash timing mismatched physical passage.
    2. Full retraction risked clipping the bolt carrier/recoil spring into the rear trunnion (`X=-6.20`) and wood stock; rotating bolt diagonal cam track, locking abutment/raceway, bottleneck 7.62×39mm case, rifling spin, and 30-rd follower/zigzag spring were oversimplified.
    3. Hammer rotation sign/pivot, ejector (`X=+0.25`) ejection vector (slow-mo vs real speed), feeding overlap/clipping, real-speed `12 RPS` (`24->0 EMPTY`), reload chambering (`30->29`, trigger released), automatic `SLOW-MO 1/N`, and audio sync were inconsistent.
  - **4 HUD/camera defects found during 1st integrated preview review (fixed & passed on 2nd pass)**:
    1. `27.6s` (`FEED`): With 24 rounds left, `FOLLOWER` callout clipped into the bottom timeline bar (`y=480-57`) due to missing bottom safe-margin clamp in `drawCallout`.
    2. `18.2s / 18.5s` (`UNLOCK`): `CAM_TRACK` anchor sat at the left edge (`x≈0`), clipping the left box border and narrowing the diagonal cam track view.
    3. `4.8s` (`FIRE`): `PRIMER` / `FIRING PIN` callout boxes hugged the right edge (`x=270`).
    4. `31.8s` vs `32.5s` (`LOCK`): Checked for title typing reversal -> Node check confirmed `progress=1.000` locked across `30.70~34.50s` (earlier 4×3 diagnostic grid index was misread, mistaking `30.5s` for `32.5s`).

- **Modified files & key numeric diffs (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/rifleModel.js` | Gas block `gbLeft/gbRight/gbBack` Y range | Occluded barrel axis (`Y=0.15`) from front | `Y=[0.72, 2.55]` (barrel front `+Z` fully open) | Keep `8.0~8.8s` bullet passage & gas port venting visible |
| `engine/src/rifleModel.js` | Bolt carrier / recoil spring | Insufficient rear clearance on retraction | `bcTop X_local=[-1.60,+3.20]`, retracted `-4.20` (`0.40` clearance), spring base `X=-6.15`, `L0=5.40`, `scale.x>=0.22` | Prevent clipping into rear trunnion (`-6.20`) & stock |
| `engine/src/rifleModel.js` | Rotating bolt / cam / case / firing pin | Simple cylinder & static collar | Diagonal cam track cutout, `TEETH` (`X_local=+0.18, Y=±0.58`), front trunnion locking abutment (`X=3.30..3.52`), firing pin (`Z=0.00, 1.62..4.07, +0.11->4.18`), bottleneck 7.62×39mm case + 4-groove rifling | Accurate mechanical representation |
| `engine/src/rifleModel.js` | Fire control group / magazine / anchors | Simple hammer, static rounds, 14 anchors | Hammer pivot `(0.35,-0.82,0.05)` (`+1.18/-0.68 rad`), auto-sear `(-1.35,+0.18,0.12)` (`0/-0.52 rad`), fixed ejector `(0.25,0.15,-0.28)`, 30-rd double-stack mag + dynamic follower/10-bar spring + `magHideTop`/`magCatchPress`, 18 anchors | Kinematic causality & 30-round parity |
| `engine/src/timeline.js` | `SLOW-MO 1/N` & ejection vector | Hardcoded badge / mismatched trajectory | `evalSlowMoMs(t)` central finite difference (`dt=0.05`, 2 sig figs), unified `(-X,+Y,+Z)` ejection across all sections | Physical & numeric consistency |
| `engine/src/timeline.js` | `CAM_KEYS` sequence 6 (`UNLOCK`) | Tight close-up (left `CAM_TRACK` clipped) | `[17.0, 7.0, 1.5, 11.2, 2.75, 0.15, 0, 38]` / `[19.4, 6.4, 1.4, 10.8, 2.75, 0.15, 0, 38]`, `CAM_TRACK (ox:8, oy:-34)` | Show cam track, cam lug, and `TEETH` together with left margin |
| `engine/src/timeline.js` | `FIRING PIN` / `PRIMER` / `FOLLOWER` callouts | Right-edge hug / `FEED` bar overlap | `FIRING PIN (ox:-72, oy:-30)`, `PRIMER (ox:-62, oy:18)`, hide `FOLLOWER` during `FEED` (`NEW ROUND` only) | Eliminate HUD edge clipping & bottom bar overlap |
| `engine/src/hudCanvas.js` | `drawCallout` / `drawSpeedBadge` | Incomplete bottom safe-margin clamp | `bottomSafeY = h - 57`, `by <= bottomSafeY - boxH - 4`, skip if `targetY > bottomSafeY - 2`, `6px` side padding & badge width clamp | Guarantee full-frame HUD legibility |
| `scripts/generate_audio.py` | SFX timeline & muzzle blast | Missing muzzle blast / minor offset drift | Synced `0.00~0.85s` (5 shots @ 6 RPS), `0.85~1.85s` (12->0 decel), `8.55s` (gas port), `9.45s` (new `synth_muzzle_blast`), `24.10s` (ejector), `34.80~36.80s` (24 shots @ 12 RPS), `36.85~38.95s` (reload & chambering) | 100% frame-accurate A/V sync |
| `storyboard.md`, `project.md` | Standard workspace docs | Missing `storyboard.md` / outdated spec | Authored `storyboard.md` (3 acts, 11 sequences, 18 anchors), updated `project.md` with Option A spec & QA commands | SOP A documentation compliance |

- **Verification Evidence**:
  - JS console/page errors: `0` (verified on Playwright `preview` and `diag` captures)
  - Preview sheet: [preview_sheet.png](./episodes/ep01-automatic-rifle/assets/preview/preview_sheet.png)
  - Diagnostic sheets: `episodes/ep01-automatic-rifle/assets/qa/diag_sheet_12.png`, `episodes/ep01-automatic-rifle/assets/qa/diag_sheet_v2.png` (`4.0s, 4.8s, 8.3s, 8.6s, 9.5s, 18.5s, 24.1s, 24.4s, 27.6s, 30.5s, 31.8s, 32.5s, 36.0s, 38.7s`)
  - Full 1fps QA sheets: [qa_sheet_01_20.png](./episodes/ep01-automatic-rifle/assets/qa/qa_sheet_01_20.png), [qa_sheet_21_40.png](./episodes/ep01-automatic-rifle/assets/qa/qa_sheet_21_40.png) — passed visual check across all 40s with no typos, overlaps, clipping, or lost tracking.
  - `ffprobe` stream check:
    - Video: `h264`, `1080×1920`, `30/1 fps`, `duration=40.000000s`
    - Audio: `aac`, `44100 Hz`, `2ch stereo`, `duration=40.000000s`

- **Render Performance & Output Metrics**:
  - Final MP4: [how-automatic-rifles-work.mp4](./exports/how-automatic-rifles-work.mp4) (`24.08 MB`)
  - Render performance: `1200 frames` / `29.2s` (`45.1 fps`)
  - Audio WAV (`soundtrack.wav`): `40.000s`, `44100Hz stereo`, `peak=0.765`, `RMS=0.166` (meets `0.15~0.24` target)

- **Remaining Issues / Next Actions**:
  - No blocking or defect issues (`Final Audio & Visual QA Pass`).
  - Optional future expansions: Korean HUD mode (`?lang=ko`), promote common modules to `_shared/`.

---

### `v0.7` — `2026-12-20 23:16 (KST)` — Workspace Pipeline & Standard Document Hardening
- **Symptoms & Root Causes**:
  - Kinematic, timeline, HUD, and QA defects discovered during `v0.6` needed to be codified into workspace SOP (`AGENTS.md`), templates (`_templates/`), and automated verification/render scripts to prevent regressions in new projects.
  - Legacy `render_video.py` had (1) unused `cmd` dead code in `render_preview()`, (2) non-blocking JS console error logging, and (3) no custom diagnostic capture (`--diag`), tile timestamp header bars, or automated `ffprobe`/WAV RMS/1fps QA sheet generation.
  - Because `engine/package.json` uses `"type": "commonjs"`, direct named imports of `rifleModel.js` / `timeline.js` from Node ESM threw `SyntaxError`.
- **Modified files & key changes (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `scripts/verify_engine.mjs` | Newly created | None | Loads unmodified modules via `data:` URL ESM wrapper + 1,201-frame `NaN`/stroke/`ms` monotonicity/badge format/18-anchor cross-check + 6 extreme assertions | Catch kinematic/numeric defects in <1s before rendering |
| `scripts/render_video.py` | Shared capture/tile/QA helpers | Only `--preview` + full render, dead code, non-blocking JS errors | Added `capture_frames(add_header=True)` (`16px` `t=XX.XXs` header bar), `build_contact_sheet()` (black padding for empty slots), `--diag`, `--qa`, `--with-qa`, `--allow-errors`; fail fast on JS errors by default | Prevent diagnostic confusion & enable one-click QA |
| `AGENTS.md` | `[SOP A~D]`, parallel guide | Basic procedure & 10-frame preview focus | Added pre-locked coordinate contract, kinematic/clearance/handoff rules, auto `SLOW-MO 1/N` derivative, 1:1 rate parity, HUD safe clamp, 4-stage QA (0–3), `/swarm` ownership split | Prevent recurrence & raise workspace standard |
| `README.md`, `_templates/*.md`, `project.md` | Templates & reproduction commands | Legacy flow / missing coordinate contract & 7-point checklist | Added `verify_engine.mjs`, `--diag`, `--with-qa`, `--qa`, coordinate contract table, 7-point quality checklist | Align new project scaffolding |

- **Verification Evidence**:
  - `node projects/pixel-rifle-shorts/scripts/verify_engine.mjs`: `exit 0` — 18 anchors (17 used), 1,201 frames, 6 extreme assertions all PASS.
  - `python projects/pixel-rifle-shorts/scripts/render_video.py --preview`: `exit 0` — 0 JS errors, [preview_sheet.png](./episodes/ep01-automatic-rifle/assets/preview/preview_sheet.png) generated.
  - `python projects/pixel-rifle-shorts/scripts/render_video.py --diag 4.8,8.6,18.5,24.1,30.5,36.0`: `exit 0` — [diag_sheet.png](./episodes/ep01-automatic-rifle/assets/qa/diag_sheet.png) generated; `t=XX.XXs (fXXXX)` header bars visually verified (black padding for empty slots in 6-tile/5-col grid OK).
  - `python projects/pixel-rifle-shorts/scripts/render_video.py --qa`: `exit 0` — `h264 1080x1920 30/1 dur=40.000000s`, `aac 44100Hz 2ch dur=40.000000s`, `soundtrack.wav` `peak=0.765, RMS=0.166`, regenerated [qa_sheet_01_20.png](./episodes/ep01-automatic-rifle/assets/qa/qa_sheet_01_20.png) / [qa_sheet_21_40.png](./episodes/ep01-automatic-rifle/assets/qa/qa_sheet_21_40.png).
- **Output Metrics**:
  - Existing final MP4 (`how-automatic-rifles-work.mp4`, `24.08 MB`) retained unchanged as the verification target (no engine/audio edits).
- **Remaining Issues / Next Actions**:
  - None (`Pipeline QA Pass`). Apply `AGENTS.md` stages 0–3 and `_templates/` directly to subsequent topics.

---

### `v0.8` — `2026-12-20 23:34 (KST)` — Shared Core (`_shared/`, `tools/`) Extraction & Dual Intake Modes (Reference / Topic Co-Design)
- **Symptoms & Root Causes**:
  1. New topics previously duplicated `pixelShader.js`, `hudCanvas.js`, audio DSP, and verify/render scripts from `pixel-rifle-shorts`, while `hudCanvas.js` hardcoded AK-47's 6 `STAGES`, `'OF 83 MS'`, and English-only bitmap font.
  2. There was no separated intake workflow or automated analysis/scaffolding tooling for reference-driven (**Mode A**) vs topic co-design (**Mode B**) projects.
  3. Inspecting motion/audio in a short window required re-rendering the entire 40s video, with no automatic black-frame or silence/clipping detection.
- **Modified/Created files & key changes (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `_shared/engine/*`, `_shared/audio/synth_core.py` | Shared engine, HUD, utils, audio core | Duplicated inside project | Extracted `pixelShader.js` (injected `THREE`), `hudCanvas.js` (dynamic `stages`/`totalLabel` + **Hangul alpha threshold `>=92` binary dot fallback**), `cutawayUtils.js` (`computeSlowMoDenom`, `+Z` tube, `AnchorRegistry`), `synth_core.py` | Maximize reuse across projects & built-in EN/KO HUD |
| `tools/analyze_reference.py` | Mode A automated reference reverse-engineer | Manual one-off commands | `ffprobe` + single-phase-dominance pixel scale estimation + scene cut detection + audio BPM/band ratio/transient extraction -> `reference_analysis.md/.json` | Quantitative planning data in ~10s for reference videos |
| `tools/init_project.py`, `_templates/project.json` | Mode A & B one-click scaffolding | Manual folder/file copy | Supports `--mode <reference\|topic> --lang <en\|ko>`, auto-generates `project.json` + starter 3D engine/audio/docs & links `node_modules` junction | Faster new-topic startup & zero path typos |
| `tools/verify_project.mjs`, `tools/render_pipeline.py` | Generic contract verifier & batch render/QA | Per-project hardcoding | Generic verification from `project.json` `bounds` + workspace-root HTTP serving + batch PNG streaming + `--start-sec/--end-sec` partial clip render + black/silence anomaly detection | Automated verification & faster motion iteration |
| `projects/pixel-rifle-shorts/*` | `project.json`, `assertions.mjs`, wrappers | Standalone local scripts | Added `project.json` manifest, split `assertions.mjs`, converted `hudCanvas.js`/`pixelShader.js` to shared adapters, turned `verify_engine.mjs`/`render_video.py` into delegating wrappers | Preserve 100% backward CLI compatibility & remove duplication |

- **Verification Evidence**:
  - `node projects/pixel-rifle-shorts/scripts/verify_engine.mjs` -> 18 anchors, 1,201 frames, 6 extreme assertions all PASS.
  - `python projects/pixel-rifle-shorts/scripts/render_video.py --start-sec 16.7 --end-sec 20.7` -> 4s synced audio clip rendered in `5.2s`.
  - `python tools/analyze_reference.py` -> tested on `how-automatic-rifles-work.mp4`, detected `BPM 90.9`, sub-bass `81.9%`, 6 major scene cuts, generated `reference_analysis.md`.
  - `python tools/init_project.py --lang ko` smoke test -> verified Korean dot HUD rendering (4-stroke stage labels, callouts, intro card) and cleaned up temp directory.
- **Remaining Issues / Next Actions**:
  - None (`Shared Pipeline Pass`). New projects can start immediately in Mode A or Mode B.
