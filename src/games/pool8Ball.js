import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const TABLE_W = 22;
const TABLE_H = 11;
const BALL_R = 0.38;
const POCKET_R = 0.72;

const POCKETS = [
  [-TABLE_W / 2 + 0.35, -TABLE_H / 2 + 0.35],
  [0, -TABLE_H / 2 + 0.25],
  [TABLE_W / 2 - 0.35, -TABLE_H / 2 + 0.35],
  [-TABLE_W / 2 + 0.35, TABLE_H / 2 - 0.35],
  [0, TABLE_H / 2 - 0.25],
  [TABLE_W / 2 - 0.35, TABLE_H / 2 - 0.35],
];

const BALL_COLORS = [
  '#f8fafc', // 0 cue
  '#eab308', '#2563eb', '#ef4444', '#7c3aed', '#f97316', '#16a34a', '#991b1b', // 1-7 solids
  '#0f172a', // 8 black
  '#eab308', '#2563eb', '#ef4444', '#7c3aed', '#f97316', '#16a34a', '#991b1b', // 9-15 stripes
];

function createBallTexture(num) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const col = BALL_COLORS[num];

  if (num === 0) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 128);
  } else if (num >= 9) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = col;
    ctx.fillRect(0, 32, 256, 64);
  } else {
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, 256, 128);
  }

  if (num > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 64, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 128, 65);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Pool8BallGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.running = false;
    this.destroyed = false;

    this.balls = [];
    this.cueBall = null;
    this.aimAngle = 0;
    this.charging = false;
    this.power = 0;
    this.chargeDir = 1;
    this.turn = 'player'; // 'player' | 'cpu'
    this.ballsMoving = false;
    this.pottedThisTurn = false;
    this.cpuWaitTimer = 0;
    this.playerPotted = 0;
    this.cpuPotted = 0;

    this._initScene();
    this._initTable();
    this._initCueAndAim();
    this._bindResize();

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090c14);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 120);
    this.camera.position.set(0, 22, 13);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x0f172a, 0.75));
    const spot = new THREE.DirectionalLight(0xfffbeb, 1.35);
    spot.position.set(4, 24, 6);
    spot.castShadow = true;
    this.scene.add(spot);
  }

  _initTable() {
    // Rich emerald felt surface
    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.4, TABLE_H),
      new THREE.MeshStandardMaterial({ color: 0x0f6d43, roughness: 0.85, metalness: 0.05 })
    );
    felt.position.y = -0.2;
    felt.receiveShadow = true;
    this.scene.add(felt);

    // Mahogany / Dark Wood Outer Rails
    const railMat = new THREE.MeshPhysicalMaterial({ color: 0x451a03, roughness: 0.25, metalness: 0.15, clearcoat: 0.8 });
    const railThick = 1.1;
    const rails = [
      [0, -TABLE_H / 2 - railThick / 2, TABLE_W + railThick * 2, railThick],
      [0, TABLE_H / 2 + railThick / 2, TABLE_W + railThick * 2, railThick],
      [-TABLE_W / 2 - railThick / 2, 0, railThick, TABLE_H],
      [TABLE_W / 2 + railThick / 2, 0, railThick, TABLE_H],
    ];
    for (const [rx, rz, rw, rd] of rails) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.9, rd), railMat);
      m.position.set(rx, 0.25, rz);
      m.castShadow = true;
      this.scene.add(m);
    }

    // 6 Pockets
    const pocketMat = new THREE.MeshBasicMaterial({ color: 0x030407 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 });
    for (const [px, pz] of POCKETS) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(POCKET_R, POCKET_R, 0.46, 20), pocketMat);
      p.position.set(px, -0.15, pz);
      this.scene.add(p);

      const ring = new THREE.Mesh(new THREE.RingGeometry(POCKET_R, POCKET_R + 0.12, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(px, 0.02, pz);
      this.scene.add(ring);
    }
  }

  _initCueAndAim() {
    // 3D Tapered Wooden Cue Stick
    this.cueGroup = new THREE.Group();
    const cueMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, 9.5, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 })
    );
    cueMesh.rotation.z = Math.PI / 2;
    cueMesh.position.set(-5.6, 0.3, 0);
    this.cueGroup.add(cueMesh);
    this.scene.add(this.cueGroup);

    // Aiming dotted/laser line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(10, 0.1, 0)]);
    this.aimLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.scene.add(this.aimLine);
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

  _createBall(num, x, z) {
    const geo = new THREE.SphereGeometry(BALL_R, 24, 20);
    const mat = new THREE.MeshPhysicalMaterial({
      map: createBallTexture(num),
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.position.set(x, BALL_R, z);
    this.scene.add(mesh);
    return { num, mesh, x, z, vx: 0, vz: 0, potted: false };
  }

  startMatch() {
    this.clearBalls();
    this.running = true;
    this.turn = 'player';
    this.ballsMoving = false;
    this.charging = false;
    this.power = 0;
    this.playerPotted = 0;
    this.cpuPotted = 0;

    // Cue ball on left spot
    this.cueBall = this._createBall(0, -5.5, 0);
    this.balls.push(this.cueBall);

    // Rack 15 balls in triangle on right
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
    let idx = 0;
    const startX = 4.2;
    const spacing = BALL_R * 2.08;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col <= row; col++) {
        const bx = startX + row * spacing * 0.88;
        const bz = (col - row / 2) * spacing;
        this.balls.push(this._createBall(order[idx++], bx, bz));
      }
    }
    this._syncHud();
  }

  clearBalls() {
    for (const b of this.balls) this.scene.remove(b.mesh);
    this.balls = [];
    this.cueBall = null;
  }

  setAimFromScreen(clientX, clientY) {
    if (!this.running || this.turn !== 'player' || this.ballsMoving || !this.cueBall) return;
    const ndcX = (clientX / window.innerWidth) * 2 - 1;
    const ndcY = -(clientY / window.innerHeight) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_R);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, pt)) {
      this.aimAngle = Math.atan2(pt.z - this.cueBall.z, pt.x - this.cueBall.x);
    }
  }

  startCharge() {
    if (!this.running || this.turn !== 'player' || this.ballsMoving) return;
    this.charging = true;
    this.power = 0.15;
    this.chargeDir = 1;
  }

  releaseShot() {
    if (!this.charging || !this.running) return;
    this.charging = false;
    this._shoot(this.aimAngle, this.power);
    this.power = 0;
  }

  _shoot(angle, powerNorm) {
    const spd = 8 + powerNorm * 32;
    this.cueBall.vx = Math.cos(angle) * spd;
    this.cueBall.vz = Math.sin(angle) * spd;
    this.ballsMoving = true;
    this.pottedThisTurn = false;
    sound.hit();
  }

  _syncHud() {
    const remaining = this.balls.filter((b) => b.num > 0 && !b.potted).length;
    this.callbacks.onHudUpdate({
      turn: this.turn,
      remaining,
      playerPotted: this.playerPotted,
      cpuPotted: this.cpuPotted,
      power: Math.round(this.power * 100),
    });
  }

  _animate(now) {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(0.035, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (this.running) this._update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _update(dt) {
    // Charging power bar
    if (this.charging) {
      this.power += this.chargeDir * 1.15 * dt;
      if (this.power >= 1) { this.power = 1; this.chargeDir = -1; }
      if (this.power <= 0.1) { this.power = 0.1; this.chargeDir = 1; }
      this._syncHud();
    }

    // CPU turn logic
    if (this.turn === 'cpu' && !this.ballsMoving) {
      this.cpuWaitTimer -= dt;
      if (this.cpuWaitTimer <= 0) {
        const targets = this.balls.filter((b) => b.num > 0 && !b.potted && b.num !== 8);
        const target = targets[0] || this.balls.find((b) => b.num === 8 && !b.potted);
        if (target) {
          const ang = Math.atan2(target.z - this.cueBall.z, target.x - this.cueBall.x) + (Math.random() - 0.5) * 0.08;
          this._shoot(ang, 0.55 + Math.random() * 0.3);
        }
      }
    }

    // Physics sub-steps
    const subSteps = 3;
    const sdt = dt / subSteps;
    let anyMoving = false;

    for (let step = 0; step < subSteps; step++) {
      for (const b of this.balls) {
        if (b.potted) continue;
        b.x += b.vx * sdt;
        b.z += b.vz * sdt;

        // Cushion bounces
        const limX = TABLE_W / 2 - BALL_R;
        const limZ = TABLE_H / 2 - BALL_R;
        if (b.x > limX) { b.x = limX; b.vx *= -0.86; }
        if (b.x < -limX) { b.x = -limX; b.vx *= -0.86; }
        if (b.z > limZ) { b.z = limZ; b.vz *= -0.86; }
        if (b.z < -limZ) { b.z = -limZ; b.vz *= -0.86; }

        // Felt friction
        const damp = Math.exp(-1.55 * sdt);
        b.vx *= damp;
        b.vz *= damp;
        if (Math.hypot(b.vx, b.vz) < 0.09) {
          b.vx = 0;
          b.vz = 0;
        } else {
          anyMoving = true;
        }
      }

      // Ball-to-Ball elastic collisions
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        if (a.potted) continue;
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          if (b.potted) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dz);
          const minD = BALL_R * 2;
          if (dist < minD && dist > 0.0001) {
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = (minD - dist) * 0.5;
            a.x -= nx * overlap;
            a.z -= nz * overlap;
            b.x += nx * overlap;
            b.z += nz * overlap;

            const dvx = a.vx - b.vx;
            const dvz = a.vz - b.vz;
            const dot = dvx * nx + dvz * nz;
            if (dot > 0) {
              a.vx -= dot * nx * 0.94;
              a.vz -= dot * nz * 0.94;
              b.vx += dot * nx * 0.94;
              b.vz += dot * nz * 0.94;
              if (step === 0 && dot > 1.5) sound.pickup();
            }
          }
        }
      }
    }

    // Pocket detection & Mesh sync
    for (const b of this.balls) {
      if (b.potted) continue;
      b.mesh.position.set(b.x, BALL_R, b.z);
      b.mesh.rotation.z -= b.vx * dt * 2;
      b.mesh.rotation.x += b.vz * dt * 2;

      for (const [px, pz] of POCKETS) {
        if (Math.hypot(b.x - px, b.z - pz) < POCKET_R) {
          if (b.num === 0) {
            // Cue ball scratch -> reset
            b.x = -5.5;
            b.z = 0;
            b.vx = 0;
            b.vz = 0;
            sound.gameOver();
          } else {
            b.potted = true;
            b.vx = 0;
            b.vz = 0;
            this.scene.remove(b.mesh);
            this.pottedThisTurn = true;
            sound.merge(4);

            if (b.num === 8) {
              const othersLeft = this.balls.some((ob) => ob.num > 0 && ob.num !== 8 && !ob.potted);
              const playerWon = (this.turn === 'player' && !othersLeft) || (this.turn === 'cpu' && othersLeft);
              this.running = false;
              if (playerWon) sound.win(); else sound.gameOver();
              this.callbacks.onGameOver({ won: playerWon, playerPotted: this.playerPotted, cpuPotted: this.cpuPotted });
              return;
            }
            if (this.turn === 'player') this.playerPotted += 1;
            else this.cpuPotted += 1;
          }
          break;
        }
      }
    }

    // Turn transition when all balls stop
    if (this.ballsMoving && !anyMoving) {
      this.ballsMoving = false;
      if (!this.pottedThisTurn) {
        this.turn = this.turn === 'player' ? 'cpu' : 'player';
      }
      if (this.turn === 'cpu') {
        this.cpuWaitTimer = 0.9;
      }
      this._syncHud();
    }

    // Cue stick & aim line visibility
    const showCue = !this.ballsMoving && this.turn === 'player' && this.cueBall;
    this.cueGroup.visible = showCue;
    this.aimLine.visible = showCue;
    if (showCue) {
      this.cueGroup.position.set(this.cueBall.x, 0.2, this.cueBall.z);
      this.cueGroup.rotation.y = -this.aimAngle;
      this.cueGroup.children[0].position.x = -5.6 - this.power * 2.2;

      this.aimLine.position.set(this.cueBall.x, 0.1, this.cueBall.z);
      this.aimLine.rotation.y = -this.aimAngle;
    }
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.clearBalls();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
