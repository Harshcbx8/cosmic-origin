/**
 * Solar system scale — radii from real ratios (Earth = 1).
 * Distances: linear AU from Earth–Sun baseline (planets at au × OPENING_AU_UNIT).
 * Moon sits closer for a natural Earth disk from FPP; Sun sits farther so it isn’t glued to Earth.
 */

import * as THREE from 'three';

/** Mean radii relative to Earth (IAU / NASA fact sheets). */
export const REAL_RADIUS = {
  mercury: 1.2,
  venus: 2,
  earth: 1.0,
  moon: 0.07,
  mars: 0.92,
  jupiter: 10.21,
  saturn: 5,
  uranus: 6,
  neptune: 8,
  sun: 80,
};

/** Earth mesh radius in story units — all other bodies = REAL_RADIUS * EARTH_R. */
export const EARTH_R = 1.0;

/** Earth = 1.0 reference radius (story units). */
export const SOLAR_PLANETS = [
  { id: 'mercury', name: 'Mercury', texKey: 'mercury', au: 0.49, radius: EARTH_R * REAL_RADIUS.mercury, tilt: 0.02, spin: 0.55, color: 0xb1b1b1, phase: 0.55, roughness: 1, bump: true },
  { id: 'venus', name: 'Venus', texKey: 'venus', au: 0.82, radius: EARTH_R * REAL_RADIUS.venus, tilt: 0.03, spin: 0.22, color: 0xe8cda0, phase: 2.15, roughness: 1, atmosphere: true },
    { id: 'mars', name: 'Mars', texKey: 'mars', au: 5.5, radius: EARTH_R * REAL_RADIUS.mars, tilt: 0.05, spin: 0.45, color: 0xc1440e, phase: 4.85, roughness: 1, bump: true },
    { id: 'jupiter', name: 'Jupiter', texKey: 'jupiter', au: 8.2, radius: EARTH_R * REAL_RADIUS.jupiter, tilt: 0.04, spin: 0.85, color: 0xc9a36c, phase: 1.05, roughness: 1, metalness: 0 },
    // Jupiter has faint dust rings in reality — omitted (nearly invisible to eye)
  {
    id: 'saturn',
    name: 'Saturn',
    texKey: 'saturn',
    au: 13.5,
    radius: EARTH_R * REAL_RADIUS.saturn,
    tilt: 0.06,
    spin: 0.7,
    color: 0xe6d3a3,
    rings: true,
    ringStyle: 'ice', // bright water-ice A/B/C (Cassini)
    ringInner: 1.12,
    ringOuter: 2.68,
    ringTilt: 0.366, // ~26.7°
    ringOpacity: 0.92,
    ringColor: 0xf2ebe0,
    phase: 2.55,
    roughness: 1,
  },
  {
    id: 'uranus',
    name: 'Uranus',
    texKey: 'uranus',
    au: 19.2,
    radius: EARTH_R * REAL_RADIUS.uranus,
    tilt: 0.08,
    spin: 0.55,
    color: 0x9fd6e5,
    rings: true,
    ringStyle: 'darkNarrow', // coal-dark narrow rings
    ringInner: 1.6,
    ringOuter: 1.95,
    ringTilt: 1.71, // ~98° — near edge-on
    ringOpacity: 0.55,
    ringColor: 0x2a2a2e,
    phase: 4.35,
    roughness: 1,
  },
  {
    id: 'neptune',
    name: 'Neptune',
    texKey: 'neptune',
    au: 30.1,
    radius: EARTH_R * REAL_RADIUS.neptune,
    tilt: 0.05,
    spin: 0.5,
    color: 0x3f54ba,
    rings: true,
    ringStyle: 'darkFaint', // faint dusty arcs
    ringInner: 1.55,
    ringOuter: 1.88,
    ringTilt: 0.49,
    ringOpacity: 0.45,
    ringColor: 0x1a1c22,
    phase: 0.85,
    roughness: 1,
  },
];

/**
 * Debris ring — rocky/icy chunks in an annulus (no flat image plane).
 * Styles: ice (Saturn), darkNarrow (Uranus), darkFaint (Neptune).
 */
export function createPlanetRing(innerR, outerR, opts = {}) {
  const root = new THREE.Group();
  root.name = 'asteroidDebrisRing';
  root.userData.isPlanetRing = true;
  root.userData.ringInner = innerR;
  root.userData.ringOuter = outerR;
  const style = opts.style || (opts.dense ? 'ice' : 'darkNarrow');
  root.userData.ringOpts = {
    dense: !!opts.dense,
    style,
    mobile: !!opts.mobile,
    rockScale: opts.rockScale ?? 1,
    thickness: opts.thickness,
    gaps: opts.gaps,
    color: opts.color,
    tilt: opts.tilt || 0,
    count: opts.count,
  };

  const mobile = !!opts.mobile;
  const defaultCount =
    style === 'ice' ? 9200 : style === 'darkNarrow' ? 1600 : 700;
  const baseCount = opts.count ?? defaultCount;
  const n = mobile ? Math.max(280, Math.floor(baseCount * 0.42)) : baseCount;

  let geo = opts.geometry;
  let ownsGeo = false;
  if (!geo) {
    geo = new THREE.IcosahedronGeometry(1, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const m = 0.75 + Math.random() * 0.55;
      pos.setXYZ(i, x * m, y * m, z * m);
    }
    geo.computeVertexNormals();
    ownsGeo = true;
  }

  const ice = style === 'ice';
  const mat =
    opts.material?.clone?.() ||
    new THREE.MeshStandardMaterial({
      color: opts.color ?? (ice ? 0xf2ebe0 : 0x2a2a2e),
      roughness: 1,
      metalness: 0,
      emissive: opts.emissive ?? (ice ? 0x4a3c28 : 0x050508),
      emissiveIntensity: opts.emissiveIntensity ?? (ice ? 0.28 : 0.04),
      flatShading: !opts.geometry,
    });
  if (opts.color != null && mat.color) mat.color.set(opts.color);
  if (opts.emissive != null && mat.emissive) mat.emissive.set(opts.emissive);
  if (opts.emissiveIntensity != null) mat.emissiveIntensity = opts.emissiveIntensity;
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.userData.ownsGeometry = ownsGeo;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const span = Math.max(1e-4, outerR - innerR);
  const rockScale = opts.rockScale ?? (ice ? 1.15 : style === 'darkNarrow' ? 0.45 : 0.32);
  const gaps = opts.gaps !== false && ice;
  const sizeMul = opts.geometry ? (ice ? 0.72 : 0.4) : ice ? 1.15 : 0.55;
  const thick = opts.thickness ?? (ice ? 0.016 : style === 'darkNarrow' ? 0.004 : 0.003);

  let written = 0;
  let guard = 0;
  while (written < n && guard < n * 5) {
    guard += 1;
    let rNorm = Math.random();
    let gapDust = false;
    if (gaps) {
      // Cassini Division (~real): sparse dust, not a hard empty hoop
      if (rNorm > 0.42 && rNorm < 0.52) {
        if (Math.random() > 0.2) continue;
        gapDust = true;
      }
      // Soft Encke-like notch — thin, not a second void
      if (rNorm > 0.72 && rNorm < 0.755) {
        if (Math.random() > 0.35) continue;
        gapDust = true;
      }
    }
    if (style === 'darkNarrow') {
      const band = Math.floor(Math.random() * 4) / 4;
      rNorm = band + Math.random() * 0.08;
    } else if (style === 'darkFaint') {
      rNorm = Math.pow(rNorm, 0.55);
    } else if (!gapDust) {
      // Bias mass into bright A/B bands
      rNorm = Math.pow(rNorm, 0.72);
    }
    const r = innerR + span * Math.min(0.999, rNorm);
    let a = Math.random() * Math.PI * 2;
    if (style === 'darkFaint') {
      const arc = Math.floor(Math.random() * 3);
      a = arc * ((Math.PI * 2) / 3) + (Math.random() - 0.5) * 0.55;
    }
    const y = (Math.random() - 0.5) * span * thick * (gapDust ? 0.6 : 1);
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const s =
      (ice ? 0.0045 + Math.random() * 0.018 : 0.002 + Math.random() * 0.007) *
      rockScale *
      Math.max(0.22, innerR * (ice ? 0.38 : 0.22)) *
      sizeMul *
      (gapDust ? 0.45 : 1);
    dummy.scale.set(s * (0.65 + Math.random() * 0.9), s * (0.45 + Math.random()), s * (0.65 + Math.random() * 0.9));
    dummy.rotation.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
    dummy.updateMatrix();
    mesh.setMatrixAt(written, dummy.matrix);
    written += 1;
  }
  while (written < n) {
    const r = THREE.MathUtils.lerp(innerR + span * 0.4, outerR, Math.random());
    const a = Math.random() * Math.PI * 2;
    dummy.position.set(Math.cos(a) * r, (Math.random() - 0.5) * span * thick, Math.sin(a) * r);
    const s = (ice ? 0.005 : 0.0025) * rockScale * Math.max(0.2, innerR * 0.3) * sizeMul;
    dummy.scale.setScalar(s);
    dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    dummy.updateMatrix();
    mesh.setMatrixAt(written, dummy.matrix);
    written += 1;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  root.add(mesh);
  root.rotation.x = opts.tilt || 0;
  root.userData.spin = ice ? 0.02 + Math.random() * 0.03 : 0.01 + Math.random() * 0.015;
  return root;
}

/**
 * Helio AU unit — clears Sun disc.
 */
export const HELIO_AU_UNIT = 3520;

/** Opening Earth–Sun (1 AU) baseline. */
export const OPENING_AU_UNIT = 4520;

/** Keep current Earth–Mars visual gap; scale other outers from real AU ratios. */
export const OPENING_EARTH_ORBIT = OPENING_AU_UNIT;
/** Prior packed Mars distance (1.35 × 1.4 × AU) — reference gap for outers. */
export const OPENING_MARS_ORBIT = OPENING_AU_UNIT * 1.35 * 1.4;
export const OPENING_MARS_AU = 1.52;
/** Stretch Mars→Jupiter→…→Neptune gaps — read as depth after outbound flip. */
export const OPENING_OUTER_GAP = 2.35;

/**
 * Orbit radius from Sun during opening film.
 * Mars keeps the packed Earth–Mars gap; farther outers use real AU ratios × OUTER_GAP.
 */
export function openingOrbitRadius(au, id) {
  const rE = OPENING_EARTH_ORBIT;
  const rM = OPENING_MARS_ORBIT;
  const dEM = rM - rE;
  if (id === 'mars' || (au > 1.4 && au < 1.7)) return rM;
  if (au <= 1) {
    // Mercury / Venus — sunward of Earth on real fractions of 1 AU
    return rE * Math.max(0.28, au);
  }
  return rE + dEM * ((au - 1) / (OPENING_MARS_AU - 1)) * OPENING_OUTER_GAP;
}

export const EARTH_AXIAL_TILT = (23.44 * Math.PI) / 180;

export function keplerOrbitRate(au, earthRate = 0.055) {
  return earthRate / Math.pow(Math.max(0.25, au), 1.5);
}

/**
 * Opening tableau — shared openScale keeps Earth/Moon/Sun/planet radius ratios.
 */
export const OPENING_LAYOUT = {
  earthPos: [0, 0.15, 0],
  earthRadius: EARTH_R,
  cloudRadius: EARTH_R * 1.0022,
  atmosRadius: EARTH_R * 1.05,
  moonRadius: EARTH_R * REAL_RADIUS.moon,
  moonOpenScale: 0.25,
  moonOrbitRadius: EARTH_R * 3.25,
  moonOrbitAngle: 0,
  moonOrbitTilt: 0.06,
  earthOpenScale: 9.6,
  sunDistance: 3520,
  sunLateral: [28, 14, 10],
  sunMeshRadius: EARTH_R * REAL_RADIUS.sun,
  sunOpenScale: 14.4,
  sunHelioPos: [0, 1.2, 0],
  startOrbitAngle: 0.05,
  orbitSweep: 0.22,
  sunArcStart: Math.PI * 0.52,
  sunArcEnd: -Math.PI * 0.48,
  planetOpenScale: 9.6,
  /** Cinematic flyby scales (~1.75× prior pack for closer L/R passes). */
  planetFlybyScaleMars: 450,
  planetFlybyScaleJupiter: 455,
  planetFlybyScaleSaturn: 404,
  /** Uranus / Neptune locked to prior Jupiter world × 1.75. */
  planetFlybyScalePriorJupiter: 228,
};

/** Flyby group scale — cinematic sizes for Mars→Neptune passes. */
export function openingFlybyScale(id) {
  const L = OPENING_LAYOUT;
  if (id === 'mars') return L.planetFlybyScaleMars;
  if (id === 'jupiter') return L.planetFlybyScaleJupiter;
  if (id === 'saturn') return L.planetFlybyScaleSaturn;
  // Uranus / Neptune: same world size as prior Jupiter pack
  const priorJWorld = REAL_RADIUS.jupiter * L.planetFlybyScalePriorJupiter;
  const r = REAL_RADIUS[id];
  if (r > 0) return priorJWorld / r;
  return L.planetFlybyScalePriorJupiter;
}

export function openingSunPosition(earthWorld, moonWorld, out) {
  const { sunDistance, sunLateral } = OPENING_LAYOUT;
  out.copy(earthWorld).sub(moonWorld);
  if (out.lengthSq() < 1e-8) out.set(0, 0.05, 1);
  out.normalize().multiplyScalar(sunDistance).add(earthWorld);
  out.x += sunLateral[0];
  out.y += sunLateral[1];
  out.z += sunLateral[2];
  return out;
}

/** World-space moon radius during opening (moonMesh parented to earth). */
export function openingMoonWorldRadius(earthScale = OPENING_LAYOUT.earthOpenScale) {
  const L = OPENING_LAYOUT;
  return L.moonRadius * earthScale * (L.moonOpenScale ?? 1);
}
