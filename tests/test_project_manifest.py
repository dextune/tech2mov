"""Offline metadata tests. Run: python3 -B -E -S tests/test_project_manifest.py -v"""
from __future__ import annotations

import copy
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS = Path(__file__).resolve().parents[1] / "tools"
sys.path.insert(0, str(TOOLS))
import project_manifest as pm


def run_cli(tools, *args, preexec_fn=None):
    return subprocess.run(
        [sys.executable, "-E", "-S", str(tools / "init_civil_project.py"), *args],
        cwd=tools.parent, stdin=subprocess.DEVNULL, capture_output=True, text=True,
        timeout=10, preexec_fn=preexec_fn,
    )


class MetadataTests(unittest.TestCase):
    def test_two_existing_civil_manifests(self):
        for slug in ("watch-escapement", "four-stroke-engine"):
            with self.subTest(slug=slug):
                result = run_cli(TOOLS, "validate", slug)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn(str(pm.manifest_path(slug)), result.stdout)

    def test_data_errors_name_field(self):
        base = pm.load_manifest(pm.manifest_path("watch-escapement"))
        for field, value in (
            ("slug", "fixture-clock-extra"), ("title", "  "), ("created", "2025-02-30"),
            ("mode", {}), ("hudLanguage", ""), ("episode", "../ep01-watch-escapement"),
            ("exportFile", "/tmp/watch.mp4"), ("exportFile", "C:\\clock.mp4"),
            ("video.nativeWidth", 4097), ("video.nativeHeight", 0),
            ("video.outputWidth", False), ("video.outputHeight", 480.5),
            ("video.fps", 121), ("video.fps", True), ("video.durationSec", 1e-9),
            ("video.durationSec", float("nan")), ("video.durationSec", 601),
            ("cycle.totalMs", -1), ("cycle.totalMs", float("inf")),
            ("cycle.totalMs", 10**500), ("cycle.stages", ["ONE"]),
            ("cycle.stages", ["ONE", " "]), ("cycle.totalLabel", None),
            ("cycle.unit", "s"), ("previewTimes", []), ("previewTimes", [40]),
            ("previewTimes", [0, 1, 1]), ("diagTimes", [2, 1]), ("diagTimes", [-1]),
            ("diagTimes", [float("nan")]), ("diagTimes", [False]),
            ("kinematicContract.modelModule", "./engine/src/../src/watchEscapementModel.js"),
            ("kinematicContract.modelClass", []), ("kinematicContract.timelineModule", "//clock.js"),
            ("kinematicContract.assertionsModule", "..\\scripts\\assertions.mjs"),
            ("kinematicContract.minAnchors", 0), ("kinematicContract.bounds", []),
            ("kinematicContract.bounds.palletAngleRad", [1, -1]),
            ("kinematicContract.bounds.palletAngleRad", [False, 2]),
            ("kinematicContract.bounds.palletAngleRad", [0, float("inf")]),
            ("video.root", "elsewhere"),
        ):
            with self.subTest(field=field, value=value):
                data = copy.deepcopy(base)
                parent = data
                *ancestors, key = field.split(".")
                for part in ancestors:
                    parent = parent[part]
                parent[key] = value
                with self.assertRaisesRegex(ValueError, re.escape(field)):
                    pm.validate_manifest(data)
        del base["video"]["fps"]
        with self.assertRaisesRegex(ValueError, r"video\.fps"):
            pm.validate_manifest(base)

    def test_load_rejects_noncanonical_paths_before_io(self):
        projects = pm.PROJECTS_DIR
        for path in (projects / "fixture-clock" / "metadata.json",
                     projects / "fixture-clock/../fixture-clock/project.json",
                     projects / "fixture-clock-extra/project.json"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                pm.load_manifest(path)


@unittest.skipUnless(hasattr(os, "O_NOFOLLOW"), "requires no-follow directory operations")
class CivilCliTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.workspace = Path(tmp.name) / "workspace"
        self.tools = self.workspace / "tools"
        self.tools.mkdir(parents=True)
        for name in ("project_manifest.py", "init_civil_project.py"):
            shutil.copyfile(TOOLS / name, self.tools / name)
        self.projects = self.workspace / "projects"
        self.projects.mkdir()
        self.fixture = self.projects / "fixture-clock"
        self.manifest = self.fixture / "project.json"

    def cli(self, *args, ok=True, preexec_fn=None):
        result = run_cli(self.tools, *args, preexec_fn=preexec_fn)
        self.assertFalse((self.tools / "__pycache__").exists())
        self.assertEqual(result.returncode, 0 if ok else 2, result.stderr)
        return result

    def test_default_scaffold_and_validate(self):
        self.cli("scaffold", "fixture-clock")
        before = self.manifest.read_bytes()
        data = pm.validate_manifest(json.loads(before))
        self.assertEqual(data["video"]["fps"], 30)
        self.assertEqual(data["video"]["durationSec"], 40)
        for leaf in ("engine/src", "scripts", "episodes/ep01-fixture-clock/assets/preview",
                     "episodes/ep01-fixture-clock/assets/qa", "exports"):
            self.assertTrue((self.fixture / leaf).is_dir())
        self.assertEqual([p for p in self.fixture.rglob("*") if not p.is_dir() or p.is_symlink()],
                         [self.manifest])
        self.cli("validate", "fixture-clock")
        self.assertEqual(self.manifest.read_bytes(), before)

    def test_short_duration_no_dependency_discovery(self):
        # This workspace has no legacy initializer, templates or dependencies.
        self.cli("scaffold", "fixture-clock", "--duration", "0.05", "--title", "Fixture clock",
                 "--stages", "TICK, TOCK", "--cycle-ms", "125", "--lang", "ko")
        self.cli("validate", "fixture-clock")
        data = json.loads(self.manifest.read_bytes())
        self.assertEqual(data["previewTimes"], [0])
        self.assertEqual(data["diagTimes"], [0])
        self.assertEqual(data["cycle"]["stages"], ["TICK", "TOCK"])
        self.assertEqual(data["cycle"]["totalMs"], 125)
        self.assertEqual(data["hudLanguage"], "ko")

    def test_bad_input_leaves_no_output(self):
        for opts, field in ((["--fps", "0"], "video.fps"), (["--duration", "nan"], "video.durationSec"),
                            (["--duration", "inf"], "video.durationSec"), (["--cycle-ms", "0"], "cycle.totalMs"),
                            (["--stages", "TICK,,TOCK"], "cycle.stages"), (["--title", ""], "title")):
            with self.subTest(opts=opts):
                result = self.cli("scaffold", "fixture-clock", *opts, ok=False)
                self.assertIn(field, result.stderr)
        for bad in ("fixture-clock-extra", "../fixture-clock", str(self.fixture), "FIXTURE-CLOCK"):
            for command in ("scaffold", "validate"):
                with self.subTest(command=command, slug=bad):
                    self.cli(command, bad, ok=False)
        for opts in (("--force",), ("--projects-dir", str(self.workspace)), ("--ref-video", "example")):
            self.cli("scaffold", "fixture-clock", *opts, ok=False)
        self.assertEqual(list(self.projects.iterdir()), [])

    def test_loader_rejects_corruption_mismatch_and_oversize(self):
        self.cli("scaffold", "fixture-clock")
        other = pm.load_manifest(pm.manifest_path("watch-escapement"))
        wrong_slug = json.dumps(other).encode()
        invalid = json.loads(self.manifest.read_bytes())
        invalid["video"]["fps"] = False
        entries = set(self.fixture.rglob("*"))
        for raw, field in ((wrong_slug, "slug"), (json.dumps(invalid).encode(), "video.fps"),
                           (b'{"slug":1,"slug":2}', "duplicate"), (b"{", "project.json"),
                           (b"\xff", "project.json"), (b" " * (pm.MAX_MANIFEST_BYTES + 1), "size limit")):
            self.manifest.write_bytes(raw)
            self.assertIn(field, self.cli("validate", "fixture-clock", ok=False).stderr)
            self.assertEqual(self.manifest.read_bytes(), raw)
            self.assertEqual(set(self.fixture.rglob("*")), entries)

    def test_existing_and_symlink_targets_not_mutated(self):
        self.fixture.mkdir()
        self.cli("scaffold", "fixture-clock", ok=False)  # even an empty directory
        guard = self.workspace / "marker"
        guard.write_text("unchanged", encoding="utf-8")
        self.manifest.symlink_to(guard)
        self.cli("scaffold", "fixture-clock", ok=False)
        self.cli("validate", "fixture-clock", ok=False)
        self.assertTrue(self.manifest.is_symlink())
        self.assertEqual(guard.read_text(encoding="utf-8"), "unchanged")
        self.manifest.unlink()
        self.fixture.rmdir()
        self.fixture.symlink_to(self.workspace, target_is_directory=True)
        self.cli("scaffold", "fixture-clock", ok=False)
        self.cli("validate", "fixture-clock", ok=False)
        self.assertFalse((self.workspace / "engine").exists())
        self.fixture.unlink()
        self.fixture.symlink_to(self.workspace / "missing")
        self.cli("scaffold", "fixture-clock", ok=False)
        self.assertTrue(self.fixture.is_symlink())
        self.assertFalse((self.workspace / "missing").exists())

    def test_validate_refuses_links_even_to_valid_metadata(self):
        self.cli("scaffold", "fixture-clock")
        target = self.workspace / "fixture-content"
        self.fixture.rename(target)
        self.fixture.symlink_to(target, target_is_directory=True)
        self.cli("validate", "fixture-clock", ok=False)
        self.fixture.unlink()
        self.fixture.mkdir()
        self.manifest.symlink_to(target / "project.json")
        self.cli("validate", "fixture-clock", ok=False)
        self.manifest.unlink()
        os.link(target / "project.json", self.manifest)
        self.cli("validate", "fixture-clock", ok=False)

    def test_refuses_linked_projects_root(self):
        self.projects.rmdir()
        guard = self.workspace / "empty"
        guard.mkdir()
        self.projects.symlink_to(guard, target_is_directory=True)
        self.cli("scaffold", "fixture-clock", ok=False)
        self.cli("validate", "fixture-clock", ok=False)
        self.assertEqual(list(guard.iterdir()), [])

    def test_existing_manifest_not_replaced(self):
        self.cli("scaffold", "fixture-clock")
        before = self.manifest.read_bytes()
        self.cli("scaffold", "fixture-clock", "--title", "Changed", ok=False)
        self.assertEqual(self.manifest.read_bytes(), before)

    def test_write_failure_rolls_back_new_tree(self):
        import resource
        import signal

        def cap_file_size():
            signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
            resource.setrlimit(resource.RLIMIT_FSIZE, (256, 256))

        self.cli("scaffold", "fixture-clock", ok=False, preexec_fn=cap_file_size)
        self.assertEqual(list(self.projects.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
