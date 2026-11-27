import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const LANE_X = [-6, -2, 2, 6];
const ROAD_HALF_W = 8.5;

const BIOME_ZONES = [
  { name: 'Cyber Downtown', bg: 0x050711, left: 0x00f5d4, right: 0xffb800, arch: 0x38bdf8, sun: 0xff5a36 },
  { name: 'Crimson Sunset', bg: 0x150717, left: 0xf43f5e, right: 0xfbbf24, arch: 0xfb7185, sun: 0xf43f5e },
  { name: 'Emerald Matrix', bg: 0x04120d, left: 0x10b981, right: 0xa3e635, arch: 0x34d399, sun: 0x10b981 },
  { name: 'Hyper Vaporwave', bg: 0x0c0720, left: 0xa855f7, right: 0x38bdf8, arch: 0xc084fc, sun: 0xa855f7 },
];

function createBuildingTexture(accentColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 128, 256);

  // Lit cyber windows grid
  for (let y = 12; y < 244; y += 16) {
    for (let x = 10; x < 116; x += 18) {
      if (Math.random() < 0.58) {
        ctx.fillStyle = Math.random() < 0.7 ? accentColor : '#e2e8f0';
        ctx.globalAlpha = 0.35 + Math.random() * 0.55;
        ctx.fillRect(x, y, 10, 8);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class NeonDriftGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.running = false;
    this.destroyed = false;

    this.score = 0;
    this.distance = 0;
    this.speed = 38;
    this.nitro = 100;
    this.boosting = false;
    this.shieldTimer = 0;

    this.playerX = 0;
    this.targetX = 0;
    this.vx = 0;
    this.steerInput = 0;

    this.traffic = [];
    this.pickups = [];
    this.roadLines = [];
    this.pillars = [];
    this.arches = [];
    this.speedParticles = [];
    this.spawnTimer = 0;
    this.pickupTimer = 0;
    this.currentZoneIdx = 0;

    this._initScene();
    this._initWorld();
    this._initPlayerCar();
    this._bindResize();

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050711);
    this.scene.fog = new THREE.FogExp2(0x050711, 0.0045);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.5, 250);
    this.camera.position.set(0, 3.9, 9.2);
    this.camera.lookAt(0, 1.1, -20);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x0b0e18, 0.9);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffb800, 1.3);
    dir.position.set(16, 30, 14);
    this.scene.add(dir);
  }

  _initWorld() {
    // Glossy wet asphalt highway
    const roadGeo = new THREE.PlaneGeometry(ROAD_HALF_W * 2, 260);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x111522,
      roughness: 0.2,
      metalness: 0.65,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = -90;
    this.scene.add(road);

    // 3D Concrete Side Barriers + Glowing Top Neon Strips
    const barrierGeo = new THREE.BoxGeometry(0.65, 0.9, 260);
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 });
    for (const bx of [-ROAD_HALF_W - 0.3, ROAD_HALF_W + 0.3]) {
      const barrier = new THREE.Mesh(barrierGeo, barrierMat);
      barrier.position.set(bx, 0.45, -90);
      this.scene.add(barrier);
    }

    const railGeo = new THREE.BoxGeometry(0.24, 0.16, 260);
    this.leftRailMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const leftRail = new THREE.Mesh(railGeo, this.leftRailMat);
    leftRail.position.set(-ROAD_HALF_W - 0.12, 0.95, -90);
    this.scene.add(leftRail);

    this.rightRailMat = new THREE.MeshBasicMaterial({ color: 0xffb800 });
    const rightRail = new THREE.Mesh(railGeo, this.rightRailMat);
    rightRail.position.set(ROAD_HALF_W + 0.12, 0.95, -90);
    this.scene.add(rightRail);

    // Dashed lane dividers
    const dashGeo = new THREE.PlaneGeometry(0.22, 4.6);
    this.dashMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 });
    for (let z = 10; z > -210; z -= 11) {
      for (const lx of [-4, 0, 4]) {
        const dash = new THREE.Mesh(dashGeo, this.dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(lx, 0.03, z);
        this.scene.add(dash);
        this.roadLines.push(dash);
      }
    }

    // Lit Cyber Skyscrapers on both sides
    const cyanTex = createBuildingTexture('#00f5d4');
    const amberTex = createBuildingTexture('#ffb800');
    this.leftBuildingMats = [];
    this.rightBuildingMats = [];
    for (let z = 0; z > -210; z -= 15) {
      for (const side of [-1, 1]) {
        const h = 16 + Math.random() * 26;
        const w = 3.5 + Math.random() * 2.5;
        const bGeo = new THREE.BoxGeometry(w, h, w);
        const bMat = new THREE.MeshStandardMaterial({
          map: side === -1 ? cyanTex : amberTex,
          emissiveMap: side === -1 ? cyanTex : amberTex,
          emissive: side === -1 ? 0x00f5d4 : 0xffb800,
          emissiveIntensity: 0.55,
          roughness: 0.4,
        });
        if (side === -1) this.leftBuildingMats.push(bMat);
        else this.rightBuildingMats.push(bMat);
        const p = new THREE.Mesh(bGeo, bMat);
        p.position.set(side * (13.5 + Math.random() * 6), h / 2, z);
        this.scene.add(p);
        this.pillars.push(p);
      }
    }

    // 3D Cyber Highway Gantry Bridges + Street Lamps
    this.archMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 });
    const gantryPostGeo = new THREE.BoxGeometry(0.45, 7.2, 0.45);
    const gantryBeamGeo = new THREE.BoxGeometry(ROAD_HALF_W * 2 + 1.8, 0.55, 0.65);
    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });

    for (let z = -20; z > -210; z -= 42) {
      const gantry = new THREE.Group();
      for (const gx of [-ROAD_HALF_W - 0.6, ROAD_HALF_W + 0.6]) {
        const post = new THREE.Mesh(gantryPostGeo, gantryMat);
        post.position.set(gx, 3.6, 0);
        gantry.add(post);
      }
      const beam = new THREE.Mesh(gantryBeamGeo, gantryMat);
      beam.position.set(0, 7.2, 0);
      gantry.add(beam);

      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2, 0.16, 0.7), this.archMat);
      ledStrip.position.set(0, 6.9, 0);
      gantry.add(ledStrip);

      gantry.position.set(0, 0, z);
      this.scene.add(gantry);
      this.arches.push(gantry);
    }

    // Distant Horizon Cyber Sun
    this.sunMat = new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: 0.28 });
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(28, 40),
      this.sunMat
    );
    sun.position.set(0, 18, -195);
    this.scene.add(sun);

    // High-speed wind/starlight streaks
    const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 2.8);
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 36; i++) {
      const s = new THREE.Mesh(streakGeo, streakMat);
      s.position.set((Math.random() - 0.5) * 24, 1 + Math.random() * 7, -Math.random() * 140);
      this.scene.add(s);
      this.speedParticles.push(s);
    }
  }

  _buildCarMesh(bodyColor, isPlayer = false) {
    const group = new THREE.Group();

    if (!this._carBodyGeo) {
      // Main sculpted supercar lower chassis + flared fenders
      const shape = new THREE.Shape();
      shape.moveTo(-2.26, 0.24);
      shape.lineTo(-2.20, 0.48);
      shape.quadraticCurveTo(-1.65, 0.70, -0.92, 0.74);
      shape.lineTo(-0.30, 1.12);
      shape.quadraticCurveTo(0.12, 1.18, 0.58, 1.10);
      shape.lineTo(1.55, 0.86);
      shape.lineTo(2.22, 0.82);
      shape.lineTo(2.26, 0.32);
      shape.lineTo(2.05, 0.22);
      shape.closePath();

      this._carBodyGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 1.72,
        bevelEnabled: true,
        bevelThickness: 0.18,
        bevelSize: 0.10,
        bevelSegments: 5,
      });
      this._carBodyGeo.rotateY(Math.PI / 2);
      this._carBodyGeo.translate(-0.86, 0, 0);

      // Tapered wrap-around tinted glass canopy
      const glassShape = new THREE.Shape();
      glassShape.moveTo(-0.88, 0.74);
      glassShape.lineTo(-0.28, 1.11);
      glassShape.quadraticCurveTo(0.12, 1.16, 0.54, 1.09);
      glassShape.lineTo(1.18, 0.87);
      glassShape.lineTo(-0.88, 0.74);
      this._carGlassGeo = new THREE.ExtrudeGeometry(glassShape, {
        depth: 1.24,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.05,
        bevelSegments: 4,
      });
      this._carGlassGeo.rotateY(Math.PI / 2);
      this._carGlassGeo.translate(-0.62, 0, 0);
    }

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      emissive: isPlayer ? 0x000000 : bodyColor,
      emissiveIntensity: isPlayer ? 0 : 0.24,
      roughness: 0.14,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const body = new THREE.Mesh(this._carBodyGeo, bodyMat);
    group.add(body);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x050912,
      roughness: 0.04,
      metalness: 0.95,
      clearcoat: 1.0,
    });
    const canopy = new THREE.Mesh(this._carGlassGeo, glassMat);
    group.add(canopy);

    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.35, metalness: 0.6 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.95 });

    // Flared front & rear fender arches
    const archGeo = new THREE.BoxGeometry(0.18, 0.34, 0.92);
    for (const [ax, az] of [[-1.02, 1.32], [1.02, 1.32], [-1.02, -1.36], [1.02, -1.36]]) {
      const arch = new THREE.Mesh(archGeo, bodyMat);
      arch.position.set(ax, 0.56, az);
      group.add(arch);
    }

    // Carbon-fiber front splitter & side skirts
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.07, 0.45), carbonMat);
    splitter.position.set(0, 0.20, -2.14);
    group.add(splitter);
    for (const sx of [-1.04, 1.04]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 2.0), carbonMat);
      skirt.position.set(sx, 0.22, -0.02);
      group.add(skirt);
    }

    // Rear engine bay carbon louvers (4 slats)
    for (let i = 0; i < 4; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.12), carbonMat);
      louver.position.set(0, 0.92 - i * 0.02, 1.25 + i * 0.18);
      louver.rotation.x = -0.15;
      group.add(louver);
    }

    // Rear diffuser fins + quad chrome exhaust tips
    for (const fx of [-0.45, -0.15, 0.15, 0.45]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.28), carbonMat);
      fin.position.set(fx, 0.28, 2.22);
      group.add(fin);
    }
    const exhaustGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.18, 12);
    exhaustGeo.rotateX(Math.PI / 2);
    for (const ex of [-0.55, -0.38, 0.38, 0.55]) {
      const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
      pipe.position.set(ex, 0.34, 2.26);
      group.add(pipe);
    }

    // Side mirrors
    for (const sx of [-1.06, 1.06]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.16), bodyMat);
      mirror.position.set(sx, 0.86, -0.58);
      group.add(mirror);
    }

    // Rear GT Spoiler Wing + dual vertical struts
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.06, 0.36), carbonMat);
    wing.position.set(0, 1.15, 2.0);
    wing.rotation.x = 0.08;
    group.add(wing);
    for (const wx of [-0.55, 0.55]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.18), carbonMat);
      strut.position.set(wx, 0.98, 1.98);
      group.add(strut);
    }

    // Realistic wide tires + 5-spoke alloy rims + brake calipers
    const tireGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.34, 22);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.78 });
    const rimMat = new THREE.MeshStandardMaterial({
      color: isPlayer ? 0x00f5d4 : 0xe2e8f0,
      emissive: isPlayer ? 0x00f5d4 : 0x000000,
      emissiveIntensity: isPlayer ? 0.32 : 0,
      metalness: 0.92,
      roughness: 0.18,
    });
    const rimGeo = new THREE.TorusGeometry(0.25, 0.04, 8, 20);
    const spokeGeo = new THREE.BoxGeometry(0.03, 0.44, 0.04);

    for (const [wx, wz] of [[-1.04, 1.32], [1.04, 1.32], [-1.04, -1.36], [1.04, -1.36]]) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.39, wz);
      group.add(tire);

      const rimGroup = new THREE.Group();
      rimGroup.position.set(wx + (wx > 0 ? 0.18 : -0.18), 0.39, wz);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.y = Math.PI / 2;
      rimGroup.add(rim);
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(spokeGeo, chromeMat);
        spoke.rotation.x = (s * Math.PI) / 3;
        rimGroup.add(spoke);
      }
      group.add(rimGroup);
    }

    // Twin sleek LED tail-light strips + center brake light
    const tailMat = new THREE.MeshBasicMaterial({ color: isPlayer ? 0xff4520 : 0xff1e42 });
    for (const tx of [-0.62, 0.62]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.1), tailMat);
      tail.position.set(tx, 0.69, 2.26);
      group.add(tail);
    }

    // Dual headlights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    for (const hx of [-0.66, 0.66]) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.1), headMat);
      head.position.set(hx, 0.48, -2.22);
      group.add(head);
    }

    // Neon underglow
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 4.7),
      new THREE.MeshBasicMaterial({
        color: isPlayer ? 0x00f5d4 : bodyColor,
        transparent: true,
        opacity: isPlayer ? 0.42 : 0.32,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.04;
    group.add(glow);

    if (isPlayer) {
      // Real headlight beam SpotLight illuminating wet asphalt ahead
      const spot = new THREE.SpotLight(0xe0f2fe, 4.5, 48, Math.PI / 5, 0.6, 1.2);
      spot.position.set(0, 0.7, -2.2);
      spot.target.position.set(0, 0, -26);
      group.add(spot);
      group.add(spot.target);

      const flameGeo = new THREE.ConeGeometry(0.18, 1.3, 12);
      flameGeo.rotateX(Math.PI / 2);
      const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 });
      this.flames = [];
      for (const fx of [-0.46, 0.46]) {
        const f = new THREE.Mesh(flameGeo, flameMat);
        f.position.set(fx, 0.36, 2.78);
        f.visible = false;
        group.add(f);
        this.flames.push(f);
      }
    }

    return group;
  }

  _initPlayerCar() {
    this.car = this._buildCarMesh(0x334155, true);
    this.car.position.set(0, 0, 2);
    this.scene.add(this.car);
  }

  _bindResize() {
    this._onResize = () => {
      if (this.destroyed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);
  }

  startRace() {
    this.clearTraffic();
    this.running = true;
    this.score = 0;
    this.distance = 0;
    this.speed = 40;
    this.nitro = 100;
    this.shieldTimer = 0;
    this.playerX = -2;
    this.targetX = -2;
    this.vx = 0;
    this.car.position.set(-2, 0, 2);
    this.car.rotation.set(0, 0, 0);

    // Pre-spawn 3 visible cars ahead on start
    for (const zPos of [-55, -95, -135]) {
      this._spawnTraffic(zPos);
    }
  }

  clearTraffic() {
    for (const t of this.traffic) this.scene.remove(t.mesh);
    this.traffic = [];
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups = [];
  }

  setSteer(dir) {
    this.steerInput = dir;
  }

  setTargetXFromNorm(normX) {
    const desired = Math.max(-ROAD_HALF_W + 1.5, Math.min(ROAD_HALF_W - 1.5, normX * (ROAD_HALF_W - 1.5)));
    this.vx = (desired - this.playerX) * 7.5;
  }

  setBoost(active) {
    if (active && !this.boosting && this.nitro > 5) {
      sound.nitro();
    }
    this.boosting = active;
  }

  _spawnTraffic(zPos = -140) {
    const laneIdx = Math.floor(Math.random() * LANE_X.length);
    const lane = LANE_X[laneIdx];
    const colors = [0xff4d6d, 0x38bdf8, 0xc084fc, 0xffb800];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const mesh = this._buildCarMesh(color, false);
    mesh.position.set(lane, 0, zPos);
    this.scene.add(mesh);
    this.traffic.push({
      mesh,
      laneIdx,
      x: lane,
      targetX: lane,
      laneTimer: 1.0 + Math.random() * 1.8,
      z: zPos,
      speed: 14 + Math.random() * 12,
      passed: false,
    });
  }

  _spawnPickup() {
    const lane = LANE_X[Math.floor(Math.random() * LANE_X.length)];
    const isShield = Math.random() < 0.22;
    const col = isShield ? 0x10b981 : 0xffb800;

    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 0),
      new THREE.MeshBasicMaterial({ color: col })
    );
    group.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = Math.PI / 3;
    group.add(ring);

    group.position.set(lane, 1.1, -145);
    this.scene.add(group);
    this.pickups.push({ mesh: group, x: lane, z: -145, isShield });
  }

  _animate(now) {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running) {
      this._update(dt);
    }
    this.renderer.render(this.scene, this.camera);
  }

  _update(dt) {
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);

    // Silky-smooth lateral velocity with acceleration & damping
    if (this.steerInput !== 0) {
      this.vx += this.steerInput * 68 * dt;
      this.vx = Math.max(-17, Math.min(17, this.vx));
    } else {
      this.vx *= Math.exp(-11 * dt);
      if (Math.abs(this.vx) < 0.05) this.vx = 0;
    }

    this.playerX += this.vx * dt;
    const limitX = ROAD_HALF_W - 1.5;
    if (this.playerX > limitX) {
      this.playerX = limitX;
      this.vx *= 0.2;
    } else if (this.playerX < -limitX) {
      this.playerX = -limitX;
      this.vx *= 0.2;
    }

    this.car.position.x = this.playerX;
    const targetYaw = -this.vx * 0.026;
    const targetRoll = -this.vx * 0.012;
    this.car.rotation.y += (targetYaw - this.car.rotation.y) * Math.min(1, 12 * dt);
    this.car.rotation.z += (targetRoll - this.car.rotation.z) * Math.min(1, 12 * dt);

    const isNitro = this.boosting && this.nitro > 2;
    if (isNitro) {
      this.nitro = Math.max(0, this.nitro - 34 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 10 * dt);
    }

    if (this.flames) {
      for (const f of this.flames) {
        f.visible = isNitro;
        if (isNitro) f.scale.z = 0.8 + Math.random() * 0.6;
      }
    }

    this.speed = Math.min(105, this.speed + 0.72 * dt);
    const curSpeed = this.speed * (isNitro ? 1.48 : 1);
    this.distance += curSpeed * dt;
    this.score += curSpeed * dt * 0.45;

    // Dynamic Biome / Surrounding Area Transition every 350m
    const zoneIdx = Math.floor(this.distance / 350) % BIOME_ZONES.length;
    if (zoneIdx !== this.currentZoneIdx) {
      this.currentZoneIdx = zoneIdx;
      sound.powerup();
      if (this.callbacks.onZoneChange) {
        this.callbacks.onZoneChange(BIOME_ZONES[zoneIdx].name);
      }
    }
    const targetZone = BIOME_ZONES[this.currentZoneIdx];
    const lerpRate = Math.min(1, 1.8 * dt);
    this.scene.background.lerp(new THREE.Color(targetZone.bg), lerpRate);
    this.scene.fog.color.lerp(new THREE.Color(targetZone.bg), lerpRate);
    this.leftRailMat.color.lerp(new THREE.Color(targetZone.left), lerpRate);
    this.rightRailMat.color.lerp(new THREE.Color(targetZone.right), lerpRate);
    this.archMat.color.lerp(new THREE.Color(targetZone.arch), lerpRate);
    this.dashMat.color.lerp(new THREE.Color(targetZone.arch), lerpRate);
    this.sunMat.color.lerp(new THREE.Color(targetZone.sun), lerpRate);
    for (const m of this.leftBuildingMats) m.emissive.lerp(new THREE.Color(targetZone.left), lerpRate);
    for (const m of this.rightBuildingMats) m.emissive.lerp(new THREE.Color(targetZone.right), lerpRate);

    for (const d of this.roadLines) {
      d.position.z += curSpeed * dt;
      if (d.position.z > 14) d.position.z -= 220;
    }
    for (const p of this.pillars) {
      p.position.z += curSpeed * dt;
      if (p.position.z > 14) p.position.z -= 210;
    }
    for (const a of this.arches) {
      a.position.z += curSpeed * dt;
      if (a.position.z > 14) a.position.z -= 210;
    }
    for (const s of this.speedParticles) {
      s.position.z += curSpeed * 1.45 * dt;
      if (s.position.z > 14) s.position.z = -140 - Math.random() * 20;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnTraffic();
      this.spawnTimer = Math.max(0.25, 1.05 - (this.speed - 40) * 0.014);
    }
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this._spawnPickup();
      this.pickupTimer = 1.6 + Math.random() * 1.4;
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.z += curSpeed * dt;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y += dt * 3;
      if (Math.abs(p.x - this.playerX) < 1.8 && Math.abs(p.z - 2) < 2.6) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        sound.pickup();
        if (p.isShield) {
          this.shieldTimer = 8;
        } else {
          this.score += 60;
          this.nitro = Math.min(100, this.nitro + 28);
        }
        continue;
      }
      if (p.z > 16) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      t.z += (curSpeed - t.speed) * dt;

      // Dynamic lane changing gets faster as speed increases
      t.laneTimer -= dt;
      if (t.laneTimer <= 0 && t.z < -22) {
        const pace = Math.max(0.55, 1.6 - (this.speed - 40) * 0.018);
        t.laneTimer = pace + Math.random() * 1.1;
        const dir = Math.random() < 0.5 ? -1 : 1;
        const nextIdx = Math.max(0, Math.min(LANE_X.length - 1, t.laneIdx + dir));
        t.laneIdx = nextIdx;
        t.targetX = LANE_X[nextIdx];
      }

      const prevTx = t.x;
      t.x += (t.targetX - t.x) * Math.min(1, 5.5 * dt);
      const tdx = t.x - prevTx;
      t.mesh.position.set(t.x, 0, t.z);
      t.mesh.rotation.y = -tdx * 1.8;
      t.mesh.rotation.z = -tdx * 0.5;

      if (!t.passed && t.z > 4.5) {
        t.passed = true;
        if (Math.abs(t.x - this.playerX) < 3.4) {
          this.score += 25;
        }
      }

      if (Math.abs(t.x - this.playerX) < 2.1 && Math.abs(t.z - 2) < 4.1) {
        if (this.shieldTimer > 0) {
          this.shieldTimer = 0;
          this.scene.remove(t.mesh);
          this.traffic.splice(i, 1);
          sound.kill();
          continue;
        } else {
          this.running = false;
          sound.gameOver();
          this.callbacks.onGameOver({
            score: Math.floor(this.score),
            distance: Math.floor(this.distance),
            topSpeed: Math.floor(curSpeed * 3.2),
          });
          return;
        }
      }

      if (t.z > 18) {
        this.scene.remove(t.mesh);
        this.traffic.splice(i, 1);
      }
    }

    this.camera.position.x += (this.playerX * 0.62 - this.camera.position.x) * 7 * dt;
    this.camera.position.y = 3.9 + (isNitro ? (Math.random() - 0.5) * 0.06 : 0);
    this.camera.rotation.z += (-this.vx * 0.004 - this.camera.rotation.z) * 8 * dt;
    this.camera.fov += ((isNitro ? 76 : 64) - this.camera.fov) * 6 * dt;
    this.camera.updateProjectionMatrix();

    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      speedKmh: Math.floor(curSpeed * 3.2),
      distance: Math.floor(this.distance),
      nitro: Math.round(this.nitro),
      shield: this.shieldTimer,
    });
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.clearTraffic();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
