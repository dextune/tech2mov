/**
 * HDD Read/Write Heads extreme kinematic & physics invariant assertions
 * Invoked strictly by scripts/verify_project.mjs (export name: runCustomAssertions)
 */
import assert from 'node:assert/strict';
import { HDD_GEOM } from '../engine/src/hddReadWriteModel.js';

export function runCustomAssertions({ evaluateTimeline, subject, checkState }) {
  // 1) Macro pivot must clear platter radius R=6.6
  const distPivot = Math.hypot(
    HDD_GEOM.pivotPos[0] - HDD_GEOM.platterCenter[0],
    HDD_GEOM.pivotPos[1] - HDD_GEOM.platterCenter[1]
  );
  assert.ok(distPivot > HDD_GEOM.platterR + 2.0, `VCM pivot too close to platter: ${distPivot.toFixed(2)}`);

  // 2) Upstream TMR_READ (+X) vs downstream trailing-edge WRITE_COIL (-X)
  assert.ok(
    HDD_GEOM.tmrX > HDD_GEOM.writeX,
    `Under +X->-X travel, TMR_READ (${HDD_GEOM.tmrX}) must be upstream (+X) of WRITE_COIL (${HDD_GEOM.writeX})`
  );

  // 3) Platter rotates strictly CW (decreasing platterAngle) across Act 2 = 1.0 full revolution
  const a0 = evaluateTimeline(3.0).mech.platterAngle;
  const aMid = evaluateTimeline(19.0).mech.platterAngle;
  const a1 = evaluateTimeline(34.8 - 1e-4).mech.platterAngle;
  assert.ok(a0 > aMid && aMid > a1, `Platter must spin CW: ${a0} -> ${aMid} -> ${a1}`);
  const revs = Math.abs(a1 - a0) / (Math.PI * 2);
  assert.ok(Math.abs(revs - 1.0) < 0.02, `Act 2 must span 1.0 rev (8.33 ms), got ${revs.toFixed(3)}`);

  // 4) ZERO HEAD CRASH: Slider bottom strictly above platter top in Stage B FLOAT
  checkState('Zero head crash (air-bearing gap > 0.70)', 11.5, (mech, subj) => {
    assert.ok(subj.actualGapY >= 0.70, `Head crash / gap too small: ${subj.actualGapY?.toFixed(3)}`);
  });

  // 5) VCM Seek moves arm cleanly inside [109.7, 130.3] deg
  checkState('VCM seek sweeps actuator arm cleanly', 18.0, (mech, subj) => {
    const deg = (subj.armGroup.rotation.z * 180) / Math.PI;
    assert.ok(deg >= 109.5 && deg <= 130.5, `Arm angle out of sweep: ${deg.toFixed(2)} deg`);
  });

  // 6) Shot 6 WRITE activates inductive flux loop through SUL mirror
  checkState('Inductive write activates SUL flux loop', 31.5, (mech, subj) => {
    assert.ok(mech.writePulse >= 0.75, `Expected writePulse >= 0.75, got ${mech.writePulse.toFixed(2)}`);
    assert.ok(subj.fluxLoop.visible, 'Write flux loop through SUL must be visible in Shot 6');
  });

  // 7) Act 3 honest 7200 RPM STROBE pure ASCII badge & empty=false counter
  checkState('Act 3 honest 7200 RPM STROBE & RPM 7200 counter', 36.0, (mech, subj, hud) => {
    assert.equal(hud.roundsCounter.empty, false, 'RPM counter must have empty=false');
    assert.ok(subj.strobeRingMesh.visible, 'Strobe ring must be visible in Act 3');
    const txt = hud.speedBadge?.text || '';
    assert.ok(/^[A-Za-z0-9 ,./-]+$/.test(txt), `Speed badge must be pure ASCII, got "${txt}"`);
    assert.ok(txt.includes('STROBE'), `Act 3 badge must disclose STROBE aliasing, got "${txt}"`);
  });

  // 8) Verify all 12 anchors registered
  assert.ok(Object.keys(subject.anchors).length >= 12, 'Expected at least 12 3D anchors');
}
