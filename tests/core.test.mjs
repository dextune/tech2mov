/**
 * Shared Core Engine Regression Tests (tests/core.test.mjs)
 * Covers:
 *   - core/engine/cutawayUtils.js: unit-aware SLOW-MO (S/MS/US/NS), backward-compat positional args,
 *     mulberry32 determinism, roundTo2SigFigs, evalCameraKeys, AnchorRegistry
 *   - core/engine/hudCanvas.js: FONT_5X7 ASCII glyph coverage
 *   - core/engine/hudTheme.js: resolveHudConfig deep-merge, preset switching, dual-bar config
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  computeSlowMoDenom,
  evalCameraKeys,
  makeSlowMoBadge,
  mulberry32,
  roundTo2SigFigs,
} from '../core/engine/cutawayUtils.js';
import { FONT_5X7 } from '../core/engine/hudCanvas.js';
import { HUD_PRESETS, PRESET_NAMES, resolveHudConfig } from '../core/engine/hudTheme.js';

test('cutawayUtils: unit-aware SLOW-MO math across S, MS, US, NS', () => {
  // 2.00 ms over 31.8 s -> dMsDt = 2/31.8 = 0.06289 ms/s -> 1000 / 0.06289 = 15,900 -> 16,000
  const msFn = (t) => ((t - 3.0) / 31.8) * 2.0;
  assert.equal(computeSlowMoDenom(18.0, msFn, 0.05, 3.0, 34.8), 16000);
  assert.equal(computeSlowMoDenom(18.0, msFn, { unit: 'MS', dt: 0.05, minT: 3.0, maxT: 34.8 }), 16000);
  assert.deepEqual(makeSlowMoBadge(18.0, msFn, { unit: 'MS', minT: 3.0, maxT: 34.8 }), {
    mode: 'SLOW',
    text: 'SLOW-MO 1/16,000',
  });

  // 1.25 ns over 31.8 s -> dNsDt = 1.25/31.8 = 0.039308 ns/s -> 1e9 / 0.039308 = 25.44e9 -> 25,000,000,000
  const nsFn = (t) => ((t - 3.0) / 31.8) * 1.25;
  const nsDenom = computeSlowMoDenom(18.0, nsFn, { unit: 'NS', dt: 0.05, minT: 3.0, maxT: 34.8 });
  assert.equal(nsDenom, 25000000000);
  assert.equal(makeSlowMoBadge(18.0, nsFn, { unit: 'NS', minT: 3.0, maxT: 34.8 }).text, 'SLOW-MO 1/25,000,000,000');

  // 50 us over 10 s -> dUsDt = 5 us/s -> 1e6 / 5 = 200,000
  const usFn = (t) => t * 5.0;
  assert.equal(computeSlowMoDenom(5.0, usFn, { unit: 'US', minT: 0.0, maxT: 10.0 }), 200000);

  // 1.0 s over 20 s -> dSDt = 0.05 s/s -> 1 / 0.05 = 20
  const sFn = (t) => t * 0.05;
  assert.equal(computeSlowMoDenom(5.0, sFn, { unit: 'S', minT: 0.0, maxT: 20.0 }), 20);
});

test('cutawayUtils: roundTo2SigFigs, mulberry32 determinism, evalCameraKeys & AnchorRegistry', () => {
  assert.equal(roundTo2SigFigs(1423), 1400);
  assert.equal(roundTo2SigFigs(83.4), 83);
  assert.equal(roundTo2SigFigs(0), 1);

  const a = mulberry32(123456);
  const b = mulberry32(123456);
  for (let i = 0; i < 10; i++) {
    assert.equal(a(), b());
  }

  const camKeys = [
    [0.0, 0, 0, 40, 0, 0, 0, 40],
    [10.0, 10, 2, 20, 4, 1, 0, 36],
  ];
  const mid = evalCameraKeys(camKeys, 5.0);
  assert.ok(Math.abs(mid.pos[0] - 5.0) < 1e-6);
  assert.ok(Math.abs(mid.pos[2] - 30.0) < 1e-6);

  const scene = new THREE.Scene();
  const reg = new AnchorRegistry(THREE);
  reg.add('ORIGIN', scene, 0, 0, 0);
  scene.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(40, 270 / 480, 0.1, 140);
  cam.position.set(0, 0, 20);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  const pt = reg.projectAnchor('ORIGIN', cam, 270, 480);
  assert.ok(Math.abs(pt.x - 135) < 0.5 && Math.abs(pt.y - 240) < 0.5 && pt.z < 1);
});

test('hudCanvas: FONT_5X7 covers full uppercase ASCII, digits, and core punctuation', () => {
  const required = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:;/-+!?%()[]<>=&';
  for (const ch of required) {
    assert.ok(ch in FONT_5X7, `Missing required FONT_5X7 glyph: ${JSON.stringify(ch)}`);
    assert.equal(FONT_5X7[ch].length, 7, `Glyph ${JSON.stringify(ch)} must have 7 rows`);
  }
  assert.ok(!('~' in FONT_5X7), 'Tilde must remain unsupported so verifier catches it');
  assert.ok(!('_' in FONT_5X7), 'Underscore must remain unsupported so verifier catches it');
});

test('hudTheme: all 4 presets resolve cleanly with deep-merge and URL query override', () => {
  assert.deepEqual(PRESET_NAMES.sort(), [
    'blueprint-plate',
    'classic-boxed',
    'minimal-kinetic',
    'thermal-telemetry',
  ]);
  for (const name of PRESET_NAMES) {
    assert.ok(HUD_PRESETS[name].safeZone, `Preset ${name} missing safeZone`);
  }
  // Shared preset defaults must stay domain-neutral (no turbocharger-specific hardcoded rightTagSlow)
  assert.equal(HUD_PRESETS['minimal-kinetic'].slots.speedBadge.rightTagSlow, '');

  const merged = resolveHudConfig({
    preset: 'classic-boxed',
    palette: { accent: '#ff00ff' },
    slots: { title: { y: 32 } },
  });
  assert.equal(merged.preset, 'classic-boxed');
  assert.equal(merged.palette.accent, '#ff00ff');
  assert.equal(merged.palette.border, '#e6f0ff');
  assert.equal(merged.slots.title.y, 32);

  // Query override preserves semantic anchorColors while switching layout to blueprint-plate
  const params = new URLSearchParams('preset=blueprint-plate&debugUi=1');
  const switched = resolveHudConfig(
    {
      preset: 'minimal-kinetic',
      slots: {
        callouts: { anchorColors: { CORE: '#ff8800' } },
        title: { y: 99 },
      },
    },
    params
  );
  assert.equal(switched.preset, 'blueprint-plate');
  assert.equal(switched.debugGrid, true);
  assert.equal(switched.slots.callouts.anchorColors.CORE, '#ff8800');
  assert.equal(switched.slots.title.y, 28);
});
