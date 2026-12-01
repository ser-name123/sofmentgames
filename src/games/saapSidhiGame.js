import { sound } from '../audio.js';

const PLAYER_COLORS = [
  { name: 'Red', hex: '#ef4444', light: '#fca5a5', dark: '#991b1b' },
  { name: 'Blue', hex: '#3b82f6', light: '#93c5fd', dark: '#1e40af' },
  { name: 'Green', hex: '#10b981', light: '#6ee7b7', dark: '#065f46' },
  { name: 'Yellow', hex: '#f59e0b', light: '#fde047', dark: '#92400e' },
];

const SNAKES = [
  { from: 99, to: 54, color: '#e11d48', stripe: '#fda4af' },
  { from: 95, to: 72, color: '#9333ea', stripe: '#d8b4fe' },
  { from: 87, to: 36, color: '#d97706', stripe: '#fde68a' },
  { from: 62, to: 19, color: '#059669', stripe: '#6ee7b7' },
  { from: 48, to: 26, color: '#0284c7', stripe: '#7dd3fc' },
  { from: 34, to: 6, color: '#ea580c', stripe: '#fed7aa' },
];

const LADDERS = [
  { from: 4, to: 25 },
  { from: 13, to: 46 },
  { from: 33, to: 49 },
  { from: 42, to: 63 },
  { from: 50, to: 69 },
  { from: 64, to: 85 },
  { from: 74, to: 92 },
];

export class SaapSidhiGame {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;
    this.size = canvas.width;
    this.cell = this.size / 10;

    this.players = [];
    this.turn = 0;
    this.dice = 1;
    this.rolling = false;
    this.animating = false;
    this.winner = null;
    this.turnTimer = 30;
    this.lastTime = performance.now();
    this.rafId = null;
    this.cpuTimeout = null;
    this.rollInterval = null;
    this.destroyed = false;

    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  startMatch(mode = 'cpu', playerCount = 2) {
    this.clearTimers();
    this.mode = mode;
    this.winner = null;
    this.rolling = false;
    this.animating = false;
    this.dice = 1;
    this.turn = 0;
    this.turnTimer = 30;

    this.players = [];
    for (let i = 0; i < playerCount; i++) {
      const col = PLAYER_COLORS[i];
      const isCpu = mode === 'cpu' && i > 0;
      const startCoords = this.squareToXY(1);
      this.players.push({
        idx: i,
        name: isCpu ? `CPU ${i}` : (mode === 'cpu' ? 'You' : `${col.name}`),
        color: col,
        isCpu,
        pos: 0,
        x: startCoords.x,
        y: startCoords.y,
        hopArc: 0,
      });
    }

    this.emitHud();
    this.callbacks.onNotice?.('🎲 Roll 6 to open your token!');
    this.scheduleCpuIfNeeded();
  }

  clearTimers() {
    if (this.cpuTimeout) { clearTimeout(this.cpuTimeout); this.cpuTimeout = null; }
    if (this.rollInterval) { clearInterval(this.rollInterval); this.rollInterval = null; }
  }

  destroy() {
    this.destroyed = true;
    this.clearTimers();
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  squareToXY(sq) {
    const zeroIdx = Math.max(0, Math.min(99, sq - 1));
    const rowFromBottom = Math.floor(zeroIdx / 10);
    const colInRow = zeroIdx % 10;
    const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
    const row = 9 - rowFromBottom;
    return {
      x: (col + 0.5) * this.cell,
      y: (row + 0.5) * this.cell,
    };
  }

  rollDice() {
    if (this.winner || this.rolling || this.animating) return;
    const cur = this.players[this.turn];
    if (!cur || cur.isCpu) return;
    this.performRoll();
  }

  performRoll() {
    if (this.winner || this.rolling || this.animating) return;
    this.rolling = true;
    sound.uiClick();
    this.emitHud();

    let ticks = 0;
    this.rollInterval = setInterval(() => {
      this.dice = 1 + Math.floor(Math.random() * 6);
      ticks++;
      this.emitHud();
      if (ticks >= 10) {
        clearInterval(this.rollInterval);
        this.rollInterval = null;
        this.dice = 1 + Math.floor(Math.random() * 6);
        this.rolling = false;
        this.emitHud();
        this.moveCurrentPlayer(this.dice);
      }
    }, 55);
  }

  async moveCurrentPlayer(steps) {
    const p = this.players[this.turn];
    if (!p) return;
    this.animating = true;
    this.emitHud();

    // Require 6 to open token onto square 1
    if (p.pos === 0) {
      if (steps === 6) {
        p.pos = 1;
        const sq1 = this.squareToXY(1);
        await this.animateMove(p, { x: sq1.x, y: sq1.y + 12 }, sq1, 220, true);
        sound.merge?.(16);
        this.callbacks.onNotice?.(`🔓 ${p.name} rolled 6 — Token Opened! Bonus Roll!`);
        this.animating = false;
        this.nextTurn(true);
      } else {
        this.callbacks.onNotice?.(`🔒 ${p.name} rolled ${steps} — Need 6 to open!`);
        await this.sleep(500);
        this.animating = false;
        this.nextTurn(false);
      }
      return;
    }

    if (p.pos + steps > 100) {
      this.callbacks.onNotice?.(`${p.name} rolled ${steps} — need ${100 - p.pos} or less!`);
      await this.sleep(650);
      this.animating = false;
      this.nextTurn(false);
      return;
    }

    const target = p.pos + steps;
    for (let sq = p.pos + 1; sq <= target; sq++) {
      if (this.destroyed) return;
      const fromXY = this.squareToXY(sq - 1);
      const toXY = this.squareToXY(sq);
      await this.animateMove(p, fromXY, toXY, 145, true);
      p.pos = sq;
      sound.uiClick();
      this.emitHud();
    }

    // Check Ladder
    const ladder = LADDERS.find((l) => l.from === p.pos);
    if (ladder) {
      this.callbacks.onNotice?.(`🪜 ${p.name} climbed ladder ${ladder.from} → ${ladder.to}!`);
      sound.merge?.(64);
      const fromXY = this.squareToXY(ladder.from);
      const toXY = this.squareToXY(ladder.to);
      await this.animateMove(p, fromXY, toXY, 520, false);
      p.pos = ladder.to;
      this.emitHud();
    }

    // Check Snake
    const snake = SNAKES.find((s) => s.from === p.pos);
    if (snake) {
      this.callbacks.onNotice?.(`🐍 Oops! ${p.name} bitten: ${snake.from} → ${snake.to}!`);
      sound.hit?.();
      await this.animateSnakeSlide(p, snake.from, snake.to, 620);
      p.pos = snake.to;
      this.emitHud();
    }

    this.animating = false;

    if (p.pos === 100) {
      this.winner = p;
      sound.merge?.(2048);
      this.emitHud();
      this.callbacks.onGameOver?.({ winner: p.name, color: p.color.hex });
      return;
    }

    const bonus = steps === 6;
    if (bonus) {
      this.callbacks.onNotice?.(`🎲 ${p.name} rolled 6 — Bonus Roll!`);
    }
    this.nextTurn(bonus);
  }

  nextTurn(keepTurn) {
    if (!keepTurn) {
      this.turn = (this.turn + 1) % this.players.length;
    }
    this.turnTimer = 30;
    this.emitHud();
    this.scheduleCpuIfNeeded();
  }

  scheduleCpuIfNeeded() {
    if (this.winner || this.destroyed) return;
    const cur = this.players[this.turn];
    if (cur && cur.isCpu) {
      this.cpuTimeout = setTimeout(() => {
        if (!this.destroyed && !this.winner) this.performRoll();
      }, 650);
    }
  }

  animateMove(p, fromXY, toXY, duration, withHop) {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        if (this.destroyed) { resolve(); return; }
        const t = Math.min(1, (now - start) / duration);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        p.x = fromXY.x + (toXY.x - fromXY.x) * ease;
        p.y = fromXY.y + (toXY.y - fromXY.y) * ease;
        p.hopArc = withHop ? Math.sin(t * Math.PI) * 10 : 0;
        if (t < 1) requestAnimationFrame(step);
        else { p.x = toXY.x; p.y = toXY.y; p.hopArc = 0; resolve(); }
      };
      requestAnimationFrame(step);
    });
  }

  animateSnakeSlide(p, fromSq, toSq, duration) {
    const a = this.squareToXY(fromSq);
    const b = this.squareToXY(toSq);
    const ctrl = this.getSnakeControl(a, b);
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        if (this.destroyed) { resolve(); return; }
        const t = Math.min(1, (now - start) / duration);
        const u = 1 - t;
        p.x = u * u * a.x + 2 * u * t * ctrl.cx + t * t * b.x;
        p.y = u * u * a.y + 2 * u * t * ctrl.cy + t * t * b.y;
        p.hopArc = 0;
        if (t < 1) requestAnimationFrame(step);
        else { p.x = b.x; p.y = b.y; resolve(); }
      };
      requestAnimationFrame(step);
    });
  }

  getSnakeControl(a, b) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return { cx: mx - dy * 0.25, cy: my + dx * 0.25 };
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  emitHud() {
    const cur = this.players[this.turn];
    if (!cur) return;
    this.callbacks.onHudUpdate?.({
      turnName: cur.name,
      turnColor: cur.color.hex,
      turnTimer: Math.ceil(this.turnTimer),
      pos: cur.pos === 0 ? '🔒' : cur.pos,
      dice: this.dice,
      rolling: this.rolling,
      animating: this.animating,
      canRoll: !this.winner && !this.rolling && !this.animating && !cur.isCpu,
    });
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.winner && !this.rolling && !this.animating && this.players.length > 0) {
      const prevSec = Math.ceil(this.turnTimer);
      this.turnTimer = Math.max(0, this.turnTimer - dt);
      const nextSec = Math.ceil(this.turnTimer);
      if (nextSec !== prevSec) this.emitHud();
      if (this.turnTimer <= 0) {
        this.callbacks.onNotice?.(`⏰ Time up! Auto-rolling for ${this.players[this.turn].name}`);
        this.performRoll();
      }
    }

    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  }

  draw() {
    const ctx = this.ctx;
    const c = this.cell;
    ctx.clearRect(0, 0, this.size, this.size);

    // Draw 10x10 Board
    for (let sq = 1; sq <= 100; sq++) {
      const zeroIdx = sq - 1;
      const rowFromBottom = Math.floor(zeroIdx / 10);
      const colInRow = zeroIdx % 10;
      const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
      const row = 9 - rowFromBottom;
      const x = col * c;
      const y = row * c;

      const isEven = (row + col) % 2 === 0;
      if (sq === 100) {
        ctx.fillStyle = '#fbbf24';
      } else if (sq === 1) {
        ctx.fillStyle = '#34d399';
      } else {
        ctx.fillStyle = isEven ? '#fef3c7' : '#fde68a';
        if (row % 2 === 0 && !isEven) ctx.fillStyle = '#ecfdf5';
      }
      ctx.fillRect(x, y, c, c);
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, c, c);

      ctx.fillStyle = sq === 100 || sq === 1 ? '#0f172a' : '#78350f';
      ctx.font = `bold ${Math.round(c * 0.25)}px Fredoka, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(sq === 100 ? '👑100' : (sq === 1 ? '🏁1' : String(sq)), x + 4, y + 3);
    }

    // Draw Ladders
    for (const l of LADDERS) {
      const a = this.squareToXY(l.from);
      const b = this.squareToXY(l.to);
      this.drawLadder(ctx, a, b);
    }

    // Draw Snakes
    for (const s of SNAKES) {
      const a = this.squareToXY(s.from);
      const b = this.squareToXY(s.to);
      this.drawSnake(ctx, a, b, s.color, s.stripe);
    }

    // Draw Players (offset if sharing square)
    const groups = new Map();
    for (const p of this.players) {
      const key = p.pos;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }

    for (const p of this.players) {
      const grp = groups.get(p.pos);
      let ox = 0;
      let oy = 0;
      if (grp.length > 1 && p.hopArc === 0 && !this.animating) {
        const idx = grp.indexOf(p);
        const angle = (idx / grp.length) * Math.PI * 2;
        ox = Math.cos(angle) * 8;
        oy = Math.sin(angle) * 8;
      }
      const px = p.x + ox;
      const py = p.y + oy - p.hopArc;

      // Shadow
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy + 8, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fill();

      // Token body
      ctx.save();
      if (p.pos === 0) ctx.globalAlpha = 0.55;
      const grad = ctx.createRadialGradient(px - 4, py - 5, 2, px, py, 13);
      grad.addColorStop(0, p.color.light);
      grad.addColorStop(0.65, p.color.hex);
      grad.addColorStop(1, p.color.dark);
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = p.pos === 0 ? '#cbd5e1' : '#ffffff';
      ctx.stroke();
      ctx.restore();

      if (p.pos === 0) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 9px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('6', px, py);
      }

      // Active turn ring
      if (this.players[this.turn] === p && !this.winner) {
        ctx.beginPath();
        ctx.arc(px, py, 15.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  drawLadder(ctx, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const nx = (-dy / len) * 9;
    const ny = (dx / len) * 9;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 3;

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x + nx, a.y + ny);
    ctx.lineTo(b.x + nx, b.y + ny);
    ctx.moveTo(a.x - nx, a.y - ny);
    ctx.lineTo(b.x - nx, b.y - ny);
    ctx.stroke();

    const rungs = Math.max(4, Math.floor(len / 20));
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5;
    for (let i = 1; i < rungs; i++) {
      const t = i / rungs;
      const rx = a.x + dx * t;
      const ry = a.y + dy * t;
      ctx.beginPath();
      ctx.moveTo(rx + nx, ry + ny);
      ctx.lineTo(rx - nx, ry - ny);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSnake(ctx, a, b, color, stripe) {
    const ctrl = this.getSnakeControl(a, b);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;

    // Outer body
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, b.x, b.y);
    ctx.stroke();

    // Dashed stripe pattern
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = stripe;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(ctrl.cx, ctrl.cy, b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Snake head at `a`
    ctx.beginPath();
    ctx.arc(a.x, a.y, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(a.x - 3.5, a.y - 2.5, 2.2, 0, Math.PI * 2);
    ctx.arc(a.x + 3.5, a.y - 2.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(a.x - 3.5, a.y - 2.5, 1, 0, Math.PI * 2);
    ctx.arc(a.x + 3.5, a.y - 2.5, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
