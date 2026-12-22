"""
8-bit dark synthwave BGM + physically accurate turbocharger SFX synthesizer (v2.0)
- Uses _shared/audio/synth_core.py for BPM 90 backing, tanh limiter & 44.1kHz stereo WAV export
- Physically accurate SFX:
  * Rising/falling turbine & compressor spool whine
  * Cast-iron exhaust manifold pulses & radial-inflow gas rush
  * Smooth CHRA hydrodynamic bearing hum
  * Clean centrifugal intake air suction whoosh
  * Hot-side internal wastegate flapper clack + high-pressure EXHAUST BYPASS ROAR/HISS (zero BOV flutter!)
"""
from __future__ import annotations

import argparse
import os
import sys
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from _shared.audio.synth_core import (
    SR,
    add_stereo,
    bandpass,
    lowpass,
    master_limit_and_save_wav,
    render_dark_synthwave_backing,
    synth_gas_hiss,
    synth_metallic_click,
)


def synth_turbo_whine(dur: float, f0: float, f1: float, sr: int = SR) -> np.ndarray:
    """High-pitched spinning turbine/compressor spool whistle sweep."""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    freq = np.linspace(f0, f1, len(t))
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    tone = np.sin(phase) * 0.55 + np.sin(phase * 2.02) * 0.22
    env = np.sin(np.pi * np.clip(t / max(1e-4, dur), 0, 1)) ** 0.45
    return tone * env * 0.28


def synth_exhaust_pulse(rng: np.random.Generator, dur: float = 0.24, sr: int = SR) -> np.ndarray:
    """Deep low-mid cast-iron exhaust gas rumble pulse."""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    rumble = lowpass(rng.uniform(-1, 1, len(t)), 280.0, sr=sr)
    sub = np.sin(2.0 * np.pi * (88.0 * np.exp(-t * 6.0) + 48.0) * t)
    env = np.minimum(1.0, t / 0.015) * np.exp(-t * 7.5)
    return np.tanh((rumble * 1.1 + sub * 0.7) * 1.4) * env


def synth_wastegate_bypass_roar(rng: np.random.Generator, dur: float = 1.6, sr: int = SR) -> np.ndarray:
    """
    Physically accurate hot-side internal wastegate exhaust bypass roar/hiss
    (steady high-pressure choked exhaust flow merging into downpipe — NO cold-side BOV flutter).
    """
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    raw = rng.uniform(-1, 1, len(t))
    mid_roar = bandpass(raw, 420.0, 2100.0, sr=sr) * 0.65
    choked_hiss = bandpass(raw, 2400.0, 6200.0, sr=sr) * 0.42
    env = np.minimum(1.0, t / 0.14) * np.minimum(1.0, (dur - t) / 0.25)
    return np.tanh((mid_roar + choked_hiss) * 1.35) * env * 0.52


def synth_bearing_hum(dur: float, freq: float = 165.0, sr: int = SR) -> np.ndarray:
    """Smooth metallic shaft-on-oil-film resonance."""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    sig = np.sin(2.0 * np.pi * freq * t) * 0.5 + np.sin(2.0 * np.pi * freq * 1.5 * t) * 0.25
    env = np.sin(np.pi * np.clip(t / max(1e-4, dur), 0, 1)) ** 0.5
    return sig * env * 0.22


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize turbocharger v2.0 8-bit BGM & accurate SFX soundtrack")
    parser.add_argument("--out", required=True, help="Output WAV file path")
    parser.add_argument("--duration", type=float, default=40.0, help="Track duration in seconds")
    args = parser.parse_args()

    dur = float(args.duration)
    rng = np.random.default_rng(20261222)
    mix = np.zeros((int(round(dur * SR)), 2), dtype=np.float32)

    # Base BPM 90 dark synthwave bed
    render_dark_synthwave_backing(mix, rng, duration=dur, bpm=90.0, fade_out_sec=1.5)

    # Act 1 (0.0–3.0s): High-RPM spool hook -> smooth pitch drop into slow-mo
    add_stereo(mix, 0.05, synth_turbo_whine(1.6, 1400.0, 2700.0), gain=0.60, pan=0.0)
    add_stereo(mix, 1.45, synth_turbo_whine(1.5, 2700.0, 480.0), gain=0.56, pan=-0.1)
    add_stereo(mix, 0.10, synth_gas_hiss(rng, 2.1), gain=0.22, pan=-0.3)

    # Shot 2 EXHAUST (3.0–9.0s): Left-panned cast-iron manifold pulses & gas rush
    for i, tp in enumerate(np.arange(3.15, 8.8, 0.85)):
        add_stereo(mix, float(tp), synth_exhaust_pulse(rng, 0.34), gain=0.45 if i % 2 == 0 else 0.32, pan=-0.55)
    add_stereo(mix, 3.2, synth_gas_hiss(rng, 5.2), gain=0.24, pan=-0.5)

    # Shot 3 TURBINE (9.0–16.0s): Radial-inflow blade resonance & exhaust rush
    add_stereo(mix, 9.1, synth_turbo_whine(6.4, 520.0, 980.0), gain=0.35, pan=-0.45)
    add_stereo(mix, 9.6, synth_metallic_click(rng, pitch=1480.0, dur=0.14), gain=0.38, pan=-0.4)
    add_stereo(mix, 12.6, synth_exhaust_pulse(rng, 0.42), gain=0.36, pan=-0.5)

    # Shot 4 SHAFT / CHRA (16.0–22.5s): Centered hydrodynamic bearing hum & oil pulse
    add_stereo(mix, 16.1, synth_bearing_hum(6.0, freq=174.0), gain=0.55, pan=0.0)
    for tp in np.arange(16.6, 22.0, 1.3):
        add_stereo(mix, float(tp), synth_metallic_click(rng, pitch=2100.0, dur=0.06), gain=0.20, pan=0.0)

    # Shot 5 COMPRESSOR (22.5–28.8s): Right-panned cold intake air suction & billet spin whine
    add_stereo(mix, 22.6, synth_gas_hiss(rng, 5.8), gain=0.34, pan=0.55)
    add_stereo(mix, 22.8, synth_turbo_whine(5.6, 760.0, 1480.0), gain=0.38, pan=0.5)

    # Shot 6 BOOST + WASTEGATE (28.8–34.8s): Mechanical flapper crack + steady hot exhaust bypass roar
    add_stereo(mix, 29.45, synth_metallic_click(rng, pitch=1180.0, dur=0.12), gain=0.54, pan=-0.35)
    add_stereo(mix, 29.7, synth_wastegate_bypass_roar(rng, 4.4), gain=0.66, pan=-0.4)

    # Act 3 150K RPM STROBE (34.8–40.0s): Full-boost scream + steady wastegate bleed + clean spool down
    add_stereo(mix, 34.8, synth_turbo_whine(2.6, 1550.0, 3150.0), gain=0.72, pan=0.0)
    add_stereo(mix, 35.8, synth_wastegate_bypass_roar(rng, 1.6), gain=0.46, pan=-0.3)
    add_stereo(mix, 37.5, synth_turbo_whine(2.2, 2950.0, 620.0), gain=0.46, pan=0.0)

    master_limit_and_save_wav(mix, args.out, drive=1.25, ceiling=0.92, sr=SR)


if __name__ == "__main__":
    main()
