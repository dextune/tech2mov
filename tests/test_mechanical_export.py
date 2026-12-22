"""Delivery checks against synthetic manifests and ffprobe output; no codecs needed."""

import io
import json
import subprocess
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

from tools import inspect_mechanical_export as inspector


PROJECT = "watch-escapement"


def probe_metadata():
    return {
        "format": {"format_name": "mov,mp4,m4a,3gp,3g2,mj2", "duration": "40.033333"},
        "streams": [
            {"codec_type": "audio", "codec_name": "aac", "sample_rate": "44100", "channels": 2,
             "channel_layout": "stereo", "duration": "40.023220", "nb_frames": "1725",
             "nb_read_packets": "1725"},
            {"codec_type": "video", "codec_name": "h264", "pix_fmt": "yuv420p", "width": 1080,
             "height": 1920, "avg_frame_rate": "30000/1000", "duration": "40.033333",
             "nb_frames": "1201", "nb_read_packets": "1201"},
        ],
    }


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.directory = self.root / "projects" / PROJECT
        self.export = self.directory / "exports" / "final.mp4"
        self.export.parent.mkdir(parents=True)
        self.export.write_bytes(b"not a real MP4; probe is mocked")
        self.manifest = {"slug": PROJECT, "exportFile": self.export.name,
                         "video": {"fps": 30, "durationSec": 40.0, "outputWidth": 1080,
                                   "outputHeight": 1920}}
        self.save_manifest()
        self.start_patch(patch.object(inspector, "ROOT", self.root))
        self.run_probe = self.start_patch(patch.object(inspector.subprocess, "run"))
        self.set_metadata(probe_metadata())

    def start_patch(self, patcher):
        self.addCleanup(patcher.stop)
        return patcher.start()

    def save_manifest(self):
        (self.directory / "project.json").write_text(json.dumps(self.manifest), encoding="utf-8")

    def set_metadata(self, data):
        self.run_probe.return_value = subprocess.CompletedProcess([], 0, json.dumps(data).encode(), b"")

    def cli(self, *args):
        stdout, stderr = io.StringIO(), io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            code = inspector.main([*args, "--json"])
        self.assertEqual(stderr.getvalue(), "")
        report = json.loads(stdout.getvalue())
        self.assertEqual(report["ok"], code == 0)
        return report

    def assert_failure(self, *args):
        report = self.cli(*args)
        self.assertFalse(report["ok"])
        self.assertTrue(report["error"])
        return report["error"]

    def test_valid_delivery_and_probe_invocation(self):
        report = self.cli(PROJECT)
        self.assertTrue(report["ok"], report)
        self.assertEqual(report["export"], "exports/final.mp4")
        self.assertEqual(report["audio"]["codec_name"], "aac")
        self.run_probe.assert_called_once()
        (command,), options = self.run_probe.call_args
        self.assertEqual(command[0], "ffprobe")
        self.assertEqual(command[-1], str(self.export))
        self.assertIn("-count_packets", command)
        self.assertFalse(options.get("shell", False))
        self.assertGreater(options["timeout"], 0)
        self.assertNotIn("FFREPORT", options["env"])
        self.assertEqual(report, self.cli(PROJECT))

    def test_expectations_follow_manifest(self):
        self.manifest["video"].update(fps=24, durationSec=5, outputWidth=640, outputHeight=480)
        self.save_manifest()
        self.assert_failure(PROJECT)
        data = probe_metadata()
        data["format"]["duration"] = "5.000000"
        data["streams"][0].update(duration="5.000000", nb_frames="217", nb_read_packets="217")
        data["streams"][1].update(duration="5.000000", nb_frames="120", nb_read_packets="120",
                                  avg_frame_rate="24/1", width=640, height=480)
        self.set_metadata(data)
        self.assertTrue(self.cli(PROJECT)["ok"])

    def test_stream_mismatches(self):
        cases = [
            (1, "codec_name", "hevc"), (1, "pix_fmt", "yuv444p"),
            (1, "width", 1920), (1, "height", 1080), (1, "avg_frame_rate", "30000/1001"),
            (1, "avg_frame_rate", "0/0"), (1, "avg_frame_rate", None),
            (1, "duration", "39.965"), (1, "nb_read_packets", "800"), (1, "nb_read_packets", ""),
            (0, "codec_name", "mp3"), (0, "sample_rate", "48000"), (0, "channels", 1),
            (0, "channel_layout", "downmix"), (0, "nb_read_packets", "1"),
            (0, "duration", "39.0"), (0, "duration", "40.1"), (0, "duration", "NaN"),
        ]
        for index, key, value in cases:
            with self.subTest(index=index, key=key, value=value):
                data = probe_metadata()
                data["streams"][index][key] = value
                self.set_metadata(data)
                self.assert_failure(PROJECT)

    def test_wrong_number_or_kind_of_streams(self):
        audio, video = probe_metadata()["streams"]
        for streams in ([], [video], [audio], [video, video], [audio, audio, video], [None], {}):
            with self.subTest(streams=streams):
                self.set_metadata({**probe_metadata(), "streams": streams})
                self.assert_failure(PROJECT)

    def test_video_count_must_support_duration(self):
        data = probe_metadata()
        data["streams"][1].update(nb_frames="500", nb_read_packets="500")
        self.set_metadata(data)
        self.assertIn("frame count", self.assert_failure(PROJECT))

    def test_format_and_duration_boundaries(self):
        data = probe_metadata()
        for key, value in (("format_name", "matroska,webm"), ("format_name", None), ("duration", "40.035"),
                           ("duration", "N/A"), ("duration", False), ("duration", None)):
            with self.subTest(key=key, value=value):
                self.set_metadata({**data, "format": {**data["format"], key: value}})
                self.assert_failure(PROJECT)
        data["format"]["duration"] = "40.034"
        data["streams"][0]["duration"] = "40.056"
        self.set_metadata(data)
        self.assertTrue(self.cli(PROJECT)["ok"])

    def test_unsafe_names_and_invalid_manifests(self):
        for name in (None, "/other.mp4", "../other.mp4", "sub/file.mp4", r"..\other.mp4",
                     "C:other.mp4", "sound.wav", "file.mp4\x00"):
            with self.subTest(name=name):
                self.manifest["exportFile"] = name
                self.save_manifest()
                self.assert_failure(PROJECT)
        self.manifest["exportFile"] = self.export.name
        for key, value in (("durationSec", 0), ("outputWidth", "1080"), ("outputHeight", True),
                           ("fps", -1), ("fps", None), ("fps", float("nan"))):
            with self.subTest(key=key, value=value), patch.dict(self.manifest["video"], {key: value}):
                self.save_manifest()
                self.assert_failure(PROJECT)
        self.manifest["slug"] = "incorrect"
        self.save_manifest()
        self.assert_failure(PROJECT)
        (self.directory / "project.json").write_bytes(b"{")
        self.assert_failure(PROJECT)
        self.run_probe.assert_not_called()

    def test_linked_inputs_rejected(self):
        for path in (self.export, self.export.parent, self.directory / "project.json", self.directory):
            with self.subTest(path=path.name):
                target = self.root / "elsewhere"
                path.rename(target)
                try:
                    path.symlink_to(target, target_is_directory=target.is_dir())
                except OSError as exc:
                    self.skipTest(f"Symlinks unavailable: {exc}")
                self.assertIn("Linked", self.assert_failure(PROJECT))
                path.unlink()
                target.rename(path)
        self.run_probe.assert_not_called()

    def test_missing_inputs_and_allowlist(self):
        for args in (("unlisted",), (str(self.export),), ("../" + PROJECT,), (), (PROJECT, "extra")):
            with self.subTest(args=args):
                self.assert_failure(*args)
        self.export.unlink()
        self.assertIn("Missing final export", self.assert_failure(PROJECT))
        (self.directory / "project.json").unlink()
        self.assertIn("Missing project.json", self.assert_failure(PROJECT))
        self.run_probe.assert_not_called()

    def test_ffprobe_failures(self):
        for code, stdout, stderr in ((1, b"{}", b"invalid file"), (0, b"{}", b"partial file"),
                                     (0, b"broken", b""), (0, b"[]", b""), (0, b"{}", b"")):
            with self.subTest(code=code, stdout=stdout, stderr=stderr):
                self.run_probe.return_value = subprocess.CompletedProcess([], code, stdout, stderr)
                self.assert_failure(PROJECT)
        for error in (FileNotFoundError(), PermissionError(), subprocess.TimeoutExpired("ffprobe", 30)):
            with self.subTest(error=type(error)):
                self.run_probe.side_effect = error
                self.assertIn("ffprobe", self.assert_failure(PROJECT))


if __name__ == "__main__":
    unittest.main()
