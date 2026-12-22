/**
 * 4-stroke engine extreme kinematics, collision prevention, 2:1 cam ratio, and ignition/combustion assertions
 * - Automatically executed by tools/verify_project.mjs after full-frame and anchor verification.
 */
import assert from 'node:assert/strict';
import { ENGINE_SPEC } from '../engine/src/fourStrokeEngineModel.js';

export function runCustomAssertions({ evaluateTimeline, subject, checkState }) {
  // 1) Opening -> INTAKE transition continuity (TDC crankDeg = 0°, no jump) and TDC piston clearance check
  checkState('Opening end -> INTAKE start TDC stop continuity (t=3.00s)', 3.0, (mech) => {
    const prev = evaluateTimeline(2.96).mech;
    assert.ok(Math.abs(mech.crankDeg) < 0.5, `crankDeg=${mech.crankDeg.toFixed(3)} (expected ~0°)`);
    assert.ok(Math.abs(prev.crankDeg) < 0.5, `prev crankDeg=${prev.crankDeg.toFixed(3)} (snap jump prohibited)`);
    assert.ok(Math.abs(mech.pistonY - 3.0) < 0.02, `TDC y_pin=${mech.pistonY.toFixed(3)} (expected +3.00)`);
    const tdcClearance = ENGINE_SPEC.combustionRoofY - mech.pistonCrownY;
    assert.ok(Math.abs(tdcClearance - 1.0) < 0.02, `TDC combustion chamber clearance=${tdcClearance.toFixed(3)} (expected 1.00)`);
  });

  // 2) INTAKE max intake valve opening and valve-to-piston clearance check (crankDeg ≈ 97.5°, t ≈ 7.06s)
  checkState('INTAKE max valve lift and spring compression (t=7.06s)', 7.06, (mech) => {
    assert.ok(mech.intakeValveLift > 0.82, `intakeValveLift=${mech.intakeValveLift.toFixed(3)} (expected > 0.82)`);
    assert.ok(mech.exhaustValveLift < 0.01, `exhaustValveLift=${mech.exhaustValveLift.toFixed(3)} (expected 0)`);
    const valveHeadY = ENGINE_SPEC.combustionRoofY - mech.intakeValveLift;
    assert.ok(valveHeadY >= 4.24, `Valve head lowest Y=${valveHeadY.toFixed(3)} (expected >= 4.25)`);
    assert.ok(valveHeadY > mech.pistonCrownY + 0.14, 'Interference between intake valve and piston crown');
    assert.ok(subject.intakeSpringGroup.scale.y >= 0.45 && subject.intakeSpringGroup.scale.y < 0.65, 'Intake valve spring compression out of range');
  });

  // 3) INTAKE -> COMPRESS transition BDC piston position check (t=10.50s, crankDeg=180°)
  checkState('BDC lowest piston position (t=10.50s)', 10.5, (mech) => {
    assert.ok(Math.abs(mech.crankDeg - 180.0) < 0.5, `crankDeg=${mech.crankDeg.toFixed(2)} (expected 180°)`);
    assert.ok(Math.abs(mech.pistonY - -1.0) < 0.02, `BDC y_pin=${mech.pistonY.toFixed(3)} (expected -1.00)`);
    assert.ok(Math.abs(mech.pistonCrownY - 0.1) < 0.02, `BDC crown=${mech.pistonCrownY.toFixed(3)} (expected +0.10)`);
  });

  // 4) Mid-COMPRESS both valves fully sealed check (t=14.00s)
  checkState('COMPRESS both valves fully sealed (t=14.00s)', 14.0, (mech) => {
    assert.equal(mech.intakeValveLift, 0, 'Intake valve leak during compression stroke');
    assert.equal(mech.exhaustValveLift, 0, 'Exhaust valve leak during compression stroke');
    assert.ok(mech.pistonY > -0.5 && mech.pistonY < 2.8, `Abnormal piston position during compression: ${mech.pistonY.toFixed(2)}`);
  });

  // 5) POWER spark plug electric arc timing & combustion glow check (t=18.80s, crankDeg ∈ [352..374])
  checkState('POWER spark plug electric arc active (t=18.80s)', 18.8, (mech) => {
    assert.ok(mech.crankDeg >= 352 && mech.crankDeg <= 374, `Ignition crankDeg=${mech.crankDeg.toFixed(2)} (expected 352..374)`);
    assert.ok(mech.sparkIntensity > 0.45, `sparkIntensity=${mech.sparkIntensity.toFixed(3)} (expected > 0.45)`);
    assert.equal(subject.sparkArcGroup.visible, true, 'Spark arc mesh is hidden');
    assert.equal(mech.intakeValveLift, 0, 'Intake valve failed to seal at ignition');
    assert.equal(mech.exhaustValveLift, 0, 'Exhaust valve failed to seal at ignition');
  });

  // 6) POWER combustion bloom peak & dynamic point light check (t=21.60s)
  checkState('POWER combustion peak and dynamic point light (t=21.60s)', 21.6, (mech) => {
    assert.ok(mech.combustionIntensity > 0.65, `combustionIntensity=${mech.combustionIntensity.toFixed(3)} (expected > 0.65)`);
    assert.ok(subject.combustionLight.intensity > 4.0, `combustionLight=${subject.combustionLight.intensity.toFixed(2)} (expected > 4.0)`);
  });

  // 7) EXHAUST max exhaust valve opening & 2:1 cam-to-crank gear ratio check (t=30.57s, crankDeg ≈ 622.5°)
  checkState('EXHAUST max exhaust valve opening and 2:1 cam-to-crank ratio (t=30.57s)', 30.57, (mech) => {
    assert.ok(mech.exhaustValveLift > 0.82, `exhaustValveLift=${mech.exhaustValveLift.toFixed(3)} (expected > 0.82)`);
    assert.ok(mech.intakeValveLift < 0.01, `intakeValveLift=${mech.intakeValveLift.toFixed(3)} (expected 0)`);
    const camRatio = subject.intakeSprocket.rotation.z / subject.crankSprocket.rotation.z;
    assert.ok(Math.abs(camRatio - 0.5) < 1e-4, `Cam/crank rotation ratio=${camRatio.toFixed(6)} (expected 0.500000)`);
  });

  // 8) Full-range exhaustive check ensuring zero valve-to-piston collision (min clearance >= 0.14)
  let minValveGap = Infinity;
  for (let f = 0; f <= 1200; f++) {
    const { mech } = evaluateTimeline(f / 30);
    const lowestValveY = ENGINE_SPEC.combustionRoofY - Math.max(mech.intakeValveLift, mech.exhaustValveLift);
    const gap = lowestValveY - mech.pistonCrownY;
    if (gap < minValveGap) minValveGap = gap;
  }
  assert.ok(minValveGap >= 0.14, `Full-range min valve-to-piston clearance=${minValveGap.toFixed(3)} (expected >= 0.14)`);
  console.log(`[PASS] Full-range min valve-to-piston clearance = +${minValveGap.toFixed(3)} (ZERO collisions)`);
}
