"""Canonical project.json metadata for the opt-in civil fixtures (stdlib only).

Validation is data-only: module paths are checked as strings, never imported or
probed. Loading additionally binds the file and its slug to this checkout.
Civil limits: at most 4096 per image dimension, 120 fps, 600 s of video,
600,000 ms per cycle, and 128 ordered samples per time list.
"""
from __future__ import annotations

import json
import os
import re
import stat
import sys
from contextlib import contextmanager
from datetime import date
from pathlib import Path

CIVIL_SLUGS = ("watch-escapement", "four-stroke-engine", "fixture-clock")
PROJECTS_DIR = Path(__file__).resolve().parent.parent / "projects"
MAX_MANIFEST_BYTES = 64 * 1024


def manifest_path(slug: str) -> Path:
    if slug not in CIVIL_SLUGS:
        raise ValueError("slug: not an allowed civil fixture")
    return PROJECTS_DIR / slug / "project.json"


def _fields(obj, path, keys):
    if not isinstance(obj, dict):
        raise ValueError(f"{path}: expected an object")
    required = keys.split()
    for key in required:
        if key not in obj:
            raise ValueError(f"{path}.{key}: required")
    for key in obj:
        if key not in required:
            raise ValueError(f"{path}.{key}: unknown field")


def _text(value, path, limit):
    if not isinstance(value, str) or not value.strip() or len(value) > limit or not value.isprintable():
        raise ValueError(f"{path}: expected nonblank printable text (max {limit} characters)")


def _number(value, path, low, high, *, integer=False, positive=False):
    # Bounded comparisons also reject NaN and infinities without converting
    # untrusted, potentially very large integers to floats. bool is not a number.
    types = (int,) if integer else (int, float)
    if type(value) not in types or not low <= value <= high or (positive and value <= 0):
        kind = "integer" if integer else "finite number"
        interval = f"({low}, {high}]" if positive else f"[{low}, {high}]"
        raise ValueError(f"{path}: expected {kind} in {interval}")


def _exact(obj, key, expected, prefix=""):
    if obj[key] != expected:
        raise ValueError(f"{prefix}{key}: expected {expected!r}")


def _contract_paths(slug: str) -> dict:
    pascal = "".join(part.capitalize() for part in slug.split("-"))
    camel = pascal[0].lower() + pascal[1:]
    return {"modelModule": f"./engine/src/{camel}Model.js", "modelClass": f"{pascal}Scene",
            "timelineModule": "./engine/src/timeline.js", "assertionsModule": "./scripts/assertions.mjs"}


def starter_manifest(slug, *, title, language, fps, duration, cycle_ms, stages) -> dict:
    """Civil starter metadata only. Contract paths describe placeholders, not existing code."""
    if slug not in CIVIL_SLUGS:
        raise ValueError("slug: not an allowed civil fixture")
    _number(fps, "video.fps", 1, 120, integer=True)
    _number(duration, "video.durationSec", 0, 600, positive=True)
    last_frame = duration - 1 / fps
    return validate_manifest({
        "slug": slug, "title": title, "mode": "topic", "created": date.today().isoformat(),
        "episode": f"ep01-{slug}", "exportFile": f"{slug}.mp4", "hudLanguage": language,
        "video": {"nativeWidth": 270, "nativeHeight": 480, "outputWidth": 1080, "outputHeight": 1920,
                  "fps": fps, "durationSec": duration},
        "cycle": {"totalMs": cycle_ms, "unit": "MS", "totalLabel": f"OF {cycle_ms:g} MS", "stages": stages},
        "previewTimes": [t for t in (0, 1, 5, 10, 20, 30) if t <= last_frame] or [0],
        "diagTimes": [t for t in (0, 5, 20) if t <= last_frame] or [0],
        "kinematicContract": {**_contract_paths(slug), "minAnchors": 1, "bounds": {"phase": [0, 1]}},
    })


def validate_manifest(data: dict) -> dict:
    """Return data unchanged if valid; otherwise raise a field-specific ValueError."""
    _fields(data, "project", "slug title mode created episode exportFile hudLanguage video cycle "
            "previewTimes diagTimes kinematicContract")
    slug = data["slug"]
    if slug not in CIVIL_SLUGS:
        raise ValueError("slug: not an allowed civil fixture")
    _text(data["title"], "title", 200)
    if data["mode"] not in ("topic", "reference"):
        raise ValueError("mode: expected topic or reference")
    if data["hudLanguage"] not in ("en", "ko"):
        raise ValueError("hudLanguage: expected en or ko")
    try:
        created = date.fromisoformat(data["created"])
    except (TypeError, ValueError):
        raise ValueError("created: expected YYYY-MM-DD") from None
    _exact(data, "created", created.isoformat())
    _exact(data, "episode", f"ep01-{slug}")
    _exact(data, "exportFile", f"{slug}.mp4")

    video = data["video"]
    _fields(video, "video", "nativeWidth nativeHeight outputWidth outputHeight fps durationSec")
    for key in ("nativeWidth", "nativeHeight", "outputWidth", "outputHeight"):
        _number(video[key], f"video.{key}", 1, 4096, integer=True)
    _number(video["fps"], "video.fps", 1, 120, integer=True)
    duration = video["durationSec"]
    _number(duration, "video.durationSec", 0, 600, positive=True)
    if duration * video["fps"] < 1:
        raise ValueError("video.durationSec: must contain at least one frame")

    cycle = data["cycle"]
    _fields(cycle, "cycle", "totalMs unit totalLabel stages")
    _number(cycle["totalMs"], "cycle.totalMs", 0, 600_000, positive=True)
    _exact(cycle, "unit", "MS", "cycle.")
    _text(cycle["totalLabel"], "cycle.totalLabel", 80)
    stages = cycle["stages"]
    if not isinstance(stages, list) or not 2 <= len(stages) <= 8:
        raise ValueError("cycle.stages: expected 2 to 8 labels")
    for i, label in enumerate(stages):
        _text(label, f"cycle.stages[{i}]", 64)

    for key in ("previewTimes", "diagTimes"):
        times = data[key]
        if not isinstance(times, list) or not 1 <= len(times) <= 128:
            raise ValueError(f"{key}: expected 1 to 128 sample times")
        previous = -1
        for i, t in enumerate(times):
            _number(t, f"{key}[{i}]", 0, duration)
            if t <= previous or t == duration:
                raise ValueError(f"{key}[{i}]: samples must increase and precede video.durationSec")
            previous = t

    contract = data["kinematicContract"]
    prefix = "kinematicContract."
    _fields(contract, "kinematicContract", "modelModule modelClass timelineModule assertionsModule minAnchors bounds")
    for key, expected in _contract_paths(slug).items():
        _exact(contract, key, expected, prefix)
    _number(contract["minAnchors"], prefix + "minAnchors", 1, 256, integer=True)
    bounds = contract["bounds"]
    if not isinstance(bounds, dict) or not 1 <= len(bounds) <= 64:
        raise ValueError(prefix + "bounds: expected 1 to 64 named ranges")
    for key, pair in bounds.items():
        if not isinstance(key, str) or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]{0,63}", key):
            raise ValueError(prefix + "bounds: invalid range name")
        field = prefix + "bounds." + key
        if not isinstance(pair, list) or len(pair) != 2:
            raise ValueError(f"{field}: expected [min, max]")
        for i, endpoint in enumerate(pair):
            _number(endpoint, f"{field}[{i}]", -sys.float_info.max, sys.float_info.max)
        if pair[0] > pair[1]:
            raise ValueError(f"{field}: min exceeds max")
    return data


@contextmanager
def open_directory(path, *, parent=None):
    """Pin a real directory, not a link, for operations relative to its fd."""
    if not hasattr(os, "O_NOFOLLOW") or not hasattr(os, "O_DIRECTORY"):
        raise ValueError("civil fixture I/O requires POSIX no-follow directory support")
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
    try:
        yield fd
    finally:
        os.close(fd)


def _unique_keys(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError(f"{key}: duplicate field")
        obj[key] = value
    return obj


def load_manifest(path: str | Path) -> dict:
    """Load only projects/<allowed-slug>/project.json in this workspace."""
    path = Path(path).absolute()  # lexical check; never resolve an input symlink
    slug = path.parent.name
    if path != manifest_path(slug):
        raise ValueError("path: expected this workspace's projects/<slug>/project.json")
    with open_directory(PROJECTS_DIR) as projects, open_directory(slug, parent=projects) as project:
        fd = os.open("project.json", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=project)
        try:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise ValueError("project.json: expected a regular file with a single link")
            with os.fdopen(fd, "rb", closefd=False) as source:
                raw = source.read(MAX_MANIFEST_BYTES + 1)
        finally:
            os.close(fd)
    if len(raw) > MAX_MANIFEST_BYTES:
        raise ValueError("project.json: exceeds size limit")
    try:
        data = json.loads(raw.decode("utf-8"), object_pairs_hook=_unique_keys)
    except (ValueError, RecursionError) as exc:
        raise ValueError(f"project.json: {exc}") from exc
    data = validate_manifest(data)
    _exact(data, "slug", slug)
    return data
