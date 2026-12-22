"""
8-bit dark synthwave BGM + synchronized HDD mechanical/magnetic SFX synthesizer
- Uses core/audio/synth_core.py for BPM 90 backing, tanh limiter & 44.1kHz stereo WAV export
- Adds 7,200 RPM brushless spindle hum, laminar air-bearing whoosh, Lorentz VCM seek clicks,
  TMR quantum-tunnel read pings, and inductive write flux flip pulses
"""
from __future__ import annotations

import argparse
import os
import sys
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from core.audio.synth_core import (
    SR,
    add_stereo,
    lowpass,
    master_limit_and_save_wav,
    render_dark_synthwave_backing,
    synth_gas_hiss,
    synth_metallic_click,
)


def synth_spindle_hum(dur: float, f0: float = 120.0, f1: float = 120.0, sr: int = SR) -> np.ndarray:
    """Smooth brushless 7,200 RPM (120 Hz fundamental) spindle motor whine."""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    freq = np.linspace(f0, f1, len(t))
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    sig = np.sin(phase) * 0.55 + np.sin(phase * 3.0) * 0.22 + np.sin(phase * 6.0) * 0.12
    env = np.sin(np.pi * np.clip(t / max(1e-4, dur), 0, 1)) ** 0.4
    return sig * env * 0.24


def synth_vcm_seek(rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """Crisp Lorentz voice-coil actuator seek chatter."""
    t = np.linspace(0, 0.06, int(sr * 0.06), endpoint=False)
    click = synth_metallic_click(rng, pitch=1550.0, dur=0.06, sr=sr)
    thump = np.sin(2 * np.pi * 240.0 * t) * np.exp(-t * 55.0) * 0.45
    return np.tanh((click * 0.8 + thump) * 1.3)


def synth_write_flux(dur: float = 0.24, sr: int = SR) -> np.ndarray:
    """Low inductive electromagnetic coil pulse flipping PMR domain."""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    f = 420.0 * np.exp(-t * 7.0) + 110.0
    sig = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 9.0)
    return np.tanh(sig * 1.5) * 0.42


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize HDD read/write 8-bit BGM & SFX soundtrack")
    parser.add_argument("--out", required=True, help="Output WAV file path")
    parser.add_argument("--duration", type=float, default=40.0, help="Track duration in seconds")
    args = parser.parse_args()

    dur = float(args.duration)
    rng = np.random.default_rng(20261222)
    mix = np.zeros((int(round(dur * SR)), 2), dtype=np.float32)

    render_dark_synthwave_backing(mix, rng, duration=dur, bpm=90.0, fade_out_sec=1.5)

    # Act 1 (0.0–3.0s): Spindle spinning at 120 Hz -> smooth drop into slow-mo
    add_stereo(mix, 0.05, synth_spindle_hum(2.8, 240.0, 120.0), gain=0.65, pan=0.0)

    # Shot 2 SPIN (3.0–8.5s): Steady brushless spindle hum
    add_stereo(mix, 3.1, synth_spindle_hum(5.2, 120.0, 120.0), gain=0.58, pan=-0.2)

    # Shot 3 FLOAT (8.5–15.0s): Laminar cyan air-bearing wedge whoosh
    add_stereo(mix, 8.6, synth_gas_hiss(rng, 6.1), gain=0.36, pan=0.0)

    # Shot 4 SEEK (15.0–21.5s): Sharp Voice Coil Motor seek clicks
    for tp in (16.05, 16.9, 17.7, 18.6, 19.5, 20.2):
        add_stereo(mix, tp, synth_vcm_seek(rng), gain=0.48, pan=0.35)

    # Shot 5 READ (21.5–28.0s): Crisp TMR quantum-tunnel read pings
    for i, tp in enumerate(np.arange(22.0, 27.6, 0.65)):
        pitch = 2200.0 if i % 2 == 0 else 1650.0
        add_stereo(mix, float(tp), synth_metallic_click(rng, pitch=pitch, dur=0.05), gain=0.32, pan=0.15)

    # Shot 6 WRITE (28.0–34.8s): Inductive coil flux flip pulses through SUL mirror
    for tp in np.arange(28.9, 34.0, 0.95):
        add_stereo(mix, float(tp), synth_write_flux(0.28), gain=0.56, pan=-0.2)

    # Act 3 7200 RPM STROBE (34.8–40.0s): High-speed spindle + rapid VCM chatter + clean spool down
    add_stereo(mix, 34.8, synth_spindle_hum(2.6, 180.0, 260.0), gain=0.62, pan=0.0)
    for tp in np.arange(35.0, 37.3, 0.28):
        add_stereo(mix, float(tp), synth_vcm_seek(rng), gain=0.30, pan=0.25)
    add_stereo(mix, 37.4, synth_spindle_hum(2.3, 240.0, 95.0), gain=0.52, pan=0.0)

    master_limit_and_save_wav(mix, args.out, drive=1.25, ceiling=0.92, sr=SR)


if __name__ == "__main__":
    main()
