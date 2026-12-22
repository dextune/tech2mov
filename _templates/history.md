# Debug & Iteration History: `<topic-slug>`

> Standard log for tracking **versioned implementation, visual/audio debugging, numeric diffs (Before -> After), and QA verification evidence** for code-driven 3D pixel videos.  
> Follow `[SOP E]` in the workspace root [AGENTS.md](../../AGENTS.md).

---

## Summary Timeline

| Version | Timestamp (KST) | Key Change / Fix | Output / Verification Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `YYYY-MM-DD HH:mm` | Initial planning, 3D model, shader, HUD, and audio pipeline setup | Pending Preview |
| `v0.2` | `YYYY-MM-DD HH:mm` | First preview inspection and numeric tuning | Preview Pass |
| `v1.0` | `YYYY-MM-DD HH:mm` | Final `1080×1920 30fps` render and full-duration QA pass | **Final Pass** |

---

## Detailed Change & Debug Log

### `v0.1` — `YYYY-MM-DD HH:mm (KST)` — Initial Pipeline Setup
- **Goal / Background**:
  - *(Topic summary, reference analysis metrics: resolution, FPS, duration, audio traits, etc.)*
- **Created / Modified Files**:
  - `engine/src/<subject>Model.js`: *(Major parts and 3D anchor list)*
  - `engine/src/pixelShader.js`: *(Native resolution, dithering levels, bloom settings)*
  - `engine/src/timeline.js`: *(Sequence intervals and camera keyframes)*
  - `engine/src/hudCanvas.js`: *(HUD elements and font settings)*
  - `scripts/generate_audio.py`: *(BPM, BGM arrangement, key SFX timestamps)*
- **Verification Results**:
  - *(Summary of initial run / preview results)*

---

### `v0.2` — `YYYY-MM-DD HH:mm (KST)` — First Preview QA & Debugging
- **Observed Symptoms**:
  1. *(e.g., internal part occluded by outer housing on a specific frame)*
- **Root Cause**:
  1. *(e.g., `+Z` front face remained closed after rotating `ExtrudeGeometry`)*
- **Modified Files & Key Numeric Diffs (`Before -> After`)**:

| File | Item / Symbol | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `engine/src/...` | `<param>` | `<old>` | `<new>` | `<Root-cause fix description>` |

- **Verification Evidence**:
  - Headless verification: `node scripts/verify_engine.mjs` result
  - Preview / diagnostic sheets: `./episodes/ep01-<slug>/assets/preview/preview_sheet.png`, `./episodes/ep01-<slug>/assets/qa/diag_sheet.png`
  - Results: *(Pass/Fail per item)*

---

### `v1.0` — `YYYY-MM-DD HH:mm (KST)` — Final Render & Audio/Visual QA Complete
- **Render Performance & Output Metrics**:
  - **File**: `./exports/<video-slug>.mp4` (`<size> MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `<duration>s`
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `<duration>s`, `RMS=<value>`
  - **Render speed**: `<total frames> frames` / `<elapsed>s` (`<avg fps> fps`)
- **Verification Evidence**:
  - Headless verification: `node scripts/verify_engine.mjs` PASS
  - Automated QA (`--qa`): `ffprobe` stream & WAV RMS PASS
  - Full-duration QA sheets: `./episodes/ep01-<slug>/assets/qa/qa_sheet_01_20.png`, `qa_sheet_21_40.png`
  - Notable frames checked: *(Links to individual verified frames if needed)*
- **Reproduction Commands**:
  ```powershell
  node scripts/verify_engine.mjs
  python scripts/generate_audio.py --out episodes/ep01-<slug>/assets/soundtrack.wav
  python scripts/render_video.py --with-qa
  ```
- **Remaining Issues / Future Improvements**:
  - *(e.g., optional localization variant, custom channel watermark option, normal+color outline)*
