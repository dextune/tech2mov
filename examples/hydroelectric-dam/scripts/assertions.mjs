import assert from 'node:assert/strict';
import { DAM_GEOM } from '../engine/src/hydroelectricDamModel.js';

/**
 * Hydroelectric Dam kinematic & engineering contract assertions.
 * Invoked automatically by scripts/verify_project.mjs during Stage 0 verification.
 */
export function runCustomAssertions({ evaluateTimeline }) {
  // 1) Physical clearance & submergence checks (Gate 2 C1, H2)
  const openRadMax = (50.0 * Math.PI) / 180.0;
  const rPivot = DAM_GEOM.WICKET_PIVOT_R;
  const hc = DAM_GEOM.WICKET_HALF_CHORD;
  const rWicketMinTip = Math.hypot(rPivot - hc * Math.sin(openRadMax), hc * Math.cos(openRadMax));
  const rWicketMaxTip = Math.hypot(rPivot + hc * Math.sin(openRadMax), hc * Math.cos(openRadMax));

  const runnerClearance = rWicketMinTip - DAM_GEOM.RUNNER_R;
  const scrollClearance = DAM_GEOM.SCROLL_R_IN - rWicketMaxTip;
  const genAirGap = DAM_GEOM.STATOR_R_IN - DAM_GEOM.ROTOR_TIP_R;
  const draftTopLip = DAM_GEOM.DRAFT_EXIT_Y + DAM_GEOM.DRAFT_R_EXIT;
  const draftBotLip = DAM_GEOM.DRAFT_EXIT_Y - DAM_GEOM.DRAFT_R_EXIT;

  assert.ok(runnerClearance >= 0.30, `Wicket-to-runner swept clearance ${runnerClearance.toFixed(3)} < 0.30`);
  assert.ok(scrollClearance >= 0.15, `Wicket-to-scroll swept clearance ${scrollClearance.toFixed(3)} < 0.15`);
  assert.ok(genAirGap >= 0.30, `Generator pole-tip air gap ${genAirGap.toFixed(3)} < 0.30`);
  assert.ok(
    draftTopLip < DAM_GEOM.TAILRACE_SURFACE_Y - 0.5,
    `Draft tube exit top lip (${draftTopLip.toFixed(2)}) is not deeply submerged below tailrace (${DAM_GEOM.TAILRACE_SURFACE_Y})`
  );
  assert.ok(
    draftBotLip > DAM_GEOM.BEDROCK_Y,
    `Draft tube exit bottom lip (${draftBotLip.toFixed(2)}) penetrates bedrock (${DAM_GEOM.BEDROCK_Y})`
  );
  assert.equal(DAM_GEOM.RUNNER_BLADES, 13, 'Francis runner must have 13 blades for +5 Hz forward CW aliasing at 30fps');

  // 2) Continuous CW shaft rotation across full 40s timeline (d(shaftAngle)/dt < 0)
  let prevAngle = evaluateTimeline(0).mech.shaftAngle;
  for (let i = 1; i <= 400; i++) {
    const t = i * 0.1;
    const { mech } = evaluateTimeline(t);
    assert.ok(
      mech.shaftAngle < prevAngle,
      `Shaft stopped or reversed at t=${t.toFixed(2)}s (${prevAngle.toFixed(4)} -> ${mech.shaftAngle.toFixed(4)})`
    );
    assert.ok(Math.abs(mech.headBar - 9.8) < 0.05, `Head pressure drifted from 9.8 BAR at t=${t.toFixed(2)}s`);
    assert.ok(Math.abs(mech.gateLift - 1.0) < 0.01, `Isolation intake gate must remain parked open (1.0) at t=${t.toFixed(2)}s`);
    prevAngle = mech.shaftAngle;
  }

  // 3) Act 2 exact 5.0 revolutions & strictly constant synchronous 300 RPM even while wicket gates open!
  const aStart = evaluateTimeline(3.0).mech.shaftAngle;
  const aEnd = evaluateTimeline(34.8).mech.shaftAngle;
  const act2Revs = Math.abs(aEnd - aStart) / (Math.PI * 2);
  assert.ok(Math.abs(act2Revs - 5.0) < 0.02, `Act 2 revolutions ${act2Revs.toFixed(3)} != 5.0`);

  const sampleTimes = [5.0, 11.0, 17.5, 19.5, 21.0, 26.0, 32.0];
  const rates = sampleTimes.map((ts) => {
    const a0 = evaluateTimeline(ts - 0.05).mech.shaftAngle;
    const a1 = evaluateTimeline(ts + 0.05).mech.shaftAngle;
    return (a1 - a0) / 0.1;
  });
  const minRate = Math.min(...rates.map(Math.abs));
  const maxRate = Math.max(...rates.map(Math.abs));
  assert.ok(
    maxRate / minRate < 1.01,
    `Act 2 synchronous shaft speed varied while wicket gates opened (ratio=${(maxRate / minRate).toFixed(4)})`
  );

  // 4) Wicket gates visibly open (0.50 -> 1.00) and powerMw rises (45 -> 100 MW) during Shot 4
  const preOpen = evaluateTimeline(16.0).mech;
  const postOpen = evaluateTimeline(22.0).mech;
  assert.ok(preOpen.wicketOpen <= 0.51 && preOpen.powerMw <= 46.0, 'Shot 4 must start at part-load (~0.50 / 45 MW)');
  assert.ok(postOpen.wicketOpen >= 0.99 && postOpen.powerMw >= 99.0, 'Shot 4 must reach rated load (1.00 / 100 MW)');

  // 5) Act 3 true REAL SPEED check: exact 300 RPM = 5.0 rev/s = -10*PI rad/s
  const r0 = evaluateTimeline(35.0).mech.shaftAngle;
  const r1 = evaluateTimeline(37.0).mech.shaftAngle;
  const realRps = Math.abs(r1 - r0) / (2.0 * Math.PI * 2.0);
  assert.ok(Math.abs(realRps - 5.0) < 0.02, `Act 3 real speed ${realRps.toFixed(3)} rev/s != 5.0 rev/s (300 RPM)`);

  return `hydro-dam clearances OK (runner=${runnerClearance.toFixed(2)}, gap=${genAirGap.toFixed(2)}, submerge=${(DAM_GEOM.TAILRACE_SURFACE_Y - draftTopLip).toFixed(2)}), 5.00 revs locked 300 RPM while 45->100 MW`;
}
