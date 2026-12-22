"""
Dynamic Dual-Demo Banner Video Builder (promo/build_dynamic_banner.py)
- 1280x720 (720p), 30fps, 16.0s, yuv420p (tv, bt709), +faststart
- Uses the cleaned uploaded white Tech2Mov banner (left pixel logo + bottom footer intact,
  ZERO text labels underneath either video!).
- Silky cubic ease-in-out choreography:
    0.00-2.50s : Dynamic dual side-by-side live playback (Turbocharger cyan blast + Hydroelectric Dam Francis turbine)
    2.50-3.40s : Smooth ease-in-out expansion of Video 1 (Turbocharger) across BOTH slots (752x640,
                 aspect-preserving center cutaway crop — ZERO stretching!), Video 2 scales & fades out
    3.40-14.60s: Video 1 fills the entire combined right stage (wastegate bypass jet -> 150K RPM climax)
   14.60-15.40s: Smooth ease-in-out return back to Dual layout (Video 2 fades back in at 300 RPM full dam cutaway)
   15.40-16.00s: Clean Dual finale hold
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
sys.dont_write_bytecode = True
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from core.audio.synth_core import SR, add_stereo, bandpass, lowpass, master_limit_and_save_wav, midi_to_hz
from scripts.lib.runtime_env import find_ffmpeg_bin, find_ffprobe_bin

SRC_BANNER = WORKSPACE_ROOT / "promo" / "assets" / "banner_clean_bg.png"
PROMO_DIR = WORKSPACE_ROOT / "promo"
ASSETS_DIR = PROMO_DIR / "assets"
EXPORTS_DIR = PROMO_DIR / "exports"
TURBO_MP4 = WORKSPACE_ROOT / "examples" / "turbocharger" / "exports" / "turbocharger.mp4"
DAM_MP4 = WORKSPACE_ROOT / "examples" / "hydroelectric-dam" / "exports" / "hydroelectric-dam.mp4"
OUT_WAV = ASSETS_DIR / "dynamic_soundtrack.wav"
OUT_MP4 = EXPORTS_DIR / "tech2mov-brochure.mp4"
OUT_GIF = EXPORTS_DIR / "tech2mov-brochure.gif"
QA_SHEET = PROMO_DIR / "brochure_qa_sheet.png"

FPS = 30
DUR = 16.0
TOTAL_FRAMES = int(round(DUR * FPS))  # 480 frames
BW, BH = 1672, 941  # native source banner size (exact 16:9 -> downscaled to 1280x720)

# Right-stage viewport geometry (ZERO text labels underneath!)
SLOT_L = (846, 122, 360, 640)
SLOT_R = (1238, 122, 360, 640)
SLOT_FULL = (846, 122, 752, 640)  # Spans seamlessly from SLOT_L.x to SLOT_R.right


def ease_in_out_cubic(t: float) -> float:
    x = max(0.0, min(1.0, t))
    return 4 * x * x * x if x < 0.5 else 1 - ((-2 * x + 2) ** 3) / 2


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def load_clean_textless_banner() -> Image.Image:
    if not SRC_BANNER.is_file():
        raise FileNotFoundError(f"Cleaned banner template not found: {SRC_BANNER}")
    return Image.open(SRC_BANNER).convert("RGBA")


def decode_video_frames(ffmpeg: str, mp4_path: Path, start_sec: float, dur_sec: float, out_w: int, out_h: int) -> list[Image.Image]:
    """Decode a contiguous slice of an MP4 directly into RGB PIL Images (nearest-neighbor preserves crisp pixel art)."""
    cmd = [
        ffmpeg, "-v", "error",
        "-ss", f"{start_sec:.3f}",
        "-t", f"{dur_sec + 0.25:.3f}",
        "-i", str(mp4_path),
        "-vf", f"fps={FPS},scale={out_w}:{out_h}:flags=neighbor",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-",
    ]
    res = subprocess.run(cmd, check=True, capture_output=True)
    fb = out_w * out_h * 3
    n = len(res.stdout) // fb
    frames = []
    for i in range(n):
        arr = np.frombuffer(res.stdout[i * fb : (i + 1) * fb], dtype=np.uint8).reshape((out_h, out_w, 3))
        frames.append(Image.fromarray(arr, mode="RGB"))
    return frames


def paste_rounded_panel(
    canvas: Image.Image,
    vid_img: Image.Image,
    x: float,
    y: float,
    w: float,
    h: float,
    opacity: float = 1.0,
    radius: int = 12,
) -> None:
    if opacity <= 0.01 or w < 8 or h < 8:
        return
    ix, iy = int(round(x)), int(round(y))
    iw, ih = max(8, int(round(w))), max(8, int(round(h)))
    pad = 22
    panel_w, panel_h = iw + pad * 2, ih + pad * 2

    # Build shadow + crisp thin slate bezel + rounded masked video frame on small local RGBA layer
    layer = Image.new("RGBA", (panel_w, panel_h), (0, 0, 0, 0))
    sh_alpha = int(round(44 * opacity))
    sd = ImageDraw.Draw(layer)
    sd.rounded_rectangle(
        [pad - 5, pad + 3, pad + iw + 5, pad + ih + 13],
        radius=radius + 4,
        fill=(15, 23, 42, sh_alpha),
    )
    layer = layer.filter(ImageFilter.GaussianBlur(10))

    ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle(
        [pad - 5, pad - 5, pad + iw + 5, pad + ih + 5],
        radius=radius + 4,
        fill=(255, 255, 255, int(round(255 * opacity))),
        outline=(100, 116, 139, int(round(175 * opacity))),
        width=2,
    )

    # Rounded mask for exact video viewport
    mask = Image.new("L", (iw, ih), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, iw - 1, ih - 1], radius=radius, fill=int(round(255 * opacity)))
    resized = vid_img.resize((iw, ih), Image.Resampling.BILINEAR)
    layer.paste(resized, (pad, pad), mask)

    canvas.alpha_composite(layer, (ix - pad, iy - pad))


def crop_cover_interpolated(frame: Image.Image, target_w: float, target_h: float, center_y_frac: float = 0.50) -> Image.Image:
    """Aspect-preserving cover crop centered vertically on the active 3D cutaway band."""
    fw, fh = frame.size
    src_ar = fw / fh
    dst_ar = target_w / max(1.0, target_h)
    if dst_ar > src_ar:
        # Target is wider than 9:16 -> keep full width, crop vertically around active cutaway center
        crop_w = fw
        crop_h = fw / dst_ar
    else:
        crop_h = fh
        crop_w = fh * dst_ar
    x0 = max(0.0, (fw - crop_w) * 0.5)
    y0 = max(0.0, min(fh - crop_h, fh * center_y_frac - crop_h * 0.5))
    return frame.crop((int(round(x0)), int(round(y0)), int(round(x0 + crop_w)), int(round(y0 + crop_h))))


def generate_audio(out_wav: Path) -> None:
    rng = np.random.default_rng(20261222)
    mix = np.zeros((int(SR * DUR), 2), dtype=np.float64)
    bpm = 116.0
    beat = 60.0 / bpm
    bar_dur = beat * 4.0
    chords = [[48, 55, 59, 64, 67], [43, 55, 59, 62, 64], [45, 52, 55, 60, 64], [41, 48, 52, 57, 60]]
    arps = [
        [72, 76, 79, 83, 79, 76, 74, 76],
        [71, 74, 79, 83, 79, 74, 76, 74],
        [72, 76, 79, 84, 79, 76, 72, 76],
        [69, 72, 76, 79, 76, 72, 74, 72],
    ]

    def pad(midis, d):
        t = np.linspace(0, d, int(SR * d), endpoint=False)
        s = np.zeros_like(t)
        for i, m in enumerate(midis):
            f = midi_to_hz(m)
            s += np.sin(2 * np.pi * f * t + i * 0.4) * 0.65 + np.sin(2 * np.pi * f * 1.002 * t) * 0.35
        s /= len(midis) * 0.72
        return lowpass(s, 2300) * np.minimum(1.0, t / 0.12) * np.minimum(1.0, (d - t) / 0.35)

    def pluck(m, d=0.30):
        t = np.linspace(0, d, int(SR * d), endpoint=False)
        f = midi_to_hz(m)
        return (np.sin(2 * np.pi * f * t) * np.exp(-t * 10.5) + np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t * 40.0) * 0.22) * np.minimum(1.0, t / 0.004)

    def kick(d=0.16):
        t = np.linspace(0, d, int(SR * d), endpoint=False)
        freq = 98.0 * np.exp(-t * 25.0) + 48.0
        return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 15.0) * np.minimum(1.0, t / 0.004)

    def shaker(d=0.04):
        t = np.linspace(0, d, int(SR * d), endpoint=False)
        return bandpass(rng.uniform(-1, 1, len(t)), 5500, 12500) * np.exp(-t * 60.0) * 0.42

    def whoosh(d=0.48):
        t = np.linspace(0, d, int(SR * d), endpoint=False)
        return bandpass(rng.uniform(-1, 1, len(t)), 500, 3600) * (np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5) * 0.34

    def chime(m=84, d=0.9):
        t = np.linspace(0, d, int(SR * d), endpoint=False)
        f = midi_to_hz(m)
        return (np.sin(2 * np.pi * f * t) * 0.65 + np.sin(2 * np.pi * f * 2.0 * t) * 0.22) * np.exp(-t * 4.8) * np.minimum(1.0, t / 0.005)

    kw, sw = kick(), shaker()
    for b in range(int(np.ceil(DUR / bar_dur))):
        tb = b * bar_dur
        if tb >= DUR:
            break
        fade = 1.0 if tb < DUR - 2.0 else max(0.0, (DUR - tb) / 2.0)
        d = min(bar_dur + 0.12, DUR - tb)
        add_stereo(mix, tb, pad(chords[b % 4], d), 0.34 * fade, 0.0)
        rf = midi_to_hz(chords[b % 4][0] - 12)
        tsub = np.linspace(0, min(bar_dur, DUR - tb), int(SR * min(bar_dur, DUR - tb)), endpoint=False)
        add_stereo(mix, tb, np.sin(2 * np.pi * rf * tsub) * np.exp(-tsub * 0.85) * np.minimum(1.0, tsub / 0.02), 0.24 * fade, 0.0)
        arp = arps[b % 4]
        for s in range(8):
            ts = tb + s * (beat * 0.5)
            if ts >= DUR - 0.35:
                break
            fs = 1.0 if ts < DUR - 1.5 else max(0.0, (DUR - ts) / 1.5)
            pan = -0.28 if s % 2 == 0 else 0.28
            add_stereo(mix, ts, pluck(arp[s]), 0.19 * fs, pan)
            add_stereo(mix, ts, sw, (0.20 if s % 2 == 1 else 0.10) * fs, -pan * 0.6)
            if s in (0, 4):
                add_stereo(mix, ts, kw, 0.35 * fs, 0.0)

    # Synced silky air whoosh + crystalline chime on expand (2.5s) & return (14.6s)
    add_stereo(mix, 2.42, whoosh(0.55), 0.42, 0.0)
    add_stereo(mix, 2.55, chime(84, 1.0), 0.24, 0.0)
    add_stereo(mix, 14.52, whoosh(0.52), 0.36, 0.0)
    add_stereo(mix, 14.65, chime(79, 0.9), 0.20, 0.0)

    fade_n = int(SR * 0.9)
    mix[-fade_n:] *= np.linspace(1.0, 0.0, fade_n)[:, None] ** 1.4
    master_limit_and_save_wav(mix, str(out_wav), drive=1.85, ceiling=0.90)


def main() -> None:
    ffmpeg = find_ffmpeg_bin()
    ffprobe = find_ffprobe_bin()
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)

    banner = load_clean_textless_banner()
    generate_audio(OUT_WAV)

    # Dynamic non-stop action slices (NO slow static intro cards!):
    #   Turbocharger: 22.5s -> 38.5s (cyan compressor blast -> wastegate fire jet -> 150K RPM dual-flow climax!)
    #   Hydroelectric Dam: 20.0s -> 36.0s (Francis turbine wicket-gate surge -> full 300 RPM 100 MW cutaway finale!)
    print("[Decode] Loading dynamic slices from both demos...")
    turbo_frames = decode_video_frames(ffmpeg, TURBO_MP4, 22.5, DUR, 540, 960)
    dam_frames = decode_video_frames(ffmpeg, DAM_MP4, 20.0, DUR, 540, 960)
    print(f"[Decode] turbo={len(turbo_frames)} frames, dam={len(dam_frames)} frames")

    # Pipe crisp RGBA->RGB frames directly into FFmpeg (exact 30fps, 1280x720, yuv420p tv bt709)
    enc = subprocess.Popen(
        [
            ffmpeg, "-y", "-v", "warning",
            "-f", "rawvideo", "-vcodec", "rawvideo",
            "-s", f"{BW}x{BH}", "-pix_fmt", "rgb24", "-r", str(FPS),
            "-i", "-",
            "-i", str(OUT_WAV),
            "-vf", "scale=1280:720:flags=lanczos,format=yuv420p",
            "-c:v", "libx264", "-preset", "medium", "-crf", "17",
            "-pix_fmt", "yuv420p", "-color_range", "tv",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
            "-shortest", "-movflags", "+faststart",
            str(OUT_MP4),
        ],
        stdin=subprocess.PIPE,
    )

    try:
        for f in range(TOTAL_FRAMES):
            t = f / float(FPS)
            # Smooth expansion envelope e in [0, 1]:
            #   0.00-2.50 : 0.0 (Duo side-by-side)
            #   2.50-3.40 : cubic ease 0 -> 1 (Video 1 smoothly expands across Video 2's area!)
            #   3.40-14.60: 1.0 (Video 1 fills full 752x640 right stage!)
            #  14.60-15.40: cubic ease 1 -> 0 (Smoothly returns to Duo!)
            #  15.40-16.00: 0.0 (Clean Duo ending)
            if t < 2.5:
                e = 0.0
            elif t < 3.4:
                e = ease_in_out_cubic((t - 2.5) / 0.9)
            elif t < 14.6:
                e = 1.0
            elif t < 15.4:
                e = 1.0 - ease_in_out_cubic((t - 14.6) / 0.8)
            else:
                e = 0.0

            canvas = banner.copy()

            # Video 2 (Hydroelectric Dam): gently shrinks (1.0 -> 0.92), shifts slightly right, and fades out
            v2_op = max(0.0, 1.0 - e * 1.35)
            if v2_op > 0.01:
                s2 = lerp(1.0, 0.92, e)
                w2 = SLOT_R[2] * s2
                h2 = SLOT_R[3] * s2
                x2 = SLOT_R[0] + (SLOT_R[2] - w2) * 0.5 + e * 28.0
                y2 = SLOT_R[1] + (SLOT_R[3] - h2) * 0.5
                df = dam_frames[min(f, len(dam_frames) - 1)]
                paste_rounded_panel(canvas, df, x2, y2, w2, h2, opacity=v2_op, radius=12)

            # Video 1 (Turbocharger): smoothly expands from SLOT_L (360x640) -> SLOT_FULL (752x640)
            # Aspect-preserving center cutaway crop (no stretching!)
            x1 = lerp(SLOT_L[0], SLOT_FULL[0], e)
            y1 = lerp(SLOT_L[1], SLOT_FULL[1], e)
            w1 = lerp(SLOT_L[2], SLOT_FULL[2], e)
            h1 = lerp(SLOT_L[3], SLOT_FULL[3], e)
            tf = turbo_frames[min(f, len(turbo_frames) - 1)]
            cropped_t = crop_cover_interpolated(tf, w1, h1, center_y_frac=lerp(0.50, 0.49, e))
            paste_rounded_panel(canvas, cropped_t, x1, y1, w1, h1, opacity=1.0, radius=int(round(lerp(12, 16, e))))

            enc.stdin.write(canvas.convert("RGB").tobytes())
            if (f + 1) % 120 == 0 or f + 1 == TOTAL_FRAMES:
                print(f"[Render] {f + 1}/{TOTAL_FRAMES} ({100.0 * (f + 1) / TOTAL_FRAMES:.0f}%)", flush=True)
    finally:
        if enc.stdin:
            enc.stdin.close()
        ret = enc.wait()
        if ret != 0:
            raise RuntimeError(f"FFmpeg encode failed ({ret})")

    # Build 6-panel QA sheet covering t=0.5s, 2.2s, 2.93s (mid-expand!), 4.2s (expanded), 10.5s (wastegate), 15.6s (returned duo)
    subprocess.run(
        [
            ffmpeg, "-y", "-v", "error",
            "-i", str(OUT_MP4),
            "-vf", "select='eq(n,15)+eq(n,66)+eq(n,88)+eq(n,126)+eq(n,315)+eq(n,468)',scale=640:360:flags=lanczos,tile=3x2",
            "-frames:v", "1",
            str(QA_SHEET),
        ],
        check=True,
    )

    # Export crisp animated hero GIF for GitHub README (720x405 @ 10fps, 2-pass palette, <5 MB)
    subprocess.run(
        [
            ffmpeg, "-y", "-v", "error",
            "-i", str(OUT_MP4),
            "-filter_complex",
            "[0:v]fps=10,scale=720:405:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3",
            "-loop", "0",
            str(OUT_GIF),
        ],
        check=True,
    )

    probe = subprocess.run(
        [
            ffprobe, "-v", "error",
            "-show_entries", "stream=codec_name,width,height,pix_fmt,color_range,r_frame_rate,nb_frames,sample_rate,channels,duration",
            "-of", "default=noprint_wrappers=1",
            str(OUT_MP4),
        ],
        check=True, capture_output=True, text=True,
    )
    print(f"[DONE] {OUT_MP4} ({OUT_MP4.stat().st_size / (1024 * 1024):.2f} MB)")
    print(f"[DONE] {OUT_GIF} ({OUT_GIF.stat().st_size / (1024 * 1024):.2f} MB)")
    print(probe.stdout)


if __name__ == "__main__":
    main()
