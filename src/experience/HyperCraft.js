import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MODELS } from './assets.js';

/**
 * Hyperspace craft — prefers NASA JWST / Hubble GLB hull (already in repo),
 * with a procedural cockpit seat for FPV boarding.
 */
export async function createHyperCraft() {
  const root = new THREE.Group();
  root.name = 'hyperCraft';
  root.visible = false;

  const seatLocal = new THREE.Vector3(0.2, 0.55, 0);
  const noseLocal = new THREE.Vector3(2.4, 0.3, 0);

  // Cockpit / seat (always present for camera attach)
  const cockpit = new THREE.Group();
  cockpit.name = 'cockpit';
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.14, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.75, metalness: 0.25 })
  );
  seat.position.copy(seatLocal).setY(0.2);
  const console = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.1, 0.38),
    new THREE.MeshStandardMaterial({
      color: 0x0a1018,
      emissive: 0x1a6ab0,
      emissiveIntensity: 0.85,
      roughness: 0.4,
      metalness: 0.5,
    })
  );
  console.position.set(0.55, 0.38, 0);
  console.rotation.z = -0.28;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.08, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x3a4555, metalness: 0.65, roughness: 0.35 })
  );
  frame.position.set(0.15, 0.02, 0);
  cockpit.add(seat, console, frame);
  root.add(cockpit);

  const thruster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 0.5, 12),
    new THREE.MeshStandardMaterial({
      color: 0x12161e,
      emissive: 0x3366ff,
      emissiveIntensity: 0.4,
      metalness: 0.7,
      roughness: 0.35,
    })
  );
  thruster.rotation.z = Math.PI / 2;
  thruster.position.set(-1.6, 0.15, 0);
  root.add(thruster);

  // Try NASA craft GLBs already bundled (JWST → Hubble → ICECube)
  const candidates = [MODELS.jwst, MODELS.hubble, MODELS.cubesat].filter(Boolean);
  let hullLoaded = false;
  for (const url of candidates) {
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      const hull = gltf.scene || gltf.scenes?.[0];
      if (!hull) continue;
      hull.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      const box = new THREE.Box3().setFromObject(hull);
      const size = box.getSize(new THREE.Vector3());
      const longest = Math.max(size.x, size.y, size.z, 0.001);
      const s = 3.6 / longest;
      hull.scale.setScalar(s);
      box.setFromObject(hull);
      const c = box.getCenter(new THREE.Vector3());
      hull.position.sub(c);
      hull.position.y += 0.35;
      // Point nose along +X (fly direction helpers)
      hull.rotation.y = Math.PI * 0.5;
      root.add(hull);
      noseLocal.set(size.x * s * 0.55, 0.4, 0);
      hullLoaded = true;
      root.userData.hullUrl = url;
      break;
    } catch (err) {
      console.warn('[hyperCraft] hull load failed', url, err);
    }
  }

  if (!hullLoaded) {
    // Sleeker procedural shuttle if GLBs unavailable
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3b0,
      metalness: 0.78,
      roughness: 0.28,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.8, 8, 16), hullMat);
    body.rotation.z = Math.PI / 2;
    body.castShadow = true;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.2, 14), hullMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 2.0;
    const wingGeo = new THREE.BoxGeometry(1.4, 0.06, 0.55);
    const wingL = new THREE.Mesh(wingGeo, hullMat);
    wingL.position.set(0.2, -0.05, 0.85);
    wingL.rotation.y = 0.15;
    const wingR = wingL.clone();
    wingR.position.z = -0.85;
    wingR.rotation.y = -0.15;
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: 0x66b8ff,
        metalness: 0.1,
        roughness: 0.05,
        transmission: 0.6,
        thickness: 0.4,
        transparent: true,
        opacity: 0.9,
      })
    );
    canopy.position.set(0.45, 0.38, 0);
    canopy.scale.set(1.2, 0.65, 0.8);
    root.add(body, nose, wingL, wingR, canopy);
  }

  root.userData.seatLocal = seatLocal;
  root.userData.noseLocal = noseLocal;
  root.userData.thruster = thruster;
  root.userData.ready = true;
  return root;
}

export function getCraftSeatWorld(craft, out = new THREE.Vector3()) {
  const local = craft.userData.seatLocal || new THREE.Vector3();
  return out.copy(local).applyMatrix4(craft.matrixWorld);
}

export function getCraftNoseWorld(craft, out = new THREE.Vector3()) {
  const local = craft.userData.noseLocal || new THREE.Vector3(2, 0, 0);
  return out.copy(local).applyMatrix4(craft.matrixWorld);
}

export function setCraftThruster(craft, intensity = 0) {
  const t = craft?.userData?.thruster;
  if (!t?.material) return;
  t.material.emissiveIntensity = 0.25 + intensity * 2.8;
  t.material.emissive?.setHex(intensity > 0.5 ? 0x66aaff : 0x3366ff);
}
