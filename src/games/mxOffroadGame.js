import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const TRAIL_HALF_W = 6.8;
const TERRAIN_HALF_W = 36;
const SEG_LEN = 12;
const X_COLS = 16;

const BIOMES = [
  {
    name: 'Pine Ridge',
    skyTop: '#0f2038',
    skyMid: '#3b648f',
    skyHoriz: '#f4a261',
    fog: 0x4b6278,
    dirt: '#63442a',
    rut: '#3e2918',
    grass: '#2d5a27',
    rock: '#525866',
    sunColor: 0xffd180,
  },
  {
    name: 'Red Canyon',
    skyTop: '#1e1020',
    skyMid: '#78344b',
    skyHoriz: '#f07154',
    fog: 0x6b3a34,
    dirt: '#7c4028',
    rut: '#4f2414',
    grass: '#5e4b2c',
    rock: '#784236',
    sunColor: 0xff925c,
  },
  {
    name: 'Alpine Dusk',
    skyTop: '#0c1229',
    skyMid: '#2e3166',
    skyHoriz: '#d482ff',
    fog: 0x353359,
    dirt: '#4f403a',
    rut: '#2e2420',
    grass: '#264a56',
    rock: '#434663',
    sunColor: 0xf472b6,
  },
];

function createDirtTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#9a785a';
  g.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 1 + Math.random() * 2.4;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(35,20,10,0.24)' : 'rgba(235,210,180,0.16)';
    g.fillRect(x, y, s, s);
  }
  // Dual tire ruts
  g.fillStyle = 'rgba(38,22,12,0.22)';
  g.fillRect(86, 0, 16, 256);
  g.fillRect(154, 0, 16, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDirtBumpTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 90 + Math.floor(Math.random() * 90);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#5a5650';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    const shade = 55 + Math.floor(Math.random() * 55);
    g.fillStyle = `rgba(${shade},${shade - 3},${shade - 6},0.55)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRampTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#a46127';
  g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.07)';
    g.fillRect(0, y, 128, 3);
  }
  // High-visibility yellow/orange launch chevrons pointing forward (-Z = top of texture)
  g.strokeStyle = '#facc15';
  g.lineWidth = 10;
  g.lineCap = 'round';
  for (const cy of [62, 134, 206]) {
    g.beginPath();
    g.moveTo(28, cy + 22);
    g.lineTo(64, cy - 12);
    g.lineTo(100, cy + 22);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyTexture(biome) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, biome.skyTop);
  grad.addColorStop(0.38, biome.skyMid);
  grad.addColorStop(0.62, biome.skyHoriz);
  grad.addColorStop(1.0, biome.skyMid);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);

  // Soft horizon cloud wisps
  g.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 14; i++) {
    const cx = Math.random() * 128;
    const cy = 105 + Math.random() * 40;
    g.beginPath();
    g.ellipse(cx, cy, 18 + Math.random() * 20, 3 + Math.random() * 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MxOffroadGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.running = false;
    this.waitingForInput = false;
    this.destroyed = false;
    this.mode = 'career';
    this.stage = 1;

    this.distance = 0;
    this.targetDistance = 900;
    this.score = 0;
    this.coins = 0;
    this.flips = 0;
    this.lives = 3;
    this.nitro = 100;
    this.boosting = false;
    this.invulnTimer = 0;

    this.bikeX = 0;
    this.bikeY = 0;
    this.bikeZ = 0;
    this.speed = 0;
    this.vx = 0;
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.airPitchAccum = 0;
    this.grounded = true;
    this.wheelSpin = 0;
    this.launchedRamp = null;
    this.crashTimer = 0;
    this.crashReason = '';
    this.crashRollDir = 1;
    this.cameraShake = 0;
    this.riderCrash = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0 };

    this.keys = { up: false, down: false, left: false, right: false, boost: false, flip: false };

    this.segments = [];
    this.ramps = [];
    this.obstacles = [];
    this.pickups = [];
    this.scenery = [];
    this.particles = [];
    this.rivals = [];
    this.finishGate = null;

    this.lastTime = performance.now();
    this.rafId = null;

    this.initSharedAssets();
    this.init3D();
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  initSharedAssets() {
    this.dirtTex = createDirtTexture();
    this.dirtBump = createDirtBumpTexture();
    this.stoneTex = createStoneTexture();
    this.rampTex = createRampTexture();

    this.sharedMats = {
      terrain: new THREE.MeshStandardMaterial({
        map: this.dirtTex,
        bumpMap: this.dirtBump,
        bumpScale: 0.35,
        vertexColors: true,
        roughness: 0.94,
        metalness: 0.02,
      }),
      rampDeck: new THREE.MeshStandardMaterial({ map: this.rampTex, roughness: 0.72 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x5c3416, roughness: 0.9 }),
      rock: new THREE.MeshStandardMaterial({ map: this.stoneTex, color: 0x736d65, roughness: 0.95, flatShading: true }),
      rockDark: new THREE.MeshStandardMaterial({ map: this.stoneTex, color: 0x524e48, roughness: 0.96, flatShading: true }),
      coin: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.88,
        roughness: 0.16,
      }),
      nitro: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.8,
        metalness: 0.65,
        roughness: 0.2,
      }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x3e2514, roughness: 0.95 }),
      leaf1: new THREE.MeshStandardMaterial({ color: 0x183a2c, roughness: 0.88, flatShading: true }),
      leaf2: new THREE.MeshStandardMaterial({ color: 0x24523c, roughness: 0.86, flatShading: true }),
      leaf3: new THREE.MeshStandardMaterial({ color: 0x2f5e36, roughness: 0.88, flatShading: true }),
      bush: new THREE.MeshStandardMaterial({ color: 0x2a4d29, roughness: 0.92, flatShading: true }),
      dust: new THREE.MeshBasicMaterial({ color: 0x8d6e4c, transparent: true, opacity: 0.55 }),
      crashDust: new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8 }),
    };

    this.sharedGeos = {
      trunk: new THREE.CylinderGeometry(0.2, 0.38, 3.0, 8),
      cone1: new THREE.ConeGeometry(2.3, 2.8, 8),
      cone2: new THREE.ConeGeometry(1.8, 2.5, 8),
      cone3: new THREE.ConeGeometry(1.3, 2.1, 8),
      cone4: new THREE.ConeGeometry(0.76, 1.6, 8),
      bush: new THREE.DodecahedronGeometry(0.75, 1),
      post: new THREE.CylinderGeometry(0.09, 0.11, 1.25, 7),
      rock: new THREE.DodecahedronGeometry(1, 1),
      coin: new THREE.TorusGeometry(0.36, 0.09, 10, 20),
      nitro: new THREE.OctahedronGeometry(0.5, 0),
      dust: new THREE.DodecahedronGeometry(0.2, 0),
      rampDeck: new THREE.BoxGeometry(3.8, 0.26, 5.6),
      rampLeg: new THREE.BoxGeometry(0.28, 1.55, 0.34),
      rampSide: new THREE.BoxGeometry(0.16, 0.34, 5.6),
    };
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(BIOMES[0].fog, 0.0062);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 420);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Sky Dome
    this.skyMat = new THREE.MeshBasicMaterial({
      map: createSkyTexture(BIOMES[0]),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(340, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    // Distant Layered Mountain Ridges
    this.horizonGroup = new THREE.Group();
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const dist = 235 + (i % 3) * 24;
      const h = 44 + (i % 4) * 20;
      const w = 52 + (i % 3) * 18;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), peakMat);
      peak.position.set(Math.cos(ang) * dist, h * 0.25 - 12, Math.sin(ang) * dist);
      peak.rotation.y = i * 0.7;
      this.horizonGroup.add(peak);
    }
    this.scene.add(this.horizonGroup);

    const hemi = new THREE.HemisphereLight(0xffe6cc, 0x263238, 0.95);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffcf87, 2.2);
    this.sunLight.position.set(35, 60, 25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 150;
    const sc = 34;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Soft Glowing Sun + Halo
    this.sunGroup = new THREE.Group();
    this.sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff3d1, fog: false })
    );
    this.sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(17, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.24, fog: false })
    );
    this.sunGroup.add(this.sunCore, this.sunHalo);
    this.scene.add(this.sunGroup);

    this.buildBike();
  }

  buildBike() {
    const p = this.createBikeMesh(0xef4444, 0x0369a1, 0xea580c);
    this.bikeGroup = p.group;
    this.frontWheel = p.frontWheel;
    this.rearWheel = p.rearWheel;
    this.flameMesh = p.flameMesh;
    this.riderGroup = p.riderGroup;
    this.scene.add(this.bikeGroup);
  }

  createBikeMesh(bikeColor = 0xef4444, jerseyColor = 0x0369a1, helmetColor = 0xea580c) {
    const group = new THREE.Group();

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 });
    const spokeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
    const frameMat = new THREE.MeshStandardMaterial({ color: bikeColor, metalness: 0.35, roughness: 0.3 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

    const makeWheel = (zPos) => {
      const wg = new THREE.Group();
      wg.position.set(0, 0.44, zPos);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.125, 12, 24), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 18), rimMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), metalMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      for (let s = 0; s < 6; s++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 6), spokeMat);
        sp.rotation.x = (s / 6) * Math.PI;
        wg.add(sp);
      }
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), metalMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = 0.09;
      wg.add(disc);
      return wg;
    };

    const frontWheel = makeWheel(-0.92);
    const rearWheel = makeWheel(0.86);
    group.add(frontWheel, rearWheel);

    const swing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.78), metalMat);
    swing.position.set(0, 0.48, 0.48);
    swing.rotation.x = -0.15;
    group.add(swing);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.44), metalMat);
    engine.position.set(0, 0.56, 0.08);
    engine.castShadow = true;
    group.add(engine);

    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.56, 10), metalMat);
    muffler.rotation.x = Math.PI / 2 - 0.18;
    muffler.position.set(0.19, 0.72, 0.74);
    group.add(muffler);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.56), frameMat);
    tank.position.set(0, 0.94, -0.26);
    tank.rotation.x = 0.22;
    tank.castShadow = true;
    group.add(tank);

    const shroudL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.42), frameMat);
    shroudL.position.set(-0.21, 0.86, -0.34);
    shroudL.rotation.y = 0.14;
    const shroudR = shroudL.clone();
    shroudR.position.x = 0.21;
    shroudR.rotation.y = -0.14;
    group.add(shroudL, shroudR);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.68), seatMat);
    seat.position.set(0, 0.98, 0.22);
    seat.rotation.x = -0.06;
    group.add(seat);

    const tailFender = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.55), frameMat);
    tailFender.position.set(0, 0.96, 0.82);
    tailFender.rotation.x = -0.22;
    group.add(tailFender);

    for (const sx of [-0.14, 0.14]) {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.54, 10), goldMat);
      upper.position.set(sx, 1.0, -0.68);
      upper.rotation.x = 0.34;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.52, 10), metalMat);
      lower.position.set(sx, 0.66, -0.82);
      lower.rotation.x = 0.34;
      group.add(upper, lower);
    }

    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.52), frameMat);
    frontFender.position.set(0, 0.96, -0.88);
    frontFender.rotation.x = 0.12;
    group.add(frontFender);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.84, 8), metalMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.24, -0.58);
    group.add(bar);

    for (const gx of [-0.38, 0.38]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.16, 8), seatMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(gx, 1.24, -0.58);
      group.add(grip);
    }

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.07), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    plate.position.set(0, 1.12, -0.72);
    plate.rotation.x = -0.28;
    group.add(plate);

    const flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.62, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    flameMesh.rotation.x = Math.PI / 2;
    flameMesh.position.set(0.19, 0.68, 1.25);
    flameMesh.visible = false;
    group.add(flameMesh);

    const riderGroup = new THREE.Group();
    const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.68 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.2 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 8, 14), jerseyMat);
    torso.scale.set(1.18, 1.0, 0.72);
    torso.position.set(0, 1.38, 0.08);
    torso.rotation.x = 0.52;
    torso.castShadow = true;
    riderGroup.add(torso);

    const spinePad = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.26, 6, 12), armorMat);
    spinePad.scale.set(1.05, 1.0, 0.45);
    spinePad.position.set(0, 1.42, 0.17);
    spinePad.rotation.x = 0.52;
    riderGroup.add(spinePad);

    const raceStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.03), stripeMat);
    raceStripe.position.set(0, 1.42, 0.22);
    raceStripe.rotation.x = 0.52;
    riderGroup.add(raceStripe);

    for (const sx of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), armorMat);
      shoulder.position.set(sx * 0.23, 1.54, -0.05);
      riderGroup.add(shoulder);

      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.44, 6, 10), jerseyMat);
      arm.position.set(sx * 0.29, 1.38, -0.3);
      arm.rotation.x = 1.12;
      arm.rotation.z = -sx * 0.2;
      arm.castShadow = true;
      riderGroup.add(arm);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 6, 10), pantsMat);
      thigh.position.set(sx * 0.19, 1.04, 0.08);
      thigh.rotation.x = -0.58;
      riderGroup.add(thigh);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.26, 6, 10), bootMat);
      shin.position.set(sx * 0.2, 0.72, 0.12);
      shin.rotation.x = 0.18;
      riderGroup.add(shin);
    }

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 18, 18),
      new THREE.MeshStandardMaterial({ color: helmetColor, metalness: 0.4, roughness: 0.22 })
    );
    helmet.scale.set(0.95, 1.02, 1.08);
    helmet.position.set(0, 1.76, -0.17);
    helmet.castShadow = true;
    riderGroup.add(helmet);

    const chinBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), armorMat);
    chinBar.position.set(0, 1.67, -0.32);
    riderGroup.add(chinBar);

    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.035, 0.22), armorMat);
    peak.position.set(0, 1.9, -0.34);
    peak.rotation.x = 0.18;
    riderGroup.add(peak);

    const goggles = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.085, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.92, roughness: 0.08 })
    );
    goggles.position.set(0, 1.77, -0.33);
    riderGroup.add(goggles);

    group.add(riderGroup);
    return { group, frontWheel, rearWheel, flameMesh, riderGroup };
  }

  getTrailCenterX(z) {
    return Math.sin(z * 0.017) * 9.5 + Math.sin(z * 0.007) * 5.8;
  }

  getGroundY(x, z) {
    const slope = z * 0.115;
    const undulation = Math.sin(z * 0.042) * 1.45 + Math.cos(z * 0.085) * 0.5;
    const cx = this.getTrailCenterX(z);
    const dx = Math.abs(x - cx);
    let bank = 0;
    if (dx > TRAIL_HALF_W) {
      const t = Math.min(1, (dx - TRAIL_HALF_W) / 14);
      const smooth = t * t * (3 - 2 * t);
      bank = smooth * 6.5 + Math.max(0, dx - (TRAIL_HALF_W + 14)) * 0.45;
      bank += Math.sin(z * 0.14 + x * 0.22) * 0.65 * smooth;
    }
    return slope + undulation + bank;
  }

  clearWorld() {
    for (const m of this.segments) {
      this.scene.remove(m);
      m.geometry?.dispose();
    }
    for (const r of this.ramps) this.scene.remove(r.mesh);
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    for (const s of this.scenery) this.scene.remove(s);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    for (const rv of this.rivals) this.scene.remove(rv.mesh.group);
    if (this.finishGate) { this.scene.remove(this.finishGate); this.finishGate = null; }
    this.segments = [];
    this.ramps = [];
    this.obstacles = [];
    this.pickups = [];
    this.scenery = [];
    this.particles = [];
    this.rivals = [];
  }

  spawnRivals() {
    const configs = [
      { name: 'Rex', bike: 0x22c55e, jersey: 0x111827, helmet: 0x84cc16, lane: -4.2, zOff: -1.4, baseSpd: 29.5 },
      { name: 'Blaze', bike: 0xeab308, jersey: 0xb91c1c, helmet: 0xfacc15, lane: -1.9, zOff: -0.4, baseSpd: 31.0 },
      { name: 'Nova', bike: 0xa855f7, jersey: 0xf8fafc, helmet: 0x38bdf8, lane: 2.1, zOff: -0.6, baseSpd: 32.2 },
      { name: 'Viper', bike: 0x06b6d4, jersey: 0xea580c, helmet: 0xf1f5f9, lane: 4.3, zOff: -1.6, baseSpd: 30.4 },
    ];
    for (const cfg of configs) {
      const mesh = this.createBikeMesh(cfg.bike, cfg.jersey, cfg.helmet);
      const rz = cfg.zOff;
      const rx = this.getTrailCenterX(rz) + cfg.lane;
      const ry = this.getGroundY(rx, rz);
      mesh.group.position.set(rx, ry, rz);
      mesh.group.rotation.set(-0.06, 0, 0);
      this.scene.add(mesh.group);
      this.rivals.push({
        ...cfg,
        mesh,
        x: rx,
        y: ry,
        z: rz,
        vy: 0,
        speed: 0,
        targetLane: cfg.lane,
        roll: 0,
        pitch: -0.06,
        wheelSpin: 0,
        grounded: true,
        launchedRamp: null,
        pacePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  startMatch(mode = 'career', stage = 1) {
    this.mode = mode;
    this.stage = stage;
    this.running = true;
    this.waitingForInput = true;
    this.keys = { up: false, down: false, left: false, right: false, boost: false, flip: false };

    this.distance = 0;
    this.targetDistance = mode === 'free' ? 999999 : 800 + (stage - 1) * 280;
    this.score = 0;
    this.coins = 0;
    this.flips = 0;
    this.lives = 3;
    this.nitro = 100;
    this.invulnTimer = 0;
    this.crashTimer = 0;
    this.crashReason = '';
    this.crashRollDir = 1;
    this.cameraShake = 0;
    this.riderCrash = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0 };

    this.bikeZ = 0;
    this.bikeX = this.getTrailCenterX(0);
    this.bikeY = this.getGroundY(this.bikeX, 0);
    this.speed = 0;
    this.vx = 0;
    this.vy = 0;
    this.yaw = 0;
    this.pitch = -0.06;
    this.roll = 0;
    this.airPitchAccum = 0;
    this.grounded = true;
    this.launchedRamp = null;
    this.riderGroup.position.set(0, 0, 0);
    this.riderGroup.rotation.set(0, 0, 0);
    this.bikeGroup.visible = true;

    const biome = BIOMES[(stage - 1) % BIOMES.length];
    this.scene.fog = new THREE.FogExp2(biome.fog, 0.0062);
    this.skyMat.map = createSkyTexture(biome);
    this.skyMat.needsUpdate = true;
    this.sunHalo.material.color.setHex(biome.sunColor);

    this.clearWorld();
    this.nextSpawnZ = 18;
    this.buildTrailAhead(-240);
    this.spawnRivals();
    this.bikeGroup.position.set(this.bikeX, this.bikeY, this.bikeZ);
    this.bikeGroup.rotation.set(this.pitch, this.yaw, this.roll);
    this.emitHud();
  }

  makePineTree(scale = 1) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(this.sharedGeos.trunk, this.sharedMats.trunk);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = [
      { y: 3.1, geo: this.sharedGeos.cone1, mat: this.sharedMats.leaf1 },
      { y: 4.5, geo: this.sharedGeos.cone2, mat: this.sharedMats.leaf2 },
      { y: 5.8, geo: this.sharedGeos.cone3, mat: this.sharedMats.leaf3 },
      { y: 6.9, geo: this.sharedGeos.cone4, mat: this.sharedMats.leaf2 },
    ];
    for (const t of tiers) {
      const cone = new THREE.Mesh(t.geo, t.mat);
      cone.position.y = t.y;
      cone.rotation.y = Math.random() * Math.PI;
      cone.castShadow = true;
      tree.add(cone);
    }
    tree.scale.setScalar(scale);
    return tree;
  }

  buildTrailAhead(targetZ) {
    const biome = BIOMES[(this.stage - 1) % BIOMES.length];
    const dirtCol = new THREE.Color(biome.dirt);
    const rutCol = new THREE.Color(biome.rut);
    const grassCol = new THREE.Color(biome.grass);
    const rockCol = new THREE.Color(biome.rock);

    while (this.nextSpawnZ > targetZ) {
      const z1 = this.nextSpawnZ;
      const z2 = z1 - SEG_LEN;
      const midZ = (z1 + z2) / 2;

      const geo = new THREE.PlaneGeometry(TERRAIN_HALF_W * 2, SEG_LEN + 0.5, X_COLS, 2);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const cTmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const wz = midZ + lz;
        const cx = this.getTrailCenterX(wz);
        const wx = cx + lx;
        const wy = this.getGroundY(wx, wz);
        pos.setXYZ(i, wx, wy, wz);

        const distFromTrail = Math.abs(lx);
        if (distFromTrail < 2.2) {
          cTmp.copy(rutCol).lerp(dirtCol, distFromTrail / 2.2);
        } else if (distFromTrail < TRAIL_HALF_W * 0.92) {
          cTmp.copy(dirtCol);
        } else if (distFromTrail < TRAIL_HALF_W + 7) {
          const blend = (distFromTrail - TRAIL_HALF_W * 0.92) / (7 + TRAIL_HALF_W * 0.08);
          cTmp.copy(dirtCol).lerp(grassCol, Math.min(1, blend));
        } else {
          const blend = Math.min(1, (distFromTrail - (TRAIL_HALF_W + 7)) / 10);
          cTmp.copy(grassCol).lerp(rockCol, blend);
        }
        colors[i * 3] = cTmp.r;
        colors[i * 3 + 1] = cTmp.g;
        colors[i * 3 + 2] = cTmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const segMesh = new THREE.Mesh(geo, this.sharedMats.terrain);
      segMesh.receiveShadow = true;
      segMesh.userData.zCenter = midZ;
      this.scene.add(segMesh);
      this.segments.push(segMesh);

      // Trailside layered pine trees + wooden posts
      const cx = this.getTrailCenterX(midZ);
      for (const side of [-1, 1]) {
        if (Math.random() < 0.85) {
          const tx = cx + side * (TRAIL_HALF_W + 4.2 + Math.random() * 14);
          const ty = this.getGroundY(tx, midZ);
          const tree = this.makePineTree(0.85 + Math.random() * 0.65);
          tree.position.set(tx, ty - 0.3, midZ + (Math.random() - 0.5) * 6);
          this.scene.add(tree);
          this.scenery.push(tree);
        }
        if (Math.random() < 0.55) {
          const bx = cx + side * (TRAIL_HALF_W + 1.2 + Math.random() * 5);
          const by = this.getGroundY(bx, midZ);
          const bush = new THREE.Mesh(this.sharedGeos.bush, this.sharedMats.bush);
          const sc = 0.7 + Math.random() * 0.7;
          bush.scale.set(sc * 1.3, sc * 0.8, sc);
          bush.position.set(bx, by + 0.2, midZ + (Math.random() - 0.5) * 5);
          this.scene.add(bush);
          this.scenery.push(bush);
        }
        if (Math.random() < 0.28) {
          const px = cx + side * (TRAIL_HALF_W + 0.5);
          const py = this.getGroundY(px, midZ);
          const post = new THREE.Mesh(this.sharedGeos.post, this.sharedMats.wood);
          post.position.set(px, py + 0.55, midZ);
          post.castShadow = true;
          this.scene.add(post);
          this.scenery.push(post);
        }
      }

      if (z2 < -35 && (this.mode === 'free' || -z2 < this.targetDistance - 35)) {
        const rollFeature = Math.random();
        if (rollFeature < 0.24) {
          // Proper upward-sloping Kicker Ramp (+X rotation = +0.28 raises the -Z launch lip!)
          const rx = cx + (Math.random() - 0.5) * 4.8;
          const ry = this.getGroundY(rx, midZ);
          const rampGroup = new THREE.Group();

          const deck = new THREE.Mesh(this.sharedGeos.rampDeck, this.sharedMats.rampDeck);
          deck.position.set(0, 0.72, 0);
          deck.rotation.x = 0.28; // +Z (entry) low on ground, -Z (lip) high in air!
          deck.castShadow = true;
          deck.receiveShadow = true;
          rampGroup.add(deck);

          for (const bx of [-1.75, 1.75]) {
            const side = new THREE.Mesh(this.sharedGeos.rampSide, this.sharedMats.wood);
            side.position.set(bx, 0.76, 0);
            side.rotation.x = 0.28;
            rampGroup.add(side);

            // Support posts tucked cleanly UNDER the far launch lip
            const leg = new THREE.Mesh(this.sharedGeos.rampLeg, this.sharedMats.wood);
            leg.position.set(bx * 0.85, 0.62, -2.25);
            leg.castShadow = true;
            rampGroup.add(leg);
          }

          rampGroup.position.set(rx, ry, midZ);
          this.scene.add(rampGroup);
          this.ramps.push({ mesh: rampGroup, x: rx, z: midZ, w: 3.8, len: 5.6, boostY: 13.2 + this.stage * 0.4 });

          for (let c = 0; c < 3; c++) {
            const cz = midZ - 4.5 - c * 3.5;
            const cy = this.getGroundY(rx, cz) + 2.8 + Math.sin((c / 2) * Math.PI) * 2.3;
            const coin = new THREE.Mesh(this.sharedGeos.coin, this.sharedMats.coin);
            coin.rotation.z = Math.PI / 2;
            coin.position.set(rx, cy, cz);
            this.scene.add(coin);
            this.pickups.push({ mesh: coin, x: rx, y: cy, z: cz, type: 'coin', taken: false });
          }
        } else if (rollFeature < 0.48) {
          // Multi-rock Boulder Cluster
          const ox = cx + (Math.random() - 0.5) * (TRAIL_HALF_W * 1.3);
          const oy = this.getGroundY(ox, midZ);
          const rad = 0.85 + Math.random() * 0.35;
          const cluster = new THREE.Group();
          const mainRock = new THREE.Mesh(this.sharedGeos.rock, this.sharedMats.rock);
          mainRock.scale.set(rad * 1.15, rad * 0.85, rad);
          mainRock.rotation.set(Math.random() * 2, Math.random() * 2, 0);
          mainRock.castShadow = true;
          mainRock.receiveShadow = true;
          cluster.add(mainRock);

          const subRock = new THREE.Mesh(this.sharedGeos.rock, this.sharedMats.rockDark);
          subRock.scale.set(rad * 0.65, rad * 0.55, rad * 0.65);
          subRock.position.set(rad * 0.65, -rad * 0.25, rad * 0.2);
          subRock.castShadow = true;
          cluster.add(subRock);

          cluster.position.set(ox, oy + rad * 0.52, midZ);
          this.scene.add(cluster);
          this.obstacles.push({ mesh: cluster, x: ox, y: oy + rad * 0.52, z: midZ, r: rad * 0.88, hit: false });
        } else if (rollFeature < 0.74) {
          const px = cx + (Math.random() - 0.5) * 6.5;
          const py = this.getGroundY(px, midZ) + 0.85;
          const isNitro = Math.random() < 0.26;
          const mesh = isNitro
            ? new THREE.Mesh(this.sharedGeos.nitro, this.sharedMats.nitro)
            : new THREE.Mesh(this.sharedGeos.coin, this.sharedMats.coin);
          if (!isNitro) mesh.rotation.z = Math.PI / 2;
          mesh.position.set(px, py, midZ);
          this.scene.add(mesh);
          this.pickups.push({ mesh, x: px, y: py, z: midZ, type: isNitro ? 'nitro' : 'coin', taken: false });
        }
      }

      if (this.mode === 'career' && !this.finishGate && -z2 >= this.targetDistance) {
        const fz = -this.targetDistance;
        const fx = this.getTrailCenterX(fz);
        const fy = this.getGroundY(fx, fz);
        const gate = new THREE.Group();
        const postMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.3 });
        const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 7.5, 12), postMat);
        leftP.position.set(-TRAIL_HALF_W, 3.75, 0);
        const rightP = leftP.clone();
        rightP.position.x = TRAIL_HALF_W;
        const banner = new THREE.Mesh(
          new THREE.BoxGeometry(TRAIL_HALF_W * 2 + 1, 1.5, 0.45),
          new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.6 })
        );
        banner.position.set(0, 6.8, 0);
        gate.add(leftP, rightP, banner);
        gate.position.set(fx, fy, fz);
        this.scene.add(gate);
        this.finishGate = gate;
      }

      this.nextSpawnZ = z2;
    }

    const cutoff = this.bikeZ + 45;
    this.segments = this.segments.filter((m) => {
      if ((m.userData?.zCenter ?? m.position.z) > cutoff) {
        this.scene.remove(m);
        m.geometry?.dispose();
        return false;
      }
      return true;
    });
    this.scenery = this.scenery.filter((m) => {
      if (m.position.z > cutoff) { this.scene.remove(m); return false; }
      return true;
    });
    this.ramps = this.ramps.filter((r) => {
      if (r.z > cutoff) { this.scene.remove(r.mesh); return false; }
      return true;
    });
    this.obstacles = this.obstacles.filter((o) => {
      if (o.z > cutoff) { this.scene.remove(o.mesh); return false; }
      return true;
    });
    this.pickups = this.pickups.filter((p) => {
      if (p.z > cutoff) { this.scene.remove(p.mesh); return false; }
      return true;
    });
  }

  setInput(key, val) {
    if (key in this.keys) {
      this.keys[key] = !!val;
      if (val && this.running && this.waitingForInput) {
        this.waitingForInput = false;
        this.speed = 14;
        this.invulnTimer = 0.8;
        this.emitHud();
      }
    }
  }

  spawnDust(x, y, z, isCrash = false) {
    if (this.particles.length > 35) return;
    const m = new THREE.Mesh(this.sharedGeos.dust, isCrash ? this.sharedMats.crashDust : this.sharedMats.dust);
    m.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.2, z + 0.9);
    this.scene.add(m);
    this.particles.push({ mesh: m, vy: 1.4 + Math.random() * 2, life: 0.42 });
  }

  getRaceRank() {
    let ahead = 0;
    for (const rv of this.rivals) {
      if (rv.z < this.bikeZ) ahead++;
    }
    return 1 + ahead;
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
      waitingStart: this.waitingForInput,
      rank: this.getRaceRank(),
      totalRacers: 1 + this.rivals.length,
      speed: Math.round(this.speed * 3.4),
      distance: Math.round(this.distance),
      targetDistance: this.targetDistance,
      pct: this.mode === 'free' ? 100 : Math.min(100, Math.round((this.distance / this.targetDistance) * 100)),
      score: Math.round(this.score),
      coins: this.coins,
      flips: this.flips,
      lives: this.lives,
      nitro: Math.round(this.nitro),
      stage: this.stage,
      mode: this.mode,
    });
  }

  triggerCrash(reason = 'Crashed into an obstacle!') {
    if (this.invulnTimer > 0 || this.crashTimer > 0) return;
    sound.hit();
    this.lives -= 1;
    this.crashTimer = 1.25;
    this.crashReason = reason;
    this.crashRollDir = Math.random() < 0.5 ? 1 : -1;
    this.cameraShake = 0.5;
    this.speed = Math.max(8, this.speed * 0.65);
    this.vy = 2.5;
    this.airPitchAccum = 0;
    this.flameMesh.visible = false;

    this.riderCrash = {
      x: 0,
      y: 0.2,
      z: 0,
      vx: this.crashRollDir * 3.2,
      vy: 6.8,
      vz: -this.speed * 0.35,
      rx: 0,
      rz: 0,
    };

    for (let i = 0; i < 12; i++) this.spawnDust(this.bikeX, this.bikeY, this.bikeZ, false);

    if (this.lives > 0) {
      this.callbacks.onNotice?.(`💥 Wipeout! ${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left!`);
    }
  }

  updateRivals(dt) {
    for (const rv of this.rivals) {
      rv.pacePhase += dt * 1.4;
      const distGap = this.bikeZ - rv.z; // positive if player is behind rival
      const rubberBand = Math.max(-4.5, Math.min(5.5, -distGap * 0.08));
      const targetSpd = rv.baseSpd + this.stage * 0.9 + Math.sin(rv.pacePhase) * 2.4 + rubberBand;
      rv.speed += (targetSpd - rv.speed) * Math.min(1, dt * 3.5);

      // Avoid boulders ahead
      let avoidOffset = 0;
      for (const o of this.obstacles) {
        if (!o.hit && o.z < rv.z && rv.z - o.z < 14 && Math.abs(o.x - rv.x) < 2.2) {
          avoidOffset = o.x > rv.x ? -2.4 : 2.4;
          break;
        }
      }

      const desiredX = this.getTrailCenterX(rv.z) + rv.targetLane + avoidOffset;
      const dx = desiredX - rv.x;
      rv.x += Math.max(-10, Math.min(10, dx * 3.2)) * dt;
      rv.z -= rv.speed * dt;

      const gy = this.getGroundY(rv.x, rv.z);
      let onRamp = false;
      for (const r of this.ramps) {
        if (Math.abs(rv.x - r.x) < r.w * 0.55 && Math.abs(rv.z - r.z) < r.len * 0.52) {
          const prog = Math.max(0, Math.min(1, (r.z + r.len * 0.5 - rv.z) / r.len));
          const rampY = this.getGroundY(r.x, r.z) + prog * 1.55;
          if (rv.y <= rampY + 0.7 && rv.launchedRamp !== r) {
            rv.y = rampY;
            rv.pitch = 0.28;
            onRamp = true;
            if (prog > 0.82) {
              rv.launchedRamp = r;
              rv.vy = Math.max(10.5, r.boostY * 0.68 + rv.speed * 0.14);
              rv.grounded = false;
            }
          }
        }
      }

      if (!onRamp) {
        if (rv.y > gy + 0.08 || rv.vy > 0.5) {
          rv.grounded = false;
          rv.vy -= 25 * dt;
          rv.y += rv.vy * dt;
        }
        if (rv.y <= gy) {
          rv.y = gy;
          rv.vy = 0;
          rv.grounded = true;
          rv.pitch += (-0.12 - rv.pitch) * Math.min(1, dt * 10);
        }
      }

      rv.roll += (-Math.max(-1, Math.min(1, dx * 0.35)) * 0.35 - rv.roll) * Math.min(1, dt * 8);
      rv.wheelSpin -= rv.speed * dt * 2.3;
      rv.mesh.frontWheel.rotation.x = rv.wheelSpin;
      rv.mesh.rearWheel.rotation.x = rv.wheelSpin;
      rv.mesh.group.position.set(rv.x, rv.y, rv.z);
      rv.mesh.group.rotation.set(rv.pitch, 0, rv.roll);

      // Gentle side-by-side bump with player
      if (this.crashTimer <= 0 && Math.abs(rv.z - this.bikeZ) < 1.8 && Math.abs(rv.x - this.bikeX) < 1.05 && Math.abs(rv.y - this.bikeY) < 1.4) {
        const push = this.bikeX < rv.x ? -1 : 1;
        this.bikeX += push * 0.45;
        rv.x -= push * 0.45;
        this.vx += push * 3.5;
      }
    }
  }

  update(dt) {
    if (!this.running) return;
    if (this.waitingForInput) {
      this.bikeGroup.position.set(this.bikeX, this.bikeY, this.bikeZ);
      this.bikeGroup.rotation.set(this.pitch, this.yaw, this.roll);
      return;
    }

    if (this.crashTimer > 0) {
      this.crashTimer = Math.max(0, this.crashTimer - dt);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 0.8);

      // Bike skids and falls onto its side on the dirt
      this.bikeZ -= this.speed * dt;
      this.speed = Math.max(0, this.speed - 20 * dt);
      const gy = this.getGroundY(this.bikeX, this.bikeZ);
      if (this.bikeY > gy) {
        this.vy -= 25 * dt;
        this.bikeY = Math.max(gy, this.bikeY + this.vy * dt);
      } else {
        this.bikeY = gy;
        this.vy = 0;
      }

      const targetRoll = this.crashRollDir * 1.42;
      this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8);
      this.pitch += (0.05 - this.pitch) * Math.min(1, dt * 6);
      this.yaw += (this.crashRollDir * 0.55 - this.yaw) * Math.min(1, dt * 5);

      this.bikeGroup.visible = true;
      this.bikeGroup.position.set(this.bikeX, this.bikeY + 0.15, this.bikeZ);
      this.bikeGroup.rotation.set(this.pitch, this.yaw, this.roll);

      // Rider tumbles onto the ground beside the bike
      this.riderCrash.vy -= 22 * dt;
      this.riderCrash.x += this.riderCrash.vx * dt;
      this.riderCrash.y += this.riderCrash.vy * dt;
      this.riderCrash.z += this.riderCrash.vz * dt;
      this.riderCrash.vx *= 1 - Math.min(1, dt * 2.5);
      this.riderCrash.vz *= 1 - Math.min(1, dt * 2.5);
      if (this.riderCrash.y < -0.55) {
        this.riderCrash.y = -0.55;
        this.riderCrash.vy = 0;
      } else {
        this.riderCrash.rx -= 6.5 * dt;
        this.riderCrash.rz += this.crashRollDir * 4.5 * dt;
      }
      this.riderGroup.position.set(this.riderCrash.x, this.riderCrash.y, this.riderCrash.z);
      this.riderGroup.rotation.set(this.riderCrash.rx, 0, this.riderCrash.rz);

      if (this.speed > 2 && Math.random() < 0.6) {
        this.spawnDust(this.bikeX, this.bikeY, this.bikeZ, false);
      }

      this.particles = this.particles.filter((pt) => {
        pt.life -= dt;
        if (pt.life <= 0) { this.scene.remove(pt.mesh); return false; }
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.scale.multiplyScalar(1 + dt * 1.2);
        return true;
      });

      if (this.crashTimer <= 0) {
        this.riderGroup.position.set(0, 0, 0);
        this.riderGroup.rotation.set(0, 0, 0);
        if (this.lives <= 0) {
          this.running = false;
          this.callbacks.onGameOver?.({
            won: false,
            reason: this.crashReason,
            score: Math.round(this.score),
            distance: Math.round(this.distance),
            flips: this.flips,
            coins: this.coins,
            stage: this.stage,
          });
          return;
        }
        this.bikeX = this.getTrailCenterX(this.bikeZ);
        this.bikeY = this.getGroundY(this.bikeX, this.bikeZ);
        this.speed = 14;
        this.vy = 0;
        this.pitch = -0.08;
        this.roll = 0;
        this.yaw = 0;
        this.invulnTimer = 1.6;
      }
      this.updateRivals(dt);
      this.emitHud();
      return;
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    this.updateRivals(dt);

    const wantBoost = this.keys.boost && this.nitro > 4;
    this.boosting = wantBoost;
    if (wantBoost) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 6 * dt);
    }
    this.flameMesh.visible = wantBoost;
    if (wantBoost) this.flameMesh.scale.y = 0.8 + Math.random() * 0.55;

    const maxSpd = wantBoost ? 54 : 39 + Math.min(10, this.stage * 1.4);
    if (this.keys.up || wantBoost) {
      this.speed = Math.min(maxSpd, this.speed + (wantBoost ? 34 : 22) * dt);
    } else if (this.keys.down) {
      this.speed = Math.max(8, this.speed - 28 * dt);
    } else {
      this.speed = Math.max(20, this.speed - 3 * dt);
    }

    const steer = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const steerTargetVx = steer * (this.grounded ? 15.5 : 9.5);
    this.vx += (steerTargetVx - this.vx) * Math.min(1, dt * 9);
    this.bikeX += this.vx * dt;

    const cx = this.getTrailCenterX(this.bikeZ);
    const maxOffset = TRAIL_HALF_W + 2.4;
    if (this.bikeX < cx - maxOffset) { this.bikeX = cx - maxOffset; this.vx = Math.max(0, this.vx); }
    if (this.bikeX > cx + maxOffset) { this.bikeX = cx + maxOffset; this.vx = Math.min(0, this.vx); }

    this.bikeZ -= this.speed * dt;
    this.distance = Math.max(0, -this.bikeZ);
    this.score += this.speed * dt * 0.8;

    this.buildTrailAhead(this.bikeZ - 240);

    const groundY = this.getGroundY(this.bikeX, this.bikeZ);
    let onRamp = false;
    for (const r of this.ramps) {
      if (Math.abs(this.bikeX - r.x) < r.w * 0.55 && Math.abs(this.bikeZ - r.z) < r.len * 0.52) {
        const prog = Math.max(0, Math.min(1, (r.z + r.len * 0.5 - this.bikeZ) / r.len));
        const rampY = this.getGroundY(r.x, r.z) + prog * 1.55;
        if (this.bikeY <= rampY + 0.7 && this.launchedRamp !== r) {
          this.bikeY = rampY;
          this.pitch = 0.28;
          onRamp = true;
          if (prog > 0.82) {
            this.launchedRamp = r;
            this.vy = Math.max(11.5, r.boostY * 0.72 + this.speed * 0.16);
            this.grounded = false;
            sound.nitro();
          }
        }
      }
    }

    if (!onRamp) {
      if (this.bikeY > groundY + 0.32 || this.vy > 0.5) {
        this.grounded = false;
        this.vy -= 25 * dt;
        this.bikeY += this.vy * dt;

        if (this.keys.flip) {
          const dp = 6.8 * dt;
          this.pitch += dp;
          this.airPitchAccum += dp;
        } else {
          // Auto-level smoothly so holding Up Arrow never flips/crashes
          const norm = Math.atan2(Math.sin(this.pitch), Math.cos(this.pitch));
          this.pitch = norm + (-0.08 - norm) * Math.min(1, dt * 4.5);
        }
      }

      if (this.bikeY <= groundY) {
        if (!this.grounded) {
          const normPitch = Math.atan2(Math.sin(this.pitch), Math.cos(this.pitch));
          const completedFlips = Math.floor(Math.abs(this.airPitchAccum) / (Math.PI * 1.65));
          if (Math.abs(normPitch) > 1.75) {
            this.triggerCrash('Bad landing! Keep the wheels down!');
          } else if (completedFlips > 0) {
            this.flips += completedFlips;
            const bonus = completedFlips * 150;
            this.score += bonus;
            this.nitro = Math.min(100, this.nitro + completedFlips * 35);
            sound.powerup();
            this.callbacks.onNotice?.(`🔥 ${completedFlips > 1 ? `${completedFlips}x ` : ''}STUNT FLIP! +${bonus} pts!`);
          }
          for (let i = 0; i < 4; i++) this.spawnDust(this.bikeX, groundY, this.bikeZ);
        }
        this.bikeY = groundY;
        this.vy = 0;
        this.grounded = true;
        this.airPitchAccum = 0;
        this.pitch += (-0.12 - this.pitch) * Math.min(1, dt * 10);
      }
    }

    this.roll += (-steer * 0.42 - this.roll) * Math.min(1, dt * 10);
    this.yaw += (-steer * 0.18 - this.yaw) * Math.min(1, dt * 8);

    this.bikeGroup.position.set(this.bikeX, this.bikeY, this.bikeZ);
    this.bikeGroup.rotation.set(this.pitch, this.yaw, this.roll);
    this.bikeGroup.visible = true;

    this.wheelSpin -= this.speed * dt * 2.3;
    this.frontWheel.rotation.x = this.wheelSpin;
    this.rearWheel.rotation.x = this.wheelSpin;

    if (this.grounded && Math.random() < 0.35) {
      this.spawnDust(this.bikeX, this.bikeY, this.bikeZ);
    }

    for (const p of this.pickups) {
      if (p.taken) continue;
      p.mesh.rotation.y += dt * 3.2;
      const dx = p.x - this.bikeX;
      const dy = p.y - (this.bikeY + 0.8);
      const dz = p.z - this.bikeZ;
      if (dx * dx + dy * dy + dz * dz < 3.4) {
        p.taken = true;
        p.mesh.visible = false;
        if (p.type === 'coin') {
          this.coins += 1;
          this.score += 50;
          sound.pickup();
        } else {
          this.nitro = Math.min(100, this.nitro + 40);
          this.score += 75;
          sound.nitro();
          this.callbacks.onNotice?.('⚡ Nitro Refill!');
        }
      }
    }

    for (const o of this.obstacles) {
      if (o.hit) continue;
      const dx = o.x - this.bikeX;
      const dy = o.y - (this.bikeY + 0.65);
      const dz = o.z - this.bikeZ;
      if (dx * dx + dz * dz < (o.r + 0.65) ** 2 && Math.abs(dy) < o.r + 0.7) {
        o.hit = true;
        this.triggerCrash('Hit a boulder!');
      }
    }

    this.particles = this.particles.filter((pt) => {
      pt.life -= dt;
      if (pt.life <= 0) { this.scene.remove(pt.mesh); return false; }
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.scale.multiplyScalar(1 + dt * 1.2);
      return true;
    });

    if (this.mode === 'career' && this.distance >= this.targetDistance) {
      this.running = false;
      sound.win();
      const rank = this.getRaceRank();
      const rankBonus = (6 - rank) * 150;
      const ord = rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : `${rank}th`;
      this.callbacks.onGameOver?.({
        won: true,
        reason: `Stage ${this.stage} Complete! Finished ${ord} / 5 🏆`,
        score: Math.round(this.score + this.lives * 200 + rankBonus),
        distance: Math.round(this.distance),
        flips: this.flips,
        coins: this.coins,
        stage: this.stage,
      });
    }

    this.emitHud();
  }

  updateCamera(dt) {
    const targetFov = this.boosting ? 75 : 62;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    const camX = this.bikeX * 0.78 + this.getTrailCenterX(this.bikeZ + 6) * 0.22;
    const camY = this.bikeY + 3.45;
    const camZ = this.bikeZ + 6.8;

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    this.camera.position.lerp(new THREE.Vector3(camX + shakeX, camY + shakeY, camZ), Math.min(1, dt * 11));
    this.camera.lookAt(this.bikeX, this.bikeY + 1.15, this.bikeZ - 14);

    this.skyDome.position.copy(this.camera.position);
    this.horizonGroup.position.set(this.bikeX, this.bikeY - 12, this.bikeZ);
    this.sunLight.position.set(this.bikeX + 30, this.bikeY + 52, this.bikeZ + 20);
    this.sunLight.target.position.set(this.bikeX, this.bikeY, this.bikeZ - 20);
    this.sunGroup.position.set(this.bikeX + 38, this.bikeY + 40, this.bikeZ - 230);
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  }

  onResize() {
    if (!this.renderer || !this.camera) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  destroy() {
    this.destroyed = true;
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.clearWorld();
    Object.values(this.sharedMats || {}).forEach((m) => m.dispose?.());
    Object.values(this.sharedGeos || {}).forEach((g) => g.dispose?.());
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
  }
}
