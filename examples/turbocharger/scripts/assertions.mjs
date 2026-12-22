/**
 * Turbocharger v2.0 extreme kinematic & physics invariant assertions
 * Invoked strictly by scripts/verify_project.mjs (export name: runCustomAssertions)
 */
import assert from 'node:assert/strict';
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { TURBO_GEOM } from '../engine/src/turbochargerModel.js';

export function runCustomAssertions({ evaluateTimeline, subject, checkState }) {
  // 1) Housing radial clearances & compressor > turbine proportion check
  const turbClear = TURBO_GEOM.turbineHousingInnerR - TURBO_GEOM.turbineOuterR;
  const compClear = TURBO_GEOM.compressorHousingInnerR - TURBO_GEOM.compressorOuterR;
  assert.ok(turbClear >= 0.50 - 1e-6, `Turbine clearance=${turbClear.toFixed(3)} (expected >= 0.50)`);
  assert.ok(compClear >= 0.50 - 1e-6, `Compressor clearance=${compClear.toFixed(3)} (expected >= 0.50)`);
  assert.ok(
    TURBO_GEOM.compressorOuterR > TURBO_GEOM.turbineOuterR,
    'Compressor wheel outer radius must exceed turbine wheel outer radius'
  );

  // Dual oil-film floating journal bearing gaps
  const innerFilm = TURBO_GEOM.bushingInnerR - TURBO_GEOM.shaftRadius;
  const outerFilm = TURBO_GEOM.chraBoreR - TURBO_GEOM.bushingOuterR;
  assert.ok(innerFilm >= 0.07, `Inner oil film too thin: ${innerFilm.toFixed(3)}`);
  assert.ok(outerFilm >= 0.10, `Outer oil film too thin: ${outerFilm.toFixed(3)}`);

  // 2) Unified CW rotation sign (d(shaftAngle)/dt < 0) & exact 5.0 continuous revolutions across Act 2
  const aStart = evaluateTimeline(3.0).mech.shaftAngle;
  const aMid = evaluateTimeline(19.0).mech.shaftAngle;
  const aEnd = evaluateTimeline(34.8 - 1e-4).mech.shaftAngle;
  assert.ok(aStart > aMid && aMid > aEnd, `Shaft must spin CW continuously: ${aStart} -> ${aMid} -> ${aEnd}`);
  const revs = Math.abs(aEnd - aStart) / (Math.PI * 2);
  assert.ok(Math.abs(revs - 5.0) < 0.02, `Act 2 must span 5.0 revolutions, got ${revs.toFixed(3)}`);

  // 3) Floating bronze journal sleeves rotate at exact 0.40x shaft speed in same CW direction
  checkState('Floating bronze sleeves rotate at 0.40x shaft speed', 19.5, (mech, subj) => {
    const ratio = subj.floatingBushingGroup.rotation.x / mech.shaftAngle;
    assert.ok(Math.abs(ratio - 0.40) < 1e-5, `Expected floating ratio 0.40, got ${ratio.toFixed(4)}`);
  });

  // 4) Wastegate closed during Shot 2 (EXHAUST)
  checkState('Wastegate sealed during EXHAUST shot', 5.5, (mech) => {
    assert.ok(mech.wastegateLift < 0.02, `Expected closed wastegate, got ${mech.wastegateLift.toFixed(3)}`);
  });

  // 5) Bottom-hinged wastegate opens +36 deg CCW, swinging flapper disc -X into downpipe,
  //    and ALL bypass exhaust particles travel strictly leftward (-X) into downpipe (never CHRA!)
  checkState('Wastegate peak open (+CCW swings -X into downpipe & bypass X <= -5.6)', 33.2, (mech, subj) => {
    assert.ok(mech.wastegateLift >= 0.90, `Expected wastegateLift >= 0.90 at 33.2s, got ${mech.wastegateLift.toFixed(3)}`);
    assert.ok(subj.wgFlapperPivot.rotation.z > 0.55, `Expected +CCW flapper angle > 0.55 rad`);

    const discWorld = new THREE.Vector3();
    subj.wgFlapperDisc.getWorldPosition(discWorld);
    assert.ok(
      discWorld.x < TURBO_GEOM.wastegatePivot[0] - 0.55,
      `Flapper disc must swing -X into downpipe (< ${TURBO_GEOM.wastegatePivot[0] - 0.55}), got X=${discWorld.x.toFixed(2)}`
    );

    const bypassXs = subj.bypassParticleXs || [];
    assert.ok(bypassXs.length >= 4, `Expected visible bypass exhaust particles, got ${bypassXs.length}`);
    for (const bx of bypassXs) {
      assert.ok(bx <= -5.5, `Bypass exhaust particle entered CHRA side! X=${bx.toFixed(2)}`);
    }
    const minBypassX = Math.min(...bypassXs);
    assert.ok(minBypassX < -8.5, `Bypass stream must merge into downpipe (X < -8.5), minX=${minBypassX.toFixed(2)}`);
  });

  // 6) Act 3 honest 30fps strobe disclosure (pure ASCII badge + strobe rings active + 1.8 BAR)
  checkState('Act 3 honest 150K RPM STROBE & 1.8 BAR boost', 36.6, (mech, subj, hud) => {
    assert.ok(mech.boostBar >= 1.78, `Expected peak boost >= 1.78 BAR, got ${mech.boostBar.toFixed(2)}`);
    assert.ok(subj.turbStrobeDisc.visible && subj.compStrobeDisc.visible, 'Strobe discs must be visible in Act 3');
    const txt = hud.speedBadge?.text || '';
    assert.ok(/^[A-Za-z0-9 ,./-]+$/.test(txt), `Speed badge must be pure ASCII, got "${txt}"`);
    assert.ok(txt.includes('STROBE'), `Act 3 badge must disclose STROBE aliasing, got "${txt}"`);
  });

  // 7) Pushrod Z clearance from rear -Z exhaust inlet (> 4.0 units)
  const zClear = TURBO_GEOM.canisterZ - TURBO_GEOM.exhaustInletZ;
  assert.ok(zClear > 4.0, `Pushrod/exhaust inlet Z clearance too small: ${zClear.toFixed(2)}`);
}
