/**
 * Extreme mechanical state assertion module specific to the AK-47 automatic rifle cutaway
 * - Automatically invoked by the shared tools/verify_project.mjs after full-frame/anchor checks pass.
 */
import assert from 'node:assert/strict';

export function runCustomAssertions({ checkState }) {
  checkState('Full retraction (rear clearance / spring compression)', 25.2, (_mech, rifle) => {
    assert.ok(
      rifle.boltCarrierGroup.position.x >= -4.25,
      `boltCarrierX=${rifle.boltCarrierGroup.position.x.toFixed(3)} (< -4.25)`
    );
    assert.ok(
      rifle.recoilSpringAnchor.scale.x >= 0.20,
      `recoilSpring scale.x=${rifle.recoilSpringAnchor.scale.x.toFixed(3)} (< 0.20)`
    );
  });

  checkState('Firing pin strike accuracy (primer contact / Z=0)', 5.2, (_mech, rifle) => {
    const pinHalfLen = 1.225;
    const pinTipX = rifle.firingPin.position.x + pinHalfLen;
    assert.ok(
      pinTipX >= 4.12 && pinTipX <= 4.22,
      `firingPinTipX=${pinTipX.toFixed(3)} (allowed: 4.12..4.22)`
    );
    assert.strictEqual(
      rifle.firingPin.position.z,
      0,
      `firingPin.position.z=${rifle.firingPin.position.z} (expected: 0)`
    );
  });

  checkState('Hammer cocked state (+rad)', 2.5, (mech, rifle) => {
    assert.ok(mech.hammerAngleRad > 0.8, `cocked hammerAngleRad=${mech.hammerAngleRad.toFixed(3)} (<= 0.8)`);
    assert.ok(rifle.hammerPivot.rotation.z > 0.8, 'hammerPivot.rotation.z not applied');
  });

  checkState('Hammer fired state (-rad, CW swing)', 4.9, (mech, rifle) => {
    assert.ok(mech.hammerAngleRad < -0.4, `fired hammerAngleRad=${mech.hammerAngleRad.toFixed(3)} (>= -0.4)`);
    assert.ok(rifle.hammerPivot.rotation.z < -0.4, 'hammerPivot.rotation.z not applied');
  });

  checkState('Real-speed burst finished (empty mag / trigger released)', 36.85, (mech) => {
    assert.strictEqual(mech.magRoundsCount, 0, `magRoundsCount=${mech.magRoundsCount} (expected: 0)`);
    assert.strictEqual(mech.triggerPull, 0, `triggerPull=${mech.triggerPull} (expected: 0)`);
  });

  checkState('Reload first round chambered (30->29 rounds)', 39.2, (mech) => {
    assert.strictEqual(mech.triggerPull, 0, `triggerPull=${mech.triggerPull} (expected: 0)`);
    assert.strictEqual(mech.magRoundsCount, 29, `magRoundsCount=${mech.magRoundsCount} (expected: 29)`);
    assert.strictEqual(mech.chamberCaseVisible, true, 'chamberCaseVisible=false');
    assert.strictEqual(mech.bulletVisible, true, 'bulletVisible=false');
  });
}
