import * as THREE from '../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  clamp,
  createStandardPalette,
  lerp,
  mulberry32,
} from '../../../../_shared/engine/cutawayUtils.js';

/**
 * Swiss lever escapement (28,800 vph / 4 Hz / 8 ticks/sec) 3D cutaway assembly
 * - All rotational axes are separated by Z-layer facing the +Z camera to structurally prevent interference/clipping.
 * - Primary axis coordinate contract:
 *   1) Mainspring barrel (MAINSPRING): (-4.2, -7.2, -0.85) — clockwise (CW) torque supply
 *   2) Intermediate gear (GEAR_TRAIN): (-6.3, -4.1, -0.50) — counter-clockwise (CCW) step-up transfer
 *   3) 15-tooth brass escape wheel (ESCAPE_WHEEL): (-3.8, -1.6, 0.00) — CW, exact -12° per beat
 *   4) Pallet fork (PALLET_FORK): (+0.4, +0.4, 0.00) — banking pin travel [-0.21, +0.21] rad
 *   5) Balance wheel & hairspring (BALANCE_WHEEL / HAIRSPRING): (+3.6, +3.6, +0.35 / +0.58)
 */
export const ESCAPEMENT_GEOM = Object.freeze({
  BARREL_POS: [-4.2, -7.2, -0.85],
  INTER_POS: [-6.3, -4.1, -0.5],
  ESCAPE_POS: [-3.8, -1.6, 0.0],
  PALLET_POS: [0.4, 0.4, 0.0],
  BALANCE_POS: [3.6, 3.6, 0.35],
  HAIRSPRING_Z: 0.58,
  ESCAPE_TEETH: 15,
  ESCAPE_PITCH_R: 3.2,
  ESCAPE_TIP_R: 3.65,
  ESCAPE_BASE_ANGLE: 0.995, // Offset so tooth k=0 seats against the entry ruby locking face at t=0
  BEAT_STEP_RAD: Math.PI / 15, // Exact 12° (0.2094395 rad)
  FORK_ARM_ANGLE: Math.PI * 0.25, // P -> B direction (+45°)
  PALLET_MAX_RAD: 0.21, // ±12.03° banking pin limit
  IMPULSE_PIN_R: 1.05,
  BALANCE_R: 3.1,
  SECONDS_R: 9.5,
});

/**
 * Build 2D shape for 15-tooth club-tooth escape wheel
 * - Asymmetric tooth profile so leading angled plane drives the ruby impulse face during CW (-theta) rotation
 */
function createClubToothEscapeWheelGeometry(teeth, rootR, pitchR, tipR, depth) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    // Relative to CW (-theta) rotation: tooth tip leans slightly forward along -theta
    const aRootLead = base - step * 0.14;
    const aTipLead = base - step * 0.22; // Locking/impact leading edge
    const aTipTrail = base - step * 0.06; // Club foot (impulse plane) trailing edge
    const aBackMid = base + step * 0.12;
    const aGullet = base + step * 0.46;

    const p0x = Math.cos(aRootLead) * rootR;
    const p0y = Math.sin(aRootLead) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    // Tooth profile (locking face -> tip lead -> club impulse face -> trailing curve -> gullet)
    shape.lineTo(Math.cos(aTipLead) * tipR, Math.sin(aTipLead) * tipR);
    shape.lineTo(Math.cos(aTipTrail) * (tipR - 0.12), Math.sin(aTipTrail) * (tipR - 0.12));
    shape.lineTo(Math.cos(aBackMid) * pitchR, Math.sin(aBackMid) * pitchR);
    shape.lineTo(Math.cos(aGullet) * (rootR - 0.06), Math.sin(aGullet) * (rootR - 0.06));
  }
  shape.closePath();

  // Lightweight watch-wheel silhouette via 5 sector spoke cutouts
  const spokeCount = 5;
  const holeInner = 1.08;
  const holeOuter = rootR - 0.42;
  for (let s = 0; s < spokeCount; s++) {
    const a0 = (s / spokeCount) * Math.PI * 2 + 0.16;
    const a1 = ((s + 1) / spokeCount) * Math.PI * 2 - 0.16;
    const hole = new THREE.Path();
    const segs = 8;
    for (let j = 0; j <= segs; j++) {
      const a = lerp(a0, a1, j / segs);
      const x = Math.cos(a) * holeOuter;
      const y = Math.sin(a) * holeOuter;
      if (j === 0) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    for (let j = segs; j >= 0; j--) {
      const a = lerp(a0, a1, j / segs);
      hole.lineTo(Math.cos(a) * holeInner, Math.sin(a) * holeInner);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Standard involute-style watch spur gear geometry builder
 */
function createSpurGearGeometry(teeth, rootR, tipR, depth, spokeCount = 5, innerHoleR = 0.0) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.50;
    const a4 = a0 + step * 0.68;

    const x0 = Math.cos(a0) * rootR;
    const y0 = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(x0, y0);
    else shape.lineTo(x0, y0);
    shape.lineTo(Math.cos(a1) * tipR, Math.sin(a1) * tipR);
    shape.lineTo(Math.cos(a2) * tipR, Math.sin(a2) * tipR);
    shape.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  if (spokeCount > 0 && rootR > 1.35) {
    const holeIn = Math.max(0.55, innerHoleR || rootR * 0.34);
    const holeOut = rootR - 0.34;
    for (let s = 0; s < spokeCount; s++) {
      const a0 = (s / spokeCount) * Math.PI * 2 + 0.18;
      const a1 = ((s + 1) / spokeCount) * Math.PI * 2 - 0.18;
      const hole = new THREE.Path();
      const segs = 6;
      for (let j = 0; j <= segs; j++) {
        const a = lerp(a0, a1, j / segs);
        const x = Math.cos(a) * holeOut;
        const y = Math.sin(a) * holeOut;
        if (j === 0) hole.moveTo(x, y);
        else hole.lineTo(x, y);
      }
      for (let j = segs; j >= 0; j--) {
        const a = lerp(a0, a1, j / segs);
        hole.lineTo(Math.cos(a) * holeIn, Math.sin(a) * holeIn);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  } else if (innerHoleR > 0.1) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerHoleR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Dynamic planar spiral spring (mainspring/hairspring) ribbon mesh builder
 * - Updates vertex buffer in place every frame (allocation-free) for live breathing expansion/contraction.
 */
function createSpiralRibbonMesh(segments, material) {
  const vertCount = (segments + 1) * 4; // 4-track cross section (top/bottom + inner/outer) for 3D ribbon
  const positions = new Float32Array(vertCount * 3);
  const indices = [];

  for (let i = 0; i < segments; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    // Front (+Z: 0-1), outer (1-2), back (-Z: 2-3), inner (3-0)
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return new THREE.Mesh(geo, material);
}

/**
 * In-place spiral ribbon vertex buffer update
 */
function updateSpiralRibbonGeometry(
  mesh,
  segments,
  rInner,
  rOuter,
  turns,
  radialThick,
  zHeight,
  windAngleRad = 0.0,
  breathScale = 1.0,
  startAngle = 0.0
) {
  const posAttr = mesh.geometry.attributes.position;
  const arr = posAttr.array;
  const halfT = radialThick * 0.5;
  const halfZ = zHeight * 0.5;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const env = Math.sin(u * Math.PI);
    const r = lerp(rInner, rOuter, u) * (1.0 + (breathScale - 1.0) * env);
    const theta = startAngle + u * turns * Math.PI * 2 + windAngleRad * (1.0 - u);
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    const rIn = Math.max(0.18, r - halfT);
    const rOut = r + halfT;

    const base = i * 12;
    // v0: inner +Z
    arr[base + 0] = c * rIn;
    arr[base + 1] = s * rIn;
    arr[base + 2] = halfZ;
    // v1: outer +Z
    arr[base + 3] = c * rOut;
    arr[base + 4] = s * rOut;
    arr[base + 5] = halfZ;
    // v2: outer -Z
    arr[base + 6] = c * rOut;
    arr[base + 7] = s * rOut;
    arr[base + 8] = -halfZ;
    // v3: inner -Z
    arr[base + 9] = c * rIn;
    arr[base + 10] = s * rIn;
    arr[base + 11] = -halfZ;
  }

  posAttr.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export class WatchEscapementScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060910);

    // Three-point lighting to maximize brass, steel, and ruby material separation
    this.scene.add(new THREE.AmbientLight(0x9ab0d4, 1.25));

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
    keyLight.position.set(12, 18, 30);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x74b6ff, 0.85);
    rimLight.position.set(-18, -10, 16);
    this.scene.add(rimLight);

    // Subtle point lights flashing on impulse and drop/lock impacts
    this.impactLight = new THREE.PointLight(0xffd266, 0, 9.0, 1.6);
    this.impactLight.position.set(-1.2, -0.4, 1.2);
    this.scene.add(this.impactLight);

    this.rubyLight = new THREE.PointLight(0xff4238, 0.8, 7.5, 1.8);
    this.rubyLight.position.set(-1.5, 0.8, 0.9);
    this.scene.add(this.rubyLight);

    // Workspace standard palette extended with watch-specific ruby/brass/rhodium materials
    this.mat = createStandardPalette(THREE);
    this.mat.rubyJewel = new THREE.MeshLambertMaterial({
      color: 0xe83848,
      emissive: 0x580c18,
    });
    this.mat.rubyGlow = new THREE.MeshLambertMaterial({
      color: 0xff5a66,
      emissive: 0x8e1422,
    });
    this.mat.rubyFacet = new THREE.MeshLambertMaterial({ color: 0xff9d95, emissive: 0x361418 });
    this.mat.plateDark = new THREE.MeshLambertMaterial({ color: 0x2c3442 });
    this.mat.plateStripe = new THREE.MeshLambertMaterial({ color: 0x3b4659 });
    this.mat.bezelSteel = new THREE.MeshLambertMaterial({ color: 0x8e9bb0 });
    this.mat.secondsRed = new THREE.MeshLambertMaterial({
      color: 0xff4c38,
      emissive: 0x420b06,
    });
    this.mat.sparkBright = new THREE.MeshBasicMaterial({ color: 0xfff8cc });
    this.mat.sparkGold = new THREE.MeshBasicMaterial({ color: 0xffc842 });

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._buildEnvironment();
    this._buildWatchBaseplateAndBezel();
    this._buildMainspringAndGearTrain();
    this._buildEscapeWheel();
    this._buildPalletForkAndBankingPins();
    this._buildBalanceWheelAndHairspring();
    this._buildBridgesAndSecondsHand();
    this._buildImpactSparks();

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;
    this._setupAnchors();

    // Live state cache for assertion checks
    this.hairspringBreathScale = 1.0;
    this.hairspringMidRadius = 1.235;
  }

  _buildEnvironment() {
    // Dark engineering floor grid (depth cue beneath movement)
    const grid = new THREE.GridHelper(140, 36, 0x2a3a54, 0x182336);
    grid.position.set(0, -14.5, -4.0);
    this.scene.add(grid);

    // Seeded floating pixel dust (depth cue)
    this.dustParticles = [];
    const rng = mulberry32(20261220);
    const dustGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(dustGeo, this.mat.dust);
      m.userData = {
        x: (rng() - 0.5) * 38,
        y: (rng() - 0.5) * 34,
        z: -4.0 - rng() * 14.0,
        phase: rng() * Math.PI * 2,
      };
      this.scene.add(m);
      this.dustParticles.push(m);
    }
  }

  _buildWatchBaseplateAndBezel() {
    this.caseGroup = new THREE.Group();
    this.root.add(this.caseGroup);

    // 1. Movement mainplate (circular rhodium/steel base, z = -1.75 .. -1.25)
    const plateGeo = new THREE.CylinderGeometry(9.35, 9.45, 0.5, 48);
    plateGeo.rotateX(Math.PI / 2);
    this.mainPlate = new THREE.Mesh(plateGeo, this.mat.plateDark);
    this.mainPlate.position.set(0, 0, -1.5);
    this.caseGroup.add(this.mainPlate);

    // Decorative Geneva stripe ribs (horizontal steps catching 1px depth outline)
    for (let i = -3; i <= 3; i++) {
      const y = i * 2.15;
      const halfChord = Math.sqrt(Math.max(0.5, 8.7 * 8.7 - y * y));
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(halfChord * 1.85, 0.42, 0.12),
        this.mat.plateStripe
      );
      bar.position.set(0, y, -1.22);
      this.caseGroup.add(bar);
    }

    // 2. +Z cutaway watch case bezel (retains 275° top/left/right arc, opens bottom-right)
    const bezelShape = new THREE.Shape();
    const aStart = -Math.PI * 0.18;
    const aEnd = Math.PI * 1.48;
    const segs = 40;
    const rOut = 10.35;
    const rIn = 9.25;
    for (let i = 0; i <= segs; i++) {
      const a = lerp(aStart, aEnd, i / segs);
      const x = Math.cos(a) * rOut;
      const y = Math.sin(a) * rOut;
      if (i === 0) bezelShape.moveTo(x, y);
      else bezelShape.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = lerp(aStart, aEnd, i / segs);
      bezelShape.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    }
    bezelShape.closePath();

    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 2.5,
      bevelEnabled: false,
      curveSegments: 16,
    });
    bezelGeo.translate(0, 0, -1.65);
    this.bezelMesh = new THREE.Mesh(bezelGeo, this.mat.bezelSteel);
    this.caseGroup.add(this.bezelMesh);

    // 12-hour & 60-second index markers (front of upper cutaway bezel ring, z = +0.92)
    for (let m = 0; m < 60; m++) {
      const ang = Math.PI * 0.5 - (m / 60) * Math.PI * 2;
      // Place ticks only within the bezel arc span
      const normAng = ang < aStart ? ang + Math.PI * 2 : ang;
      if (normAng < aStart + 0.06 || normAng > aEnd - 0.06) continue;
      const isHour = m % 5 === 0;
      const tickLen = isHour ? 0.65 : 0.3;
      const tickW = isHour ? 0.18 : 0.09;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(tickLen, tickW, 0.16),
        isHour ? this.mat.steelWhite : this.mat.steelLight
      );
      const rTick = 9.75;
      tick.position.set(Math.cos(ang) * rTick, Math.sin(ang) * rTick, 0.92);
      tick.rotation.z = ang;
      this.caseGroup.add(tick);
    }

    // 3 o'clock winding crown & stem silhouette (instant watch recognition)
    const crownGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.9, 14);
    crownGeo.rotateZ(Math.PI / 2);
    const crown = new THREE.Mesh(crownGeo, this.mat.brass);
    crown.position.set(10.85, 0.0, -0.35);
    this.caseGroup.add(crown);

    const stemGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.4, 8);
    stemGeo.rotateZ(Math.PI / 2);
    const stem = new THREE.Mesh(stemGeo, this.mat.steelBright);
    stem.position.set(10.0, 0.0, -0.35);
    this.caseGroup.add(stem);

    // Bearing ruby jewel sockets for major axes (red accents on mainplate)
    const jewelCoords = [
      ESCAPEMENT_GEOM.ESCAPE_POS,
      ESCAPEMENT_GEOM.PALLET_POS,
      ESCAPEMENT_GEOM.BALANCE_POS,
      ESCAPEMENT_GEOM.INTER_POS,
    ];
    for (const [jx, jy] of jewelCoords) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.52, 0.22, 12).rotateX(Math.PI / 2),
        this.mat.brassDark
      );
      ring.position.set(jx, jy, -1.16);
      this.caseGroup.add(ring);

      const ruby = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.26, 12).rotateX(Math.PI / 2),
        this.mat.rubyJewel
      );
      ruby.position.set(jx, jy, -1.12);
      this.caseGroup.add(ruby);
    }
  }

  _buildMainspringAndGearTrain() {
    // 1. Mainspring barrel (-4.2, -7.2, -0.85) — front (+Z) cutaway exposing blue mainspring
    const [bx, by, bz] = ESCAPEMENT_GEOM.BARREL_POS;
    this.barrelGroup = new THREE.Group();
    this.barrelGroup.position.set(bx, by, bz);
    this.root.add(this.barrelGroup);

    // Barrel outer brass gear ring (32 teeth, R_pitch ≈ 2.76)
    const barrelRimGeo = createSpurGearGeometry(32, 2.58, 2.88, 0.44, 0, 2.28);
    const barrelRim = new THREE.Mesh(barrelRimGeo, this.mat.brass);
    this.barrelGroup.add(barrelRim);

    // Barrel rear plate (-Z closed, +Z front open cutaway)
    const barrelBack = new THREE.Mesh(
      new THREE.CylinderGeometry(2.38, 2.38, 0.14, 24).rotateX(Math.PI / 2),
      this.mat.standDark
    );
    barrelBack.position.set(0, 0, -0.2);
    this.barrelGroup.add(barrelBack);

    // Central steel barrel arbor
    const barrelArbor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.54, 0.62, 14).rotateX(Math.PI / 2),
      this.mat.steelBright
    );
    barrelArbor.position.set(0, 0, 0.05);
    this.barrelGroup.add(barrelArbor);

    // Inner blued-steel mainspring coil (4.5-turn spiral ribbon)
    this.mainspringMesh = createSpiralRibbonMesh(96, this.mat.springBlue);
    this.mainspringMesh.position.set(0, 0, 0.06);
    updateSpiralRibbonGeometry(this.mainspringMesh, 96, 0.66, 2.12, 4.5, 0.13, 0.28, 0, 1.0, 0.2);
    this.barrelGroup.add(this.mainspringMesh);

    // 2. Intermediate gear assembly (-6.3, -4.1, -0.50) — meshes with both barrel and escape pinion
    const [ix, iy, iz] = ESCAPEMENT_GEOM.INTER_POS;
    this.interGearGroup = new THREE.Group();
    this.interGearGroup.position.set(ix, iy, iz);
    this.root.add(this.interGearGroup);

    // Large brass wheel (z = -0.50, 28 teeth, R_pitch ≈ 2.80 -> meshes with escape pinion R=0.73)
    const interWheelGeo = createSpurGearGeometry(28, 2.62, 2.90, 0.26, 5, 0.82);
    const interWheel = new THREE.Mesh(interWheelGeo, this.mat.brassDark);
    this.interGearGroup.add(interWheel);

    // Steel pinion meshing with barrel (z = -0.85 relative offset -0.35, 10 leaves, R_pitch ≈ 0.98)
    const interPinionGeo = createSpurGearGeometry(10, 0.78, 1.08, 0.34, 0, 0.25);
    const interPinion = new THREE.Mesh(interPinionGeo, this.mat.steelLight);
    interPinion.position.set(0, 0, -0.35);
    this.interGearGroup.add(interPinion);

    // Intermediate gear shaft pin
    const interShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 1.15, 10).rotateX(Math.PI / 2),
      this.mat.steelWhite
    );
    interShaft.position.set(0, 0, -0.15);
    this.interGearGroup.add(interShaft);
  }

  _buildEscapeWheel() {
    const [ex, ey, ez] = ESCAPEMENT_GEOM.ESCAPE_POS;
    this.escapeWheelGroup = new THREE.Group();
    this.escapeWheelGroup.position.set(ex, ey, ez);
    this.root.add(this.escapeWheelGroup);

    // 15-tooth club-tooth brass escape wheel (z = 0.00, pitch R = 3.2, tip R = 3.65)
    const escapeGeo = createClubToothEscapeWheelGeometry(
      ESCAPEMENT_GEOM.ESCAPE_TEETH,
      2.62,
      ESCAPEMENT_GEOM.ESCAPE_PITCH_R,
      ESCAPEMENT_GEOM.ESCAPE_TIP_R,
      0.34
    );
    this.escapeWheelMesh = new THREE.Mesh(escapeGeo, this.mat.brass);
    this.escapeWheelGroup.add(this.escapeWheelMesh);

    // Central hub ring
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.38, 16).rotateX(Math.PI / 2),
      this.mat.brassDark
    );
    this.escapeWheelGroup.add(hub);

    // 8-leaf steel escape pinion (z = -0.50 -> meshes cleanly with intermediate brass wheel)
    const pinionGeo = createSpurGearGeometry(8, 0.56, 0.84, 0.34, 0, 0.22);
    const pinion = new THREE.Mesh(pinionGeo, this.mat.steelBright);
    pinion.position.set(0, 0, -0.5);
    this.escapeWheelGroup.add(pinion);

    // Central steel pivot arbor + ruby cap jewel
    const arbor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 1.45, 10).rotateX(Math.PI / 2),
      this.mat.steelWhite
    );
    arbor.position.set(0, 0, -0.2);
    this.escapeWheelGroup.add(arbor);

    const topJewel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12).rotateX(Math.PI / 2),
      this.mat.rubyJewel
    );
    topJewel.position.set(0, 0, 0.42);
    this.escapeWheelGroup.add(topJewel);
  }

  _buildPalletForkAndBankingPins() {
    const [px, py, pz] = ESCAPEMENT_GEOM.PALLET_POS;
    this.palletForkGroup = new THREE.Group();
    this.palletForkGroup.position.set(px, py, pz);
    this.root.add(this.palletForkGroup);

    // Central steel pivot hub
    const pivotHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.36, 14).rotateX(Math.PI / 2),
      this.mat.steelBright
    );
    this.palletForkGroup.add(pivotHub);

    const pivotPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.20, 1.25, 10).rotateX(Math.PI / 2),
      this.mat.steelWhite
    );
    pivotPin.position.set(0, 0, -0.25);
    this.palletForkGroup.add(pivotPin);

    // 1. Entry & Exit anchor arms — exact geometric coords (halfSpan = 32.2°)
    //    At neutral (worldRot=0): Entry (-2.232, +1.109), Exit (-0.545, -2.432)
    const entryTip = new THREE.Vector2(-2.232, 1.109);
    const exitTip = new THREE.Vector2(-0.545, -2.432);

    const makeAnchorArm = (tipVec) => {
      const len = tipVec.length() - 0.32;
      const ang = Math.atan2(tipVec.y, tipVec.x);
      const armGrp = new THREE.Group();
      armGrp.rotation.z = ang;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 0.26), this.mat.steelWhite);
      bar.position.set(len * 0.5 + 0.12, 0, 0);
      armGrp.add(bar);
      // Anchor stone holder collar
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.30), this.mat.steelLight);
      collar.position.set(len - 0.08, 0, 0);
      armGrp.add(collar);
      return armGrp;
    };

    this.palletForkGroup.add(makeAnchorArm(entryTip));
    this.palletForkGroup.add(makeAnchorArm(exitTip));

    // 2. Entry & Exit synthetic ruby pallet jewels (including angled impulse plane)
    const buildRubyStone = (tipVec, tiltRad) => {
      const g = new THREE.Group();
      g.position.set(tipVec.x, tipVec.y, 0);
      g.rotation.z = tiltRad;
      // Angled parallelogram cutaway ruby stone
      const s = new THREE.Shape();
      s.moveTo(-0.34, -0.17);
      s.lineTo(0.32, -0.17);
      s.lineTo(0.44, 0.17); // Angled impulse plane
      s.lineTo(-0.22, 0.17);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false });
      geo.translate(0, 0, -0.18);
      const mesh = new THREE.Mesh(geo, this.mat.rubyJewel);
      g.add(mesh);
      // Polished crown facet, within the existing stone outline. The pale edge
      // makes the angled contact face readable without a second impulse arrow.
      const cut = new THREE.Shape();
      cut.moveTo(-0.22, 0.17);
      cut.lineTo(0.44, 0.17);
      cut.lineTo(0.32, -0.17);
      cut.lineTo(0.25, 0.075);
      cut.closePath();
      const facet = new THREE.Mesh(new THREE.ShapeGeometry(cut), this.mat.rubyFacet);
      facet.position.z = 0.185;
      g.add(facet);
      return { group: g, mesh };
    };

    const entryRuby = buildRubyStone(entryTip, 2.38);
    this.entryJewelGroup = entryRuby.group;
    this.entryJewelMesh = entryRuby.mesh;
    this.palletForkGroup.add(this.entryJewelGroup);

    const exitRuby = buildRubyStone(exitTip, -1.32);
    this.exitJewelGroup = exitRuby.group;
    this.exitJewelMesh = exitRuby.mesh;
    this.palletForkGroup.add(this.exitJewelGroup);

    // 3. Fork lever arm & U-shaped fork notch (P -> B direction +45°, notch L = 3.35 .. 4.05)
    const leverGroup = new THREE.Group();
    leverGroup.rotation.z = ESCAPEMENT_GEOM.FORK_ARM_ANGLE;
    this.palletForkGroup.add(leverGroup);

    // Main lever stem
    const stem = new THREE.Mesh(new THREE.BoxGeometry(3.20, 0.34, 0.24), this.mat.steelWhite);
    stem.position.set(1.70, 0, 0);
    leverGroup.add(stem);

    // U-shaped fork notch base + twin fork horns (precisely accepts impulse roller pin, r = 0.18)
    const notchBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.86, 0.26), this.mat.steelBright);
    notchBase.position.set(3.26, 0, 0);
    leverGroup.add(notchBase);

    const hornLeft = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.26), this.mat.steelWhite);
    hornLeft.position.set(3.68, 0.32, 0);
    leverGroup.add(hornLeft);

    const hornRight = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.26), this.mat.steelWhite);
    hornRight.position.set(3.68, -0.32, 0);
    leverGroup.add(hornRight);

    // Guard pin (safety dart) detail
    const dart = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.14), this.mat.steelLight);
    dart.position.set(3.48, 0, -0.14);
    leverGroup.add(dart);

    // 4. Left/right fixed banking pins — stops lever arm cleanly at ±0.21 rad at L = 2.25
    //    Left banking pin: +45° + 12° + clearance angle (stem half-width 0.17 + pin r 0.14 -> ~0.14 rad)
    const pinDist = 2.25;
    const pinOffsetAngle = ESCAPEMENT_GEOM.PALLET_MAX_RAD + 0.135;
    const pinGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.95, 10).rotateX(Math.PI / 2);

    const leftAngle = ESCAPEMENT_GEOM.FORK_ARM_ANGLE + pinOffsetAngle;
    this.leftBankingPin = new THREE.Mesh(pinGeo, this.mat.brass);
    this.leftBankingPin.position.set(
      px + Math.cos(leftAngle) * pinDist,
      py + Math.sin(leftAngle) * pinDist,
      -0.15
    );
    this.root.add(this.leftBankingPin);

    const rightAngle = ESCAPEMENT_GEOM.FORK_ARM_ANGLE - pinOffsetAngle;
    this.rightBankingPin = new THREE.Mesh(pinGeo, this.mat.brass);
    this.rightBankingPin.position.set(
      px + Math.cos(rightAngle) * pinDist,
      py + Math.sin(rightAngle) * pinDist,
      -0.15
    );
    this.root.add(this.rightBankingPin);
  }

  _buildBalanceWheelAndHairspring() {
    const [bx, by, bz] = ESCAPEMENT_GEOM.BALANCE_POS;

    // 1. Rotating balance wheel assembly (z = +0.35 -> above pallet fork z = 0.0, zero interference)
    this.balanceWheelGroup = new THREE.Group();
    this.balanceWheelGroup.position.set(bx, by, bz);
    this.root.add(this.balanceWheelGroup);

    // Bright machined-steel balance rim (inner R 2.72, outer R 3.12)
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, ESCAPEMENT_GEOM.BALANCE_R, 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, 2.72, 0, Math.PI * 2, true);
    rimShape.holes.push(rimHole);
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.34,
      bevelEnabled: false,
      curveSegments: 32,
    });
    rimGeo.translate(0, 0, -0.17);
    this.balanceWheelGroup.add(new THREE.Mesh(rimGeo, this.mat.steelWhite));

    // Single blued-steel witness with an enamel inset. Unlike twelve identical
    // screws this gives the eye one point to follow through the swing apex.
    const witness = new THREE.Group();
    witness.rotation.z = 0.3; // aligned to one spoke
    this.balanceWheelGroup.add(witness);
    const cartouche = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.64, 0.022), this.mat.steelDark);
    cartouche.position.set(2.91, 0, 0.18);
    witness.add(cartouche);
    const enamel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.015), this.mat.cyanLock);
    enamel.position.set(2.91, 0, 0.20);
    witness.add(enamel);

    // 3-spoke arms
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + 0.3;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.24, 0.22), this.mat.steelLight);
      spoke.position.set(Math.cos(ang) * 1.38, Math.sin(ang) * 1.38, 0);
      spoke.rotation.z = ang;
      this.balanceWheelGroup.add(spoke);
    }

    // 12 brass inertia timing screws (makes rotation unmistakable in slow-mo and real speed)
    const screwGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8);
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      const screw = new THREE.Mesh(screwGeo, this.mat.brass);
      screw.position.set(Math.cos(ang) * 3.24, Math.sin(ang) * 3.24, 0);
      screw.rotation.z = ang - Math.PI / 2;
      this.balanceWheelGroup.add(screw);
    }

    // Lower impulse roller table (z = -0.35 local -> world z = 0.00, coplanar with pallet fork notch)
    const rollerDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.22, 0.16, 20).rotateX(Math.PI / 2),
      this.mat.steelMid
    );
    rollerDisc.position.set(0, 0, -0.22);
    this.balanceWheelGroup.add(rollerDisc);

    // Cyan impulse roller pin (IMPULSE_PIN, #35e4f5) — r = 1.05, angle = -135° (-3π/4)
    // Aligns dead center in pallet fork U-notch when balanceAngle = 0
    const pinAngle = -Math.PI * 0.75;
    this.impulsePinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.52, 12).rotateX(Math.PI / 2),
      this.mat.cyanLock
    );
    this.impulsePinMesh.position.set(
      Math.cos(pinAngle) * ESCAPEMENT_GEOM.IMPULSE_PIN_R,
      Math.sin(pinAngle) * ESCAPEMENT_GEOM.IMPULSE_PIN_R,
      -0.35
    );
    this.balanceWheelGroup.add(this.impulsePinMesh);

    // Central balance staff arbor & collet
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.4, 12).rotateX(Math.PI / 2),
      this.mat.steelBright
    );
    staff.position.set(0, 0, 0.05);
    this.balanceWheelGroup.add(staff);

    // 2. Live breathing blue Archimedean spiral hairspring (z = +0.58)
    this.hairspringSegments = 112;
    this.hairspringMesh = createSpiralRibbonMesh(this.hairspringSegments, this.mat.springBlue);
    this.hairspringMesh.position.set(bx, by, ESCAPEMENT_GEOM.HAIRSPRING_Z);
    this.root.add(this.hairspringMesh);

    // Outer hairspring fixed stud (anchored beside balance cock)
    this.hairspringStud = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.34, 0.36),
      this.mat.brass
    );
    this.hairspringStud.position.set(bx + 2.08, by, ESCAPEMENT_GEOM.HAIRSPRING_Z + 0.08);
    this.root.add(this.hairspringStud);

    // Generate initial neutral hairspring vertices
    updateSpiralRibbonGeometry(
      this.hairspringMesh,
      this.hairspringSegments,
      0.42,
      2.05,
      4.5,
      0.085,
      0.18,
      0.0,
      1.0,
      0.0
    );

    // Static reference anchor holder (prevents callout jitter)
    this.balanceStaticAnchorGroup = new THREE.Group();
    this.balanceStaticAnchorGroup.position.set(bx, by, bz);
    this.root.add(this.balanceStaticAnchorGroup);
  }

  _buildBridgesAndSecondsHand() {
    const [bx, by] = ESCAPEMENT_GEOM.BALANCE_POS;

    // 1. Skeletonized balance cock bridge (lightly supports balance pivot from top-right to keep hairspring unobstructed)
    this.balanceBridgeGroup = new THREE.Group();
    this.root.add(this.balanceBridgeGroup);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.62, 0.24), this.mat.steelMid);
    arm.position.set(bx + 2.05, by + 1.55, 0.96);
    arm.rotation.z = 0.65;
    this.balanceBridgeGroup.add(arm);

    const bridgeBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.96, 0.32, 16).rotateX(Math.PI / 2),
      this.mat.steelDark
    );
    bridgeBase.position.set(bx + 3.65, by + 2.75, 0.85);
    this.balanceBridgeGroup.add(bridgeBase);

    // Central Incabloc shock-protection brass bezel + red ruby cap jewel
    const incablocRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.68, 0.24, 16).rotateX(Math.PI / 2),
      this.mat.brass
    );
    incablocRing.position.set(bx, by, 0.98);
    this.balanceBridgeGroup.add(incablocRing);

    const incablocRuby = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14).rotateX(Math.PI / 2),
      this.mat.rubyGlow
    );
    incablocRuby.position.set(bx, by, 1.04);
    this.balanceBridgeGroup.add(incablocRuby);

    // 2. 8Hz sweep seconds hand (SECONDS_HAND) — R = 9.5 cutaway outer pointer (keeps center movement clear)
    this.secondsHandGroup = new THREE.Group();
    this.secondsHandGroup.position.set(0, 0, 1.18);
    this.root.add(this.secondsHandGroup);

    // Outer arc guide + vivid coral-red seconds tip (R = 7.6 .. 9.5)
    const tipShaft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.20, 0.16), this.mat.secondsRed);
    tipShaft.position.set(8.45, 0, 0);
    this.secondsHandGroup.add(tipShaft);

    const tipHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.20), this.mat.steelWhite);
    tipHead.position.set(9.35, 0, 0.04);
    this.secondsHandGroup.add(tipHead);

    // Subtle outer arc ring segment hinting at circular sweep path
    const arcShape = new THREE.Shape();
    const arcSegs = 12;
    for (let i = 0; i <= arcSegs; i++) {
      const a = lerp(-0.14, 0.14, i / arcSegs);
      const x = Math.cos(a) * 8.12;
      const y = Math.sin(a) * 8.12;
      if (i === 0) arcShape.moveTo(x, y);
      else arcShape.lineTo(x, y);
    }
    for (let i = arcSegs; i >= 0; i--) {
      const a = lerp(-0.14, 0.14, i / arcSegs);
      arcShape.lineTo(Math.cos(a) * 7.92, Math.sin(a) * 7.92);
    }
    arcShape.closePath();
    const arcGeo = new THREE.ExtrudeGeometry(arcShape, { depth: 0.10, bevelEnabled: false });
    this.secondsHandGroup.add(new THREE.Mesh(arcGeo, this.mat.secondsRed));
  }

  _buildImpactSparks() {
    // Micro voxel sparks for impulse & drop/lock impacts (deterministic radial layout)
    this.sparkGroup = new THREE.Group();
    this.root.add(this.sparkGroup);
    this.sparkVoxels = [];

    const rng = mulberry32(828800);
    const voxelGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(voxelGeo, i % 2 === 0 ? this.mat.sparkBright : this.mat.sparkGold);
      const ang = (i / 14) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const spd = 0.55 + rng() * 0.95;
      m.userData = {
        dx: Math.cos(ang) * spd,
        dy: Math.sin(ang) * spd,
        dz: (rng() - 0.3) * 0.65,
      };
      m.visible = false;
      this.sparkGroup.add(m);
      this.sparkVoxels.push(m);
    }
  }

  _setupAnchors() {
    // Register 13 3D anchors (12 required + 1 bonus)
    this.anchorReg.add('MAINSPRING', this.barrelGroup, 0.0, 0.0, 0.35);
    this.anchorReg.add('GEAR_TRAIN', this.interGearGroup, 0.0, 0.0, 0.35);
    this.anchorReg.add('ESCAPE_WHEEL', this.root, -5.6, -1.0, 0.25);
    this.anchorReg.add('ENTRY_JEWEL', this.entryJewelGroup, 0.0, 0.0, 0.24);
    this.anchorReg.add('EXIT_JEWEL', this.exitJewelGroup, 0.0, 0.0, 0.24);
    this.anchorReg.add('PALLET_FORK', this.palletForkGroup, 0.0, 0.0, 0.39);
    this.anchorReg.add('BANKING_PIN', this.rightBankingPin, 0.0, 0.0, 0.45);
    this.anchorReg.add('IMPULSE_PIN', this.impulsePinMesh, 0.0, 0.0, 0.35);
    this.anchorReg.add('BALANCE_WHEEL', this.balanceStaticAnchorGroup, 0.0, 3.05, 0.25);
    this.anchorReg.add('HAIRSPRING', this.balanceStaticAnchorGroup, -1.35, 0.85, 0.38);
    this.anchorReg.add('SECONDS_HAND', this.secondsHandGroup, 8.95, 0.0, 0.2);
    this.anchorReg.add('MOVEMENT_PLATE', this.mainPlate, 6.6, -5.2, 0.45);
    this.anchorReg.add('BALANCE_BRIDGE', this.balanceBridgeGroup, 5.65, 5.15, 1.12);
  }

  projectAnchor(name, camera, width, height) {
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }

  applyMechState(st, timeSec) {
    // 1. Escape wheel & gear train rotation (strict mesh directions: barrel CW, intermediate CCW, escape wheel CW)
    const escAngle = ESCAPEMENT_GEOM.ESCAPE_BASE_ANGLE + (st.escapeAngleRad || 0);
    this.escapeWheelGroup.rotation.z = escAngle;

    const deltaEsc = st.escapeAngleRad || 0;
    this.interGearGroup.rotation.z = -deltaEsc * (8 / 28); // External mesh reversal (CCW)
    this.barrelGroup.rotation.z = deltaEsc * (8 / 28) * (10 / 32); // External mesh reversal (CW)

    // 2. Pallet fork rotation (palletAngleRad = -0.21 -> left banking pin / +0.21 -> right banking pin)
    //    In right-handed XY coords, left turn is +Z rotation, so rotation.z = -palletAngleRad
    const palletRad = clamp(st.palletAngleRad || 0, -0.22, 0.22);
    this.palletForkGroup.rotation.z = -palletRad;

    // 3. Balance wheel rotation & live breathing hairspring deformation
    const balRad = st.balanceAngleRad || 0;
    this.balanceWheelGroup.rotation.z = balRad;

    // Elastic contraction/expansion scale: mid coils visibly breathe with balanceAngleRad
    const breathScale = 1.0 - 0.145 * (balRad / 2.2);
    this.hairspringBreathScale = breathScale;
    this.hairspringMidRadius = 1.235 * breathScale;

    updateSpiralRibbonGeometry(
      this.hairspringMesh,
      this.hairspringSegments,
      0.42,
      2.05,
      4.5,
      0.085,
      0.18,
      balRad,
      breathScale,
      0.0
    );

    // 4. 8Hz sweep seconds hand rotation
    this.secondsHandGroup.rotation.z = st.secondsHandRad ?? Math.PI * 0.44;

    // 5. Ruby jewel impulse/drop glow highlight
    const entryGlow = clamp(st.entryGlow || 0);
    const exitGlow = clamp(st.exitGlow || 0);
    this.entryJewelMesh.material = entryGlow > 0.35 ? this.mat.rubyGlow : this.mat.rubyJewel;
    this.exitJewelMesh.material = exitGlow > 0.35 ? this.mat.rubyGlow : this.mat.rubyJewel;

    // 6. Micro impact sparks (DROP/LOCK or IMPULSE contact point)
    const spark = clamp(st.sparkIntensity || 0);
    const sparkPos = st.sparkPos || [-0.64, -1.86, 0.22];
    this.sparkGroup.position.set(sparkPos[0], sparkPos[1], sparkPos[2]);
    this.impactLight.position.set(sparkPos[0], sparkPos[1], sparkPos[2] + 0.9);
    this.impactLight.intensity = spark * 5.2;

    const showSpark = spark > 0.04;
    const expand = 1.0 - spark * 0.55;
    for (let i = 0; i < this.sparkVoxels.length; i++) {
      const v = this.sparkVoxels[i];
      v.visible = showSpark;
      if (showSpark) {
        const d = v.userData;
        v.position.set(d.dx * expand, d.dy * expand, d.dz * expand);
        const s = Math.max(0.25, spark * 1.15);
        v.scale.set(s, s, s);
      }
    }

    // 7. Deterministic drift for floating background dust
    for (let i = 0; i < this.dustParticles.length; i++) {
      const m = this.dustParticles[i];
      const b = m.userData;
      m.position.set(
        b.x + Math.sin(timeSec * 0.32 + b.phase) * 0.45,
        b.y + Math.cos(timeSec * 0.26 + b.phase) * 0.38,
        b.z
      );
    }
  }
}
