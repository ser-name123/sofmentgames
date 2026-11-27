import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const STAGES = [
  { stage: 1, name: 'Nebula Outpost', targetKills: 12, bossName: 'Viper Striker Mk-I', bossHp: 28, bossColor: 0xe11d48 },
  { stage: 2, name: 'Asteroid Citadel', targetKills: 16, bossName: 'Crimson Dreadnought', bossHp: 44, bossColor: 0xa855f7 },
  { stage: 3, name: 'Dark Core (FINAL)', targetKills: 20, bossName: 'OMEGA STRIKER', bossHp: 65, bossColor: 0xf59e0b },
];

export class GalaxyStrikerGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.running = false;
    this.destroyed = false;

    this.score = 0;
    this.stageIdx = 0;
    this.stageKills = 0;
    this.totalKills = 0;
    this.hp = 4;
    this.maxHp = 4;

    this.tripleTimer = 0;
    this.rapidTimer = 0;
    this.shieldTimer = 0;

    this.shipX = 0;
    this.shipZ = 5;
    this.targetX = null;
    this.targetZ = null;
    this.vx = 0;
    this.vz = 0;
    this.inputX = 0;
    this.inputZ = 0;
    this.fireCooldown = 0;

    this.lasers = [];
    this.enemyLasers = [];
    this.enemies = [];
    this.asteroids = [];
    this.powerups = [];
    this.particles = [];
    this.shockwaves = [];
    this.stars = [];
    this.boss = null;
    this.spawnTimer = 0;
    this.powerTimer = 5;

    this._initScene();
    this._initSpace();
    this._initShip();
    this._bindResize();

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040612);
    this.scene.fog = new THREE.FogExp2(0x040612, 0.0045);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.5, 260);
    // Low-angle 3D chase camera so the player starfighter is always prominent
    this.camera.position.set(0, 7.5, 16.5);
    this.camera.lookAt(0, 0.5, -24);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0x38bdf8, 0x1e1b4b, 1.0));
    const dir = new THREE.DirectionalLight(0xffffff, 1.4);
    dir.position.set(18, 30, 16);
    this.scene.add(dir);
  }

  _initSpace() {
    // Clean 3D Warp Starfield
    const starGeo = new THREE.BoxGeometry(0.14, 0.14, 1.6);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 });
    for (let i = 0; i < 160; i++) {
      const s = new THREE.Mesh(starGeo, starMat);
      s.position.set((Math.random() - 0.5) * 110, (Math.random() - 0.5) * 40 - 4, (Math.random() - 0.5) * 200 - 40);
      this.scene.add(s);
      this.stars.push(s);
    }
  }

  _buildStarfighter(color, isEnemy = false, scale = 1) {
    const group = new THREE.Group();
    const hullMat = new THREE.MeshPhysicalMaterial({
      color,
      emissive: isEnemy ? color : 0x0f172a,
      emissiveIntensity: isEnemy ? 0.3 : 0.18,
      roughness: 0.16,
      metalness: 0.9,
      clearcoat: 1.0,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.35, metalness: 0.7 });
    const accentMat = new THREE.MeshBasicMaterial({ color: isEnemy ? 0xff2e4c : 0x00f5d4 });

    if (!isEnemy) {
      // Player: Sculpted Cyber-Jet Starfighter
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.2, 8), hullMat);
      nose.rotation.x = -Math.PI / 2;
      group.add(nose);

      // Main swept delta wings
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 1.1);
      wingShape.lineTo(2.8, -0.85);
      wingShape.lineTo(2.8, -1.35);
      wingShape.lineTo(0.4, -0.5);
      wingShape.lineTo(-0.4, -0.5);
      wingShape.lineTo(-2.8, -1.35);
      wingShape.lineTo(-2.8, -0.85);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 });
      wingGeo.rotateX(-Math.PI / 2);
      const wings = new THREE.Mesh(wingGeo, hullMat);
      wings.position.y = -0.05;
      group.add(wings);

      // Glowing wing edge neon strips
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.3), accentMat);
        strip.position.set(side * 1.45, 0.05, 0.12);
        strip.rotation.y = side * -0.92;
        group.add(strip);

        // Twin engine nacelles + exhaust rings
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.8, 12), darkMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(side * 0.55, 0.05, 1.25);
        group.add(nacelle);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 16), accentMat);
        ring.position.set(side * 0.55, 0.05, 2.15);
        group.add(ring);

        const thrust = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.4, 10), accentMat);
        thrust.rotation.x = Math.PI / 2;
        thrust.position.set(side * 0.55, 0.05, 2.8);
        group.add(thrust);

        // Wingtip laser pods + vertical tail fins
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.6, 10), darkMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(side * 2.65, 0, -0.5);
        group.add(pod);

        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 1.05), hullMat);
        fin.position.set(side * 0.82, 0.45, 1.15);
        fin.rotation.z = side * -0.26;
        group.add(fin);
      }

      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 16, 12),
        new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.04, metalness: 0.9, clearcoat: 1.0 })
      );
      canopy.scale.set(0.85, 0.52, 1.65);
      canopy.position.set(0, 0.36, -0.35);
      group.add(canopy);
    } else {
      // Enemy: Alien Mantis Interceptor with glowing core & forward blades
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), hullMat);
      core.scale.set(1.1, 0.55, 1.6);
      group.add(core);

      const reactor = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), accentMat);
      reactor.position.set(0, 0.25, 0.1);
      group.add(reactor);

      for (const side of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 2.8), hullMat);
        blade.position.set(side * 1.35, 0, 0.35);
        blade.rotation.y = side * 0.25;
        group.add(blade);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.35), darkMat);
        strut.position.set(side * 0.75, 0, -0.2);
        group.add(strut);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), accentMat);
        tip.position.set(side * 1.65, 0, 1.65);
        group.add(tip);
      }
    }

    group.scale.set(scale, scale, scale);
    return group;
  }

  _buildBossDreadnought(color) {
    const group = new THREE.Group();
    const hullMat = new THREE.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.28,
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 1.0,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    // Massive Command Hull
    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 5.2), hullMat);
    group.add(mainHull);

    // Armored Command Bridge
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 2.4), darkMat);
    bridge.position.set(0, 1.1, -0.4);
    group.add(bridge);

    // Twin Heavy Weapon Wings + 4 Plasma Turrets
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 3.0), hullMat);
      wing.position.set(side * 3.4, 0, 0.3);
      wing.rotation.y = side * -0.2;
      group.add(wing);

      for (const tz of [1.2, 2.4]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.8, 10), darkMat);
        turret.rotation.x = Math.PI / 2;
        turret.position.set(side * tz * 1.5, -0.1, 1.8);
        group.add(turret);
      }
    }

    // Pulsing Central Reactor Core
    const reactor = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 1), glowMat);
    reactor.position.set(0, 0.2, 2.4);
    group.add(reactor);

    // Dual Rotating Orbital Shield Rings
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(4.6, 0.14, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.75 })
    );
    ring1.rotation.x = Math.PI / 2.3;
    group.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.12, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.65 })
    );
    ring2.rotation.x = -Math.PI / 2.5;
    group.add(ring2);

    group.userData = { ring1, ring2, reactor };
    return group;
  }

  _initShip() {
    this.ship = this._buildStarfighter(0x475569, false, 1.05);
    this.ship.position.set(0, 0, 5);
    this.scene.add(this.ship);

    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 22, 16),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, wireframe: true, transparent: true, opacity: 0.38 })
    );
    this.shieldMesh.visible = false;
    this.ship.add(this.shieldMesh);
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

  startMatch() {
    this.clearEntities();
    this.running = true;
    this.score = 0;
    this.stageIdx = 0;
    this.stageKills = 0;
    this.totalKills = 0;
    this.hp = 4;
    this.tripleTimer = 0;
    this.rapidTimer = 0;
    this.shieldTimer = 0;
    this.shipX = 0;
    this.shipZ = 5;
    this.targetX = null;
    this.targetZ = null;
    this.vx = 0;
    this.vz = 0;
    this.ship.position.set(0, 0, 5);

    if (this.callbacks.onBanner) {
      this.callbacks.onBanner(`🚀 STAGE 1: ${STAGES[0].name}`);
    }
  }

  clearEntities() {
    for (const arr of [this.lasers, this.enemyLasers, this.enemies, this.asteroids, this.powerups, this.particles, this.shockwaves]) {
      for (const item of arr) this.scene.remove(item.mesh);
      arr.length = 0;
    }
    if (this.boss) {
      this.scene.remove(this.boss.mesh);
      this.boss = null;
    }
  }

  setInput(ix, iz) {
    this.inputX = ix;
    this.inputZ = iz;
    if (ix !== 0 || iz !== 0) {
      this.targetX = null;
      this.targetZ = null;
    }
  }

  setTargetFromPointer(normX, normY) {
    this.targetX = Math.max(-15, Math.min(15, normX * 15));
    this.targetZ = Math.max(-4, Math.min(4.5, normY * 4.5));
  }

  _firePlayerLaser() {
    sound.laser();
    const offsets = this.tripleTimer > 0 ? [-1.3, 0, 1.3] : [-1.1, 1.1];
    const geo = new THREE.BoxGeometry(0.2, 0.2, 1.8);
    const col = this.tripleTimer > 0 ? 0xfbbf24 : (this.rapidTimer > 0 ? 0xf43f5e : 0x00f5d4);
    const mat = new THREE.MeshBasicMaterial({ color: col });
    for (let i = 0; i < offsets.length; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(this.shipX + offsets[i], 0, this.shipZ - 1.8);
      this.scene.add(m);
      const spreadVx = this.tripleTimer > 0 ? (i - 1) * 5.2 : 0;
      this.lasers.push({ mesh: m, x: m.position.x, z: m.position.z, vx: spreadVx });
    }
  }

  _spawnStageBoss() {
    // Clear all regular enemies & asteroids so it's a pure 1v1 Monster Boss fight!
    for (const e of this.enemies) {
      this._spawnExplosion(e.x, e.z, 0xf43f5e, 6, false);
      this.scene.remove(e.mesh);
    }
    this.enemies = [];
    for (const a of this.asteroids) {
      this._spawnExplosion(a.x, a.z, 0x94a3b8, 5, false);
      this.scene.remove(a.mesh);
    }
    this.asteroids = [];

    const cfg = STAGES[this.stageIdx];
    const mesh = this._buildBossDreadnought(cfg.bossColor);
    mesh.position.set(0, 0, -65);
    this.scene.add(mesh);

    this.boss = {
      mesh,
      name: cfg.bossName,
      x: 0,
      z: -65,
      targetZ: -24,
      hp: cfg.bossHp,
      maxHp: cfg.bossHp,
      phase: 0,
      fireTimer: 1.2,
    };

    sound.powerup();
    if (this.callbacks.onBanner) {
      this.callbacks.onBanner(`⚠️ BOSS INCOMING: ${cfg.bossName}!`);
    }
  }

  _spawnWaveEntity() {
    const x = (Math.random() - 0.5) * 28;
    if (Math.random() < 0.52) {
      const mesh = this._buildStarfighter(0xe11d48, true, 0.95);
      mesh.position.set(x, 0, -95);
      this.scene.add(mesh);
      this.enemies.push({
        mesh,
        x,
        z: -95,
        hp: 2 + this.stageIdx,
        phase: Math.random() * Math.PI * 2,
        fireTimer: 1.1 + Math.random() * 1.2,
      });
    } else {
      const r = 1.3 + Math.random() * 1.5;
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 0),
        new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x334155, emissiveIntensity: 0.25, roughness: 0.75, metalness: 0.25 })
      );
      mesh.position.set(x, 0, -95);
      this.scene.add(mesh);
      this.asteroids.push({ mesh, x, z: -95, r, hp: Math.ceil(r * 1.6) });
    }
  }

  _spawnPowerup(x, z) {
    const roll = Math.random();
    let type = 'triple';
    let col = 0xfbbf24;
    if (roll < 0.35) { type = 'triple'; col = 0xfbbf24; }
    else if (roll < 0.65) { type = 'rapid'; col = 0xf43f5e; }
    else if (roll < 0.85) { type = 'shield'; col = 0x00f5d4; }
    else { type = 'heal'; col = 0x10b981; }

    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: col }));
    group.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = Math.PI / 3;
    group.add(ring);

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.powerups.push({ mesh: group, x, z, type });
  }

  _spawnExplosion(x, z, colorHex, count = 14, withShockwave = false) {
    const geo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 0, z);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 14;
      this.particles.push({ mesh, vx: Math.cos(ang) * spd, vz: Math.sin(ang) * spd, life: 0.5 });
    }
    if (withShockwave) {
      const sw = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 1.1, 32),
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      sw.rotation.x = -Math.PI / 2;
      sw.position.set(x, 0, z);
      this.scene.add(sw);
      this.shockwaves.push({ mesh: sw, life: 0.45 });
    }
  }

  _damagePlayer() {
    if (this.shieldTimer > 0) {
      this.shieldTimer = 0;
      sound.kill();
      this._spawnExplosion(this.shipX, this.shipZ, 0x00f5d4, 14, true);
      return;
    }
    this.hp -= 1;
    sound.gameOver();
    this._spawnExplosion(this.shipX, this.shipZ, 0xf43f5e, 18, true);
    if (this.hp <= 0) {
      this.running = false;
      this.callbacks.onGameOver({ won: false, score: this.score, stage: this.stageIdx + 1, kills: this.totalKills });
    }
  }

  _animate(now) {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (this.running) this._update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _update(dt) {
    if (this.tripleTimer > 0) this.tripleTimer = Math.max(0, this.tripleTimer - dt);
    if (this.rapidTimer > 0) this.rapidTimer = Math.max(0, this.rapidTimer - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    this.shieldMesh.visible = this.shieldTimer > 0;
    this.shieldMesh.rotation.y += dt * 2.2;

    if (this.targetX !== null && this.targetZ !== null) {
      const desiredVx = (this.targetX - this.shipX) * 7.5;
      const desiredVz = (this.targetZ - this.shipZ) * 7.5;
      this.vx += (desiredVx - this.vx) * Math.min(1, 14 * dt);
      this.vz += (desiredVz - this.vz) * Math.min(1, 14 * dt);
    } else {
      if (this.inputX !== 0) this.vx += this.inputX * 90 * dt;
      else this.vx *= Math.exp(-10 * dt);
      if (this.inputZ !== 0) this.vz += this.inputZ * 80 * dt;
      else this.vz *= Math.exp(-10 * dt);
    }

    this.vx = Math.max(-24, Math.min(24, this.vx));
    this.vz = Math.max(-18, Math.min(18, this.vz));
    this.shipX = Math.max(-15, Math.min(15, this.shipX + this.vx * dt));
    this.shipZ = Math.max(-4, Math.min(4.5, this.shipZ + this.vz * dt));
    this.ship.position.set(this.shipX, 0, this.shipZ);

    const targetRoll = -this.vx * 0.032;
    const targetPitch = -this.vz * 0.015;
    this.ship.rotation.z += (targetRoll - this.ship.rotation.z) * Math.min(1, 12 * dt);
    this.ship.rotation.x += (targetPitch - this.ship.rotation.x) * Math.min(1, 12 * dt);

    // Smooth camera follow
    this.camera.position.x += (this.shipX * 0.45 - this.camera.position.x) * 6 * dt;
    this.camera.lookAt(this.shipX * 0.25, 0.5, -24);

    // Auto-fire
    this.fireCooldown -= dt;
    if (this.fireCooldown <= 0) {
      this._firePlayerLaser();
      this.fireCooldown = this.rapidTimer > 0 ? 0.095 : (this.tripleTimer > 0 ? 0.14 : 0.18);
    }

    for (const s of this.stars) {
      s.position.z += 46 * dt;
      if (s.position.z > 25) s.position.z = -175;
    }

    const stageCfg = STAGES[this.stageIdx];

    // Check if ready to spawn Boss Striker!
    if (!this.boss && this.stageKills >= stageCfg.targetKills) {
      this._spawnStageBoss();
    }

    if (!this.boss) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnWaveEntity();
        this.spawnTimer = Math.max(0.35, 0.9 - this.stageIdx * 0.14);
      }
    }

    this.powerTimer -= dt;
    if (this.powerTimer <= 0) {
      this._spawnPowerup((Math.random() - 0.5) * 24, -85);
      this.powerTimer = 4.0 + Math.random() * 2.2;
    }

    // Player lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.x += l.vx * dt;
      l.z -= 72 * dt;
      l.mesh.position.set(l.x, 0, l.z);
      if (l.z < -100) {
        this.scene.remove(l.mesh);
        this.lasers.splice(i, 1);
      }
    }

    // Enemy lasers
    for (let i = this.enemyLasers.length - 1; i >= 0; i--) {
      const l = this.enemyLasers[i];
      l.x += (l.vx || 0) * dt;
      l.z += (l.vz || 38) * dt;
      l.mesh.position.set(l.x, 0, l.z);
      if (Math.hypot(l.x - this.shipX, l.z - this.shipZ) < 1.65) {
        this.scene.remove(l.mesh);
        this.enemyLasers.splice(i, 1);
        this._damagePlayer();
        continue;
      }
      if (l.z > 20) {
        this.scene.remove(l.mesh);
        this.enemyLasers.splice(i, 1);
      }
    }

    // Boss Striker AI & Combat
    if (this.boss) {
      const b = this.boss;
      b.z += (b.targetZ - b.z) * 2.5 * dt;
      b.phase += dt * (1.5 + this.stageIdx * 0.35);
      b.x = Math.sin(b.phase) * 11;
      b.mesh.position.set(b.x, 0, b.z);
      b.mesh.rotation.z = -Math.cos(b.phase) * 0.25;
      if (b.mesh.userData.ring1) {
        b.mesh.userData.ring1.rotation.z += dt * 2.4;
        b.mesh.userData.ring2.rotation.z -= dt * 2.0;
        b.mesh.userData.reactor.rotation.y += dt * 3.5;
      }

      b.fireTimer -= dt;
      if (b.fireTimer <= 0) {
        b.fireTimer = Math.max(0.65, 1.25 - this.stageIdx * 0.2);
        // Boss fires 3-way spread plasma salvo!
        for (const spread of [-6, 0, 6]) {
          const lm = new THREE.Mesh(
            new THREE.SphereGeometry(0.38, 10, 10),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
          );
          lm.position.set(b.x, 0, b.z + 3.5);
          this.scene.add(lm);
          this.enemyLasers.push({ mesh: lm, x: b.x, z: lm.position.z, vx: spread, vz: 32 + this.stageIdx * 4 });
        }
      }

      // Check player lasers hitting boss
      for (let j = this.lasers.length - 1; j >= 0; j--) {
        const l = this.lasers[j];
        if (Math.hypot(l.x - b.x, l.z - b.z) < 4.6) {
          this.scene.remove(l.mesh);
          this.lasers.splice(j, 1);
          b.hp -= 1;
          this.score += 15;
          sound.hit();
          this._spawnExplosion(l.x, l.z, 0xfbbf24, 4, false);

          if (b.hp <= 0) {
            // Boss Defeated!
            this._spawnExplosion(b.x, b.z, 0xf59e0b, 35, true);
            this.scene.remove(b.mesh);
            this.boss = null;
            this.score += 300 * (this.stageIdx + 1);
            sound.kill();

            if (this.stageIdx + 1 >= STAGES.length) {
              // FINAL VICTORY!
              this.running = false;
              sound.win();
              this.callbacks.onGameOver({ won: true, score: this.score, stage: STAGES.length, kills: this.totalKills });
              return;
            } else {
              // Advance to next stage
              this.stageIdx += 1;
              this.stageKills = 0;
              this.hp = Math.min(this.maxHp, this.hp + 1);
              if (this.callbacks.onBanner) {
                this.callbacks.onBanner(`🎉 STAGE CLEAR! Entering Stage ${this.stageIdx + 1}: ${STAGES[this.stageIdx].name}`);
              }
            }
            break;
          }
        }
      }
    }

    // Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.z += (15 + this.stageIdx * 2.5) * dt;
      e.x += Math.sin(e.z * 0.08 + e.phase) * 7 * dt;
      e.mesh.position.set(e.x, 0, e.z);

      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.z > -70 && e.z < this.shipZ - 6) {
        e.fireTimer = 1.5 + Math.random();
        const lm = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.2, 1.3),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e })
        );
        lm.position.set(e.x, 0, e.z + 1.6);
        this.scene.add(lm);
        this.enemyLasers.push({ mesh: lm, x: e.x, z: lm.position.z, vx: 0, vz: 36 });
      }

      let dead = false;
      for (let j = this.lasers.length - 1; j >= 0; j--) {
        const l = this.lasers[j];
        if (Math.hypot(l.x - e.x, l.z - e.z) < 2.2) {
          this.scene.remove(l.mesh);
          this.lasers.splice(j, 1);
          e.hp -= 1;
          if (e.hp <= 0) {
            this.scene.remove(e.mesh);
            this.enemies.splice(i, 1);
            this.score += 50;
            this.stageKills += 1;
            this.totalKills += 1;
            sound.kill();
            this._spawnExplosion(e.x, e.z, 0xf43f5e, 14, true);
            if (Math.random() < 0.25) this._spawnPowerup(e.x, e.z);
            dead = true;
            break;
          }
        }
      }
      if (dead) continue;

      if (Math.hypot(e.x - this.shipX, e.z - this.shipZ) < 2.4) {
        this.scene.remove(e.mesh);
        this.enemies.splice(i, 1);
        this._damagePlayer();
        continue;
      }
      if (e.z > 20) {
        this.scene.remove(e.mesh);
        this.enemies.splice(i, 1);
      }
    }

    // Asteroids
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      a.z += (17 + this.stageIdx * 2) * dt;
      a.mesh.position.z = a.z;
      a.mesh.rotation.x += dt * 1.5;
      a.mesh.rotation.y += dt * 1.2;

      let dead = false;
      for (let j = this.lasers.length - 1; j >= 0; j--) {
        const l = this.lasers[j];
        if (Math.hypot(l.x - a.x, l.z - a.z) < a.r + 0.7) {
          this.scene.remove(l.mesh);
          this.lasers.splice(j, 1);
          a.hp -= 1;
          if (a.hp <= 0) {
            this.scene.remove(a.mesh);
            this.asteroids.splice(i, 1);
            this.score += 30;
            this.stageKills += 1;
            this.totalKills += 1;
            sound.pickup();
            this._spawnExplosion(a.x, a.z, 0x94a3b8, 12, false);
            dead = true;
            break;
          }
        }
      }
      if (dead) continue;

      if (Math.hypot(a.x - this.shipX, a.z - this.shipZ) < a.r + 1.3) {
        this.scene.remove(a.mesh);
        this.asteroids.splice(i, 1);
        this._damagePlayer();
        continue;
      }
      if (a.z > 20) {
        this.scene.remove(a.mesh);
        this.asteroids.splice(i, 1);
      }
    }

    // Powerups
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.z += 18 * dt;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y += dt * 3;
      if (Math.hypot(p.x - this.shipX, p.z - this.shipZ) < 2.3) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
        sound.powerup();
        if (p.type === 'triple') this.tripleTimer = 10;
        else if (p.type === 'rapid') this.rapidTimer = 10;
        else if (p.type === 'shield') this.shieldTimer = 10;
        else if (p.type === 'heal') this.hp = Math.min(this.maxHp, this.hp + 1);
        continue;
      }
      if (p.z > 20) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
      }
    }

    // Particles & Shockwaves
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.z += pt.vz * dt;
      const sc = pt.life / 0.5;
      pt.mesh.scale.set(sc, sc, sc);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / 0.45;
      const s = 1 + prog * 7;
      sw.mesh.scale.set(s, s, 1);
      sw.mesh.material.opacity = sw.life / 0.45;
    }

    this.callbacks.onHudUpdate({
      score: this.score,
      stage: this.stageIdx + 1,
      stageName: stageCfg.name,
      stageProgress: Math.min(100, Math.round((this.stageKills / stageCfg.targetKills) * 100)),
      hp: this.hp,
      triple: this.tripleTimer,
      rapid: this.rapidTimer,
      shield: this.shieldTimer,
      boss: this.boss ? { name: this.boss.name, hp: this.boss.hp, maxHp: this.boss.maxHp } : null,
    });
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.clearEntities();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
