/**
 * Shared 3D cutaway modeling, timeline math & anchor projection utilities (core/engine)
 * - Consolidates interpolation, deterministic PRNG, unit-aware SLOW-MO auto-differentiation (S/MS/US/NS),
 *   +Z-open cutaway tubes, coil springs, and the standard engineering material palette.
 */

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * clamp(t);
export const smooth = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const seg = (t, t0, t1) => (t1 === t0 ? 0 : clamp((t - t0) / (t1 - t0)));

/**
 * Deterministic PRNG (guarantees 100% identical particles when rendering frames out of order)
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
 * Round to 2 significant figures (e.g., 1423 -> 1400, 83.4 -> 83)
 */
export function roundTo2SigFigs(n) {
  if (!Number.isFinite(n) || n <= 1) return 1;
  const digits = Math.floor(Math.log10(n));
  if (digits < 2) return Math.max(1, Math.round(n));
  const factor = Math.pow(10, digits - 1);
  return Math.round(n / factor) * factor;
}

const UNITS_PER_SEC = {
  S: 1.0,
  MS: 1e3,
  US: 1e6,
  NS: 1e9,
};

/**
 * Automatically compute the SLOW-MO 1/N denominator via central finite difference of valFn(t).
 * Supports time units 'S' | 'MS' | 'US' | 'NS' (defaults to 'MS' for backward compatibility).
 * Call as:
 *   computeSlowMoDenom(t, msFn, 0.05, 0.0, 40.0)
 *   computeSlowMoDenom(t, nsFn, { unit: 'NS', dt: 0.05, minT: 3.0, maxT: 34.8 })
 */
export function computeSlowMoDenom(t, valFn, dtOrOpts = 0.05, minT = 0.0, maxT = 40.0) {
  let dt = 0.05;
  let loT = minT;
  let hiT = maxT;
  let unit = 'MS';

  if (dtOrOpts && typeof dtOrOpts === 'object') {
    dt = dtOrOpts.dt ?? 0.05;
    loT = dtOrOpts.minT ?? 0.0;
    hiT = dtOrOpts.maxT ?? 40.0;
    unit = String(dtOrOpts.unit || 'MS').toUpperCase();
  } else if (typeof dtOrOpts === 'number') {
    dt = dtOrOpts;
  }

  const unitsPerSec = UNITS_PER_SEC[unit] ?? 1e3;
  const minRate = unit === 'NS' ? 1e-9 : unit === 'US' ? 1e-6 : 1e-3;

  const t0 = Math.max(loT, t - dt);
  const t1 = Math.min(hiT, t + dt);
  const span = Math.max(1e-4, t1 - t0);
  const dValDt = Math.max(minRate, (valFn(t1) - valFn(t0)) / span);
  const rawDenom = unitsPerSec / dValDt;
  return roundTo2SigFigs(rawDenom);
}

/**
 * Helper to create a unit-aware SLOW-MO badge object
 */
export function makeSlowMoBadge(t, valFn, dtOrOpts = 0.05, minT = 0.0, maxT = 40.0) {
  const denom = computeSlowMoDenom(t, valFn, dtOrOpts, minT, maxT);
  return { mode: 'SLOW', text: `SLOW-MO 1/${denom.toLocaleString('en-US')}` };
}

/**
 * Linear + smoothstep interpolator for a camera keyframe table
 * @param {Array<number[]>} camKeys - [[time, camX, camY, camZ, lookX, lookY, lookZ, fov], ...]
 * @param {number} t - Current time in seconds
 */
export function evalCameraKeys(camKeys, t) {
  if (t <= camKeys[0][0]) {
    const k = camKeys[0];
    return { pos: [k[1], k[2], k[3]], look: [k[4], k[5], k[6]], fov: k[7] };
  }
  for (let i = 0; i < camKeys.length - 1; i++) {
    const a = camKeys[i];
    const b = camKeys[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const u = smooth((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      return {
        pos: [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)],
        look: [lerp(a[4], b[4], u), lerp(a[5], b[5], u), lerp(a[6], b[6], u)],
        fov: lerp(a[7], b[7], u),
      };
    }
  }
  const k = camKeys[camKeys.length - 1];
  return { pos: [k[1], k[2], k[3]], look: [k[4], k[5], k[6]], fov: k[7] };
}

/**
 * Create the workspace standard engineering signature color material palette
 */
export function createStandardPalette(THREE) {
  return {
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
    cyanLock: new THREE.MeshLambertMaterial({ color: 0x35e4f5, emissive: 0x0c4250 }),
    cyanAccent: new THREE.MeshLambertMaterial({ color: 0x56ecff, emissive: 0x0e3a46 }),
    springBlue: new THREE.MeshLambertMaterial({ color: 0x4ca4ff, emissive: 0x102a52 }),
    activeRed: new THREE.MeshLambertMaterial({ color: 0xe05238, emissive: 0x220804 }),
    searBeige: new THREE.MeshLambertMaterial({ color: 0xeadca4 }),
    fireCore: new THREE.MeshBasicMaterial({ color: 0xfff8cc }),
    fireMid: new THREE.MeshBasicMaterial({ color: 0xffb338 }),
    fireOuter: new THREE.MeshBasicMaterial({ color: 0xff621c }),
    dust: new THREE.MeshBasicMaterial({ color: 0x7a8698 }),
  };
}

/**
 * +X-aligned semicircular cutaway tube geometry (+Z camera front-open standard built in)
 * - After rotateY(+PI/2), 2D +X maps to -Z (back wall), so defaults (-0.58*PI, 1.16*PI) always leave +Z open.
 */
export function createCutawayTube(
  THREE,
  outerR,
  innerR,
  length,
  thetaStart = -Math.PI * 0.58,
  thetaLength = Math.PI * 1.16
) {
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
 * Create an X-axis coil spring mesh (supports live stretch/compression via scale.x)
 */
export function createCoilSpring(THREE, length, radius, turns, tubeRadius, material) {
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
 * 3D anchor registry and 2D screen-space projection helper
 */
export class AnchorRegistry {
  constructor(THREE) {
    this.THREE = THREE;
    this.anchors = {};
  }

  add(name, parent, x = 0, y = 0, z = 0) {
    const o = new this.THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    this.anchors[name] = o;
    return o;
  }

  projectAnchor(name, camera, width, height) {
    const obj = this.anchors[name];
    if (!obj) return null;
    const v = new this.THREE.Vector3();
    obj.getWorldPosition(v);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      z: v.z,
    };
  }

  projectWorld(wx, wy, wz, camera, width, height) {
    const v = new this.THREE.Vector3(wx, wy, wz);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      z: v.z,
    };
  }
}
