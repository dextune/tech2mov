/**
 * 3D Cutaway Swiss Lever Escapement Model (ETA 2824-2 / Sellita SW200-1 class, 4 Hz / 28,800 vph)
 * - Exact Gate 2 verified planar XY geometry facing +Z camera:
 *   * ESC_CENTER    = (0.0, -5.2, 0.0)   R_outer = 4.60, R_root = 3.25, 15 club teeth (24 deg pitch)
 *   * PALLET_CENTER = (0.0, +0.2, 0.35)  arm tips (+/-2.30, -1.42) local -> 60.05 deg (2.5 teeth span)
 *   * BANKING PINS  = (+/-0.81, +3.40, 0.35)  r = 0.18 (fork stem half-width 0.294 at ly=3.20)
 *   * BAL_CENTER    = (0.0, +6.0, 0.55)  R_bal = 4.65, R_roller = 1.32, r_pin = 1.177, L_slot = 4.623
 *     -> exact 50 deg (+/-25 deg) lift arc coupled to +/-6.0 deg fork swing!
 *   * GUARD PIN     = L_guard = 4.55 at Z=+0.10, clears safety roller r=0.88 outside notch
 *   * Anti-aliasing coral-red poise screw on balance rim breaks 3-fold spoke symmetry.
 */
import * as THREE from '../../../../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  createStandardPalette,
  mulberry32,
} from '../../../../core/engine/cutawayUtils.js';

export const ESC_GEOM = {
  escCenter: [0.0, -5.2, 0.0],
  escOuterR: 4.6,
  escRootR: 3.25,
  escTeeth: 15,
  palletCenter: [0.0, 0.2, 0.35],
  palletTipLocalX: 2.3,
  palletTipLocalY: -1.42,
  forkMaxDeg: 6.0,
  forkSlotLen: 4.623,
  forkStemHalfWAtPin: 0.294,
  bankingPinX: 0.81,
  bankingPinY: 3.4,
  bankingPinR: 0.18,
  guardPinLen: 4.55,
  balCenter: [0.0, 6.0, 0.55],
  balOuterR: 4.65,
  balInnerR: 4.02,
  rollerR: 1.32,
  safetyRollerR: 0.88,
  impulsePinR: 1.177,
  liftHalfDeg: 25.0,
};

function createClubToothWheelGeometry(outerR, rootR, toothCount, depth) {
  const shape = new THREE.Shape();
  const pitch = (Math.PI * 2) / toothCount;
  for (let i = 0; i < toothCount; i++) {
    const a0 = i * pitch;
    // Asymmetric club-tooth profile raked forward in CW (-theta) rotation direction
    const pBase0 = a0 - pitch * 0.18;
    const pRootBack = a0 - pitch * 0.03;
    const pTipBack = a0 + pitch * 0.10;
    const pTipFront = a0 - pitch * 0.07; // club tip leans CW
    const pFrontMid = a0 - pitch * 0.26;
    const pNextBase = a0 + pitch * 0.52;

    // Orient tooth for CW (-theta) travel so the steep locking face leads each tooth
    const pts = [
      [Math.cos(a0 - pitch * 0.30) * rootR, Math.sin(a0 - pitch * 0.30) * rootR],
      [Math.cos(a0 - pitch * 0.06) * (rootR + 0.12), Math.sin(a0 - pitch * 0.06) * (rootR + 0.12)],
      [Math.cos(a0 - pitch * 0.22) * (outerR - 0.18), Math.sin(a0 - pitch * 0.22) * (outerR - 0.18)],
      [Math.cos(a0 - pitch * 0.30) * outerR, Math.sin(a0 - pitch * 0.30) * outerR],
      [Math.cos(a0 - pitch * 0.10) * outerR, Math.sin(a0 - pitch * 0.10) * outerR],
      [Math.cos(a0 + pitch * 0.22) * (rootR + 0.22), Math.sin(a0 + pitch * 0.22) * (rootR + 0.22)],
      [Math.cos(a0 + pitch * 0.42) * rootR, Math.sin(a0 + pitch * 0.42) * rootR],
    ];
    void pBase0; void pRootBack; void pTipBack; void pTipFront; void pFrontMid; void pNextBase;
    if (i === 0) shape.moveTo(pts[0][0], pts[0][1]);
    else shape.lineTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) {
      shape.lineTo(pts[k][0], pts[k][1]);
    }
  }
  shape.closePath();

  // Punch 5 open sector cutouts so the wheel reads clearly as horological skeleton brasswork
  const innerRim = rootR - 0.52;
  const hubR = 1.05;
  for (let s = 0; s < 5; s++) {
    const hole = new THREE.Path();
    const sa0 = (s / 5) * Math.PI * 2 + 0.16;
    const sa1 = ((s + 1) / 5) * Math.PI * 2 - 0.16;
    const segs = 8;
    for (let j = 0; j <= segs; j++) {
      const a = sa0 + ((sa1 - sa0) * j) / segs;
      const x = Math.cos(a) * innerRim;
      const y = Math.sin(a) * innerRim;
      if (j === 0) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    for (let j = segs; j >= 0; j--) {
      const a = sa0 + ((sa1 - sa0) * j) / segs;
      hole.lineTo(Math.cos(a) * hubR, Math.sin(a) * hubR);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function createPalletForkShape() {
  const s = new THREE.Shape();
  // Exact banking contact stem half-width 0.294 at ly=3.20, widening slightly to horns around slot (ly=4.623)
  s.moveTo(-0.55, 0.0);
  s.lineTo(-0.46, 0.72);
  s.lineTo(-0.294, 3.15);
  s.lineTo(-0.294, 3.75);
  // Left fork horn opening into slot at ly=4.623 (pin radius ~0.20, slot inner half-w ~0.30)
  s.lineTo(-0.76, 4.30);
  s.lineTo(-0.62, 5.10);
  s.lineTo(-0.34, 5.10);
  s.lineTo(-0.28, 4.25);
  s.lineTo(0.28, 4.25);
  s.lineTo(0.34, 5.10);
  s.lineTo(0.62, 5.10);
  s.lineTo(0.76, 4.30);
  s.lineTo(0.294, 3.75);
  s.lineTo(0.294, 3.15);
  s.lineTo(0.46, 0.72);
  s.lineTo(0.55, 0.0);
  // Right pallet arm curving to (+2.30, -1.42)
  s.lineTo(1.75, -0.15);
  s.lineTo(2.45, -1.15);
  s.lineTo(1.92, -1.35);
  s.lineTo(1.20, -0.58);
  s.lineTo(0.42, -0.45);
  s.lineTo(-0.42, -0.45);
  s.lineTo(-1.20, -0.58);
  s.lineTo(-1.92, -1.35);
  s.lineTo(-2.45, -1.15);
  s.lineTo(-1.75, -0.15);
  s.closePath();
  return s;
}

function createSafetyRollerGeometry(r, depth) {
  const shape = new THREE.Shape();
  // Crescent passing-hollow notch centered at -Y (-90 deg)
  const notchHalf = 0.42;
  const startA = -Math.PI * 0.5 + notchHalf;
  const endA = Math.PI * 1.5 - notchHalf;
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const a = startA + ((endA - startA) * i) / segs;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.lineTo(0, -r * 0.58);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export class WatchEscapementScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x091320);

    this.scene.add(new THREE.AmbientLight(0xaec4e4, 1.25));
    const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.75);
    keyLight.position.set(10, 18, 28);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7cb8ff, 0.78);
    fillLight.position.set(-16, -6, 18);
    this.scene.add(fillLight);

    this.impactLight = new THREE.PointLight(0xff4c6e, 0, 12, 1.6);
    this.impactLight.position.set(0, -1.2, 1.4);
    this.scene.add(this.impactLight);

    this.mat = createStandardPalette(THREE);
    this.mat.plateDark = new THREE.MeshLambertMaterial({ color: 0x1b2638 });
    this.mat.plateMid = new THREE.MeshLambertMaterial({ color: 0x26354d });
    this.mat.plateRing = new THREE.MeshLambertMaterial({ color: 0x384d6c });
    this.mat.ruby = new THREE.MeshLambertMaterial({ color: 0xff2856, emissive: 0x5c061c });
    this.mat.rubyGlow = new THREE.MeshBasicMaterial({ color: 0xff6284 });
    this.mat.hairspring = new THREE.MeshLambertMaterial({ color: 0x4ca4ff, emissive: 0x123268 });
    this.mat.brassBright = new THREE.MeshLambertMaterial({ color: 0xffd24c, emissive: 0x1f1400 });
    this.mat.indexCoral = new THREE.MeshLambertMaterial({ color: 0xff5a3c, emissive: 0x3a0c04 });
    this.mat.sparkCore = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._buildMainplate();
    this._buildEscapeWheel();
    this._buildBankingPins();
    this._buildPalletFork();
    this._buildBalanceAndRoller();
    this._buildImpactSparks();
    this._buildAmbientDust();

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;
    this._setupAnchors();
  }

  _buildMainplate() {
    // Deep recessed matte horological mainplate behind Z = -0.55
    const plate = new THREE.Mesh(new THREE.BoxGeometry(20.0, 26.0, 0.5), this.mat.plateDark);
    plate.position.set(0, 0.4, -0.95);
    this.root.add(plate);

    // Subtle horizontal machined striping bars (Geneva-stripe inspired)
    for (let y = -11; y <= 12; y += 2.2) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.72, 0.08), this.mat.plateMid);
      stripe.position.set(0, y, -0.66);
      this.root.add(stripe);
    }

    // Recessed circular framing bezels under escape wheel and balance wheel
    const escRecess = new THREE.Mesh(new THREE.RingGeometry(4.75, 5.15, 32), this.mat.plateRing);
    escRecess.position.set(ESC_GEOM.escCenter[0], ESC_GEOM.escCenter[1], -0.58);
    this.root.add(escRecess);

    const balRecess = new THREE.Mesh(new THREE.RingGeometry(4.8, 5.2, 32), this.mat.plateRing);
    balRecess.position.set(ESC_GEOM.balCenter[0], ESC_GEOM.balCenter[1], -0.58);
    this.root.add(balRecess);

    // Bridge pivot jewels (visual bearings)
    for (const [x, y, z] of [
      [0, -5.2, -0.45],
      [0, 0.2, -0.45],
      [0, 6.0, -0.45],
    ]) {
      const chaton = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.22, 16), this.mat.brassDark);
      chaton.rotation.x = Math.PI / 2;
      chaton.position.set(x, y, z);
      this.root.add(chaton);

      const jewel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), this.mat.ruby);
      jewel.rotation.x = Math.PI / 2;
      jewel.position.set(x, y, z + 0.04);
      this.root.add(jewel);
    }

    // Faint recessed gear train edge hint below escape wheel (visual mainspring energy source)
    this.fourthWheelHint = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.75, 20), this.mat.brassDark);
    this.fourthWheelHint.position.set(-4.6, -9.8, -0.52);
    this.root.add(this.fourthWheelHint);
  }

  _buildEscapeWheel() {
    this.escapeGroup = new THREE.Group();
    this.escapeGroup.position.set(ESC_GEOM.escCenter[0], ESC_GEOM.escCenter[1], ESC_GEOM.escCenter[2]);

    const wheelGeo = createClubToothWheelGeometry(ESC_GEOM.escOuterR, ESC_GEOM.escRootR, ESC_GEOM.escTeeth, 0.44);
    this.escapeWheelMesh = new THREE.Mesh(wheelGeo, this.mat.brass);
    this.escapeGroup.add(this.escapeWheelMesh);

    // Bright center steel arbor + cap
    const arbor = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.85, 12), this.mat.steelWhite);
    arbor.rotation.x = Math.PI / 2;
    this.escapeGroup.add(arbor);

    const jewelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 10), this.mat.ruby);
    jewelCap.rotation.x = Math.PI / 2;
    this.escapeGroup.add(jewelCap);

    // Highlight one active club tooth (aligned exactly onto tooth rake near Entry ruby at 120 deg)
    const pitch = (Math.PI * 2) / ESC_GEOM.escTeeth;
    const activeToothAngle = (120.0 * Math.PI) / 180.0 - pitch * 0.18;
    this.activeToothMarker = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.50), this.mat.brassBright);
    this.activeToothMarker.position.set(
      Math.cos(activeToothAngle) * (ESC_GEOM.escOuterR - 0.58),
      Math.sin(activeToothAngle) * (ESC_GEOM.escOuterR - 0.58),
      0.04
    );
    this.activeToothMarker.rotation.z = activeToothAngle;
    this.escapeGroup.add(this.activeToothMarker);

    this.root.add(this.escapeGroup);
  }

  _buildBankingPins() {
    const pinGeo = new THREE.CylinderGeometry(ESC_GEOM.bankingPinR, ESC_GEOM.bankingPinR, 0.95, 10);
    pinGeo.rotateX(Math.PI / 2);
    const collarGeo = new THREE.CylinderGeometry(ESC_GEOM.bankingPinR + 0.14, ESC_GEOM.bankingPinR + 0.14, 0.24, 10);
    collarGeo.rotateX(Math.PI / 2);

    this.bankingPinL = new THREE.Group();
    this.bankingPinL.position.set(-ESC_GEOM.bankingPinX, ESC_GEOM.bankingPinY, 0.35);
    this.bankingPinL.add(new THREE.Mesh(pinGeo, this.mat.steelWhite));
    this.bankingPinL.add(new THREE.Mesh(collarGeo, this.mat.cyanLock));
    this.root.add(this.bankingPinL);

    this.bankingPinR = new THREE.Group();
    this.bankingPinR.position.set(ESC_GEOM.bankingPinX, ESC_GEOM.bankingPinY, 0.35);
    this.bankingPinR.add(new THREE.Mesh(pinGeo, this.mat.steelWhite));
    this.bankingPinR.add(new THREE.Mesh(collarGeo, this.mat.cyanLock));
    this.root.add(this.bankingPinR);
  }

  _buildPalletFork() {
    this.forkGroup = new THREE.Group();
    this.forkGroup.position.set(ESC_GEOM.palletCenter[0], ESC_GEOM.palletCenter[1], ESC_GEOM.palletCenter[2]);

    const forkGeo = new THREE.ExtrudeGeometry(createPalletForkShape(), { depth: 0.34, bevelEnabled: false });
    forkGeo.translate(0, 0, -0.17);
    const forkMesh = new THREE.Mesh(forkGeo, this.mat.steelBright);
    this.forkGroup.add(forkMesh);

    // Center pallet pivot steel cap & jewel
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.62, 12), this.mat.steelWhite);
    pivot.rotation.x = Math.PI / 2;
    this.forkGroup.add(pivot);

    // Safety dart / guard pin at Z = -0.25 relative to fork (+0.10 world), length 4.55 clearing safety roller
    const guardGeo = new THREE.BoxGeometry(0.16, 0.90, 0.16);
    this.guardPinMesh = new THREE.Mesh(guardGeo, this.mat.cyanAccent);
    this.guardPinMesh.position.set(0, ESC_GEOM.guardPinLen - 0.45, -0.25);
    this.forkGroup.add(this.guardPinMesh);

    // Entry (left) & Exit (right) synthetic crimson ruby pallet jewels
    const stoneGeo = new THREE.BoxGeometry(0.42, 0.92, 0.44);
    this.entryRuby = new THREE.Mesh(stoneGeo, this.mat.ruby);
    this.entryRuby.position.set(-ESC_GEOM.palletTipLocalX, ESC_GEOM.palletTipLocalY + 0.12, 0.02);
    this.entryRuby.rotation.z = -0.44;
    this.forkGroup.add(this.entryRuby);

    this.exitRuby = new THREE.Mesh(stoneGeo, this.mat.ruby);
    this.exitRuby.position.set(ESC_GEOM.palletTipLocalX, ESC_GEOM.palletTipLocalY + 0.12, 0.02);
    this.exitRuby.rotation.z = 0.44;
    this.forkGroup.add(this.exitRuby);

    this.root.add(this.forkGroup);
  }

  _buildBalanceAndRoller() {
    this.balanceGroup = new THREE.Group();
    this.balanceGroup.position.set(ESC_GEOM.balCenter[0], ESC_GEOM.balCenter[1], ESC_GEOM.balCenter[2]);

    // Safety roller disk (Z = -0.45 local -> +0.10 world) with crescent passing notch facing -Y
    const safetyGeo = createSafetyRollerGeometry(ESC_GEOM.safetyRollerR, 0.20);
    const safetyMesh = new THREE.Mesh(safetyGeo, this.mat.steelDark);
    safetyMesh.position.set(0, 0, -0.45);
    this.balanceGroup.add(safetyMesh);

    // Impulse roller table (Z = -0.30 local -> +0.25 world)
    const rollerGeo = new THREE.CylinderGeometry(ESC_GEOM.rollerR, ESC_GEOM.rollerR, 0.20, 24);
    rollerGeo.rotateX(Math.PI / 2);
    const rollerMesh = new THREE.Mesh(rollerGeo, this.mat.steelMid);
    rollerMesh.position.set(0, 0, -0.30);
    this.balanceGroup.add(rollerMesh);

    // Crimson ruby impulse pin (D-shaped roller jewel) at r_pin = 1.177, Z = -0.20 local -> +0.35 world
    const pinGeo = new THREE.BoxGeometry(0.28, 0.34, 0.46);
    this.impulsePinMesh = new THREE.Mesh(pinGeo, this.mat.rubyGlow);
    this.impulsePinMesh.position.set(0, -ESC_GEOM.impulsePinR, -0.20);
    this.balanceGroup.add(this.impulsePinMesh);

    // Balance wheel rim (Z = +0.10 local -> +0.65 world) with 3 slim open spokes
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, ESC_GEOM.balOuterR, 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, ESC_GEOM.balInnerR, 0, Math.PI * 2, true);
    rimShape.holes.push(rimHole);
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.38, bevelEnabled: false, curveSegments: 36 });
    rimGeo.translate(0, 0, -0.19);
    const rimMesh = new THREE.Mesh(rimGeo, this.mat.brass);
    rimMesh.position.set(0, 0, 0.10);
    this.balanceGroup.add(rimMesh);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, ESC_GEOM.balInnerR, 0.22), this.mat.brassDark);
      spoke.position.set(Math.cos(a) * (ESC_GEOM.balInnerR * 0.5), Math.sin(a) * (ESC_GEOM.balInnerR * 0.5), 0.10);
      spoke.rotation.z = a - Math.PI / 2;
      this.balanceGroup.add(spoke);
    }

    // Perimeter timing weights (12 brass pins) + 1 vivid coral-red index screw breaking 3-fold symmetry
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 2;
      const isIndex = i === 0;
      const screw = new THREE.Mesh(
        new THREE.BoxGeometry(isIndex ? 0.52 : 0.26, isIndex ? 0.52 : 0.26, isIndex ? 0.54 : 0.44),
        isIndex ? this.mat.indexCoral : this.mat.steelBright
      );
      screw.position.set(
        Math.cos(a) * (isIndex ? 4.35 : 4.68),
        Math.sin(a) * (isIndex ? 4.35 : 4.68),
        isIndex ? 0.18 : 0.10
      );
      screw.rotation.z = a;
      this.balanceGroup.add(screw);
    }

    // Central balance staff cap & ruby jewel
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.72, 14), this.mat.steelWhite);
    staff.rotation.x = Math.PI / 2;
    staff.position.set(0, 0, 0.14);
    this.balanceGroup.add(staff);

    const shockJewel = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.80, 12), this.mat.ruby);
    shockJewel.rotation.x = Math.PI / 2;
    shockJewel.position.set(0, 0, 0.16);
    this.balanceGroup.add(shockJewel);

    this.root.add(this.balanceGroup);

    // Coaxial blued-steel Archimedean spiral hairspring (Z = +0.85 world)
    // Open inner viewing window (r >= 1.48) leaves roller table, impulse pin & fork slot unobstructed!
    this.hairspringGroup = new THREE.Group();
    this.hairspringGroup.position.set(ESC_GEOM.balCenter[0], ESC_GEOM.balCenter[1], 0.85);
    const pts = [];
    const turns = 4.5;
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = u * turns * Math.PI * 2;
      const r = 1.48 + u * 1.65;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const springGeo = new THREE.TubeGeometry(curve, steps, 0.068, 5, false);
    this.hairspringMesh = new THREE.Mesh(springGeo, this.mat.hairspring);
    this.hairspringGroup.add(this.hairspringMesh);
    this.root.add(this.hairspringGroup);
  }

  _buildImpactSparks() {
    this.sparks = [];
    const rng = mulberry32(28800);
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(geo, i < 4 ? this.mat.sparkCore : this.mat.rubyGlow);
      m.visible = false;
      m.userData = {
        vx: (rng() - 0.5) * 2.2,
        vy: (rng() - 0.3) * 2.2,
        vz: 0.4 + rng() * 0.9,
      };
      this.root.add(m);
      this.sparks.push(m);
    }
  }

  _buildAmbientDust() {
    this.dustParticles = [];
    const rng = mulberry32(42026);
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(geo, this.mat.dust);
      m.userData = {
        x: (rng() - 0.5) * 28,
        y: (rng() - 0.5) * 26,
        z: -1.8 - rng() * 8,
        phase: rng() * Math.PI * 2,
      };
      this.scene.add(m);
      this.dustParticles.push(m);
    }
  }

  _setupAnchors() {
    this.anchorReg.add('BALANCE_WHEEL', this.root, ESC_GEOM.balCenter[0] + 4.2, ESC_GEOM.balCenter[1] + 2.0, 0.75);
    this.anchorReg.add('HAIRSPRING', this.hairspringGroup, 2.25, -0.55, 0.15);
    this.anchorReg.add('ROLLER_TABLE', this.balanceGroup, 0.9, -0.7, -0.15);
    this.anchorReg.add('IMPULSE_PIN', this.impulsePinMesh, 0.0, 0.0, 0.25);
    this.anchorReg.add('GUARD_PIN', this.guardPinMesh, -0.05, 0.0, 0.2);
    this.anchorReg.add('FORK_SLOT', this.forkGroup, 0.0, ESC_GEOM.forkSlotLen, 0.22);
    this.anchorReg.add('BANKING_PIN_L', this.bankingPinL, 0.0, 0.0, 0.35);
    this.anchorReg.add('BANKING_PIN_R', this.bankingPinR, 0.0, 0.0, 0.35);
    this.anchorReg.add('ENTRY_RUBY', this.entryRuby, 0.0, 0.0, 0.28);
    this.anchorReg.add('EXIT_RUBY', this.exitRuby, 0.0, 0.0, 0.28);
    this.anchorReg.add('ESCAPE_WHEEL', this.root, ESC_GEOM.escCenter[0] + 3.2, ESC_GEOM.escCenter[1] - 2.6, 0.25);
    this.anchorReg.add('CLUB_TOOTH', this.activeToothMarker, 0.32, 0.0, 0.3);
  }

  projectAnchor(name, camera, width, height) {
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }

  applyMechState(st, timeSec) {
    this.escapeGroup.rotation.z = st.escAngle || 0;
    this.forkGroup.rotation.z = st.forkAngle || 0;
    this.balanceGroup.rotation.z = st.balAngle || 0;

    // Breathing radial motion of blued-steel hairspring tied deterministically to balAngle
    const balFrac = (st.balAngle || 0) / 4.712;
    const breath = 1.0 - balFrac * 0.075;
    this.hairspringGroup.scale.set(breath, breath, 1.0);
    this.hairspringGroup.rotation.z = (st.balAngle || 0) * 0.08;

    // Impact ruby glow + micro-spark burst at DROP lock impact
    const impact = st.impactGlow || 0;
    const sx = st.impactSide === 'EXIT' ? ESC_GEOM.palletTipLocalX : -ESC_GEOM.palletTipLocalX;
    const sy = ESC_GEOM.escCenter[1] + ESC_GEOM.escOuterR * Math.sin(Math.PI / 3);
    this.impactLight.position.set(sx, sy, 1.4);
    this.impactLight.intensity = impact * 6.5;

    for (const sp of this.sparks) {
      if (impact > 0.05) {
        const life = 1.0 - impact;
        sp.visible = true;
        sp.position.set(
          sx + sp.userData.vx * life * 0.85,
          sy + sp.userData.vy * life * 0.85,
          0.65 + sp.userData.vz * life * 0.5
        );
      } else {
        sp.visible = false;
      }
    }

    // Highlight active contact ruby slightly brighter during lock/impulse
    this.entryRuby.material = st.entryHot ? this.mat.rubyGlow : this.mat.ruby;
    this.exitRuby.material = st.exitHot ? this.mat.rubyGlow : this.mat.ruby;

    for (const d of this.dustParticles) {
      const b = d.userData;
      d.position.set(
        b.x + Math.sin(timeSec * 0.35 + b.phase) * 0.35,
        b.y + Math.cos(timeSec * 0.28 + b.phase) * 0.35,
        b.z
      );
    }
  }
}
