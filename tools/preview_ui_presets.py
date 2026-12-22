"""
4-Way Visual UI Preset Comparison Sheet Generator (tools/preview_ui_presets.py)
- Renders the same timestamp across all 4 built-in HUD presets in _shared/engine/hudTheme.js:
  classic-boxed | minimal-kinetic | blueprint-plate | thermal-telemetry
- Outputs a single horizontal contact sheet PNG so you can compare UI layout & design in seconds.

Example usage:
  python3 tools/preview_ui_presets.py --project examples/turbocharger --time 19.5
  python3 tools/preview_ui_presets.py --project examples/turbocharger --time 33.2 --debug-ui
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from tools.render_pipeline import build_contact_sheet, build_engine_url, start_workspace_server

PRESETS = ["classic-boxed", "minimal-kinetic", "blueprint-plate", "thermal-telemetry"]


def main() -> None:
    parser = argparse.ArgumentParser(description="Capture a 4-way visual comparison sheet of all built-in HUD presets")
    parser.add_argument("--project", required=True, help="Project directory (e.g. examples/turbocharger)")
    parser.add_argument("--time", type=float, default=19.5, help="Timestamp in seconds to render")
    parser.add_argument("--debug-ui", action="store_true", help="Overlay safe-zone & coordinate ruler (?debugUi=1)")
    parser.add_argument("--out", default="", help="Optional output PNG path")
    args = parser.parse_args()

    project_dir = Path(args.project).resolve()
    manifest = json.loads((project_dir / "project.json").read_text(encoding="utf-8"))
    native_w = int(manifest.get("video", {}).get("nativeWidth", 270))
    native_h = int(manifest.get("video", {}).get("nativeHeight", 480))
    episode = manifest.get("episode", f"ep01-{manifest['slug']}")

    out_path = (
        Path(args.out).resolve()
        if args.out
        else project_dir / "episodes" / episode / "assets" / "preview" / "ui_presets_sheet.png"
    )
    tmp_dir = out_path.parent / "_ui_presets_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)

    httpd, port = start_workspace_server()
    base_url = build_engine_url(port, project_dir)
    saved: list[Path] = []

    try:
        with sync_playwright() as p:
            launch_kwargs = {
                "headless": True,
                "args": ["--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist"],
            }
            if os.environ.get("PLAYWRIGHT_EXECUTABLE_PATH"):
                launch_kwargs["executable_path"] = os.environ["PLAYWRIGHT_EXECUTABLE_PATH"]
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(viewport={"width": native_w, "height": native_h})

            for idx, preset in enumerate(PRESETS):
                q = f"?preset={preset}" + ("&debugUi=1" if args.debug_ui else "")
                page.goto(base_url + q, wait_until="networkidle")
                page.wait_for_function("() => window.__ENGINE_READY === true", timeout=15000)

                label = f"{preset} (t={args.time:.2f}s)"
                data_url = page.evaluate(
                    """([secVal, lbl, w, h, hh]) => {
                        window.renderAtTime(secVal);
                        const gl = document.getElementById('glCanvas');
                        const hud = document.getElementById('hudCanvas');
                        const out = document.createElement('canvas');
                        out.width = w;
                        out.height = h + hh;
                        const ctx = out.getContext('2d');
                        ctx.imageSmoothingEnabled = false;
                        ctx.fillStyle = '#090e1a';
                        ctx.fillRect(0, 0, w, hh);
                        ctx.fillStyle = '#d6e4f7';
                        ctx.font = 'bold 11px monospace';
                        ctx.fillText(lbl, 6, 13);
                        ctx.drawImage(gl, 0, hh);
                        ctx.drawImage(hud, 0, hh);
                        return out.toDataURL('image/png');
                    }""",
                    [args.time, label, native_w, native_h, 18],
                )
                png = base64.b64decode(data_url.split(",", 1)[1])
                fp = tmp_dir / f"preset_{idx:02d}_{preset}.png"
                fp.write_bytes(png)
                saved.append(fp)

            browser.close()
    finally:
        httpd.shutdown()

    build_contact_sheet(saved, out_path, cols=4, tile_w=native_w, tile_h=native_h + 18)
    for fp in saved:
        fp.unlink(missing_ok=True)
    try:
        tmp_dir.rmdir()
    except OSError:
        pass
    print(f"[UI Presets] Saved 4-way comparison sheet -> {out_path}")


if __name__ == "__main__":
    main()
