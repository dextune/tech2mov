import * as THREE from '../../../../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  clamp,
  createStandardPalette,
  lerp,
  mulberry32,
} from '../../../../core/engine/cutawayUtils.js';

/**
 * Locked Hydroelectric Dam Geometry Contract (1 world unit = 8.0 m)
 * - Reservoir surface Y = +9.0, Tailrace surface Y = -3.5 -> dY = 12.5 units = 100 m net head
 * - Francis Turbine centered at (+6.2, -3.5, 0.0) (Hs = 0 m zero-submergence cavitation-safe setting)
 * - Diverging Draft Tube exit centered at (+11.2, -5.6, 0.0), R_exit = 1.35 -> top lip Y = -4.25 < -3.50 (6 m submerged)
 * - 13-blade Francis runner (r = 1.25), 8 CW-pitched wicket gates (r_pivot = 1.95, half-chord = 0.34, r_min = 1.704)
 * - 24-pole synchronous generator rotor (pole tip r = 1.95) inside cutaway copper stator (R_in = 2.30, air gap = 0.35)
 */
export const DAM_GEOM = {
  RESERVOIR_SURFACE_Y: 9.0,
  TAILRACE_SURFACE_Y: -3.5,
  BEDROCK_Y: -7.2,
  DAM_UPSTREAM_X: -2.6,
  DAM_CREST_X: -1.1,
  DAM_CREST_Y: 9.8,
  DAM_TOE_X: 2.6,
  SPILLWAY_SILL_Y: 7.4,

  TURB_X: 6.2,
  TURB_Y: -3.5,
  GEN_X: 6.2,
  GEN_Y: 2.6,

  PENSTOCK_R_IN: 0.85,
  PENSTOCK_R_OUT: 1.10,

  SCROLL_R_IN: 2.45,
  SCROLL_R_OUT: 2.85,
  WICKET_PIVOT_R: 1.95,
  WICKET_HALF_CHORD: 0.34,
  WICKET_COUNT: 8,
  RUNNER_R: 1.25,
  RUNNER_BLADES: 13,

  DRAFT_R_IN: 1.05,
  DRAFT_R_EXIT: 1.35,
  DRAFT_EXIT_X: 11.2,
  DRAFT_EXIT_Y: -5.6,

  SHAFT_R: 0.42,
  ROTOR_CORE_R: 1.55,
  ROTOR_TIP_R: 1.95,
  ROTOR_POLES: 24,
  STATOR_R_IN: 2.30,
  STATOR_R_OUT: 2.95,
};

/**
 * Create a vertical-axis (+Y) annular cutaway cylinder whose +Z front face is open.
 * - Uses Three.js CylinderGeometry theta convention: x = r*sin(theta), z = r*cos(theta).
 * - Leaving theta in [0.42*PI, 1.58*PI] keeps the -Z back wall intact and opens +Z toward the camera.
 */
function createVerticalCutawayRing(innerR, outerR, height, thetaStart = Math.PI * 0.42, thetaLength = Math.PI * 1.16, segs = 20) {
  const shape = new THREE.Shape();
  // Shape lives in XY; after rotateX(-PI/2), shape +X -> world +X and shape +Y -> world -Z.
  // So angles in [-0.08*PI, 1.08*PI] put the wall on the -Z back side and leave +Z front completely open!
  const a0 = -Math.PI * 0.08;
  const a1 = Math.PI * 1.08;
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / segs;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height / 2, 0);
  return geo;
}

/**
 * Create a +Z-open cutaway pipe along an arbitrary 3D segment p0 -> p1 with optional linear radius taper.
 */
function createOpenCutawaySegment(p0, p1, rIn0, rOut0, rIn1, rOut1, segs = 12) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const forward = dir.clone().normalize();

  // Pick a cross-section basis where local +Z points roughly toward world +Z so we cut the front face open
  let sideZ = new THREE.Vector3(0, 0, 1);
  if (Math.abs(forward.dot(sideZ)) > 0.92) {
    sideZ.set(0, 1, 0);
  }
  const sideU = new THREE.Vector3().crossVectors(sideZ, forward).normalize();
  const sideV = new THREE.Vector3().crossVectors(forward, sideU).normalize();
  // Ensure sideV has positive world +Z component so front face stays open
  if (sideV.z < 0) {
    sideV.negate();
    sideU.negate();
  }

  // Keep back arc around -sideV (angles from -0.05*PI through -PI/2 to -0.95*PI? Wait: angle phi where u = cos, v = sin)
  // Back wall is v <= 0 -> phi in [PI*0.92, PI*2.08] (spans -sideU -> -sideV -> +sideU, leaving +sideV / +Z open!)
  const aStart = Math.PI * 0.90;
  const aEnd = Math.PI * 2.10;

  const positions = [];
  const indices = [];

  const pushRing = (center, rIn, rOut) => {
    const base = positions.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = aStart + ((aEnd - aStart) * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ox = center.x + (sideU.x * ca + sideV.x * sa) * rOut;
      const oy = center.y + (sideU.y * ca + sideV.y * sa) * rOut;
      const oz = center.z + (sideU.z * ca + sideV.z * sa) * rOut;
      positions.push(ox, oy, oz);
    }
    for (let i = 0; i <= segs; i++) {
      const a = aStart + ((aEnd - aStart) * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ix = center.x + (sideU.x * ca + sideV.x * sa) * rIn;
      const iy = center.y + (sideU.y * ca + sideV.y * sa) * rIn;
      const iz = center.z + (sideU.z * ca + sideV.z * sa) * rIn;
      positions.push(ix, iy, iz);
    }
    return base;
  };

  const b0 = pushRing(p0, rIn0, rOut0);
  const b1 = pushRing(p1, rIn1, rOut1);
  const stride = segs + 1;

  for (let i = 0; i < segs; i++) {
    // Outer wall
    const o00 = b0 + i;
    const o01 = b0 + i + 1;
    const o10 = b1 + i;
    const o11 = b1 + i + 1;
    indices.push(o00, o10, o01, o01, o10, o11);

    // Inner wall (reversed winding)
    const i00 = b0 + stride + i;
    const i01 = b0 + stride + i + 1;
    const i10 = b1 + stride + i;
    const i11 = b1 + stride + i + 1;
    indices.push(i00, i01, i10, i01, i11, i10);
  }

  // Two cutaway wall lips (at i = 0 and i = segs) so the wall thickness is crisp and solid!
  const c0o0 = b0;
  const c0i0 = b0 + stride;
  const c0o1 = b1;
  const c0i1 = b1 + stride;
  indices.push(c0o0, c0i0, c0o1, c0i0, c0i1, c0o1);

  const c1o0 = b0 + segs;
  const c1i0 = b0 + stride + segs;
  const c1o1 = b1 + segs;
  const c1i1 = b1 + stride + segs;
  indices.push(c1o0, c1o1, c1i0, c1i0, c1o1, c1i1);

  // End caps at p0 and p1
  for (let i = 0; i < segs; i++) {
    indices.push(b0 + i, b0 + i + 1, b0 + stride + i);
    indices.push(b0 + i + 1, b0 + stride + i + 1, b0 + stride + i);
    indices.push(b1 + i, b1 + stride + i, b1 + i + 1);
    indices.push(b1 + i + 1, b1 + stride + i, b1 + stride + i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class HydroelectricDamScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1420);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;

    this.mats = this._createMaterials();
    this._setupLights();
    this._buildBedrockAndWaters();
    this._buildGravityDamAndSpillway();
    this._buildIntakeAndPenstock();
    this._buildPowerhouseAndFrancisTurbine();
    this._buildSynchronousGenerator();
    this._buildTransformerAndGrid();
    this._buildParticles();
    this._registerAnchors();
  }

  _createMaterials() {
    const base = createStandardPalette(THREE);
    return {
      ...base,
      bedrock: new THREE.MeshLambertMaterial({ color: 0x242c38 }),
      concreteDark: new THREE.MeshLambertMaterial({ color: 0x566272 }),
      concreteMid: new THREE.MeshLambertMaterial({ color: 0x768496 }),
      concreteLight: new THREE.MeshLambertMaterial({ color: 0x9aa8ba }),
      concreteCut: new THREE.MeshLambertMaterial({ color: 0x627082 }),
      penstockShell: new THREE.MeshLambertMaterial({ color: 0x3b485c, side: THREE.DoubleSide }),
      penstockRim: new THREE.MeshLambertMaterial({ color: 0x8ea2ba, side: THREE.DoubleSide }),
      waterSurface: new THREE.MeshBasicMaterial({ color: 0x58e4ff }),
      waterUpper: new THREE.MeshLambertMaterial({ color: 0x26a6e6, emissive: 0x062840 }),
      waterMid: new THREE.MeshLambertMaterial({ color: 0x1678be, emissive: 0x041d34 }),
      waterDeep: new THREE.MeshLambertMaterial({ color: 0x0c4c86, emissive: 0x03142a }),
      waterAbyss: new THREE.MeshLambertMaterial({ color: 0x08315c, emissive: 0x020c1c }),
      tailraceWater: new THREE.MeshLambertMaterial({ color: 0x1a7ec2, emissive: 0x052038 }),
      pressureBar: new THREE.MeshBasicMaterial({ color: 0x48f0ff }),
      poleNorth: new THREE.MeshLambertMaterial({ color: 0xe6523a, emissive: 0x2a0804 }),
      poleSouth: new THREE.MeshLambertMaterial({ color: 0x3b8eff, emissive: 0x061b38 }),
      statorCopper: new THREE.MeshLambertMaterial({ color: 0xec864b, emissive: 0x3a1804 }),
      statorCore: new THREE.MeshLambertMaterial({ color: 0x3b4658 }),
      electricPulse: new THREE.MeshBasicMaterial({ color: 0xffe44d }),
      electricCore: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      porcelain: new THREE.MeshLambertMaterial({ color: 0xd8e4f0 }),
      waterParticleBright: new THREE.MeshBasicMaterial({ color: 0x8ef8ff }),
      waterParticleMid: new THREE.MeshBasicMaterial({ color: 0x38d2ff }),
      waterParticleCalm: new THREE.MeshBasicMaterial({ color: 0x4ca4ff }),
    };
  }

  _setupLights() {
    this.scene.add(new THREE.AmbientLight(0xd8e8ff, 0.72));

    const key = new THREE.DirectionalLight(0xfff6e8, 1.08);
    key.position.set(16, 24, 26);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x6ab4ff, 0.45);
    fill.position.set(-18, -6, 14);
    this.scene.add(fill);

    this.turbLight = new THREE.PointLight(0x38e8ff, 1.1, 14);
    this.turbLight.position.set(DAM_GEOM.TURB_X, DAM_GEOM.TURB_Y, 2.8);
    this.scene.add(this.turbLight);

    this.genLight = new THREE.PointLight(0xffd23a, 1.2, 16);
    this.genLight.position.set(DAM_GEOM.GEN_X, DAM_GEOM.GEN_Y, 3.2);
    this.scene.add(this.genLight);
  }

  _buildBedrockAndWaters() {
    // Bedrock foundation slab across full scene with subtle stratified rock bands for 9:16 grounding
    const bedGeo = new THREE.BoxGeometry(25.2, 2.4, 6.4);
    const bed = new THREE.Mesh(bedGeo, this.mats.bedrock);
    bed.position.set(0.4, DAM_GEOM.BEDROCK_Y - 1.2, -1.6);
    this.root.add(bed);

    const subBed = new THREE.Mesh(
      new THREE.BoxGeometry(25.2, 2.2, 6.0),
      new THREE.MeshLambertMaterial({ color: 0x1a212c })
    );
    subBed.position.set(0.4, DAM_GEOM.BEDROCK_Y - 3.5, -1.7);
    this.root.add(subBed);

    // Upstream reservoir stratified depth volume (X: -11.6 .. -2.6, Y: -7.2 .. +9.0)
    const resW = 9.0;
    const resX = -7.1;
    const strata = [
      { y0: 5.2, y1: 8.85, mat: this.mats.waterUpper },
      { y0: 1.0, y1: 5.2, mat: this.mats.waterMid },
      { y0: -3.2, y1: 1.0, mat: this.mats.waterDeep },
      { y0: -7.2, y1: -3.2, mat: this.mats.waterAbyss },
    ];
    for (const s of strata) {
      const h = s.y1 - s.y0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(resW, h, 3.8), s.mat);
      m.position.set(resX, (s.y0 + s.y1) * 0.5, -1.75);
      this.root.add(m);
    }

    // Bright reservoir surface cap + animated wave voxels
    const surf = new THREE.Mesh(new THREE.BoxGeometry(resW, 0.24, 3.9), this.mats.waterSurface);
    surf.position.set(resX, DAM_GEOM.RESERVOIR_SURFACE_Y - 0.12, -1.75);
    this.root.add(surf);

    this.waveVoxels = [];
    const waveGeo = new THREE.BoxGeometry(0.65, 0.16, 0.45);
    for (let i = 0; i < 12; i++) {
      const w = new THREE.Mesh(waveGeo, this.mats.waterSurface);
      const wx = -11.1 + i * 0.75;
      w.position.set(wx, DAM_GEOM.RESERVOIR_SURFACE_Y + 0.05, 0.15);
      w.userData = { baseX: wx, phase: i * 0.65 };
      this.root.add(w);
      this.waveVoxels.push(w);
    }

    // Hydrostatic linear-depth pressure indicator bars pushing against upstream dam face (P = rho * g * h)
    this.pressureBars = [];
    const depthsY = [7.2, 4.5, 1.5, -1.8, -5.0];
    for (let i = 0; i < depthsY.length; i++) {
      const y = depthsY[i];
      const depthFrac = (DAM_GEOM.RESERVOIR_SURFACE_Y - y) / (DAM_GEOM.RESERVOIR_SURFACE_Y - DAM_GEOM.BEDROCK_Y);
      const barLen = 0.7 + depthFrac * 3.8;
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.22, 0.22), this.mats.pressureBar);
      shaft.position.set(-barLen * 0.5 - 0.35, 0, 0);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 4), this.mats.pressureBar);
      head.rotation.z = -Math.PI / 2;
      head.position.set(-0.22, 0, 0);
      g.add(shaft, head);
      g.position.set(DAM_GEOM.DAM_UPSTREAM_X - 0.18, y, 0.35);
      g.userData = { baseX: DAM_GEOM.DAM_UPSTREAM_X - 0.18, phase: i * 0.5 };
      this.root.add(g);
      this.pressureBars.push(g);
    }

    // Downstream calm Tailrace channel (X: +5.2 .. +12.8, Y: -7.2 .. -3.5)
    // Back water volume sits behind the cutaway draft tube; thin translucent-like surface strip at Y = -3.5
    const tailBack = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.7, 2.2), this.mats.tailraceWater);
    tailBack.position.set(9.0, -5.35, -2.55);
    this.root.add(tailBack);

    // Side downstream river fill past draft tube exit (X: +11.1 .. +12.8)
    const tailExit = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.7, 3.6), this.mats.tailraceWater);
    tailExit.position.set(11.95, -5.35, -1.7);
    this.root.add(tailExit);

    // Tailrace water surface datum line at Y = -3.5 (clearly ABOVE draft tube top lip Y = -4.25!)
    const tailSurf = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 2.8), this.mats.waterSurface);
    tailSurf.position.set(9.9, DAM_GEOM.TAILRACE_SURFACE_Y - 0.09, -1.35);
    this.root.add(tailSurf);

    // Subtle foreground water level marker strip along X: 9.2..12.8 at Z = +0.55 so submergence reads cleanly
    const tailDatum = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.25), this.mats.waterSurface);
    tailDatum.position.set(10.9, DAM_GEOM.TAILRACE_SURFACE_Y - 0.05, 0.55);
    this.root.add(tailDatum);
  }

  _buildGravityDamAndSpillway() {
    // Triangular concrete gravity dam cross-section extruded behind the cutaway plane
    const damShape = new THREE.Shape();
    damShape.moveTo(DAM_GEOM.DAM_UPSTREAM_X, DAM_GEOM.BEDROCK_Y);
    damShape.lineTo(DAM_GEOM.DAM_TOE_X, DAM_GEOM.BEDROCK_Y);
    damShape.lineTo(DAM_GEOM.DAM_CREST_X, DAM_GEOM.DAM_CREST_Y);
    damShape.lineTo(DAM_GEOM.DAM_UPSTREAM_X, DAM_GEOM.DAM_CREST_Y);
    damShape.closePath();

    const damBackGeo = new THREE.ExtrudeGeometry(damShape, { depth: 2.3, bevelEnabled: false });
    damBackGeo.translate(0, 0, -3.7);
    const damBack = new THREE.Mesh(damBackGeo, this.mats.concreteMid);
    this.root.add(damBack);

    // Upper concrete crown block above intake (X: -2.6..-1.1, Y: +5.4..+9.8, Z: -1.4..+0.4)
    const upperBlock = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.4, 1.8), this.mats.concreteLight);
    upperBlock.position.set(-1.85, 7.6, -0.5);
    this.root.add(upperBlock);

    // Lower concrete wedge below penstock on the front cutaway plane so penstock reads carved through solid concrete
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(DAM_GEOM.DAM_UPSTREAM_X, DAM_GEOM.BEDROCK_Y);
    lowerShape.lineTo(DAM_GEOM.DAM_TOE_X, DAM_GEOM.BEDROCK_Y);
    lowerShape.lineTo(2.05, -4.6);
    lowerShape.lineTo(-2.6, 1.8);
    lowerShape.closePath();
    const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, { depth: 1.5, bevelEnabled: false });
    lowerGeo.translate(0, 0, -1.4);
    const lowerMesh = new THREE.Mesh(lowerGeo, this.mats.concreteCut);
    this.root.add(lowerMesh);

    // Crest roadway parapet & deck trim
    const crestDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 3.8), this.mats.concreteLight);
    crestDeck.position.set(-1.85, DAM_GEOM.DAM_CREST_Y + 0.18, -1.6);
    this.root.add(crestDeck);

    // Recessed Spillway Ogee Crest Sill (Y = +7.4 < +9.0 reservoir) + closed radial Tainter Gate
    const spillwayGroup = new THREE.Group();
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.3), this.mats.concreteDark);
    sill.position.set(-1.55, DAM_GEOM.SPILLWAY_SILL_Y - 0.25, 0.25);
    spillwayGroup.add(sill);

    // Radial Tainter gate skin plate (spanning Y = +7.4..+9.4, holding back +9.0 water!)
    const gateSkin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.0, 1.15), this.mats.steelDark);
    gateSkin.position.set(-1.88, 8.4, 0.35);
    spillwayGroup.add(gateSkin);

    const gateTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.18), this.mats.activeRed);
    gateTrim.position.set(-1.88, 9.25, 0.35);
    spillwayGroup.add(gateTrim);

    // Tainter gate trunnion radial arms
    for (const dy of [-0.55, 0.55]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.14), this.mats.steelMid);
      arm.position.set(-1.42, 8.35 + dy * 0.45, 0.72);
      arm.rotation.z = -dy * 0.42;
      spillwayGroup.add(arm);
    }
    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.45, 8), this.mats.brass);
    trunnion.rotation.x = Math.PI / 2;
    trunnion.position.set(-0.98, 8.35, 0.72);
    spillwayGroup.add(trunnion);
    this.root.add(spillwayGroup);
  }

  _buildIntakeAndPenstock() {
    // Intake trash rack bars at upstream opening (X = -2.68, Y: +2.6 .. +4.6)
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.0, 0.10), this.mats.steelDark);
      bar.position.set(-2.68, 3.6, -0.75 + i * 0.5);
      this.root.add(bar);
    }

    // Vertical intake isolation gate slot & gate (parked fully open at gateLift = 1.0 during continuous generation)
    const slotGuide = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.35), this.mats.standDark);
    slotGuide.position.set(-2.35, 5.2, -0.85);
    this.root.add(slotGuide);

    this.intakeGateGroup = new THREE.Group();
    const gateBody = new THREE.Mesh(new THREE.BoxGeometry(0.30, 1.9, 1.05), this.mats.activeRed);
    const gateRib = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.25, 1.08), this.mats.steelLight);
    gateRib.position.set(0, -0.78, 0);
    const gateStem = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 2.6, 8), this.mats.steelBright);
    gateStem.position.set(0, 2.1, 0);
    this.intakeGateGroup.add(gateBody, gateRib, gateStem);
    this.intakeGateGroup.position.set(-2.35, 5.65, 0.0);
    this.root.add(this.intakeGateGroup);

    // Pressurized steel penstock:
    // Leg 1: Intake bellmouth (-2.5, +3.6, 0.0) -> lower elbow (+3.2, -3.5, -2.25)
    const pIntake = new THREE.Vector3(-2.55, 3.6, 0.0);
    const pElbow = new THREE.Vector3(3.2, -3.5, -2.25);
    // Leg 2: Horizontal -Z tangential scroll feeder (+3.2, -3.5, -2.25) -> (+4.65, -3.5, -2.25)
    // Stops at X = +4.65 so its +Z wall never pokes inside scroll R_in (2.45)!
    const pScrollIn = new THREE.Vector3(4.65, -3.5, -2.25);

    const leg1Geo = createOpenCutawaySegment(
      pIntake,
      pElbow,
      DAM_GEOM.PENSTOCK_R_IN,
      DAM_GEOM.PENSTOCK_R_OUT,
      DAM_GEOM.PENSTOCK_R_IN,
      DAM_GEOM.PENSTOCK_R_OUT,
      12
    );
    this.root.add(new THREE.Mesh(leg1Geo, this.mats.penstockShell));

    // Inner water core fill along Leg 1 so conduit reads pressurized & full
    const waterLeg1Geo = createOpenCutawaySegment(
      pIntake,
      pElbow,
      0.05,
      DAM_GEOM.PENSTOCK_R_IN - 0.03,
      0.05,
      DAM_GEOM.PENSTOCK_R_IN - 0.03,
      10
    );
    this.root.add(new THREE.Mesh(waterLeg1Geo, this.mats.waterMid));

    // Reinforcing steel rib flanges along inclined penstock
    const legDir = new THREE.Vector3().subVectors(pElbow, pIntake).normalize();
    const upVec = new THREE.Vector3(0, 1, 0);
    const ribQuat = new THREE.Quaternion().setFromUnitVectors(upVec, legDir);
    for (const frac of [0.18, 0.42, 0.66, 0.88]) {
      const pos = new THREE.Vector3().lerpVectors(pIntake, pElbow, frac);
      const flange = new THREE.Mesh(
        new THREE.TorusGeometry(DAM_GEOM.PENSTOCK_R_OUT + 0.04, 0.09, 6, 14, Math.PI * 1.25),
        this.mats.steelLight
      );
      flange.position.copy(pos);
      flange.quaternion.copy(ribQuat);
      flange.rotateX(Math.PI / 2);
      flange.rotateZ(Math.PI * 0.88);
      this.root.add(flange);
    }

    // Lower elbow collar + horizontal tangential feeder into back (-Z) of spiral scroll case
    const elbowSphere = new THREE.Mesh(
      new THREE.SphereGeometry(DAM_GEOM.PENSTOCK_R_OUT * 0.98, 10, 10),
      this.mats.penstockShell
    );
    elbowSphere.position.copy(pElbow);
    this.root.add(elbowSphere);

    const leg2Geo = createOpenCutawaySegment(
      pElbow,
      pScrollIn,
      DAM_GEOM.PENSTOCK_R_IN,
      DAM_GEOM.PENSTOCK_R_OUT,
      DAM_GEOM.PENSTOCK_R_IN,
      DAM_GEOM.PENSTOCK_R_OUT,
      10
    );
    this.root.add(new THREE.Mesh(leg2Geo, this.mats.penstockShell));
  }

  _buildPowerhouseAndFrancisTurbine() {
    const tx = DAM_GEOM.TURB_X;
    const ty = DAM_GEOM.TURB_Y;

    // Powerhouse architectural concrete back-wall & structural floors (Z back, +Z completely open)
    const phBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 12.6, 1.0), this.mats.standDark);
    phBack.position.set(tx + 0.1, 0.4, -3.5);
    this.root.add(phBack);

    // Generator hall floor deck separating turbine pit below from generator above
    const genFloor = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.42, 4.4), this.mats.concreteMid);
    genFloor.position.set(tx + 0.1, -0.35, -1.6);
    this.root.add(genFloor);

    // Powerhouse roof slab with crane rail accent
    const phRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.52, 4.6), this.mats.concreteLight);
    phRoof.position.set(tx + 0.1, 6.45, -1.5);
    this.root.add(phRoof);

    // Left & right powerhouse structural columns (tucked cleanly out of +Z view)
    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 12.6, 1.4), this.mats.concreteDark);
    colL.position.set(tx - 3.15, 0.4, -2.5);
    const colR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 12.6, 1.4), this.mats.concreteDark);
    colR.position.set(tx + 3.35, 0.4, -2.5);
    this.root.add(colL, colR);

    // 1) +Z-open Spiral Scroll Case housing (R_in = 2.45, R_out = 2.85, height = 1.95)
    const scrollGeo = createVerticalCutawayRing(DAM_GEOM.SCROLL_R_IN, DAM_GEOM.SCROLL_R_OUT, 1.95, 0, 0, 22);
    const scrollMesh = new THREE.Mesh(scrollGeo, this.mats.steelMid);
    scrollMesh.position.set(tx, ty, 0);
    this.root.add(scrollMesh);

    // Top & bottom spiral scroll cover rings (cutaway +Z open)
    const capGeo = createVerticalCutawayRing(DAM_GEOM.WICKET_PIVOT_R - 0.15, DAM_GEOM.SCROLL_R_OUT + 0.06, 0.22, 0, 0, 22);
    const scrollTop = new THREE.Mesh(capGeo, this.mats.steelLight);
    scrollTop.position.set(tx, ty + 1.04, 0);
    const scrollBot = new THREE.Mesh(capGeo, this.mats.steelDark);
    scrollBot.position.set(tx, ty - 1.04, 0);
    this.root.add(scrollTop, scrollBot);

    // Pressurized spiral water annulus backdrop inside scroll case
    const swirlWaterGeo = createVerticalCutawayRing(DAM_GEOM.RUNNER_R + 0.18, DAM_GEOM.SCROLL_R_IN - 0.04, 1.65, 0, 0, 20);
    const swirlWater = new THREE.Mesh(swirlWaterGeo, this.mats.waterMid);
    swirlWater.position.set(tx, ty, 0);
    this.root.add(swirlWater);

    // 2) 8 Pivoting Cyan Wicket Gates on ring r_pivot = 1.95 (half-chord = 0.34, CW-pitched swirl)
    this.wicketVanes = [];
    const vaneGeo = new THREE.BoxGeometry(DAM_GEOM.WICKET_HALF_CHORD * 2.0, 1.32, 0.19);
    const pinGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.62, 8);
    const leverGeo = new THREE.BoxGeometry(0.32, 0.14, 0.14);

    // Operating wicket gate actuator ring on top of scroll cover (rotates visibly as gates open!)
    this.wicketRingGroup = new THREE.Group();
    this.wicketRingGroup.position.set(tx, ty + 1.18, 0);
    const opRing = new THREE.Mesh(
      createVerticalCutawayRing(DAM_GEOM.WICKET_PIVOT_R - 0.12, DAM_GEOM.WICKET_PIVOT_R + 0.12, 0.16, 0, 0, 20),
      this.mats.cyanAccent
    );
    this.wicketRingGroup.add(opRing);
    this.root.add(this.wicketRingGroup);

    for (let i = 0; i < DAM_GEOM.WICKET_COUNT; i++) {
      // Distribute 8 vanes evenly around circle
      const phi = (i / DAM_GEOM.WICKET_COUNT) * Math.PI * 2 + Math.PI * 0.125;
      const pivot = new THREE.Group();
      pivot.position.set(
        tx + Math.cos(phi) * DAM_GEOM.WICKET_PIVOT_R,
        ty,
        Math.sin(phi) * DAM_GEOM.WICKET_PIVOT_R
      );

      const vane = new THREE.Mesh(vaneGeo, this.mats.cyanLock);
      const pin = new THREE.Mesh(pinGeo, this.mats.steelBright);
      const lever = new THREE.Mesh(leverGeo, this.mats.brass);
      lever.position.set(0.16, 0.84, 0);
      pivot.add(vane, pin, lever);

      pivot.userData = { baseTheta: -(phi + Math.PI / 2) };
      this.root.add(pivot);
      this.wicketVanes.push(pivot);
    }

    // 3) 13-Blade Francis Reaction Runner (r = 1.25, CW rotation.y = shaftAngle < 0)
    this.runnerGroup = new THREE.Group();
    this.runnerGroup.position.set(tx, ty, 0);

    // Runner upper crown + central streamlined nose cone
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.18, 0.42, 16), this.mats.steelBright);
    crown.position.y = 0.56;
    this.runnerGroup.add(crown);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.92, 14), this.mats.steelWhite);
    noseCone.rotation.x = Math.PI;
    noseCone.position.y = -0.35;
    this.runnerGroup.add(noseCone);

    // Lower runner shroud band
    const band = new THREE.Mesh(new THREE.TorusGeometry(DAM_GEOM.RUNNER_R - 0.08, 0.11, 6, 18), this.mats.steelLight);
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.58;
    this.runnerGroup.add(band);

    // 13 curved Francis hydrofoil blades (65 Hz -> +5.0 Hz forward CW at 30fps!)
    const bladeGeo = new THREE.BoxGeometry(0.68, 1.05, 0.10);
    for (let i = 0; i < DAM_GEOM.RUNNER_BLADES; i++) {
      const a = (i / DAM_GEOM.RUNNER_BLADES) * Math.PI * 2;
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = a;
      const blade = new THREE.Mesh(bladeGeo, i === 0 ? this.mats.brass : this.mats.steelWhite);
      blade.position.set(0.86, -0.02, 0);
      blade.rotation.y = -0.48; // swept reaction pitch matching CW torque
      blade.rotation.x = 0.32;  // mixed-flow axial downward deflection
      bladeWrap.add(blade);
      this.runnerGroup.add(bladeWrap);
    }

    // Bright brass/white phase marker stripe on runner crown (5 Hz sub-Nyquist CW indicator)
    const runnerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.22), this.mats.brass);
    runnerStripe.position.set(0.55, 0.72, 0);
    this.runnerGroup.add(runnerStripe);

    this.root.add(this.runnerGroup);

    // 4) Fully Submerged Diverging Elbow Draft Tube (+Z open)
    // Exits runner bottom (+6.2, -4.4) -> 90 deg elbow (+7.6, -5.6) -> submerged exit (+11.2, -5.6, R_exit=1.35)
    // Top lip = -5.6 + 1.35 = -4.25 < -3.50 tailrace surface!
    const draftPts = [
      { p: new THREE.Vector3(tx, ty - 0.90, 0.0), rIn: 1.05, rOut: 1.24 },
      { p: new THREE.Vector3(tx + 0.18, ty - 1.55, 0.0), rIn: 1.09, rOut: 1.28 },
      { p: new THREE.Vector3(tx + 0.72, ty - 1.98, 0.0), rIn: 1.15, rOut: 1.34 },
      { p: new THREE.Vector3(tx + 1.45, DAM_GEOM.DRAFT_EXIT_Y, 0.0), rIn: 1.20, rOut: 1.40 },
      { p: new THREE.Vector3(tx + 3.20, DAM_GEOM.DRAFT_EXIT_Y, 0.0), rIn: 1.28, rOut: 1.48 },
      { p: new THREE.Vector3(DAM_GEOM.DRAFT_EXIT_X, DAM_GEOM.DRAFT_EXIT_Y, 0.0), rIn: DAM_GEOM.DRAFT_R_EXIT, rOut: DAM_GEOM.DRAFT_R_EXIT + 0.20 },
    ];
    for (let i = 0; i < draftPts.length - 1; i++) {
      const a = draftPts[i];
      const b = draftPts[i + 1];
      const segGeo = createOpenCutawaySegment(a.p, b.p, a.rIn, a.rOut, b.rIn, b.rOut, 10);
      this.root.add(new THREE.Mesh(segGeo, this.mats.concreteDark));

      const wGeo = createOpenCutawaySegment(a.p, b.p, 0.05, a.rIn - 0.03, 0.05, b.rIn - 0.03, 8);
      this.root.add(new THREE.Mesh(wGeo, this.mats.waterDeep));
    }
  }

  _buildSynchronousGenerator() {
    const gx = DAM_GEOM.GEN_X;
    const gy = DAM_GEOM.GEN_Y;

    // 1) Rigid Vertical Steel Main Shaft (coupled 1:1 to runner) with high-contrast vertical keyway stripe
    this.shaftGroup = new THREE.Group();
    this.shaftGroup.position.set(gx, 0, 0);

    const shaftMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(DAM_GEOM.SHAFT_R, DAM_GEOM.SHAFT_R, 8.6, 12),
      this.mats.steelBright
    );
    shaftMesh.position.y = 0.75;
    this.shaftGroup.add(shaftMesh);

    // Contrasting vertical keyway stripe (5 Hz sub-Nyquist rotation proof on shaft!)
    const keyway = new THREE.Mesh(new THREE.BoxGeometry(0.18, 8.4, 0.18), this.mats.cyanLock);
    keyway.position.set(DAM_GEOM.SHAFT_R - 0.02, 0.75, 0);
    this.shaftGroup.add(keyway);

    // Coupling flange collar
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.34, 12), this.mats.steelMid);
    flange.position.y = -0.05;
    this.shaftGroup.add(flange);

    this.root.add(this.shaftGroup);

    // Stationary thrust bearing housing at generator floor
    const thrustHousing = new THREE.Mesh(
      createVerticalCutawayRing(0.56, 1.08, 0.65, 0, 0, 14),
      this.mats.steelDark
    );
    thrustHousing.position.set(gx, -0.02, 0);
    this.root.add(thrustHousing);

    // 2) 24-Pole Synchronous Magnetic Rotor (core r = 1.55, pole tip r = 1.95)
    this.rotorGroup = new THREE.Group();
    this.rotorGroup.position.set(gx, gy, 0);

    const rotorCore = new THREE.Mesh(
      new THREE.CylinderGeometry(DAM_GEOM.ROTOR_CORE_R, DAM_GEOM.ROTOR_CORE_R, 2.35, 24),
      this.mats.steelMid
    );
    this.rotorGroup.add(rotorCore);

    // 24 alternating salient N (coral red) / S (sky blue) pole shoes extending to exact r = 1.95
    const poleDepth = DAM_GEOM.ROTOR_TIP_R - DAM_GEOM.ROTOR_CORE_R; // 0.40
    const poleGeo = new THREE.BoxGeometry(poleDepth, 2.25, 0.24);
    for (let i = 0; i < DAM_GEOM.ROTOR_POLES; i++) {
      const a = (i / DAM_GEOM.ROTOR_POLES) * Math.PI * 2;
      const poleWrap = new THREE.Group();
      poleWrap.rotation.y = a;
      const pole = new THREE.Mesh(poleGeo, i % 2 === 0 ? this.mats.poleNorth : this.mats.poleSouth);
      pole.position.set(DAM_GEOM.ROTOR_CORE_R + poleDepth * 0.5, 0, 0);
      poleWrap.add(pole);
      this.rotorGroup.add(poleWrap);
    }

    // 2 bold contrasting spider arms (10 Hz < 15 Hz Nyquist) + 1 bright brass/white phase stripe (5 Hz < 15 Hz)
    // Guarantees unmistakable CW rotation in Act 3 REAL SPEED despite 60 Hz 24-pole strobe!
    const spiderBar = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.36, 0.42), this.mats.steelWhite);
    spiderBar.position.y = 1.28;
    this.rotorGroup.add(spiderBar);

    const phaseStripe = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.48, 0.52), this.mats.brass);
    phaseStripe.position.set(0.88, 1.32, 0);
    this.rotorGroup.add(phaseStripe);

    const phaseTip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.42, 0.32), this.mats.electricPulse);
    phaseTip.position.set(DAM_GEOM.ROTOR_TIP_R - 0.18, 0, 0);
    this.rotorGroup.add(phaseTip);

    // Top exciter cap
    const exciter = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 0.72, 12), this.mats.steelLight);
    exciter.position.y = 1.85;
    this.rotorGroup.add(exciter);

    this.root.add(this.rotorGroup);

    // 3) +Z-Open Cutaway Copper Stator (R_in = 2.30, R_out = 2.95 -> exact 0.35 air gap!)
    const statorCopperGeo = createVerticalCutawayRing(DAM_GEOM.STATOR_R_IN, DAM_GEOM.STATOR_R_IN + 0.30, 2.65, 0, 0, 24);
    this.statorCopperMesh = new THREE.Mesh(statorCopperGeo, this.mats.statorCopper);
    this.statorCopperMesh.position.set(gx, gy, 0);
    this.root.add(this.statorCopperMesh);

    const statorCoreGeo = createVerticalCutawayRing(DAM_GEOM.STATOR_R_IN + 0.30, DAM_GEOM.STATOR_R_OUT, 2.85, 0, 0, 24);
    const statorCoreMesh = new THREE.Mesh(statorCoreGeo, this.mats.statorCore);
    statorCoreMesh.position.set(gx, gy, 0);
    this.root.add(statorCoreMesh);

    // Stator top & bottom end-turn copper coil rings (+Z open)
    const endTurnGeo = createVerticalCutawayRing(DAM_GEOM.STATOR_R_IN - 0.02, DAM_GEOM.STATOR_R_IN + 0.42, 0.28, 0, 0, 24);
    const topCoil = new THREE.Mesh(endTurnGeo, this.mats.statorCopper);
    topCoil.position.set(gx, gy + 1.44, 0);
    const botCoil = new THREE.Mesh(endTurnGeo, this.mats.statorCopper);
    botCoil.position.set(gx, gy - 1.44, 0);
    this.root.add(topCoil, botCoil);
  }

  _buildTransformerAndGrid() {
    // Copper busbars connecting stator housing to step-up transformer
    const bus1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.16), this.mats.copper);
    bus1.position.set(9.1, 3.6, -0.3);
    const bus2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.16), this.mats.copper);
    bus2.position.set(9.1, 3.95, -0.3);
    this.root.add(bus1, bus2);

    // Concrete transformer pad on downstream powerhouse terrace
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 2.4), this.mats.concreteMid);
    pad.position.set(10.1, 3.25, -0.4);
    this.root.add(pad);

    // Step-up Transformer tank + cooling fins + 3 porcelain HV bushings
    const xfmrTank = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.9, 1.55), this.mats.steelDark);
    xfmrTank.position.set(10.1, 4.35, -0.4);
    this.root.add(xfmrTank);

    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 1.72), this.mats.steelMid);
      fin.position.set(9.45 + i * 0.42, 4.35, -0.4);
      this.root.add(fin);
    }

    for (let i = -1; i <= 1; i++) {
      const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 0.95, 8), this.mats.porcelain);
      bushing.position.set(9.65 + i * 0.44, 5.75, -0.3);
      bushing.rotation.z = -0.18;
      this.root.add(bushing);
    }

    // High-voltage transmission lines sweeping up & right to grid
    this.gridLines = [
      { p0: new THREE.Vector3(9.4, 6.2, -0.3), p1: new THREE.Vector3(12.5, 8.6, -0.3) },
      { p0: new THREE.Vector3(9.85, 6.2, -0.3), p1: new THREE.Vector3(12.5, 8.0, -0.3) },
      { p0: new THREE.Vector3(10.3, 6.2, -0.3), p1: new THREE.Vector3(12.5, 7.4, -0.3) },
    ];
    for (const line of this.gridLines) {
      const dir = new THREE.Vector3().subVectors(line.p1, line.p0);
      const len = dir.length();
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 6), this.mats.steelBright);
      wire.position.copy(line.p0).addScaledVector(dir, 0.5);
      wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      this.root.add(wire);
    }
  }

  _buildParticles() {
    const rng = mulberry32(100300);

    // 1) Continuous hydraulic water streamline voxels (reservoir -> penstock -> CW scroll -> runner -> diverging draft tube)
    this.waterParticles = [];
    const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const totalWater = 96;
    for (let i = 0; i < totalWater; i++) {
      const mat = i % 3 === 0 ? this.mats.waterParticleBright : i % 3 === 1 ? this.mats.waterParticleMid : this.mats.waterParticleCalm;
      const m = new THREE.Mesh(pGeo, mat);
      m.userData = {
        phaseOffset: i / totalWater,
        radialJitter: (rng() - 0.5) * 0.65,
        zJitter: (rng() - 0.5) * 0.45,
        lane: i % 4,
      };
      this.root.add(m);
      this.waterParticles.push(m);
    }

    // 2) Electric energy pulses streaming from copper stator -> busbars -> transformer -> HV grid lines
    this.electricPulses = [];
    const eGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(eGeo, i % 3 === 0 ? this.mats.electricCore : this.mats.electricPulse);
      m.userData = {
        phaseOffset: i / 24,
        lineIdx: i % 3,
      };
      this.root.add(m);
      this.electricPulses.push(m);
    }
  }

  _registerAnchors() {
    const tx = DAM_GEOM.TURB_X;
    const ty = DAM_GEOM.TURB_Y;
    const gx = DAM_GEOM.GEN_X;
    const gy = DAM_GEOM.GEN_Y;

    this.anchorReg.add('RESERVOIR', this.root, -7.2, 3.0, 0.3);
    this.anchorReg.add('GRAVITY_WALL', this.root, 0.1, -1.8, 0.5);
    this.anchorReg.add('SPILLWAY', this.root, -1.5, 8.4, 0.6);
    this.anchorReg.add('INTAKE_GATE', this.intakeGateGroup, 0.0, -0.1, 0.6);
    this.anchorReg.add('PENSTOCK', this.root, 0.5, -0.1, -0.3);
    this.anchorReg.add('SCROLL_CASE', this.root, tx - 2.2, ty, 0.6);
    this.anchorReg.add('WICKET_GATES', this.root, tx - 1.35, ty + 0.35, 1.45);
    this.anchorReg.add('FRANCIS_RUNNER', this.root, tx, ty, 1.15);
    this.anchorReg.add('DRAFT_TUBE', this.root, tx + 1.5, DAM_GEOM.DRAFT_EXIT_Y, 0.6);
    this.anchorReg.add('MAIN_SHAFT', this.root, gx, -0.5, 0.55);
    this.anchorReg.add('ROTOR_POLES', this.root, gx, gy + 0.2, 1.85);
    this.anchorReg.add('STATOR_COILS', this.root, gx + 2.45, gy, 0.8);
    this.anchorReg.add('POWERHOUSE', this.root, tx + 0.2, -0.6, 1.4);
    this.anchorReg.add('TRANSFORMER', this.root, 10.1, 5.2, 0.4);
    this.anchorReg.add('TAILRACE', this.root, 10.8, DAM_GEOM.TAILRACE_SURFACE_Y - 0.1, 0.6);
  }

  projectAnchor(name, camera, width, height) {
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }

  /**
   * Evaluate deterministic hydraulic path position for normalized progress s in [0, 1].
   * - [0.00, 0.12]: Reservoir funnel into intake bellmouth
   * - [0.12, 0.46]: Pressurized penstock (constant conduit speed v = Q/A, rising pressure!)
   * - [0.46, 0.66]: Tangential -Z entry -> CW spiral scroll & wicket gate acceleration!
   * - [0.66, 0.78]: Axial downward helical drop through 13-blade Francis runner
   * - [0.78, 1.00]: Expanding submerged elbow draft tube (visibly slows down for pressure recovery!)
   */
  _evalWaterPos(s, radialJitter, zJitter) {
    const tx = DAM_GEOM.TURB_X;
    const ty = DAM_GEOM.TURB_Y;

    if (s < 0.12) {
      const u = s / 0.12;
      return [
        lerp(-5.6, -2.55, u),
        lerp(4.6 + radialJitter * 1.6, 3.6 + radialJitter * 0.45, u),
        lerp(-0.4 + zJitter, zJitter * 0.4, u),
      ];
    }
    if (s < 0.46) {
      // Constant-diameter pressurized penstock: linear s -> constant conduit velocity!
      const u = (s - 0.12) / 0.34;
      const x = lerp(-2.55, 3.2, u);
      const y = lerp(3.6, ty, u) + radialJitter * 0.42;
      const z = lerp(0.0, -2.25, u) + zJitter * 0.38;
      return [x, y, z];
    }
    if (s < 0.66) {
      // Tangential -Z entry -> CW spiral around TURB_CENTER (-Z -> +X -> +Z -> -X = increasing angle!)
      const u = (s - 0.46) / 0.20;
      if (u < 0.22) {
        const uu = u / 0.22;
        return [lerp(3.2, tx, uu), ty + radialJitter * 0.32, -2.25 + zJitter * 0.22];
      }
      const uu = (u - 0.22) / 0.78;
      // Angle starts at -PI/2 (-Z back) and sweeps +1.55*PI CW (-Z -> +X -> +Z -> -X) while spiraling inward!
      const ang = -Math.PI * 0.5 + uu * Math.PI * 1.45;
      const rad = lerp(2.25, 1.12, uu);
      return [
        tx + Math.cos(ang) * rad,
        ty + radialJitter * 0.45 * (1 - uu * 0.4),
        Math.sin(ang) * rad,
      ];
    }
    if (s < 0.78) {
      // Axial downward turn through 13-blade Francis runner
      const u = (s - 0.66) / 0.12;
      const ang = Math.PI * 0.95 + u * Math.PI * 0.9;
      const rad = lerp(1.05, 0.65, u);
      return [
        tx + Math.cos(ang) * rad,
        lerp(ty, ty - 1.25, u),
        Math.sin(ang) * rad * 0.75,
      ];
    }
    // Diverging submerged elbow draft tube: quadratic ease-out slows exit velocity as cross-section expands!
    const uLin = (s - 0.78) / 0.22;
    const uSlow = 1.0 - Math.pow(1.0 - uLin, 1.55); // visibly decelerates as area widens!
    if (uSlow < 0.35) {
      const k = uSlow / 0.35;
      const bend = k * Math.PI * 0.5;
      const rBend = 1.25;
      return [
        tx + (1.0 - Math.cos(bend)) * rBend + radialJitter * 0.25,
        ty - 1.25 - Math.sin(bend) * 0.85 + radialJitter * 0.35,
        zJitter * 0.45,
      ];
    }
    const k = (uSlow - 0.35) / 0.65;
    const spread = lerp(0.55, 0.95, k);
    return [
      lerp(tx + 1.25, DAM_GEOM.DRAFT_EXIT_X + 1.1, k),
      DAM_GEOM.DRAFT_EXIT_Y + radialJitter * spread,
      zJitter * spread * 0.6,
    ];
  }

  applyMechState(mech, t) {
    const shaftAngle = Number(mech.shaftAngle || 0);
    const wicketOpen = clamp(mech.wicketOpen ?? 1.0, 0.45, 1.05);
    const gateLift = clamp(mech.gateLift ?? 1.0, 0.0, 1.05);
    const powerMw = clamp(mech.powerMw ?? 100.0, 0.0, 110.0);
    const powerFrac = clamp((powerMw - 40.0) / 60.0, 0.0, 1.0);
    const flowPhase = Number(mech.flowPhase || 0);
    const pressureHighlight = clamp(mech.pressureHighlight ?? 0.0, 0.0, 1.0);

    // 1) Rigid 1:1 CW rotation across Francis runner, vertical shaft, and 24-pole generator rotor
    this.runnerGroup.rotation.y = shaftAngle;
    this.shaftGroup.rotation.y = shaftAngle;
    this.rotorGroup.rotation.y = shaftAngle;

    // 2) Isolation intake gate position (parked fully open at gateLift = 1.0 during continuous generation)
    this.intakeGateGroup.position.y = lerp(3.6, 5.65, gateLift);

    // 3) 8 Cyan Wicket Gates pivot smoothly from 18 deg (wicketOpen = 0.50) to 50 deg (wicketOpen = 1.00)
    const openFrac = clamp((wicketOpen - 0.50) / 0.50, 0.0, 1.0);
    const openDeg = lerp(18.0, 50.0, openFrac);
    const openRad = (openDeg * Math.PI) / 180.0;
    for (const pivot of this.wicketVanes) {
      pivot.rotation.y = pivot.userData.baseTheta - openRad;
    }
    if (this.wicketRingGroup) {
      this.wicketRingGroup.rotation.y = -openFrac * 0.32;
    }

    // 4) Dynamic lighting & copper stator emissive intensity scaling directly with electrical powerMw!
    this.turbLight.intensity = 0.85 + powerFrac * 0.95;
    this.genLight.intensity = 0.65 + powerFrac * 1.85;
    this.mats.statorCopper.emissive.setRGB(
      0.16 + powerFrac * 0.42,
      0.06 + powerFrac * 0.20,
      0.01 + powerFrac * 0.03
    );

    // 5) Reservoir surface ripples & hydrostatic depth pressure arrows
    for (const w of this.waveVoxels) {
      w.position.y = DAM_GEOM.RESERVOIR_SURFACE_Y + 0.05 + Math.sin(t * 3.8 + w.userData.phase) * 0.09;
    }
    const pulseAmp = 0.06 + pressureHighlight * 0.16;
    for (const bar of this.pressureBars) {
      bar.position.x = bar.userData.baseX + Math.sin(t * 4.5 - bar.userData.phase) * pulseAmp;
      const sc = 0.92 + pressureHighlight * 0.16;
      bar.scale.set(sc, sc, 1);
    }

    // 6) Water streamline voxels along full hydraulic path (higher flow density & scale as wicketOpen rises!)
    const activeParticleRatio = lerp(0.68, 1.0, powerFrac);
    for (let i = 0; i < this.waterParticles.length; i++) {
      const m = this.waterParticles[i];
      const visible = (i / this.waterParticles.length) <= activeParticleRatio;
      m.visible = visible;
      if (!visible) continue;

      const s = (flowPhase + m.userData.phaseOffset) % 1.0;
      const [wx, wy, wz] = this._evalWaterPos(s, m.userData.radialJitter, m.userData.zJitter);
      m.position.set(wx, wy, wz);
      const sc = s > 0.78 ? 0.82 : 0.90 + powerFrac * 0.25;
      m.scale.setScalar(sc);
    }

    // 7) Golden electric energy pulses shooting from stator -> transformer -> HV grid lines
    const activeElecRatio = lerp(0.45, 1.0, powerFrac);
    for (let i = 0; i < this.electricPulses.length; i++) {
      const m = this.electricPulses[i];
      const visible = (i / this.electricPulses.length) <= activeElecRatio;
      m.visible = visible;
      if (!visible) continue;

      const u = (flowPhase * 1.85 + m.userData.phaseOffset) % 1.0;
      if (u < 0.30) {
        // Stator -> copper busbar -> transformer
        const k = u / 0.30;
        m.position.set(lerp(8.45, 9.85, k), lerp(3.6, 4.4, k), -0.2);
      } else {
        // Transformer bushings -> HV transmission lines
        const k = (u - 0.30) / 0.70;
        const line = this.gridLines[m.userData.lineIdx];
        m.position.lerpVectors(line.p0, line.p1, k);
      }
      const sc = 0.75 + powerFrac * 0.45;
      m.scale.setScalar(sc);
    }
  }
}
