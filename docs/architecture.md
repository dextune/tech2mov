# Tech2Mov System Architecture (`docs/architecture.md`)

This guide documents the layered architecture, module boundaries, runtime contracts, verification invariants, and automated test suite of **Tech2Mov**.

---

## 1. Architectural Principles

1. **Strict Layer Separation & Zero Underscore Folders**:
   - **`core/`**: Pure, reusable rendering, math, HUD, and audio DSP primitives. Must NEVER hardcode topic-specific mechanics, domain metrics (e.g., `150K RPM`), or project paths.
   - **`scripts/`**: Workspace-wide CLI automation (`init_project.py`, `analyze_reference.py`, `preview_ui_presets.py`, `verify_project.mjs`, `render_pipeline.py`) sharing common path/binary/server helpers in `scripts/lib/runtime_env.py`.
   - **`templates/`**: Canonical project scaffolding blueprints.
   - **`examples/`**: Self-contained completed showcase bundles (`turbocharger/`, `watch-escapement/`, `hydroelectric-dam/`) importing `three` from workspace-root `node_modules/` and shared code from `core/`. New work-in-progress topics are scaffolded on demand under `projects/<slug>/` (or `--out-dir examples/<slug>`).
   - **Naming Rule**: No authored workspace, project, or temporary directory may start with an underscore (`_`). Python CLI entrypoints set `sys.dont_write_bytecode = True` to keep `__pycache__` out of the tree.
2. **Deterministic Purity**:
   - Every project's `timeline.js` exports `evaluateTimeline(t)` as a pure function of time `t` (seconds) with zero mutable external state. Particles and noise use seeded `mulberry32(seed)`.
   - Any frame `f` can be rendered in arbitrary order (`--preview`, `--diag`, `--start-sec`, or full RGBA batch) with pixel-identical output.
3. **Contract-Driven Verification Before Rendering**:
   - Every project declares its resolution, taxonomy, `facts.json` gate, `cycle.unit`, UI preset, and kinematic `bounds` in `project.json`.
   - Stage 0 (`scripts/verify_project.mjs`) enforces engineering, typographic, layout, and 3D frustum contracts in ~1 second before launching headless Chromium.

---

## 2. Layered Dependency Flow

```mermaid
flowchart LR
  subgraph L1["Layer 1: Pre-Production & Manifest"]
    F["facts.json<br/>Gate 1-2 PASS"]
    P["project.json<br/>Single Source of Truth"]
    SB["storyboard.md<br/>Coordinate Contract"]
  end

  subgraph L2["Layer 2: Shared Core (core/)"]
    CU["cutawayUtils.js<br/>Math · SLOW-MO · Anchors"]
    PS["pixelShader.js<br/>Bayer 4x4 · Outlines · Bloom"]
    HC["hudCanvas.js<br/>FONT_5X7 Bitmap"]
    HT["hudTheme.js<br/>4 Declarative Presets"]
    AU["synth_core.py<br/>8-Bit BGM &amp; SFX DSP"]
  end

  subgraph L3["Layer 3: Topic Bundle (examples/<slug>/ or projects/<slug>/)"]
    TL["timeline.js"]
    MD["*Model.js"]
    IX["engine/index.html"]
    GA["generate_audio.py"]
    AS["assertions.mjs"]
  end

  subgraph L4["Layer 4: Pipeline & QA (scripts/ + tests/)"]
    RE["runtime_env.py"]
    VP["verify_project.mjs"]
    RP["render_pipeline.py"]
    TS["tests/ Suite"]
  end

  L1 --> L3
  L2 --> L3
  L1 --> VP
  L3 --> VP
  RE --> RP
  L3 --> RP
  L2 --> TS
  VP --> TS
```

---

## 3. Rendering & Composite Pipeline (`270×480` -> `1080×1920`)

1. **WebGL2 Scene Pass (`core/engine/pixelShader.js`)**:
   - Renders the Three.js cutaway scene into a `270×480` `NearestFilter` render target with an attached `DepthTexture`.
   - **Bloom Pass**: Extracts warm/high-luma pixels at half resolution (`135×240`) with separable horizontal/vertical Gaussian blur (`bloomTargetA` -> `bloomTargetB`).
   - **Composite Pass**:
     - Computes 1px depth discontinuity (`linearizeDepth`) combined with subtle coplanar color-contrast edge detection (`uColorEdgeStrength = 0.35`, attenuated over bright bloom regions so flames/arcs stay luminous).
     - Adds pixel bloom, subtle vignette, ordered `4×4` Bayer dithering, and `13`-level RGB quantization.
2. **2D Pixel HUD Pass (`core/engine/hudCanvas.js` + `hudTheme.js`)**:
   - Draws crisp 1px UI elements onto `#hudCanvas` (`imageSmoothingEnabled = false`) using built-in `FONT_5X7` glyphs.
   - `ConfigurableHUD` deep-merges `project.json` `"ui"` overrides onto the chosen preset (`classic-boxed`, `minimal-kinetic`, `blueprint-plate`, `thermal-telemetry`).
   - Telemetry widgets (`edgeMeters`, `thermal-telemetry` `dual-bar`) inspect `mech[field]` dynamically and omit/fall back gracefully when a topic does not define those fields.
3. **High-Speed Batch Capture & Upscale (`scripts/render_pipeline.py`)**:
   - Serves the workspace root over local HTTP (`scripts/lib/runtime_env.py`) so relative ESM imports (`../../../node_modules/three/...`, `../../../core/engine/...`) resolve cleanly without bundling.
   - Composites `#glCanvas` + `#hudCanvas` in browser batches (`--batch-size 24`), streams PNG frames over stdin to FFmpeg, scales `4×` with `flags=neighbor` to `1080×1920`, muxes `44100Hz` stereo WAV as AAC `192k`, and encodes `H.264 CRF 17 +faststart`.
   - `--gif` exports a 2-pass palette (`palettegen=stats_mode=diff`, `paletteuse=dither=none`) `270×480 @ 12fps` looping highlight reel directly from the exported MP4.

---

## 4. Machine Taxonomy & Time-Unit Contracts

| Taxonomy | When to Use | Timeline & HUD Pattern |
| :--- | :--- | :--- |
| **`discrete-cycle`** | Reciprocating / sequential cyclic devices (4-stroke engine, automatic action, watch escapement) | Sequential `0.00 -> totalMs` stage bar tracking 1 physical cycle |
| **`continuous-flow`** | Simultaneous multi-stage devices (turbocharger, hydroelectric dam, jet engine) | Spatial zone tracker with continuous rotor/fluid motion across all shots |
| **`transient-event`** | Trigger-load-release mechanisms (hydraulic brake, clutch, ABS) | Input actuation -> force buildup -> peak load -> release |

- **Unit-Aware Slow-Motion (`core/engine/cutawayUtils.js`)**:
  - `computeSlowMoDenom(t, valFn, { unit: 'S' | 'MS' | 'US' | 'NS', dt, minT, maxT })` maps `UNITS_PER_SEC` (`1`, `1e3`, `1e6`, `1e9`) and minimum derivative floor automatically, eliminating `1,000,000×` unit errors on microsecond/nanosecond topics.
- **Nyquist / 30fps Visual Honesty**:
  - Any mechanism operating above `15 Hz` (`> 900 RPM` or high-frequency electronics) aliases at `30fps`; Act 3 must disclose this with an honest pure-ASCII `STROBE` badge (e.g., `150K RPM STROBE`), whereas sub-Nyquist mechanisms (`4 Hz` watch escapement, `5 Hz / 300 RPM` hydro turbine) run at honest `REAL SPEED`.

---

## 5. Stage 0 Headless Verifier Invariants (`scripts/verify_project.mjs`)

Every project must pass `node scripts/verify_project.mjs --project <dir>` (or `npm run verify:all`):

1. **Pre-Production Gate (`facts.json`)**: Valid `taxonomy`, at least 1 sourced claim (`source` non-empty), `>= 5` verified misconception traps (`verified: true`), and `adversarialReview.status === "PASS"` with `reviewer` and `checkedAt`.
2. **Numeric Integrity**: Recursive finite (`!NaN`, `!Infinity`) scan across `camera` and `mech` for every frame `0..N`.
3. **Strict Kinematic Bounds**: Every key declared in `kinematicContract.bounds` MUST exist as a finite number on `mech` (missing keys fail loudly) and remain inside `[lo, hi]`.
4. **Timeline Monotonicity & Unit Match**: `hud.timeline.ms` is non-decreasing, stays within `[0, cycle.totalMs + 0.1]`, and `hud.timeline.unit` matches `project.json` `cycle.unit` (`S | MS | US | NS`).
5. **Typography & Layout Overflow**:
   - When `hudLanguage === "en"`, every HUD string is verified character-by-character against `FONT_5X7`.
   - `titleBox.line1` and `titleBox.line2` bold pixel width must fit within `nativeW - 12`.
   - In `classic-boxed`, every bottom stage tab bold label must fit inside `tabW`.
6. **3D Anchor & Camera Frustum Check**:
   - Every `callout.anchor` must be registered on the 3D model (`>= minAnchors`).
   - Sampled at `5 Hz`, every active callout anchor is projected through `THREE.PerspectiveCamera`; any anchor that never projects inside the 9:16 viewport (`z < 1` and within screen bounds) fails loudly.
7. **Topic Custom Assertions (`scripts/assertions.mjs`)**: When `assertionsModule` is declared, exporting `runCustomAssertions()` is mandatory and every topic physics/clearance invariant must pass.

---

## 6. Runtime Discovery & Automated Regression Tests

### Zero-Config Binary Auto-Discovery (`scripts/lib/runtime_env.py`)
All Python pipeline tools resolve `ffmpeg`, `ffprobe`, and Playwright Chromium automatically in priority order:
1. Explicit env-var override (`FFMPEG_BIN`, `FFPROBE_BIN`, `PLAYWRIGHT_EXECUTABLE_PATH`)
2. System `PATH` (`shutil.which`)
3. Local tool caches (`~/.hermes/tools/ffmpeg-*/bin/`, `~/.local/bin/`, `~/.cache/ms-playwright/chromium_headless_shell-*`)

### Regression Test Suite (`npm test`)

| Test File | Scope |
| :--- | :--- |
| [tests/core.test.mjs](../tests/core.test.mjs) | `cutawayUtils.js` (`S/MS/US/NS` `SLOW-MO`, PRNG, camera keyframes, `AnchorRegistry`), `FONT_5X7` coverage, `hudTheme.js` 4 presets & domain-neutrality |
| [tests/verify_project.test.mjs](../tests/verify_project.test.mjs) | End-to-end positive & 7 negative contract tests proving `verify_project.mjs` rejects every critical violation in isolated temp projects |
| [tests/test_pipeline.py](../tests/test_pipeline.py) | `runtime_env.py` discovery & no-underscore checks, `init_project.py` (`continuous-flow` + `NS`) scaffolding + `node --check`, and `synth_core.py` WAV mastering invariants |
