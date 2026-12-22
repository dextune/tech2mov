# How Mechanical Watches Work (`watch-escapement`)

- **Created**: `2026-12-20`
- **Entry Mode**: `Mode B (Topic Co-Design)`
- **Status**: `Active` (model, timeline, and audio implemented; QA verification pending)
- **Manifest**: `./project.json`
- **Format**: `1080×1920` (`9:16`, `270×480` 4× nearest-neighbor) / `30fps` / `40.0s` / `H.264 + AAC 44100Hz Stereo`
- **HUD Language**: `English` (`en`)
- **Storyboard**: `./storyboard.md`
- **Debug History**: `./history.md`
- **Final Export**: `./exports/watch-escapement.mp4`

---

## 1. Topic & Operating Cycle Specification
- **Target Mechanism**: **Swiss Lever Escapement (28,800 vph / 4 Hz / 8 beats per second)**
- **Single-Cycle Reference Duration**: `OF 125 MS` (1 beat = `125.0 MS`, of which mechanical unlocking, impulse, and locking take `4.0 MS`, and free harmonic oscillation takes `121.0 MS`)
- **Bottom Progress Bar Stages (4 stages)**: `UNLOCK` | `IMPULSE` | `DROP` | `SWING`
- **Opening Hook Copy**: `8 TICKS A SECOND.` → `NO BATTERY. HOW?`
- **Ending Title Copy**: `SWISS LEVER ESCAPEMENT` / `8 TICKS A SECOND` (no watermark)
- **Coordinate Contract Summary** (see `./storyboard.md` for full specifications):
  - Mainspring barrel `(-4.2, -7.2, -0.85)` CW → Intermediate gear `(-6.3, -4.1, -0.50)` CCW → 15-tooth escape wheel `(-3.8, -1.6, 0.00)` CW (`-12.00°/beat`)
  - Pallet fork `(+0.4, +0.4, 0.00)` `palletAngleRad ∈ [-0.21, +0.21]` (`rotation.z = -palletAngleRad`)
  - Balance wheel `(+3.6, +3.6, +0.35)` `balanceAngleRad ∈ [-2.20, +2.20]`, cyan impulse pin `r = 1.05`, live breathing blue hairspring (`z = +0.58`)

---

## 2. 3D Model & Color Coding
- **Fixed Mainplate / Case Bezel**: Dark rhodium `#2c3442` / Geneva stripes `#3b4659` / bezel steel `#8e9bb0`
- **Primary Moving Parts (Balance Wheel / Pallet Fork / Pinions)**: Machined steel `#b2becf` / `#eef4fa`
- **Key Locking / Coupling Part (Impulse Roller Pin)**: Cyan `#35e4f5` (emissive `#0c4250`)
- **Elastic Energy Elements (Mainspring / Breathing Hairspring)**: Sky blue `#4ca4ff` (emissive `#102a52`)
- **Ruby Pallet Jewels & Bearing Caps / Seconds Hand**: Glowing ruby red `#e83848` / `#ff5a66`, seconds hand coral red `#ff4c38`
- **Brass Gears & 15-Tooth Escape Wheel / Impact Sparks**: Gold brass `#eab028` / `#c28a18`, micro-sparks `#fff8cc` / `#ffc842`

---

## 3. Reproduction & Rendering Commands

```powershell
# 0) Headless full-frame, kinematics, and 3D anchor auto-verification
node projects/watch-escapement/scripts/verify_engine.mjs

# 1) Synthesize 8-bit BGM + Swiss lever escapement synchronized SFX
python projects/watch-escapement/scripts/generate_audio.py --out projects/watch-escapement/episodes/ep01-watch-escapement/assets/soundtrack.wav

# 2) Fast preview, key-moment diagnostic capture, and partial clip check
python projects/watch-escapement/scripts/render_video.py --preview
python projects/watch-escapement/scripts/render_video.py --diag 1.5,4.8,13.5,20.8,29.7,36.2
python projects/watch-escapement/scripts/render_video.py --start-sec 9.5 --end-sec 22.0 --out projects/watch-escapement/episodes/ep01-watch-escapement/assets/qa/clip_impulse_drop.mp4

# 3) Final 1080x1920 30fps MP4 render + automated QA (ffprobe / WAV RMS / 1fps contact sheets)
python projects/watch-escapement/scripts/render_video.py --with-qa
```

---

## 4. Quality Assurance Results (Audio & Visual QA)
- **Stage 0 Automated Verification (`verify_engine.mjs`)**: Full-frame (`1201` frames) `NaN`/bounds/monotonicity/13-anchor cross-check and 6 extreme-state kinematic assertions passed
- **Audio Synthesis (`generate_audio.py`)**: `40.00s`, `44100Hz 2ch`, zero peak clipping, target RMS `0.15~0.24` met
- **Visual Preview / Diagnostic Sheets / Final MP4 QA**: Scheduled for `watch-qa` verification and `./history.md` logging
