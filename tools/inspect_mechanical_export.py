"""Check final delivery metadata for two educational mechanical animations.

Only the project manifest and its final MP4 are inputs. Packet counting reads the
container; it does not decode the streams or assess picture or sound quality.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from fractions import Fraction
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PROJECTS = ("watch-escapement", "four-stroke-engine")
ROUNDING = Fraction(1, 1000)  # Allow millisecond rounding in container metadata.
AAC_PACKET = Fraction(1024, 44100)


class InspectionError(Exception):
    """An input or delivery check failed."""


def local_child(parent, name):
    """Do not follow links, even when the link itself has an allowed name."""
    path = parent / name
    if path.is_symlink() or path.resolve() != path:
        raise InspectionError(f"Linked project paths are not allowed: {name}")
    return path


def json_object(data, label):
    def reject_constant(token):
        raise ValueError(f"Not a JSON number: {token}")

    try:
        value = json.loads(data, parse_constant=reject_constant)
    except (ValueError, RecursionError) as exc:
        raise InspectionError(f"Invalid {label} JSON") from exc
    if not isinstance(value, dict):
        raise InspectionError(f"Expected a {label} JSON object")
    return value


def positive(value, label):
    """Read a positive JSON number or ffprobe decimal/rational string exactly."""
    if type(value) not in (int, float) and not (
        isinstance(value, str) and re.fullmatch(r"[0-9]+(?:[./][0-9]+)?", value)
    ):
        raise InspectionError(f"Invalid or missing {label}")
    try:
        number = Fraction(str(value))
    except (ValueError, ZeroDivisionError) as exc:
        raise InspectionError(f"Invalid {label}") from exc
    if number <= 0:
        raise InspectionError(f"Expected positive {label}")
    return number


def delivery(project):
    if project not in PROJECTS:
        raise InspectionError("Project must be one of: " + ", ".join(PROJECTS))
    directory = local_child(local_child(ROOT, "projects"), project)
    manifest = local_child(directory, "project.json")
    if not manifest.is_file():
        raise InspectionError("Missing project.json")
    data = json_object(manifest.read_bytes(), "manifest")
    if data.get("slug") != project:
        raise InspectionError("Manifest slug does not match the project")
    name = data.get("exportFile")
    if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*\.mp4", name):
        raise InspectionError("exportFile must be a plain MP4 filename")
    video = data.get("video")
    if not isinstance(video, dict):
        raise InspectionError("Missing manifest video settings")
    for key in ("outputWidth", "outputHeight"):
        if type(video.get(key)) is not int or video[key] <= 0:
            raise InspectionError(f"Invalid manifest {key}")
    for key in ("fps", "durationSec"):
        if type(video.get(key)) not in (int, float):
            raise InspectionError(f"Invalid manifest {key}")
    fps = positive(video["fps"], "manifest fps")
    seconds = positive(video["durationSec"], "manifest durationSec")
    export = local_child(local_child(directory, "exports"), name)
    if not export.is_file():
        raise InspectionError(f"Missing final export: exports/{name}")
    return export, video["outputWidth"], video["outputHeight"], fps, seconds


def probe(export):
    fields = ("format=format_name,duration:stream=codec_type,codec_name,pix_fmt,width,height,"
              "avg_frame_rate,duration,sample_rate,channels,channel_layout,nb_frames,nb_read_packets")
    command = ["ffprobe", "-v", "error", "-f", "mov", "-enable_drefs", "0",
               "-protocol_whitelist", "file", "-count_packets", "-show_entries", fields,
               "-of", "json", str(export)]
    env = os.environ.copy()
    env.pop("FFREPORT", None)  # Do not create an ffprobe log, even if configured.
    try:
        result = subprocess.run(command, stdin=subprocess.DEVNULL, capture_output=True,
                                timeout=30, env=env)
    except FileNotFoundError as exc:
        raise InspectionError("ffprobe not found on PATH") from exc
    except subprocess.TimeoutExpired as exc:
        raise InspectionError("ffprobe timed out") from exc
    except OSError as exc:
        raise InspectionError("Could not execute ffprobe") from exc
    # ffprobe can log demuxing errors yet return success with partial metadata.
    if result.returncode or result.stderr.strip():
        raise InspectionError("ffprobe could not read the complete MP4 without errors")
    return json_object(result.stdout, "ffprobe")


def check_stream(stream, expected):
    for key, wanted in expected.items():
        actual = stream.get(key)
        if type(actual) is not type(wanted) or actual != wanted:
            raise InspectionError(f"Expected {stream['codec_type']} {key}={wanted}")
    packets = stream.get("nb_read_packets")
    if type(packets) not in (str, int) or not re.fullmatch(r"[1-9][0-9]{0,18}", str(packets)):
        raise InspectionError(f"Missing or invalid {stream['codec_type']} packet count")
    # In these MP4 tracks each sample is a packet. Catch premature EOF even if
    # the header still advertises the original stream duration and sample count.
    if "nb_frames" in stream and str(stream["nb_frames"]) != str(packets):
        raise InspectionError(f"Incomplete {stream['codec_type']} packet count")


def check_duration(metadata, label, expected, tolerance):
    actual = positive(metadata.get("duration"), f"{label} duration")
    if abs(actual - expected) > tolerance:
        raise InspectionError(f"{label} duration {metadata['duration']} s is outside tolerance for {expected} s")
    return actual


def inspect_delivery(project):
    export, width, height, fps, seconds = delivery(project)
    metadata = probe(export)
    container = metadata.get("format")
    names = container.get("format_name") if isinstance(container, dict) else None
    if not isinstance(names, str) or "mp4" not in names.split(","):
        raise InspectionError("Expected MP4 container metadata")
    tolerance = 1 / fps + ROUNDING
    check_duration(container, "Container", seconds, tolerance)

    streams = metadata.get("streams")
    if not isinstance(streams, list) or not all(isinstance(s, dict) for s in streams):
        raise InspectionError("Invalid stream metadata")
    videos = [s for s in streams if s.get("codec_type") == "video"]
    audios = [s for s in streams if s.get("codec_type") == "audio"]
    if len(videos) != 1 or len(audios) != 1 or len(streams) != 2:
        raise InspectionError("Expected exactly one video stream and one audio stream")
    video, audio = videos[0], audios[0]
    check_stream(video, {"codec_name": "h264", "pix_fmt": "yuv420p", "width": width, "height": height})
    if positive(video.get("avg_frame_rate"), "video frame rate") != fps:
        raise InspectionError(f"Expected average video frame rate of {fps} fps")
    video_seconds = check_duration(video, "Video", seconds, tolerance)
    if abs(int(video["nb_read_packets"]) / fps - seconds) > tolerance:
        raise InspectionError("Video packet count differs from the expected frame count")

    check_stream(audio, {"codec_name": "aac", "sample_rate": "44100", "channels": 2})
    if audio.get("channel_layout", "stereo") != "stereo":
        raise InspectionError("Expected stereo audio layout")
    audio_seconds = check_duration(audio, "Audio", seconds, tolerance + AAC_PACKET)
    if abs(audio_seconds - video_seconds) > tolerance + AAC_PACKET:
        raise InspectionError("Audio and video durations disagree")
    return {"export": f"exports/{export.name}", "format": container, "video": video, "audio": audio}


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise InspectionError(message)


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    parser = Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("project", metavar="{" + ",".join(PROJECTS) + "}")
    parser.add_argument("--json", action="store_true", help="write a JSON report instead of a status line")
    report = {"ok": False}
    try:
        args = parser.parse_args(argv)
        report["project"] = args.project
        report.update(inspect_delivery(args.project))
        report["ok"] = True
    except InspectionError as exc:
        report["error"] = str(exc)
    except OSError:
        report["error"] = "Could not access the manifest or export"
    if "--json" in argv:
        print(json.dumps(report, sort_keys=True))
    elif report["ok"]:
        video, audio = report["video"], report["audio"]
        print(f"PASS {args.project}/{report['export']}: encoded delivery metadata matches")
        print(f"  Video: {video['codec_name']} {video['pix_fmt']}, {video['width']}x{video['height']}, "
              f"{video['avg_frame_rate']} fps, {video['duration']} s")
        print(f"  Audio: {audio['codec_name']}, {audio['sample_rate']} Hz stereo, {audio['duration']} s")
    else:
        print(f"FAIL: {report['error']}", file=sys.stderr)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
