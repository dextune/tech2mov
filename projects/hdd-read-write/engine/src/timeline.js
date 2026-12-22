/**
 * Deterministic Pure Timeline Engine: 7,200 RPM PMR HDD Read/Write Heads (40.0s, 30fps)
 * - Taxonomy: continuous-flow (7,200 RPM = 120 rev/s = 8.33 MS/rev)
 * - Dual-Stage Cutaway: Stage A (macro platter/VCM at X~0) & Stage B (nano cross-section at X=+36, NOT TO SCALE)
 * - Piecewise-linear monotonic evalSlowMoMs(t) -> clean SLOW-MO 1/3,300 .. 1/4,100 via cutawayUtils.makeSlowMoBadge()
 * - UI Preset: classic-boxed (SPIN | FLOAT | SEEK | READ | WRITE)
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
  totalMs: 8.33,
  unit: 'MS',
  totalLabel: '1 REV (8.33 MS)',
  stages: ['SPIN', 'FLOAT', 'SEEK', 'READ', 'WRITE'],
};

const REV_RAD = Math.PI * 2;
const STROBE_OMEGA_RAD_S = 3.2 * REV_RAD;

/**
 * 9:16 vertical camera keyframes (fov = 40 deg)
 * Stage A centered around X~0; Stage B cleanly isolated at X=+36
 */
const CAM_KEYS = [
  // Shot 1 (0.0–3.0s): Stage A wide establishing cutaway
  [0.0, 0.8, -0.6, 56.0, 0.6, -0.8, 0.0, 40],
  [2.5, -0.6, 0.0, 48.0, -0.6, 0.0, 0.0, 40],

  // Shot 2 (3.0–8.5s): Stage A SPIN (7,200 RPM spindle motor)
  [3.0, -1.6, 0.4, 42.0, -1.6, 0.4, 0.0, 40],
  [8.45, -1.6, 0.4, 42.0, -1.6, 0.4, 0.0, 40],

  // Shot 3 (8.5–15.0s): Stage B FLOAT (cut to magnified nano cross-section, NOT TO SCALE)
  [8.52, 36.0, 0.2, 26.0, 36.0, -0.2, 0.0, 40],
  [14.95, 36.0, 0.2, 26.0, 36.0, -0.2, 0.0, 40],

  // Shot 4 (15.0–21.5s): Stage A SEEK (cut back to VCM actuator & copper coil)
  [15.02, 3.2, -3.2, 46.0, 2.0, -2.6, 0.0, 40],
  [21.45, 3.2, -3.2, 46.0, 2.0, -2.6, 0.0, 40],

  // Shot 5 (21.5–28.0s): Stage B READ (upstream TMR sensor, +X)
  [21.52, 36.2, 0.0, 22.0, 35.8, -0.4, 0.0, 40],
  [27.95, 36.2, 0.0, 22.0, 35.8, -0.4, 0.0, 40],

  // Shot 6 (28.0–34.8s): Stage B WRITE (downstream inductive coil + SUL mirror, -X)
  [28.02, 35.2, 0.2, 24.0, 35.5, -0.4, 0.0, 40],
  [34.75, 35.2, 0.2, 24.0, 35.5, -0.4, 0.0, 40],

  // Shot 7 (34.8–37.4s): Stage A 7200 RPM STROBE & Shot 8 (37.4–40.0s): Finale
  [34.82, 0.8, -0.6, 52.0, 0.6, -0.8, 0.0, 40],
  [37.4, 0.8, -0.6, 52.0, 0.6, -0.8, 0.0, 40],
  [39.2, 0.8, -0.6, 56.0, 0.6, -0.8, 0.0, 40],
  [40.0, 0.8, -0.6, 56.0, 0.6, -0.8, 0.0, 40],
];

/**
 * Strictly monotonic piecewise-linear ms progression across Act 2 (0.00 -> 8.33 MS = 1 full rev @ 7,200 RPM)
 */
function evalSlowMoMs(t) {
  if (t <= 3.0) return 0.0;
  if (t < 8.5) return lerp(0.0, 1.67, seg(t, 3.0, 8.5));
  if (t < 15.0) return lerp(1.67, 3.33, seg(t, 8.5, 15.0));
  if (t < 21.5) return lerp(3.33, 5.00, seg(t, 15.0, 21.5));
  if (t < 28.0) return lerp(5.00, 6.67, seg(t, 21.5, 28.0));
  if (t < 34.8) return lerp(6.67, 8.33, seg(t, 28.0, 34.8));
  return 8.33;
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
      label: 'RPM',
      emptyLabel: 'PARK',
      count: '7200',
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
    const mech = {
      platterAngle: -t * STROBE_OMEGA_RAD_S * (0.15 + 0.85 * decel),
      armSweep: 0.45 + 0.25 * Math.sin(t * 2.5),
      airGapHeight: 0.85,
      nanoScroll: t * 0.4,
      writePulse: 0.0,
      readPulse: 0.0,
      seekActive: 0.5 * decel,
      strobeIntensity: 0.85 * decel,
    };

    hud.speedBadge = { mode: 'REAL', text: '7200 RPM STROBE' };
    hud.introCard = {
      value: '120',
      unitLine1: 'SPINS',
      unitLine2: 'A SECOND.',
      showHow: t >= 1.15,
      question: 'HOW?',
    };
    if (t < 2.2) {
      hud.callouts.push({ anchor: 'PLATTER', label: 'PLATTER', ox: -16, oy: 12 });
      hud.callouts.push({ anchor: 'VCM_ARM', label: 'ACTUATOR', ox: 6, oy: 22 });
    }
    return { camera, mech, hud };
  }

  // =========================================================================
  // ACT 2: CONTINUOUS-FLOW 1-REV BREAKDOWN (3.0–34.8s, 0.00 -> 8.33 MS)
  // =========================================================================
  if (t < 34.8) {
    const ms = evalSlowMoMs(t);
    const revFrac = ms / TIMELINE_META.totalMs;
    const platterAngle = -revFrac * REV_RAD;
    const nanoScroll = (t - 3.0) * 0.14;

    let stageIndex = 0;
    let stageProgress = 0;
    let armSweep = 0.5;
    let airGapHeight = 0.85;
    let writePulse = 0.0;
    let readPulse = 0.0;
    let seekActive = 0.0;

    if (t < 8.5) {
      // SHOT 2: SPIN (Stage A macro platter & brushless spindle)
      stageIndex = 0;
      stageProgress = seg(t, 3.0, 8.5);
      hud.titleBox = {
        line1: 'SPINDLE MOTOR',
        line2: '7,200 RPM (8.33 MS/REV)',
        progress: seg(t, 3.1, 4.1),
      };
      hud.callouts.push({ anchor: 'SPINDLE', label: 'SPINDLE', ox: 14, oy: -18 });
      hud.callouts.push({ anchor: 'PLATTER', label: 'PLATTER', ox: -12, oy: 20 });
      // CW rotation arrow matching decreasing platterAngle (a0 > a1)
      hud.arrows.push({
        type: 'arc',
        centerWorld: [-1.6, 0.4, 0.35],
        radius: 4.8,
        a0: 1.9,
        a1: 0.7,
      });
    } else if (t < 15.0) {
      // SHOT 3: FLOAT (Stage B nano cross-section, NOT TO SCALE)
      stageIndex = 1;
      stageProgress = seg(t, 8.5, 15.0);
      airGapHeight = 0.85 + 0.08 * Math.sin(t * 3.0);
      hud.titleBox = {
        line1: 'AIR BEARING SLIDER',
        line2: 'FLIES 5-10 NM (NOT TO SCALE)',
        progress: seg(t, 8.6, 9.6),
      };
      hud.callouts.push({ anchor: 'SLIDER', label: 'SLIDER', ox: -14, oy: -18 });
      hud.callouts.push({ anchor: 'AIR_GAP', label: '5-10 NM AIR GAP', ox: -42, oy: -18 });
      hud.callouts.push({ anchor: 'PMR_LAYER', label: 'PMR LAYER', ox: -22, oy: 22 });
      // Entrained air right-to-left arrow (+X -> -X)
      hud.arrows.push({
        type: 'line',
        fromWorld: [38.2, -0.18, 1.1],
        toWorld: [33.8, -0.18, 1.1],
      });
    } else if (t < 21.5) {
      // SHOT 4: SEEK (Stage A copper VCM coil + Lorentz sweep)
      stageIndex = 2;
      stageProgress = seg(t, 15.0, 21.5);
      armSweep = 0.12 + 0.82 * smooth(seg(t, 16.0, 20.4));
      seekActive = smooth(seg(t, 15.6, 16.6)) * (1.0 - smooth(seg(t, 20.4, 21.2)));
      hud.titleBox = {
        line1: 'VOICE COIL MOTOR',
        line2: 'LORENTZ FORCE SEEKS TRACK',
        progress: seg(t, 15.1, 16.1),
      };
      hud.callouts.push({ anchor: 'VCM_COIL', label: 'VCM COIL', ox: -52, oy: -16 });
      hud.callouts.push({ anchor: 'VCM_ARM', label: 'VCM ARM', ox: -20, oy: -22 });
      hud.callouts.push({ anchor: 'SLIDER_MACRO', label: 'SLIDER', ox: -40, oy: -18 });
    } else if (t < 28.0) {
      // SHOT 5: READ (Stage B upstream TMR MTJ read sensor, X = 36.2)
      stageIndex = 3;
      stageProgress = seg(t, 21.5, 28.0);
      readPulse = 0.55 + 0.45 * Math.sin((t - 21.5) * 6.5) ** 2;
      hud.titleBox = {
        line1: 'TMR READ SENSOR',
        line2: 'FLUX TRANSITIONS (NOT TO SCALE)',
        progress: seg(t, 21.6, 22.6),
      };
      hud.callouts.push({ anchor: 'TMR_READ', label: 'TMR READ', ox: -16, oy: -28 });
      hud.callouts.push({ anchor: 'FLUX_DOMAINS', label: 'FLUX N/S', ox: -20, oy: 24 });
      hud.arrows.push({
        type: 'line',
        fromWorld: [38.0, -1.0, 1.2],
        toWorld: [34.4, -1.0, 1.2],
      });
    } else {
      // SHOT 6: WRITE (Stage B downstream trailing-edge inductive write coil + SUL mirror, X = 34.8)
      stageIndex = 4;
      stageProgress = seg(t, 28.0, 34.8);
      writePulse = smooth(seg(t, 28.8, 29.8)) * (1.0 - 0.1 * smooth(seg(t, 33.8, 34.8)));
      hud.titleBox = {
        line1: 'INDUCTIVE WRITE',
        line2: 'SUL MIRROR (NOT TO SCALE)',
        progress: seg(t, 28.1, 29.1),
      };
      hud.callouts.push({ anchor: 'WRITE_COIL', label: 'WRITE COIL', ox: -16, oy: -26 });
      hud.callouts.push({ anchor: 'SUL_LAYER', label: 'SUL LAYER', ox: -20, oy: 20 });
      hud.callouts.push({ anchor: 'FLUX_DOMAINS', label: 'FLUX N/S', ox: 6, oy: -18 });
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
      platterAngle,
      armSweep: clamp(armSweep, 0, 1),
      airGapHeight: clamp(airGapHeight, 0.6, 1.0),
      nanoScroll,
      writePulse: clamp(writePulse, 0, 1),
      readPulse: clamp(readPulse, 0, 1),
      seekActive: clamp(seekActive, 0, 1),
      strobeIntensity: 0.0,
    };
    return { camera, mech, hud };
  }

  // =========================================================================
  // ACT 3: 7200 RPM STROBE SHOWCASE & FINALE (34.8–40.0s)
  // =========================================================================
  const dt = t - 34.8;
  const mech = {
    platterAngle: -REV_RAD - dt * STROBE_OMEGA_RAD_S,
    armSweep: 0.5 + 0.38 * Math.sin(dt * 9.5),
    airGapHeight: 0.85,
    nanoScroll: 5.0 + dt * 1.1,
    writePulse: 0.0,
    readPulse: 0.0,
    seekActive: 0.85,
    strobeIntensity: 0.9,
  };

  hud.speedBadge = { mode: 'REAL', text: '7200 RPM STROBE' };

  if (t < 37.4) {
    hud.roundsCounter = {
      visible: true,
      label: 'RPM',
      emptyLabel: 'PARK',
      count: '7200',
      empty: false,
    };
    hud.callouts.push({ anchor: 'SLIDER_MACRO', label: '5-10 NM GAP', ox: -42, oy: -18 });
  } else {
    hud.titleBox = {
      line1: 'PMR HARD DISK DRIVE',
      line2: '120 REVS A SECOND',
      progress: seg(t, 37.45, 38.45),
    };
  }

  return { camera, mech, hud };
}
