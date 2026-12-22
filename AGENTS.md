# Tech2Mov Workspace Guide (`AGENTS.md`)

This workspace is a standard guide for systematically planning, modeling, animating, synthesizing audio, rendering, and inspecting **code-driven 8-bit 3D cutaway pixel engineering Shorts**.

**Core principle: 1 video topic = 1 self-contained folder (`examples/<topic-slug>/` for completed showcase examples, or on-demand `projects/<topic-slug>/` while authoring a new work-in-progress topic; shared core lives in `core/`, CLI pipelines in `scripts/`, templates in `templates/`)**

---

## 1. Workspace Folder Structure

```text
tech2mov/
├── AGENTS.md                              # Agent Standard Operating Procedure (SOP) and production/QA master guide
├── README.md                              # Workspace overview and quick CLI execution guide
├── package.json                           # Workspace-root Node ESM manifest (shared three.js + npm verify scripts)
├── requirements.txt                       # Python dependencies (playwright, numpy, scipy)
├── docs/                                  # Architecture & customization guides (system layers, UI themes, safe zones)
│   ├── architecture.md                    # Layered architecture, module contracts, verifier invariants & test strategy
│   └── ui-customization-guide.md          # Declarative HUD presets, safe zones & slot overrides
├── core/                                  # Shared rendering, kinematics, HUD, and audio core across all projects
│   ├── engine/
│   │   ├── pixelShader.js                 # 270x480 Bayer 4x4 dithering + depth & coplanar color 1px outline + pixel bloom
│   │   ├── hudCanvas.js                   # Built-in 5x7 English bitmap font (FONT_5X7) + Unicode dot fallback + palette-aware classic HUD
│   │   ├── hudTheme.js                    # Declarative UI presets (classic-boxed, minimal-kinetic, blueprint-plate, thermal-telemetry), slot positioning & ?debugUi=1 grid
│   │   └── cutawayUtils.js                # +Z open tube, coil spring, mulberry32, unit-aware SLOW-MO auto-derivative (S/MS/US/NS), anchor registry
│   └── audio/
│       └── synth_core.py                  # 44.1kHz BPM 90 dark synthwave BGM, mechanical SFX DSP core & limiter
├── scripts/                               # Shared workspace pipeline CLI tools & shared Python helpers
│   ├── lib/
│   │   └── runtime_env.py                 # Shared workspace paths, HTTP server, and zero-config FFmpeg/Playwright auto-discovery
│   ├── analyze_reference.py               # [Mode A] Reference video analyzer (pixel scale, scene cuts, BPM, transients)
│   ├── init_project.py                    # [Mode A & B] Taxonomy- & unit-aware project scaffolding generator (--taxonomy, --ui-preset, --unit)
│   ├── preview_ui_presets.py              # 4-way visual comparison sheet generator across all built-in HUD presets
│   ├── verify_project.mjs                 # Generic headless verifier (facts, bounds, FONT_5X7, overflow, 3D frustum & assertions)
│   └── render_pipeline.py                 # High-speed RGBA batch renderer, clip mode, anomaly detection (black/silent), auto-QA
├── tests/                                 # Automated regression test suite (run via `npm test`)
│   ├── core.test.mjs                      # cutawayUtils (S/MS/US/NS), FONT_5X7 & hudTheme preset unit tests
│   ├── verify_project.test.mjs            # Positive & negative contract tests for scripts/verify_project.mjs
│   └── test_pipeline.py                   # runtime_env discovery, init_project scaffolding & synth_core audio invariants
├── templates/                             # Standard templates for new project manifests, research, facts, storyboards, and history
│   ├── project.json                       # Declarative video, taxonomy, factsFile, cycle, and kinematicContract template
│   ├── research.md                        # [Gate 1] Primary-source domain & visual anatomy research + misconception traps template
│   ├── facts.json                         # [Gate 1–2] Machine-checkable physics/fact contract & adversarial review sign-off
│   ├── project.md                         # Project metadata, cycle specs, color palette, and QA template
│   ├── storyboard.md                      # Dual-mode brief, coordinate contract, Shot-by-Shot Composition Sheet, 3D anchors
│   └── history.md                         # Versioned code change, numeric diff, debugging, and QA trace log template
├── examples/                              # Completed showcase projects (video + GIF + sources, research, logs & QA)
│   ├── turbocharger/                      # [Completed v2.1] Single-scroll exhaust turbocharger (Minimalist Kinetic UI)
│   ├── watch-escapement/                  # [Completed v1.0] Swiss Lever Watch Escapement (Blueprint Plate UI)
│   └── hydroelectric-dam/                 # [Completed v1.0] Hydroelectric Gravity Dam (Hydro-Electric Thermal Telemetry UI)
└── promo/                                 # Official README hero banner & multi-demo promotional video assets/builder
                                           # (New user drafts created on demand under projects/<slug>/ via init_project.py)
```

### Individual Project Structure (`projects/<topic-slug>/`)

```text
projects/<topic-slug>/
├── project.json                           # [Single Source of Truth] Resolution, taxonomy, factsFile, stages, kinematic contract
├── research.md                            # [Gate 1] Primary-source physics/anatomy research, proportions, misconception traps
├── facts.json                             # [Gate 1–2] Machine-verified claims, sources, rotation/aliasing rules, review PASS
├── project.md                             # Topic overview, color coding, reproduction commands, final QA results
├── storyboard.md                          # Scenario brief, coordinate contract, Shot-by-Shot Composition Sheet, 3D anchors
├── history.md                             # [Required] Versioned code/numeric diffs (Before -> After), root causes, QA audit history
├── engine/                                # 3D pixel rendering host (imports workspace-root three.js & core/engine/ modules)
│   ├── index.html                         # 270x480 WebGL2 + HUD composite host (?preview=1, ?t=<sec>, ?preset=...)
│   └── src/
│       ├── <subject>Model.js              # Topic 3D cutaway assembly, voxel particles, 3D anchors
│       └── timeline.js                    # Deterministic pure evaluation engine: time t -> { camera, mech, hud }
├── scripts/
│   ├── assertions.mjs                     # Topic extreme kinematic state assertions (clearance, impact, rotation sign, count)
│   ├── verify_engine.mjs                  # Local wrapper calling scripts/verify_project.mjs
│   ├── generate_audio.py                  # Synchronized SFX synthesizer built on core/audio/synth_core.py
│   └── render_video.py                    # Local wrapper calling scripts/render_pipeline.py
├── episodes/
│   └── ep01-<slug>/assets/
│       ├── ref_analysis/                  # [Mode A only] reference_analysis.md/.json and scene sheets
│       ├── soundtrack.wav
│       ├── preview/preview_sheet.png
│       └── qa/
│           ├── diag_sheet.png             # Causal key-timestamp diagnostic sheet (with t=XX.XXs header bar)
│           └── qa_sheet_*.png             # 1fps full-duration QA sheets (20 frames/sheet)
└── exports/
    └── <video-slug>.mp4                   # Final deliverable video (MP4)
```

---

## 2. Standard Operating Procedure (SOP — Dual Entry Modes & Production Checklist)

### [SOP 0] Entry Mode Detection & Scenario Sign-off Gate (First Priority!)
Start in one of the **two entry modes (Mode A / Mode B)** depending on the user's request. Always lock the **coordinate contract** in `storyboard.md` and `project.json` before writing code.

#### Mode A — Reference-Driven Mode
When the user provides a reference video file (`.mp4`, `.mov`, `.webm`, etc.):
1. **Run automated quantitative reverse engineering**:
   ```bash
   python3 scripts/init_project.py --slug <topic-slug> --title "<Title>" --mode reference --ref-video <video-path>
   ```
   (Or run standalone on an existing folder: `python3 scripts/analyze_reference.py --video <video-path> --out projects/<slug>/episodes/ep01-<slug>/assets/ref_analysis`)
2. **Inspect visual and audio reports**:
   - Open the generated `reference_analysis.md`, `ref_1fps_*.png`, and `ref_scenes_sheet.png` to inspect: (1) native pixel grid scale (e.g., `4×` -> `270×480`), (2) scene cut timings, camera framing, and HUD text layout, (3) estimated BPM, sub-bass ratio, and key SFX transient timestamps.
3. **[Required] Engineering Fact-Check & Copyright Cleanup Gate**:
   - **Copyright / brand safety**: Never copy third-party channel watermarks (e.g., `@8bitengineering`), logos, or promotional text.
   - **Correct kinematic errors**: Do not blindly reproduce engineering shortcuts or errors from the reference video (e.g., reversed rotation direction, missing cam tracks or locking lugs, housing interpenetration, missing magazine follower, mismatch between stated cycle rate and animation speed). Fix them to match real physics in `storyboard.md`.

#### Mode B — Topic Co-Design Mode (Mandatory Pre-Creation Interview Gate!)
When the user asks to create a new video topic without a reference video (e.g., *"Make a 4-stroke engine video"*, *"Plan a mechanical watch escapement Short"*):
1. **STOP — Mandatory Pre-Creation Interview (Do NOT scaffold or write code yet!)**:
   - Never run `init_project.py` or write 3D/timeline/audio code immediately on a bare topic prompt.
   - First present a concise **3-Act Concept Draft** (real physical period, machine taxonomy `discrete-cycle` | `continuous-flow` | `transient-event`, 4–6 stages, Act 1 Hook / Act 2 Slow-Mo Breakdown / Act 3 Real-Speed or Strobe Payoff) **alongside a 6-point structured interview** with recommended defaults pre-filled:
     1. **Specific Variant & Engineering Focus**: Exact mechanism/caliber and key physical causality to spotlight
     2. **HUD Theme & Layout Preset**: `minimal-kinetic` | `classic-boxed` | `blueprint-plate` | `thermal-telemetry` (plus any custom slot/color tweaks)
     3. **HUD Language**: Default `en` (pure-ASCII `FONT_5X7` bitmap); optional Unicode fallback if requested
     4. **Output Format, Resolution & Duration**: Default `1080×1920` (9:16, `30fps`, `40.0s`); optional `--out-size` (e.g. `720x1280`), `--crf`, or `--gif` highlight export
     5. **Audio Mood & Tempo**: Default `BPM 90` 8-bit dark synthwave + synced mechanical SFX (or custom tempo/mood)
     6. **Special Deliverables & Constraints**: e.g., promotional banner, no-watermark/custom caption, or specific engineering misconceptions to address
   - **Wait for explicit user sign-off** before running `init_project.py` or editing code. *(Only skip waiting when the user explicitly delegates end-to-end execution in the same message, e.g., "use all your recommended defaults and proceed".)*
2. **Scenario Sign-off & Scaffolding**:
   ```bash
   python3 scripts/init_project.py --slug <topic-slug> --title "<Title>" --mode topic --taxonomy <taxonomy> --ui-preset <preset> --lang en --cycle-ms <MS> --unit MS --stages "<S1,S2,S3,S4>"
   ```
   Confirm `storyboard.md` (sequence timeline + kinematic coordinate contract + 3D anchor table) and `project.json` `kinematicContract.bounds` before implementation.

> **Hybrid Mode (style reference + new topic)**: For requests such as *"Use this video's pacing and style, but design a turbocharger scenario"*, extract only the visual/audio tempo profile with `analyze_reference.py`, then follow **Mode B** co-design.

---

### [SOP 0.5] Pre-Production Research, Visual Anatomy & Adversarial Fact-Check Gate (Mandatory Before Coding!)
Never rely solely on LLM memory or jump straight from a topic prompt to 3D modeling. Every new project MUST clear three pre-production gates before writing `*Model.js` or `timeline.js`:

1. **Gate 1 — Primary-Source Engineering & Visual Anatomy Research (`research.md` + `facts.json`)**:
   - **Web / technical reference lookup**: Verify real operating speeds, pressures, temperatures, materials, linkage chains, and fluid/force flow paths from primary engineering sources and record citations in `research.md` and `facts.json`.
   - **Classify Machine Taxonomy (do NOT force every device into a reciprocating cycle!)**:
     - `discrete-cycle` (e.g., 4-stroke engine, automatic rifle, watch escapement): sequential `0.00 -> totalMs` stage bar fits 1:1.
     - `continuous-flow` (e.g., turbocharger, jet engine, centrifugal pump): all stages occur simultaneously at every shaft angle — use a **spatial energy-path tracker** with continuous shaft/wheel motion instead of implying sequential waiting.
     - `transient-event` (e.g., hydraulic disc brake, clutch, ABS): input trigger -> force transfer -> peak load -> release.
   - **Visual Anatomy & Proportions**: Document real-world component ratios (e.g., shaft-to-wheel ratio, relative housing sizes), exact Z-layer ordering, cutaway section plane, and unified rotation/flow vectors.
   - **Misconceptions & Viewer Comment Traps**: List at least **5 real engineering misconceptions** for the topic (e.g., wastegate vs blow-off valve, blade curvature vs spin sign, Nyquist/30fps aliasing at >15 Hz) and document how visuals, HUD copy, and SFX avoid each trap.
2. **Gate 2 — Independent Adversarial Fact-Check (Mandatory Separate Reviewer)**:
   - Before writing any 3D or timeline code, invoke an **independent adversarial reviewer** (separate subagent with web search/read access, never the author's confirmation-biased pass) to attack `research.md`, `facts.json`, and `storyboard.md`.
   - The reviewer must check: (a) source-backed physical numbers, (b) unified rotation direction across coupled parts and fluid spirals, (c) exact bypass/inlet/outlet destinations, (d) HUD terminology & SFX authenticity, and (e) honest high-speed/aliasing disclosure (`>15 Hz` at `30fps`).
   - Coding is **BLOCKED** until every Critical/High finding is fixed and `facts.json` records `adversarialReview.status: "PASS"`.
3. **Gate 3 — Shot-by-Shot Visual Composition Sheet (`storyboard.md`)**:
   - Complete the **Shot Sheet** before modeling: per-shot camera target & frame fill (`%` of 9:16 stage), safe-zone compliance (`top HUD 0–75px`, `stage 75–415px`, `bottom bar 415–480px`), callout quadrant budget (max 2–3 non-overlapping callouts), and a single **No-Text Causal Proof** stating what visually drives what in that shot.

---

### [SOP A] Lock Coordinate Contract First (`storyboard.md` & `project.json`)
1. Lock the **Coordinate Contract** before writing `*Model.js` or `timeline.js`:
   - Reference axes, min/max stroke bounds for every moving body (registered in `project.json` `kinematicContract.bounds`), minimum inner housing clearance (`>= 0.3`), rotation pivots and signs, causal event trigger coordinates, and object handoff flags.

### [SOP B] Build 3D Cutaway Model & Pixel Shader (`core/engine/`)
1. **Color Coding (`createStandardPalette(THREE)` standard)**:
   - **Static housing/frame**: Dark-to-mid steel blue-gray (`#4d5768`, `#768296`)
   - **Primary moving parts (piston, bolt, gears)**: Bright machined steel (`#b2becf`, `#eef4fa`)
   - **Key locking/coupling mechanism**: Vivid cyan (`#35e4f5`)
   - **Springs/elastic energy elements**: Sky blue (`#4ca4ff`)
   - **Impact/active trigger elements**: Coral red (`#e05238`)
   - **Fuel/ammunition/brass/copper/wood**: Brass gold (`#eab028`), copper (`#ec864b`), walnut (`#995522`)
   - **Combustion/explosion/electric/pressure energy**: White-yellow core -> orange -> red voxel particles + dynamic `PointLight`
2. **Standard 3D Cutaway Orientation (`createCutawayTube`)**:
   - The default camera looks from **`+Z` toward the origin**. All cross-section cuts must leave **`+Z` open and `-Z` back wall intact** (`thetaStart = -Math.PI * 0.58`, `thetaLength = Math.PI * 1.16`).
3. **Register 3D Anchors (`AnchorRegistry`)**:
   - Register anchors for every major component receiving a HUD callout and meet or exceed `project.json`'s `minAnchors`.
4. **Kinematics, Clearance, Causality & Handoff Rules (Required)**:
   - **Rotation sign consistency**: Verify right-hand coordinate rotation signs (`+θ = CCW`, `-θ = CW`) match HUD curved arrow directions (`a0 -> a1`).
   - **No interpenetration or occlusion**: Guarantee inner housing clearance (`>= 0.3`) at maximum displacement and open the front face (`+Z`) of any block crossing a travel path.
   - **Visualize driving causality**: Avoid parts floating or turning in midair. Model actual drive geometry (cam track <-> cam pin, locking lugs <-> cutout channels, ejector, follower + spring).
   - **Object handoff**: When transitioning container -> carrier -> free flight, use visibility flags and identical world-space coordinates to prevent duplication or teleportation.
   - **No-Text Readability**: Ensure causal motion reads even without text by maintaining contrast between coplanar contacting parts, cutting away foreground blockers over key joints, and spotlighting only active components.

### [SOP C] Deterministic Timeline, Pixel HUD & 8-Bit Audio
1. **Pure Timeline Function & Math Consistency (`timeline.js`)**:
   - Implement `evaluateTimeline(t)` as a **pure function of time `t` (seconds)** with no external mutable state (seeded via `mulberry32`).
   - **Auto-differentiated `SLOW-MO 1/N`**: Use unit-aware `makeSlowMoBadge(t, evalSlowMoFn, { unit: 'S'|'MS'|'US'|'NS' })` / `computeSlowMoDenom()` from `core/engine/cutawayUtils.js` (central finite difference, `dt=0.05`, rounded to 2 significant figures).
   - **1:1 period/speed alignment**: Match HUD period labels <-> `REAL SPEED` animation `rate` <-> audio SFX spacing (`1/rate`).
2. **9:16 Vertical Camera Rules**:
   - `aspect = 270 / 480 = 0.5625`: full shot `Z ≈ 55–70`, close-up `Z ≈ 18–24`, ultra-close 3D oblique cut `Z ≈ 9–12`.
   - For fast-moving tracking shots, synchronize `camera.pos[0] = clamp(targetX, minX, maxX)` in real time.
3. **Configurable Pixel HUD (`core/engine/hudCanvas.js` + `hudTheme.js`)**:
   - Built-in 5×7 bitmap font (`FONT_5X7`) for English/ASCII characters (zero external font dependencies; verified per-frame by `scripts/verify_project.mjs`).
   - Use **`ConfigurableHUD`** (`core/engine/hudTheme.js`) + `project.json` `"ui"` block to choose a distinct UI preset per project (`minimal-kinetic`, `classic-boxed`, `blueprint-plate`, `thermal-telemetry`) and override slot positions, safe zones, or colors without duplicating HUD code. See [docs/ui-customization-guide.md](./docs/ui-customization-guide.md) and `scripts/preview_ui_presets.py`.
4. **8-Bit Soundtrack & Synced SFX (`core/audio/synth_core.py`)**:
   - Use `render_dark_synthwave_backing()` + topic-specific synced mechanical SFX + `master_limit_and_save_wav()` to output `44100Hz` 16-bit stereo WAV (target RMS `0.15–0.24`, no peak clipping).

### [SOP D] 4-Stage Automated Verification, High-Speed Batch Render & Anomaly QA
0. **Stage 0 — Headless Integrity Check (Required, ~1s)**:
   - Run `node scripts/verify_engine.mjs` (or workspace npm scripts `npm run verify:all` and core regression suite `npm test`) -> checks `facts.json` (`adversarialReview.status === "PASS"`, cited claims, >=5 verified misconception traps), `project.json` `cycle.unit` & stroke `bounds` (missing keys fail loudly), per-frame `NaN`, `ms` monotonicity, badge format, `FONT_5X7` pure-ASCII glyph coverage, `titleBox` width overflow, `classic-boxed` tab width overflow, 3D anchor registration & 9:16 camera frustum visibility, and `scripts/assertions.mjs` (`runCustomAssertions` is strictly required when `assertionsModule` is declared; never silently skipped).
1. **Stage 1 — Fast Preview, Diagnostic Sheet & Partial Clip Check (Required before full render)**:
   - Run `python3 scripts/render_video.py --preview` and `--diag <t1,t2,...>` to visually inspect sheets with `t=XX.XXs` header bars (fails immediately on any JS error).
   - To verify motion/audio sync on a short range:
     `python3 scripts/render_video.py --start-sec 16.5 --end-sec 21.0 --out episodes/ep01-<slug>/assets/qa/clip_test.mp4`
2. **Stage 2 — High-Speed RGBA Batch Full Render + Auto-QA (`1080×1920`, `30fps`) & Highlight GIF**:
   - After running `generate_audio.py`, run `python3 scripts/render_video.py --with-qa` (standalone QA re-run: `--qa`).
   - Flexible CLI export overrides (no `project.json` edits required): `--out-size 720x1280`, `--fps 30`, `--crf 17`, `--preset <hud-preset>`, `--start-sec`/`--end-sec`, `--out <path>`, `--audio <wav>`.
   - Automated checks: (1) black frame detection (`luma < 2.2`), (2) `ffprobe` streams (`h264` matching target resolution/fps + `aac 44100Hz 2ch` + duration match), (3) WAV peak clipping / mid-track silence (`>=0.6s`) / RMS scan, (4) automatic 1fps `qa_sheet_*.png` extraction.
   - To export a pixel-crisp `270×480` animated highlight GIF for the repository README: `python3 scripts/render_video.py --gif` (customize clips via `--gif-segments "a-b,c-d,..."` and `--gif-fps 12`).
3. **Stage 3 — Full-Duration Visual Inspection & Logging (Required)**:
   - Inspect `qa_sheet_01_20.png` and `qa_sheet_21_40.png` for typos, overlaps, clipping, or tracking drift; verify **No-Text Readability**; record findings in `project.md` and `history.md`.

### [SOP E] Change & Debug History Rules (`history.md`, Required)
1. **Required entries**: (1) initial analysis/planning & scaffolding (`v0.1`), (2) every preview/diagnostic/QA bug fix (`v0.2`, ...), (3) final render & QA pass, (4) architecture/language/pipeline changes.
2. **Required 6 elements per entry**: (1) version & absolute timestamp (`YYYY-MM-DD HH:mm (KST)`), (2) symptom & root cause, (3) modified files & key numeric diffs (`Before -> After`), (4) verification evidence (`verify_engine.mjs`, sheet paths, `ffprobe`), (5) render performance (fps, elapsed time, MB, RMS), (6) remaining issues / next actions.

---

## 3. Environment & Common Rules

- **Folder Naming Policy (Strict — No Leading Underscore)**: NEVER create or name any workspace, project, or temporary directory starting with an underscore (`_`). Use clean, standard lowercase names (e.g., `core/`, `scripts/`, `templates/`, `tmp-*`).
- **Required runtimes**: Node.js (`three` installed once at workspace root via `npm install`), Python 3.10+ (`playwright`, `numpy`, `scipy`), `ffmpeg` / `ffprobe` (auto-discovered via `scripts/lib/runtime_env.py`, overridable via `FFMPEG_BIN`, `FFPROBE_BIN`, `PLAYWRIGHT_EXECUTABLE_PATH`)
- **Timezone / date format**: `Asia/Seoul`, always use absolute `YYYY-MM-DD` dates
- **Language Policy (English-Only Default)**: Write **all** project documentation (`AGENTS.md`, `README.md`, `project.md`, `storyboard.md`, `history.md`), code comments, docstrings, CLI/console output, error/assertion messages, Git commit messages, and HUD text (`"lang": "en"`) in **English**. Only use another HUD language if the user explicitly overrides it for a specific video.
- **Parallel Workflow (`/swarm`) Ownership Guide** (avoid file conflicts):
  - `modeler`: `engine/src/<subject>Model.js`, `engine/index.html`, `scripts/assertions.mjs`
  - `animator`: `engine/src/timeline.js`, `project.json` (`previewTimes`/`diagTimes`/`bounds`)
  - `audio-docs`: `scripts/generate_audio.py`, `storyboard.md`, `project.md`
  - `verifier`: runs `verify_engine.mjs` / `--preview` / `--diag` / `--with-qa`, updates `history.md`, inspects artifacts
