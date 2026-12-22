# <Project Title> (`<topic-slug>`)

- **Created**: `YYYY-MM-DD`
- **Entry Mode**: `Mode A (Reference-Driven)` | `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `discrete-cycle` | `continuous-flow` | `transient-event`
- **Status**: `Active` | `Completed` | `Archived`
- **Manifest**: `./project.json`
- **Research & Fact Contract**: `./research.md` · `./facts.json` (`adversarialReview.status: "PASS"`)
- **Format**: `1080×1920` (`9:16`, `270×480` 4× nearest-neighbor) / `30fps` / `<total duration, e.g., 40.0s>` / `H.264 + AAC 44100Hz Stereo`
- **HUD Language**: `English` (default, pure ASCII 5×7 bitmap)
- **Storyboard**: `./storyboard.md`
- **Debug History**: `./history.md`
- **Final Export**: `./exports/<video-slug>.mp4` · `./exports/<video-slug>.gif`

---

## 1. Topic & Operating Cycle Specification
- **Target Device**: *(e.g., 4-stroke gasoline internal combustion engine / Swiss lever watch escapement)*
- **Single-Cycle Duration**: *(e.g., `OF 83 MS` / `OF 20 MS` / `OF 1.00 S`)*
- **Bottom Timeline Stages (4–6 stages)**: *(e.g., `INTAKE` | `COMPRESS` | `IGNITE` | `EXHAUST`)*
- **Opening Hook Text**: *(e.g., `6,000 RPM` -> `50 EXPLOSIONS A SECOND. HOW?`)*
- **Closing Text / Watermark**: *(e.g., `4-STROKE CYCLE / 50 TIMES A SECOND`, no watermark or user-specified)*
- **Coordinate Contract Summary**: *(Detailed values recorded in `./storyboard.md` — axes, stroke min/max, housing clearance `>= 0.3`, rotation sign)*

---

## 2. 3D Model & Color Coding
- **Static housing/frame**: `#4d5768` / `#768296`
- **Primary moving parts**: `#b2becf` / `#eef4fa`
- **Key locking/coupling parts**: `#35e4f5` (cyan)
- **Springs/elastic elements**: `#4ca4ff` (sky blue)
- **Impact/valve/active elements**: `#e05238` (coral red)
- **Special materials/energy**: *(e.g., brass `#eab028`, combustion flame `#fff8cc` -> `#ff621c`)*

---

## 3. Reproduction & Render Commands

```bash
# 0) Automated headless full-frame, facts, bounds, FONT_5X7, overflow & 3D frustum verification
node scripts/verify_engine.mjs

# 1) Synthesize 8-bit BGM + mechanical SFX
python3 scripts/generate_audio.py --out episodes/ep01-<slug>/assets/soundtrack.wav

# 2) Fast preview, causal diagnostic sheet & partial clip check
python3 scripts/render_video.py --preview
python3 scripts/render_video.py --diag 4.8,8.6,18.5,24.1,30.5,36.0
python3 scripts/render_video.py --start-sec 16.5 --end-sec 21.0 --out episodes/ep01-<slug>/assets/qa/clip_test.mp4

# 3) Final 1080x1920 30fps MP4 render + automated QA (ffprobe / WAV RMS / 1fps sheets) & highlight GIF
python3 scripts/render_video.py --with-qa
python3 scripts/render_video.py --gif
```

---

## 4. Quality Assurance Results (Audio & Visual QA)
- **Stage 0 automated checks (`verify_engine.mjs`)**: Pass/fail status for `NaN`, bounds, monotonicity, and anchor cross-checks
- **Video/audio streams (`ffprobe`)**: `h264 1080x1920 30/1`, `aac 44100Hz 2ch`, duration match, and WAV RMS (`0.15–0.24` recommended)
- **7-Point Quality Checklist**:
  1. Rotating part signs and HUD curved arrow directions match
  2. Cutaway opening and unobstructed view along moving part / projectile travel paths
  3. No inner housing interpenetration at maximum displacement (recoil/extension)
  4. Visual accuracy of driving causality (cam track / locking lugs / ejector / follower + spring)
  5. No duplication, teleportation, or contradictory ejection direction during handoffs
  6. `REAL SPEED` period matches auto-differentiated `SLOW-MO 1/N` values
  7. Zero JS console errors, clean HUD callout safe margins and no overlaps
- **Revision History**: *(Record issues found and fixed during QA — see `./history.md` for full details)*
