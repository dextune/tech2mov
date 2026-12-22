"""
4-stroke engine (four-stroke-engine) 40.0s 8-bit dark synthwave BGM + synchronized mechanical SFX synthesizer
- Reuses _shared/audio/synth_core.py
- Target spec: 44100Hz 16-bit Stereo WAV, recommended RMS 0.15-0.24, zero peak clipping, no mid-track silence
"""
from __future__ import annotations

import argparse
from pathlib import Path
import sys
import numpy as np

WORKSPACE_ROOT = Path(__file__).resolve().parents[3]
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))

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

DURATION = 40.0


def synth_engine_pulse(freq_hz: float, dur: float = 0.045, grit: float = 0.35, sr: int = SR) -> np.ndarray:
    """Single-cylinder engine combustion pulse (low-end punch + 8-bit exhaust crackle)"""
    n = max(1, int(sr * dur))
    t = np.linspace(0, dur, n, endpoint=False)
    f = freq_hz * (1.25 * np.exp(-t * 45.0) + 0.85)
    phase = 2.0 * np.pi * np.cumsum(f) / sr
    sub = np.sin(phase)
    sq = np.sign(np.sin(phase * 2.0)) * grit
    env = np.minimum(1.0, t / 0.004) * np.exp(-t * 32.0)
    return lowpass(np.tanh((sub * 0.85 + sq * 0.45) * 1.4), 1200.0, sr=sr) * env


def synth_intake_whoosh(rng: np.random.Generator, dur: float = 2.2, sr: int = SR) -> np.ndarray:
    """Low-frequency swept whoosh for intake valve opening and air-fuel charge inflow"""
    n = int(sr * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.uniform(-1.0, 1.0, n)
    air = bandpass(noise, 320.0, 1900.0, order=2, sr=sr)
    whistle = np.sin(2.0 * np.pi * np.cumsum(260.0 + 180.0 * np.sin(np.pi * t / dur)) / sr) * 0.14
    env = (np.sin(np.pi * np.clip(t / dur, 0.0, 1.0)) ** 0.75)
    return (air * 0.62 + whistle) * env


def synth_compression_rise(dur: float = 4.8, sr: int = SR) -> np.ndarray:
    """Compression stroke pressure tension riser (low-end hum + rising harmonics)"""
    n = int(sr * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    u = t / max(1e-4, dur)
    freq = 68.0 + 150.0 * (u ** 1.7)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    wave = np.sin(phase) * 0.65 + np.sin(phase * 2.0) * 0.25 + np.where(((phase / (2 * np.pi)) % 1.0) < 0.25, 0.18, -0.18)
    env = (u ** 0.8) * np.minimum(1.0, (1.0 - u) / 0.08 + 0.25)
    return lowpass(wave, 1600.0, sr=sr) * env * 0.55


def synth_electric_spark(rng: np.random.Generator, dur: float = 0.65, sr: int = SR) -> np.ndarray:
    """Spark plug high-voltage electric arc zap (sharp crack + high-frequency buzz)"""
    n = int(sr * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    noise = rng.uniform(-1.0, 1.0, n)
    crack = bandpass(noise, 2800.0, 11500.0, order=2, sr=sr)
    # 8-bit sizzling arc modulation
    am = 0.5 + 0.5 * np.sign(np.sin(2.0 * np.pi * (48.0 + 25.0 * np.sin(t * 20.0)) * t))
    zap_tone = np.sin(2.0 * np.pi * (2400.0 * np.exp(-t * 8.0) + 950.0) * t) * 0.35
    env = np.minimum(1.0, t / 0.006) * np.exp(-t * 3.8)
    return np.tanh((crack * (0.65 + 0.65 * am) + zap_tone) * 1.6) * env


def synth_slowmo_combustion_boom(rng: np.random.Generator, dur: float = 2.8, sr: int = SR) -> np.ndarray:
    """Slow-motion combustion explosion deep sub boom + low-end rumble"""
    n = int(sr * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    freq = 128.0 * np.exp(-t * 2.6) + 34.0
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    sub = np.sin(phase) * np.exp(-t * 1.15)
    rumble = lowpass(rng.uniform(-1.0, 1.0, n), 380.0, sr=sr) * np.exp(-t * 1.45) * 0.85
    attack = bandpass(rng.uniform(-1.0, 1.0, n), 600.0, 3200.0, sr=sr) * np.exp(-t * 12.0) * 0.55
    env = np.minimum(1.0, t / 0.025)
    return np.tanh((sub * 1.05 + rumble + attack) * 1.35) * env


def synth_realtime_engine_roar(rng: np.random.Generator, dur: float = 3.2, sr: int = SR) -> np.ndarray:
    """Act 3 REAL SPEED (4 -> 50 Hz continuous ramp-up) single-cylinder 6,000 RPM engine roar"""
    n = int(sr * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    t_ramp = 1.2
    # Firing frequency (Hz): ramp up 4 Hz -> 50 Hz then hold
    f_fire = np.where(t < t_ramp, 4.0 + (50.0 - 4.0) * (t / t_ramp), 50.0)
    phase = 2.0 * np.pi * np.cumsum(f_fire) / sr
    # 50Hz fundamental combustion + 100Hz 2nd crank harmonic + exhaust crackle
    pulse = np.maximum(0.0, np.sin(phase)) ** 3.0
    body = np.sin(phase) * 0.65 + np.sin(phase * 2.0) * 0.42 + np.sin(phase * 3.0) * 0.22
    noise = bandpass(rng.uniform(-1.0, 1.0, n), 220.0, 2600.0, sr=sr) * (0.25 + 0.55 * pulse)
    fade_in = np.minimum(1.0, t / 0.12)
    fade_out = np.where(t > dur - 0.35, np.clip((dur - t) / 0.35, 0.0, 1.0), 1.0)
    return lowpass(np.tanh((body * 0.72 + noise * 0.65) * 1.3), 2400.0, sr=sr) * fade_in * fade_out


def generate_soundtrack(output_wav: str) -> None:
    rng = np.random.default_rng(20261220)
    mix = np.zeros((int(SR * DURATION), 2), dtype=np.float64)

    # 1. Standard BPM 90 8-bit dark synthwave backing track
    render_dark_synthwave_backing(mix, rng, duration=DURATION, bpm=90.0, fade_out_sec=1.6)

    # 2. Act 1 opening hook (0.00-2.60s): 6-cycle engine pulses decelerating from high speed to TDC stop
    # cycles(t) = 6 * (1 - (1 - t/2.6)^3) -> invert firing time (k + 0.5)
    for k in range(6):
        c_fire = k + 0.5
        u = 1.0 - max(0.0, 1.0 - c_fire / 6.0) ** (1.0 / 3.0)
        t_fire = u * 2.6
        add_stereo(mix, t_fire, synth_engine_pulse(92.0 - k * 6.0, 0.075), 0.36, 0.0)
    add_stereo(mix, 2.58, synth_metallic_click(rng, 1320.0, 0.09), 0.28, 0.0)

    # 3. Act 2 INTAKE (3.00-10.50s): intake cam tap click + air-fuel mixture intake whoosh
    add_stereo(mix, 3.25, synth_metallic_click(rng, 1620.0, 0.08), 0.34, -0.22)
    add_stereo(mix, 4.20, synth_intake_whoosh(rng, 2.6), 0.44, -0.25)
    add_stereo(mix, 7.05, synth_metallic_click(rng, 1480.0, 0.07), 0.24, -0.18)

    # 4. Act 2 COMPRESS (10.50-17.50s): intake valve close click + compression pressure riser
    add_stereo(mix, 10.65, synth_metallic_click(rng, 1780.0, 0.09), 0.38, -0.12)
    add_stereo(mix, 11.50, synth_compression_rise(5.4), 0.42, 0.0)

    # 5. Act 2 POWER (17.50-27.00s): spark plug electric arc zap (18.2s) -> deep slow-mo explosion boom (19.2s) -> crank drive click
    add_stereo(mix, 17.75, synth_electric_spark(rng, 0.55), 0.46, 0.0)
    add_stereo(mix, 18.20, synth_electric_spark(rng, 0.85), 0.62, 0.05)
    add_stereo(mix, 19.20, synth_slowmo_combustion_boom(rng, 3.2), 0.78, 0.0)
    add_stereo(mix, 24.00, synth_metallic_click(rng, 980.0, 0.12), 0.30, 0.12)

    # 6. Act 2 EXHAUST (27.00-34.80s): exhaust cam open click + hot exhaust gas hiss (28.5s) + 2:1 gear mesh
    add_stereo(mix, 27.30, synth_metallic_click(rng, 1680.0, 0.09), 0.36, 0.24)
    add_stereo(mix, 28.50, synth_gas_hiss(rng, 2.5), 0.52, 0.28)
    add_stereo(mix, 32.10, synth_metallic_click(rng, 1920.0, 0.08), 0.28, -0.15)
    add_stereo(mix, 33.40, synth_metallic_click(rng, 1520.0, 0.08), 0.26, 0.15)

    # 7. Act 3 REAL SPEED (34.80-37.80s): 4 -> 50Hz continuous engine roar + 50Hz pulse layer
    add_stereo(mix, 34.80, synth_realtime_engine_roar(rng, 3.15), 0.64, 0.0)
    # 50Hz high-speed combustion pulses (36.00..37.76s, 0.02s interval)
    t_p = 36.00
    while t_p < 37.76:
        add_stereo(mix, t_p, synth_engine_pulse(105.0, 0.022, grit=0.45), 0.22, 0.0)
        t_p += 0.020

    # 8. Finale deceleration settle (37.80-39.50s): smooth deceleration pulses + mechanical settle click
    for k, dt_s in enumerate([0.12, 0.28, 0.52, 0.86, 1.32]):
        add_stereo(mix, 37.80 + dt_s, synth_engine_pulse(86.0 - k * 8.0, 0.08), 0.30 * (1.0 - k * 0.14), 0.0)
    add_stereo(mix, 39.35, synth_metallic_click(rng, 1260.0, 0.11), 0.32, 0.0)

    master_limit_and_save_wav(mix, output_wav, drive=1.22, ceiling=0.90)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate 4-stroke engine 8-bit soundtrack & synchronized SFX")
    parser.add_argument("--out", required=True, help="Output WAV path")
    args = parser.parse_args()
    generate_soundtrack(args.out)
