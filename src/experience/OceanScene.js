import * as THREE from 'three';
import { createGalaxySpriteTexture, createHeroGalaxyTexture, makeSoftGalaxyMap } from './assets.js';

/**
 * Wormhole transit tour — galaxy A → throat → galaxy B (another universe).
 *
 * Visual language inspired by:
 * - Interstellar / Morris–Thorne cinematic wormholes (berloop/endurance, optozorax/wormhole)
 * - Tube + streak flythroughs used in WebGL demos when full geodesic RT is too heavy for scroll
 *
 * Keeps createOceanScene / updateOcean export names so Scene wiring stays stable.
 */

function makeTunnelMaterial(mobile) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntensity: { value: 0.55 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vPos;
      uniform float uTime;
      uniform float uProgress;
      uniform float uIntensity;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i=floor(p); vec2 f=fract(p);
        float a=hash(i), b=hash(i+vec2(1.,0.)), c=hash(i+vec2(0.,1.)), d=hash(i+vec2(1.,1.));
        vec2 u=f*f*(3.-2.*f);
        return mix(a,b,u.x)+(c-a)*u.y*(1.-u.x)+(d-b)*u.x*u.y;
      }
      float fbm(vec2 p){
        float v=0.; float a=.5;
        for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.05; a*=.5; }
        return v;
      }

      void main(){
        // u along tube, v around circumference
        float u = vUv.x;
        float v = vUv.y;
        float travel = u * 8.0 - uTime * (2.2 + uProgress * 4.0);

        // Flowing spacetime streaks
        float streaks = 0.0;
        for (int i = 0; i < ${mobile ? 3 : 5}; i++) {
          float fi = float(i);
          float band = abs(fract(v * (6.0 + fi * 3.0) + travel * (0.15 + fi * 0.05) + fi) - 0.5);
          streaks += smoothstep(0.08, 0.0, band) * (0.35 / (1.0 + fi * 0.35));
        }

        float fog = fbm(vec2(travel * 0.35, v * 4.0));
        float wall = 0.16 + fog * 0.38 + streaks * 0.85;

        // Muted teal → indigo → warm grey-tan (less neon cyan/violet/amber)
        vec3 entry = vec3(0.28, 0.4, 0.42);
        vec3 throat = vec3(0.3, 0.28, 0.44);
        vec3 exitC = vec3(0.46, 0.4, 0.34);
        vec3 col = mix(entry, throat, smoothstep(0.0, 0.45, u));
        col = mix(col, exitC, smoothstep(0.5, 1.0, u));
        col = mix(col, vec3(0.58), streaks * 0.22);

        // Soften near mouth and exit
        float mouths = smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.88, u);
        float alpha = clamp(wall * mouths * uIntensity, 0.0, 0.62);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col * (0.85 + streaks * 0.9), alpha);
      }
    `,
  });
}

function makeRingMaterial(color) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createOceanScene({ glowMap, mobile = false, galaxyMaps = [], nebulaMaps = [] } = {}) {
  const group = new THREE.Group();
  group.visible = false;
  // Aligned with wormhole camera flythrough (see CameraPath NEBULA/WORMHOLE beats)
  group.position.set(5, 1.4, -6);
  group.rotation.y = 0;

  const length = mobile ? 48 : 64;
  const radius = mobile ? 3.2 : 4.2;
  const tunnelMat = makeTunnelMaterial(mobile);
  const tunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.15, length, mobile ? 48 : 72, 1, true),
    tunnelMat
  );
  // Cylinder default axis = Y → rotate to fly along −Z
  tunnel.rotation.x = Math.PI / 2;
  tunnel.position.z = -length * 0.35;

  // Einstein-ring style rims at entrance / exit
  const entryRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.98, 0.12, 16, 80),
    makeRingMaterial(0x8a9aab)
  );
  entryRing.position.z = length * 0.15;
  const exitRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.12, 0.16, 16, 80),
    makeRingMaterial(0xa89888)
  );
  exitRing.position.z = -length * 0.85;

  // Fewer throat rings — quieter Einstein tori
  const throatRings = new THREE.Group();
  const ringCount = mobile ? 4 : 6;
  for (let i = 0; i < ringCount; i++) {
    const t = i / Math.max(1, ringCount - 1);
    const r = radius * (0.85 + Math.sin(t * Math.PI) * 0.2);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.04 + t * 0.02, 12, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(0.52 - t * 0.28, 0.22, 0.42),
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.position.z = THREE.MathUtils.lerp(length * 0.1, -length * 0.8, t);
    throatRings.add(ring);
  }

  // Fallback procedural maps until real Hubble stills load
  const galTex = createHeroGalaxyTexture(512);
  const galTexB = createGalaxySpriteTexture(256);
  const mapA = galaxyMaps[0] || galTex;
  const mapB = galaxyMaps[1] || galTex;
  const mapB2 = galaxyMaps[2] || galTexB;

  const galaxyA = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mapA,
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  galaxyA.position.set(0, 0, length * 0.45);
  galaxyA.scale.set(28, 18, 1);

  const galaxyB = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mapB,
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  galaxyB.position.set(0, 0.5, -length * 1.05);
  galaxyB.scale.set(36, 22, 1);

  const galaxyB2 = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mapB2,
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  galaxyB2.position.set(-8, 4, -length * 1.15);
  galaxyB2.scale.set(18, 12, 1);

  // Cosmic cloud / Pillars approach billboards (before throat)
  const nebulaClouds = new THREE.Group();
  const nCount = mobile ? 3 : 5;
  for (let i = 0; i < nCount; i++) {
    const map = nebulaMaps[i % Math.max(1, nebulaMaps.length)] || null;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(18 + i * 4, 12 + i * 3),
      new THREE.MeshBasicMaterial({
        map: map || undefined,
        color: map ? 0xffffff : new THREE.Color().setHSL(0.08 + i * 0.05, 0.55, 0.45),
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    plane.position.set(
      (i % 2 === 0 ? -1 : 1) * (6 + i * 2),
      2 + i * 1.5,
      length * 0.35 - i * 3
    );
    plane.userData.baseOpacity = 0.35;
    nebulaClouds.add(plane);
  }

  // Streak particles rushing through the throat
  const streakN = mobile ? 600 : 1600;
  const streakPos = new Float32Array(streakN * 3);
  const streakSeed = new Float32Array(streakN);
  for (let i = 0; i < streakN; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = radius * (0.15 + Math.random() * 0.75);
    streakPos[i * 3] = Math.cos(a) * rr;
    streakPos[i * 3 + 1] = Math.sin(a) * rr;
    streakPos[i * 3 + 2] = (Math.random() - 0.2) * length;
    streakSeed[i] = Math.random();
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.Points(
    streakGeo,
    new THREE.PointsMaterial({
      map: glowMap,
      color: 0xffffff,
      size: mobile ? 0.12 : 0.18,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );

  // Soft glow at throat center
  const throatGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowMap,
      color: 0xc8a0ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  throatGlow.position.set(0, 0, -length * 0.35);
  throatGlow.scale.set(10, 10, 1);

  // Achievement sparks appear near exit (Universe B)
  const evoCount = mobile ? 100 : 320;
  const evoPos = new Float32Array(evoCount * 3);
  const evoHome = new Float32Array(evoCount * 3);
  for (let i = 0; i < evoCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = 2 + Math.random() * 10;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr * 0.6;
    const z = -length * 0.9 - Math.random() * 8;
    evoPos[i * 3] = x;
    evoPos[i * 3 + 1] = y;
    evoPos[i * 3 + 2] = z;
    evoHome[i * 3] = x;
    evoHome[i * 3 + 1] = y;
    evoHome[i * 3 + 2] = z;
  }
  const evoGeo = new THREE.BufferGeometry();
  evoGeo.setAttribute('position', new THREE.BufferAttribute(evoPos, 3));
  const evolution = new THREE.Points(
    evoGeo,
    new THREE.PointsMaterial({
      map: glowMap,
      color: 0xffd0a0,
      size: 0.35,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );

  group.add(
    tunnel,
    entryRing,
    exitRing,
    throatRings,
    nebulaClouds,
    galaxyA,
    galaxyB,
    galaxyB2,
    streaks,
    throatGlow,
    evolution
  );

  group.userData = {
    tunnel,
    tunnelMat,
    entryRing,
    exitRing,
    throatRings,
    nebulaClouds,
    galaxyA,
    galaxyB,
    galaxyB2,
    streaks,
    streakSeed,
    throatGlow,
    evolution,
    evoHome,
    length,
    radius,
    time: 0,
  };

  return group;
}

/** Soft-map raw stills once; skip already-soft canvas maps. */
function softGalaxy(tex) {
  if (!tex?.image || typeof makeSoftGalaxyMap !== 'function') return tex;
  if (tex.isCanvasTexture) return tex;
  return makeSoftGalaxyMap(tex, 384);
}

/** Swap procedural galaxy/nebula maps for real Hubble / JWST stills. */
export function applyOceanTextures(group, { galaxyMaps = [], nebulaMaps = [] } = {}) {
  if (!group?.userData) return;
  const { galaxyA, galaxyB, galaxyB2, nebulaClouds } = group.userData;
  if (galaxyMaps[0] && galaxyA) {
    galaxyA.material.map = softGalaxy(galaxyMaps[0]);
    galaxyA.material.color.set(0xffffff);
    galaxyA.material.needsUpdate = true;
  }
  if (galaxyMaps[1] && galaxyB) {
    galaxyB.material.map = softGalaxy(galaxyMaps[1]);
    galaxyB.material.color.set(0xffffff);
    galaxyB.material.needsUpdate = true;
  }
  if (galaxyMaps[2] && galaxyB2) {
    galaxyB2.material.map = softGalaxy(galaxyMaps[2]);
    galaxyB2.material.color.set(0xffffff);
    galaxyB2.material.needsUpdate = true;
  }
  if (nebulaClouds && nebulaMaps.length) {
    nebulaClouds.children.forEach((plane, i) => {
      const map = nebulaMaps[i % nebulaMaps.length];
      if (!map) return;
      plane.material.map = map;
      plane.material.color.set(0xffffff);
      plane.material.needsUpdate = true;
    });
  }
}

export function updateOcean(
  group,
  { oceanDepth = 0, floodSurge = 0, evolutionBloom = 0, forceVisible = false } = {},
  dt = 0.016
) {
  if (!group) return;
  const {
    tunnelMat,
    entryRing,
    exitRing,
    throatRings,
    nebulaClouds,
    galaxyA,
    galaxyB,
    galaxyB2,
    streaks,
    streakSeed,
    throatGlow,
    evolution,
    evoHome,
    length,
    radius,
  } = group.userData;

  const progress = Math.max(0, Math.min(1, oceanDepth || 0));
  const active = forceVisible || progress > 0.02;
  group.visible = active;
  if (!active) {
    if (tunnelMat) tunnelMat.uniforms.uIntensity.value = 0;
    if (streaks) streaks.material.opacity = 0;
    if (evolution) evolution.material.opacity = 0;
    if (throatGlow) throatGlow.material.opacity = 0;
    return;
  }

  group.userData.time += dt;
  const t = group.userData.time;
  const flood = floodSurge || 0;

  if (tunnelMat) {
    tunnelMat.uniforms.uTime.value = t;
    tunnelMat.uniforms.uProgress.value = progress;
    tunnelMat.uniforms.uIntensity.value = 0.26 + progress * 0.4;
  }

  // Camera is external — slide the wormhole so scroll feels like flying through
  group.position.z = -6 - progress * (length * 0.7);
  group.position.y = 1.4 + Math.sin(progress * Math.PI) * 0.3;

  if (entryRing) {
    entryRing.material.opacity = (0.22 + (1 - progress) * 0.32) * Math.min(1, progress * 3);
    entryRing.rotation.z = t * 0.4;
  }
  if (exitRing) {
    exitRing.material.opacity = (0.16 + progress * 0.45) * Math.min(1, progress * 2);
    exitRing.rotation.z = -t * 0.55;
    exitRing.scale.setScalar(1 + flood * 0.25);
  }

  if (throatRings) {
    throatRings.children.forEach((ring, i) => {
      ring.rotation.z += dt * (0.2 + i * 0.03) * (0.5 + progress);
      ring.material.opacity = 0.05 + progress * 0.1;
    });
  }

  if (galaxyA) {
    galaxyA.material.opacity = (0.85 - progress * 0.7) * Math.min(1, progress * 4);
    galaxyA.material.rotation += dt * 0.02;
  }
  if (galaxyB) {
    galaxyB.material.opacity = (0.35 + progress * 0.7) * Math.min(1, progress * 2.5);
    galaxyB.material.rotation -= dt * 0.025;
    const s = 30 + progress * 18;
    galaxyB.scale.set(s, s * 0.62, 1);
  }
  if (galaxyB2) {
    galaxyB2.material.opacity = progress * 0.75;
  }

  if (nebulaClouds) {
    // Cosmic cloud strongest at entry, fades as we dive into the throat
    const cloudAmt = Math.sin(Math.min(1, progress * 1.4) * Math.PI) * (1 - progress * 0.35);
    nebulaClouds.children.forEach((plane, i) => {
      plane.material.opacity = (plane.userData.baseOpacity || 0.35) * cloudAmt * (0.7 + (i % 3) * 0.1);
      plane.rotation.z = Math.sin(t * 0.2 + i) * 0.08;
    });
  }

  if (throatGlow) {
    throatGlow.material.opacity = 0.14 + progress * 0.28 + Math.sin(t * 2) * 0.05;
    const gs = 8 + progress * 14;
    throatGlow.scale.set(gs, gs * 0.75, 1);
  }

  if (streaks) {
    streaks.material.opacity = 0.2 + progress * 0.4;
    const pos = streaks.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const seed = streakSeed[i];
      let z = pos.getZ(i) + dt * (18 + seed * 40) * (0.4 + progress * 1.6);
      if (z > length * 0.2) z -= length * 1.1;
      const a = seed * Math.PI * 2 + t * 0.3;
      const rr = radius * (0.2 + seed * 0.7);
      pos.setXYZ(i, Math.cos(a) * rr, Math.sin(a) * rr, z);
    }
    pos.needsUpdate = true;
  }

  if (evolution) {
    evolution.material.opacity = evolutionBloom * 0.95;
    const pos = evolution.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const hx = evoHome[i * 3];
      const hy = evoHome[i * 3 + 1];
      const hz = evoHome[i * 3 + 2];
      pos.setXYZ(
        i,
        hx + Math.sin(t + i) * 0.2 * evolutionBloom,
        hy + evolutionBloom * (1.5 + (i % 5) * 0.2),
        hz
      );
    }
    pos.needsUpdate = true;
  }
}
