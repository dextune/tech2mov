# How HDD Read/Write Heads Work (`hdd-read-write`)

- **Created**: `2026-12-22`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `continuous-flow`
- **Status**: `Completed (v1.0 — Gate 1/2 Verified + Classic Boxed UI)`
- **Manifest**: `./project.json`
- **Research & Fact Contract**: `./research.md` · `./facts.json` (`adversarialReview.status: "PASS"`)
- **UI Preset**: `classic-boxed` (dark-navy bordered panels + 5-tab bar)
- **Format**: `1080×1920` (`9:16`, `270×480` 4× nearest-neighbor) / `30fps` / `40.0s` / `H.264 + AAC 44100Hz Stereo`
- **HUD Language**: `English` (pure ASCII 5×7 bitmap)
- **Storyboard**: `./storyboard.md`
- **Debug History**: `./history.md`
- **Final Export**: `./exports/hdd-read-write.mp4`

---

## 1. Topic & Operating Specification
- **Target Device**: 7,200 RPM Desktop PMR Hard Disk Drive (`120 rev/s`, `8.33 MS / REV`)
- **Bottom Spatial Zones (5 tabs, `<= 34px` each)**: `SPIN` | `FLOAT` | `SEEK` | `READ` | `WRITE`
- **Dual-Stage 3D Cutaway**:
  - **Stage A (Macro, `X ≈ 0`)**: Spinning PMR platter (`R=6.6`, CW from `+Z`), spindle hub, concentric tracks, copper VCM coil centered in `300.0°` magnet yoke (`109.72°–130.33°` sweep)
  - **Stage B (Nano Cross-Section, `X = +36`, `NOT TO SCALE`)**: Slider-local side elevation (`+X` leading tip, `-X` trailing pivot -> `+X -> -X` platter/air motion), `5-10 nm` air-bearing gap (`gap=0.85`), upstream `TMR READ` (`X=36.2`), downstream `WRITE COIL` (`X=34.8`) with glowing amber flux loop mirroring across `SUL`!
- **Real-Speed Honesty**: Act 3 displays pure-ASCII `7200 RPM STROBE` (`mode: 'REAL'`) + translucent strobe blur ring + `RPM 7200` counter
- **Opening Hook**: `120 SPINS / A SECOND.` -> `HOW?`
- **Closing Text**: `PMR HARD DISK DRIVE` / `120 REVS A SECOND` (no watermark)

---

## 2. Reproduction & Render Commands

```bash
# 0) Headless facts.json + full-frame + kinematic + 12-anchor + runCustomAssertions verification
node projects/hdd-read-write/scripts/verify_engine.mjs

# 1) Synthesize 8-bit BGM + HDD mechanical/magnetic SFX
python3 projects/hdd-read-write/scripts/generate_audio.py --out projects/hdd-read-write/episodes/ep01-hdd-read-write/assets/soundtrack.wav

# 2) Fast preview & causal diagnostic sheets
python3 projects/hdd-read-write/scripts/render_video.py --preview
python3 projects/hdd-read-write/scripts/render_video.py --diag 5.5,11.5,18.0,24.5,31.5,33.2,36.0,38.8

# 3) Final 1080x1920 30fps MP4 render + automated QA (ffprobe / WAV RMS / 1fps sheets)
python3 projects/hdd-read-write/scripts/render_video.py --with-qa
```

---

## 3. Quality Assurance Results (Audio & Visual QA)
- **Gate 1–2 Pre-Production Research (`research.md` / `facts.json`)**: `PASS` (5 sourced claims, 6 verified traps, independent adversarial Round 1 `BLOCKED` -> Round 2 `PASS`)
- **Stage 0 automated checks (`verify_engine.mjs`)**: **PASS** (`facts.json` PASS, 12/12 anchors, 1,201 frames, all `runCustomAssertions` PASS: zero head crash gap `>= 0.70`, `TMR_READ > WRITE_COIL`, `SUL` flux loop, `7200 RPM STROBE` & `empty=false` counter)
- **Video/audio streams (`ffprobe`)**: `h264 1080x1920 30/1`, `aac 44100Hz 2ch`, exact `40.000000s` duration match
- **WAV metrics**: `40.000s`, `44100Hz`, `2ch`, `peak=0.696`, `RMS=0.156` (no clipping, no silence gaps)
- **Render output**: `./exports/hdd-read-write.mp4` (`7.47 MB`, rendered in `46.7s`, avg `25.7 fps`)
- **Full-duration visual QA**: Inspected `qa_sheet_01_20.png` and `qa_sheet_21_40.png` — distinct `classic-boxed` retro hardware UI, zero overlaps, crisp `SUL` mirror write flux loop, clear No-Text Readability throughout.
