import {
  clamp,
  evalCameraKeys,
  lerp,
  makeSlowMoBadge,
  seg,
  smooth,
} from '../../../../core/engine/cutawayUtils.js';

/**
 * Hydroelectric Dam Deterministic Pure Timeline Engine
 * - Taxonomy: continuous-flow (HEAD -> GATE -> TURB -> GEN -> GRID)
 * - Physics: 100 m net head (9.8 BAR), Francis turbine (113 m^3/s, ~90% eff -> 100 MW),
 *   24-pole 60 Hz synchronous generator locked at exact 300 RPM (5.0 rev/s = 200 ms/rev)
 * - Act 2 (3.0 - 34.8s): strictly linear 1,000 ms simulated (= exact 5.0 CW revolutions @ SLOW-MO 1/32),
 *   proving that opening cyan wicket gates (0.50 -> 1.00) raises torque & POWER (45 -> 100 MW)
 *   while shaft RPM remains 100% grid-locked at 300 RPM!
 * - Act 3 (34.8 - 37.6s): honest REAL SPEED (300 RPM = 5.0 rev/s = 60 deg/frame at 30fps)
 */
export const TIMELINE_META = {
  fps: 30,
  durationSec: 40.0,
  totalMs: 1000.0,
  unit: 'MS',
  totalLabel: '5 REVS (1.0 S)',
  stages: ['HEAD', 'GATE', 'TURB', 'GEN', 'GRID'],
};

const REV_RAD = Math.PI * 2;
const REAL_RPS = 5.0; // 300 RPM = 5.0 rev/s = 200 ms/rev
const ACT2_START = 3.0;
const ACT2_END = 34.8;
const ACT2_SPAN = ACT2_END - ACT2_START; // 31.8s -> 31.8s / 1.0s = 31.8 -> SLOW-MO 1/32!

/**
 * Strictly linear Act 2 simulated time (0.0 -> 1000.0 ms over 3.0 -> 34.8s).
 * Keeping d(ms)/dt strictly constant ensures rock-steady 300 RPM angular speed in slow-mo!
 */
export function evalSlowMoMs(t) {
  return seg(t, ACT2_START, ACT2_END) * 1000.0;
}

// Camera keyframe table: [t, camX, camY, camZ, lookX, lookY, lookZ, fov]
const CAM_KEYS = [
  // Shot 1: Hook — full dam cutaway, crisp 9:16 fill with zero horizontal clipping (Z = 60.5)
  [0.0, 0.45, 0.2, 60.5, 0.45, 0.2, 0.0, 40],
  [2.5, 0.45, 0.2, 59.8, 0.45, 0.2, 0.0, 40],

  // Shot 2: Hydrostatic Head — reservoir depth gradient + entire triangular concrete gravity wall
  [3.6, -3.2, 1.6, 38.0, -3.0, 1.4, 0.0, 40],
  [8.6, -3.0, 1.4, 37.5, -2.9, 1.2, 0.0, 40],

  // Shot 3: Intake & Pressurized Penstock — tracking down steel conduit
  [9.6, -0.8, 2.2, 26.5, -0.2, 1.6, 0.0, 40],
  [14.8, 1.8, -1.2, 25.5, 2.2, -1.6, -0.8, 40],

  // Shot 4: Francis Reaction Turbine & Wicket Gates — 3D oblique macro (stator completely above top title!)
  [16.1, 8.5, -2.5, 16.6, 6.2, -4.65, 0.0, 40],
  [22.0, 8.2, -2.6, 17.0, 6.3, -4.75, 0.0, 40],

  // Shot 5: 24-Pole Synchronous Generator — 3D oblique macro on rotor poles + spider + copper stator
  [23.2, 7.9, 3.2, 17.6, 6.2, 2.6, 0.0, 40],
  [28.5, 7.6, 3.0, 18.0, 6.2, 2.6, 0.0, 40],

  // Shot 6: Step-Up Transformer, HV Grid & Submerged Draft Tube Recovery
  [29.8, 5.8, 1.4, 36.0, 6.4, 1.2, 0.0, 40],
  [34.3, 5.8, 1.4, 36.0, 6.4, 1.2, 0.0, 40],

  // Shot 7: True Real Speed (300 RPM) — full cutaway showcase (Z = 59.5)
  [35.2, 0.45, 0.2, 59.5, 0.45, 0.2, 0.0, 40],
  [37.4, 0.45, 0.2, 59.5, 0.45, 0.2, 0.0, 40],

  // Shot 8: Finale establishing pull-back
  [38.4, 0.45, 0.2, 62.5, 0.45, 0.2, 0.0, 40],
  [40.0, 0.45, 0.2, 62.5, 0.45, 0.2, 0.0, 40],
];

/**
 * Continuous cumulative simulated seconds s_sim(t):
 * - Act 1 (0.0 .. 1.6s): Real speed (5 rev/s), then smooth deceleration (1.6 .. 3.0s) into 1/32 slow-mo
 * - Act 2 (3.0 .. 34.8s): Exact 1.000 simulated second (= 5.0 revolutions, constant angular velocity!)
 * - Act 3 & Finale (34.8 .. 40.0s): Exact real speed (1.0 sim sec per real sec = 300 RPM!)
 */
function evalCumulativeSimSec(t) {
  const act2Rate = 1.0 / ACT2_SPAN; // 1.0 / 31.8 = 0.0314465 sim sec / real sec

  // Segment 1a: 0.0 -> 1.6s at full real speed (rate = 1.0)
  const t1a = 1.6;
  const s1a = t1a * 1.0;
  if (t <= t1a) return t * 1.0;

  // Segment 1b: 1.6 -> 3.0s smooth cosine ramp from rate 1.0 down to act2Rate
  // Integral of [act2Rate + (1 - act2Rate)*0.5*(1 + cos(PI*u))] over [0, L]
  const L1b = ACT2_START - t1a; // 1.4s
  const avgRate1b = 0.5 * (1.0 + act2Rate);
  if (t <= ACT2_START) {
    const u = (t - t1a) / L1b;
    return s1a + L1b * (act2Rate * u + (1.0 - act2Rate) * 0.5 * (u + Math.sin(Math.PI * u) / Math.PI));
  }
  const sAtAct2Start = s1a + L1b * avgRate1b;

  // Segment 2: 3.0 -> 34.8s strictly constant rate = 1.0 / 31.8 (exact 1.000 sim sec = 5.0 revs!)
  if (t <= ACT2_END) {
    return sAtAct2Start + (t - ACT2_START) * act2Rate;
  }
  const sAtAct2End = sAtAct2Start + 1.0;

  // Segment 3: 34.8 -> 40.0s exact true REAL SPEED (rate = 1.0 -> 300 RPM = 5.0 rev/s!)
  return sAtAct2End + (t - ACT2_END) * 1.0;
}

export function evaluateTimeline(tRaw) {
  const t = clamp(Number(tRaw) || 0, 0, TIMELINE_META.durationSec);
  const camera = evalCameraKeys(CAM_KEYS, t);

  // Continuous CW shaft rotation (rotation.y = shaftAngle < 0 = CW looking down from +Y!)
  const simSec = evalCumulativeSimSec(t);
  const shaftAngle = -simSec * REAL_RPS * REV_RAD;

  // Continuous hydraulic flow phase (always advancing monotonically; smooth visual speed in slow-mo & real speed)
  const flowPhase = (t * 0.14 + simSec * 0.32) % 1.0;

  // Hydrostatic head stays constant at 9.8 BAR (100 m net head)
  const headBar = 9.8;

  // Isolation intake gate remains parked 100% open during continuous generation
  const gateLift = 1.0;

  // Wicket gates modulate flow & powerMw while 300 RPM stays strictly locked!
  // - Act 1 Hook (0..3s): Full 100 MW showcase (wicketOpen = 1.00)
  // - Act 2 Shots 2-3 (3..17s): Part-load 45 MW baseline (wicketOpen = 0.50)
  // - Act 2 Shot 4 (17.0..21.5s): Wicket gates smoothly pivot OPEN (0.50 -> 1.00) -> POWER surges 45 -> 100 MW!
  // - Act 2 Shots 5-6 & Act 3 (21.5..40s): Rated 100 MW output (wicketOpen = 1.00)
  let wicketOpen = 1.0;
  if (t >= 3.0 && t < 3.6) {
    wicketOpen = lerp(1.0, 0.50, smooth(seg(t, 3.0, 3.6)));
  } else if (t >= 3.6 && t < 17.0) {
    wicketOpen = 0.50;
  } else if (t >= 17.0 && t < 21.5) {
    wicketOpen = lerp(0.50, 1.00, smooth(seg(t, 17.0, 21.5)));
  } else {
    wicketOpen = 1.00;
  }

  // Linear relation from part-load (0.50 -> 45 MW) to rated load (1.00 -> 100 MW)
  const powerMw = lerp(45.0, 100.0, clamp((wicketOpen - 0.50) / 0.50, 0.0, 1.0));
  const pressureHighlight = t >= 3.2 && t <= 9.0 ? smooth(seg(t, 3.2, 4.2)) * (1.0 - smooth(seg(t, 8.2, 9.0))) : 0.0;

  const mech = {
    shaftAngle,
    flowPhase,
    headBar,
    powerMw,
    wicketOpen,
    gateLift,
    pressureHighlight,
  };

  // --- HUD Construction (Pure ASCII FONT_5X7, thermal-telemetry preset) ---
  const isAct1 = t < ACT2_START;
  const isAct2 = t >= ACT2_START && t < ACT2_END;
  const isAct3 = t >= ACT2_END && t < 37.6;
  const isFinale = t >= 37.6;

  let speedBadge = null;
  let introCard = null;
  let titleBox = null;
  let callouts = [];
  let arrows = [];
  let timeline = {
    visible: false,
    ms: evalSlowMoMs(t),
    unit: TIMELINE_META.unit,
    totalLabel: TIMELINE_META.totalLabel,
    stages: TIMELINE_META.stages,
    stageIndex: 0,
    stageProgress: 0,
  };
  let roundsCounter = { visible: false, label: 'LOCKED 300 RPM', count: '100 MW' };

  if (isAct1) {
    speedBadge = { mode: 'REAL', text: t < 1.6 ? 'REAL SPEED' : 'SLOWING DOWN' };
    introCard = {
      value: '100',
      unitLine1: 'MEGAWATTS',
      unitLine2: 'FROM GRAVITY.',
      showHow: t >= 1.35,
      question: 'HOW?',
    };
    // Keep Shot 1 callouts cleanly below y = 104 so they never collide with HOW? (y = 76..90)
    if (t >= 0.4 && t < 2.8) {
      callouts = [
        { anchor: 'RESERVOIR', label: '100M RESERVOIR', ox: -14, oy: 24 },
        { anchor: 'POWERHOUSE', label: 'POWERHOUSE', ox: -10, oy: 48 },
      ];
    }
  } else if (isAct2) {
    speedBadge = makeSlowMoBadge(t, evalSlowMoMs, {
      unit: 'MS',
      dt: 0.05,
      minT: ACT2_START,
      maxT: ACT2_END,
    });
    timeline.visible = true;

    if (t < 9.0) {
      // Stage 0: HEAD (3.0 - 9.0s)
      timeline.stageIndex = 0;
      timeline.stageProgress = seg(t, 3.0, 9.0);
      titleBox = {
        line1: 'DEPTH = PRESSURE',
        line2: 'P = RHO G H (9.8 BAR)',
        progress: seg(t, 3.2, 4.3),
      };
      callouts = [
        { anchor: 'RESERVOIR', label: '100M HEAD', ox: -16, oy: -42 },
        { anchor: 'SPILLWAY', label: 'SPILLWAY GATE', ox: 14, oy: -22 },
        { anchor: 'GRAVITY_WALL', label: 'GRAVITY WALL', ox: 16, oy: 22 },
      ];
      // Vertical 100 m head height arrow on left side of reservoir
      arrows = [
        { type: 'line', fromWorld: [-8.8, 8.6, 0.4], toWorld: [-8.8, -3.5, 0.4] },
      ];
    } else if (t < 15.5) {
      // Stage 1: GATE / PENSTOCK (9.0 - 15.5s)
      timeline.stageIndex = 1;
      timeline.stageProgress = seg(t, 9.0, 15.5);
      titleBox = {
        line1: 'PRESSURIZED PENSTOCK',
        line2: 'STEADY FLOW -> 9.8 BAR',
        progress: seg(t, 9.2, 10.3),
      };
      callouts = [
        { anchor: 'INTAKE_GATE', label: 'INTAKE GATE', ox: -24, oy: -30 },
        { anchor: 'PENSTOCK', label: 'STEEL PENSTOCK', ox: 26, oy: -12 },
      ];
      arrows = [
        { type: 'line', fromWorld: [-1.4, 2.3, 0.4], toWorld: [1.8, -1.6, -0.8] },
      ];
    } else if (t < 22.5) {
      // Stage 2: TURB (15.5 - 22.5s) — Wicket gates open 0.50 -> 1.00 while 300 RPM stays locked!
      timeline.stageIndex = 2;
      timeline.stageProgress = seg(t, 15.5, 22.5);
      titleBox =
        t < 18.8
          ? {
              line1: 'FRANCIS TURBINE',
              line2: 'GATES OPEN: 45->100 MW',
              progress: seg(t, 15.7, 16.8),
            }
          : {
              line1: 'TORQUE UP, RPM LOCKED',
              line2: 'FIXED 300 RPM = 60 HZ',
              progress: seg(t, 18.8, 19.8),
            };
      callouts = [
        { anchor: 'WICKET_GATES', label: 'WICKET GATES', ox: -52, oy: -48 },
        { anchor: 'FRANCIS_RUNNER', label: '13-BLADE RUNNER', ox: 20, oy: -54 },
        { anchor: 'DRAFT_TUBE', label: 'DRAFT TUBE', ox: 14, oy: 30 },
      ];
      // CW rotation arrow around Francis runner in XZ plane (increasing angle = CW from +Y!)
      arrows = [
        { type: 'arcXZ', centerWorld: [6.2, -2.55, 0.0], radius: 1.55, a0: -0.25, a1: 1.25 },
        { type: 'line', fromWorld: [6.2, -4.5, 0.5], toWorld: [8.6, -5.6, 0.5] },
      ];
    } else if (t < 29.0) {
      // Stage 3: GEN (22.5 - 29.0s) — 24-Pole Synchronous Generator
      timeline.stageIndex = 3;
      timeline.stageProgress = seg(t, 22.5, 29.0);
      titleBox = {
        line1: '24-POLE GENERATOR',
        line2: '300 RPM LOCKED = 60 HZ',
        progress: seg(t, 22.7, 23.8),
      };
      callouts = [
        { anchor: 'ROTOR_POLES', label: '24-POLE ROTOR', ox: -48, oy: -82 },
        { anchor: 'STATOR_COILS', label: 'COPPER STATOR', ox: -36, oy: 74 },
      ];
      // CW rotation arrow around 24-pole rotor top in XZ plane
      arrows = [
        { type: 'arcXZ', centerWorld: [6.2, 4.15, 0.0], radius: 1.95, a0: -0.2, a1: 1.3 },
      ];
    } else {
      // Stage 4: GRID (29.0 - 34.8s) — Transformer & Submerged Draft Tube Pressure Recovery
      timeline.stageIndex = 4;
      timeline.stageProgress = seg(t, 29.0, 34.8);
      titleBox = {
        line1: 'GRID + DIFFUSER EXIT',
        line2: '100 MW + PRESSURE RECOVERY',
        progress: seg(t, 29.2, 30.3),
      };
      callouts = [
        { anchor: 'TRANSFORMER', label: 'STEP-UP XFMR', ox: -88, oy: -32 },
        { anchor: 'TAILRACE', label: 'SUBMERGED EXIT', ox: -42, oy: 28 },
      ];
      arrows = [
        { type: 'line', fromWorld: [9.8, 6.4, 0.2], toWorld: [12.1, 8.2, 0.2] },
      ];
    }
  } else if (isAct3) {
    speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    titleBox = {
      line1: 'TRUE 300 RPM (5 REV/S)',
      line2: '90% HYDRO EFFICIENCY',
      progress: seg(t, 34.9, 35.6),
    };
    callouts = [
      { anchor: 'ROTOR_POLES', label: '300 RPM LOCKED', ox: -62, oy: -52 },
    ];
    roundsCounter = {
      visible: true,
      label: 'GRID OUTPUT',
      count: '100 MW',
    };
  } else if (isFinale) {
    speedBadge = { mode: 'REAL', text: 'REAL SPEED' };
    titleBox = {
      line1: 'HYDROELECTRIC DAM',
      line2: '100 MW FROM GRAVITY',
      progress: seg(t, 37.7, 38.6),
    };
    roundsCounter = {
      visible: true,
      label: '300 RPM - 60 HZ',
      count: '100 MW',
    };
  }

  return {
    camera,
    mech,
    hud: {
      speedBadge,
      introCard,
      titleBox,
      callouts,
      arrows,
      timeline,
      roundsCounter,
      watermark: null,
    },
  };
}
