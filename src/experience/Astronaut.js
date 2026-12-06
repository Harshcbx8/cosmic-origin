import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { MODELS } from './assets.js';

/** Reference height after normalize — Scene scales vs moonWorldR for human∶moon ratio. */
export const HERO_REF_HEIGHT = 1.72;

/**
 * Moon-film hero: downloaded Iron Man OBJ → NASA EMU/Astronaut → procedural suit.
 */
export async function createAstronaut() {
  const group = new THREE.Group();
  group.name = 'astronaut';
  group.visible = false;
  group.userData.refHeight = HERO_REF_HEIGHT;

  try {
    const suit = await loadIronMan();
    group.add(suit);
    group.userData.headLocal = new THREE.Vector3(0, 1.55, 0.12);
    group.userData.fromGltf = true;
    group.userData.kind = 'ironManObj';
    attachHeroThrusters(group);
    group.userData.ready = true;
    return group;
  } catch (err) {
    console.warn('[astronaut] Iron Man OBJ failed', err);
  }

  try {
    const nasa = await loadNasaSuit();
    group.add(nasa);
    group.userData.headLocal = new THREE.Vector3(0, 1.55, 0.1);
    group.userData.fromGltf = true;
    group.userData.kind = 'nasaEmu';
    attachHeroThrusters(group);
    group.userData.ready = true;
    return group;
  } catch (err) {
    console.warn('[astronaut] NASA suit failed', err);
  }

  group.add(buildArmoredExplorer());
  group.userData.headLocal = new THREE.Vector3(0, 1.58, 0.12);
  group.userData.fromGltf = false;
  group.userData.kind = 'armoredExplorer';
  attachHeroThrusters(group);
  group.userData.ready = true;
  return group;
}

/** Soft additive disc for boot/hand thruster glow (OBJ has no bones). */
function makeThrusterMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(180,230,255,1)');
  grad.addColorStop(0.35, 'rgba(80,170,255,0.75)');
  grad.addColorStop(1, 'rgba(20,60,160,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural thruster VFX — Free3D Iron Man OBJ is not rigged.
 * Boot + hand sprites / point lights; rigid lean via setHeroFlightPose.
 */
export function attachHeroThrusters(astronaut) {
  if (astronaut.userData.thrusters) return astronaut.userData.thrusters;
  const map = makeThrusterMap();
  const root = new THREE.Group();
  root.name = 'heroThrusters';
  const anchors = [
    { name: 'bootL', pos: [-0.12, 0.04, -0.06] },
    { name: 'bootR', pos: [0.12, 0.04, -0.06] },
    { name: 'handL', pos: [-0.28, 0.72, 0.04] },
    { name: 'handR', pos: [0.28, 0.72, 0.04] },
  ];
  const sprites = [];
  const lights = [];
  for (const a of anchors) {
    const mat = new THREE.SpriteMaterial({
      map,
      color: 0x99ddff,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(0.22, 0.22, 0.22);
    spr.position.set(...a.pos);
    spr.name = a.name;
    root.add(spr);
    sprites.push(spr);
    const light = new THREE.PointLight(0x66ccff, 0, 2.5, 2);
    light.position.copy(spr.position);
    root.add(light);
    lights.push(light);
  }
  astronaut.add(root);
  astronaut.userData.thrusters = { root, sprites, lights, amount: 0 };
  astronaut.userData.flightPose = 0;
  return astronaut.userData.thrusters;
}

export function setHeroThruster(astronaut, amount = 0) {
  if (!astronaut) return;
  const fx = astronaut.userData.thrusters || attachHeroThrusters(astronaut);
  const a = THREE.MathUtils.clamp(amount, 0, 1);
  fx.amount = a;
  fx.root.visible = a > 0.02;
  for (const spr of fx.sprites) {
    spr.material.opacity = a * 0.95;
    const s = 0.14 + a * 0.28;
    spr.scale.set(s, s * (1.1 + a * 0.4), s);
  }
  for (const light of fx.lights) {
    light.intensity = a * 1.8;
  }
}

/** Rigid dive lean amount — call applyHeroFlightLean after lookAt (OBJ has no bones). */
export function setHeroFlightPose(astronaut, amount = 0) {
  if (!astronaut) return;
  astronaut.userData.flightPose = THREE.MathUtils.clamp(amount, 0, 1);
}

export function applyHeroFlightLean(astronaut) {
  if (!astronaut) return;
  const a = astronaut.userData.flightPose || 0;
  if (a < 0.01) return;
  astronaut.rotateX(-a * 0.55);
  astronaut.rotateZ(Math.sin(performance.now() * 0.004) * a * 0.04);
}

async function loadIronMan() {
  const base = MODELS.ironmanBase;
  const materials = await new MTLLoader().setPath(base).loadAsync('IronMan.mtl');
  materials.preload();
  const obj = await new OBJLoader().setMaterials(materials).setPath(base).loadAsync('IronMan.obj');
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    polishIronMaterials(o);
  });
  // OBJ ships in a T / arms-up pose and is not rigged — bend vertices down by sides
  lowerIronManArms(obj);
  normalizeHeight(obj, HERO_REF_HEIGHT);
  return obj;
}

/**
 * Bend T-pose / raised arms down beside the torso (no skeleton on Free3D OBJ).
 * Rotates lateral vertices around approximate shoulders in model space.
 */
export function lowerIronManArms(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  if (size.y < 1e-6) return;
  const minY = box.min.y;
  const midX = (box.min.x + box.max.x) * 0.5;
  const shoulderY = minY + size.y * 0.78;
  const hingeX = size.x * 0.1;
  const v = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const toRoot = new THREE.Matrix4();
  const fromRoot = new THREE.Matrix4();

  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    mesh.updateMatrixWorld(true);
    toRoot.multiplyMatrices(rootInv, mesh.matrixWorld);
    fromRoot.copy(toRoot).invert();

    const pos = mesh.geometry.attributes.position;
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toRoot);
      const ax = Math.abs(v.x - midX);
      // Arms stick out sideways above mid-torso in the stock T-pose
      if (ax < hingeX) continue;
      if (v.y < minY + size.y * 0.45) continue;
      if (v.y > minY + size.y * 0.95) continue;
      const sign = Math.sign(v.x - midX) || 1;
      pivot.set(midX + sign * hingeX, shoulderY, THREE.MathUtils.clamp(v.z, box.min.z, box.max.z) * 0.35);
      v.sub(pivot);
      const angle = sign > 0 ? -Math.PI * 0.52 : Math.PI * 0.52;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const nx = v.x * c - v.y * s;
      const ny = v.x * s + v.y * c;
      v.set(nx, ny, v.z).add(pivot).applyMatrix4(fromRoot);
      pos.setXYZ(i, v.x, v.y, v.z);
      changed = true;
    }
    if (changed) {
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
  });
}

/** Stronger metal red/gold so the OBJ (no maps) still reads as armor. */
function polishIronMaterials(mesh) {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) {
    if (!m) continue;
    const name = (m.name || '').toLowerCase();
    if (name.includes('red')) {
      m.color?.set?.(0xb71c1c);
      m.metalness = 0.85;
      m.roughness = 0.28;
    } else if (name.includes('gold') || name.includes('yellow')) {
      m.color?.set?.(0xd4a017);
      m.metalness = 0.9;
      m.roughness = 0.22;
    } else if (name.includes('14_-_default') || name.includes('default')) {
      // Visor / glow accents
      m.color?.set?.(0x66ccff);
      m.emissive?.set?.(0x3399ff);
      m.emissiveIntensity = 0.85;
      m.metalness = 0.4;
      m.roughness = 0.25;
    } else {
      m.metalness = Math.max(m.metalness ?? 0, 0.65);
      m.roughness = Math.min(m.roughness ?? 1, 0.4);
    }
    m.needsUpdate = true;
  }
}

async function loadNasaSuit() {
  const urls = [MODELS.emu, MODELS.astronaut].filter(Boolean);
  let lastErr;
  for (const url of urls) {
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      const root = gltf.scene || gltf.scenes?.[0];
      if (!root) throw new Error('empty glb');
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
      });
      normalizeHeight(root, HERO_REF_HEIGHT);
      return root;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('no nasa suit');
}

function normalizeHeight(root, targetH) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const h = Math.max(size.y, 0.001);
  root.scale.setScalar(targetH / h);
  box.setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box.min.y;
}

function buildArmoredExplorer() {
  const root = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xb71c1c, metalness: 0.85, roughness: 0.28 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.9, roughness: 0.22 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.7, roughness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0x66ddff,
    emissive: 0x33aaff,
    emissiveIntensity: 1.4,
    metalness: 0.2,
    roughness: 0.25,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.32), red);
  torso.position.y = 1.12;
  const abs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.28), red);
  abs.position.y = 0.78;
  const reactor = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), glow);
  reactor.position.set(0, 1.18, 0.17);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), red);
  helm.position.y = 1.58;
  helm.scale.set(1, 1.05, 1.1);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI), gold);
  face.position.set(0, 1.56, 0.1);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), glow);
  slit.position.set(0, 1.58, 0.2);
  const shoulder = (x) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), red);
    s.position.set(x, 1.38, 0);
    return s;
  };
  const arm = (x, sign) => {
    const g = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.28, 4, 8), red);
    upper.position.set(0, 1.12, 0);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 4, 8), gold);
    lower.position.set(0, 0.78, 0);
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), dark);
    fist.position.set(0, 0.55, 0.02);
    g.add(upper, lower, fist);
    g.position.x = x;
    g.rotation.z = sign * 0.04;
    return g;
  };
  const leg = (x) => {
    const g = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 4, 8), red);
    thigh.position.y = 0.42;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 4, 8), gold);
    shin.position.y = 0.12;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), dark);
    boot.position.set(0, -0.02, 0.04);
    g.add(thigh, shin, boot);
    g.position.x = x;
    return g;
  };
  root.add(torso, abs, reactor, helm, face, slit, shoulder(-0.32), shoulder(0.32), arm(-0.38, -1), arm(0.38, 1), leg(-0.14), leg(0.14));
  return root;
}

export function getAstronautHeadWorld(astronaut, out = new THREE.Vector3()) {
  const local = astronaut.userData.headLocal || new THREE.Vector3(0, 1.5, 0);
  return out.copy(local).applyMatrix4(astronaut.matrixWorld);
}

/** Human height on moon — story-visible but tiny vs moon (real ≪ 0.001×). */
export function humanHeightOnMoon(moonWorldR) {
  return Math.max(0.028, moonWorldR * 0.008);
}
