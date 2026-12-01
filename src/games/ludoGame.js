import { sound } from '../audio.js';

// 52-tile clockwise outer track coordinates (row, col) on 15x15 grid
const TRACK = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

// Safe indices on the 52-tile track (4 start squares + 4 star squares)
const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const PLAYER_CONFIG = [
  {
    id: 0, name: 'Red', color: '#ef4444', dark: '#991b1b', startIdx: 0,
    yard: [[1.65, 1.65], [1.65, 3.35], [3.35, 1.65], [3.35, 3.35]],
    homeCol: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    homeCenter: [7, 6.2],
  },
  {
    id: 1, name: 'Green', color: '#10b981', dark: '#065f46', startIdx: 13,
    yard: [[1.65, 10.65], [1.65, 12.35], [3.35, 10.65], [3.35, 12.35]],
    homeCol: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    homeCenter: [6.2, 7],
  },
  {
    id: 2, name: 'Yellow', color: '#f59e0b', dark: '#92400e', startIdx: 26,
    yard: [[10.65, 10.65], [10.65, 12.35], [12.35, 10.65], [12.35, 12.35]],
    homeCol: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    homeCenter: [7, 7.8],
  },
  {
    id: 3, name: 'Blue', color: '#3b82f6', dark: '#1e40af', startIdx: 39,
    yard: [[10.65, 1.65], [10.65, 3.35], [12.35, 1.65], [12.35, 3.35]],
    homeCol: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    homeCenter: [7.8, 7],
  },
];

export class LudoGame {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.mode = 'cpu'; // 'cpu' | 'local' | 'online-host' | 'online-guest'
    this.activePlayers = [0, 1, 2, 3]; // player indices
    this.mySeat = 0; // used in online-guest
    this.playerNames = ['Red', 'Green', 'Yellow', 'Blue'];
    this.turnPos = 0; // index into activePlayers
    this.tokens = []; // [playerIdx][0..3] = step (-1 = yard, 0..50 = track, 51..55 = homeCol, 56 = finished)
    this.dice = 1;
    this.phase = 'roll'; // 'roll' | 'move' | 'animating' | 'over'
    this.consecutiveSixes = 0;
    this.rollingAnim = 0;
    this.turnTimer = 30;
    this.lastHudSec = 30;
    this.anim = null;
    this.fxParticles = [];
    this.visualCoords = Array.from({ length: 4 }, (_, p) =>
      PLAYER_CONFIG[p].yard.map(([r, c]) => ({ r, c, hop: 0 }))
    );
    this.netSend = null;
    this.pulse = 0;
    this.lastLoopTime = performance.now();

    this._bindClick();
    this._loop = this._loop.bind(this);
    this.rafId = requestAnimationFrame(this._loop);
  }

  setNetSender(fn) {
    this.netSend = fn;
  }

  startMatch(mode = 'cpu', playerCount = 4, customNames = null, mySeat = 0) {
    this.mode = mode;
    this.mySeat = mySeat;
    this.playerNames = customNames ? [...customNames] : ['Red', 'Green', 'Yellow', 'Blue'];
    if (playerCount === 2) this.activePlayers = [0, 2];
    else if (playerCount === 3) this.activePlayers = [0, 1, 2];
    else this.activePlayers = [0, 1, 2, 3];
    this.turnPos = 0;
    this.tokens = [
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ];
    this.dice = 1;
    this.phase = 'roll';
    this.consecutiveSixes = 0;
    this.turnTimer = 30;
    this.lastHudSec = 30;
    this.anim = null;
    this.fxParticles = [];
    this.visualCoords = Array.from({ length: 4 }, (_, p) =>
      PLAYER_CONFIG[p].yard.map(([r, c]) => ({ r, c, hop: 0 }))
    );
    this._syncHud();
    if (this.mode === 'online-host') this._broadcastState();
  }

  get currentPlayer() {
    return this.activePlayers[this.turnPos];
  }

  _isHumanTurn() {
    if (this.mode === 'cpu') return this.currentPlayer === 0;
    if (this.mode === 'local') return true;
    if (this.mode === 'online-host') return this.currentPlayer === 0;
    if (this.mode === 'online-guest') return this.currentPlayer === this.mySeat;
    return false;
  }

  _isBotTurn() {
    return this.mode === 'cpu' && this.currentPlayer !== 0;
  }

  _getTrackIndex(playerIdx, step) {
    if (step < 0 || step > 50) return -1;
    return (PLAYER_CONFIG[playerIdx].startIdx + step) % 52;
  }

  _getStepCoords(playerIdx, tokenIdx, step) {
    const cfg = PLAYER_CONFIG[playerIdx];
    if (step === -1) return cfg.yard[tokenIdx];
    if (step <= 50) return TRACK[this._getTrackIndex(playerIdx, step)];
    if (step <= 55) return cfg.homeCol[step - 51];
    return cfg.homeCenter;
  }

  _getTokenCoords(playerIdx, tokenIdx) {
    return this._getStepCoords(playerIdx, tokenIdx, this.tokens[playerIdx][tokenIdx]);
  }

  _getLegalTokens(playerIdx, diceVal) {
    const legal = [];
    for (let i = 0; i < 4; i++) {
      const step = this.tokens[playerIdx][i];
      if (step === -1) {
        if (diceVal === 6) legal.push(i);
      } else if (step < 56 && step + diceVal <= 56) {
        legal.push(i);
      }
    }
    return legal;
  }

  rollDice() {
    if (this.phase !== 'roll' || this.rollingAnim > 0) return;
    if (this.mode === 'online-guest') {
      if (this.currentPlayer === this.mySeat && this.netSend) this.netSend({ type: 'roll', seat: this.mySeat });
      return;
    }
    if (!this._isHumanTurn() && !this._isBotTurn()) return;
    this._performRoll();
  }

  _performRoll() {
    sound.uiClick();
    this.rollingAnim = 0.48;
    this._syncHud();
    if (this.mode === 'online-host') this._broadcastState();
    const val = 1 + Math.floor(Math.random() * 6);

    setTimeout(() => {
      if (this.phase === 'over') return;
      this.dice = val;
      this.rollingAnim = 0;

      if (val === 6) {
        this.consecutiveSixes += 1;
        if (this.consecutiveSixes >= 3) {
          this.consecutiveSixes = 0;
          sound.gameOver();
          this._notify(`⚠️ Three 6s in a row! ${PLAYER_CONFIG[this.currentPlayer].name} loses turn.`);
          this._nextTurn();
          return;
        }
      } else {
        this.consecutiveSixes = 0;
      }

      const legal = this._getLegalTokens(this.currentPlayer, val);
      if (legal.length === 0) {
        this._syncHud();
        setTimeout(() => this._nextTurn(), 650);
        return;
      }

      this.phase = 'move';
      this._syncHud();
      if (this.mode === 'online-host') this._broadcastState();

      if (this._isBotTurn()) {
        setTimeout(() => this._botChooseMove(legal), 450);
      } else if (legal.length === 1) {
        // Auto-move if only 1 legal token!
        setTimeout(() => this._moveToken(this.currentPlayer, legal[0]), 260);
      }
    }, 320);
  }

  _botChooseMove(legal) {
    if (this.phase !== 'move') return;
    const p = this.currentPlayer;
    let bestIdx = legal[0];
    let bestScore = -999;

    for (const idx of legal) {
      const cur = this.tokens[p][idx];
      const next = cur === -1 ? 0 : cur + this.dice;
      let score = next;
      if (cur === -1) score += 45;
      if (next === 56) score += 100;
      const tIdx = this._getTrackIndex(p, next);
      if (tIdx >= 0 && !SAFE_TRACK_INDICES.has(tIdx)) {
        for (const op of this.activePlayers) {
          if (op === p) continue;
          for (let j = 0; j < 4; j++) {
            if (this._getTrackIndex(op, this.tokens[op][j]) === tIdx) score += 80;
          }
        }
      }
      if (SAFE_TRACK_INDICES.has(tIdx)) score += 20;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
    this._moveToken(p, bestIdx);
  }

  _moveToken(playerIdx, tokenIdx) {
    if (this.phase !== 'move' || playerIdx !== this.currentPlayer) return;
    const legal = this._getLegalTokens(playerIdx, this.dice);
    if (!legal.includes(tokenIdx)) return;

    const cur = this.tokens[playerIdx][tokenIdx];
    const next = cur === -1 ? 0 : cur + this.dice;
    const stepsQueue = [];
    if (cur === -1) {
      stepsQueue.push({ from: -1, to: 0 });
    } else {
      for (let s = cur; s < next; s++) {
        stepsQueue.push({ from: s, to: s + 1 });
      }
    }

    this.phase = 'animating';
    this.anim = {
      playerIdx,
      tokenIdx,
      finalStep: next,
      stepsQueue,
      idx: 0,
      progress: 0,
    };
    sound.uiClick();
  }

  _finishMove(playerIdx, tokenIdx, next) {
    this.tokens[playerIdx][tokenIdx] = next;
    const [fr, fc] = this._getStepCoords(playerIdx, tokenIdx, next);
    this.visualCoords[playerIdx][tokenIdx] = { r: fr, c: fc, hop: 0 };

    let bonusTurn = this.dice === 6;

    // Check capture on non-safe track square
    const tIdx = this._getTrackIndex(playerIdx, next);
    if (tIdx >= 0 && !SAFE_TRACK_INDICES.has(tIdx)) {
      for (const op of this.activePlayers) {
        if (op === playerIdx) continue;
        for (let j = 0; j < 4; j++) {
          if (this._getTrackIndex(op, this.tokens[op][j]) === tIdx) {
            this.tokens[op][j] = -1;
            const [yr, yc] = PLAYER_CONFIG[op].yard[j];
            this.visualCoords[op][j] = { r: yr, c: yc, hop: 0 };
            bonusTurn = true;
            sound.kill();
            this._spawnFx(PLAYER_CONFIG[playerIdx].startIdx >= 0 ? TRACK[tIdx] : [7, 7], PLAYER_CONFIG[playerIdx].color, 16);
            this._notify(`💥 ${PLAYER_CONFIG[playerIdx].name} cut ${PLAYER_CONFIG[op].name}'s token!`);
          }
        }
      }
    }

    if (next === 56) {
      bonusTurn = true;
      sound.merge(16);
      this._spawnFx(PLAYER_CONFIG[playerIdx].homeCenter, '#fbbf24', 20);
      if (this.tokens[playerIdx].every((s) => s === 56)) {
        this.phase = 'over';
        sound.win();
        this._syncHud();
        if (this.mode === 'online-host') {
          this._broadcastState();
          this.netSend && this.netSend({ type: 'gameover', winner: PLAYER_CONFIG[playerIdx].name });
        }
        this.callbacks.onGameOver({ winner: this.playerNames[playerIdx] || PLAYER_CONFIG[playerIdx].name });
        return;
      }
    }

    if (bonusTurn) {
      this.phase = 'roll';
      this.turnTimer = 30;
      this.lastHudSec = 30;
      this._syncHud();
      if (this.mode === 'online-host') this._broadcastState();
      if (this._isBotTurn()) {
        setTimeout(() => this._performRoll(), 550);
      }
    } else {
      this._nextTurn();
    }
  }

  _spawnFx([r, c], color, count = 14) {
    const cell = this.canvas.width / 15;
    const x = (c + 0.5) * cell;
    const y = (r + 0.5) * cell;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.fxParticles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 0.55 });
    }
  }

  _nextTurn() {
    this.turnPos = (this.turnPos + 1) % this.activePlayers.length;
    this.phase = 'roll';
    this.consecutiveSixes = 0;
    this.turnTimer = 30;
    this.lastHudSec = 30;
    this._syncHud();
    if (this.mode === 'online-host') this._broadcastState();
    if (this._isBotTurn()) {
      setTimeout(() => this._performRoll(), 550);
    }
  }

  _notify(msg) {
    if (this.callbacks.onNotice) this.callbacks.onNotice(msg);
    if (this.mode === 'online-host' && this.netSend) {
      this.netSend({ type: 'notice', msg });
    }
  }

  _broadcastState() {
    if (this.mode !== 'online-host' || !this.netSend) return;
    this.netSend({
      type: 'state',
      turnPos: this.turnPos,
      tokens: this.tokens,
      dice: this.dice,
      phase: this.phase,
      rolling: this.rollingAnim > 0,
      turnTimer: this.turnTimer,
    });
  }

  handleNetMessage(msg) {
    if (!msg) return;
    if (this.mode === 'online-host') {
      if (msg.type === 'roll' && this.currentPlayer === msg.seat && this.phase === 'roll') {
        this._performRoll();
      } else if (msg.type === 'move' && this.currentPlayer === msg.seat && this.phase === 'move') {
        this._moveToken(msg.seat, msg.tokenIdx);
      }
    } else if (this.mode === 'online-guest') {
      if (msg.type === 'state') {
        this.turnPos = msg.turnPos;
        this.tokens = msg.tokens;
        this.dice = msg.dice;
        this.phase = msg.phase;
        this.rollingAnim = msg.rolling ? 0.4 : 0;
        if (typeof msg.turnTimer === 'number') this.turnTimer = msg.turnTimer;
        this._syncHud();
      } else if (msg.type === 'notice' && this.callbacks.onNotice) {
        this.callbacks.onNotice(msg.msg);
      } else if (msg.type === 'gameover') {
        this.phase = 'over';
        sound.win();
        this.callbacks.onGameOver({ winner: msg.winner });
      }
    }
  }

  _syncHud() {
    const cfg = PLAYER_CONFIG[this.currentPlayer];
    this.callbacks.onHudUpdate({
      mode: this.mode,
      turnName: this.playerNames[this.currentPlayer] || cfg.name,
      turnColor: cfg.color,
      dice: this.dice,
      rolling: this.rollingAnim > 0,
      phase: this.phase,
      turnTimer: Math.max(0, Math.ceil(this.turnTimer)),
      canRoll: this.phase === 'roll' && this._isHumanTurn() && this.rollingAnim <= 0,
    });
  }

  _bindClick() {
    this._onClick = (e) => {
      if (this.phase !== 'move' || !this._isHumanTurn()) return;
      const rect = this.canvas.getBoundingClientRect();
      const cell = rect.width / 15;
      const col = (e.clientX - rect.left) / cell;
      const row = (e.clientY - rect.top) / cell;

      const p = this.currentPlayer;
      const legal = this._getLegalTokens(p, this.dice);
      for (const idx of legal) {
        const [tr, tc] = this._getTokenCoords(p, idx);
        if (Math.hypot(row - (tr + 0.5), col - (tc + 0.5)) < 0.9) {
          if (this.mode === 'online-guest' && this.netSend) {
            this.netSend({ type: 'move', seat: this.mySeat, tokenIdx: idx });
          } else {
            this._moveToken(p, idx);
          }
          return;
        }
      }
    };
    this.canvas.addEventListener('click', this._onClick);
  }

  _loop(now) {
    this.rafId = requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastLoopTime) / 1000);
    this.lastLoopTime = now;
    this.pulse = now * 0.005;

    // 30-second turn timer (host/local/cpu authoritative)
    if ((this.phase === 'roll' || this.phase === 'move') && this.rollingAnim <= 0 && !this.anim && this.mode !== 'online-guest') {
      this.turnTimer -= dt;
      const curSec = Math.max(0, Math.ceil(this.turnTimer));
      if (curSec !== this.lastHudSec) {
        this.lastHudSec = curSec;
        this._syncHud();
        if (this.mode === 'online-host') this._broadcastState();
      }
      if (this.turnTimer <= 0) {
        sound.gameOver();
        this._notify(`⏰ Time up (30s)! ${this.playerNames[this.currentPlayer] || PLAYER_CONFIG[this.currentPlayer].name} missed turn.`);
        this._nextTurn();
      }
    }

    // Step-by-step hop animation
    if (this.anim) {
      const a = this.anim;
      const seg = a.stepsQueue[a.idx];
      const stepDur = seg.from === -1 ? 0.24 : 0.135;
      a.progress += dt / stepDur;

      if (a.progress >= 1) {
        a.idx += 1;
        a.progress = 0;
        if (a.idx >= a.stepsQueue.length) {
          this.anim = null;
          this._finishMove(a.playerIdx, a.tokenIdx, a.finalStep);
        } else {
          sound.uiClick();
        }
      }

      if (this.anim) {
        const curSeg = a.stepsQueue[a.idx];
        const [r0, c0] = this._getStepCoords(a.playerIdx, a.tokenIdx, curSeg.from);
        const [r1, c1] = this._getStepCoords(a.playerIdx, a.tokenIdx, curSeg.to);
        const t = a.progress;
        this.visualCoords[a.playerIdx][a.tokenIdx] = {
          r: r0 + (r1 - r0) * t,
          c: c0 + (c1 - c0) * t,
          hop: Math.sin(t * Math.PI) * 0.3,
        };
      }
    } else {
      // Smoothly sync visualCoords (for online-guest & idle tokens)
      for (const pIdx of this.activePlayers) {
        for (let tIdx = 0; tIdx < 4; tIdx++) {
          const [tr, tc] = this._getTokenCoords(pIdx, tIdx);
          const vc = this.visualCoords[pIdx][tIdx];
          vc.r += (tr - vc.r) * Math.min(1, 16 * dt);
          vc.c += (tc - vc.c) * Math.min(1, 16 * dt);
          vc.hop = 0;
        }
      }
    }

    // Update FX particles
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const pt = this.fxParticles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.fxParticles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    this._draw();
  }

  _draw() {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const cell = size / 15;
    ctx.clearRect(0, 0, size, size);

    // Warm Ivory Base Board
    ctx.fillStyle = '#fdfbf7';
    ctx.fillRect(0, 0, size, size);

    // 4 Corner Yards with Active Turn Glow, Gold Trim & Centered Token Bases
    const yards = [
      [0, 0, PLAYER_CONFIG[0]],
      [0, 9, PLAYER_CONFIG[1]],
      [9, 9, PLAYER_CONFIG[2]],
      [9, 0, PLAYER_CONFIG[3]],
    ];
    for (const [r, c, pCfg] of yards) {
      const grad = ctx.createLinearGradient(c * cell, r * cell, (c + 6) * cell, (r + 6) * cell);
      grad.addColorStop(0, pCfg.color);
      grad.addColorStop(1, pCfg.dark);
      ctx.fillStyle = grad;
      ctx.fillRect(c * cell, r * cell, 6 * cell, 6 * cell);

      if (pCfg.id === this.currentPlayer) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.strokeRect(c * cell + 2, r * cell + 2, 6 * cell - 4, 6 * cell - 4);
      }

      // White inner yard card with subtle drop shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect((c + 0.8) * cell, (r + 0.8) * cell, 4.4 * cell, 4.4 * cell, 18);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 4 perfectly centered recessed circular home slots
      for (const [yr, yc] of pCfg.yard) {
        ctx.beginPath();
        ctx.arc((yc + 0.5) * cell, (yr + 0.5) * cell, cell * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = '#f1f5f9';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = pCfg.color;
        ctx.stroke();
      }

      // Dim disabled yards when playing 2P or 3P, or show player's name
      if (!this.activePlayers.includes(pCfg.id)) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(c * cell, r * cell, 6 * cell, 6 * cell);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.round(cell * 0.42)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.playerNames[pCfg.id] || pCfg.name, (c + 3) * cell, (r + 0.42) * cell);
      }
    }

    // Track grid cells with subtle bevel
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        if ((r < 6 || r > 8) && (c < 6 || c > 8)) continue;
        if (r >= 6 && r <= 8 && c >= 6 && c <= 8) continue;
        ctx.strokeRect(c * cell, r * cell, cell, cell);
      }
    }

    // Home Columns & Start Squares
    for (const p of PLAYER_CONFIG) {
      ctx.fillStyle = p.color;
      for (const [hr, hc] of p.homeCol) {
        ctx.fillRect(hc * cell + 1, hr * cell + 1, cell - 2, cell - 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.strokeRect(hc * cell + 2, hr * cell + 2, cell - 4, cell - 4);
      }
      const [sr, sc] = TRACK[p.startIdx];
      ctx.fillRect(sc * cell + 1, sr * cell + 1, cell - 2, cell - 2);
    }

    // Home Entry Directional Arrows
    ctx.font = `bold ${Math.round(cell * 0.5)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const arrows = [
      [7, 0, '→', PLAYER_CONFIG[0].color],
      [0, 7, '↓', PLAYER_CONFIG[1].color],
      [7, 14, '←', PLAYER_CONFIG[2].color],
      [14, 7, '↑', PLAYER_CONFIG[3].color],
    ];
    for (const [ar, ac, sym, col] of arrows) {
      ctx.fillStyle = col;
      ctx.fillText(sym, (ac + 0.5) * cell, (ar + 0.5) * cell);
    }

    // Safe Star Markers
    ctx.font = `bold ${Math.round(cell * 0.55)}px Inter, sans-serif`;
    for (const idx of SAFE_TRACK_INDICES) {
      const [r, c] = TRACK[idx];
      ctx.fillStyle = [0, 13, 26, 39].includes(idx) ? '#ffffff' : '#94a3b8';
      ctx.fillText('★', (c + 0.5) * cell, (r + 0.52) * cell);
    }

    // Center Home Triangles + Gold Medallion & Crown
    const cx = 7.5 * cell;
    const cy = 7.5 * cell;
    const tris = [
      [[6, 6], [6, 9], PLAYER_CONFIG[1].color],
      [[6, 9], [9, 9], PLAYER_CONFIG[2].color],
      [[9, 9], [9, 6], PLAYER_CONFIG[3].color],
      [[9, 6], [6, 6], PLAYER_CONFIG[0].color],
    ];
    for (const [[r1, c1], [r2, c2], col] of tris) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(c1 * cell, r1 * cell);
      ctx.lineTo(c2 * cell, r2 * cell);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();

    ctx.font = `${Math.round(cell * 0.8)}px Inter, sans-serif`;
    ctx.fillText('👑', cx, cy + 2);

    // Group tokens by cell so stacked tokens offset cleanly
    const cellMap = new Map();
    for (const pIdx of this.activePlayers) {
      for (let tIdx = 0; tIdx < 4; tIdx++) {
        const vc = this.visualCoords[pIdx][tIdx];
        const key = `${Math.round(vc.r * 2)},${Math.round(vc.c * 2)}`;
        if (!cellMap.has(key)) cellMap.set(key, []);
        cellMap.get(key).push({ pIdx, tIdx, vc });
      }
    }

    // Draw Sculpted 3D-Perspective Ludo Pawn Tokens
    const legal = this.phase === 'move' && this._isHumanTurn() ? this._getLegalTokens(this.currentPlayer, this.dice) : [];
    for (const pIdx of this.activePlayers) {
      const cfg = PLAYER_CONFIG[pIdx];
      for (let tIdx = 0; tIdx < 4; tIdx++) {
        const vc = this.visualCoords[pIdx][tIdx];
        const key = `${Math.round(vc.r * 2)},${Math.round(vc.c * 2)}`;
        const group = cellMap.get(key) || [];
        const stackIdx = group.findIndex((g) => g.pIdx === pIdx && g.tIdx === tIdx);
        const stackOffset = group.length > 1 ? (stackIdx - (group.length - 1) / 2) * cell * 0.16 : 0;

        const tx = (vc.c + 0.5) * cell + stackOffset;
        const ty = (vc.r + 0.5 - vc.hop) * cell;
        const isLegal = pIdx === this.currentPlayer && legal.includes(tIdx);

        if (isLegal) {
          ctx.beginPath();
          ctx.arc(tx, ty, cell * (0.46 + Math.sin(this.pulse) * 0.06), 0, Math.PI * 2);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }

        // Ground shadow
        ctx.beginPath();
        ctx.ellipse(tx, ty + cell * 0.14, cell * 0.34, cell * 0.22, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fill();

        // 3D Pawn Base
        ctx.beginPath();
        ctx.arc(tx, ty + cell * 0.04, cell * 0.33, 0, Math.PI * 2);
        ctx.fillStyle = cfg.dark;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // 3D Pawn Tapered Body + Glossy Head Sphere
        const headY = ty - cell * 0.1;
        const hGrad = ctx.createRadialGradient(tx - cell * 0.08, headY - cell * 0.08, 1, tx, headY, cell * 0.26);
        hGrad.addColorStop(0, '#ffffff');
        hGrad.addColorStop(0.28, cfg.color);
        hGrad.addColorStop(1, cfg.dark);
        ctx.beginPath();
        ctx.arc(tx, headY, cell * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = hGrad;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();
      }
    }

    // Draw Celebration / Capture Sparkles
    for (const pt of this.fxParticles) {
      ctx.globalAlpha = Math.max(0, pt.life / 0.55);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('click', this._onClick);
  }
}
