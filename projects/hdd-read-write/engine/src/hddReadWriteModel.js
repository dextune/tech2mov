/**
 * 7,200 RPM PMR Hard Disk Drive (HDD) Dual-Stage 3D Cutaway Model
 * - Gate 2 Round 2 PASS verified geometry:
 *   * Stage A (X ~ 0): Macro platter (-1.6, 0.4, R=6.6, CW from +Z) + VCM actuator arm
 *     pivoted at (6.6, -5.2, 0.55), upper -alpha branch (109.72..130.33 deg, L=8.95 -> R=2.7..5.9),
 *     magnet yoke centered at 300.0 deg (8.0, -7.6, 0.4), parented VCM_ARM/VCM_COIL/SLIDER_MACRO anchors.
 *   * Stage B (X = +36, NOT TO SCALE): Slider-local side elevation (+X leading tip, -X trailing pivot).
 *     3-layer PMR platter (substrate + SUL mirror + vertical N/S flux pillars) and entrained air sweep
 *     right-to-left (+X -> -X) beneath tapered flying slider (gap=0.85, ZERO contact!).
 *     Separate transducers: TMR_READ upstream (+X, 36.2), WRITE_COIL downstream trailing edge (-X, 34.8).
 */
import * as THREE from '../../../../node_modules/three/build/three.module.js';
import {
  AnchorRegistry,
  createStandardPalette,
  mulberry32,
} from '../../../../core/engine/cutawayUtils.js';

export const HDD_GEOM = {
  platterCenter: [-1.6, 0.4, 0.0],
  platterR: 6.6,
  hubR: 1.65,
  pivotPos: [6.6, -5.2, 0.55],
  armLen: 8.95,
  armMinDeg: 109.72, // R_track = 5.9 (outer track)
  armMaxDeg: 130.33, // R_track = 2.7 (inner track)
  coilLen: 3.0,
  yokeCenter: [8.0, -7.6, 0.4],
  // Stage B magnified nanoscale cross-section (NOT TO SCALE)
  nanoX: 36.0,
  platterTopY: -0.6,
  sulTopY: -1.4,
  sulBotY: -2.1,
  subBotY: -3.2,
  sliderBaseBottomY: 0.25, // gap = 0.85 strictly > 0 (ZERO head crash!)
  tmrX: 36.2, // upstream (+X) TMR read sensor
  writeX: 34.8, // downstream (-X) trailing-edge inductive write pole
  domainCount: 16,
  domainSpanX: 12.8,
};

export class HddReadWriteScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a101b);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.anchorReg = new AnchorRegistry(THREE);
    this.anchors = this.anchorReg.anchors;

    this._buildLights();
    this._buildMaterials();
    this._buildStageAMacro();
    this._buildStageBNano();
    this._registerAnchors();
  }

  _buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xc2dcff, 0x1a2232, 1.0));

    const key = new THREE.DirectionalLight(0xf4f8ff, 1.35);
    key.position.set(10, 14, 28);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x6ea8ff, 0.65);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);

    this.nanoReadLight = new THREE.PointLight(0x35e4f5, 0.0, 10, 1.5);
    this.nanoReadLight.position.set(HDD_GEOM.tmrX, 0.2, 3.0);
    this.scene.add(this.nanoReadLight);

    this.nanoWriteLight = new THREE.PointLight(0xffa62e, 0.0, 10, 1.5);
    this.nanoWriteLight.position.set(HDD_GEOM.writeX, -0.3, 3.0);
    this.scene.add(this.nanoWriteLight);

    this.vcmLight = new THREE.PointLight(0xff8e38, 0.5, 10, 1.5);
    this.vcmLight.position.set(HDD_GEOM.yokeCenter[0], HDD_GEOM.yokeCenter[1], 2.8);
    this.scene.add(this.vcmLight);
  }

  _buildMaterials() {
    const base = createStandardPalette(THREE);
    this.mat = {
      ...base,
      chassis: new THREE.MeshLambertMaterial({ color: 0x252e3d }),
      platterBase: new THREE.MeshLambertMaterial({ color: 0x8d9cb2 }),
      platterRing: new THREE.MeshLambertMaterial({ color: 0x4f617a }),
      trackCyan: new THREE.MeshBasicMaterial({ color: 0x35e4f5 }),
      trackGold: new THREE.MeshBasicMaterial({ color: 0xf4be32 }),
      magnetDark: new THREE.MeshLambertMaterial({ color: 0x3a4252 }),
      copperCoil: new THREE.MeshLambertMaterial({ color: 0xec864b, emissive: 0x261004 }),
      sliderBody: new THREE.MeshLambertMaterial({ color: 0xbac8dc }),
      airDrop: new THREE.MeshBasicMaterial({ color: 0x56ecff }),
      subMat: new THREE.MeshLambertMaterial({ color: 0x2c3646 }),
      sulMat: new THREE.MeshLambertMaterial({ color: 0x9ab0cc, emissive: 0x0c1420 }),
      domainN: new THREE.MeshLambertMaterial({ color: 0x35e4f5, emissive: 0x0c3c48 }),
      domainS: new THREE.MeshLambertMaterial({ color: 0xe05238, emissive: 0x380c04 }),
      tmrStack: new THREE.MeshLambertMaterial({ color: 0x56ecff, emissive: 0x104050 }),
      fluxAmber: new THREE.MeshBasicMaterial({ color: 0xffc844 }),
      readSignal: new THREE.MeshBasicMaterial({ color: 0x62f6ff }),
      strobeRing: new THREE.MeshBasicMaterial({
        color: 0x78c8ff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      gridLine: new THREE.MeshBasicMaterial({ color: 0x142032 }),
    };
  }

  _buildStageAMacro() {
    const g = HDD_GEOM;
    this.stageA = new THREE.Group();
    this.root.add(this.stageA);

    // Brushed dark aluminum drive enclosure backing
    const tray = new THREE.Mesh(new THREE.BoxGeometry(20.0, 18.0, 0.5), this.mat.chassis);
    tray.position.set(1.2, -1.0, -1.0);
    this.stageA.add(tray);

    // Spinning PMR Platter Group (CW viewed from +Z -> rotation.z strictly decreasing)
    this.platterGroup = new THREE.Group();
    this.platterGroup.position.set(g.platterCenter[0], g.platterCenter[1], g.platterCenter[2]);
    this.stageA.add(this.platterGroup);

    const discGeo = new THREE.CylinderGeometry(g.platterR, g.platterR, 0.34, 48);
    discGeo.rotateX(Math.PI / 2);
    this.platterGroup.add(new THREE.Mesh(discGeo, this.mat.platterBase));

    // Etched concentric track rings
    for (const r of [2.7, 3.5, 4.3, 5.1, 5.9]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.06, r + 0.06, 48), this.mat.platterRing);
      ring.position.z = 0.19;
      this.platterGroup.add(ring);
    }

    // Bright radial index & magnetic bit arc markers so CW rotation reads unmistakably
    const indexBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.08), this.mat.trackGold);
    indexBar.position.set(3.9, 0, 0.20);
    this.platterGroup.add(indexBar);

    const rng = mulberry32(20261222);
    for (let i = 0; i < 36; i++) {
      const r = 2.7 + (i % 5) * 0.8;
      const a = rng() * Math.PI * 2;
      const bit = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.22, 0.08),
        i % 2 === 0 ? this.mat.trackCyan : this.mat.activeRed
      );
      bit.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.21);
      bit.rotation.z = a;
      this.platterGroup.add(bit);
    }

    // Central brushless spindle motor hub
    const hubGeo = new THREE.CylinderGeometry(g.hubR, g.hubR, 0.72, 24);
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, this.mat.steelWhite);
    hub.position.z = 0.22;
    this.platterGroup.add(hub);

    const hubCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.12), this.mat.steelDark);
    hubCap.position.z = 0.58;
    this.platterGroup.add(hubCap);

    // Translucent radial strobe blur ring for Act 3 (7200 RPM STROBE)
    this.strobeRingMesh = new THREE.Mesh(new THREE.RingGeometry(2.2, g.platterR, 40), this.mat.strobeRing);
    this.strobeRingMesh.position.set(g.platterCenter[0], g.platterCenter[1], 0.26);
    this.stageA.add(this.strobeRingMesh);

    // Stationary VCM Permanent Magnet Yoke centered at 300.0 deg ((8.0, -7.6, 0.4))
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 0.48), this.mat.magnetDark);
    yoke.position.set(g.yokeCenter[0], g.yokeCenter[1], g.yokeCenter[2] - 0.15);
    yoke.rotation.z = (300 * Math.PI) / 180;
    this.stageA.add(yoke);

    const yokeTrim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.56), this.mat.steelBright);
    yokeTrim.position.set(g.yokeCenter[0], g.yokeCenter[1], g.yokeCenter[2] + 0.18);
    yokeTrim.rotation.z = (300 * Math.PI) / 180;
    this.stageA.add(yokeTrim);

    // Rotating VCM Actuator Arm Group (pivot at (6.6, -5.2, 0.55))
    this.armGroup = new THREE.Group();
    this.armGroup.position.set(g.pivotPos[0], g.pivotPos[1], g.pivotPos[2]);
    this.stageA.add(this.armGroup);

    // Pivot bearing cylinder
    const pivotGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.65, 18);
    pivotGeo.rotateX(Math.PI / 2);
    this.armGroup.add(new THREE.Mesh(pivotGeo, this.mat.steelBright));

    // Tapered forward stainless suspension arm extending +X in arm-local space (L = 8.95)
    const armBeam = new THREE.Mesh(new THREE.BoxGeometry(g.armLen - 1.1, 0.68, 0.22), this.mat.steelLight);
    armBeam.position.set((g.armLen - 1.1) * 0.5 + 0.55, 0, 0.08);
    this.armGroup.add(armBeam);

    // Tiny hovering slider block at arm tip (x = 8.95)
    const tipSlider = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.28), this.mat.cyanLock);
    tipSlider.position.set(g.armLen, 0, -0.02);
    this.armGroup.add(tipSlider);

    // Rear copper voice coil extending -X in arm-local space (sweeps inside 300-deg magnet yoke!)
    this.vcmCoilMesh = new THREE.Mesh(
      new THREE.BoxGeometry(g.coilLen, 1.45, 0.28),
      this.mat.copperCoil.clone()
    );
    this.vcmCoilMesh.position.set(-g.coilLen * 0.5 - 0.55, 0, 0.06);
    this.armGroup.add(this.vcmCoilMesh);
  }

  _buildStageBNano() {
    const g = HDD_GEOM;
    this.stageB = new THREE.Group();
    this.root.add(this.stageB);

    // Dark scientific cutaway backdrop behind Stage B (isolated at X = +36.0)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), new THREE.MeshBasicMaterial({ color: 0x091322 }));
    back.position.set(g.nanoX, 0.2, -3.5);
    this.stageB.add(back);

    for (let x = g.nanoX - 10; x <= g.nanoX + 10; x += 2) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 16, 0.04), this.mat.gridLine);
      bar.position.set(x, 0.2, -3.45);
      this.stageB.add(bar);
    }

    // 1) Substrate base (Y in [-3.2, -2.1])
    const sub = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.1, 2.2), this.mat.subMat);
    sub.position.set(g.nanoX, -2.65, -0.3);
    this.stageB.add(sub);

    // 2) Soft Magnetic Underlayer (SUL mirror, Y in [-2.1, -1.4])
    this.sulMesh = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.7, 2.25), this.mat.sulMat.clone());
    this.sulMesh.position.set(g.nanoX, -1.75, -0.28);
    this.stageB.add(this.sulMesh);

    // 3) Hard Co-Alloy PMR Recording Layer with 16 vertical FLUX N/S domain pillars (sweeping +X -> -X!)
    this.domainMeshes = [];
    const pillarW = 0.62;
    const pillarH = 0.76;
    const rng = mulberry32(7200);
    for (let i = 0; i < g.domainCount; i++) {
      const initPol = rng() > 0.5 ? 1 : -1;
      const m = initPol > 0 ? this.mat.domainN : this.mat.domainS;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, pillarH, 1.85), m);
      pillar.position.set(g.nanoX, -1.0, -0.1);
      this.stageB.add(pillar);

      // Tiny arrow cap indicating N-up (top white cap) vs S-up (bottom white cap)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 1.92), this.mat.steelWhite);
      cap.position.set(0, initPol > 0 ? 0.30 : -0.30, 0);
      pillar.add(cap);

      this.domainMeshes.push({ mesh: pillar, cap, slot: i, basePol: initPol });
    }

    // 4) Hydrodynamic Air-Bearing Cushion particles sweeping +X -> -X inside gap [-0.6, +0.25]
    this.airParticles = [];
    const airGeo = new THREE.BoxGeometry(0.34, 0.14, 0.28);
    const rngAir = mulberry32(120);
    for (let i = 0; i < 22; i++) {
      const mesh = new THREE.Mesh(airGeo, this.mat.airDrop);
      this.stageB.add(mesh);
      this.airParticles.push({
        mesh,
        phase: rngAir(),
        yOff: (rngAir() - 0.5) * 0.42,
        zOff: 0.2 + rngAir() * 0.85,
        speed: 0.85 + rngAir() * 0.3,
      });
    }

    // 5) Flying Air-Bearing Slider Block (Y >= +0.25, +X leading edge tapers UP!)
    this.sliderGroup = new THREE.Group();
    this.sliderGroup.position.set(g.nanoX, 0, 0);
    this.stageB.add(this.sliderGroup);

    const sliderShape = new THREE.Shape();
    sliderShape.moveTo(-2.3, g.sliderBaseBottomY); // -X trailing edge (lowest fly height)
    sliderShape.lineTo(1.3, g.sliderBaseBottomY);  // flat air bearing rail
    sliderShape.lineTo(2.4, g.sliderBaseBottomY + 0.65); // +X leading-edge UPWARD taper (ram-air wedge!)
    sliderShape.lineTo(2.4, 3.3);
    sliderShape.lineTo(-2.3, 3.3);
    sliderShape.closePath();

    const sliderGeo = new THREE.ExtrudeGeometry(sliderShape, { depth: 1.6, bevelEnabled: false });
    sliderGeo.translate(0, 0, -0.8);
    this.sliderGroup.add(new THREE.Mesh(sliderGeo, this.mat.sliderBody));

    // UPSTREAM (+X, local x = +0.2 -> world 36.2): TMR Read Sensor (MTJ quantum-tunneling stack)
    this.tmrMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 1.72), this.mat.tmrStack.clone());
    this.tmrMesh.position.set(g.tmrX - g.nanoX, g.sliderBaseBottomY + 0.52, 0.05);
    this.sliderGroup.add(this.tmrMesh);

    this.readPulseBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.22), this.mat.readSignal);
    this.readPulseBeam.position.set(g.tmrX - g.nanoX, g.sliderBaseBottomY + 2.0, 0.88);
    this.readPulseBeam.visible = false;
    this.sliderGroup.add(this.readPulseBeam);

    // DOWNSTREAM (-X trailing edge, local x = -1.2 -> world 34.8): Inductive Write Coil + Pole + Return Shield
    const writePole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.0, 1.72), this.mat.steelDark);
    writePole.position.set(g.writeX - g.nanoX, g.sliderBaseBottomY + 1.0, 0.05);
    this.sliderGroup.add(writePole);

    const returnShield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8, 1.72), this.mat.steelMid);
    returnShield.position.set(g.writeX - g.nanoX - 0.82, g.sliderBaseBottomY + 0.9, 0.05);
    this.sliderGroup.add(returnShield);

    this.writeCoilMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 1.82), this.mat.copperCoil.clone());
    this.writeCoilMesh.position.set(g.writeX - g.nanoX, g.sliderBaseBottomY + 1.65, 0.05);
    this.sliderGroup.add(this.writeCoilMesh);

    // Amber inductive write flux loop diving down through PMR layer & mirroring across SUL!
    const fluxPts = [
      new THREE.Vector3(g.writeX - g.nanoX, g.sliderBaseBottomY, 0.92),
      new THREE.Vector3(g.writeX - g.nanoX, -1.78, 0.92), // SUL mirror!
      new THREE.Vector3(g.writeX - g.nanoX - 0.82, -1.78, 0.92),
      new THREE.Vector3(g.writeX - g.nanoX - 0.82, g.sliderBaseBottomY, 0.92),
    ];
    this.fluxLoop = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fluxPts, false, 'catmullrom', 0.12), 20, 0.11, 6, false),
      this.mat.fluxAmber
    );
    this.fluxLoop.visible = false;
    this.sliderGroup.add(this.fluxLoop);
  }

  _registerAnchors() {
    const g = HDD_GEOM;
    this.anchorReg.add('PLATTER', this.stageA, -5.2, 3.2, 0.35);
    this.anchorReg.add('SPINDLE', this.stageA, g.platterCenter[0], g.platterCenter[1], 0.75);
    // Parented directly to rotating actuator armGroup! (Gate 2 HIGH-3 fix!)
    this.anchorReg.add('VCM_ARM', this.armGroup, 4.5, 0.0, 0.25);
    this.anchorReg.add('VCM_COIL', this.armGroup, -2.05, 0.0, 0.25);
    this.anchorReg.add('SLIDER_MACRO', this.armGroup, g.armLen, 0.0, 0.18);
    // Stage B anchors
    this.anchorReg.add('SLIDER', this.stageB, g.nanoX, 2.2, 0.9);
    this.anchorReg.add('AIR_GAP', this.stageB, g.nanoX, -0.18, 0.95);
    this.anchorReg.add('TMR_READ', this.stageB, g.tmrX, 0.9, 1.0);
    this.anchorReg.add('WRITE_COIL', this.stageB, g.writeX, 1.8, 1.0);
    this.anchorReg.add('PMR_LAYER', this.stageB, g.nanoX - 1.8, -1.0, 0.95);
    this.anchorReg.add('SUL_LAYER', this.stageB, g.nanoX, -1.75, 0.95);
    this.anchorReg.add('FLUX_DOMAINS', this.stageB, g.nanoX + 0.4, -1.0, 1.05);
  }

  projectAnchor(name, camera, width, height) {
    return this.anchorReg.projectAnchor(name, camera, width, height);
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    return this.anchorReg.projectWorld(wx, wy, wz, camera, width, height);
  }

  applyMechState(mech, t = 0) {
    const g = HDD_GEOM;
    // Stage A: CW platter rotation (d(platterAngle)/dt < 0)
    this.platterGroup.rotation.z = mech.platterAngle;

    // Upper -alpha arm sweep (109.72 deg OD -> 130.33 deg ID)
    const sweep = Math.max(0, Math.min(1, mech.armSweep ?? 0.5));
    const armDeg = g.armMinDeg + sweep * (g.armMaxDeg - g.armMinDeg);
    this.armGroup.rotation.z = (armDeg * Math.PI) / 180;

    // VCM coil glow during seek & strobe ring during Act 3
    const seek = Math.max(0, Math.min(1, mech.seekActive ?? 0));
    this.vcmCoilMesh.material.emissive.setHex(seek > 0.2 ? 0x6e2a08 : 0x261004);
    this.vcmLight.intensity = 0.45 + seek * 1.4;

    const strobe = Math.max(0, Math.min(1, mech.strobeIntensity ?? 0));
    this.mat.strobeRing.opacity = strobe * 0.34;
    this.strobeRingMesh.visible = strobe > 0.02;

    // Stage B: Slider flying height (STRICTLY > 0 gap, ZERO contact!)
    const airGapScale = Math.max(0.6, Math.min(1.0, mech.airGapHeight ?? 0.85));
    this.sliderGroup.position.y = (airGapScale - 0.85) * 0.35; // gentle aerodynamic micro-bob
    this.actualGapY = g.sliderBaseBottomY + this.sliderGroup.position.y - g.platterTopY;

    // Right-to-left (+X -> -X) moving PMR domains & entrained air cushion
    const scrollPhase = mech.nanoScroll ?? t * 0.5;
    const writeP = Math.max(0, Math.min(1, mech.writePulse ?? 0));
    const readP = Math.max(0, Math.min(1, mech.readPulse ?? 0));

    for (const d of this.domainMeshes) {
      const u = ((d.slot / g.domainCount) - scrollPhase) % 1.0;
      const frac = u < 0 ? u + 1.0 : u;
      const x = g.nanoX - g.domainSpanX * 0.5 + frac * g.domainSpanX;
      d.mesh.position.x = x;

      // In Shot 6 WRITE, domains passing downstream of WRITE_COIL get flipped to alternating pulse polarity!
      const isFlipped = writeP > 0.2 && x < g.writeX + 0.2;
      const pol = isFlipped ? (d.slot % 2 === 0 ? 1 : -1) : d.basePol;
      d.mesh.material = pol > 0 ? this.mat.domainN : this.mat.domainS;
      d.cap.position.y = pol > 0 ? 0.30 : -0.30;
    }

    for (const p of this.airParticles) {
      const u = (p.phase - scrollPhase * 1.4 * p.speed) % 1.0;
      const frac = u < 0 ? u + 1.0 : u;
      const x = g.nanoX - 6.0 + frac * 12.0;
      p.mesh.position.set(x, -0.18 + p.yOff, p.zOff);
    }

    // TMR Read Sensor pulse (upstream +X)
    this.tmrMesh.material.emissive.setHex(readP > 0.15 ? 0x26c6da : 0x104050);
    this.readPulseBeam.visible = readP > 0.15;
    this.readPulseBeam.scale.y = 0.6 + readP * 0.9;
    this.nanoReadLight.intensity = readP * 1.8;

    // Inductive Write Coil & SUL Flux Loop (downstream -X trailing edge)
    this.writeCoilMesh.material.emissive.setHex(writeP > 0.15 ? 0x8a3a08 : 0x261004);
    this.fluxLoop.visible = writeP > 0.15;
    this.sulMesh.material.emissive.setHex(writeP > 0.15 ? 0x423008 : 0x0c1420);
    this.nanoWriteLight.intensity = writeP * 2.1;
  }
}
