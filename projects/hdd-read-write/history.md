# Debug & Iteration History: `hdd-read-write`

> Standard log for tracking **versioned implementation, visual/audio debugging, numeric diffs (Before -> After), and QA verification evidence** for code-driven 3D pixel videos.  
> Follows `[SOP E]` in the workspace root [AGENTS.md](../../AGENTS.md).

---

## Summary Timeline

| Version | Timestamp (KST) | Key Change / Fix | Output / Verification Status |
| :--- | :--- | :--- | :--- |
| `v0.1` | `2026-12-22 13:28` | Mode B scaffolding (`continuous-flow`, `classic-boxed`), Gate 1 research & `facts.json` | Gate 2 Round 1 `BLOCKED` |
| `v0.2` | `2026-12-22 13:31` | Fixed Stage B `-X` local-frame contract, swapped `TMR_READ`/`WRITE_COIL` to trailing edge, centered VCM yoke (`300°`), parented arm anchors, pure-ASCII copy | Gate 2 Round 2 **`PASS`** |
| `v1.0` | `2026-12-22 13:34` | Dual-stage 3D HDD model, timeline, SFX, Stage 0 verification, `1080×1920 30fps` render & 40-frame QA | **Final Pass** |

---

## Detailed Change & Debug Log

### `v0.1` -> `v0.2` — `2026-12-22 13:31 (KST)` — Gate 1 Research & Gate 2 Adversarial Audit Fixes
- **Root Causes Caught Before Coding (Round 1 `BLOCKED`)**:
  1. `HIGH-1`: Self-contradictory `-X` prose and missing slider-local side-elevation viewing contract for Stage B.
  2. `HIGH-2`: Inverted transducer order (`WRITE_COIL` was upstream `+X`, `TMR_READ` downstream `-X`).
  3. `HIGH-3`: VCM magnet yoke `(7.4, -7.8)` sat off-center from the actual `289.7°–310.3°` coil sweep, and `VCM_ARM`/`VCM_COIL` anchors were static world coordinates.
  4. `MEDIUM-1/2/3`: Leftover draft line, missing `TO` in `NOT TO SCALE`, unsupported `FONT_5X7` glyphs (`~`, `_`), and missing source URLs.
- **Key Numeric Diffs (`Round 1 -> Round 2`)**:

| File | Item | Before | After | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `research.md`, `storyboard.md` | Stage B frame | unspecified `-X` | slider-local `+X` leading tip -> `-X` trailing pivot | Match Stage A CW `tip -> pivot` |
| `hddReadWriteModel.js` | Transducer order | `TMR=35.1, WRITE=36.9` | `TMR=36.2` (upstream), `WRITE=34.8` (trailing `-X`) | Authentic trailing-edge PMR head |
| `hddReadWriteModel.js` | VCM yoke & anchors | `(7.4, -7.8)`, static anchors | `300.0°` `(8.0, -7.6, 0.4)`, parented to `armGroup` | Symmetric `±10.3°` coil sweep |
| `storyboard.md`, `facts.json` | Copy & URLs | `~5-10`, `_`, org names | `5-10 NM AIR GAP`, spaces, source URLs | Pure `FONT_5X7` compatibility |

- **Gate 2 Round 2 Verdict**: **`PASS`** (`2026-12-22 13:32 KST`).

---

### `v1.0` — `2026-12-22 13:34 (KST)` — Implementation, Final Render & Full Audio/Visual QA
- **Created / Modified Files**:
  - `engine/src/hddReadWriteModel.js`: Dual-stage 3D cutaway (`Stage A` macro platter + VCM at `X≈0`; `Stage B` magnified PMR/SUL/air-bearing cross-section at `X=+36`), 16 vertical `FLUX N/S` domain pillars, glowing amber write flux loop mirroring through `SUL`, 12 anchors.
  - `engine/src/timeline.js`: Deterministic `evaluateTimeline(t)` (`0.00 -> 8.33 MS`, `SLOW-MO 1/3,300..1/4,100`), `7200 RPM STROBE` badge, `RPM 7200` counter.
  - `scripts/assertions.mjs`: `runCustomAssertions` enforcing pivot clearance, `TMR_READ > WRITE_COIL`, CW 1.0-rev span, zero head crash (`gap >= 0.70`), VCM arm sweep `[109.5°, 130.5°]`, active `SUL` flux loop, and `7200 RPM STROBE`.
  - `scripts/generate_audio.py`: BPM 90 synthwave bed + 120 Hz brushless spindle hum, air-bearing whoosh, Lorentz VCM seek clicks, TMR read pings, and inductive write flux pulses.
- **Render Performance & Output Metrics**:
  - **File**: `./exports/hdd-read-write.mp4` (`7.47 MB`)
  - **Video (`ffprobe`)**: `h264`, `1080×1920`, `30/1 fps`, `40.000000s`
  - **Audio (`ffprobe`)**: `aac`, `44100 Hz`, `2ch stereo`, `40.000000s`
  - **WAV (`soundtrack.wav`)**: `40.000s`, `44100Hz`, `2ch`, `peak=0.696`, `RMS=0.156`
  - **Render speed**: `1200 frames` / `46.7s` (avg `25.7 fps`)
- **Verification Evidence**:
  - `node projects/hdd-read-write/scripts/verify_engine.mjs`: **PASS** (12/12 anchors, 1,201 frames, all assertions PASS)
  - `--with-qa`: `[QA][PASS] All stream, audio, and 1fps contact sheet checks passed`
  - Inspected `preview_sheet.png`, `diag_sheet.png`, `qa_sheet_01_20.png`, `qa_sheet_21_40.png` — zero overlaps, zero clipping, distinct `classic-boxed` UI, `PIXEL_MOVIE=0`, `HANGUL=0`.
- **Remaining Issues**: None.
