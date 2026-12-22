"""Opt-in, metadata-only civil scaffold. Example (from this checkout):

    python3 tools/init_civil_project.py validate watch-escapement
    python3 tools/init_civil_project.py scaffold fixture-clock --duration 2
    python3 tools/init_civil_project.py validate fixture-clock
    python3 -B -E -S tests/test_project_manifest.py -v

Scaffold requires an existing real projects/ directory and an absent slug.
Does not generate models, copy templates, discover dependencies or run tools.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from contextlib import ExitStack
from pathlib import Path

if __name__ == "__main__":
    sys.dont_write_bytecode = True  # validation and rejected CLI calls must not write a cache
if __package__:
    from . import project_manifest as manifests
else:
    import project_manifest as manifests


def _scaffold(args: argparse.Namespace) -> Path:
    path = manifests.manifest_path(args.slug)
    data = manifests.starter_manifest(
        args.slug, title=args.slug.replace("-", " ").title() if args.title is None else args.title,
        language=args.lang, fps=args.fps, duration=args.duration, cycle_ms=args.cycle_ms,
        stages=[s.strip() for s in args.stages.split(",")],
    )
    payload = json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2) + "\n"

    # Reserve a NEW directory exclusively. Pin parents rather than checking a
    # pathname and then reopening it. Roll back only entries we created.
    with manifests.open_directory(path.parent.parent) as root, ExitStack() as dirs, ExitStack() as undo:
        os.mkdir(args.slug, mode=0o700, dir_fd=root)
        undo.callback(os.rmdir, args.slug, dir_fd=root)
        project = dirs.enter_context(manifests.open_directory(args.slug, parent=root))
        opened = {Path(): project}
        assets = Path("episodes") / data["episode"] / "assets"
        for leaf in (Path("engine/src"), Path("scripts"), assets / "preview", assets / "qa", Path("exports")):
            parent = Path()
            for name in leaf.parts:
                child = parent / name
                if child not in opened:
                    fd = opened[parent]
                    os.mkdir(name, dir_fd=fd)
                    undo.callback(os.rmdir, name, dir_fd=fd)
                    opened[child] = dirs.enter_context(manifests.open_directory(name, parent=fd))
                parent = child
        fd = os.open("project.json", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644, dir_fd=project)
        undo.callback(os.unlink, "project.json", dir_fd=project)
        with os.fdopen(fd, "w", encoding="utf-8") as out:
            out.write(payload)
        undo.pop_all()
    return path


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Civil fixture metadata only (no models or dependency linking)")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("validate", help="validate project.json without reading project assets")
    check.add_argument("slug", choices=manifests.CIVIL_SLUGS)
    new = commands.add_parser("scaffold", help="create new project.json and empty standard directories")
    new.add_argument("slug", choices=manifests.CIVIL_SLUGS)
    new.add_argument("--title")
    new.add_argument("--lang", choices=("en", "ko"), default="en")
    new.add_argument("--fps", type=int, default=30)
    new.add_argument("--duration", type=float, default=40.0)
    new.add_argument("--cycle-ms", type=float, default=83.0)
    new.add_argument("--stages", default="STAGE 1,STAGE 2,STAGE 3,STAGE 4")
    args = parser.parse_args(argv)
    try:
        if args.command == "validate":
            path = manifests.manifest_path(args.slug)
            manifests.load_manifest(path)
            print(f"Valid: {path}")
        else:
            print(f"Created: {_scaffold(args)}")
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
