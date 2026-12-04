import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const TRACK_X = [-5.4, 0, 5.4];
const SEG_LEN = 14;
const STATION_NAMES = ['PINE VALLEY', 'CANYON JUNCTION', 'SUMMIT CENTRAL', 'RIVERDALE', 'METRO TERMINAL'];

const BIOMES = [
  { name: 'Alpine Pass', skyTop: '#0f2038', skyMid: '#3a608a', skyHoriz: '#f4a261', fog: 0x455a70, ground: '#354a2e', sun: 0xffd180 },
  { name: 'Canyon Express', skyTop: '#1b0f1e', skyMid: '#703247', skyHoriz: '#eb6e50', fog: 0x5c3631, ground: '#593c2a', sun: 0xff925c },
  { name: 'Midnight Rail', skyTop: '#080c1c', skyMid: '#1f254d', skyHoriz: '#818cf8', fog: 0x202447, ground: '#2a333d', sun: 0xc084fc },
];

function createBallastTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#4a4540';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 45 + Math.floor(Math.random() * 75);
    g.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLocoSideTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#dc2626');
  grad.addColorStop(0.65, '#b91c1c');
  grad.addColorStop(1, '#7f1d1d');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 128);

  g.fillStyle = '#facc15';
  g.fillRect(0, 74, 512, 12);
  g.fillStyle = '#f8fafc';
  g.fillRect(0, 86, 512, 6);

  g.fillStyle = '#1e293b';
  for (let x = 140; x < 390; x += 48) {
    g.fillRect(x, 26, 30, 36);
    g.fillStyle = '#475569';
    for (let y = 30; y < 60; y += 6) g.fillRect(x + 2, y, 26, 2);
    g.fillStyle = '#1e293b';
  }
  g.fillStyle = '#0f172a';
  g.fillRect(36, 22, 54, 38);
  g.fillStyle = '#38bdf8';
  g.fillRect(40, 26, 46, 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoachSideTexture(mainHex = '#f1f5f9', stripeHex = '#dc2626') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = mainHex;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = stripeHex;
  g.fillRect(0, 72, 512, 16);
  g.fillStyle = '#facc15';
  g.fillRect(0, 88, 512, 4);
  g.fillStyle = '#1e293b';
  g.fillRect(0, 0, 512, 10);

  for (let x = 44; x < 450; x += 48) {
    g.fillStyle = '#1e293b';
    g.fillRect(x - 2, 22, 34, 40);
    g.fillStyle = '#fef3c7';
    g.fillRect(x, 24, 30, 36);
    g.fillStyle = 'rgba(56,189,248,0.28)';
    g.fillRect(x, 24, 30, 14);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStationSignTexture(name) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#facc15';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#0f172a';
  g.lineWidth = 10;
  g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#0f172a';
  g.font = 'bold 40px Inter, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 256, 66);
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
  grad.addColorStop(0, biome.skyTop);
  grad.addColorStop(0.42, biome.skyMid);
  grad.addColorStop(0.68, biome.skyHoriz);
  grad.addColorStop(1, biome.skyMid);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = 'rgba(255,255,255,0.1)';
  for (let i = 0; i < 12; i++) {
    g.beginPath();
    g.ellipse(Math.random() * 128, 105 + Math.random() * 40, 16 + Math.random() * 22, 3 + Math.random() * 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RailExpressGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.running = false;
    this.waitingForInput = false;
    this.destroyed = false;
    this.mode = 'career';
    this.stage = 1;

    this.distance = 0;
    this.targetDistance = 960;
    this.score = 0;
    this.coins = 0;
    this.passengersBoarded = 0;
    this.lives = 3;
    this.turbo = 100;
    this.boosting = false;
    this.invulnTimer = 0;
    this.crashTimer = 0;
    this.crashReason = '';
    this.cameraShake = 0;
    this.camMode = 0; // 0: Chase, 1: Cab View, 2: Side Express

    this.approachingStation = null;
    this.boardingState = null;
    this.doorOpenAmt = 0;

    this.laneIdx = 2;
    this.queuedSwitchDir = 0;
    this.activeSwitch = null;
    this.trainX = TRACK_X[2];
    this.trainZ = 0;
    this.speed = 0;
    this.yaw = 0;
    this.roll = 0;
    this.wheelSpin = 0;

    this.keys = { up: false, down: false, boost: false };

    this.segments = [];
    this.switches = [];
    this.stations = [];
    this.oncoming = [];
    this.barriers = [];
    this.pickups = [];
    this.particles = [];
    this.coachDoors = [];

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
    this.ballastTex = createBallastTexture();
    this.locoTex = createLocoSideTexture();
    this.coachTex = createCoachSideTexture('#f1f5f9', '#dc2626');

    this.sharedMats = {
      ballast: new THREE.MeshStandardMaterial({ map: this.ballastTex, roughness: 0.94 }),
      valley: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      rail: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }),
      wire: new THREE.MeshBasicMaterial({ color: 0x94a3b8 }),
      tie: new THREE.MeshStandardMaterial({ color: 0x4a2e19, roughness: 0.92 }),
      pole: new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x3e2514, roughness: 0.95 }),
      leaf1: new THREE.MeshStandardMaterial({ color: 0x183a2c, roughness: 0.88, flatShading: true }),
      leaf2: new THREE.MeshStandardMaterial({ color: 0x24523c, roughness: 0.86, flatShading: true }),
      barrier: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.4 }),
      barrierStripe: new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
      coin: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.45, metalness: 0.88, roughness: 0.16 }),
      turbo: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8, metalness: 0.65, roughness: 0.2 }),
      smoke: new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.18 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.8 }),
      platform: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }),
      yellowLine: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
      stopZone: new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45 }),
      canopy: new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.3, roughness: 0.45 }),
      building: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }),
      bench: new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
      lampGlow: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      headBeam: new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.14, depthWrite: false }),
      river: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.18, metalness: 0.65 }),
      bridgeSteel: new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 }),
      sigGreen: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
      sigAmber: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      sigRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    };

    this.sharedGeos = {
      ballast: new THREE.BoxGeometry(17.0, 0.4, SEG_LEN + 0.2),
      rail: new THREE.BoxGeometry(0.14, 0.14, SEG_LEN + 0.2),
      wire: new THREE.BoxGeometry(0.05, 0.05, SEG_LEN + 0.2),
      tie: new THREE.BoxGeometry(2.5, 0.1, 0.28),
      pole: new THREE.CylinderGeometry(0.08, 0.1, 8.0, 7),
      crossArm: new THREE.BoxGeometry(16.6, 0.08, 0.1),
      trunk: new THREE.CylinderGeometry(0.22, 0.36, 2.8, 7),
      cone1: new THREE.ConeGeometry(2.2, 2.8, 7),
      cone2: new THREE.ConeGeometry(1.6, 2.4, 7),
      coin: new THREE.TorusGeometry(0.45, 0.1, 10, 20),
      turbo: new THREE.OctahedronGeometry(0.55, 0),
      smoke: new THREE.SphereGeometry(0.14, 6, 6),
    };
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(BIOMES[0].fog, 0.0055);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 420);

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

    this.skyMat = new THREE.MeshBasicMaterial({
      map: createSkyTexture(BIOMES[0]),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(340, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    this.horizonGroup = new THREE.Group();
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95, flatShading: true });
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const dist = 235 + (i % 3) * 20;
      const h = 42 + (i % 4) * 20;
      const w = 50 + (i % 3) * 16;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), peakMat);
      peak.position.set(Math.cos(ang) * dist, h * 0.25 - 12, Math.sin(ang) * dist);
      peak.rotation.y = i * 0.7;
      this.horizonGroup.add(peak);
    }
    this.scene.add(this.horizonGroup);

    this.scene.add(new THREE.HemisphereLight(0xffe6cc, 0x263238, 0.95));

    this.sunLight = new THREE.DirectionalLight(0xffcf87, 2.2);
    this.sunLight.position.set(35, 65, 25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    const sc = 38;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.sunGroup = new THREE.Group();
    this.sunCore = new THREE.Mesh(new THREE.SphereGeometry(8.5, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfff3d1, fog: false }));
    this.sunHalo = new THREE.Mesh(new THREE.SphereGeometry(17, 20, 20), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.24, fog: false }));
    this.sunGroup.add(this.sunCore, this.sunHalo);
    this.scene.add(this.sunGroup);

    this.buildPlayerTrain();
  }

  createTrainUnit(bodyColor = 0xdc2626, isLocomotive = true) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.48, roughness: 0.26 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.92, roughness: 0.08 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.38, 7.6), darkMat);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    g.add(chassis);

    const wheels = [];
    for (const wz of [-2.8, -1.6, 1.6, 2.8]) {
      for (const wx of [-1.05, 1.05]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 14), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.38, wz);
        g.add(w);
        wheels.push(w);
      }
    }

    const hullMat = isLocomotive
      ? new THREE.MeshStandardMaterial({ map: this.locoTex, metalness: 0.35, roughness: 0.3 })
      : new THREE.MeshStandardMaterial({ map: this.coachTex, metalness: 0.22, roughness: 0.32 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.95, 7.2), hullMat);
    hull.position.y = 1.78;
    hull.castShadow = true;
    g.add(hull);

    const archRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(1.26, 1.26, 7.2, 14, 1, false, Math.PI / 2, Math.PI),
      roofMat
    );
    archRoof.rotation.x = Math.PI / 2;
    archRoof.scale.set(1.0, 1.0, 0.36);
    archRoof.position.y = 2.74;
    archRoof.castShadow = true;
    g.add(archRoof);

    const doors = [];
    if (isLocomotive) {
      const noseMain = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.35, 1.8), bodyMat);
      noseMain.position.set(0, 1.35, -4.1);
      noseMain.rotation.x = 0.34;
      noseMain.castShadow = true;
      g.add(noseMain);

      const noseTip = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.18, 1.1, 12), bodyMat);
      noseTip.rotation.x = Math.PI / 2;
      noseTip.scale.set(1.02, 1.0, 0.52);
      noseTip.position.set(0, 0.92, -4.8);
      g.add(noseTip);

      const plow = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.32, 0.65), darkMat);
      plow.position.set(0, 0.45, -4.95);
      plow.rotation.x = 0.32;
      g.add(plow);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.68, 0.16), glassMat);
      windshield.position.set(0, 2.32, -3.72);
      windshield.rotation.x = -0.35;
      g.add(windshield);

      const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const lx of [-0.74, 0.74]) {
        const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), lightMat);
        hl.rotation.x = Math.PI / 2;
        hl.position.set(lx, 1.1, -5.08);
        g.add(hl);

        // Volumetric Headlight Beam Cone
        const beam = new THREE.Mesh(new THREE.ConeGeometry(1.3, 14, 12, 1, true), this.sharedMats.headBeam);
        beam.rotation.x = -Math.PI / 2;
        beam.position.set(lx, 0.85, -12.0);
        g.add(beam);
      }

      const pantoArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.35), wheelMat);
      pantoArm.position.set(0, 3.85, -0.5);
      pantoArm.rotation.x = 0.45;
      const pantoBow = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.16), wheelMat);
      pantoBow.position.set(0, 4.35, -0.5);
      g.add(pantoArm, pantoBow);
    } else {
      const bellows = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.95, 1.05), darkMat);
      bellows.position.set(0, 1.78, -4.1);
      g.add(bellows);

      const doorMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38 });
      for (const sx of [-1.28, 1.28]) {
        for (const dz of [-2.85, 2.85]) {
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.72, 0.95), doorMat);
          door.position.set(sx, 1.65, dz);
          door.userData.baseZ = dz;
          g.add(door);
          doors.push(door);
        }
      }
      for (const az of [-1.8, 1.8]) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.16, 1.5), roofMat);
        ac.position.set(0, 3.22, az);
        g.add(ac);
      }
    }

    return { group: g, wheels, doors };
  }

  buildPlayerTrain() {
    this.trainGroup = new THREE.Group();
    const loco = this.createTrainUnit(0xdc2626, true);
    const coach1 = this.createTrainUnit(0xf1f5f9, false);
    coach1.group.position.z = 8.2;
    const coach2 = this.createTrainUnit(0xf1f5f9, false);
    coach2.group.position.z = 16.4;

    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (const tx of [-0.8, 0.8]) {
      const tl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), tailMat);
      tl.position.set(tx, 1.3, 20.05);
      this.trainGroup.add(tl);
    }

    this.trainWheels = [...loco.wheels, ...coach1.wheels, ...coach2.wheels];
    this.coachDoors = [...coach1.doors, ...coach2.doors];
    this.trainGroup.add(loco.group, coach1.group, coach2.group);

    this.flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.9, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.flameMesh.position.set(0, 3.45, -1.6);
    this.flameMesh.visible = false;
    this.trainGroup.add(this.flameMesh);

    this.scene.add(this.trainGroup);
  }

  makePassengerMesh(shirtHex, withBag = false) {
    const p = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.75 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8), pantMat);
    legs.position.y = 0.36;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 6, 10), shirtMat);
    torso.position.y = 0.96;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
    head.position.y = 1.42;
    p.add(legs, torso, head);

    if (withBag) {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.38, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
      );
      bag.position.set(0.24, 0.25, 0);
      p.add(bag);
    }
    p.castShadow = true;
    return p;
  }

  spawnStationAt(zCenter, name, isFinal = false) {
    const st = new THREE.Group();
    st.position.set(0, 0, zCenter);

    for (const side of [-1, 1]) {
      const px = side * 10.0;
      const plat = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.15, 38), this.sharedMats.platform);
      plat.position.set(px, 0.52, 0);
      plat.receiveShadow = true;
      st.add(plat);

      const yLine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 38), this.sharedMats.yellowLine);
      yLine.position.set(px - side * 2.45, 1.1, 0);
      st.add(yLine);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.28, 34), this.sharedMats.canopy);
      roof.position.set(px, 4.85, 0);
      roof.castShadow = true;
      st.add(roof);

      for (const pz of [-13, 0, 13]) {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 8), this.sharedMats.pole);
        pil.position.set(px + side * 0.6, 2.9, pz);
        st.add(pil);

        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.9), this.sharedMats.lampGlow);
        lamp.position.set(px - side * 1.2, 4.68, pz);
        st.add(lamp);
      }

      for (const bz of [-6, 6]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 2.6), this.sharedMats.bench);
        bench.position.set(px + side * 1.1, 1.35, bz);
        st.add(bench);
      }
    }

    // Glowing Green Stop Zone pad on Track 3 (Platform Track)
    const stopPad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 16), this.sharedMats.stopZone);
    stopPad.position.set(TRACK_X[2], 0.22, 0);
    st.add(stopPad);

    // Station Overbridge Walkway across all 3 tracks
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(20, 0.45, 2.8), this.sharedMats.bridgeSteel);
    bridgeDeck.position.set(0, 5.4, 8);
    st.add(bridgeDeck);
    for (const bx of [-8.2, 8.2]) {
      const bPil = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 5.4, 8), this.sharedMats.bridgeSteel);
      bPil.position.set(bx, 2.7, 8);
      st.add(bPil);
    }

    // STOP Marker Board at platform end
    const stopPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), this.sharedMats.pole);
    stopPost.position.set(7.4, 1.1, -6);
    const stopBoard = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.12), this.sharedMats.sigRed);
    stopBoard.position.set(7.4, 2.25, -6);
    st.add(stopPost, stopBoard);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.2, 16), this.sharedMats.building);
    hall.position.set(13.8, 2.1, 0);
    hall.castShadow = true;
    st.add(hall);

    const signMat = new THREE.MeshBasicMaterial({ map: createStationSignTexture(name) });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.8, 0.4), signMat);
    sign.position.set(0, 7.2, -13);
    st.add(sign);

    const archL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 7.4, 8), this.sharedMats.pole);
    archL.position.set(-7.6, 3.7, -13);
    const archR = archL.clone();
    archR.position.x = 7.6;
    st.add(archL, archR);

    const sigPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.5, 8), this.sharedMats.pole);
    sigPole.position.set(7.6, 2.25, -18);
    const sigLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      isFinal ? this.sharedMats.sigRed : this.sharedMats.sigGreen
    );
    sigLamp.position.set(7.6, 4.3, -18);
    st.add(sigPole, sigLamp);

    const shirts = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7, 0xf97316];
    const boardingPassengers = [];
    const alightingPassengers = [];

    for (let i = 0; i < 6; i++) {
      const p = this.makePassengerMesh(shirts[i % shirts.length], i % 2 === 0);
      const startX = 9.2 + (i % 2) * 1.1;
      const startZ = -7 + i * 2.9;
      p.position.set(startX, 1.1, startZ);
      st.add(p);
      boardingPassengers.push({ mesh: p, startX, startZ, targetX: 5.1, boarded: false });
    }

    for (let i = 0; i < 4; i++) {
      const p = this.makePassengerMesh(shirts[(i + 2) % shirts.length], true);
      p.position.set(5.6, 1.1, -3 + i * 3.0);
      p.visible = false;
      st.add(p);
      alightingPassengers.push({ mesh: p, startX: 5.6, targetX: 11.1 });
    }

    this.scene.add(st);
    this.stations.push({
      mesh: st,
      z: zCenter,
      name,
      isFinal,
      serviced: false,
      announced: false,
      boardingPassengers,
      alightingPassengers,
    });
  }

  spawnCrossoverSwitch(zStart, len = 18) {
    const swGroup = new THREE.Group();
    const zEnd = zStart - len;
    const zMid = (zStart + zEnd) / 2;

    const addDiagRails = (x1, x2) => {
      const dx = x2 - x1;
      const diagLen = Math.hypot(dx, len);
      const yaw = Math.atan2(dx, len);
      for (const rx of [-0.95, 0.95]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, diagLen), this.sharedMats.rail);
        rail.position.set((x1 + x2) / 2 + rx, 0.17, zMid);
        rail.rotation.y = yaw;
        swGroup.add(rail);
      }
    };

    addDiagRails(TRACK_X[0], TRACK_X[1]);
    addDiagRails(TRACK_X[1], TRACK_X[2]);
    addDiagRails(TRACK_X[2], TRACK_X[1]);
    addDiagRails(TRACK_X[1], TRACK_X[0]);

    for (const sx of [-8.0, 8.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), this.sharedMats.pole);
      post.position.set(sx, 1.6, zStart);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), this.sharedMats.sigAmber);
      beacon.position.set(sx, 3.4, zStart);
      swGroup.add(post, beacon);
    }

    this.scene.add(swGroup);
    this.switches.push({ mesh: swGroup, startZ: zStart, endZ: zEnd, triggered: false });
  }

  clearWorld() {
    for (const m of this.segments) {
      this.scene.remove(m);
      m.traverse((c) => {
        if (c.isMesh && c.userData?.disposeGeo) c.geometry?.dispose();
      });
    }
    for (const sw of this.switches) this.scene.remove(sw.mesh);
    for (const s of this.stations) this.scene.remove(s.mesh);
    for (const o of this.oncoming) this.scene.remove(o.mesh);
    for (const b of this.barriers) this.scene.remove(b.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.segments = [];
    this.switches = [];
    this.stations = [];
    this.oncoming = [];
    this.barriers = [];
    this.pickups = [];
    this.particles = [];
  }

  startMatch(mode = 'career', stage = 1) {
    this.mode = mode;
    this.stage = stage;
    this.running = true;
    this.waitingForInput = true;
    this.approachingStation = null;
    this.boardingState = null;
    this.doorOpenAmt = 0;
    this.queuedSwitchDir = 0;
    this.activeSwitch = null;
    this.keys = { up: false, down: false, boost: false };

    this.distance = 0;
    this.targetDistance = mode === 'endless' ? 999999 : 900 + (stage - 1) * 300;
    this.score = 0;
    this.coins = 0;
    this.passengersBoarded = 0;
    this.lives = 3;
    this.turbo = 100;
    this.invulnTimer = 0;
    this.crashTimer = 0;
    this.cameraShake = 0;

    this.laneIdx = 2;
    this.trainX = TRACK_X[2];
    this.trainZ = 0;
    this.speed = 0;
    this.yaw = 0;
    this.roll = 0;

    const biome = BIOMES[(stage - 1) % BIOMES.length];
    this.scene.fog = new THREE.FogExp2(biome.fog, 0.0055);
    this.skyMat.map = createSkyTexture(biome);
    this.skyMat.needsUpdate = true;
    this.sunHalo.material.color.setHex(biome.sun);

    this.clearWorld();
    this.nextSpawnZ = 28;
    this.buildTracksAhead(-280);
    this.spawnStationAt(0, `${STATION_NAMES[0]} (DEPART)`, false);
    this.stations[0].serviced = true;

    this.trainGroup.position.set(this.trainX, 0, this.trainZ);
    this.trainGroup.rotation.set(0, 0, 0);
    this.emitHud();
  }

  buildContouredValleyMesh(zMid) {
    const geo = new THREE.PlaneGeometry(82, SEG_LEN + 0.4, 16, 2);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const grass = new THREE.Color(BIOMES[(this.stage - 1) % BIOMES.length].ground);
    const rock = new THREE.Color(0x475569);
    const cTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const ax = Math.abs(lx);
      let y = -0.22;
      if (ax > 11.5) {
        const t = Math.min(1, (ax - 11.5) / 22);
        const sm = t * t * (3 - 2 * t);
        y += sm * 7.5 + Math.sin((zMid + lz) * 0.11 + lx * 0.2) * 0.65 * sm;
        cTmp.copy(grass).lerp(rock, sm * 0.55);
      } else {
        cTmp.copy(grass);
      }
      pos.setY(i, y);
      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.sharedMats.valley);
    mesh.receiveShadow = true;
    mesh.userData.disposeGeo = true;
    return mesh;
  }

  buildTracksAhead(targetZ) {
    while (this.nextSpawnZ > targetZ) {
      const zMid = this.nextSpawnZ - SEG_LEN / 2;

      const segGroup = new THREE.Group();
      segGroup.position.set(0, 0, zMid);
      segGroup.add(this.buildContouredValleyMesh(zMid));

      const ballast = new THREE.Mesh(this.sharedGeos.ballast, this.sharedMats.ballast);
      ballast.position.y = -0.05;
      ballast.receiveShadow = true;
      segGroup.add(ballast);

      for (const tx of TRACK_X) {
        for (const rx of [-0.95, 0.95]) {
          const rail = new THREE.Mesh(this.sharedGeos.rail, this.sharedMats.rail);
          rail.position.set(tx + rx, 0.16, 0);
          segGroup.add(rail);
        }
        const wire = new THREE.Mesh(this.sharedGeos.wire, this.sharedMats.wire);
        wire.position.set(tx, 6.2, 0);
        segGroup.add(wire);

        for (let t = -SEG_LEN / 2 + 1; t < SEG_LEN / 2; t += 2.3) {
          const tie = new THREE.Mesh(this.sharedGeos.tie, this.sharedMats.tie);
          tie.position.set(tx, 0.1, t);
          segGroup.add(tie);
        }
      }

      if (Math.abs(Math.round(zMid / SEG_LEN)) % 3 === 0) {
        for (const px of [-8.6, 8.6]) {
          const pole = new THREE.Mesh(this.sharedGeos.pole, this.sharedMats.pole);
          pole.position.set(px, 4.0, 0);
          segGroup.add(pole);
        }
        const arm = new THREE.Mesh(this.sharedGeos.crossArm, this.sharedMats.pole);
        arm.position.set(0, 7.9, 0);
        segGroup.add(arm);
      }

      for (const side of [-1, 1]) {
        if (Math.random() < 0.78) {
          const tree = new THREE.Group();
          const trunk = new THREE.Mesh(this.sharedGeos.trunk, this.sharedMats.trunk);
          trunk.position.y = 1.4;
          const c1 = new THREE.Mesh(this.sharedGeos.cone1, this.sharedMats.leaf1);
          c1.position.y = 3.2;
          const c2 = new THREE.Mesh(this.sharedGeos.cone2, this.sharedMats.leaf2);
          c2.position.y = 4.6;
          tree.add(trunk, c1, c2);
          tree.position.set(side * (16 + Math.random() * 14), 1.4, (Math.random() - 0.5) * 6);
          tree.scale.setScalar(0.85 + Math.random() * 0.65);
          segGroup.add(tree);
        }
      }

      this.scene.add(segGroup);
      this.segments.push(segGroup);

      // Crossover switches every ~32m for responsive track changes
      const distAhead = -zMid;
      if (distAhead > 28 && Math.abs(distAhead % 32) < SEG_LEN * 0.6) {
        if (!this.switches.some((sw) => Math.abs(sw.startZ - zMid) < 22)) {
          this.spawnCrossoverSwitch(zMid, 16);
        }
      }

      // Steel Truss River Bridge every 180m
      if (distAhead > 100 && Math.abs(distAhead % 180) < SEG_LEN * 0.6 && !this.stations.some((s) => Math.abs(s.z - zMid) < 40)) {
        const river = new THREE.Mesh(new THREE.PlaneGeometry(82, 16), this.sharedMats.river);
        river.rotation.x = -Math.PI / 2;
        river.position.set(0, -0.45, 0);
        segGroup.add(river);
        for (const bx of [-8.8, 8.8]) {
          const girder = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, SEG_LEN), this.sharedMats.bridgeSteel);
          girder.position.set(bx, 1.1, 0);
          segGroup.add(girder);
        }
      }

      const stationIdx = Math.floor(distAhead / 320);
      if (
        stationIdx >= 1 &&
        Math.abs(distAhead - stationIdx * 320) < SEG_LEN * 0.6 &&
        !this.stations.some((s) => Math.abs(s.z - zMid) < 40)
      ) {
        const isFinal = this.mode === 'career' && distAhead >= this.targetDistance - 60;
        const stName = STATION_NAMES[stationIdx % STATION_NAMES.length];
        this.spawnStationAt(zMid, stName, isFinal);
      }

      const nearStation = this.stations.some((s) => Math.abs(s.z - zMid) < 42);
      if (!nearStation && zMid < -55 && (this.mode === 'endless' || -zMid < this.targetDistance - 45)) {
        const roll = Math.random();
        if (roll < 0.24) {
          const lane = Math.random() < 0.5 ? 0 : 1;
          const colorChoices = [0x2563eb, 0x16a34a, 0x9333ea, 0xea580c];
          const unit = this.createTrainUnit(colorChoices[Math.floor(Math.random() * colorChoices.length)], true);
          unit.group.rotation.y = Math.PI;
          unit.group.position.set(TRACK_X[lane], 0, zMid);
          this.scene.add(unit.group);
          this.oncoming.push({ mesh: unit.group, lane, x: TRACK_X[lane], z: zMid, speed: 14 + this.stage * 2, hit: false });
        } else if (roll < 0.42) {
          const lane = Math.floor(Math.random() * 3);
          const bg = new THREE.Group();
          const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.5), this.sharedMats.barrier);
          bar.position.y = 0.75;
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.35, 0.54), this.sharedMats.barrierStripe);
          stripe.position.y = 0.95;
          const redLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), this.sharedMats.sigRed);
          redLamp.position.set(0, 1.85, 0);
          bg.add(bar, stripe, redLamp);
          bg.position.set(TRACK_X[lane], 0, zMid);
          this.scene.add(bg);
          this.barriers.push({ mesh: bg, lane, x: TRACK_X[lane], z: zMid, hit: false });
        } else if (roll < 0.72) {
          const lane = Math.floor(Math.random() * 3);
          const isTurbo = Math.random() < 0.25;
          const mesh = isTurbo
            ? new THREE.Mesh(this.sharedGeos.turbo, this.sharedMats.turbo)
            : new THREE.Mesh(this.sharedGeos.coin, this.sharedMats.coin);
          mesh.position.set(TRACK_X[lane], 1.2, zMid);
          this.scene.add(mesh);
          this.pickups.push({ mesh, x: TRACK_X[lane], z: zMid, type: isTurbo ? 'turbo' : 'coin', taken: false });
        }
      }

      if (this.mode === 'career' && -zMid >= this.targetDistance && !this.stations.some((s) => s.isFinal)) {
        this.spawnStationAt(-this.targetDistance, `${STATION_NAMES[this.stage % STATION_NAMES.length]} (TERMINAL)`, true);
      }

      this.nextSpawnZ -= SEG_LEN;
    }

    const cutoff = this.trainZ + 65;
    this.segments = this.segments.filter((m) => {
      if (m.position.z > cutoff) {
        this.scene.remove(m);
        m.traverse((c) => {
          if (c.isMesh && c.userData?.disposeGeo) c.geometry?.dispose();
        });
        return false;
      }
      return true;
    });
    this.switches = this.switches.filter((sw) => {
      if (sw.endZ > cutoff) { this.scene.remove(sw.mesh); return false; }
      return true;
    });
    this.stations = this.stations.filter((s) => {
      if (s.z > cutoff + 25) { this.scene.remove(s.mesh); return false; }
      return true;
    });
    this.oncoming = this.oncoming.filter((o) => {
      if (o.z > cutoff) { this.scene.remove(o.mesh); return false; }
      return true;
    });
    this.barriers = this.barriers.filter((b) => {
      if (b.z > cutoff) { this.scene.remove(b.mesh); return false; }
      return true;
    });
    this.pickups = this.pickups.filter((p) => {
      if (p.z > cutoff) { this.scene.remove(p.mesh); return false; }
      return true;
    });
  }

  toggleCamera() {
    this.camMode = (this.camMode + 1) % 3;
    const names = ['Chase Cam', 'Driver Cab View', 'Express Side Cam'];
    this.callbacks.onNotice?.(`📷 ${names[this.camMode]}`);
  }

  switchLane(dir) {
    if (!this.running || this.crashTimer > 0 || this.boardingState || this.approachingStation) return;
    if (this.waitingForInput) {
      this.waitingForInput = false;
      this.speed = 18;
    }
    const targetLane = Math.max(0, Math.min(2, this.laneIdx + dir));
    if (targetLane === this.laneIdx) return;

    const nearSwitch = this.switches.find((sw) => !sw.triggered && this.trainZ <= sw.startZ + 26 && this.trainZ >= sw.endZ + 2);
    if (nearSwitch && !this.activeSwitch) {
      nearSwitch.triggered = true;
      this.activeSwitch = {
        fromX: TRACK_X[this.laneIdx],
        toX: TRACK_X[targetLane],
        startZ: this.trainZ,
        endZ: this.trainZ - 16,
        toLane: targetLane,
      };
      this.queuedSwitchDir = 0;
      sound.uiClick();
    } else {
      this.queuedSwitchDir = dir;
      sound.uiClick();
      this.callbacks.onNotice?.(`🔀 Switch Queued (${dir < 0 ? 'LEFT' : 'RIGHT'})`);
    }
  }

  setInput(key, val) {
    if (key in this.keys) {
      this.keys[key] = !!val;
      if (val && this.running && this.waitingForInput) {
        this.waitingForInput = false;
        this.speed = 18;
        this.invulnTimer = 0.8;
        this.emitHud();
      }
    }
  }

  spawnSmoke(x, y, z, isSpark = false) {
    if (this.particles.length > 20) return;
    const m = new THREE.Mesh(this.sharedGeos.smoke, isSpark ? this.sharedMats.spark : this.sharedMats.smoke);
    m.position.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
    this.scene.add(m);
    this.particles.push({ mesh: m, vy: 2.0 + Math.random() * 1.5, life: 0.35 });
  }

  emitHud() {
    let stationBanner = '';
    let stationBraking = false;
    if (this.approachingStation) {
      const d = Math.max(0, Math.round(this.trainZ - this.approachingStation.z));
      stationBraking = this.approachingStation.isFinal || this.keys.down || this.speed < 24;
      stationBanner = stationBraking
        ? `✓ BRAKING FOR ${this.approachingStation.name} (${d}m)`
        : `🚉 ${this.approachingStation.name} (${d}m) — HOLD S / ▼ TO BRAKE!`;
    } else if (this.boardingState) {
      stationBanner = `👥 BOARDING AT ${this.boardingState.station.name}...`;
      stationBraking = true;
    }

    this.callbacks.onHudUpdate?.({
      waitingStart: this.waitingForInput,
      boarding: !!this.boardingState,
      stationBanner,
      stationBraking,
      trackNum: this.laneIdx + 1,
      queuedDir: this.queuedSwitchDir,
      speed: Math.round(this.speed * 3.6),
      distance: Math.round(this.distance),
      targetDistance: this.targetDistance,
      pct: this.mode === 'endless' ? 100 : Math.min(100, Math.round((this.distance / this.targetDistance) * 100)),
      score: Math.round(this.score),
      coins: this.coins,
      passengers: this.passengersBoarded,
      lives: this.lives,
      turbo: Math.round(this.turbo),
      stage: this.stage,
      mode: this.mode,
    });
  }

  triggerCrash(reason = 'Train collision!') {
    if (this.invulnTimer > 0 || this.crashTimer > 0) return;
    sound.hit();
    this.lives -= 1;
    this.crashTimer = 1.15;
    this.crashReason = reason;
    this.cameraShake = 0.65;
    this.speed = Math.max(6, this.speed * 0.45);
    this.flameMesh.visible = false;

    for (let i = 0; i < 12; i++) this.spawnSmoke(this.trainX, 1.5, this.trainZ - 3.5, true);
    if (this.lives > 0) {
      this.callbacks.onNotice?.(`💥 Collision! ${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left!`);
    }
  }

  updateDoors(dt, open) {
    const target = open ? 0.85 : 0;
    this.doorOpenAmt += (target - this.doorOpenAmt) * Math.min(1, dt * 6);
    for (const d of this.coachDoors) {
      const dir = d.userData.baseZ > 0 ? 1 : -1;
      d.position.z = d.userData.baseZ + dir * this.doorOpenAmt;
    }
  }

  update(dt) {
    if (!this.running) return;
    if (this.waitingForInput) {
      this.trainGroup.position.set(this.trainX, 0, this.trainZ);
      return;
    }

    if (this.boardingState) {
      const bs = this.boardingState;
      bs.timer += dt;
      this.speed = 0;
      this.updateDoors(dt, true);

      const prog = Math.min(1, bs.timer / bs.duration);
      for (const bp of bs.station.boardingPassengers) {
        if (!bp.boarded) {
          bp.mesh.position.x += (bp.targetX - bp.mesh.position.x) * Math.min(1, dt * 1.9);
          bp.mesh.position.y = 1.1 + Math.abs(Math.sin(bs.timer * 10 + bp.startZ)) * 0.08;
          if (bp.mesh.position.x < 5.7) {
            bp.boarded = true;
            bp.mesh.visible = false;
          }
        }
      }
      for (const ap of bs.station.alightingPassengers) {
        ap.mesh.visible = true;
        ap.mesh.position.x += (ap.targetX - ap.mesh.position.x) * Math.min(1, dt * 1.6);
        ap.mesh.position.y = 1.1 + Math.abs(Math.sin(bs.timer * 10 + ap.startX)) * 0.08;
      }

      if (prog >= 1) {
        bs.station.serviced = true;
        this.passengersBoarded += 12;
        this.score += 300;
        sound.powerup();
        if (bs.station.isFinal) {
          this.boardingState = null;
          this.running = false;
          sound.win();
          this.callbacks.onGameOver?.({
            won: true,
            reason: `Arrived at ${bs.station.name}! 12 Boarded 🚉`,
            score: Math.round(this.score + this.lives * 200),
            distance: Math.round(this.distance),
            coins: this.coins,
            stage: this.stage,
          });
          return;
        }
        this.callbacks.onNotice?.(`🔔 All Aboard at ${bs.station.name}! (+12 Passengers, +300 pts)`);
        this.boardingState = null;
        this.speed = 16;
      }
      this.emitHud();
      return;
    }

    this.updateDoors(dt, false);

    if (this.crashTimer > 0) {
      this.crashTimer = Math.max(0, this.crashTimer - dt);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 0.9);
      this.trainZ -= this.speed * dt;
      this.speed = Math.max(0, this.speed - 18 * dt);
      this.trainGroup.position.set(this.trainX, 0, this.trainZ);
      this.trainGroup.rotation.z = Math.sin(this.crashTimer * 18) * 0.14;
      if (Math.random() < 0.55) this.spawnSmoke(this.trainX, 1.8, this.trainZ - 3, true);

      if (this.crashTimer <= 0) {
        this.trainGroup.rotation.z = 0;
        if (this.lives <= 0) {
          this.running = false;
          this.callbacks.onGameOver?.({
            won: false,
            reason: this.crashReason,
            score: Math.round(this.score),
            distance: Math.round(this.distance),
            coins: this.coins,
            stage: this.stage,
          });
          return;
        }
        this.speed = 18;
        this.invulnTimer = 1.6;
      }
      this.emitHud();
      return;
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    // Station Approach, Manual Braking Check & Auto-Stop on Final Terminal
    for (const st of this.stations) {
      if (st.serviced) continue;
      const distToStation = this.trainZ - st.z;
      if (distToStation < 60 && distToStation > 0 && !st.announced) {
        st.announced = true;
        this.callbacks.onNotice?.(`🚉 ${st.name} Ahead! Hold S / ↓ to Brake at Platform!`);
      }
      if (distToStation < 28 && distToStation > -2) {
        this.approachingStation = st;
        if (this.laneIdx !== 2 && !this.activeSwitch) {
          this.activeSwitch = {
            fromX: this.trainX,
            toX: TRACK_X[2],
            startZ: this.trainZ,
            endZ: st.z + 10,
            toLane: 2,
          };
        }
        break;
      }
    }

    if (this.approachingStation) {
      const st = this.approachingStation;
      const distLeft = this.trainZ - st.z;
      if (st.isFinal || this.keys.down || this.speed < 24) {
        // Player braked (or final terminal): smooth deceleration into Stop Zone!
        const targetApproachSpd = Math.max(4, distLeft * 1.15);
        this.speed += (targetApproachSpd - this.speed) * Math.min(1, dt * 4.5);
        this.flameMesh.visible = false;
        if (distLeft <= 2.2) {
          this.speed = 0;
          this.activeSwitch = null;
          this.laneIdx = 2;
          this.trainX = TRACK_X[2];
          this.yaw = 0;
          this.boardingState = { station: st, timer: 0, duration: 2.8 };
          this.approachingStation = null;
          sound.uiClick();
          this.callbacks.onNotice?.(`🚉 Perfect Stop at ${st.name}! Doors Opening...`);
        }
      } else if (distLeft < -8) {
        // Overshot intermediate station at high speed!
        st.serviced = true;
        this.approachingStation = null;
        this.callbacks.onNotice?.(`⚠️ Overshot ${st.name}! Brake with S / ↓ next time!`);
      }
    } else {
      const wantBoost = this.keys.boost && this.turbo > 4;
      this.boosting = wantBoost;
      if (wantBoost) this.turbo = Math.max(0, this.turbo - 26 * dt);
      else this.turbo = Math.min(100, this.turbo + 6 * dt);
      this.flameMesh.visible = wantBoost;

      const maxSpd = wantBoost ? 58 : 42 + Math.min(12, this.stage * 1.5);
      if (this.keys.up || wantBoost) {
        this.speed = Math.min(maxSpd, this.speed + (wantBoost ? 30 : 18) * dt);
      } else if (this.keys.down) {
        this.speed = Math.max(0, this.speed - 32 * dt);
      } else {
        this.speed = Math.max(20, this.speed - 3 * dt);
      }
    }

    this.trainZ -= this.speed * dt;
    this.distance = Math.max(0, -this.trainZ);
    this.score += this.speed * dt * 0.75;

    if (this.queuedSwitchDir !== 0 && !this.activeSwitch) {
      const sw = this.switches.find((s) => !s.triggered && this.trainZ <= s.startZ && this.trainZ >= s.endZ);
      if (sw) {
        const targetLane = Math.max(0, Math.min(2, this.laneIdx + this.queuedSwitchDir));
        if (targetLane !== this.laneIdx) {
          sw.triggered = true;
          this.activeSwitch = {
            fromX: TRACK_X[this.laneIdx],
            toX: TRACK_X[targetLane],
            startZ: sw.startZ,
            endZ: sw.endZ,
            toLane: targetLane,
          };
          sound.uiClick();
        }
        this.queuedSwitchDir = 0;
      }
    }

    if (this.activeSwitch) {
      const sw = this.activeSwitch;
      const span = Math.max(1, sw.startZ - sw.endZ);
      const t = Math.max(0, Math.min(1, (sw.startZ - this.trainZ) / span));
      const smooth = t * t * (3 - 2 * t);
      this.trainX = sw.fromX + (sw.toX - sw.fromX) * smooth;
      const dirSign = sw.toX > sw.fromX ? -1 : 1;
      this.yaw = Math.sin(t * Math.PI) * dirSign * 0.24;
      this.roll = Math.sin(t * Math.PI) * dirSign * 0.04;
      if (t >= 1) {
        this.laneIdx = sw.toLane;
        this.trainX = TRACK_X[this.laneIdx];
        this.yaw = 0;
        this.roll = 0;
        this.activeSwitch = null;
      }
    } else {
      const dx = TRACK_X[this.laneIdx] - this.trainX;
      this.trainX += dx * Math.min(1, dt * 8);
      this.yaw += (0 - this.yaw) * Math.min(1, dt * 10);
      this.roll += (0 - this.roll) * Math.min(1, dt * 10);
    }

    this.buildTracksAhead(this.trainZ - 260);

    this.trainGroup.position.set(this.trainX, 0, this.trainZ);
    this.trainGroup.rotation.set(0, this.yaw, this.roll);

    this.wheelSpin -= this.speed * dt * 2.4;
    for (const w of this.trainWheels) w.rotation.x = this.wheelSpin;

    if (Math.random() < 0.22) {
      this.spawnSmoke(this.trainX, 3.6, this.trainZ - 1.6, false);
    }

    for (const o of this.oncoming) {
      o.z += o.speed * dt;
      o.mesh.position.z = o.z;
      if (!o.hit && Math.abs(o.x - this.trainX) < 2.0 && o.z > this.trainZ - 7.8 && o.z < this.trainZ + 8.5) {
        o.hit = true;
        this.triggerCrash('Head-on collision with oncoming train!');
      }
    }

    for (const b of this.barriers) {
      if (!b.hit && Math.abs(b.x - this.trainX) < 1.9 && Math.abs(b.z - (this.trainZ - 3.2)) < 2.2) {
        b.hit = true;
        b.mesh.visible = false;
        this.triggerCrash('Smashed into a track barrier!');
      }
    }

    for (const p of this.pickups) {
      if (p.taken) continue;
      p.mesh.rotation.y += dt * 3;
      if (Math.abs(p.x - this.trainX) < 2.1 && Math.abs(p.z - (this.trainZ - 2.5)) < 2.8) {
        p.taken = true;
        p.mesh.visible = false;
        if (p.type === 'coin') {
          this.coins += 1;
          this.score += 50;
          sound.pickup();
        } else {
          this.turbo = Math.min(100, this.turbo + 40);
          this.score += 80;
          sound.nitro();
          this.callbacks.onNotice?.('⚡ Turbo Steam Refill!');
        }
      }
    }

    this.particles = this.particles.filter((pt) => {
      pt.life -= dt;
      if (pt.life <= 0) { this.scene.remove(pt.mesh); return false; }
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += 4 * dt;
      return true;
    });

    if (this.mode === 'career' && this.distance >= this.targetDistance + 25) {
      this.running = false;
      sound.win();
      this.callbacks.onGameOver?.({
        won: true,
        reason: `Stage ${this.stage} Complete! 🚉`,
        score: Math.round(this.score + this.lives * 200),
        distance: Math.round(this.distance),
        coins: this.coins,
        stage: this.stage,
      });
    }

    this.emitHud();
  }

  updateCamera(dt) {
    const targetFov = this.boosting ? 70 : 58;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    const sx = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const sy = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;

    if (this.boardingState) {
      this.camera.position.lerp(new THREE.Vector3(this.trainX * 0.7 + 4.8 + sx, 4.9 + sy, this.trainZ + 13.5), Math.min(1, dt * 8));
      this.camera.lookAt(this.trainX * 0.75, 1.85, this.trainZ - 2);
    } else if (this.camMode === 1) {
      // Driver Cab View
      this.camera.position.set(this.trainX + sx, 2.75 + sy, this.trainZ - 3.95);
      this.camera.lookAt(this.trainX, 2.1, this.trainZ - 30);
    } else if (this.camMode === 2) {
      // Express Side Angle
      this.camera.position.lerp(new THREE.Vector3(this.trainX * 0.7 + 6.8 + sx, 4.4 + sy, this.trainZ + 9.0), Math.min(1, dt * 8));
      this.camera.lookAt(this.trainX, 1.8, this.trainZ - 8);
    } else {
      // Default Centered Chase View
      this.camera.position.lerp(new THREE.Vector3(this.trainX * 0.94 + sx, 5.75 + sy, this.trainZ + 13.2), Math.min(1, dt * 8));
      this.camera.lookAt(this.trainX * 0.85, 1.9, this.trainZ - 22);
    }

    this.skyDome.position.copy(this.camera.position);
    this.horizonGroup.position.set(this.trainX, -12, this.trainZ);
    this.sunLight.position.set(this.trainX + 35, 65, this.trainZ + 20);
    this.sunLight.target.position.set(this.trainX, 0, this.trainZ - 20);
    this.sunGroup.position.set(this.trainX + 38, 42, this.trainZ - 230);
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
