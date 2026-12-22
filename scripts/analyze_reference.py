"""
[Mode A] Reference Video Automated Reverse-Engineering Analyzer (scripts/analyze_reference.py)
- Automatically extracts the following data from a reference video (.mp4/.mov/.webm, etc.) as planning material:
  1) ffprobe video/audio stream specs (resolution, FPS, total duration, codec)
  2) Pixel grid upscale factor estimation (1x..8x nearest-neighbor periodicity analysis -> native resolution)
  3) Scene cut timestamp detection and representative frame contact sheet generation
  4) 1fps full-flow contact sheets (5x4 tiles in 20-second chunks)
  5) Audio profile analysis (Peak/RMS, frequency band energy share, autocorrelation BPM estimate, major SFX transients)
  6) Saves English markdown report (reference_analysis.md) + JSON (reference_analysis.json)

Example usage:
  python3 scripts/analyze_reference.py --video path/to/ref.mp4 --out projects/my-topic/episodes/ep01-my-topic/assets/ref_analysis
"""
from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from datetime import datetime
from pathlib import Path
import numpy as np

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
sys.dont_write_bytecode = True
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from scripts.lib.runtime_env import find_ffmpeg_bin, find_ffprobe_bin


def probe_media(video_path: Path) -> dict:
    res = subprocess.run(
        [find_ffprobe_bin(), "-v", "error", "-show_streams", "-show_format", "-of", "json", str(video_path)],
        check=True,
        capture_output=True,
        text=True,
    )
    info = json.loads(res.stdout)
    streams = info.get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if not v_stream:
        raise ValueError(f"Video stream not found: {video_path}")

    fps_str = v_stream.get("avg_frame_rate") or v_stream.get("r_frame_rate") or "30/1"
    num, den = (fps_str.split("/") + ["1"])[:2]
    fps = float(num) / max(1.0, float(den))
    dur = float(v_stream.get("duration") or info.get("format", {}).get("duration") or 0.0)
    width = int(v_stream.get("width", 0))
    height = int(v_stream.get("height", 0))

    return {
        "file": str(video_path),
        "width": width,
        "height": height,
        "fps": round(fps, 3),
        "fpsRaw": fps_str,
        "durationSec": round(dur, 3),
        "totalFramesApprox": int(round(dur * fps)),
        "videoCodec": v_stream.get("codec_name", "unknown"),
        "hasAudio": a_stream is not None,
        "audioCodec": a_stream.get("codec_name") if a_stream else None,
        "sampleRate": int(a_stream.get("sample_rate", 0)) if a_stream else 0,
        "channels": int(a_stream.get("channels", 0)) if a_stream else 0,
    }


def extract_single_rgb_frame(video_path: Path, time_sec: float, width: int, height: int) -> np.ndarray | None:
    cmd = [
        find_ffmpeg_bin(), "-v", "error",
        "-ss", f"{max(0.0, time_sec):.3f}",
        "-i", str(video_path),
        "-frames:v", "1",
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True)
    expected = width * height * 3
    if res.returncode != 0 or len(res.stdout) < expected:
        return None
    return np.frombuffer(res.stdout[:expected], dtype=np.uint8).reshape((height, width, 3))


def estimate_pixel_grid_scale(video_path: Path, meta: dict) -> dict:
    """Checks adjacent pixel difference periodicity (step 2..8) to estimate nearest-neighbor upscale factor."""
    w, h, dur = meta["width"], meta["height"], meta["durationSec"]
    sample_times = [dur * r for r in (0.2, 0.5, 0.8) if dur * r >= 0.1] or [0.0]

    step_scores: dict[int, list[float]] = {s: [] for s in range(2, 9)}
    for ts in sample_times:
        frame = extract_single_rgb_frame(video_path, ts, w, h)
        if frame is None:
            continue
        # Avoid outer HUD edges and measure luminance (float) differences across the central 60% region
        y0, y1 = int(h * 0.2), int(h * 0.8)
        x0, x1 = int(w * 0.15), int(w * 0.85)
        roi = frame[y0:y1, x0:x1].astype(np.float32).mean(axis=2)
        dx = np.abs(np.diff(roi, axis=1))
        dy = np.abs(np.diff(roi, axis=0))

        for s in range(2, 9):
            if w % s != 0 or h % s != 0:
                continue
            # Compute single-phase dominance ratio (1st - 2nd) from per-phase mean edge differences p[0..s-1]
            # - If s < actual scale K, peak height is lowered by (s/K).
            # - If s = 2K (multiple), two equal peaks appear so (1st - 2nd) ≈ 0 and it is filtered out.
            # - Only when s == K does a single phase dominate the full jump and achieve the maximum score.
            px = sorted([float(dx[:, ph::s].mean()) for ph in range(s)], reverse=True)
            py = sorted([float(dy[ph::s, :].mean()) for ph in range(s)], reverse=True)
            top1 = 0.5 * (px[0] + py[0])
            top2 = 0.5 * (px[1] + py[1])
            dominance = (top1 - top2) / (top2 + 0.45)
            step_scores[s].append(max(0.0, dominance))

    avg_scores = {s: round(float(np.mean(v)), 3) for s, v in step_scores.items() if v}
    best_step = 1
    best_score = 0.8
    for s, sc in avg_scores.items():
        if sc > best_score:
            best_score = sc
            best_step = s

    return {
        "estimatedUpscaleFactor": best_step,
        "estimatedNativeWidth": w // best_step,
        "estimatedNativeHeight": h // best_step,
        "periodicityScore": round(best_score, 3),
        "candidateScores": avg_scores,
    }


def detect_scene_cuts(video_path: Path, dur: float, scan_fps: float = 4.0) -> list[dict]:
    """Detects scene cut (abrupt composition change) timestamps via low-resolution stream scanning."""
    sw, sh = 90, 160
    cmd = [
        find_ffmpeg_bin(), "-v", "error",
        "-i", str(video_path),
        "-vf", f"fps={scan_fps},scale={sw}:{sh}:flags=bilinear",
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True)
    frame_bytes = sw * sh * 3
    n_frames = len(res.stdout) // frame_bytes
    if n_frames < 3:
        return [{"timeSec": 0.0, "diffScore": 0.0}]

    frames = np.frombuffer(res.stdout[: n_frames * frame_bytes], dtype=np.uint8).reshape(
        (n_frames, sh, sw, 3)
    ).astype(np.float32)

    diffs = np.mean(np.abs(frames[1:] - frames[:-1]), axis=(1, 2, 3))
    thresh = max(14.0, float(np.mean(diffs) + 1.85 * np.std(diffs)))
    min_gap_frames = max(2, int(round(1.2 * scan_fps)))

    cuts = [{"timeSec": 0.2, "diffScore": 0.0}]
    last_idx = -min_gap_frames
    for i in range(1, len(diffs) - 1):
        val = float(diffs[i])
        if val >= thresh and val >= diffs[i - 1] and val >= diffs[i + 1]:
            if i - last_idx >= min_gap_frames:
                ts = round((i + 1) / scan_fps, 2)
                if 0.5 <= ts <= max(0.5, dur - 0.3):
                    cuts.append({"timeSec": ts, "diffScore": round(val, 2)})
                    last_idx = i

    return cuts[:20]


def analyze_audio_profile(video_path: Path, has_audio: bool, sr: int = 44100) -> dict:
    """Analyzes audio track RMS/peak, frequency band energy share, estimated BPM, and major transient timestamps."""
    if not has_audio:
        return {"available": False}

    cmd = [
        find_ffmpeg_bin(), "-v", "error",
        "-i", str(video_path),
        "-ac", "1",
        "-ar", str(sr),
        "-f", "s16le",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True)
    if res.returncode != 0 or len(res.stdout) < sr:
        return {"available": False}

    sig = np.frombuffer(res.stdout, dtype=np.int16).astype(np.float32) / 32768.0
    peak = float(np.max(np.abs(sig)))
    rms = float(np.sqrt(np.mean(sig ** 2)))

    # 1) FFT band energy ratios
    spec = np.abs(np.fft.rfft(sig)) ** 2
    freqs = np.fft.rfftfreq(len(sig), d=1.0 / sr)
    total_e = float(np.sum(spec[(freqs >= 20) & (freqs <= 16000)])) + 1e-12

    def band_pct(f_lo: float, f_hi: float) -> float:
        e = float(np.sum(spec[(freqs >= f_lo) & (freqs < f_hi)]))
        return round(100.0 * e / total_e, 1)

    bands = {
        "subBass_20_120Hz_pct": band_pct(20, 120),
        "lowMid_120_500Hz_pct": band_pct(120, 500),
        "mid_500_2500Hz_pct": band_pct(500, 2500),
        "high_2500_16000Hz_pct": band_pct(2500, 16000),
    }

    # 2) Onset energy envelope-based BPM estimation and strong SFX transient detection
    hop = int(sr * 0.02)  # 20ms hop (50Hz)
    n_hops = len(sig) // hop
    env = np.sqrt(np.mean(sig[: n_hops * hop].reshape((n_hops, hop)) ** 2, axis=1))
    onset = np.maximum(0.0, np.diff(env, prepend=env[0]))

    est_bpm = 90.0
    if len(onset) > 150:
        centered = onset - np.mean(onset)
        ac = np.correlate(centered, centered, mode="full")[len(centered) - 1 :]
        env_rate = sr / float(hop)  # 50 Hz
        best_lag = int(round(env_rate * 60.0 / 90.0))
        best_val = -1e9
        for bpm_cand in range(65, 155):
            lag = int(round(env_rate * 60.0 / bpm_cand))
            if 1 <= lag < len(ac):
                val = float(ac[lag]) + 0.5 * (float(ac[lag * 2]) if lag * 2 < len(ac) else 0.0)
                if val > best_val:
                    best_val = val
                    best_lag = lag
        est_bpm = round(60.0 * env_rate / max(1, best_lag), 1)

    # Extract top transient peaks (minimum gap 0.35s)
    min_hop_gap = int(round(0.35 / 0.02))
    order = np.argsort(onset)[::-1]
    picked: list[int] = []
    thresh_onset = float(np.mean(onset) + 1.8 * np.std(onset))
    for idx in order:
        if onset[idx] < thresh_onset:
            break
        if all(abs(int(idx) - p) >= min_hop_gap for p in picked):
            picked.append(int(idx))
        if len(picked) >= 18:
            break
    picked.sort()
    transients = [round(idx * 0.02, 2) for idx in picked]

    return {
        "available": True,
        "peak": round(peak, 3),
        "rms": round(rms, 3),
        "estimatedBpm": est_bpm,
        "frequencyEnergy": bands,
        "majorTransientsSec": transients,
    }


def export_reference_sheets(video_path: Path, out_dir: Path, dur: float, cuts: list[dict]) -> list[str]:
    """Generates 1fps full-flow contact sheets (20s chunks) and a representative scene cut sheet."""
    out_dir.mkdir(parents=True, exist_ok=True)
    generated: list[str] = []

    # 1) 20-second chunk 1fps sheets
    num_chunks = max(1, math.ceil(dur / 20.0))
    for c in range(num_chunks):
        start_s = c * 20
        end_s = min(int(math.ceil(dur)), (c + 1) * 20)
        sheet_path = out_dir / f"ref_1fps_{start_s + 1:02d}_{end_s:02d}.png"
        subprocess.run(
            [
                find_ffmpeg_bin(), "-y", "-v", "error",
                "-ss", str(start_s),
                "-t", "20",
                "-i", str(video_path),
                "-vf", "fps=1,scale=270:480:flags=neighbor,tile=5x4",
                "-frames:v", "1",
                str(sheet_path),
            ],
            check=True,
        )
        generated.append(sheet_path.name)

    # 2) Individual captures at scene cuts and tiled contact sheet
    cut_imgs: list[Path] = []
    for idx, item in enumerate(cuts[:15]):
        ts = item["timeSec"]
        p_img = out_dir / f"scene_{idx:02d}_{ts:05.2f}s.png"
        subprocess.run(
            [
                find_ffmpeg_bin(), "-y", "-v", "error",
                "-ss", f"{ts:.3f}",
                "-i", str(video_path),
                "-vf", "scale=270:480:flags=neighbor",
                "-frames:v", "1",
                str(p_img),
            ],
            check=True,
        )
        if p_img.exists():
            cut_imgs.append(p_img)

    if cut_imgs:
        cols = min(5, len(cut_imgs))
        rows = math.ceil(len(cut_imgs) / cols)
        total = cols * rows
        inputs: list[str] = []
        for p in cut_imgs:
            inputs.extend(["-i", str(p)])
        for _ in range(total - len(cut_imgs)):
            inputs.extend(["-f", "lavfi", "-i", "color=c=0x070a10:s=270x480:d=1"])
        fc_parts = [f"[{i}:v]scale=270:480:flags=neighbor[v{i}]" for i in range(total)]
        stack_in = "".join(f"[v{i}]" for i in range(total))
        layout = "|".join(f"{(i % cols) * 270}_{(i // cols) * 480}" for i in range(total))
        fc = ";".join(fc_parts) + f";{stack_in}xstack=inputs={total}:layout={layout}"
        scene_sheet = out_dir / "ref_scenes_sheet.png"
        subprocess.run(
            [find_ffmpeg_bin(), "-y", "-v", "error", *inputs, "-filter_complex", fc, "-frames:v", "1", str(scene_sheet)],
            check=True,
        )
        generated.append(scene_sheet.name)

    return generated


def write_markdown_report(report: dict, out_md: Path) -> None:
    meta = report["media"]
    grid = report["pixelGrid"]
    aud = report["audio"]
    cuts = report["sceneCuts"]

    lines = [
        f"# Reference Video Analysis Report (`{Path(meta['file']).name}`)",
        "",
        f"- **Analyzed At**: `{report['analyzedAt']}`",
        f"- **Source Resolution / FPS / Duration**: `{meta['width']}×{meta['height']}` / `{meta['fps']} fps` (`{meta['fpsRaw']}`) / `{meta['durationSec']}s` (~`{meta['totalFramesApprox']}` frames)",
        f"- **Codecs**: video `{meta['videoCodec']}`, audio `{meta['audioCodec']}` (`{meta['sampleRate']}Hz`, `{meta['channels']}ch`)",
        "",
        "---",
        "",
        "## 1. Pixel Grid & Native Render Resolution Estimate",
        f"- **Estimated Upscale Factor**: **`{grid['estimatedUpscaleFactor']}×`** (periodicity score `{grid['periodicityScore']}`)",
        f"- **Recommended Native Canvas**: **`{grid['estimatedNativeWidth']}×{grid['estimatedNativeHeight']}`** → `{grid['estimatedUpscaleFactor']}×` nearest-neighbor upscale",
        f"- Periodicity scores by factor: `{json.dumps(grid['candidateScores'])}`",
        "",
        "## 2. Audio Spectrum & Rhythm Profile",
    ]

    if aud.get("available"):
        fe = aud["frequencyEnergy"]
        lines.extend(
            [
                f"- **Levels**: `Peak = {aud['peak']}`, `RMS = {aud['rms']}`",
                f"- **Estimated Tempo**: **`BPM {aud['estimatedBpm']}`**",
                f"- **Frequency Energy Share**: sub-bass (20–120Hz) `{fe['subBass_20_120Hz_pct']}%` | low-mid (120–500Hz) `{fe['lowMid_120_500Hz_pct']}%` | mid (500–2.5kHz) `{fe['mid_500_2500Hz_pct']}%` | high (2.5–16kHz) `{fe['high_2500_16000Hz_pct']}%`",
                f"- **Major SFX Transient Candidates (sec)**: `{', '.join(f'{t:.2f}s' for t in aud['majorTransientsSec'])}`",
            ]
        )
    else:
        lines.append("- No audio stream")

    lines.extend(
        [
            "",
            "## 3. Auto-Detected Scene Cut Candidates",
            "",
            "| # | Time (sec) | Frame Diff Score | Reverse-Engineering Notes (Camera/HUD/Action) |",
            "| :-: | :--- | :--- | :--- |",
        ]
    )
    for idx, c in enumerate(cuts):
        lines.append(f"| {idx + 1} | `{c['timeSec']:05.2f}s` | `{c['diffScore']}` | *(Inspect sheet and note sequence role)* |")

    lines.extend(
        [
            "",
            "## 4. Generated Visual Analysis Sheets",
            *[f"- `./{name}`" for name in report["sheets"]],
            "",
            "## 5. [Required] Engineering Fact-Check & Brand Safety Gate (Mode A Checklist)",
            "- [ ] **Remove third-party watermarks/promos**: Never replicate `@handles`, logos, or external promotional text from the reference video.",
            "- [ ] **Correct kinematic errors**: Do not copy simplified or distorted rotation directions, missing cam/locking lugs, housing penetrations, or missing magazine followers; fix them to match real physics in the `storyboard.md` coordinate contract.",
            "- [ ] **Numeric & speed consistency**: Align HUD cycle labels (e.g., `12 RPS / 83 MS`) 1:1 with the actual `REAL SPEED` animation rate and audio intervals.",
            "",
        ]
    )
    out_md.write_text("\n".join(lines), encoding="utf-8")


def analyze_reference(video_path: Path, out_dir: Path) -> dict:
    if not video_path.exists():
        raise FileNotFoundError(f"Reference video not found: {video_path}")

    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"[Analyze] Inspecting reference media specs: {video_path}")
    meta = probe_media(video_path)
    grid = estimate_pixel_grid_scale(video_path, meta)
    cuts = detect_scene_cuts(video_path, meta["durationSec"])
    audio = analyze_audio_profile(video_path, meta["hasAudio"])
    sheets = export_reference_sheets(video_path, out_dir, meta["durationSec"], cuts)

    report = {
        "analyzedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "media": meta,
        "pixelGrid": grid,
        "audio": audio,
        "sceneCuts": cuts,
        "sheets": sheets,
    }

    json_path = out_dir / "reference_analysis.json"
    md_path = out_dir / "reference_analysis.md"
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    write_markdown_report(report, md_path)

    print(
        f"[Analyze Complete] Native estimate={grid['estimatedNativeWidth']}x{grid['estimatedNativeHeight']} "
        f"({grid['estimatedUpscaleFactor']}x), scene cuts={len(cuts)}, BPM≈{audio.get('estimatedBpm', '-')}"
    )
    print(f"[Report] {md_path}")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Analyze a reference engineering shorts video (Mode A)")
    parser.add_argument("--video", required=True, help="Path to reference video file")
    parser.add_argument("--out", required=True, help="Directory to write analysis sheets and report")
    args = parser.parse_args()
    analyze_reference(Path(args.video).resolve(), Path(args.out).resolve())
