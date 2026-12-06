import * as THREE from 'three';
import {
  createGalaxySpriteTexture,
  createHeroGalaxyTexture,
  createSharpStarTexture,
} from './assets.js';

/**
 * One persistent deep-sky: NASA equirect Milky Way + galactic dust band.
 * Camera-locked so the solar system sits inside a single infinite space —
 * no second “outer” sky when zooming out.
 */
export function createSpaceBackdrop({ glowMap, mobile = false }) {
  const root = new THREE.Group();
  root.name = 'spaceBackdrop';

  const galaxyTex = createGalaxySpriteTexture(256);
  const heroGalaxyTex = createHeroGalaxyTexture(512);
  const sharpStarTex = createSharpStarTexture(64);

  // Far “stadium wall”: huge radius, depth-tested so solar bodies occlude stars
  const SKY_R = 3000;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_R, 64, 48),
    new THREE.MeshBasicMaterial({
      // Dim plate ≈ half density feel (bright white made every speck scream)
      color: 0x7a8494,
      side: THREE.BackSide,
      transparent: false,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
    })
  );
  sky.renderOrder = -2000;
  sky.frustumCulled = false;
  root.add(sky);

  const dust = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_R * 0.96, 48, 36),
    new THREE.MeshBasicMaterial({
      color: 0xb8c4d8,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
  );
  dust.renderOrder = -30;
  dust.frustumCulled = false;
  // Galactic plane tilt (~Milky Way band angle)
  dust.rotation.z = 0.15;
  dust.rotation.x = 0.08;
  root.add(dust);

  // —— Star shells ——
  const cWhite = new THREE.Color(0xffffff);
  const cBlue = new THREE.Color(0xa8c8ff);
  const cGold = new THREE.Color(0xffe6b8);
  const cCyan = new THREE.Color(0xc8fff8);

  function starTint() {
    // Mostly pure white — subtle cool/warm only so points stay sharp, not muddy
    const roll = Math.random();
    const tint =
      roll > 0.92
        ? cGold
        : roll > 0.78
          ? cBlue
          : roll > 0.68
            ? cCyan
            : cWhite;
    const bright = 0.5 + Math.random() * 0.08;
    return [tint.r * bright, tint.g * bright, tint.b * bright];
  }

  function placeGalacticBand(rMin, rMax) {
    const roll = Math.random();
    let pos;
    // Prefer full-sky sphere so HOME/moon blank space reads as starfield
    if (roll < 0.22) {
      const along = (Math.random() - 0.5) * 420;
      const across = (Math.random() - 0.5) * 32;
      const depth = (Math.random() - 0.5) * 50;
      const yaw = 0.55;
      pos = {
        x: along * Math.cos(yaw) - depth * Math.sin(yaw),
        y: across + (Math.random() - 0.5) * 8,
        z: along * Math.sin(yaw) + depth * Math.cos(yaw) - 40,
      };
    } else if (roll < 0.32) {
      const cx = (Math.random() - 0.5) * 280;
      const cy = (Math.random() - 0.5) * 120;
      const cz = (Math.random() - 0.5) * 280;
      const spread = 1.2 + Math.random() * 5;
      pos = {
        x: cx + (Math.random() - 0.5) * spread,
        y: cy + (Math.random() - 0.5) * spread,
        z: cz + (Math.random() - 0.5) * spread,
      };
    } else {
      const r = rMin + Math.random() * (rMax - rMin);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos = {
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta) * 0.92,
        z: r * Math.cos(phi),
      };
    }
    // Clamp distance into [rMin, rMax] so stars never spawn near origin
    const dist = Math.sqrt(pos.x * pos.x + pos.y * pos.y + pos.z * pos.z);
    if (dist < rMin) {
      const scale = rMin / Math.max(0.01, dist);
      pos.x *= scale;
      pos.y *= scale;
      pos.z *= scale;
    } else if (dist > rMax) {
      const scale = rMax / Math.max(0.01, dist);
      pos.x *= scale;
      pos.y *= scale;
      pos.z *= scale;
    }
    return pos;
  }

  function makeStarShell(count, rMin, rMax, size, map) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const home = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const p = placeGalacticBand(rMin, rMax);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      home[i * 3] = p.x;
      home[i * 3 + 1] = p.y;
      home[i * 3 + 2] = p.z;
      seeds[i] = Math.random();
      const [r, g, b] = starTint();
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: map || glowMap,
        size,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: false,
        fog: false,
        toneMapped: false,
      })
    );
    points.renderOrder = -20;
    points.userData.home = home;
    points.userData.seeds = seeds;
    return points;
  }

  function makePlainPoints(count, placeFn, opts = {}) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const p = placeFn(i);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: opts.color ?? 0xffffff,
        map: opts.map || glowMap,
        size: opts.size ?? 0.12,
        transparent: true,
        opacity: opts.opacity ?? 0.9,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: false,
        fog: false,
        toneMapped: false,
      })
    );
  }

  // Real-sky rule: NO stars inside the packed solar system / deep-zoom volume.
  // Neptune packed ~ OPENING_AU×3.28 ≈ 11.5k; deep cam ~ maxR×3.15 ≈ 36k.
  // Stars live only beyond that — distant background, not local sprinkles.
  const SYSTEM_CLEAR = 52000;
  const STAR_SIZE = { outer: 1.55, mid: 1.25, near: 1.1, dust: 0.7 };
  const outerN = mobile ? 2200 : 5200;
  const midN = mobile ? 700 : 1600;
  const nearN = mobile ? 500 : 1100;

  const starsOuter = makeStarShell(outerN, SYSTEM_CLEAR * 1.55, 280000, STAR_SIZE.outer, sharpStarTex);
  starsOuter.userData.baseSize = STAR_SIZE.outer;
  const starsMid = makeStarShell(midN, SYSTEM_CLEAR * 1.15, 180000, STAR_SIZE.mid, sharpStarTex);
  starsMid.userData.baseSize = STAR_SIZE.mid;
  // WELL suck buffer — still outside system volume
  const stars = makeStarShell(nearN, SYSTEM_CLEAR, 110000, STAR_SIZE.near, sharpStarTex);
  stars.userData.baseSize = STAR_SIZE.near;
  stars.renderOrder = -8;

  // Sparse far dust only — never mid-system noise
  const dustN = mobile ? 200 : 500;
  const starDust = makePlainPoints(
    dustN,
    () => {
      const r = SYSTEM_CLEAR * 1.4 + Math.random() * 160000;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      return {
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta) * 0.7,
        z: r * Math.cos(phi),
      };
    },
    { size: STAR_SIZE.dust, color: 0xe8eef8, opacity: 0.28, map: sharpStarTex }
  );
  starDust.userData.baseSize = STAR_SIZE.dust;

  // Sparkles off — caused near-field snow look
  const sparkles = makePlainPoints(1, () => ({ x: 0, y: 0, z: -400 }), {
    size: 0.01,
    color: 0xffffff,
    opacity: 0,
  });
  sparkles.visible = false;

  root.add(starsOuter, starsMid, stars, starDust, sparkles);
  // Point shells off — NASA equirect is the starfield (no double-star noise)
  starsOuter.visible = false;
  starsMid.visible = false;
  stars.visible = false;
  starDust.visible = false;
  sparkles.visible = false;

  // —— Sparse distant galaxies (accent only; hidden while NASA plate carries the sky) ——
  const galaxies = new THREE.Group();
  const midCount = mobile ? 1 : 2;
  for (let i = 0; i < midCount; i++) {
    const hue = i % 3 === 0 ? 0.08 + Math.random() * 0.06 : 0.55 + Math.random() * 0.18;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: galaxyTex,
        color: new THREE.Color().setHSL(hue, 0.28, 0.58),
        transparent: true,
        opacity: 0.18 + Math.random() * 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const r = 110000 + Math.random() * 90000;
    const theta = Math.random() * Math.PI * 2;
    const elev = (Math.random() - 0.35) * 0.55;
    sprite.position.set(
      Math.cos(theta) * r * 0.85,
      elev * r * 0.4,
      -Math.abs(Math.sin(theta) * r) - 800
    );
    const s = 22 + Math.random() * 28;
    sprite.scale.set(s, s * (0.45 + Math.random() * 0.25), 1);
    sprite.material.rotation = Math.random() * Math.PI;
    sprite.userData.baseOpacity = sprite.material.opacity;
    sprite.userData.layer = 'mid';
    galaxies.add(sprite);
  }
  root.add(galaxies);

  const deepGalaxies = new THREE.Group();
  const deepCount = mobile ? 2 : 4;
  for (let i = 0; i < deepCount; i++) {
    const warm = i % 6 === 0;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: galaxyTex,
        color: new THREE.Color().setHSL(
          warm ? 0.08 + Math.random() * 0.06 : 0.55 + Math.random() * 0.18,
          0.22,
          0.48
        ),
        transparent: true,
        opacity: 0.14 + Math.random() * 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const r = 140000 + Math.random() * 100000;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    let x = r * Math.sin(phi) * Math.cos(theta);
    let y = r * Math.sin(phi) * Math.sin(theta) * 0.55;
    let z = r * Math.cos(phi);
    if (z > 10) z = -Math.abs(z) - 1000;
    sprite.position.set(x, y, z);
    const s = 14 + Math.random() * 20;
    sprite.scale.set(s, s * (0.4 + Math.random() * 0.35), 1);
    sprite.material.rotation = Math.random() * Math.PI;
    sprite.userData.baseOpacity = sprite.material.opacity;
    deepGalaxies.add(sprite);
  }
  root.add(deepGalaxies);

  // One quiet far spiral (was huge hero disc — now modest accent)
  const heroGalaxy = new THREE.Group();
  const disc = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: heroGalaxyTex,
      color: 0xd8e4ff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  disc.position.set(-90000, 24000, -140000);
  disc.scale.set(4200, 2400, 1);
  disc.material.rotation = -0.35;
  disc.userData.baseOpacity = 0.22;
  disc.material.opacity = 0.22;

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowMap,
      color: 0x8899cc,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.position.copy(disc.position);
  glow.position.z += 800;
  glow.scale.set(3600, 3600, 1);

  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowMap,
      color: 0xffe6c0,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  core.position.copy(disc.position);
  core.scale.set(900, 900, 1);

  const disc2 = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: heroGalaxyTex,
      color: new THREE.Color().setHSL(0.62, 0.3, 0.55),
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  disc2.position.set(100000, -22000, -150000);
  disc2.scale.set(2800, 1500, 1);
  disc2.material.rotation = 0.5;
  disc2.userData.baseOpacity = 0.14;
  disc2.material.opacity = 0.14;

  heroGalaxy.add(disc, glow, core, disc2);
  heroGalaxy.userData.disc = disc;
  heroGalaxy.userData.glow = glow;
  heroGalaxy.userData.core = core;
  heroGalaxy.userData.disc2 = disc2;
  root.add(heroGalaxy);

  // Soft cosmic glow sprites removed — they read as blur light spots near the system
  const cosmicGlows = new THREE.Group();
  cosmicGlows.visible = false;

  // Multiverse accents stripped — cluttered neon fought realism
  const multiverse = new THREE.Group();
  root.add(multiverse);

  // Soft nebula washes disabled — additive planes read as blur spots
  const nebulaGroup = new THREE.Group();
  nebulaGroup.visible = false;
  const nebulaMeshes = [];
  root.add(nebulaGroup);

  // Far rocks: keep group for optional attach, but never near-field junk in opening
  const farRocks = new THREE.Group();
  farRocks.name = 'farRocks';
  farRocks.visible = false;
  root.add(farRocks);

  // One sky stack — hide soft procedural stickers that fight the NASA plate
  galaxies.visible = false;
  deepGalaxies.visible = false;
  heroGalaxy.visible = false;

  const api = {
    root,
    sky,
    dust,
    stars,
    starsOuter,
    starsMid,
    starDust,
    sparkles,
    galaxies,
    deepGalaxies,
    heroGalaxy,
    multiverse,
    nebulaGroup,
    nebulaMeshes,
    farRocks,
    cosmicGlows,
    /** Near shell suck buffers (compatible with Scene WELL logic) */
    starHome: stars.userData.home,
    starSeeds: stars.userData.seeds,

    applyMaps({ milkyWay, galacticBand, spark, cloud, galaxies: softGals, nebulae, maxAnisotropy = 16 }) {
      const sharpen = (tex) => {
        if (!tex) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(16, maxAnisotropy || 16);
        tex.needsUpdate = true;
      };
      if (milkyWay && sky.material) {
        sharpen(milkyWay);
        // Lat-long NASA plate on BackSide sphere (UV matches equirect)
        milkyWay.wrapS = THREE.RepeatWrapping;
        milkyWay.wrapT = THREE.ClampToEdgeWrapping;
        sky.material.map = milkyWay;
        // ~½ prior brightness so stars read distant, not wallpaper-close
        sky.material.color.set(0x7a8494);
        sky.material.depthTest = true;
        sky.material.toneMapped = false;
        sky.material.needsUpdate = true;
      }
      if (galacticBand && dust.material) {
        sharpen(galacticBand);
        dust.material.map = galacticBand;
        dust.material.opacity = 0.1;
        dust.material.depthTest = true;
        dust.material.toneMapped = false;
        dust.material.needsUpdate = true;
      }
      if (spark) {
        void spark;
      }
      if (softGals?.length) {
        softGals.forEach(sharpen);
        const discSprite = heroGalaxy.userData.disc;
        const disc2Sprite = heroGalaxy.userData.disc2;
        if (discSprite) {
          discSprite.material.map = softGals[0];
          discSprite.material.color.set(0xd8e0f0);
          discSprite.material.needsUpdate = true;
        }
        if (disc2Sprite && softGals[1]) {
          disc2Sprite.material.map = softGals[1];
          disc2Sprite.material.color.set(0xd0d8ea);
          disc2Sprite.material.needsUpdate = true;
        }
        galaxies.children.forEach((g, i) => {
          if (!g.isSprite) return;
          g.material.map = softGals[i % softGals.length];
          g.material.color.set(0xc8d0e4);
          g.material.needsUpdate = true;
        });
        deepGalaxies.children.forEach((g, i) => {
          if (!g.isSprite) return;
          g.material.map = softGals[(i + 2) % softGals.length];
          g.material.color.set(0xb8c0d4);
          g.material.needsUpdate = true;
        });
      }
      if (nebulae?.length) {
        nebulaMeshes.forEach((mesh, i) => {
          const map = nebulae[i % nebulae.length];
          mesh.material.map = map;
          mesh.material.color.set(0xffffff);
          mesh.material.opacity = Math.min(0.18, (mesh.userData.baseOpacity || 0.08) + 0.04);
          mesh.userData.baseOpacity = mesh.material.opacity;
          mesh.material.needsUpdate = true;
        });
      } else if (cloud) {
        nebulaMeshes.forEach((mesh, i) => {
          mesh.material.map = cloud;
          mesh.material.opacity = 0.08 + (i % 2) * 0.03;
          mesh.userData.baseOpacity = mesh.material.opacity;
          mesh.material.needsUpdate = true;
        });
      }
    },

    attachFarRocks() {
      // Intentionally no-op — near rocks read as junk against the NASA sky
    },

    /**
     * One standard space: NASA sky + dust always on; hide competing layers.
     */
    applyCosmosState({
      pull = 0,
      opening = 0,
      homeInteractive = false,
      inOcean = false,
      bhEnergy = 0,
      bhZoom = 0,
      bhMorph = 0,
      bhCenter = null,
      cosmicVoid = false,
      hideSky = false,
    }) {
      const farFloor = 0.95;
      const dim = Math.min(0.08, pull * 0.1);
      const farKeep = Math.max(farFloor, 1 - dim);
      void inOcean;
      void homeInteractive;
      void opening;
      void bhEnergy;
      void bhZoom;

      if (sky.material) {
        if (hideSky || cosmicVoid) {
          sky.visible = false;
          sky.material.opacity = 0;
          sky.material.color.set(0x000000);
        } else {
          sky.visible = true;
          sky.material.opacity = 1;
          sky.material.color.set(sky.material.map ? 0x7a8494 : 0x05070e);
        }
        sky.material.fog = false;
        sky.material.depthTest = true;
        sky.material.toneMapped = false;
      }
      // Dust additive sphere = grey wash — keep off (sky map owns space look)
      if (dust.material) {
        dust.material.opacity = 0;
        dust.visible = false;
      }
      void farKeep;

      // Single sky stack — no point stars / sticker galaxies / near rocks
      if (starsOuter) starsOuter.visible = false;
      if (starsMid) starsMid.visible = false;
      if (stars) stars.visible = false;
      if (starDust) starDust.visible = false;
      if (sparkles) sparkles.visible = false;
      galaxies.visible = false;
      deepGalaxies.visible = false;
      heroGalaxy.visible = false;
      farRocks.visible = false;
      multiverse.visible = false;
      if (cosmicGlows) cosmicGlows.visible = false;
      if (nebulaGroup) nebulaGroup.visible = false;
      nebulaMeshes.forEach((m) => {
        m.visible = false;
      });

      this._applyBhStarMorph(stars, 0, 0, 0, bhCenter);
    },

    _applyBhStarMorph(pts, morph, energy, zoom, bhCenter) {
      if (!pts?.geometry || morph < 0.01) {
        if (pts?.userData?.home && morph < 0.01) {
          const pos = pts.geometry.attributes.position;
          const home = pts.userData.home;
          if (pos && home && pts.userData._bhMorphed) {
            pos.array.set(home);
            pos.needsUpdate = true;
            pts.userData._bhMorphed = false;
          }
        }
        return;
      }
      const home = pts.userData.home;
      const seeds = pts.userData.seeds;
      const pos = pts.geometry.attributes.position;
      if (!home || !pos) return;

      const cx = bhCenter?.x || 0;
      const cy = bhCenter?.y || 0;
      const cz = bhCenter?.z || 0;
      // Outward burst early, then pull inward
      const burst = Math.sin(Math.min(1, morph / 0.45) * Math.PI) * (0.35 + energy * 0.55);
      const suck = Math.pow(zoom, 1.25) * 0.92;
      const arr = pos.array;
      const n = pos.count;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const hx = home[i3];
        const hy = home[i3 + 1];
        const hz = home[i3 + 2];
        const seed = seeds ? seeds[i] : 0.5;
        // Direction from BH through home
        let dx = hx - cx;
        let dy = hy - cy;
        let dz = hz - cz;
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        dx /= len;
        dy /= len;
        dz /= len;
        const out = burst * (0.6 + seed * 0.8) * len * 0.15;
        let x = hx + dx * out;
        let y = hy + dy * out;
        let z = hz + dz * out;
        // Infall
        x = x * (1 - suck) + cx * suck;
        y = y * (1 - suck) + cy * suck;
        z = z * (1 - suck) + cz * suck;
        arr[i3] = x;
        arr[i3 + 1] = y;
        arr[i3 + 2] = z;
      }
      pos.needsUpdate = true;
      pts.userData._bhMorphed = true;
    },

    update(dt, t, { pointer, homeInteractive, pull, mobile: isMob, camera = null }) {
      void dt;
      void t;
      void pointer;
      void homeInteractive;
      void pull;
      void isMob;
      // Lock sky to camera → infinite surround (one space, no dome edge when zooming)
      if (camera?.position) {
        sky.position.copy(camera.position);
        dust.position.copy(camera.position);
      }
    },
  };

  return api;
}
