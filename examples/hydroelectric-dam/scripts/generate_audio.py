"""
40.0s 8-bit dark synthwave BGM + hydroelectric dam synchronized mechanical & electromagnetic SFX
- Built on core/audio/synth_core.py (44.1kHz stereo WAV, BPM 90 backing, tanh limiter)
- Synced sound design:
  * Act 1 (0.0-3.0s): Full-power hydro flow + 60 Hz synchronous hum slowing into Act 2
  * Shot 2 (3.0-9.0s): Deep hydrostatic column pressure thrum (9.8 BAR)
  * Shot 3 (9.0-15.5s): Pressurized steel penstock rush
  * Shot 4 (17.0-21.5s): Hydraulic wicket-gate actuator sweep + rising torque rumble at locked pitch
  * Shot 5 (22.5-29.0s): 60 Hz + 120 Hz + 240 Hz synchronous copper stator electromagnetic hum
  * Shot 6 (29.0-34.8s): Step-up transformer hum + HV grid pulse chimes + calm tailrace flow
  * Act 3 (34.8-37.6s): Honest 300 RPM (5.0 rev/s = 200 ms cadence) mechanical thrum + 100 MW grid hum
"""
import argparse
from pathlib import Path
import sys
import numpy as np

sys.dont_write_bytecode = True
WORKSPACE_ROOT = Path(__file__).resolve().parents[3]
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


def synth_hydro_rush(rng: np.random.Generator, dur: float, f_lo: float, f_hi: float, fade: float = 0.35) -> np.ndarray:
    """Filtered pressurized water flow rush with smooth fade envelope."""
    n = int(SR * dur)
    noise = rng.uniform(-1.0, 1.0, n)
    sig = bandpass(noise, f_lo, f_hi)
    env = np.ones(n, dtype=np.float64)
    fn = min(n // 2, int(SR * fade))
    if fn > 0:
        env[:fn] = np.linspace(0.0, 1.0, fn)
        env[-fn:] = np.linspace(1.0, 0.0, fn)
    return sig * env


def synth_hydraulic_servo(rng: np.random.Generator, dur: float = 4.2) -> np.ndarray:
    """Hydraulic wicket-gate actuator hiss + rising low-end torque resonance (fixed pitch)."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    env = np.sin(np.pi * np.clip(t / dur, 0.0, 1.0)) ** 0.65
    hiss = bandpass(rng.uniform(-1.0, 1.0, n), 700.0, 2600.0) * 0.28
    # Torque deepens smoothly without raising shaft RPM pitch (locked 60 Hz / 120 Hz!)
    torque_ramp = np.linspace(0.35, 1.0, n)
    rumble = (
        np.sin(2.0 * np.pi * 60.0 * t) * 0.55
        + np.sin(2.0 * np.pi * 120.0 * t) * 0.32
        + np.sin(2.0 * np.pi * 180.0 * t) * 0.18
    ) * torque_ramp * 0.45
    return np.tanh((hiss + rumble) * env * 1.3)


def synth_60hz_hum(dur: float, gain_start: float = 0.5, gain_end: float = 1.0, fade: float = 0.25) -> np.ndarray:
    """Clean 60 Hz synchronous generator electromagnetic hum (60 + 120 + 240 Hz)."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    ramp = np.linspace(gain_start, gain_end, n)
    hum = (
        np.sin(2.0 * np.pi * 60.0 * t) * 0.52
        + np.sin(2.0 * np.pi * 120.0 * t) * 0.30
        + np.sin(2.0 * np.pi * 240.0 * t) * 0.14
        + np.sin(2.0 * np.pi * 360.0 * t) * 0.06
    ) * ramp
    fn = min(n // 2, int(SR * fade))
    if fn > 0:
        hum[:fn] *= np.linspace(0.0, 1.0, fn)
        hum[-fn:] *= np.linspace(1.0, 0.0, fn)
    return hum


def synth_grid_pulse(freq: float = 880.0, dur: float = 0.14) -> np.ndarray:
    """Crisp 8-bit electric grid pulse chime."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    wave = (
        np.sign(np.sin(2.0 * np.pi * freq * t)) * 0.35
        + np.sin(2.0 * np.pi * (freq * 1.5) * t) * 0.35
    )
    return wave * np.exp(-t * 24.0)


def synth_turbine_pulse(rng: np.random.Generator, dur: float = 0.085) -> np.ndarray:
    """Deep 5.0 rev/s (200 ms) 300 RPM hydraulic runner pass pulse."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    thump = (
        np.sin(2.0 * np.pi * 85.0 * t) * 0.65
        + np.sin(2.0 * np.pi * 170.0 * t) * 0.25
    ) * np.exp(-t * 42.0)
    splash = bandpass(rng.uniform(-1.0, 1.0, n), 300.0, 1400.0) * np.exp(-t * 55.0) * 0.25
    return np.tanh((thump + splash) * 1.35)


def generate_soundtrack(output_wav: str) -> None:
    rng = np.random.default_rng(100300)
    mix = np.zeros((int(SR * DURATION), 2), dtype=np.float64)

    # Base BPM 90 8-bit dark synthwave backing
    render_dark_synthwave_backing(mix, rng, duration=DURATION, bpm=90.0)

    # Act 1 (0.0-3.0s): Full 300 RPM (200 ms interval) hydro showcase + 60 Hz hum
    add_stereo(mix, 0.05, synth_hydro_rush(rng, 2.8, 160.0, 950.0, 0.25), 0.22, -0.15)
    add_stereo(mix, 0.05, synth_60hz_hum(2.8, 0.8, 0.5, 0.2), 0.24, 0.15)
    t_hit = 0.10
    while t_hit < 1.55:
        add_stereo(mix, t_hit, synth_turbine_pulse(rng), 0.34, 0.05)
        t_hit += 0.200  # Exact 5.0 rev/s = 300 RPM!

    # Shot 2 (3.0-9.0s): Deep hydrostatic water column pressure ambience
    add_stereo(mix, 3.2, synth_hydro_rush(rng, 5.6, 80.0, 420.0, 0.45), 0.25, -0.25)
    add_stereo(mix, 3.6, synth_metallic_click(rng, 420.0, 0.12), 0.28, -0.18)

    # Shot 3 (9.0-15.5s): Pressurized steel penstock rush
    add_stereo(mix, 9.1, synth_hydro_rush(rng, 6.2, 180.0, 1100.0, 0.45), 0.28, -0.08)
    add_stereo(mix, 9.6, synth_metallic_click(rng, 1100.0, 0.08), 0.30, -0.12)

    # Shot 4 (15.5-22.5s): Francis turbine + cyan wicket gates opening (17.0 -> 21.5s, 45 -> 100 MW!)
    add_stereo(mix, 15.6, synth_hydro_rush(rng, 6.8, 220.0, 1500.0, 0.40), 0.30, 0.08)
    add_stereo(mix, 17.0, synth_metallic_click(rng, 1650.0, 0.07), 0.38, 0.0)
    add_stereo(mix, 17.05, synth_hydraulic_servo(rng, 4.45), 0.48, 0.06)
    add_stereo(mix, 21.5, synth_metallic_click(rng, 1900.0, 0.06), 0.34, 0.08)

    # Shot 5 (22.5-29.0s): 24-pole synchronous generator copper stator electromagnetic 60 Hz hum
    add_stereo(mix, 22.6, synth_60hz_hum(6.2, 0.72, 1.0, 0.35), 0.42, 0.12)
    for t_g in [23.8, 25.4, 27.0, 28.4]:
        add_stereo(mix, t_g, synth_grid_pulse(720.0, 0.12), 0.22, 0.18)

    # Shot 6 (29.0-34.8s): Step-up transformer + HV grid pulses + calm submerged tailrace flow
    add_stereo(mix, 29.1, synth_hydro_rush(rng, 5.6, 100.0, 520.0, 0.40), 0.24, 0.22)
    add_stereo(mix, 29.2, synth_60hz_hum(5.4, 0.9, 0.85, 0.3), 0.32, 0.20)
    for idx, t_p in enumerate([29.8, 31.1, 32.4, 33.7]):
        add_stereo(mix, t_p, synth_grid_pulse(880.0 if idx % 2 == 0 else 1175.0, 0.15), 0.30, 0.28)

    # Act 3 & Finale (34.8-40.0s): Honest 300 RPM (5.0 rev/s = 200.0 ms interval) + 100 MW grid hum!
    add_stereo(mix, 34.8, synth_hydro_rush(rng, 5.0, 180.0, 1200.0, 0.35), 0.26, 0.0)
    add_stereo(mix, 34.8, synth_60hz_hum(5.0, 1.0, 0.65, 0.35), 0.36, 0.12)
    t_real = 34.80
    while t_real < 39.20:
        gain = 0.40 if t_real < 37.60 else 0.26 * max(0.0, 1.0 - (t_real - 37.60) / 1.6)
        add_stereo(mix, t_real, synth_turbine_pulse(rng), gain, 0.04)
        t_real += 0.200  # Exact 300 RPM = 5.0 rev/s!
    add_stereo(mix, 37.65, synth_grid_pulse(1046.5, 0.22), 0.34, 0.0)

    master_limit_and_save_wav(mix, output_wav)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate 8-bit soundtrack & hydroelectric dam SFX")
    parser.add_argument("--out", required=True, help="Output WAV path")
    args = parser.parse_args()
    generate_soundtrack(args.out)
