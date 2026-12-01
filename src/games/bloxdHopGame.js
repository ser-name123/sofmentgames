import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

export class BloxdHopGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.running = false;
    this.destroyed = false;
    this.stage = 1;
    this.elapsed = 0;

    this.yaw = 0;
    this.pitch = -0.28;
    this.keys = { f: false, b: false, l: false, r: false, jump: false };

    this.playerPos = new THREE.Vector3(0, 2, 0);
    this.playerVel = new THREE.Vector3(0, 0, 0);
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.runTime = 0;
    this.coins = 0;
    this.checkpointIdx = 0;
    this.respawnPos = new THREE.Vector3(0, 2.5, 0);

    this.blocks = [];
    this.bots = [];
    this.clouds = [];
    this.decorIslands = [];
    this.collectibles = [];

    this.lastTime = performance.now();
    this.rafId = null;

    this.init3D();
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  makeBlockTexture(topCol, sideCol) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = sideCol;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = topCol;
    g.fillRect(0, 0, 64, 18);
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, 62, 62);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(Math.random() * 60, Math.random() * 60, 4, 4);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    return t;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#38bdf8');
    this.scene.fog = new THREE.Fog('#bae6fd', 50, 145);

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 180);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Gradient Voxel Sky Dome
    const skyCv = document.createElement('canvas');
    skyCv.width = 64; skyCv.height = 256;
    const sCtx = skyCv.getContext('2d');
    const sg = sCtx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0.0, '#0369a1');
    sg.addColorStop(0.42, '#0ea5e9');
    sg.addColorStop(0.75, '#7dd3fc');
    sg.addColorStop(1.0, '#e0f2fe');
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 64, 256);
    const skyTex = new THREE.CanvasTexture(skyCv);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(155, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));

    // Voxel Sun
    const sunBlock = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 2),
      new THREE.MeshBasicMaterial({ color: '#fef08a', fog: false })
    );
    sunBlock.position.set(35, 42, -120);
    this.scene.add(sunBlock);

    const hemi = new THREE.HemisphereLight('#ffffff', '#38bdf8', 0.95);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fffbeb', 1.45);
    sun.position.set(18, 32, 14);
    sun.castShadow = true;
    this.scene.add(sun);

    this.mats = {
      grass: new THREE.MeshStandardMaterial({ map: this.makeBlockTexture('#22c55e', '#78350f'), roughness: 0.85 }),
      stone: new THREE.MeshStandardMaterial({ map: this.makeBlockTexture('#94a3b8', '#475569'), roughness: 0.8 }),
      bounce: new THREE.MeshStandardMaterial({ map: this.makeBlockTexture('#4ade80', '#16a34a'), emissive: '#16a34a', emissiveIntensity: 0.35, roughness: 0.25 }),
      ice: new THREE.MeshStandardMaterial({ color: '#67e8f9', roughness: 0.12, metalness: 0.25 }),
      checkpoint: new THREE.MeshStandardMaterial({ map: this.makeBlockTexture('#fbbf24', '#b45309'), emissive: '#d97706', emissiveIntensity: 0.35 }),
      finish: new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.45 }),
    };

    this.buildPlayerMesh();
    this.buildClouds();
    this.buildDecorIslands();
  }

  buildPlayerMesh() {
    this.playerMesh = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.5 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.7 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.58), skinMat);
    head.position.y = 1.56;
    head.castShadow = true;
    this.playerMesh.add(head);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.62), hairMat);
    hair.position.y = 1.82;
    this.playerMesh.add(hair);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.36), shirtMat);
    torso.position.y = 0.92;
    torso.castShadow = true;
    this.playerMesh.add(torso);

    const armGeo = new THREE.BoxGeometry(0.22, 0.66, 0.24);
    this.pLeftArm = new THREE.Mesh(armGeo, shirtMat);
    this.pLeftArm.position.set(-0.44, 0.94, 0);
    this.playerMesh.add(this.pLeftArm);

    this.pRightArm = new THREE.Mesh(armGeo, shirtMat);
    this.pRightArm.position.set(0.44, 0.94, 0);
    this.playerMesh.add(this.pRightArm);

    const legGeo = new THREE.BoxGeometry(0.26, 0.56, 0.28);
    this.pLeftLeg = new THREE.Mesh(legGeo, pantsMat);
    this.pLeftLeg.position.set(-0.16, 0.28, 0);
    this.playerMesh.add(this.pLeftLeg);

    this.pRightLeg = new THREE.Mesh(legGeo, pantsMat);
    this.pRightLeg.position.set(0.16, 0.28, 0);
    this.playerMesh.add(this.pRightLeg);

    this.scene.add(this.playerMesh);
  }

  buildClouds() {
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 });
    for (let i = 0; i < 20; i++) {
      const grp = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(9 + Math.random() * 6, 2.2, 5), cloudMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(5, 1.8, 4), cloudMat);
      b2.position.set(2, 1.4, 0);
      grp.add(b1, b2);
      grp.position.set((Math.random() - 0.5) * 130, 15 + Math.random() * 14, -Math.random() * 150);
      this.scene.add(grp);
      this.clouds.push(grp);
    }
  }

  buildDecorIslands() {
    const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.8 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const isl = new THREE.Group();
      const side = i % 2 === 0 ? -1 : 1;
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.4, 5.5), this.mats.grass);
      isl.add(base);
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.8, 0.8), trunkMat);
      trunk.position.y = 2.4;
      isl.add(trunk);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.2), leafMat);
      canopy.position.y = 4.2;
      isl.add(canopy);
      isl.position.set(side * (16 + Math.random() * 16), -4 + Math.random() * 12, -i * 14 - 8);
      this.scene.add(isl);
      this.decorIslands.push(isl);
    }
  }

  clearCourse() {
    for (const b of this.blocks) this.scene.remove(b.mesh);
    for (const bot of this.bots) this.scene.remove(bot.mesh);
    for (const c of this.collectibles) this.scene.remove(c.mesh);
    this.blocks = [];
    this.bots = [];
    this.collectibles = [];
  }

  startMatch(stage = 1) {
    this.clearCourse();
    this.stage = stage;
    this.elapsed = 0;
    this.running = true;
    this.checkpointIdx = 0;
    this.yaw = 0;
    this.pitch = -0.28;

    this.buildCourse(stage);
    this.respawnPos.set(0, 2.5, 0);
    this.playerPos.copy(this.respawnPos);
    this.playerVel.set(0, 0, 0);

    // Spawn 4 AI Voxel Bots
    const botColors = ['#ef4444', '#10b981', '#f59e0b', '#a855f7'];
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.5, 0.5),
        new THREE.MeshStandardMaterial({ color: botColors[i], roughness: 0.5 })
      );
      mesh.position.set((i - 1.5) * 0.9, 1.5, -1);
      this.scene.add(mesh);
      this.bots.push({
        mesh,
        targetIdx: 1,
        progress: Math.random() * 0.5,
        speed: 0.55 + Math.random() * 0.35,
      });
    }

    this.emitHud();
    this.callbacks.onNotice?.(`🧱 Stage ${stage} — Jump across the sky blocks!`);
  }

  addBlock(x, y, z, w, h, d, type = 'grass', extra = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats[type] || this.mats.grass);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;

    if (type === 'checkpoint') {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
      pole.position.set(w / 2 - 0.4, h / 2 + 1.3, 0);
      mesh.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.08), new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
      flag.position.set(w / 2 - 0.85, h / 2 + 2.25, 0);
      mesh.add(flag);
    } else if (type === 'finish') {
      const archMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.7, roughness: 0.25 });
      for (const sx of [-w / 2 + 0.35, w / 2 - 0.35]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 0.45), archMat);
        col.position.set(sx, h / 2 + 1.8, 0);
        mesh.add(col);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, 0.55), archMat);
      top.position.set(0, h / 2 + 3.6, 0);
      mesh.add(top);
    } else if (Math.random() < 0.42 && extra.idx) {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#ca8a04', emissiveIntensity: 0.5 })
      );
      star.position.set(x, y + h / 2 + 1.15, z);
      this.scene.add(star);
      this.collectibles.push({ mesh: star });
    }

    this.scene.add(mesh);
    this.blocks.push({ mesh, x, y, z, baseX: x, w, h, d, type, ...extra });
  }

  buildCourse(stage) {
    // Start platform
    this.addBlock(0, 0, 0, 5.5, 1.2, 5.5, 'grass');

    let cx = 0, cy = 0, cz = -5.5;
    const total = 18 + stage * 4;
    for (let i = 1; i <= total; i++) {
      const isCheckpoint = i % 6 === 0 && i < total;
      const isFinish = i === total;
      let type = 'grass';
      if (isFinish) type = 'finish';
      else if (isCheckpoint) type = 'checkpoint';
      else if (i % 5 === 0) type = 'bounce';
      else if (i % 4 === 0) type = 'ice';
      else if (i % 3 === 0) type = 'stone';

      const w = isCheckpoint || isFinish ? 4.5 : Math.max(2.1, 3.2 - stage * 0.12);
      const d = isCheckpoint || isFinish ? 4.5 : Math.max(2.1, 3.2 - stage * 0.12);
      const moving = !isCheckpoint && !isFinish && i % 7 === 0;

      this.addBlock(cx, cy, cz, w, 1.0, d, type, {
        idx: i,
        moving,
        phase: i * 0.9,
      });

      const gapZ = type === 'bounce' ? 6.2 : (3.8 + Math.random() * 1.4);
      cz -= gapZ;
      cx += (Math.random() - 0.5) * 4.2;
      cx = Math.max(-7, Math.min(7, cx));
      cy += type === 'bounce' ? 2.2 : (Math.random() - 0.38) * 1.1;
      cy = Math.max(-2, Math.min(10, cy));
    }
  }

  setMoveInput(dir, val) {
    this.keys[dir] = val;
  }

  jump() {
    if (!this.running) return;
    this.jumpBuffer = 0.14;
    if (this.onGround || this.coyoteTimer > 0) {
      this.playerVel.y = 11.2;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      sound.uiClick();
    }
  }

  addLook(dx, dy) {
    this.yaw -= dx * 0.0055;
    this.pitch = Math.max(-1.1, Math.min(0.45, this.pitch - dy * 0.004));
  }

  onResize() {
    if (this.destroyed) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }

  emitHud() {
    const lastBlock = this.blocks[this.blocks.length - 1];
    const pct = lastBlock ? Math.max(0, Math.min(100, Math.round((Math.abs(this.playerPos.z) / Math.abs(lastBlock.z)) * 100))) : 0;
    this.callbacks.onHudUpdate?.({
      stage: this.stage,
      checkpoint: this.checkpointIdx,
      pct,
      time: this.elapsed.toFixed(1),
    });
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running) {
      this.elapsed += dt;

      // Move moving platforms
      for (const b of this.blocks) {
        if (b.moving) {
          b.x = b.baseX + Math.sin(this.elapsed * 1.8 + b.phase) * 2.4;
          b.mesh.position.x = b.x;
        }
      }

      // Player movement relative to yaw
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3();
      if (this.keys.f) move.add(fwd);
      if (this.keys.b) move.sub(fwd);
      if (this.keys.r) move.add(right);
      if (this.keys.l) move.sub(right);
      if (move.lengthSq() > 0) move.normalize();

      const speed = 10.2;
      this.playerVel.x = move.x * speed;
      this.playerVel.z = move.z * speed;
      this.playerVel.y -= 26 * dt;

      if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
      if (this.jumpBuffer > 0) this.jumpBuffer -= dt;

      this.playerPos.addScaledVector(this.playerVel, dt);
      this.onGround = false;

      // Block AABB top-surface collisions
      for (const b of this.blocks) {
        const halfW = b.w / 2 + 0.35;
        const halfD = b.d / 2 + 0.35;
        const topY = b.y + b.h / 2;
        if (
          Math.abs(this.playerPos.x - b.x) <= halfW &&
          Math.abs(this.playerPos.z - b.z) <= halfD &&
          this.playerPos.y >= topY - 0.55 &&
          this.playerPos.y <= topY + 0.25 &&
          this.playerVel.y <= 0
        ) {
          this.playerPos.y = topY;
          this.playerVel.y = 0;
          this.onGround = true;
          this.coyoteTimer = 0.14;

          if (b.type === 'bounce') {
            this.playerVel.y = 16.0;
            this.onGround = false;
            this.coyoteTimer = 0;
            sound.merge?.(16);
          } else if (this.jumpBuffer > 0) {
            this.playerVel.y = 11.2;
            this.onGround = false;
            this.jumpBuffer = 0;
            sound.uiClick();
          } else if (b.type === 'checkpoint' && (b.idx || 0) > this.checkpointIdx) {
            this.checkpointIdx = b.idx;
            this.respawnPos.set(b.x, topY + 1.5, b.z);
            sound.merge?.(32);
            this.callbacks.onNotice?.('🚩 Checkpoint Reached!');
          } else if (b.type === 'finish') {
            this.running = false;
            sound.merge?.(2048);
            this.callbacks.onStageClear?.({ stage: this.stage, time: this.elapsed.toFixed(1) });
            break;
          }
        }
      }

      if (this.keys.jump && (this.onGround || this.coyoteTimer > 0)) this.jump();

      // Collectible Stars
      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const c = this.collectibles[i];
        c.mesh.rotation.y += dt * 3;
        if (c.mesh.position.distanceTo(new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z)) < 1.35) {
          this.coins++;
          sound.merge?.(8);
          this.scene.remove(c.mesh);
          this.collectibles.splice(i, 1);
        }
      }

      // Respawn if fallen into sky void
      if (this.playerPos.y < -12) {
        sound.hit?.();
        this.playerPos.copy(this.respawnPos);
        this.playerVel.set(0, 0, 0);
        this.callbacks.onNotice?.('↩️ Respawned at Checkpoint!');
      }

      this.playerMesh.position.copy(this.playerPos);
      this.playerMesh.rotation.y = this.yaw;

      // Animate voxel arms & legs
      if (move.lengthSq() > 0 && this.onGround) {
        this.runTime += dt * 12;
        this.pLeftLeg.rotation.x = Math.sin(this.runTime) * 0.7;
        this.pRightLeg.rotation.x = -Math.sin(this.runTime) * 0.7;
        this.pLeftArm.rotation.x = -Math.sin(this.runTime) * 0.7;
        this.pRightArm.rotation.x = Math.sin(this.runTime) * 0.7;
      } else if (!this.onGround) {
        this.pLeftLeg.rotation.x = 0.35;
        this.pRightLeg.rotation.x = -0.35;
        this.pLeftArm.rotation.x = -0.6;
        this.pRightArm.rotation.x = -0.6;
      } else {
        this.pLeftLeg.rotation.x = 0;
        this.pRightLeg.rotation.x = 0;
        this.pLeftArm.rotation.x = 0;
        this.pRightArm.rotation.x = 0;
      }

      // Update AI Bots hopping between blocks
      for (const bot of this.bots) {
        const curB = this.blocks[Math.min(this.blocks.length - 1, bot.targetIdx)];
        if (curB) {
          const tx = curB.x;
          const tz = curB.z;
          const ty = curB.y + curB.h / 2 + 0.75;
          bot.mesh.position.x += (tx - bot.mesh.position.x) * dt * 2.2 * bot.speed;
          bot.mesh.position.z += (tz - bot.mesh.position.z) * dt * 2.2 * bot.speed;
          bot.mesh.position.y += (ty + Math.abs(Math.sin(this.elapsed * 5 + bot.targetIdx)) * 0.9 - bot.mesh.position.y) * dt * 6;
          if (Math.hypot(tx - bot.mesh.position.x, tz - bot.mesh.position.z) < 0.8 && bot.targetIdx < this.blocks.length - 1) {
            bot.targetIdx++;
          }
        }
      }

      // Smooth 3rd-person follow camera
      const camDist = 6.2;
      const cx = this.playerPos.x + Math.sin(this.yaw) * Math.cos(this.pitch) * camDist;
      const cy = this.playerPos.y + 2.2 - Math.sin(this.pitch) * camDist;
      const cz = this.playerPos.z + Math.cos(this.yaw) * Math.cos(this.pitch) * camDist;
      this.camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 12));
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);

      this.emitHud();
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  }
}
