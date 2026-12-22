"""
Project-local render/QA execution wrapper -> delegates to workspace shared tools/render_pipeline.py
"""
from pathlib import Path
import subprocess
import sys

PROJECT_DIR = Path(__file__).resolve().parent.parent
PIPELINE_CLI = PROJECT_DIR.parents[1] / "tools" / "render_pipeline.py"

if __name__ == "__main__":
    cmd = [sys.executable, str(PIPELINE_CLI), "--project", str(PROJECT_DIR), *sys.argv[1:]]
    raise SystemExit(subprocess.call(cmd))
