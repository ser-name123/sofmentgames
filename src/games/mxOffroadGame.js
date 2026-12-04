import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const TRAIL_HALF_W = 7.2;

const BIOMES = [
  { name: 'Pine Ridge', sky: 0x162436, fog: 0x1c2e45, ground: 0x3b2f24, grass: 0x264d2b, sun: 0xffb347 },
  { name: 'Canyon Drop', sky: 0x2b1712, fog: 0x381d14, ground: 0x6b3a24, grass: 0x543822, sun: 0xff7b39 },
  { name: 'Alpine Sunset', sky: 0x1b1530, fog: 0x271e42, ground: 0x3e3545, grass: 0x274046, sun: 0xf43f5e },
];

export class MxOffroadGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.running = false;
    this.destroyed = false;
    this.mode = 'career'; // 'career' | 'free'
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

    // Bike physics state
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

    this.keys = { up: false, down: false, left: false, right: false, boost: false };

    this.segments = [];
    this.ramps = [];
    this.obstacles = [];
    this.pickups = [];
    this.scenery = [];
    this.particles = [];
    this.finishGate = null;

    this.lastTime = performance.now();
    this.rafId = null;

    this.init3D();
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BIOMES[0].sky);
    this.scene.fog = new THREE.FogExp2(BIOMES[0].fog, 0.0085);

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 320);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffeedd, 0x222233, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffcf87, 1.8);
    this.sunLight.position.set(28, 55, 25);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sun disc in sky
    const sunGeo = new THREE.SphereGeometry(14, 24, 24);
    this.sunMesh = new THREE.Mesh(
      sunGeo,
      new THREE.MeshBasicMaterial({ color: 0xffb347, fog: false })
    );
    this.scene.add(this.sunMesh);

    this.buildBike();
  }

  buildBike() {
    this.bikeGroup = new THREE.Group();

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.7, roughness: 0.25 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.45, roughness: 0.35 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

    const makeWheel = (zPos) => {
      const wg = new THREE.Group();
      wg.position.set(0, 0.44, zPos);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 10, 22), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);
      return wg;
    };

    this.frontWheel = makeWheel(-0.92);
    this.rearWheel = makeWheel(0.88);
    this.bikeGroup.add(this.frontWheel, this.rearWheel);

    // Frame + Tank
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 1.35), frameMat);
    chassis.position.set(0, 0.78, 0);
    chassis.rotation.x = 0.08;
    chassis.castShadow = true;
    this.bikeGroup.add(chassis);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.45), metalMat);
    engine.position.set(0, 0.54, 0.12);
    this.bikeGroup.add(engine);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.65), seatMat);
    seat.position.set(0, 0.98, 0.22);
    this.bikeGroup.add(seat);

    // Front Fork & Handlebar
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), metalMat);
    fork.position.set(0, 0.85, -0.78);
    fork.rotation.x = 0.34;
    this.bikeGroup.add(fork);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 8), metalMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.24, -0.62);
    this.bikeGroup.add(bar);

    // Number plate / headlight
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.08), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    plate.position.set(0, 1.08, -0.78);
    plate.rotation.x = -0.25;
    this.bikeGroup.add(plate);

    // Exhaust flame
    this.flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.flameMesh.rotation.x = Math.PI / 2;
    this.flameMesh.position.set(0.16, 0.62, 1.15);
    this.flameMesh.visible = false;
    this.bikeGroup.add(this.flameMesh);

    // Rider
    this.riderGroup = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.58, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 })
    );
    torso.position.set(0, 1.38, 0.08);
    torso.rotation.x = 0.38;
    torso.castShadow = true;
    this.riderGroup.add(torso);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.3, roughness: 0.25 })
    );
    helmet.position.set(0, 1.78, -0.08);
    helmet.castShadow = true;
    this.riderGroup.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.11, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.9, roughness: 0.1 })
    );
    visor.position.set(0, 1.77, -0.24);
    this.riderGroup.add(visor);

    this.bikeGroup.add(this.riderGroup);
    this.scene.add(this.bikeGroup);
  }

  getTrailCenterX(z) {
    return Math.sin(z * 0.018) * 9.5 + Math.sin(z * 0.007) * 6.0;
  }

  getGroundY(x, z) {
    // Downhill slope along -Z
    const slope = z * 0.11; // as z becomes more negative, terrain drops
    const undulation = Math.sin(z * 0.045) * 1.45 + Math.cos(z * 0.09) * 0.55;
    const cx = this.getTrailCenterX(z);
    const dx = Math.abs(x - cx);
    const bank = Math.max(0, dx - TRAIL_HALF_W) * 0.55;
    return slope + undulation + bank;
  }

  clearWorld() {
    for (const m of this.segments) this.scene.remove(m);
    for (const r of this.ramps) this.scene.remove(r.mesh);
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    for (const s of this.scenery) this.scene.remove(s);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    if (this.finishGate) { this.scene.remove(this.finishGate); this.finishGate = null; }
    this.segments = [];
    this.ramps = [];
    this.obstacles = [];
    this.pickups = [];
    this.scenery = [];
    this.particles = [];
  }

  startMatch(mode = 'career', stage = 1) {
    this.mode = mode;
    this.stage = stage;
    this.running = true;

    this.distance = 0;
    this.targetDistance = mode === 'free' ? 999999 : 800 + (stage - 1) * 280;
    this.score = 0;
    this.coins = 0;
    this.flips = 0;
    this.lives = 3;
    this.nitro = 100;
    this.invulnTimer = 1.0;

    this.bikeZ = 0;
    this.bikeX = this.getTrailCenterX(0);
    this.bikeY = this.getGroundY(this.bikeX, 0);
    this.speed = 18;
    this.vx = 0;
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.airPitchAccum = 0;
    this.grounded = true;

    const biome = BIOMES[(stage - 1) % BIOMES.length];
    this.scene.background = new THREE.Color(biome.sky);
    this.scene.fog = new THREE.FogExp2(biome.fog, 0.0085);
    this.sunMesh.material.color.setHex(biome.sun);

    this.clearWorld();
    this.nextSpawnZ = 15;
    this.buildTrailAhead(-260);
    this.emitHud();
  }

  buildTrailAhead(targetZ) {
    const biome = BIOMES[(this.stage - 1) % BIOMES.length];
    const dirtMat = new THREE.MeshStandardMaterial({ color: biome.ground, roughness: 0.95 });
    const grassMat = new THREE.MeshStandardMaterial({ color: biome.grass, roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.2 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });

    const step = 10;
    while (this.nextSpawnZ > targetZ) {
      const z1 = this.nextSpawnZ;
      const z2 = z1 - step;
      const cx1 = this.getTrailCenterX(z1);
      const cx2 = this.getTrailCenterX(z2);
      const y1 = this.getGroundY(cx1, z1);
      const y2 = this.getGroundY(cx2, z2);

      // Trail plank quad (width ~ 15m)
      const geo = new THREE.PlaneGeometry(TRAIL_HALF_W * 2.2, step + 1.2, 4, 1);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const wz = (z1 + z2) / 2 + lz;
        const wx = this.getTrailCenterX(wz) + lx;
        pos.setXYZ(i, wx, this.getGroundY(wx, wz), wz);
      }
      geo.computeVertexNormals();
      const segMesh = new THREE.Mesh(geo, dirtMat);
      segMesh.receiveShadow = true;
      this.scene.add(segMesh);
      this.segments.push(segMesh);

      // Side banks
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(16, 4, step + 1), grassMat);
        const bx = (cx1 + cx2) / 2 + side * (TRAIL_HALF_W + 8);
        const by = (y1 + y2) / 2 + 0.5;
        bank.position.set(bx, by, (z1 + z2) / 2);
        bank.receiveShadow = true;
        this.scene.add(bank);
        this.segments.push(bank);

        // Trees/rocks on sides
        if (Math.random() < 0.7) {
          const tree = new THREE.Group();
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), trunkMat);
          trunk.position.y = 1.1;
          const top = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.6, 7), pineMat);
          top.position.y = 4.2;
          tree.add(trunk, top);
          tree.position.set(
            (cx1 + cx2) / 2 + side * (TRAIL_HALF_W + 4.5 + Math.random() * 8),
            (y1 + y2) / 2 + 2.2,
            (z1 + z2) / 2
          );
          this.scene.add(tree);
          this.scenery.push(tree);
        }
      }

      // Spawn features only ahead of start
      if (z2 < -35 && (this.mode === 'free' || -z2 < this.targetDistance - 35)) {
        const rollFeature = Math.random();
        const midZ = (z1 + z2) / 2;
        const cx = this.getTrailCenterX(midZ);

        if (rollFeature < 0.22) {
          // Stunt Ramp!
          const rx = cx + (Math.random() - 0.5) * 6;
          const ry = this.getGroundY(rx, midZ);
          const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 5.2), woodMat);
          ramp.position.set(rx, ry + 0.65, midZ);
          ramp.rotation.x = -0.34;
          ramp.castShadow = true;
          ramp.receiveShadow = true;
          this.scene.add(ramp);
          this.ramps.push({ mesh: ramp, x: rx, z: midZ, w: 3.8, len: 5.2, boostY: 13.5 + this.stage * 0.4 });

          // Floating coins arc above ramp
          for (let c = 0; c < 3; c++) {
            const cz = midZ - 4 - c * 3.5;
            const cy = this.getGroundY(rx, cz) + 2.5 + Math.sin((c / 2) * Math.PI) * 2.2;
            const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 14), coinMat);
            coin.rotation.z = Math.PI / 2;
            coin.position.set(rx, cy, cz);
            this.scene.add(coin);
            this.pickups.push({ mesh: coin, x: rx, y: cy, z: cz, type: 'coin', taken: false });
          }
        } else if (rollFeature < 0.46) {
          // Boulder obstacle
          const ox = cx + (Math.random() - 0.5) * (TRAIL_HALF_W * 1.4);
          const oy = this.getGroundY(ox, midZ);
          const rad = 0.85 + Math.random() * 0.45;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), rockMat);
          rock.position.set(ox, oy + rad * 0.65, midZ);
          rock.rotation.set(Math.random() * 2, Math.random() * 2, 0);
          rock.castShadow = true;
          this.scene.add(rock);
          this.obstacles.push({ mesh: rock, x: ox, y: oy + rad * 0.65, z: midZ, r: rad * 0.88, hit: false });
        } else if (rollFeature < 0.72) {
          // Line of trail coins or Nitro orb
          const px = cx + (Math.random() - 0.5) * 7;
          const py = this.getGroundY(px, midZ) + 0.9;
          const isNitro = Math.random() < 0.25;
          const mesh = isNitro
            ? new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 }))
            : new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 14), coinMat);
          if (!isNitro) mesh.rotation.z = Math.PI / 2;
          mesh.position.set(px, py, midZ);
          this.scene.add(mesh);
          this.pickups.push({ mesh, x: px, y: py, z: midZ, type: isNitro ? 'nitro' : 'coin', taken: false });
        }
      }

      // Finish Gate for career mode
      if (this.mode === 'career' && !this.finishGate && -z2 >= this.targetDistance) {
        const fz = -this.targetDistance;
        const fx = this.getTrailCenterX(fz);
        const fy = this.getGroundY(fx, fz);
        const gate = new THREE.Group();
        const postMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x7c2d12 });
        const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 7, 10), postMat);
        leftP.position.set(-TRAIL_HALF_W, 3.5, 0);
        const rightP = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 7, 10), postMat);
        rightP.position.set(TRAIL_HALF_W, 3.5, 0);
        const banner = new THREE.Mesh(
          new THREE.BoxGeometry(TRAIL_HALF_W * 2 + 1, 1.5, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.6 })
        );
        banner.position.set(0, 6.5, 0);
        gate.add(leftP, rightP, banner);
        gate.position.set(fx, fy, fz);
        this.scene.add(gate);
        this.finishGate = gate;
      }

      this.nextSpawnZ = z2;
    }

    // Cleanup old segments behind bike
    const cutoff = this.bikeZ + 40;
    this.segments = this.segments.filter((m) => {
      if (m.position.z > cutoff && m.position.z !== 0) { this.scene.remove(m); return false; }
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
    if (key in this.keys) this.keys[key] = !!val;
  }

  spawnDust(x, y, z, color = 0xa16207) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    m.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.2, z + 0.8);
    this.scene.add(m);
    this.particles.push({ mesh: m, vy: 1.5 + Math.random() * 2, life: 0.45 });
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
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
    if (this.invulnTimer > 0) return;
    sound.hit();
    this.lives -= 1;
    this.speed = 12;
    this.vy = 4;
    this.pitch = 0;
    this.airPitchAccum = 0;
    this.invulnTimer = 2.0;

    for (let i = 0; i < 10; i++) this.spawnDust(this.bikeX, this.bikeY, this.bikeZ, 0xef4444);

    if (this.lives <= 0) {
      this.running = false;
      this.callbacks.onGameOver?.({
        won: false,
        reason,
        score: Math.round(this.score),
        distance: Math.round(this.distance),
        flips: this.flips,
        coins: this.coins,
        stage: this.stage,
      });
    } else {
      this.callbacks.onNotice?.(`💥 Crash! ${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left!`);
    }
  }

  update(dt) {
    if (!this.running) return;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    // Acceleration & Boost
    const wantBoost = this.keys.boost && this.nitro > 4;
    this.boosting = wantBoost;
    if (wantBoost) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 6 * dt);
    }
    this.flameMesh.visible = wantBoost;
    if (wantBoost) this.flameMesh.scale.y = 0.8 + Math.random() * 0.5;

    const maxSpd = wantBoost ? 48 : 34 + Math.min(8, this.stage * 1.2);
    if (this.grounded) {
      if (this.keys.up || wantBoost) {
        this.speed = Math.min(maxSpd, this.speed + (wantBoost ? 28 : 16) * dt);
      } else if (this.keys.down) {
        this.speed = Math.max(8, this.speed - 24 * dt);
      } else {
        // Downhill coasting acceleration
        this.speed = Math.min(27, this.speed + 4.5 * dt);
      }
    }

    // Steering
    const steer = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const steerTargetVx = steer * (this.grounded ? 15.5 : 9.5);
    this.vx += (steerTargetVx - this.vx) * Math.min(1, dt * 9);
    this.bikeX += this.vx * dt;

    // Keep within canyon walls
    const cx = this.getTrailCenterX(this.bikeZ);
    const maxOffset = TRAIL_HALF_W + 2.8;
    if (this.bikeX < cx - maxOffset) { this.bikeX = cx - maxOffset; this.vx = Math.max(0, this.vx); }
    if (this.bikeX > cx + maxOffset) { this.bikeX = cx + maxOffset; this.vx = Math.min(0, this.vx); }

    this.bikeZ -= this.speed * dt;
    this.distance = Math.max(0, -this.bikeZ);
    this.score += this.speed * dt * 0.8;

    // Trail generation
    this.buildTrailAhead(this.bikeZ - 240);

    // Ground & Ramp collision
    const groundY = this.getGroundY(this.bikeX, this.bikeZ);
    let onRamp = false;
    for (const r of this.ramps) {
      if (Math.abs(this.bikeX - r.x) < r.w * 0.55 && Math.abs(this.bikeZ - r.z) < r.len * 0.55) {
        const prog = (r.z + r.len * 0.5 - this.bikeZ) / r.len; // 0 to 1
        const rampY = this.getGroundY(r.x, r.z) + Math.max(0, prog) * 1.65;
        if (this.bikeY <= rampY + 0.6) {
          this.bikeY = rampY;
          onRamp = true;
          if (prog > 0.78 && this.vy < r.boostY * 0.6) {
            this.vy = r.boostY;
            this.grounded = false;
            sound.boost();
          }
        }
      }
    }

    if (!onRamp) {
      if (this.bikeY > groundY + 0.08 || this.vy > 0.5) {
        this.grounded = false;
        this.vy -= 26 * dt;
        this.bikeY += this.vy * dt;

        // Mid-air flips!
        if (this.keys.up) {
          const dp = 5.4 * dt;
          this.pitch += dp;
          this.airPitchAccum += dp;
        } else if (this.keys.down) {
          const dp = -5.4 * dt;
          this.pitch += dp;
          this.airPitchAccum += dp;
        }
      }

      if (this.bikeY <= groundY) {
        if (!this.grounded) {
          // Check landing angle
          const normPitch = Math.atan2(Math.sin(this.pitch), Math.cos(this.pitch));
          const completedFlips = Math.floor(Math.abs(this.airPitchAccum) / (Math.PI * 1.65));
          if (Math.abs(normPitch) > 1.75) {
            this.triggerCrash('Bad landing! Keep the wheels down!');
          } else if (completedFlips > 0) {
            this.flips += completedFlips;
            const bonus = completedFlips * 150;
            this.score += bonus;
            this.nitro = Math.min(100, this.nitro + completedFlips * 35);
            sound.score();
            this.callbacks.onNotice?.(`🔥 ${completedFlips > 1 ? `${completedFlips}x ` : ''}STUNT FLIP! +${bonus} pts!`);
          }
          for (let i = 0; i < 4; i++) this.spawnDust(this.bikeX, groundY, this.bikeZ);
        }
        this.bikeY = groundY;
        this.vy = 0;
        this.grounded = true;
        this.airPitchAccum = 0;
        // Align pitch slightly to downhill slope
        this.pitch += (-0.12 - this.pitch) * Math.min(1, dt * 10);
      }
    }

    // Visual roll & yaw
    this.roll += (-steer * 0.36 - this.roll) * Math.min(1, dt * 10);
    this.yaw += (-steer * 0.16 - this.yaw) * Math.min(1, dt * 8);

    this.bikeGroup.position.set(this.bikeX, this.bikeY, this.bikeZ);
    this.bikeGroup.rotation.set(this.pitch, this.yaw, this.roll);
    this.bikeGroup.visible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 14) % 2 === 0;

    this.wheelSpin -= this.speed * dt * 2.2;
    this.frontWheel.rotation.x = this.wheelSpin;
    this.rearWheel.rotation.x = this.wheelSpin;

    if (this.grounded && Math.random() < 0.35) {
      this.spawnDust(this.bikeX, this.bikeY, this.bikeZ);
    }

    // Pickups
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.mesh.rotation.y += dt * 3;
      const dx = p.x - this.bikeX;
      const dy = p.y - (this.bikeY + 0.8);
      const dz = p.z - this.bikeZ;
      if (dx * dx + dy * dy + dz * dz < 3.4) {
        p.taken = true;
        p.mesh.visible = false;
        if (p.type === 'coin') {
          this.coins += 1;
          this.score += 50;
          sound.coin();
        } else {
          this.nitro = Math.min(100, this.nitro + 40);
          this.score += 75;
          sound.boost();
          this.callbacks.onNotice?.('⚡ Nitro Refill!');
        }
      }
    }

    // Obstacles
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

    // Particles
    this.particles = this.particles.filter((pt) => {
      pt.life -= dt;
      if (pt.life <= 0) { this.scene.remove(pt.mesh); return false; }
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.material.opacity = pt.life * 1.5;
      return true;
    });

    // Finish Check
    if (this.mode === 'career' && this.distance >= this.targetDistance) {
      this.running = false;
      sound.win();
      this.callbacks.onGameOver?.({
        won: true,
        reason: `Stage ${this.stage} Complete!`,
        score: Math.round(this.score + this.lives * 200),
        distance: Math.round(this.distance),
        flips: this.flips,
        coins: this.coins,
        stage: this.stage,
      });
    }

    this.emitHud();
  }

  updateCamera(dt) {
    const targetFov = this.boosting ? 76 : 64;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    const camX = this.bikeX * 0.72 + this.getTrailCenterX(this.bikeZ + 7) * 0.28;
    const camY = this.bikeY + 3.9;
    const camZ = this.bikeZ + 7.4;

    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 10));
    this.camera.lookAt(this.bikeX, this.bikeY + 1.1, this.bikeZ - 12);

    this.sunLight.position.set(this.bikeX + 25, this.bikeY + 45, this.bikeZ + 20);
    this.sunLight.target.position.set(this.bikeX, this.bikeY, this.bikeZ - 20);
    this.sunMesh.position.set(this.bikeX + 35, this.bikeY + 38, this.bikeZ - 190);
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
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
  }
}
