"""
Python Pipeline & Audio Core Regression Tests (tests/test_pipeline.py)
Covers:
  - scripts/lib/runtime_env.py: workspace root resolution, FFmpeg/FFprobe/Chromium auto-discovery
  - scripts/init_project.py: continuous-flow + NS unit scaffolding into an isolated temp directory
  - core/audio/synth_core.py: backing track generation & WAV mastering invariants (44100Hz 2ch, no clipping, RMS)
"""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path
import numpy as np

sys.dont_write_bytecode = True
WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from core.audio.synth_core import (
    SR,
    master_limit_and_save_wav,
    render_dark_synthwave_backing,
)
from scripts.lib.runtime_env import (
    CORE_DIR,
    SCRIPTS_DIR,
    TEMPLATES_DIR,
    find_ffmpeg_bin,
    find_ffprobe_bin,
    find_playwright_chromium,
)
from scripts.render_pipeline import append_url_query, parse_segments_arg, parse_size_arg


class TestRenderHelpers(unittest.TestCase):
    def test_parse_size_and_segments_and_preset_query(self) -> None:
        self.assertEqual(parse_size_arg("720x1280"), (720, 1280))
        self.assertEqual(parse_size_arg("1080X1920"), (1080, 1920))
        with self.assertRaises(ValueError):
            parse_size_arg("721x1280")  # odd width invalid for yuv420p
        with self.assertRaises(ValueError):
            parse_size_arg("invalid")

        self.assertEqual(parse_segments_arg("1.2-3.2, 10.0-12.5"), [(1.2, 3.2), (10.0, 12.5)])
        self.assertEqual(
            append_url_query("http://127.0.0.1:8080/index.html", "blueprint-plate"),
            "http://127.0.0.1:8080/index.html?preset=blueprint-plate",
        )
        self.assertEqual(
            append_url_query("http://127.0.0.1:8080/index.html", ""),
            "http://127.0.0.1:8080/index.html",
        )


class TestRuntimeEnv(unittest.TestCase):
    def test_workspace_dirs_exist_without_leading_underscore(self) -> None:
        for d in (CORE_DIR, SCRIPTS_DIR, TEMPLATES_DIR):
            self.assertTrue(d.is_dir(), f"Expected directory to exist: {d}")
            self.assertFalse(d.name.startswith("_"), f"Directory must not start with underscore: {d.name}")

    def test_binary_auto_discovery(self) -> None:
        ffmpeg = find_ffmpeg_bin()
        ffprobe = find_ffprobe_bin()
        self.assertTrue(bool(ffmpeg))
        self.assertTrue(bool(ffprobe))
        # Ensure discovered binaries are actually runnable
        res = subprocess.run([ffprobe, "-version"], capture_output=True, text=True, check=True)
        self.assertIn("ffprobe", res.stdout.lower())
        chromium = find_playwright_chromium()
        if chromium is not None:
            self.assertTrue(Path(chromium).is_file())


class TestInitProjectScaffolding(unittest.TestCase):
    def test_continuous_flow_ns_scaffold(self) -> None:
        with tempfile.TemporaryDirectory(prefix="tech2mov-init-") as tmp:
            out_dir = Path(tmp) / "nano-flow"
            cmd = [
                sys.executable,
                "-B",
                str(SCRIPTS_DIR / "init_project.py"),
                "--slug",
                "nano-flow",
                "--title",
                "How Nano Flow Works",
                "--mode",
                "topic",
                "--taxonomy",
                "continuous-flow",
                "--ui-preset",
                "blueprint-plate",
                "--unit",
                "NS",
                "--cycle-ms",
                "1.25",
                "--stages",
                "S1,S2,S3,S4",
                "--out-dir",
                str(out_dir),
            ]
            subprocess.run(cmd, check=True, capture_output=True, text=True)

            manifest = json.loads((out_dir / "project.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["taxonomy"], "continuous-flow")
            self.assertEqual(manifest["cycle"]["unit"], "NS")
            self.assertEqual(manifest["cycle"]["totalLabel"], "OF 1.25 NS")
            self.assertIn("flowPhase", manifest["kinematicContract"]["bounds"])
            self.assertNotIn("pistonX", manifest["kinematicContract"]["bounds"])

            timeline_js = (out_dir / "engine" / "src" / "timeline.js").read_text(encoding="utf-8")
            self.assertIn("unit: TIMELINE_META.unit", timeline_js)
            self.assertIn("STROBE", timeline_js)
            self.assertNotIn("_shared", timeline_js)

            # Verify generated JS files pass node --check
            for js_file in (
                out_dir / "engine" / "src" / "nanoFlowModel.js",
                out_dir / "engine" / "src" / "timeline.js",
                out_dir / "scripts" / "assertions.mjs",
                out_dir / "scripts" / "verify_engine.mjs",
            ):
                subprocess.run(["node", "--check", str(js_file)], check=True)


class TestAudioCore(unittest.TestCase):
    def test_dark_synthwave_mastering_invariants(self) -> None:
        with tempfile.TemporaryDirectory(prefix="tech2mov-audio-") as tmp:
            wav_path = Path(tmp) / "test.wav"
            rng = np.random.default_rng(42)
            dur = 4.0
            mix = np.zeros((int(SR * dur), 2), dtype=np.float64)
            render_dark_synthwave_backing(mix, rng, duration=dur, bpm=90.0)
            metrics = master_limit_and_save_wav(mix, str(wav_path))

            self.assertTrue(wav_path.is_file())
            self.assertAlmostEqual(metrics["duration"], dur, places=2)
            self.assertLess(metrics["peak"], 0.999)
            self.assertGreater(metrics["rms"], 0.10)

            with wave.open(str(wav_path), "rb") as wf:
                self.assertEqual(wf.getnchannels(), 2)
                self.assertEqual(wf.getframerate(), 44100)
                self.assertEqual(wf.getsampwidth(), 2)


if __name__ == "__main__":
    unittest.main()
