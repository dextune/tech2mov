import * as THREE from '../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  clamp,
  createCutawayTube,
  createStandardPalette,
  lerp,
  mulberry32,
} from '../../../../_shared/engine/cutawayUtils.js';

/**
 * 4-stroke DOHC single-cylinder engine 3D cutaway model (fourStrokeEngineModel.js)
 * - Coordinate contract:
 *   - Crankshaft center: (0.0, -5.2, 0.0), crank radius R = 2.0, connecting rod L = 6.2
 *   - Wrist pin Y: TDC = +3.0 (piston crown +4.10), BDC = -1.0 (crown +0.10, skirt -2.10)
 *   - Combustion chamber roof (valve seat): Y = +5.10 (TDC clearance 1.00)
 *   - DOHC intake cam (-1.55, +8.5), exhaust cam (+1.55, +8.5), gear ratio 2:1 (camAngle = crankAngle * 0.5)
 *   - Intake valve X = -1.35, exhaust valve X = +1.35 (max lift 0.85 -> lowest Y = 4.25 > 4.10, zero collision)
 *   - Spark plug X = 0.0, Y = 5.10..7.60
 *   - +Z front fully open / -Z rear wall retained (createCutawayTube + rotateZ(+PI/2))
 */

export const ENGINE_SPEC = {
  crankCenterY: -5.2,
  crankRadius: 2.0,
  rodLength: 6.2,
  boreInnerR: 2.15,
  boreOuterR: 2.75,
  pistonR: 2.02,
  pistonCrownOffset: 1.1,
  pistonSkirtOffset: -1.1,
  combustionRoofY: 5.1,
  intakeValveX: -1.35,
  exhaustValveX: 1.35,
  intakeCamX: -1.55,
  exhaustCamX: 1.55,
  camY: 8.5,
  maxValveLift: 0.85,
  intakePeakCrankDeg: 97.5,
  exhaustPeakCrankDeg: 622.5,
  crankSprocketR: 0.72,
  camSprocketR: 1.44,
  timingZ: -1.48,
};

/**
 * Build vertical Y-axis coil spring (Y = 0 .. length, stretched/compressed in real time via scale.y)
 */
function createVerticalCoilSpring(length, radius, turns, tubeRadius, material) {
  const pts = [];
  const steps = turns * 10;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = u * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * radius, u * length, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, steps, tubeRadius, 6, false);
  return new THREE.Mesh(geo, material);
}

/**
 * Build egg-shaped cam lobe geometry
 * - Designed so the pointed nose faces downward (-Y) when local rotation.z = 0
 * - Base circle radius baseR, max lift -> nose tip Y = -(baseR + lift)
 */
function createCamLobeGeometry(baseR, lift, thickness) {
  const shape = new THREE.Shape();
  const segs = 36;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    // Smoothly protrude only around a = -PI/2 (downward -Y)
    let diff = a - (-Math.PI / 2);
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const lobeHalfAngle = 1.02;
    let r = baseR;
    if (Math.abs(diff) < lobeHalfAngle) {
      const k = Math.cos((diff / lobeHalfAngle) * (Math.PI * 0.5));
      r = baseR + lift * Math.pow(k, 1.5);
    }
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Build timing sprocket gear geometry (Z-axis rotation, teeth + lightweight holes)
 */
function createSprocketMesh(radius, teeth, thickness, bodyMat, accentMat) {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  const outerR = radius + 0.14;
  const rootR = radius - 0.08;
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.48;
    const a3 = a0 + step * 0.72;
    const pts = [
      [Math.cos(a0) * rootR, Math.sin(a0) * rootR],
      [Math.cos(a1) * outerR, Math.sin(a1) * outerR],
      [Math.cos(a2) * outerR, Math.sin(a2) * outerR],
      [Math.cos(a3) * rootR, Math.sin(a3) * rootR],
    ];
    for (let j = 0; j < pts.length; j++) {
      if (i === 0 && j === 0) shape.moveTo(pts[j][0], pts[j][1]);
      else shape.lineTo(pts[j][0], pts[j][1]);
    }
  }
  shape.closePath();

  // Pierce the cam wheels so the dark bearing gallery shows through the web.
  if (teeth === 24) {
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * Math.PI / 2;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(a) * radius * 0.63, Math.sin(a) * radius * 0.63,
        radius * 0.19, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
  }
  const gearGeo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  gearGeo.translate(0, 0, -thickness * 0.5);
  group.add(new THREE.Mesh(gearGeo, bodyMat));

  // Add 12 o'clock timing mark (cyan) + central hub so gear rotation angle reads clearly
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, thickness + 0.12, 12),
    accentMat
  );
  hub.rotation.x = Math.PI / 2;
  group.add(hub);

  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, radius * 0.58, thickness + 0.14),
    accentMat
  );
  marker.position.set(0, radius * 0.52, 0);
  group.add(marker);

  // Opposite spoke bar
  const spoke = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.45, 0.14, thickness + 0.06),
    bodyMat
  );
  group.add(spoke);

  return group;
}

/**
 * Build single valve mesh (origin = bottom of valve head, stem extends upward)
 */
function createValveMesh(matHead, matStem) {
  const g = new THREE.Group();
  // Valve face (disc) + 45-degree seat tulip
  const headDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.18, 14), matHead);
  headDisc.position.y = 0.09;
  g.add(headDisc);

  const tulip = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.52, 0.28, 12), matHead);
  tulip.position.y = 0.32;
  g.add(tulip);

  // Valve stem (Y = 0.42 .. 2.86)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.46, 10), matStem);
  stem.position.y = 1.65;
  g.add(stem);

  // Upper spring retainer (Y = 2.65)
  const retainer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.14, 12), matHead);
  retainer.position.y = 2.65;
  g.add(retainer);

  // Cam-contact bucket tappet (top surface Y = 2.92 -> world Y = 8.02 when closed)
  const tappet = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.24, 14), matStem);
  tappet.position.y = 2.80;
  g.add(tappet);

  return g;
}

export class FourStrokeEngineScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x193137);

    // 3-point base lighting + dynamic point lights for combustion/spark
    this.scene.add(new THREE.AmbientLight(0x9fb2d4, 1.18));

    const keyLight = new THREE.DirectionalLight(0xfff6eb, 1.8);
    keyLight.position.set(12, 22, 28);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7cb4ff, 0.78);
    fillLight.position.set(-18, -4, 18);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x4be0ff, 0.45);
    rimLight.position.set(0, 14, -18);
    this.scene.add(rimLight);

    // Orange-gold point light for combustion explosion
    this.combustionLight = new THREE.PointLight(0xffa430, 0, 22, 1.4);
    this.combustionLight.position.set(0.0, 4.3, 1.2);
    this.scene.add(this.combustionLight);

    // Cyan-white point light for spark plug electric arc
    this.sparkLight = new THREE.PointLight(0x88f4ff, 0, 12, 1.6);
    this.sparkLight.position.set(0.0, 4.95, 0.8);
    this.scene.add(this.sparkLight);

    this.mat = createStandardPalette(THREE);
    this._extendPalette();

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._buildEnvironment();
    this._buildEngineBlockAndHead();
    this._buildCrankAndPiston();
    this._buildValvetrainAndTiming();
    this._buildSparkPlug();
    this._buildVoxelParticles();

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;
    this._setupAnchors();
  }

  _extendPalette() {
    const alloy = color => new THREE.MeshLambertMaterial({ color, flatShading: true });
    this.mat.castIron = alloy(0x44615f);
    this.mat.headAlum = alloy(0x9ba9a4);
    this.mat.gallery = alloy(0x283c42);
    this.mat.cutFace = alloy(0xc7bc9e);
    this.mat.hone = alloy(0x546668);
    this.mat.portIntake = alloy(0x2f8480);
    this.mat.portExhaust = alloy(0xac654a);
    this.mat.camSteel = alloy(0x77928d);
    this.mat.rodWeb = alloy(0x566b76);
    this.mat.ceramic = new THREE.MeshLambertMaterial({ color: 0xf4f8ff, emissive: 0x101822 });
    this.mat.pistonRing = new THREE.MeshLambertMaterial({ color: 0x262e3a });
    this.mat.beltDark = new THREE.MeshLambertMaterial({ color: 0x262d38 });
    this.mat.sparkArc = new THREE.MeshBasicMaterial({ color: 0x48ffff });
    this.mat.sparkCore = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mat.mistBlue = new THREE.MeshBasicMaterial({ color: 0x4ad0ff });
    this.mat.mistCyan = new THREE.MeshBasicMaterial({ color: 0x7ff6ff });
    this.mat.compressGold = new THREE.MeshBasicMaterial({ color: 0xffe26a });
    this.mat.exhaustOrange = new THREE.MeshBasicMaterial({ color: 0xff8538 });
    this.mat.exhaustSmoke = new THREE.MeshBasicMaterial({ color: 0x9aa4b4 });
    this.mat.valveIntake = new THREE.MeshLambertMaterial({ color: 0xc8d8eb });
    this.mat.valveExhaust = new THREE.MeshLambertMaterial({ color: 0xe68b66, emissive: 0x1c0804 });
  }

  _buildEnvironment() {
    // Engineering stand base (supports bottom of crankcase)
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.7, 4.4), this.mat.standDark);
    standBase.position.set(0, -9.45, -0.4);
    this.root.add(standBase);

    for (const sx of [-2.8, 2.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 2.8), this.mat.standDark);
      leg.position.set(sx, -8.55, -0.4);
      this.root.add(leg);
    }
  }

  /**
   * Build vertical cylinder block (+Z front fully open), cooling fins, crankcase, DOHC cylinder head, and intake/exhaust ports
   */
  _buildEngineBlockAndHead() {
    // 1) Vertical cylinder sleeve cutaway (+Z front open, -Z rear wall retained)
    // createCutawayTube default axis = +X, rotateZ(+PI/2) -> +Y vertical, z' = z so -Z rear wall & +Z open front are preserved!
    const cylBottomY = -2.35;
    const cylHeight = 7.50; // -2.35 .. +5.15
    const sleeveGeo = createCutawayTube(
      THREE,
      ENGINE_SPEC.boreOuterR,
      ENGINE_SPEC.boreInnerR + 0.08,
      cylHeight,
      -Math.PI * 0.58,
      Math.PI * 1.16
    );
    sleeveGeo.rotateZ(Math.PI / 2);
    this.cylinderSleeve = new THREE.Mesh(sleeveGeo, this.mat.castIron);
    this.cylinderSleeve.position.set(0, cylBottomY, 0);
    this.root.add(this.cylinderSleeve);

    // Honed cylinder inner liner (thin bright steel layer, +Z open)
    const linerGeo = createCutawayTube(
      THREE,
      ENGINE_SPEC.boreInnerR + 0.08,
      ENGINE_SPEC.boreInnerR,
      cylHeight - 0.06,
      -Math.PI * 0.56,
      Math.PI * 1.12
    );
    linerGeo.rotateZ(Math.PI / 2);
    const liner = new THREE.Mesh(linerGeo, this.mat.hone);
    liner.position.set(0, cylBottomY + 0.03, 0);
    this.root.add(liner);

    // Section hatching lives on the two sawn radial faces, never across the bore.
    // Stack parallelograms in a single mesh, oriented in each face's local radius/Y plane.
    const stripes = [];
    const angle = Math.PI * 0.08;
    for (const side of [-1, 1]) {
      const vertex = (r, y) => [side * r * Math.cos(angle), y, r * Math.sin(angle) + 0.012];
      for (let y = cylBottomY + 0.08; y < 4.8; y += 0.44) {
        const a = vertex(2.24, y), b = vertex(2.74, y + 0.22);
        const c = vertex(2.74, y + 0.31), d = vertex(2.24, y + 0.09);
        stripes.push(...a, ...b, ...c, ...c, ...d, ...a);
      }
    }
    const hatch = new THREE.BufferGeometry();
    hatch.setAttribute('position', new THREE.Float32BufferAttribute(stripes, 3));
    this.root.add(new THREE.Mesh(hatch, new THREE.MeshBasicMaterial({ color: 0xc6bfa3, side: THREE.DoubleSide })));

    // 6 rows of left/right exterior cooling fins (wraps sides and rear, leaving cylinder front open)
    for (let i = 0; i < 6; i++) {
      const fy = -1.2 + i * 1.05;
      const finGeo = createCutawayTube(
        THREE,
        ENGINE_SPEC.boreOuterR + 0.62,
        ENGINE_SPEC.boreOuterR - 0.04,
        0.24,
        -Math.PI * 0.55,
        Math.PI * 1.10
      );
      finGeo.rotateZ(Math.PI / 2);
      const fin = new THREE.Mesh(finGeo, this.mat.steelMid);
      fin.position.set(0, fy, 0);
      this.root.add(fin);
    }

    // 2) Lower crankcase housing (crank center (0, -5.2), inner R 3.15 > counterweight 2.65 -> clearance >= 0.50)
    const ccShape = new THREE.Shape();
    const ccOuterR = 3.72;
    const ccInnerR = 3.16;
    // C-shaped crankcase ring leaving top cylinder opening clear (angle: 48°..132°)
    const aStart = (132 * Math.PI) / 180;
    const aEnd = ((360 + 48) * Math.PI) / 180;
    const ccSegs = 28;
    for (let i = 0; i <= ccSegs; i++) {
      const a = aStart + ((aEnd - aStart) * i) / ccSegs;
      const x = Math.cos(a) * ccOuterR;
      const y = Math.sin(a) * ccOuterR;
      if (i === 0) ccShape.moveTo(x, y);
      else ccShape.lineTo(x, y);
    }
    for (let i = ccSegs; i >= 0; i--) {
      const a = aStart + ((aEnd - aStart) * i) / ccSegs;
      ccShape.lineTo(Math.cos(a) * ccInnerR, Math.sin(a) * ccInnerR);
    }
    ccShape.closePath();

    const ccGeo = new THREE.ExtrudeGeometry(ccShape, { depth: 3.1, bevelEnabled: false });
    ccGeo.translate(0, 0, -2.55); // Z ∈ [-2.55, +0.55] (+Z front open)
    const crankcase = new THREE.Mesh(ccGeo, this.mat.castIron);
    crankcase.position.set(0, ENGINE_SPEC.crankCenterY, 0);
    this.root.add(crankcase);

    // Machined split-case land with recessed hex fasteners, outside the swept crank.
    const lip = new THREE.Mesh(new THREE.RingGeometry(3.24, 3.65, ccSegs, 1, aStart, aEnd - aStart), this.mat.cutFace);
    lip.position.set(0, ENGINE_SPEC.crankCenterY, 0.56);
    this.root.add(lip);
    const socket = new THREE.CylinderGeometry(0.115, 0.115, 0.06, 6);
    socket.rotateX(Math.PI / 2);
    const washer = new THREE.CylinderGeometry(0.20, 0.20, 0.10, 12);
    washer.rotateX(Math.PI / 2);
    for (let i = 0; i < 7; i++) {
      const a = aStart + (aEnd - aStart) * (i + 0.5) / 7;
      const boss = new THREE.Mesh(washer, this.mat.steelMid);
      boss.position.set(3.45 * Math.cos(a), ENGINE_SPEC.crankCenterY + 3.45 * Math.sin(a), 0.60);
      const keyway = new THREE.Mesh(socket, this.mat.gallery);
      keyway.position.z = 0.055;
      boss.add(keyway);
      this.root.add(boss);
    }

    // Closed crankcase rear backplate (Z = -2.45)
    const ccBack = new THREE.Mesh(
      new THREE.CylinderGeometry(ccOuterR, ccOuterR, 0.35, 24),
      this.mat.standDark
    );
    ccBack.rotation.x = Math.PI / 2;
    ccBack.position.set(0, ENGINE_SPEC.crankCenterY, -2.45);
    this.root.add(ccBack);

    // 3) Cylinder head cutaway (Y = 5.10 .. 9.65, -Z rear wall + left/right outer walls, +Z front fully open)
    const headBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.55, 0.72), this.mat.gallery);
    headBack.position.set(0, 7.38, -2.15);
    this.root.add(headBack);

    // Top valve cover (open cutaway rim)
    const headTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 2.55), this.mat.steelDark);
    headTop.position.set(0, 9.75, -1.25);
    this.root.add(headTop);

    // Combustion chamber roof deck (sturdy bridge flanking the valve openings)
    const deckCenter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.55, 2.2), this.mat.headAlum);
    deckCenter.position.set(0, 5.38, -1.05);
    this.root.add(deckCenter);

    for (const sx of [-2.52, 2.52]) {
      const deckSide = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 2.3), this.mat.headAlum);
      deckSide.position.set(sx, 5.38, -1.05);
      this.root.add(deckSide);
    }

    // Valve guide bosses & fixed lower spring seats (Y = 6.10)
    for (const vx of [ENGINE_SPEC.intakeValveX, ENGINE_SPEC.exhaustValveX]) {
      const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 10), this.mat.brassDark);
      guide.position.set(vx, 6.25, 0);
      this.root.add(guide);

      const springSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.14, 12), this.mat.steelDark);
      springSeat.position.set(vx, 6.10, 0);
      this.root.add(springSeat);
    }

    // 4) Left intake port (-X) & right exhaust port (+X) cutaway ducts (+Z open)
    this._buildPortDuct(-1, this.mat.portIntake, this.mat.steelMid);
    this._buildPortDuct(+1, this.mat.portExhaust, this.mat.steelDark);
  }

  /**
   * Build intake (-1) / exhaust (+1) cutaway port duct (+Z front open, retaining -Z rear wall & top/bottom walls)
   */
  _buildPortDuct(side, innerMat, flangeMat) {
    const g = new THREE.Group();
    const xOuter = side * 5.15;
    const xInner = side * 1.95;
    const midX = (xOuter + xInner) * 0.5;
    const len = Math.abs(xOuter - xInner);

    // Place only top/bottom/rear (-Z) walls so internal gas flow is 100% visible from the open +Z front
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 1.85), innerMat);
    topWall.position.set(midX, 6.62, -0.55);
    topWall.rotation.z = side * 0.16;
    g.add(topWall);

    const botWall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.34, 1.85), innerMat);
    botWall.position.set(midX, 5.42, -0.55);
    botWall.rotation.z = side * 0.16;
    g.add(botWall);

    for (const wall of [topWall, botWall]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.05), this.mat.cutFace);
      rim.position.set(0, wall === topWall ? -0.10 : 0.10, 0.94);
      wall.add(rim);
    }
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(len + 0.5, 1.45, 0.35), this.mat.gallery);
    backWall.position.set(midX, 6.02, -1.35);
    backWall.rotation.z = side * 0.16;
    g.add(backWall);

    // A split flange, not a solid cap across the port. Show the paired gasket
    // leaves and studs on the cut side, with an uninterrupted throat between.
    const earGeo = new THREE.BoxGeometry(0.44, 0.51, 2.24);
    const gasketGeo = new THREE.BoxGeometry(0.10, 0.44, 2.11);
    const studGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.26, 6);
    studGeo.rotateZ(Math.PI / 2);
    for (const y of [5.62, 6.98]) {
      const ear = new THREE.Mesh(earGeo, flangeMat);
      ear.position.set(xOuter, y, -0.55);
      g.add(ear);
      const gasket = new THREE.Mesh(gasketGeo, this.mat.cutFace);
      gasket.position.set(xOuter - side * 0.27, y, -0.55);
      g.add(gasket);
      const stud = new THREE.Mesh(studGeo, this.mat.steelBright);
      stud.position.set(xOuter + side * 0.32, y, 0.16);
      g.add(stud);
    }

    this.root.add(g);
  }

  /**
   * Build crankshaft (counterweight + crank pin), connecting rod, and piston (3 rings + wrist pin)
   */
  _buildCrankAndPiston() {
    // 1) Crankshaft group (pivot = (0, -5.2, 0), rotation.z = -crankRad clockwise)
    this.crankshaftGroup = new THREE.Group();
    this.crankshaftGroup.position.set(0, ENGINE_SPEC.crankCenterY, 0);
    this.root.add(this.crankshaftGroup);

    // Main journal center shaft
    const mainShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 2.5, 16),
      this.mat.steelLight
    );
    mainShaft.rotation.x = Math.PI / 2;
    mainShaft.position.z = -1.48; // section plane just behind the rod
    this.crankshaftGroup.add(mainShaft);

    // Counterweight webs (semicircular -Y counterweight opposite crank pin + upper crank arm)
    const webShape = new THREE.Shape();
    webShape.absarc(0, 0, 2.58, Math.PI * 1.08, Math.PI * 1.92, false);
    webShape.lineTo(0.88, 2.25);
    webShape.absarc(0, 2.0, 0.68, 0, Math.PI, false);
    webShape.lineTo(-2.5, -0.64);
    webShape.closePath();

    const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: 0.44, bevelEnabled: false });
    webGeo.translate(0, 0, -0.22);

    const webBack = new THREE.Mesh(webGeo, this.mat.steelMid);
    webBack.position.z = -0.68;
    this.crankshaftGroup.add(webBack);

    // Section through the near cheek: the big end must remain visible against
    // the far cheek, even when the crank pin crosses the crankshaft centerline.
    const counterFace = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 2.45, 22, 1, Math.PI * 1.10, Math.PI * 0.80), this.mat.camSteel
    );
    counterFace.position.z = -0.45;
    this.crankshaftGroup.add(counterFace);
    const turnedEdge = new THREE.Mesh(
      new THREE.RingGeometry(2.33, 2.44, 22, 1, Math.PI * 1.10, Math.PI * 0.80), this.mat.cutFace
    );
    turnedEdge.position.z = -0.44;
    this.crankshaftGroup.add(turnedEdge);
    const journalFace = new THREE.Mesh(new THREE.RingGeometry(0.31, 0.53, 16), this.mat.cutFace);
    journalFace.position.z = -0.22;
    this.crankshaftGroup.add(journalFace);

    // Crank pin (local (0, +R, 0) -> rotates to (R*sin(theta), -5.2 + R*cos(theta)))
    const crankPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 1.56, 14),
      this.mat.cyanLock
    );
    crankPin.rotation.x = Math.PI / 2;
    crankPin.position.set(0, ENGINE_SPEC.crankRadius, 0);
    this.crankshaftGroup.add(crankPin);
    const bearing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 16), this.mat.brass);
    bearing.position.set(0, ENGINE_SPEC.crankRadius, 0.79);
    this.crankshaftGroup.add(bearing);
    const pinEnd = new THREE.Mesh(new THREE.CircleGeometry(0.31, 12), this.mat.rodWeb);
    pinEnd.position.set(0, ENGINE_SPEC.crankRadius, 0.80);
    this.crankshaftGroup.add(pinEnd);

    // 2) Connecting rod group (origin = big end (px, py, 0), extends L = 6.2 along +Y)
    this.conRodGroup = new THREE.Group();
    this.root.add(this.conRodGroup);

    const bigEnd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.82, 16),
      this.mat.steelBright
    );
    bigEnd.rotation.x = Math.PI / 2;
    this.conRodGroup.add(bigEnd);

    const bigEndCapBoltL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.25), this.mat.steelDark);
    bigEndCapBoltL.position.set(-0.78, -0.1, 0);
    this.conRodGroup.add(bigEndCapBoltL);
    const bigEndCapBoltR = bigEndCapBoltL.clone();
    bigEndCapBoltR.position.x = 0.78;
    this.conRodGroup.add(bigEndCapBoltR);

    // H-beam connecting rod shaft (Y = 0.5 .. 5.7)
    const rodWeb = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, ENGINE_SPEC.rodLength - 1.0, 0.34),
      this.mat.rodWeb
    );
    rodWeb.position.set(0, ENGINE_SPEC.rodLength * 0.5, 0);
    this.conRodGroup.add(rodWeb);

    for (const fx of [-0.3, 0.3]) {
      const flange = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, ENGINE_SPEC.rodLength - 1.2, 0.58),
        this.mat.steelBright
      );
      flange.position.set(fx, ENGINE_SPEC.rodLength * 0.5, 0);
      this.conRodGroup.add(flange);
    }

    const smallEnd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.78, 14),
      this.mat.brass
    );
    smallEnd.rotation.x = Math.PI / 2;
    smallEnd.position.set(0, ENGINE_SPEC.rodLength, 0);
    this.conRodGroup.add(smallEnd);

    // 3) Piston group (origin = wrist pin center (0, y_pin, 0))
    this.pistonGroup = new THREE.Group();
    this.root.add(this.pistonGroup);

    // Piston crown (+0.35 .. +1.10) + skirt (-1.10 .. +0.35, wrist pin exposed through front cutaway window)
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(ENGINE_SPEC.pistonR, ENGINE_SPEC.pistonR, 0.82, 20),
      this.mat.steelWhite
    );
    crown.position.y = 0.69;
    this.pistonGroup.add(crown);

    // 3 piston rings (2 compression rings + 1 oil ring)
    for (const ry of [0.96, 0.72, 0.48]) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(ENGINE_SPEC.pistonR + 0.05, ENGINE_SPEC.pistonR + 0.05, 0.08, 20),
        this.mat.pistonRing
      );
      ring.position.y = ry;
      this.pistonGroup.add(ring);
    }

    // Piston skirt (semicircular cutaway + left/right side walls, front open around wrist pin)
    const skirtGeo = createCutawayTube(
      THREE,
      ENGINE_SPEC.pistonR,
      ENGINE_SPEC.pistonR - 0.34,
      1.42,
      -Math.PI * 0.62,
      Math.PI * 1.24
    );
    skirtGeo.rotateZ(Math.PI / 2);
    const skirt = new THREE.Mesh(skirtGeo, this.mat.steelBright);
    skirt.position.y = -1.1;
    this.pistonGroup.add(skirt);

    // Wrist pin (highlighted in cyan to clarify connecting rod joint)
    const wristPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 2.85, 12),
      this.mat.cyanLock
    );
    wristPin.rotation.x = Math.PI / 2;
    wristPin.position.set(0, 0, 0.05);
    this.pistonGroup.add(wristPin);
  }

  /**
   * Build DOHC dual camshafts, intake/exhaust valves, coil springs, and 2:1 timing sprockets & chain
   */
  _buildValvetrainAndTiming() {
    // 1) Intake/exhaust valves (origin = Y=5.10 valve seat, moves downward by -lift)
    this.intakeValveGroup = createValveMesh(this.mat.valveIntake, this.mat.steelWhite);
    this.intakeValveGroup.position.set(ENGINE_SPEC.intakeValveX, ENGINE_SPEC.combustionRoofY, 0);
    this.root.add(this.intakeValveGroup);

    this.exhaustValveGroup = createValveMesh(this.mat.valveExhaust, this.mat.steelBright);
    this.exhaustValveGroup.position.set(ENGINE_SPEC.exhaustValveX, ENGINE_SPEC.combustionRoofY, 0);
    this.root.add(this.exhaustValveGroup);

    // 2) Blue valve springs (fixed bottom Y = 6.10, free length L0 = 1.65 -> top 7.75 - lift)
    this.intakeSpringGroup = new THREE.Group();
    this.intakeSpringGroup.position.set(ENGINE_SPEC.intakeValveX, 6.10, 0);
    this.intakeSpringGroup.add(createVerticalCoilSpring(1.65, 0.36, 6, 0.075, this.mat.springBlue));
    this.root.add(this.intakeSpringGroup);

    this.exhaustSpringGroup = new THREE.Group();
    this.exhaustSpringGroup.position.set(ENGINE_SPEC.exhaustValveX, 6.10, 0);
    this.exhaustSpringGroup.add(createVerticalCoilSpring(1.65, 0.36, 6, 0.075, this.mat.springBlue));
    this.root.add(this.exhaustSpringGroup);

    // 3) DOHC dual camshafts + cyan egg-shaped cam lobes
    const lobeGeo = createCamLobeGeometry(0.48, ENGINE_SPEC.maxValveLift, 0.72);

    this.intakeCamGroup = new THREE.Group();
    this.intakeCamGroup.position.set(ENGINE_SPEC.intakeCamX, ENGINE_SPEC.camY, 0);
    this.intakeCamGroup.add(new THREE.Mesh(lobeGeo, this.mat.cyanLock));
    const camShaftIn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 2.4, 12),
      this.mat.steelBright
    );
    camShaftIn.rotation.x = Math.PI / 2;
    camShaftIn.position.z = -0.65;
    this.intakeCamGroup.add(camShaftIn);
    this.root.add(this.intakeCamGroup);

    this.exhaustCamGroup = new THREE.Group();
    this.exhaustCamGroup.position.set(ENGINE_SPEC.exhaustCamX, ENGINE_SPEC.camY, 0);
    this.exhaustCamGroup.add(new THREE.Mesh(lobeGeo, this.mat.cyanLock));
    const camShaftEx = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 2.4, 12),
      this.mat.steelBright
    );
    camShaftEx.rotation.x = Math.PI / 2;
    camShaftEx.position.z = -0.65;
    this.exhaustCamGroup.add(camShaftEx);
    this.root.add(this.exhaustCamGroup);

    // 4) 2:1 timing sprockets (placed at rear Z = -1.48 to show 2:1 sync rotation without obstructing front cutaway)
    const tz = ENGINE_SPEC.timingZ;
    this.crankSprocket = createSprocketMesh(
      ENGINE_SPEC.crankSprocketR,
      12,
      0.34,
      this.mat.brass,
      this.mat.cyanAccent
    );
    this.crankSprocket.position.set(0, ENGINE_SPEC.crankCenterY, tz);
    this.root.add(this.crankSprocket);

    this.intakeSprocket = createSprocketMesh(
      ENGINE_SPEC.camSprocketR,
      24,
      0.34,
      this.mat.camSteel,
      this.mat.cyanLock
    );
    this.intakeSprocket.position.set(ENGINE_SPEC.intakeCamX, ENGINE_SPEC.camY, tz);
    this.root.add(this.intakeSprocket);

    this.exhaustSprocket = createSprocketMesh(
      ENGINE_SPEC.camSprocketR,
      24,
      0.34,
      this.mat.camSteel,
      this.mat.cyanLock
    );
    this.exhaustSprocket.position.set(ENGINE_SPEC.exhaustCamX, ENGINE_SPEC.camY, tz);
    this.root.add(this.exhaustSprocket);

    // Static timing belt/chain path + animated moving link ticks
    this._buildTimingChain(tz);
  }

  /**
   * Build timing chain path wrapping all 3 sprockets and synchronized moving chain link ticks
   */
  _buildTimingChain(tz) {
    // Closed loop path passing through outer tangents of the 3 sprockets
    const pts = [];
    const camR = ENGINE_SPEC.camSprocketR + 0.14;
    const crankR = ENGINE_SPEC.crankSprocketR + 0.14;

    // 1. Intake cam upper arc (left 180° -> top 90°)
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (1.05 - 0.55 * (i / 8));
      pts.push(new THREE.Vector3(ENGINE_SPEC.intakeCamX + Math.cos(a) * camR, ENGINE_SPEC.camY + Math.sin(a) * camR, tz));
    }
    // 2. Exhaust cam upper arc (top 90° -> right -10°)
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.5 - 0.55 * (i / 8));
      pts.push(new THREE.Vector3(ENGINE_SPEC.exhaustCamX + Math.cos(a) * camR, ENGINE_SPEC.camY + Math.sin(a) * camR, tz));
    }
    // 3. Crank sprocket lower arc (right -10° -> bottom -90° -> left -170°)
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (-0.05 - 0.90 * (i / 10));
      pts.push(new THREE.Vector3(Math.cos(a) * crankR, ENGINE_SPEC.crankCenterY + Math.sin(a) * crankR, tz));
    }

    this.timingCurve = new THREE.CatmullRomCurve3(pts, true);
    this.timingCurveLen = this.timingCurve.getLength();

    const beltGeo = new THREE.TubeGeometry(this.timingCurve, 80, 0.12, 6, true);
    this.timingBelt = new THREE.Mesh(beltGeo, this.mat.beltDark);
    this.root.add(this.timingBelt);

    // 28 bright steel/cyan links traveling along the chain (synced 1:1 with crank rotation speed)
    this.chainLinks = [];
    const linkGeo = new THREE.BoxGeometry(0.24, 0.24, 0.36);
    const count = 28;
    for (let i = 0; i < count; i++) {
      const mat = i % 4 === 0 ? this.mat.cyanAccent : this.mat.steelBright;
      const m = new THREE.Mesh(linkGeo, mat);
      m.userData = { baseU: i / count };
      this.root.add(m);
      this.chainLinks.push(m);
    }
  }

  /**
   * Build center spark plug (X=0, Y=5.10..7.60) and cyan-white electric arc spark
   */
  _buildSparkPlug() {
    this.sparkPlugGroup = new THREE.Group();
    this.sparkPlugGroup.position.set(0, ENGINE_SPEC.combustionRoofY, 0);
    this.root.add(this.sparkPlugGroup);

    // Lower threaded metal body (Y = 0.0 .. 0.85 -> world 5.10 .. 5.95)
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 12), this.mat.steelMid);
    thread.position.y = 0.425;
    this.sparkPlugGroup.add(thread);
    const land = new THREE.CylinderGeometry(0.31, 0.34, 0.07, 12);
    for (let i = 0; i < 4; i++) {
      const crest = new THREE.Mesh(land, this.mat.cutFace);
      crest.position.y = 0.11 + i * 0.19;
      this.sparkPlugGroup.add(crest);
    }

    // Hex nut (Y = 0.85 .. 1.20 -> world 5.95 .. 6.30)
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 6), this.mat.steelBright);
    hex.position.y = 1.025;
    this.sparkPlugGroup.add(hex);

    // White ceramic insulator + 3 ribs (Y = 1.20 .. 2.25 -> world 6.30 .. 7.35)
    const ceramic = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 1.05, 12), this.mat.ceramic);
    ceramic.position.y = 1.725;
    this.sparkPlugGroup.add(ceramic);

    for (const ry of [1.55, 1.78, 2.01]) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.09, 12), this.mat.ceramic);
      rib.position.y = ry;
      this.sparkPlugGroup.add(rib);
    }

    // Upper brass terminal (Y = 2.25 .. 2.50 -> world 7.35 .. 7.60)
    const terminal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.25, 10), this.mat.brass);
    terminal.position.y = 2.375;
    this.sparkPlugGroup.add(terminal);

    // Center electrode & L-shaped ground electrode (protruding slightly into chamber: lowest Y = 4.90 > TDC 4.10)
    const centerElec = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), this.mat.copper);
    centerElec.position.y = -0.05;
    this.sparkPlugGroup.add(centerElec);

    const groundSide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.08), this.mat.steelBright);
    groundSide.position.set(0.18, -0.09, 0);
    this.sparkPlugGroup.add(groundSide);

    const groundTip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), this.mat.steelBright);
    groundTip.position.set(0.08, -0.19, 0);
    this.sparkPlugGroup.add(groundTip);

    // Electric arc spark voxel cluster (active for crankDeg ∈ [352..374])
    this.sparkArcGroup = new THREE.Group();
    this.sparkArcGroup.position.set(0, -0.14, 0.14);
    this.sparkPlugGroup.add(this.sparkArcGroup);

    this.sparkCoreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.mat.sparkCore);
    this.sparkArcGroup.add(this.sparkCoreMesh);

    this.sparkBolts = [];
    const boltGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(boltGeo, i % 3 === 0 ? this.mat.sparkCore : this.mat.sparkArc);
      this.sparkArcGroup.add(m);
      this.sparkBolts.push(m);
    }
    this.sparkArcGroup.visible = false;
  }

  /**
   * Build 140 deterministic voxel particles (fixed mulberry32 seed)
   */
  _buildVoxelParticles() {
    this.particles = [];
    const rng = mulberry32(420264);
    const geo = new THREE.BoxGeometry(0.19, 0.19, 0.19);

    for (let i = 0; i < 140; i++) {
      const m = new THREE.Mesh(geo, this.mat.mistBlue);
      m.userData = {
        idx: i,
        rNorm: 0.12 + 0.84 * Math.sqrt(rng()),
        angle0: rng() * Math.PI * 2,
        yNorm: rng(),
        zBias: (rng() - 0.5) * 1.9,
        swirlSpeed: (rng() > 0.5 ? 1 : -1) * (1.2 + rng() * 1.8),
        phase: rng() * Math.PI * 2,
        streamSlot: i / 140,
        scaleBase: 0.72 + rng() * 0.65,
      };
      this.root.add(m);
      this.particles.push(m);
    }
  }

  /**
   * Register 14 3D anchors (AnchorRegistry)
   */
  _setupAnchors() {
    this.anchorReg.add('PISTON', this.pistonGroup, 0.0, 0.55, 1.15);
    this.anchorReg.add('CON_ROD', this.conRodGroup, 0.0, ENGINE_SPEC.rodLength * 0.5, 0.45);
    this.anchorReg.add('CRANKSHAFT', this.root, 0.0, ENGINE_SPEC.crankCenterY, -0.22);
    this.anchorReg.add('INTAKE_CAM', this.intakeCamGroup, -0.15, 0.2, 0.55);
    this.anchorReg.add('EXHAUST_CAM', this.exhaustCamGroup, 0.15, 0.2, 0.55);
    this.anchorReg.add('INTAKE_VALVE', this.intakeValveGroup, 0.0, 0.25, 0.45);
    this.anchorReg.add('EXHAUST_VALVE', this.exhaustValveGroup, 0.0, 0.25, 0.45);
    this.anchorReg.add('VALVE_SPRING', this.intakeSpringGroup, 0.0, 0.85, 0.45);
    this.anchorReg.add('SPARK_PLUG', this.sparkPlugGroup, 0.0, 1.45, 0.45);
    this.anchorReg.add('SPARK_GAP', this.sparkArcGroup, 0.0, 0.0, 0.18);
    this.anchorReg.add('COMBUSTION', this.root, 0.0, 4.35, 0.45);
    this.anchorReg.add('INTAKE_PORT', this.root, -3.65, 6.05, 0.45);
    this.anchorReg.add('EXHAUST_PORT', this.root, 3.65, 6.05, 0.45);
    this.anchorReg.add('TIMING_GEAR', this.intakeSprocket, -0.95, 0.65, 0.20);
  }

  projectAnchor(name, camera, width, height) {
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }

  /**
   * Apply deterministic mechanical state (slider-crank, 2:1 DOHC, valves/springs, spark arc, 140 voxel particles)
   */
  applyMechState(st, timeSec) {
    const crankDeg = ((st.crankDeg % 720) + 720) % 720;
    const crankRad = Number.isFinite(st.crankRad) ? st.crankRad : (st.crankDeg * Math.PI) / 180.0;
    const camRad = Number.isFinite(st.camRad) ? st.camRad : crankRad * 0.5; // exact 2:1 reduction ratio

    // 1. Crankshaft clockwise rotation (-crankRad)
    this.crankshaftGroup.rotation.z = -crankRad;

    // 2. Exact slider-crank kinematics (no approximation)
    const R = ENGINE_SPEC.crankRadius;
    const L = ENGINE_SPEC.rodLength;
    const px = R * Math.sin(crankRad);
    const py = ENGINE_SPEC.crankCenterY + R * Math.cos(crankRad);
    const yPin = py + Math.sqrt(Math.max(1e-6, L * L - px * px));
    const rodAngle = Math.atan2(px, yPin - py);

    this.pistonGroup.position.set(0, yPin, 0);
    this.conRodGroup.position.set(px, py, 0);
    this.conRodGroup.rotation.z = rodAngle;

    // 3. DOHC camshaft rotation (nose points straight down along -Y at peak lift angle to depress valve)
    const intakeOffset = (ENGINE_SPEC.intakePeakCrankDeg * 0.5 * Math.PI) / 180.0;
    const exhaustOffset = (ENGINE_SPEC.exhaustPeakCrankDeg * 0.5 * Math.PI) / 180.0;
    this.intakeCamGroup.rotation.z = -camRad + intakeOffset;
    this.exhaustCamGroup.rotation.z = -camRad + exhaustOffset;

    // 4. 2:1 timing sprockets & synchronized chain rotation
    this.crankSprocket.rotation.z = -crankRad;
    this.intakeSprocket.rotation.z = -camRad;
    this.exhaustSprocket.rotation.z = -camRad;

    const beltAdvance = ((crankRad * ENGINE_SPEC.crankSprocketR) / this.timingCurveLen) % 1.0;
    const tmpPt = new THREE.Vector3();
    for (let i = 0; i < this.chainLinks.length; i++) {
      const link = this.chainLinks[i];
      const u = ((link.userData.baseU + beltAdvance) % 1.0 + 1.0) % 1.0;
      this.timingCurve.getPointAt(u, tmpPt);
      link.position.copy(tmpPt);
    }

    // 5. Intake/exhaust valve lift and blue coil spring compression
    const inLift = clamp(st.intakeValveLift || 0, 0, ENGINE_SPEC.maxValveLift);
    const exLift = clamp(st.exhaustValveLift || 0, 0, ENGINE_SPEC.maxValveLift);

    this.intakeValveGroup.position.y = ENGINE_SPEC.combustionRoofY - inLift;
    this.exhaustValveGroup.position.y = ENGINE_SPEC.combustionRoofY - exLift;

    const springL0 = 1.65;
    this.intakeSpringGroup.scale.y = Math.max(0.45, (springL0 - inLift) / springL0);
    this.exhaustSpringGroup.scale.y = Math.max(0.45, (springL0 - exLift) / springL0);

    // 6. Spark plug electric arc spark
    const spark = clamp(st.sparkIntensity || 0, 0, 1);
    this.sparkArcGroup.visible = spark > 0.05;
    this.sparkLight.intensity = spark * 5.8;
    if (spark > 0.05) {
      const pulse = 0.75 + 0.55 * Math.abs(Math.sin(timeSec * 42.0 + crankDeg * 0.6));
      this.sparkCoreMesh.scale.setScalar(0.85 + spark * 0.75 * pulse);
      for (let i = 0; i < this.sparkBolts.length; i++) {
        const b = this.sparkBolts[i];
        const a = (i / this.sparkBolts.length) * Math.PI * 2 + timeSec * 19.0;
        const rad = (0.24 + 0.42 * ((i * 37) % 10) / 10) * (0.55 + 0.65 * spark);
        b.position.set(
          Math.cos(a) * rad,
          Math.sin(a) * rad * 0.75 - 0.08,
          Math.sin(a * 2.1) * 0.22
        );
        b.scale.setScalar(0.55 + 0.65 * spark);
      }
    }

    // 7. Combustion chamber point light
    const comb = clamp(st.combustionIntensity || 0, 0, 1);
    const pistonCrownY = yPin + ENGINE_SPEC.pistonCrownOffset;
    this.combustionLight.position.set(0, lerp(4.85, (4.95 + pistonCrownY) * 0.5, 0.5), 1.35);
    this.combustionLight.intensity = comb * 6.8;

    // 8. 140 voxel particles (per-stroke physical flow/compression/flame/exhaust)
    this._updateParticles(crankDeg, pistonCrownY, spark, comb, timeSec);
  }

  _updateParticles(crankDeg, pistonCrownY, spark, comb, timeSec) {
    const roofY = ENGINE_SPEC.combustionRoofY - 0.16;
    const floorY = pistonCrownY + 0.16;
    const chamberH = Math.max(0.35, roofY - floorY);
    const maxR = ENGINE_SPEC.boreInnerR - 0.28;

    const isIntake = crankDeg < 180;
    const isCompress = crankDeg >= 180 && crankDeg < 360;
    const isPower = crankDeg >= 360 && crankDeg < 540;

    for (let i = 0; i < this.particles.length; i++) {
      const m = this.particles[i];
      const u = m.userData;

      if (isIntake) {
        // Intake stroke (0..180°): swirls in from left intake port through intake valve into expanding cylinder
        const p = crankDeg / 180.0;
        const travel = (p * 1.45 - u.streamSlot * 0.72 + 1.0) % 1.15;
        if (travel < 0.36) {
          // Inside intake port runner (-5.1 -> -1.35)
          const k = travel / 0.36;
          const x = lerp(-5.05, ENGINE_SPEC.intakeValveX, k);
          const y = lerp(6.22, 5.15, k) + Math.sin(u.phase + k * 5.0) * 0.24;
          const z = u.zBias * 0.42;
          m.position.set(x, y, z);
          m.material = u.idx % 3 === 0 ? this.mat.mistCyan : this.mat.mistBlue;
          m.scale.setScalar(u.scaleBase * 0.92);
        } else {
          // Tumble swirl charging inside cylinder
          const k = clamp((travel - 0.36) / 0.79);
          const ang = u.angle0 + p * u.swirlSpeed * 3.8 + timeSec * 1.2;
          const rad = maxR * u.rNorm * lerp(0.35, 0.95, k);
          const x = lerp(ENGINE_SPEC.intakeValveX * 0.65, Math.cos(ang) * rad, k);
          const y = lerp(roofY - 0.1, floorY + u.yNorm * chamberH, k);
          const z = Math.sin(ang) * rad * 0.58;
          m.position.set(x, clamp(y, floorY, roofY), clamp(z, -1.25, 1.15));
          m.material = u.idx % 2 === 0 ? this.mat.mistBlue : this.mat.mistCyan;
          m.scale.setScalar(u.scaleBase * (0.78 + 0.32 * p));
        }
        m.visible = true;
      } else if (isCompress) {
        // Compression stroke (180..360°): both valves sealed, particles crowd as volume shrinks (keep cyan/blue, slight heating near end)
        const p = (crankDeg - 180.0) / 180.0;
        const ang = u.angle0 + (1.8 + p * 4.5) * u.swirlSpeed;
        const rad = maxR * u.rNorm * lerp(0.95, 0.86, p);
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad * 0.62;
        const y = floorY + u.yNorm * chamberH;
        m.position.set(x, clamp(y, floorY, roofY), clamp(z, -1.2, 1.15));

        if (p > 0.86 && u.idx % 5 === 0) {
          m.material = this.mat.compressGold;
        } else if (p > 0.45 && u.idx % 2 === 0) {
          m.material = this.mat.mistCyan;
        } else {
          m.material = this.mat.mistBlue;
        }
        m.scale.setScalar(u.scaleBase * lerp(0.88, 1.02, p));
        m.visible = true;
      } else if (isPower) {
        // Power stroke (360..540°): flame front expands gradually from spark plug tip (0, 4.98) (unburned mix stays blue/cyan!)
        const p = (crankDeg - 360.0) / 180.0;
        const pIgn = clamp((crankDeg - 364.0) / 48.0);
        const flameFront = Math.pow(pIgn, 0.85) * 1.45;
        const ang = u.angle0 + p * u.swirlSpeed * 5.2;
        const rad = maxR * u.rNorm * lerp(0.88, 1.0, p);
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad * 0.66;
        const y = floorY + u.yNorm * chamberH;
        const distFromPlug = Math.hypot(x, (roofY - y) * 0.8) / 2.55;

        m.position.set(x, clamp(y, floorY, roofY), clamp(z, -1.25, 1.25));

        if (distFromPlug < flameFront && pIgn > 0.01) {
          const coreThresh = clamp(0.62 - p * 0.52);
          if (distFromPlug < coreThresh && comb > 0.18) {
            m.material = this.mat.fireCore;
            m.scale.setScalar(u.scaleBase * (1.22 + 0.45 * comb));
          } else if (p < 0.55 || u.idx % 2 === 0) {
            m.material = this.mat.fireMid;
            m.scale.setScalar(u.scaleBase * (1.08 + 0.3 * comb));
          } else {
            m.material = this.mat.fireOuter;
            m.scale.setScalar(u.scaleBase * 1.02);
          }
          m.visible = true;
        } else {
          // Unburned compressed mixture ahead of flame front: stays blue/cyan for high contrast against cyan-white electric arc!
          m.material = u.idx % 2 === 0 ? this.mat.mistBlue : this.mat.mistCyan;
          // Slightly shrink/hide particles obstructing the front of the electrode right around spark discharge to maximize arc visibility
          const nearArcFront = spark > 0.15 && distFromPlug < 0.36 && z > 0.1;
          m.scale.setScalar(u.scaleBase * (nearArcFront ? 0.32 : 0.86));
          m.visible = !nearArcFront;
        }
      } else {
        // Exhaust stroke (540..720°): rising piston expels gas rapidly through exhaust valve out right exhaust port (+X)
        const p = (crankDeg - 540.0) / 180.0;
        const exitFlow = p * 1.55 - (1.0 - u.streamSlot) * 0.68;
        if (exitFlow > 0.15) {
          // Outflow through exhaust port (X: +1.35 -> +5.8)
          const k = clamp((exitFlow - 0.15) / 0.85);
          const x = lerp(ENGINE_SPEC.exhaustValveX, 5.85, k);
          const y = lerp(5.15, 6.32, k) + Math.sin(u.phase + k * 7.0) * 0.28;
          const z = u.zBias * 0.48;
          m.position.set(x, y, z);
          m.material = k < 0.45 && u.idx % 2 === 0 ? this.mat.exhaustOrange : this.mat.exhaustSmoke;
          m.scale.setScalar(u.scaleBase * lerp(1.05, 0.72, k));
        } else {
          // Residual exhaust gas inside cylinder being pushed up toward right exhaust valve
          const ang = u.angle0 + p * u.swirlSpeed * 3.0;
          const rad = maxR * u.rNorm * lerp(0.95, 0.65, p);
          const x = lerp(Math.cos(ang) * rad, ENGINE_SPEC.exhaustValveX * 0.75, p * 0.65);
          const y = floorY + u.yNorm * chamberH;
          const z = Math.sin(ang) * rad * 0.55;
          m.position.set(clamp(x, -maxR, maxR), clamp(y, floorY, roofY), clamp(z, -1.2, 1.1));
          m.material = u.idx % 3 === 0 ? this.mat.exhaustOrange : this.mat.exhaustSmoke;
          m.scale.setScalar(u.scaleBase * 0.96);
        }
        m.visible = true;
      }
    }
  }
}
