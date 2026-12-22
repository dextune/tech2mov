"""
[Mode A & Mode B] One-Click New Pixel Engineering Shorts Project Scaffolding Tool (tools/init_project.py)
- Supports both entry workflow modes:
  * --mode reference : Reference video reverse-engineering & engineering refinement mode (auto-runs analysis when --ref-video is provided)
  * --mode topic     : Topic-based collaborative scenario planning mode (generates 3-act structure, coordinate contract, scenario sign-off gate)
- Creates a ready-to-run, verifiable starter project wired to _shared/ engine (pixelShader, hudCanvas, cutawayUtils)
  and audio core (synth_core).

Example usage:
  python tools/init_project.py --slug four-stroke-engine --title "How a Four-Stroke Engine Works" --mode topic --lang en --cycle-ms 20 --stages "INTAKE,COMPRESS,IGNITE,EXHAUST"
  python tools/init_project.py --slug mechanical-watch --title "How Mechanical Watches Work" --mode reference --ref-video C:/refs/watch.mp4
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
PROJECTS_DIR = WORKSPACE_ROOT / "projects"
TEMPLATES_DIR = WORKSPACE_ROOT / "_templates"
REF_NODE_MODULES = PROJECTS_DIR / "pixel-rifle-shorts" / "engine" / "node_modules"


def to_pascal_case(slug: str) -> str:
    return "".join(part.capitalize() for part in slug.split("-") if part)


def to_camel_case(slug: str) -> str:
    pascal = to_pascal_case(slug)
    return pascal[0].lower() + pascal[1:] if pascal else "subject"


def validate_slug(slug: str) -> str:
    s = slug.strip().lower()
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", s):
        raise ValueError(f"Invalid project slug (lowercase kebab-case alphanumeric only): {slug}")
    return s


def link_or_hint_three_deps(engine_dir: Path) -> str:
    """Links node_modules from the reference project via Windows Junction or POSIX symlink if available."""
    target_nm = engine_dir / "node_modules"
    if target_nm.exists():
        return "keeping existing node_modules"
    if REF_NODE_MODULES.exists():
        try:
            if os.name == "nt":
                subprocess.run(
                    ["cmd", "/c", "mklink", "/J", str(target_nm), str(REF_NODE_MODULES)],
                    check=True,
                    capture_output=True,
                )
            else:
                target_nm.symlink_to(REF_NODE_MODULES, target_is_directory=True)
            return f"node_modules linked (-> {REF_NODE_MODULES})"
        except Exception as exc:
            return f"node_modules auto-link skipped ({exc}) — run npm install in engine/"
    return "run npm install three in engine/"


def build_starter_index_html(title: str, model_file: str, model_class: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>{title} — 8-Bit 3D Cutaway Engine</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
      width: 100%;
      height: 100%;
      background: #000;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }}
    #stage {{
      position: relative;
      width: 270px;
      height: 480px;
      image-rendering: pixelated;
      image-rendering: crisp-edges;
    }}
    canvas {{
      position: absolute;
      top: 0;
      left: 0;
      width: 270px;
      height: 480px;
      image-rendering: pixelated;
      image-rendering: crisp-edges;
    }}
  </style>
</head>
<body>
  <div id="stage">
    <canvas id="glCanvas" width="270" height="480"></canvas>
    <canvas id="hudCanvas" width="270" height="480"></canvas>
  </div>

  <script type="module">
    import * as THREE from './node_modules/three/build/three.module.js';
    import {{ PixelPostPipeline }} from '../../../_shared/engine/pixelShader.js';
    import {{ PixelHUD }} from '../../../_shared/engine/hudCanvas.js';
    import {{ ConfigurableHUD, resolveHudConfig }} from '../../../_shared/engine/hudTheme.js';
    import {{ {model_class} }} from './src/{model_file}';
    import {{ evaluateTimeline, TIMELINE_META }} from './src/timeline.js';

    const W = 270;
    const H = 480;
    const FPS = TIMELINE_META.fps;
    const TOTAL_FRAMES = Math.round(TIMELINE_META.durationSec * FPS);

    const glCanvas = document.getElementById('glCanvas');
    const hudCanvas = document.getElementById('hudCanvas');

    const renderer = new THREE.WebGLRenderer({{
      canvas: glCanvas,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    }});
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.autoClear = false;

    const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 140);
    const pipeline = new PixelPostPipeline(renderer, W, H, THREE);
    const subject = new {model_class}();
    const hud = new PixelHUD(hudCanvas, W, H, {{
      stages: TIMELINE_META.stages,
      totalLabel: TIMELINE_META.totalLabel,
    }});

    const params = new URLSearchParams(window.location.search);
    let manifestUi = {{ preset: 'minimal-kinetic' }};
    try {{
      const resp = await fetch('../project.json');
      if (resp.ok) {{
        const manifest = await resp.json();
        if (manifest?.ui) manifestUi = manifest.ui;
      }}
    }} catch (_) {{}}
    const ui = new ConfigurableHUD(hudCanvas, hud, resolveHudConfig(manifestUi, params), W, H);

    const compCanvas = document.createElement('canvas');
    compCanvas.width = W;
    compCanvas.height = H;
    const compCtx = compCanvas.getContext('2d', {{ willReadFrequently: true }});
    compCtx.imageSmoothingEnabled = false;

    function renderAtTime(t) {{
      const {{ camera: camState, mech, hud: hudState }} = evaluateTimeline(t);

      camera.fov = camState.fov;
      camera.position.set(camState.pos[0], camState.pos[1], camState.pos[2]);
      camera.lookAt(camState.look[0], camState.look[1], camState.look[2]);
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();

      subject.applyMechState(mech, t);
      subject.scene.updateMatrixWorld(true);
      pipeline.render(subject.scene, camera);

      ui.renderFrame({{
        hudState,
        mech,
        t,
        projectAnchor: (name) => subject.projectAnchor(name, camera, W, H),
        projectWorld: (x, y, z) => subject.projectWorld(x, y, z, camera, W, H),
      }});
    }}

    window.ENGINE_META = {{ width: W, height: H, fps: FPS, totalFrames: TOTAL_FRAMES }};
    window.setUiConfig = (nextUi) => ui.setConfig(nextUi);
    window.renderFrameDataUrl = (frameIndex) => {{
      renderAtTime(frameIndex / FPS);
      compCtx.clearRect(0, 0, W, H);
      compCtx.drawImage(glCanvas, 0, 0);
      compCtx.drawImage(hudCanvas, 0, 0);
      return compCanvas.toDataURL('image/png');
    }};
    window.renderAtTime = renderAtTime;
    window.__ENGINE_READY = true;

    if (params.has('t')) {{
      renderAtTime(parseFloat(params.get('t')) || 0);
    }} else if (params.get('preview') === '1') {{
      const start = performance.now();
      const loop = () => {{
        const t = ((performance.now() - start) / 1000) % TIMELINE_META.durationSec;
        renderAtTime(t);
        requestAnimationFrame(loop);
      }};
      loop();
    }} else {{
      renderAtTime(0);
    }}
  </script>
</body>
</html>
"""


def build_starter_model_js(model_class: str) -> str:
    return f"""import * as THREE from '../node_modules/three/build/three.module.js';
import {{
  AnchorRegistry,
  createCoilSpring,
  createCutawayTube,
  createStandardPalette,
  mulberry32,
}} from '../../../../_shared/engine/cutawayUtils.js';

/**
 * Starter 3D cutaway assembly — replace with topic-specific parts after finalizing the storyboard.md coordinate contract.
 */
export class {model_class} {{
  constructor() {{
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);

    this.scene.add(new THREE.AmbientLight(0x9fb2d4, 1.15));
    const keyLight = new THREE.DirectionalLight(0xfff6eb, 1.75);
    keyLight.position.set(10, 20, 28);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7cb4ff, 0.72);
    fillLight.position.set(-18, -5, 18);
    this.scene.add(fillLight);

    this.flashLight = new THREE.PointLight(0xffaa33, 0, 18, 1.5);
    this.flashLight.position.set(2.5, 0.0, 1.8);
    this.scene.add(this.flashLight);

    this.mat = createStandardPalette(THREE);
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._buildEnvironment();
    this._buildCutawayMechanism();

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;
    this._setupAnchors();
  }}

  _buildEnvironment() {{
    const floorY = -9.0;
    const grid = new THREE.GridHelper(120, 34, 0x3b4d6b, 0x26334a);
    grid.position.set(0, floorY, 0);
    this.scene.add(grid);

    this.dustParticles = [];
    const rng = mulberry32(20261220);
    const dustGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    for (let i = 0; i < 32; i++) {{
      const m = new THREE.Mesh(dustGeo, this.mat.dust);
      m.userData = {{
        x: (rng() - 0.5) * 34,
        y: (rng() - 0.5) * 24,
        z: (rng() - 0.6) * 14 - 2,
        phase: rng() * Math.PI * 2,
      }};
      this.scene.add(m);
      this.dustParticles.push(m);
    }}
  }}

  _buildCutawayMechanism() {{
    // +Z front-open cylinder housing (X: -5.0 .. +5.0)
    const housingGeo = createCutawayTube(THREE, 1.65, 1.22, 10.0);
    this.housing = new THREE.Mesh(housingGeo, this.mat.steelDark);
    this.housing.position.set(-5.0, 0, 0);
    this.root.add(this.housing);

    // Reciprocating piston group
    this.pistonGroup = new THREE.Group();
    const headGeo = new THREE.CylinderGeometry(1.16, 1.16, 1.4, 16);
    headGeo.rotateZ(-Math.PI / 2);
    this.pistonGroup.add(new THREE.Mesh(headGeo, this.mat.steelWhite));
    this.root.add(this.pistonGroup);

    // Cyan interlocking cam ring
    this.lockRing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.5, 0.6), this.mat.cyanLock);
    this.pistonGroup.add(this.lockRing);

    // Return coil spring (anchored to left inner wall at X=-4.8)
    this.springAnchor = new THREE.Group();
    this.springAnchor.position.set(-4.8, 0, 0);
    this.springAnchor.add(createCoilSpring(THREE, 4.2, 0.75, 10, 0.11, this.mat.springBlue));
    this.root.add(this.springAnchor);

    // Right active chamber emissive core
    this.energyCore = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.0), this.mat.fireMid);
    this.energyCore.position.set(3.6, 0, 0.1);
    this.root.add(this.energyCore);
  }}

  _setupAnchors() {{
    this.anchorReg.add('HOUSING', this.housing, 5.0, 1.7, 0.3);
    this.anchorReg.add('PISTON', this.pistonGroup, 0.0, 1.25, 0.4);
    this.anchorReg.add('LOCK_RING', this.lockRing, 0.0, -1.25, 0.4);
    this.anchorReg.add('SPRING', this.springAnchor, 1.8, 0.85, 0.4);
  }}

  projectAnchor(name, camera, width, height) {{
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }}

  projectWorld(wx, wy, wz, camera, width, height) {{
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }}

  applyMechState(st, timeSec) {{
    this.pistonGroup.position.x = st.pistonX;
    this.lockRing.rotation.x = st.lockTwistRad || 0;
    const span = Math.max(0.25, (st.pistonX - 0.7 - -4.8) / 4.2);
    this.springAnchor.scale.x = span;

    this.energyCore.visible = (st.energyGlow || 0) > 0.05;
    this.flashLight.intensity = (st.energyGlow || 0) * 4.5;

    for (const d of this.dustParticles) {{
      const b = d.userData;
      d.position.set(
        b.x + Math.sin(timeSec * 0.35 + b.phase) * 0.5,
        b.y + Math.cos(timeSec * 0.28 + b.phase) * 0.4,
        b.z
      );
    }}
  }}
}}
"""


def build_starter_timeline_js(duration: float, fps: int, cycle_ms: float, stages: list[str], lang: str) -> str:
    total_label = f"OF {cycle_ms:g} MS"
    stages_json = json.dumps(stages, ensure_ascii=False)
    is_ko = lang == "ko"
    t1_l1 = "ENERGY DRIVES" if not is_ko else "ENERGY DRIVES"
    t1_l2 = "THE PISTON BACK" if not is_ko else "THE PISTON BACK"
    t2_l1 = "SPRING RETURNS" if not is_ko else "SPRING RETURNS"
    t2_l2 = "TO LOCKED POSITION" if not is_ko else "TO LOCKED POSITION"
    t3_l1 = "CONTINUOUS CYCLE" if not is_ko else "CONTINUOUS CYCLE"
    t3_l2 = f"{round(1000.0 / max(1.0, cycle_ms))} CYCLES A SECOND"

    c_piston = "PISTON"
    c_spring = "SPRING"
    c_lock = "LOCK RING"
    how_q = "HOW?"
    u_l1 = "CYCLES"
    u_l2 = "A SECOND."

    return f"""import {{
  clamp,
  evalCameraKeys,
  lerp,
  makeSlowMoBadge,
  seg,
  smooth,
}} from '../../../../_shared/engine/cutawayUtils.js';

export const TIMELINE_META = {{
  durationSec: {duration:.1f},
  fps: {fps},
  totalMs: {cycle_ms:.1f},
  totalLabel: {json.dumps(total_label)},
  stages: {stages_json},
}};

const CAM_KEYS = [
  [0.0, -8.0, 4.0, 38.0, 0.0, 0.0, 0.0, 42],
  [3.0, 0.0, 0.5, 19.0, 0.0, -0.2, 0.0, 40],
  [18.0, 4.5, 1.8, 15.5, 0.2, 0.0, 0.0, 38],
  [34.8, 0.0, 0.5, 24.0, 0.0, -0.4, 0.0, 42],
  [{duration:.1f}, -8.0, 4.0, 38.0, 0.0, 0.0, 0.0, 42],
];

function evalSlowMoMs(t) {{
  if (t <= 3.0) return 0.0;
  if (t >= 34.8) return TIMELINE_META.totalMs;
  const u = seg(t, 3.0, 34.8);
  return lerp(0.0, TIMELINE_META.totalMs, u);
}}

export function evaluateTimeline(t) {{
  const camera = evalCameraKeys(CAM_KEYS, t);
  const stages = TIMELINE_META.stages;
  const cps = Math.max(1, Math.round(1000.0 / TIMELINE_META.totalMs));

  const mech = {{
    pistonX: 2.6,
    lockTwistRad: 0.0,
    energyGlow: 0.0,
  }};

  const hud = {{
    speedBadge: null,
    introCard: null,
    titleBox: null,
    timeline: {{
      visible: false,
      ms: 0,
      totalLabel: TIMELINE_META.totalLabel,
      stages,
      stageIndex: 0,
      stageProgress: 0,
    }},
    roundsCounter: {{ visible: false, count: 0, empty: false, label: 'CYCLES' }},
    callouts: [],
    arrows: [],
  }};

  if (t < 3.0) {{
    const phase = (t * cps * (1.0 - 0.8 * seg(t, 1.0, 2.2))) % 1.0;
    mech.pistonX = lerp(2.6, -2.4, Math.sin(phase * Math.PI));
    mech.energyGlow = phase < 0.2 ? 1.0 - phase / 0.2 : 0.0;
    hud.introCard = {{
      value: cps,
      unitLine1: {json.dumps(u_l1, ensure_ascii=False)},
      unitLine2: {json.dumps(u_l2, ensure_ascii=False)},
      question: {json.dumps(how_q, ensure_ascii=False)},
      showHow: t >= 1.1,
    }};
    if (t >= 1.1) {{
      hud.speedBadge = {{ mode: 'SLOW', text: 'SLOW-MO 1/2,000' }};
    }}
    return {{ camera, mech, hud }};
  }}

  if (t < 34.8) {{
    const u = seg(t, 3.0, 34.8);
    const sFloat = u * stages.length;
    const stageIndex = Math.min(stages.length - 1, Math.floor(sFloat));
    hud.timeline.visible = true;
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageIndex = stageIndex;
    hud.timeline.stageProgress = clamp(sFloat - stageIndex);
    hud.speedBadge = makeSlowMoBadge(t, evalSlowMoMs, 0.05, 3.0, 34.8);

    if (u < 0.5) {{
      const k = smooth(u * 2.0);
      mech.pistonX = lerp(2.6, -2.4, k);
      mech.lockTwistRad = lerp(0.0, 0.65, smooth(seg(u, 0.15, 0.45)));
      mech.energyGlow = Math.max(0, 1.0 - u * 4.0);
      hud.titleBox = {{
        line1: {json.dumps(t1_l1, ensure_ascii=False)},
        line2: {json.dumps(t1_l2, ensure_ascii=False)},
        progress: seg(t, 3.0, 3.8),
      }};
      hud.callouts.push({{ anchor: 'PISTON', label: {json.dumps(c_piston, ensure_ascii=False)}, ox: -24, oy: -26 }});
      hud.callouts.push({{ anchor: 'LOCK_RING', label: {json.dumps(c_lock, ensure_ascii=False)}, ox: 12, oy: 18 }});
    }} else {{
      const k = smooth((u - 0.5) * 2.0);
      mech.pistonX = lerp(-2.4, 2.6, k);
      mech.lockTwistRad = lerp(0.65, 0.0, smooth(seg(u, 0.75, 0.98)));
      hud.titleBox = {{
        line1: {json.dumps(t2_l1, ensure_ascii=False)},
        line2: {json.dumps(t2_l2, ensure_ascii=False)},
        progress: seg(t, 18.9, 19.7),
      }};
      hud.callouts.push({{ anchor: 'SPRING', label: {json.dumps(c_spring, ensure_ascii=False)}, ox: -20, oy: -26 }});
    }}
    return {{ camera, mech, hud }};
  }}

  const dt = t - 34.8;
  const phase = (dt * cps) % 1.0;
  mech.pistonX = t < 37.5 ? lerp(2.6, -2.4, Math.sin(phase * Math.PI)) : 2.6;
  mech.energyGlow = t < 37.5 && phase < 0.18 ? 0.9 : 0.0;
  hud.speedBadge = {{ mode: 'REAL', text: 'REAL SPEED' }};
  hud.roundsCounter = {{
    visible: true,
    label: 'CYCLES',
    count: Math.min(cps * 3, Math.floor(dt * cps)),
    empty: false,
  }};
  if (t >= 37.6) {{
    hud.titleBox = {{
      line1: {json.dumps(t3_l1, ensure_ascii=False)},
      line2: {json.dumps(t3_l2, ensure_ascii=False)},
      progress: seg(t, 37.6, 38.3),
    }};
  }}
  return {{ camera, mech, hud }};
}}
"""


def build_starter_audio_py(duration: float, cycle_ms: float) -> str:
    cps = max(1.0, round(1000.0 / max(1.0, cycle_ms), 2))
    return f"""\"\"\"
{duration:.1f}s 8-bit dark synthwave BGM + timeline-synced mechanical SFX synthesizer
\"\"\"
import argparse
from pathlib import Path
import sys
import numpy as np

WORKSPACE_ROOT = Path(__file__).resolve().parents[3]
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from _shared.audio.synth_core import (
    SR,
    add_stereo,
    master_limit_and_save_wav,
    render_dark_synthwave_backing,
    synth_gas_hiss,
    synth_metallic_click,
)

DURATION = {duration:.1f}


def generate_soundtrack(output_wav: str) -> None:
    rng = np.random.default_rng(20261220)
    mix = np.zeros((int(SR * DURATION), 2), dtype=np.float64)

    render_dark_synthwave_backing(mix, rng, duration=DURATION, bpm=90.0)

    # Starter synced mechanical SFX (update to match sequence timestamps after storyboard.md is finalized)
    add_stereo(mix, 3.10, synth_metallic_click(rng, 1500, 0.10), 0.45, 0.0)
    add_stereo(mix, 3.30, synth_gas_hiss(rng, 1.4), 0.40, 0.15)
    add_stereo(mix, 19.00, synth_metallic_click(rng, 1850, 0.10), 0.45, -0.1)

    interval = 1.0 / {cps}
    t = 34.80
    while t < 37.50:
        add_stereo(mix, t, synth_metallic_click(rng, 1700, 0.06), 0.36, 0.0)
        t += interval

    master_limit_and_save_wav(mix, output_wav)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate 8-bit soundtrack & mechanical SFX")
    parser.add_argument("--out", required=True, help="Output WAV path")
    args = parser.parse_args()
    generate_soundtrack(args.out)
"""


def build_wrapper_render_py() -> str:
    return """\"\"\"
Local project render/QA wrapper -> delegates to workspace shared tools/render_pipeline.py
\"\"\"
from pathlib import Path
import subprocess
import sys

PROJECT_DIR = Path(__file__).resolve().parent.parent
PIPELINE_CLI = PROJECT_DIR.parents[1] / "tools" / "render_pipeline.py"

if __name__ == "__main__":
    cmd = [sys.executable, str(PIPELINE_CLI), "--project", str(PROJECT_DIR), *sys.argv[1:]]
    raise SystemExit(subprocess.call(cmd))
"""


def build_wrapper_verify_mjs() -> str:
    return """/**
 * Local project headless verification wrapper -> delegates to workspace shared tools/verify_project.mjs
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(__dirname, '..');
const cliPath = path.resolve(projectDir, '../../tools/verify_project.mjs');

const res = spawnSync(process.execPath, [cliPath, '--project', projectDir, ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(res.status ?? 1);
"""


def build_starter_assertions_mjs() -> str:
    return """/**
 * Topic-specific custom extreme kinematic state assertion module
 * - Automatically invoked by tools/verify_project.mjs after baseline full-frame/anchor checks pass.
 */
import assert from 'node:assert/strict';

export function runCustomAssertions({ evaluateTimeline, subject, checkState }) {
  checkState('Initial forward state (t=3.05s)', 3.05, (mech) => {
    assert.ok(mech.pistonX > 2.0, `pistonX=${mech.pistonX.toFixed(2)} (expected > 2.0)`);
  });

  checkState('Max retraction and spring compression (t=18.8s)', 18.8, (mech) => {
    assert.ok(mech.pistonX < -2.0, `pistonX=${mech.pistonX.toFixed(2)} (expected < -2.0)`);
    assert.ok(subject.springAnchor.scale.x >= 0.22, 'Return spring over-compressed/penetrating');
  });
}
"""


def init_project(args: argparse.Namespace) -> Path:
    slug = validate_slug(args.slug)
    project_dir = PROJECTS_DIR / slug
    if project_dir.exists() and not args.force:
        raise FileExistsError(f"Project directory already exists (use --force to overwrite): {project_dir}")

    today = datetime.now().strftime("%Y-%m-%d")
    now_hm = datetime.now().strftime("%Y-%m-%d %H:%M")
    stages = [s.strip() for s in args.stages.split(",") if s.strip()]
    if len(stages) < 2 or len(stages) > 8:
        raise ValueError("stages must contain between 2 and 8 items.")

    camel = to_camel_case(slug)
    pascal = to_pascal_case(slug)
    model_file = f"{camel}Model.js"
    model_class = f"{pascal}Scene"
    episode_id = f"ep01-{slug}"
    export_name = f"{slug}.mp4"

    # 1) Create directory tree
    for sub in [
        "engine/src",
        "scripts",
        f"episodes/{episode_id}/assets/preview",
        f"episodes/{episode_id}/assets/qa",
        "exports",
    ]:
        (project_dir / sub).mkdir(parents=True, exist_ok=True)

    # 2) Write project.json
    manifest = {
        "slug": slug,
        "title": args.title,
        "mode": args.mode,
        "taxonomy": args.taxonomy,
        "created": today,
        "episode": episode_id,
        "exportFile": export_name,
        "hudLanguage": args.lang,
        "factsFile": "./facts.json",
        "ui": {
            "preset": args.ui_preset,
            "palette": {},
            "safeZone": {},
            "slots": {},
        },
        "video": {
            "nativeWidth": 270,
            "nativeHeight": 480,
            "outputWidth": 1080,
            "outputHeight": 1920,
            "fps": args.fps,
            "durationSec": float(args.duration),
        },
        "cycle": {
            "totalMs": float(args.cycle_ms),
            "unit": "MS",
            "totalLabel": f"OF {args.cycle_ms:g} MS",
            "stages": stages,
        },
        "previewTimes": [0.3, 4.0, 8.0, 12.0, 16.5, 20.5, 25.0, 29.5, 34.0, 38.0],
        "diagTimes": [3.5, 11.0, 18.8, 26.0, 35.5, 38.5],
        "kinematicContract": {
            "modelModule": f"./engine/src/{model_file}",
            "modelClass": model_class,
            "timelineModule": "./engine/src/timeline.js",
            "assertionsModule": "./scripts/assertions.mjs",
            "minAnchors": 4,
            "bounds": {
                "pistonX": [-3.0, 3.0],
            },
        },
    }
    (project_dir / "project.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 3) engine/package.json + link node_modules
    pkg_json = {
        "name": f"{slug}-engine",
        "version": "1.0.0",
        "type": "module",
        "dependencies": {"three": "^0.187.0"},
    }
    (project_dir / "engine" / "package.json").write_text(json.dumps(pkg_json, indent=2) + "\n", encoding="utf-8")
    nm_status = link_or_hint_three_deps(project_dir / "engine")

    # 4) Write starter engine/scripts
    (project_dir / "engine" / "index.html").write_text(
        build_starter_index_html(args.title, model_file, model_class), encoding="utf-8"
    )
    (project_dir / "engine" / "src" / model_file).write_text(build_starter_model_js(model_class), encoding="utf-8")
    (project_dir / "engine" / "src" / "timeline.js").write_text(
        build_starter_timeline_js(float(args.duration), args.fps, float(args.cycle_ms), stages, args.lang),
        encoding="utf-8",
    )
    (project_dir / "scripts" / "generate_audio.py").write_text(
        build_starter_audio_py(float(args.duration), float(args.cycle_ms)), encoding="utf-8"
    )
    (project_dir / "scripts" / "render_video.py").write_text(build_wrapper_render_py(), encoding="utf-8")
    (project_dir / "scripts" / "verify_engine.mjs").write_text(build_wrapper_verify_mjs(), encoding="utf-8")
    (project_dir / "scripts" / "assertions.mjs").write_text(build_starter_assertions_mjs(), encoding="utf-8")

    # 5) Populate docs & facts contract from _templates
    mode_label = (
        "Mode A — Reference Video Reverse-Engineering & Engineering Refinement"
        if args.mode == "reference"
        else "Mode B — Topic-Based Collaborative Scenario Planning"
    )
    for tmpl_name in ("research.md", "facts.json", "project.md", "storyboard.md", "history.md"):
        tmpl_path = TEMPLATES_DIR / tmpl_name
        content = tmpl_path.read_text(encoding="utf-8")
        replacements = {
            "<Project Title>": args.title,
            "<Video Title>": args.title,
            "<topic-slug>": slug,
            "<slug>": slug,
            "<video-slug>": slug,
            "ep01-<slug>": episode_id,
            "YYYY-MM-DD HH:mm": now_hm,
            "YYYY-MM-DD": today,
            "<Total duration, e.g. 40.0s>": f"{args.duration:.1f}s",
            "<total duration, e.g., 40.0s>": f"{args.duration:.1f}s",
            "<subject>Model.js": model_file,
        }
        for k, v in replacements.items():
            content = content.replace(k, v)
        if tmpl_name == "facts.json":
            content = content.replace('"taxonomy": "discrete-cycle"', f'"taxonomy": "{args.taxonomy}"')
        if tmpl_name == "project.md":
            content = content.replace("- **Status**: `Active` | `Completed` | `Archived`", f"- **Status**: `Active` ({mode_label})")
        (project_dir / tmpl_name).write_text(content, encoding="utf-8")

    print(f"[Created] New project: {project_dir}")
    print(f"  - Mode: {mode_label} | HUD Language: {args.lang} | Stages: {' · '.join(stages)}")
    print(f"  - Three.js deps: {nm_status}")

    # 6) Immediately run automated analysis when a reference video is provided
    if args.ref_video:
        ref_out = project_dir / "episodes" / episode_id / "assets" / "ref_analysis"
        analyzer = WORKSPACE_ROOT / "tools" / "analyze_reference.py"
        subprocess.run(
            [sys.executable, str(analyzer), "--video", str(Path(args.ref_video).resolve()), "--out", str(ref_out)],
            check=True,
        )

    return project_dir


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Scaffold a new 8-bit 3D cutaway engineering shorts project")
    parser.add_argument("--slug", required=True, help="Project folder slug in kebab-case (e.g. four-stroke-engine)")
    parser.add_argument("--title", required=True, help="Human-readable project title")
    parser.add_argument("--mode", choices=["topic", "reference"], default="topic", help="Entry workflow mode")
    parser.add_argument(
        "--taxonomy",
        choices=["discrete-cycle", "continuous-flow", "transient-event"],
        default="discrete-cycle",
        help="Machine taxonomy (controls HUD metaphor & research template)",
    )
    parser.add_argument("--lang", choices=["en", "ko"], default="en", help="HUD display language")
    parser.add_argument(
        "--ui-preset",
        choices=["classic-boxed", "minimal-kinetic", "blueprint-plate", "thermal-telemetry"],
        default="minimal-kinetic",
        help="Default declarative HUD preset written to project.json",
    )
    parser.add_argument("--duration", type=float, default=40.0, help="Video duration in seconds")
    parser.add_argument("--fps", type=int, default=30, help="Frames per second")
    parser.add_argument("--cycle-ms", type=float, default=83.0, help="Duration of 1 physical cycle in ms")
    parser.add_argument("--stages", default="STAGE 1,STAGE 2,STAGE 3,STAGE 4", help="Comma-separated cycle stages")
    parser.add_argument("--ref-video", default="", help="[Mode A] Optional reference video path to auto-analyze")
    parser.add_argument("--force", action="store_true", help="Allow overwriting an existing project folder")
    init_project(parser.parse_args())
