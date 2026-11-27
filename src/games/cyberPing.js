import * as THREE from 'three';
import { sound } from '../audio.js';

const TABLE_W = 14;
const TABLE_L = 22;

export class CyberPingGame {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.running = false;
    this.destroyed = false;

    this.playerScore = 0;
    this.aiScore = 0;
    this.playerX = 0;
    this.targetPlayerX = 0;
    this.aiX = 0;

    this.ballPos = new THREE.Vector3(0, 0.55, 0);
    this.ballVel = new THREE.Vector3(6, 0, 14);

    this._initScene();
    this._initTable();
    this._bindResize();

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050911);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.5, 120);
    this.camera.position.set(0, 14, 17);
    this.camera.lookAt(0, 0, -1);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0x00f5d4, 0x0a0d16, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 1.0);
    dir.position.set(8, 20, 10);
    this.scene.add(dir);
  }

  _initTable() {
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.4, TABLE_L),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.5 })
    );
    table.position.y = -0.2;
    this.scene.add(table);

    // Glowing border rails
    const railMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    for (const rx of [-TABLE_W / 2, TABLE_W / 2]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, TABLE_L), railMat);
      r.position.set(rx, 0.25, 0);
      this.scene.add(r);
    }

    // Center hologram net line
    const net = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.35, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    net.position.y = 0.18;
    this.scene.add(net);

    // Paddles
    this.playerPaddle = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.6, 0.55),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
    );
    this.playerPaddle.position.set(0, 0.35, TABLE_L / 2 - 1.2);
    this.scene.add(this.playerPaddle);

    this.aiPaddle = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.6, 0.55),
      new THREE.MeshBasicMaterial({ color: 0xff5a36 })
    );
    this.aiPaddle.position.set(0, 0.35, -TABLE_L / 2 + 1.2);
    this.scene.add(this.aiPaddle);

    // Energy Ball
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 18, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    this.scene.add(this.ball);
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
    this.running = true;
    this.playerScore = 0;
    this.aiScore = 0;
    this._resetBall(1);
    this.callbacks.onHudUpdate({ playerScore: 0, aiScore: 0 });
  }

  _resetBall(dirZ) {
    const serveSpeed = 15 + this.playerScore * 1.0;
    this.ballPos.set(0, 0.45, 0);
    this.ballVel.set((Math.random() - 0.5) * 11, 0, dirZ * serveSpeed);
  }

  setPlayerNormX(normX) {
    const limit = TABLE_W / 2 - 1.9;
    this.targetPlayerX = Math.max(-limit, Math.min(limit, normX * limit));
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
    const limit = TABLE_W / 2 - 1.9;
    this.playerX += (this.targetPlayerX - this.playerX) * Math.min(1, 16 * dt);
    this.playerPaddle.position.x = this.playerX;

    // AI gets faster & sharper as player scores more points
    const aiTarget = Math.max(-limit, Math.min(limit, this.ballPos.x));
    const aiStep = (10.5 + this.playerScore * 1.15) * dt;
    if (Math.abs(aiTarget - this.aiX) <= aiStep) this.aiX = aiTarget;
    else this.aiX += Math.sign(aiTarget - this.aiX) * aiStep;
    this.aiPaddle.position.x = this.aiX;

    this.ballPos.addScaledVector(this.ballVel, dt);

    // Side wall bounce
    if (this.ballPos.x > TABLE_W / 2 - 0.5) {
      this.ballPos.x = TABLE_W / 2 - 0.5;
      this.ballVel.x *= -1;
      sound.pickup();
    } else if (this.ballPos.x < -TABLE_W / 2 + 0.5) {
      this.ballPos.x = -TABLE_W / 2 + 0.5;
      this.ballVel.x *= -1;
      sound.pickup();
    }

    // Player paddle hit
    const pz = this.playerPaddle.position.z;
    if (this.ballVel.z > 0 && this.ballPos.z >= pz - 0.65 && this.ballPos.z <= pz + 0.65) {
      if (Math.abs(this.ballPos.x - this.playerX) < 2.05) {
        this.ballPos.z = pz - 0.66;
        const hitOffset = (this.ballPos.x - this.playerX) / 1.7;
        this.ballVel.z = -Math.min(28, Math.abs(this.ballVel.z) * 1.06);
        this.ballVel.x = hitOffset * 14;
        sound.merge(4);
      }
    }

    // AI paddle hit
    const az = this.aiPaddle.position.z;
    if (this.ballVel.z < 0 && this.ballPos.z <= az + 0.65 && this.ballPos.z >= az - 0.65) {
      if (Math.abs(this.ballPos.x - this.aiX) < 2.05) {
        this.ballPos.z = az + 0.66;
        const hitOffset = (this.ballPos.x - this.aiX) / 1.7;
        this.ballVel.z = Math.min(28, Math.abs(this.ballVel.z) * 1.06);
        this.ballVel.x = hitOffset * 14;
        sound.merge(2);
      }
    }

    // Scoring
    if (this.ballPos.z > TABLE_L / 2 + 1) {
      this.aiScore += 1;
      sound.gameOver();
      this.callbacks.onHudUpdate({ playerScore: this.playerScore, aiScore: this.aiScore });
      if (this.aiScore >= 7) {
        this.running = false;
        this.callbacks.onGameOver({ won: false, playerScore: this.playerScore, aiScore: this.aiScore });
        return;
      }
      this._resetBall(-1);
    } else if (this.ballPos.z < -TABLE_L / 2 - 1) {
      this.playerScore += 1;
      sound.kill();
      this.callbacks.onHudUpdate({ playerScore: this.playerScore, aiScore: this.aiScore });
      if (this.playerScore >= 7) {
        this.running = false;
        sound.win();
        this.callbacks.onGameOver({ won: true, playerScore: this.playerScore, aiScore: this.aiScore });
        return;
      }
      this._resetBall(1);
    }

    this.ball.position.copy(this.ballPos);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
