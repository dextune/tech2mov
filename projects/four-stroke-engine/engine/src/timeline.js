import {
  clamp,
  evalCameraKeys,
  lerp,
  makeSlowMoBadge,
  seg,
  smooth,
} from '../../../../_shared/engine/cutawayUtils.js';
import { ENGINE_SPEC } from './fourStrokeEngineModel.js';

/**
 * 4-stroke engine 40.0s (1200 frames @ 30fps) deterministic pure-function timeline
 * - 6,000 RPM = 100 rev/s = 50 explosions/s = 20.0 MS per cycle (720°)
 * - SLOW-MO 1/N multiplier is computed solely via makeSlowMoBadge (automatic finite difference) in _shared/engine/cutawayUtils.js.
 */
export const TIMELINE_META = {
  durationSec: 40.0,
  fps: 30,
  totalMs: 20.0,
  totalLabel: 'OF 20 MS',
  stages: ['INTAKE', 'COMPRESS', 'POWER', 'EXHAUST'],
};

/**
 * Camera keyframes calibrated for 9:16 portrait screen (aspect=0.5625)
 * [time, camX, camY, camZ, lookX, lookY, lookZ, fov]
 */
// Separate plates cut on the teaching beats; interpolate only within a plate.
const OPENING = [
  // Act 1 opening hook: three-quarter full shot -> oblique 3D close-up zoom into intake valve
  [0.00, -13.2, 3.2, 28.0, 0.0, 0.2, 0.0, 40],
  [2.60, -11.2, 3.8, 28.4, 0.0, 0.2, 0.0, 40],
];
const INTAKE = [
  [3.00, -6.7, 7.0, 14.0, -1.15, 5.5, 0.0, 38],

  // Act 2 INTAKE (3.00-10.50s): oblique 3D shot of DOHC intake cam/valve/spring -> track piston descent
  [6.40, -7.4, 7.2, 16.0, -1.25, 5.2, 0.0, 38],
  [10.20, -4.6, 3.8, 20.5, -0.4, 3.0, 0.0, 39],

];
const COMPRESS = [
  // Act 2 COMPRESS (10.50-17.50s): side cutaway — both valves sealed + piston rises to compress
  [11.20, 0.5, 2.2, 22.0, 0.0, 2.3, 0.0, 40],
  [16.80, 0.8, 3.8, 17.8, 0.0, 3.9, 0.0, 39],

];
const IGNITION = [
  // Act 2 POWER (17.50-27.00s): extreme oblique 3D close-up of spark plug arc -> power descent -> crankshaft rotation
  [17.50, 2.1, 5.8, 8.9, 0.0, 5.1, 0.0, 37],
  [20.60, 2.2, 5.7, 9.2, 0.0, 5.0, 0.0, 37],
];
const EXPANSION = [
  [20.60, 2.4, 4.8, 15.8, 0.0, 3.45, 0.0, 38],
  [22.40, 1.8, 1.6, 22.0, 0.0, 1.2, 0.0, 40],
];
const DRIVE = [
  [23.50, 3.1, -1.6, 17.9, 0.0, -3.65, 0.0, 40],
  [26.80, 2.5, -1.9, 17.3, 0.0, -3.7, 0.0, 40],
];
const EXHAUST = [

  // Act 2 EXHAUST (27.00-34.80s): oblique exhaust cam/valve/port -> zoom out to full 2:1 timing gears
  [27.80, 7.6, 6.2, 16.8, 1.35, 5.0, 0.0, 39],
  [31.20, 7.0, 5.8, 17.5, 1.15, 4.8, 0.0, 39],
];
const OVERVIEW = [
  [31.80, -7.8, 2.8, 30.2, 0.0, 0.4, 0.0, 40],
  [34.80, -5.8, 1.4, 31.0, 0.0, 0.8, 0.0, 40],

  // Act 3 REAL SPEED (34.80-37.80s) & finale zoom-out (37.80-40.00s)
  [37.80, -5.2, 1.2, 31.5, 0.0, 0.8, 0.0, 40],
  [39.40, -11.5, 4.4, 35.0, 0.0, 0.5, 0.0, 40],
  [40.00, -11.5, 4.4, 35.0, 0.0, 0.5, 0.0, 40],
];

/**
 * Monotonically increasing machine-time (0.00 -> 20.00 MS) evaluator for slow-motion main segment (3.00-34.80s)
 * - Decelerates to ultra-slow motion (1/7,700) during the ignition arc (17.50-20.50s) to clearly capture the electric spark and flame kernel.
 */
export function evalSlowMoMs(t) {
  if (t <= 3.0) return 0.0;
  if (t <= 10.5) {
    // INTAKE: 0.00 -> 5.00 MS (0° -> 180°)
    return lerp(0.0, 5.0, seg(t, 3.0, 10.5));
  }
  if (t <= 17.1) {
    // Main COMPRESS segment: 5.00 -> 9.78 MS (180° -> 352.08°)
    return lerp(5.0, 9.78, seg(t, 10.5, 17.1));
  }
  if (t <= 17.5) {
    // Ignition advance segment (8° BTDC): 9.78 -> 10.00 MS (352.08° -> 360°)
    return lerp(9.78, 10.0, seg(t, 17.1, 17.5));
  }
  if (t <= 20.5) {
    // POWER ignition arc ultra-slow segment: 10.00 -> 10.39 MS (360° -> 374.04°)
    return lerp(10.0, 10.39, seg(t, 17.5, 20.5));
  }
  if (t <= 27.0) {
    // POWER expansion & crank-drive segment: 10.39 -> 15.00 MS (374.04° -> 540°)
    return lerp(10.39, 15.0, seg(t, 20.5, 27.0));
  }
  if (t <= 34.8) {
    // EXHAUST: 15.00 -> 20.00 MS (540° -> 720°)
    return lerp(15.0, 20.0, seg(t, 27.0, 34.8));
  }
  return TIMELINE_META.totalMs;
}

/**
 * Opening deceleration (0.00-2.60s) cumulative cycles (stops at crankDeg=0° TDC after exactly 6.0 cycles)
 */
function evalOpeningCycles(t) {
  const u = clamp(t / 2.6, 0, 1);
  return 6.0 * (1.0 - Math.pow(1.0 - u, 3));
}

function evalOpeningMs(t) {
  return evalOpeningCycles(t) * TIMELINE_META.totalMs;
}

/**
 * Finale REAL SPEED (34.80-37.80s) cumulative cycle integral (smooth 4 -> 50 cycles/s ramp-up)
 */
function evalRealSpeedCycles(dt) {
  const r0 = 4.0;
  const r1 = 50.0;
  const tRamp = 1.2;
  if (dt <= 0) return 0.0;
  if (dt <= tRamp) {
    return r0 * dt + 0.5 * (r1 - r0) * ((dt * dt) / tRamp);
  }
  const cRamp = r0 * tRamp + 0.5 * (r1 - r0) * tRamp; // 32.4 cycles
  return cRamp + r1 * (dt - tRamp);
}

/**
 * Valve lift curve (0..720° cyclic window, smooth C1 bell curve)
 * - Intake valve: 710°..720°, 0°..205° (reflects actual TDC overlap; fully sealed during compression/power)
 * - Exhaust valve: 515°..720°, 0°..10° (reflects actual TDC overlap; fully sealed during compression/power)
 */
export function evalValveLift(crankDeg, openDeg, closeDeg, maxLift = ENGINE_SPEC.maxValveLift) {
  const deg = ((crankDeg % 720) + 720) % 720;
  const span = (((closeDeg - openDeg) % 720) + 720) % 720;
  const off = (((deg - openDeg) % 720) + 720) % 720;
  if (off >= span) return 0.0;
  const u = off / span;
  return maxLift * Math.pow(Math.sin(u * Math.PI), 1.6);
}

/**
 * Compute fully deterministic mechanical state from crank angle (deg) (slider-crank + valves + ignition + combustion)
 */
function buildMechFromCrank(crankDegUnwrapped, isRealSpeed = false) {
  const crankDeg = ((crankDegUnwrapped % 720) + 720) % 720;
  const crankRad = (crankDegUnwrapped * Math.PI) / 180.0;

  const R = ENGINE_SPEC.crankRadius;
  const L = ENGINE_SPEC.rodLength;
  const px = R * Math.sin(crankRad);
  const py = ENGINE_SPEC.crankCenterY + R * Math.cos(crankRad);
  const pistonY = py + Math.sqrt(Math.max(1e-6, L * L - px * px));

  const intakeValveLift = evalValveLift(crankDeg, 710, 205, ENGINE_SPEC.maxValveLift);
  const exhaustValveLift = evalValveLift(crankDeg, 515, 10, ENGINE_SPEC.maxValveLift);

  // Electric arc ignition window: crankDeg ∈ [352..374]
  let sparkIntensity = 0.0;
  if (crankDeg >= 352 && crankDeg <= 374) {
    const u = (crankDeg - 352) / 22.0;
    sparkIntensity = Math.sin(u * Math.PI);
  }

  // Combustion glow: crankDeg ∈ [366..525], peaking near 392° (maximizes cyan arc contrast during 352..366°)
  let combustionIntensity = 0.0;
  if (crankDeg >= 366 && crankDeg <= 525) {
    if (crankDeg < 394) {
      combustionIntensity = smooth((crankDeg - 366) / 28.0);
    } else {
      combustionIntensity = Math.pow(1.0 - (crankDeg - 394) / 131.0, 1.35);
    }
  }
  if (isRealSpeed) {
    // Boost afterglow during continuous 50 Hz combustion
    combustionIntensity = Math.max(combustionIntensity, 0.28);
  }

  return {
    crankDeg,
    crankRad,
    camRad: crankRad * 0.5,
    pistonY,
    pistonCrownY: pistonY + ENGINE_SPEC.pistonCrownOffset,
    intakeValveLift,
    exhaustValveLift,
    sparkIntensity,
    combustionIntensity,
  };
}

/**
 * Evaluate full scene state at time t (seconds) (pure function)
 */
export function evaluateTimeline(t) {
  const keys = t < 3 ? OPENING : t < 10.5 ? INTAKE : t < 17.5 ? COMPRESS : t < 20.6 ? IGNITION
    : t < 23.5 ? EXPANSION : t < 27 ? DRIVE : t < 31.8 ? EXHAUST : OVERVIEW;
  const camera = evalCameraKeys(keys, t);
  const stages = TIMELINE_META.stages;

  const hud = {
    speedBadge: null,
    introCard: null,
    titleBox: null,
    timeline: {
      visible: false,
      ms: 0.0,
      totalLabel: TIMELINE_META.totalLabel,
      stages,
      stageIndex: 0,
      stageProgress: 0.0,
    },
    roundsCounter: { visible: false, count: 0, empty: false, label: 'CYCLES' },
    callouts: [],
    arrows: [],
    watermark: null,
  };

  // =========================================================================
  // Act 1: Opening hook (0.00 - 3.00s) — high-speed run -> smooth deceleration stop (TDC 0°)
  // =========================================================================
  if (t < 3.0) {
    const cycles = evalOpeningCycles(t);
    const crankDegUnwrapped = cycles * 720.0;
    const mech = buildMechFromCrank(crankDegUnwrapped, t < 1.2);

    hud.introCard = {
      value: 50,
      unitLine1: 'EXPLOSIONS',
      unitLine2: 'A SECOND.',
      question: 'HOW?',
      showHow: t >= 1.1,
    };

    if (t < 1.1) {
      hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    } else if (t < 2.55) {
      hud.speedBadge = makeSlowMoBadge(t, evalOpeningMs, 0.05, 1.1, 2.55);
    } else {
      hud.speedBadge = makeSlowMoBadge(3.05, evalSlowMoMs, 0.05, 3.0, 34.8);
    }

    return { camera, mech, hud };
  }

  // =========================================================================
  // Act 2: 4-stroke ultra-slow-motion breakdown (3.00 - 34.80s, 0.00 -> 20.00 MS)
  // =========================================================================
  if (t < 34.8) {
    const ms = evalSlowMoMs(t);
    const crankDegUnwrapped = (ms / TIMELINE_META.totalMs) * 720.0;
    const mech = buildMechFromCrank(crankDegUnwrapped, false);

    // Bottom 4-stage timeline bar calculation
    let stageIndex = 0;
    let stageProgress = 0;
    if (ms < 5.0) {
      stageIndex = 0;
      stageProgress = clamp(ms / 5.0);
    } else if (ms < 10.0) {
      stageIndex = 1;
      stageProgress = clamp((ms - 5.0) / 5.0);
    } else if (ms < 15.0) {
      stageIndex = 2;
      stageProgress = clamp((ms - 10.0) / 5.0);
    } else {
      stageIndex = 3;
      stageProgress = clamp((ms - 15.0) / 5.0);
    }

    hud.timeline.visible = true;
    hud.timeline.ms = ms;
    hud.timeline.stageIndex = stageIndex;
    hud.timeline.stageProgress = stageProgress;
    hud.speedBadge = makeSlowMoBadge(t, evalSlowMoMs, 0.05, 3.0, 34.8);

    // --- 2-1. INTAKE (3.00 – 10.50s) ---
    if (t < 10.5) {
      hud.titleBox = {
        line1: 'INTAKE',
        line2: 'The piston draws in air and fuel.',
        progress: seg(t, 3.05, 3.95),
      };

      // Only one leader per detail plate; it follows the cam-to-piston sequence.
      hud.callouts.push(t < 4.2 ? { anchor: 'INTAKE_CAM', label: 'INTAKE CAM', ox: -1, oy: 15 }
        : t < 5.8 ? { anchor: 'INTAKE_PORT', label: 'INTAKE PORT', ox: -1, oy: 30 }
        : t < 7.2 ? { anchor: 'VALVE_SPRING', label: 'SPRING', ox: 1, oy: -18 }
        : t < 8.8 ? { anchor: 'INTAKE_VALVE', label: 'INLET VALVE', ox: -1, oy: 28 }
        : { anchor: 'PISTON', label: 'PISTON', ox: 1, oy: -16 });

      // Intake flow arrow (left port -> down into chamber)
      if (t >= 3.8 && t <= 9.8) {
        hud.arrows.push({
          type: 'line',
          fromWorld: [-3.9, 6.05, 0.5],
          toWorld: [-1.45, 5.25, 0.5],
        });
      }
      if (t >= 6.8 && t <= 10.1) {
        hud.arrows.push({
          type: 'line',
          fromWorld: [0.0, mech.pistonCrownY + 0.65, 1.4],
          toWorld: [0.0, mech.pistonCrownY - 0.95, 1.4],
        });
      }
      return { camera, mech, hud };
    }

    // --- 2-2. COMPRESS (10.50 – 17.50s) ---
    if (t < 17.5) {
      hud.titleBox = {
        line1: 'COMPRESSION',
        line2: 'The rising piston squeezes the mixture.',
        progress: seg(t, 10.55, 11.45),
      };

      hud.callouts.push(t < 12.5 ? { anchor: 'PISTON', label: 'PISTON', ox: 1, oy: 22 }
        : t < 15 ? { anchor: 'INTAKE_VALVE', label: 'VALVE SEAT', ox: -1, oy: -28 }
        : { anchor: 'COMBUSTION', label: 'CHAMBER', ox: 1, oy: -14 });

      // Yellow upward compression arrow for rising piston
      if (t >= 11.2 && t <= 16.9) {
        const arrowY = clamp(mech.pistonCrownY - 0.1, 0.4, 3.2);
        hud.arrows.push({
          type: 'line',
          fromWorld: [0.0, arrowY - 1.15, 1.55],
          toWorld: [0.0, arrowY + 0.65, 1.55],
        });
      }
      return { camera, mech, hud };
    }

    // --- 2-3. POWER (17.50 – 27.00s) ---
    if (t < 27.0) {
      if (t < 20.6) {
        // Extreme close-up of spark plug electric arc
        hud.titleBox = {
          line1: 'IGNITION',
          line2: 'A spark starts the flame at the plug tip.',
          progress: seg(t, 17.55, 18.45),
        };
        hud.callouts.push(t < 18.3 ? { anchor: 'SPARK_PLUG', label: 'SPARK PLUG', ox: 1, oy: -10 }
          : { anchor: 'SPARK_GAP', label: 'SPARK GAP', ox: -1, oy: 20 });
      } else if (t < 23.5) {
        // Combustion pressure drives piston downward
        hud.titleBox = {
          line1: 'EXPANSION',
          line2: 'Burning gas pushes the piston down.',
          progress: seg(t, 20.65, 21.45),
        };
        hud.callouts.push({ anchor: 'PISTON', label: 'PISTON', ox: -1, oy: 16 });
        hud.arrows.push({
          type: 'line',
          fromWorld: [0.0, mech.pistonCrownY + 1.5, 1.55],
          toWorld: [0.0, mech.pistonCrownY - 0.4, 1.55],
        });
      } else {
        // Connecting rod spins crankshaft clockwise (-theta)
        hud.titleBox = {
          line1: 'CRANK DRIVE',
          line2: 'The rod turns the crankshaft.',
          progress: seg(t, 23.55, 24.35),
        };
        hud.callouts.push(t < 25.6 ? { anchor: 'CON_ROD', label: 'CON ROD', ox: 1, oy: -22 }
          : { anchor: 'CRANKSHAFT', label: 'CRANKSHAFT', ox: -1, oy: 24 });
        // Clockwise (CW) rotation arrow in right-handed coordinates: a0 > a1 (decreasing angle = CW)
        hud.arrows.push({
          type: 'arc',
          centerWorld: [0.0, ENGINE_SPEC.crankCenterY, 1.35],
          radius: 2.85,
          a0: 1.22,
          a1: -0.58,
        });
      }
      return { camera, mech, hud };
    }

    // --- 2-4. EXHAUST (27.00 – 34.80s) ---
    if (t < 31.8) {
      hud.titleBox = {
        line1: 'EXHAUST',
        line2: 'The piston pushes spent gas out.',
        progress: seg(t, 27.05, 27.95),
      };
      hud.callouts.push(t < 28.4 ? { anchor: 'EXHAUST_CAM', label: 'OUTLET CAM', ox: 1, oy: 16 }
        : t < 30.1 ? { anchor: 'EXHAUST_VALVE', label: 'OUTLET VALVE', ox: -1, oy: 22 }
        : { anchor: 'EXHAUST_PORT', label: 'OUTLET PORT', ox: 1, oy: 32 });

      // Right exhaust port outflow arrow
      hud.arrows.push({
        type: 'line',
        fromWorld: [1.45, 5.25, 0.5],
        toWorld: [4.25, 6.18, 0.5],
      });
    } else {
      // Full shot of 2:1 cam-to-crank timing gear synchronization
      hud.titleBox = {
        line1: 'CAM TIMING',
        line2: 'Two crank turns for each cam turn.',
        progress: seg(t, 31.85, 32.65),
      };
      hud.callouts.push({ anchor: 'TIMING_GEAR', label: 'CAM GEAR', ox: 1, oy: 18 });
      // Clockwise (CW) rotation arrow on left side of cam gear (a0 > a1, completely clears top title box)
      hud.arrows.push({
        type: 'arc',
        centerWorld: [ENGINE_SPEC.intakeCamX, ENGINE_SPEC.camY, -0.5],
        radius: 1.85,
        a0: 4.05,
        a1: 2.65,
      });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // Act 3: ▶ REAL SPEED (34.80 - 37.80s) & finale zoom-out (37.80 - 40.00s)
  // =========================================================================
  if (t < 37.8) {
    const dt = t - 34.8;
    const cycles = evalRealSpeedCycles(dt);
    const crankDegUnwrapped = 720.0 + cycles * 720.0;
    const mech = buildMechFromCrank(crankDegUnwrapped, true);

    hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    hud.roundsCounter = {
      visible: true,
      label: 'CYCLES',
      count: Math.floor(cycles),
      empty: false,
    };
    return { camera, mech, hud };
  }

  // Finale (37.80 - 40.00s): smooth deceleration settle + three-quarter full shot zoom-out + ending title
  const baseCycles = evalRealSpeedCycles(3.0); // 122.4 cycles
  const uFin = seg(t, 37.8, 39.5);
  // Settle cleanly with residual deceleration rotation (continuous phase)
  const extraCycles = 3.6 * (1.0 - Math.pow(1.0 - uFin, 3));
  const totalCycles = baseCycles + extraCycles;
  const mech = buildMechFromCrank(720.0 + totalCycles * 720.0, t < 38.4);

  hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
  hud.roundsCounter = {
    visible: true,
    label: 'CYCLES',
    count: Math.floor(totalCycles),
    empty: false,
  };
  hud.titleBox = {
    line1: 'FOUR STROKES',
    line2: 'Two crank turns. One power stroke.',
    progress: seg(t, 37.9, 38.75),
  };

  return { camera, mech, hud };
}
