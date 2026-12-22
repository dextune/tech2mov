<h1 align="center">Tech2Mov</h1>

<p align="center">
  <a href="promo/exports/tech2mov-brochure.mp4">
    <img src="promo/exports/tech2mov-brochure.gif" alt="Tech2Mov — From code to 8-bit motion (Turbocharger &amp; Hydroelectric Dam Live Showcase)" width="100%">
  </a>
</p>

<p align="center">
  <strong>Code-driven 8-bit 3D cutaway engineering &amp; technology Shorts, reproducible from source.</strong><br>
  <sub><a href="promo/exports/tech2mov-brochure.mp4">Watch 720p MP4 with Audio (16s · 5.2 MB · Turbocharger + Hydroelectric Dam)</a></sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Format-1080%C3%971920%209%3A16%2030fps-38c8e8?style=flat-square&labelColor=0d1420" alt="1080x1920 9:16 30fps">
  <img src="https://img.shields.io/badge/Native%20Grid-270%C3%97480%204%C3%97%20Pixel-ff8838?style=flat-square&labelColor=0d1420" alt="270x480 4x Pixel">
  <img src="https://img.shields.io/badge/Engine-Three.js%20WebGL2-58b4ff?style=flat-square&labelColor=0d1420" alt="Three.js WebGL2">
  <img src="https://img.shields.io/badge/HUD-4%20Declarative%20Presets-ffd836?style=flat-square&labelColor=0d1420" alt="4 Declarative HUD Presets">
  <img src="https://img.shields.io/badge/Audio-8--Bit%20Synthwave%20DSP-7ff0cc?style=flat-square&labelColor=0d1420" alt="8-Bit Synthwave DSP">
  <img src="https://img.shields.io/badge/Tests-17%20Automated%20Checks-48d888?style=flat-square&labelColor=0d1420" alt="17 Automated Checks">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-64748b?style=flat-square&labelColor=0d1420" alt="MIT License"></a>
</p>

<p align="center">
  <a href="#featured-shorts">Featured Shorts</a> ·
  <a href="#ui-preset-showcase">UI Presets</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#developer-inspection-mode">Inspection Mode</a> ·
  <a href="#build-a-new-short">Build a New Short</a> ·
  <a href="#architecture">Architecture</a>
</p>

---

## Overview

**Tech2Mov** is a deterministic, code-driven production framework for **8-bit 3D cutaway engineering & technology Shorts** (`1080×1920`, `30fps`, `40.0s`). Every frame, callout, waveform, and QA sheet is generated directly from versioned code—no manual video editors or raster assets required.

Each project renders natively at **`270×480`** on Three.js WebGL2 (upscaled `4×` nearest-neighbor) with **ordered Bayer 4×4 dithering**, **depth + coplanar color 1px outlines**, **pixel bloom**, a **zero-dependency 5×7 bitmap HUD (`4` declarative presets)**, **Python (`numpy`/`scipy`) 8-bit dark synthwave BGM + synced mechanical SFX**, and a **mandatory Gate 1–3 research & adversarial fact-check pipeline** backed by headless kinematic, glyph, overflow, and 3D frustum verification.

---

## Featured Shorts

<table>
  <tr>
    <td align="center" width="33%">
      <a href="examples/turbocharger/exports/turbocharger.mp4">
        <img src="examples/turbocharger/exports/turbocharger.gif" alt="Tech2Mov — How Turbochargers Work (150,000 RPM 3D Cutaway)" width="240">
      </a><br><br>
      <strong>How Turbochargers Work (v2.1)</strong><br>
      <code>150,000 RPM</code> · <code>minimal-kinetic</code> UI<br>
      <a href="examples/turbocharger/exports/turbocharger.gif">GIF</a> · <a href="examples/turbocharger/exports/turbocharger.mp4">1080×1920 MP4 (20.9 MB)</a><br>
      <a href="examples/turbocharger/research.md">Research</a> · <a href="examples/turbocharger/facts.json">Facts</a> · <a href="examples/turbocharger/storyboard.md">Storyboard</a> · <a href="examples/turbocharger/history.md">History</a>
    </td>
    <td align="center" width="33%">
      <a href="examples/watch-escapement/exports/watch-escapement.mp4">
        <img src="examples/watch-escapement/exports/watch-escapement.gif" alt="Tech2Mov — Swiss Lever Watch Escapement (28,800 vph / 4 Hz 3D Cutaway)" width="240">
      </a><br><br>
      <strong>Swiss Lever Escapement (v1.0)</strong><br>
      <code>28,800 VPH (4 HZ)</code> · <code>blueprint-plate</code> UI<br>
      <a href="examples/watch-escapement/exports/watch-escapement.gif">GIF</a> · <a href="examples/watch-escapement/exports/watch-escapement.mp4">1080×1920 MP4 (11.0 MB)</a><br>
      <a href="examples/watch-escapement/research.md">Research</a> · <a href="examples/watch-escapement/facts.json">Facts</a> · <a href="examples/watch-escapement/storyboard.md">Storyboard</a> · <a href="examples/watch-escapement/history.md">History</a>
    </td>
    <td align="center" width="33%">
      <a href="examples/hydroelectric-dam/exports/hydroelectric-dam.mp4">
        <img src="examples/hydroelectric-dam/exports/hydroelectric-dam.gif" alt="Tech2Mov — How a Hydroelectric Dam Works (100 MW / 300 RPM 3D Cutaway)" width="240">
      </a><br><br>
      <strong>Hydroelectric Dam (v1.0)</strong><br>
      <code>100 MW · 300 RPM</code> · <code>thermal-telemetry</code> UI<br>
      <a href="examples/hydroelectric-dam/exports/hydroelectric-dam.gif">GIF</a> · <a href="examples/hydroelectric-dam/exports/hydroelectric-dam.mp4">1080×1920 MP4 (16.7 MB)</a><br>
      <a href="examples/hydroelectric-dam/research.md">Research</a> · <a href="examples/hydroelectric-dam/facts.json">Facts</a> · <a href="examples/hydroelectric-dam/storyboard.md">Storyboard</a> · <a href="examples/hydroelectric-dam/history.md">History</a>
    </td>
  </tr>
</table>

> Every project bundle is self-contained: final `MP4` & highlight `GIF`, 3D cutaway & pure timeline code, primary-source `research.md`, machine-checked `facts.json`, `storyboard.md`, versioned `history.md`, preview/diagnostic sheets, and 1fps full-duration QA sheets.

---

## UI Preset Showcase

Switch a video's entire visual layout declaratively via `project.json` (`"ui"`) or compare all 4 built-in presets side-by-side at any timestamp with `scripts/preview_ui_presets.py`:

<p align="center">
  <img src="examples/turbocharger/episodes/ep01-turbocharger/assets/preview/ui_presets_sheet.png" alt="4-Way HUD Preset Comparison on Turbocharger" width="100%">
</p>

```bash
python3 scripts/preview_ui_presets.py --project examples/turbocharger --time 19.5
python3 scripts/preview_ui_presets.py --project examples/turbocharger --time 33.2 --debug-ui
```

See the [UI Customization Guide](docs/ui-customization-guide.md) for safe zones, slot overrides, palette theming, and declarative dual-bar telemetry fallback.

---

## Quick Start

### 1. Install Dependencies

Requires **Node.js 18+**, **Python 3.10+**, and **FFmpeg / FFprobe** (auto-discovered via `scripts/lib/runtime_env.py` or `PATH`).

```bash
# Install Python dependencies and Playwright Chromium
pip install -r requirements.txt
playwright install chromium

# Install shared Three.js once at the workspace root
npm install
```

### 2. Run Automated Tests & Verify All Projects

```bash
# Run core engine, verifier contract, scaffolding & audio DSP unit tests (~1.1s)
npm test

# Run full-frame headless verification across all completed projects (~1s)
npm run verify:all
```

### 3. Live Interactive Preview in Browser

Serve the workspace root over HTTP and open any project's `engine/index.html`:

```bash
python3 -m http.server 8080
```

- [Turbocharger (`minimal-kinetic`)](http://localhost:8080/examples/turbocharger/engine/index.html?preview=1)
- [Swiss Lever Escapement (`blueprint-plate`)](http://localhost:8080/examples/watch-escapement/engine/index.html?preview=1)
- [Hydroelectric Dam (`thermal-telemetry`)](http://localhost:8080/examples/hydroelectric-dam/engine/index.html?preview=1)

---

## Developer Inspection Mode

Append URL query parameters to any project's `engine/index.html` for zero-edit visual QA and layout calibration:

| Query Parameter | Function |
| :--- | :--- |
| `?preview=1` | Play the full `40.0s` animation loop in real time |
| `?t=19.5` | Freeze deterministically at an exact timestamp (`t` in seconds) |
| `?preset=<name>` | Live-swap HUD preset (`classic-boxed`, `minimal-kinetic`, `blueprint-plate`, `thermal-telemetry`) |
| `?debugUi=1` | Overlay magenta `safeZone` boundary box and `40px` vertical coordinate ruler |

---

## Build a New Short

All completed reference showcases live under **`examples/<topic-slug>/`** (and `promo/` holds multi-demo promotional banners). When you scaffold a brand-new Short with `scripts/init_project.py`, it creates a working directory under **`projects/<topic-slug>/`** on demand (or pass `--out-dir examples/<topic-slug>` to build directly in `examples/`).

### 0. Pre-Creation Interview & Sign-Off (`SOP 0`, Interview-First Workflow)
When starting a new topic with an AI agent, the workflow **does not jump straight into code**. Before scaffolding, the agent proposes a concise 3-act concept draft and runs a **6-point pre-creation interview** (with recommended defaults) so you can confirm or customize:
1. **Mechanism Variant & Physics Focus** — Exact model/caliber and causal interaction to highlight
2. **HUD Theme & Layout Preset** — `minimal-kinetic` | `classic-boxed` | `blueprint-plate` | `thermal-telemetry`
3. **HUD Language** — Default `en` pure-ASCII `FONT_5X7` bitmap (optional Unicode fallback)
4. **Output Resolution, FPS & Duration** — Default `1080×1920` (`9:16`, `30fps`, `40.0s`), or custom `--out-size` / `--crf` / `--gif`
5. **Audio Mood & Tempo** — Default `BPM 90` 8-bit dark synthwave + synced mechanical SFX
6. **Extra Deliverables** — Custom captions, misconception callouts, or promotional banner export

### 1. Pre-Production Gates (`SOP 0.5`, Mandatory Before Coding)
1. **Gate 1 (`research.md` + `facts.json`)**: Verify real operating speeds, clearances, flow/rotation vectors, machine taxonomy (`discrete-cycle` | `continuous-flow` | `transient-event`), and document at least 5 engineering misconception traps with primary sources.
2. **Gate 2 (Independent Adversarial Review)**: Have an independent reviewer audit `research.md`, `facts.json`, and `storyboard.md` until `adversarialReview.status === "PASS"`.
3. **Gate 3 (`storyboard.md`)**: Lock the coordinate contract, 3D anchor registry table, and Shot-by-Shot Composition Sheet (frame fill, safe zones, callout budget, and No-Text Causal Proof).

### 2. Scaffold a Project (Mode A or Mode B)

```bash
# Mode B — Topic Co-Design (taxonomy- & unit-aware starter)
python3 scripts/init_project.py \
  --slug wankel-engine \
  --title "How a Wankel Rotary Engine Works" \
  --mode topic \
  --taxonomy discrete-cycle \
  --ui-preset blueprint-plate \
  --unit MS \
  --cycle-ms 20 \
  --stages "INTAKE,COMPRESS,IGNITE,EXHAUST"

# Mode A — Reference-Driven (auto-analyzes pixel scale, cuts, BPM & transients)
python3 scripts/init_project.py \
  --slug mechanical-watch \
  --title "How Mechanical Watches Work" \
  --mode reference \
  --ref-video /path/to/reference.mp4
```

### 3. Verify, Synthesize Audio, Render & Export GIF

```bash
# Stage 0 — Headless contract check (facts, bounds, FONT_5X7, overflow, 3D frustum & assertions)
node projects/<slug>/scripts/verify_engine.mjs

# Audio — Synthesize 44.1kHz stereo 8-bit dark synthwave BGM + synced mechanical SFX
python3 projects/<slug>/scripts/generate_audio.py \
  --out projects/<slug>/episodes/ep01-<slug>/assets/soundtrack.wav

# Stage 1 — Preview sheet, causal diagnostic sheet & partial clip check
python3 projects/<slug>/scripts/render_video.py --preview
python3 projects/<slug>/scripts/render_video.py --diag 4.8,11.5,19.5,33.2,36.0
python3 projects/<slug>/scripts/render_video.py --start-sec 16.5 --end-sec 21.0 --out clip_check.mp4

# Stage 2 — High-speed RGBA batch render (1080x1920 30fps) + automated QA (ffprobe/WAV/1fps sheets)
python3 projects/<slug>/scripts/render_video.py --with-qa

# Showcase — Export pixel-crisp 270x480 animated highlight GIF for README
python3 projects/<slug>/scripts/render_video.py --gif --gif-segments "1.2-3.2,11.0-13.5,19.0-21.5,33.0-36.0" --gif-fps 12
```

#### Flexible Export & UI Override Flags (`render_video.py`)

| Flag | Example | Effect |
| :--- | :--- | :--- |
| `--out-size` | `--out-size 720x1280` | Override output MP4 resolution without editing `project.json` |
| `--fps` / `--crf` | `--fps 30 --crf 19` | Override output frame rate or H.264 quality/size factor (`10–35`) |
| `--preset` | `--preset blueprint-plate` | Render preview, diagnostic, or MP4 using an alternate HUD theme on the fly |
| `--start-sec` / `--end-sec` | `--start-sec 16.5 --end-sec 21.0` | Extract a fast partial motion/audio clip in 1–2 seconds |
| `--times` / `--diag` | `--diag 4.8,11.5,19.5` | Capture timestamped contact sheets for any custom timestamps |
| `--gif` / `--gif-segments` / `--gif-fps` | `--gif --gif-fps 12` | Export a 2-pass nearest-neighbor animated highlight GIF |
| `--out` / `--audio` | `--out custom.mp4 --audio alt.wav` | Override output file path or audio track directly |

> Uncompressed `.wav` files are excluded via `.gitignore` and can be reproduced identically via `generate_audio.py`.

---

## Architecture

```mermaid
flowchart TD
  R["Gate 1-3 Docs<br/>research.md + facts.json + storyboard.md"] --> V["Stage 0 Headless Verifier<br/>scripts/verify_project.mjs"]
  M["Project Manifest<br/>project.json"] --> V
  M --> H["Browser Engine Host<br/>engine/index.html"]

  T["Pure Timeline Function<br/>timeline.js + cutawayUtils.js"] --> V
  T --> H
  MOD["3D Cutaway Assembly<br/>*Model.js + AnchorRegistry"] --> V
  MOD --> H

  H --> SH["PixelPostPipeline<br/>core/engine/pixelShader.js"]
  H --> HUD["ConfigurableHUD + FONT_5X7<br/>hudTheme.js + hudCanvas.js"]

  SH --> REN["RGBA Batch Renderer &amp; Auto-QA<br/>scripts/render_pipeline.py"]
  HUD --> REN
  AUD["8-Bit Synthwave &amp; SFX DSP<br/>core/audio/synth_core.py"] --> REN
  ENV["Zero-Config Runtime Discovery<br/>scripts/lib/runtime_env.py"] --> REN

  REN --> OUT["Deliverables<br/>1080x1920 MP4 · Highlight GIF · 1fps QA Sheets"]
```

### Core Components

| Component | Responsibility |
| :--- | :--- |
| [Pixel Shader](core/engine/pixelShader.js) | Native `270×480` WebGL2 post-process: depth + coplanar color 1px outlines, warm/luma pixel bloom, vignette, and ordered Bayer 4×4 quantization. |
| [Bitmap HUD](core/engine/hudCanvas.js) | Built-in `FONT_5X7` pure-ASCII bitmap renderer (zero external fonts), Unicode dot fallback, and palette-aware classic panels. |
| [HUD Theme Engine](core/engine/hudTheme.js) | 4 declarative presets (`minimal-kinetic`, `classic-boxed`, `blueprint-plate`, `thermal-telemetry`), safe zones, per-slot overrides, graceful dual-bar telemetry fallback, and `?debugUi=1` grid. |
| [Cutaway & Math Core](core/engine/cutawayUtils.js) | `+Z`-open cutaway tubes, coil springs, `mulberry32` deterministic PRNG, camera keyframe interpolation, `AnchorRegistry`, and unit-aware `SLOW-MO` auto-derivative (`S | MS | US | NS`). |
| [Audio DSP Core](core/audio/synth_core.py) | `44.1kHz` BPM 90 dark synthwave backing, mechanical SFX synthesizers, equal-power stereo panning, and master `tanh` soft limiter. |
| [Runtime Environment](scripts/lib/runtime_env.py) | Single source of truth for workspace paths, local HTTP server, and zero-config FFmpeg / FFprobe / Playwright Chromium auto-discovery. |
| [Headless Verifier](scripts/verify_project.mjs) | Enforces `facts.json` Gate 1–2 `PASS`, `cycle.unit`, non-missing `bounds`, monotonicity, `FONT_5X7` glyph coverage, tab/title overflow, 3D camera frustum visibility, and custom `assertions.mjs`. |
| [Batch Render & QA](scripts/render_pipeline.py) | 24-frame RGBA batch capture, partial clip extraction, preview/diagnostic sheets, `ffprobe` stream validation, WAV silence/clipping scan, 1fps QA sheets, and `--gif` highlight export. |
| [Regression Test Suite](tests/) | Automated Node & Python unit/contract tests (`npm test`) covering `cutawayUtils`, `FONT_5X7`, `hudTheme`, `verify_project.mjs` failure contracts, `init_project.py`, `runtime_env.py`, and `synth_core.py`. |

### Workspace Layout

```text
tech2mov/
├── AGENTS.md                       # Master production SOP, Gate 1-3 workflow & naming rules
├── README.md                       # Showcase, quick start, CLI & architecture overview
├── package.json                    # Shared workspace-root three.js + npm test / verify scripts
├── requirements.txt                # Python dependencies (playwright, numpy, scipy)
├── core/
│   ├── engine/                     # pixelShader.js, hudCanvas.js, hudTheme.js, cutawayUtils.js
│   └── audio/                      # synth_core.py
├── scripts/
│   ├── lib/                        # runtime_env.py
│   ├── analyze_reference.py        # Mode A reference analyzer
│   ├── init_project.py             # Mode A/B taxonomy- & unit-aware project scaffolder
│   ├── preview_ui_presets.py       # 4-way HUD preset comparison sheet generator
│   ├── verify_project.mjs          # Universal Stage 0 headless contract verifier
│   └── render_pipeline.py          # RGBA batch renderer, Auto-QA & --gif highlight exporter
├── tests/                          # core.test.mjs, verify_project.test.mjs, test_pipeline.py
├── templates/                      # project.json, research.md, facts.json, project.md, storyboard.md, history.md
├── docs/
│   ├── architecture.md             # Deep-dive layered architecture & module contracts
│   └── ui-customization-guide.md   # Declarative HUD presets, safe zones & slot customization
├── examples/                       # Completed showcase Shorts (turbocharger/, watch-escapement/, hydroelectric-dam/)
└── promo/                          # Official README hero banner builder & multi-demo MP4/GIF exports
```

### Authoring & Architecture Guides

- [Production SOP & Agent Playbook (`AGENTS.md`)](AGENTS.md) — Dual-mode entry (Mode A/B), Gate 1–3 research & adversarial fact-check protocol, coordinate contracts, 4-stage QA, and strict no-leading-underscore folder naming rule.
- [System Architecture Guide (`docs/architecture.md`)](docs/architecture.md) — Layered module dependency rules, pure timeline contracts, WebGL2 post-processing passes, verifier invariants, and regression test strategy.
- [HUD & UI Customization Guide (`docs/ui-customization-guide.md`)](docs/ui-customization-guide.md) — Safe zones, 4 built-in presets, `project.json` `"ui"` schema, declarative telemetry bars, and `?debugUi=1` visual calibration.

---

## License

This project is open source under the [MIT License](LICENSE). Third-party runtime libraries remain under their respective licenses (`three`: MIT, `playwright`: Apache-2.0, `numpy`/`scipy`: BSD-3-Clause, `pillow`: MIT-CMU). FFmpeg is invoked as an external local CLI binary and is not bundled in this repository.
