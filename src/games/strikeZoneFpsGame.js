import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

export class StrikeZoneFpsGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.running = false;
    this.destroyed = false;

    this.hp = 100;
    this.kills = 0;
    this.score = 0;
    this.ammo = 30;
    this.maxAmmo = 30;
    this.reloading = false;
    this.isFiring = false;
    this.fireCooldown = 0;
    this.recoil = 0;
    this.muzzleTimer = 0;
    this.walkTime = 0;

    this.yaw = 0;
    this.pitch = 0;
    this.keys = { f: false, b: false, l: false, r: false };
    this.playerPos = new THREE.Vector3(0, 1.7, 16);
    this.velY = 0;
    this.onGround = true;

    this.enemies = [];
    this.bullets = [];
    this.obstacles = [];

    this.lastTime = performance.now();
    this.rafId = null;

    this.init3D();
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  makeTacticalTexture(type) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    if (type === 'concrete') {
      g.fillStyle = '#4b5563';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2400; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
      }
      g.strokeStyle = 'rgba(17, 24, 39, 0.35)';
      g.lineWidth = 3;
      g.strokeRect(2, 2, 252, 252);
    } else if (type === 'container') {
      g.fillStyle = '#115e59';
      g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(x, 0, 6, 256);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + 6, 0, 3, 256);
      }
    } else {
      // Military wood crate
      g.fillStyle = '#78350f';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#451a03';
      g.lineWidth = 10;
      g.strokeRect(5, 5, 246, 246);
      g.beginPath();
      g.moveTo(10, 10); g.lineTo(246, 246);
      g.moveTo(246, 10); g.lineTo(10, 246);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#64748b');
    this.scene.fog = new THREE.Fog('#94a3b8', 28, 95);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 150);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Realistic Outdoor Dusk Sky Dome
    const skyCv = document.createElement('canvas');
    skyCv.width = 64; skyCv.height = 256;
    const sCtx = skyCv.getContext('2d');
    const sg = sCtx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0.0, '#1e3a5f');
    sg.addColorStop(0.45, '#475569');
    sg.addColorStop(0.75, '#cbd5e1');
    sg.addColorStop(1.0, '#94a3b8');
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 64, 256);
    const skyTex = new THREE.CanvasTexture(skyCv);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(135, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    ));

    this.scene.add(new THREE.HemisphereLight('#f1f5f9', '#334155', 0.95));
    const sun = new THREE.DirectionalLight('#fff7ed', 1.65);
    sun.position.set(18, 30, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);

    this.buildArena();
    this.buildWeaponViewmodel();
    this.raycaster = new THREE.Raycaster();
  }

  buildArena() {
    const floorTex = this.makeTacticalTexture('concrete');
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(18, 18);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 64),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Concrete Perimeter Walls
    const wallTex = this.makeTacticalTexture('concrete');
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.repeat.set(12, 1);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 });
    for (const [x, z, w, d] of [[0, -32, 64, 1.5], [0, 32, 64, 1.5], [-32, 0, 1.5, 64], [32, 0, 1.5, 64]]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 6.5, d), wallMat);
      wall.position.set(x, 3.25, z);
      wall.receiveShadow = true;
      this.scene.add(wall);
    }

    // Distant Warehouse / City Silhouettes outside arena
    const bldgMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9 });
    for (let i = -3; i <= 3; i++) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(9, 14 + (Math.abs(i) % 3) * 6, 9), bldgMat);
      b1.position.set(i * 15, 7, -46);
      this.scene.add(b1);
    }

    // Shipping Containers & Military Wood Crates
    const crateMat = new THREE.MeshStandardMaterial({ map: this.makeTacticalTexture('crate'), roughness: 0.8 });
    const containerMat = new THREE.MeshStandardMaterial({ map: this.makeTacticalTexture('container'), roughness: 0.55, metalness: 0.25 });
    const boxes = [
      [-10, -8, 5.2, 3.2, 2.5, containerMat],
      [10, -8, 5.2, 3.2, 2.5, containerMat],
      [0, 0, 3.4, 2.4, 3.4, crateMat],
      [-12, 10, 3.0, 2.2, 3.0, crateMat],
      [12, 10, 3.0, 2.2, 3.0, crateMat],
      [0, -17, 6.4, 3.2, 2.5, containerMat],
    ];
    for (const [x, z, w, h, d, mat] of boxes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      this.obstacles.push({ x, z, hw: w / 2 + 0.5, hd: d / 2 + 0.5 });
    }
  }

  buildWeaponViewmodel() {
    this.gunGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.82, roughness: 0.25 });
    const tanMat = new THREE.MeshStandardMaterial({ color: '#785a3c', metalness: 0.15, roughness: 0.65 });
    const blackMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.3, roughness: 0.7 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });

    // Upper & Lower Receiver
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.08, 0.48), metalMat);
    upper.position.set(0, 0.03, -0.04);
    this.gunGroup.add(upper);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.075, 0.34), tanMat);
    lower.position.set(0, -0.04, 0.02);
    this.gunGroup.add(lower);

    // Picatinny Top Rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.56), metalMat);
    rail.position.set(0, 0.075, -0.14);
    this.gunGroup.add(rail);

    // Quad-Rail Handguard + Suppressor Barrel
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.082, 0.32), tanMat);
    handguard.position.set(0, 0.02, -0.36);
    this.gunGroup.add(handguard);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 12), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.58);
    this.gunGroup.add(barrel);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 14), blackMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.025, -0.74);
    this.gunGroup.add(suppressor);

    // Holographic Red-Dot Optic
    const opticBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.11), metalMat);
    opticBody.position.set(0, 0.11, -0.06);
    this.gunGroup.add(opticBody);
    const opticGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.04, 0.038),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    opticGlass.position.set(0, 0.112, -0.06);
    this.gunGroup.add(opticGlass);
    const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    redDot.position.set(0, 0.112, -0.06);
    this.gunGroup.add(redDot);

    // Magazine, Pistol Grip & Vertical Foregrip
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.2, 0.075), blackMat);
    mag.position.set(0, -0.15, -0.07);
    mag.rotation.x = 0.24;
    this.gunGroup.add(mag);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.065), blackMat);
    grip.position.set(0, -0.11, 0.12);
    grip.rotation.x = -0.32;
    this.gunGroup.add(grip);

    const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.11, 10), blackMat);
    foregrip.position.set(0, -0.07, -0.34);
    this.gunGroup.add(foregrip);

    // Gloved Support Hand & Trigger Hand
    const supportHand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.085, 0.13), gloveMat);
    supportHand.position.set(-0.02, -0.07, -0.34);
    this.gunGroup.add(supportHand);

    const triggerHand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.08, 0.11), gloveMat);
    triggerHand.position.set(0, -0.1, 0.12);
    this.gunGroup.add(triggerHand);

    this.muzzleFlash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    this.muzzleFlash.position.set(0, 0.025, -0.88);
    this.muzzleFlash.visible = false;
    this.gunGroup.add(this.muzzleFlash);

    this.gunGroup.position.set(0.26, -0.25, -0.45);
    this.camera.add(this.gunGroup);
  }

  spawnEnemy() {
    const grp = new THREE.Group();
    const armorMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.65 });
    const vestMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.55 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d6a87c', roughness: 0.6 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.4, metalness: 0.35 });
    const visorMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });

    // Torso + Tactical Plate Carrier Vest
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.86, 12), armorMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    torso.userData = { isHead: false };
    grp.add(torso);

    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.44), vestMat);
    vest.position.y = 1.24;
    vest.userData = { isHead: false };
    grp.add(vest);

    // Head + Rounded Combat Helmet + Goggles
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
    head.position.y = 1.88;
    head.castShadow = true;
    head.userData = { isHead: true };
    grp.add(head);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
    helmet.position.y = 1.9;
    helmet.userData = { isHead: true };
    grp.add(helmet);

    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.12), visorMat);
    goggles.position.set(0, 1.9, 0.21);
    goggles.userData = { isHead: true };
    grp.add(goggles);

    // Arms & Rifle
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.65, 8), armorMat);
    lArm.position.set(-0.4, 1.22, 0.14);
    lArm.rotation.x = -0.8;
    grp.add(lArm);

    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.65, 8), armorMat);
    rArm.position.set(0.38, 1.22, 0.18);
    rArm.rotation.x = -1.1;
    grp.add(rArm);

    const eGun = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.72), helmetMat);
    eGun.position.set(0.22, 1.28, 0.48);
    grp.add(eGun);

    // Pivoting Legs & Boots
    const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.75, 10);
    const lLeg = new THREE.Mesh(legGeo, armorMat);
    lLeg.position.set(-0.16, 0.38, 0);
    lLeg.castShadow = true;
    grp.add(lLeg);

    const rLeg = new THREE.Mesh(legGeo, armorMat);
    rLeg.position.set(0.16, 0.38, 0);
    rLeg.castShadow = true;
    grp.add(rLeg);

    const ang = Math.random() * Math.PI * 2;
    const rad = 18 + Math.random() * 10;
    grp.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    this.scene.add(grp);

    this.enemies.push({
      mesh: grp,
      lLeg,
      rLeg,
      hitMeshes: [torso, vest, head, helmet, goggles],
      hp: 100,
      shootTimer: 1.2 + Math.random() * 1.5,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      walkPhase: Math.random() * Math.PI * 2,
    });
  }

  startMatch() {
    for (const e of this.enemies) this.scene.remove(e.mesh);
    for (const b of this.bullets) this.scene.remove(b.mesh);
    this.enemies = [];
    this.bullets = [];

    this.running = true;
    this.hp = 100;
    this.kills = 0;
    this.score = 0;
    this.ammo = 30;
    this.reloading = false;
    this.yaw = 0;
    this.pitch = 0;
    this.playerPos.set(0, 1.7, 16);
    this.velY = 0;

    for (let i = 0; i < 4; i++) this.spawnEnemy();
    this.emitHud();
    this.callbacks.onNotice?.('🔫 Click screen to lock aim — Eliminate enemy bots!');
  }

  setMoveInput(dir, val) {
    this.keys[dir] = val;
  }

  addLook(dx, dy) {
    this.yaw -= dx * 0.0028;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - dy * 0.0024));
  }

  jump() {
    if (!this.running || !this.onGround) return;
    this.velY = 9.5;
    this.onGround = false;
  }

  reload() {
    if (!this.running || this.reloading || this.ammo === this.maxAmmo) return;
    this.reloading = true;
    sound.uiClick();
    this.emitHud();
    setTimeout(() => {
      if (this.destroyed) return;
      this.ammo = this.maxAmmo;
      this.reloading = false;
      this.emitHud();
    }, 1050);
  }

  setFiring(val) {
    this.isFiring = val;
    if (val) this.shoot();
  }

  shoot() {
    if (!this.running || this.reloading || this.fireCooldown > 0) return;
    if (this.ammo <= 0) { this.reload(); return; }

    this.ammo--;
    this.fireCooldown = 0.14;
    this.recoil = 0.09;
    this.muzzleTimer = 0.05;
    sound.uiClick();

    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const targets = this.enemies.flatMap((e) => e.hitMeshes);
    const hits = this.raycaster.intersectObjects(targets, false);

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const isHead = !!hitObj.userData.isHead;
      const enemy = this.enemies.find((e) => e.hitMeshes.includes(hitObj));
      if (enemy) {
        const dmg = isHead ? 100 : 35;
        enemy.hp -= dmg;
        sound.hit?.();
        this.callbacks.onHitmarker?.(isHead);
        if (enemy.hp <= 0) {
          this.kills++;
          this.score += isHead ? 150 : 100;
          if (isHead) this.callbacks.onNotice?.('💥 HEADSHOT! +150');
          this.scene.remove(enemy.mesh);
          this.enemies = this.enemies.filter((e) => e !== enemy);
          this.spawnEnemy();
        }
      }
    }

    if (this.ammo === 0) this.reload();
    this.emitHud();
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
      hp: Math.round(this.hp),
      kills: this.kills,
      score: this.score,
      ammo: this.reloading ? 'RLD' : `${this.ammo}/${this.maxAmmo}`,
    });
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

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running) {
      if (this.fireCooldown > 0) this.fireCooldown -= dt;
      if (this.isFiring && this.fireCooldown <= 0) this.shoot();
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 0.65);
      if (this.muzzleTimer > 0) {
        this.muzzleTimer -= dt;
        this.muzzleFlash.visible = true;
      } else {
        this.muzzleFlash.visible = false;
      }
      this.gunGroup.position.z = -0.45 + this.recoil;
      this.gunGroup.position.y = (this.reloading ? -0.36 : -0.25) + Math.sin(this.walkTime) * 0.012;
      this.gunGroup.position.x = 0.26 + Math.cos(this.walkTime * 0.5) * 0.008;

      // Passive HP regen (+3/sec)
      if (this.hp < 100) {
        const prev = Math.round(this.hp);
        this.hp = Math.min(100, this.hp + 3 * dt);
        if (Math.round(this.hp) !== prev) this.emitHud();
      }

      // Player Movement
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3();
      if (this.keys.f) move.add(fwd);
      if (this.keys.b) move.sub(fwd);
      if (this.keys.r) move.add(right);
      if (this.keys.l) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize();
        this.walkTime += dt * 10;
      }

      const nextX = Math.max(-30, Math.min(30, this.playerPos.x + move.x * 10 * dt));
      const nextZ = Math.max(-30, Math.min(30, this.playerPos.z + move.z * 10 * dt));
      const blocked = this.obstacles.some((o) => Math.abs(nextX - o.x) < o.hw && Math.abs(nextZ - o.z) < o.hd);
      if (!blocked) {
        this.playerPos.x = nextX;
        this.playerPos.z = nextZ;
      }

      this.velY -= 24 * dt;
      this.playerPos.y += this.velY * dt;
      if (this.playerPos.y <= 1.7) {
        this.playerPos.y = 1.7;
        this.velY = 0;
        this.onGround = true;
      }

      this.camera.position.copy(this.playerPos);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;

      // Enemy AI Movement & Shooting
      for (const e of this.enemies) {
        const toP = new THREE.Vector3().subVectors(this.playerPos, e.mesh.position);
        toP.y = 0;
        const dist = toP.length();
        e.mesh.lookAt(this.playerPos.x, 0, this.playerPos.z);

        if (dist > 8) {
          toP.normalize();
          e.mesh.position.addScaledVector(toP, 3.6 * dt);
        } else {
          const strafe = new THREE.Vector3(-toP.z, 0, toP.x).normalize();
          e.mesh.position.addScaledVector(strafe, e.strafeDir * 2.5 * dt);
        }
        e.walkPhase += dt * 8;
        e.lLeg.rotation.x = Math.sin(e.walkPhase) * 0.55;
        e.rLeg.rotation.x = -Math.sin(e.walkPhase) * 0.55;

        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 1.5 + Math.random() * 1.4;
          const bMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.14, 8, 8),
            new THREE.MeshBasicMaterial({ color: '#ef4444' })
          );
          bMesh.position.copy(e.mesh.position).add(new THREE.Vector3(0, 1.5, 0));
          const dir = new THREE.Vector3().subVectors(this.playerPos, bMesh.position).normalize();
          dir.x += (Math.random() - 0.5) * 0.14;
          dir.y += (Math.random() - 0.5) * 0.08;
          this.scene.add(bMesh);
          this.bullets.push({ mesh: bMesh, vel: dir.multiplyScalar(28), life: 2.5 });
        }
      }

      // Enemy Bullets
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.mesh.position.addScaledVector(b.vel, dt);
        b.life -= dt;
        if (b.mesh.position.distanceTo(this.playerPos) < 0.95) {
          this.hp = Math.max(25, this.hp - 6);
          sound.hit?.();
          this.emitHud();
          this.scene.remove(b.mesh);
          this.bullets.splice(i, 1);
          continue;
        }
        if (b.life <= 0) {
          this.scene.remove(b.mesh);
          this.bullets.splice(i, 1);
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  }
}
