/**
 * project.json Contract-Based Universal Headless Kinematics, Timeline & 3D Anchor Verifier (scripts/verify_project.mjs)
 * - Reads video / cycle / kinematicContract settings from any project's project.json and checks:
 *   1) facts.json pre-production Gate 1-2 contract (taxonomy, cited claims, >=5 verified traps, adversarialReview PASS)
 *   2) Full-frame (0..N) camera & mechanical state NaN/Infinity integrity
 *   3) kinematicContract.bounds stroke boundary & missing-key checks
 *   4) Slow-motion timeline.ms monotonic non-decreasing order and cycle.totalMs upper bound
 *   5) SLOW-MO 1/N badge format & FONT_5X7 pure-ASCII glyph coverage (when hudLanguage === 'en')
 *   6) Bottom stage tab pixel width overflow check (for classic-boxed preset)
 *   7) 100% cross-verification that every callout.anchor referenced in timeline.js is registered on the 3D model
 *   8) Project-specific custom assertions.mjs extreme kinematic state assertions
 *
 * Example usage:
 *   node scripts/verify_project.mjs --project examples/turbocharger
 */
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from '../node_modules/three/build/three.module.js';
import { FONT_5X7 } from '../core/engine/hudCanvas.js';

function parseArgs(argv) {
  let projectDir = '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project' && argv[i + 1]) {
      projectDir = path.resolve(argv[i + 1]);
      i++;
    }
  }
  if (!projectDir) {
    throw new Error('Usage: node scripts/verify_project.mjs --project <project-dir>');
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
  const validUnits = new Set(['S', 'MS', 'US', 'NS']);
  const manifestUnit = String(manifest.cycle?.unit || 'MS').toUpperCase();
  if (!validUnits.has(manifestUnit)) {
    errors.push(`project.json: invalid cycle.unit "${manifest.cycle?.unit}" (expected S | MS | US | NS)`);
  }
  const isEnglishHud = (manifest.hudLanguage || 'en') === 'en';
  const uiPreset = manifest.ui?.preset || 'classic-boxed';
  const nativeW = manifest.video?.nativeWidth ?? 270;
  const nativeH = manifest.video?.nativeHeight ?? 480;
  let prevMs = -Infinity;
  const seenCalloutAnchors = new Set();
  const missingBoundKeys = new Set();
  const seenBadGlyphs = new Set();
  const seenTabOverflows = new Set();
  const seenTitleOverflows = new Set();
  const seenUnitMismatch = new Set();

  // Track per-anchor frustum visibility across active callout samples (sampled every 6 frames = 5 Hz)
  const anchorVisibility = new Map();
  const probeCam = new THREE.PerspectiveCamera(40, nativeW / nativeH, 0.1, 140);
  const canProject3D =
    typeof subject.applyMechState === 'function' &&
    typeof subject.projectAnchor === 'function' &&
    Boolean(subject.scene);

  function checkAsciiGlyphs(str, fieldLabel, frameIdx, sec) {
    if (!isEnglishHud || str == null) return;
    const text = String(str);
    if (!text) return;
    const upper = text.toUpperCase();
    const badChars = [];
    for (const ch of upper) {
      if (!(ch in FONT_5X7)) {
        badChars.push(ch);
      }
    }
    if (badChars.length > 0) {
      const dedupKey = `${fieldLabel}:${text}`;
      if (!seenBadGlyphs.has(dedupKey)) {
        seenBadGlyphs.add(dedupKey);
        const uniq = [...new Set(badChars)].map((c) => JSON.stringify(c)).join(', ');
        errors.push(
          `f${frameIdx} (${sec.toFixed(2)}s): unsupported FONT_5X7 glyph(s) ${uniq} in ${fieldLabel}="${text}"`
        );
      }
    }
  }

  // Validate manifest cycle stages for classic-boxed tab overflow up front
  const manifestStages = manifest.cycle?.stages || [];
  if (uiPreset === 'classic-boxed' && manifestStages.length > 0) {
    const totalInnerW = nativeW - 16;
    const gap = 2;
    const tabW = Math.floor((totalInnerW - gap * (manifestStages.length - 1)) / manifestStages.length);
    for (const st of manifestStages) {
      const label = String(st);
      const boldW = label.length * 7 - 1;
      if (boldW > tabW) {
        const key = `manifest:${label}`;
        seenTabOverflows.add(key);
        errors.push(
          `project.json: classic-boxed stage tab "${label}" (${boldW}px bold) exceeds tabW=${tabW}px`
        );
      }
    }
  }

  for (let f = 0; f <= totalFrames; f++) {
    const t = f / fps;
    const { camera, mech, hud } = evaluateTimeline(t);

    checkFiniteDeep(camera, `f${f}.camera`, errors);
    checkFiniteDeep(mech, `f${f}.mech`, errors);

    // Declarative stroke boundary (bounds) & missing-key check
    for (const [key, [lo, hi]] of Object.entries(bounds)) {
      const val = mech[key];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        if (!missingBoundKeys.has(key)) {
          missingBoundKeys.add(key);
          errors.push(
            `f${f} (${t.toFixed(2)}s): kinematicContract.bounds key "mech.${key}" is missing or non-numeric (got ${typeof val})`
          );
        }
      } else if (val < lo || val > hi) {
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

      checkAsciiGlyphs(hud.timeline.totalLabel, 'timeline.totalLabel', f, t);
      if (hud.timeline.unit) {
        const tlUnit = String(hud.timeline.unit).toUpperCase();
        if (tlUnit !== manifestUnit && !seenUnitMismatch.has(tlUnit)) {
          seenUnitMismatch.add(tlUnit);
          errors.push(
            `f${f} (${t.toFixed(2)}s): timeline.unit "${tlUnit}" does not match project.json cycle.unit "${manifestUnit}"`
          );
        }
      }
      const tlStages = Array.isArray(hud.timeline.stages) ? hud.timeline.stages : [];
      for (const st of tlStages) {
        checkAsciiGlyphs(st, 'timeline.stage', f, t);
      }
      if (uiPreset === 'classic-boxed' && tlStages.length > 0) {
        const totalInnerW = nativeW - 16;
        const gap = 2;
        const tabW = Math.floor((totalInnerW - gap * (tlStages.length - 1)) / tlStages.length);
        for (const st of tlStages) {
          const label = String(st);
          const boldW = label.length * 7 - 1;
          const key = `tl:${label}`;
          if (boldW > tabW && !seenTabOverflows.has(key)) {
            seenTabOverflows.add(key);
            errors.push(
              `f${f} (${t.toFixed(2)}s): classic-boxed stage tab "${label}" (${boldW}px bold) exceeds tabW=${tabW}px`
            );
          }
        }
      }
    }

    if (hud?.speedBadge) {
      checkAsciiGlyphs(hud.speedBadge.text, 'speedBadge.text', f, t);
      if (hud.speedBadge.mode === 'SLOW' && !slowMoBadgeRegex.test(hud.speedBadge.text)) {
        errors.push(`f${f} (${t.toFixed(2)}s): invalid SLOW-MO badge format ("${hud.speedBadge.text}")`);
      }
    }

    if (hud?.titleBox) {
      checkAsciiGlyphs(hud.titleBox.line1, 'titleBox.line1', f, t);
      checkAsciiGlyphs(hud.titleBox.line2, 'titleBox.line2', f, t);
      if (isEnglishHud) {
        const maxTitleW = nativeW - 12;
        for (const [field, rawLine] of [
          ['titleBox.line1', hud.titleBox.line1],
          ['titleBox.line2', hud.titleBox.line2],
        ]) {
          if (!rawLine) continue;
          const str = String(rawLine);
          const boldW = str.length * 7 - 1;
          const key = `${field}:${str}`;
          if (boldW > maxTitleW && !seenTitleOverflows.has(key)) {
            seenTitleOverflows.add(key);
            errors.push(
              `f${f} (${t.toFixed(2)}s): ${field}="${str}" (${boldW}px bold) exceeds max width ${maxTitleW}px`
            );
          }
        }
      }
    }

    if (hud?.introCard) {
      checkAsciiGlyphs(hud.introCard.value, 'introCard.value', f, t);
      checkAsciiGlyphs(hud.introCard.unitLine1, 'introCard.unitLine1', f, t);
      checkAsciiGlyphs(hud.introCard.unitLine2, 'introCard.unitLine2', f, t);
      checkAsciiGlyphs(hud.introCard.question, 'introCard.question', f, t);
    }

    if (hud?.roundsCounter?.visible) {
      checkAsciiGlyphs(hud.roundsCounter.label, 'roundsCounter.label', f, t);
      checkAsciiGlyphs(hud.roundsCounter.emptyLabel, 'roundsCounter.emptyLabel', f, t);
    }

    const activeCallouts = hud?.callouts || [];
    for (const c of activeCallouts) {
      seenCalloutAnchors.add(c.anchor);
      checkAsciiGlyphs(c.label, 'callout.label', f, t);
      if (!anchorNames.has(c.anchor)) {
        errors.push(`f${f} (${t.toFixed(2)}s): missing 3D anchor "${c.anchor}" referenced (label "${c.label}")`);
      }
    }

    // 3D frustum projection check for active callouts (every 6 frames = 5 Hz)
    if (canProject3D && activeCallouts.length > 0 && f % 6 === 0) {
      probeCam.fov = camera.fov;
      probeCam.position.set(camera.pos[0], camera.pos[1], camera.pos[2]);
      probeCam.lookAt(camera.look[0], camera.look[1], camera.look[2]);
      probeCam.updateMatrixWorld(true);
      probeCam.updateProjectionMatrix();
      subject.applyMechState(mech, t);
      subject.scene.updateMatrixWorld(true);

      for (const c of activeCallouts) {
        if (!anchorNames.has(c.anchor)) continue;
        const pt = subject.projectAnchor(c.anchor, probeCam, nativeW, nativeH);
        const rec = anchorVisibility.get(c.anchor) || { samples: 0, onScreen: 0, lastPt: null, lastT: t };
        rec.samples += 1;
        rec.lastPt = pt;
        rec.lastT = t;
        const inView =
          Boolean(pt) &&
          Number.isFinite(pt.x) &&
          Number.isFinite(pt.y) &&
          Number.isFinite(pt.z) &&
          pt.z < 1.0 &&
          pt.x >= -10 &&
          pt.x <= nativeW + 10 &&
          pt.y >= 18 &&
          pt.y <= nativeH - 42;
        if (inView) rec.onScreen += 1;
        anchorVisibility.set(c.anchor, rec);
      }
    }
  }

  for (const [anchorName, rec] of anchorVisibility.entries()) {
    if (rec.samples > 0 && rec.onScreen === 0) {
      const p = rec.lastPt;
      const coords = p ? `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, z=${p.z.toFixed(2)})` : 'null';
      errors.push(
        `3D frustum: callout anchor "${anchorName}" was NEVER visible on-screen across ${rec.samples} sampled active frames (last=${coords} at t=${rec.lastT.toFixed(2)}s)`
      );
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
