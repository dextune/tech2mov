# How a Mechanical Watch Escapement Works (`watch-escapement`)

- **Created**: `2026-12-22`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Machine Taxonomy**: `discrete-cycle` (`1 beat = 125 MS = 1/8 s`; 1 full oscillation = 2 beats = `250 MS` = `4 Hz`)
- **UI Preset**: `blueprint-plate` (`core/engine/hudTheme.js` + `project.json` `"ui"` overrides)
- **Status**: `Completed (v1.0 — Gate 2 PASS, Rendered & QA Verified)`
- **Manifest**: `./project.json`
- **Research & Fact Contract**: `./research.md` · `./facts.json` (`adversarialReview.status: "PASS"`)
- **Format**: `1080×1920` (`9:16`, `270×480` 4× nearest-neighbor) / `30fps` / `40.0s` / `H.264 + AAC 44100Hz Stereo`
- **HUD Language**: `English` (pure ASCII `FONT_5X7` bitmap)
- **Storyboard**: `./storyboard.md`
- **Debug History**: `./history.md`
- **Final Export**: `./exports/watch-escapement.mp4` (`10.99 MB`) · `./exports/watch-escapement.gif` (`2.08 MB`)

---

## 1. Topic & Operating Cycle Specification
- **Reference Caliber**: Modern 4 Hz Swiss lever escapement (`ETA 2824-2 / Sellita SW200-1` class)
- **Beat Frequency**: `28,800 vph` (`14,400` full oscillations/hr = `4 Hz` = `8 beats/s`, **`125.0 MS / BEAT`**)
- **Bottom Timeline Stages (4 discrete stages)**: `LOCK` · `UNLOCK` · `IMPULSE` · `DROP`
- **Geometry**: `15` club teeth (`24°` pitch), `60°` (`2.5`-tooth) pallet span, `±6.0°` fork swing, exact **`50°` (`±25°`)** lift arc (`r_pin = 1.177`, `L_slot = 4.623`), `±270°` healthy balance amplitude
- **Opening Hook**: `8 BEATS A SECOND.` -> `HOW?`
- **Act 3 Honesty**: `8 beats/s` (`4 Hz` balance) is below the `15 Hz` Nyquist limit at `30fps` -> true **`REAL SPEED`** (`4 HZ`, `BEATS` counter) with coral-red poise index screw breaking 3-spoke symmetry

---

## 2. 3D Model & Color Coding
- **Matte mainplate & Geneva stripes**: `#1b2638` / `#26354d` / `#384d6c`
- **Escape wheel (15 club teeth) & balance rim**: `#eab028` / `#c28a18` / `#ffd24c`
- **Machined steel pallet fork, banking pins & rollers**: `#768296` / `#d4dde8` / `#eef4fa`
- **Synthetic crimson ruby pallet jewels & impulse pin**: `#ff2856` / `#ff6284`
- **Blued-steel spiral hairspring & safety dart**: `#4ca4ff` / `#66e2ff`
- **Anti-aliasing balance index screw**: `#ff5a3c`

---

## 3. Reproduction Commands

```bash
node examples/watch-escapement/scripts/verify_engine.mjs
python3 examples/watch-escapement/scripts/generate_audio.py --out examples/watch-escapement/episodes/ep01-watch-escapement/assets/soundtrack.wav
python3 examples/watch-escapement/scripts/render_video.py --preview
python3 examples/watch-escapement/scripts/render_video.py --with-qa
python3 examples/watch-escapement/scripts/render_video.py --gif --gif-segments "0.2-2.2,13.5-16.5,21.5-24.0,27.0-30.0,35.0-37.0"
```

---

## 4. Final QA Results
- **Stage 0 (`verify_engine.mjs`)**: **PASS** (`facts.json` PASS, 12/12 anchors, 1,201 frames, `runCustomAssertions` all PASS)
- **Streams (`ffprobe`)**: `h264 1080x1920 30/1`, `aac 44100Hz 2ch`, exact `40.000s`, `10.99 MB`, `avg 23.4 fps` (`51.2s`)
- **Audio (`soundtrack.wav`)**: `40.000s`, `44100Hz 2ch`, `peak=0.729`, `RMS=0.154`, zero clipping / mid-track silence
- **Highlight GIF (`watch-escapement.gif`)**: `270×480 @ 12fps`, `12.5s`, `2.08 MB`
- **1fps Visual QA (`qa_sheet_01_20.png`, `qa_sheet_21_40.png`)**: **PASS** — zero black frames, zero overlaps, unobstructed hairspring window, ruby impact spark burst, clean `blueprint-plate` bands
