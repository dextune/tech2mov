# Pixel Rifle Shorts (`pixel-rifle-shorts`)

- **Created**: 2026-12-20
- **Storyboard**: [storyboard.md](./storyboard.md)
- **Debug History**: [history.md](./history.md)
- **Format**: Vertical Short (`1080x1920`, `9:16`, `30fps`, `40.0s`, `H.264 + AAC 44100Hz Stereo`)
- **Operating Cycle**: `12 SHOTS A SECOND = 83.0 MS` (Option A mechanical & physics accuracy overhaul completed)
- **Style**: 8-bit pixelated 3D engineering cutaway (Ordered Bayer 4x4 dithering + Depth 1px outline + pixel bloom + built-in 5x7 bitmap HUD)
- **Production Stack**: Three.js WebGL2 (`270x480` native render -> 4x nearest-neighbor upscale) + Playwright deterministic frame capture + Python (`numpy`/`scipy`) 8-bit synthwave BGM & mechanical SFX synthesis + FFmpeg encoding

---

## Key Accuracy Overhaul Items (Option A)

1. **Real-Speed & Physics Consistency**: Finale `▶ REAL SPEED` runs at an actual `12 RPS` (`83.0ms` interval, firing all 24 rounds `24 -> 0 EMPTY`), with smooth opening deceleration from `6 RPS -> 12 RPS`.
2. **Rotating Bolt & Abutment Structure**: Models the bolt carrier's diagonal cam track (`CAM_TRACK`), cyan cam lug, and front trunnion locking abutment/raceway to physically drive bolt locking/unlocking rotation (`boltTwistRad: 0.0 <-> 0.68 rad`).
3. **30-Round Magazine 1:1 Parity & Dynamic Internals**: 30-slot magazine with a dynamic metal follower (`FOLLOWER`) and zigzag spring driven by remaining round count, plus `magHideTop`/`magCatchPress` to eliminate duplicate cartridges/clipping and perform a real first-round chambering after reload (`30 -> 29`).
4. **Clearance Fixes & New Components**: Raised gas block clears the `+Z` front view of the flying bullet; added barrel rifling spin, fixed `EJECTOR`, 7.62×39mm bottleneck case with silver `PRIMER`, and corrected rotation signs for hammer/trigger/disconnector/auto-sear.
5. **Auto Slow-Mo Factor & Audio Sync**: Automatically derives `SLOW-MO 1/N` from the timeline derivative (`dMs/dt`), tightly synced with gas port hiss (`8.55s`), muzzle blast (`9.45s`), 24-round burst (`34.80–36.80s`), and reload SFX.

---

## Directory Structure

```text
projects/pixel-rifle-shorts/
├── project.md                             # Project overview, reproduction, and customization guide
├── storyboard.md                          # 40s 11-sequence timeline, camera, HUD, and SFX spec
├── history.md                             # Versioned code/numeric diffs (Before->After) and QA log
├── engine/                                # Reusable 3D pixel engineering render engine
│   ├── index.html                         # WebGL2(270x480) + 2D pixel HUD composite host (?preview=1)
│   ├── package.json                       # Three.js dependency
│   └── src/
│       ├── pixelShader.js                 # Bayer 4x4 dithering, depth 1px outline, flame pixel bloom shader
│       ├── rifleModel.js                  # 3D AK-47 cutaway assembly, 18 3D anchors, grid, voxel particles
│       ├── timeline.js                    # 40.0s (1200 frames) pure-function timeline & auto SLOW-MO
│       └── hudCanvas.js                   # Built-in 5x7 bitmap pixel font HUD renderer
├── scripts/
│   ├── verify_engine.mjs                  # Headless full-frame, kinematic, and 18-anchor verifier
│   ├── generate_audio.py                  # BPM 90 8-bit dark synthwave BGM + synced mechanical/gunshot SFX
│   └── render_video.py                    # --preview / --diag / --with-qa / --qa integrated render & QA tool
├── episodes/
│   └── ep01-automatic-rifle/assets/       # Synthesized WAV audio, preview sheets, QA contact sheets
└── exports/
    └── how-automatic-rifles-work.mp4      # Final distributable video
```

---

## How to Reproduce & Customize

0. **Headless kinematic, timeline, and anchor verification**:
   ```powershell
   node projects/pixel-rifle-shorts/scripts/verify_engine.mjs
   ```
1. **Regenerate soundtrack & SFX**:
   ```powershell
   python projects/pixel-rifle-shorts/scripts/generate_audio.py --out projects/pixel-rifle-shorts/episodes/ep01-automatic-rifle/assets/soundtrack.wav
   ```
2. **Fast preview & targeted diagnostic captures (with `t=XX.XXs` header bar)**:
   ```powershell
   python projects/pixel-rifle-shorts/scripts/render_video.py --preview
   python projects/pixel-rifle-shorts/scripts/render_video.py --diag 4.8,8.6,18.5,24.1,30.5,36.0
   ```
3. **Final 40s 1080x1920 30fps MP4 render + automated QA**:
   ```powershell
   python projects/pixel-rifle-shorts/scripts/render_video.py --with-qa
   ```
4. **Standalone QA on existing MP4 (`ffprobe` / WAV RMS / 2x 1fps QA sheets)**:
   ```powershell
   python projects/pixel-rifle-shorts/scripts/render_video.py --qa
   ```
5. **Edit text, labels, or timing**:
   - Update `titleBox`, `callouts`, and `arrows` in each sequence of `engine/src/timeline.js`, then re-render immediately.
