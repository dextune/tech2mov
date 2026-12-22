/**
 * Deterministic Pure Timeline Engine: Swiss Lever Escapement (40.0s, 30fps)
 * - Taxonomy: discrete-cycle (1 beat = 125 MS = 1/8 s; full 4 Hz oscillation = 2 beats = 250 MS)
 * - ETA 2824-2 / Sellita SW200-1 class: 28,800 vph, +/-6 deg fork swing, exact 50 deg (+/-25 deg) lift arc, +/-270 deg amplitude
 * - Beat 0 (Act 2 slow-mo, 3.0-34.8s): balance CCW (-270 -> +270 deg), fork CW (+6 -> -6 deg),
 *   escape wheel recoils +1.2 deg CCW during UNLOCK then steps -13.2 deg CW (net -12.0 deg) into EXIT ruby lock!
 * - Act 3 (34.8-37.6s): TRUE REAL SPEED (8 beats/sec = 4 Hz, BELOW 15 Hz Nyquist at 30fps — NO fake strobe!)
 */
import {
  clamp,
  evalCameraKeys,
  lerp,
  makeSlowMoBadge,
  seg,
  smooth,
} from '../../../../core/engine/cutawayUtils.js';

export const TIMELINE_META = {
  durationSec: 40.0,
  fps: 30,
  totalMs: 125.0,
  unit: 'MS',
  totalLabel: '1 BEAT (125 MS)',
  stages: ['LOCK', 'UNLOCK', 'IMPULSE', 'DROP'],
};

const DEG = Math.PI / 180;
const FORK_MAX = 6.0 * DEG;
const BAL_AMP = 270.0 * DEG;
const LIFT_HALF = 25.0 * DEG;
const ESC_STEP = 12.0 * DEG;

/**
 * Verified 9:16 portrait camera keyframes (fov = 40 deg, blueprint-plate safe zone y: 76..416)
 */
const CAM_KEYS = [
  // Shot 1 (0.0-3.0s): Full 3-tier vertical stack (balance + fork + escape wheel)
  [0.0, 0.0, 0.4, 43.0, 0.0, 0.4, 0.0, 40],
  [2.2, 0.0, 0.4, 41.5, 0.0, 0.4, 0.0, 40],
  [3.0, -0.4, -0.8, 22.0, -0.3, -0.6, 0.0, 40],

  // Shot 2 (3.0-10.5s): LOCK macro (entry ruby + banking pin + detached wheel)
  [10.2, -0.4, -0.8, 22.0, -0.3, -0.6, 0.0, 40],
  [10.8, 0.6, 3.8, 17.5, 0.0, 3.2, 0.2, 40],

  // Shot 3 (10.5-18.5s): UNLOCK & RECOIL 3D oblique macro on impulse pin + fork slot
  [18.2, 0.6, 3.8, 17.5, 0.0, 3.2, 0.2, 40],
  [18.8, 0.3, -0.6, 20.0, 0.0, -0.8, 0.2, 40],

  // Shot 4 (18.5-27.0s): IMPULSE close-up across both ruby stones & club tooth
  [26.7, 0.3, -0.6, 20.0, 0.0, -0.8, 0.2, 40],
  [27.3, 0.0, 0.6, 28.0, 0.0, 0.6, 0.2, 40],

  // Shot 5 (27.0-34.8s): DROP & OPPOSITE LOCK (full escapement + safety dart + hairspring)
  [34.5, 0.0, 0.6, 28.0, 0.0, 0.6, 0.2, 40],
  [35.1, 0.0, 0.4, 41.0, 0.0, 0.4, 0.0, 40],

  // Shot 6 (34.8-37.6s): TRUE REAL SPEED (8 beats/sec = 4 Hz)
  [37.5, 0.0, 0.4, 41.0, 0.0, 0.4, 0.0, 40],
  // Shot 7 (37.6-40.0s): Finale pull-back
  [39.0, 0.0, 0.4, 44.5, 0.0, 0.4, 0.0, 40],
  [40.0, 0.0, 0.4, 44.5, 0.0, 0.4, 0.0, 40],
];

/**
 * Pure single-beat evaluation for normalized beat progress u in [0, 1] and beatIndex (even = TICK, odd = TOCK).
 * Returns exact coupled { balAngle, forkAngle, escStepDeg, impactGlow, impactSide, entryHot, exitHot }.
 */
export function evalBeatKinematics(u, beatIndex = 0) {
  const isEven = beatIndex % 2 === 0;
  const dir = isEven ? 1 : -1; // Even (TICK): bal -270 -> +270 (+CCW), fork +6 -> -6 (-CW)

  // Piecewise balance arc mapping:
  //   0.00..0.38 LOCK (free detached swing -270 -> -25 deg)
  //   0.38..0.58 UNLOCK (-25 -> -6 deg; fork lifts & escape wheel recoils +1.2 deg CCW!)
  //   0.58..0.78 IMPULSE (-6 -> +25 deg; tooth drives fork across center!)
  //   0.78..1.00 DROP & FREE EXIT (+25 -> +270 deg; wheel snaps to -12.0 deg, opposite ruby locks!)
  let balLocal = -BAL_AMP;
  let forkAngle = dir * FORK_MAX;
  let escStepDeg = 0.0;
  let impactGlow = 0.0;
  let entryHot = isEven;
  let exitHot = !isEven;

  if (u < 0.38) {
    const k = seg(u, 0.0, 0.38);
    balLocal = lerp(-BAL_AMP, -LIFT_HALF, smooth(k));
    forkAngle = dir * FORK_MAX;
    escStepDeg = 0.0;
  } else if (u < 0.58) {
    const k = seg(u, 0.38, 0.58);
    balLocal = lerp(-LIFT_HALF, -6.0 * DEG, k);
    forkAngle = dir * lerp(FORK_MAX, 1.5 * DEG, k);
    // Authentic draw-angle recoil (+1.2 deg CCW) as ruby slides out of club tooth
    escStepDeg = 1.2 * Math.sin(k * Math.PI * 0.65);
    entryHot = isEven;
    exitHot = !isEven;
  } else if (u < 0.78) {
    const k = seg(u, 0.58, 0.78);
    balLocal = lerp(-6.0 * DEG, LIFT_HALF, k);
    forkAngle = dir * lerp(1.5 * DEG, -FORK_MAX, k);
    escStepDeg = lerp(1.07, -10.8, smooth(k));
    entryHot = isEven;
    exitHot = !isEven;
  } else {
    const k = seg(u, 0.78, 1.0);
    balLocal = lerp(LIFT_HALF, BAL_AMP, smooth(k));
    forkAngle = -dir * FORK_MAX;
    // Brief drop to -12.0 deg CW, caught & locked by opposite ruby stone
    escStepDeg = lerp(-10.8, -12.0, clamp(k / 0.25));
    impactGlow = k < 0.35 ? 1.0 - k / 0.35 : 0.0;
    entryHot = !isEven;
    exitHot = isEven;
  }

  const baseEscAngle = -beatIndex * ESC_STEP;
  return {
    balAngle: dir * balLocal,
    forkAngle,
    escStepDeg,
    escAngle: baseEscAngle + escStepDeg * DEG,
    impactGlow,
    impactSide: isEven ? 'EXIT' : 'ENTRY',
    entryHot,
    exitHot,
  };
}

/**
 * Strictly monotonic millisecond mapping across Act 2 (3.0-34.8s): 0.00 -> 125.0 MS (1 beat)
 */
function evalSlowMoMs(t) {
  if (t <= 3.0) return 0.0;
  if (t < 10.5) return lerp(0.0, 47.5, seg(t, 3.0, 10.5));
  if (t < 18.5) return lerp(47.5, 72.5, seg(t, 10.5, 18.5));
  if (t < 27.0) return lerp(72.5, 97.5, seg(t, 18.5, 27.0));
  if (t < 34.8) return lerp(97.5, 125.0, seg(t, 27.0, 34.8));
  return 125.0;
}

export function evaluateTimeline(tRaw) {
  const t = clamp(Number.isFinite(tRaw) ? tRaw : 0, 0, TIMELINE_META.durationSec);
  const camera = evalCameraKeys(CAM_KEYS, t);

  const hud = {
    speedBadge: null,
    introCard: null,
    titleBox: null,
    timeline: {
      visible: false,
      ms: 0,
      stageIndex: 0,
      stageProgress: 0,
      stages: TIMELINE_META.stages,
      totalLabel: TIMELINE_META.totalLabel,
      unit: TIMELINE_META.unit,
    },
    roundsCounter: {
      visible: false,
      label: 'BEATS',
      emptyLabel: 'STOP',
      count: 0,
      empty: false,
    },
    callouts: [],
    arrows: [],
    watermark: null,
  };

  // =========================================================================
  // ACT 1: OPENING HOOK (0.0-3.0s)
  // =========================================================================
  if (t < 3.0) {
    // Starts at 8 beats/sec (true 4 Hz) then smoothly decelerates into slow-mo at t=3.0s
    const beatFloat = t < 1.2 ? t * 8.0 : 9.6 + (t - 1.2) * 1.4;
    const beatIdx = Math.floor(beatFloat);
    const u = beatFloat - beatIdx;
    const mech = evalBeatKinematics(u, beatIdx);

    hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    hud.introCard = {
      value: 8,
      unitLine1: 'BEATS',
      unitLine2: 'A SECOND.',
      showHow: t >= 1.15,
      question: 'HOW?',
    };
    if (t < 2.2) {
      hud.callouts.push({ anchor: 'BALANCE_WHEEL', label: 'BALANCE WHEEL', ox: -78, oy: -12 });
      hud.callouts.push({ anchor: 'ESCAPE_WHEEL', label: 'ESCAPE WHEEL', ox: -68, oy: 12 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // ACT 2: SLOW-MO 1-BEAT BREAKDOWN (3.0-34.8s, 0.00 -> 125.0 MS)
  // =========================================================================
  if (t < 34.8) {
    const ms = evalSlowMoMs(t);
    const u = ms / 125.0;
    const mech = evalBeatKinematics(u, 0);

    let stageIndex = 0;
    let stageProgress = 0;

    if (t < 10.5) {
      // Shot 2: LOCK (entry ruby traps tooth, balance detached above)
      stageIndex = 0;
      stageProgress = seg(t, 3.0, 10.5);
      hud.titleBox = {
        line1: 'LOCK: TOOTH TRAPPED',
        line2: 'BALANCE SWINGS FREE',
        progress: seg(t, 3.1, 4.1),
      };
      hud.callouts.push({ anchor: 'ENTRY_RUBY', label: 'ENTRY RUBY', ox: -54, oy: 22 });
      hud.callouts.push({ anchor: 'BANKING_PIN_L', label: 'BANKING PIN', ox: -62, oy: -28 });
    } else if (t < 18.5) {
      // Shot 3: UNLOCK & DRAW RECOIL (3D oblique macro on impulse pin + fork slot)
      stageIndex = 1;
      stageProgress = seg(t, 10.5, 18.5);
      hud.titleBox = {
        line1: 'UNLOCK: PIN HITS FORK',
        line2: '1.2 DEG DRAW RECOIL',
        progress: seg(t, 10.6, 11.6),
      };
      hud.callouts.push({ anchor: 'IMPULSE_PIN', label: 'IMPULSE PIN', ox: 26, oy: -22 });
      hud.callouts.push({ anchor: 'FORK_SLOT', label: 'FORK SLOT', ox: -62, oy: 12 });
      // Impulse pin drives +X across fork slot (matches Beat 0 CCW balance swing)
      hud.arrows.push({
        type: 'line',
        fromWorld: [-0.95, 4.65, 0.72],
        toWorld: [0.95, 4.65, 0.72],
      });
    } else if (t < 27.0) {
      // Shot 4: IMPULSE (escape tooth pushes ruby face, kicking fork CW)
      stageIndex = 2;
      stageProgress = seg(t, 18.5, 27.0);
      hud.titleBox = {
        line1: 'IMPULSE: ENERGY PUSH',
        line2: '50 DEG LIFT ARC',
        progress: seg(t, 18.6, 19.6),
      };
      hud.callouts.push({ anchor: 'EXIT_RUBY', label: 'EXIT RUBY', ox: 24, oy: -24 });
      hud.callouts.push({ anchor: 'CLUB_TOOTH', label: 'CLUB TOOTH', ox: 34, oy: 24 });
      // CW curved arrow around escape wheel center (matches -theta CW advance!)
      hud.arrows.push({
        type: 'arc',
        centerWorld: [0.0, -5.2, 0.65],
        radius: 3.85,
        a0: Math.PI * 0.72,
        a1: Math.PI * 0.28,
      });
    } else {
      // Shot 5: DROP & OPPOSITE LOCK (12 deg CW net, right ruby slams right pin)
      stageIndex = 3;
      stageProgress = seg(t, 27.0, 34.8);
      hud.titleBox = {
        line1: 'DROP: 12 DEG STEP',
        line2: 'OPPOSITE RUBY LOCKS',
        progress: seg(t, 27.1, 28.1),
      };
      hud.callouts.push({ anchor: 'GUARD_PIN', label: 'SAFETY DART', ox: -68, oy: -10 });
      hud.callouts.push({ anchor: 'HAIRSPRING', label: 'HAIRSPRING', ox: 14, oy: 18 });
    }

    hud.speedBadge = makeSlowMoBadge(t, evalSlowMoMs, { unit: 'MS', dt: 0.05, minT: 3.0, maxT: 34.8 });
    hud.timeline = {
      visible: true,
      ms,
      stageIndex,
      stageProgress,
      stages: TIMELINE_META.stages,
      totalLabel: TIMELINE_META.totalLabel,
      unit: TIMELINE_META.unit,
    };
    return { camera, mech, hud };
  }

  // =========================================================================
  // ACT 3: TRUE REAL SPEED (8 BEATS/S = 4 HZ, BELOW 15 HZ NYQUIST) (34.8-40.0s)
  // =========================================================================
  const dt = t - 34.8;
  const beatFloat = 1.0 + dt * 8.0; // Exact 8.0 beats/sec = 125.0 ms per beat!
  const beatIdx = Math.floor(beatFloat);
  const u = beatFloat - beatIdx;
  const mech = evalBeatKinematics(u, beatIdx);

  hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };

  if (t < 37.6) {
    hud.roundsCounter = {
      visible: true,
      label: 'BEATS',
      emptyLabel: 'STOP',
      count: Math.min(22, Math.floor(dt * 8.0) + 1),
      empty: false,
    };
    hud.callouts.push({ anchor: 'BALANCE_WHEEL', label: '4 HZ OSCILLATOR', ox: -84, oy: -12 });
  } else {
    hud.titleBox = {
      line1: 'SWISS LEVER ESCAPEMENT',
      line2: '8 BEATS EVERY SECOND',
      progress: seg(t, 37.65, 38.6),
    };
  }

  return { camera, mech, hud };
}
