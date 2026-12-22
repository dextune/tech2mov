# How Turbochargers Work (`turbocharger`)

- **Created**: `2026-12-22`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `continuous-flow`
- **Status**: `Completed (v2.1 — Research & Gate 2 Verified + Minimalist Kinetic UI)`
- **Manifest**: `./project.json`
- **UI Preset**: `minimal-kinetic` via `core/engine/hudTheme.js` + `project.json` `"ui"` block (borderless kinetic titles, vertical HOT/BAR edge-tick meters, colored elbow pointers, slim bottom flow rail)
- **Research & Fact Contract**: `./research.md` · `./facts.json` (`adversarialReview.status: "PASS"`)
- **Format**: `1080×1920` (`9:16`, `270×480` 4× nearest-neighbor) / `30fps` / `40.0s` / `H.264 + AAC 44100Hz Stereo`
- **HUD Language**: `English` (pure ASCII 5×7 bitmap)
- **Storyboard**: `./storyboard.md`
- **Debug History**: `./history.md`
- **Final Export**: `./exports/turbocharger.mp4`

---

## 1. Topic & Operating Specification
- **Target Device**: Single-scroll automotive exhaust turbocharger with bottom-hinged internal wastegate, pneumatic crank-arm actuator, and oil-lubricated CHRA (dual-film fully-floating bronze journal bearings + compressor-end thrust bearing; water jacket omitted for cutaway clarity)
- **Operating Speed**: `150,000 RPM` (`2,500 rev/s`, `0.40 MS/rev`); Act 2 slow-motion spans **`2.00 MS` (`5 REVS`)** at `~1/16,000`
- **Bottom Spatial Zones (5 tabs, `<= 48px` each)**: `EXHAUST` | `TURBINE` | `SHAFT` | `COMP` | `BOOST`
- **Opening Hook**: `2.5K SPINS A SECOND.` -> `HOW?`
- **Real-Speed Honesty**: Act 3 displays pure-ASCII badge `150K RPM STROBE` (`mode: 'REAL'`) with radial motion-blur strobe discs (disclosing 30fps Nyquist aliasing at `2,500 Hz`)
- **Closing Text**: `TURBOCHARGER` / `CONTINUOUS FLOW POWER` (no watermark)

---

## 2. 3D Model & Color Coding
- **Static CHRA & steel housing**: `#4d5768` / `#768296`
- **Hot cast-iron turbine side**: `#5c382c` / `#8f3f26`, glowing `#ff8230` / `#fff8cc` radial-inflow exhaust stream
- **Shaft, floating journals & thrust bearing**: `#eef4fa` slim steel shaft (`1:8.1` ratio), `#f4be32` floating bronze sleeves (`0.40×` shaft speed), `#dfa022` compressor-end thrust pad, `#4ca4ff` dual inner+outer oil films
- **Cold aluminum compressor side**: `#62738a` wider volute, `#dce8f4` backswept 5+5 billet wheel, `#4be6ff` cyan intake & boost stream
- **Internal wastegate & pneumatic actuator**: `#e05238` bottom-hinged flapper + crank arm (`+36°` CCW swinging `-X` into downpipe), `#4ca4ff` `-X` preload spring, `#d4dde8` articulated pushrod

---

## 3. Reproduction & Render Commands

```bash
# 0) Automated headless facts.json + full-frame + kinematic + 3D anchor + runCustomAssertions verification
node examples/turbocharger/scripts/verify_engine.mjs

# 1) Synthesize 8-bit BGM + physically accurate turbo SFX (hot-side wastegate bypass roar, zero BOV flutter)
python3 examples/turbocharger/scripts/generate_audio.py --out examples/turbocharger/episodes/ep01-turbocharger/assets/soundtrack.wav

# 2) Fast preview & causal diagnostic sheets
python3 examples/turbocharger/scripts/render_video.py --preview
python3 examples/turbocharger/scripts/render_video.py --diag 5.2,11.5,14.5,19.5,25.2,31.5,33.2,36.0,38.8

# 3) Final 1080x1920 30fps MP4 render + automated QA (ffprobe / WAV RMS / 1fps sheets)
python3 examples/turbocharger/scripts/render_video.py --with-qa
```

---

## 4. Quality Assurance Results (`v2.0` Audio & Visual QA)
- **Gate 1–2 Pre-Production Research (`research.md` / `facts.json`)**: `PASS` (5 sourced claims, 6 verified misconception traps, independent adversarial Round 1 `BLOCKED` -> Round 2 `PASS`)
- **Stage 0 automated checks (`verify_engine.mjs`)**: **PASS** (`facts.json` PASS, 1,201 frames scanned, 13/13 anchors, all `runCustomAssertions` PASS: clearance `0.50`, `0.40×` floating sleeve speed, bottom-hinged `-X` wastegate & downpipe bypass merge, pure-ASCII `150K RPM STROBE` disclosure)
- **Video/audio streams (`ffprobe`)**: `h264 1080x1920 30/1`, `aac 44100Hz 2ch`, exact `40.000000s` duration match
- **WAV metrics**: `40.000s`, `44100Hz`, `2ch`, `peak=0.682`, `RMS=0.157` (no clipping, no silence gaps)
- **Render output**: `./exports/turbocharger.mp4` (`20.25 MB`, rendered in `58.7s`, avg `20.4 fps`)
- **Full-duration visual QA**: Inspected `qa_sheet_01_20.png` and `qa_sheet_21_40.png` — zero overlapping callouts, zero tab overflow, zero clipped anchors, verified No-Text Readability.
