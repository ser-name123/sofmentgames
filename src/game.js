import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ARENA_HALF_SIZE,
  BOT_COUNT,
  BOT_NAMES,
  INITIAL_LOOSE_CUBES,
  MAX_LOOSE_CUBES,
  POWERUP_COUNT,
  POWERUP_TYPES,
  SKINS,
  getCubeSize,
  getCubeStyle,
} from './constants.js';
import { createCubeMesh } from './cubeVisuals.js';
import { Snake } from './snake.js';
import { BotAI } from './botAI.js';
import { sound } from './audio.js';

export class CubesGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.botAI = new BotAI();

    this.snakes = [];
    this.looseCubes = [];
    this.powerups = [];
    this.particles = [];
    this.player = null;
    this.running = false;
    this.elapsedTime = 0;
    this.botIdCounter = 1;
    this.hudTimer = 0;

    this._initScene();
    this._initArena();
    this._bindResize();
    this._animate = this._animate.bind(this);
    this.lastTime = performance.now();
    requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.Fog(0x0f172a, 90, 195);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.5, 320);
    this.camera.position.set(0, 42, 34);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.container.appendChild(this.renderer.domElement);

    // Subtle studio reflections without washing out cube colors
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 0.45);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.72);
    dirLight.position.set(50, 90, 45);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 260;
    const d = 110;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    this.scene.add(dirLight);
    this.dirLight = dirLight;
  }

  _initArena() {
    const size = ARENA_HALF_SIZE * 2;
    const floorGeo = new THREE.PlaneGeometry(size, size);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(size, 56, 0x334155, 0x283548);
    grid.position.y = 0.02;
    this.scene.add(grid);

    // Arena boundary walls
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.35,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
    });
    const wallH = 3.5;
    const wallThick = 2.5;
    const walls = [
      [0, -ARENA_HALF_SIZE - wallThick / 2, size + wallThick * 2, wallThick],
      [0, ARENA_HALF_SIZE + wallThick / 2, size + wallThick * 2, wallThick],
      [-ARENA_HALF_SIZE - wallThick / 2, 0, wallThick, size],
      [ARENA_HALF_SIZE + wallThick / 2, 0, wallThick, size],
    ];
    for (const [wx, wz, ww, wd] of walls) {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), wallMat);
      wMesh.position.set(wx, wallH / 2, wz);
      this.scene.add(wMesh);
    }
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }

  startMatch(playerName, skinColor, autoRun = false) {
    this.clearEntities();
    this.running = autoRun;
    this.elapsedTime = 0;

    // Spawn player near center
    this.player = new Snake(this.scene, {
      id: 'player',
      name: playerName || 'Player',
      isPlayer: true,
      trimColor: skinColor,
      x: (Math.random() - 0.5) * 30,
      z: (Math.random() - 0.5) * 30,
      startValue: 2,
    });
    this.snakes.push(this.player);

    // Spawn initial bots
    for (let i = 0; i < BOT_COUNT; i++) {
      this._spawnBot(true);
    }

    // Spawn loose cubes
    for (let i = 0; i < INITIAL_LOOSE_CUBES; i++) {
      this._spawnLooseCube();
    }

    // Spawn power-ups
    for (let i = 0; i < POWERUP_COUNT; i++) {
      this._spawnPowerup();
    }

    // Position camera on player immediately so the arena looks ready before first click
    this.camera.position.set(this.player.x, 34, this.player.z + 28);
    this.camera.lookAt(this.player.x, 0, this.player.z);
    this.callbacks.onHudUpdate(this);
  }

  resume() {
    this.running = true;
  }

  clearEntities() {
    for (const s of this.snakes) s.destroy();
    this.snakes = [];
    for (const c of this.looseCubes) this.scene.remove(c.mesh);
    this.looseCubes = [];
    for (const p of this.powerups) {
      this.scene.remove(p.mesh);
      if (p.label) this.scene.remove(p.label);
    }
    this.powerups = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    this.player = null;
  }

  _randomPos(margin = 10) {
    const lim = ARENA_HALF_SIZE - margin;
    return {
      x: (Math.random() * 2 - 1) * lim,
      z: (Math.random() * 2 - 1) * lim,
    };
  }

  _spawnBot(initial = false) {
    const pos = this._randomPos(14);
    const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
    const skin = SKINS[Math.floor(Math.random() * SKINS.length)].color;

    const tier = this.player ? Math.min(4, Math.floor(Math.log2(Math.max(2, this.player.headValue)) / 2)) : 0;
    const startChoices = initial
      ? [2, 4, 8, 16, 32]
      : [2 << Math.max(0, tier - 1), 4 << Math.max(0, tier - 1), 8 << Math.max(0, tier - 1)];
    const startVal = startChoices[Math.floor(Math.random() * startChoices.length)];
    const bot = new Snake(this.scene, {
      id: `bot_${this.botIdCounter++}`,
      name,
      isPlayer: false,
      trimColor: skin,
      x: pos.x,
      z: pos.z,
      startValue: startVal,
      extraSegments: Math.random() < 0.5 ? [2, 4] : [2],
    });
    this.snakes.push(bot);
  }

  _spawnLooseCube(value = null, x = null, z = null) {
    const pos = x !== null && z !== null ? { x, z } : this._randomPos(6);
    if (value === null) {
      const r = Math.random();
      if (r < 0.58) value = 2;
      else if (r < 0.85) value = 4;
      else if (r < 0.96) value = 8;
      else value = 16;
    }
    const size = getCubeSize(value) * 0.78;
    const mesh = createCubeMesh(value);
    mesh.scale.set(size, size, size);
    mesh.position.set(pos.x, size * 0.5, pos.z);
    mesh.rotation.y = Math.random() * Math.PI;
    this.scene.add(mesh);

    this.looseCubes.push({
      value,
      size,
      x: pos.x,
      z: pos.z,
      mesh,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  _createPowerupBadge(badgeText, isNegative) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = isNegative ? 'rgba(220, 38, 38, 0.9)' : 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = isNegative ? '#fca5a5' : '#fde047';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 44px Fredoka, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 64, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.4, 2.4, 1);
    return sprite;
  }

  _spawnPowerup() {
    const keys = Object.keys(POWERUP_TYPES);
    const type = keys[Math.floor(Math.random() * keys.length)];
    const cfg = POWERUP_TYPES[type];
    const pos = this._randomPos(14);

    const geo = cfg.isNegative
      ? new THREE.TetrahedronGeometry(1.25, 0)
      : new THREE.OctahedronGeometry(1.15, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.color,
      emissiveIntensity: 0.5,
      roughness: 0.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, 1.4, pos.z);
    mesh.castShadow = true;
    this.scene.add(mesh);

    const label = this._createPowerupBadge(cfg.badge, cfg.isNegative);
    label.position.set(pos.x, 3.2, pos.z);
    this.scene.add(label);

    this.powerups.push({ type, x: pos.x, z: pos.z, mesh, label, phase: Math.random() * Math.PI * 2 });
  }

  _spawnBurst(x, z, colorHex, count = 10) {
    const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 1.0, z);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 10;
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 5 + Math.random() * 7,
        vz: Math.sin(ang) * spd,
        life: 0.55,
      });
    }
  }

  setPlayerSteer(angle) {
    if (this.player && this.player.alive) {
      this.player.targetAngle = angle;
    }
  }

  setPlayerBoost(active) {
    if (this.player && this.player.alive) {
      this.player.wantsBoost = active;
    }
  }

  _animate(now) {
    requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running) {
      this._update(dt, now * 0.001);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _update(dt, tSec) {
    this.elapsedTime += dt;

    // Update bots AI & all snakes
    for (const s of this.snakes) {
      if (!s.alive) continue;
      if (!s.isPlayer) {
        this.botAI.updateBot(s, this.snakes, this.looseCubes, this.powerups, dt);
      }
      s.update(dt);
    }

    // Animate loose cubes & magnet pull
    for (let i = this.looseCubes.length - 1; i >= 0; i--) {
      const c = this.looseCubes[i];
      c.mesh.rotation.y += dt * 1.1;
      c.mesh.position.y = c.size * 0.5 + Math.sin(tSec * 3 + c.bobOffset) * 0.14;

      // Magnet pull if any snake with magnet is close
      for (const s of this.snakes) {
        if (!s.alive || s.powerups.magnet <= 0 || c.value > s.headValue) continue;
        const dx = s.x - c.x;
        const dz = s.z - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 16 && dist > 0.2) {
          c.x += (dx / dist) * 24 * dt;
          c.z += (dz / dist) * 24 * dt;
          c.mesh.position.x = c.x;
          c.mesh.position.z = c.z;
        }
      }
    }

    // Animate power-ups
    for (const p of this.powerups) {
      p.mesh.rotation.y += dt * 2.2;
      const bobY = 1.4 + Math.sin(tSec * 3.5 + p.phase) * 0.3;
      p.mesh.position.y = bobY;
      if (p.label) p.label.position.y = bobY + 1.9;
    }

    // Collisions: snakes vs loose cubes, powerups, and each other
    this._handleCollisions();

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.2, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const sc = pt.life / 0.55;
      pt.mesh.scale.set(sc, sc, sc);
    }

    // Maintain populations
    if (this.looseCubes.length < MAX_LOOSE_CUBES && Math.random() < 0.35) {
      this._spawnLooseCube();
    }
    while (this.powerups.length < POWERUP_COUNT) {
      this._spawnPowerup();
    }
    const activeBots = this.snakes.filter((s) => s.alive && !s.isPlayer).length;
    if (activeBots < BOT_COUNT) {
      this._spawnBot(false);
    }

    // Clean dead bots
    this.snakes = this.snakes.filter((s) => s.alive || s.isPlayer);

    // Camera follow player smoothly
    if (this.player && this.player.alive) {
      const zoom = 1 + Math.min(0.65, Math.log2(this.player.headValue) * 0.055);
      const targetCamX = this.player.x;
      const targetCamY = 34 * zoom;
      const targetCamZ = this.player.z + 28 * zoom;

      this.camera.position.x += (targetCamX - this.camera.position.x) * 8 * dt;
      this.camera.position.y += (targetCamY - this.camera.position.y) * 5 * dt;
      this.camera.position.z += (targetCamZ - this.camera.position.z) * 8 * dt;
      this.camera.lookAt(this.player.x, 0, this.player.z);

      this.dirLight.position.set(this.player.x + 50, 90, this.player.z + 45);
      this.dirLight.target.position.set(this.player.x, 0, this.player.z);
      this.dirLight.target.updateMatrixWorld();
    }

    // Update HUD ~12 times/sec
    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.callbacks.onHudUpdate(this);
    }
  }

  _handleCollisions() {
    for (const s of this.snakes) {
      if (!s.alive) continue;
      const r = s.headRadius;

      // 1. Loose cubes
      for (let i = this.looseCubes.length - 1; i >= 0; i--) {
        const c = this.looseCubes[i];
        if (c.value > s.headValue) continue;
        const dist = Math.hypot(s.x - c.x, s.z - c.z);
        if (dist < r + c.size * 0.6) {
          this.scene.remove(c.mesh);
          this.looseCubes.splice(i, 1);

          if (s.isPlayer) sound.pickup();
          const gainedVal = s.powerups.double > 0 ? c.value * 2 : c.value;
          s.insertCube(gainedVal, true, (newVal, mx, mz) => {
            if (s.isPlayer) sound.merge(newVal);
            this._spawnBurst(mx, mz, getCubeStyle(newVal).bg, 8);
          });
        }
      }

      // 2. Power-ups & Hazards
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const p = this.powerups[i];
        const dist = Math.hypot(s.x - p.x, s.z - p.z);
        if (dist < r + 1.3) {
          this.scene.remove(p.mesh);
          if (p.label) this.scene.remove(p.label);
          this.powerups.splice(i, 1);

          const cfg = POWERUP_TYPES[p.type];
          if (p.type === 'shrink') {
            s.halvePower();
          } else {
            s.powerups[p.type] = cfg.duration;
          }

          if (s.isPlayer) {
            if (cfg.isNegative) {
              sound.gameOver();
              this.callbacks.onFeed(`⚠️ ${cfg.label}`);
            } else {
              sound.powerup();
              this.callbacks.onFeed(`${cfg.label} (${cfg.duration}s)!`);
            }
          }
          this._spawnBurst(p.x, p.z, cfg.color, 12);
        }
      }

      // 3. Snake vs Snake
      for (const other of this.snakes) {
        if (!other.alive || other.id === s.id) continue;

        // Head vs Head
        const headDist = Math.hypot(s.x - other.x, s.z - other.z);
        if (headDist < r + other.headRadius) {
          if (s.headValue > other.headValue && other.powerups.shield <= 0) {
            this._eliminateSnake(other, s);
            continue;
          } else if (other.headValue > s.headValue && s.powerups.shield <= 0) {
            this._eliminateSnake(s, other);
            break;
          }
        }

        // Head vs Other's tail segments
        for (let idx = other.segments.length - 1; idx >= 1; idx--) {
          const seg = other.segments[idx];
          if (seg.value >= s.headValue) continue;
          const d = Math.hypot(s.x - seg.x, s.z - seg.z);
          if (d < r + seg.size * 0.5) {
            const eaten = other.removeTailSegment(idx);
            if (eaten) {
              if (s.isPlayer) sound.pickup();
              const gainedVal = s.powerups.double > 0 ? eaten.value * 2 : eaten.value;
              s.insertCube(gainedVal, true, (newVal, mx, mz) => {
                if (s.isPlayer) sound.merge(newVal);
                this._spawnBurst(mx, mz, getCubeStyle(newVal).bg, 8);
              });
            }
          }
        }
      }
    }
  }

  _eliminateSnake(victim, killer) {
    if (!victim.alive) return;

    // Drop victim's cubes onto the arena as loot
    for (const seg of victim.segments) {
      const dropVal = Math.min(seg.value, 64);
      this._spawnLooseCube(
        dropVal,
        seg.x + (Math.random() - 0.5) * 3,
        seg.z + (Math.random() - 0.5) * 3
      );
    }

    this._spawnBurst(victim.x, victim.z, 0xef4444, 18);
    victim.destroy();

    killer.kills += 1;
    killer.score += victim.headValue * 2;
    if (killer.isPlayer) {
      sound.kill();
      this.callbacks.onFeed(`🔥 You eliminated ${victim.name}!`);
    }

    if (victim.isPlayer) {
      this.running = false;
      sound.gameOver();
      this.callbacks.onGameOver({
        reason: `Devoured by ${killer.name} (${killer.headValue})`,
        score: victim.score,
        maxCube: victim.maxCube,
        kills: victim.kills,
        time: Math.floor(this.elapsedTime),
      });
    }
  }
}
