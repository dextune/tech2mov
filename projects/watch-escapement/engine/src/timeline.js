import {
  clamp,
  evalCameraKeys,
  lerp,
  makeSlowMoBadge,
  roundTo2SigFigs,
  seg,
  smooth,
} from '../../../../_shared/engine/cutawayUtils.js';

export const TIMELINE_META = {
  durationSec: 40.0,
  fps: 30,
  totalMs: 125.0,
  totalLabel: 'OF 125 MS',
  stages: ['UNLOCK', 'IMPULSE', 'DROP', 'SWING'],
};

const BEAT_STEP_RAD = Math.PI / 15; // 12.00° (0.2094395 rad)
const PALLET_MAX_RAD = 0.21; // ±12.03° banking pin limit
const BALANCE_ENGAGE_RAD = 0.907; // Exact angle where impulse pin enters/exits fork notch (52.0°)
const BALANCE_DROP_EXIT_RAD = 1.12;
const BALANCE_MAX_RAD = 2.20;
const SECONDS_START_RAD = (78.0 * Math.PI) / 180.0; // Near 12:02 (upper-right cutaway bezel)
const SECONDS_BEAT_RAD = (0.75 * Math.PI) / 180.0; // Standard 6°/sec = 0.75° per 8Hz beat

/**
 * Camera keyframes compensated for 9:16 vertical aspect (0.5625)
 * - Full shot: Z ≈ 55, close-up: Z ≈ 19~21, 3D oblique extreme close-up (IMPULSE): Z ≈ 11.2
 */
const CAM_KEYS = [
  // 0.00~3.00s: Opening full-movement three-quarter view -> zoom into escapement close-up
  [0.0, -9.5, -3.2, 55.0, 0.0, -0.5, 0.0, 40],
  [1.1, -8.5, -2.5, 53.5, 0.0, -0.5, 0.0, 40],
  [3.0, 1.2, 1.4, 20.5, 1.0, 1.2, 0.0, 39],

  // 3.00~9.50s: UNLOCK — cyan impulse pin + pallet fork + entry ruby jewel close-up
  [6.2, 0.8, 1.1, 19.2, 0.8, 1.1, 0.0, 39],
  [9.2, -0.6, 1.2, 18.2, -0.2, 1.0, 0.0, 38],

  // 9.50~17.50s: IMPULSE — brass tooth <-> red entry ruby plane 3D oblique extreme close-up
  [10.8, -4.3, 2.8, 11.4, -1.5, 1.1, 0.0, 38],
  [14.2, -3.9, 2.5, 11.0, -1.5, 1.05, 0.0, 38],
  [17.2, -3.2, 2.1, 12.0, -1.3, 0.8, 0.0, 38],

  // 17.50~25.00s: DROP — exit ruby jewel catch & banking pin stop close-up
  [18.6, 1.6, -1.7, 19.6, -0.7, -0.5, 0.0, 39],
  [21.6, 1.4, -1.8, 18.8, -0.7, -0.6, 0.0, 39],
  [24.6, 1.8, -1.2, 20.0, -0.4, -0.3, 0.0, 39],

  // 25.00~34.80s: SWING — balance wheel & live breathing blue hairspring oblique close-up
  [26.2, 6.0, 1.8, 20.8, 3.3, 3.3, 0.35, 39],
  [30.0, 5.4, 1.4, 20.2, 3.4, 3.4, 0.4, 39],
  [34.2, 4.2, 1.5, 22.0, 2.8, 2.8, 0.25, 39],

  // 34.80~37.80s: ▶ REAL SPEED — 28,800 vph full 8Hz continuous motion + seconds hand sweep
  [35.4, -1.8, -0.6, 44.5, -0.2, -0.4, 0.0, 40],
  [37.7, -1.8, -0.6, 44.5, -0.2, -0.4, 0.0, 40],

  // 37.80~40.00s: Finale three-quarter view zoom-out
  [39.2, -9.5, -3.2, 55.0, 0.0, -0.5, 0.0, 40],
  [40.0, -9.5, -3.2, 55.0, 0.0, -0.5, 0.0, 40],
];

/**
 * Pure mechanical-time (ms) evaluator for the slow-mo segment (3.00~34.80s)
 * - Captures the true horological ratio (4.0ms impulse/unlock vs 121.0ms free harmonic oscillation)
 * - Strictly monotonically increasing across the full segment
 */
export function evalSlowMoMs(t) {
  if (t <= 3.0) return 0.0;
  if (t <= 9.5) return lerp(0.0, 1.2, seg(t, 3.0, 9.5));
  if (t <= 17.5) return lerp(1.2, 2.6, seg(t, 9.5, 17.5));
  if (t <= 25.0) return lerp(2.6, 4.0, seg(t, 17.5, 25.0));
  if (t < 34.8) return lerp(4.0, 125.0, seg(t, 25.0, 34.8));
  return 125.0;
}

/**
 * Inverse-kinematics pallet fork angle computed from cyan impulse roller pin position
 * - Keeps pin 100% centered inside the U-shaped fork notch while |thetaB| <= 0.907 rad.
 */
function solvePalletAngleFromBalance(thetaB) {
  const pinAngle = -Math.PI * 0.75 + thetaB;
  const pinX = 3.6 + 1.05 * Math.cos(pinAngle);
  const pinY = 3.6 + 1.05 * Math.sin(pinAngle);
  const forkWorldAngle = Math.atan2(pinY - 0.4, pinX - 0.4) - Math.PI * 0.25;
  return clamp(-forkWorldAngle, -PALLET_MAX_RAD, PALLET_MAX_RAD);
}

/**
 * Precision Swiss lever escapement kinematics evaluator within a single beat (125.0 MS)
 * - Even beat (dir=+1): balance CCW (-0.907 -> +2.20), fork left (-0.21) -> right (+0.21), entry unlock -> exit lock
 * - Odd beat (dir=-1): balance CW (+0.907 -> -2.20), fork right (+0.21) -> left (-0.21), exit unlock -> entry lock
 */
function evalBeatKinematics(beatIndex, msInBeat) {
  const dir = beatIndex % 2 === 0 ? 1 : -1;
  const ms = clamp(msInBeat, 0.0, 125.0);
  const baseEsc = -beatIndex * BEAT_STEP_RAD;

  let balanceAngleRad = 0.0;
  let palletAngleRad = -dir * PALLET_MAX_RAD;
  let escDelta = 0.0;
  let entryGlow = 0.0;
  let exitGlow = 0.0;
  let sparkIntensity = 0.0;
  let sparkPos = dir > 0 ? [-0.64, -1.86, 0.22] : [-2.01, 1.02, 0.22];

  if (ms < 1.2) {
    // 1) UNLOCK (0.00 ~ 1.20 MS): impulse pin pushes fork notch to lift the locking jewel
    const u = seg(ms, 0.0, 1.2);
    balanceAngleRad = dir * lerp(-BALANCE_ENGAGE_RAD, -0.28, smooth(u));
    palletAngleRad = solvePalletAngleFromBalance(balanceAngleRad);
    // Subtle recoil when overcoming real watch locking draw
    escDelta = 0.006 * Math.sin(u * Math.PI);
    if (dir > 0) entryGlow = 0.35 + 0.45 * Math.sin(u * Math.PI);
    else exitGlow = 0.35 + 0.45 * Math.sin(u * Math.PI);
  } else if (ms < 2.6) {
    // 2) IMPULSE (1.20 ~ 2.60 MS): brass tooth slides along angled ruby plane transferring energy to fork & balance
    const u = seg(ms, 1.2, 2.6);
    const s = smooth(u);
    balanceAngleRad = dir * lerp(-0.28, BALANCE_ENGAGE_RAD, s);
    palletAngleRad = solvePalletAngleFromBalance(balanceAngleRad);
    escDelta = -0.175 * s;
    const pulse = Math.sin(u * Math.PI);
    if (dir > 0) entryGlow = 0.55 + 0.45 * pulse;
    else exitGlow = 0.55 + 0.45 * pulse;
    // Subtle friction glint at impulse contact
    sparkIntensity = 0.32 * pulse;
    sparkPos = dir > 0 ? [-1.85, 1.35, 0.22] : [-0.45, -1.92, 0.22];
  } else if (ms < 4.0) {
    // 3) DROP & LOCK (2.60 ~ 4.00 MS): tooth drops, opposite ruby locking face catches it & banking pin spark
    const u = seg(ms, 2.6, 4.0);
    balanceAngleRad = dir * lerp(BALANCE_ENGAGE_RAD, BALANCE_DROP_EXIT_RAD, u);
    palletAngleRad = dir * PALLET_MAX_RAD;
    // Tooth impacts exit ruby locking face at exactly u = 0.44 (ms = 3.216 -> slow-mo t = 20.80s)
    const dropProg = seg(u, 0.0, 0.44);
    escDelta = lerp(-0.175, -BEAT_STEP_RAD, smooth(dropProg));

    if (u >= 0.42) {
      const hitDecay = 1.0 - seg(u, 0.44, 0.96);
      sparkIntensity = Math.pow(clamp(hitDecay), 1.6);
      if (dir > 0) exitGlow = 0.45 + 0.55 * hitDecay;
      else entryGlow = 0.45 + 0.55 * hitDecay;
    }
  } else {
    // 4) SWING (4.00 ~ 125.00 MS): escape wheel locked stationary; balance wheel & hairspring in pure SHM
    const u = seg(ms, 4.0, 125.0);
    const alpha0 = Math.asin(BALANCE_DROP_EXIT_RAD / BALANCE_MAX_RAD);
    const alpha1 = Math.PI - Math.asin(BALANCE_ENGAGE_RAD / BALANCE_MAX_RAD);
    balanceAngleRad = dir * BALANCE_MAX_RAD * Math.sin(lerp(alpha0, alpha1, u));
    palletAngleRad = dir * PALLET_MAX_RAD;
    escDelta = -BEAT_STEP_RAD;
  }

  const escapeAngleRad = baseEsc + escDelta;
  const escFrac = clamp(-escDelta / BEAT_STEP_RAD, 0.0, 1.0);
  const secondsHandRad = SECONDS_START_RAD - (beatIndex + escFrac) * SECONDS_BEAT_RAD;

  return {
    escapeAngleRad,
    palletAngleRad,
    balanceAngleRad,
    secondsHandRad,
    entryGlow,
    exitGlow,
    sparkIntensity,
    sparkPos,
  };
}

/**
 * Opening (0.00~3.00s): 8Hz -> smooth deceleration -> C1-continuous mapping to even beat 14 start (ms=0)
 */
function evalOpeningBeats(t) {
  if (t <= 1.1) {
    return { totalBeats: t * 8.0, instantHz: 8.0 };
  }
  if (t >= 2.95) {
    return { totalBeats: 14.0, instantHz: 0.00148 };
  }
  // Over dur = 1.85s: 8.80 -> 14.00 (remaining 5.20 beats), p'(0)=14.8(=8.0*1.85), p'(1)=0
  const u = (t - 1.1) / 1.85;
  const deltaBeats = 14.8 * u - 14.0 * u * u + 4.4 * u * u * u;
  const dpDu = Math.max(0.0027, 14.8 - 28.0 * u + 13.2 * u * u);
  return {
    totalBeats: 8.8 + deltaBeats,
    instantHz: dpDu / 1.85,
  };
}

export function evaluateTimeline(t) {
  const camera = evalCameraKeys(CAM_KEYS, t);
  const stages = TIMELINE_META.stages;

  const hud = {
    speedBadge: null,
    introCard: null,
    titleBox: null,
    timeline: {
      visible: false,
      ms: 0,
      totalLabel: TIMELINE_META.totalLabel,
      stages,
      stageIndex: 0,
      stageProgress: 0,
    },
    roundsCounter: { visible: false, count: 0, empty: false, label: 'BEATS' },
    callouts: [],
    arrows: [],
  };

  // =========================================================================
  // Act 1 (0.00 ~ 3.00s): Opening hook — 8 TICKS A SECOND / NO BATTERY. HOW?
  // =========================================================================
  if (t < 3.0) {
    const { totalBeats, instantHz } = evalOpeningBeats(t);
    const beatIdx = Math.floor(totalBeats);
    const msInBeat = (totalBeats - beatIdx) * 125.0;
    const mech = evalBeatKinematics(beatIdx, msInBeat);

    hud.introCard = {
      value: 8,
      unitLine1: 'TICKS',
      unitLine2: 'A SECOND.',
      question: 'NO BATTERY. HOW?',
      showHow: t >= 1.1,
    };

    if (t < 1.1) {
      hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    } else {
      const slowDenom = roundTo2SigFigs(clamp(8.0 / Math.max(0.00148, instantHz), 2, 5400));
      hud.speedBadge = { mode: 'SLOW', text: `SLOW-MO 1/${slowDenom.toLocaleString('en-US')}` };
    }

    if (t < 2.2) {
      hud.callouts.push({ anchor: 'MAINSPRING', label: 'MAINSPRING', ox: -16, oy: 20 });
      hud.callouts.push({ anchor: 'BALANCE_WHEEL', label: 'BALANCE WHEEL', ox: -52, oy: -22 });
      hud.callouts.push({ anchor: 'SECONDS_HAND', label: '8HZ SWEEP', ox: -42, oy: -18 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // Act 2 (3.00 ~ 34.80s): Slow-motion 4-stage breakdown (UNLOCK -> IMPULSE -> DROP -> SWING)
  // =========================================================================
  if (t < 34.8) {
    const ms = evalSlowMoMs(t);
    const mech = evalBeatKinematics(14, ms);

    let stageIndex = 0;
    let stageProgress = 0;
    if (t < 9.5) {
      stageIndex = 0;
      stageProgress = seg(t, 3.0, 9.5);
    } else if (t < 17.5) {
      stageIndex = 1;
      stageProgress = seg(t, 9.5, 17.5);
    } else if (t < 25.0) {
      stageIndex = 2;
      stageProgress = seg(t, 17.5, 25.0);
    } else {
      stageIndex = 3;
      stageProgress = seg(t, 25.0, 34.8);
    }

    hud.timeline.visible = true;
    hud.timeline.ms = ms;
    hud.timeline.stageIndex = stageIndex;
    hud.timeline.stageProgress = stageProgress;
    hud.speedBadge = makeSlowMoBadge(t, evalSlowMoMs, 0.05, 3.0, 34.8);

    if (t < 9.5) {
      // Stage 0: UNLOCK (0.00 -> 1.20 MS)
      hud.titleBox = {
        line1: 'IMPULSE PIN STRIKES',
        line2: 'AND UNLOCKS THE FORK',
        progress: seg(t, 3.05, 3.85),
      };
      hud.callouts.push({ anchor: 'IMPULSE_PIN', label: 'IMPULSE PIN', ox: 14, oy: -24 });
      hud.callouts.push({ anchor: 'PALLET_FORK', label: 'PALLET FORK', ox: 18, oy: 18 });
      hud.callouts.push({ anchor: 'ENTRY_JEWEL', label: 'ENTRY RUBY', ox: -62, oy: -24 });

      // Balance impulse pin CCW rotation arrow (+theta -> a0 < a1)
      if (t >= 3.8 && t <= 8.8) {
        hud.arrows.push({
          type: 'arc',
          centerWorld: [3.6, 3.6, 0.35],
          radius: 1.55,
          a0: -3.22,
          a1: -2.42,
        });
        // Pallet fork CW rotation arrow (-theta -> a0 > a1)
        hud.arrows.push({
          type: 'arc',
          centerWorld: [0.4, 0.4, 0.25],
          radius: 2.05,
          a0: 1.06,
          a1: 0.72,
        });
      }
    } else if (t < 17.5) {
      // Stage 1: IMPULSE (1.20 -> 2.60 MS) — 3D oblique extreme close-up of ruby impulse
      hud.titleBox = {
        line1: 'BRASS TOOTH PUSHES',
        line2: 'THE ANGLED RUBY JEWEL',
        progress: seg(t, 9.6, 10.4),
      };
      hud.callouts.push({ anchor: 'ENTRY_JEWEL', label: 'RUBY IMPULSE', ox: 16, oy: -26 });
      hud.callouts.push({ anchor: 'ESCAPE_WHEEL', label: 'ESCAPE WHEEL', ox: -22, oy: 22 });
      hud.callouts.push({ anchor: 'PALLET_FORK', label: 'PALLET FORK', ox: 14, oy: 24 });

      // Escape wheel CW rotation arrow (-theta -> a0 > a1)
      if (t >= 10.5 && t <= 16.8) {
        hud.arrows.push({
          type: 'arc',
          centerWorld: [-3.8, -1.6, 0.28],
          radius: 3.92,
          a0: 1.24,
          a1: 0.78,
        });
        // Impulse vector arrow: brass tooth pushing entry ruby outward-upward
        hud.arrows.push({
          type: 'line',
          fromWorld: [-2.25, 1.05, 0.32],
          toWorld: [-1.45, 1.85, 0.32],
        });
      }
    } else if (t < 25.0) {
      // Stage 2: DROP (2.60 -> 4.00 MS) — 12° advance & exit ruby lock
      hud.titleBox = {
        line1: 'WHEEL ADVANCES 12 DEG',
        line2: 'EXIT RUBY LOCKS IT DEAD',
        progress: seg(t, 17.6, 18.4),
      };
      hud.callouts.push({ anchor: 'EXIT_JEWEL', label: 'EXIT RUBY', ox: 18, oy: 22 });
      hud.callouts.push({ anchor: 'BANKING_PIN', label: 'BANKING PIN', ox: 14, oy: -22 });
      hud.callouts.push({ anchor: 'ESCAPE_WHEEL', label: '15-TOOTH WHEEL', ox: -24, oy: -26 });

      // Escape wheel CW 12° advance arrow (a0 > a1)
      if (t >= 18.2 && t <= 23.6) {
        hud.arrows.push({
          type: 'arc',
          centerWorld: [-3.8, -1.6, 0.28],
          radius: 3.95,
          a0: 0.24,
          a1: -0.22,
        });
      }
    } else {
      // Stage 3: SWING (4.00 -> 125.00 MS) — balance wheel & breathing blue hairspring
      hud.titleBox = {
        line1: 'HAIRSPRING STORES',
        line2: 'AND REVERSES THE SWING',
        progress: seg(t, 25.1, 25.9),
      };
      hud.callouts.push({ anchor: 'BALANCE_WHEEL', label: 'BALANCE WHEEL', ox: -54, oy: -18 });
      hud.callouts.push({ anchor: 'HAIRSPRING', label: 'HAIRSPRING', ox: -66, oy: 18 });
      hud.callouts.push({ anchor: 'BALANCE_BRIDGE', label: 'RUBY BEARING', ox: -28, oy: -26 });

      // First half (25.2~29.6s): balance CCW free swing (a0 < a1) / Second half (30.2~34.5s): return CW swing (a0 > a1)
      if (t >= 25.3 && t <= 29.5) {
        hud.arrows.push({
          type: 'arc',
          centerWorld: [3.6, 3.6, 0.65],
          radius: 3.55,
          a0: -0.15,
          a1: 0.85,
        });
      } else if (t >= 30.2 && t <= 34.5) {
        hud.arrows.push({
          type: 'arc',
          centerWorld: [3.6, 3.6, 0.65],
          radius: 3.55,
          a0: 0.85,
          a1: -0.15,
        });
      }
    }

    return { camera, mech, hud };
  }

  // =========================================================================
  // Act 3 (34.80 ~ 40.00s): ▶ REAL SPEED 28,800 vph (8Hz) continuous motion & finale
  // =========================================================================
  const dt = t - 34.8;
  const totalBeats = 15.0 + dt * 8.0; // Exact 8 beats/sec (125 MS/beat)
  const beatIdx = Math.floor(totalBeats);
  const msInBeat = (totalBeats - beatIdx) * 125.0;
  const mech = evalBeatKinematics(beatIdx, msInBeat);

  hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };

  if (t < 37.8) {
    hud.roundsCounter = {
      visible: true,
      label: 'BEATS',
      count: Math.min(24, Math.floor(dt * 8.0) + 1),
      empty: false,
    };
    hud.callouts.push({ anchor: 'MAINSPRING', label: 'MAINSPRING', ox: -14, oy: 20 });
    hud.callouts.push({ anchor: 'GEAR_TRAIN', label: 'GEAR TRAIN', ox: -28, oy: -22 });
    hud.callouts.push({ anchor: 'SECONDS_HAND', label: 'SECONDS HAND', ox: -54, oy: -18 });
  } else {
    hud.roundsCounter = {
      visible: true,
      label: 'BEATS',
      count: 24,
      empty: false,
    };
    hud.titleBox = {
      line1: 'SWISS LEVER ESCAPEMENT',
      line2: '8 TICKS A SECOND',
      progress: seg(t, 37.9, 38.65),
    };
    hud.callouts.push({ anchor: 'MOVEMENT_PLATE', label: '28800 VPH', ox: -42, oy: 16 });
  }

  return { camera, mech, hud };
}
