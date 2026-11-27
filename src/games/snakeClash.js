import * as THREE from 'three';
import { sound } from '../audio.js';

const ARENA_R = 95;
const ORB_COUNT = 140;
const BOT_COUNT = 10;
const SNAKE_COLORS = [0x00f5d4, 0xff5a36, 0xa855f7, 0xfbbf24, 0xec4899, 0x38bdf8];

export class SnakeClashGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.running = false;
    this.destroyed = false;

    this.snakes = [];
    this.orbs = [];
    this.player = null;
    this.kills = 0;

    this._initScene();
    this._initArena();
    this._bindResize();
    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.Fog(0x060b14, 65, 140);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.5, 220);
    this.camera.position.set(0, 38, 28);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x0f172a, 0.9));
  }

  _initArena() {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA_R, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(ARENA_R * 2, 38, 0x1e293b, 0x162032);
    grid.position.y = 0.03;
    this.scene.add(grid);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_R - 0.8, ARENA_R + 0.8, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    this.scene.add(ring);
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

  _createSnake(isPlayer, x, z, color) {
    const segs = [];
    const playerLen = this.player ? this.player.segs.length : 8;
    const len = isPlayer ? 8 : Math.min(28, 6 + Math.floor(Math.random() * 8) + Math.floor(playerLen * 0.35));
    const geo = new THREE.SphereGeometry(0.85, 14, 12);
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.25 });

    const history = [];
    const ang = Math.random() * Math.PI * 2;
    for (let i = 0; i < 80; i++) {
      history.push({ x: x - Math.cos(ang) * i * 0.35, z: z - Math.sin(ang) * i * 0.35 });
    }
    for (let i = 0; i < len; i++) {
      const m = new THREE.Mesh(geo, mat);
      const sc = i === 0 ? 1.2 : 0.95;
      m.scale.set(sc, sc, sc);
      m.position.set(x, 0.85, z);
      this.scene.add(m);
      segs.push(m);
    }
    return {
      isPlayer,
      alive: true,
      x,
      z,
      angle: ang,
      targetAngle: ang,
      color,
      segs,
      history,
      boost: false,
      aiTimer: 0,
    };
  }

  _spawnOrb(x = null, z = null) {
    const r = Math.random() * (ARENA_R - 6);
    const a = Math.random() * Math.PI * 2;
    const ox = x ?? Math.cos(a) * r;
    const oz = z ?? Math.sin(a) * r;
    const col = SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)];
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 10),
      new THREE.MeshBasicMaterial({ color: col })
    );
    mesh.position.set(ox, 0.5, oz);
    this.scene.add(mesh);
    this.orbs.push({ mesh, x: ox, z: oz });
  }

  startMatch() {
    this.clearAll();
    this.running = true;
    this.kills = 0;

    this.player = this._createSnake(true, 0, 0, 0x00f5d4);
    this.snakes.push(this.player);

    for (let i = 0; i < BOT_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * (ARENA_R - 30);
      this.snakes.push(this._createSnake(false, Math.cos(a) * r, Math.sin(a) * r, SNAKE_COLORS[(i + 1) % SNAKE_COLORS.length]));
    }
    for (let i = 0; i < ORB_COUNT; i++) this._spawnOrb();
  }

  clearAll() {
    for (const s of this.snakes) {
      for (const m of s.segs) this.scene.remove(m);
    }
    this.snakes = [];
    for (const o of this.orbs) this.scene.remove(o.mesh);
    this.orbs = [];
    this.player = null;
  }

  setPlayerAngle(ang) {
    if (this.player && this.player.alive) this.player.targetAngle = ang;
  }

  setPlayerBoost(b) {
    if (this.player && this.player.alive) {
      if (b && !this.player.boost) sound.nitro();
      this.player.boost = b;
    }
  }

  _killSnake(s) {
    if (!s.alive) return;
    s.alive = false;
    for (let i = 0; i < s.segs.length; i++) {
      if (i % 2 === 0) this._spawnOrb(s.segs[i].position.x, s.segs[i].position.z);
      this.scene.remove(s.segs[i]);
    }
    s.segs = [];
    if (s.isPlayer) {
      this.running = false;
      sound.gameOver();
      this.callbacks.onGameOver({ length: Math.round(this.player.history.length / 4), kills: this.kills });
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
    for (const s of this.snakes) {
      if (!s.alive) continue;
      if (!s.isPlayer) {
        s.aiTimer -= dt;
        if (s.aiTimer <= 0) {
          s.aiTimer = 0.25 + Math.random() * 0.3;
          if (Math.hypot(s.x, s.z) > ARENA_R - 14) {
            s.targetAngle = Math.atan2(-s.z, -s.x);
          } else {
            s.targetAngle += (Math.random() - 0.5) * 1.4;
          }
        }
      }

      let diff = s.targetAngle - s.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      s.angle += Math.sign(diff) * Math.min(Math.abs(diff), 5.5 * dt);

      const playerLen = this.player ? this.player.segs.length : 8;
      const botBonus = !s.isPlayer ? Math.min(6, Math.floor((playerLen - 8) * 0.25)) : 0;
      const spd = s.boost && s.segs.length > 5 ? 24 : 14 + botBonus;
      s.x += Math.cos(s.angle) * spd * dt;
      s.z += Math.sin(s.angle) * spd * dt;

      if (Math.hypot(s.x, s.z) >= ARENA_R - 1) {
        this._killSnake(s);
        continue;
      }

      s.history.unshift({ x: s.x, z: s.z });
      const maxH = s.segs.length * 4 + 8;
      if (s.history.length > maxH) s.history.length = maxH;

      for (let i = 0; i < s.segs.length; i++) {
        const pt = s.history[Math.min(i * 3, s.history.length - 1)];
        s.segs[i].position.set(pt.x, 0.85, pt.z);
      }

      // Eat orbs
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        if (Math.hypot(s.x - o.x, s.z - o.z) < 1.5) {
          this.scene.remove(o.mesh);
          this.orbs.splice(i, 1);
          if (s.isPlayer) sound.pickup();
          const last = s.segs[s.segs.length - 1];
          const m = new THREE.Mesh(last.geometry, last.material);
          m.scale.set(0.95, 0.95, 0.95);
          m.position.copy(last.position);
          this.scene.add(m);
          s.segs.push(m);
        }
      }
    }

    // Snake vs Snake body collision
    for (const s of this.snakes) {
      if (!s.alive) continue;
      for (const other of this.snakes) {
        if (!other.alive || other.id === s.id || other === s) continue;
        for (let i = 1; i < other.segs.length; i++) {
          const p = other.segs[i].position;
          if (Math.hypot(s.x - p.x, s.z - p.z) < 1.35) {
            if (other.isPlayer) {
              this.kills += 1;
              sound.kill();
            }
            this._killSnake(s);
            break;
          }
        }
        if (!s.alive) break;
      }
    }

    while (this.orbs.length < ORB_COUNT) this._spawnOrb();
    const bots = this.snakes.filter((s) => s.alive && !s.isPlayer).length;
    if (bots < BOT_COUNT) {
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * (ARENA_R - 30);
      this.snakes.push(this._createSnake(false, Math.cos(a) * r, Math.sin(a) * r, SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)]));
    }

    if (this.player && this.player.alive) {
      this.camera.position.x += (this.player.x - this.camera.position.x) * 8 * dt;
      this.camera.position.z += (this.player.z + 28 - this.camera.position.z) * 8 * dt;
      this.camera.lookAt(this.player.x, 0, this.player.z);
      this.callbacks.onHudUpdate({ length: this.player.segs.length, kills: this.kills });
    }
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.clearAll();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
