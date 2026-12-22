"""
Shared Workspace Paths, Local HTTP Server & Binary Auto-Discovery Helpers (scripts/lib/runtime_env.py)
- Eliminates duplicated Playwright/FFmpeg/HTTP setup across render_pipeline.py,
  preview_ui_presets.py, and analyze_reference.py.
- Automatically discovers local FFmpeg/FFprobe and Playwright Chromium binaries when
  not on default PATH, while respecting explicit env-var overrides.
"""
from __future__ import annotations

import functools
import http.server
import os
import shutil
import socketserver
import threading
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parents[2]
CORE_DIR = WORKSPACE_ROOT / "core"
TEMPLATES_DIR = WORKSPACE_ROOT / "templates"
SCRIPTS_DIR = WORKSPACE_ROOT / "scripts"
PROJECTS_DIR = WORKSPACE_ROOT / "projects"
EXAMPLES_DIR = WORKSPACE_ROOT / "examples"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_workspace_server(root_dir: Path = WORKSPACE_ROOT):
    handler = functools.partial(QuietHandler, directory=str(root_dir))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def build_engine_url(port: int, project_dir: Path) -> str:
    rel_html = (project_dir / "engine" / "index.html").resolve().relative_to(WORKSPACE_ROOT.resolve())
    return f"http://127.0.0.1:{port}/{rel_html.as_posix()}"


def _find_media_tool(name: str, env_key: str) -> str:
    env_val = os.environ.get(env_key, "").strip()
    if env_val and Path(env_val).is_file():
        return env_val

    on_path = shutil.which(name)
    if on_path:
        return on_path

    # Auto-discover common local tool caches (e.g. ~/.hermes/tools/ffmpeg-*/bin/<name>)
    home = Path.home()
    candidates = sorted(
        list(home.glob(f".hermes/tools/ffmpeg-*/bin/{name}"))
        + list(home.glob(f".local/bin/{name}")),
        reverse=True,
    )
    for cand in candidates:
        if cand.is_file() and os.access(cand, os.X_OK):
            return str(cand)

    return name


def find_ffmpeg_bin() -> str:
    return _find_media_tool("ffmpeg", "FFMPEG_BIN")


def find_ffprobe_bin() -> str:
    return _find_media_tool("ffprobe", "FFPROBE_BIN")


def find_playwright_chromium() -> str | None:
    env_val = os.environ.get("PLAYWRIGHT_EXECUTABLE_PATH", "").strip()
    if env_val and Path(env_val).is_file():
        return env_val

    cache = Path.home() / ".cache" / "ms-playwright"
    if not cache.is_dir():
        return None

    # Prefer newest installed headless shell, falling back to full chromium binary
    patterns = [
        "chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell",
        "chromium-*/chrome-*/chrome",
    ]
    for pat in patterns:
        matches = sorted(cache.glob(pat), reverse=True)
        for m in matches:
            if m.is_file() and os.access(m, os.X_OK):
                return str(m)
    return None


def launch_chromium(playwright_instance):
    launch_kwargs = {
        "headless": True,
        "args": ["--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist"],
    }
    exe = find_playwright_chromium()
    if exe:
        launch_kwargs["executable_path"] = exe
    return playwright_instance.chromium.launch(**launch_kwargs)
