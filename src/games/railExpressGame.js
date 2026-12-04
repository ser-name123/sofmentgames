import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const TRACK_X = [-5.2, 0, 5.2];
const SEG_LEN = 14;

const BIOMES = [
  { name: 'Alpine Pass', skyTop: '#0f2038', skyMid: '#3a608a', skyHoriz: '#f4a261', fog: 0x455a70, ground: '#3e4a35', sun: 0xffd180 },
  { name: 'Canyon Express', skyTop: '#1b0f1e', skyMid: '#703247', skyHoriz: '#eb6e50', fog: 0x5c3631, ground: '#593c2a', sun: 0xff925c },
  { name: 'Midnight Rail', skyTop: '#080c1c', skyMid: '#1f254d', skyHoriz: '#818cf8', fog: 0x202447, ground: '#2a333d', sun: 0xc084fc },
];

function createBallastTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#47433e';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const v = 50 + Math.floor(Math.random() * 65);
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

function createSkyTexture(biome) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, biome.skyTop);
  grad.addColorStop(0.4, biome.skyMid);
  grad.addColorStop(0.65, biome.skyHoriz);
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
    this.targetDistance = 900;
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.turbo = 100;
    this.boosting = false;
    this.invulnTimer = 0;
    this.crashTimer = 0;
    this.crashReason = '';
    this.cameraShake = 0;

    this.laneIdx = 1; // 0: left, 1: center, 2: right
    this.trainX = TRACK_X[1];
    this.trainZ = 0;
    this.speed = 0;
    this.roll = 0;
    this.wheelSpin = 0;

    this.keys = { up: false, down: false, boost: false };

    this.segments = [];
    this.oncoming = [];
    this.barriers = [];
    this.pickups = [];
    this.scenery = [];
    this.particles = [];
    this.stationMesh = null;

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

    this.sharedMats = {
      ballast: new THREE.MeshStandardMaterial({ map: this.ballastTex, roughness: 0.94 }),
      ground: new THREE.MeshStandardMaterial({ color: 0x3b4a33, roughness: 0.95 }),
      rail: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }),
      tie: new THREE.MeshStandardMaterial({ color: 0x4a2e19, roughness: 0.92 }),
      pole: new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x3e2514, roughness: 0.95 }),
      leaf1: new THREE.MeshStandardMaterial({ color: 0x183a2c, roughness: 0.88, flatShading: true }),
      leaf2: new THREE.MeshStandardMaterial({ color: 0x24523c, roughness: 0.86, flatShading: true }),
      barrier: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.4 }),
      barrierStripe: new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
      coin: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.45, metalness: 0.88, roughness: 0.16 }),
      turbo: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8, metalness: 0.65, roughness: 0.2 }),
      smoke: new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 }),
    };

    this.sharedGeos = {
      ballast: new THREE.BoxGeometry(16.5, 0.4, SEG_LEN + 0.2),
      ground: new THREE.PlaneGeometry(76, SEG_LEN + 0.2),
      rail: new THREE.BoxGeometry(0.14, 0.14, SEG_LEN + 0.2),
      tie: new THREE.BoxGeometry(2.5, 0.1, 0.28),
      pole: new THREE.CylinderGeometry(0.1, 0.12, 6.2, 7),
      crossArm: new THREE.BoxGeometry(16, 0.12, 0.14),
      trunk: new THREE.CylinderGeometry(0.22, 0.36, 2.8, 7),
      cone1: new THREE.ConeGeometry(2.2, 2.8, 7),
      cone2: new THREE.ConeGeometry(1.6, 2.4, 7),
      coin: new THREE.TorusGeometry(0.45, 0.1, 10, 20),
      turbo: new THREE.OctahedronGeometry(0.55, 0),
      smoke: new THREE.DodecahedronGeometry(0.28, 0),
    };
    this.sharedGeos.ground.rotateX(-Math.PI / 2);
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(BIOMES[0].fog, 0.0058);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 420);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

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
    const sc = 36;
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

  createTrainUnit(bodyColor = 0xef4444, stripeColor = 0xfacc15, isLocomotive = true) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.9, roughness: 0.1 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, metalness: 0.3, roughness: 0.35 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });

    // Undercarriage
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 7.6), darkMat);
    chassis.position.y = 0.65;
    chassis.castShadow = true;
    g.add(chassis);

    // Steel Wheels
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

    // Main Body
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.05, 7.2), bodyMat);
    hull.position.y = 1.88;
    hull.castShadow = true;
    g.add(hull);

    // Side Accent Stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.32, 7.25), stripeMat);
    stripe.position.y = 1.55;
    g.add(stripe);

    // Roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 6.8), darkMat);
    roof.position.y = 3.0;
    g.add(roof);

    if (isLocomotive) {
      // Aerodynamic Nose Cone
      const nose = new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.45, 1.25), bodyMat);
      nose.position.set(0, 1.45, -3.95);
      nose.rotation.x = 0.22;
      nose.castShadow = true;
      g.add(nose);

      // Windshield
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 0.16), glassMat);
      windshield.position.set(0, 2.38, -3.6);
      windshield.rotation.x = -0.22;
      g.add(windshield);

      // Twin Glowing Headlights
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const lx of [-0.72, 0.72]) {
        const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), lightMat);
        hl.rotation.x = Math.PI / 2;
        hl.position.set(lx, 1.25, -4.55);
        g.add(hl);
      }

      // Smokestack / Exhaust Vent
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 10), darkMat);
      stack.position.set(0, 3.28, -1.6);
      g.add(stack);
    } else {
      // Passenger Windows along sides
      for (const wz of [-2.2, -0.7, 0.8, 2.3]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.62, 0.95), glassMat);
        win.position.set(0, 2.15, wz);
        g.add(win);
      }
    }

    return { group: g, wheels };
  }

  buildPlayerTrain() {
    this.trainGroup = new THREE.Group();
    const loco = this.createTrainUnit(0xdc2626, 0xfacc15, true);
    const coach = this.createTrainUnit(0xe2e8f0, 0xdc2626, false);
    coach.group.position.z = 8.4;

    this.trainWheels = [...loco.wheels, ...coach.wheels];
    this.trainGroup.add(loco.group, coach.group);

    // Turbo Exhaust Flame
    this.flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.1, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.flameMesh.position.set(0, 3.9, -1.6);
    this.flameMesh.visible = false;
    this.trainGroup.add(this.flameMesh);

    this.scene.add(this.trainGroup);
  }

  clearWorld() {
    for (const m of this.segments) this.scene.remove(m);
    for (const o of this.oncoming) this.scene.remove(o.mesh);
    for (const b of this.barriers) this.scene.remove(b.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    for (const s of this.scenery) this.scene.remove(s);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    if (this.stationMesh) { this.scene.remove(this.stationMesh); this.stationMesh = null; }
    this.segments = [];
    this.oncoming = [];
    this.barriers = [];
    this.pickups = [];
    this.scenery = [];
    this.particles = [];
  }

  startMatch(mode = 'career', stage = 1) {
    this.mode = mode;
    this.stage = stage;
    this.running = true;
    this.waitingForInput = true;
    this.keys = { up: false, down: false, boost: false };

    this.distance = 0;
    this.targetDistance = mode === 'endless' ? 999999 : 850 + (stage - 1) * 300;
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.turbo = 100;
    this.invulnTimer = 0;
    this.crashTimer = 0;
    this.cameraShake = 0;

    this.laneIdx = 1;
    this.trainX = TRACK_X[1];
    this.trainZ = 0;
    this.speed = 0;
    this.roll = 0;

    const biome = BIOMES[(stage - 1) % BIOMES.length];
    this.scene.fog = new THREE.FogExp2(biome.fog, 0.0058);
    this.sharedMats.ground.color.set(biome.ground);
    this.skyMat.map = createSkyTexture(biome);
    this.skyMat.needsUpdate = true;
    this.sunHalo.material.color.setHex(biome.sun);

    this.clearWorld();
    this.nextSpawnZ = 28;
    this.buildTracksAhead(-280);
    this.trainGroup.position.set(this.trainX, 0, this.trainZ);
    this.trainGroup.rotation.set(0, 0, 0);
    this.emitHud();
  }

  buildTracksAhead(targetZ) {
    while (this.nextSpawnZ > targetZ) {
      const zMid = this.nextSpawnZ - SEG_LEN / 2;

      const segGroup = new THREE.Group();
      segGroup.position.set(0, 0, zMid);

      const ground = new THREE.Mesh(this.sharedGeos.ground, this.sharedMats.ground);
      ground.position.y = -0.18;
      ground.receiveShadow = true;
      segGroup.add(ground);

      const ballast = new THREE.Mesh(this.sharedGeos.ballast, this.sharedMats.ballast);
      ballast.position.y = -0.05;
      ballast.receiveShadow = true;
      segGroup.add(ballast);

      // 3 Parallel Tracks (Sleepers + Steel Rails)
      for (const tx of TRACK_X) {
        for (const rx of [-0.95, 0.95]) {
          const rail = new THREE.Mesh(this.sharedGeos.rail, this.sharedMats.rail);
          rail.position.set(tx + rx, 0.16, 0);
          segGroup.add(rail);
        }
        for (let t = -SEG_LEN / 2 + 1; t < SEG_LEN / 2; t += 2.3) {
          const tie = new THREE.Mesh(this.sharedGeos.tie, this.sharedMats.tie);
          tie.position.set(tx, 0.1, t);
          segGroup.add(tie);
        }
      }

      // Overhead Catenary Gantry every 2nd segment
      if (Math.abs(Math.round(zMid / SEG_LEN)) % 2 === 0) {
        for (const px of [-8.4, 8.4]) {
          const pole = new THREE.Mesh(this.sharedGeos.pole, this.sharedMats.pole);
          pole.position.set(px, 3.0, 0);
          pole.castShadow = true;
          segGroup.add(pole);
        }
        const arm = new THREE.Mesh(this.sharedGeos.crossArm, this.sharedMats.pole);
        arm.position.set(0, 5.8, 0);
        segGroup.add(arm);
      }

      // Pine Trees along valley sides
      for (const side of [-1, 1]) {
        if (Math.random() < 0.85) {
          const tree = new THREE.Group();
          const trunk = new THREE.Mesh(this.sharedGeos.trunk, this.sharedMats.trunk);
          trunk.position.y = 1.4;
          const c1 = new THREE.Mesh(this.sharedGeos.cone1, this.sharedMats.leaf1);
          c1.position.y = 3.2;
          const c2 = new THREE.Mesh(this.sharedGeos.cone2, this.sharedMats.leaf2);
          c2.position.y = 4.6;
          tree.add(trunk, c1, c2);
          tree.position.set(side * (11.5 + Math.random() * 14), -0.2, (Math.random() - 0.5) * 6);
          tree.scale.setScalar(0.85 + Math.random() * 0.6);
          segGroup.add(tree);
        }
      }

      this.scene.add(segGroup);
      this.segments.push(segGroup);

      // Gameplay Obstacles & Pickups ahead of starting zone
      if (zMid < -45 && (this.mode === 'endless' || -zMid < this.targetDistance - 45)) {
        const roll = Math.random();
        if (roll < 0.28) {
          // Oncoming Express Train on 1 or 2 lanes (always leave at least 1 clear lane!)
          const lane = Math.floor(Math.random() * 3);
          const colorChoices = [0x2563eb, 0x16a34a, 0x9333ea, 0xea580c];
          const unit = this.createTrainUnit(colorChoices[Math.floor(Math.random() * colorChoices.length)], 0xffffff, true);
          unit.group.rotation.y = Math.PI; // Facing toward player!
          unit.group.position.set(TRACK_X[lane], 0, zMid);
          this.scene.add(unit.group);
          this.oncoming.push({ mesh: unit.group, lane, x: TRACK_X[lane], z: zMid, speed: 14 + this.stage * 2.2, hit: false });
        } else if (roll < 0.46) {
          // Red/Yellow Track Barrier
          const lane = Math.floor(Math.random() * 3);
          const bg = new THREE.Group();
          const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.5), this.sharedMats.barrier);
          bar.position.y = 0.75;
          bar.castShadow = true;
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.35, 0.54), this.sharedMats.barrierStripe);
          stripe.position.y = 0.95;
          bg.add(bar, stripe);
          bg.position.set(TRACK_X[lane], 0, zMid);
          this.scene.add(bg);
          this.barriers.push({ mesh: bg, lane, x: TRACK_X[lane], z: zMid, hit: false });
        } else if (roll < 0.75) {
          // Tokens or Turbo Orb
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

      // Station Platform Finish Gate
      if (this.mode === 'career' && !this.stationMesh && -zMid >= this.targetDistance) {
        const sz = -this.targetDistance;
        const st = new THREE.Group();
        const platMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 });
        for (const sx of [-9.5, 9.5]) {
          const plat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 24), platMat);
          plat.position.set(sx, 0.55, 0);
          st.add(plat);
        }
        const arch = new THREE.Mesh(new THREE.BoxGeometry(22, 1.8, 2.2), roofMat);
        arch.position.set(0, 6.2, 0);
        st.add(arch);
        st.position.set(0, 0, sz);
        this.scene.add(st);
        this.stationMesh = st;
      }

      this.nextSpawnZ -= SEG_LEN;
    }

    const cutoff = this.trainZ + 55;
    this.segments = this.segments.filter((m) => {
      if (m.position.z > cutoff) { this.scene.remove(m); return false; }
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

  switchLane(dir) {
    if (!this.running || this.crashTimer > 0) return;
    if (this.waitingForInput) {
      this.waitingForInput = false;
      this.speed = 18;
    }
    const next = Math.max(0, Math.min(2, this.laneIdx + dir));
    if (next !== this.laneIdx) {
      this.laneIdx = next;
      sound.uiClick();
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
    if (this.particles.length > 36) return;
    const m = new THREE.Mesh(this.sharedGeos.smoke, isSpark ? this.sharedMats.spark : this.sharedMats.smoke);
    m.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
    this.scene.add(m);
    this.particles.push({ mesh: m, vy: 2.2 + Math.random() * 2, life: 0.5 });
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
      waitingStart: this.waitingForInput,
      speed: Math.round(this.speed * 3.6),
      distance: Math.round(this.distance),
      targetDistance: this.targetDistance,
      pct: this.mode === 'endless' ? 100 : Math.min(100, Math.round((this.distance / this.targetDistance) * 100)),
      score: Math.round(this.score),
      coins: this.coins,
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

    for (let i = 0; i < 14; i++) this.spawnSmoke(this.trainX, 1.5, this.trainZ - 3.5, true);
    if (this.lives > 0) {
      this.callbacks.onNotice?.(`💥 Collision! ${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left!`);
    }
  }

  update(dt) {
    if (!this.running) return;
    if (this.waitingForInput) {
      this.trainGroup.position.set(this.trainX, 0, this.trainZ);
      return;
    }

    if (this.crashTimer > 0) {
      this.crashTimer = Math.max(0, this.crashTimer - dt);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 0.9);
      this.trainZ -= this.speed * dt;
      this.speed = Math.max(0, this.speed - 18 * dt);
      this.trainGroup.position.set(this.trainX, 0, this.trainZ);
      this.trainGroup.rotation.z = Math.sin(this.crashTimer * 18) * 0.14;
      if (Math.random() < 0.65) this.spawnSmoke(this.trainX, 1.8, this.trainZ - 3, true);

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

    const wantBoost = this.keys.boost && this.turbo > 4;
    this.boosting = wantBoost;
    if (wantBoost) this.turbo = Math.max(0, this.turbo - 26 * dt);
    else this.turbo = Math.min(100, this.turbo + 6 * dt);
    this.flameMesh.visible = wantBoost;

    const maxSpd = wantBoost ? 58 : 42 + Math.min(12, this.stage * 1.5);
    if (this.keys.up || wantBoost) {
      this.speed = Math.min(maxSpd, this.speed + (wantBoost ? 30 : 18) * dt);
    } else if (this.keys.down) {
      this.speed = Math.max(10, this.speed - 28 * dt);
    } else {
      this.speed = Math.max(24, this.speed - 3 * dt);
    }

    const targetX = TRACK_X[this.laneIdx];
    const dx = targetX - this.trainX;
    this.trainX += dx * Math.min(1, dt * 11);
    this.roll += (-dx * 0.045 - this.roll) * Math.min(1, dt * 10);

    this.trainZ -= this.speed * dt;
    this.distance = Math.max(0, -this.trainZ);
    this.score += this.speed * dt * 0.75;

    this.buildTracksAhead(this.trainZ - 260);

    this.trainGroup.position.set(this.trainX, 0, this.trainZ);
    this.trainGroup.rotation.set(0, 0, this.roll);

    this.wheelSpin -= this.speed * dt * 2.4;
    for (const w of this.trainWheels) w.rotation.x = this.wheelSpin;

    if (Math.random() < 0.45) {
      this.spawnSmoke(this.trainX, 3.6, this.trainZ - 1.6, false);
    }

    // Move & check oncoming trains
    for (const o of this.oncoming) {
      o.z += o.speed * dt;
      o.mesh.position.z = o.z;
      if (!o.hit && Math.abs(o.x - this.trainX) < 2.0 && o.z > this.trainZ - 7.8 && o.z < this.trainZ + 8.5) {
        o.hit = true;
        this.triggerCrash('Head-on collision with oncoming train!');
      }
    }

    // Check barriers
    for (const b of this.barriers) {
      if (!b.hit && Math.abs(b.x - this.trainX) < 1.9 && Math.abs(b.z - (this.trainZ - 3.2)) < 2.2) {
        b.hit = true;
        b.mesh.visible = false;
        this.triggerCrash('Smashed into a track barrier!');
      }
    }

    // Check pickups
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
      pt.mesh.scale.multiplyScalar(1 + dt * 1.5);
      return true;
    });

    if (this.mode === 'career' && this.distance >= this.targetDistance) {
      this.running = false;
      sound.win();
      this.callbacks.onGameOver?.({
        won: true,
        reason: `Arrived at Station ${this.stage}! 🚉`,
        score: Math.round(this.score + this.lives * 200),
        distance: Math.round(this.distance),
        coins: this.coins,
        stage: this.stage,
      });
    }

    this.emitHud();
  }

  updateCamera(dt) {
    const targetFov = this.boosting ? 72 : 60;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    const sx = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const sy = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    this.camera.position.lerp(new THREE.Vector3(this.trainX * 0.65 + sx, 5.8 + sy, this.trainZ + 11.5), Math.min(1, dt * 10));
    this.camera.lookAt(this.trainX * 0.5, 2.0, this.trainZ - 18);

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
