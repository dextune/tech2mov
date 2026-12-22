"""
40.0s 8-bit dark synthwave BGM + horological ruby-on-brass micro-impact tick-tock SFX synthesizer
- Uses core/audio/synth_core.py for BPM 90 backing, tanh limiter & 44.1kHz stereo WAV export
- Act 1 (0.0-3.0s): Crisp real-time 8 beats/sec (125 ms) tick-tock cadence -> decelerates into slow-mo
- Act 2 (3.0-34.8s):
    * 10.5s UNLOCK tap (subtle impulse-pin-meets-fork-slot click)
    * 18.5s IMPULSE glide (soft brass-on-ruby crystalline shimmer)
    * 27.1s DROP lock impact (resonant ruby pallet + banking pin dual-click)
- Act 3 (34.8-37.6s): Exact 8 beats/sec (125.0 ms interval) authentic alternating TICK/TOCK!
"""
import argparse
from pathlib import Path
import sys
import numpy as np

WORKSPACE_ROOT = Path(__file__).resolve().parents[3]
sys.dont_write_bytecode = True
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

from core.audio.synth_core import (
    SR,
    add_stereo,
    bandpass,
    master_limit_and_save_wav,
    render_dark_synthwave_backing,
    synth_metallic_click,
)

DURATION = 40.0


def synth_watch_tick(rng: np.random.Generator, is_tick: bool = True, dur: float = 0.055) -> np.ndarray:
    """Authentic composite Swiss lever micro-impact cluster (unlock -> drop/lock ruby -> banking tap)."""
    n = int(SR * dur)
    out = np.zeros(n, dtype=np.float64)
    base_f = 3450.0 if is_tick else 3050.0
    t = np.linspace(0, dur, n, endpoint=False)

    # 1) Tiny unlock tap at 0ms
    out += np.sin(2 * np.pi * (base_f * 1.18) * t) * np.exp(-t * 240.0) * 0.25
    # 2) Main ruby drop/lock impact at 8ms
    t2 = np.maximum(0.0, t - 0.008)
    m2 = (t >= 0.008).astype(np.float64)
    ruby = (
        np.sin(2 * np.pi * base_f * t2) * 0.65
        + np.sin(2 * np.pi * (base_f * 1.63) * t2) * 0.35
    ) * np.exp(-t2 * 135.0) * m2
    noise = bandpass(rng.uniform(-1, 1, n), 2400, 9500) * np.exp(-t2 * 180.0) * m2 * 0.42
    # 3) Banking pin stop at 15ms
    t3 = np.maximum(0.0, t - 0.015)
    m3 = (t >= 0.015).astype(np.float64)
    bank = np.sin(2 * np.pi * (base_f * 0.82) * t3) * np.exp(-t3 * 190.0) * m3 * 0.28

    return np.tanh((out + ruby + noise + bank) * 1.45)


def generate_soundtrack(output_wav: str) -> None:
    rng = np.random.default_rng(28800)
    mix = np.zeros((int(SR * DURATION), 2), dtype=np.float64)

    render_dark_synthwave_backing(mix, rng, duration=DURATION, bpm=90.0)

    # Act 1: 8 beats/sec (0.125s) crisp tick-tock hook
    t = 0.06
    idx = 0
    while t < 1.25:
        add_stereo(mix, t, synth_watch_tick(rng, is_tick=(idx % 2 == 0)), 0.50, -0.10 if idx % 2 == 0 else 0.10)
        t += 0.125
        idx += 1

    # Deceleration ticks into slow-mo zoom
    for dt_k, pan in [(1.55, -0.08), (2.10, 0.08), (2.72, -0.05)]:
        add_stereo(mix, dt_k, synth_watch_tick(rng, is_tick=(pan < 0)), 0.45, pan)

    # Act 2 causal synced micro-SFX
    # Shot 3 UNLOCK: subtle pin-hits-fork click
    add_stereo(mix, 10.65, synth_metallic_click(rng, 2400.0, 0.07), 0.42, -0.08)
    # Shot 3 recoil detent tick
    add_stereo(mix, 14.20, synth_metallic_click(rng, 3100.0, 0.05), 0.32, -0.15)
    # Shot 4 IMPULSE: ruby-to-club-tooth crystalline push
    add_stereo(mix, 18.70, synth_metallic_click(rng, 2850.0, 0.09), 0.44, 0.12)
    add_stereo(mix, 22.80, synth_metallic_click(rng, 3300.0, 0.06), 0.34, 0.16)
    # Shot 5 DROP: sharp exit ruby lock + banking stop impact (matches t=27.0-28.5s)
    add_stereo(mix, 27.15, synth_watch_tick(rng, is_tick=True, dur=0.085), 0.72, 0.18)

    # Act 3: Exact 8.0 beats/sec (125.0 ms interval) authentic alternating TICK/TOCK!
    t = 34.80
    idx = 0
    while t < 38.80:
        gain = 0.56 if t < 37.60 else 0.34 * max(0.0, 1.0 - (t - 37.60) / 1.2)
        add_stereo(mix, t, synth_watch_tick(rng, is_tick=(idx % 2 == 0)), gain, -0.12 if idx % 2 == 0 else 0.12)
        t += 0.125
        idx += 1

    master_limit_and_save_wav(mix, output_wav)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate 8-bit soundtrack & Swiss lever escapement SFX")
    parser.add_argument("--out", required=True, help="Output WAV path")
    args = parser.parse_args()
    generate_soundtrack(args.out)
