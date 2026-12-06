import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { projects, skills } from '../data/portfolio.js';
import {
  TEXTURES,
  SPACE_TEXTURES,
  MODELS,
  PROJECT_TEXTURE_KEYS,
  MOON_TEXTURE_KEYS,
  createGlowTexture,
  createSharpStarTexture,
  createLabelSprite,
  loadTexture,
  latLonToVector3,
  resolveIssModel,
} from './assets.js';
import {
  SOLAR_PLANETS,
  HELIO_AU_UNIT,
  OPENING_AU_UNIT,
  OPENING_LAYOUT,
  EARTH_AXIAL_TILT,
  EARTH_R,
  REAL_RADIUS,
  keplerOrbitRate,
  openingOrbitRadius,
  openingFlybyScale,
  openingMoonWorldRadius,
  createPlanetRing,
} from './SolarSystem.js';
import {
  createBlackHole,
  updateBlackHole,
} from './BlackHole.js';
import { createOceanScene, updateOcean, applyOceanTextures } from './OceanScene.js';
import { createFormingGalaxy, updateFormingGalaxy, attachGalaxyRockAssets } from './GalaxyForm.js';
import { createSpaceBackdrop } from './SpaceBackdrop.js';
import { getFilmBeat } from './Segments.js';
import { FILM } from './FilmTiming.js';

const isMobile = () => window.matchMedia('(max-width: 820px)').matches;
const DELHI = { lat: 28.6139, lon: 77.209 };

export class MissionScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();
    this.pointer = new THREE.Vector2(0, 0);
    this.raycaster = new THREE.Raycaster();
    this.progress = 0;
    this.glowMap = createGlowTexture(128);
    this.loader = new THREE.TextureLoader();
    this._gravityTargets = [];
    this._eraLoaded = {
      bh: false,
      bang: false,
      galaxies: false,
      wormhole: false,
      craft: false,
      nebulaeHome: false,
    };
    this._eraLoading = {};
    this._realGalaxyMaps = [];
    this._planetMaps = {};
    this._moonMaps = {};
    this.craftExtra = [];

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile(),
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile() ? 1.25 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.5;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000000, 0.00012);

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.15,
      100000
    );
    this.camera.position.set(0, 2, 14);
    this.lookTarget = new THREE.Vector3(0, 0, 0);
    this.spinRates = { earth: 0.045, moon: 0.1, sun: 0.02, station: 0.12, satellite: 0.2 };
    this._stationOrbitAngle = 0.6;
    this._openingOrbitExtra = 0;
    this._drag = null;
    this._homeInteractive = false;
    this._dragPlane = new THREE.Plane();
    this._dragHit = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._ndc = new THREE.Vector2();
    this._navRight = new THREE.Vector3();
    this._navUp = new THREE.Vector3();
    this._navFwd = new THREE.Vector3();
    // Two-finger / wheel explore offsets layered on scroll camera
    this.spaceNav = { dolly: 0, panX: 0, panY: 0 };
    this._pointers = new Map();
    this._gesture = null;
    this._spaceNavigating = false;

    this._buildLights();
    this._initSpaceBackdrop();
    this._buildEarth();
    this._buildSun();
    this._buildStation();
    this._buildSatellite();
    this._buildPlanets();
    this._buildDebris();
    this._buildConstellation();
    this._buildBlackHole();
    this._buildBang();
    this._buildFormingGalaxy();
    this._buildOcean();
    this._buildCity();
    this._buildComposer();
    this._buildFilmActors();
    this._loadTexturesAndModels();

    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
  }

  _buildComposer() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      isMobile() ? 1.15 : 1.7,
      0.65,
      0.42
    );
    this.composer.addPass(this.bloomPass);
  }

  _buildLights() {
    this.ambient = new THREE.AmbientLight(0x334058, 0.4);
    this.sunLight = new THREE.DirectionalLight(0xfff8f0, 2.35);
    this.sunLight.position.set(22, 4, 4);
    this.sunLight.target = new THREE.Object3D();
    this.scene.add(this.sunLight.target);
    this.fill = new THREE.DirectionalLight(0x7a9ccc, 0.65);
    this.fill.position.set(-10, -2, -8);
    this.fill.target = new THREE.Object3D();
    this.scene.add(this.fill.target);
    this.rim = new THREE.DirectionalLight(0x99bbff, 0.35);
    this.rim.position.set(0, 8, -12);
    // Soft cosmic fill so dark sides of Earth / ISS still read
    this.hemi = new THREE.HemisphereLight(0x8899cc, 0x080810, 0.35);
    this.scene.add(this.ambient, this.sunLight, this.fill, this.rim, this.hemi);
  }

  _initSpaceBackdrop() {
    this.backdrop = createSpaceBackdrop({
      glowMap: this.glowMap,
      mobile: isMobile(),
    });
    this.scene.add(this.backdrop.root);
    this.sky = this.backdrop.sky;
    this.stars = this.backdrop.stars;
    this.starsOuter = this.backdrop.starsOuter;
    this.starsMid = this.backdrop.starsMid;
    this.starDust = this.backdrop.starDust;
    this.sparkles = this.backdrop.sparkles;
    this.galaxies = this.backdrop.galaxies;
    this.deepGalaxies = this.backdrop.deepGalaxies;
    this.heroGalaxy = this.backdrop.heroGalaxy;
    this.multiverse = this.backdrop.multiverse;
    this.nebulaGroup = this.backdrop.nebulaGroup;
    this.nebulaMeshes = this.backdrop.nebulaMeshes;
    this.starHome = this.backdrop.starHome;
    this.starSeeds = this.backdrop.starSeeds;
  }

  _makePoints(count, placeFn, opts = {}) {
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
        map: this.glowMap,
        size: opts.size ?? 0.12,
        transparent: true,
        opacity: opts.opacity ?? 0.9,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      })
    );
  }

  _buildEarth() {
    const L = OPENING_LAYOUT;
    this.earth = new THREE.Group();
    const segs = isMobile() ? 48 : 96;

    // Spin + 23.4° axial tilt — map poles stay on geographic axis
    this.earthSpin = new THREE.Group();
    this.earthSpin.rotation.z = EARTH_AXIAL_TILT;

    this.earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(L.earthRadius, segs, segs),
      new THREE.MeshStandardMaterial({ color: 0x1b3d66, roughness: 1, metalness: 0 })
    );
    // Orient so Africa (15–25°E) faces the Moon camera in opening
    // Opening yaw is set each frame in applyOpeningCamera (land toward Moon)

    this.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(L.cloudRadius, 64, 64),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        roughness: 1,
        metalness: 0,
      })
    );

    // No blue atmosphere shell — reads as a fake border on the globe
    this.atmosphere = null;

    this.earthSpin.add(this.earthMesh, this.clouds);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(L.moonRadius, isMobile() ? 32 : 64, isMobile() ? 32 : 64),
      new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 1, metalness: 0 })
    );
    this.moonOrbitRadius = L.moonOrbitRadius;
    this.moonOrbitAngle = L.moonOrbitAngle;
    this.moonOrbitTilt = L.moonOrbitTilt;
    this.moonMesh.position.set(
      Math.cos(this.moonOrbitAngle) * this.moonOrbitRadius,
      this.moonOrbitTilt,
      Math.sin(this.moonOrbitAngle) * this.moonOrbitRadius
    );
    this.moonMesh.userData.homeLocal = this.moonMesh.position.clone();
    this.moonMesh.userData.radius = L.moonRadius;
    this.moonMesh.userData.kind = 'moon';
    this.moonMesh.userData.draggable = true;
    this.moonMesh.visible = true;

    this.earth.add(this.earthSpin, this.moonMesh);
    this.earth.position.set(L.earthPos[0], L.earthPos[1], L.earthPos[2]);
    this.earth.userData.home = this.earth.position.clone();
    this.earth.userData.homeOpen = this.earth.position.clone();
    this.earth.userData.homeReturn = this.earth.position.clone();
    this.earth.userData.orbitRadius = HELIO_AU_UNIT;
    this.earth.userData.orbitAngle = 0.35;
    this.earth.userData.orbitTilt = 0.04;
    this.earth.userData.orbitSpeed = 0.22;
    this.earth.userData.radius = L.earthRadius;
    this.earth.userData.kind = 'earth';
    this.earth.userData.draggable = true;
    this.earth.visible = true;
    this.scene.add(this.earth);
    this._gravityTargets.push(this.earth);
    this.delhiLocal = latLonToVector3(DELHI.lat, DELHI.lon, L.earthRadius);
    this._moonCamTmp = {
      moon: new THREE.Vector3(),
      earth: new THREE.Vector3(),
      sun: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      up: new THREE.Vector3(),
      right: new THREE.Vector3(),
    };
    this._moonSurfaceCam = false;

    // Opening FPV uses the same textured moonMesh throughout (no separate pad mesh)
    this._moonGroundR = 0;
    this._moonGround = null;
    this._moonGroundQuat = null;
    this._earthOpenSpin = 0;
    this._filmBeat = 'surface';
    this._moonCamNear = 0.0008;
    this._defaultCamNear = 0.15;
  }


  _buildSun() {
    const L = OPENING_LAYOUT;
    this.sunGroup = new THREE.Group();
    this.sunGroup.position.set(4.2, 3.0, 52);
    this.sunGroup.userData.home = this.sunGroup.position.clone();
    this.sunGroup.userData.homeOpen = this.sunGroup.position.clone();
    this.sunGroup.userData.homeHelio = new THREE.Vector3(0, 1.2, 0);
    // End return = opening tableau (not a random offset)
    this.sunGroup.userData.homeReturn = this.sunGroup.position.clone();
    this.sunGroup.userData.kind = 'sun';
    this.sunGroup.userData.draggable = true;
    this.sunGroup.visible = true;

    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(L.sunMeshRadius, 64, 64),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
    );

    // Event-horizon void — shown inside the white photosphere border during BH swell
    this.sunVoid = new THREE.Mesh(
      new THREE.SphereGeometry(L.sunMeshRadius * 0.78, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false })
    );
    this.sunVoid.visible = false;
    this.sunVoid.renderOrder = 1;

    // Tight white photosphere wash — real sun is near-white in space
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowMap,
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        sizeAttenuation: true,
      })
    );
    halo.scale.set(L.sunMeshRadius * 1.22, L.sunMeshRadius * 1.22, 1);
    halo.renderOrder = -1;
    this.sunHalo = halo;
    this.sunHaloOuter = null;

    this.sunRingPlate = null; // particles only — no textured disk mesh

    this.sunPoint = new THREE.PointLight(0xfff8f0, 1.55, 14000, 1.15);
    // Soft white scatter from the Sun through space
    this.sunSpaceGlow = new THREE.PointLight(0xe8eef8, 0.22, 5000, 1.45);
    this.sunGroup.add(this.sunMesh, this.sunVoid, halo, this.sunPoint, this.sunSpaceGlow);

    this.sunLight.position.copy(this.sunGroup.position);
    this.sunLight.color.set(0xfff8f0);
    this.sunLight.intensity = 2.35;
    this.scene.add(this.sunGroup);
    this._gravityTargets.push(this.sunGroup);

    // Bluish aura lives on the SCENE (not inside sunGroup scale) so it can’t engulf Earth
    this.sunAura = this._buildSunAura();
    this.scene.add(this.sunAura);
    this._sunAuraWorld = new THREE.Vector3();
    this.sunDeathFX = null;
  }

  /**
   * Soft glow shells centered on the Sun.
   * Built at unit radius; `_syncSunAura` sizes them in world space so outer edge
   * never reaches Earth — planets occlude via depthTest (no vertical “crop”).
   */
  _buildSunAura() {
    const root = new THREE.Group();
    root.name = 'sunAura';
    // Soft white-blue radial wash — almost transparent, soft edges only
    const layers = [
      { scale: 0.85, color: 0xffffff, opacity: 0.08 },
      { scale: 1.15, color: 0xf5f8ff, opacity: 0.035 },
      { scale: 1.55, color: 0xe8eef8, opacity: 0.012 },
    ];
    for (const layer of layers) {
      const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowMap,
          color: layer.color,
        transparent: true,
          opacity: layer.opacity,
        blending: THREE.AdditiveBlending,
          depthTest: true,
        depthWrite: false,
          toneMapped: false,
          sizeAttenuation: true,
        })
      );
      sprite.scale.set(layer.scale, layer.scale, 1);
      sprite.renderOrder = -3;
      sprite.userData.baseScale = layer.scale;
      root.add(sprite);
    }
    return root;
  }

  /** Barely-there sun wash — soft gradient, tiny, never a hard disc over planets. */
  _syncSunAura() {
    if (!this.sunAura || !this.sunGroup) return;
    this.sunGroup.getWorldPosition(this._sunAuraWorld);
    this.sunAura.position.copy(this._sunAuraWorld);
    this.sunAura.visible = this.sunGroup.visible;
    this.sunAura.scale.setScalar(1);

    const L = OPENING_LAYOUT;
    const sunWorldR = (L.sunMeshRadius || EARTH_R * REAL_RADIUS.sun) * (this.sunGroup.scale.x || 1);
    // Keep wash just outside the Sun disc
    let maxR = sunWorldR * 1.12;
    if (this.earth) {
      const d = this._sunAuraWorld.distanceTo(this.earth.position);
      maxR = Math.min(maxR, Math.max(sunWorldR * 1.02, d * 0.1));
    }
    for (const sprite of this.sunAura.children) {
      const b = sprite.userData.baseScale || 1;
      const s = maxR * b;
      sprite.scale.set(s, s, 1);
    }

    if (this.sunSpaceGlow) {
      this.sunSpaceGlow.intensity = this._moonSurfaceCam ? 0.12 : 0.08;
      this.sunSpaceGlow.distance = Math.max(28, maxR * 1.8);
    }
  }


  _buildStation() {
    this.station = new THREE.Group();
    // Procedural fallback until GLB loads
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc8d0da,
      metalness: 0.75,
      roughness: 0.35,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), mat);
    core.rotation.z = Math.PI / 2;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.02, 0.45),
      new THREE.MeshStandardMaterial({
        color: 0x1a3a7a,
        emissive: 0x14306a,
        emissiveIntensity: 0.4,
        metalness: 0.5,
        roughness: 0.4,
      })
    );
    panel.position.y = 0.35;
    const panel2 = panel.clone();
    panel2.position.y = -0.35;
    this.station.add(core, panel, panel2);
    // Smaller / farther — companion craft, not a hero prop
    this.station.position.set(0.6, 1.45, 6.8);
    this.station.userData.home = this.station.position.clone();
    this.station.userData.kind = 'station';
    this.station.userData.draggable = true;
    this.station.scale.setScalar(0.58);
    this.station.visible = false;
    this.scene.add(this.station);
    this._gravityTargets.push(this.station);
  }

  _buildSatellite() {
    // Small NASA CubeSat slot (ICECube GLB replaces procedural on load)
    this.satellite = new THREE.Group();
    this.satellite.position.set(5.8, -0.4, 5.2);
    this.satellite.userData.home = this.satellite.position.clone();
    this.satellite.userData.kind = 'satellite';
    this.satellite.userData.draggable = true;
    this.satellite.scale.setScalar(1);
    this.satellite.visible = false;
    this.scene.add(this.satellite);
    this._gravityTargets.push(this.satellite);

    // Hubble Space Telescope
    this.hubbleCraft = new THREE.Group();
    this.hubbleCraft.position.set(5.2, 1.8, 5.6);
    this.hubbleCraft.userData.home = this.hubbleCraft.position.clone();
    this.hubbleCraft.userData.kind = 'hubble';
    this.hubbleCraft.userData.draggable = true;
    this.hubbleCraft.scale.setScalar(1);
    this.hubbleCraft.visible = false;
    this.scene.add(this.hubbleCraft);
    this._gravityTargets.push(this.hubbleCraft);

    // JWST
    this.jwst = new THREE.Group();
    this.jwst.position.set(1.2, 2.5, 6.2);
    this.jwst.userData.home = this.jwst.position.clone();
    this.jwst.userData.kind = 'jwst';
    this.jwst.userData.draggable = true;
    this.jwst.scale.setScalar(1);
    this.jwst.visible = false;
    this.scene.add(this.jwst);
    this._gravityTargets.push(this.jwst);
  }

  _buildPlanets() {
    this.planets = [];
    this.planetGroup = new THREE.Group();
    this.orbitPaths = new THREE.Group();
    this.orbitPaths.visible = false;
    this.scene.add(this.orbitPaths);

    const UNIT = HELIO_AU_UNIT;

    SOLAR_PLANETS.forEach((body, i) => {
      const orbitRadius = body.au * UNIT;
      const orbitSpeed = 0.18 / Math.sqrt(Math.max(0.2, body.au));
      const orbitAngle = body.au < 1 ? 0.12 + i * 0.08 : Math.PI + 0.15 + (i - 2) * 0.11;
      const orbitTilt = body.tilt;
      const segs = isMobile() ? 48 : 96;

      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(body.radius, segs, segs),
        new THREE.MeshStandardMaterial({
          color: body.color,
          roughness: 1,
          metalness: 0,
        })
      );
      mesh.userData.texKey = body.texKey;

      let ring = null;
      if (body.rings) {
        const style = body.ringStyle || (body.id === 'saturn' ? 'ice' : body.id === 'neptune' ? 'darkFaint' : 'darkNarrow');
        const ice = style === 'ice';
        ring = createPlanetRing(body.radius * (body.ringInner || 1.35), body.radius * (body.ringOuter || 2.15), {
          style,
          color: body.ringColor ?? (ice ? 0xf2ebe0 : 0x2a2a2e),
          emissive: ice ? 0x3a3220 : 0x050508,
          emissiveIntensity: ice ? 0.22 : 0.035,
          tilt: body.ringTilt || 0.15,
          dense: ice,
          mobile: isMobile(),
          rockScale: ice ? 1.15 : style === 'darkNarrow' ? 0.45 : 0.32,
          thickness: ice ? 0.016 : style === 'darkNarrow' ? 0.004 : 0.003,
          gaps: ice,
          count: ice
            ? isMobile()
              ? 2800
              : 7800
            : style === 'darkNarrow'
              ? isMobile()
                ? 600
                : 1600
              : isMobile()
                ? 280
                : 700,
        });
      }

      let atmosphere = null;
      if (body.atmosphere) {
        atmosphere = new THREE.Mesh(
          new THREE.SphereGeometry(body.radius * 1.018, segs, segs),
          new THREE.MeshStandardMaterial({
            color: 0xe8dcc0,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            roughness: 1,
            metalness: 0,
          })
        );
        atmosphere.userData.isAtmosphere = true;
      }

      const label = createLabelSprite(body.name);
      label.position.set(0, body.radius + 0.55, 0);
      if (label.material) label.material.opacity = 0;

      const pts = [];
      for (let s = 0; s <= 96; s++) {
        const a = (s / 96) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            Math.cos(a) * orbitRadius,
            Math.sin(a) * orbitTilt * 0.25,
            Math.sin(a) * orbitRadius
          )
        );
      }
      const path = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: 0x8ec8ff,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      path.userData.baseOpacity = 0.28;
      this.orbitPaths.add(path);

      const pivot = new THREE.Group();
      pivot.visible = false;
      pivot.userData = {
        planetId: body.id,
        index: i,
        au: body.au,
        home: new THREE.Vector3(),
        mesh,
        moons: [],
        label,
        ring,
        atmosphere,
        orbitRadius,
        orbitSpeed,
        orbitAngle,
        orbitTilt,
        path,
        spin: body.spin,
      };
      pivot.add(mesh, label);
      if (atmosphere) pivot.add(atmosphere);
      if (ring) pivot.add(ring);
      this._setPlanetOrbitPosition(pivot, this.sunGroup.position);
      this.planetGroup.add(pivot);
      this.planets.push(pivot);
      this._gravityTargets.push(pivot);
    });

    const earthR = UNIT;
    const earthPts = [];
    for (let s = 0; s <= 128; s++) {
      const a = (s / 128) * Math.PI * 2;
      earthPts.push(new THREE.Vector3(Math.cos(a) * earthR, Math.sin(a) * 0.03, Math.sin(a) * earthR));
    }
    this.earthOrbitPath = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(earthPts),
      new THREE.LineBasicMaterial({
        color: 0x6ec8ff,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      })
    );
    this.earthOrbitPath.userData.baseOpacity = 0.4;
    this.earthOrbitPath.userData.radius = earthR;
    this.orbitPaths.add(this.earthOrbitPath);
    if (this.earth?.userData) this.earth.userData.orbitRadius = earthR;

    this.scene.add(this.planetGroup);
  }


  _setPlanetOrbitPosition(planet, sunPos) {
    const { orbitRadius: baseR, orbitAngle: a, orbitTilt: tilt } = planet.userData;
    // Never scale orbits with sun visual scale — that collapsed planets into the sun disk
    const r = baseR;
    planet.position.set(
      sunPos.x + Math.cos(a) * r,
      sunPos.y + Math.sin(a) * tilt,
      sunPos.z + Math.sin(a) * r
    );
    planet.userData.home.copy(planet.position);
  }

  _buildDebris() {
    this.debris = new THREE.Group();
    this.debris.visible = false;
    this.asteroidBelt = new THREE.Group();
    this.asteroidBelt.visible = false;
    // Keep belt behind the opening camera (+Z) so rocks never sit in the lens
    this.asteroidBelt.position.set(0, 0.2, -4);

    // Lightweight fill rocks; main belt uses NASA Bennu (normalized on load)
    const count = isMobile() ? 14 : 28;
    for (let i = 0; i < count; i++) {
      const s = 0.04 + Math.random() * 0.1;
      const rock = new THREE.Mesh(
        new THREE.IcosahedronGeometry(s, 0),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color().setHSL(0.08, 0.12, 0.28 + Math.random() * 0.25),
          roughness: 0.95,
          metalness: 0.15,
        })
      );
      const a = Math.random() * Math.PI * 2;
      const r = 8 + Math.random() * 12;
      const home = new THREE.Vector3(
        Math.cos(a) * r,
        (Math.random() - 0.5) * 3.5,
        Math.sin(a) * r - 6
      );
      rock.position.copy(home);
      rock.userData = {
        home: home.clone(),
        spin: {
          x: (Math.random() - 0.5) * 1.2,
          y: (Math.random() - 0.5) * 1.2,
          z: (Math.random() - 0.5) * 1.2,
        },
      };
      this.debris.add(rock);
      this._gravityTargets.push(rock);
    }
    this.scene.add(this.debris);
    this.scene.add(this.asteroidBelt);
  }

  async _loadBennuBelt() {
    if (this._bennuLoading || this._bennuRingGeo) return;
    this._bennuLoading = true;
    try {
      const gltf = await new GLTFLoader().loadAsync(MODELS.bennu);
      let sourceMesh = null;
      gltf.scene.traverse((c) => {
        if (c.isMesh && !sourceMesh) sourceMesh = c;
      });
      if (!sourceMesh) return;

      const geo = sourceMesh.geometry.clone();
      geo.computeBoundingSphere();
      // NASA Bennu GLB is huge in native units — normalize to radius 1 first
      const nativeR = Math.max(1e-4, geo.boundingSphere?.radius || 1);
      const center = geo.boundingSphere.center.clone();
      geo.translate(-center.x, -center.y, -center.z);
      geo.scale(1 / nativeR, 1 / nativeR, 1 / nativeR);
      geo.computeBoundingSphere();

      const mat = Array.isArray(sourceMesh.material)
        ? sourceMesh.material[0].clone()
        : sourceMesh.material.clone();
      if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
        mat.roughness = 0.92;
        mat.metalness = 0.08;
      }

      const count = isMobile() ? 10 : 18;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.2;
        const r = 9 + (i % 4) * 1.4 + Math.random() * 1.2;
        const home = new THREE.Vector3(
          Math.cos(a) * r,
          (Math.random() - 0.5) * 2.4,
          Math.sin(a) * r * 0.7 - 2
        );
        mesh.position.copy(home);
        // Target on-screen rock size ~0.08–0.2 world units
        const s = 0.08 + Math.random() * 0.12;
        mesh.scale.setScalar(s);
        mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        mesh.userData = {
          home: home.clone(),
          spin: {
            x: (Math.random() - 0.5) * 0.4,
            y: (Math.random() - 0.5) * 0.6,
            z: (Math.random() - 0.5) * 0.4,
          },
        };
        this.asteroidBelt.add(mesh);
        this._gravityTargets.push(mesh);
      }

      // Sparse far-field Bennu flecks (not gravity targets — stay through WELL)
      this.backdrop?.attachFarRocks(geo, mat, isMobile() ? 0 : 6);
      this._bennuRingGeo = geo;
      this._bennuRingMat = mat;
      this._upgradePlanetRingsWithBennu();
      if (this.formingGalaxy) attachGalaxyRockAssets(this.formingGalaxy, geo, mat);
    } catch {
      // keep procedural debris only
    } finally {
      this._bennuLoading = false;
    }
  }

  /** Swap flat/procedural rings for instanced NASA Bennu rock debris. */
  _upgradePlanetRingsWithBennu() {
    const geo = this._bennuRingGeo;
    const mat = this._bennuRingMat;
    if (!geo || !mat || !this.planets?.length) return;

    this.planets.forEach((p) => {
      const data = SOLAR_PLANETS[p.userData.index];
      if (!data?.rings) return;
      const old = p.userData.ring;
      const inner = data.radius * (data.ringInner || 1.35);
      const outer = data.radius * (data.ringOuter || 2.15);
      const dense = data.id === 'saturn';
      const style = data.ringStyle || (dense ? 'ice' : data.id === 'neptune' ? 'darkFaint' : 'darkNarrow');
      const ice = style === 'ice';
      const next = createPlanetRing(inner, outer, {
        geometry: geo,
        material: mat,
        style,
        color: data.ringColor ?? (ice ? 0xf2ebe0 : 0x2a2a2e),
        emissive: ice ? 0x3a3220 : 0x050508,
        emissiveIntensity: ice ? 0.22 : 0.035,
        tilt: data.ringTilt || 0.15,
        dense: ice,
        mobile: isMobile(),
        rockScale: ice ? 1.15 : style === 'darkNarrow' ? 0.45 : 0.32,
        thickness: ice ? 0.016 : style === 'darkNarrow' ? 0.004 : 0.003,
        gaps: ice,
        count: ice
          ? isMobile()
            ? 2800
            : 7800
          : style === 'darkNarrow'
            ? isMobile()
              ? 600
              : 1600
            : isMobile()
              ? 280
              : 700,
      });
      if (old) {
        p.remove(old);
        old.traverse((c) => {
          if (c.isInstancedMesh) {
            if (c.userData.ownsGeometry) c.geometry?.dispose?.();
            c.material?.dispose?.();
          }
        });
      }
      p.add(next);
      p.userData.ring = next;
    });
  }

  _buildConstellation() {
    this.skillNodes = [];
    this.constellation = new THREE.Group();
    this.constellation.position.set(-6, 1.2, -3);
    this.constellation.visible = false;
    const positions = skills.map((_, i) => {
      const a = (i / skills.length) * Math.PI * 2;
      const r = 1.35 + (i % 3) * 0.4;
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a * 1.6) * 1.0, Math.sin(a) * r * 0.45);
    });
    skills.forEach((skill, i) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowMap,
          color: 0xc8fff4,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.scale.setScalar(0.42);
      sprite.position.copy(positions[i]);
      sprite.userData = { skillId: skill.id, label: skill.label, index: i, baseScale: 0.42 };
      this.constellation.add(sprite);
      this.skillNodes.push(sprite);
    });
    const linePositions = [];
    for (let i = 0; i < skills.length; i++) {
      const next = (i + 3) % skills.length;
      linePositions.push(...positions[i].toArray(), ...positions[next].toArray());
      if (i % 2 === 0) {
        const next2 = (i + 5) % skills.length;
        linePositions.push(...positions[i].toArray(), ...positions[next2].toArray());
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    this.skillLines = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({
        color: 0x3dd6c6,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.constellation.add(this.skillLines);
    this.constellation.scale.setScalar(0.2);
    this.scene.add(this.constellation);
  }

  _buildOcean() {
    this.ocean = createOceanScene({ glowMap: this.glowMap, mobile: isMobile() });
    this.scene.add(this.ocean);
  }

  _buildBlackHole() {
    this.blackHole = createBlackHole({ mobile: isMobile() });
    // World-space BH — repositioned onto opening Sun at morph
    this.blackHole.position.set(0, 1.2, 0);
    this.blackHole.scale.setScalar(1);
    this.blackHole.visible = false;
    this.scene.add(this.blackHole);
  }

  _buildBang() {
    // Shared buffer — capped for low-end; galaxy era hides this entirely
    const count = isMobile() ? 2800 : 8000;
    const arms = 5;
    this.bang = this._makePoints(
      count,
      () => ({ x: 0, y: 0, z: 0 }),
      { size: 0.28, color: 0xffffff, opacity: 0 }
    );
    this.bang.material.vertexColors = true;
    const colors = new Float32Array(count * 3);
    this.bangDirs = new Float32Array(count * 3);
    this.bangTwist = new Float32Array(count);
    this.bangArmR = new Float32Array(count);
    const palettes = [
      [0.55, 0.78, 1.0], // blue
      [1.0, 0.55, 0.78], // pink
      [1.0, 0.55, 0.22], // orange
      [0.95, 0.96, 1.0], // white
    ];
    for (let i = 0; i < count; i++) {
      const arm = i % arms;
      const along = (i / count) * Math.PI * 2;
      const ang = (arm / arms) * Math.PI * 2 + along * 0.85;
      const elev = (Math.random() - 0.5) * 0.55;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      // Unit spiral basis (scaled from disk outer at update)
      this.bangDirs[i * 3] = c;
      this.bangDirs[i * 3 + 1] = elev;
      this.bangDirs[i * 3 + 2] = s;
      this.bangTwist[i] = 0.7 + (i % 13) * 0.08;
      this.bangArmR[i] = 0.55 + Math.pow(Math.random(), 0.65) * 0.7;
      const pal = palettes[i % palettes.length];
      const bright = 0.75 + Math.random() * 0.45;
      colors[i * 3] = pal[0] * bright;
      colors[i * 3 + 1] = pal[1] * bright;
      colors[i * 3 + 2] = pal[2] * bright;
    }
    this.bang.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.scene.add(this.bang);
    this.bang.renderOrder = 35;
    this.bang.material.depthTest = false;

    // Soft core energy only — no huge white flash plate / CMB shell
    this.bangFlashSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        color: 0xc8e4ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.bangFlashSprite.scale.set(8, 8, 1);
    this.bangFlashSprite.visible = false;
    this.bangFlashSprite.renderOrder = 40;
    this.scene.add(this.bangFlashSprite);
    this.cmbSphere = null;
  }

  _buildFormingGalaxy() {
    if (this.formingGalaxy) {
      this.scene.remove(this.formingGalaxy);
      const ud = this.formingGalaxy.userData;
      ud?.points?.geometry?.dispose?.();
      ud?.points?.material?.dispose?.();
      ud?.core?.material?.dispose?.();
      ud?.coreHot?.material?.dispose?.();
    }
    // Particle Milky Way only — sharp stars (glowMap was soft orange haze blobs)
    this.formingGalaxy = createFormingGalaxy({
      glowMap: createSharpStarTexture(64) || this.glowMap,
      mobile: isMobile(),
    });
    const well = this.blackHole?.position || new THREE.Vector3(0, 0.4, -3.5);
    this.formingGalaxy.position.copy(well);
    this.scene.add(this.formingGalaxy);
  }

  _buildCity() {
    // No fake city grid under Earth — return era shows globe + ISS only
    this.surface = new THREE.Group();
    this.surface.visible = false;
    this.city = this.surface;
    this.scene.add(this.surface);
  }

  async _loadTexturesAndModels() {
    const [
      earthDay,
      earthNight,
      clouds,
      normal,
      milky,
      galacticBand,
      sparkMap,
      sunMap,
      moonMap,
      mars,
      jupiter,
      mercury,
      venus,
      saturn,
      neptune,
      uranus,
      moon8k,
      moonBump,
      cloudTex,
      earthSpec,
      venusAtmo,
      spiralGalaxy,
    ] = await Promise.all([
      loadTexture(this.loader, TEXTURES.earthDay),
      loadTexture(this.loader, TEXTURES.earthNight),
      loadTexture(this.loader, TEXTURES.earthClouds),
      loadTexture(this.loader, TEXTURES.earthNormal, { srgb: false }),
      loadTexture(this.loader, SPACE_TEXTURES.milkyWay),
      loadTexture(this.loader, SPACE_TEXTURES.galacticBand),
      loadTexture(this.loader, SPACE_TEXTURES.spark),
      loadTexture(this.loader, TEXTURES.sun),
      loadTexture(this.loader, TEXTURES.moon2k || TEXTURES.moonAlt),
      loadTexture(this.loader, TEXTURES.mars),
      loadTexture(this.loader, TEXTURES.jupiter),
      loadTexture(this.loader, TEXTURES.mercury),
      loadTexture(this.loader, TEXTURES.venus),
      loadTexture(this.loader, TEXTURES.saturn),
      loadTexture(this.loader, TEXTURES.neptune),
      loadTexture(this.loader, TEXTURES.uranus),
      loadTexture(this.loader, TEXTURES.moon),
      loadTexture(this.loader, TEXTURES.moonBump || TEXTURES.moon, { srgb: false }),
      loadTexture(this.loader, TEXTURES.cloud),
      loadTexture(this.loader, TEXTURES.earthSpec, { srgb: false }),
      loadTexture(this.loader, TEXTURES.venusAtmosphere),
      loadTexture(this.loader, SPACE_TEXTURES.spiralGalaxy),
    ]);

    this.backdrop?.applyMaps({
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy?.() || 16,
      milkyWay: milky || (await loadTexture(this.loader, TEXTURES.milkyWay)),
      galacticBand,
      spark: sparkMap,
      cloud: cloudTex,
    });

    // Galaxy is procedural particles (built in constructor) — no photo override
    void spiralGalaxy;

    if (earthDay) {
      const mat = new THREE.MeshStandardMaterial({
        map: earthDay,
        color: new THREE.Color(0xffffff),
        // Soft cities only — bright night pixels + bloom = blue/white glitter
        emissiveMap: earthNight || undefined,
        emissive: earthNight ? new THREE.Color(0xffb070) : new THREE.Color(0x000000),
        emissiveIntensity: earthNight ? 0.05 : 0,
        normalMap: normal || undefined,
        normalScale: new THREE.Vector2(0.4, -0.4),
        // Matte surface — no glossy reflection
        roughness: 1,
        metalness: 0,
      });
      this.earthMesh.material.dispose();
      this.earthMesh.material = mat;
      this.earthMesh.material.envMapIntensity = 0;
      this._earthNightReady = !!earthNight;
    }

    if (clouds) {
      this.clouds.material.dispose();
      this.clouds.material = new THREE.MeshLambertMaterial({
        map: clouds,
        color: 0xffffff,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
    }

    if (sunMap) {
      // Matte sun surface (roughness 1) — no shiny specular hotspot
      const old = this.sunMesh.material;
      this.sunMesh.material = new THREE.MeshStandardMaterial({
        map: sunMap,
        color: 0xffffff,
        roughness: 1,
        metalness: 0,
        emissiveMap: sunMap,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        toneMapped: false,
      });
      old.dispose?.();
    }
    const earthMoonMap = (isMobile() ? moonMap : moon8k || moonMap) || moonMap;
    if (earthMoonMap) {
      const aniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
      earthMoonMap.anisotropy = aniso;
      earthMoonMap.colorSpace = THREE.SRGBColorSpace;
      if (moonBump) {
        moonBump.anisotropy = aniso;
        moonBump.colorSpace = THREE.NoColorSpace;
      }
      const moonR = this.moonMesh.userData.radius || OPENING_LAYOUT.moonRadius;
      this.moonMesh.material.dispose();
      this.moonMesh.material = new THREE.MeshStandardMaterial({
        map: earthMoonMap,
        bumpMap: moonBump || earthMoonMap,
        bumpScale: moonR * 2.8,
        displacementMap: moonBump || earthMoonMap,
        displacementScale: moonR * 0.022,
        displacementBias: -moonR * 0.008,
        roughness: 1,
        metalness: 0,
        flatShading: false,
      });
      // Dense tessellation so bump/displacement reads as crater volume in FPP
      const segs = isMobile() ? 64 : 160;
      this.moonMesh.geometry.dispose();
      this.moonMesh.geometry = new THREE.SphereGeometry(moonR, segs, segs);
    }

    const planetMaps = {
      mars,
      jupiter,
      mercury,
      venus,
      saturn,
      moon: earthMoonMap,
      moonAlt: moonMap,
      neptune,
      uranus,
    };
    this._planetMaps = planetMaps;
    this.planets.forEach((p) => {
      const data = SOLAR_PLANETS[p.userData.index];
      const key = p.userData.mesh?.userData?.texKey;
      const map = planetMaps[key];
      if (map && p.userData.mesh) {
        p.userData.mesh.material.dispose();
        const aniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
        map.anisotropy = aniso;
        map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;
        const gasGiant = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(data?.id);
        const mat = new THREE.MeshStandardMaterial({
          map,
          color: 0xffffff,
          roughness: 1,
          metalness: 0,
        });
        // Banding / surface relief from albedo (no separate bump maps for ice giants)
        if (data?.bump || gasGiant) {
          mat.bumpMap = map;
          mat.bumpScale =
            data?.id === 'mars' ? 0.045 : data?.id === 'mercury' ? 0.03 : gasGiant ? 0.012 : 0.02;
        }
        p.userData.mesh.material = mat;
        // Sharper silhouette for flyby giants
        if (gasGiant && !isMobile()) {
          const r = data.radius || 1;
          p.userData.mesh.geometry.dispose();
          p.userData.mesh.geometry = new THREE.SphereGeometry(r, 96, 96);
        }
      }
      if (p.userData.atmosphere && venusAtmo) {
        p.userData.atmosphere.material.dispose();
        p.userData.atmosphere.material = new THREE.MeshStandardMaterial({
          map: venusAtmo,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          roughness: 1,
          metalness: 0,
        });
      }
      (p.userData.moons || []).forEach((moon) => {
        const mKey = moon.userData.texKey;
        const mMap = planetMaps[mKey] || earthMoonMap;
        if (mMap) {
          moon.material.dispose();
          moon.material = new THREE.MeshStandardMaterial({
            map: mMap,
            roughness: 1,
            metalness: 0,
          });
        }
      });
    });

    // Asteroids: reuse mercury/moon detail as bump-ish color variation
    if (mercury) {
      this.debris.children.forEach((rock, i) => {
        if (i % 3 === 0) {
          rock.material.map = mercury;
          rock.material.needsUpdate = true;
        }
      });
    }

    try {
      const gltf = await new GLTFLoader().loadAsync(resolveIssModel(true));
      while (this.station.children.length) this.station.remove(this.station.children[0]);
      const model = gltf.scene;
      model.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = false;
          c.receiveShadow = false;
        }
      });
      model.scale.setScalar(0.032);
      model.rotation.y = Math.PI * 0.25;
      this.station.add(model);
    } catch {
      // keep procedural station
    }

    // Prefetch home galaxies, craft, nebulae (procedural BH — no video load)
    this._ensureEraAssets(0);
    this._loadEraCraft();
    this._loadEraNebulaeHome();
    this._loadBennuBelt();
    // Warm GPU programs so next scroll beats don't flash blank
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      /* ignore compile errors on hidden meshes */
    }
  }

  /** Prefetch next scroll beats early so elements never pop in blank. */
  _ensureEraAssets(t) {
    if (t >= 0.12 || t <= 0.05) this._loadEraGalaxies();
    if (t >= 0.18) this._loadEraBang();
    if (t >= 0.4) this._loadEraWormhole();
    if (t >= 0.5 || t <= 0.05) this._loadEraCraft();
    if (t <= 0.2) this._loadEraNebulaeHome();
    if (t >= 0.35 && !this._bennuRingGeo) this._loadBennuBelt?.();
  }

  /** Apply NASA/ESA nebula stills to backdrop stacks early (HOME open + all eras). */
  async _loadEraNebulaeHome() {
    if (this._eraLoaded.nebulaeHome || this._eraLoading.nebulaeHome) return;
    this._eraLoading.nebulaeHome = true;
    this._eraLoaded.nebulaeHome = true;
    this._eraLoading.nebulaeHome = false;
  }

  async _loadEraBang() {
    if (this._eraLoaded.bang || this._eraLoading.bang) return;
    this._eraLoading.bang = true;
    if (this.bangFlashSprite) {
      this.bangFlashSprite.material.map = this.glowMap;
      this.bangFlashSprite.material.color.set(0xfff5e0);
      this.bangFlashSprite.material.needsUpdate = true;
    }
    this._eraLoaded.bang = true;
    this._eraLoading.bang = false;
  }


  async _loadEraGalaxies() {
    if (this._eraLoaded.galaxies || this._eraLoading.galaxies) return;
    this._eraLoading.galaxies = true;
    this._realGalaxyMaps = [];
    this._eraLoaded.galaxies = true;
    this._eraLoading.galaxies = false;
  }


  async _loadEraWormhole() {
    if (this._eraLoaded.wormhole || this._eraLoading.wormhole) return;
    this._eraLoading.wormhole = true;
    applyOceanTextures(this.ocean, { galaxyMaps: [], nebulaMaps: [] });
    this._eraLoaded.wormhole = true;
    this._eraLoading.wormhole = false;
  }


  async _loadEraCraft() {
    if (this._eraLoaded.craft || this._eraLoading.craft) return;
    this._eraLoading.craft = true;
    const gltfLoader = new GLTFLoader();

    const mountGltf = async (url, target, scale) => {
      if (!target) return;
      try {
        const gltf = await gltfLoader.loadAsync(url);
        while (target.children.length) target.remove(target.children[0]);
        const model = gltf.scene;
        model.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = false;
            c.receiveShadow = false;
          }
        });
        model.scale.setScalar(scale);
        target.add(model);
      } catch {
        /* keep empty / prior */
      }
    };

    await Promise.all([
      mountGltf(MODELS.cubesat, this.satellite, 0.2),
      mountGltf(MODELS.hubble, this.hubbleCraft, 0.28),
      mountGltf(MODELS.jwst, this.jwst, 0.22),
    ]);

    this._eraLoaded.craft = true;
    this._eraLoading.craft = false;
  }

  /**
   * Layout heliocentric opening: Sun fixed at center, Earth/planets orbit, Moon on tangent path.
   * Always advances Kepler orbits + spins; scroll multiplies physics rate and drives Sun R→L arc.
   */
  _layoutOpeningHelio(t, dt) {
    if (!this.earth || !this.sunGroup || !this.moonMesh) return;
    const L = OPENING_LAYOUT;

    // Tiny scroll boost only — large mul lagged the 0→0.09 camera vs orbits
    const prevT = this._openPrevT ?? t;
    const scrollSpeed = Math.abs(t - prevT) / Math.max(dt, 1e-4);
    this._openPrevT = t;
    const physicsMul = 1 + Math.min(0.12, scrollSpeed * 1.8);

    // Film window 0→moonEnd drives Sun arc; then freeze for zoom-out
    const scroll = Math.min(1, Math.max(0, t / FILM.moonEnd));
    const outboundT = FILM.outboundEnd ?? 0.11;
    // Lock Earth + corridor for whole Mars→Neptune flyby so L/R parks stay in frame
    const corridorFreeze = t >= outboundT && t < FILM.zoomEnd;

    // Sun fixed at helio center
    const sunP = L.sunHelioPos;
    this.sunGroup.position.fromArray(sunP);
    this.sunGroup.userData.homeOpen.fromArray(sunP);
    if (this.sunGroup.userData.homeHelio) this.sunGroup.userData.homeHelio.fromArray(sunP);
    // Keep end-return locked to live opening tableau
    if (this.sunGroup.userData.homeReturn) this.sunGroup.userData.homeReturn.fromArray(sunP);
    if ((this._lastHelio || 0) < 0.25) this.sunGroup.userData.home.fromArray(sunP);

    // Earth angle: Kepler only before outbound; freeze during flyby (was rotating parks out of frame)
    if (!corridorFreeze) {
      this._openingOrbitExtra =
        (this._openingOrbitExtra || 0) + dt * keplerOrbitRate(1.0) * 0.55 * physicsMul;
      if (t < outboundT) this._flybyCorridorAng = null;
    }
    const liveEarthAng = L.startOrbitAngle + scroll * L.orbitSweep + (this._openingOrbitExtra || 0);
    if (corridorFreeze && this._flybyCorridorAng == null) this._flybyCorridorAng = liveEarthAng;
    const earthAngle = corridorFreeze ? this._flybyCorridorAng : liveEarthAng;
    const earthDist = OPENING_AU_UNIT;
    const earthX = L.sunHelioPos[0] + Math.cos(earthAngle) * earthDist;
    const earthY = L.sunHelioPos[1];
    const earthZ = L.sunHelioPos[2] + Math.sin(earthAngle) * earthDist;

    if (t < FILM.bhFadeStart) {
      this.earth.position.set(earthX, earthY, earthZ);
      this.earth.userData.home.set(earthX, earthY, earthZ);
      this.earth.userData.homeOpen.set(earthX, earthY, earthZ);
      if (this.earth.userData.homeReturn) this.earth.userData.homeReturn.set(earthX, earthY, earthZ);
      this.earth.scale.setScalar(L.earthOpenScale ?? 1.45);
    }

    // Moon: elevate arc; freeze pose through t=0.10; then slow revolution at same radius
    const toEarthX = earthX - L.sunHelioPos[0];
    const toEarthZ = earthZ - L.sunHelioPos[2];
    const len = Math.sqrt(toEarthX * toEarthX + toEarthZ * toEarthZ) || 1;
    const radialX = toEarthX / len;
    const radialZ = toEarthZ / len;
    const tangentX = radialZ;
    const tangentZ = -radialX;
    const arcAz = L.sunArcStart + scroll * (L.sunArcEnd - L.sunArcStart);
    let azimuth;
    if (t < FILM.moonEnd) {
      azimuth = arcAz;
      this._moonAzimuth = azimuth;
      this._moonOrbitExtra = 0;
    } else if (t < 0.1) {
      // Keep elevate-end seat — no scroll-boosted drift away from Earth
      azimuth = this._moonAzimuth ?? arcAz;
      this._moonOrbitExtra = 0;
    } else {
      this._moonOrbitExtra = (this._moonOrbitExtra || 0) + dt * 0.028;
      azimuth = (this._moonAzimuth ?? arcAz) + this._moonOrbitExtra;
    }
    const dirX = radialX * Math.cos(azimuth) + tangentX * Math.sin(azimuth);
    const dirZ = radialZ * Math.cos(azimuth) + tangentZ * Math.sin(azimuth);
    const dirLen = Math.sqrt(dirX * dirX + dirZ * dirZ) || 1;

    if (t < FILM.bhFadeStart) {
      this.moonMesh.position.set(
        (dirX / dirLen) * L.moonOrbitRadius,
        L.moonOrbitTilt,
        (dirZ / dirLen) * L.moonOrbitRadius
      );
      this.moonMesh.scale.setScalar(L.moonOpenScale ?? 1);
      this.moonMesh.visible = true;
    }

    // Outer flyby: Mars→Neptune on outbound lane (L/R passes). Inner planets keep phase.
    this.planets.forEach((p) => {
      const data = SOLAR_PLANETS[p.userData.index];
      if (!data) return;
      // During BH swallow, opening camera owns positions — don't fight the suck
      if (t >= FILM.bhFadeStart) {
        if (p.userData.mesh) p.userData.mesh.rotation.y += dt * (p.userData.spin || 0.2) * 0.5;
        return;
      }
      if (p.userData.au == null) p.userData.au = data.au;

      if (p.userData.orbitAngle == null) {
        p.userData.orbitAngle =
          data.phase ?? (data.au < 1 ? 0.4 + p.userData.index * 0.7 : Math.PI * 0.35 + p.userData.index * 0.55);
      }
      // Depth index: Mars close R → Jupiter farther L → Saturn R → …
      const outerDepth =
        data.id === 'mars'
          ? 0
          : data.id === 'jupiter'
            ? 1
            : data.id === 'saturn'
              ? 2
              : data.id === 'uranus'
                ? 3
                : data.id === 'neptune'
                  ? 4
                  : -1;
      if (outerDepth >= 0) {
        p.userData.flybySide = outerDepth % 2 === 0 ? 1 : -1;
        p.userData.flybyElev = 0;
        p.userData.flybyDepth = outerDepth;
      } else if (p.userData.flybySide == null) {
        p.userData.flybySide = 0;
        p.userData.flybyElev = 0;
      }

      let openScale = L.planetOpenScale || L.earthOpenScale || 9.6;
      let targetFly = openScale;
      if (data.au >= 1.2) targetFly = openingFlybyScale(data.id);
      let flyBlend = 0;
      if (data.au >= 1.2) {
        if (t >= FILM.sunFaceEnd) flyBlend = 1;
        else if (t >= FILM.moonEnd * 0.5) {
          flyBlend = THREE.MathUtils.smoothstep(t, FILM.moonEnd * 0.5, FILM.sunFaceEnd);
        }
      }
      const flybyScale = THREE.MathUtils.lerp(openScale, targetFly, flyBlend);

      let a;
      const rOrbit = openingOrbitRadius(p.userData.au, data.id);
      if (data.au >= 1.2 && t >= FILM.moonEnd * 0.4) {
        const worldR = (data.radius || EARTH_R) * flybyScale;
        const depth = p.userData.flybyDepth ?? 0;
        // World lateral grows with depth so far planets don't stack on the line of sight
        const lateral =
          worldR * 2.35 + OPENING_AU_UNIT * (0.055 + depth * 0.135);
        const ang = THREE.MathUtils.clamp(lateral / rOrbit, 0.01, 0.22);
        if (this._flybyEarthAng == null) this._flybyEarthAng = earthAngle;
        if (t < outboundT) {
          this._flybyEarthAng += (earthAngle - this._flybyEarthAng) * Math.min(1, dt * 2.0);
        } else {
          // Same frozen corridor as Earth — L/R offsets stay on camera line
          this._flybyEarthAng = earthAngle;
        }
        const parkA = this._flybyEarthAng + (p.userData.flybySide || 1) * ang;
        const parkBlend = THREE.MathUtils.smoothstep(t, FILM.moonEnd * 0.45, outboundT);
        a = THREE.MathUtils.lerp(p.userData.orbitAngle, parkA, 1 - Math.pow(1 - parkBlend, 2));
        if (parkBlend > 0.98 || corridorFreeze) a = parkA;
        p.userData.orbitAngle = a;
      } else {
        const orbitMul = t >= FILM.moonEnd && t < FILM.systemEnd ? 0.04 : 0.55;
        p.userData.orbitAngle += dt * keplerOrbitRate(p.userData.au) * orbitMul * physicsMul;
        a = p.userData.orbitAngle;
      }

      const elev = data.au >= 1.2 ? p.userData.flybyElev || 0 : 0;
      p.position.set(
        L.sunHelioPos[0] + Math.cos(a) * rOrbit,
        L.sunHelioPos[1] + Math.sin(a) * (data.tilt || 0) * 0.35 + elev * OPENING_AU_UNIT,
        L.sunHelioPos[2] + Math.sin(a) * rOrbit
      );
      p.userData.home.copy(p.position);
      p.visible = true;
      p.scale.setScalar(flybyScale);
      const spinBody = p.userData.mesh || p;
      spinBody.rotation.y += dt * (data.spin || 0.3) * physicsMul;
      const ring = p.userData.ring;
      if (ring?.userData?.spin) ring.rotation.y += dt * ring.userData.spin * physicsMul;
    });

    // Station orbits Earth
    if (this.station.visible || t < 0.095) {
      this._stationOrbitAngle += dt * 0.12 * physicsMul;
      const stationR = L.earthRadius * this.earth.scale.x * 1.45;
      const stX = earthX + Math.cos(this._stationOrbitAngle) * stationR;
      const stY = earthY + Math.sin(this._stationOrbitAngle * 1.3) * stationR * 0.15;
      const stZ = earthZ + Math.sin(this._stationOrbitAngle) * stationR;
      this.station.position.set(stX, stY, stZ);
      this.station.lookAt(earthX, earthY, earthZ);
      this.station.userData.home.set(stX, stY, stZ);
    }

    this._openPhysicsMul = physicsMul;
  }

  _buildFilmActors() {
    this.astronaut = null;
    this.hyperCraft = null;
    this.filmWormhole = null;
    this.dimJourney = null;
    this.warpStreaks = null;
    this._filmTmp = {
      pad: new THREE.Vector3(),
      craft: new THREE.Vector3(),
      seat: new THREE.Vector3(),
      nose: new THREE.Vector3(),
      head: new THREE.Vector3(),
      fly: new THREE.Vector3(),
      sys: new THREE.Vector3(),
      lookEnd: new THREE.Vector3(),
      dayLook: new THREE.Vector3(),
      moonFullLook: new THREE.Vector3(),
      earthFace: new THREE.Vector3(),
      outLocal: new THREE.Vector3(),
      worldUp: new THREE.Vector3(0, 1, 0),
      quatInv: new THREE.Quaternion(),
      unitX: new THREE.Vector3(1, 0, 0),
    };
    this._flybyScratch = {
      radial: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      pWorld: new THREE.Vector3(),
      flyCam: new THREE.Vector3(),
      flyLook: new THREE.Vector3(),
      endCam: new THREE.Vector3(),
      endLook: new THREE.Vector3(),
    };
    this._openingMirrorT = null;
    this._africaYaw = Math.atan2(
      latLonToVector3(8, 20, 1).x,
      latLonToVector3(8, 20, 1).z
    );
  }

  /**
   * Outbound flyby: sun-behind corridor + scroll-driven soft L/R curves past each planet.
   * Earth→outbound turn is slow across FILM.sunFaceEnd→outboundEnd (t≈0.09→0.11).
   */
  _sampleSystemFlyby(e, fullCam, fullLook, sun, earth, outCam, outLook, tAbs = null) {
    const S = this._flybyScratch;
    const au = OPENING_AU_UNIT;
    S.radial.copy(earth).sub(sun);
    if (S.radial.lengthSq() < 1e-8) S.radial.set(1, 0, 0);
    S.radial.normalize();
    S.up.set(0, 1, 0);
    S.right.crossVectors(S.radial, S.up);
    if (S.right.lengthSq() < 1e-8) S.right.set(0, 0, 1);
    S.right.normalize();
    S.up.crossVectors(S.right, S.radial).normalize();

    const outers = [];
    const nepR = openingOrbitRadius(30.1, 'neptune');
    let maxR = nepR;
    const earthDist = Math.max(au * 0.9, earth.distanceTo(sun));
    const radii = [earthDist * 0.92];
    (this.planets || []).forEach((p) => {
      const data = SOLAR_PLANETS[p.userData.index];
      // Always include for path math — visibility must not shift Neptune timing
      if (!data || data.au < 1.2) return;
      const rOrbit = openingOrbitRadius(data.au, data.id);
      maxR = Math.max(maxR, rOrbit);
      const worldR = (data.radius || EARTH_R) * (p.scale?.x || openingFlybyScale(data.id));
      outers.push({
        p,
        data,
        rOrbit,
        worldR,
        side: p.userData.flybySide || 1,
      });
      radii.push(rOrbit);
    });
    outers.sort((a, b) => a.rOrbit - b.rOrbit);
    radii.sort((a, b) => a - b);
    const uniq = [];
    for (let i = 0; i < radii.length; i++) {
      if (!uniq.length || Math.abs(radii[i] - uniq[uniq.length - 1]) > 1) uniq.push(radii[i]);
    }
    // Last stretch: pass Neptune, then push past its screen size so it leaves frame → flip
    const nepOuter = outers.find((o) => o.data?.id === 'neptune');
    const nepWorldR = nepOuter?.worldR || openingFlybyScale('neptune') * EARTH_R * 3.88;
    const nepOrbit = nepOuter?.rOrbit || nepR;
    const nepExit = nepOrbit + nepWorldR * 3.2 + au * 0.04;
    if (uniq[uniq.length - 1] < nepOrbit - 1) uniq.push(nepOrbit);
    if (uniq[uniq.length - 1] < nepExit - 1) uniq.push(nepExit);

    const u = THREE.MathUtils.clamp(e, 0, 1);
    const s = u;

    let camDist;
    const gaps = Math.max(1, uniq.length - 1);
    if (uniq.length >= 2) {
      const seg = 1 / gaps;
      const idx = Math.min(gaps - 1, Math.floor(s / seg + 1e-9));
      const local = THREE.MathUtils.clamp((s - idx * seg) / seg, 0, 1);
      camDist = THREE.MathUtils.lerp(uniq[idx], uniq[idx + 1], local);
    } else {
      camDist = THREE.MathUtils.lerp(earthDist * 0.95, nepExit, s);
    }
    // Stable look-ahead (no idx snap) — keeps horizon calm between planets
    const lookDist = camDist + au * 0.32;

    const deck = au * 0.015;
    S.flyCam
      .copy(sun)
      .addScaledVector(S.radial, camDist)
      .addScaledVector(S.up, deck)
      .addScaledVector(S.right, au * 0.01);
    S.flyLook
      .copy(sun)
      .addScaledVector(S.radial, lookDist)
      .addScaledVector(S.up, deck);

    // Soft L/R curve — low amp + wider bump so passes feel smooth, not whippy
    let curve = 0;
    for (let i = 0; i < outers.length; i++) {
      const o = outers[i];
      const window = o.worldR * 4.2 + au * 0.11;
      const x = (camDist - o.rOrbit) / window;
      const bump = Math.exp(-x * x * 3.2);
      const amp = Math.min(o.worldR * 0.16, au * 0.016);
      curve += (o.side || 1) * amp * bump;
    }
    S.flyCam.addScaledVector(S.right, curve);
    S.flyLook.addScaledVector(S.right, curve * 0.12);

    // t≈0.09→0.11: scroll-linked Earth→outbound turn (slow, no snap)
    const tNow =
      tAbs != null
        ? tAbs
        : FILM.sunFaceEnd + s * (FILM.zoomEnd - FILM.sunFaceEnd);
    const turnA = FILM.sunFaceEnd;
    const turnB = FILM.outboundEnd ?? FILM.sunFaceEnd + 0.02;
    const enter = THREE.MathUtils.smoothstep(tNow, turnA, turnB);
    outCam.lerpVectors(fullCam, S.flyCam, enter);
    outLook.lerpVectors(fullLook, S.flyLook, enter);
    if (enter > 0.001) {
      const targetY = S.flyCam.dot(S.up);
      outCam.addScaledVector(S.up, (targetY - outCam.dot(S.up)) * enter);
      outLook.addScaledVector(S.up, (targetY - outLook.dot(S.up)) * enter);
    }

    S.endCam.copy(outCam);
    S.endLook.copy(outLook);
    // pastNep ≈ 1 when last planet has cleared the frame (flip should fire)
    const pastNep = THREE.MathUtils.smoothstep(
      camDist,
      nepOrbit + nepWorldR * 0.6,
      nepExit
    );
    return { endCam: S.endCam, endLook: S.endLook, maxR, earthDist, pastNep, camDist, nepExit };
  }

  /**
   * Opening film t ∈ [0, FILM.systemEnd]:
   * moon elevate (→0.08) → straight zoom-out / side planet passes → WELL.
   */
  applyOpeningCamera(t = 0) {
    if (!this.earth || !this.moonMesh || !this.sunGroup) return false;
    const L = OPENING_LAYOUT;
    if (t >= FILM.systemEnd) {
      this._moonSurfaceCam = false;
      if (this.moonMesh) this.moonMesh.scale.setScalar(1);
      if (this._moonGround) this._moonGround.visible = false;
      if (this.scene.fog && this._fogDensity0 != null) {
        this.scene.fog.density = this._fogDensity0;
      }
      if (this.camera.near < this._defaultCamNear * 0.9) {
        this.camera.near = this._defaultCamNear;
        this.camera.updateProjectionMatrix();
      }
      // Keep far ≥ sky sphere so one space backdrop never clips on zoom-out
      if (this.camera.far < 600000) {
        this.camera.far = 600000;
        this.camera.updateProjectionMatrix();
      }
      return false;
    }

    this._moonSurfaceCam = true;
    this.moonMesh.visible = true;
    if (this._moonGround) this._moonGround.visible = false;

    const now = performance.now() * 0.001;
    const dt = Math.min(0.033, Math.max(0.001, now - (this._openingLayoutTime || now)));
    this._openingLayoutTime = now;
    this._layoutOpeningHelio(t, dt);
    // Exp2 fog blacks out Neptune-scale distances — kill it for the whole opening film
    if (this.scene.fog) {
      if (this._fogDensity0 == null) this._fogDensity0 = this.scene.fog.density;
      this.scene.fog.density = 0;
    }
    this.camera.far = 600000;

    this.earth.updateMatrixWorld(true);
    const tmp = this._moonCamTmp;
    this.moonMesh.getWorldPosition(tmp.moon);
    this.earth.getWorldPosition(tmp.earth);
    this.sunGroup.getWorldPosition(tmp.sun);

    this.sunLight.position.copy(tmp.sun);
    this.sunLight.target.position.copy(tmp.earth);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.color.set(0xfff8f0);
    this.sunLight.intensity = 2.15;
    if (this.fill) {
      this.fill.position.copy(tmp.sun);
      this.fill.target.position.copy(tmp.earth);
      this.fill.target.updateMatrixWorld();
    }

    const FT = this._filmTmp;
    tmp.look.copy(tmp.earth).sub(tmp.moon);
    if (tmp.look.lengthSq() < 1e-8) tmp.look.set(0, 0, 1);
    tmp.look.normalize();
    tmp.right.crossVectors(tmp.look, FT.worldUp).normalize();
    if (tmp.right.lengthSq() < 1e-6) tmp.right.set(1, 0, 0);
    tmp.up.crossVectors(tmp.right, tmp.look).normalize();

    const moonWorldR = openingMoonWorldRadius(this.earth.scale.x || L.earthOpenScale || 2.4);

    // Same moon sphere — stand on equator band (avoids UV pole pinch)
    {
      tmp.cam
        .copy(tmp.up)
        .multiplyScalar(0.995)
        .addScaledVector(tmp.look, 0.05)
        .normalize();
      if (!this._earthWorldQuat) this._earthWorldQuat = new THREE.Quaternion();
      this.earth.getWorldQuaternion(this._earthWorldQuat);
      FT.quatInv.copy(this._earthWorldQuat).invert();
      FT.outLocal.copy(tmp.cam).applyQuaternion(FT.quatInv).normalize();
      this.moonMesh.quaternion.setFromUnitVectors(FT.unitX, FT.outLocal);
    }

    const pad = FT.pad
      .copy(tmp.moon)
      .addScaledVector(tmp.up, moonWorldR * 0.995)
      .addScaledVector(tmp.look, moonWorldR * 0.05);

    // Face land toward Moon until flyby; freeze yaw afterward so shadows don't pop at t=0.12
    if (this.earthMesh) {
      if (t < FILM.moonEnd) {
        const faceX = -tmp.look.x;
        const faceZ = -tmp.look.z;
        const faceLen = Math.hypot(faceX, faceZ);
        if (faceLen > 1e-8) {
          const targetYaw = Math.atan2(faceX / faceLen, faceZ / faceLen);
          this._earthOpenSpin =
            (this._earthOpenSpin || 0) + dt * 0.14 * (this._openPhysicsMul || 1);
          this.earthMesh.rotation.y = targetYaw - this._africaYaw + this._earthOpenSpin;
          this._earthYawFrozen = this.earthMesh.rotation.y;
          this._earthSpinAtFreeze = this._earthOpenSpin;
        }
      } else {
        this._earthOpenSpin =
          (this._earthOpenSpin || 0) + dt * 0.05 * (this._openPhysicsMul || 1);
        const base = this._earthYawFrozen ?? this.earthMesh.rotation.y;
        const spin0 = this._earthSpinAtFreeze || 0;
        this.earthMesh.rotation.y = base + (this._earthOpenSpin - spin0);
      }
      if (this.clouds) this.clouds.rotation.y = this.earthMesh.rotation.y * 1.02;
    }

    const beat = getFilmBeat(t);
    this._filmBeat = beat.id;
    this.sunGroup.scale.setScalar(OPENING_LAYOUT.sunOpenScale);
    this._syncSunAura();

    const u = beat.local ?? 0;
    const easeOut = (x) => {
      const e = THREE.MathUtils.clamp(x, 0, 1);
      return e * e * (3 - 2 * e); // smoothstep — continuous first derivative
    };

    const startCam = FT.fly
      .copy(pad)
      .addScaledVector(tmp.look, -moonWorldR * 2.4)
      .addScaledVector(tmp.up, moonWorldR * 1.1)
      .addScaledVector(tmp.right, moonWorldR * 0.3);
    const startLook = FT.head
      .copy(tmp.moon)
      .addScaledVector(tmp.up, moonWorldR * 0.15)
      .lerp(tmp.earth, 0.4);

    // Classic moon elevate end (pre–sun-face swing) — same as original film
    const moonFullCam = FT.nose
      .copy(pad)
      .addScaledVector(tmp.look, -moonWorldR * 11)
      .addScaledVector(tmp.up, moonWorldR * 2.2)
      .addScaledVector(tmp.right, moonWorldR * 1.1);
    const moonFullLook = FT.moonFullLook.copy(tmp.moon).lerp(tmp.earth, 0.28);

    // Earth sunlit face — continue elevate orbit (same side) until day side faces camera
    const S0 = this._flybyScratch;
    S0.radial.copy(tmp.earth).sub(tmp.sun);
    if (S0.radial.lengthSq() < 1e-8) S0.radial.set(1, 0, 0);
    S0.radial.normalize();
    S0.up.copy(FT.worldUp);
    S0.right.crossVectors(S0.radial, S0.up);
    if (S0.right.lengthSq() < 1e-8) S0.right.set(0, 0, 1);
    S0.right.normalize();
    S0.up.crossVectors(S0.right, S0.radial).normalize();
    const earthWorldR = EARTH_R * (this.earth.scale.x || L.earthOpenScale || 9.6);
    // Same direction + same speed as 0→0.08 (travel ∝ Δt)
    {
      const elevDir = FT.seat.copy(moonFullCam).sub(startCam);
      const elevDist = elevDir.length();
      if (elevDist < 1e-6) elevDir.copy(tmp.right);
      else elevDir.multiplyScalar(1 / elevDist);
      const swingDist =
        elevDist *
        ((FILM.sunFaceEnd - FILM.moonEnd) / Math.max(1e-6, FILM.moonEnd));
      FT.sys.copy(moonFullCam).addScaledVector(elevDir, swingDist);
    }
    const dayCam = FT.sys;
    FT.earthFace
      .copy(tmp.earth)
      .addScaledVector(S0.radial, -earthWorldR * 0.2)
      .addScaledVector(S0.up, earthWorldR * 0.05);
    const dayLook = FT.dayLook.copy(moonFullLook).lerp(FT.earthFace, 0.7);

    const au = OPENING_AU_UNIT;
    const sysCam = FT.craft;
    const sysLook = FT.lookEnd;

    if (this.filmWormhole) this.filmWormhole.visible = false;
    if (this.dimJourney) this.dimJourney.visible = false;

    const setNearForDist = (camPos) => {
      const d = camPos.distanceTo(pad);
      const near = THREE.MathUtils.clamp(d * 0.04, this._moonCamNear, this._defaultCamNear);
      // Wider epsilon — avoid projection thrash / flicker while scrubbing
      if (Math.abs(this.camera.near - near) > 0.002 || this.camera.far < 500000) {
        this.camera.near = near;
        this.camera.far = 600000;
        this.camera.updateProjectionMatrix();
      }
    };

    // 0→moonEnd: classic moon elevate (unchanged feel)
    if (beat.id === 'moonZoomOut') {
      if (this.sunMesh?.material) {
        this.sunMesh.material.transparent = false;
        this.sunMesh.material.opacity = 1;
        this.sunMesh.material.color.set(0xffffff);
      }
      const e = easeOut(u);
      tmp.cam.lerpVectors(startCam, moonFullCam, e);
      this.camera.position.copy(tmp.cam);
      this.lookTarget.lerpVectors(startLook, moonFullLook, e);
      this.camera.lookAt(this.lookTarget);
      setNearForDist(tmp.cam);
      return true;
    }

    // 0.08→0.09: linear with scroll (smoothstep felt laggy vs scrub)
    if (beat.id === 'earthSwing') {
      if (this.sunMesh?.material) {
        this.sunMesh.material.transparent = false;
        this.sunMesh.material.opacity = 1;
        this.sunMesh.material.color.set(0xffffff);
      }
      const e = u;
      tmp.cam.lerpVectors(moonFullCam, dayCam, e);
      this.lookTarget.lerpVectors(moonFullLook, dayLook, e);
      this.camera.position.copy(tmp.cam);
      this.camera.lookAt(this.lookTarget);
      setNearForDist(tmp.cam);
      this.sunGroup.scale.setScalar(OPENING_LAYOUT.sunOpenScale);
      this._syncSunAura?.();
      return true;
    }

    if (beat.id === 'systemZoom') {
      this._bhMorph = 0;
      this._bhEnergy = 0;
      this._bhZoom = 0;
      this._sunRingAmt = 0;
      if (this.sunVoid) this.sunVoid.visible = false;
      if (this.sunRingPlate) {
        this.sunRingPlate.visible = false;
        this.sunRingPlate.material.opacity = 0;
      }
      if (this.sunMesh?.material) {
        const mat = this.sunMesh.material;
        if (mat.userData._sunMapSaved) {
          mat.map = mat.userData._sunMapSaved;
          mat.needsUpdate = true;
        }
        mat.transparent = false;
        mat.opacity = 1;
        mat.depthWrite = true;
        mat.color.set(0xffffff);
      }
      // Absolute t for slow 0.09→0.11 Earth→outbound turn
      const tAbs = FILM.sunFaceEnd + u * (FILM.zoomEnd - FILM.sunFaceEnd);
      const ends = this._sampleSystemFlyby(
        u,
        dayCam,
        dayLook,
        tmp.sun,
        tmp.earth,
        tmp.cam,
        this.lookTarget,
        tAbs
      );
      sysCam.copy(ends.endCam);
      sysLook.copy(ends.endLook);
      this.camera.position.copy(tmp.cam);
      this.camera.lookAt(this.lookTarget);
      this.sunLight.intensity = 2.15 + THREE.MathUtils.smoothstep(u, 0, 0.35) * 0.35;
      this.sunGroup.scale.setScalar(OPENING_LAYOUT.sunOpenScale);
      this._syncSunAura?.();
      let closestSurf = Infinity;
      this.planets?.forEach((p) => {
        const data = SOLAR_PLANETS[p.userData.index];
        if (!data || data.au < 1.2) return;
        const worldR =
          (data.radius || 1) * (p.scale?.x || openingFlybyScale(data.id) || 34);
        closestSurf = Math.min(closestSurf, tmp.cam.distanceTo(p.position) - worldR * 0.85);
      });
      // Near plane only after outbound settled — avoids jitter during 0.09→0.11 turn
      const turnDone = THREE.MathUtils.smoothstep(
        tAbs,
        FILM.outboundEnd ?? 0.11,
        (FILM.outboundEnd ?? 0.11) + 0.04
      );
      const flyNear = Number.isFinite(closestSurf)
        ? THREE.MathUtils.clamp(closestSurf * 0.2, this._moonCamNear, this._defaultCamNear)
        : this._defaultCamNear;
      const targetNear = THREE.MathUtils.lerp(this._moonCamNear * 8, flyNear, turnDone);
      if (Math.abs(this.camera.near - targetNear) > 0.003) {
        this.camera.near = targetNear;
        this.camera.far = 600000;
        this.camera.updateProjectionMatrix();
      } else {
        this.camera.far = 600000;
      }
      if (this.blackHole) this.blackHole.visible = false;
      this.planets?.forEach((p) => {
        if (!p.userData.label?.material) return;
        const auP = p.userData.au || 0;
        if (auP < 1.2) {
          p.userData.label.material.opacity = 0;
          return;
        }
        const d = tmp.cam.distanceTo(p.position);
        const worldR =
          (SOLAR_PLANETS[p.userData.index]?.radius || 1) *
          (p.scale?.x ||
            openingFlybyScale(SOLAR_PLANETS[p.userData.index]?.id) ||
            34);
        const near = THREE.MathUtils.clamp(1 - d / (worldR * 10 + au * 0.03), 0, 1);
        p.userData.label.material.opacity = near * 0.55;
      });
      return true;
    }

    if (beat.id === 'bhHold') {
      // Neptune left frame → snap flip to small BH → scroll grows → white → galaxy
      const tAbs = FILM.zoomEnd + u * (FILM.systemEnd - FILM.zoomEnd);
      const swellT = FILM.sunSwellStart;
      const peakT = FILM.bhFadeStart ?? 0.4;
      const ends = this._sampleSystemFlyby(
        1,
        dayCam,
        dayLook,
        tmp.sun,
        tmp.earth,
        tmp.cam,
        this.lookTarget,
        FILM.zoomEnd
      );
      const earthDist = ends.earthDist || OPENING_AU_UNIT;
      const S = this._flybyScratch;
      // Lock view basis on first BH frame — stops disk looking like it tumbles on its axis
      if (!this._bhViewBasis) {
        S.radial.copy(tmp.earth).sub(tmp.sun);
        if (S.radial.lengthSq() < 1e-8) S.radial.set(1, 0, 0);
        S.radial.normalize();
        S.up.set(0, 1, 0);
        S.right.crossVectors(S.radial, S.up);
        if (S.right.lengthSq() < 1e-8) S.right.set(0, 0, 1);
        S.right.normalize();
        S.up.crossVectors(S.right, S.radial).normalize();
        this._bhViewBasis = {
          radial: S.radial.clone(),
          up: S.up.clone(),
          right: S.right.clone(),
        };
      } else {
        S.radial.copy(this._bhViewBasis.radial);
        S.up.copy(this._bhViewBasis.up);
        S.right.copy(this._bhViewBasis.right);
      }

      // Snap to overview the moment flyby ends — full BH (not a distant photon speck)
      const flip = THREE.MathUtils.smoothstep(tAbs, FILM.zoomEnd, FILM.zoomEnd + 0.0015);
      // Linear scroll → BH size (no laggy double-smoothstep)
      const swell = THREE.MathUtils.clamp(
        (tAbs - swellT) / Math.max(1e-6, peakT - swellT),
        0,
        1
      );
      // No white plate / grey cam push into handoff
      const whiteCover = 0;

      const sunMeshR = OPENING_LAYOUT.sunMeshRadius || EARTH_R * REAL_RADIUS.sun;
      const sunOpen = OPENING_LAYOUT.sunOpenScale;
      const mobileFill = isMobile() ? 0.92 : 1;
      // Home-Sun screen size: full disk + top/bottom rings in one frame
      const bhScale0 = sunMeshR * sunOpen * 2.4 * mobileFill;
      const bhScale1 = sunMeshR * sunOpen * 4.4 * mobileFill;
      const bhScale = THREE.MathUtils.lerp(bhScale0, bhScale1, swell);
      const fill = THREE.MathUtils.lerp(isMobile() ? 0.1 : 0.088, isMobile() ? 0.15 : 0.135, swell);
      const viewDist = Math.max(bhScale * (5.8 / Math.max(0.1, fill)), au * 0.085);
      const whiteDist = Math.max(bhScale1 * 1.25, au * 0.06);
      // Disk stays locked — no scroll-driven axis swirl
      this._bhScrollSpin = 0;

      const overviewCam = this._filmTmp.seat
        .copy(tmp.sun)
        .addScaledVector(S.radial, viewDist)
        .addScaledVector(S.up, bhScale * 0.18)
        .addScaledVector(S.right, bhScale * 0.02);
      const whiteCam = this._filmTmp.head
        .copy(tmp.sun)
        .addScaledVector(S.radial, whiteDist)
        .addScaledVector(S.up, bhScale1 * 0.05);

      // Prefer overview immediately (skip lingering far flyby cam)
      if (flip < 0.999) tmp.cam.lerpVectors(ends.endCam, overviewCam, Math.max(flip, 0.92));
      else tmp.cam.copy(overviewCam);
      if (whiteCover > 0.01) tmp.cam.lerp(whiteCam, whiteCover);
      const lookSun = this._filmTmp.lookEnd.copy(tmp.sun).addScaledVector(S.radial, earthDist * 0.02);
      this.lookTarget.copy(lookSun);
      this.camera.position.copy(tmp.cam);
      this.camera.lookAt(this.lookTarget);

      this.sunGroup.position.copy(tmp.sun);
      this.sunGroup.visible = false;
      if (this.sunVoid) this.sunVoid.visible = false;
      if (this.sunHalo) this.sunHalo.visible = false;
      if (this.sunAura) this.sunAura.visible = false;
      if (this.sunSpaceGlow) this.sunSpaceGlow.intensity = 0;
      this.sunLight.intensity = THREE.MathUtils.lerp(1.2, 0.35, swell);
      if (this.sunPoint) this.sunPoint.intensity = 0.2;

      this._sunRingAmt = 0;

      this.blackHole.position.copy(tmp.sun);
      if (!this.blackHole.userData.home) this.blackHole.userData.home = tmp.sun.clone();
      else this.blackHole.userData.home.copy(tmp.sun);
      this.blackHole.scale.setScalar(Math.max(0.2, bhScale));
      // Full BH from first flip frame (complete disk + void, not a single ring)
      this.blackHole.visible = tAbs >= FILM.zoomEnd && whiteCover < 0.94;
      this._bhFade = (1 - whiteCover * 0.92);
      this._bhEnergy = 0.72;
      // uZoom tracks swell — low early so shader boosts upper lobe
      this._bhZoom = THREE.MathUtils.lerp(0.25, 0.92, swell);
      this._bhMorph = 1;
      this._bhCollapse = whiteCover;

      this.planets?.forEach((p) => {
        if (p.userData.label?.material) p.userData.label.material.opacity = 0;
        p.visible = false;
      });
      if (this.earth) this.earth.visible = false;
      if (this.moonMesh) this.moonMesh.visible = false;
      if (this.asteroidBelt) this.asteroidBelt.visible = false;

      this.camera.near = Math.max(this._defaultCamNear, viewDist * 0.02);
      this.camera.far = 600000;
      this.camera.updateProjectionMatrix();
      return true;
    }

    // Opening film done → CameraPath / WELL owns camera
    this._sunRingAmt = 0;
    if (this.sunVoid) this.sunVoid.visible = false;
    if (this.sunRingPlate) {
      this.sunRingPlate.visible = false;
      this.sunRingPlate.material.opacity = 0;
    }
    if (this.sunMesh?.material) {
      const mat = this.sunMesh.material;
      if (mat.userData._sunMapSaved) {
        mat.map = mat.userData._sunMapSaved;
      }
      mat.transparent = false;
      mat.opacity = 1;
      mat.depthWrite = true;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
    }
    this.planets?.forEach((p) => {
      if (p.userData.label?.material) p.userData.label.material.opacity = 0;
    });
    return false;
  }

  _sampleFilmPath(u, points, out) {
    const n = points.length - 1;
    const x = Math.max(0, Math.min(0.999, u)) * n;
    const i = Math.floor(x);
    const f = x - i;
    return out.copy(points[i]).lerp(points[Math.min(n, i + 1)], f);
  }

  /**
   * t∈[systemEnd→galaxyPeak]: light-speed dive through Milky Way toward solar-system arm.
   * Uses formingGalaxy / blackHole as origin — call from CameraPath after white handoff.
   */
  applyGalaxyTravelCamera(t = 0) {
    const start = FILM.systemEnd;
    const peak = FILM.galaxyPeak ?? 0.45;
    if (t < start - 1e-4 || t > peak + 0.025) return false;
    const origin =
      this.formingGalaxy?.position ||
      this.blackHole?.position ||
      this.sunGroup?.position;
    if (!origin) return false;

    const u = THREE.MathUtils.clamp((t - start) / Math.max(1e-6, peak - start), 0, 1);
    const ease = u * u;
    const boost = u * u * u;

    // Far outside the large plate so spiral reads as one oval
    const lateral = THREE.MathUtils.lerp(200, 150, ease);
    const depth = THREE.MathUtils.lerp(280, 210, boost);
    const elev = THREE.MathUtils.lerp(100, 75, ease);

    this.camera.position.set(origin.x + lateral, origin.y + elev, origin.z + depth);
    this.lookTarget.set(origin.x, origin.y + 0.2, origin.z);
    if (this.formingGalaxy) this.formingGalaxy.visible = true;
    this.camera.near = 0.25;
    this.camera.far = 600000;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.lookTarget);

    if (this.formingGalaxy) this.formingGalaxy.position.copy(origin);
    if (this.blackHole) {
      this.blackHole.position.copy(origin);
      this.blackHole.visible = false;
    }
    if (this.sunGroup) this.sunGroup.visible = false;
    if (this.sunRingPlate) {
      this.sunRingPlate.visible = false;
      this.sunRingPlate.material.opacity = 0;
    }
    this._sunRingAmt = 0;
    this._bhFade = 0;
    return true;
  }

  setCamera(position, lookAt) {
    const pos = new THREE.Vector3(position[0], position[1], position[2]);
    const look = new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2]);

    // Keep camera outside Earth + Moon so scroll never clips into surfaces
    if (this.earth?.visible) {
      const earthPos = this.earth.position;
      const earthR = (this.earth.userData.radius || EARTH_R) * this.earth.scale.x;
      const moonR =
        (this.moonMesh?.userData.radius || EARTH_R * REAL_RADIUS.moon) *
        this.earth.scale.x *
        (this.moonMesh?.scale?.x || 1);
      const moonWorld = new THREE.Vector3();
      if (this.moonMesh?.visible && !this._moonSurfaceCam) {
        this.moonMesh.getWorldPosition(moonWorld);
        const minMoon = moonR + 2.8;
        const dMoon = pos.distanceTo(moonWorld);
        if (dMoon < minMoon) {
          const push = pos.clone().sub(moonWorld).normalize();
          if (push.lengthSq() < 1e-6) push.set(0, 0.25, 1).normalize();
          pos.copy(moonWorld).addScaledVector(push, minMoon);
        }
      }
      const minEarth = earthR + 4.2;
      const dEarth = pos.distanceTo(earthPos);
      if (!this._moonSurfaceCam && dEarth < minEarth) {
        const push = pos.clone().sub(earthPos).normalize();
        if (push.lengthSq() < 1e-6) push.set(0, 0.15, 1).normalize();
        pos.copy(earthPos).addScaledVector(push, minEarth);
      }
    }

    this.camera.position.copy(pos);
    this.lookTarget.copy(look);
    this.camera.lookAt(this.lookTarget);
  }

  resetSpaceNav() {
    this.spaceNav.dolly = 0;
    this.spaceNav.panX = 0;
    this.spaceNav.panY = 0;
  }

  /** Free explore disabled — camera follows scroll storyboard only. */
  canSpaceNavigate() {
    return false;
  }

  onNavPointerDown() {
    return false;
  }

  onNavPointerMove() {
    return false;
  }

  onNavPointerUp() {
    return false;
  }

  onSpaceWheel() {
    return false;
  }

  beginSpacePan() {
    return false;
  }

  updateSpacePan() {
    return false;
  }

  endSpacePan() {
    return false;
  }

  beginHomeInteraction() {
    return false;
  }

  endHomeInteraction() {
    return false;
  }

  homeHoverCursor() {
    return 'default';
  }

  pickHomeHit() {
    return null;
  }

  setPlanetFocus(_index) {
    /* camera focus tween TBD — panel open handled in main */
  }


  setProgress(t) {
    const prev = this.progress ?? t;
    this._scrollVel = Math.abs(t - prev);
    this.progress = t;
    // Entering reverse: freeze orbit extras so end matches opening
    const rev = FILM.reverseStart ?? 0.73;
    if (t >= rev && prev < rev) {
      this._openingOrbitExtra = 0;
      this._moonOrbitExtra = 0;
    }
    if (t < FILM.zoomEnd || t >= FILM.systemEnd) this._bhViewBasis = null;
  }

  /** Hide rocks that ended up inside / against the camera (oversized GLB leftovers) */
  _cullNearRocks() {
    const cam = this.camera.position;
    const hideIfNear = (obj, minDist) => {
      if (!obj) return;
      const d = cam.distanceTo(obj.position);
      // Also account for parent offset (asteroid belt group)
      const world = new THREE.Vector3();
      obj.getWorldPosition(world);
      const dw = cam.distanceTo(world);
      const scale = obj.scale?.x || 1;
      if (dw < minDist + scale * 2.5) {
        obj.visible = false;
      }
    };
    if (this.asteroidBelt?.visible) {
      this.asteroidBelt.children.forEach((m) => hideIfNear(m, 5));
    }
    if (this.debris?.visible) {
      this.debris.children.forEach((m) => hideIfNear(m, 4));
    }
  }


  applySegmentState(state) {
    const {
      planetReveal,
      constellationScale,
      gravityPull,
      bangFlash,
      earthDive,
      earthVisible,
      opening,
      stationVisible,
      sunScale,
      oceanDepth,
      floodSurge,
      evolutionBloom,
      starCollapse,
      starCollect,
      voidFade,
      asteroidBelt,
      moonVisible,
      activeId,
      homeInteractive,
      homeReturn,
      galaxyForm,
      galaxyDive,
      sunEra,
      wellVideo,
      wellVideoScrub,
      sunBlast,
      bhEnergy,
      bhZoom,
    } = state;

    this.progress = typeof state.t === 'number' ? state.t : this.progress;
    this._ensureEraAssets(this.progress);

    const pull = gravityPull || 0;
    const wellVid = wellVideo || 0;
    this._lastPull = pull;
    this._lastWellVideo = wellVid;
    this._lastWellVideoScrub = wellVideoScrub ?? wellVid;
    this._lastSunBlast = sunBlast || 0;
    // After white handoff: never keep BH energy / morph alive (was washing screen white →0.73)
    if (this.progress >= FILM.systemEnd) {
      this._bhEnergy = 0;
      this._bhZoom = 0;
      this._bhMorph = 0;
      this._bhFade = 0;
      this._bhCollapse = 0;
      if (this.blackHole) this.blackHole.visible = false;
    } else {
      if (typeof bhEnergy === 'number') this._bhEnergy = bhEnergy;
      if (typeof bhZoom === 'number' && !(this._moonSurfaceCam && this.progress < FILM.systemEnd)) {
        this._bhZoom = bhZoom;
      }
    }
    const suck = Math.min(0.95, pull * pull);
    const inOcean = activeId === 'ocean' || (oceanDepth || 0) > 0.02;
    this._homeInteractive = !!(homeInteractive && suck < 0.15);
    document.body.classList.toggle('is-home-interactive', this._homeInteractive);
    document.body.classList.toggle('is-origin-home', (opening || 0) > 0.45 && suck < 0.1);
    // Kill CSS atmosphere wash during BH/galaxy (was the grey screen after t=0.41)
    document.body.classList.toggle(
      'is-cosmic-void',
      this.progress >= FILM.zoomEnd && this.progress < (FILM.reverseStart ?? 0.73)
    );
    this._lastOcean = {
      oceanDepth: inOcean ? oceanDepth : 0,
      floodSurge: inOcean ? floodSurge : 0,
      evolutionBloom: inOcean ? evolutionBloom : 0,
      forceVisible: false,
    };

    // Sun stays off through galaxy until t≥0.73 (right-arm dive → solar)
    const inPreSunGalaxy =
      this.progress >= FILM.systemEnd && this.progress < 0.73;
    const sunOn =
      (((sunScale || 0) > 0.08 && !inOcean) || this._homeInteractive) && !inPreSunGalaxy;
    if (this._filmBeat === 'bhHold') {
      this.sunGroup.visible = true;
      if (this.sunAura) this.sunAura.visible = false;
    } else {
    this.sunGroup.visible = sunOn;
      // Restore sun texture after white-wash beat
      const mat = this.sunMesh?.material;
      if (mat?.userData?._sunMapSaved && !mat.map) {
        mat.map = mat.userData._sunMapSaved;
        mat.color.set(0xffffff);
        mat.needsUpdate = true;
      }
    }
    const dive = galaxyDive || 0;
    const helio =
      Math.max(sunEra || 0, planetReveal || 0) *
      (1 - Math.min(1, (opening || 0) * 1.2)) *
      (1 - Math.min(1, (homeReturn || 0) * 1.4));

    // Scale: sunMeshRadius = 109 R⊕ — keep sunGroup.scale ≈ earth.scale for true ratios
    // bhHold owns sun scale (swell/morph) — don't fight it here
    if (this._filmBeat !== 'bhHold' && !this._moonSurfaceCam) {
      const earthS = this.earth?.scale?.x || 1;
      let sunScaleAmt;
      if (this._homeInteractive) {
        sunScaleAmt = earthS;
      } else if ((opening || 0) > 0.4 || (homeReturn || 0) > 0.35 || helio > 0.25) {
        sunScaleAmt = earthS * (1 - suck * 0.95);
      } else {
        sunScaleAmt = Math.max(0.02, earthS * 0.4 * (1 - suck * 0.95));
      }
      this.sunGroup.scale.setScalar(Math.max(0.02, sunScaleAmt));
      this._syncSunAura();
    } else if (this._filmBeat !== 'bhHold') {
      this.sunGroup.scale.setScalar(OPENING_LAYOUT.sunOpenScale);
      this._syncSunAura();
    }

    // Layout: open/return right · helio center · dive birth on arm → helio
    if (suck < 0.1) {
      const open = this.sunGroup.userData.homeOpen;
      const helioPos = this.sunGroup.userData.homeHelio;
      const ret = this.sunGroup.userData.homeReturn;
      if ((homeReturn || 0) > 0.2) {
        // t→1: restore opening sun position (prefer live homeOpen snapshot)
        this.sunGroup.userData.home.copy(open || ret || this.sunGroup.position);
        this.sunGroup.visible = true;
        this._openingOrbitExtra = 0;
        this._moonOrbitExtra = 0;
      } else if (dive > 0.08 || this.progress >= 0.73) {
        // Arm star from t≈0.73 — then lerp into homeHelio
        const armBirth =
          this.sunGroup.userData.armBirth ||
          (this.sunGroup.userData.armBirth = new THREE.Vector3(5, 1.4, -1.5));
        const birth = THREE.MathUtils.smoothstep(this.progress, 0.73, 0.78);
        const toHelio = Math.max(birth, THREE.MathUtils.smoothstep(helio, 0.12, 0.9));
        if (helioPos && toHelio > 0.4) {
          this.sunGroup.userData.home.lerpVectors(armBirth, helioPos, (toHelio - 0.4) / 0.6);
        } else {
          this.sunGroup.userData.home.copy(armBirth);
        }
        this.sunGroup.visible = this.progress >= 0.73 && (birth > 0.05 || helio > 0.15);
      } else if (helio > 0.35 && helioPos) {
        this.sunGroup.userData.home.copy(helioPos);
      } else if ((opening || 0) > 0.2 && open) {
        this.sunGroup.userData.home.copy(open);
      } else if (open) {
        this.sunGroup.userData.home.copy(open);
      }
    }

    // Opening: all planets visible in order (Moon view shows full system)
    // Helio/worlds: full concentric system around centered sun
    const showHelioSystem = helio > 0.2 && !inOcean && suck < 0.85;
    const showOpenNeighbors =
      (this._moonSurfaceCam || (opening || 0) > 0.05 || (homeReturn || 0) > 0.35) &&
      !inOcean &&
      suck < 0.2;
    const showLabels = showHelioSystem && planetReveal > 0.35;
    this.planets.forEach((p) => {
      // Skip orbit reset during opening (helio layout owns planet positions)
      if (!this._moonSurfaceCam) {
        this._setPlanetOrbitPosition(p, this.sunGroup.position);
      }
      const distCam = this.camera.position.distanceTo(p.position);
      const nearEarth =
        this.earth?.visible && this.earth.position.distanceTo(p.position) < 6.5;
      let vis = false;
      if (showHelioSystem) vis = true;
      else if (showOpenNeighbors) vis = true; // Show all during opening
      p.visible = vis;
      // Keep planet∶Earth∶Sun ratios — same openScale family as Earth
      if (!this._moonSurfaceCam) {
        const earthS = this.earth?.scale?.x || 1;
        const scaleAmt = showHelioSystem
          ? earthS
          : showOpenNeighbors && (opening || 0) > 0.35
            ? earthS * 0.85
            : earthS * 0.7;
        p.scale.setScalar(Math.max(0.04, scaleAmt * (1 - suck * 0.9)));
      }      if (p.userData.label?.material) {
        p.userData.label.material.opacity = showLabels
          ? Math.min(1, Math.max(0, planetReveal - 0.15) * 1.6)
          : 0;
        p.userData.label.visible = showLabels;
      }
    });
    if (this.orbitPaths) {
      // Never show blue orbit lines during galaxy form (was the blue streak wash)
      const pastGalaxy = this.progress >= (FILM.reverseStart ?? 0.73);
      const showOrbits = showHelioSystem && suck < 0.45 && pastGalaxy;
      this.orbitPaths.visible = showOrbits;
      this.orbitPaths.position.copy(this.sunGroup.position);
      this.planets.forEach((p) => {
        const path = p.userData.path;
        if (!path) return;
        path.scale.set(1, 1, 1);
        if (path.material) {
          path.material.opacity = (path.userData.baseOpacity || 0.3) * Math.min(1, helio * 1.2);
        }
      });
      if (this.earthOrbitPath) {
        this.earthOrbitPath.scale.set(1, 1, 1);
        if (this.earthOrbitPath.material) {
          this.earthOrbitPath.material.opacity =
            (this.earthOrbitPath.userData.baseOpacity || 0.4) * Math.min(1, helio * 1.15);
        }
      }
    }

    // Earth home: hero anchor at open/return · 1 AU around centered sun mid-system
    this._lastHelio = helio;
    if (suck < 0.1 && this.earth?.userData?.home && !this._moonSurfaceCam) {
      const openE = this.earth.userData.homeOpen;
      const retE = this.earth.userData.homeReturn || openE;
      if ((homeReturn || 0) > 0.2) {
        this.earth.userData.home.copy(openE || retE || this.earth.position);
        this.earth.visible = true;
      } else if (helio > 0.35) {
        this._setPlanetOrbitPosition(this.earth, this.sunGroup.userData.homeHelio || this.sunGroup.position);
      } else if (openE) {
        this.earth.userData.home.copy(openE);
      }
    }

    const cosmicHide =
      this.progress >= FILM.zoomEnd && this.progress < (FILM.reverseStart ?? 0.73);
    this.constellation.visible =
      constellationScale > 0.05 && !inOcean && !cosmicHide;
    this.constellation.scale.setScalar(0.15 + constellationScale * 0.9);
    if (this.skillLines?.material) {
      this.skillLines.visible = !cosmicHide;
      this.skillLines.material.opacity = cosmicHide
        ? 0
        : 0.12 + constellationScale * 0.4;
    }

    // Craft only in open / orbit / home windows (stationVisible already encodes that)
    const craftWin =
      (stationVisible || 0) > 0.05 && !inOcean && suck < 0.12;
    this.station.visible = craftWin;
    this.station.scale.setScalar(
      Math.min(0.72, (0.5 + (stationVisible || 0) * 0.18) * (1 - suck * 0.95))
    );
    if (this.satellite) {
      this.satellite.visible = craftWin && (stationVisible || 0) > 0.35;
      this.satellite.scale.setScalar(1);
    }
    if (this.hubbleCraft) {
      this.hubbleCraft.visible = craftWin && (stationVisible || 0) > 0.4;
      this.hubbleCraft.scale.setScalar(0.95);
    }
    if (this.jwst) {
      this.jwst.visible = craftWin && (stationVisible || 0) > 0.45;
      this.jwst.scale.setScalar(0.9);
    }

    // Asteroid belt only during ORBIT; debris only early WELL (not on BH face)
    if (this.asteroidBelt) {
      this.asteroidBelt.visible = (asteroidBelt || 0) > 0.05 && suck < 0.2;
    }
    const showDebris = ((asteroidBelt || 0) > 0.05 || (pull > 0.12 && suck < 0.35));
    this.debris.visible = showDebris;

    // Cull any asteroid/debris that drifted into the camera frustum near-plane
    this._cullNearRocks();

    const showEarth = (earthVisible || 0) > 0.02 && suck < 0.12;
    this.earth.visible = showEarth;
    // Freeze hero Earth scale during Moon film — avoid shrink/flicker when opening fades
    if (this._moonSurfaceCam) {
      this.earth.scale.setScalar(OPENING_LAYOUT.earthOpenScale ?? 1.45);
    } else {
      let earthOpenScale;
      if ((opening || 0) > 0.4 || (homeReturn || 0) > 0.35) {
        earthOpenScale = OPENING_LAYOUT.earthOpenScale ?? 1.45;
      } else if (helio > 0.35) {
        earthOpenScale = 0.22;
      } else {
        earthOpenScale = 0.55;
      }
    this.earth.scale.setScalar(Math.max(0.05, earthOpenScale * (1 - suck * 0.96)));
    }
    // Moon sphere: textured ground in FPP + half-moon body in TPP
    if (this.moonMesh) {
      if (this._moonSurfaceCam) {
        this.moonMesh.visible = true;
      } else {
      let moonOk = showEarth && (moonVisible || 0) > 0.05 && suck < 0.12;
      if (moonOk && (opening || 0) < 0.4) {
        this.earth.updateMatrixWorld(true);
        const moonWorld = new THREE.Vector3();
        this.moonMesh.getWorldPosition(moonWorld);
          const moonR =
            (this.moonMesh.userData.radius || EARTH_R * REAL_RADIUS.moon) *
            this.earth.scale.x *
            (this.moonMesh.scale?.x || 1);
        const dist = this.camera.position.distanceTo(moonWorld);
        const angular = Math.atan2(moonR, Math.max(0.001, dist));
        if (dist < 3.5 || angular > 0.22) moonOk = false;
      }
      this.moonMesh.visible = moonOk;
      }
    }
    if (this.earthMesh?.material?.emissiveIntensity != null && this._earthNightReady) {
      const base =
        (opening || 0) > 0.4 || (homeReturn || 0) > 0.35
          ? 0.04
          : helio > 0.25
            ? 0.05
            : 0.06;
      this.earthMesh.material.emissiveIntensity = base;
    }
    if (this.atmosphere) this.atmosphere.visible = false;

    if (this.scene.fog) {
      // Opening film (incl. BH): fog must stay off — Exp2 blacks out AU-scale views
      if (this.progress < FILM.systemEnd || this._moonSurfaceCam) {
        if (this._fogDensity0 == null) this._fogDensity0 = this.scene.fog.density;
        this.scene.fog.density = 0;
      } else {
        // Keep fog extremely light so the NASA sky never muddies / “swaps”
        const homeClear = this._homeInteractive ? 0.00002 : 0.00004;
        this.scene.fog.density = homeClear + pull * 0.0003;
      }
      this.scene.fog.color.set(0x000000);
      this.renderer.setClearColor(0x000000, 1);
    }
    if (this.camera.far < 600000) {
      this.camera.far = 600000;
      this.camera.updateProjectionMatrix();
    }

    // Never show fake city/grid under Earth
    if (this.surface) this.surface.visible = false;

    // Video is fullscreen cover — keep group scale stable (collapse still shrinks out)
    const flash = bangFlash || 0;
    const sunRingAmt = this._sunRingAmt || 0;
    const inBhHold =
      this.progress >= FILM.zoomEnd && this.progress < FILM.systemEnd;
    // Flash collapses BH at white handoff; bhHold already sets _bhCollapse via whiteCover
    if (!inBhHold) {
      this._bhCollapse = Math.min(1, flash * 1.35);
    }
    if (inBhHold) {
      // bhHold owns position/scale/fade — don't zero the procedural BH
    } else if (this.progress < FILM.systemEnd || sunRingAmt > 0.02) {
      this.blackHole.visible = false;
      this._bhFade = 0;
    } else {
      const showEnergy = wellVid > 0.04 || (this._bhEnergy || 0) > 0.05;
      this.blackHole.visible = showEnergy && (this._bhCollapse || 0) < 0.9;
      this._bhFade = showEnergy ? Math.max(wellVid, (this._bhEnergy || 0) * 0.85) : 0;
      if (showEnergy && this.blackHole.userData.home) {
        this.blackHole.position.copy(this.blackHole.userData.home);
        const s =
          (OPENING_LAYOUT.sunMeshRadius || EARTH_R * REAL_RADIUS.sun) *
          OPENING_LAYOUT.sunOpenScale *
          (2.2 + wellVid * 4.5);
        this.blackHole.scale.setScalar(Math.max(0.5, s * (1 - (this._bhCollapse || 0) * 0.7)));
      }
    }

    const well = this.blackHole.position;
    const collect = starCollect ?? starCollapse ?? 0;

    this._gravityTargets.forEach((obj) => {
      const home = obj.userData.home;
      if (!home) return;
      if (this._drag?.target === obj) return;
      // Keep user-dragged bodies where they left them until the well pulls
      if (obj.userData.userPlaced && suck < 0.02) {
        obj.position.copy(home);
        return;
      }
      const localSuck = Math.min(0.95, pull * pull);
      obj.position.lerpVectors(home, well, localSuck);
      // No Earth/ISS/planets sitting inside the event horizon
      const kind = obj.userData.kind;
      if (
        kind === 'earth' ||
        kind === 'station' ||
        kind === 'satellite' ||
        kind === 'hubble' ||
        kind === 'jwst'
      ) {
        if (localSuck > 0.2) obj.visible = false;
      } else if (obj.userData.projectId != null && localSuck > 0.25) {
        obj.visible = false;
      }
    });

    // Re-sync planet rails to sun after gravity snap (avoid 1-frame lag on scrub)
    // Skip during opening film — helio layout owns packed flyby positions
    if (this.planets?.length && this.sunGroup && !this._moonSurfaceCam) {
      this.planets.forEach((p) => {
        if (!p.visible) return;
        this._setPlanetOrbitPosition(p, this.sunGroup.position);
      });
      if (this.orbitPaths?.visible) {
        this.orbitPaths.position.copy(this.sunGroup.position);
      }
      if (
        this.earth?.visible &&
        (this._lastHelio || 0) > 0.35 &&
        suck < 0.1
      ) {
        this._setPlanetOrbitPosition(this.earth, this.sunGroup.position);
      }
    }

    // Stars: spiral toward the well but never paint on the event horizon
    if (this.starHome) {
      const suckAmt = Math.min(0.85, Math.max(pull, pull * pull) * 0.95);
      // Collect era also coalesces near stars toward well (not only WELL pull)
      const collectAmt = Math.min(0.98, Math.max(starCollect || 0, starCollapse || 0));
      const amount = Math.max(suckAmt, collectAmt);
      const bhVisible = this.blackHole?.visible;
      // Opening / idle: skip per-star CPU morph when nothing is pulling or culling
      if (amount < 1e-4 && !bhVisible) {
        // One-shot restore if stars were previously displaced
        if (this._starsMorphed) {
          const spos = this.stars.geometry.attributes.position;
          for (let i = 0; i < spos.count; i++) {
            spos.setXYZ(i, this.starHome[i * 3], this.starHome[i * 3 + 1], this.starHome[i * 3 + 2]);
          }
          spos.needsUpdate = true;
          this._starsMorphed = false;
        }
        if (this.sparkles) {
          this.sparkles.visible = false;
          this.sparkles.material.opacity = 0;
        }
      } else {
      this._starsMorphed = true;
      const spos = this.stars.geometry.attributes.position;
      const target = well;
      const cam = this.camera.position;
      const toCamX = cam.x - well.x;
      const toCamY = cam.y - well.y;
      const toCamZ = cam.z - well.z;
      const camLen = Math.sqrt(toCamX * toCamX + toCamY * toCamY + toCamZ * toCamZ) || 1;
      const cnx = toCamX / camLen;
      const cny = toCamY / camLen;
      const cnz = toCamZ / camLen;
      // World-space void radius from the opaque plate (already includes group scale)
      const voidR = 1.62 * Math.abs(this.blackHole.scale.x) + 0.25;

      // Any star in the view-aligned silhouette cylinder (incl. in front of the hole) → behind
      const pushBehindVoid = (x, y, z, seed) => {
        if (!bhVisible) return [x, y, z];
        const dx = x - well.x;
        const dy = y - well.y;
        const dz = z - well.z;
        const along = dx * cnx + dy * cny + dz * cnz; // + toward camera from well
        const px = dx - along * cnx;
        const py = dy - along * cny;
        const pz = dz - along * cnz;
        const radial = Math.sqrt(px * px + py * py + pz * pz);
        if (radial < voidR && along > -voidR * 0.9) {
          const back = voidR * (1.55 + seed * 0.9) + 3.5 + seed * 5;
          const ang = seed * Math.PI * 2;
          const spread = voidR * (1.15 + seed * 0.4);
          return [
            well.x - cnx * back + Math.cos(ang) * spread,
            well.y - cny * back + Math.sin(ang) * spread * 0.55,
            well.z - cnz * back + Math.sin(ang * 1.3) * spread,
          ];
        }
        return [x, y, z];
      };

      for (let i = 0; i < spos.count; i++) {
        const seed = this.starSeeds[i];
        const hx = this.starHome[i * 3];
        const hy = this.starHome[i * 3 + 1];
        const hz = this.starHome[i * 3 + 2];
        const spin = amount * (2.2 + seed * 3.5);
        const cos = Math.cos(spin);
        const sin = Math.sin(spin);
        const rx = hx * cos - hz * sin;
        const rz = hx * sin + hz * cos;
        let x = THREE.MathUtils.lerp(hx, target.x * 0.2 + rx * (1 - amount), amount);
        let y = THREE.MathUtils.lerp(hy, target.y + hy * (1 - amount) * 0.12, amount);
        let z = THREE.MathUtils.lerp(hz, target.z * 0.2 + rz * (1 - amount), amount);
        [x, y, z] = pushBehindVoid(x, y, z, seed);
        spos.setXYZ(i, x, y, z);
      }
      spos.needsUpdate = true;

      // Sparkles / dust: same silhouette cull (they were drawing on top of the void)
      const pushPointsHome = (points) => {
        if (!points?.geometry || !bhVisible) return;
        const pos = points.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          let y = pos.getY(i);
          let z = pos.getZ(i);
          const seed = (i % 97) / 97;
          const dx = x - well.x;
          const dy = y - well.y;
          const dz = z - well.z;
          const along = dx * cnx + dy * cny + dz * cnz;
          const px = dx - along * cnx;
          const py = dy - along * cny;
          const pz = dz - along * cnz;
          const radial = Math.sqrt(px * px + py * py + pz * pz);
          if (radial < voidR * 2.8 || Math.hypot(dx, dy, dz) < voidR * 4) {
            [x, y, z] = pushBehindVoid(x, y, z, seed);
            pos.setXYZ(i, x, y, z);
          }
        }
        pos.needsUpdate = true;
      };
      pushPointsHome(this.sparkles);
      // Near-shell size/opacity owned by backdrop.applyCosmosState (sharp starfield)
      if (this.sparkles) {
        this.sparkles.visible = false;
        this.sparkles.material.opacity = 0;
      }
      } // end amount/bhVisible morph
    }

    // BH + galaxy: keep real NASA space (no flat black void). Only kill wash layers.
    const revT = FILM.reverseStart ?? 0.73;
    const inBhEra =
      this.progress >= FILM.zoomEnd && this.progress < FILM.systemEnd;
    const inGalaxyEra =
      this.progress >= FILM.systemEnd && this.progress < revT;
    const inCosmic = inBhEra || inGalaxyEra;

    this.backdrop?.applyCosmosState({
      pull,
      opening: opening || 0,
      homeInteractive: this._homeInteractive,
      inOcean,
      bhEnergy: this._bhEnergy || 0,
      bhZoom: this._bhZoom || 0,
      bhMorph: this._bhMorph || wellVid || 0,
      bhCenter: this.blackHole?.position || null,
      cosmicVoid: false,
      hideSky: false,
    });

    if (inCosmic) {
      if (this.backdrop?.dust) {
        this.backdrop.dust.material.opacity = 0;
        this.backdrop.dust.visible = false;
      }
      if (this.starDust) {
        this.starDust.material.opacity = 0;
        this.starDust.visible = false;
      }
      if (this.nebulaGroup) this.nebulaGroup.visible = false;
      if (this.orbitPaths) this.orbitPaths.visible = false;
      if (this.skillLines) this.skillLines.visible = false;
      if (this.constellation) this.constellation.visible = false;
      if (this.galaxies) this.galaxies.visible = false;
      if (this.deepGalaxies) this.deepGalaxies.visible = false;
      if (this.heroGalaxy) this.heroGalaxy.visible = false;
      if (this.sparkles) this.sparkles.visible = false;
      if (this.scene.fog) {
        this.scene.fog.density = 0;
        this.scene.fog.color.set(0x000000);
      }
      this.renderer.setClearColor(0x000000, 1);
      this.scene.background = null;
      if (this.sky) {
        this.sky.visible = true;
        if (this.sky.material) {
          this.sky.material.transparent = false;
          this.sky.material.opacity = 1;
          // Same space map as HOME — slightly dimmer during BH so disk reads
          this.sky.material.color.set(
            this.sky.material.map ? (inBhEra ? 0x5a6470 : 0x6a7382) : 0x05070e
          );
          this.sky.material.needsUpdate = true;
        }
      }
      // No blinky point-star particles behind BH — NASA sky only
      if (this.starsOuter) this.starsOuter.visible = !inBhEra;
      if (this.starsMid) this.starsMid.visible = !inBhEra;
      if (this.stars) this.stars.visible = false;
      if (inBhEra) {
        if (this.starDust) this.starDust.visible = false;
        if (this.sparkles) this.sparkles.visible = false;
      }
    } else {
      this.scene.background = null;
      if (this.sky) {
        this.sky.visible = true;
        if (this.sky.material) {
          this.sky.material.transparent = false;
          this.sky.material.opacity = 1;
          this.sky.material.color.set(this.sky.material.map ? 0x7a8494 : 0x05070e);
        }
        this.sky.rotation.set(0, 0, 0);
      }
    }

    if (this._homeInteractive) {
      this.ambient.intensity = 0.52;
      this.fill.intensity = 0.85;
      this.fill.color.set(0x7a9ccc);
      this.rim.intensity = 0.5;
      if (this.hemi) this.hemi.intensity = 0.48;
      this.sunLight.intensity = 3.6;
      if (this.sunPoint) this.sunPoint.intensity = 1.8;
      if (this.sunHalo) {
        this.sunHalo.visible = true;
        this.sunHalo.material.opacity = 0.32;
      }
      if (this.sunHaloOuter) this.sunHaloOuter.material.opacity = 0.1;
      if (this.sunFlare) this.sunFlare.material.opacity = 0.22;
    } else if ((opening || 0) > 0.4 || (homeReturn || 0) > 0.35) {
      // Smooth moon→flyby light — no hard cut at moonEnd
      const tProg = this.progress;
      const moonW = this._moonSurfaceCam
        ? 1 - THREE.MathUtils.smoothstep(tProg, FILM.moonEnd - 0.012, FILM.moonEnd + 0.045)
        : 0;
      const flyGlow = this._moonSurfaceCam
        ? THREE.MathUtils.smoothstep(tProg, FILM.moonEnd - 0.01, FILM.flybyEnd)
        : 0;
      // FPP moon bright; flyby: strong sun, low fill so night side stays dark
      this.ambient.intensity = THREE.MathUtils.lerp(0.08 + flyGlow * 0.04, 0.48, moonW);
      this.fill.intensity = THREE.MathUtils.lerp(0.1 + flyGlow * 0.08, 0.42, moonW);
      this.fill.color.set(0x6a7a98);
      this.rim.intensity = THREE.MathUtils.lerp(0.04 + flyGlow * 0.04, 0.18, moonW);
      if (this.hemi) this.hemi.intensity = THREE.MathUtils.lerp(0.06 + flyGlow * 0.04, 0.36, moonW);
      if (!(this._moonSurfaceCam && this.progress >= FILM.zoomEnd)) {
        this.sunLight.intensity = THREE.MathUtils.lerp(3.1 + flyGlow * 0.35, 2.85, moonW);
        this.sunLight.color.set(0xfffaf5);
        if (this.sunPoint) this.sunPoint.intensity = THREE.MathUtils.lerp(0.85 + flyGlow * 0.25, 0.65, moonW);
      }
      if (this.sunSpaceGlow && this._moonSurfaceCam && this.progress < FILM.zoomEnd) {
        this.sunSpaceGlow.intensity = 0.14 + flyGlow * 0.1;
        this.sunSpaceGlow.color.set(0xf0f4ff);
        this.sunSpaceGlow.distance = 4500 + flyGlow * 3500;
      }
      if (this.sunHalo) {
        this.sunHalo.visible = true;
        this.sunHalo.material.color.set(0xffffff);
        this.sunHalo.material.opacity = 0.38 + flyGlow * 0.1;
      }
      if (this.sunHaloOuter) this.sunHaloOuter.material.opacity = 0;
      if (this.sunFlare) this.sunFlare.material.opacity = 0.12;
      this._syncSunAura();
      // Mild ice-ring glow only — dark Uranus/Neptune rings stay coal-like
      if (this.planets && flyGlow > 0.02) {
        this.planets.forEach((p) => {
          const data = SOLAR_PLANETS[p.userData.index];
          if (data?.ringStyle && data.ringStyle !== 'ice') return;
          const ring = p.userData.ring;
          ring?.traverse?.((obj) => {
            if (obj.isInstancedMesh && obj.material?.emissiveIntensity != null) {
              obj.material.emissiveIntensity = 0.16 + flyGlow * 0.06;
            }
          });
        });
      }
    } else {
      this.ambient.intensity = 0.36;
      this.fill.intensity = 0.6;
      this.fill.color.set(0x7a9ccc);
      this.rim.intensity = 0.32;
      if (this.hemi) this.hemi.intensity = 0.32;
      this.sunLight.intensity = 3.0;
      if (this.sunPoint) this.sunPoint.intensity = 1.4;
      if (this.sunHalo) {
        this.sunHalo.visible = true;
        this.sunHalo.material.opacity = 0.28;
      }
      if (this.sunHaloOuter) this.sunHaloOuter.material.opacity = 0.08;
      if (this.sunFlare) this.sunFlare.material.opacity = 0.16;
    }

    // Bang / sun-ring particles (shared buffer) — mute once galaxy owns the frame
    const collectFade = collect > 0.1 ? Math.max(0, 1 - collect) * 0.55 : 0;
    const bangLive = Math.max(flash, collectFade, sunRingAmt);
    const energyLive = Math.max(wellVid, (this._bhEnergy || 0) * 0.6);
    const galaxyOwns = (galaxyForm || 0) > 0.04 || this.progress >= FILM.systemEnd;
    this.bang.material.opacity = galaxyOwns
      ? 0
      : sunRingAmt > 0.02
        ? Math.min(1, sunRingAmt * 1.25)
        : Math.max(bangLive, energyLive) * 0.8;
    this.bang.material.size =
      sunRingAmt > 0.02 ? (isMobile() ? 0.7 : 1.05) : energyLive > 0.05 ? 0.32 : 0.26;
    this.bang.visible = !galaxyOwns && this.bang.material.opacity > 0.02;
    const pos = this.bang.geometry.attributes.position;
    const ox = well.x;
    const oy = well.y;
    const oz = well.z;

    if (sunRingAmt > 0.02 && this._sunRingCenter && this._sunRingBasis) {
      // Thin horizontal particle ring + dense white close layer + upper half arc
      const c = this._sunRingCenter;
      const { right, up, radial } = this._sunRingBasis;
      const R0 = this._sunRingRadius || 8;
      const RInner = this._sunRingInner || R0 * 0.96;
      const tip = this._sunRingTip ?? 0.18;
      const ct = Math.cos(tip);
      const st = Math.sin(tip);
      const tNow = performance.now() * 0.001;
      const spinRate = 0.35 + (this._sunRingSpin || 0.45) * 2.0;
      const spin = tNow * spinRate;
      const flowT = tNow * (0.15 + (this._sunRingSpin || 0.45) * 0.85);
      const cols = this.bang.geometry.attributes.color;
      const n = pos.count;
      for (let i = 0; i < n; i++) {
        const base = this.bangArmR?.[i] ?? 0.8;
        const twist = this.bangTwist?.[i] ?? 1;
        const u = (i + 0.5) / n;
        const slot = i % 10;
        // 0–3 close white shell · 4–7 thin horizontal ring · 8–9 upper half arc
        if (slot < 4) {
          // Close layer on photosphere — same white as sun surface
          const ang = u * Math.PI * 2 + spin * twist * 0.2 + (i % 5) * 0.01;
          const elev = ((i % 17) / 17 - 0.5) * Math.PI * 0.85;
          const r = RInner * (0.98 + base * 0.06);
          const clx = Math.cos(ang) * Math.cos(elev) * r;
          const cly = Math.sin(elev) * r;
          const clz = Math.sin(ang) * Math.cos(elev) * r * 0.55;
          const ty = ct * cly - st * clz;
          const tz = st * cly + ct * clz;
          pos.setXYZ(
            i,
            c.x + right.x * clx + up.x * ty + radial.x * tz,
            c.y + right.y * clx + up.y * ty + radial.y * tz,
            c.z + right.z * clx + up.z * ty + radial.z * tz
          );
          if (cols) {
            const b = 1.05 + (i % 4) * 0.04;
            cols.setXYZ(i, 1.05 * b, 1.02 * b, 1.0 * b);
          }
        } else if (slot < 8) {
          // Thin horizontal ring (low thickness)
          const band = (i % 15) / 15;
          const rNorm = 0.05 + Math.pow(base, 0.55) * 0.95;
          const r = THREE.MathUtils.lerp(RInner * 1.02, R0 * (1.2 + band * 0.45), rNorm);
          const ang = u * Math.PI * 2 + spin * twist * 0.25 + (i % 7) * 0.008;
          let lx = Math.cos(ang) * r;
          let lz = Math.sin(ang) * r * 0.55;
          let ly = ((i % 9) - 4) * 0.004 * r;
          const ty = ct * ly - st * lz;
          const tz = st * ly + ct * lz;
          pos.setXYZ(
            i,
            c.x + right.x * lx + up.x * ty + radial.x * tz,
            c.y + right.y * lx + up.y * ty + radial.y * tz,
            c.z + right.z * lx + up.z * ty + radial.z * tz
          );
          if (cols) {
            const b = 0.95 + (i % 5) * 0.04;
            cols.setXYZ(i, 1.02 * b, 0.98 * b, 0.95 * b);
          }
        } else {
          // Upper half-ellipse — white, continuous left→crest→right
          const phase = (u * 3.1 + flowT * 0.28 * twist) % 1;
          const theta = phase * Math.PI;
          const band = (i % 11) / 11;
          const rNorm = 0.12 + Math.pow(base, 0.5) * 0.88;
          const rx = THREE.MathUtils.lerp(RInner * 1.02, R0 * (1.22 + band * 0.35), rNorm);
          const ry = rx * (0.9 + band * 0.1);
          const oxL = Math.cos(theta) * rx;
          const oyL = Math.sin(theta) * ry;
          const ozL = -R0 * 0.03 + ((i % 7) - 3) * 0.012 * R0;
          const j = ((i % 5) - 2) * 0.012 * R0;
          pos.setXYZ(
            i,
            c.x + right.x * (oxL + j) + up.x * oyL + radial.x * ozL,
            c.y + right.y * (oxL + j) + up.y * oyL + radial.y * ozL,
            c.z + right.z * (oxL + j) + up.z * oyL + radial.z * ozL
          );
          if (cols) {
            const b = 1.05 + (i % 3) * 0.05;
            cols.setXYZ(i, 1.05 * b, 1.0 * b, 0.98 * b);
          }
        }
      }
      if (cols) cols.needsUpdate = true;
    } else {
      // Tornado around energy core — scroll intensifies after white splash
      const bhR = Math.max(1.2, Math.abs(this.blackHole?.scale?.x || 1));
      const diskOuter = bhR * (energyLive > 0.05 ? 9.5 : 11.2);
      const drive = Math.max(flash, energyLive, collect * 0.5);
      const spin = drive * Math.PI * 5.5 + this.progress * Math.PI * 8;
      const lift = drive * diskOuter * 0.85;
      const expand = collect > 0.1
        ? Math.max(0.2, (1 - collect) * (1.1 + drive))
        : 0.85 + drive * 1.5;
      const cols = this.bang.geometry.attributes.color;
      const tip = 0.35;
      const ct = Math.cos(tip);
      const st = Math.sin(tip);
      for (let i = 0; i < pos.count; i++) {
        const base = this.bangArmR?.[i] ?? 0.8;
        const twist = this.bangTwist?.[i] ?? 1;
        const ang = (i / pos.count) * Math.PI * 2 + spin * twist;
        const r = diskOuter * base * expand;
        let lx = Math.cos(ang) * r;
        let lz = Math.sin(ang) * r;
        let ly = this.bangDirs[i * 3 + 1] * lift * (0.4 + base) + Math.sin(ang * 2 + spin) * lift * 0.22;
        const ty = ct * ly - st * lz;
        const tz = st * ly + ct * lz;
        pos.setXYZ(i, ox + lx, oy + ty, oz + tz);
        if (cols) {
          // White-blue / pink / orange energy mix
          const pal =
            i % 4 === 0
              ? [0.75, 0.9, 1.1]
              : i % 4 === 1
                ? [1.0, 0.6, 0.85]
                : i % 4 === 2
                  ? [1.0, 0.55, 0.25]
                  : [0.95, 0.98, 1.05];
          const b = 0.8 + (i % 5) * 0.05;
          cols.setXYZ(i, pal[0] * b, pal[1] * b, pal[2] * b);
        }
      }
      if (cols) cols.needsUpdate = true;
    }
    pos.needsUpdate = true;

    if (this.bangFlashSprite) {
      // Flash only before handoff — never during galaxy era
      const showFlash = flash > 0.04 && this.progress < FILM.systemEnd;
      this.bangFlashSprite.visible = showFlash;
      if (showFlash) {
        this.bangFlashSprite.position.copy(this.camera.position).add(
          this._camDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).multiplyScalar(12)
        );
        this.bangFlashSprite.material.color.set(0xfff4e8);
        this.bangFlashSprite.material.opacity = Math.min(0.4, flash * 0.55);
        const fs = 28 + flash * 55;
        this.bangFlashSprite.scale.set(fs, fs, 1);
      } else {
        this.bangFlashSprite.material.opacity = 0;
      }
    }

    // White clears → Milky Way grows with scroll (small → plate), then dive to solar
    if (this.formingGalaxy) {
      const rev = FILM.reverseStart ?? 0.73;
      const inGalaxyEra = this.progress >= FILM.systemEnd && this.progress < rev;
      // Follow segment form — do NOT force 0.85 (that skipped the grow beat)
      const formAmt = galaxyForm || 0;
      const scrollSpin = Math.min(1.6, Math.abs(this._scrollVel || 0) * 22);
      this._galaxyScrollSpin = scrollSpin;
      // Keep galaxy anchored on BH/sun home so camera path never loses it
      const galOrigin =
        this.blackHole?.userData?.home ||
        this.blackHole?.position ||
        this.sunGroup?.position ||
        well;
      updateFormingGalaxy(this.formingGalaxy, {
        form: formAmt,
        dive: galaxyDive || 0,
        bangFlash: inGalaxyEra ? 0 : flash * (1 - Math.min(1, formAmt * 2)),
        origin: galOrigin,
        scrollSpin,
      });
    }

    let bloom =
      (isMobile() ? 1.05 : 1.45) + flash * 0.55 + pull * 0.2 + (sunScale || 0) * 0.25;
    let exposure = 1.35 + flash * 0.35 + (sunScale || 0) * 0.2;
    let threshold = 0.48;
    if (this._homeInteractive) {
      bloom = isMobile() ? 1.45 : 1.85;
      exposure = 1.6;
      threshold = 0.32;
      this.bloomPass.radius = 0.75;
    } else if (this.progress >= FILM.systemEnd && this.progress < (FILM.reverseStart ?? 0.73)) {
      // Galaxy on real space — no extra-dark exposure crush
      bloom = isMobile() ? 0.15 : 0.22;
      exposure = 1.15;
      threshold = 0.55;
      this.bloomPass.radius = 0.25;
      this.bloomPass.enabled = true;
    } else if (
      this.progress >= FILM.zoomEnd &&
      this.progress < FILM.systemEnd &&
      flash < 0.35
    ) {
      // Procedural BH: mild bloom so disk texture stays readable
      bloom = isMobile() ? 0.14 : 0.2;
      exposure = 0.95;
      threshold = 0.58;
      this.bloomPass.radius = 0.28;
    } else if (sunRingAmt > 0.05) {
      bloom = isMobile() ? 0.35 : 0.5;
      exposure = 1.25;
      threshold = 0.52;
      this.bloomPass.radius = 0.4;
    } else if ((pull > 0.01 || wellVid > 0.04 || (this._bhMorph || 0) > 0.05) && flash < 0.15) {
      // Mild bloom — dimmer so cosmic rings stay cloudy, not neon
      bloom = isMobile() ? 0.42 : 0.62;
      exposure = 1.18;
      threshold = 0.42;
      this.bloomPass.radius = 0.45;
      if (this.sunAura && (this._bhMorph || 0) > 0.4) this.sunAura.visible = false;
      if (this.sunSpaceGlow) this.sunSpaceGlow.intensity = 0;
    } else if ((opening || 0) > 0.5 && flash < 0.08 && pull < 0.1) {
      // HOME + opening zoom: bloom OFF so stars stay sharp points (no soft halos)
      bloom = 0;
      exposure = 1.28;
      threshold = 1;
      this.bloomPass.radius = 0.1;
    } else {
      this.bloomPass.radius = 0.55;
    }
    if (this.progress < FILM.systemEnd || this.progress >= (FILM.reverseStart ?? 0.73)) {
      this.bloomPass.enabled = true;
    }
    this.bloomPass.strength = bloom;
    this.bloomPass.threshold = threshold;
    this.renderer.toneMappingExposure = exposure;

    // Delhi lock only outside free-spin Home Base play
    if ((earthDive || 0) > 0.05 && showEarth && !this._homeInteractive) {
      const camDir = this.camera.position.clone().normalize();
      const delhiDir = this.delhiLocal.clone().normalize();
      const targetQuat = new THREE.Quaternion().setFromUnitVectors(delhiDir, camDir);
      this.earth.quaternion.slerp(targetQuat, 0.05 + earthDive * 0.1);
    }

    if (this.sunLight && this.sunGroup.visible) {
      this.sunLight.position.copy(this.sunGroup.position);
      // During opening, target stays on Earth (set in applyOpeningCamera)
      if (!this._moonSurfaceCam && this.sunLight.target) {
        this.sunLight.target.position.set(0, 0, 0);
        this.sunLight.target.updateMatrixWorld();
      }
    }
  }

  onPointerMove(e) {
    this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  }


  pick(clientX, clientY) {
    const x = (clientX / window.innerWidth) * 2 - 1;
    const y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera({ x, y }, this.camera);

    const meshes = this.planets.map((p) => p.userData.mesh);
    const planetHits = this.raycaster.intersectObjects(meshes, false);
    if (planetHits.length) {
      const mesh = planetHits[0].object;
      const planet = mesh.parent;
      return { type: 'planet', id: planet.userData.projectId, index: planet.userData.index };
    }

    if (this.progress >= 0.8 && this.progress <= 0.9) {
      const skillHits = this.raycaster.intersectObjects(this.skillNodes, false);
      if (skillHits.length) {
        const node = skillHits[0].object;
        return {
          type: 'skill',
          id: node.userData.skillId,
          label: node.userData.label,
          index: node.userData.index,
        };
      }
    }
    return null;
  }

  highlightSkill(index) {
    this.skillNodes.forEach((node, i) => {
      const active = index === i;
      const base = node.userData.baseScale || 0.42;
      node.material.opacity = active ? 1 : 0.75;
      node.material.color.set(active ? 0xffe6a8 : 0xc8fff4);
      node.scale.setScalar(active ? base * 1.85 : base);
    });
    this.skillLines.material.opacity = index == null ? 0.22 : 0.55;
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile() ? 1.25 : 2));
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  update() {
    const dt = this.clock.getDelta();
    const t = this.clock.elapsedTime;
    const rates = this.spinRates;

    // Opening / reverse: one layout+cam apply per RAF (scroll only updates progress)
    const rev = FILM.reverseStart ?? 0.73;
    if (this.progress >= rev && this._openingMirrorT != null) {
      this.applyOpeningCamera(this._openingMirrorT);
      this._syncSunAura();
    } else if (this.progress < FILM.systemEnd) {
      this.applyOpeningCamera(this.progress);
      this._syncSunAura();
    }

    // Opening cam owns Earth yaw (land toward Moon); elsewhere spin normally
    if (!this._moonSurfaceCam && (this.progress < 0.85 || this.progress > 0.9 || this._homeInteractive)) {
      this.earthMesh.rotation.y += dt * rates.earth;
      this.clouds.rotation.y += dt * (rates.earth * 1.35);
    }

    // Moon orbits Earth; spins on its axis (pause orbit + spin during opening)
    if (this.moonMesh && this.moonOrbitRadius && this._drag?.kind !== 'moon' && !this._moonSurfaceCam) {
      const moonOrbitRate = 0.22;
      this.moonOrbitAngle = (this.moonOrbitAngle || 0) + dt * moonOrbitRate;
      const R = this.moonOrbitRadius;
      const tilt = this.moonOrbitTilt || 0.35;
      this.moonMesh.position.set(
        Math.cos(this.moonOrbitAngle) * R,
        tilt + Math.sin(this.moonOrbitAngle * 0.7) * 0.25,
        Math.sin(this.moonOrbitAngle) * R
      );
      this.moonMesh.rotation.y += dt * rates.moon;
    }

    // One camera-locked sky — infinite surround around the solar system
    this.backdrop?.update(dt, t, {
      pointer: this.pointer,
      homeInteractive: this._homeInteractive,
      pull: this._lastPull || 0,
      mobile: isMobile(),
      camera: this.camera,
    });

    updateBlackHole(
      this.blackHole,
      dt,
      Math.max(
        this._lastPull || 0,
        this._lastWellVideo || 0,
        this._bhMorph || 0,
        this.progress >= FILM.zoomEnd && this.progress < FILM.systemEnd ? 1 : 0
      ),
      this._bhCollapse || 0,
      this.camera,
      this._bhFade ?? this._lastWellVideo ?? 0,
      this._bhEnergy ?? 0,
      this._bhZoom ?? 0,
      0
    );
    if (this.ocean && this._lastOcean) {
      updateOcean(this.ocean, this._lastOcean, dt);
    }

    this.sunMesh.rotation.y += dt * rates.sun;
    if (this.station.visible && !this._moonSurfaceCam) {
      // Only spin station on Y when NOT in opening (opening owns orbit+lookAt)
      this.station.rotation.y += dt * rates.station * 0.5;
      if (!this.station.userData.userPlaced && this._drag?.target !== this.station) {
        this.station.position.y =
          (this.station.userData.home?.y || 1.1) + Math.sin(t * 0.9) * 0.05;
      }
    }
    if (this.satellite?.visible) {
      this.satellite.rotation.y += dt * rates.satellite;
      if (!this.satellite.userData.userPlaced && this._drag?.target !== this.satellite) {
        const home = this.satellite.userData.home;
        if (home) {
          this.satellite.position.y = home.y + Math.sin(t * 1.1 + 1.2) * 0.06;
        }
      }
    }
    if (this.hubbleCraft?.visible) {
      this.hubbleCraft.rotation.y += dt * 0.12;
      if (!this.hubbleCraft.userData.userPlaced && this._drag?.target !== this.hubbleCraft) {
        const home = this.hubbleCraft.userData.home;
        if (home) {
          this.hubbleCraft.position.y = home.y + Math.sin(t * 0.95 + 0.4) * 0.05;
        }
      }
    }
    if (this.jwst?.visible) {
      this.jwst.rotation.y += dt * 0.1;
      if (!this.jwst.userData.userPlaced && this._drag?.target !== this.jwst) {
        const home = this.jwst.userData.home;
        if (home) {
          this.jwst.position.y = home.y + Math.sin(t * 0.85 + 2.1) * 0.05;
        }
      }
    }

    if (this.debris?.visible) {
      this.debris.children.forEach((rock) => {
        rock.rotation.x += rock.userData.spin.x * dt;
        rock.rotation.y += rock.userData.spin.y * dt;
      });
    }
    if (this.asteroidBelt?.visible) {
      this.asteroidBelt.rotation.y += dt * 0.04;
      this.asteroidBelt.children.forEach((rock) => {
        if (rock.userData.spin) {
          rock.rotation.x += rock.userData.spin.x * dt;
          rock.rotation.y += rock.userData.spin.y * dt;
        }
      });
    }

    // Opening helio owns planet spin + orbit — skip duplicate work
    if (!this._moonSurfaceCam) {
      this.planets.forEach((p, i) => {
        if (p.userData.mesh) p.userData.mesh.rotation.y += dt * (p.userData.spin || 0.2 + i * 0.04);
        if (p.visible && (!this._lastPull || this._lastPull < 0.18) && this.sunGroup?.visible) {
          const rate =
            p.userData.au != null
              ? keplerOrbitRate(p.userData.au) * 0.35
              : p.userData.orbitSpeed || 0.12;
          p.userData.orbitAngle += dt * rate;
          this._setPlanetOrbitPosition(p, this.sunGroup.position);
        }
        (p.userData.moons || []).forEach((moon) => {
          moon.userData.angle += dt * (moon.userData.orbitSpeed || 0.8);
          const r = moon.userData.orbitR || 0.9;
          moon.position.set(
            Math.cos(moon.userData.angle) * r,
            Math.sin(moon.userData.angle * 0.7) * r * 0.2,
            Math.sin(moon.userData.angle) * r
          );
          moon.rotation.y += dt * 0.5;
        });
        if (p.userData.label) {
          p.userData.label.quaternion.copy(this.camera.quaternion);
        }
      });
    } else {
      // Labels only — layout already spun bodies
      this.planets.forEach((p) => {
        if (p.userData.label) p.userData.label.quaternion.copy(this.camera.quaternion);
      });
    }

    // Earth revolves on 1 AU only in helio mid-system (not during Earth hero frames)
    if (
      this.earth?.visible &&
      (this._lastHelio || 0) > 0.35 &&
      (!this._lastPull || this._lastPull < 0.18) &&
      this.sunGroup?.visible
    ) {
      this.earth.userData.orbitAngle += dt * (this.earth.userData.orbitSpeed || 0.22);
      this._setPlanetOrbitPosition(this.earth, this.sunGroup.position);
    }
    if (this.orbitPaths?.visible && this.sunGroup) {
      this.orbitPaths.position.copy(this.sunGroup.position);
    }

    if (this.constellation?.visible) this.constellation.rotation.y += dt * 0.12;
    this.camera.lookAt(this.lookTarget);
    this.composer.render();
  }

  dispose() {
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
