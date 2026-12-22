"""
40.0s 8-bit dark synthwave BGM + Swiss lever escapement (28,800 vph) synchronized SFX synthesizer
- Reuses _shared/audio/synth_core.py
- Outputs 44100Hz 16-bit stereo WAV (target RMS 0.15~0.24, zero peak clipping)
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
    master_limit_and_save_wav,
    render_dark_synthwave_backing,
    synth_metallic_click,
)

DURATION = 40.0


def synth_watch_tick_double(
    rng: np.random.Generator,
    is_tock: bool = False,
    sr: int = SR,
) -> np.ndarray:
    """Tick/tock sound modeling the triple transient of a mechanical watch (Unlock -> Impulse -> Drop/Lock)"""
    dur = 0.055
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    base_f = 4250.0 if not is_tock else 3780.0

    # 1st unlock micro-click (0ms) + 2nd ruby impulse ping (1.8ms) + 3rd drop/lock crisp tick (3.6ms)
    def burst(delay_s: float, freq: float, decay: float, amp: float) -> np.ndarray:
        dt = np.maximum(0.0, t - delay_s)
        mask = (t >= delay_s).astype(np.float64)
        tone = (
            np.sin(2.0 * np.pi * freq * dt) * 0.55
            + np.sin(2.0 * np.pi * freq * 1.63 * dt) * 0.30
            + np.sin(2.0 * np.pi * freq * 2.41 * dt) * 0.15
        )
        return mask * tone * np.exp(-dt * decay) * amp

    click = (
        burst(0.0000, base_f * 0.72, 240.0, 0.35)
        + burst(0.0018, base_f * 1.15, 190.0, 0.55)
        + burst(0.0036, base_f * 1.38, 130.0, 0.90)
    )
    crisp_noise = bandpass(rng.uniform(-1, 1, len(t)), 2800, 9500, sr=sr) * np.exp(-t * 165.0) * 0.40
    return np.tanh((click + crisp_noise) * 1.35)


def synth_ruby_impulse_scrape(rng: np.random.Generator, dur: float = 0.65, sr: int = SR) -> np.ndarray:
    """Slow-mo IMPULSE phase: metal-on-crystal sliding ping as the brass tooth pushes the angled ruby plane"""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    sweep_f = 1850.0 + 1350.0 * (t / dur)
    phase = 2.0 * np.pi * np.cumsum(sweep_f) / sr
    crystal = (
        np.sin(phase) * 0.50
        + np.sin(phase * 1.52) * 0.30
        + np.sin(phase * 2.18) * 0.18
    ) * np.sin(np.pi * np.clip(t / dur, 0.0, 1.0)) ** 0.8 * np.exp(-t * 2.8)
    friction = bandpass(rng.uniform(-1, 1, len(t)), 2400, 7600, sr=sr) * np.exp(-t * 5.2) * 0.25
    return np.tanh((crystal + friction) * 1.25)


def synth_ruby_drop_lock(rng: np.random.Generator, dur: float = 0.28, sr: int = SR) -> np.ndarray:
    """Slow-mo DROP/LOCK impact (20.8s): crisp high-pitched ruby-brass 'TICK' + banking pin ring"""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    ping = (
        np.sin(2.0 * np.pi * 3680.0 * t) * 0.55
        + np.sin(2.0 * np.pi * 5520.0 * t) * 0.35
        + np.sin(2.0 * np.pi * 7410.0 * t) * 0.22
    ) * np.exp(-t * 26.0)
    body = np.sin(2.0 * np.pi * 1240.0 * t) * np.exp(-t * 44.0) * 0.45
    snap = bandpass(rng.uniform(-1, 1, len(t)), 2500, 10500, sr=sr) * np.exp(-t * 95.0) * 0.48
    return np.tanh((ping + body + snap) * 1.45)


def synth_hairspring_resonance(dur: float = 2.4, sr: int = SR) -> np.ndarray:
    """SWING phase (26.5s): subtle resonant sweep depicting blue hairspring energy storage and reversal"""
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    u = t / dur
    # Harmonic resonance rising smoothly to elastic peak (center) and settling back down
    freq = 440.0 + 280.0 * np.sin(np.pi * u)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    env = (np.sin(np.pi * u) ** 1.4) * 0.42
    wave = (np.sin(phase) * 0.65 + np.sin(phase * 2.0) * 0.25 + np.sin(phase * 3.01) * 0.10) * env
    return wave


def opening_decel_beat_times() -> list[tuple[float, int]]:
    """Compute opening beat timestamps (t < 2.95s) synchronized exactly with evalOpeningBeats(t) in timeline.js"""
    events: list[tuple[float, int]] = []
    # 0.00 ~ 1.10s: exact 8.0 Hz (0.125s interval)
    for b in range(9):
        bt = b * 0.125
        if bt < 1.10:
            events.append((bt, b))
    # 1.10 ~ 2.95s: find times where totalBeats(u) = 8.8 + 14.8u - 14.0u^2 + 4.4u^3 crosses integers 9..13
    prev_int = 8
    steps = 3700
    for i in range(1, steps + 1):
        u = i / steps
        tb = 8.8 + 14.8 * u - 14.0 * u * u + 4.4 * u * u * u
        cur_int = int(tb)
        if cur_int > prev_int and cur_int < 14:
            events.append((1.10 + u * 1.85, cur_int))
            prev_int = cur_int
    return events


def generate_soundtrack(output_wav: str) -> None:
    rng = np.random.default_rng(20261220)
    mix = np.zeros((int(SR * DURATION), 2), dtype=np.float64)

    # 1. BPM 90 dark synthwave backing track (1.5s fade-out at end)
    render_dark_synthwave_backing(mix, rng, duration=DURATION, bpm=90.0, fade_out_sec=1.5)

    # 2. Opening (0.00 ~ 2.90s): 8Hz -> smooth slow-mo decelerating watch tick/tock
    for beat_t, beat_idx in opening_decel_beat_times():
        is_tock = (beat_idx % 2) == 1
        atten = 1.0 if beat_t < 1.1 else max(0.45, 1.0 - (beat_t - 1.1) / 2.2)
        pan = -0.18 if not is_tock else 0.18
        add_stereo(mix, beat_t, synth_watch_tick_double(rng, is_tock=is_tock), 0.44 * atten, pan)

    # 3. UNLOCK (4.80s): precision metallic click as cyan impulse pin strikes the pallet fork notch
    add_stereo(mix, 4.80, synth_metallic_click(rng, pitch=2450.0, dur=0.11), 0.56, 0.12)

    # 4. IMPULSE (12.00s): crystal ping as brass tooth slides along the angled ruby impulse plane
    add_stereo(mix, 12.00, synth_ruby_impulse_scrape(rng, dur=0.72), 0.62, -0.10)
    add_stereo(mix, 13.80, synth_metallic_click(rng, pitch=3100.0, dur=0.09), 0.36, -0.05)

    # 5. DROP & LOCK (20.80s): 12° advance complete, crisp high-pitched 'TICK' of exit ruby lock & banking pin impact
    add_stereo(mix, 20.80, synth_ruby_drop_lock(rng, dur=0.30), 0.78, 0.08)

    # 6. SWING (26.50s): elastic energy storage & reversal resonance sweep of balance wheel and blue hairspring
    add_stereo(mix, 26.50, synth_hairspring_resonance(dur=2.6), 0.42, 0.15)
    add_stereo(mix, 30.20, synth_hairspring_resonance(dur=2.2), 0.32, -0.12)

    # 7. ▶ REAL SPEED (34.80 ~ 37.80s): exact 8.0 Hz (0.125s interval, 24 beats) 28,800 vph tick-tock sequence
    for i in range(24):
        beat_t = 34.80 + i * 0.125
        is_tock = (i % 2) == 1
        pan = -0.22 if not is_tock else 0.22
        add_stereo(mix, beat_t, synth_watch_tick_double(rng, is_tock=is_tock), 0.54, pan)

    # 8. Finale (37.80 ~ 39.60s): 8Hz watch pulse fading smoothly with zoom-out
    for i in range(15):
        beat_t = 37.80 + i * 0.125
        fade = max(0.0, 1.0 - (beat_t - 37.80) / 1.95)
        is_tock = (i % 2) == 1
        add_stereo(mix, beat_t, synth_watch_tick_double(rng, is_tock=is_tock), 0.34 * fade, 0.0)

    master_limit_and_save_wav(mix, output_wav, drive=1.62, ceiling=0.92)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Swiss lever escapement 8-bit soundtrack generator")
    parser.add_argument("--out", required=True, help="Output WAV file path")
    args = parser.parse_args()
    generate_soundtrack(args.out)
