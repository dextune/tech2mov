import * as THREE from '../node_modules/three/build/three.module.js';

/**
 * Deterministic PRNG (reproduces identical particles across every frame and re-render)
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build semicircular cutaway cylinder geometry.
 * After rotateY(+PI/2), original +X (cos>0) becomes -Z (back wall) and -X (cos<0) becomes +Z (camera front),
 * so thetaStart = -PI*0.58 .. +PI*0.58 builds only the back wall and leaves the front (+Z) fully open.
 */
function createCutawayTube(outerR, innerR, length, thetaStart = -Math.PI * 0.58, thetaLength = Math.PI * 1.16) {
  const shape = new THREE.Shape();
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const a = thetaStart + (thetaLength * i) / segs;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = thetaStart + (thetaLength * i) / segs;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Build tapered semicircular cutaway tube (for 7.62x39mm bottleneck case body/shoulder/neck cross-section).
 * X-axis: 0 (rear rOuter0/rInner0) -> length (front rOuter1/rInner1)
 * Keeps only the -Z back wall so the camera (+Z) side stays completely open.
 */
function createCutawayTaperedTube(rOuter0, rOuter1, rInner0, rInner1, length, thetaStart = -Math.PI * 0.56, thetaLength = Math.PI * 1.12) {
  const segs = 14;
  const positions = [];
  const indices = [];

  // 4 vertex rings (ring 0: outer rear, 1: outer front, 2: inner rear, 3: inner front)
  const stride = segs + 1;
  for (let i = 0; i <= segs; i++) {
    const a = thetaStart + (thetaLength * i) / segs;
    // Apply same rotateY(+PI/2) mapping: x->-z, y->y
    const nz = -Math.cos(a);
    const ny = Math.sin(a);
    positions.push(0, ny * rOuter0, nz * rOuter0);
    positions.push(length, ny * rOuter1, nz * rOuter1);
    positions.push(0, ny * rInner0, nz * rInner0);
    positions.push(length, ny * rInner1, nz * rInner1);
  }

  for (let i = 0; i < segs; i++) {
    const b0 = i * 4;
    const b1 = (i + 1) * 4;
    // Outer wall
    indices.push(b0 + 0, b0 + 1, b1 + 1, b0 + 0, b1 + 1, b1 + 0);
    // Inner wall (reversed winding)
    indices.push(b0 + 2, b1 + 3, b0 + 3, b0 + 2, b1 + 2, b1 + 3);
    // Rear cap (x=0)
    indices.push(b0 + 0, b1 + 0, b1 + 2, b0 + 0, b1 + 2, b0 + 2);
    // Front cap (x=length)
    indices.push(b0 + 1, b0 + 3, b1 + 3, b0 + 1, b1 + 3, b1 + 1);
  }
  // Close both cutaway cross-section faces
  const last = segs * 4;
  indices.push(0, 2, 3, 0, 3, 1);
  indices.push(last + 0, last + 1, last + 3, last + 0, last + 3, last + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Reference to suppress unused-var warning
  void stride;
  return geo;
}

/**
 * Build 7.62x39mm bottleneck cartridge mesh (X-axis: 0 = case base/rim, ~3.45 = bullet tip)
 * - Includes tapered body, shoulder, neck, extractor groove/rim, and center silver primer
 */
function createCartridgeMesh(materials, includeBullet = true, cutawayCase = false) {
  const group = new THREE.Group();

  // 1. Case rim (X: 0.00..0.12, r=0.37) + extractor groove (X: 0.12..0.22, r=0.31)
  const rimGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.12, 14);
  rimGeo.rotateZ(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, materials.brassDark);
  rim.position.x = 0.06;
  group.add(rim);

  const grooveGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.10, 12);
  grooveGeo.rotateZ(-Math.PI / 2);
  const groove = new THREE.Mesh(grooveGeo, materials.brassDark);
  groove.position.x = 0.17;
  group.add(groove);

  // 2. Center silver primer (X=0.005, struck by firing pin)
  const primerGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.04, 12);
  primerGeo.rotateZ(-Math.PI / 2);
  const primer = new THREE.Mesh(primerGeo, materials.steelWhite);
  primer.position.x = 0.005;
  group.add(primer);
  group.userData.primer = primer;

  if (cutawayCase) {
    // Cutaway bottleneck case (body X:0.22..1.72, shoulder X:1.72..1.98, neck X:1.98..2.28)
    const bodyCut = new THREE.Mesh(
      createCutawayTaperedTube(0.365, 0.33, 0.285, 0.255, 1.50),
      materials.brass
    );
    bodyCut.position.x = 0.22;
    group.add(bodyCut);

    const shoulderCut = new THREE.Mesh(
      createCutawayTaperedTube(0.33, 0.285, 0.255, 0.22, 0.26),
      materials.brass
    );
    shoulderCut.position.x = 1.72;
    group.add(shoulderCut);

    const neckCut = new THREE.Mesh(
      createCutawayTaperedTube(0.285, 0.285, 0.22, 0.22, 0.30),
      materials.brass
    );
    neckCut.position.x = 1.98;
    group.add(neckCut);
  } else {
    // Solid bottleneck case (body + shoulder + neck)
    const bodyGeo = new THREE.CylinderGeometry(0.33, 0.365, 1.50, 12);
    bodyGeo.rotateZ(-Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, materials.brass);
    bodyMesh.position.x = 0.97;
    group.add(bodyMesh);

    const shoulderGeo = new THREE.CylinderGeometry(0.285, 0.33, 0.26, 12);
    shoulderGeo.rotateZ(-Math.PI / 2);
    const shoulderMesh = new THREE.Mesh(shoulderGeo, materials.brass);
    shoulderMesh.position.x = 1.85;
    group.add(shoulderMesh);

    const neckGeo = new THREE.CylinderGeometry(0.285, 0.285, 0.30, 12);
    neckGeo.rotateZ(-Math.PI / 2);
    const neckMesh = new THREE.Mesh(neckGeo, materials.brass);
    neckMesh.position.x = 2.13;
    group.add(neckMesh);
  }

  if (includeBullet) {
    const bGroup = new THREE.Group();
    const bBody = new THREE.CylinderGeometry(0.26, 0.275, 0.64, 12);
    bBody.rotateZ(-Math.PI / 2);
    const bBodyMesh = new THREE.Mesh(bBody, materials.copper);
    bBodyMesh.position.x = 2.58;
    bGroup.add(bBodyMesh);

    const bTip = new THREE.ConeGeometry(0.26, 0.64, 12);
    bTip.rotateZ(-Math.PI / 2);
    const bTipMesh = new THREE.Mesh(bTip, materials.copper);
    bTipMesh.position.x = 3.22;
    bGroup.add(bTipMesh);

    group.add(bGroup);
    group.userData.bullet = bGroup;
  }

  return group;
}

/**
 * Build helical coil spring mesh (X-axis 0..length; compressed in real time via X scale)
 */
function createCoilSpring(length, radius, turns, tubeRadius, material) {
  const pts = [];
  const steps = turns * 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(t * length, Math.cos(angle) * radius, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, steps, tubeRadius, 6, false);
  return new THREE.Mesh(geo, material);
}

/**
 * Build Z-axis coaxial torsion spring mesh (for hammer spring)
 */
function createTorsionSpring(radius, width, turns, tubeRadius, material) {
  const pts = [];
  const steps = turns * 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, (t - 0.5) * width));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, steps, tubeRadius, 6, false);
  return new THREE.Mesh(geo, material);
}

/**
 * Complete builder for AK-47 style 3D cutaway automatic rifle + environment + particles
 */
export class AutomaticRifleScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);

    // Lighting setup (preserves depth & bright steel/brass tones)
    const amb = new THREE.AmbientLight(0x9fb2d4, 1.15);
    this.scene.add(amb);

    const keyLight = new THREE.DirectionalLight(0xfff6eb, 1.75);
    keyLight.position.set(10, 20, 28);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7cb4ff, 0.72);
    fillLight.position.set(-18, -5, 18);
    this.scene.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xb0d4ff, 0.5);
    backLight.position.set(0, 14, -20);
    this.scene.add(backLight);

    // Dynamic point light for powder ignition / gas venting
    this.flashLight = new THREE.PointLight(0xffaa33, 0, 18, 1.5);
    this.flashLight.position.set(5.0, 0.15, 1.5);
    this.scene.add(this.flashLight);

    // Shared material palette
    this.mat = {
      steelDark: new THREE.MeshLambertMaterial({ color: 0x4d5768 }),
      steelMid: new THREE.MeshLambertMaterial({ color: 0x768296 }),
      steelLight: new THREE.MeshLambertMaterial({ color: 0xb2becf }),
      steelBright: new THREE.MeshLambertMaterial({ color: 0xd4dde8 }),
      steelWhite: new THREE.MeshLambertMaterial({ color: 0xeef4fa }),
      standDark: new THREE.MeshLambertMaterial({ color: 0x2e3644 }),
      wood: new THREE.MeshLambertMaterial({ color: 0x995522 }),
      woodDark: new THREE.MeshLambertMaterial({ color: 0x764018 }),
      brass: new THREE.MeshLambertMaterial({ color: 0xeab028 }),
      brassDark: new THREE.MeshLambertMaterial({ color: 0xc28a18 }),
      copper: new THREE.MeshLambertMaterial({ color: 0xec864b }),
      copperBright: new THREE.MeshLambertMaterial({ color: 0xffb37a }),
      cyanTeeth: new THREE.MeshLambertMaterial({ color: 0x35e4f5, emissive: 0x0c4250 }),
      cyanClaw: new THREE.MeshLambertMaterial({ color: 0x56ecff, emissive: 0x0e3a46 }),
      springBlue: new THREE.MeshLambertMaterial({ color: 0x4ca4ff, emissive: 0x102a52 }),
      hammerRed: new THREE.MeshLambertMaterial({ color: 0xe05238, emissive: 0x220804 }),
      searBeige: new THREE.MeshLambertMaterial({ color: 0xeadca4 }),
      triggerSilver: new THREE.MeshLambertMaterial({ color: 0xc6e2f5 }),
      disconnectorSlate: new THREE.MeshLambertMaterial({ color: 0x9eb8d8 }),
      powderGlow: new THREE.MeshBasicMaterial({ color: 0xffd86b }),
      fireCore: new THREE.MeshBasicMaterial({ color: 0xfff8cc }),
      fireMid: new THREE.MeshBasicMaterial({ color: 0xffb338 }),
      fireOuter: new THREE.MeshBasicMaterial({ color: 0xff621c }),
      smoke: new THREE.MeshLambertMaterial({ color: 0x96a2b4 }),
      dust: new THREE.MeshBasicMaterial({ color: 0x7a8698 }),
    };

    this.rifleRoot = new THREE.Group();
    this.scene.add(this.rifleRoot);

    this._buildEnvironment();
    this._buildStaticRifleBody();
    this._buildMagazine();
    this._buildMovingInternals();
    this._buildDynamicBulletsAndCases();
    this._buildParticleSystems();

    // 3D callout anchor points
    this.anchors = {};
    this._setupAnchors();
  }

  _buildEnvironment() {
    const floorY = -12.0;
    const floorGeo = new THREE.PlaneGeometry(140, 140);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x0c1018 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(4, floorY, 0);
    this.scene.add(floor);

    const grid = new THREE.GridHelper(140, 38, 0x3b4d6b, 0x26334a);
    grid.position.set(4, floorY + 0.03, 0);
    this.scene.add(grid);

    // Front and rear display stands (2)
    const makeStand = (x, topY) => {
      const g = new THREE.Group();
      const h = topY - floorY;
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.95, h, 0.95), this.mat.standDark);
      pole.position.set(x, floorY + h / 2, -0.35);
      g.add(pole);

      const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 3.6), this.mat.standDark);
      base.position.set(x, floorY + 0.18, -0.35);
      g.add(base);

      const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 1.8), this.mat.steelDark);
      cradle.position.set(x, topY, -0.2);
      g.add(cradle);
      return g;
    };

    this.scene.add(makeStand(-10.2, -2.1));
    this.scene.add(makeStand(9.2, -0.9));

    // 45 ambient floating pixel dust cubes
    this.dustParticles = [];
    const rng = mulberry32(88811);
    const dustGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < 45; i++) {
      const m = new THREE.Mesh(dustGeo, this.mat.dust);
      const base = {
        x: (rng() - 0.35) * 44,
        y: (rng() - 0.45) * 26,
        z: (rng() - 0.6) * 18 - 2,
        vx: (rng() - 0.5) * 0.35,
        vy: (rng() - 0.4) * 0.3,
        phase: rng() * Math.PI * 2,
      };
      m.position.set(base.x, base.y, base.z);
      m.userData = base;
      this.scene.add(m);
      this.dustParticles.push(m);
    }
  }

  _buildStaticRifleBody() {
    const r = this.rifleRoot;

    // 1. Wooden buttstock (X -15.20 .. -6.80, buttplate X = -15.30)
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-6.80, 1.35);
    stockShape.lineTo(-15.20, 0.55);
    stockShape.lineTo(-15.20, -2.55);
    stockShape.lineTo(-6.80, -1.25);
    stockShape.closePath();
    const stockGeo = new THREE.ExtrudeGeometry(stockShape, { depth: 1.5, bevelEnabled: false });
    stockGeo.translate(0, 0, -0.75);
    const stock = new THREE.Mesh(stockGeo, this.mat.wood);
    r.add(stock);

    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.15, 1.56), this.mat.steelDark);
    buttPlate.position.set(-15.30, -1.0, 0);
    r.add(buttPlate);

    // 2. Receiver housing (X -6.80 .. +4.40, front +Z cutaway open)
    const recBack = new THREE.Mesh(new THREE.BoxGeometry(11.20, 3.60, 0.32), this.mat.steelDark);
    recBack.position.set(-1.20, 0.30, -0.95);
    r.add(recBack);

    const recTop = new THREE.Mesh(new THREE.BoxGeometry(11.20, 0.34, 1.75), this.mat.steelMid);
    recTop.position.set(-1.20, 2.02, -0.20);
    r.add(recTop);

    // Bottom floor (magwell X: -0.15 .. +3.75 kept open)
    const recBotRear = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.32, 1.75), this.mat.steelDark);
    recBotRear.position.set(-3.475, -1.50, -0.20);
    r.add(recBotRear);

    const recBotFront = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 1.75), this.mat.steelDark);
    recBotFront.position.set(4.075, -1.50, -0.20);
    r.add(recBotFront);

    // Rear trunnion block (inner face X = -6.20, outer -6.80)
    const rearTrunnion = new THREE.Mesh(new THREE.BoxGeometry(0.60, 3.40, 1.65), this.mat.steelMid);
    rearTrunnion.position.set(-6.50, 0.30, -0.20);
    r.add(rearTrunnion);

    // Selector lever — thin profile on back wall to avoid blocking cutaway view
    const selectorPivot = new THREE.Group();
    selectorPivot.position.set(-4.35, 0.38, -0.76);
    const selDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.08, 12).rotateX(Math.PI / 2), this.mat.steelLight);
    selectorPivot.add(selDisc);
    const selArm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 0.07), this.mat.steelMid);
    selArm.position.set(1.65, -0.12, 0.0);
    selArm.rotation.z = -0.08;
    selectorPivot.add(selArm);
    r.add(selectorPivot);

    // Left guide rail (Z = -0.68) & fixed ejector lug (X = +0.25, Y = 0.15, Z = -0.28)
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(9.65, 0.18, 0.24), this.mat.steelMid);
    leftRail.position.set(-1.35, 0.15, -0.68);
    r.add(leftRail);

    const ejectorBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.34), this.mat.steelBright);
    ejectorBody.position.set(0.25, 0.15, -0.45);
    r.add(ejectorBody);

    const ejectorTip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.14), this.mat.steelWhite);
    ejectorTip.position.set(0.25, 0.15, -0.28);
    r.add(ejectorTip);

    // Front trunnion locking collar & raceway (X = 3.30 .. 3.95)
    const racewayCollar = new THREE.Mesh(
      createCutawayTube(1.38, 0.80, 0.65, -Math.PI * 0.62, Math.PI * 1.24),
      this.mat.steelLight
    );
    racewayCollar.position.set(3.30, 0.15, 0);
    r.add(racewayCollar);

    // Locking abutments (physically block cyan TEETH at X=3.73 from behind X=3.30..3.52 when boltTwistRad=0)
    const abutTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.56), this.mat.steelMid);
    abutTop.position.set(3.41, 0.78, -0.02);
    r.add(abutTop);

    const abutBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.56), this.mat.steelMid);
    abutBot.position.set(3.41, -0.48, -0.02);
    r.add(abutBot);

    // Front trunnion upper/lower blocks (support around chamber)
    const trunBlockTop = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.88, 1.80), this.mat.steelMid);
    trunBlockTop.position.set(4.55, 1.45, -0.20);
    r.add(trunBlockTop);
    const trunBlockBot = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.78, 1.80), this.mat.steelDark);
    trunBlockBot.position.set(4.65, -1.08, -0.20);
    r.add(trunBlockBot);

    // Feed ramp (X = 3.55 .. 4.12, Y = -0.55 .. -0.22)
    const rampShape = new THREE.Shape();
    rampShape.moveTo(3.55, -0.55);
    rampShape.lineTo(4.12, -0.55);
    rampShape.lineTo(4.12, -0.22);
    rampShape.closePath();
    const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: 0.78, bevelEnabled: false });
    rampGeo.translate(0, 0, -0.46);
    const feedRamp = new THREE.Mesh(rampGeo, this.mat.steelLight);
    r.add(feedRamp);

    // 3. Pistol grip, trigger guard, magazine catch
    const grip = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3.9, 1.15), this.mat.woodDark);
    grip.position.set(-4.65, -3.35, -0.1);
    grip.rotation.z = -0.28;
    r.add(grip);

    const tgBot = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 0.6), this.mat.steelDark);
    tgBot.position.set(-2.35, -3.25, -0.1);
    r.add(tgBot);
    const tgFront = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.72, 0.6), this.mat.steelDark);
    tgFront.position.set(-0.98, -2.42, -0.1);
    r.add(tgFront);

    // Magazine catch (pivot X = -0.25, Y = -1.75, animated via st.magCatchPress 0..1)
    this.magCatchPivot = new THREE.Group();
    this.magCatchPivot.position.set(-0.25, -1.75, -0.05);
    const mcLever = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, 0.52), this.mat.steelLight);
    mcLever.position.set(-0.18, -0.48, 0.0);
    mcLever.rotation.z = -0.18;
    this.magCatchPivot.add(mcLever);
    const mcLatch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.52), this.mat.steelBright);
    mcLatch.position.set(0.12, 0.14, 0.0);
    this.magCatchPivot.add(mcLatch);
    r.add(this.magCatchPivot);

    // 4. Barrel (X 4.10 .. 22.80, Y = 0.15) — front (+Z) cutaway half-tube
    const barrelOuter = new THREE.Mesh(
      createCutawayTube(0.68, 0.40, 18.70, -Math.PI * 0.58, Math.PI * 1.16),
      this.mat.steelMid
    );
    barrelOuter.position.set(4.10, 0.15, 0);
    r.add(barrelOuter);

    // Barrel inner bore/rifling liner
    const barrelInner = new THREE.Mesh(
      createCutawayTube(0.41, 0.37, 18.60, -Math.PI * 0.56, Math.PI * 1.12),
      this.mat.standDark
    );
    barrelInner.position.set(4.15, 0.15, 0);
    r.add(barrelInner);

    // 4 helical rifling lands along inner barrel wall (twisting along visible -Z back wall)
    const riflingLen = 17.8;
    const riflingStart = 4.6;
    const riflingR = 0.365;
    for (let strand = 0; strand < 4; strand++) {
      const pts = [];
      const phase0 = strand * (Math.PI / 2);
      const segs = 36;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = riflingStart + u * riflingLen;
        const ang = phase0 + u * Math.PI * 4.5;
        // Map sin/cos onto visible -Z back wall arc only
        const nz = -Math.abs(Math.cos(ang)) * riflingR;
        const ny = Math.sin(ang) * riflingR;
        pts.push(new THREE.Vector3(x, 0.15 + ny, nz));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const rGeo = new THREE.TubeGeometry(curve, 32, 0.022, 4, false);
      const rMesh = new THREE.Mesh(rGeo, this.mat.steelMid);
      r.add(rMesh);
    }

    // Slant muzzle brake (X = 22.80 .. 23.70)
    const muzzleGeo = createCutawayTube(0.58, 0.39, 0.90, -Math.PI * 0.58, Math.PI * 1.16);
    const muzzlePos = muzzleGeo.attributes.position;
    for (let i = 0; i < muzzlePos.count; i++) {
      const px = muzzlePos.getX(i);
      const py = muzzlePos.getY(i);
      // Slant-cut top front tip upward (AKM style)
      if (px > 0.45 && py > 0) {
        muzzlePos.setX(i, px - py * 0.45);
      }
    }
    muzzleGeo.computeVertexNormals();
    const muzzleBrake = new THREE.Mesh(muzzleGeo, this.mat.steelDark);
    muzzleBrake.position.set(22.80, 0.15, 0);
    r.add(muzzleBrake);

    // 5. Rear sight block (X = 4.6 .. 6.0, Y = 2.05 .. 2.65)
    const rsbBase = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.60, 1.35), this.mat.steelDark);
    rsbBase.position.set(5.30, 2.35, -0.25);
    r.add(rsbBase);
    const rsbLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.72), this.mat.steelLight);
    rsbLeaf.position.set(5.35, 2.72, -0.25);
    rsbLeaf.rotation.z = -0.08;
    r.add(rsbLeaf);

    // 6. Wooden handguard (lower + upper cutaway wrapping gas tube around Y ≈ 2.22)
    const hgBot = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.72, 1.45), this.mat.wood);
    hgBot.position.set(9.7, -0.82, -0.22);
    r.add(hgBot);

    const hgTopArc = new THREE.Mesh(
      createCutawayTube(0.76, 0.58, 8.2, -Math.PI * 0.30, Math.PI * 0.88),
      this.mat.wood
    );
    hgTopArc.position.set(5.8, 1.78, 0);
    r.add(hgTopArc);

    const hgTopCap = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 0.82), this.mat.woodDark);
    hgTopCap.position.set(9.9, 2.48, -0.35);
    r.add(hgTopCap);

    // 7. Upper gas tube (X: 4.50 .. 15.80, Y = 1.78) — front (+Z) cutaway
    const gasTube = new THREE.Mesh(
      createCutawayTube(0.56, 0.38, 11.30, -Math.PI * 0.58, Math.PI * 1.16),
      this.mat.steelDark
    );
    gasTube.position.set(4.50, 1.78, 0);
    r.add(gasTube);

    // 8. Gas block & vertical gas port (X = 15.2..17.3, barrel Y=0.15 front +Z kept fully open!)
    const gbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.83, 1.05), this.mat.steelMid);
    gbLeft.position.set(15.54, 1.635, -0.32); // Y: 0.72 .. 2.55
    r.add(gbLeft);

    const gbRight = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.83, 1.05), this.mat.steelMid);
    gbRight.position.set(16.96, 1.635, -0.32); // Y: 0.72 .. 2.55
    r.add(gbRight);

    const gbBack = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.83, 0.42), this.mat.steelMid);
    gbBack.position.set(16.25, 1.635, -0.78); // Y: 0.72 .. 2.55 (closes rear side behind barrel only)
    r.add(gbBack);

    const gbCap = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.36, 1.25), this.mat.steelLight);
    gbCap.position.set(16.25, 2.55, -0.25);
    r.add(gbCap);

    // 9. Front sight block + protective ears (X = 21.4, barrel Y=0.15 front kept open)
    const fsBase = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.92, 1.05), this.mat.steelDark);
    fsBase.position.set(21.4, 1.18, -0.22); // Y: 0.72 .. 1.64
    r.add(fsBase);

    const fsRearClamp = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.70, 0.32), this.mat.steelDark);
    fsRearClamp.position.set(21.4, 0.35, -0.78);
    r.add(fsRearClamp);

    const fsPost = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.05, 0.20), this.mat.steelWhite);
    fsPost.position.set(21.4, 2.15, -0.18);
    r.add(fsPost);

    const fsEarBack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.16), this.mat.steelMid);
    fsEarBack.position.set(21.4, 2.22, -0.58);
    r.add(fsEarBack);
    const fsEarFront = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.02, 0.14), this.mat.steelLight);
    fsEarFront.position.set(21.4, 2.10, 0.22);
    r.add(fsEarFront);
  }

  /**
   * Magazine curve trajectory helper (slotIdx: 0 = top feed lip, 29 = bottom)
   */
  _getMagCurvePose(slotIdx) {
    const t = slotIdx / (this.magTotalSlots - 1);
    const angle = t * 0.30;
    const y = -1.10 - slotIdx * 0.335;
    const x = -0.02 + Math.pow(t, 1.65) * 2.20;
    return { x, y, angle };
  }

  _buildMagazine() {
    // 30-round curved magazine group (removed/inserted as one unit on reload)
    this.magGroup = new THREE.Group();
    this.rifleRoot.add(this.magGroup);

    this.magRounds = [];
    this.magTotalSlots = 30; // 1:1 parity with counter 0..30

    for (let i = 0; i < this.magTotalSlots; i++) {
      const { x, y, angle } = this._getMagCurvePose(i);

      // Magazine outer wall segment (back + left/right walls, front +Z cutaway open)
      const segGroup = new THREE.Group();
      segGroup.position.set(x, y, 0);
      segGroup.rotation.z = angle;

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.38, 0.22), this.mat.steelDark);
      backWall.position.set(1.75, 0, -0.74);
      segGroup.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 1.38), this.mat.standDark);
      leftWall.position.set(-0.20, 0, -0.12);
      segGroup.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 1.38), this.mat.standDark);
      rightWall.position.set(3.72, 0, -0.12);
      segGroup.add(rightWall);

      this.magGroup.add(segGroup);

      // Double-stack zigzag Z offset for 3D depth
      const zStagger = i % 2 === 0 ? 0.14 : -0.14;
      const round = createCartridgeMesh(this.mat, true, false);
      round.position.set(x + 0.04, y, zStagger);
      round.rotation.z = angle + 0.03;
      this.magGroup.add(round);
      this.magRounds.push({
        mesh: round,
        baseX: x + 0.04,
        baseY: y,
        baseZ: zStagger,
        baseRotZ: angle + 0.03,
      });
    }

    // Magazine floor plate
    const botPose = this._getMagCurvePose(this.magTotalSlots - 1);
    this.magFloorPlatePos = { x: botPose.x + 1.85, y: botPose.y - 0.52, angle: botPose.angle };
    const floorPlate = new THREE.Mesh(new THREE.BoxGeometry(4.30, 0.32, 1.50), this.mat.steelMid);
    floorPlate.position.set(this.magFloorPlatePos.x, this.magFloorPlatePos.y, -0.1);
    floorPlate.rotation.z = this.magFloorPlatePos.angle;
    this.magGroup.add(floorPlate);

    // Dynamic metal follower
    this.magFollower = new THREE.Group();
    const folBody = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.24, 0.88), this.mat.steelBright);
    folBody.position.set(1.65, 0.0, 0.0);
    this.magFollower.add(folBody);
    const folLip = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.18, 0.42), this.mat.steelWhite);
    folLip.position.set(1.25, 0.15, 0.12);
    this.magFollower.add(folLip);
    this.magGroup.add(this.magFollower);

    // Dynamic blue zigzag magazine spring (connects follower bottom to floor plate top in real time)
    this.magSpringSegments = 10;
    this.magSpringBars = [];
    for (let i = 0; i < this.magSpringSegments; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.10, 0.12), this.mat.springBlue);
      this.magGroup.add(bar);
      this.magSpringBars.push(bar);
    }
    this._updateMagFollowerAndSpring(this.magTotalSlots, 0);
  }

  /**
   * Update follower position and zigzag spring based on remaining rounds
   */
  _updateMagFollowerAndSpring(visibleSlots, shiftUp) {
    const clampedSlots = Math.max(0, Math.min(this.magTotalSlots, visibleSlots));
    const folIdx = Math.max(0, Math.min(this.magTotalSlots - 0.5, clampedSlots - 0.2));
    const fp = this._getMagCurvePose(Math.min(this.magTotalSlots - 1, folIdx));
    const extraOffsetY = clampedSlots === 0 ? 0.12 : -0.22;
    const fx = fp.x + 0.08;
    const fy = fp.y + extraOffsetY + shiftUp * 0.32;

    this.magFollower.position.set(fx, fy, 0.0);
    this.magFollower.rotation.z = fp.angle;

    // Spring start (below follower center) to end (above floor plate center)
    const startX = fx + 1.68;
    const startY = fy - 0.14;
    const endX = this.magFloorPlatePos.x - 0.10;
    const endY = this.magFloorPlatePos.y + 0.20;
    const dx = endX - startX;
    const dy = endY - startY;
    const halfWidth = 0.85;

    for (let i = 0; i < this.magSpringSegments; i++) {
      const t0 = i / this.magSpringSegments;
      const t1 = (i + 1) / this.magSpringSegments;
      const x0 = startX + dx * t0 + (i % 2 === 0 ? -halfWidth : halfWidth);
      const y0 = startY + dy * t0;
      const x1 = startX + dx * t1 + (i % 2 === 0 ? halfWidth : -halfWidth);
      const y1 = startY + dy * t1;
      const len = Math.max(0.05, Math.hypot(x1 - x0, y1 - y0));
      const bar = this.magSpringBars[i];
      bar.visible = dy < -0.15;
      if (bar.visible) {
        bar.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, -0.05);
        bar.scale.set(len, 1, 1);
        bar.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      }
    }
  }

  _buildMovingInternals() {
    const r = this.rifleRoot;

    // 1. Bolt carrier + gas piston rod (boltCarrierX: 0.0 locked .. -4.20 fully retracted)
    this.boltCarrierGroup = new THREE.Group();
    r.add(this.boltCarrierGroup);

    // bcTop: X_local in [-1.60, +3.20] (length 4.80; at full retraction X_world -5.80..-1.00, rear clearance 0.40)
    const bcTop = new THREE.Mesh(new THREE.BoxGeometry(4.80, 1.02, 1.12), this.mat.steelLight);
    bcTop.position.set(0.80, 1.20, 0.02);
    this.boltCarrierGroup.add(bcTop);

    // Auto-sear trip lug (X_local=-1.45, Y=0.58, Z=0.10)
    const tripLug = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.24), this.mat.steelBright);
    tripLug.position.set(-1.45, 0.58, 0.10);
    this.boltCarrierGroup.add(tripLug);

    // Bolt carrier front cam track housing (bcFront) — diagonal cam track through-slot!
    const camShape = new THREE.Shape();
    camShape.moveTo(1.50, -0.22);
    camShape.lineTo(3.15, -0.22);
    camShape.lineTo(3.15, 0.96);
    camShape.lineTo(1.50, 0.96);
    camShape.closePath();

    // Diagonal cam track slot hole (X_local +1.7..+2.9, Y +0.05..+0.68)
    const slotHole = new THREE.Path();
    slotHole.moveTo(1.70, 0.05);
    slotHole.lineTo(2.02, 0.05);
    slotHole.lineTo(2.90, 0.52);
    slotHole.lineTo(2.90, 0.68);
    slotHole.lineTo(2.58, 0.68);
    slotHole.lineTo(1.70, 0.21);
    slotHole.closePath();
    camShape.holes.push(slotHole);

    const bcFrontGeo = new THREE.ExtrudeGeometry(camShape, { depth: 0.24, bevelEnabled: false });
    const bcFront = new THREE.Mesh(bcFrontGeo, this.mat.steelMid);
    bcFront.position.set(0, 0, 0.38); // Expose cam track near front face Z = +0.52!
    this.boltCarrierGroup.add(bcFront);

    const bcFrontBack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.18, 0.28), this.mat.steelDark);
    bcFrontBack.position.set(2.32, 0.37, -0.34);
    this.boltCarrierGroup.add(bcFrontBack);

    // Charging handle round knob (placed rearward so it doesn't overlap cam track)
    const knobGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.38, 16);
    knobGeo.rotateX(Math.PI / 2);
    const knob = new THREE.Mesh(knobGeo, this.mat.steelMid);
    knob.position.set(-0.35, 1.20, 0.68);
    this.boltCarrierGroup.add(knob);

    // Gas piston rod (X_local: 3.20 .. 15.50, Y = 1.78)
    const pistonRodGeo = new THREE.CylinderGeometry(0.24, 0.24, 12.30, 12);
    pistonRodGeo.rotateZ(-Math.PI / 2);
    const pistonRod = new THREE.Mesh(pistonRodGeo, this.mat.steelBright);
    pistonRod.position.set(9.35, 1.78, 0.0);
    this.boltCarrierGroup.add(pistonRod);

    // Gas piston head (X_local = 15.65, Y = 1.78)
    const pistonHeadGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.78, 14);
    pistonHeadGeo.rotateZ(-Math.PI / 2);
    const pistonHead = new THREE.Mesh(pistonHeadGeo, this.mat.steelWhite);
    pistonHead.position.set(15.65, 1.78, 0.0);
    this.boltCarrierGroup.add(pistonHead);

    // 2. Rotating bolt (boltHeadGroup: base (3.55, 0.15, 0.0), range 0.0..-4.15)
    this.boltHeadGroup = new THREE.Group();
    this.boltHeadGroup.position.set(3.55, 0.15, 0.0);
    r.add(this.boltHeadGroup);

    // Bolt cylindrical body (X_local: -1.65 .. +0.55 -> world X 1.90..4.10, r=0.48)
    const bhBodyGeo = new THREE.CylinderGeometry(0.48, 0.48, 2.20, 16);
    bhBodyGeo.rotateZ(-Math.PI / 2);
    const bhBody = new THREE.Mesh(bhBodyGeo, this.mat.steelWhite);
    bhBody.position.set(-0.55, 0, 0);
    this.boltHeadGroup.add(bhBody);

    // Locking lugs TEETH (X_local = +0.18, world X = 3.73, symmetric Y = ±0.58, outer r = 0.75)
    const lugGeo = new THREE.BoxGeometry(0.42, 0.34, 0.38);
    const lugTop = new THREE.Mesh(lugGeo, this.mat.cyanTeeth);
    lugTop.position.set(0.18, 0.58, 0.0);
    this.boltHeadGroup.add(lugTop);

    const lugBot = new THREE.Mesh(lugGeo, this.mat.cyanTeeth);
    lugBot.position.set(0.18, -0.58, 0.0);
    this.boltHeadGroup.add(lugBot);

    // Cyan cam lug pin (X_local=-0.65, Y=+0.52, Z=+0.18 -> engages cam track)
    const camPinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.46, 12);
    camPinGeo.rotateX(Math.PI / 2);
    const camPin = new THREE.Mesh(camPinGeo, this.mat.cyanTeeth);
    camPin.position.set(-0.65, 0.52, 0.34);
    this.boltHeadGroup.add(camPin);

    // Extractor CLAW (L-hook, X_local = +0.52..+0.68, R = 0.38: Y=0.0, Z=+0.38)
    const clawShank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), this.mat.cyanClaw);
    clawShank.position.set(0.44, 0.0, 0.43);
    this.boltHeadGroup.add(clawShank);
    const clawHook = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.16), this.mat.cyanClaw);
    clawHook.position.set(0.60, 0.0, 0.38);
    this.boltHeadGroup.add(clawHook);

    // 3. Firing pin (centered at Z = 0.00, length 2.45, world X 1.62..4.07)
    this.firingPinBaseX = 2.845;
    this.firingPin = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.45, 10), this.mat.steelWhite);
    this.firingPin.rotation.z = -Math.PI / 2;
    this.firingPin.position.set(this.firingPinBaseX, 0.15, 0.00);
    r.add(this.firingPin);

    // 4. Recoil spring + guide rod (fixed at X = -6.15, rest length L0 = 5.40)
    this.recoilSpringBaseLen = 5.40;
    this.recoilSpringAnchor = new THREE.Group();
    this.recoilSpringAnchor.position.set(-6.15, 1.20, 0.0);
    r.add(this.recoilSpringAnchor);

    this.recoilSpringMesh = createCoilSpring(this.recoilSpringBaseLen, 0.32, 16, 0.075, this.mat.springBlue);
    this.recoilSpringAnchor.add(this.recoilSpringMesh);

    const guideRodGeo = new THREE.CylinderGeometry(0.09, 0.09, this.recoilSpringBaseLen, 10);
    guideRodGeo.rotateZ(-Math.PI / 2);
    const guideRod = new THREE.Mesh(guideRodGeo, this.mat.steelMid);
    guideRod.position.x = this.recoilSpringBaseLen * 0.5;
    this.recoilSpringAnchor.add(guideRod);

    // 5. Fire control group — Hammer + coaxial torsion spring
    // Pivot (0.35, -0.82, 0.05), arm +Y length 1.55, strike face +X
    // Cocked (+1.18 rad): tilted back (-X, -1.08, -0.23), caught by auto-sear
    // Fired (-0.68 rad): swings CW to strike firing pin rear (X≈1.62, Y≈0.15..0.38)!
    this.hammerPivot = new THREE.Group();
    this.hammerPivot.position.set(0.35, -0.82, 0.05);
    r.add(this.hammerPivot);

    this.hammerMat = this.mat.hammerRed.clone();
    const hammerArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.46), this.hammerMat);
    hammerArm.position.set(0.0, 0.775, 0.0);
    this.hammerPivot.add(hammerArm);

    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.48), this.hammerMat);
    hammerHead.position.set(0.14, 1.50, 0.0);
    this.hammerPivot.add(hammerHead);

    const hPinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.64, 14);
    hPinGeo.rotateX(Math.PI / 2);
    this.hammerPivot.add(new THREE.Mesh(hPinGeo, this.mat.steelWhite));

    // Hammer coaxial torsion spring + lower leg
    this.hammerSpring = createTorsionSpring(0.34, 0.56, 4, 0.06, this.mat.springBlue);
    this.hammerSpring.position.set(0.35, -0.82, 0.05);
    r.add(this.hammerSpring);

    const hSpringLegLow = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.08), this.mat.springBlue);
    hSpringLegLow.position.set(-0.55, -1.16, 0.22);
    hSpringLegLow.rotation.z = 0.08;
    r.add(hSpringLegLow);

    // 6. Trigger + Disconnector
    this.triggerPivot = new THREE.Group();
    this.triggerPivot.position.set(-1.65, -1.25, 0.05);
    r.add(this.triggerPivot);

    const trigBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.65, 0.30), this.mat.triggerSilver);
    trigBlade.position.set(-0.32, -0.82, 0.0);
    trigBlade.rotation.z = -0.25;
    this.triggerPivot.add(trigBlade);

    // Upper sear hook (extends toward hammer along +X)
    const trigHook = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 0.30), this.mat.triggerSilver);
    trigHook.position.set(0.62, 0.14, 0.0);
    this.triggerPivot.add(trigHook);

    // Disconnector lever
    const disconnector = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.20), this.mat.disconnectorSlate);
    disconnector.position.set(0.50, 0.42, -0.06);
    disconnector.rotation.z = 0.18;
    this.triggerPivot.add(disconnector);

    const trigPinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.46, 12);
    trigPinGeo.rotateX(Math.PI / 2);
    this.triggerPivot.add(new THREE.Mesh(trigPinGeo, this.mat.steelWhite));

    // 7. Auto-sear / CATCH (pivot (-1.35, +0.18, 0.12))
    this.autoSearPivot = new THREE.Group();
    this.autoSearPivot.position.set(-1.35, 0.18, 0.12);
    r.add(this.autoSearPivot);

    const searUpper = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.56, 0.22), this.mat.searBeige);
    searUpper.position.set(0.0, 0.28, 0.0); // Upper trip lever Y_local = +0.42 (world Y=+0.60)
    this.autoSearPivot.add(searUpper);

    const searLower = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.48, 0.22), this.mat.searBeige);
    searLower.position.set(0.08, -0.24, 0.0); // Lower catch Y_local = -0.35 (world Y=-0.17)
    searLower.rotation.z = 0.22;
    this.autoSearPivot.add(searLower);

    const searPinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.34, 12);
    searPinGeo.rotateX(Math.PI / 2);
    this.autoSearPivot.add(new THREE.Mesh(searPinGeo, this.mat.cyanClaw));
  }

  _buildDynamicBulletsAndCases() {
    const r = this.rifleRoot;

    // Cutaway case in chamber (base X = 4.12, flush against bolt face X = 4.10)
    this.chamberCase = createCartridgeMesh(this.mat, false, true);
    this.chamberCase.position.set(4.12, 0.15, 0.0);
    r.add(this.chamberCase);

    // Gunpowder charge inside chamber case (kept clear of primer zone X=4.12..4.18)
    this.powderMesh = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.40, 0.30), this.mat.powderGlow.clone());
    this.powderMesh.position.set(5.04, 0.15, 0.06);
    r.add(this.powderMesh);

    // Copper bullet flying down the barrel (bright copper stripe for visible spin)
    this.flyingBullet = new THREE.Group();
    const fbBody = new THREE.CylinderGeometry(0.28, 0.295, 0.78, 14);
    fbBody.rotateZ(-Math.PI / 2);
    this.flyingBullet.add(new THREE.Mesh(fbBody, this.mat.copper));
    const fbTip = new THREE.ConeGeometry(0.28, 0.80, 14);
    fbTip.rotateZ(-Math.PI / 2);
    const fbTipMesh = new THREE.Mesh(fbTip, this.mat.copper);
    fbTipMesh.position.x = 0.79;
    this.flyingBullet.add(fbTipMesh);
    const fbStripe = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), this.mat.copperBright);
    fbStripe.position.set(0.0, 0.28, 0.0);
    this.flyingBullet.add(fbStripe);
    this.flyingBullet.position.set(6.8, 0.15, 0.03);
    r.add(this.flyingBullet);

    // New round currently feeding up the ramp
    this.feedingRound = createCartridgeMesh(this.mat, true, false);
    this.feedingRound.visible = false;
    r.add(this.feedingRound);

    // Pool of ejected spent brass cases (up to 10)
    this.ejectedCases = [];
    for (let i = 0; i < 10; i++) {
      const c = createCartridgeMesh(this.mat, false, false);
      c.visible = false;
      r.add(c);
      this.ejectedCases.push(c);
    }
  }

  _buildParticleSystems() {
    this.fireParticles = [];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 140; i++) {
      const mat = (i % 3 === 0 ? this.mat.fireCore : i % 3 === 1 ? this.mat.fireMid : this.mat.fireOuter).clone();
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.visible = false;
      this.rifleRoot.add(mesh);
      this.fireParticles.push(mesh);
    }
  }

  _setupAnchors() {
    const addAnchor = (name, parent, x, y, z) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      parent.add(o);
      this.anchors[name] = o;
    };

    // Existing 14 anchors (realigned to Option A coordinates)
    addAnchor('HAMMER', this.hammerPivot, 0.12, 1.52, 0.26);
    addAnchor('SPRING_HAMMER', this.rifleRoot, 0.35, -0.82, 0.36);
    addAnchor('FIRING_PIN', this.firingPin, 0.0, 0.90, 0.18);
    addAnchor('POWDER', this.powderMesh, -0.10, 0.0, 0.25);
    addAnchor('BULLET', this.flyingBullet, 0.10, 0.32, 0.25);
    addAnchor('GAS_PORT', this.rifleRoot, 16.25, 1.12, 0.25);
    addAnchor('PISTON', this.boltCarrierGroup, 15.65, 2.02, 0.25);
    addAnchor('BOLT_CARRIER', this.boltCarrierGroup, 0.65, 1.72, 0.35);
    addAnchor('TEETH', this.boltHeadGroup, 0.18, 0.68, 0.25);
    addAnchor('CLAW', this.boltHeadGroup, 0.60, 0.08, 0.48);
    addAnchor('SPRING_RECOIL', this.recoilSpringAnchor, 1.35, 0.34, 0.25);
    addAnchor('NEW_ROUND', this.feedingRound, 1.40, 0.28, 0.25);
    addAnchor('CATCH', this.autoSearPivot, 0.0, 0.48, 0.22);
    addAnchor('TRIGGER', this.triggerPivot, -0.35, -0.95, 0.25);

    // 4 new anchors
    addAnchor('EJECTOR', this.rifleRoot, 0.25, 0.15, -0.25);
    addAnchor('CAM_TRACK', this.boltCarrierGroup, 2.30, 0.36, 0.56);
    addAnchor('FOLLOWER', this.magFollower, 1.55, 0.12, 0.28);
    addAnchor('PRIMER', this.chamberCase, 0.02, 0.0, 0.18);
  }

  /**
   * Compute screen coordinates [0..width, 0..height] of a 3D anchor
   */
  projectAnchor(name, camera, width, height) {
    const obj = this.anchors[name];
    if (!obj) return null;
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      z: v.z,
    };
  }

  /**
   * Project arbitrary world coordinates -> screen coordinates
   */
  projectWorld(wx, wy, wz, camera, width, height) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
    };
  }

  updateDust(timeSec) {
    for (const d of this.dustParticles) {
      const b = d.userData;
      d.position.x = b.x + Math.sin(timeSec * 0.35 + b.phase) * 0.6 + b.vx * timeSec * 0.3;
      d.position.y = b.y + Math.cos(timeSec * 0.28 + b.phase) * 0.5 + b.vy * timeSec * 0.25;
    }
  }

  /**
   * Apply per-frame mechanical state (computed by timeline.js)
   * Keeps backward compatibility for optional fields (magHideTop, magCatchPress)
   */
  applyMechState(st, timeSec) {
    // 1. Receiver recoil kick
    this.rifleRoot.position.set(st.rifleKickX || 0, st.rifleKickY || 0, 0);
    this.rifleRoot.rotation.z = st.rifleKickRot || 0;

    // 2. Bolt carrier & gas piston
    const bcX = st.boltCarrierX || 0;
    this.boltCarrierGroup.position.x = bcX;

    // 3. Rotating bolt (X translation + twist angle)
    const bhX = st.boltHeadX || 0;
    this.boltHeadGroup.position.x = 3.55 + bhX;
    this.boltHeadGroup.rotation.x = st.boltTwistRad || 0;

    // 4. Recoil spring compression (L0 = 5.40, never penetrates rear trunnion at -6.20)
    const springLenRatio = Math.max(0.22, (this.recoilSpringBaseLen + bcX) / this.recoilSpringBaseLen);
    this.recoilSpringAnchor.scale.x = springLenRatio;

    // 5. Firing pin — centered at Z=0.00; +0.11 strike puts tip at X=4.18 (dead-center primer hit)
    this.firingPin.position.x = this.firingPinBaseX + bhX + (st.firingPinOffset || 0);

    // 6. Hammer angle and highlight
    const hammerAngle = st.hammerAngleRad || 0;
    this.hammerPivot.rotation.z = hammerAngle;
    if (st.hammerHighlight > 0) {
      this.hammerMat.color.setRGB(
        0.84 + st.hammerHighlight * 0.04,
        0.28 + st.hammerHighlight * 0.42,
        0.19 + st.hammerHighlight * 0.52
      );
      this.hammerMat.emissive.setRGB(0.18 * st.hammerHighlight, 0.14 * st.hammerHighlight, 0.16 * st.hammerHighlight);
    } else {
      this.hammerMat.color.setHex(0xd64830);
      this.hammerMat.emissive.setHex(0x1a0604);
    }
    this.hammerSpring.rotation.z = hammerAngle * 0.35;

    // 7. Trigger, auto-sear (CATCH), and magazine catch
    this.triggerPivot.rotation.z = (st.triggerPull || 0) * 0.45;
    this.autoSearPivot.rotation.z = st.autoSearAngleRad || 0;
    if (this.magCatchPivot) {
      this.magCatchPivot.rotation.z = (st.magCatchPress || 0) * 0.42;
    }

    // 8. Chamber case & gunpowder
    this.chamberCase.visible = st.chamberCaseVisible;
    this.chamberCase.position.set(4.12 + (st.chamberCaseX || 0), 0.15 + (st.chamberCaseY || 0), 0);
    this.chamberCase.rotation.z = st.chamberCaseRotZ || 0;

    this.powderMesh.visible = st.powderVisible;
    if (st.powderVisible) {
      const g = st.powderGlow || 0;
      this.powderMesh.material.color.setRGB(
        0.82 + g * 0.18,
        0.52 + g * 0.46,
        0.14 + g * 0.72
      );
    }

    // 9. Flying bullet + rifling spin
    this.flyingBullet.visible = st.bulletVisible;
    this.flyingBullet.position.set(st.bulletX, 0.15, 0.03);
    this.flyingBullet.rotation.x = (st.bulletX - 6.45) * 1.4;

    // 10. New round feeding into chamber
    this.feedingRound.visible = st.feedingVisible;
    if (st.feedingVisible) {
      this.feedingRound.position.set(st.feedingX, st.feedingY, 0.04);
      this.feedingRound.rotation.z = st.feedingRotZ;
    }

    // 11. Magazine pose, 30-rd parity display, magHideTop support, dynamic follower/spring
    this.magGroup.position.set(st.magOffsetX || 0, st.magOffsetY || 0, 0);
    this.magGroup.rotation.z = st.magRotZ || 0;

    const visibleSlots = Math.max(0, Math.min(this.magTotalSlots, Math.round(st.magRoundsCount || 0)));
    const hideTop = Boolean(st.magHideTop);
    const shiftUp = st.magFeedShift || 0;
    for (let i = 0; i < this.magTotalSlots; i++) {
      const slot = this.magRounds[i];
      const show = i < visibleSlots && !(hideTop && i === 0);
      slot.mesh.visible = show;
      if (show) {
        slot.mesh.position.set(slot.baseX, slot.baseY + shiftUp * 0.32, slot.baseZ);
      }
    }
    this._updateMagFollowerAndSpring(visibleSlots, shiftUp);

    // 12. Ejected spent cases
    for (let i = 0; i < this.ejectedCases.length; i++) {
      const mesh = this.ejectedCases[i];
      const item = st.ejectedList && st.ejectedList[i];
      if (item) {
        mesh.visible = true;
        mesh.position.set(item.x, item.y, item.z);
        mesh.rotation.set(item.rx, item.ry, item.rz);
      } else {
        mesh.visible = false;
      }
    }

    // 13. Flame/gas particles & dynamic point light
    this._renderParticles(st, timeSec);
    this.updateDust(timeSec);
  }

  _renderParticles(st, timeSec) {
    let idx = 0;
    const rng = mulberry32(Math.floor(timeSec * 60) * 1337 + 42);
    const place = (x, y, z, size, colorHex) => {
      if (idx >= this.fireParticles.length) return;
      const p = this.fireParticles[idx++];
      p.visible = true;
      p.position.set(x, y, z);
      p.scale.set(size, size, size);
      p.material.color.setHex(colorHex);
    };

    // (a) Primer / powder ignition sparks
    if (st.sparkIntensity > 0) {
      const n = Math.floor(14 * st.sparkIntensity);
      for (let i = 0; i < n; i++) {
        const sx = 4.2 + rng() * 2.2 * st.sparkIntensity;
        const sy = 0.15 + (rng() - 0.5) * 0.55;
        const sz = 0.1 + (rng() - 0.5) * 0.35;
        const szScale = 0.16 + rng() * 0.24;
        place(sx, sy, sz, szScale, rng() > 0.4 ? 0xfff7cc : 0xffaa33);
      }
    }

    // (b) Barrel propellant gas (expanding behind bullet)
    if (st.barrelGasIntensity > 0) {
      const gasStart = 4.2;
      const gasEnd = Math.min(22.6, st.bulletVisible ? st.bulletX - 0.38 : 22.6);
      const span = Math.max(0.6, gasEnd - gasStart);
      const count = Math.floor(54 * st.barrelGasIntensity);
      for (let i = 0; i < count; i++) {
        const t = rng();
        const gx = gasStart + t * span;
        const gy = 0.15 + (rng() - 0.5) * 0.46;
        const gz = 0.08 + (rng() - 0.5) * 0.24;
        const size = (0.14 + rng() * 0.22) * (0.7 + 0.45 * t);
        const col = t > 0.7 ? 0xfff8cf : t > 0.35 ? 0xffbb3b : 0xff7722;
        place(gx, gy, gz, size, col);
      }
    }

    // (c) Muzzle flash (slant muzzle brake tip X = 23.6)
    if (st.muzzleFlashIntensity > 0) {
      const f = st.muzzleFlashIntensity;
      const count = Math.floor(38 * f);
      for (let i = 0; i < count; i++) {
        const dist = rng() * 3.8 * f;
        const spread = (0.3 + dist * 0.38) * (rng() - 0.5) * 2.0;
        const spreadZ = (0.25 + dist * 0.3) * (rng() - 0.5) * 2.0;
        const size = (0.22 + rng() * 0.42) * f;
        const col = dist < 1.2 ? 0xfffbe0 : dist < 2.4 ? 0xffbb33 : 0xff5a18;
        place(23.5 + dist, 0.15 + spread, spreadZ, size, col);
      }
    }

    // (d) Vertical gas port jet & piston strike flame (X = 16.25, Y = 0.55..2.2)
    if (st.gasPortIntensity > 0) {
      const g = st.gasPortIntensity;
      const count = Math.floor(46 * g);
      for (let i = 0; i < count; i++) {
        const u = rng();
        if (u < 0.35) {
          const py = 0.55 + rng() * 1.23;
          const px = 16.25 + (rng() - 0.5) * 0.26;
          place(px, py, 0.15 + (rng() - 0.5) * 0.16, 0.16 + rng() * 0.14, rng() > 0.4 ? 0xfff6bb : 0xffbb33);
        } else if (u < 0.72) {
          const px = 16.05 + (st.boltCarrierX || 0) * 0.15 + rng() * 0.68;
          const py = 1.78 + (rng() - 0.5) * 0.56;
          place(px, py, 0.16 + (rng() - 0.5) * 0.22, 0.2 + rng() * 0.22, rng() > 0.3 ? 0xffcc44 : 0xff8822);
        } else {
          const px = 13.0 + rng() * 6.5;
          const py = 0.15 + (rng() - 0.5) * 0.42;
          place(px, py, 0.14, 0.16 + rng() * 0.18, rng() > 0.5 ? 0xffcc44 : 0xff8822);
        }
      }
    }

    for (let i = idx; i < this.fireParticles.length; i++) {
      this.fireParticles[i].visible = false;
    }

    const maxGlow = Math.max(
      st.sparkIntensity || 0,
      st.barrelGasIntensity || 0,
      st.muzzleFlashIntensity || 0,
      st.gasPortIntensity || 0
    );
    this.flashLight.intensity = maxGlow * 5.2;
    if (st.gasPortIntensity > 0.2) {
      this.flashLight.position.set(16.25, 1.5, 1.8);
    } else if (st.muzzleFlashIntensity > 0.2) {
      this.flashLight.position.set(24.0, 0.15, 2.0);
    } else {
      this.flashLight.position.set(Math.min(20, Math.max(4.8, (st.bulletX || 4.8) - 0.5)), 0.15, 1.8);
    }
  }
}
