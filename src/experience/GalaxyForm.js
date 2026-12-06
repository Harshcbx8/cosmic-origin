import * as THREE from 'three';
import { createSharpStarTexture } from './assets.js';

/**
 * Form a large Milky Way plate from the same sharp space-star sprites
 * used in the backdrop, plus asteroid volume in the arms.
 */
export function createFormingGalaxy({ glowMap, mobile = false, rockGeo = null, rockMat = null } = {}) {
  const count = mobile ? 28000 : 62000;
  const branches = 4;
  const radiusMax = mobile ? 64 : 92;
  const starMap = createSharpStarTexture(64) || glowMap || null;

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const galaxyHome = new Float32Array(count * 3);
  const bangSeed = new Float32Array(count * 3);

  const coreCol = new THREE.Color(0xfff4d0);
  const coreWarm = new THREE.Color(0xffb050);
  const armMag = new THREE.Color(0xc878c0);
  const armBlue = new THREE.Color(0x88a8ff);
  const armDeep = new THREE.Color(0x6070c0);
  const dustCol = new THREE.Color(0x2a2218);
  const mixed = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const roll = Math.random();
    // Dense spiral pattern: more arm stars, tight lanes
    let layer = 0;
    if (roll > 0.9) layer = 2; // bright core
    else if (roll > 0.72) layer = 1; // dust lane

    let x = 0;
    let y = 0;
    let z = 0;

    if (layer === 2) {
      const r = Math.pow(Math.random(), 0.7) * radiusMax * 0.12;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      x = r * Math.sin(ph) * Math.cos(th);
      y = r * Math.cos(ph) * 0.14;
      z = r * Math.sin(ph) * Math.sin(th);
      mixed.copy(coreCol).lerp(coreWarm, Math.random() * 0.45);
      const b = 1.2 + Math.random() * 0.5;
      colors[i3] = mixed.r * b;
      colors[i3 + 1] = mixed.g * b;
      colors[i3 + 2] = mixed.b * b;
    } else {
      const u = Math.random();
      // Prefer mid-arm density for classic galaxy pattern
      const radius = Math.pow(u, 0.62) * radiusMax;
      const branch = ((i % branches) / branches) * Math.PI * 2;
      const spin = radius * 0.62;
      // Narrow arm width → dense readable spiral
      const armWidth = layer === 1 ? 0.028 : 0.016;
      const scatter = Math.pow(Math.random(), 3.2) * (armWidth + radius * 0.004);
      const sx = (Math.random() < 0.5 ? 1 : -1) * scatter * radiusMax;
      const sz = (Math.random() < 0.5 ? 1 : -1) * scatter * radiusMax * 0.9;
      const plateH = layer === 1 ? 0.14 : 0.07;
      const sy =
        Math.pow(Math.random(), 4.5) *
        (Math.random() < 0.5 ? 1 : -1) *
        (0.02 + (1 - radius / radiusMax) * 0.35) *
        plateH;

      x = Math.cos(branch + spin) * radius + sx;
      y = sy;
      z = Math.sin(branch + spin) * radius + sz;
      const t = radius / radiusMax;

      if (layer === 1) {
        mixed.copy(dustCol).lerp(coreWarm, 0.18);
        const b = 0.4 + Math.random() * 0.35;
        colors[i3] = mixed.r * b;
        colors[i3 + 1] = mixed.g * b;
        colors[i3 + 2] = mixed.b * b;
      } else if (t < 0.16) {
        mixed.copy(coreCol).lerp(coreWarm, t / 0.16);
        const b = 1.1 + Math.random() * 0.4;
        colors[i3] = mixed.r * b;
        colors[i3 + 1] = mixed.g * b;
        colors[i3 + 2] = mixed.b * b;
      } else if (t < 0.42) {
        mixed.copy(coreWarm).lerp(armMag, (t - 0.16) / 0.26);
        const b = 0.75 + Math.random() * 0.45;
        colors[i3] = mixed.r * b;
        colors[i3 + 1] = mixed.g * b;
        colors[i3 + 2] = mixed.b * b;
      } else if (t < 0.72) {
        mixed.copy(armMag).lerp(armBlue, (t - 0.42) / 0.3);
        const b = 0.6 + Math.random() * 0.45;
        colors[i3] = mixed.r * b;
        colors[i3 + 1] = mixed.g * b;
        colors[i3 + 2] = mixed.b * b;
      } else {
        mixed.copy(armBlue).lerp(armDeep, (t - 0.72) / 0.28);
        const b = 0.45 + Math.random() * 0.4;
        colors[i3] = mixed.r * b;
        colors[i3 + 1] = mixed.g * b;
        colors[i3 + 2] = mixed.b * b;
      }
    }

    galaxyHome[i3] = x;
    galaxyHome[i3 + 1] = y;
    galaxyHome[i3 + 2] = z;

    const seedArm = (i % branches) / branches;
    const seedR = 0.2 + Math.pow(Math.random(), 0.65) * 0.95;
    const seedAng = seedArm * Math.PI * 2 + seedR * 2.6;
    bangSeed[i3] = Math.cos(seedAng) * seedR;
    bangSeed[i3 + 1] = (Math.random() - 0.5) * 0.28 * seedR;
    bangSeed[i3 + 2] = Math.sin(seedAng) * seedR;

    positions[i3] = 0;
    positions[i3 + 1] = 0;
    positions[i3 + 2] = 0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Sharp space-star sprite, world-sized (local plate — not backdrop px shells)
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: starMap,
      size: mobile ? 1.6 : 2.4,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
      toneMapped: false,
    })
  );
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 2;

  const group = new THREE.Group();
  group.add(points);

  // Central energy source — bigger, brighter sun-like core
  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowMap || starMap,
      color: 0xffb060,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    })
  );
  coreGlow.scale.set(14, 14, 1);
  coreGlow.visible = false;
  coreGlow.renderOrder = 3;
  const coreHot = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowMap || starMap,
      color: 0xfff2c8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    })
  );
  coreHot.scale.set(5.5, 5.5, 1);
  coreHot.visible = false;
  coreHot.renderOrder = 4;
  group.add(coreGlow, coreHot);

  // Tiny asteroids mixed into arms with the stars (not giant foreground rocks)
  const rockCount = mobile ? 220 : 480;
  const useGeo = rockGeo || new THREE.IcosahedronGeometry(1, 0);
  const useMat =
    rockMat?.clone?.() ||
    new THREE.MeshStandardMaterial({
      color: 0x8a8078,
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });
  const rocks = new THREE.InstancedMesh(useGeo, useMat, rockCount);
  rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rocks.frustumCulled = false;
  rocks.visible = false;
  const rockHomes = new Float32Array(rockCount * 3);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const u = Math.random();
    const radius = (0.22 + Math.pow(u, 0.55) * 0.82) * radiusMax;
    const branch = ((i % branches) / branches) * Math.PI * 2;
    const spin = radius * 0.62;
    const scatter = (Math.random() - 0.5) * radiusMax * 0.025;
    const x = Math.cos(branch + spin) * radius + scatter;
    const y = (Math.random() - 0.5) * (0.2 + radius * 0.006);
    const z = Math.sin(branch + spin) * radius + scatter * 0.7;
    rockHomes[i * 3] = x;
    rockHomes[i * 3 + 1] = y;
    rockHomes[i * 3 + 2] = z;
    const s = 0.04 + Math.random() * 0.09;
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(s);
    dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  group.add(rocks);

  group.rotation.x = 0.92;
  group.rotation.z = 0.16;
  group.userData = {
    points,
    rocks,
    rockHomes,
    rockCount,
    rockDummy: dummy,
    coreGlow,
    coreHot,
    galaxyHome,
    bangSeed,
    count,
    radiusMax,
    baseSpin: 0.0022,
    plateTiltX: 0.92,
    plateTiltZ: 0.16,
    baseSize: mobile ? 1.6 : 2.4,
  };
  return group;
}

export function attachGalaxyRockAssets(group, rockGeo, rockMat) {
  if (!group?.userData?.rocks || !rockGeo) return;
  const old = group.userData.rocks;
  const count = group.userData.rockCount;
  const mat = rockMat?.clone?.() || old.material;
  const next = new THREE.InstancedMesh(rockGeo, mat, count);
  next.instanceMatrix.copy(old.instanceMatrix);
  next.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  next.frustumCulled = false;
  next.visible = old.visible;
  group.remove(old);
  group.add(next);
  group.userData.rocks = next;
}

export function updateFormingGalaxy(
  group,
  { form = 0, dive = 0, bangFlash = 0, origin, scrollSpin = 0 }
) {
  if (!group) return;
  const { points, rocks, rockHomes, rockCount, rockDummy, galaxyHome, bangSeed, count } =
    group.userData;
  const active = form > 0.02 || bangFlash > 0.05 || dive > 0.02;
  group.visible = active;
  const { coreGlow, coreHot } = group.userData;
  if (!active) {
    points.material.opacity = 0;
    if (rocks) rocks.visible = false;
    if (coreGlow) {
      coreGlow.visible = false;
      coreGlow.material.opacity = 0;
    }
    if (coreHot) {
      coreHot.visible = false;
      coreHot.material.opacity = 0;
    }
    return;
  }

  if (origin) group.position.copy(origin);

  // Step-by-step: burst → dense spiral → large plate
  const morph = THREE.MathUtils.smoothstep(form, 0, 1);
  const grow = 1.8 + morph * 2.2 + dive * 0.25;
  group.scale.setScalar(grow);

  const bangRadius = (1.0 + bangFlash * 14) * (1 - morph * 0.9);
  const spin = bangFlash * Math.PI * 2.4;
  const pos = points.geometry.attributes.position;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const sx = bangSeed[i3];
    const sy = bangSeed[i3 + 1];
    const sz = bangSeed[i3 + 2];
    const ang0 = Math.atan2(sz, sx) + spin * (0.5 + (i % 11) * 0.03);
    const rr = Math.hypot(sx, sz) * bangRadius;
    const bx = Math.cos(ang0) * rr;
    const by = sy * bangRadius * (0.55 + bangFlash * 0.3);
    const bz = Math.sin(ang0) * rr;
    const pullIn = dive * dive * 0.32;
    pos.setXYZ(
      i,
      THREE.MathUtils.lerp(bx, galaxyHome[i3] * (1 - pullIn), morph),
      THREE.MathUtils.lerp(by, galaxyHome[i3 + 1] * (1 - pullIn * 0.5), morph),
      THREE.MathUtils.lerp(bz, galaxyHome[i3 + 2] * (1 - pullIn), morph)
    );
  }
  pos.needsUpdate = true;

  const armFade = 1 - THREE.MathUtils.smoothstep(dive, 0.65, 0.98);
  points.material.opacity = Math.min(1, 0.85 + morph * 0.15) * Math.max(0.5, armFade);
  const baseSize = group.userData.baseSize || 2.4;
  points.material.size = baseSize * (1.0 + morph * 0.35) * (1 - dive * 0.15);
  points.visible = true;

  // Bigger / brighter sun-type core in galaxy center
  if (coreGlow && coreHot) {
    const coreOn = morph > 0.12;
    const coreFade = Math.max(0.55, armFade) * THREE.MathUtils.smoothstep(morph, 0.12, 0.4);
    coreGlow.visible = coreOn;
    coreHot.visible = coreOn;
    coreGlow.material.opacity = coreOn ? 0.82 * coreFade : 0;
    coreHot.material.opacity = coreOn ? 1.0 * coreFade : 0;
    const gs = 16 + morph * 12;
    const hs = 6.5 + morph * 4.5;
    coreGlow.scale.set(gs, gs, 1);
    coreHot.scale.set(hs, hs, 1);
  }

  if (rocks && rockHomes && rockDummy) {
    const showRocks = morph > 0.18;
    rocks.visible = showRocks;
    if (showRocks) {
      const pull = dive * dive * 0.28;
      for (let i = 0; i < rockCount; i++) {
        const i3 = i * 3;
        rockDummy.position.set(
          rockHomes[i3] * (1 - pull),
          rockHomes[i3 + 1] * (1 - pull * 0.5),
          rockHomes[i3 + 2] * (1 - pull)
        );
        // Tiny debris mixed with stars
        rockDummy.scale.setScalar((0.035 + (i % 5) * 0.012) * (0.75 + morph * 0.4));
        rockDummy.rotation.set(i * 0.19, i * 0.15, i * 0.11);
        rockDummy.updateMatrix();
        rocks.setMatrixAt(i, rockDummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
    }
  }

  if (morph > 0.05) {
    const base = group.userData.baseSpin || 0.0022;
    const boost = 1 + Math.max(0, scrollSpin) * 2.0;
    group.rotation.y += base * boost * (1 - dive * 0.2);
    const tx = group.userData.plateTiltX ?? 0.92;
    const tz = group.userData.plateTiltZ ?? 0.16;
    group.rotation.x = THREE.MathUtils.lerp(tx, 0.2, dive);
    group.rotation.z = THREE.MathUtils.lerp(tz, -0.02, dive);
  }
}
