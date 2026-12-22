# Hydroelectric Dam (`hydroelectric-dam`) — Project Overview

- **Title**: `How a Hydroelectric Dam Works`
- **Version**: `v1.0` (`2026-12-22`)
- **Mode / Taxonomy**: `topic` / `continuous-flow` (`HEAD · GATE · TURB · GEN · GRID`)
- **UI Preset**: `thermal-telemetry` (declaratively re-themed via `project.json` into Hydro-Electric Telemetry: left bar `HEAD 9.8 BAR` cyan `#38e8ff` | right bar `POWER 100 MW` gold `#ffd836`)
- **Format**: `1080×1920` (9:16, `30fps`, `40.0s`, `1,200` frames; native `270×480` upscaled `4×` nearest-neighbor)
- **Deliverables**:
  - Final Video: [exports/hydroelectric-dam.mp4](exports/hydroelectric-dam.mp4) (`16.68 MB`, `h264`, `aac 44100Hz 2ch`)
  - Highlight GIF: [exports/hydroelectric-dam.gif](exports/hydroelectric-dam.gif) (`0.94 MB`, `270×480 @ 12fps`, `6.0s`)
  - Gate 1–3 Pre-Production: [research.md](research.md), [facts.json](facts.json) (`adversarialReview: PASS`), [storyboard.md](storyboard.md)
  - Debug & QA Trace Log: [history.md](history.md)

---

## 1. Engineering Specifications & Physics Contract

- **Effective Net Head**: `100 m` (`ΔY = 12.5` world units at `1 unit = 8.0 m`; Reservoir `Y = +9.0` -> Tailrace `Y = -3.5`) -> `P = ρgH = 981 kPa ≈ 9.8 BAR`
- **Rated Power Output**: `P = ηρgQH = 0.90 × 1000 × 9.81 × 113 × 100 = 99.8 MW ≈ 100 MW`
- **Synchronous Speed**: `24`-pole `60 Hz` generator -> **`300 RPM`** (`5.0 rev/s`, `200 ms/rev`, $N_s = 300$ high-specific-speed Francis set at tailrace level $H_s = 0\text{ m}$)
- **Key Physical Causality Spotlight**: Opening the 8 cyan wicket gates (`0.50 -> 1.00`) raises hydraulic torque, rotor load angle $\delta$, and electrical output (`45 -> 100 MW`) while shaft rotation stays **100% grid-locked at `300 RPM`** (`SLOW-MO 1/32` across Act 2 = exact `5.0` CW revolutions).
- **Cavitation-Safe Submerged Draft Tube**: Diverging elbow draft tube exits at `Y = -5.6` with `R_exit = 1.35` (`top lip Y = -4.25 < -3.50` tailrace surface — `6.0 m` fully submerged for airtight Bernoulli pressure recovery).
- **Nyquist & Rotational Aliasing Honesty (`30 fps`)**: `13` Francis runner blades (`65 Hz -> +5.0 Hz` forward CW) + 2 contrasting rotor spider arms (`10 Hz`) & 1 bright phase stripe / shaft keyway (`5 Hz`) keep Act 3 true **`REAL SPEED`** (`300 RPM`) unmistakably CW.

---

## 2. Color Coding (`createStandardPalette` + Hydro-Electric Theme)

| Element | Color / Material | Purpose |
| :--- | :--- | :--- |
| Reservoir & Pressure Arrows | `#58e4ff` -> `#08315c` depth strata + `#48f0ff` bars | Visualizes $P = \rho g h$ increasing linearly with depth |
| Concrete Gravity Dam | `#566272` / `#768496` / `#9aa8ba` | Triangular cross-section resisting horizontal water load |
| Intake Gate & Spillway Trim | `#e05238` (coral red) | Emergency/isolation intake gate (parked open) & crest Tainter gate |
| Wicket Gates & Operating Ring | `#35e4f5` / `#56ecff` (vivid cyan) | 8 pivoting guide vanes controlling torque & MW |
| 13-Blade Francis Runner & Shaft | `#eef4fa` / `#d4dde8` + `#eab028` brass stripe | Bright machined steel reaction turbine + 5 Hz phase marker |
| 24-Pole Rotor & Copper Stator | `#e6523a` (N) / `#3b8eff` (S) inside `#ec864b` copper | Electromagnetic induction across `0.35` air gap |
| Grid Energy Pulses | `#ffe44d` / `#ffffff` | Electrical output scaling directly with `powerMw` |

---

## 3. Reproduction Commands

```bash
# Stage 0 — Headless contract verification (facts, bounds, FONT_5X7, frustum & assertions)
node examples/hydroelectric-dam/scripts/verify_engine.mjs

# Audio — 44.1kHz stereo BPM 90 dark synthwave + hydro/wicket/60 Hz hum SFX
python3 examples/hydroelectric-dam/scripts/generate_audio.py \
  --out examples/hydroelectric-dam/episodes/ep01-hydroelectric-dam/assets/soundtrack.wav

# Stage 1 — Preview & causal diagnostic contact sheets
python3 examples/hydroelectric-dam/scripts/render_video.py --preview
python3 examples/hydroelectric-dam/scripts/render_video.py --diag 1.2,6.0,12.5,17.0,21.0,26.0,32.0,36.0,38.8

# Stage 2 — Full 1080x1920 30fps render + automated QA (ffprobe, WAV scan, 1fps sheets)
python3 examples/hydroelectric-dam/scripts/render_video.py --with-qa

# Showcase — 270x480 animated highlight GIF for README
python3 examples/hydroelectric-dam/scripts/render_video.py --gif \
  --gif-segments "0.4-1.6,17.4-19.2,24.8-26.2,35.2-36.8" --gif-fps 12
```

---

## 4. Final QA Results (`v1.0`, `2026-12-22`)

- **Stage 0 Verifier**: `PASS` (`15` registered anchors >= `14`, `1,201` frames scanned, `facts.json` `adversarialReview: PASS`, custom clearance/submergence/300 RPM lock assertions PASS)
- **Video Stream (`ffprobe`)**: `h264`, `1080×1920`, `30 fps`, `40.000000s`, `16.68 MB`, `0` black frames
- **Audio Stream (`ffprobe` + WAV scan)**: `aac 44100Hz 2ch`, `40.000000s`, `peak = 0.702`, `RMS = 0.171`, `0` clipping, `0` mid-track silence
- **Visual 1fps QA (`qa_sheet_01_20.png`, `qa_sheet_21_40.png`)**: `PASS` — zero overlaps, clean negative space around titles and callouts, unmistakable wicket-gate opening (`45 -> 100 MW`) at locked `300 RPM`, deeply submerged draft tube exit, crisp `270×480` pixel readability.
