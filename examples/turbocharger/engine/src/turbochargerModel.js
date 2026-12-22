/**
 * Single-Scroll Exhaust Turbocharger 3D Cutaway Model (v2.0 — Research & Gate 2 Verified)
 * - Machine Taxonomy: continuous-flow (radial-inflow turbine + backswept centrifugal compressor on one shaft)
 * - Unified Rotation Sign: d(shaftAngle)/dt < 0 (CW viewed from +X compressor inlet)
 * - Tangential Volutes: -Z rear downward exhaust inlet | +Z front upward boost outlet
 * - Compact CHRA (X in [-3.2, +3.2]): dual inner+outer oil-film fully-floating bronze sleeves (0.40x shaft speed)
 *   + compressor-end thrust bearing (X=+2.35) + open central vertical gravity oil drain (X=-0.6)
 * - Bottom-Hinged Internal Wastegate: pivot (-8.2, +2.2, 0), +36 deg CCW swings flapper -X into downpipe
 */
import * as THREE from '../../../../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  createCoilSpring,
  createCutawayTube,
  createStandardPalette,
  mulberry32,
} from '../../../../core/engine/cutawayUtils.js';

export const TURBO_GEOM = {
  shaftY: 0.0,
  shaftZ: 0.0,
  shaftRadius: 0.56,
  shaftMinX: -7.1,
  shaftMaxX: 7.1,
  chraHalfW: 3.2,
  chraOuterR: 2.65,
  chraBoreR: 1.40,
  bushingPositionsX: [-1.7, 0.5],
  bushingInnerR: 0.64, // inner oil film gap = 0.08
  bushingOuterR: 1.28, // outer oil film gap = 0.12 (1.40 - 1.28)
  floatingSpeedRatio: 0.40,
  thrustX: 2.35,
  turbineX: -5.4,
  turbineOuterR: 4.05,
  turbineHousingInnerR: 4.55, // radial clearance = 0.50
  compressorX: 5.4,
  compressorOuterR: 4.55,
  compressorHousingInnerR: 5.05, // radial clearance = 0.50
  wastegatePivot: [-8.2, 2.2, 0.0], // bottom hinge below seat (-8.2, +3.4)
  wastegateFlapperLen: 1.2,
  wastegateCrankLen: 2.6,
  wastegateMaxRad: (36 * Math.PI) / 180, // +36 deg CCW swings flapper -X into downpipe
  canisterX: 1.4,
  canisterY: 5.0,
  canisterZ: 1.85,
  exhaustInletX: -5.2,
  exhaustInletZ: -3.4,
  boostOutletX: 5.2,
  boostOutletZ: 1.6,
  turbineBladeCount: 10,
  compressorBladeCount: 10,
};

function createScrollCapShape(innerR, outerR) {
  const s = new THREE.Shape();
  s.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/**
 * Curved impeller blade pointing along +Y from rIn to rOut.
 * twistZ > 0 curves outer tips toward +Z at top (+Y), trailing behind CW spin (dRotationX/dt < 0).
 */
function makeCurvedBlade(THREE_NS, { rIn, rOut, widthX, thickness, twistZ, colorMat }) {
  const geo = new THREE_NS.BoxGeometry(widthX, rOut - rIn, thickness, 4, 4, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const tR = (ly + (rOut - rIn) * 0.5) / Math.max(1e-4, rOut - rIn);
    const tX = (lx + widthX * 0.5) / Math.max(1e-4, widthX);
    const sweep = (0.35 + 0.65 * tR * tR) * twistZ * (0.4 + 0.6 * Math.sin(tX * Math.PI * 0.85));
    pos.setZ(i, pos.getZ(i) + sweep);
    pos.setX(i, lx * (1.0 - 0.16 * tR));
  }
  geo.computeVertexNormals();
  const mesh = new THREE_NS.Mesh(geo, colorMat);
  mesh.position.y = (rIn + rOut) * 0.5;
  return mesh;
}

export class TurbochargerScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;

    this._buildLights();
    this._buildMaterials();
    this._buildBackdrop();
    this._buildStaticHousings();
    this._buildRotatingAssembly();
    this._buildWastegateAssembly();
    this._buildParticles();
    this._registerAnchors();
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xb8d4f4, 0x1c2230, 0.95);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xeef6ff, 1.38);
    key.position.set(10, 18, 28);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x6ea8ff, 0.65);
    rim.position.set(-16, 12, -14);
    this.scene.add(rim);

    this.hotLight = new THREE.PointLight(0xff6b24, 1.8, 22, 1.5);
    this.hotLight.position.set(TURBO_GEOM.turbineX - 0.6, 0.6, 4.2);
    this.scene.add(this.hotLight);

    this.coldLight = new THREE.PointLight(0x3ae8ff, 1.5, 22, 1.5);
    this.coldLight.position.set(TURBO_GEOM.compressorX + 0.6, 0.6, 4.2);
    this.scene.add(this.coldLight);

    this.oilLight = new THREE.PointLight(0x4ca4ff, 0.75, 13, 1.5);
    this.oilLight.position.set(0.0, 1.4, 4.0);
    this.scene.add(this.oilLight);
  }

  _buildMaterials() {
    const base = createStandardPalette(THREE);
    this.mat = {
      ...base,
      brass: new THREE.MeshLambertMaterial({ color: 0xf4be32, emissive: 0x261800 }),
      bronzeThrust: new THREE.MeshLambertMaterial({ color: 0xdfa022, emissive: 0x2a1400 }),
      castIron: new THREE.MeshLambertMaterial({ color: 0x5c382c }),
      castIronInner: new THREE.MeshLambertMaterial({ color: 0x8f3f26, emissive: 0x2a0c04 }),
      hotMetal: new THREE.MeshLambertMaterial({ color: 0xc47a44, emissive: 0x3b1204 }),
      hotEdge: new THREE.MeshLambertMaterial({ color: 0xff8230, emissive: 0x5c1a04 }),
      aluHousing: new THREE.MeshLambertMaterial({ color: 0x62738a }),
      aluInner: new THREE.MeshLambertMaterial({ color: 0x355c72, emissive: 0x06202c }),
      billet: new THREE.MeshLambertMaterial({ color: 0xdce8f4 }),
      billetAccent: new THREE.MeshLambertMaterial({ color: 0x7ceaff, emissive: 0x0b2a34 }),
      oilFilm: new THREE.MeshLambertMaterial({ color: 0x4ca4ff, emissive: 0x103464 }),
      cutFaceHot: new THREE.MeshLambertMaterial({ color: 0xd96b44 }),
      cutFaceSteel: new THREE.MeshLambertMaterial({ color: 0x9aa8bc }),
      cutFaceCold: new THREE.MeshLambertMaterial({ color: 0x5cd8ee }),
      gasHotCore: new THREE.MeshBasicMaterial({ color: 0xfff8cc }),
      gasHotMid: new THREE.MeshBasicMaterial({ color: 0xffa630 }),
      gasHotRed: new THREE.MeshBasicMaterial({ color: 0xff521c }),
      airColdCore: new THREE.MeshBasicMaterial({ color: 0xdafaff }),
      airColdMid: new THREE.MeshBasicMaterial({ color: 0x4be6ff }),
      airColdDeep: new THREE.MeshBasicMaterial({ color: 0x1ea4ff }),
      oilDrop: new THREE.MeshBasicMaterial({ color: 0x70b8ff }),
      gridLine: new THREE.MeshBasicMaterial({ color: 0x152236 }),
      strobeHot: new THREE.MeshBasicMaterial({
        color: 0xff9238,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      strobeCold: new THREE.MeshBasicMaterial({
        color: 0x56ecff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    };
  }

  _buildBackdrop() {
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 52),
      new THREE.MeshBasicMaterial({ color: 0x0c1526 })
    );
    back.position.set(0, 0.5, -10.5);
    this.root.add(back);

    for (let x = -28; x <= 28; x += 4) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 46, 0.05), this.mat.gridLine);
      bar.position.set(x, 0.5, -10.4);
      this.root.add(bar);
    }
    for (let y = -20; y <= 22; y += 4) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(60, 0.08, 0.05), this.mat.gridLine);
      bar.position.set(0, y, -10.4);
      this.root.add(bar);
    }
  }

  _buildStaticHousings() {
    const g = TURBO_GEOM;
    this.staticGroup = new THREE.Group();
    this.root.add(this.staticGroup);

    // -----------------------------------------------------------------------
    // 1. HOT TURBINE SCROLL HOUSING (Left, X = -5.4, +Z cutaway open)
    // -----------------------------------------------------------------------
    const turbShell = new THREE.Mesh(
      createCutawayTube(THREE, 5.75, g.turbineHousingInnerR, 3.8),
      this.mat.castIron
    );
    turbShell.position.set(g.turbineX - 1.9, 0, 0);
    this.staticGroup.add(turbShell);

    const turbLiner = new THREE.Mesh(
      createCutawayTube(THREE, g.turbineHousingInnerR, g.turbineHousingInnerR - 0.16, 3.4),
      this.mat.castIronInner
    );
    turbLiner.position.set(g.turbineX - 1.7, 0, 0);
    this.staticGroup.add(turbLiner);

    const rimGeoHot = new THREE.BoxGeometry(3.82, 0.26, 1.25);
    const hotRimTop = new THREE.Mesh(rimGeoHot, this.mat.cutFaceHot);
    hotRimTop.position.set(g.turbineX, 5.05, 1.25);
    this.staticGroup.add(hotRimTop);
    const hotRimBot = new THREE.Mesh(rimGeoHot, this.mat.cutFaceHot);
    hotRimBot.position.set(g.turbineX, -5.05, 1.25);
    this.staticGroup.add(hotRimBot);

    // Inboard tangential -Z rear exhaust inlet (drops -Y into CW back tangent, >5 units clear of front pushrod)
    const exhInlet = new THREE.Mesh(
      createCutawayTube(THREE, 1.95, 1.42, 4.8),
      this.mat.castIron
    );
    exhInlet.rotation.z = Math.PI / 2;
    exhInlet.position.set(g.exhaustInletX, 3.8, g.exhaustInletZ);
    this.staticGroup.add(exhInlet);

    const exhInFlange = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.48, 3.6), this.mat.steelDark);
    exhInFlange.position.set(g.exhaustInletX, 8.6, g.exhaustInletZ);
    this.staticGroup.add(exhInFlange);

    // Outboard axial exhaust downpipe (left, -X: X = -7.3 .. -11.4)
    const exhOut = new THREE.Mesh(
      createCutawayTube(THREE, 3.15, 2.55, 4.1),
      this.mat.castIron
    );
    exhOut.position.set(g.turbineX - 6.0, 0, 0);
    this.staticGroup.add(exhOut);

    const exhBackRing = new THREE.Mesh(
      new THREE.ExtrudeGeometry(createScrollCapShape(2.55, 5.75), { depth: 0.42, bevelEnabled: false }),
      this.mat.castIron
    );
    exhBackRing.rotation.y = Math.PI / 2;
    exhBackRing.position.set(g.turbineX - 2.1, 0, 0);
    this.staticGroup.add(exhBackRing);

    // Internal cast bypass channel branching LEFTWARD (-X) from hot volute (-5.6, +3.6) to poppet seat (-8.2, +3.4)
    const bypassDuct = new THREE.Mesh(
      createCutawayTube(THREE, 1.05, 0.68, 2.7),
      this.mat.castIronInner
    );
    bypassDuct.position.set(-8.25, 3.45, -0.35);
    this.staticGroup.add(bypassDuct);

    // -----------------------------------------------------------------------
    // 2. COMPACT OIL-LUBRICATED CHRA (X in [-3.2, +3.2])
    // -----------------------------------------------------------------------
    const chraShell = new THREE.Mesh(
      createCutawayTube(THREE, g.chraOuterR, g.chraBoreR, g.chraHalfW * 2.0),
      this.mat.steelDark
    );
    chraShell.position.set(-g.chraHalfW, 0, 0);
    this.staticGroup.add(chraShell);

    for (const rx of [-3.0, 3.0]) {
      const flange = new THREE.Mesh(
        createCutawayTube(THREE, 3.4, g.chraBoreR, 0.45),
        this.mat.steelMid
      );
      flange.position.set(rx - 0.22, 0, 0);
      this.staticGroup.add(flange);
    }

    const chraRimGeo = new THREE.BoxGeometry(g.chraHalfW * 2.0, 0.22, 0.72);
    const chraTopRim = new THREE.Mesh(chraRimGeo, this.mat.cutFaceSteel);
    chraTopRim.position.set(0, 2.38, 0.68);
    this.staticGroup.add(chraTopRim);
    const chraBotRim = new THREE.Mesh(chraRimGeo, this.mat.cutFaceSteel);
    chraBotRim.position.set(0, -2.38, 0.68);
    this.staticGroup.add(chraBotRim);

    // Pressurized top oil feed port (X = -0.4) & open central vertical gravity oil drain (X = -0.6)
    const oilFeedPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 2.4, 10), this.mat.steelMid);
    oilFeedPipe.position.set(-0.4, 3.7, -0.35);
    this.staticGroup.add(oilFeedPipe);

    const oilFeedChannel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.7, 0.46), this.mat.oilFilm);
    oilFeedChannel.position.set(-0.4, 2.75, 0.15);
    this.staticGroup.add(oilFeedChannel);

    const oilDrainPipe = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.6, 10), this.mat.steelDark);
    oilDrainPipe.position.set(-0.6, -3.5, -0.35);
    this.staticGroup.add(oilDrainPipe);

    const oilDrainChannel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.6, 0.48), this.mat.oilFilm);
    oilDrainChannel.position.set(-0.6, -2.8, 0.15);
    this.staticGroup.add(oilDrainChannel);

    // Horizontal pressurized oil gallery feeding both floating journals + compressor-end thrust bearing
    const oilGallery = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.30, 0.36), this.mat.oilFilm);
    oilGallery.position.set(0.35, 1.62, 0.22);
    this.staticGroup.add(oilGallery);

    // Outer & inner hydrodynamic oil film rings at both journal bores (X = -1.7, +0.5)
    for (const bx of g.bushingPositionsX) {
      // Outer oil film (R = 1.28..1.40 inside chraBoreR = 1.40)
      const outerFilm = new THREE.Mesh(
        createCutawayTube(THREE, g.chraBoreR, g.bushingOuterR, 1.24),
        this.mat.oilFilm
      );
      outerFilm.position.set(bx - 0.62, 0, 0);
      this.staticGroup.add(outerFilm);

      // Inner oil film (R = 0.56..0.64 around steel shaft)
      const innerFilm = new THREE.Mesh(
        createCutawayTube(THREE, g.bushingInnerR, g.shaftRadius + 0.02, 1.16),
        this.mat.oilFilm
      );
      innerFilm.position.set(bx - 0.58, 0, 0);
      this.staticGroup.add(innerFilm);
    }

    // Stationary compressor-end bronze thrust bearing pad (X = +2.35, outboard of +0.5 journal)
    const thrustPad = new THREE.Mesh(
      createCutawayTube(THREE, 1.92, 0.82, 0.56),
      this.mat.bronzeThrust
    );
    thrustPad.position.set(g.thrustX - 0.28, 0, 0);
    this.staticGroup.add(thrustPad);

    // Flush turbine heat shield (-3.5) and compressor seal backplate (+3.5)
    const heatShield = new THREE.Mesh(
      createCutawayTube(THREE, 4.75, 0.85, 0.32),
      this.mat.steelMid
    );
    heatShield.position.set(-3.66, 0, 0);
    this.staticGroup.add(heatShield);

    const backPlate = new THREE.Mesh(
      createCutawayTube(THREE, 5.15, 0.85, 0.32),
      this.mat.aluHousing
    );
    backPlate.position.set(3.34, 0, 0);
    this.staticGroup.add(backPlate);

    // -----------------------------------------------------------------------
    // 3. COLD COMPRESSOR SCROLL HOUSING (Right, X = +5.4, wider aluminum volute)
    // -----------------------------------------------------------------------
    const compShell = new THREE.Mesh(
      createCutawayTube(THREE, 6.25, g.compressorHousingInnerR, 3.8),
      this.mat.aluHousing
    );
    compShell.position.set(g.compressorX - 1.9, 0, 0);
    this.staticGroup.add(compShell);

    const compLiner = new THREE.Mesh(
      createCutawayTube(THREE, g.compressorHousingInnerR, g.compressorHousingInnerR - 0.16, 3.4),
      this.mat.aluInner
    );
    compLiner.position.set(g.compressorX - 1.7, 0, 0);
    this.staticGroup.add(compLiner);

    const rimGeoCold = new THREE.BoxGeometry(3.82, 0.26, 1.32);
    const coldRimTop = new THREE.Mesh(rimGeoCold, this.mat.cutFaceCold);
    coldRimTop.position.set(g.compressorX, 5.55, 1.32);
    this.staticGroup.add(coldRimTop);
    const coldRimBot = new THREE.Mesh(rimGeoCold, this.mat.cutFaceCold);
    coldRimBot.position.set(g.compressorX, -5.55, 1.32);
    this.staticGroup.add(coldRimBot);

    // Outboard axial cold air intake bellmouth (+X: X = +7.3 .. +11.4)
    const airIn = new THREE.Mesh(
      createCutawayTube(THREE, 3.25, 2.65, 4.1),
      this.mat.aluHousing
    );
    airIn.position.set(g.compressorX + 1.9, 0, 0);
    this.staticGroup.add(airIn);

    const airRing = new THREE.Mesh(
      new THREE.ExtrudeGeometry(createScrollCapShape(2.65, 6.25), { depth: 0.42, bevelEnabled: false }),
      this.mat.aluHousing
    );
    airRing.rotation.y = Math.PI / 2;
    airRing.position.set(g.compressorX + 1.65, 0, 0);
    this.staticGroup.add(airRing);

    // Inboard tangential +Z front upward boost discharge pipe (matches +Y CW front tangent; +Z cutaway open)
    const boostOut = new THREE.Mesh(
      createCutawayTube(THREE, 1.95, 1.42, 4.4),
      this.mat.aluHousing
    );
    boostOut.rotation.z = Math.PI / 2;
    boostOut.position.set(g.boostOutletX, 4.2, g.boostOutletZ);
    this.staticGroup.add(boostOut);

    const boostFlange = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.48, 3.2), this.mat.steelBright);
    boostFlange.position.set(g.boostOutletX, 8.6, g.boostOutletZ - 0.3);
    this.staticGroup.add(boostFlange);

    // Cyan boost reference tube from compressor discharge (+5.2, +6.0) to actuator +X pressure chamber (+2.7, +5.0)
    const refTubePts = [
      new THREE.Vector3(g.boostOutletX - 0.5, 6.2, 2.0),
      new THREE.Vector3(3.7, 6.2, 2.0),
      new THREE.Vector3(g.canisterX + 1.45, g.canisterY, g.canisterZ),
    ];
    const refTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(refTubePts), 14, 0.14, 6, false),
      this.mat.cyanLock
    );
    this.staticGroup.add(refTube);

    // Grounded mounting pedestal
    const stand = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 4.2), this.mat.standDark);
    stand.position.set(-0.3, -5.05, -0.4);
    this.staticGroup.add(stand);
  }

  _buildRotatingAssembly() {
    const g = TURBO_GEOM;
    this.rotorGroup = new THREE.Group();
    this.root.add(this.rotorGroup);

    // Slim high-speed steel shaft (R = 0.56, ratio 1 : 8.1 vs compressor wheel)
    const shaftLen = g.shaftMaxX - g.shaftMinX;
    const shaftGeo = new THREE.CylinderGeometry(g.shaftRadius, g.shaftRadius, shaftLen, 14);
    shaftGeo.rotateZ(Math.PI / 2);
    this.rotorGroup.add(new THREE.Mesh(shaftGeo, this.mat.steelWhite));

    // Bright cyan keyway stripe along shaft so angular velocity reads clearly
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.18, 0.18), this.mat.cyanLock);
    stripe.position.set(0, g.shaftRadius + 0.02, 0);
    this.rotorGroup.add(stripe);

    const stripeOpp = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.18, 0.18), this.mat.steelDark);
    stripeOpp.position.set(0, -g.shaftRadius - 0.02, 0);
    this.rotorGroup.add(stripeOpp);

    // Compressor-end rotating steel thrust collars flanking the stationary bronze thrust pad (X = +2.35)
    for (const dx of [-0.42, 0.42]) {
      const collarGeo = new THREE.CylinderGeometry(1.48, 1.48, 0.24, 16);
      collarGeo.rotateZ(Math.PI / 2);
      const collar = new THREE.Mesh(collarGeo, this.mat.steelBright);
      collar.position.set(g.thrustX + dx, 0, 0);
      this.rotorGroup.add(collar);
    }

    // -----------------------------------------------------------------------
    // FULLY-FLOATING BRONZE JOURNAL SLEEVES (separate rotation group at 0.40x shaft speed!)
    // -----------------------------------------------------------------------
    this.floatingBushingGroup = new THREE.Group();
    this.root.add(this.floatingBushingGroup);
    for (const bx of g.bushingPositionsX) {
      const sleeve = new THREE.Mesh(
        createCutawayTube(THREE, g.bushingOuterR, g.bushingInnerR, 1.15, 0, Math.PI * 2),
        this.mat.brass
      );
      sleeve.position.set(bx - 0.575, 0, 0);
      this.floatingBushingGroup.add(sleeve);

      // Dark oil-feed witness dots on outer sleeve surface so 0.40x spin vs shaft is unmistakable
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), this.mat.steelDark);
        dot.position.set(bx, Math.cos(a) * g.bushingOuterR, Math.sin(a) * g.bushingOuterR);
        this.floatingBushingGroup.add(dot);
      }
    }

    // -----------------------------------------------------------------------
    // HOT RADIAL-INFLOW TURBINE WHEEL (X = -5.4, R = 4.05, 10 curved Inconel blades)
    // -----------------------------------------------------------------------
    const tHubGroup = new THREE.Group();
    tHubGroup.position.set(g.turbineX, 0, 0);
    this.rotorGroup.add(tHubGroup);

    const tHubGeo = new THREE.CylinderGeometry(1.05, 1.88, 3.1, 14);
    tHubGeo.rotateZ(Math.PI / 2);
    tHubGroup.add(new THREE.Mesh(tHubGeo, this.mat.hotMetal));

    const tNutGeo = new THREE.CylinderGeometry(0.56, 0.85, 0.85, 6);
    tNutGeo.rotateZ(Math.PI / 2);
    const tNut = new THREE.Mesh(tNutGeo, this.mat.hotEdge);
    tNut.position.x = -1.95;
    tHubGroup.add(tNut);

    for (let i = 0; i < g.turbineBladeCount; i++) {
      const ang = (i / g.turbineBladeCount) * Math.PI * 2;
      const bWrap = new THREE.Group();
      bWrap.rotation.x = ang;
      const isHighlight = i === 0 || i === 5;
      const blade = makeCurvedBlade(THREE, {
        rIn: 1.12,
        rOut: g.turbineOuterR,
        widthX: 2.75,
        thickness: 0.22,
        twistZ: -0.82, // catches CW tangential inflow and turns exhaust axially -X
        colorMat: isHighlight ? this.mat.hotEdge : this.mat.hotMetal,
      });
      bWrap.add(blade);
      tHubGroup.add(bWrap);
    }

    // Radial motion-blur strobe disc for Act 3 (150K RPM 30FPS STROBE)
    const tStrobeGeo = new THREE.RingGeometry(1.4, g.turbineOuterR, 24);
    tStrobeGeo.rotateY(Math.PI / 2);
    this.turbStrobeDisc = new THREE.Mesh(tStrobeGeo, this.mat.strobeHot);
    this.turbStrobeDisc.position.set(g.turbineX - 0.1, 0, 0);
    this.root.add(this.turbStrobeDisc);

    // -----------------------------------------------------------------------
    // COLD BACKSWEPT CENTRIFUGAL COMPRESSOR WHEEL (X = +5.4, R = 4.55, 5 full + 5 splitter)
    // -----------------------------------------------------------------------
    const cHubGroup = new THREE.Group();
    cHubGroup.position.set(g.compressorX, 0, 0);
    this.rotorGroup.add(cHubGroup);

    const cHubGeo = new THREE.CylinderGeometry(2.0, 0.95, 3.25, 14);
    cHubGeo.rotateZ(Math.PI / 2);
    cHubGroup.add(new THREE.Mesh(cHubGeo, this.mat.billet));

    const cNutGeo = new THREE.CylinderGeometry(0.80, 0.50, 0.92, 6);
    cNutGeo.rotateZ(Math.PI / 2);
    const cNut = new THREE.Mesh(cNutGeo, this.mat.cyanLock);
    cNut.position.x = 2.02;
    cHubGroup.add(cNut);

    for (let i = 0; i < g.compressorBladeCount; i++) {
      const ang = (i / g.compressorBladeCount) * Math.PI * 2;
      const bWrap = new THREE.Group();
      bWrap.rotation.x = ang;
      const isFull = i % 2 === 0;
      const blade = makeCurvedBlade(THREE, {
        rIn: isFull ? 1.08 : 1.68,
        rOut: g.compressorOuterR,
        widthX: isFull ? 2.95 : 2.1,
        thickness: 0.20,
        twistZ: +0.96, // TRUE BACKSWEEP: outer tips curve +Z at top (+Y), trailing CW spin (dRotationX/dt < 0)
        colorMat: isFull ? (i === 0 ? this.mat.billetAccent : this.mat.billet) : this.mat.steelBright,
      });
      if (!isFull) blade.position.x = -0.32;
      bWrap.add(blade);
      cHubGroup.add(bWrap);
    }

    const cStrobeGeo = new THREE.RingGeometry(1.4, g.compressorOuterR, 24);
    cStrobeGeo.rotateY(Math.PI / 2);
    this.compStrobeDisc = new THREE.Mesh(cStrobeGeo, this.mat.strobeCold);
    this.compStrobeDisc.position.set(g.compressorX + 0.1, 0, 0);
    this.root.add(this.compStrobeDisc);
  }

  _buildWastegateAssembly() {
    const g = TURBO_GEOM;
    this.wgGroup = new THREE.Group();
    this.root.add(this.wgGroup);

    // -----------------------------------------------------------------------
    // BOTTOM-HINGED INTERNAL WASTEGATE (Option A: pivot at (-8.2, +2.2, 0.0))
    // Both internal flapper arm (+Y -> +3.4) and external crank arm (+Y -> +4.8) point +Y.
    // -X pushrod & -X exhaust backpressure BOTH generate +36 deg CCW torque swinging flapper -X into downpipe!
    // -----------------------------------------------------------------------
    this.wgFlapperPivot = new THREE.Group();
    this.wgFlapperPivot.position.set(g.wastegatePivot[0], g.wastegatePivot[1], g.wastegatePivot[2]);
    this.wgGroup.add(this.wgFlapperPivot);

    // Cross-axis pivot shaft penetrating housing wall (Z = -0.3 .. +1.85)
    const crossShaftGeo = new THREE.CylinderGeometry(0.18, 0.18, 2.2, 8);
    crossShaftGeo.rotateX(Math.PI / 2);
    const crossShaft = new THREE.Mesh(crossShaftGeo, this.mat.steelBright);
    crossShaft.position.set(0, 0, 0.85);
    this.wgFlapperPivot.add(crossShaft);

    // Internal flapper arm pointing +Y from pivot (+2.2 -> +3.4) at Z = 0
    const flapperArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, g.wastegateFlapperLen, 0.36),
      this.mat.activeRed
    );
    flapperArm.position.set(0, g.wastegateFlapperLen * 0.5, 0.0);
    this.wgFlapperPivot.add(flapperArm);

    // Poppet flapper disc sealing bypass port at (-8.2, +3.4, 0) -> swings -X into downpipe when rotated +36 deg CCW
    this.wgFlapperDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.24, 12),
      this.mat.activeRed
    );
    this.wgFlapperDisc.rotation.z = Math.PI / 2;
    this.wgFlapperDisc.position.set(-0.14, g.wastegateFlapperLen, 0.0);
    this.wgFlapperPivot.add(this.wgFlapperDisc);

    // External vertical crank arm pointing +Y from pivot (+2.2 -> +4.8) in front plane (Z = +1.70)
    const crankArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, g.wastegateCrankLen, 0.26),
      this.mat.activeRed
    );
    crankArm.position.set(0, g.wastegateCrankLen * 0.5, 1.70);
    this.wgFlapperPivot.add(crankArm);

    // Clevis pin at top of crank arm where pushrod attaches
    this.wgClevisPin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.42), this.mat.steelWhite);
    this.wgClevisPin.position.set(0, g.wastegateCrankLen, 1.78);
    this.wgFlapperPivot.add(this.wgClevisPin);

    // -----------------------------------------------------------------------
    // PNEUMATIC DIAPHRAGM ACTUATOR CANISTER (X = +1.4, Y = +5.0, Z = +1.85)
    // Boost enters +X chamber -> pushes diaphragm -X -> compresses -X preload spring -> extends pushrod -X
    // -----------------------------------------------------------------------
    const canister = new THREE.Mesh(
      createCutawayTube(THREE, 1.28, 1.02, 2.8),
      this.mat.steelMid
    );
    canister.position.set(g.canisterX - 1.4, g.canisterY, g.canisterZ);
    this.wgGroup.add(canister);

    // Calibrated blue preload spring on the -X (rod-exit) side of the diaphragm
    this.wgSpring = createCoilSpring(THREE, 1.75, 0.58, 6, 0.11, this.mat.springBlue);
    this.wgSpring.position.set(g.canisterX - 1.25, g.canisterY, g.canisterZ);
    this.wgGroup.add(this.wgSpring);

    // Diaphragm piston starting on +X side and moving -X under boost pressure
    this.wgDiaphragm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.96, 0.26, 12),
      this.mat.steelWhite
    );
    this.wgDiaphragm.rotation.z = Math.PI / 2;
    this.wgDiaphragm.position.set(g.canisterX + 0.55, g.canisterY, g.canisterZ);
    this.wgGroup.add(this.wgDiaphragm);

    // Articulated steel pushrod dynamically oriented between diaphragm and clevis pin (Z = +1.85, >5u clear of -Z inlet!)
    this.wgRod = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.22, 0.22), this.mat.steelBright);
    this.wgGroup.add(this.wgRod);
  }

  _buildParticles() {
    this.particlesGroup = new THREE.Group();
    this.root.add(this.particlesGroup);

    const rng = mulberry32(20261222);

    // Hot exhaust particles (including -X wastegate bypass branch)
    this.hotParticles = [];
    const hotGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
    for (let i = 0; i < 48; i++) {
      const m = i % 3 === 0 ? this.mat.gasHotCore : i % 3 === 1 ? this.mat.gasHotMid : this.mat.gasHotRed;
      const mesh = new THREE.Mesh(hotGeo, m);
      this.particlesGroup.add(mesh);
      this.hotParticles.push({
        mesh,
        phase: rng(),
        radialOff: (rng() - 0.5) * 0.95,
        zOff: (rng() - 0.5) * 1.1,
        speed: 0.72 + rng() * 0.45,
        bypassSeed: rng(),
      });
    }

    // Cold intake / compressed boost air particles
    this.coldParticles = [];
    const coldGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    for (let i = 0; i < 46; i++) {
      const m = i % 3 === 0 ? this.mat.airColdCore : i % 3 === 1 ? this.mat.airColdMid : this.mat.airColdDeep;
      const mesh = new THREE.Mesh(coldGeo, m);
      this.particlesGroup.add(mesh);
      this.coldParticles.push({
        mesh,
        phase: rng(),
        radialOff: (rng() - 0.5) * 1.0,
        zOff: (rng() - 0.5) * 1.1,
        speed: 0.74 + rng() * 0.46,
      });
    }

    // Oil gallery & gravity drain droplets
    this.oilParticles = [];
    const oilGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(oilGeo, this.mat.oilDrop);
      this.particlesGroup.add(mesh);
      this.oilParticles.push({
        mesh,
        phase: rng(),
        targetX: i % 3 === 0 ? -1.7 : i % 3 === 1 ? 0.5 : 2.35,
        speed: 0.65 + rng() * 0.35,
      });
    }
  }

  _registerAnchors() {
    this.anchorReg.add('EXHAUST_INLET', this.root, -5.2, 7.2, -2.4);
    this.anchorReg.add('TURBINE_HOUSING', this.root, -5.4, -4.3, 1.5);
    this.anchorReg.add('TURBINE_WHEEL', this.root, -5.4, 0.5, 1.8);
    this.anchorReg.add('EXHAUST_OUTLET', this.root, -10.0, -0.8, 0.9);
    this.anchorReg.add('SHAFT', this.root, -0.4, 0.5, 1.0);
    this.anchorReg.add('JOURNAL_BEARING', this.root, -1.7, -0.7, 1.3);
    this.anchorReg.add('THRUST_BEARING', this.root, 2.35, -0.8, 1.2);
    this.anchorReg.add('OIL_FEED', this.root, -0.4, 4.1, 0.8);
    this.anchorReg.add('COMPRESSOR_WHEEL', this.root, 5.4, 0.5, 1.8);
    this.anchorReg.add('AIR_INLET', this.root, 10.2, -0.4, 0.9);
    this.anchorReg.add('BOOST_OUTLET', this.root, 5.2, 7.2, 1.5);
    this.anchorReg.add('WASTEGATE', this.root, -8.4, 3.6, 1.0);
    this.anchorReg.add('ACTUATOR', this.root, 1.4, 5.4, 1.9);
  }

  projectAnchor(name, camera, width, height) {
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }

  applyMechState(mech, t = 0) {
    const g = TURBO_GEOM;
    // Unified CW rotation (d(shaftAngle)/dt < 0)
    this.rotorGroup.rotation.x = mech.shaftAngle;
    // Fully-floating bronze journal sleeves rotate at 40% of shaft speed in same direction
    this.floatingBushingGroup.rotation.x = mech.shaftAngle * g.floatingSpeedRatio;

    // Bottom-hinged internal wastegate kinematics (+36 deg CCW swings flapper -X into downpipe)
    const wgLift = Math.max(0, Math.min(1, mech.wastegateLift || 0));
    const flapAngle = wgLift * g.wastegateMaxRad;
    this.wgFlapperPivot.rotation.z = flapAngle;

    // Exact articulated linkage between diaphragm piston (moving -X) and crank arm clevis pin
    const clevisX = g.wastegatePivot[0] - Math.sin(flapAngle) * g.wastegateCrankLen;
    const clevisY = g.wastegatePivot[1] + Math.cos(flapAngle) * g.wastegateCrankLen;
    const pistonX = g.canisterX + 0.55 - wgLift * 1.15; // boost enters +X, pushes diaphragm -X
    this.wgDiaphragm.position.x = pistonX;
    this.wgSpring.scale.x = 1.0 - wgLift * 0.52; // -X preload spring compresses as diaphragm moves -X

    const dx = clevisX - pistonX;
    const dy = clevisY - g.canisterY;
    const rodLen = Math.hypot(dx, dy);
    this.wgRod.scale.x = Math.max(0.1, rodLen);
    this.wgRod.position.set((pistonX + clevisX) * 0.5, (g.canisterY + clevisY) * 0.5, g.canisterZ);
    this.wgRod.rotation.z = Math.atan2(dy, dx);

    // Dynamic lighting & radial strobe discs for Act 3 (150K RPM 30FPS STROBE)
    const heat = Math.max(0, Math.min(1, mech.hotHeat ?? 0.7));
    const charge = Math.max(0, Math.min(1, mech.coldCharge ?? 0.7));
    const strobe = Math.max(0, Math.min(1, mech.strobeIntensity ?? 0.0));
    this.hotLight.intensity = 1.1 + heat * 2.1;
    this.coldLight.intensity = 0.9 + charge * 1.9;
    this.oilLight.intensity = 0.5 + (mech.rpmNormalized ?? 0.5) * 0.7;

    this.mat.hotEdge.emissiveIntensity = 0.6 + heat * 1.3;
    this.mat.castIronInner.emissiveIntensity = 0.4 + heat * 1.4;
    this.mat.aluInner.emissiveIntensity = 0.3 + charge * 1.25;
    this.mat.strobeHot.opacity = strobe * 0.38;
    this.mat.strobeCold.opacity = strobe * 0.36;
    this.turbStrobeDisc.visible = strobe > 0.02;
    this.compStrobeDisc.visible = strobe > 0.02;

    // -----------------------------------------------------------------------
    // UNIFIED CW STREAMLINE PARTICLES (dAlpha/dt < 0 matching shaft rotation)
    // Parametric helix (y, z) = (R cos a, R sin a), decreasing a:
    //   -Z back (a = -PI/2) moves DOWN (-Y) -> bottom (-PI) -> +Z front (+PI/2) moves UP (+Y)
    // -----------------------------------------------------------------------
    const flowPhase = mech.flowPhase ?? t * 0.5;
    const wgActive = wgLift > 0.12;
    this.bypassParticleXs = [];

    for (const p of this.hotParticles) {
      const u = (p.phase + flowPhase * p.speed) % 1.0;
      const isBypass = wgActive && p.bypassSeed < wgLift * 0.48;
      let px, py, pz, s;
      if (isBypass) {
        // STRICTLY -X bypass: hot volute (-5.6, +3.6) -> past open flapper (-8.2, +3.4) -> merges into downpipe (-11.4, +0.4)
        if (u < 0.45) {
          const k = u / 0.45;
          px = -5.6 - k * 2.8;
          py = 3.55 - k * 0.15 + p.radialOff * 0.25;
          pz = -0.3 + k * 0.6;
        } else {
          const k = (u - 0.45) / 0.55;
          px = -8.4 - k * 3.1;
          py = 3.4 - k * 2.6 + p.radialOff * 0.4;
          pz = 0.3 + p.zOff * 0.4;
        }
        s = 0.85 + Math.sin(u * Math.PI) * 0.4;
        this.bypassParticleXs.push(px);
      } else if (u < 0.26) {
        // Enter inboard -Z tangential downward inlet (matching CW -Y back tangent)
        const k = u / 0.26;
        px = g.exhaustInletX + p.radialOff * 0.55;
        py = 8.4 - k * 5.2;
        pz = g.exhaustInletZ + p.zOff * 0.45;
        s = 0.72 + k * 0.42;
      } else if (u < 0.72) {
        // Radial-inflow CW spiral (decreasing alpha: -PI/2 back -> -PI bottom -> -3PI/2 front UP -> -2.4PI)
        const k = (u - 0.26) / 0.46;
        const alpha = -Math.PI * 0.5 - k * Math.PI * 2.1; // STRICTLY DECREASING (dAlpha/dt < 0)
        const rad = 4.25 - k * 2.45 + p.radialOff * 0.3;
        px = g.turbineX - k * 1.6;
        py = Math.cos(alpha) * rad;
        pz = Math.sin(alpha) * rad * 0.72;
        s = 1.05 - k * 0.18;
      } else {
        // Exit axially left (-X) through downpipe
        const k = (u - 0.72) / 0.28;
        px = g.turbineX - 1.6 - k * 4.5;
        py = p.radialOff * 1.25;
        pz = p.zOff * 0.7;
        s = (1.0 - k * 0.48) * 0.92;
      }
      p.mesh.position.set(px, py, pz);
      p.mesh.scale.setScalar(Math.max(0.05, s * (0.4 + heat * 0.8)));
      p.mesh.visible = heat > 0.04;
    }

    for (const p of this.coldParticles) {
      const u = (p.phase + flowPhase * p.speed) % 1.0;
      let px, py, pz, s;
      if (u < 0.28) {
        // Pulled axially left from cold intake bellmouth (+X -> inducer)
        const k = u / 0.28;
        px = 11.4 - k * 5.1;
        py = p.radialOff * 1.2 * (1.0 - k * 0.35);
        pz = p.zOff * 0.75;
        s = 0.55 + k * 0.38;
      } else if (u < 0.72) {
        // Centrifugal CW outward acceleration (decreasing alpha: identical dAlpha/dt < 0!)
        // Ends near +Z front tangent (alpha = +PI/2 - 2PI) moving UP (+Y) into boost discharge!
        const k = (u - 0.28) / 0.44;
        const alpha = Math.PI * 2.5 - k * Math.PI * 2.0; // STRICTLY DECREASING (dAlpha/dt < 0)
        const rad = 1.55 + k * 3.05 + p.radialOff * 0.28;
        px = g.compressorX + 0.7 - k * 0.9;
        py = Math.cos(alpha) * rad;
        pz = Math.sin(alpha) * rad * 0.72;
        s = 0.78 + k * 0.38;
      } else {
        // Compressed boost exits vertically UP (+Y) through inboard +Z front tangent pipe
        const k = (u - 0.72) / 0.28;
        px = g.boostOutletX + p.radialOff * 0.5;
        py = 4.2 + k * 4.5;
        pz = g.boostOutletZ + p.zOff * 0.45;
        s = (1.1 - k * 0.32) * (0.55 + charge * 0.52);
      }
      p.mesh.position.set(px, py, pz);
      p.mesh.scale.setScalar(Math.max(0.05, s * (0.4 + charge * 0.78)));
      p.mesh.visible = charge > 0.04;
    }

    for (const p of this.oilParticles) {
      const u = (p.phase + flowPhase * 0.72 * p.speed) % 1.0;
      let px, py, pz;
      if (u < 0.32) {
        const k = u / 0.32;
        px = -0.4;
        py = 4.2 - k * 2.55;
        pz = 0.35;
      } else if (u < 0.68) {
        const k = (u - 0.32) / 0.36;
        px = -0.4 + (p.targetX + 0.4) * k;
        py = 1.62 - k * 0.95;
        pz = 0.55;
      } else {
        const k = (u - 0.68) / 0.32;
        px = p.targetX + (-0.6 - p.targetX) * k;
        py = 0.65 - k * 5.25;
        pz = 0.35;
      }
      p.mesh.position.set(px, py, pz);
      p.mesh.scale.setScalar(0.82 + (mech.rpmNormalized ?? 0.5) * 0.32);
    }
  }
}
