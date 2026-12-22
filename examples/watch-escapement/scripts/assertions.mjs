/**
 * Swiss Lever Escapement extreme kinematic & horological invariant assertions
 * Invoked strictly by scripts/verify_project.mjs (export name: runCustomAssertions)
 */
import assert from 'node:assert/strict';
import { ESC_GEOM } from '../engine/src/watchEscapementModel.js';
import { evalBeatKinematics } from '../engine/src/timeline.js';

export function runCustomAssertions({ evaluateTimeline, subject, checkState }) {
  // 1) Exact 15 teeth (24 deg pitch) & 2.5-tooth (60 deg) pallet span
  assert.equal(ESC_GEOM.escTeeth, 15, 'Swiss lever escape wheel must have 15 teeth');
  const tipL = [ESC_GEOM.palletCenter[0] - ESC_GEOM.palletTipLocalX, ESC_GEOM.palletCenter[1] + ESC_GEOM.palletTipLocalY];
  const tipR = [ESC_GEOM.palletCenter[0] + ESC_GEOM.palletTipLocalX, ESC_GEOM.palletCenter[1] + ESC_GEOM.palletTipLocalY];
  const angL = (Math.atan2(tipL[1] - ESC_GEOM.escCenter[1], tipL[0] - ESC_GEOM.escCenter[0]) * 180) / Math.PI;
  const angR = (Math.atan2(tipR[1] - ESC_GEOM.escCenter[1], tipR[0] - ESC_GEOM.escCenter[0]) * 180) / Math.PI;
  const spanDeg = angL - angR;
  assert.ok(Math.abs(spanDeg - 60.0) < 0.25, `Pallet span must be ~60 deg (2.5 teeth), got ${spanDeg.toFixed(2)}`);

  // 2) Exact ETA 2824-2 50 deg lift arc (+/-25 deg) coupled to +/-6.0 deg fork swing
  const d = ESC_GEOM.balCenter[1] - ESC_GEOM.palletCenter[1];
  const slotCheck = ESC_GEOM.impulsePinR + ESC_GEOM.forkSlotLen;
  assert.ok(Math.abs(slotCheck - d) < 0.01, `r_pin + L_slot (${slotCheck}) must equal d (${d})`);
  const liftRad = (ESC_GEOM.liftHalfDeg * Math.PI) / 180;
  const coupledForkDeg =
    (Math.atan2(ESC_GEOM.impulsePinR * Math.sin(liftRad), d - ESC_GEOM.impulsePinR * Math.cos(liftRad)) * 180) / Math.PI;
  assert.ok(
    Math.abs(coupledForkDeg - ESC_GEOM.forkMaxDeg) < 0.08,
    `50 deg lift must couple to +/-6.0 deg fork swing, got ${coupledForkDeg.toFixed(3)} deg`
  );

  // 3) Outer clearance between balance wheel & escape wheel rims
  const rimGap = ESC_GEOM.balCenter[1] - ESC_GEOM.escCenter[1] - (ESC_GEOM.balOuterR + ESC_GEOM.escOuterR);
  assert.ok(rimGap >= 1.5, `Balance-escape outer rim clearance too small: ${rimGap.toFixed(3)}`);

  // 4) Draw-angle CCW recoil during UNLOCK (u=0.48)
  const unlockState = evalBeatKinematics(0.48, 0);
  assert.ok(unlockState.escStepDeg > 0.5, `Expected positive CCW draw recoil on unlock, got ${unlockState.escStepDeg}`);

  // 5) Net -12.0 deg CW escape advance after DROP lock (u=0.98)
  const dropState = evalBeatKinematics(0.98, 0);
  assert.ok(Math.abs(dropState.escStepDeg - -12.0) < 1e-4, `Expected -12 deg net step, got ${dropState.escStepDeg}`);

  // 6) Coupled state checks across key shots
  checkState('LOCK holds entry ruby engaged & balance detached (t=6.00s)', 6.0, (mech) => {
    assert.ok(mech.forkAngle > 0.09, `Expected fork banked left (+CCW), got ${mech.forkAngle}`);
    assert.ok(mech.balAngle < -1.0, `Expected balance detached far CCW/CW, got ${mech.balAngle}`);
  });

  checkState('UNLOCK shows CCW recoil and fork driving CW (t=14.50s)', 14.5, (mech) => {
    assert.ok(mech.escStepDeg > 0.2, `Expected CCW recoil > 0.2 deg, got ${mech.escStepDeg}`);
  });

  checkState('DROP hits opposite EXIT lock with impact glow (t=28.00s)', 28.0, (mech) => {
    assert.ok(mech.forkAngle < -0.09, `Expected fork banked right (-CW), got ${mech.forkAngle}`);
    assert.ok(mech.impactGlow > 0.2, `Expected ruby impact glow, got ${mech.impactGlow}`);
  });

  checkState('Act 3 true REAL SPEED at 8 beats/s (t=36.00s)', 36.0, (_mech, _subj, hud) => {
    assert.equal(hud.speedBadge?.mode, 'REAL');
    assert.equal(hud.speedBadge?.text, 'REAL SPEED');
    assert.equal(hud.roundsCounter?.label, 'BEATS');
    assert.ok(hud.roundsCounter?.count >= 8, `Expected >= 8 beats elapsed, got ${hud.roundsCounter?.count}`);
  });
}
