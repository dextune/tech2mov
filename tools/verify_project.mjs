/**
 * project.json Contract-Based Universal Headless Kinematics, Timeline & 3D Anchor Verifier (tools/verify_project.mjs)
 * - Reads video / cycle / kinematicContract settings from any project's project.json and checks:
 *   1) Full-frame (0..N) camera & mechanical state NaN/Infinity integrity
 *   2) kinematicContract.bounds stroke boundary violations
 *   3) Slow-motion timeline.ms monotonic non-decreasing order and cycle.totalMs upper bound
 *   4) SLOW-MO 1/N badge format
 *   5) 100% cross-verification that every callout.anchor referenced in timeline.js is registered on the 3D model
 *   6) Project-specific custom assertions.mjs extreme kinematic state assertions
 *
 * Example usage:
 *   node tools/verify_project.mjs --project projects/pixel-rifle-shorts
 */
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function parseArgs(argv) {
  let projectDir = '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project' && argv[i + 1]) {
      projectDir = path.resolve(argv[i + 1]);
      i++;
    }
  }
  if (!projectDir) {
    throw new Error('Usage: node tools/verify_project.mjs --project <project-dir>');
  }
  return { projectDir };
}

/**
 * Rewrites local relative import paths to absolute file:// URLs so modules load as ESM
 * regardless of package.json type ("commonjs" or "module").
 */
async function importEsmAgnostic(absFilePath) {
  const dir = path.dirname(absFilePath);
  const raw = await fs.readFile(absFilePath, 'utf8');
  const rewritten = raw.replace(
    /(from\s+['"])(\.[^'"]+)(['"])/g,
    (_, prefix, relPath, suffix) => {
      const targetUrl = pathToFileURL(path.resolve(dir, relPath)).href;
      return `${prefix}${targetUrl}${suffix}`;
    }
  );
  const dataUrl = `data:text/javascript;base64,${Buffer.from(rewritten, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

function checkFiniteDeep(value, fieldPath, errors) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      errors.push(`${fieldPath}: invalid numeric value (${value})`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => checkFiniteDeep(v, `${fieldPath}[${i}]`, errors));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      checkFiniteDeep(v, `${fieldPath}.${k}`, errors);
    }
  }
}

async function main() {
  const { projectDir } = parseArgs(process.argv.slice(2));
  const manifestPath = path.join(projectDir, 'project.json');
  if (!fsSync.existsSync(manifestPath)) {
    throw new Error(`project.json not found: ${manifestPath}`);
  }

  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const fps = manifest.video?.fps ?? 30;
  const durationSec = manifest.video?.durationSec ?? 40.0;
  const totalFrames = Math.round(durationSec * fps);
  const totalMsMax = (manifest.cycle?.totalMs ?? 83.0) + 0.1;
  const contract = manifest.kinematicContract || {};

  const timelinePath = path.resolve(projectDir, contract.timelineModule || './engine/src/timeline.js');
  const modelPath = path.resolve(projectDir, contract.modelModule);

  const [timelineMod, modelMod] = await Promise.all([
    importEsmAgnostic(timelinePath),
    importEsmAgnostic(modelPath),
  ]);

  const evaluateTimeline = timelineMod.evaluateTimeline;
  const ModelClass = modelMod[contract.modelClass];
  if (typeof evaluateTimeline !== 'function') {
    throw new Error(`evaluateTimeline function not found: ${timelinePath}`);
  }
  if (typeof ModelClass !== 'function') {
    throw new Error(`Model class (${contract.modelClass}) not found: ${modelPath}`);
  }

  const errors = [];

  // 0) Pre-production facts & adversarial review gate check (when factsFile or facts.json is present)
  const factsRel = manifest.factsFile || './facts.json';
  const factsPath = path.resolve(projectDir, factsRel);
  const factsRequired = Boolean(manifest.factsFile);
  if (factsRequired && !fsSync.existsSync(factsPath)) {
    errors.push(`Declared factsFile not found: ${factsRel}`);
  } else if (fsSync.existsSync(factsPath)) {
    try {
      const facts = JSON.parse(await fs.readFile(factsPath, 'utf8'));
      const validTaxonomies = new Set(['discrete-cycle', 'continuous-flow', 'transient-event']);
      if (!validTaxonomies.has(facts.taxonomy)) {
        errors.push(`facts.json: invalid taxonomy "${facts.taxonomy}" (expected discrete-cycle | continuous-flow | transient-event)`);
      }
      if (!Array.isArray(facts.claims) || facts.claims.length < 1) {
        errors.push('facts.json: must list at least 1 sourced engineering claim in claims[]');
      } else {
        for (const claim of facts.claims) {
          if (!claim.source || !String(claim.source).trim()) {
            errors.push(`facts.json: claim "${claim.id || '?'}" is missing a primary source citation`);
          }
        }
      }
      const traps = Array.isArray(facts.misconceptionsChecked) ? facts.misconceptionsChecked : [];
      const verifiedTraps = traps.filter((m) => m && m.verified === true);
      if (verifiedTraps.length < 5) {
        errors.push(`facts.json: at least 5 verified misconception traps required (found ${verifiedTraps.length})`);
      }
      const rev = facts.adversarialReview || {};
      if (rev.status !== 'PASS') {
        errors.push(`facts.json: adversarialReview.status must be "PASS" (got "${rev.status || 'MISSING'}")`);
      }
      if (!rev.reviewer || !rev.checkedAt) {
        errors.push('facts.json: adversarialReview requires non-empty reviewer and checkedAt');
      }
      console.log(
        `[Verify] Facts contract: taxonomy=${facts.taxonomy}, claims=${facts.claims?.length ?? 0}, traps=${verifiedTraps.length}, adversarialReview=${rev.status}`
      );
    } catch (err) {
      errors.push(`facts.json parse error: ${err.message}`);
    }
  }

  const subject = new ModelClass();
  const anchorNames = new Set(Object.keys(subject.anchors || {}));
  const minAnchors = contract.minAnchors ?? 1;

  console.log(`[Verify] Project: ${manifest.slug} (${durationSec}s @ ${fps}fps, total ${totalFrames} frames)`);
  console.log(`[Verify] Registered 3D model anchors: ${anchorNames.size} (min required: ${minAnchors})`);

  if (anchorNames.size < minAnchors) {
    errors.push(`Insufficient anchors: ${anchorNames.size} (minimum ${minAnchors} required)`);
  }

  const bounds = contract.bounds || {};
  const slowMoBadgeRegex = /^SLOW-MO 1\/[\d,]+$/;
  let prevMs = -Infinity;
  const seenCalloutAnchors = new Set();

  for (let f = 0; f <= totalFrames; f++) {
    const t = f / fps;
    const { camera, mech, hud } = evaluateTimeline(t);

    checkFiniteDeep(camera, `f${f}.camera`, errors);
    checkFiniteDeep(mech, `f${f}.mech`, errors);

    // Declarative stroke boundary (bounds) check
    for (const [key, [lo, hi]] of Object.entries(bounds)) {
      const val = mech[key];
      if (typeof val === 'number' && (val < lo || val > hi)) {
        errors.push(`f${f} (${t.toFixed(2)}s): mech.${key}=${val.toFixed(3)} out of bounds (allowed [${lo}, ${hi}])`);
      }
    }

    if (hud?.timeline?.visible) {
      const ms = hud.timeline.ms;
      if (ms < prevMs - 1e-6) {
        errors.push(`f${f} (${t.toFixed(2)}s): timeline.ms moved backward (${prevMs.toFixed(3)} -> ${ms.toFixed(3)})`);
      }
      if (ms < -1e-6 || ms > totalMsMax) {
        errors.push(`f${f} (${t.toFixed(2)}s): timeline.ms out of range (${ms.toFixed(3)}, max ${totalMsMax})`);
      }
      prevMs = ms;
    }

    if (hud?.speedBadge?.mode === 'SLOW') {
      if (!slowMoBadgeRegex.test(hud.speedBadge.text)) {
        errors.push(`f${f} (${t.toFixed(2)}s): invalid SLOW-MO badge format ("${hud.speedBadge.text}")`);
      }
    }

    for (const c of hud?.callouts || []) {
      seenCalloutAnchors.add(c.anchor);
      if (!anchorNames.has(c.anchor)) {
        errors.push(`f${f} (${t.toFixed(2)}s): missing 3D anchor "${c.anchor}" referenced (label "${c.label}")`);
      }
    }
  }

  console.log(`[Verify] Scanned all ${totalFrames + 1} frames — referenced callout anchors: ${seenCalloutAnchors.size}`);

  // Run project-specific extreme kinematic assertions (MUST fail loudly if declared but missing/misnamed)
  if (contract.assertionsModule) {
    const assertPath = path.resolve(projectDir, contract.assertionsModule);
    if (!fsSync.existsSync(assertPath)) {
      errors.push(`Declared assertionsModule not found: ${contract.assertionsModule}`);
    } else {
      const assertMod = await importEsmAgnostic(assertPath);
      if (typeof assertMod.runCustomAssertions !== 'function') {
        errors.push(
          `Declared assertionsModule (${contract.assertionsModule}) does not export runCustomAssertions()`
        );
      } else {
        const checkState = (label, t, fn) => {
          try {
            const { mech, hud, camera } = evaluateTimeline(t);
            subject.applyMechState(mech, t);
            subject.scene.updateMatrixWorld(true);
            fn(mech, subject, hud, camera);
            console.log(`[PASS] ${label} (t=${t.toFixed(2)}s)`);
          } catch (err) {
            errors.push(`[FAIL] ${label} (t=${t.toFixed(2)}s): ${err.message}`);
          }
        };
        await assertMod.runCustomAssertions({ evaluateTimeline, subject, checkState, manifest });
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[Error] Headless verification failed (${errors.length} issue(s)):`);
    errors.slice(0, 30).forEach((e) => console.error(`  - ${e}`));
    if (errors.length > 30) {
      console.error(`  ... and ${errors.length - 30} more omitted`);
    }
    process.exit(1);
  }

  console.log(`[Success] ${manifest.slug}: all kinematics, timeline, and anchor integrity checks passed`);
}

main().catch((err) => {
  console.error('[Error] Verifier runtime exception:', err.message);
  process.exit(1);
});
