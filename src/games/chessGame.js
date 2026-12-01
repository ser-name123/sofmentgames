import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sound } from '../audio.js';

const PIECE_VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
const TILE_SIZE = 1.15;
const BOARD_OFFSET = -3.5 * TILE_SIZE;

export class ChessGame {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.board = [];
    this.turn = 'w';
    this.mode = 'cpu';
    this.selected = null;
    this.legalMoves = [];
    this.lastMove = null;
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null;
    this.winner = null;
    this.turnTimer = 30;
    this.lastTime = performance.now();
    this.rafId = null;
    this.cpuTimeout = null;
    this.destroyed = false;
    this.animatingMove = null;

    this.pieceMeshes = new Map();
    this.markerMeshes = [];
    this.tileMeshes = [];

    this.init3D();

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0b0f19');
    this.scene.fog = new THREE.FogExp2('#0b0f19', 0.048);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Soft Studio Lights (no harsh glare)
    const hemi = new THREE.HemisphereLight('#f5f0e6', '#1e293b', 0.52);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 1.05);
    keyLight.position.set(5, 13, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 7;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.PointLight('#fbbf24', 7, 26);
    rimLight.position.set(-7, 5, -7);
    this.scene.add(rimLight);

    // Eye-friendly satin materials
    this.whiteMat = new THREE.MeshStandardMaterial({
      color: '#d6cebe',
      roughness: 0.45,
      metalness: 0.04,
    });
    this.whiteTrimMat = new THREE.MeshStandardMaterial({
      color: '#c9933b',
      roughness: 0.35,
      metalness: 0.55,
    });
    this.blackMat = new THREE.MeshStandardMaterial({
      color: '#252b36',
      roughness: 0.38,
      metalness: 0.18,
    });
    this.blackTrimMat = new THREE.MeshStandardMaterial({
      color: '#7c8ba1',
      roughness: 0.38,
      metalness: 0.5,
    });

    this.buildBoard3D();

    this.piecesGroup = new THREE.Group();
    this.scene.add(this.piecesGroup);

    this.markersGroup = new THREE.Group();
    this.scene.add(this.markersGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
  }

  buildBoard3D() {
    const boardGroup = new THREE.Group();

    // Procedural subtle marble & walnut grain textures
    const makeGrainTex = (baseHex, veinHex) => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = baseHex;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = veinHex;
      for (let i = 0; i < 28; i++) {
        g.globalAlpha = 0.08 + Math.random() * 0.08;
        g.lineWidth = 1 + Math.random() * 2.5;
        g.beginPath();
        const y = Math.random() * 256;
        g.moveTo(0, y);
        g.bezierCurveTo(85, y + (Math.random() - 0.5) * 32, 170, y + (Math.random() - 0.5) * 32, 256, y + (Math.random() - 0.5) * 20);
        g.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // Seamless infinite dark studio floor (fades smoothly into fog, no cut-off edge)
    const floorCv = document.createElement('canvas');
    floorCv.width = 512; floorCv.height = 512;
    const fCtx = floorCv.getContext('2d');
    const rGrad = fCtx.createRadialGradient(256, 256, 30, 256, 256, 256);
    rGrad.addColorStop(0, '#1e2638');
    rGrad.addColorStop(0.55, '#121826');
    rGrad.addColorStop(1, '#0b0f19');
    fCtx.fillStyle = rGrad;
    fCtx.fillRect(0, 0, 512, 512);
    const floorTex = new THREE.CanvasTexture(floorCv);
    floorTex.colorSpace = THREE.SRGBColorSpace;

    const floorGeo = new THREE.PlaneGeometry(70, 70);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.85,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.58;
    floor.receiveShadow = true;
    boardGroup.add(floor);

    // Sleek dark-wood plinth directly under the board
    const plinthSize = TILE_SIZE * 8 + 1.45;
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(plinthSize, 0.18, plinthSize),
      new THREE.MeshStandardMaterial({ color: '#1b120d', roughness: 0.7, metalness: 0.08 })
    );
    plinth.position.y = -0.51;
    plinth.receiveShadow = true;
    boardGroup.add(plinth);

    // Luxury Matte Walnut Outer Frame
    const frameSize = TILE_SIZE * 8 + 1.05;
    const frameGeo = new THREE.BoxGeometry(frameSize, 0.46, frameSize);
    const frameMat = new THREE.MeshStandardMaterial({
      map: makeGrainTex('#2b1c13', '#140b06'),
      roughness: 0.58,
      metalness: 0.08,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = -0.25;
    frame.receiveShadow = true;
    boardGroup.add(frame);

    // Brass corner accents
    const cornerGeo = new THREE.BoxGeometry(0.45, 0.48, 0.45);
    const brassMat = new THREE.MeshStandardMaterial({ color: '#b58432', roughness: 0.35, metalness: 0.65 });
    const halfF = frameSize / 2 - 0.16;
    for (const [cx, cz] of [[-halfF, -halfF], [halfF, -halfF], [-halfF, halfF], [halfF, halfF]]) {
      const corner = new THREE.Mesh(cornerGeo, brassMat);
      corner.position.set(cx, -0.25, cz);
      boardGroup.add(corner);
    }

    // Subtle brass inner trim
    const trimGeo = new THREE.BoxGeometry(TILE_SIZE * 8 + 0.14, 0.47, TILE_SIZE * 8 + 0.14);
    const trim = new THREE.Mesh(trimGeo, brassMat);
    trim.position.y = -0.24;
    boardGroup.add(trim);

    // 64 Textured Beveled Tiles
    const tileGeo = new THREE.BoxGeometry(TILE_SIZE * 0.985, 0.12, TILE_SIZE * 0.985);
    const lightTileMat = new THREE.MeshStandardMaterial({
      map: makeGrainTex('#d2c6b2', '#b5a68e'),
      roughness: 0.68,
      metalness: 0.02,
    });
    const darkTileMat = new THREE.MeshStandardMaterial({
      map: makeGrainTex('#5b3e2e', '#382419'),
      roughness: 0.68,
      metalness: 0.04,
    });

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const isLight = (r + c) % 2 === 0;
        const tile = new THREE.Mesh(tileGeo, isLight ? lightTileMat : darkTileMat);
        const pos = this.squareToWorld(r, c);
        tile.position.set(pos.x, -0.06, pos.z);
        tile.receiveShadow = true;
        tile.userData = { r, c };
        boardGroup.add(tile);
        this.tileMeshes.push(tile);
      }
    }

    // Board coordinates (a-h, 1-8) on wooden frame
    const makeCoordPlane = (txt) => {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      const gx = cv.getContext('2d');
      gx.fillStyle = '#d6b26e';
      gx.font = 'bold 34px Inter, sans-serif';
      gx.textAlign = 'center';
      gx.textBaseline = 'middle';
      gx.fillText(txt, 32, 32);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.36),
        new THREE.MeshBasicMaterial({ map: t, transparent: true })
      );
      m.rotation.x = -Math.PI / 2;
      return m;
    };

    for (let i = 0; i < 8; i++) {
      const f = makeCoordPlane('abcdefgh'[i]);
      f.position.set(BOARD_OFFSET + i * TILE_SIZE, -0.015, -BOARD_OFFSET + TILE_SIZE * 0.72);
      boardGroup.add(f);

      const rk = makeCoordPlane(String(8 - i));
      rk.position.set(BOARD_OFFSET - TILE_SIZE * 0.72, -0.015, BOARD_OFFSET + i * TILE_SIZE);
      boardGroup.add(rk);
    }

    this.scene.add(boardGroup);
  }

  squareToWorld(r, c) {
    return {
      x: BOARD_OFFSET + c * TILE_SIZE,
      z: BOARD_OFFSET + r * TILE_SIZE,
    };
  }

  onResize() {
    if (this.destroyed) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    // Adjust camera distance for portrait mobile vs landscape desktop
    const isPortrait = w < h;
    if (isPortrait) {
      this.camera.position.set(0, 13.2, 10.0);
    } else {
      this.camera.position.set(0, 11.6, 8.0);
    }
    this.camera.lookAt(0, 0, -0.2);
  }

  createPieceMesh(code) {
    const isWhite = code[0] === 'w';
    const type = code[1];
    const mat = isWhite ? this.whiteMat : this.blackMat;
    const trim = isWhite ? this.whiteTrimMat : this.blackTrimMat;
    const group = new THREE.Group();

    const addLathe = (pts, yOff = 0, m = mat) => {
      const vPts = pts.map(([x, y]) => new THREE.Vector2(x, y));
      const geo = new THREE.LatheGeometry(vPts, 28);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.y = yOff;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };

    // Shared Staunton stepped base pedestal
    addLathe([
      [0.0, 0.0],
      [0.41, 0.0],
      [0.41, 0.06],
      [0.37, 0.09],
      [0.39, 0.13],
      [0.30, 0.18],
      [0.32, 0.22],
      [0.23, 0.27],
      [0.0, 0.27],
    ], 0, mat);

    // Subtle brass/chrome collar ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.024, 10, 28), trim);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.26;
    ring.castShadow = true;
    group.add(ring);

    if (type === 'P') {
      addLathe([
        [0.21, 0.27], [0.15, 0.44], [0.11, 0.62], [0.19, 0.67], [0.13, 0.70], [0.0, 0.70]
      ], 0, mat);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 24, 18), mat);
      head.position.y = 0.84;
      head.castShadow = true;
      group.add(head);
    } else if (type === 'R') {
      addLathe([
        [0.24, 0.27], [0.20, 0.56], [0.19, 0.72], [0.28, 0.80], [0.28, 0.94], [0.19, 0.94], [0.19, 0.86], [0.0, 0.86]
      ], 0, mat);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.13, 0.09), mat);
        merlon.position.set(Math.cos(ang) * 0.225, 1.0, Math.sin(ang) * 0.225);
        merlon.rotation.y = -ang;
        merlon.castShadow = true;
        group.add(merlon);
      }
    } else if (type === 'N') {
      addLathe([[0.24, 0.27], [0.20, 0.40], [0.0, 0.40]], 0, mat);

      // Sculpted Staunton Horse Profile via ExtrudeGeometry
      const shape = new THREE.Shape();
      shape.moveTo(-0.18, 0.0);
      shape.lineTo(0.18, 0.0);
      shape.bezierCurveTo(0.22, 0.22, 0.20, 0.46, 0.08, 0.62); // arched mane back
      shape.lineTo(0.12, 0.73); // ear tip
      shape.lineTo(0.02, 0.66); // crown
      shape.bezierCurveTo(-0.10, 0.64, -0.22, 0.55, -0.27, 0.44); // forehead to nose
      shape.lineTo(-0.22, 0.36); // muzzle
      shape.bezierCurveTo(-0.12, 0.38, -0.05, 0.34, -0.08, 0.24); // jaw & throat
      shape.bezierCurveTo(-0.14, 0.16, -0.18, 0.08, -0.18, 0.0);

      const knightGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.035,
        bevelSegments: 3,
      });
      knightGeo.center();
      const horse = new THREE.Mesh(knightGeo, mat);
      horse.position.y = 0.72;
      horse.rotation.y = isWhite ? Math.PI / 2 : -Math.PI / 2;
      horse.castShadow = true;
      horse.receiveShadow = true;
      group.add(horse);
    } else if (type === 'B') {
      addLathe([
        [0.23, 0.27], [0.16, 0.52], [0.13, 0.74], [0.22, 0.79], [0.15, 0.83], [0.0, 0.83]
      ], 0, mat);
      const mitre = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 20), mat);
      mitre.scale.set(0.88, 1.42, 0.88);
      mitre.position.y = 1.03;
      mitre.castShadow = true;
      group.add(mitre);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 22), trim);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.81;
      group.add(collar);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), trim);
      finial.position.y = 1.34;
      finial.castShadow = true;
      group.add(finial);
    } else if (type === 'Q') {
      addLathe([
        [0.26, 0.27], [0.17, 0.58], [0.14, 0.84], [0.24, 0.90], [0.18, 0.94], [0.28, 1.14], [0.0, 1.14]
      ], 0, mat);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), trim);
        tip.position.set(Math.cos(ang) * 0.24, 1.18, Math.sin(ang) * 0.24);
        tip.castShadow = true;
        group.add(tip);
      }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), mat);
      dome.scale.set(1, 0.65, 1);
      dome.position.y = 1.14;
      group.add(dome);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), trim);
      orb.position.y = 1.28;
      orb.castShadow = true;
      group.add(orb);
    } else if (type === 'K') {
      addLathe([
        [0.27, 0.27], [0.18, 0.62], [0.15, 0.92], [0.25, 0.98], [0.19, 1.02], [0.27, 1.24], [0.0, 1.24]
      ], 0, mat);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 8, 24), trim);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.99;
      group.add(collar);

      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.28, 0.068), trim);
      crossV.position.y = 1.38;
      crossV.castShadow = true;
      group.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.068, 0.068), trim);
      crossH.position.y = 1.41;
      crossH.castShadow = true;
      group.add(crossH);
    }

    return group;
  }

  syncPieces3D() {
    while (this.piecesGroup.children.length > 0) {
      this.piecesGroup.remove(this.piecesGroup.children[0]);
    }
    this.pieceMeshes.clear();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const code = this.board[r]?.[c];
        if (!code) continue;
        const mesh = this.createPieceMesh(code);
        const pos = this.squareToWorld(r, c);
        mesh.position.set(pos.x, 0, pos.z);
        mesh.userData = { r, c, code };
        this.piecesGroup.add(mesh);
        this.pieceMeshes.set(`${r},${c}`, mesh);
      }
    }
  }

  syncMarkers3D() {
    while (this.markersGroup.children.length > 0) {
      this.markersGroup.remove(this.markersGroup.children[0]);
    }

    const addTileGlow = (r, c, color, opacity = 0.5) => {
      const geo = new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
      const m = new THREE.Mesh(geo, mat);
      const pos = this.squareToWorld(r, c);
      m.rotation.x = -Math.PI / 2;
      m.position.set(pos.x, 0.008, pos.z);
      this.markersGroup.add(m);
    };

    if (this.lastMove) {
      addTileGlow(this.lastMove.fr, this.lastMove.fc, '#facc15', 0.35);
      addTileGlow(this.lastMove.tr, this.lastMove.tc, '#facc15', 0.45);
    }

    if (this.selected) {
      addTileGlow(this.selected.r, this.selected.c, '#38bdf8', 0.6);
    }

    if (this.isKingInCheck(this.board, this.turn)) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (this.board[r][c] === `${this.turn}K`) {
            addTileGlow(r, c, '#ef4444', 0.65);
          }
        }
      }
    }

    for (const lm of this.legalMoves) {
      const pos = this.squareToWorld(lm.tr, lm.tc);
      const isCapture = !!(this.board[lm.tr]?.[lm.tc] || lm.enPassantCapture);
      if (isCapture) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.48, 28),
          new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.015, pos.z);
        this.markersGroup.add(ring);
      } else {
        const dot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20),
          new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#059669', emissiveIntensity: 0.6, transparent: true, opacity: 0.85 })
        );
        dot.position.set(pos.x, 0.018, pos.z);
        this.markersGroup.add(dot);
      }
    }
  }

  startMatch(mode = 'cpu') {
    if (this.cpuTimeout) { clearTimeout(this.cpuTimeout); this.cpuTimeout = null; }
    this.mode = mode;
    this.turn = 'w';
    this.selected = null;
    this.legalMoves = [];
    this.lastMove = null;
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null;
    this.winner = null;
    this.turnTimer = 30;
    this.animatingMove = null;

    const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let c = 0; c < 8; c++) {
      this.board[0][c] = `b${back[c]}`;
      this.board[1][c] = 'bP';
      this.board[6][c] = 'wP';
      this.board[7][c] = `w${back[c]}`;
    }

    this.syncPieces3D();
    this.syncMarkers3D();
    this.emitHud();
    this.callbacks.onNotice?.(mode === 'cpu' ? '♟️ Your turn (White) vs Computer!' : '♟️ White starts first!');
  }

  destroy() {
    this.destroyed = true;
    if (this.cpuTimeout) clearTimeout(this.cpuTimeout);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }

  onPointerDown(e) {
    if (this.winner || this.animatingMove || (this.mode === 'cpu' && this.turn === 'b')) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.tileMeshes, false);
    if (hits.length === 0) return;

    const { r: row, c: col } = hits[0].object.userData;
    const clickedMove = this.legalMoves.find((m) => m.tr === row && m.tc === col);
    if (clickedMove) {
      this.applyMove(clickedMove);
      return;
    }

    const piece = this.board[row]?.[col];
    if (piece && piece[0] === this.turn) {
      this.selected = { r: row, c: col };
      this.legalMoves = this.getLegalMovesForSquare(this.board, row, col, this.turn, this.castling, this.enPassant);
      sound.uiClick();
    } else {
      this.selected = null;
      this.legalMoves = [];
    }
    this.syncMarkers3D();
  }

  applyMove(move) {
    const captured = this.board[move.tr][move.tc] || move.enPassantCapture;
    const movingMesh = this.pieceMeshes.get(`${move.fr},${move.fc}`);
    const fromWorld = this.squareToWorld(move.fr, move.fc);
    const toWorld = this.squareToWorld(move.tr, move.tc);

    this.executeMoveOnState(this.board, move, this.castling);

    if (move.piece[1] === 'P' && Math.abs(move.tr - move.fr) === 2) {
      this.enPassant = { r: (move.fr + move.tr) / 2, c: move.fc };
    } else {
      this.enPassant = null;
    }

    this.lastMove = move;
    this.selected = null;
    this.legalMoves = [];

    if (captured) sound.hit?.();
    else sound.uiClick();

    // Animate 3D piece arc, then sync full 3D board
    if (movingMesh) {
      this.animatingMove = {
        mesh: movingMesh,
        from: fromWorld,
        to: toWorld,
        start: performance.now(),
        duration: 240,
        onDone: () => {
          this.syncPieces3D();
          this.syncMarkers3D();
        },
      };
    } else {
      this.syncPieces3D();
      this.syncMarkers3D();
    }

    this.turn = this.turn === 'w' ? 'b' : 'w';
    this.turnTimer = 30;

    const nextMoves = this.getAllLegalMoves(this.board, this.turn, this.castling, this.enPassant);
    const inCheck = this.isKingInCheck(this.board, this.turn);

    if (nextMoves.length === 0) {
      if (inCheck) {
        const winName = this.turn === 'b' ? 'White' : 'Black';
        this.winner = winName;
        sound.merge?.(2048);
        this.emitHud();
        this.callbacks.onGameOver?.({ title: `${winName.toUpperCase()} WINS! 🏆`, sub: 'Checkmate!' });
      } else {
        this.winner = 'Draw';
        this.emitHud();
        this.callbacks.onGameOver?.({ title: 'STALEMATE! 🤝', sub: 'Game ended in a draw.' });
      }
      return;
    }

    if (inCheck) {
      this.callbacks.onNotice?.(`⚠️ Check on ${this.turn === 'w' ? 'White' : 'Black'}!`);
    }

    this.emitHud();

    if (this.mode === 'cpu' && this.turn === 'b' && !this.winner) {
      this.cpuTimeout = setTimeout(() => {
        if (!this.destroyed && !this.winner) this.makeCpuMove();
      }, 460);
    }
  }

  makeCpuMove() {
    const moves = this.getAllLegalMoves(this.board, 'b', this.castling, this.enPassant);
    if (moves.length === 0) return;

    let bestScore = -Infinity;
    let bestMoves = [];

    for (const m of moves) {
      const bCopy = this.board.map((r) => [...r]);
      const cCopy = { ...this.castling };
      this.executeMoveOnState(bCopy, m, cCopy);
      const epNext = (m.piece[1] === 'P' && Math.abs(m.tr - m.fr) === 2)
        ? { r: (m.fr + m.tr) / 2, c: m.fc }
        : null;

      const oppMoves = this.getAllLegalMoves(bCopy, 'w', cCopy, epNext);
      let score;
      if (oppMoves.length === 0) {
        score = this.isKingInCheck(bCopy, 'w') ? 100000 : 0;
      } else {
        let worstReply = Infinity;
        for (const om of oppMoves) {
          const b2 = bCopy.map((r) => [...r]);
          const c2 = { ...cCopy };
          this.executeMoveOnState(b2, om, c2);
          const ev = this.evaluateBoard(b2);
          if (ev < worstReply) worstReply = ev;
        }
        score = worstReply;
      }

      if (score > bestScore) {
        bestScore = score;
        bestMoves = [m];
      } else if (score === bestScore) {
        bestMoves.push(m);
      }
    }

    const chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    this.applyMove(chosen);
  }

  evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const val = PIECE_VALUES[p[1]] || 0;
        const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
        if (p[0] === 'b') score += val + centerBonus;
        else score -= val + centerBonus;
      }
    }
    return score;
  }

  executeMoveOnState(board, move, castling) {
    board[move.tr][move.tc] = move.promote ? `${move.piece[0]}Q` : move.piece;
    board[move.fr][move.fc] = null;

    if (move.enPassantCapture) {
      board[move.fr][move.tc] = null;
    }
    if (move.castle === 'K') {
      board[move.tr][5] = board[move.tr][7];
      board[move.tr][7] = null;
    } else if (move.castle === 'Q') {
      board[move.tr][3] = board[move.tr][0];
      board[move.tr][0] = null;
    }

    if (move.piece === 'wK') { castling.wK = false; castling.wQ = false; }
    if (move.piece === 'bK') { castling.bK = false; castling.bQ = false; }
    if (move.fr === 7 && move.fc === 0) castling.wQ = false;
    if (move.fr === 7 && move.fc === 7) castling.wK = false;
    if (move.fr === 0 && move.fc === 0) castling.bQ = false;
    if (move.fr === 0 && move.fc === 7) castling.bK = false;
  }

  getAllLegalMoves(board, side, castling, enPassant) {
    const all = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] && board[r][c][0] === side) {
          all.push(...this.getLegalMovesForSquare(board, r, c, side, castling, enPassant));
        }
      }
    }
    return all;
  }

  getLegalMovesForSquare(board, r, c, side, castling, enPassant) {
    const pseudo = this.getPseudoMoves(board, r, c, side, castling, enPassant);
    return pseudo.filter((m) => {
      const bCopy = board.map((row) => [...row]);
      const cCopy = { ...castling };
      this.executeMoveOnState(bCopy, m, cCopy);
      return !this.isKingInCheck(bCopy, side);
    });
  }

  getPseudoMoves(board, r, c, side, castling, enPassant) {
    const piece = board[r][c];
    if (!piece) return [];
    const type = piece[1];
    const opp = side === 'w' ? 'b' : 'w';
    const moves = [];
    const add = (tr, tc, extra = {}) => moves.push({ fr: r, fc: c, tr, tc, piece, ...extra });

    if (type === 'P') {
      const dir = side === 'w' ? -1 : 1;
      const startRow = side === 'w' ? 6 : 1;
      const promoRow = side === 'w' ? 0 : 7;
      if (this.inBounds(r + dir, c) && !board[r + dir][c]) {
        add(r + dir, c, { promote: r + dir === promoRow });
        if (r === startRow && !board[r + 2 * dir][c]) add(r + 2 * dir, c);
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir;
        const nc = c + dc;
        if (!this.inBounds(nr, nc)) continue;
        if (board[nr][nc] && board[nr][nc][0] === opp) add(nr, nc, { promote: nr === promoRow });
        else if (enPassant && enPassant.r === nr && enPassant.c === nc) add(nr, nc, { enPassantCapture: true });
      }
    } else if (type === 'N') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (this.inBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] === opp)) add(nr, nc);
      }
    } else if (type === 'B' || type === 'R' || type === 'Q') {
      const dirs = [];
      if (type === 'B' || type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (type === 'R' || type === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (this.inBounds(nr, nc)) {
          if (!board[nr][nc]) add(nr, nc);
          else {
            if (board[nr][nc][0] === opp) add(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (type === 'K') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (this.inBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] === opp)) add(nr, nc);
        }
      }
      const homeRow = side === 'w' ? 7 : 0;
      if (r === homeRow && c === 4 && !this.isKingInCheck(board, side)) {
        if (castling[`${side}K`] && !board[homeRow][5] && !board[homeRow][6] && board[homeRow][7] === `${side}R`) {
          if (!this.isSquareAttacked(board, homeRow, 5, opp) && !this.isSquareAttacked(board, homeRow, 6, opp)) {
            add(homeRow, 6, { castle: 'K' });
          }
        }
        if (castling[`${side}Q`] && !board[homeRow][3] && !board[homeRow][2] && !board[homeRow][1] && board[homeRow][0] === `${side}R`) {
          if (!this.isSquareAttacked(board, homeRow, 3, opp) && !this.isSquareAttacked(board, homeRow, 2, opp)) {
            add(homeRow, 2, { castle: 'Q' });
          }
        }
      }
    }
    return moves;
  }

  isKingInCheck(board, side) {
    if (!board || board.length < 8) return false;
    const opp = side === 'w' ? 'b' : 'w';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === `${side}K`) return this.isSquareAttacked(board, r, c, opp);
      }
    }
    return false;
  }

  isSquareAttacked(board, tr, tc, bySide) {
    const pawnDir = bySide === 'w' ? -1 : 1;
    for (const dc of [-1, 1]) {
      const pr = tr - pawnDir;
      const pc = tc + dc;
      if (this.inBounds(pr, pc) && board[pr][pc] === `${bySide}P`) return true;
    }
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = tr + dr;
      const nc = tc + dc;
      if (this.inBounds(nr, nc) && board[nr][nc] === `${bySide}N`) return true;
    }
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = tr + dr;
        const nc = tc + dc;
        if (this.inBounds(nr, nc) && board[nr][nc] === `${bySide}K`) return true;
      }
    }
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = tr + dr;
      let nc = tc + dc;
      while (this.inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p[0] === bySide && (p[1] === 'R' || p[1] === 'Q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      let nr = tr + dr;
      let nc = tc + dc;
      while (this.inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p[0] === bySide && (p[1] === 'B' || p[1] === 'Q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return false;
  }

  inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  emitHud() {
    const inCheck = this.isKingInCheck(this.board, this.turn);
    this.callbacks.onHudUpdate?.({
      turnName: this.turn === 'w' ? 'White' : (this.mode === 'cpu' ? 'CPU' : 'Black'),
      turnColor: this.turn === 'w' ? '#f8fafc' : '#fbbf24',
      turnTimer: Math.ceil(this.turnTimer),
      status: this.winner ? 'Game Over' : (inCheck ? 'CHECK!' : (this.mode === 'cpu' && this.turn === 'b' ? 'CPU Thinking...' : 'Your Move')),
    });
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.animatingMove) {
      const a = this.animatingMove;
      const t = Math.min(1, (now - a.start) / a.duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      a.mesh.position.x = a.from.x + (a.to.x - a.from.x) * ease;
      a.mesh.position.z = a.from.z + (a.to.z - a.from.z) * ease;
      a.mesh.position.y = Math.sin(t * Math.PI) * 0.75;
      if (t >= 1) {
        this.animatingMove = null;
        a.onDone?.();
      }
    }

    if (!this.winner && !this.animatingMove && this.board.length > 0 && !(this.mode === 'cpu' && this.turn === 'b')) {
      const prevSec = Math.ceil(this.turnTimer);
      this.turnTimer = Math.max(0, this.turnTimer - dt);
      const nextSec = Math.ceil(this.turnTimer);
      if (nextSec !== prevSec) this.emitHud();
      if (this.turnTimer <= 0) {
        const all = this.getAllLegalMoves(this.board, this.turn, this.castling, this.enPassant);
        if (all.length > 0) {
          this.callbacks.onNotice?.('⏰ Time up! Auto-moving...');
          this.applyMove(all[Math.floor(Math.random() * all.length)]);
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  }
}
