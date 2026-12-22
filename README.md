# Tech2Mov (`tech2mov`)

Code-driven **8-bit 3D cutaway pixel engineering Shorts** (`1080×1920`, `30fps`, `40.0s`) framework and project collection.

Everything is reproducible from code: Three.js WebGL2 (`270×480` native render -> `4×` nearest-neighbor upscale), ordered Bayer 4×4 dithering, 1px depth outline, pixel bloom, built-in 5×7 English bitmap HUD (with optional Unicode dot fallback), Python (`numpy`/`scipy`) 8-bit dark synthwave BGM and mechanical SFX synthesis, and Playwright/FFmpeg automated QA.

- **Production Standards & Agent SOP**: [AGENTS.md](./AGENTS.md)
- **HUD & UI Customization Guide**: [docs/ui-customization-guide.md](./docs/ui-customization-guide.md)

---

## Completed Projects (3)

| Project | Topic & Operating Spec | Final Video (`MP4`) | Docs |
| :--- | :--- | :--- | :--- |
| **`pixel-rifle-shorts`** | **How Automatic Rifles Work (AK-47 3D Cutaway)**<br>`83.0 MS` / `12 SHOTS A SECOND` · `FIRE · GAS · UNLOCK · EJECT · FEED · LOCK` | [how-automatic-rifles-work.mp4](./projects/pixel-rifle-shorts/exports/how-automatic-rifles-work.mp4) (`24.08 MB`) | [storyboard](./projects/pixel-rifle-shorts/storyboard.md) · [project](./projects/pixel-rifle-shorts/project.md) · [history](./projects/pixel-rifle-shorts/history.md) |
| **`four-stroke-engine`** | **4-Stroke DOHC Gasoline Internal Combustion Engine**<br>`20.0 MS` / `6,000 RPM` (`50 COMBUSTIONS/SEC`) · `INTAKE · COMPRESS · POWER · EXHAUST` | [four-stroke-engine.mp4](./projects/four-stroke-engine/exports/four-stroke-engine.mp4) (`27.31 MB`) | [storyboard](./projects/four-stroke-engine/storyboard.md) · [project](./projects/four-stroke-engine/project.md) · [history](./projects/four-stroke-engine/history.md) |
| **`watch-escapement`** | **Mechanical Watch Swiss Lever Escapement**<br>`125.0 MS` / `28,800 vph` (`8 TICKS/SEC`) · `UNLOCK · IMPULSE · DROP · SWING` | [watch-escapement.mp4](./projects/watch-escapement/exports/watch-escapement.mp4) (`16.41 MB`) | [storyboard](./projects/watch-escapement/storyboard.md) · [project](./projects/watch-escapement/project.md) · [history](./projects/watch-escapement/history.md) |

---

## Preview Sheet Gallery

### 1. How Automatic Rifles Work (`pixel-rifle-shorts`)
![pixel-rifle-shorts preview](./projects/pixel-rifle-shorts/episodes/ep01-automatic-rifle/assets/preview/preview_sheet.png)

### 2. 4-Stroke DOHC Gasoline Engine (`four-stroke-engine`)
![four-stroke-engine preview](./projects/four-stroke-engine/episodes/ep01-four-stroke-engine/assets/preview/preview_sheet.png)

### 3. Mechanical Watch Swiss Lever Escapement (`watch-escapement`)
![watch-escapement preview](./projects/watch-escapement/episodes/ep01-watch-escapement/assets/preview/preview_sheet.png)

---

## Workspace Architecture

```text
tech2mov/
├── AGENTS.md                              # Dual-mode SOP and production/QA master guide
├── README.md                              # Project overview, showcase, setup, and CLI guide
├── requirements.txt                       # Python dependencies (playwright, numpy, scipy)
├── _shared/                               # Shared rendering, kinematics, HUD, and audio core
│   ├── engine/
│   │   ├── pixelShader.js                 # 270x480 Bayer 4x4 dithering + 1px depth outline + pixel bloom
│   │   ├── hudCanvas.js                   # Built-in 5x7 English bitmap + Unicode dot fallback + dynamic N-stage bar HUD
│   │   └── cutawayUtils.js                # +Z open tube, coil spring, mulberry32, SLOW-MO auto-derivative, anchor registry
│   └── audio/
│       └── synth_core.py                  # 44.1kHz BPM 90 dark synthwave BGM, mechanical SFX DSP core & limiter
├── tools/                                 # Shared workspace pipeline CLI tools
│   ├── analyze_reference.py               # [Mode A] Reference video analyzer (pixel scale, scene cuts, BPM, transients)
│   ├── init_project.py                    # [Mode A & B] One-click new project scaffolding generator
│   ├── verify_project.mjs                 # Generic headless verifier driven by project.json contracts
│   └── render_pipeline.py                 # High-speed batch render, partial clip, anomaly detection (black/silent), auto-QA
├── _templates/                            # Standard templates for new project manifests, storyboards, and history
│   ├── project.json
│   ├── project.md
│   ├── storyboard.md
│   └── history.md
└── projects/                              # Individual topic project folders
    ├── pixel-rifle-shorts/                # AK-47 automatic rifle mechanism (v0.1–v0.8)
    ├── four-stroke-engine/                # 4-stroke DOHC gasoline engine (v0.1–v1.0)
    └── watch-escapement/                  # Swiss lever escapement (v0.1–v1.0)
```

---

## Environment Setup (Reproduction Guide)

### Required Runtimes
- **Node.js 18+** (for `three`)
- **Python 3.10+**
- **FFmpeg / FFprobe** (available in `PATH`)

### Installation Commands
```powershell
# 1) Install Python dependencies and Playwright Chromium
pip install -r requirements.txt
playwright install chromium

# 2) Install Three.js inside the target project's engine/ folder
cd projects/pixel-rifle-shorts/engine
npm install
```

> On Windows, `tools/init_project.py` automatically links existing `pixel-rifle-shorts/engine/node_modules` via a directory Junction to skip redundant installs.

---

## Two Project Entry Modes

### Mode A — Reference-Driven (`Reference-Driven`)
Automatically analyze resolution/pixel scale, scene transition sheets, audio BPM/frequency bands/transient timings from a reference video, then fact-check engineering accuracy before building.
```powershell
python tools/init_project.py --slug <topic-slug> --title "<Title>" --mode reference --ref-video <reference.mp4>
```

### Mode B — Topic Co-Design (`Topic Co-Design`)
Agree on physical single-cycle duration, 4–6 stage breakdown, 3-act structure, and HUD language (default: `en`) in `storyboard.md` before scaffolding and implementation.
```powershell
python tools/init_project.py --slug <topic-slug> --title "<Title>" --mode topic --lang en --cycle-ms 20 --stages "INTAKE,COMPRESS,IGNITE,EXHAUST"
```

---

## Standard Dev, Verify & Render CLI

```powershell
# 0) Headless full-frame, stroke contract, 3D anchor & extreme kinematic assertions (~1s)
node projects/<topic-slug>/scripts/verify_engine.mjs

# 1) Synthesize 8-bit synthwave BGM + synced mechanical SFX (.wav)
python projects/<topic-slug>/scripts/generate_audio.py --out projects/<topic-slug>/episodes/ep01-<topic-slug>/assets/soundtrack.wav

# 2) Fast preview with timestamp headers / causal diagnostic sheet / partial clip check
python projects/<topic-slug>/scripts/render_video.py --preview
python projects/<topic-slug>/scripts/render_video.py --diag 4.8,8.6,18.5,24.1,30.5,36.0
python projects/<topic-slug>/scripts/render_video.py --start-sec 16.5 --end-sec 21.0 --out clip_check.mp4

# 3) High-speed batch full render (1080x1920 30fps) + auto-QA (ffprobe / black & silence scan / 1fps QA sheets)
python projects/<topic-slug>/scripts/render_video.py --with-qa
```

> Uncompressed `.wav` files are excluded via `.gitignore` to keep repo size small and can be regenerated identically with `generate_audio.py`.

---

## Future Pipeline Roadmap (`No-Text Readability`)

All three completed projects pass kinematic, stream, and QA checks. The following improvements are tracked so contact actions read immediately even without text:

1. **Normal + Color 1px edge outline shader extension (`_shared/engine/pixelShader.js`)**: Complement depth-only outlines where coplanar parts touch (brass teeth <-> ruby jewel, cam lobe <-> tappet, connecting rod <-> crankpin).
2. **Foreground occlusion cleanup & cut-cap contrast**: Cut away or reposition non-essential foreground structures (e.g., front crank web, upper balance wheel spokes) to keep key contact points unobstructed.
3. **Active spotlight & streamline fluid particles**: Highlight only active components/contact faces, dim inactive background structures, and confine intake/compression/power/exhaust particles to internal streamline paths (`Z < 0`).
4. **English-only repository standard**: Keep all future documentation, comments, logs, CLI output, and default HUDs in English.
