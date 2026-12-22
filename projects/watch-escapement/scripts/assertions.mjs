/**
 * Extreme kinematic state assertion module dedicated to the Swiss Lever Escapement (28,800 vph)
 * - Automatically executed by shared tools/verify_project.mjs after full-frame and anchor checks.
 */
import assert from 'node:assert/strict';

const BEAT_STEP_RAD = Math.PI / 15; // 12.00° = 0.2094395 rad

export function runCustomAssertions({ evaluateTimeline, checkState }) {
  // 1. UNLOCK start (t=3.00s): entry ruby locked (-0.21 rad) & impulse pin entering fork notch (-0.907 rad)
  checkState('UNLOCK start (entry ruby locked / left banking pin)', 3.0, (mech, watch) => {
    assert.ok(
      Math.abs(mech.palletAngleRad - -0.21) < 0.005,
      `palletAngleRad=${mech.palletAngleRad.toFixed(4)} (expected: -0.210)`
    );
    assert.ok(
      Math.abs(mech.balanceAngleRad - -0.907) < 0.01,
      `balanceAngleRad=${mech.balanceAngleRad.toFixed(4)} (expected: -0.907)`
    );
    assert.ok(
      Math.abs(watch.palletForkGroup.rotation.z - 0.21) < 0.005,
      'palletForkGroup.rotation.z sign mismatch'
    );
  });

  // 2. IMPULSE mid-point (t=13.50s): balance wheel crossing center & brass tooth driving angled ruby plane
  checkState('IMPULSE mid (ruby impulse plane push / fork traversal)', 13.5, (mech) => {
    assert.ok(
      mech.palletAngleRad > -0.15 && mech.palletAngleRad < 0.15,
      `Fork did not pass through center zone during IMPULSE: ${mech.palletAngleRad.toFixed(4)}`
    );
    assert.ok(mech.entryGlow > 0.5, `Insufficient entry ruby glow: ${mech.entryGlow.toFixed(3)}`);
  });

  // 3. DROP impact (t=20.80s): exit ruby catches tooth & exact 12° (π/15) CW advance + spark
  checkState('DROP impact (12° advance complete / exit ruby lock / spark)', 20.85, (mech) => {
    const startEsc = evaluateTimeline(3.0).mech.escapeAngleRad;
    const deltaEsc = mech.escapeAngleRad - startEsc;
    assert.ok(
      Math.abs(deltaEsc - -BEAT_STEP_RAD) < 0.004,
      `1-beat escape wheel advance error: ${(deltaEsc * 180 / Math.PI).toFixed(2)}° (expected: -12.00°)`
    );
    assert.ok(
      Math.abs(mech.palletAngleRad - 0.21) < 0.005,
      `Failed to reach right banking pin: palletAngleRad=${mech.palletAngleRad.toFixed(4)}`
    );
    assert.ok(
      mech.sparkIntensity > 0.5,
      `Missing DROP impact micro-spark: sparkIntensity=${mech.sparkIntensity.toFixed(3)}`
    );
  });

  // 4. SWING peak amplitude (t=29.65s): balance wheel +2.20 rad apex & live hairspring breathing contraction
  checkState('SWING apex (+2.20 rad amplitude & hairspring breathing deformation)', 29.65, (mech, watch) => {
    assert.ok(
      mech.balanceAngleRad >= 2.15 && mech.balanceAngleRad <= 2.21,
      `Balance max amplitude out of range: balanceAngleRad=${mech.balanceAngleRad.toFixed(4)}`
    );
    const contractedR = watch.hairspringMidRadius;
    assert.ok(
      watch.hairspringBreathScale < 0.88,
      `Insufficient hairspring contraction scale: ${watch.hairspringBreathScale.toFixed(3)}`
    );

    // Compare against neutral (0 rad) state to verify actual radial modulation (>= 0.12)
    const neutralSt = evaluateTimeline(11.35).mech;
    watch.applyMechState(neutralSt, 11.35);
    const neutralR = watch.hairspringMidRadius;
    assert.ok(
      neutralR - contractedR >= 0.12,
      `Insufficient hairspring coil radial modulation: neutral=${neutralR.toFixed(3)}, apex=${contractedR.toFixed(3)}`
    );
  });

  // 5. ▶ REAL SPEED 3.0s (34.80 -> 37.80s): exact 24 beats = 288° (-12° * 24) advance
  checkState('REAL SPEED 8Hz 24-beat advance accuracy (288°)', 37.8, (mech) => {
    const startEsc = evaluateTimeline(34.8).mech.escapeAngleRad;
    const totalAdvance = -(mech.escapeAngleRad - startEsc);
    const expected = 24 * BEAT_STEP_RAD; // 288° = 5.0265 rad
    assert.ok(
      Math.abs(totalAdvance - expected) < 0.02,
      `3.0s real-speed advance mismatch: ${(totalAdvance * 180 / Math.PI).toFixed(2)}° (expected: 288.00°)`
    );
  });

  // 6. Act transition kinematic state continuity (Act 1->2 t=3.0s, Act 2->3 t=34.8s)
  checkState('Act transition kinematic continuity (no teleport/pop)', 34.8, (mech348) => {
    const m299 = evaluateTimeline(2.999).mech;
    const m300 = evaluateTimeline(3.001).mech;
    assert.ok(
      Math.abs(m300.balanceAngleRad - m299.balanceAngleRad) < 0.02,
      `Act 1->2 balance angle discontinuity: ${m299.balanceAngleRad.toFixed(3)} -> ${m300.balanceAngleRad.toFixed(3)}`
    );
    const m3479 = evaluateTimeline(34.799).mech;
    assert.ok(
      Math.abs(mech348.balanceAngleRad - m3479.balanceAngleRad) < 0.05,
      `Act 2->3 balance angle discontinuity: ${m3479.balanceAngleRad.toFixed(3)} -> ${mech348.balanceAngleRad.toFixed(3)}`
    );
    assert.ok(
      Math.abs(mech348.palletAngleRad - m3479.palletAngleRad) < 0.02,
      `Act 2->3 pallet fork angle discontinuity: ${m3479.palletAngleRad.toFixed(3)} -> ${mech348.palletAngleRad.toFixed(3)}`
    );
  });
}
