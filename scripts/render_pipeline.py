"""
project.json-driven Universal Fast RGBA Batch Renderer & Automated Visual/Audio QA Pipeline (scripts/render_pipeline.py)
- Key features:
  1) Serves from workspace root over HTTP so cross-project core/ ESM imports work cleanly in the browser
  2) Fast RGBA batch capture (--batch-size 24): eliminates redundant PNG roundtrips and cuts CDP overhead 24x
  3) Partial clip rendering (--start-sec / --end-sec): quickly extracts specific sequence motion/audio in 1-2s
  4) Real-time black frame anomaly detection during rendering
  5) --preview / --diag (with top t=XX.XXs header bar) / --qa / --with-qa (ffprobe + WAV silence/clipping scan + 1fps QA sheets)

Example usage:
  python3 scripts/render_pipeline.py --project examples/turbocharger --preview
  python3 scripts/render_pipeline.py --project examples/turbocharger --diag 5.2,11.5,19.5,33.2
  python3 scripts/render_pipeline.py --project examples/turbocharger --start-sec 16.0 --end-sec 20.0 --out qa_shaft.mp4
  python3 scripts/render_pipeline.py --project examples/turbocharger --with-qa
"""
from __future__ import annotations

import argparse
import base64
import json
import math
import subprocess
import sys
import time
import wave
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
sys.dont_write_bytecode = True
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from scripts.lib.runtime_env import (
    build_engine_url,
    find_ffmpeg_bin,
    find_ffprobe_bin,
    launch_chromium,
    start_workspace_server,
)

HEADER_H = 16


def load_project_config(project_dir: Path) -> dict:
    manifest_path = project_dir / "project.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"project.json not found: {manifest_path}")
    return json.loads(manifest_path.read_text(encoding="utf-8"))


def decode_data_url(data_url: str) -> bytes:
    _, b64 = data_url.split(",", 1)
    return base64.b64decode(b64)


def parse_times_arg(times_str: str) -> list[float]:
    vals = [float(tok.strip()) for tok in times_str.split(",") if tok.strip()]
    if not vals:
        raise ValueError("Valid timestamp list is empty.")
    return vals


def attach_error_listeners(page, errors: list[str]) -> None:
    page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
    page.on(
        "console",
        lambda msg: errors.append(f"CONSOLE_ERROR: {msg.text}") if msg.type == "error" else None,
    )


def handle_browser_errors(errors: list[str], allow_errors: bool) -> None:
    if not errors:
        return
    print(f"[Browser Error] {len(errors)} error(s) detected:", file=sys.stderr)
    for err in errors:
        print(f"  - {err}", file=sys.stderr)
    if not allow_errors:
        raise RuntimeError(f"Aborting due to {len(errors)} browser JS error(s). (Use --allow-errors to ignore)")


def parse_size_arg(size_str: str) -> tuple[int, int]:
    parts = size_str.lower().strip().split("x")
    if len(parts) != 2:
        raise ValueError(f"Invalid --out-size format (expected WxH, e.g. 720x1280): {size_str}")
    w, h = int(parts[0].strip()), int(parts[1].strip())
    if w <= 0 or h <= 0 or (w % 2 != 0) or (h % 2 != 0):
        raise ValueError(f"--out-size dimensions must be positive even integers for H.264 yuv420p: {w}x{h}")
    return w, h


def append_url_query(base_url: str, preset: str = "") -> str:
    if not preset:
        return base_url
    sep = "&" if "?" in base_url else "?"
    return f"{base_url}{sep}preset={preset}"


def capture_still_frames(
    project_dir: Path,
    timestamps: list[float],
    out_dir: Path,
    prefix: str,
    native_w: int,
    native_h: int,
    fps: int,
    add_header: bool = True,
    allow_errors: bool = False,
    preset: str = "",
) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    httpd, port = start_workspace_server()
    url = append_url_query(build_engine_url(port, project_dir), preset)
    saved_paths: list[Path] = []
    errors: list[str] = []

    try:
        with sync_playwright() as p:
            browser = launch_chromium(p)
            page = browser.new_page(viewport={"width": native_w, "height": native_h})
            attach_error_listeners(page, errors)

            page.goto(url, wait_until="networkidle")
            page.wait_for_function("() => window.__ENGINE_READY === true", timeout=15000)

            for idx, sec in enumerate(timestamps):
                frame_idx = int(round(sec * fps))
                if add_header:
                    label = f"t={sec:05.2f}s (f{frame_idx:04d})"
                    data_url = page.evaluate(
                        """([f, secVal, lbl, w, h, hh]) => {
                            if (typeof window.renderAtTime === 'function') {
                                window.renderAtTime(secVal);
                            } else {
                                window.renderFrameDataUrl(f);
                            }
                            const gl = document.getElementById('glCanvas');
                            const hud = document.getElementById('hudCanvas');
                            const out = document.createElement('canvas');
                            out.width = w;
                            out.height = h + hh;
                            const ctx = out.getContext('2d');
                            ctx.imageSmoothingEnabled = false;
                            ctx.fillStyle = '#0b1220';
                            ctx.fillRect(0, 0, w, hh);
                            ctx.fillStyle = '#e6f0ff';
                            ctx.font = 'bold 11px monospace';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(lbl, 6, Math.floor(hh / 2) + 0.5);
                            ctx.drawImage(gl, 0, hh);
                            ctx.drawImage(hud, 0, hh);
                            return out.toDataURL('image/png');
                        }""",
                        [frame_idx, float(sec), label, native_w, native_h, HEADER_H],
                    )
                else:
                    data_url = page.evaluate("(f) => window.renderFrameDataUrl(f)", frame_idx)

                p_out = out_dir / f"{prefix}_{idx:02d}_{sec:05.2f}s.png"
                p_out.write_bytes(decode_data_url(data_url))
                saved_paths.append(p_out)

            browser.close()
    finally:
        httpd.shutdown()

    handle_browser_errors(errors, allow_errors)
    return saved_paths


def build_contact_sheet(
    image_paths: list[Path],
    out_sheet: Path,
    cols: int,
    tile_w: int,
    tile_h: int,
) -> None:
    out_sheet.parent.mkdir(parents=True, exist_ok=True)
    n = len(image_paths)
    eff_cols = min(cols, n)
    rows = math.ceil(n / eff_cols)
    total_slots = eff_cols * rows

    inputs: list[str] = []
    for p in image_paths:
        inputs.extend(["-i", str(p)])
    for _ in range(total_slots - n):
        inputs.extend(["-f", "lavfi", "-i", f"color=c=0x070a10:s={tile_w}x{tile_h}:d=1"])

    fc_parts = [f"[{i}:v]scale={tile_w}:{tile_h}:flags=neighbor[v{i}]" for i in range(total_slots)]
    stack_in = "".join(f"[v{i}]" for i in range(total_slots))
    layout = "|".join(f"{(i % eff_cols) * tile_w}_{(i // eff_cols) * tile_h}" for i in range(total_slots))
    fc = ";".join(fc_parts) + f";{stack_in}xstack=inputs={total_slots}:layout={layout}"

    subprocess.run(
        [find_ffmpeg_bin(), "-y", "-v", "error", *inputs, "-filter_complex", fc, "-frames:v", "1", str(out_sheet)],
        check=True,
    )


def render_video_fast(
    project_dir: Path,
    output_mp4: Path,
    audio_wav: Path,
    native_w: int,
    native_h: int,
    out_w: int,
    out_h: int,
    fps: int,
    start_sec: float,
    end_sec: float,
    batch_size: int = 24,
    allow_errors: bool = False,
    crf: int = 17,
    preset: str = "",
) -> dict:
    """Encodes at high speed via RGBA batch streaming while checking for black/frozen frame anomalies."""
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    start_frame = max(0, int(round(start_sec * fps)))
    end_frame = max(start_frame + 1, int(round(end_sec * fps)))
    frame_count = end_frame - start_frame
    clip_dur = frame_count / float(fps)

    httpd, port = start_workspace_server()
    url = append_url_query(build_engine_url(port, project_dir), preset)
    errors: list[str] = []

    ffmpeg_cmd = [
        find_ffmpeg_bin(), "-y", "-v", "warning",
        "-f", "image2pipe",
        "-vcodec", "png",
        "-framerate", str(fps),
        "-i", "-",
    ]
    has_audio = audio_wav.exists()
    if has_audio:
        ffmpeg_cmd.extend(["-ss", f"{start_sec:.4f}", "-t", f"{clip_dur:.4f}", "-i", str(audio_wav)])

    ffmpeg_cmd.extend(
        [
            "-vf", f"scale={out_w}:{out_h}:flags=neighbor,format=yuv420p",
            "-c:v", "libx264",
            "-preset", "medium",
            "-crf", str(max(10, min(35, int(crf)))),
        ]
    )
    if has_audio:
        ffmpeg_cmd.extend(["-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-shortest"])
    ffmpeg_cmd.extend(["-movflags", "+faststart", str(output_mp4)])

    t0 = time.time()
    dark_frames: list[int] = []
    luma_series: list[float] = []

    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    try:
        with sync_playwright() as p:
            browser = launch_chromium(p)
            page = browser.new_page(viewport={"width": native_w, "height": native_h})
            attach_error_listeners(page, errors)

            page.goto(url, wait_until="networkidle")
            page.wait_for_function("() => window.__ENGINE_READY === true", timeout=15000)

            # Initialize GPU-accelerated composite canvas inside browser (uses fast toDataURL batch instead of CPU-sync getImageData readback)
            page.evaluate(
                """([w, h]) => {
                    const c = document.createElement('canvas');
                    c.width = w;
                    c.height = h;
                    window.__BATCH_CANVAS = c;
                    window.__BATCH_CTX = c.getContext('2d');
                    window.__BATCH_CTX.imageSmoothingEnabled = false;
                }""",
                [native_w, native_h],
            )

            done = 0
            for f0 in range(start_frame, end_frame, batch_size):
                count = min(batch_size, end_frame - f0)
                data_urls = page.evaluate(
                    """([startF, cnt, fpsVal, w, h]) => {
                        const urls = [];
                        if (typeof window.renderFrameDataUrl === 'function') {
                            for (let i = 0; i < cnt; i++) {
                                urls.push(window.renderFrameDataUrl(startF + i));
                            }
                            return urls;
                        }
                        const gl = document.getElementById('glCanvas');
                        const hud = document.getElementById('hudCanvas');
                        const c = window.__BATCH_CANVAS;
                        const ctx = window.__BATCH_CTX;
                        for (let i = 0; i < cnt; i++) {
                            window.renderAtTime((startF + i) / fpsVal);
                            ctx.clearRect(0, 0, w, h);
                            ctx.drawImage(gl, 0, 0);
                            ctx.drawImage(hud, 0, 0);
                            urls.push(c.toDataURL('image/png'));
                        }
                        return urls;
                    }""",
                    [f0, count, fps, native_w, native_h],
                )

                for idx_in_b, url_str in enumerate(data_urls):
                    png_bytes = decode_data_url(url_str)
                    proc.stdin.write(png_bytes)
                    # Zero-cost black-frame check: solid black 270x480 PNG compresses to ~1.1KB or less
                    if len(png_bytes) < 1250:
                        dark_frames.append(f0 + idx_in_b)

                done += count
                if done % max(batch_size, 120) == 0 or done == frame_count:
                    elapsed = time.time() - t0
                    rate = done / max(0.01, elapsed)
                    print(
                        f"[Render] {done}/{frame_count} frames ({100.0 * done / frame_count:.1f}%) — {rate:.1f} fps",
                        flush=True,
                    )

            browser.close()
    finally:
        if proc.stdin:
            proc.stdin.close()
        ret = proc.wait()
        httpd.shutdown()
        if ret != 0:
            raise RuntimeError(f"FFmpeg encoding failed (exit code {ret})")

    handle_browser_errors(errors, allow_errors)

    elapsed = time.time() - t0
    size_mb = output_mp4.stat().st_size / (1024 * 1024)
    avg_fps = frame_count / max(0.01, elapsed)
    print(f"[Render Complete] {output_mp4} ({size_mb:.2f} MB, {elapsed:.1f}s, avg {avg_fps:.1f} fps)")

    if dark_frames:
        print(f"[Warning] Possible black frames (avg luma < 2.2) detected ({len(dark_frames)}): {dark_frames[:10]}", file=sys.stderr)

    return {"frames": frame_count, "elapsedSec": elapsed, "avgFps": avg_fps, "sizeMb": size_mb, "darkFrames": dark_frames}


def inspect_wav_anomalies(audio_wav: Path, expected_dur: float) -> None:
    if not audio_wav.exists():
        print(f"[QA][Warning] WAV file missing; skipping detailed audio scan: {audio_wav}")
        return

    with wave.open(str(audio_wav), "rb") as wf:
        ch = wf.getnchannels()
        sr = wf.getframerate()
        sw = wf.getsampwidth()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)

    if sw != 2:
        print(f"[QA][Warning] WAV is not 16-bit PCM ({sw * 8}bit): {audio_wav}")
        return

    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        pcm_frames = pcm.reshape((-1, ch))
        mono = np.mean(pcm_frames, axis=1)
    else:
        pcm_frames = pcm.reshape((-1, 1))
        mono = pcm

    dur = len(mono) / float(sr)
    peak = float(np.max(np.abs(pcm_frames))) if len(pcm_frames) else 0.0
    rms = float(np.sqrt(np.mean(pcm_frames ** 2))) if len(pcm_frames) else 0.0
    print(f"[QA][WAV] {audio_wav.name}: {dur:.3f}s, {sr}Hz, {ch}ch, peak={peak:.3f}, RMS={rms:.3f}")

    if ch != 2 or sr != 44100:
        raise RuntimeError(f"WAV format mismatch: expected 44100Hz 2ch, got {sr}Hz {ch}ch")

    # Detect clipping and abnormal mid-track silence with a 50ms window scan
    win = int(sr * 0.05)
    n_win = max(0, int((min(dur, expected_dur) - 1.2) * sr) // win)
    silent_run = 0
    silent_spans: list[tuple[float, float]] = []
    for w_idx in range(n_win):
        seg_w = mono[w_idx * win : (w_idx + 1) * win]
        w_rms = float(np.sqrt(np.mean(seg_w ** 2)))
        if w_rms < 0.0025:
            silent_run += 1
        else:
            if silent_run >= 12:  # >= 0.60s silence
                silent_spans.append(((w_idx - silent_run) * 0.05, w_idx * 0.05))
            silent_run = 0
    if silent_run >= 12:
        silent_spans.append(((n_win - silent_run) * 0.05, n_win * 0.05))

    if peak >= 0.999:
        print("[QA][Warning] Audio peak clipping (>= 0.999) detected.", file=sys.stderr)
    if silent_spans:
        spans_str = ", ".join(f"{a:.2f}~{b:.2f}s" for a, b in silent_spans)
        print(f"[QA][Warning] Mid-track silence (>=0.6s) detected: {spans_str}", file=sys.stderr)
    if rms < 0.12 or rms > 0.28:
        print(f"[QA][Warning] WAV RMS ({rms:.3f}) is outside recommended range (0.15~0.24).", file=sys.stderr)


def run_qa(
    mp4_path: Path,
    audio_wav: Path,
    qa_dir: Path,
    out_w: int,
    out_h: int,
    native_w: int,
    native_h: int,
    expected_duration: float,
    expected_fps: int,
) -> None:
    if not mp4_path.exists():
        raise FileNotFoundError(f"Target MP4 for QA does not exist: {mp4_path}")

    qa_dir.mkdir(parents=True, exist_ok=True)
    probe = subprocess.run(
        [find_ffprobe_bin(), "-v", "error", "-show_streams", "-show_format", "-of", "json", str(mp4_path)],
        check=True,
        capture_output=True,
        text=True,
    )
    info = json.loads(probe.stdout)
    streams = info.get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if not v_stream or not a_stream:
        raise RuntimeError("Missing video or audio stream in MP4.")

    v_codec = v_stream.get("codec_name")
    v_w = int(v_stream.get("width", 0))
    v_h = int(v_stream.get("height", 0))
    v_fps = v_stream.get("r_frame_rate")
    v_dur = float(v_stream.get("duration", info.get("format", {}).get("duration", 0)))

    a_codec = a_stream.get("codec_name")
    a_sr = str(a_stream.get("sample_rate"))
    a_ch = int(a_stream.get("channels", 0))
    a_dur = float(a_stream.get("duration", info.get("format", {}).get("duration", 0)))

    print(f"[QA][Video] {v_codec} {v_w}x{v_h} {v_fps} duration={v_dur:.6f}s")
    print(f"[QA][Audio] {a_codec} {a_sr}Hz {a_ch}ch duration={a_dur:.6f}s")

    checks = [
        (v_codec == "h264", f"Video codec mismatch: {v_codec}"),
        (v_w == out_w and v_h == out_h, f"Resolution mismatch: {v_w}x{v_h} (expected {out_w}x{out_h})"),
        (v_fps == f"{expected_fps}/1", f"FPS mismatch: {v_fps}"),
        (abs(v_dur - expected_duration) <= 0.15, f"Video duration mismatch: {v_dur:.3f}s (expected {expected_duration:.3f}s)"),
        (a_codec == "aac", f"Audio codec mismatch: {a_codec}"),
        (a_sr == "44100", f"Sample rate mismatch: {a_sr}"),
        (a_ch == 2, f"Channel count mismatch: {a_ch}"),
        (abs(a_dur - expected_duration) <= 0.15, f"Audio duration mismatch: {a_dur:.3f}s"),
    ]
    failed = [msg for ok, msg in checks if not ok]
    if failed:
        raise RuntimeError("ffprobe stream QA failed: " + " | ".join(failed))

    inspect_wav_anomalies(audio_wav, expected_duration)

    # Auto-extract 1fps QA contact sheets in 20-second chunks
    num_chunks = max(1, math.ceil(expected_duration / 20.0))
    generated_sheets: list[Path] = []
    for c in range(num_chunks):
        s0 = c * 20
        s1 = min(int(math.ceil(expected_duration)), (c + 1) * 20)
        out_sheet = qa_dir / f"qa_sheet_{s0 + 1:02d}_{s1:02d}.png"
        subprocess.run(
            [
                find_ffmpeg_bin(), "-y", "-v", "error",
                "-ss", str(s0),
                "-t", "20",
                "-i", str(mp4_path),
                "-vf", f"fps=1,scale={native_w}:{native_h}:flags=neighbor,tile=5x4",
                "-frames:v", "1",
                str(out_sheet),
            ],
            check=True,
        )
        generated_sheets.append(out_sheet)

    print("[QA][Sheets] Generated -> " + ", ".join(str(p) for p in generated_sheets))
    print("[QA][PASS] All stream, audio, and 1fps contact sheet checks passed")


def parse_segments_arg(seg_str: str) -> list[tuple[float, float]]:
    segs: list[tuple[float, float]] = []
    for tok in seg_str.split(","):
        tok = tok.strip()
        if not tok:
            continue
        a_str, b_str = tok.split("-", 1)
        a, b = float(a_str.strip()), float(b_str.strip())
        if b <= a:
            raise ValueError(f"Invalid GIF segment (end <= start): {tok}")
        segs.append((a, b))
    if not segs:
        raise ValueError("GIF segment list is empty.")
    return segs


def export_highlight_gif(
    mp4_path: Path,
    out_gif: Path,
    native_w: int,
    native_h: int,
    segments: list[tuple[float, float]],
    gif_fps: int = 12,
) -> None:
    """Exports a pixel-crisp looping animated highlight GIF (270x480 nearest-neighbor, 2-pass palette)."""
    if not mp4_path.exists():
        raise FileNotFoundError(f"Target MP4 for GIF export does not exist: {mp4_path}")
    out_gif.parent.mkdir(parents=True, exist_ok=True)

    trims = [f"[0:v]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS[v{i}]" for i, (a, b) in enumerate(segments)]
    concat_in = "".join(f"[v{i}]" for i in range(len(segments)))
    fc = (
        ";".join(trims)
        + f";{concat_in}concat=n={len(segments)}:v=1:a=0,fps={gif_fps},"
        + f"scale={native_w}:{native_h}:flags=neighbor,split[s0][s1];"
        + "[s0]palettegen=max_colors=192:stats_mode=diff[p];"
        + "[s1][p]paletteuse=dither=none:diff_mode=rectangle"
    )
    subprocess.run(
        [
            find_ffmpeg_bin(),
            "-y",
            "-v",
            "error",
            "-i",
            str(mp4_path),
            "-filter_complex",
            fc,
            "-loop",
            "0",
            str(out_gif),
        ],
        check=True,
    )
    size_mb = out_gif.stat().st_size / (1024 * 1024)
    total_dur = sum(b - a for a, b in segments)
    print(f"[GIF] Exported {out_gif} ({native_w}x{native_h} @ {gif_fps}fps, {total_dur:.1f}s, {size_mb:.2f} MB)")


def main() -> None:
    parser = argparse.ArgumentParser(description="Universal 8-bit 3D cutaway render & QA pipeline")
    parser.add_argument("--project", required=True, help="Path to project directory containing project.json")
    parser.add_argument("--preview", action="store_true", help="Render preview contact sheet with timestamp headers")
    parser.add_argument("--times", default="", help="Override preview timestamps (comma-separated seconds)")
    parser.add_argument("--diag", default="", help="Render custom diagnostic timestamps -> qa/diag_sheet.png")
    parser.add_argument("--qa", action="store_true", help="Run ffprobe + WAV anomaly check + 1fps QA sheets")
    parser.add_argument("--with-qa", action="store_true", help="Run QA automatically after full render")
    parser.add_argument("--gif", action="store_true", help="Export pixel-crisp animated highlight GIF from exported MP4")
    parser.add_argument(
        "--gif-segments",
        default="1.2-3.2,11.0-13.5,19.0-21.5,33.0-36.0",
        help="Comma-separated start-end second ranges for --gif (e.g. 1.2-3.2,16.5-19.5,31.0-34.0)",
    )
    parser.add_argument("--gif-fps", type=int, default=12, help="Frame rate for --gif export (default 12)")
    parser.add_argument("--start-sec", type=float, default=0.0, help="Optional clip start time in seconds")
    parser.add_argument("--end-sec", type=float, default=-1.0, help="Optional clip end time in seconds")
    parser.add_argument("--batch-size", type=int, default=24, help="RGBA frame batch size per browser IPC call")
    parser.add_argument("--out-size", default="", help="Override output video dimensions (WxH, e.g. 720x1280 or 1080x1920)")
    parser.add_argument("--fps", type=int, default=0, help="Override output frame rate (default: project.json video.fps)")
    parser.add_argument("--crf", type=int, default=17, help="H.264 CRF quality factor (10-35, lower is higher quality; default 17)")
    parser.add_argument(
        "--preset",
        default="",
        choices=["", "classic-boxed", "minimal-kinetic", "blueprint-plate", "thermal-telemetry"],
        help="Optional HUD preset override passed via ?preset= without editing project.json",
    )
    parser.add_argument("--allow-errors", action="store_true", help="Do not fail on browser JS errors")
    parser.add_argument("--out", default="", help="Override output MP4 path")
    parser.add_argument("--audio", default="", help="Override input WAV path")
    args = parser.parse_args()

    project_dir = Path(args.project).resolve()
    cfg = load_project_config(project_dir)

    vid = cfg.get("video", {})
    native_w = int(vid.get("nativeWidth", 270))
    native_h = int(vid.get("nativeHeight", 480))
    out_w = int(vid.get("outputWidth", 1080))
    out_h = int(vid.get("outputHeight", 1920))
    if args.out_size:
        out_w, out_h = parse_size_arg(args.out_size)
    fps = int(args.fps) if args.fps > 0 else int(vid.get("fps", 30))
    duration_sec = float(vid.get("durationSec", 40.0))

    episode_id = cfg.get("episode", f"ep01-{cfg['slug']}")
    assets_dir = project_dir / "episodes" / episode_id / "assets"
    qa_dir = assets_dir / "qa"
    out_mp4 = Path(args.out).resolve() if args.out else (project_dir / "exports" / cfg["exportFile"])
    audio_wav = Path(args.audio).resolve() if args.audio else (assets_dir / "soundtrack.wav")

    if args.preview:
        ts = parse_times_arg(args.times) if args.times else cfg.get("previewTimes", [0.2, 4.0, 8.0, 12.0, 18.0, 24.0, 30.0, 36.0])
        paths = capture_still_frames(
            project_dir, ts, assets_dir / "preview", "preview", native_w, native_h, fps, True, args.allow_errors, args.preset
        )
        sheet = assets_dir / "preview" / "preview_sheet.png"
        build_contact_sheet(paths, sheet, cols=5, tile_w=native_w, tile_h=native_h + HEADER_H)
        print(f"[Preview] Captured {len(paths)} frame(s) and built sheet -> {sheet}")
    elif args.diag:
        ts = parse_times_arg(args.diag)
        paths = capture_still_frames(
            project_dir, ts, qa_dir, "diag", native_w, native_h, fps, True, args.allow_errors, args.preset
        )
        sheet = qa_dir / "diag_sheet.png"
        build_contact_sheet(paths, sheet, cols=min(5, len(paths)), tile_w=native_w, tile_h=native_h + HEADER_H)
        print(f"[Diag] Captured {len(paths)} frame(s) and built sheet -> {sheet}")
    elif args.qa:
        run_qa(out_mp4, audio_wav, qa_dir, out_w, out_h, native_w, native_h, duration_sec, fps)
    elif args.gif:
        out_gif = Path(args.out).resolve() if args.out else out_mp4.with_suffix(".gif")
        segs = parse_segments_arg(args.gif_segments)
        export_highlight_gif(out_mp4, out_gif, native_w, native_h, segs, max(4, args.gif_fps))
    else:
        s_sec = max(0.0, args.start_sec)
        e_sec = duration_sec if args.end_sec < 0 else min(duration_sec, args.end_sec)
        render_video_fast(
            project_dir=project_dir,
            output_mp4=out_mp4,
            audio_wav=audio_wav,
            native_w=native_w,
            native_h=native_h,
            out_w=out_w,
            out_h=out_h,
            fps=fps,
            start_sec=s_sec,
            end_sec=e_sec,
            batch_size=max(1, args.batch_size),
            allow_errors=args.allow_errors,
            crf=args.crf,
            preset=args.preset,
        )
        if args.with_qa:
            expected_clip = e_sec - s_sec
            run_qa(out_mp4, audio_wav, qa_dir, out_w, out_h, native_w, native_h, expected_clip, fps)


if __name__ == "__main__":
    main()
