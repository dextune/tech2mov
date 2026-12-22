/**
 * 40.0s (1200 frames @ 30fps) automatic rifle operating-cycle animation timeline engine (Option A overhaul)
 * - Deterministically computes all camera/mechanical/HUD states as pure functions of time t (sec)
 * - Baseline 1 cycle: 12 SHOTS A SECOND = 83.0 MS
 */

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * clamp(t);
const smooth = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const seg = (t, t0, t1) => clamp((t - t0) / (t1 - t0));

// ===== Master kinematic constants (strictly synced with rifleModel.js) =====
const CYCLE_MS = 83.0;
const CARRIER_RETRACT_X = -4.20;
const BOLT_HEAD_RETRACT_X = -4.15;
const BOLT_UNLOCK_TWIST = 0.68;
const BOLT_FACE_BASE_X = 4.10; // boltFaceX = BOLT_FACE_BASE_X + boltHeadX
const MAG_TOP_BASE_X = 0.05;
const HAMMER_COCKED_RAD = 1.18;
const HAMMER_FIRED_RAD = -0.68;
const HAMMER_PIVOT_WORLD = [0.35, -0.82, 0.35];
const AUTO_SEAR_TRIP_RAD = -0.52;
const FIRING_PIN_STRIKE = 0.11;
const EJECTOR_WORLD_POS = [0.25, 0.15, -0.28];
const GAS_PORT_X = 16.25;
const MUZZLE_X = 22.8;
const BULLET_CHAMBER_X = 6.45;
const BULLET_IGNITE_X = 6.85;
const BULLET_EXIT_X = 26.5;

/**
 * Round to 2 significant figures as an integer (values < 10 rounded cleanly to nearest integer)
 */
function roundTo2Sig(val) {
  const safe = Math.max(1, val);
  if (safe < 10) return Math.round(safe);
  const mag = Math.pow(10, Math.floor(Math.log10(safe)) - 1);
  return Math.max(1, Math.round(Math.round(safe / mag) * mag));
}

/**
 * Continuous ms curve across slow-mo section (3.00 ~ 34.80s)
 * - Exact continuity at all sequence boundaries for smooth derivative (1/N slow-mo factor)
 */
function evalSlowMoMs(t) {
  const tc = clamp(t, 3.0, 34.8);
  if (tc < 6.5) {
    // FIRE (hammer strike -> firing pin -> ignition): 0.00 -> 4.20 MS
    return lerp(0.0, 4.2, seg(tc, 3.0, 6.5));
  }
  if (tc < 10.2) {
    // FIRE (bullet acceleration -> gas port -> muzzle): 4.20 -> 5.30 MS
    return lerp(4.2, 5.3, seg(tc, 6.5, 10.2));
  }
  if (tc < 13.9) {
    // GAS (gas jet -> piston kickback): 5.30 -> 6.80 MS
    return lerp(5.3, 6.8, seg(tc, 10.2, 13.9));
  }
  if (tc < 16.7) {
    // GAS (bolt carrier free travel): 6.80 -> 8.20 MS
    return lerp(6.8, 8.2, seg(tc, 13.9, 16.7));
  }
  if (tc < 20.7) {
    // UNLOCK (cam track & locking lug twist unlock): 8.20 -> 11.0 MS
    return lerp(8.2, 11.0, seg(tc, 16.7, 20.7));
  }
  if (tc < 25.9) {
    // EJECT (full retraction, hammer re-cock, case ejection): 11.0 -> 36.0 MS
    return lerp(11.0, 36.0, seg(tc, 20.7, 25.9));
  }
  if (tc < 29.8) {
    // FEED (recoil spring forward drive, new round feed): 36.0 -> 68.0 MS
    return lerp(36.0, 68.0, seg(tc, 25.9, 29.8));
  }
  // LOCK (twist lock, auto-sear trip, re-fire): 68.0 -> 83.0 MS
  return lerp(68.0, CYCLE_MS, seg(tc, 29.8, 34.8));
}

/**
 * Compute SLOW-MO 1/N denominator automatically via central finite difference (dt = 0.05)
 */
function computeSlowMoDenom(t, msFn) {
  const dt = 0.05;
  const tA = clamp(t - dt * 0.5, 3.0, 34.8);
  const tB = clamp(t + dt * 0.5, 3.0, 34.8);
  const span = Math.max(0.001, tB - tA);
  const dMsDt = Math.max(0.001, (msFn(tB) - msFn(tA)) / span);
  const rawDenom = 1000 / dMsDt;
  return roundTo2Sig(rawDenom);
}

function formatSlowMoBadge(denom) {
  return { mode: 'SLOW', text: `SLOW-MO 1/${denom.toLocaleString('en-US')}` };
}

/**
 * 3D camera keyframe interpolation (adjusted for 9:16 portrait aspect=0.5625)
 */
const CAM_KEYS = [
  // [time, camX, camY, camZ, lookX, lookY, lookZ, fov]
  [0.0, -14.0, 5.5, 68.0, 3.0, -2.5, 0.0, 44],
  [0.85, -5.5, 2.8, 49.0, 2.2, -1.9, 0.0, 44],
  [1.85, -0.5, 0.1, 24.5, 0.5, -0.5, 0.0, 42],
  [3.0, -0.2, -0.3, 19.2, 0.1, -0.6, 0.0, 40],
  [4.8, 0.8, -0.15, 18.2, 1.1, -0.45, 0.0, 40],
  [5.65, 4.6, 0.15, 12.2, 4.9, 0.1, 0.0, 38],
  [6.5, 7.6, 0.15, 9.8, 7.8, 0.15, 0.0, 38],
  [8.55, 16.25, 0.15, 10.2, 16.4, 0.15, 0.0, 38],
  [9.5, 22.8, 0.15, 11.6, 22.8, 0.15, 0.0, 38],
  [10.2, 16.0, 1.15, 11.2, 16.0, 1.05, 0.0, 38],
  [12.0, 14.8, 1.15, 13.0, 14.6, 1.05, 0.0, 38],
  [13.9, 2.8, -0.3, 33.0, 2.5, -1.0, 0.0, 42],
  [16.0, 0.8, -0.2, 23.5, 0.9, -0.6, 0.0, 40],
  // 16.7~20.7s: Oblique 3D rotating bolt & cam track close-up (shows cam track, cam lug, TEETH together)
  [17.0, 7.0, 1.5, 11.2, 2.75, 0.15, 0.0, 38],
  [19.4, 6.4, 1.4, 10.8, 2.75, 0.15, 0.0, 38],
  [20.6, 4.8, 0.8, 14.5, 2.0, 0.0, 0.0, 40],
  // 20.7~25.9s: Extraction / ejector throw / hammer re-cock side view
  [21.2, -0.1, -0.35, 20.4, 0.0, -0.55, 0.0, 40],
  [25.6, -0.4, -0.25, 21.2, -0.2, -0.45, 0.0, 40],
  // 25.9~29.8s: Recoil spring + feed + follower view
  [26.5, 0.0, 0.1, 20.5, 0.3, -0.2, 0.0, 40],
  [29.5, 0.6, -0.1, 19.5, 0.8, -0.3, 0.0, 40],
  // 29.8~34.8s: Lock twist -> auto-sear (CATCH) -> re-fire close-up
  [30.5, 4.2, 0.95, 13.8, 2.2, 0.1, 0.0, 39],
  [31.8, -0.8, -0.6, 17.8, -0.6, -0.7, 0.0, 40],
  [34.6, -0.5, -0.4, 18.2, -0.3, -0.5, 0.0, 40],
  // 34.8~36.8s: REAL SPEED 12 RPS rapid fire medium shot
  [35.2, 2.5, -1.2, 30.0, 2.2, -1.8, 0.0, 42],
  [36.8, 2.6, -1.4, 31.0, 2.2, -2.0, 0.0, 42],
  // 36.8~40.0s: Mag swap -> rack bolt -> full zoom-out finale
  [37.4, 1.8, -4.5, 31.5, 1.8, -5.0, 0.0, 44],
  [38.6, 0.8, -0.4, 29.0, 1.0, -0.9, 0.0, 43],
  [39.2, -6.5, 3.2, 54.0, 2.8, -2.2, 0.0, 44],
  [40.0, -14.0, 5.5, 68.0, 3.0, -2.5, 0.0, 44],
];

function evalCamera(t) {
  if (t <= CAM_KEYS[0][0]) {
    const k = CAM_KEYS[0];
    return { pos: [k[1], k[2], k[3]], look: [k[4], k[5], k[6]], fov: k[7] };
  }
  for (let i = 0; i < CAM_KEYS.length - 1; i++) {
    const a = CAM_KEYS[i];
    const b = CAM_KEYS[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const u = smooth((t - a[0]) / (b[0] - a[0]));
      return {
        pos: [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)],
        look: [lerp(a[4], b[4], u), lerp(a[5], b[5], u), lerp(a[6], b[6], u)],
        fov: lerp(a[7], b[7], u),
      };
    }
  }
  const k = CAM_KEYS[CAM_KEYS.length - 1];
  return { pos: [k[1], k[2], k[3]], look: [k[4], k[5], k[6]], fov: k[7] };
}

/**
 * Fast single-shot cycle for real-time auto-fire sections (opening & finale)
 * - Unifies all ejected case trajectories to (-X, +Y, +Z) upward/rearward/front-right!
 */
function evalAutoFireCycle(cyclePhase, shotIndex, baseRounds, intensityScale = 1.0) {
  const phase = clamp(cyclePhase, 0, 0.9999);
  const fire = phase < 0.16;

  let boltCarrierX = 0;
  let boltHeadX = 0;
  let twist = 0;
  if (phase >= 0.10 && phase < 0.54) {
    const u = smooth((phase - 0.10) / 0.44);
    boltCarrierX = CARRIER_RETRACT_X * u;
    boltHeadX = BOLT_HEAD_RETRACT_X * smooth(seg(u, 0.12, 1.0));
    twist = BOLT_UNLOCK_TWIST * Math.min(1, u * 2.4);
  } else if (phase >= 0.54) {
    const u = smooth((phase - 0.54) / 0.46);
    boltCarrierX = CARRIER_RETRACT_X * (1 - u);
    boltHeadX = BOLT_HEAD_RETRACT_X * (1 - u);
    twist = BOLT_UNLOCK_TWIST * (1 - smooth(seg(u, 0.72, 1.0)));
  }

  // Hammer: -0.68 rad at fire -> re-cocks to +1.18 rad on retraction -> stays cocked forward
  let hammerAngleRad = HAMMER_COCKED_RAD;
  if (phase < 0.14) {
    hammerAngleRad = lerp(HAMMER_FIRED_RAD, HAMMER_FIRED_RAD, 1);
  } else if (phase < 0.52) {
    hammerAngleRad = lerp(HAMMER_FIRED_RAD, HAMMER_COCKED_RAD, smooth(seg(phase, 0.14, 0.48)));
  }

  const flash = fire ? (1.0 - phase / 0.16) * intensityScale : 0;
  const kick = fire
    ? -0.42 * (1 - phase / 0.16) * intensityScale
    : -0.14 * (Math.abs(boltCarrierX) / Math.abs(CARRIER_RETRACT_X)) * intensityScale;

  // Up to 4 recent spent cases: all arc from ejector (0.25, 0.15, -0.28) along (-X, +Y, +Z)!
  const ejectedList = [];
  for (let k = 0; k < 4; k++) {
    if (shotIndex - k < 0) continue;
    const age = phase + k - 0.42;
    if (age > 0 && age < 2.4) {
      ejectedList.push({
        x: EJECTOR_WORLD_POS[0] - age * 4.4,
        y: EJECTOR_WORLD_POS[1] + age * 6.4 - age * age * 3.6,
        z: EJECTOR_WORLD_POS[2] + age * 1.15,
        rx: age * 3.6,
        ry: age * 2.1,
        rz: age * 6.8,
      });
    }
  }

  // Feed sync (handoff when bolt face reaches magazine top X=0.05 with no duplicate cartridge)
  const boltFaceX = BOLT_FACE_BASE_X + boltHeadX;
  const isFeeding = phase >= 0.56 && phase < 0.94 && baseRounds > 0 && boltFaceX >= MAG_TOP_BASE_X;
  const feedX = isFeeding ? Math.max(MAG_TOP_BASE_X, boltFaceX) : MAG_TOP_BASE_X;
  const feedRampU = isFeeding ? smooth(seg(feedX, 0.25, 3.35)) : 0;

  return {
    rifleKickX: kick,
    rifleKickY: Math.abs(kick) * 0.24,
    rifleKickRot: -kick * 0.022,
    boltCarrierX,
    boltHeadX,
    boltTwistRad: twist,
    firingPinOffset: fire ? FIRING_PIN_STRIKE : 0,
    hammerAngleRad,
    hammerHighlight: 0,
    triggerPull: 1.0,
    autoSearAngleRad: boltCarrierX > -0.35 ? AUTO_SEAR_TRIP_RAD : 0.0,
    chamberCaseVisible: phase < 0.42 || phase >= 0.94,
    chamberCaseX: phase >= 0.16 && phase < 0.42 ? boltHeadX : 0,
    powderVisible: fire || phase >= 0.94,
    powderGlow: flash,
    bulletVisible: fire || phase >= 0.94,
    bulletX: fire ? BULLET_IGNITE_X + (phase / 0.16) * (BULLET_EXIT_X - BULLET_IGNITE_X) : BULLET_CHAMBER_X,
    feedingVisible: isFeeding,
    feedingX: feedX,
    feedingY: lerp(-1.05, 0.15, feedRampU),
    feedingRotZ: lerp(0.16, 0.0, feedRampU),
    magHideTop: isFeeding,
    magRoundsCount: Math.max(0, baseRounds),
    magFeedShift: phase > 0.65 ? smooth((phase - 0.65) / 0.32) : 0,
    ejectedList,
    sparkIntensity: flash,
    barrelGasIntensity: flash * 0.9,
    muzzleFlashIntensity: flash * 1.15,
    gasPortIntensity: phase > 0.08 && phase < 0.24 ? 0.85 * intensityScale : 0,
  };
}

/**
 * Main timeline evaluator: time t (0.0 ~ 40.0s) -> { camera, mech, hud }
 */
export function evaluateTimeline(tRaw) {
  const t = clamp(tRaw, 0, 40.0);
  const camera = evalCamera(t);

  // Default mechanical state (round chambered, bolt locked, hammer cocked)
  let mech = {
    rifleKickX: 0,
    rifleKickY: 0,
    rifleKickRot: 0,
    boltCarrierX: 0,
    boltHeadX: 0,
    boltTwistRad: 0,
    firingPinOffset: 0,
    hammerAngleRad: HAMMER_COCKED_RAD,
    hammerHighlight: 0,
    triggerPull: 1.0,
    autoSearAngleRad: 0.0,
    chamberCaseVisible: true,
    chamberCaseX: 0,
    chamberCaseY: 0,
    chamberCaseRotZ: 0,
    powderVisible: true,
    powderGlow: 0,
    bulletVisible: true,
    bulletX: BULLET_CHAMBER_X,
    feedingVisible: false,
    feedingX: MAG_TOP_BASE_X,
    feedingY: -1.05,
    feedingRotZ: 0.16,
    magHideTop: false,
    magCatchPress: 0.0,
    magOffsetX: 0,
    magOffsetY: 0,
    magRotZ: 0,
    magRoundsCount: 25,
    magFeedShift: 0,
    ejectedList: [],
    sparkIntensity: 0,
    barrelGasIntensity: 0,
    muzzleFlashIntensity: 0,
    gasPortIntensity: 0,
  };

  // Default HUD state
  const hud = {
    speedBadge: null,
    introCard: null,
    titleBox: null,
    timeline: { visible: false, ms: 0, stageIndex: 0, stageProgress: 0 },
    roundsCounter: { visible: false, count: 30, empty: false },
    callouts: [],
    arrows: [],
  };

  // =========================================================================
  // [Sequence 1] 0.00s ~ 3.00s: Opening intro (6 RPS -> 12 RPS decel -> receiver zoom)
  // =========================================================================
  if (t < 3.0) {
    if (t < 0.85) {
      // True 6 RPS (5 rounds expended: 30 -> 25)
      const shotFloat = t * 6.0;
      const shotIdx = Math.floor(shotFloat);
      const phase = shotFloat - shotIdx;
      const magCount = Math.max(25, 30 - shotIdx);
      mech = { ...mech, ...evalAutoFireCycle(phase, shotIdx, magCount, 1.0) };
      hud.introCard = { shots: 6, showHow: false };
      hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    } else if (t < 1.85) {
      // Smoothly decelerates from 12 RPS to 0 completing exactly 4 integer cycles (no snap/teleport!)
      const u = seg(t, 0.85, 1.85);
      const oneMinusU = 1.0 - u;
      const cyclesProgress = 4.0 * (1.0 - oneMinusU * oneMinusU * oneMinusU);
      const currentRate = 12.0 * oneMinusU * oneMinusU; // dP/dt: 12.0 -> 0.0
      const shotIdx = Math.min(3, Math.floor(cyclesProgress));
      const phase = cyclesProgress >= 3.999 ? 0.0 : cyclesProgress - shotIdx;
      const tailFade = cyclesProgress > 3.0 ? 1.0 - smooth(seg(cyclesProgress, 3.0, 3.95)) : 1.0;

      // Settle flash/recoil smoothly at tail end into closed, cocked state
      mech = { ...mech, ...evalAutoFireCycle(phase, shotIdx, 25, tailFade) };
      if (cyclesProgress > 3.85) {
        const settleU = smooth(seg(cyclesProgress, 3.85, 4.0));
        mech.hammerAngleRad = lerp(mech.hammerAngleRad, HAMMER_COCKED_RAD, settleU);
        mech.firingPinOffset = lerp(mech.firingPinOffset, 0.0, settleU);
        mech.autoSearAngleRad = lerp(mech.autoSearAngleRad, 0.0, settleU);
        mech.chamberCaseVisible = true;
        mech.chamberCaseX = 0;
        mech.powderVisible = true;
        mech.powderGlow = 0;
        mech.bulletVisible = true;
        mech.bulletX = BULLET_CHAMBER_X;
        mech.muzzleFlashIntensity = 0;
        mech.barrelGasIntensity = 0;
        mech.sparkIntensity = 0;
      }
      mech.magRoundsCount = 25;
      hud.introCard = { shots: 12, showHow: true };
      const denom = currentRate > 0.001 ? roundTo2Sig(12.0 / currentRate) : computeSlowMoDenom(3.0, evalSlowMoMs);
      hud.speedBadge = formatSlowMoBadge(denom);
    } else {
      // 1.85 ~ 3.00s: Zoom into receiver in closed & cocked state
      mech.hammerAngleRad = HAMMER_COCKED_RAD;
      mech.magRoundsCount = 25;
      hud.introCard = { shots: 12, showHow: true };
      hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(3.0, evalSlowMoMs));
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 2] 3.00s ~ 6.50s: FIRE (0.00 -> 4.20 MS)
  // =========================================================================
  if (t < 6.5) {
    hud.timeline.visible = true;
    hud.timeline.stageIndex = 0; // FIRE
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = 0.36 * seg(t, 3.0, 6.5);
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'THE HAMMER HITS',
      line2: 'THE FIRING PIN',
      progress: seg(t, 3.0, 3.65),
    };

    if (t < 4.8) {
      // 3.00~4.80s: Hammer CW swing strike (+1.18 -> -0.68 rad)
      const u = smooth(seg(t, 3.1, 4.8));
      mech.hammerAngleRad = lerp(HAMMER_COCKED_RAD, HAMMER_FIRED_RAD, u);
      mech.hammerHighlight = 0.55 + 0.35 * Math.sin(t * 6.0);
      hud.callouts.push({ anchor: 'HAMMER', label: 'HAMMER', ox: 18, oy: -22 });
      if (t >= 3.7) {
        hud.callouts.push({ anchor: 'SPRING_HAMMER', label: 'SPRING', ox: 20, oy: -12 });
        hud.arrows.push({
          type: 'arc',
          centerWorld: HAMMER_PIVOT_WORLD,
          radius: 2.0,
          a0: Math.PI * 0.85,
          a1: Math.PI * 0.28,
        });
      }
    } else if (t < 5.65) {
      // 4.80~5.65s: Firing pin forward (0 -> +0.11) + primer spark
      const pinU = smooth(seg(t, 4.8, 5.25));
      mech.hammerAngleRad = HAMMER_FIRED_RAD;
      mech.firingPinOffset = lerp(0.0, FIRING_PIN_STRIKE, pinU);
      mech.sparkIntensity = smooth(seg(t, 5.0, 5.55));
      mech.powderGlow = mech.sparkIntensity * 0.65;
      hud.callouts.push({ anchor: 'FIRING_PIN', label: 'FIRING PIN', ox: -72, oy: -30 });
      hud.callouts.push({ anchor: 'PRIMER', label: 'PRIMER', ox: -62, oy: 18 });
    } else {
      // 5.65~6.50s: Powder ignition inside bottleneck case & bullet departure (6.45 -> 6.85)
      const u = smooth(seg(t, 5.65, 6.5));
      mech.hammerAngleRad = HAMMER_FIRED_RAD;
      mech.firingPinOffset = FIRING_PIN_STRIKE;
      mech.sparkIntensity = 1.0;
      mech.powderGlow = lerp(0.65, 1.0, u);
      mech.barrelGasIntensity = u * 0.65;
      mech.bulletX = lerp(BULLET_CHAMBER_X, BULLET_IGNITE_X, u);
      hud.callouts.push({ anchor: 'POWDER', label: 'POWDER', ox: -36, oy: -22 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 3] 6.50s ~ 10.20s: FIRE (4.20 -> 5.30 MS)
  // =========================================================================
  if (t < 10.2) {
    const u = seg(t, 6.5, 9.95);
    // pow=1.40 -> passes gas port X=16.25 at t≈8.54s, muzzle X=22.8 at t≈9.47s
    const accel = Math.pow(u, 1.40);
    mech.hammerAngleRad = HAMMER_FIRED_RAD;
    mech.firingPinOffset = FIRING_PIN_STRIKE;
    mech.powderVisible = false;
    mech.bulletX = lerp(BULLET_IGNITE_X, BULLET_EXIT_X, accel);
    mech.barrelGasIntensity = lerp(1.0, 0.85, u);

    // Causality fix: start gas port jetting immediately when bullet passes X=16.25!
    if (mech.bulletX >= GAS_PORT_X) {
      mech.gasPortIntensity = clamp((mech.bulletX - GAS_PORT_X) / 2.2) * 1.15;
    } else {
      mech.gasPortIntensity = 0;
    }

    // Muzzle flash: explosive ignition when bullet reaches muzzle X=22.8 (t≈9.45s)
    mech.muzzleFlashIntensity =
      mech.bulletX >= MUZZLE_X - 0.6
        ? smooth(seg(mech.bulletX, MUZZLE_X - 0.6, MUZZLE_X + 0.5)) * (1.2 - 0.25 * seg(t, 9.65, 10.2))
        : 0;
    mech.rifleKickX = -0.18 * smooth(seg(t, 6.5, 7.6));

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 0; // FIRE
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = lerp(0.36, 1.0, seg(t, 6.5, 10.2));
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'BANG: THE GAS',
      line2: 'SHOVES THE BULLET',
      progress: seg(t, 6.5, 7.15),
    };

    if (t < 9.35) {
      hud.callouts.push({ anchor: 'BULLET', label: 'BULLET', ox: 18, oy: -22 });
    }
    // Real-time camera X tracking sync
    const trackX = clamp(mech.bulletX, 7.6, 22.8);
    camera.pos[0] = trackX - 0.1;
    camera.look[0] = trackX + 0.1;
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 4] 10.20s ~ 13.90s: GAS (5.30 -> 6.80 MS)
  // =========================================================================
  if (t < 13.9) {
    const u = seg(t, 10.2, 13.9);
    mech.hammerAngleRad = HAMMER_FIRED_RAD;
    mech.powderVisible = false;
    mech.bulletVisible = false;
    mech.barrelGasIntensity = lerp(0.85, 0.35, u);
    mech.gasPortIntensity = lerp(1.15, 0.55, u);

    // Piston free-travel kickback (0 -> -0.85, bolt still locked)
    const kickBack = smooth(seg(t, 10.9, 13.85));
    mech.boltCarrierX = lerp(0.0, -0.85, kickBack);
    mech.boltHeadX = 0.0;

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 1; // GAS
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = lerp(0.05, 0.65, u);
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'SOME GAS KICKS',
      line2: 'A PISTON BACK',
      progress: seg(t, 10.2, 10.9),
    };

    if (t < 11.9) {
      hud.callouts.push({ anchor: 'GAS_PORT', label: 'GAS PORT', ox: -54, oy: -10 });
      hud.arrows.push({
        type: 'line',
        fromWorld: [GAS_PORT_X, 0.25, 0.35],
        toWorld: [GAS_PORT_X, 1.72, 0.35],
      });
    }
    if (t >= 10.9 && t < 13.1) {
      hud.callouts.push({ anchor: 'PISTON', label: 'PISTON', ox: -22, oy: -28 });
      hud.arrows.push({
        type: 'line',
        fromWorld: [15.1 + mech.boltCarrierX, 2.55, 0.35],
        toWorld: [12.7 + mech.boltCarrierX, 2.55, 0.35],
      });
    }
    if (t >= 13.1) {
      hud.callouts.push({ anchor: 'BOLT_CARRIER', label: 'BOLT CARRIER', ox: 12, oy: -24 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 5] 13.90s ~ 16.70s: GAS (6.80 -> 8.20 MS)
  // =========================================================================
  if (t < 16.7) {
    const u = seg(t, 13.9, 16.7);
    mech.hammerAngleRad = HAMMER_FIRED_RAD;
    mech.powderVisible = false;
    mech.bulletVisible = false;
    mech.barrelGasIntensity = lerp(0.35, 0.08, u);
    mech.gasPortIntensity = lerp(0.45, 0.1, u);
    mech.boltCarrierX = lerp(-0.85, -1.15, smooth(u));
    mech.boltHeadX = 0.0;

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 1; // GAS
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = lerp(0.65, 1.0, u);
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'WHY BACK?',
      line2: 'TO RELOAD ITSELF',
      progress: seg(t, 13.9, 14.55),
    };
    // Separate callout and yellow arrow vertically to avoid overlap
    hud.callouts.push({ anchor: 'BOLT_CARRIER', label: 'BOLT CARRIER', ox: 14, oy: -18 });
    hud.arrows.push({
      type: 'line',
      fromWorld: [1.8 + mech.boltCarrierX, 2.85, 0.35],
      toWorld: [-1.8 + mech.boltCarrierX, 2.85, 0.35],
    });
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 6] 16.70s ~ 20.70s: UNLOCK (8.20 -> 11.0 MS)
  // =========================================================================
  if (t < 20.7) {
    const u = seg(t, 16.7, 20.7);
    const twistU = smooth(seg(t, 17.1, 20.2));
    mech.hammerAngleRad = HAMMER_FIRED_RAD;
    mech.powderVisible = false;
    mech.bulletVisible = false;
    mech.boltCarrierX = lerp(-1.15, -1.85, smooth(u));
    mech.boltHeadX = lerp(0.0, -0.15, smooth(seg(t, 19.6, 20.7)));
    mech.boltTwistRad = lerp(0.0, BOLT_UNLOCK_TWIST, twistU);

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 2; // UNLOCK
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = u;
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'THE BOLT TWISTS TO',
      line2: 'UNLOCK ITS TEETH',
      progress: seg(t, 16.7, 17.4),
    };

    hud.callouts.push({ anchor: 'TEETH', label: 'TEETH', ox: 12, oy: -26 });
    hud.callouts.push({ anchor: 'CAM_TRACK', label: 'CAM TRACK', ox: 8, oy: -34 });
    hud.arrows.push({
      type: 'arc3D',
      centerWorld: [3.65 + mech.boltHeadX, 0.15, 0.0],
      radius: 1.05,
      a0: -0.35,
      a1: BOLT_UNLOCK_TWIST,
    });
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 7] 20.70s ~ 25.90s: EJECT (11.0 -> 36.0 MS)
  // =========================================================================
  if (t < 25.9) {
    const u = seg(t, 20.7, 25.9);
    // At t=24.10s, boltHeadX ≈ -3.84 (case base X ≈ +0.26, exact strike on fixed ejector X=+0.25!)
    const pullU = smooth(seg(t, 20.7, 24.8));
    mech.powderVisible = false;
    mech.bulletVisible = false;

    mech.boltCarrierX = lerp(-1.85, CARRIER_RETRACT_X, pullU);
    mech.boltHeadX = lerp(-0.15, BOLT_HEAD_RETRACT_X, pullU);
    mech.boltTwistRad = BOLT_UNLOCK_TWIST;

    // Hammer re-cock (-0.68 -> +1.18 rad)
    const cockU = smooth(seg(t, 20.9, 23.5));
    mech.hammerAngleRad = lerp(HAMMER_FIRED_RAD, HAMMER_COCKED_RAD, cockU);
    mech.hammerHighlight = t < 23.6 ? 0.65 : 0.0;

    // Fixed ejector impact at t=24.10s -> eject case from exact world position along (-X, +Y, +Z)!
    if (t < 24.1) {
      mech.chamberCaseVisible = true;
      mech.chamberCaseX = mech.boltHeadX;
    } else {
      mech.chamberCaseVisible = false;
      const ejU = seg(t, 24.1, 25.9);
      mech.ejectedList.push({
        x: EJECTOR_WORLD_POS[0] - ejU * 2.4,
        y: EJECTOR_WORLD_POS[1] + smooth(ejU) * 4.0,
        z: EJECTOR_WORLD_POS[2] + ejU * 0.98,
        rx: ejU * 0.9,
        ry: ejU * 0.6,
        rz: ejU * 1.6,
      });
    }

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 3; // EJECT
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = u;
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'IT PULLS OUT THE CASE',
      line2: 'AND RE-COCKS THE HAMMER',
      progress: seg(t, 20.7, 21.55),
    };

    if (t < 23.6) {
      hud.callouts.push({ anchor: 'HAMMER', label: 'HAMMER', ox: 14, oy: -26 });
      hud.callouts.push({ anchor: 'CLAW', label: 'CLAW', ox: -10, oy: -22 });
      hud.arrows.push({
        type: 'arc',
        centerWorld: HAMMER_PIVOT_WORLD,
        radius: 2.0,
        a0: Math.PI * 0.28,
        a1: Math.PI * 0.85,
      });
    } else {
      hud.callouts.push({ anchor: 'EJECTOR', label: 'EJECTOR', ox: 12, oy: -24 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 8] 25.90s ~ 29.80s: FEED (36.0 -> 68.0 MS)
  // =========================================================================
  if (t < 29.8) {
    const u = seg(t, 25.9, 29.8);
    mech.powderVisible = false;
    mech.bulletVisible = false;
    mech.chamberCaseVisible = false;
    mech.hammerAngleRad = HAMMER_COCKED_RAD;

    mech.boltCarrierX = lerp(CARRIER_RETRACT_X, -0.95, smooth(u));
    mech.boltHeadX = lerp(BOLT_HEAD_RETRACT_X, -0.05, smooth(seg(t, 25.95, 29.75)));
    // Hold unlocked bolt twist angle until feeding completes
    mech.boltTwistRad = BOLT_UNLOCK_TWIST;
    mech.magRoundsCount = 24;

    // Exact round feeding handoff without overlap or clipping
    const boltFaceX = BOLT_FACE_BASE_X + mech.boltHeadX;
    if (boltFaceX >= MAG_TOP_BASE_X) {
      mech.magHideTop = true;
      mech.feedingVisible = true;
      mech.feedingX = Math.max(MAG_TOP_BASE_X, boltFaceX);
      const rampU = smooth(seg(mech.feedingX, 0.25, 3.35));
      mech.feedingY = lerp(-1.05, 0.15, rampU);
      mech.feedingRotZ = lerp(0.16, 0.0, rampU);
      mech.magFeedShift = smooth(seg(mech.feedingX, 1.4, 3.6));
    } else {
      mech.magHideTop = false;
      mech.feedingVisible = false;
    }

    // Continuation of ejected case trajectory from Sequence 7 (-X, +Y, +Z)
    const flyU = seg(t, 25.9, 29.8);
    if (flyU < 0.82) {
      mech.ejectedList.push({
        x: EJECTOR_WORLD_POS[0] - 2.4 - flyU * 4.2,
        y: EJECTOR_WORLD_POS[1] + 4.0 + flyU * 2.8 - flyU * flyU * 2.2,
        z: EJECTOR_WORLD_POS[2] + 0.98 + flyU * 0.9,
        rx: 0.9 + flyU * 2.2,
        ry: 0.6 + flyU * 1.4,
        rz: 1.6 + flyU * 3.0,
      });
    }

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 4; // FEED
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = u;
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'THE SPRING SHOVES IN',
      line2: 'A NEW ROUND',
      progress: seg(t, 25.9, 26.6),
    };

    if (t < 27.1) {
      hud.callouts.push({ anchor: 'SPRING_RECOIL', label: 'SPRING', ox: 12, oy: -22 });
      hud.arrows.push({
        type: 'line',
        fromWorld: [-4.8, 1.85, 0.35],
        toWorld: [-2.6, 1.85, 0.35],
      });
    } else if (t < 29.4) {
      hud.callouts.push({ anchor: 'NEW_ROUND', label: 'NEW ROUND', ox: -46, oy: -24 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 9] 29.80s ~ 34.80s: LOCK (68.0 -> 83.0 MS)
  // =========================================================================
  if (t < 34.8) {
    const u = seg(t, 29.8, 34.8);
    mech.powderVisible = true;
    mech.chamberCaseVisible = true;
    mech.bulletVisible = true;
    mech.bulletX = BULLET_CHAMBER_X;
    mech.magRoundsCount = 24;
    mech.triggerPull = 1.0;

    if (t < 31.3) {
      // 29.80~31.30s: Physical bolt locking twist (+0.68 -> 0.0 rad)
      const twistLockU = smooth(seg(t, 29.8, 31.2));
      mech.boltCarrierX = lerp(-0.95, -0.40, smooth(seg(t, 29.8, 31.3)));
      mech.boltHeadX = lerp(-0.05, 0.0, twistLockU);
      mech.boltTwistRad = lerp(BOLT_UNLOCK_TWIST, 0.0, twistLockU);
      mech.autoSearAngleRad = 0.0;
      mech.hammerAngleRad = HAMMER_COCKED_RAD;
      hud.callouts.push({ anchor: 'TEETH', label: 'TEETH', ox: 14, oy: -24 });
      hud.arrows.push({
        type: 'arc3D',
        centerWorld: [3.65, 0.15, 0.0],
        radius: 1.05,
        a0: BOLT_UNLOCK_TWIST,
        a1: -0.35,
      });
    } else if (t < 32.9) {
      // 31.30~32.90s: Bolt carrier trip lug releases auto-sear (CATCH)
      const tripU = smooth(seg(t, 31.3, 32.85));
      mech.boltCarrierX = lerp(-0.40, 0.0, tripU);
      mech.boltHeadX = 0.0;
      mech.boltTwistRad = 0.0;
      mech.autoSearAngleRad = lerp(0.0, AUTO_SEAR_TRIP_RAD, smooth(seg(t, 31.5, 32.85)));
      mech.hammerAngleRad = HAMMER_COCKED_RAD;
      hud.callouts.push({ anchor: 'CATCH', label: 'CATCH', ox: 14, oy: -20 });
      hud.callouts.push({ anchor: 'TRIGGER', label: 'TRIGGER', ox: 16, oy: -10 });
      hud.arrows.push({
        type: 'line',
        fromWorld: [-3.2, 0.85, 0.35],
        toWorld: [-1.4, 0.85, 0.35],
      });
    } else {
      // 32.90~34.80s: Hammer drops and strikes primer again!
      const strikeU = smooth(seg(t, 32.9, 34.5));
      mech.boltCarrierX = 0.0;
      mech.boltHeadX = 0.0;
      mech.boltTwistRad = 0.0;
      mech.autoSearAngleRad = AUTO_SEAR_TRIP_RAD;
      mech.hammerAngleRad = lerp(HAMMER_COCKED_RAD, HAMMER_FIRED_RAD, strikeU);
      mech.hammerHighlight = 0.65;
      if (t >= 34.45) {
        mech.firingPinOffset = lerp(0.0, FIRING_PIN_STRIKE, smooth(seg(t, 34.45, 34.65)));
        mech.sparkIntensity = smooth(seg(t, 34.45, 34.78));
      }
      hud.callouts.push({ anchor: 'HAMMER', label: 'HAMMER', ox: 14, oy: -24 });
    }

    hud.timeline.visible = true;
    hud.timeline.stageIndex = 5; // LOCK
    hud.timeline.ms = evalSlowMoMs(t);
    hud.timeline.stageProgress = u;
    hud.speedBadge = formatSlowMoBadge(computeSlowMoDenom(t, evalSlowMoMs));
    hud.titleBox = {
      line1: 'TRIGGER STILL HELD?',
      line2: 'IT TRIPS THE HAMMER AGAIN',
      progress: seg(t, 29.8, 30.7),
    };
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 10] 34.80s ~ 36.80s: REAL SPEED 12 RPS (24 -> 0 EMPTY, no teleport!)
  // =========================================================================
  if (t < 36.8) {
    const dt = t - 34.8;
    const rate = 12.0;
    const shotFloat = dt * rate;
    const shotIdx = Math.floor(shotFloat);
    const phase = shotFloat - shotIdx;
    const remaining = Math.max(0, 24 - shotIdx);

    if (remaining > 0) {
      mech = { ...mech, ...evalAutoFireCycle(phase, shotIdx, remaining, 1.0) };
    } else {
      mech.boltCarrierX = 0;
      mech.boltHeadX = 0;
      mech.boltTwistRad = 0;
      mech.magRoundsCount = 0;
      mech.chamberCaseVisible = false;
      mech.powderVisible = false;
      mech.bulletVisible = false;
    }

    mech.triggerPull = 1.0;
    hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    hud.roundsCounter = { visible: true, count: remaining, empty: remaining === 0 };
    return { camera, mech, hud };
  }

  // =========================================================================
  // [Sequence 11] 36.80s ~ 40.00s: Mag reload, actual first-round chambering & zoom-out
  // =========================================================================
  hud.speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
  mech.triggerPull = 0.0; // Finger completely off trigger during reload
  mech.boltCarrierX = 0;
  mech.boltHeadX = 0;
  mech.boltTwistRad = 0;
  mech.hammerAngleRad = HAMMER_COCKED_RAD;
  mech.powderVisible = false;
  mech.bulletVisible = false;
  mech.chamberCaseVisible = false;

  if (t < 37.55) {
    // 36.80~37.55s: Press mag catch (magCatchPress=1.0) + rock out/drop empty mag
    const u = smooth(seg(t, 36.8, 37.55));
    mech.magCatchPress = smooth(seg(t, 36.8, 36.95)) * (1.0 - smooth(seg(t, 37.35, 37.55)));
    mech.magRoundsCount = 0;
    mech.magOffsetY = lerp(0, -14.0, u * u);
    mech.magRotZ = lerp(0, -0.38, u);
    hud.roundsCounter = { visible: true, count: 0, empty: true };
  } else if (t < 38.30) {
    // 37.55~38.30s: Rock in fresh 30-round magazine
    const u = smooth(seg(t, 37.55, 38.25));
    mech.magCatchPress = t > 38.12 && t < 38.28 ? 0.5 : 0.0;
    mech.magRoundsCount = 30;
    mech.magOffsetY = lerp(-13.5, 0, u);
    mech.magRotZ = lerp(0.32, 0, u);
    const seated = t >= 38.15;
    hud.roundsCounter = { visible: true, count: seated ? 30 : 0, empty: !seated };
  } else if (t < 39.05) {
    // 38.30~39.05s: Rack bolt back & forward to chamber actual first round (30 -> 29)
    const rackU = seg(t, 38.3, 39.05);
    if (rackU < 0.45) {
      const pullU = smooth(rackU / 0.45);
      mech.boltCarrierX = CARRIER_RETRACT_X * pullU;
      mech.boltHeadX = BOLT_HEAD_RETRACT_X * pullU;
      mech.boltTwistRad = BOLT_UNLOCK_TWIST * Math.min(1, pullU * 2.0);
      mech.magRoundsCount = 30;
      hud.roundsCounter = { visible: true, count: 30, empty: false };
    } else {
      const fwdU = smooth((rackU - 0.45) / 0.55);
      mech.boltCarrierX = CARRIER_RETRACT_X * (1.0 - fwdU);
      mech.boltHeadX = BOLT_HEAD_RETRACT_X * (1.0 - fwdU);
      mech.boltTwistRad = BOLT_UNLOCK_TWIST * (1.0 - smooth(seg(fwdU, 0.72, 1.0)));

      const boltFaceX = BOLT_FACE_BASE_X + mech.boltHeadX;
      if (rackU >= 0.94) {
        // Chambering complete
        mech.magRoundsCount = 29;
        mech.magHideTop = false;
        mech.feedingVisible = false;
        mech.chamberCaseVisible = true;
        mech.powderVisible = true;
        mech.bulletVisible = true;
        mech.bulletX = BULLET_CHAMBER_X;
      } else if (boltFaceX >= MAG_TOP_BASE_X) {
        mech.magRoundsCount = 29;
        mech.magHideTop = true;
        mech.feedingVisible = true;
        mech.feedingX = Math.max(MAG_TOP_BASE_X, boltFaceX);
        const rampU = smooth(seg(mech.feedingX, 0.25, 3.35));
        mech.feedingY = lerp(-1.05, 0.15, rampU);
        mech.feedingRotZ = lerp(0.16, 0.0, rampU);
        mech.magFeedShift = smooth(seg(mech.feedingX, 1.4, 3.6));
      } else {
        mech.magRoundsCount = 30;
      }
      hud.roundsCounter = { visible: true, count: mech.magRoundsCount, empty: false };
    }
  } else {
    // 39.05~40.00s: Full-shot zoom-out finale (29-rd mag + round chambered + hammer cocked)
    mech.magRoundsCount = 29;
    mech.chamberCaseVisible = true;
    mech.powderVisible = true;
    mech.bulletVisible = true;
    mech.bulletX = BULLET_CHAMBER_X;
    mech.hammerAngleRad = HAMMER_COCKED_RAD;
    hud.roundsCounter = { visible: true, count: 29, empty: false };
  }

  if (t >= 39.05) {
    hud.titleBox = {
      line1: 'FULL-AUTO CYCLE',
      line2: '12 SHOTS A SECOND',
      progress: seg(t, 39.05, 39.65),
    };
  }

  return { camera, mech, hud };
}
