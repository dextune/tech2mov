/**
 * Deterministic Pure Timeline Engine: How Turbochargers Work v2.0 (40.0s, 30fps)
 * - Machine Taxonomy: continuous-flow (all zones operate simultaneously on every revolution)
 * - 150,000 RPM = 2,500 rev/s = 0.40 MS/rev -> Act 2 spans 2.00 MS (5.0 continuous revolutions, ~SLOW-MO 1/16,000)
 * - Unified CW spin (d(shaftAngle)/dt < 0) with floating bronze bearings at 0.40x shaft speed (~147 deg in Shot 4)
 * - Honest Act 3 Nyquist/30fps disclosure: pure ASCII badge { mode: 'REAL', text: '150K RPM STROBE' } + strobe rings
 */
import {
  clamp,
  evalCameraKeys,
  lerp,
  makeSlowMoBadge,
  seg,
  smooth,
} from '../../../../_shared/engine/cutawayUtils.js';

export const TIMELINE_META = {
  durationSec: 40.0,
  fps: 30,
  totalMs: 2.0, // 5 continuous shaft revolutions @ 150,000 RPM (0.40 MS / REV)
  unit: 'MS',
  totalLabel: '5 REVS (2.0 MS)',
  stages: ['EXHAUST', 'TURBINE', 'SHAFT', 'COMP', 'BOOST'],
};

const REV_RAD = Math.PI * 2;
const ACT2_REVS = 5.0; // Exact 5.0 revolutions over 2.00 MS (0.40 MS/rev)
const STROBE_OMEGA_RAD_S = 11.3 * REV_RAD; // High-speed strobe rate paired with radial motion-blur discs

/**
 * 9:16 vertical camera keyframes (fov = 40 deg, aspect = 270/480 = 0.5625 -> W = 0.4095 * d)
 * Verified in Gate 2 Shot Sheet: every active callout stays inside [20..250, 75..415]
 */
const CAM_KEYS = [
  // Shot 1 (0.0–3.0s): Wide establishing cutaway (W=29.5 vs 22.8 full span = 77% fill)
  [0.0, 1.5, 2.5, 72.0, 0.0, 0.6, 0.0, 40],
  [1.4, -0.8, 2.4, 70.0, 0.0, 0.6, 0.0, 40],
  [3.0, -5.8, 3.8, 34.0, -5.4, 1.8, 0.0, 40],

  // Shot 2 (3.0–9.0s): HOT SIDE — EXHAUST (-Z rear tangential inlet & hot volute)
  [6.0, -5.8, 4.0, 34.0, -5.4, 1.8, 0.0, 40],
  [9.0, -1.6, 2.6, 30.0, -6.8, 0.2, 0.0, 40],

  // Shot 3 (9.0–16.0s): HOT SIDE — RADIAL TURBINE (3D oblique macro, covers -11.0..-2.5)
  [12.5, -1.6, 2.6, 30.0, -6.8, 0.2, 0.0, 40],
  [16.0, -0.4, 2.0, 24.0, -0.2, 0.3, 0.0, 40],

  // Shot 4 (16.0–22.5s): CENTER — OIL CHRA (floating bronze sleeves + compressor-end thrust pad)
  [19.2, 0.3, 2.0, 24.0, 0.3, 0.3, 0.0, 40],
  [22.5, 1.8, 2.6, 31.0, 6.8, 0.2, 0.0, 40],

  // Shot 5 (22.5–28.8s): COLD SIDE — COMPRESSOR (3D oblique macro, covers +2.0..+11.6)
  [25.6, 1.8, 2.6, 31.0, 6.8, 0.2, 0.0, 40],
  [28.8, -1.2, 4.6, 56.0, -1.2, 2.6, 0.0, 40],

  // Shot 6 (28.8–34.8s): CONTROL — BOOST + WASTEGATE (covers WASTEGATE -8.4 -> BOOST_OUTLET +5.2)
  [31.8, -1.2, 4.6, 56.0, -1.2, 2.6, 0.0, 40],
  [34.8, 1.2, 2.5, 62.0, 0.0, 0.8, 0.0, 40],

  // Shot 7 (34.8–37.4s): 150K RPM STROBE & Shot 8 (37.4–40.0s): Finale Zoom-out
  [37.4, 1.2, 2.5, 62.0, 0.0, 0.8, 0.0, 40],
  [39.2, 1.5, 2.5, 72.0, 0.0, 0.6, 0.0, 40],
  [40.0, 1.5, 2.5, 72.0, 0.0, 0.6, 0.0, 40],
];

/**
 * Strictly monotonic mechanical time across Act 2 (3.0–34.8s): 0.00 -> 2.00 MS (5 continuous revs @ 150K RPM)
 * Uniform slope across continuous-flow zones: dMsDt = 2.0 / 31.8 = 0.06289 ms/s -> SLOW-MO 1/16,000
 */
function evalSlowMoMs(t) {
  if (t <= 3.0) return 0.0;
  if (t < 9.0) return lerp(0.0, 0.40, seg(t, 3.0, 9.0));
  if (t < 16.0) return lerp(0.40, 0.80, seg(t, 9.0, 16.0));
  if (t < 22.5) return lerp(0.80, 1.20, seg(t, 16.0, 22.5));
  if (t < 28.8) return lerp(1.20, 1.60, seg(t, 22.5, 28.8));
  if (t < 34.8) return lerp(1.60, 2.00, seg(t, 28.8, 34.8));
  return 2.00;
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
      label: 'BOOST',
      emptyLabel: 'IDLE',
      count: '0.0 BAR',
      empty: false,
    },
    callouts: [],
    arrows: [],
    watermark: null,
  };

  // =========================================================================
  // ACT 1: OPENING HOOK (0.0–3.0s)
  // =========================================================================
  if (t < 3.0) {
    const decel = 1.0 - smooth(seg(t, 0.85, 3.0));
    const spin = -t * STROBE_OMEGA_RAD_S * (0.12 + 0.88 * decel);
    const mech = {
      shaftAngle: spin,
      wastegateLift: 0.14 * decel,
      hotHeat: 0.9,
      coldCharge: 0.9,
      rpmNormalized: 0.4 + 0.6 * decel,
      boostBar: 0.8 + 1.0 * decel,
      flowPhase: t * (0.4 + 0.95 * decel),
      strobeIntensity: decel * 0.85,
    };

    hud.speedBadge = { mode: 'REAL', text: '150K RPM STROBE' };
    hud.introCard = {
      value: '2.5K',
      unitLine1: 'SPINS',
      unitLine2: 'A SECOND.',
      showHow: t >= 1.15,
      question: 'HOW?',
    };
    if (t < 2.3) {
      hud.callouts.push({ anchor: 'TURBINE_WHEEL', label: 'HOT TURBINE', ox: -36, oy: 28 });
      hud.callouts.push({ anchor: 'COMPRESSOR_WHEEL', label: 'COMPRESSOR', ox: -38, oy: 28 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // ACT 2: CONTINUOUS-FLOW SPATIAL BREAKDOWN (3.0–34.8s, 5.0 Continuous Revs)
  // =========================================================================
  if (t < 34.8) {
    const ms = evalSlowMoMs(t);
    const totalRevFrac = ms / TIMELINE_META.totalMs; // 0.0 -> 1.0 (= 5.0 full continuous CW revolutions)
    const shaftAngle = -totalRevFrac * ACT2_REVS * REV_RAD;
    const flowPhase = 0.25 + (t - 3.0) * 0.22;

    let stageIndex = 0;
    let stageProgress = 0;
    let hotHeat = 0.82;
    let coldCharge = 0.82;
    let wastegateLift = 0.0;
    let boostBar = lerp(0.9, 1.8, totalRevFrac);

    if (t < 9.0) {
      // SHOT 2: HOT SIDE — EXHAUST
      stageIndex = 0;
      stageProgress = seg(t, 3.0, 9.0);
      hotHeat = 1.0;
      coldCharge = 0.55;
      hud.titleBox = {
        line1: 'HOT SIDE: EXHAUST',
        line2: 'GAS ENTERS BACK VOLUTE',
        progress: seg(t, 3.1, 4.1),
      };
      hud.callouts.push({ anchor: 'EXHAUST_INLET', label: 'EXHAUST INLET', ox: 14, oy: -12 });
      hud.callouts.push({ anchor: 'TURBINE_HOUSING', label: 'HOT VOLUTE', ox: 12, oy: 10 });
      // Downward -Y arrow along -Z rear tangential exhaust inlet
      hud.arrows.push({
        type: 'line',
        fromWorld: [-5.2, 8.2, -2.6],
        toWorld: [-5.2, 4.2, -2.6],
      });
    } else if (t < 16.0) {
      // SHOT 3: HOT SIDE — RADIAL-INFLOW TURBINE
      stageIndex = 1;
      stageProgress = seg(t, 9.0, 16.0);
      hotHeat = 1.0;
      coldCharge = 0.6;
      hud.titleBox = {
        line1: 'HOT SIDE: TURBINE',
        line2: 'INFLOW SPINS WHEEL CW',
        progress: seg(t, 9.1, 10.1),
      };
      hud.callouts.push({ anchor: 'TURBINE_WHEEL', label: 'INCONEL BLADES', ox: 10, oy: -28 });
      hud.callouts.push({ anchor: 'EXHAUST_OUTLET', label: 'DOWNPIPE OUT', ox: 6, oy: 22 });
      // Unified CW rotation arrow: a0 > a1 (front +Z sweeps UP toward +Y -> -Z)
      hud.arrows.push({
        type: 'arc3D',
        centerWorld: [-5.4, 0.0, 0.0],
        radius: 3.3,
        a0: 1.25,
        a1: -0.25,
      });
      // Axial exhaust exit arrow (-X)
      hud.arrows.push({
        type: 'line',
        fromWorld: [-7.4, -0.4, 0.8],
        toWorld: [-10.6, -0.4, 0.8],
      });
    } else if (t < 22.5) {
      // SHOT 4: CENTER — OIL-LUBRICATED CHRA (floating sleeves + compressor-end thrust pad)
      stageIndex = 2;
      stageProgress = seg(t, 16.0, 22.5);
      hotHeat = 0.78;
      coldCharge = 0.78;
      const trackX = lerp(-0.8, 1.0, smooth(seg(t, 16.4, 21.8)));
      camera.pos[0] = clamp(trackX, -1.6, 1.6);
      camera.look[0] = clamp(trackX * 0.75, -1.2, 1.2);

      hud.titleBox = {
        line1: 'CENTER: OIL CHRA',
        line2: 'FLOATING + THRUST BEARINGS',
        progress: seg(t, 16.1, 17.1),
      };
      hud.callouts.push({ anchor: 'OIL_FEED', label: 'OIL FEED', ox: -52, oy: -12 });
      hud.callouts.push({ anchor: 'JOURNAL_BEARING', label: 'FLOATING BEARING', ox: -54, oy: 24 });
      hud.callouts.push({ anchor: 'THRUST_BEARING', label: 'THRUST PAD', ox: -8, oy: 26 });
      hud.arrows.push({
        type: 'arc3D',
        centerWorld: [-0.4, 0.0, 0.0],
        radius: 1.65,
        a0: 1.25,
        a1: -0.20,
      });
    } else if (t < 28.8) {
      // SHOT 5: COLD SIDE — BACKSWEPT CENTRIFUGAL COMPRESSOR
      stageIndex = 3;
      stageProgress = seg(t, 22.5, 28.8);
      hotHeat = 0.65;
      coldCharge = 1.0;
      hud.titleBox = {
        line1: 'COLD SIDE: COMPRESSOR',
        line2: 'BACKSWEPT BLADES PUMP',
        progress: seg(t, 22.6, 23.6),
      };
      hud.callouts.push({ anchor: 'COMPRESSOR_WHEEL', label: 'BACKSWEPT WHEEL', ox: -58, oy: -28 });
      hud.callouts.push({ anchor: 'AIR_INLET', label: 'COLD AIR IN', ox: -54, oy: 22 });
      // Axial intake arrow (+X -> wheel)
      hud.arrows.push({
        type: 'line',
        fromWorld: [10.8, 0.0, 0.8],
        toWorld: [7.4, 0.0, 0.8],
      });
      // Identical CW rotation arrow (a0 > a1)
      hud.arrows.push({
        type: 'arc3D',
        centerWorld: [5.4, 0.0, 0.0],
        radius: 3.45,
        a0: 1.25,
        a1: -0.25,
      });
    } else {
      // SHOT 6: CONTROL — BOOST DISCHARGE & BOTTOM-HINGED INTERNAL WASTEGATE
      stageIndex = 4;
      stageProgress = seg(t, 28.8, 34.8);
      hotHeat = 0.96;
      coldCharge = 1.0;
      // Reaches >= 0.94 by t = 31.8s..33.6s so diagTimes (31.5s, 33.2s) prove peak flapper opening
      wastegateLift = smooth(seg(t, 29.4, 31.6)) * (1.0 - 0.04 * smooth(seg(t, 33.8, 34.8)));
      boostBar = lerp(1.3, 1.8, smooth(seg(t, 28.8, 31.2)));

      hud.titleBox = {
        line1: 'CONTROL: BOOST + GATE',
        line2: 'BYPASS LIMITS TURBINE',
        progress: seg(t, 28.9, 29.9),
      };
      hud.callouts.push({ anchor: 'WASTEGATE', label: 'WASTEGATE', ox: -8, oy: -28 });
      hud.callouts.push({ anchor: 'ACTUATOR', label: 'ACTUATOR', ox: -34, oy: -28 });
      hud.callouts.push({ anchor: 'BOOST_OUTLET', label: 'BOOST OUT', ox: -14, oy: -8 });
      // Upward boost discharge arrow along +Z front tangent pipe
      hud.arrows.push({
        type: 'line',
        fromWorld: [5.2, 4.4, 1.9],
        toWorld: [5.2, 8.4, 1.9],
      });
      // Leftward (-X) bypass exhaust merge arrow into downpipe
      if (wastegateLift > 0.25) {
        hud.arrows.push({
          type: 'line',
          fromWorld: [-6.0, 3.5, 1.0],
          toWorld: [-10.4, 2.2, 1.0],
        });
      }
    }

    hud.speedBadge = makeSlowMoBadge(t, evalSlowMoMs, 0.05, 3.0, 34.8);
    hud.timeline = {
      visible: true,
      ms,
      stageIndex,
      stageProgress,
      stages: TIMELINE_META.stages,
      totalLabel: TIMELINE_META.totalLabel,
      unit: TIMELINE_META.unit,
    };

    const mech = {
      shaftAngle,
      wastegateLift: clamp(wastegateLift, 0, 1),
      hotHeat,
      coldCharge,
      rpmNormalized: 1.0, // Continuous 150K RPM operation throughout breakdown
      boostBar: clamp(boostBar, 0, 1.8),
      flowPhase,
      strobeIntensity: 0.0,
    };
    return { camera, mech, hud };
  }

  // =========================================================================
  // ACT 3: HIGH-SPEED 150K RPM STROBE SHOWCASE & FINALE (34.8–40.0s)
  // =========================================================================
  const dt = t - 34.8;
  const boostRamp = smooth(seg(t, 34.8, 36.1));
  const boostBar = lerp(1.0, 1.8, boostRamp);
  const wgLift = 0.22 + 0.55 * smooth(seg(t, 35.8, 37.1));

  const mech = {
    shaftAngle: -ACT2_REVS * REV_RAD - dt * STROBE_OMEGA_RAD_S,
    wastegateLift: clamp(wgLift, 0, 1),
    hotHeat: 1.0,
    coldCharge: 1.0,
    rpmNormalized: 1.0,
    boostBar: clamp(boostBar, 0, 1.8),
    flowPhase: 7.4 + dt * 1.65,
    strobeIntensity: 0.95,
  };

  // Pure ASCII badge (mode: 'REAL' draws pixel play triangle automatically without Unicode fallback)
  hud.speedBadge = { mode: 'REAL', text: '150K RPM STROBE' };

  if (t < 37.4) {
    hud.roundsCounter = {
      visible: true,
      label: 'BOOST',
      emptyLabel: 'IDLE',
      count: `${boostBar.toFixed(1)} BAR`,
      empty: false,
    };
    hud.callouts.push({ anchor: 'BOOST_OUTLET', label: '2,500 REV/S', ox: -54, oy: -12 });
  } else {
    hud.titleBox = {
      line1: 'TURBOCHARGER',
      line2: 'CONTINUOUS FLOW POWER',
      progress: seg(t, 37.45, 38.45),
    };
  }

  return { camera, mech, hud };
}
