"""
40.0s 8-bit dark synthwave BGM + automatic rifle mechanical SFX synthesizer
- Requires Python 3.10+ / numpy / scipy
- Outputs 44100Hz stereo 16-bit WAV
"""
import argparse
import os
import wave
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100
DURATION = 40.0
N_SAMPLES = int(SR * DURATION)


def lowpass(sig: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    b, a = butter(order, min(0.99, cutoff / nyq), btype="low")
    return lfilter(b, a, sig)


def bandpass(sig: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    nyq = SR * 0.5
    b, a = butter(order, [max(0.001, lo / nyq), min(0.99, hi / nyq)], btype="band")
    return lfilter(b, a, sig)


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_stereo(buf: np.ndarray, start_sec: float, sig: np.ndarray, gain: float = 1.0, pan: float = 0.0) -> None:
    """pan in [-1 (L), +1 (R)]"""
    idx = int(start_sec * SR)
    if idx >= len(buf) or idx + len(sig) <= 0:
        return
    src_start = max(0, -idx)
    dst_start = max(0, idx)
    length = min(len(sig) - src_start, len(buf) - dst_start)
    if length <= 0:
        return
    chunk = sig[src_start : src_start + length] * gain
    lg = np.cos((pan + 1.0) * np.pi * 0.25)
    rg = np.sin((pan + 1.0) * np.pi * 0.25)
    buf[dst_start : dst_start + length, 0] += chunk * lg
    buf[dst_start : dst_start + length, 1] += chunk * rg


def synth_kick(dur: float = 0.28) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    freq = 135.0 * np.exp(-t * 28.0) + 46.0
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    body = np.sin(phase) * np.exp(-t * 11.0)
    click = np.sin(2.0 * np.pi * 900.0 * t) * np.exp(-t * 140.0) * 0.25
    return np.tanh((body + click) * 1.45)


def synth_snare(rng: np.random.Generator, dur: float = 0.19) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    # 8-bit crunch texture (emulates sample downsampling)
    noise = np.repeat(noise[::3], 3)[: len(t)]
    noise = bandpass(noise, 700, 6500) * np.exp(-t * 18.0)
    tone = np.sin(2.0 * np.pi * 190.0 * t) * np.exp(-t * 26.0) * 0.55
    return np.tanh((noise * 0.85 + tone) * 1.2)


def synth_hihat(rng: np.random.Generator, dur: float = 0.055) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    noise = bandpass(noise, 6500, 14000) * np.exp(-t * 55.0)
    return noise * 0.55


def synth_sub_bass(freq: float, dur: float) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    # Heavy sine sub + lightly harmonic low-pass sawtooth (reproduces reference 40-65Hz energy!)
    sub = np.sin(2.0 * np.pi * freq * t)
    saw = (2.0 * ((t * freq) % 1.0) - 1.0) * 0.45
    saw = lowpass(saw, freq * 4.5)
    env = np.minimum(1.0, t / 0.012) * np.exp(-t * 2.2)
    return (sub * 0.85 + saw * 0.55) * env


def synth_pulse_lead(freq: float, dur: float, duty: float = 0.25) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    wave_p = np.where(((t * freq) % 1.0) < duty, 1.0, -1.0)
    env = np.minimum(1.0, t / 0.008) * np.exp(-t * 5.5)
    return lowpass(wave_p, 3800) * env


def synth_metallic_click(rng: np.random.Generator, pitch: float = 1600.0, dur: float = 0.08) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    ring = (
        np.sin(2 * np.pi * pitch * t) * 0.5
        + np.sin(2 * np.pi * pitch * 1.47 * t) * 0.35
        + np.sin(2 * np.pi * pitch * 2.31 * t) * 0.25
    ) * np.exp(-t * 48.0)
    noise = bandpass(rng.uniform(-1, 1, len(t)), 1500, 7000) * np.exp(-t * 65.0) * 0.5
    return np.tanh((ring + noise) * 1.5)


def synth_gunshot(rng: np.random.Generator, slowmo: bool = False) -> np.ndarray:
    dur = 1.65 if slowmo else 0.24
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    if slowmo:
        # Ultra-slow heavy explosion low-end + pressure expansion rumble
        boom = np.sin(2 * np.pi * (85 * np.exp(-t * 4.5) + 34) * t) * np.exp(-t * 2.4)
        rumble = lowpass(noise, 480) * np.exp(-t * 2.1) * 0.9
        crack = bandpass(noise, 400, 2200) * np.exp(-t * 7.5) * 0.55
        return np.tanh((boom * 0.95 + rumble + crack) * 1.35)
    else:
        # Sharp real-time rifle gunshot
        crack = bandpass(noise, 600, 6800) * np.exp(-t * 24.0)
        punch = np.sin(2 * np.pi * (160 * np.exp(-t * 40.0) + 52) * t) * np.exp(-t * 16.0)
        return np.tanh((crack * 0.95 + punch * 0.85) * 1.6)


def synth_gas_hiss(rng: np.random.Generator, dur: float = 1.8) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    hiss = bandpass(noise, 900, 4200)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7
    return hiss * env * 0.45


def synth_brass_clink(dur: float = 0.22) -> np.ndarray:
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    s = (
        np.sin(2 * np.pi * 3120 * t) * 0.5
        + np.sin(2 * np.pi * 4680 * t) * 0.35
        + np.sin(2 * np.pi * 6290 * t) * 0.2
    )
    return s * np.exp(-t * 18.0)


def synth_muzzle_blast(rng: np.random.Generator, dur: float = 1.45) -> np.ndarray:
    """Large slow-motion blast dedicated to muzzle flash"""
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.uniform(-1, 1, len(t))
    sub = np.sin(2 * np.pi * (110.0 * np.exp(-t * 5.2) + 32.0) * t) * np.exp(-t * 2.6)
    shock = bandpass(noise, 180, 3200) * np.exp(-t * 5.5) * 0.95
    tail = lowpass(noise, 620) * np.exp(-t * 2.0) * 0.75
    snap = bandpass(noise, 1200, 6200) * np.exp(-t * 22.0) * 0.65
    return np.tanh((sub * 1.1 + shock + tail + snap) * 1.45)


def synth_mag_thud(rng: np.random.Generator, pitch: float = 180.0, dur: float = 0.16) -> np.ndarray:
    """Heavy metal/polymer thud for magazine detach and seat"""
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    body = np.sin(2 * np.pi * (pitch * np.exp(-t * 14.0) + 55.0) * t) * np.exp(-t * 22.0)
    clack = bandpass(rng.uniform(-1, 1, len(t)), 900, 4200) * np.exp(-t * 42.0) * 0.55
    return np.tanh((body * 0.9 + clack) * 1.5)


def synth_decel_shot_times(t_start: float = 0.85, t_end: float = 1.85, start_rps: float = 12.0) -> list[float]:
    """Compute firing timestamps smoothly decelerating from start_rps to 0"""
    times: list[float] = []
    dt = 0.0005
    phase = 0.0
    t = t_start
    dur = t_end - t_start
    while t < t_end:
        u = (t - t_start) / dur
        rate = start_rps * ((1.0 - u) ** 2.0)
        prev_phase = phase
        phase += rate * dt
        if int(phase) > int(prev_phase):
            times.append(round(t, 4))
        t += dt
    return times


def generate_soundtrack(output_wav: str) -> None:
    rng = np.random.default_rng(20261220)
    mix = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    # =========================================================================
    # 1. BPM 90 Dark Synthwave / 8-bit technical backing track (matches reference frequency profile)
    # =========================================================================
    bpm = 90.0
    beat = 60.0 / bpm  # 0.6667s
    step16 = beat / 4.0  # 0.1667s
    total_steps = int(DURATION / step16)

    # F# minor / G minor dark cyber-engineering progression (4-bar loop)
    # MIDI: G1=31 (49Hz), F1=29 (43.6Hz), Eb1=27 (38.9Hz), D1=26 (36.7Hz) -> matches reference 41-55Hz peaks!
    bass_prog = [31, 31, 31, 31, 29, 29, 27, 29]  # 2 beats each
    arp_notes = [
        [55, 58, 62, 67, 62, 58, 55, 62],  # Gm
        [53, 57, 60, 65, 60, 57, 53, 60],  # F
        [51, 55, 58, 63, 58, 55, 51, 58],  # Eb
        [50, 53, 57, 62, 57, 53, 50, 57],  # Dm
    ]

    kick_wave = synth_kick()
    snare_wave = synth_snare(rng)
    hh_wave = synth_hihat(rng)

    for step in range(total_steps):
        t = step * step16
        bar = (step // 16) % 4
        s_in_bar = step % 16

        # Ending fade-out 38.8-40.0s
        fade = 1.0 if t < 38.5 else max(0.0, (40.0 - t) / 1.5)

        # Kick (beats 1, 3 + syncopation)
        if s_in_bar in (0, 6, 8, 14):
            gain = 0.58 if s_in_bar in (0, 8) else 0.34
            add_stereo(mix, t, kick_wave, gain * fade, 0.0)

        # Snare (beats 2, 4) — full beat enters after ~3s
        if t >= 2.6 and s_in_bar in (4, 12):
            add_stereo(mix, t, snare_wave, 0.36 * fade, 0.05)

        # 16th-note 8-bit hi-hat
        if s_in_bar % 2 == 0:
            add_stereo(mix, t, hh_wave, (0.14 if s_in_bar % 4 == 0 else 0.09) * fade, -0.18 if s_in_bar % 4 == 0 else 0.18)

        # Heavy 8-bit sub bass (8th-note pulse)
        if s_in_bar % 2 == 0:
            prog_idx = ((step // 8) % len(bass_prog))
            midi = bass_prog[prog_idx]
            # Octave jump variation
            if s_in_bar in (6, 14):
                midi += 12
            b_sig = synth_sub_bass(midi_to_hz(midi), step16 * 1.85)
            add_stereo(mix, t, b_sig, 0.42 * fade, 0.0)

        # 8-bit pulse arpeggio (mid-high rhythm)
        if t >= 1.2 and s_in_bar % 2 == 0:
            note = arp_notes[bar][(s_in_bar // 2) % 8]
            p_sig = synth_pulse_lead(midi_to_hz(note), step16 * 1.4, duty=0.25 if bar % 2 == 0 else 0.18)
            pan = -0.35 if (step % 4 == 0) else 0.35
            add_stereo(mix, t, p_sig, 0.13 * fade, pan)

    # =========================================================================
    # 2. Timeline-synchronized mechanical & gunshot SFX (Option A 40.0s base)
    # =========================================================================
    # 0.00 - 0.85s: Opening 6 RPS demo burst (5 rounds, 1/6 ≈ 0.1667s spacing)
    for i in range(5):
        shot_t = 0.02 + i * (1.0 / 6.0)
        add_stereo(mix, shot_t, synth_gunshot(rng, slowmo=False), 0.32, 0.0)
        add_stereo(mix, shot_t + 0.04, synth_brass_clink(0.12), 0.07, 0.28)

    # 0.85 - 1.85s: Smoothly decelerating burst from 12 RPS to 0
    decel_times = synth_decel_shot_times(0.85, 1.85, start_rps=12.0)
    for idx, shot_t in enumerate(decel_times):
        atten = max(0.35, 1.0 - idx / max(1, len(decel_times)) * 0.55)
        add_stereo(mix, shot_t, synth_gunshot(rng, slowmo=False), 0.30 * atten, 0.0)
        add_stereo(mix, shot_t + 0.04, synth_brass_clink(0.11), 0.06 * atten, 0.28)

    # 3.00 - 4.80s: Hammer spring release click & hammer strikes firing pin!
    add_stereo(mix, 3.10, synth_metallic_click(rng, 1400, 0.09), 0.38, -0.1)
    add_stereo(mix, 4.80, synth_metallic_click(rng, 2100, 0.11), 0.55, 0.0)

    # 5.00 - 5.65s: Primer ignition spark
    add_stereo(mix, 5.15, synth_metallic_click(rng, 3200, 0.07), 0.38, 0.1)

    # 5.65 - 6.50s: Ultra-slow gunpowder ignition boom (inside bottleneck case)
    add_stereo(mix, 5.85, synth_gunshot(rng, slowmo=True), 0.68, 0.0)

    # 8.55s: High-pressure gas venting starts right after bullet passes gas port (X=16.25)
    add_stereo(mix, 8.55, synth_gas_hiss(rng, 1.35), 0.45, 0.22)

    # 9.45s: Large muzzle blast precisely synced with muzzle flash (X=22.8)!
    add_stereo(mix, 9.45, synth_muzzle_blast(rng, 1.45), 0.85, 0.0)

    # 10.20 - 13.90s: Sustained gas port hiss & heavy metallic piston strike
    add_stereo(mix, 10.20, synth_gas_hiss(rng, 2.5), 0.48, 0.15)
    add_stereo(mix, 10.90, synth_metallic_click(rng, 880, 0.16), 0.58, -0.1)

    # 17.00 - 20.20s: Rotating bolt cam/locking lug (TEETH) unlock metallic clicks
    add_stereo(mix, 17.30, synth_metallic_click(rng, 1750, 0.12), 0.46, 0.1)
    add_stereo(mix, 19.80, synth_metallic_click(rng, 1320, 0.11), 0.44, 0.05)

    # 20.70 - 24.50s: Bolt carrier retraction slide, hammer re-cock click, ejector brass clink
    add_stereo(mix, 20.90, synth_metallic_click(rng, 1080, 0.12), 0.40, -0.15)
    add_stereo(mix, 23.50, synth_metallic_click(rng, 1980, 0.09), 0.45, -0.1)
    add_stereo(mix, 24.10, synth_brass_clink(0.28), 0.42, 0.28)

    # 26.20 - 29.60s: Recoil spring forward drive & new round chambering click
    add_stereo(mix, 26.50, synth_metallic_click(rng, 1280, 0.12), 0.42, 0.0)
    add_stereo(mix, 29.20, synth_metallic_click(rng, 1680, 0.10), 0.48, 0.1)

    # 30.00 - 31.30s: Bolt rotation LOCK metallic click
    add_stereo(mix, 30.80, synth_metallic_click(rng, 1520, 0.11), 0.46, 0.08)

    # 31.80 - 32.90s: Auto-sear (CATCH) trip release click
    add_stereo(mix, 32.10, synth_metallic_click(rng, 2320, 0.08), 0.44, -0.05)

    # 34.40 - 34.70s: Second hammer firing pin strike click
    add_stereo(mix, 34.50, synth_metallic_click(rng, 2050, 0.10), 0.56, 0.0)

    # 34.80 - 36.80s: ▶ REAL SPEED actual 12 RPS (24 rounds, 1/12 ≈ 0.0833s spacing)
    for i in range(24):
        shot_t = 34.80 + i * (1.0 / 12.0)
        add_stereo(mix, shot_t, synth_gunshot(rng, slowmo=False), 0.36, 0.0)
        add_stereo(mix, shot_t + 0.04, synth_brass_clink(0.11), 0.08, 0.30)

    # 36.80 - 39.05s: Reload (mag catch -> drop -> insert new mag -> rack bolt)
    add_stereo(mix, 36.85, synth_metallic_click(rng, 1480, 0.07), 0.42, -0.1)
    add_stereo(mix, 37.30, synth_mag_thud(rng, 150.0, 0.18), 0.55, -0.15)
    add_stereo(mix, 38.15, synth_mag_thud(rng, 210.0, 0.16), 0.65, 0.0)
    add_stereo(mix, 38.55, synth_metallic_click(rng, 1220, 0.11), 0.48, -0.05)
    add_stereo(mix, 38.95, synth_metallic_click(rng, 1620, 0.12), 0.56, 0.1)

    # Master limiter / normalize (prevent clipping + match reference punch)
    peak = np.max(np.abs(mix))
    if peak > 0:
        mix = np.tanh(mix / max(peak, 1.0) * 1.25) * 0.92

    pcm = (np.clip(mix, -1.0, 1.0) * 32767.0).astype(np.int16)
    os.makedirs(os.path.dirname(os.path.abspath(output_wav)), exist_ok=True)
    with wave.open(output_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    rms = float(np.sqrt(np.mean((pcm.astype(np.float32) / 32768.0) ** 2)))
    print(f"[AUDIO] Generated {output_wav} ({DURATION:.1f}s, {SR}Hz stereo, RMS={rms:.3f})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate 8-bit soundtrack & mechanical SFX")
    parser.add_argument("--out", required=True, help="Output WAV path")
    args = parser.parse_args()
    generate_soundtrack(args.out)
