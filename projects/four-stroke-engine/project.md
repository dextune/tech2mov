# How 4-Stroke Engines Work (`four-stroke-engine`)

- **Production Date**: 2026-12-20
- **Intake Mode**: Mode B — Topic-based Co-design Scenario
- **Storyboard**: [storyboard.md](./storyboard.md)
- **Change / QA History**: [history.md](./history.md)
- **Format**: Vertical Shorts (`1080x1920`, `9:16`, `30fps`, `40.0s`, `H.264 + AAC 44100Hz Stereo`)
- **Operating Cycle**: `6,000 RPM` = `50 EXPLOSIONS A SECOND` = `20.0 MS` (`INTAKE · COMPRESS · POWER · EXHAUST`)
- **Style**: 8-bit pixelated 3D engineering cutaway (Bayer 4×4 dithering + 1px depth outline + pixel bloom + 5×7 bitmap English HUD)

---

## Key Engineering Implementations

1. **Exact Slider-Crank Kinematics (No Approximation)**:
   - With crank center `(0, -5.2, 0)`, radius `R = 2.0`, and rod length `L = 6.2`, `y_pin = -5.2 + R·cos(θ) + √(L² - (R·sin(θ))²)` and rod angle `atan2(px, y_pin - py)` are solved analytically every frame.
2. **DOHC Dual Camshafts & 2:1 Timing Gear Synchronization**:
   - The crank sprocket (`12T, R=0.72`) and intake/exhaust cam sprockets (`24T, R=1.44`) rotate at an exact `2:1` ratio (`camAngle = crankAngle * 0.5`), while 28 chain links travel in continuous phase.
3. **Zero Valve-to-Piston Collision & `+Z` Fully Open Vertical Cutaway**:
   - Applying `rotateZ(+PI/2)` to `createCutawayTube` keeps the `-Z` rear wall and cooling fins intact while leaving the `+Z` front fully open. Even at max valve lift `0.85`, the lowest valve head position is `Y=4.25 > 4.10` (TDC crown), preventing collision at all angles.
4. **140 Voxel Particles & Dynamic Point Lights**:
   - 140 `mulberry32`-seeded voxels continuously transition through intake (cyan/blue) -> compression (cyan-gold) -> ignition arc & combustion (white-yellow/orange/red bloom) -> exhaust (orange/gray).
5. **Automatic `SLOW-MO 1/N` Differential Badge & Synchronized 8-Bit Audio**:
   - `makeSlowMoBadge` in `_shared/engine/cutawayUtils.js` automatically derives slow-motion ratios across the entire timeline, while BPM 90 dark synthwave BGM from `_shared/audio/synth_core.py` is tightly synced with intake whoosh, compression riser, electric spark, slow-mo explosion boom, exhaust hiss, and 50Hz engine roar.

---

## Color Coding (`createStandardPalette`)

- **Cylinder Block / Crankcase / Head**: Dark-to-mid steel blue-gray (`#3b4454`, `#4d5768`, `#677488`)
- **Piston / Connecting Rod / Crankshaft**: Bright machined steel (`#b2becf`, `#d4dde8`, `#eef4fa`)
- **DOHC Cam Lobes / Crank Pin / Wrist Pin / Gear Marks**: Bright cyan (`#35e4f5`)
- **Valve Coil Springs**: Sky blue (`#4ca4ff`)
- **Spark Plug**: White ceramic (`#f4f8ff`) + brass terminal (`#eab028`) + cyan-white electric arc (`#d8ffff`)
- **Air-Fuel Mixture / Flame / Exhaust Gas**: Cyan blue -> gold -> white-yellow/orange/red bloom -> orange-gray

---

## Reproduction & Execution Commands

```powershell
# 0. Headless kinematics, timeline, 13-anchor, and extreme-state assertion verification
node projects/four-stroke-engine/scripts/verify_engine.mjs

# 1. Generate 40.0s 8-bit soundtrack & synchronized mechanical SFX WAV
python projects/four-stroke-engine/scripts/generate_audio.py --out projects/four-stroke-engine/episodes/ep01-four-stroke-engine/assets/soundtrack.wav

# 2. Generate fast preview and key causal diagnostic sheets
python projects/four-stroke-engine/scripts/render_video.py --preview
python projects/four-stroke-engine/scripts/render_video.py --diag 1.5,3.0,6.8,14.0,18.8,21.8,25.2,29.8,33.4,36.2,39.2

# 3. Render final 1080x1920 30fps MP4 + automated QA (ffprobe / WAV / 1fps QA sheets)
python projects/four-stroke-engine/scripts/render_video.py --with-qa
```
