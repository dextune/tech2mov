# Debug & Iteration History: `watch-escapement`

> Standard log tracking **per-version implementation, visual/audio debugging, numeric diffs (Before → After), and QA verification evidence** for this code-driven 3D pixel video.  
> Logging rules follow `[SOP E]` in the workspace root [AGENTS.md](../../AGENTS.md).

---

## Summary Timeline

| Version | Timestamp (KST) | Key Change / Issue Resolved | Artifact / Verification Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `2026-12-20 23:58` | Built Swiss lever escapement 3D cutaway, timeline, HUD, and audio; clean preview/diagnostic sheet inspection | Verify / Preview / Diag Pass |
| `v1.0` | `2026-12-21 00:00` | Final `1080×1920 30fps` full render (`59.8 fps`, `16.41 MB`) and 40-frame full-range automated + visual QA passed | **Final Pass** |

---

## Detailed Change & Debug Log

### `v0.1` — `2026-12-20 23:58 (KST)` — Initial pipeline build & first preview/diagnostic inspection pass
- **Symptoms / Goals & Design Rationale**:
  - Topic: How a mechanical watch Swiss lever escapement works (`28,800 vph / 4 Hz / 8 ticks/sec`, single-beat period `125.0 MS`, 4 stages `UNLOCK · IMPULSE · DROP · SWING`, English 5×7 bitmap HUD).
  - 8 distinct Z-layers structurally eliminate interference/clipping across the mainspring barrel → intermediate gear → 15-tooth club-tooth brass escape wheel → pallet fork (entry/exit ruby jewels, left/right banking pins) → balance wheel (cyan impulse pin, 12 brass timing screws) → breathing blue hairspring → balance bridge → 8Hz sweep seconds hand.
  - Reflects the true horological ratio (`4.0 MS` impulse/unlock vs `121.0 MS` free harmonic oscillation), driving the auto-differentiated `SLOW-MO 1/N` badge dynamically through `1/5,400 → 1/5,700 → 1/5,400 → 1/81`.
- **Modified Files & Key Numeric Diffs (`Initial template → v0.1 confirmed`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/watchEscapementModel.js` | `ESCAPEMENT_GEOM` / Z-layers & anchors | Template stub | 8 Z-layer separated assembly, 15-tooth club-tooth escape wheel (`-12°/beat`), dynamic breathing hairspring (`112 seg`), `13` 3D anchors | Ensure `+Z` front cutaway readability and interference-free meshing |
| `engine/src/timeline.js` | `evaluateTimeline(t)` / `evalBeatKinematics` | Template stub | `40.0s (1200f)`, `4.0 MS` unlock/impulse + `121.0 MS` SHM swing, IK pin↔notch seating (`|thetaB|≤0.907`), 3D oblique ruby impulse (`9.5–17.5s`) | Guarantee kinematic continuity (C1 deceleration, pop-free act cuts) and right-hand rule arrow accuracy |
| `scripts/assertions.mjs` | Extreme kinematic assertions | None | 6 custom assertions (UNLOCK, IMPULSE, DROP 12°, SWING +2.20rad breathing, REAL SPEED 288°, act-transition continuity) | Strengthen headless automated regression checks |
| `scripts/generate_audio.py` | 8-bit BGM & synced SFX | Template stub | `BPM 90` dark synthwave + slow-mo impact SFX + `8Hz` 24-beat tick sequence (`peak=0.765, RMS=0.196`) | 1:1 audio synchronization with visual beat timing |
| `project.json` | `cycle` / `bounds` / `diagTimes` | Default template | `125.0 MS`, `palletAngleRad [-0.22,0.22]`, `balanceAngleRad [-2.25,2.25]`, `diagTimes [1.5,4.8,13.5,20.8,29.7,36.2]` | Lock declarative contract and key causal diagnostic timestamps |

- **Verification Evidence**:
  - **Headless verification**: `node projects/watch-escapement/scripts/verify_engine.mjs` → `exit 0` PASS (1201 frames scanned, 0 `NaN`, `13/13` 3D anchors referenced, all 6 custom assertions passed).
  - **Preview / Diagnostic sheets**:
    - `./episodes/ep01-watch-escapement/assets/preview/preview_sheet.png` (10 frames)
    - `./episodes/ep01-watch-escapement/assets/qa/diag_sheet.png` (6 frames: `t=1.50, 4.80, 13.50, 20.80, 29.70, 36.20s`)
  - **Visual inspection results**:
    - Intro card (`8 TICKS / A SECOND. / NO BATTERY. HOW?`, width `222px` < panel `234px`) has zero overflow.
    - 15-tooth brass escape wheel, entry/exit red ruby jewels, steel pallet fork, left/right brass banking pins, cyan impulse pin, balance wheel, and breathing blue hairspring all crisp with zero clipping.
    - All callouts obey horizontal safe margins (`≥6px`), yellow rotation/impulse arrows match right-hand coordinate signs, `SLOW-MO 1/N` (`1/5,400 → 1/5,700 → 1/5,400 → 1/81`) transitions dynamically, 0 JS console errors.
- **Render Performance / Audio Metrics**:
  - WAV artifact: `./episodes/ep01-watch-escapement/assets/soundtrack.wav` (`40.000s`, `44100Hz`, `2ch`, `peak=0.765`, `RMS=0.196`, 0 clipping).
- **Remaining Issues / Next Actions**:
  - No visual, kinematic, or HUD defects found in first preview/diagnostic sheets → proceed immediately to `v1.0` full render and automated/full-range QA.

---

### `v1.0` — `2026-12-21 00:00 (KST)` — Final render & Audio/Visual QA complete
- **Symptoms / Goals & Root Cause**:
  - Following `v0.1` verification pass, executed final distribution `1080×1920 30fps` MP4 encode, automated stream/audio/black-frame anomaly QA (`--with-qa`), and 40-frame 1fps full-range visual inspection. (No further code edits required.)
- **Modified Files & Key Numeric Diffs (`Before → After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `exports/watch-escapement.mp4` | Final distribution video | Not generated | `1080×1920`, `30fps`, `40.000s`, `16.41 MB` | Completed fast RGBA batch full render |
| `episodes/ep01-watch-escapement/assets/qa/qa_sheet_*.png` | 1fps full-range QA sheets | Not generated | `qa_sheet_01_20.png`, `qa_sheet_21_40.png` (40 frames total) | Evidence for full-range visual integrity check |
| `history.md` | SOP E history log | Template | Full `v0.1` and `v1.0` verification metrics recorded | Ensure traceability and reproducibility |

- **Render Performance & Artifact Metrics**:
  - **File**: `./exports/watch-escapement.mp4` (`16.41 MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s` (0 black frames)
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s` (`soundtrack.wav`: `peak=0.765`, `RMS=0.196`, zero peak clipping or mid-track silence)
  - **Render speed**: `1200 frames` / `20.1s` (avg `59.8 fps`, 0 JS console errors)
- **Verification Evidence**:
  - **Headless verification**: `node projects/watch-escapement/scripts/verify_engine.mjs` PASS (exit 0)
  - **Automated QA (`--with-qa`)**: `ffprobe` video/audio stream specs, duration match (`40.000000s`), WAV RMS (`0.196`) & peak (`0.765`), and black-frame detection all PASS
  - **Full-range 1fps visual QA sheets**:
    - `./episodes/ep01-watch-escapement/assets/qa/qa_sheet_01_20.png` (`f01–f20`: opening 8Hz→slow-mo deceleration, UNLOCK cyan pin↔fork notch seating, 3D oblique IMPULSE ruby plane sliding, DROP entry — all frames nominal)
    - `./episodes/ep01-watch-escapement/assets/qa/qa_sheet_21_40.png` (`f21–f40`: DROP exit ruby impact spark & banking pin stop, SWING hairspring breathing contraction/expansion & CCW→CW reversal arrows, `▶ REAL SPEED` 8Hz 24-beat `BEATS` counter, seconds hand sweep, and finale zoom-out — all frames nominal)
- **Reproduction Commands**:
  ```powershell
  node projects/watch-escapement/scripts/verify_engine.mjs
  python projects/watch-escapement/scripts/generate_audio.py --out projects/watch-escapement/episodes/ep01-watch-escapement/assets/soundtrack.wav
  python projects/watch-escapement/scripts/render_video.py --with-qa
  ```
- **Remaining Issues / Next Actions**:
  - No remaining defects — ready for final release (`Final Pass`).
  - Future expansion option: Korean binarized bitmap HUD (`hudLanguage: "ko"`) variant can be produced.
