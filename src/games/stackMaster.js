import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const COLORS = [0x10b981, 0x06b6d4, 0x3b82f6, 0x8b5cf6, 0xec4899, 0xf59e0b, 0xff5a36];

export class StackMasterGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.running = false;
    this.destroyed = false;

    this.stack = [];
    this.falling = [];
    this.activeBlock = null;
    this.score = 0;
    this.combo = 0;
    this.targetCamY = 8;

    this._initScene();
    this._bindResize();
    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b12);
    this.scene.fog = new THREE.Fog(0x070b12, 24, 65);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 120);
    this.camera.position.set(10, 10, 10);
    this.camera.lookAt(0, 2, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x0f172a, 0.8));
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(12, 24, 10);
    this.scene.add(dir);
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

  _makeBlockMesh(w, h, d, color) {
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.2,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  }

  startMatch() {
    this.clearAll();
    this.running = true;
    this.score = 0;
    this.combo = 0;
    this.targetCamY = 8;
    this.camera.position.set(10, 8, 10);

    // Base pedestal
    const base = this._makeBlockMesh(4.5, 1.2, 4.5, 0x1e293b);
    base.position.set(0, -0.6, 0);
    this.scene.add(base);
    this.stack.push({ mesh: base, x: 0, z: 0, w: 4.5, d: 4.5, y: 0 });

    this._spawnNextBlock();
    this.callbacks.onHudUpdate({ score: 0, combo: 0 });
  }

  clearAll() {
    for (const s of this.stack) this.scene.remove(s.mesh);
    this.stack = [];
    for (const f of this.falling) this.scene.remove(f.mesh);
    this.falling = [];
    if (this.activeBlock) {
      this.scene.remove(this.activeBlock.mesh);
      this.activeBlock = null;
    }
  }

  _spawnNextBlock() {
    const top = this.stack[this.stack.length - 1];
    const level = this.stack.length;
    const axis = level % 2 === 1 ? 'x' : 'z';
    const color = COLORS[level % COLORS.length];
    const y = level * 0.7;

    const mesh = this._makeBlockMesh(top.w, 0.7, top.d, color);
    const startPos = -6.5;
    mesh.position.set(axis === 'x' ? startPos : top.x, y, axis === 'z' ? startPos : top.z);
    this.scene.add(mesh);

    this.activeBlock = {
      mesh,
      axis,
      dir: 1,
      speed: Math.min(18, 6.2 + level * 0.28),
      x: mesh.position.x,
      z: mesh.position.z,
      y,
      w: top.w,
      d: top.d,
      color,
    };
    this.targetCamY = y + 7.5;
  }

  dropBlock() {
    if (!this.running || !this.activeBlock) return;
    const cur = this.activeBlock;
    const top = this.stack[this.stack.length - 1];
    const axis = cur.axis;

    const delta = axis === 'x' ? cur.x - top.x : cur.z - top.z;
    const size = axis === 'x' ? cur.w : cur.d;
    const overlap = size - Math.abs(delta);

    if (overlap <= 0.08) {
      // Missed completely -> Game Over
      this.falling.push({ mesh: cur.mesh, vy: 0, rx: 0.05, rz: 0.05 });
      this.activeBlock = null;
      this.running = false;
      sound.gameOver();
      this.callbacks.onGameOver({ score: this.score });
      return;
    }

    this.scene.remove(cur.mesh);
    let newW = cur.w;
    let newD = cur.d;
    let newX = cur.x;
    let newZ = cur.z;

    const perfectTol = Math.max(0.14, 0.22 - this.stack.length * 0.002);
    if (Math.abs(delta) < perfectTol) {
      // Perfect drop!
      newX = top.x;
      newZ = top.z;
      this.combo += 1;
      sound.merge(Math.pow(2, Math.min(10, this.combo + 1)));
    } else {
      this.combo = 0;
      sound.pickup();
      if (axis === 'x') {
        newW = overlap;
        newX = top.x + delta / 2;
        const cutW = cur.w - overlap;
        const cutX = delta > 0 ? newX + newW / 2 + cutW / 2 : newX - newW / 2 - cutW / 2;
        const cutMesh = this._makeBlockMesh(cutW, 0.7, cur.d, cur.color);
        cutMesh.position.set(cutX, cur.y, cur.z);
        this.scene.add(cutMesh);
        this.falling.push({ mesh: cutMesh, vy: -1, rx: 0.03, rz: delta > 0 ? -0.06 : 0.06 });
      } else {
        newD = overlap;
        newZ = top.z + delta / 2;
        const cutD = cur.d - overlap;
        const cutZ = delta > 0 ? newZ + newD / 2 + cutD / 2 : newZ - newD / 2 - cutD / 2;
        const cutMesh = this._makeBlockMesh(cur.w, 0.7, cutD, cur.color);
        cutMesh.position.set(cur.x, cur.y, cutZ);
        this.scene.add(cutMesh);
        this.falling.push({ mesh: cutMesh, vy: -1, rx: delta > 0 ? 0.06 : -0.06, rz: 0.03 });
      }
    }

    const placed = this._makeBlockMesh(newW, 0.7, newD, cur.color);
    placed.position.set(newX, cur.y, newZ);
    this.scene.add(placed);
    this.stack.push({ mesh: placed, x: newX, z: newZ, w: newW, d: newD, y: cur.y });

    this.score += 1 + (this.combo > 0 ? 1 : 0);
    this.callbacks.onHudUpdate({ score: this.score, combo: this.combo });
    this._spawnNextBlock();
  }

  _animate(now) {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running && this.activeBlock) {
      const b = this.activeBlock;
      if (b.axis === 'x') {
        b.x += b.dir * b.speed * dt;
        if (b.x > 6.5) { b.x = 6.5; b.dir = -1; }
        if (b.x < -6.5) { b.x = -6.5; b.dir = 1; }
      } else {
        b.z += b.dir * b.speed * dt;
        if (b.z > 6.5) { b.z = 6.5; b.dir = -1; }
        if (b.z < -6.5) { b.z = -6.5; b.dir = 1; }
      }
      b.mesh.position.set(b.x, b.y, b.z);
    }

    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vy -= 22 * dt;
      f.mesh.position.y += f.vy * dt;
      f.mesh.rotation.x += f.rx;
      f.mesh.rotation.z += f.rz;
      if (f.mesh.position.y < this.targetCamY - 25) {
        this.scene.remove(f.mesh);
        this.falling.splice(i, 1);
      }
    }

    this.camera.position.y += (this.targetCamY - this.camera.position.y) * 5 * dt;
    this.camera.lookAt(0, this.camera.position.y - 6.5, 0);
    this.renderer.render(this.scene, this.camera);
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
