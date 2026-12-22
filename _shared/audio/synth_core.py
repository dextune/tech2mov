"""
Shared DSP core for 8-bit dark synthwave BGM and mechanical SFX (_shared/audio)
- Provides reusable filters, drums, synths, mechanical SFX, a master tanh limiter,
  and 44.1kHz 16-bit stereo WAV saving utilities for every project's scripts/generate_audio.py.
"""
from __future__ import annotations

import os
import wave
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100


def lowpass(sig: np.ndarray, cutoff: float, order: int = 3, sr: int = SR) -> np.ndarray:
    nyq = sr * 0.5
    b, a = butter(order, min(0.99, max(0.001, cutoff / nyq)), btype="low")
    return lfilter(b, a, sig)


def bandpass(sig: np.ndarray, lo: float, hi: float, order: int = 2, sr: int = SR) -> np.ndarray:
    nyq = sr * 0.5
    b, a = butter(order, [max(0.001, lo / nyq), min(0.99, hi / nyq)], btype="band")
    return lfilter(b, a, sig)


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_stereo(
    buf: np.ndarray,
    start_sec: float,
    sig: np.ndarray,
    gain: float = 1.0,
    pan: float = 0.0,
    sr: int = SR,
) -> None:
    """Mix a mono signal into stereo buffer (N, 2) using equal-power panning (pan in [-1..+1])."""
    idx = int(round(start_sec * sr))
    if idx >= len(buf) or idx + len(sig) <= 0:
        return
    src_start = max(0, -idx)
    dst_start = max(0, idx)
    length = min(len(sig) - src_start, len(buf) - dst_start)
    if length <= 0:
        return
    chunk = sig[src_start : src_start + length] * gain
    clamped_pan = float(np.clip(pan, -1.0, 1.0))
    lg = np.cos((clamped_pan + 1.0) * np.pi * 0.25)
    rg = np.sin((clamped_pan + 1.0) * np.pi * 0.25)
    buf[dst_start : dst_start + length, 0] += chunk * lg
    buf[dst_start : dst_start + length, 1] += chunk * rg


def synth_kick(dur: float = 0.28, sr: int = SR) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    freq = 135.0 * np.exp(-t * 28.0) + 46.0
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    body = np.sin(phase) * np.exp(-t * 11.0)
    click = np.sin(2.0 * np.pi * 900.0 * t) * np.exp(-t * 140.0) * 0.25
    return np.tanh((body + click) * 1.45)


def synth_snare(rng: np.random.Generator, dur: float = 0.19, sr: int = SR) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    noise = np.repeat(noise[::3], 3)[: len(t)]
    noise = bandpass(noise, 700, 6500, sr=sr) * np.exp(-t * 18.0)
    tone = np.sin(2.0 * np.pi * 190.0 * t) * np.exp(-t * 26.0) * 0.55
    return np.tanh((noise * 0.85 + tone) * 1.2)


def synth_hihat(rng: np.random.Generator, dur: float = 0.055, sr: int = SR) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    return bandpass(noise, 6500, 14000, sr=sr) * np.exp(-t * 55.0) * 0.55


def synth_sub_bass(freq: float, dur: float, sr: int = SR) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    sub = np.sin(2.0 * np.pi * freq * t)
    saw = lowpass((2.0 * ((t * freq) % 1.0) - 1.0) * 0.45, freq * 4.5, sr=sr)
    env = np.minimum(1.0, t / 0.012) * np.exp(-t * 2.2)
    return (sub * 0.85 + saw * 0.55) * env


def synth_pulse_lead(freq: float, dur: float, duty: float = 0.25, sr: int = SR) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    wave_p = np.where(((t * freq) % 1.0) < duty, 1.0, -1.0)
    env = np.minimum(1.0, t / 0.008) * np.exp(-t * 5.5)
    return lowpass(wave_p, 3800, sr=sr) * env


def synth_metallic_click(
    rng: np.random.Generator,
    pitch: float = 1600.0,
    dur: float = 0.08,
    sr: int = SR,
) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    ring = (
        np.sin(2 * np.pi * pitch * t) * 0.5
        + np.sin(2 * np.pi * pitch * 1.47 * t) * 0.35
        + np.sin(2 * np.pi * pitch * 2.31 * t) * 0.25
    ) * np.exp(-t * 48.0)
    noise = bandpass(rng.uniform(-1, 1, len(t)), 1500, 7000, sr=sr) * np.exp(-t * 65.0) * 0.5
    return np.tanh((ring + noise) * 1.5)


def synth_gas_hiss(rng: np.random.Generator, dur: float = 1.5, sr: int = SR) -> np.ndarray:
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    hiss = bandpass(rng.uniform(-1, 1, len(t)), 900, 4200, sr=sr)
    env = np.sin(np.pi * np.clip(t / max(1e-4, dur), 0, 1)) ** 0.7
    return hiss * env * 0.45


def render_dark_synthwave_backing(
    mix: np.ndarray,
    rng: np.random.Generator,
    duration: float = 40.0,
    bpm: float = 90.0,
    fade_out_sec: float = 1.5,
    sr: int = SR,
) -> None:
    """Synthesize the standard BPM 90 8-bit dark synthwave backing track into mix buffer."""
    beat = 60.0 / bpm
    step16 = beat / 4.0
    total_steps = int(duration / step16)

    bass_prog = [31, 31, 31, 31, 29, 29, 27, 29]
    arp_notes = [
        [55, 58, 62, 67, 62, 58, 55, 62],
        [53, 57, 60, 65, 60, 57, 53, 60],
        [51, 55, 58, 63, 58, 55, 51, 58],
        [50, 53, 57, 62, 57, 53, 50, 57],
    ]

    kick_w = synth_kick(sr=sr)
    snare_w = synth_snare(rng, sr=sr)
    hh_w = synth_hihat(rng, sr=sr)
    fade_start = max(0.0, duration - fade_out_sec)

    for step in range(total_steps):
        t = step * step16
        bar = (step // 16) % 4
        s_in_bar = step % 16
        fade = 1.0 if t < fade_start else max(0.0, (duration - t) / max(0.01, fade_out_sec))

        if s_in_bar in (0, 6, 8, 14):
            gain = 0.58 if s_in_bar in (0, 8) else 0.34
            add_stereo(mix, t, kick_w, gain * fade, 0.0, sr=sr)

        if t >= 2.6 and s_in_bar in (4, 12):
            add_stereo(mix, t, snare_w, 0.36 * fade, 0.05, sr=sr)

        if s_in_bar % 2 == 0:
            add_stereo(
                mix,
                t,
                hh_w,
                (0.14 if s_in_bar % 4 == 0 else 0.09) * fade,
                -0.18 if s_in_bar % 4 == 0 else 0.18,
                sr=sr,
            )
            midi = bass_prog[(step // 8) % len(bass_prog)] + (12 if s_in_bar in (6, 14) else 0)
            add_stereo(mix, t, synth_sub_bass(midi_to_hz(midi), step16 * 1.85, sr=sr), 0.42 * fade, 0.0, sr=sr)

        if t >= 1.2 and s_in_bar % 2 == 0:
            note = arp_notes[bar][(s_in_bar // 2) % 8]
            duty = 0.25 if bar % 2 == 0 else 0.18
            pan = -0.35 if (step % 4 == 0) else 0.35
            add_stereo(mix, t, synth_pulse_lead(midi_to_hz(note), step16 * 1.4, duty=duty, sr=sr), 0.13 * fade, pan, sr=sr)


def master_limit_and_save_wav(
    mix: np.ndarray,
    output_wav: str,
    drive: float = 1.25,
    ceiling: float = 0.92,
    sr: int = SR,
) -> dict[str, float]:
    """Apply master tanh soft limiter, save as 16-bit stereo WAV, and return output metrics."""
    peak_raw = float(np.max(np.abs(mix)))
    if peak_raw > 0:
        limited = np.tanh(mix / max(peak_raw, 1.0) * drive) * ceiling
    else:
        limited = mix

    pcm = (np.clip(limited, -1.0, 1.0) * 32767.0).astype(np.int16)
    os.makedirs(os.path.dirname(os.path.abspath(output_wav)), exist_ok=True)
    with wave.open(output_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())

    norm = pcm.astype(np.float32) / 32768.0
    peak_out = float(np.max(np.abs(norm))) if len(norm) else 0.0
    rms_out = float(np.sqrt(np.mean(norm ** 2))) if len(norm) else 0.0
    dur_out = len(pcm) / float(sr)
    print(f"[audio] Saved: {output_wav} ({dur_out:.2f}s, {sr}Hz 2ch, peak={peak_out:.3f}, RMS={rms_out:.3f})")
    return {"duration": dur_out, "peak": peak_out, "rms": rms_out}
