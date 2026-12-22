/**
 * Headless Verifier Contract Regression Tests (tests/verify_project.test.mjs)
 * Proves scripts/verify_project.mjs PASSES valid projects and FAILS loudly on every contract violation:
 *   1) Gate 2 adversarialReview !== PASS / < 5 verified traps
 *   2) Missing runCustomAssertions export in declared assertionsModule
 *   3) Missing kinematicContract.bounds key (no silent pass!)
 *   4) Unsupported FONT_5X7 glyph in English HUD text
 *   5) classic-boxed stage tab width overflow
 *   6) titleBox horizontal overflow
 *   7) Off-screen / behind-camera 3D callout anchor frustum check
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const VERIFIER_CLI = path.join(WORKSPACE_ROOT, 'scripts', 'verify_project.mjs');
const THREE_PATH = path.join(WORKSPACE_ROOT, 'node_modules', 'three', 'build', 'three.module.js');
const UTILS_PATH = path.join(WORKSPACE_ROOT, 'core', 'engine', 'cutawayUtils.js');

async function createMockProject(overrides = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tech2mov-verify-test-'));
  await fs.mkdir(path.join(dir, 'engine', 'src'), { recursive: true });
  await fs.mkdir(path.join(dir, 'scripts'), { recursive: true });

  const relThree = path.relative(path.join(dir, 'engine', 'src'), THREE_PATH).replace(/\\/g, '/');
  const relUtils = path.relative(path.join(dir, 'engine', 'src'), UTILS_PATH).replace(/\\/g, '/');

  const manifest = {
    slug: 'mock-test',
    title: 'Mock Test',
    mode: 'topic',
    taxonomy: 'discrete-cycle',
    hudLanguage: 'en',
    factsFile: './facts.json',
    ui: { preset: 'classic-boxed' },
    video: { nativeWidth: 270, nativeHeight: 480, outputWidth: 1080, outputHeight: 1920, fps: 10, durationSec: 2.0 },
    cycle: { totalMs: 10.0, unit: 'MS', totalLabel: 'OF 10 MS', stages: ['S1', 'S2', 'S3', 'S4'] },
    kinematicContract: {
      modelModule: './engine/src/mockModel.js',
      modelClass: 'MockScene',
      timelineModule: './engine/src/timeline.js',
      assertionsModule: './scripts/assertions.mjs',
      minAnchors: 1,
      bounds: { pistonX: [-2, 2] },
    },
    ...(overrides.manifest || {}),
  };

  const facts = {
    taxonomy: 'discrete-cycle',
    claims: [{ id: 'c1', claim: 'Test', source: 'https://example.com/spec' }],
    misconceptionsChecked: [1, 2, 3, 4, 5].map((n) => ({ id: `m${n}`, verified: true })),
    adversarialReview: { status: 'PASS', reviewer: 'test-reviewer', checkedAt: '2026-12-22' },
    ...(overrides.facts || {}),
  };

  const anchorPos = overrides.anchorPos || [0, 0, 0];
  const modelSrc = `
    import * as THREE from '${relThree.startsWith('.') ? relThree : './' + relThree}';
    import { AnchorRegistry } from '${relUtils.startsWith('.') ? relUtils : './' + relUtils}';
    export class MockScene {
      constructor() {
        this.scene = new THREE.Scene();
        this.anchorReg = new AnchorRegistry(THREE);
        this.anchors = this.anchorReg.anchors;
        this.anchorReg.add('CORE', this.scene, ${anchorPos[0]}, ${anchorPos[1]}, ${anchorPos[2]});
      }
      applyMechState() {}
      projectAnchor(name, camera, w, h) { return this.anchorReg.projectAnchor(name, camera, w, h); }
    }
  `;

  const title1 = overrides.title1 ?? 'MOCK HEADLINE';
  const calloutLabel = overrides.calloutLabel ?? 'CORE';
  const mechExpr = overrides.mechExpr ?? '{ pistonX: 0.5 }';
  const timelineSrc = `
    export function evaluateTimeline(t) {
      return {
        camera: { pos: [0, 0, 20], look: [0, 0, 0], fov: 40 },
        mech: ${mechExpr},
        hud: {
          speedBadge: { mode: 'SLOW', text: 'SLOW-MO 1/1,000' },
          titleBox: { line1: ${JSON.stringify(title1)}, line2: 'OK', progress: 1 },
          timeline: { visible: true, ms: t * 5.0, unit: 'MS', totalLabel: 'OF 10 MS', stages: ${JSON.stringify(manifest.cycle.stages)}, stageIndex: 0, stageProgress: 0.5 },
          callouts: [{ anchor: 'CORE', label: ${JSON.stringify(calloutLabel)}, ox: 8, oy: -8 }],
          arrows: [],
        },
      };
    }
  `;

  const assertionsSrc =
    overrides.assertionsSrc ??
    `export function runCustomAssertions({ checkState }) { checkState('basic', 0.5, () => {}); }`;

  await fs.writeFile(path.join(dir, 'project.json'), JSON.stringify(manifest, null, 2));
  await fs.writeFile(path.join(dir, 'facts.json'), JSON.stringify(facts, null, 2));
  await fs.writeFile(path.join(dir, 'engine', 'src', 'mockModel.js'), modelSrc);
  await fs.writeFile(path.join(dir, 'engine', 'src', 'timeline.js'), timelineSrc);
  await fs.writeFile(path.join(dir, 'scripts', 'assertions.mjs'), assertionsSrc);
  return dir;
}

function runVerifier(projectDir) {
  return spawnSync(process.execPath, [VERIFIER_CLI, '--project', projectDir], { encoding: 'utf8' });
}

test('verify_project.mjs: passes a valid project contract', async () => {
  const dir = await createMockProject();
  try {
    const res = runVerifier(dir);
    assert.equal(res.status, 0, `Expected pass, stderr:\n${res.stderr}\nstdout:\n${res.stdout}`);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects non-PASS facts.json adversarialReview', async () => {
  const dir = await createMockProject({
    facts: { adversarialReview: { status: 'BLOCKED', reviewer: 'r', checkedAt: '2026-12-22' } },
  });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /adversarialReview\.status must be "PASS"/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects missing runCustomAssertions export', async () => {
  const dir = await createMockProject({ assertionsSrc: 'export const wrongName = () => {};' });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /does not export runCustomAssertions/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects missing kinematicContract.bounds key', async () => {
  const dir = await createMockProject({ mechExpr: '{ wrongKey: 0.5 }' });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /mech\.pistonX.*missing or non-numeric/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects unsupported FONT_5X7 glyphs in English HUD', async () => {
  const dir = await createMockProject({ calloutLabel: 'BAD~GLYPH_1' });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /unsupported FONT_5X7 glyph/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects classic-boxed bottom stage tab pixel overflow', async () => {
  const dir = await createMockProject({
    manifest: {
      cycle: { totalMs: 10.0, unit: 'MS', totalLabel: 'OF 10 MS', stages: ['A', 'B', 'COMPRESS', 'D', 'E'] },
    },
  });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /classic-boxed stage tab "COMPRESS".*exceeds tabW/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects overly wide titleBox headline overflow', async () => {
  const dir = await createMockProject({
    title1: 'THIS HEADLINE IS WAY TOO LONG FOR 270PX CANVAS',
  });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /titleBox\.line1.*exceeds max width/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('verify_project.mjs: rejects callout anchor that is always behind camera / off-screen', async () => {
  const dir = await createMockProject({ anchorPos: [0, 0, 50] });
  try {
    const res = runVerifier(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /3D frustum: callout anchor "CORE" was NEVER visible/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
