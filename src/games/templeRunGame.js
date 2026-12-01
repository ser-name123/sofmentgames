import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const LANES = [-2.3, 0, 2.3];
const SEG_LEN = 14;
const NUM_SEGS = 12;

export class TempleRunGame {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.running = false;
    this.destroyed = false;
    this.speed = 18;
    this.distance = 0;
    this.coins = 0;
    this.score = 0;

    this.lane = 1;
    this.targetX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.isJumping = false;
    this.slideTimer = 0;
    this.runTime = 0;

    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.boostTimer = 0;

    this.segments = [];
    this.obstacles = [];
    this.coinItems = [];
    this.powerItems = [];
    this.fireflies = [];

    this.lastTime = performance.now();
    this.rafId = null;

    this.init3D();
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  makeStoneTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#5c5346';
    g.fillRect(0, 0, 512, 512);

    // Fine sandstone grain
    for (let i = 0; i < 3500; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,230,0.06)' : 'rgba(20,16,12,0.09)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }

    // Subtle carved stone slab lines
    g.strokeStyle = 'rgba(28, 22, 16, 0.45)';
    g.lineWidth = 3;
    for (let y = 0; y < 512; y += 64) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
      const offset = (y / 64) % 2 === 0 ? 0 : 64;
      for (let x = offset; x < 512; x += 128) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke();
      }
    }

    // Soft organic moss along edges
    const grad = g.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(22, 101, 52, 0.48)');
    grad.addColorStop(0.14, 'rgba(22, 101, 52, 0.0)');
    grad.addColorStop(0.86, 'rgba(22, 101, 52, 0.0)');
    grad.addColorStop(1, 'rgba(22, 101, 52, 0.48)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#16261d');
    this.scene.fog = new THREE.FogExp2('#1b2e23', 0.017);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.set(0, 3.8, 5.8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Gradient Jungle Sunset Sky Dome
    const skyCv = document.createElement('canvas');
    skyCv.width = 64; skyCv.height = 256;
    const sCtx = skyCv.getContext('2d');
    const skyGrad = sCtx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0.0, '#091510');
    skyGrad.addColorStop(0.38, '#1b4332');
    skyGrad.addColorStop(0.65, '#b45309');
    skyGrad.addColorStop(0.85, '#f59e0b');
    skyGrad.addColorStop(1.0, '#132a1c');
    sCtx.fillStyle = skyGrad;
    sCtx.fillRect(0, 0, 64, 256);
    const skyTex = new THREE.CanvasTexture(skyCv);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(140, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Golden-Emerald Jungle Sunlight
    const hemi = new THREE.HemisphereLight('#fde68a', '#064e3b', 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fbbf24', 1.75);
    sun.position.set(14, 22, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#fef08a', fog: false })
    );
    sunOrb.position.set(20, 22, -105);
    this.scene.add(sunOrb);

    // Deep Misty Jungle Valley & Dark Emerald River below bridge
    const valley = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 280),
      new THREE.MeshStandardMaterial({ color: '#0b1e13', roughness: 0.95 })
    );
    valley.rotation.x = -Math.PI / 2;
    valley.position.set(0, -6.5, -60);
    this.scene.add(valley);

    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 280),
      new THREE.MeshStandardMaterial({ color: '#0d4a44', roughness: 0.18, metalness: 0.45 })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -6.35, -60);
    this.scene.add(river);

    // Distant Jungle Mountain Silhouettes & Temple Pyramid
    const mtnMat = new THREE.MeshBasicMaterial({ color: '#0f2419', fog: true });
    for (let i = -4; i <= 4; i++) {
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(28 + (Math.abs(i) % 2) * 12, 34, 6), mtnMat);
      mtn.position.set(i * 30, 6, -125 - Math.abs(i) * 6);
      this.scene.add(mtn);
    }

    this.stoneTex = this.makeStoneTexture();
    this.buildPlayer3D();
    this.buildGuardianChaser();
    this.buildInitialTrack();
    this.buildFireflies();
  }

  buildFireflies() {
    const geo = new THREE.SphereGeometry(0.08, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: '#bef264' });
    for (let i = 0; i < 36; i++) {
      const f = new THREE.Mesh(geo, mat);
      f.position.set((Math.random() - 0.5) * 18, 1 + Math.random() * 6, -Math.random() * 80);
      f.userData = { baseY: f.position.y, phase: Math.random() * Math.PI * 2 };
      this.scene.add(f);
      this.fireflies.push(f);
    }
  }

  buildPlayer3D() {
    this.playerGroup = new THREE.Group();

    const vestMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.55 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.65 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#eab676', roughness: 0.5 });
    const hatMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.6 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });

    this.bodyPivot = new THREE.Group();
    this.playerGroup.add(this.bodyPivot);

    // Torso & Backpack
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.78, 14), vestMat);
    torso.position.y = 1.24;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.26), hatMat);
    pack.position.set(0, 1.28, 0.28);
    pack.castShadow = true;
    this.bodyPivot.add(pack);

    // Scarf fluttering behind
    this.scarf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.65), scarfMat);
    this.scarf.position.set(0, 1.56, 0.36);
    this.bodyPivot.add(this.scarf);

    // Head + Safari Hat
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
    head.position.y = 1.86;
    head.castShadow = true;
    this.bodyPivot.add(head);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 20), hatMat);
    brim.position.y = 2.02;
    this.bodyPivot.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.22, 18), hatMat);
    crown.position.y = 2.13;
    this.bodyPivot.add(crown);

    // Pivoting Arms (shoulder joints)
    const makeArm = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.55, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.36, 10), shirtMat);
      sleeve.position.y = -0.18;
      pivot.add(sleeve);
      const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.32, 10), skinMat);
      hand.position.y = -0.48;
      pivot.add(hand);
      this.bodyPivot.add(pivot);
      return pivot;
    };
    this.leftArm = makeArm(-0.4);
    this.rightArm = makeArm(0.4);

    // Pivoting Legs (hip joints)
    const makeLeg = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.85, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.56, 10), pantsMat);
      leg.position.y = -0.28;
      leg.castShadow = true;
      pivot.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.3), bootMat);
      boot.position.set(0, -0.68, -0.04);
      boot.castShadow = true;
      pivot.add(boot);
      this.bodyPivot.add(pivot);
      return pivot;
    };
    this.leftLeg = makeLeg(-0.16);
    this.rightLeg = makeLeg(0.16);

    // Shield bubble
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.32, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.45 })
    );
    this.shieldMesh.position.y = 1.15;
    this.shieldMesh.visible = false;
    this.playerGroup.add(this.shieldMesh);

    this.scene.add(this.playerGroup);
  }

  buildGuardianChaser() {
    this.chaserGroup = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ color: '#1f1612', roughness: 0.9 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), furMat);
    body.position.y = 1.1;
    this.chaserGroup.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), furMat);
    head.position.set(0, 1.75, -0.25);
    this.chaserGroup.add(head);

    for (const ex of [-0.15, 0.15]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeMat);
      eye.position.set(ex, 1.82, -0.62);
      this.chaserGroup.add(eye);
    }
    this.chaserGroup.position.set(0, 0, 7.6);
    this.scene.add(this.chaserGroup);
  }

  createJungleTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3b2316', roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.8 });
    const leafBright = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * scale, 0.48 * scale, 7.6 * scale, 9), trunkMat);
    trunk.position.y = 3.6 * scale;
    trunk.rotation.z = (x > 0 ? -1 : 1) * 0.12;
    tree.add(trunk);

    // Lush layered rainforest canopy clusters
    const topX = (x > 0 ? -1 : 1) * -0.45 * scale;
    const topY = 7.3 * scale;
    const offsets = [
      [0, 0.7, 0, 2.2],
      [-1.3, 0.0, 0.8, 1.7],
      [1.3, 0.1, -0.7, 1.6],
      [0.4, -0.1, 1.3, 1.5],
      [-0.5, 0.2, -1.2, 1.6],
    ];
    offsets.forEach(([ox, oy, oz, rad], idx) => {
      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad * scale, 1),
        idx % 2 === 0 ? leafMat : leafBright
      );
      bush.scale.set(1.15, 0.72, 1.15);
      bush.position.set(topX + ox * scale, topY + oy * scale, oz * scale);
      tree.add(bush);
    });

    tree.position.set(x, -3.5, z);
    return tree;
  }

  createTrackSegment(zPos, idx = 0) {
    const seg = new THREE.Group();
    seg.position.z = zPos;

    const roadMat = new THREE.MeshStandardMaterial({ map: this.stoneTex, roughness: 0.85 });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.9 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35, metalness: 0.7 });

    const road = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.7, SEG_LEN), roadMat);
    road.position.y = -0.35;
    road.receiveShadow = true;
    seg.add(road);

    for (const sx of [-3.95, 3.95]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.9, SEG_LEN), mossMat);
      rail.position.set(sx, 0.08, 0);
      seg.add(rail);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, SEG_LEN), goldMat);
      trim.position.set(sx > 0 ? 3.68 : -3.68, 0.06, 0);
      seg.add(trim);
    }

    // Carved Stone Temple Archway every 2nd segment
    if (idx % 2 === 1) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.1, 1.1), roadMat);
      lintel.position.set(0, 4.9, 0);
      lintel.castShadow = true;
      seg.add(lintel);

      const goldCrest = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.2), goldMat);
      goldCrest.position.set(0, 5.5, 0);
      seg.add(goldCrest);

      // Hanging jungle vines
      for (let vx = -3.4; vx <= 3.4; vx += 1.7) {
        const vine = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.03, 1.1 + Math.random() * 0.9, 6),
          mossMat
        );
        vine.position.set(vx, 3.9, 0.45);
        seg.add(vine);
      }
    }

    // Jungle Trees & Torches along both sides
    for (const px of [-4.6, 4.6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.8, 0.9), roadMat);
      pillar.position.set(px, 2.0, 0);
      pillar.castShadow = true;
      seg.add(pillar);

      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.18, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.7 })
      );
      bowl.position.set(px > 0 ? 3.95 : -3.95, 2.35, 0);
      seg.add(bowl);

      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 1),
        new THREE.MeshBasicMaterial({ color: '#fb923c' })
      );
      flame.scale.set(0.85, 1.5, 0.85);
      flame.position.set(px > 0 ? 3.95 : -3.95, 2.65, 0);
      seg.add(flame);

      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.28 })
      );
      glow.position.copy(flame.position);
      seg.add(glow);

      seg.add(this.createJungleTree(px > 0 ? 7.5 + Math.random() * 4 : -7.5 - Math.random() * 4, (Math.random() - 0.5) * 6, 0.95 + Math.random() * 0.5));
      seg.add(this.createJungleTree(px > 0 ? 12.5 + Math.random() * 5 : -12.5 - Math.random() * 5, (Math.random() - 0.5) * 8, 1.15 + Math.random() * 0.6));
    }

    this.scene.add(seg);
    this.segments.push(seg);
    return seg;
  }

  buildInitialTrack() {
    for (let i = 0; i < NUM_SEGS; i++) {
      this.createTrackSegment(-i * SEG_LEN, i);
    }
  }

  clearDynamicEntities() {
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const c of this.coinItems) this.scene.remove(c.mesh);
    for (const p of this.powerItems) this.scene.remove(p.mesh);
    this.obstacles = [];
    this.coinItems = [];
    this.powerItems = [];
  }

  startMatch() {
    this.clearDynamicEntities();
    this.running = true;
    this.speed = 18;
    this.distance = 0;
    this.coins = 0;
    this.score = 0;
    this.lane = 1;
    this.targetX = LANES[1];
    this.playerY = 0;
    this.velY = 0;
    this.isJumping = false;
    this.slideTimer = 0;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.boostTimer = 0;

    this.playerGroup.position.set(0, 0, 0);
    this.bodyPivot.rotation.set(0, 0, 0);
    this.playerGroup.scale.set(1, 1, 1);

    this.segments.forEach((s, i) => {
      s.position.z = -i * SEG_LEN;
      if (i >= 3) this.spawnOnSegment(-i * SEG_LEN);
    });

    this.callbacks.onHudUpdate?.(this.getHudState());
  }

  spawnOnSegment(zPos) {
    const laneIdx = Math.floor(Math.random() * 3);
    const kindRoll = Math.random();

    if (kindRoll < 0.36) {
      // Mossy Fallen Jungle Log (Jump over)
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 2.0, 12),
        new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.85 })
      );
      log.rotation.z = Math.PI / 2;
      log.position.set(LANES[laneIdx], 0.48, zPos);
      log.castShadow = true;
      this.scene.add(log);
      this.obstacles.push({ mesh: log, lane: laneIdx, type: 'low', z: zPos });

      for (let k = -1; k <= 1; k++) {
        this.spawnCoin(LANES[laneIdx], 1.85 - Math.abs(k) * 0.25, zPos + k * 1.3);
      }
    } else if (kindRoll < 0.66) {
      // Flaming Temple Arch Beam (Slide under)
      const grp = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 2.2, 12),
        new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.6 })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.y = 1.65;
      grp.add(beam);
      for (const sx of [-0.95, 0.95]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), new THREE.MeshStandardMaterial({ map: this.stoneTex }));
        post.position.set(sx, 1.1, 0);
        grp.add(post);
      }
      grp.position.set(LANES[laneIdx], 0, zPos);
      this.scene.add(grp);
      this.obstacles.push({ mesh: grp, lane: laneIdx, type: 'high', z: zPos });
    } else {
      // Carved Jungle Idol Pillar (Switch lane)
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 3.2, 1.3),
        new THREE.MeshStandardMaterial({ map: this.stoneTex, roughness: 0.8 })
      );
      mesh.position.set(LANES[laneIdx], 1.6, zPos);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.obstacles.push({ mesh, lane: laneIdx, type: 'tall', z: zPos });

      const safeLane = (laneIdx + 1 + Math.floor(Math.random() * 2)) % 3;
      for (let k = -1; k <= 1; k++) {
        this.spawnCoin(LANES[safeLane], 0.85, zPos + k * 1.6);
      }
    }

    if (Math.random() < 0.14) {
      const pLane = Math.floor(Math.random() * 3);
      const types = ['shield', 'magnet', 'boost'];
      const pType = types[Math.floor(Math.random() * types.length)];
      const col = pType === 'shield' ? '#38bdf8' : (pType === 'magnet' ? '#ec4899' : '#fbbf24');
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65 })
      );
      mesh.position.set(LANES[pLane], 1.1, zPos - 4);
      this.scene.add(mesh);
      this.powerItems.push({ mesh, type: pType });
    }
  }

  spawnCoin(x, y, z) {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#b45309', emissiveIntensity: 0.35, metalness: 0.8, roughness: 0.2 })
    );
    coin.rotation.x = Math.PI / 2;
    coin.position.set(x, y, z);
    this.scene.add(coin);
    this.coinItems.push({ mesh: coin });
  }

  moveLane(dir) {
    if (!this.running) return;
    const next = Math.max(0, Math.min(2, this.lane + dir));
    if (next !== this.lane) {
      this.lane = next;
      this.targetX = LANES[this.lane];
      sound.uiClick();
    }
  }

  jump() {
    if (!this.running || this.isJumping) return;
    this.isJumping = true;
    this.slideTimer = 0;
    this.velY = 12.8;
    sound.uiClick();
  }

  slide() {
    if (!this.running) return;
    if (this.isJumping) this.velY = -18;
    this.slideTimer = 0.72;
    sound.uiClick();
  }

  getHudState() {
    return {
      score: Math.floor(this.score),
      coins: this.coins,
      distance: Math.floor(this.distance),
      shield: this.shieldTimer,
      magnet: this.magnetTimer,
      boost: this.boostTimer,
    };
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

    // Animate jungle fireflies
    for (const f of this.fireflies) {
      f.position.y = f.userData.baseY + Math.sin(now * 0.003 + f.userData.phase) * 0.45;
    }

    if (this.running) {
      const curSpeed = this.boostTimer > 0 ? this.speed * 1.55 : this.speed;
      this.speed = Math.min(36, this.speed + dt * 0.24);
      const dz = curSpeed * dt;
      this.distance += dz;
      this.score += dz * (this.boostTimer > 0 ? 2 : 1);

      if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
      this.shieldMesh.visible = this.shieldTimer > 0 || this.boostTimer > 0;
      this.shieldMesh.rotation.y += dt * 2.5;

      // Smooth lane lean & jump physics
      const dx = this.targetX - this.playerGroup.position.x;
      this.playerGroup.position.x += dx * Math.min(1, dt * 14);
      this.bodyPivot.rotation.z = -dx * 0.14;

      if (this.isJumping) {
        this.playerY += this.velY * dt;
        this.velY -= 32 * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.velY = 0;
          this.isJumping = false;
        }
      }
      this.playerGroup.position.y = this.playerY;

      if (this.slideTimer > 0) {
        this.slideTimer -= dt;
        this.playerGroup.scale.y = 0.48;
        this.bodyPivot.rotation.x = -0.55;
      } else {
        this.playerGroup.scale.y += (1 - this.playerGroup.scale.y) * Math.min(1, dt * 15);
        this.bodyPivot.rotation.x += (0.14 - this.bodyPivot.rotation.x) * Math.min(1, dt * 10);
      }

      // Running limb swing + scarf flutter
      this.runTime += dt * curSpeed * 0.65;
      this.scarf.rotation.x = Math.sin(this.runTime * 1.5) * 0.22;
      if (!this.isJumping && this.slideTimer <= 0) {
        this.leftLeg.rotation.x = Math.sin(this.runTime) * 0.9;
        this.rightLeg.rotation.x = -Math.sin(this.runTime) * 0.9;
        this.leftArm.rotation.x = -Math.sin(this.runTime) * 0.85;
        this.rightArm.rotation.x = Math.sin(this.runTime) * 0.85;
      } else {
        this.leftLeg.rotation.x = 0.3;
        this.rightLeg.rotation.x = -0.3;
      }

      // Chaser follows behind
      this.chaserGroup.position.x += (this.playerGroup.position.x - this.chaserGroup.position.x) * Math.min(1, dt * 4);
      this.chaserGroup.position.y = Math.abs(Math.sin(this.runTime)) * 0.25;

      // Scroll track segments
      let minZ = Infinity;
      for (const s of this.segments) {
        s.position.z += dz;
        if (s.position.z < minZ) minZ = s.position.z;
      }
      for (const s of this.segments) {
        if (s.position.z > SEG_LEN * 1.5) {
          s.position.z = minZ - SEG_LEN;
          minZ = s.position.z;
          this.spawnOnSegment(s.position.z);
        }
      }

      // Obstacles
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        o.mesh.position.z += dz;
        const oz = o.mesh.position.z;

        if (Math.abs(oz) < 0.75 && Math.abs(o.mesh.position.x - this.playerGroup.position.x) < 1.15) {
          const hitLow = o.type === 'low' && this.playerY < 0.95;
          const hitHigh = o.type === 'high' && this.slideTimer <= 0;
          const hitTall = o.type === 'tall';

          if (hitLow || hitHigh || hitTall) {
            if (this.boostTimer > 0) {
              // Smash through!
            } else if (this.shieldTimer > 0) {
              this.shieldTimer = 0;
              sound.hit?.();
              this.scene.remove(o.mesh);
              this.obstacles.splice(i, 1);
              this.callbacks.onNotice?.('🛡️ Shield saved you!');
              continue;
            } else {
              this.running = false;
              sound.hit?.();
              this.callbacks.onGameOver?.(this.getHudState());
              break;
            }
          }
        }

        if (oz > 12) {
          this.scene.remove(o.mesh);
          this.obstacles.splice(i, 1);
        }
      }

      // Coins
      for (let i = this.coinItems.length - 1; i >= 0; i--) {
        const c = this.coinItems[i];
        c.mesh.position.z += dz;
        c.mesh.rotation.z += dt * 4;

        if (this.magnetTimer > 0 && c.mesh.position.z > -14 && c.mesh.position.z < 2) {
          c.mesh.position.x += (this.playerGroup.position.x - c.mesh.position.x) * dt * 10;
          c.mesh.position.y += (this.playerY + 1 - c.mesh.position.y) * dt * 10;
        }

        const dist = c.mesh.position.distanceTo(new THREE.Vector3(this.playerGroup.position.x, this.playerY + 1, 0));
        if (dist < 1.25) {
          this.coins += 1;
          this.score += 25;
          sound.merge?.(8);
          this.scene.remove(c.mesh);
          this.coinItems.splice(i, 1);
          continue;
        }

        if (c.mesh.position.z > 10) {
          this.scene.remove(c.mesh);
          this.coinItems.splice(i, 1);
        }
      }

      // Powerups
      for (let i = this.powerItems.length - 1; i >= 0; i--) {
        const p = this.powerItems[i];
        p.mesh.position.z += dz;
        p.mesh.rotation.y += dt * 3;
        const dist = p.mesh.position.distanceTo(new THREE.Vector3(this.playerGroup.position.x, this.playerY + 1, 0));
        if (dist < 1.35) {
          if (p.type === 'shield') { this.shieldTimer = 8; this.callbacks.onNotice?.('🛡️ Ancient Shield Active!'); }
          if (p.type === 'magnet') { this.magnetTimer = 8; this.callbacks.onNotice?.('🧲 Coin Magnet Active!'); }
          if (p.type === 'boost') { this.boostTimer = 5; this.callbacks.onNotice?.('⚡ Temple Boost 2X!'); }
          sound.merge?.(64);
          this.scene.remove(p.mesh);
          this.powerItems.splice(i, 1);
          continue;
        }
        if (p.mesh.position.z > 10) {
          this.scene.remove(p.mesh);
          this.powerItems.splice(i, 1);
        }
      }

      this.camera.position.x += (this.playerGroup.position.x * 0.45 - this.camera.position.x) * Math.min(1, dt * 6);
      this.camera.lookAt(this.playerGroup.position.x * 0.35, 1.5, -10);
      this.callbacks.onHudUpdate?.(this.getHudState());
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  }
}
