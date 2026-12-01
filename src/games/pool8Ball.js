import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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

function createFeltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Rich tournament emerald gradient
  const grad = ctx.createRadialGradient(512, 256, 40, 512, 256, 560);
  grad.addColorStop(0, '#128552');
  grad.addColorStop(1, '#0a5835');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle woven baize cloth grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 4000; i++) {
    ctx.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2);
  }

  // Head string (baulk line), D-semicircle & spots
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 82, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  // Subtle Sofment Club center watermark crest
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(512, 256, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOFMENT', 512, 246);
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.fillText('8-BALL CLUB', 512, 272);
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.arc(256, 256, 6, 0, Math.PI * 2);
  ctx.arc(708, 256, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorPlanksTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a1412';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#231a16' : '#1d1512';
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, y + 30, 512, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a1d08';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(20, 6, 0, 0.28)' : 'rgba(130, 55, 18, 0.2)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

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
    this.mode = 'cpu'; // 'cpu' | 'pvp' | 'online-host' | 'online-guest'
    this.turn = 'player';
    this.ballsMoving = false;
    this.pottedThisTurn = false;
    this.scratchedThisTurn = false;
    this.firstHitChecked = false;
    this.foulHitThisTurn = false;
    this.playerGroup = null; // 'solids' | 'stripes' | null
    this.cpuGroup = null;
    this.cpuWaitTimer = 0;
    this.playerPotted = 0;
    this.cpuPotted = 0;
    this.shotTimer = 30;
    this.lastHudSec = 30;
    this.shotTimer = 30;
    this.lastHudSec = 30;
    this.netSend = null;
    this.netSyncTimer = 0;

    this._initScene();
    this._initLoungeAndTable();
    this._initCueAndAim();
    this._bindResize();

    this.lastTime = performance.now();
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0d14);
    this.scene.fog = new THREE.FogExp2(0x0b0d14, 0.015);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 140);
    this.camera.position.set(0, 14.5, 17.5);
    this.camera.lookAt(0, -0.3, -0.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xfffbeb, 0x0f172a, 0.55));
    const spot = new THREE.SpotLight(0xfff7ed, 220, 45, Math.PI / 3.2, 0.5, 1.4);
    spot.position.set(0, 18, 2);
    spot.castShadow = true;
    spot.shadow.mapSize.width = 2048;
    spot.shadow.mapSize.height = 2048;
    this.scene.add(spot);
  }

  _initLoungeAndTable() {
    // 3D Hardwood Planks Lounge Floor
    const loungeFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ map: createFloorPlanksTexture(), roughness: 0.7, metalness: 0.1 })
    );
    loungeFloor.rotation.x = -Math.PI / 2;
    loungeFloor.position.y = -4.2;
    loungeFloor.receiveShadow = true;
    this.scene.add(loungeFloor);

    // 3D Billiards Club Back Wall + Wainscoting + Wall Cue Rack
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.85 });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(80, 26), wallMat);
    backWall.position.set(0, 8, -22);
    this.scene.add(backWall);

    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(80, 5.5, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x2a1409, roughness: 0.5 })
    );
    wainscot.position.set(0, -1.5, -21.8);
    this.scene.add(wainscot);

    // Wall Cue Rack with 4 spare cues
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(6, 4.2, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x3b1808, roughness: 0.4 })
    );
    rack.position.set(-8, 3.2, -21.6);
    this.scene.add(rack);
    for (let i = 0; i < 4; i++) {
      const spare = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.1, 4.8, 8),
        new THREE.MeshStandardMaterial({ color: 0xe7c288 })
      );
      spare.position.set(-10 + i * 1.3, 3.2, -21.3);
      this.scene.add(spare);
    }

    // Framed Neon Pool Sign on back wall
    const signFrame = new THREE.Mesh(
      new THREE.BoxGeometry(8, 3.2, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x090c12, emissive: 0x10b981, emissiveIntensity: 0.35 })
    );
    signFrame.position.set(8, 4.2, -21.7);
    this.scene.add(signFrame);

    // Rich tournament felt surface
    const felt = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W, 0.45, TABLE_H),
      new THREE.MeshStandardMaterial({ map: createFeltTexture(), roughness: 0.88, metalness: 0.04 })
    );
    felt.position.y = -0.22;
    felt.receiveShadow = true;
    this.scene.add(felt);

    // Under-table cabinet apron + gold brass trim molding + 4 sculpted legs
    const apron = new THREE.Mesh(
      new RoundedBoxGeometry(TABLE_W + 1.4, 1.5, TABLE_H + 1.4, 3, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x261004, roughness: 0.5 })
    );
    apron.position.y = -1.1;
    this.scene.add(apron);

    const trimMolding = new THREE.Mesh(
      new RoundedBoxGeometry(TABLE_W + 1.52, 0.14, TABLE_H + 1.52, 2, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.25 })
    );
    trimMolding.position.y = -0.35;
    this.scene.add(trimMolding);

    const legGeo = new THREE.CylinderGeometry(0.55, 0.42, 3.6, 16);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1c0b03, roughness: 0.4 });
    for (const [lx, lz] of [[-TABLE_W / 2 + 0.6, -TABLE_H / 2 + 0.6], [TABLE_W / 2 - 0.6, -TABLE_H / 2 + 0.6], [-TABLE_W / 2 + 0.6, TABLE_H / 2 - 0.6], [TABLE_W / 2 - 0.6, TABLE_H / 2 - 0.6]]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, -2.5, lz);
      this.scene.add(leg);
    }

    // Beveled 3D Mahogany Outer Rails
    const railMat = new THREE.MeshPhysicalMaterial({
      map: createWoodTexture(),
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const railThick = 1.25;
    const rails = [
      [0, -TABLE_H / 2 - railThick / 2, TABLE_W + railThick * 2, railThick],
      [0, TABLE_H / 2 + railThick / 2, TABLE_W + railThick * 2, railThick],
      [-TABLE_W / 2 - railThick / 2, 0, railThick, TABLE_H],
      [TABLE_W / 2 + railThick / 2, 0, railThick, TABLE_H],
    ];
    for (const [rx, rz, rw, rd] of rails) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(rw, 0.98, rd, 4, 0.14), railMat);
      m.position.set(rx, 0.25, rz);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // Inner green cushion bevels
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0b5e39, roughness: 0.8 });
    for (const cz of [-TABLE_H / 2 + 0.08, TABLE_H / 2 - 0.08]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W - 1.2, 0.36, 0.18), cushionMat);
      c.position.set(0, 0.26, cz);
      this.scene.add(c);
    }
    for (const cx of [-TABLE_W / 2 + 0.08, TABLE_W / 2 - 0.08]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, TABLE_H - 1.2), cushionMat);
      c.position.set(cx, 0.26, 0);
      this.scene.add(c);
    }

    // Ivory/Gold Diamond Sights inlaid along ALL 4 wooden rails
    const sightGeo = new THREE.BoxGeometry(0.18, 0.06, 0.18);
    const sightMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfef3c7, emissiveIntensity: 0.25 });
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const sx = (i / 4) * (TABLE_W / 2);
      for (const sz of [-TABLE_H / 2 - 0.62, TABLE_H / 2 + 0.62]) {
        const s = new THREE.Mesh(sightGeo, sightMat);
        s.position.set(sx, 0.74, sz);
        s.rotation.y = Math.PI / 4;
        this.scene.add(s);
      }
    }
    for (let j = -1; j <= 1; j++) {
      const sz = (j / 2) * (TABLE_H / 2);
      for (const sx of [-TABLE_W / 2 - 0.62, TABLE_W / 2 + 0.62]) {
        const s = new THREE.Mesh(sightGeo, sightMat);
        s.position.set(sx, 0.74, sz);
        s.rotation.y = Math.PI / 4;
        this.scene.add(s);
      }
    }

    // 6 Pockets + 3D Brushed Brass Pocket Rim Toruses + Leather Drop Cups + Corner Castings
    const pocketMat = new THREE.MeshBasicMaterial({ color: 0x020305 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.94, roughness: 0.18 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.7 });

    for (const [px, pz] of POCKETS) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(POCKET_R, POCKET_R, 0.55, 24), pocketMat);
      p.position.set(px, -0.14, pz);
      this.scene.add(p);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(POCKET_R + 0.05, POCKET_R * 0.72, 1.1, 20), leatherMat);
      cup.position.set(px, -0.7, pz);
      this.scene.add(cup);

      const brassRim = new THREE.Mesh(new THREE.TorusGeometry(POCKET_R + 0.04, 0.1, 10, 24), brassMat);
      brassRim.rotation.x = Math.PI / 2;
      brassRim.position.set(px, 0.08, pz);
      this.scene.add(brassRim);
    }

    // Brushed Brass Corner Plates & Side-Pocket Plates (hides rail seams)
    const cornerPlateGeo = new RoundedBoxGeometry(1.55, 1.04, 1.55, 3, 0.16);
    for (const [cx, cz] of [
      [-TABLE_W / 2 - 0.62, -TABLE_H / 2 - 0.62],
      [TABLE_W / 2 + 0.62, -TABLE_H / 2 - 0.62],
      [-TABLE_W / 2 - 0.62, TABLE_H / 2 + 0.62],
      [TABLE_W / 2 + 0.62, TABLE_H / 2 + 0.62],
    ]) {
      const cp = new THREE.Mesh(cornerPlateGeo, brassMat);
      cp.position.set(cx, 0.25, cz);
      this.scene.add(cp);
    }
    const sidePlateGeo = new RoundedBoxGeometry(1.5, 1.04, 1.32, 3, 0.14);
    for (const sz of [-TABLE_H / 2 - 0.62, TABLE_H / 2 + 0.62]) {
      const sp = new THREE.Mesh(sidePlateGeo, brassMat);
      sp.position.set(0, 0.25, sz);
      this.scene.add(sp);
    }
  }

  _initCueAndAim() {
    // Realistic Multi-Part Tapered Cue Stick (tilted upward so it clears the rail!)
    this.cueGroup = new THREE.Group();
    const stick = new THREE.Group();

    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 3.6, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.4 })
    );
    butt.rotation.z = Math.PI / 2;
    butt.position.x = -8.4;
    stick.add(butt);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.11, 5.8, 14),
      new THREE.MeshStandardMaterial({ color: 0xe7c288, roughness: 0.3 })
    );
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = -3.7;
    stick.add(shaft);

    const ferrule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.055, 0.25, 12),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    ferrule.rotation.z = Math.PI / 2;
    ferrule.position.x = -0.68;
    stick.add(ferrule);

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.052, 0.12, 12),
      new THREE.MeshBasicMaterial({ color: 0x0284c7 })
    );
    tip.rotation.z = Math.PI / 2;
    tip.position.x = -0.5;
    stick.add(tip);

    // Slight realistic upward cue elevation
    stick.position.y = 0.42;
    stick.rotation.z = -0.07;
    this.cueStickMesh = stick;
    this.cueGroup.add(stick);
    this.scene.add(this.cueGroup);

    // Pro Aim Line + Ghost Ball Target Ring
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(10, 0.12, 0)]);
    this.aimLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    this.scene.add(this.aimLine);

    this.ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R * 0.85, BALL_R * 1.08, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.ghostRing.rotation.x = -Math.PI / 2;
    this.ghostRing.position.y = 0.05;
    this.scene.add(this.ghostRing);

    // Target ball predicted path line (makes potting shots super easy!)
    const targetGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(5, 0.12, 0)]);
    this.targetLine = new THREE.Line(
      targetGeo,
      new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 })
    );
    this.targetLine.visible = false;
    this.scene.add(this.targetLine);

    // Red 🚫 FOUL warning sprite shown above an opponent/illegal ball when aimed at
    const fCanvas = document.createElement('canvas');
    fCanvas.width = 128;
    fCanvas.height = 128;
    const fCtx = fCanvas.getContext('2d');
    fCtx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    fCtx.beginPath();
    fCtx.arc(64, 54, 38, 0, Math.PI * 2);
    fCtx.fill();
    fCtx.lineWidth = 8;
    fCtx.strokeStyle = '#ffffff';
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(38, 28);
    fCtx.lineTo(90, 80);
    fCtx.stroke();
    fCtx.fillStyle = '#fca5a5';
    fCtx.font = 'bold 24px Inter, sans-serif';
    fCtx.textAlign = 'center';
    fCtx.fillText('FOUL', 64, 118);

    const fTex = new THREE.CanvasTexture(fCanvas);
    fTex.colorSpace = THREE.SRGBColorSpace;
    this.foulSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fTex, transparent: true, depthTest: false }));
    this.foulSprite.scale.set(1.5, 1.5, 1);
    this.foulSprite.visible = false;
    this.scene.add(this.foulSprite);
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
    const geo = new THREE.SphereGeometry(BALL_R, 28, 22);
    const mat = new THREE.MeshPhysicalMaterial({
      map: createBallTexture(num),
      roughness: 0.1,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.position.set(x, BALL_R, z);
    this.scene.add(mesh);
    return { num, mesh, x, z, vx: 0, vz: 0, potted: false };
  }

  setNetSender(fn) {
    this.netSend = fn;
  }

  startMatch(mode = 'cpu') {
    this.clearBalls();
    this.mode = mode;
    this.running = true;
    this.turn = 'player';
    this.ballsMoving = false;
    this.charging = false;
    this.power = 0;
    this.playerGroup = null;
    this.cpuGroup = null;
    this.playerPotted = 0;
    this.cpuPotted = 0;
    this.shotTimer = 30;
    this.lastHudSec = 30;

    this.cueBall = this._createBall(0, -5.5, 0);
    this.balls.push(this.cueBall);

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
    if (this.mode === 'online-host') {
      this._broadcastState();
    }
  }

  handleNetMessage(msg) {
    if (!msg || !this.running) return;
    if (this.mode === 'online-host') {
      if (msg.type === 'aim' && this.turn === 'p2' && !this.ballsMoving) {
        this.aimAngle = msg.angle;
        this.power = msg.power;
        this.charging = msg.charging;
      } else if (msg.type === 'shoot' && this.turn === 'p2' && !this.ballsMoving) {
        this.charging = false;
        this.power = 0;
        this.aimAngle = msg.angle;
        this._shoot(msg.angle, msg.power);
      }
    } else if (this.mode === 'online-guest') {
      if (msg.type === 'state') {
        this.turn = msg.turn;
        this.ballsMoving = msg.ballsMoving;
        this.playerGroup = msg.playerGroup;
        this.cpuGroup = msg.cpuGroup;
        this.playerPotted = msg.playerPotted;
        this.cpuPotted = msg.cpuPotted;
        if (typeof msg.shotTimer === 'number') this.shotTimer = msg.shotTimer;
        if (this.turn !== 'p2') {
          this.aimAngle = msg.aimAngle;
          this.power = msg.power;
        }
        for (const sb of msg.balls) {
          const b = this.balls.find((x) => x.num === sb.num);
          if (!b) continue;
          if (sb.potted && !b.potted) {
            b.potted = true;
            this.scene.remove(b.mesh);
          }
          if (!b.potted) {
            b.x = sb.x;
            b.z = sb.z;
            b.mesh.position.set(b.x, BALL_R, b.z);
            b.mesh.quaternion.set(sb.qx, sb.qy, sb.qz, sb.qw);
          }
        }
        this._syncHud();
      } else if (msg.type === 'notice' && this.callbacks.onNotice) {
        this.callbacks.onNotice(msg.msg);
      } else if (msg.type === 'gameover') {
        this.running = false;
        if (msg.winner === 'P2') sound.win(); else sound.gameOver();
        this.callbacks.onGameOver(msg.stats);
      }
    }
  }

  _broadcastState() {
    if (this.mode !== 'online-host' || !this.netSend) return;
    this.netSend({
      type: 'state',
      turn: this.turn,
      ballsMoving: this.ballsMoving,
      playerGroup: this.playerGroup,
      cpuGroup: this.cpuGroup,
      playerPotted: this.playerPotted,
      cpuPotted: this.cpuPotted,
      aimAngle: this.aimAngle,
      power: this.power,
      shotTimer: this.shotTimer,
      balls: this.balls.map((b) => ({
        num: b.num,
        x: b.x,
        z: b.z,
        potted: b.potted,
        qx: b.mesh.quaternion.x,
        qy: b.mesh.quaternion.y,
        qz: b.mesh.quaternion.z,
        qw: b.mesh.quaternion.w,
      })),
    });
  }

  clearBalls() {
    for (const b of this.balls) this.scene.remove(b.mesh);
    this.balls = [];
    this.cueBall = null;
  }

  _isHumanTurn() {
    if (this.mode === 'online-host') return this.turn === 'player';
    if (this.mode === 'online-guest') return this.turn === 'p2';
    return this.turn === 'player' || (this.mode === 'pvp' && this.turn === 'p2');
  }

  setAimFromScreen(clientX, clientY) {
    // Lock aim while charging power so hand movement doesn't ruin the shot!
    if (!this.running || !this._isHumanTurn() || this.ballsMoving || this.charging || !this.cueBall) return;
    const ndcX = (clientX / window.innerWidth) * 2 - 1;
    const ndcY = -(clientY / window.innerHeight) * 2 + 1;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_R);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, pt)) {
      this.aimAngle = Math.atan2(pt.z - this.cueBall.z, pt.x - this.cueBall.x);
      if (this.mode === 'online-guest' && this.netSend) {
        this.netSend({ type: 'aim', angle: this.aimAngle, power: this.power, charging: this.charging });
      }
    }
  }

  startCharge() {
    if (!this.running || !this._isHumanTurn() || this.ballsMoving) return;
    this.charging = true;
    this.power = 0.25;
    this.chargeDir = 1;
  }

  releaseShot() {
    if (!this.charging || !this.running) return;
    this.charging = false;
    const finalPower = this.power < 0.32 ? 0.55 : this.power;
    if (this.mode === 'online-guest' && this.netSend) {
      this.netSend({ type: 'shoot', angle: this.aimAngle, power: finalPower });
      this.power = 0;
      return;
    }
    this._shoot(this.aimAngle, finalPower);
    this.power = 0;
  }

  _shoot(angle, powerNorm) {
    const spd = 8 + powerNorm * 32;
    this.cueBall.vx = Math.cos(angle) * spd;
    this.cueBall.vz = Math.sin(angle) * spd;
    this.ballsMoving = true;
    this.pottedThisTurn = false;
    this.scratchedThisTurn = false;
    this.firstHitChecked = false;
    this.foulHitThisTurn = false;
    sound.hit();
  }

  _syncHud() {
    const remaining = this.balls.filter((b) => b.num > 0 && !b.potted).length;
    // Show each player their OWN assigned group (and hide rack until group is confirmed!)
    let myGroup = this.playerGroup;
    if (this.mode === 'online-guest') myGroup = this.cpuGroup;
    else if (this.mode === 'pvp') myGroup = this.turn === 'player' ? this.playerGroup : this.cpuGroup;

    let targetBalls = [];
    if (myGroup) {
      const groupBalls = this.balls
        .filter((b) => {
          if (b.potted || b.num === 0 || b.num === 8) return false;
          if (myGroup === 'solids') return b.num <= 7;
          if (myGroup === 'stripes') return b.num >= 9;
          return false;
        })
        .map((b) => ({ num: b.num, color: BALL_COLORS[b.num], striped: b.num >= 9 }))
        .sort((a, b) => a.num - b.num);

      targetBalls = groupBalls.length > 0
        ? groupBalls
        : this.balls.filter((b) => b.num === 8 && !b.potted).map((b) => ({ num: 8, color: BALL_COLORS[8], striped: false }));
    }

    this.callbacks.onHudUpdate({
      mode: this.mode,
      turn: this.turn,
      remaining,
      myGroup,
      playerGroup: this.playerGroup,
      cpuGroup: this.cpuGroup,
      playerPotted: this.playerPotted,
      cpuPotted: this.cpuPotted,
      power: Math.round(this.power * 100),
      shotTimer: Math.max(0, Math.ceil(this.shotTimer)),
      targetBalls,
    });
  }

  _computeAimRay() {
    const dx = Math.cos(this.aimAngle);
    const dz = Math.sin(this.aimAngle);
    let minT = 24;
    let hitBall = null;

    // Cushion bounds
    const limX = TABLE_W / 2 - BALL_R;
    const limZ = TABLE_H / 2 - BALL_R;
    if (dx > 0.001) minT = Math.min(minT, (limX - this.cueBall.x) / dx);
    if (dx < -0.001) minT = Math.min(minT, (-limX - this.cueBall.x) / dx);
    if (dz > 0.001) minT = Math.min(minT, (limZ - this.cueBall.z) / dz);
    if (dz < -0.001) minT = Math.min(minT, (-limZ - this.cueBall.z) / dz);

    // Ball intersections
    const rSum = BALL_R * 2;
    for (const b of this.balls) {
      if (b.num === 0 || b.potted) continue;
      const ocX = b.x - this.cueBall.x;
      const ocZ = b.z - this.cueBall.z;
      const proj = ocX * dx + ocZ * dz;
      if (proj <= 0) continue;
      const perpSq = ocX * ocX + ocZ * ocZ - proj * proj;
      if (perpSq < rSum * rSum) {
        const thc = Math.sqrt(rSum * rSum - perpSq);
        const t = proj - thc;
        if (t > 0 && t < minT) {
          minT = t;
          hitBall = b;
        }
      }
    }
    return { rayLen: Math.max(0.5, minT), hitBall };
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
    if (this.charging) {
      this.power += this.chargeDir * 0.72 * dt;
      if (this.power >= 1) { this.power = 1; this.chargeDir = -1; }
      if (this.power <= 0.15) { this.power = 0.15; this.chargeDir = 1; }
      this._syncHud();
    }

    if (this.mode === 'online-guest') {
      this._updateCueVisuals();
      return;
    }

    // 30-second shot clock when balls are stationary
    if (!this.ballsMoving) {
      this.shotTimer -= dt;
      const curSec = Math.max(0, Math.ceil(this.shotTimer));
      if (curSec !== this.lastHudSec) {
        this.lastHudSec = curSec;
        this._syncHud();
        if (this.mode === 'online-host') this._broadcastState();
      }
      if (this.shotTimer <= 0) {
        this.charging = false;
        this.power = 0;
        const opp = (this.mode === 'pvp' || this.mode === 'online-host') ? 'p2' : 'cpu';
        this.turn = this.turn === 'player' ? opp : 'player';
        this.shotTimer = 30;
        this.lastHudSec = 30;
        if (this.mode === 'cpu' && this.turn === 'cpu') this.cpuWaitTimer = 0.9;
        sound.gameOver();
        if (this.callbacks.onNotice) this.callbacks.onNotice('⏰ Time up (30s)! Turn switched.');
        this._syncHud();
        if (this.mode === 'online-host') this._broadcastState();
      }
    }

    if (this.mode === 'cpu' && this.turn === 'cpu' && !this.ballsMoving) {
      this.cpuWaitTimer -= dt;
      if (this.cpuWaitTimer <= 0) {
        const targets = this.balls.filter((b) => {
          if (b.num === 0 || b.potted || b.num === 8) return false;
          if (this.cpuGroup === 'solids') return b.num <= 7;
          if (this.cpuGroup === 'stripes') return b.num >= 9;
          return true;
        });
        const target = targets[0] || this.balls.find((b) => b.num === 8 && !b.potted);
        if (target) {
          const ang = Math.atan2(target.z - this.cueBall.z, target.x - this.cueBall.x) + (Math.random() - 0.5) * 0.08;
          this._shoot(ang, 0.55 + Math.random() * 0.3);
        }
      }
    }

    // High-precision physics sub-steps so fast break shots never tunnel
    const subSteps = 6;
    const sdt = dt / subSteps;
    let anyMoving = false;

    for (let step = 0; step < subSteps; step++) {
      for (const b of this.balls) {
        if (b.potted) continue;
        b.x += b.vx * sdt;
        b.z += b.vz * sdt;

        const limX = TABLE_W / 2 - BALL_R;
        const limZ = TABLE_H / 2 - BALL_R;
        if (b.x > limX) { b.x = limX; b.vx *= -0.85; }
        if (b.x < -limX) { b.x = -limX; b.vx *= -0.85; }
        if (b.z > limZ) { b.z = limZ; b.vz *= -0.85; }
        if (b.z < -limZ) { b.z = -limZ; b.vz *= -0.85; }

        // Realistic felt friction (exponential + gentle linear roll-out)
        const spd = Math.hypot(b.vx, b.vz);
        if (spd > 0.001) {
          const damp = Math.exp(-1.15 * sdt);
          const nextSpd = Math.max(0, spd * damp - 0.55 * sdt);
          if (nextSpd < 0.06) {
            b.vx = 0;
            b.vz = 0;
          } else {
            const ratio = nextSpd / spd;
            b.vx *= ratio;
            b.vz *= ratio;
            anyMoving = true;
          }
        }
      }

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
              if (!this.firstHitChecked && (a.num === 0 || b.num === 0)) {
                this.firstHitChecked = true;
                const other = a.num === 0 ? b : a;
                if (this._isIllegalBall(other)) {
                  this.foulHitThisTurn = true;
                  sound.gameOver();
                  if (this.callbacks.onNotice) this.callbacks.onNotice('⚠️ FOUL: Hit wrong ball first!');
                }
              }
              a.vx -= dot * nx * 0.96;
              a.vz -= dot * nz * 0.96;
              b.vx += dot * nx * 0.96;
              b.vz += dot * nz * 0.96;
              if (step === 0 && dot > 1.5) sound.pickup();
            }
          }
        }
      }
    }

    const rollAxis = new THREE.Vector3();
    const rollQuat = new THREE.Quaternion();
    for (const b of this.balls) {
      if (b.potted) continue;
      b.mesh.position.set(b.x, BALL_R, b.z);

      // True 3D quaternion rolling matching ball circumference (no Euler gimbal lock)
      const spd = Math.hypot(b.vx, b.vz);
      if (spd > 0.01) {
        rollAxis.set(b.vz, 0, -b.vx).normalize();
        const angle = (spd * dt) / BALL_R;
        rollQuat.setFromAxisAngle(rollAxis, angle);
        b.mesh.quaternion.premultiply(rollQuat);
      }

      for (const [px, pz] of POCKETS) {
        const pd = Math.hypot(b.x - px, b.z - pz);
        if (pd < POCKET_R * 1.15 && pd > POCKET_R) {
          // Gentle pocket lip suction
          b.vx += ((px - b.x) / pd) * 6 * dt;
          b.vz += ((pz - b.z) / pd) * 6 * dt;
        }
        if (pd < POCKET_R) {
          if (b.num === 0) {
            b.x = -5.5;
            b.z = 0;
            b.vx = 0;
            b.vz = 0;
            this.scratchedThisTurn = true;
            sound.gameOver();
            if (this.callbacks.onNotice) this.callbacks.onNotice('⚠️ FOUL: Cue ball scratched!');
          } else {
            b.potted = true;
            b.vx = 0;
            b.vz = 0;
            this.scene.remove(b.mesh);
            sound.merge(4);

            if (b.num === 8) {
              const activeGroup = this.turn === 'player' ? this.playerGroup : this.cpuGroup;
              const groupLeft = this.balls.some((ob) => {
                if (ob.potted || ob.num === 0 || ob.num === 8) return false;
                if (activeGroup === 'solids') return ob.num <= 7;
                if (activeGroup === 'stripes') return ob.num >= 9;
                return true;
              });
              const shooterWon = !groupLeft && !this.scratchedThisTurn;
              const playerWon = this.turn === 'player' ? shooterWon : !shooterWon;
              this.running = false;
              if (playerWon) sound.win(); else sound.gameOver();
              const stats = {
                mode: this.mode,
                won: playerWon,
                winner: playerWon ? 'P1' : (this.mode === 'pvp' || this.mode === 'online-host' ? 'P2' : 'CPU'),
                reason: groupLeft ? '8-Ball potted early!' : '8-Ball cleared!',
                playerPotted: this.playerPotted,
                cpuPotted: this.cpuPotted,
              };
              if (this.mode === 'online-host' && this.netSend) {
                this._broadcastState();
                this.netSend({ type: 'gameover', winner: stats.winner, stats });
              }
              this.callbacks.onGameOver(stats);
              return;
            }

            // Assign Solids (1-7) / Stripes (9-15) on first legal pot
            const ballGroup = b.num <= 7 ? 'solids' : 'stripes';
            if (!this.playerGroup) {
              if (this.turn === 'player') {
                this.playerGroup = ballGroup;
                this.cpuGroup = ballGroup === 'solids' ? 'stripes' : 'solids';
              } else {
                this.cpuGroup = ballGroup;
                this.playerGroup = ballGroup === 'solids' ? 'stripes' : 'solids';
              }
              if (this.callbacks.onNotice) {
                this.callbacks.onNotice(`🎱 You are ${this.playerGroup.toUpperCase()} (${this.playerGroup === 'solids' ? '1–7' : '9–15'})!`);
              }
            }

            const activeGroup = this.turn === 'player' ? this.playerGroup : this.cpuGroup;
            if (ballGroup === activeGroup) {
              this.pottedThisTurn = true;
            }
            if (ballGroup === this.playerGroup) this.playerPotted += 1;
            else this.cpuPotted += 1;
          }
          break;
        }
      }
    }

    if (this.ballsMoving && !anyMoving) {
      this.ballsMoving = false;
      this.shotTimer = 30;
      this.lastHudSec = 30;
      if (!this.pottedThisTurn || this.scratchedThisTurn || this.foulHitThisTurn) {
        const opp = (this.mode === 'pvp' || this.mode === 'online-host') ? 'p2' : 'cpu';
        this.turn = this.turn === 'player' ? opp : 'player';
      }
      if (this.mode === 'cpu' && this.turn === 'cpu') {
        this.cpuWaitTimer = 0.9;
      }
      this._syncHud();
      if (this.mode === 'online-host') this._broadcastState();
    }

    if (this.mode === 'online-host') {
      this.netSyncTimer -= dt;
      if (this.netSyncTimer <= 0) {
        this.netSyncTimer = 0.04;
        this._broadcastState();
      }
    }

    this._updateCueVisuals();
  }

  _isIllegalBall(ball) {
    if (!ball || ball.num === 0) return false;
    const activeGroup = this.turn === 'player' ? this.playerGroup : this.cpuGroup;
    if (!activeGroup) {
      return ball.num === 8;
    }
    if (ball.num === 8) {
      return this.balls.some((ob) => {
        if (ob.potted || ob.num === 0 || ob.num === 8) return false;
        return activeGroup === 'solids' ? ob.num <= 7 : ob.num >= 9;
      });
    }
    if (activeGroup === 'solids') return ball.num >= 9;
    return ball.num <= 7;
  }

  _updateCueVisuals() {
    const showCue = !this.ballsMoving && (this.turn === 'player' || this.turn === 'p2') && this.cueBall;
    this.cueGroup.visible = showCue;
    this.aimLine.visible = showCue;
    this.ghostRing.visible = showCue;
    this.targetLine.visible = false;
    this.foulSprite.visible = false;
    if (showCue) {
      this.cueGroup.position.set(this.cueBall.x, 0.25, this.cueBall.z);
      this.cueGroup.rotation.y = -this.aimAngle;
      this.cueStickMesh.position.x = -this.power * 2.4;

      const { rayLen, hitBall } = this._computeAimRay();
      const posAttr = this.aimLine.geometry.attributes.position;
      posAttr.setXYZ(0, 0, 0.12, 0);
      posAttr.setXYZ(1, rayLen, 0.12, 0);
      posAttr.needsUpdate = true;

      this.aimLine.position.set(this.cueBall.x, 0.1, this.cueBall.z);
      this.aimLine.rotation.y = -this.aimAngle;

      const gx = this.cueBall.x + Math.cos(this.aimAngle) * rayLen;
      const gz = this.cueBall.z + Math.sin(this.aimAngle) * rayLen;
      this.ghostRing.position.set(gx, 0.04, gz);

      const isFoul = hitBall ? this._isIllegalBall(hitBall) : false;
      this.aimLine.material.color.setHex(isFoul ? 0xef4444 : 0x38bdf8);
      this.ghostRing.material.color.setHex(isFoul ? 0xef4444 : 0x38bdf8);

      if (hitBall) {
        if (isFoul) {
          this.foulSprite.visible = true;
          this.foulSprite.position.set(hitBall.x, BALL_R + 1.05, hitBall.z);
        } else {
          this.targetLine.visible = true;
          const targetAngle = Math.atan2(hitBall.z - gz, hitBall.x - gx);
          this.targetLine.position.set(hitBall.x, 0.1, hitBall.z);
          this.targetLine.rotation.y = -targetAngle;
        }
      }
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
