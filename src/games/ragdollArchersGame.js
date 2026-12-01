import { sound } from '../audio.js';

const GRAVITY = 680;

export class RagdollArchersGame {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.mode = 'cpu'; // 'cpu' | '2p'
    this.running = false;
    this.destroyed = false;
    this.wave = 1;
    this.score = 0;
    this.turn = 0; // used in 2p mode

    this.dragStart = null;
    this.dragCur = null;
    this.pressStartTime = null;
    this.lastShot = null;
    this.arrows = [];
    this.particles = [];
    this.popups = [];
    this.apple = null;
    this.appleTimer = 4;

    this.p1 = null;
    this.enemies = [];

    this.lastTime = performance.now();
    this.rafId = null;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onResize = this.onResize.bind(this);
    this.loop = this.loop.bind(this);

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    this.rafId = requestAnimationFrame(this.loop);
  }

  onResize() {
    if (this.destroyed) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.w = this.canvas.width;
    this.h = this.canvas.height;
  }

  createArcher(x, y, side, hp = 100, hasHelmet = false) {
    return {
      x, y, baseY: y, side, hp, maxHp: hp, hasHelmet,
      aimAngle: side === 1 ? -0.35 : Math.PI + 0.35,
      vx: 0, vy: 0, rot: 0, vrot: 0,
      alive: true,
      shootTimer: 1.5 + Math.random() * 1.4,
      hitFlash: 0,
      tripleShot: 0,
      bobPhase: Math.random() * Math.PI * 2,
      stuckArrows: [],
    };
  }

  startMatch(mode = 'cpu') {
    this.mode = mode;
    this.running = true;
    this.wave = 1;
    this.score = 0;
    this.turn = 0;
    this.arrows = [];
    this.particles = [];
    this.popups = [];
    this.apple = null;
    this.dragStart = null;
    this.dragCur = null;
    this.pressStartTime = null;
    this.lastShot = null;

    const py = this.h * 0.66;
    this.p1 = this.createArcher(this.w * 0.16, py, 1, mode === 'cpu' ? 200 : 120, false);

    if (mode === '2p') {
      this.enemies = [this.createArcher(this.w * 0.84, py, -1, 100, false)];
      this.callbacks.onNotice?.('🏹 Player 1 (Left) — Drag to Aim & Shoot!');
    } else {
      this.spawnWave();
      this.callbacks.onNotice?.('🏹 Wave 1 — Drag anywhere to Aim & Shoot!');
    }
    this.emitHud();
  }

  spawnWave() {
    this.enemies = [];
    const count = Math.min(3, 1 + Math.floor((this.wave - 1) / 2));
    for (let i = 0; i < count; i++) {
      const ex = this.w * (0.68 + i * 0.1 + Math.random() * 0.04);
      const ey = this.h * (0.42 + Math.random() * 0.32);
      const hp = 80 + this.wave * 15;
      const helmet = this.wave >= 3 && i === 0;
      this.enemies.push(this.createArcher(ex, ey, -1, hp, helmet));
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
  }

  getActiveShooter() {
    if (this.mode === 'cpu') return this.p1;
    return this.turn === 0 ? this.p1 : this.enemies[0];
  }

  getChargePower() {
    if (!this.pressStartTime) return 0;
    const heldSec = (performance.now() - this.pressStartTime) / 1000;
    return Math.min(1, 0.15 + heldSec / 1.15);
  }

  onPointerDown(e) {
    if (!this.running) return;
    const shooter = this.getActiveShooter();
    if (!shooter || !shooter.alive) return;
    this.pressStartTime = performance.now();
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.dragCur = { x: e.clientX, y: e.clientY };
    shooter.aimAngle = Math.atan2(e.clientY - (shooter.y - 36), e.clientX - shooter.x);
  }

  onPointerMove(e) {
    if (!this.running) return;
    const shooter = this.getActiveShooter();
    if (!shooter || !shooter.alive) return;
    if (this.pressStartTime) {
      this.dragCur = { x: e.clientX, y: e.clientY };
      shooter.aimAngle = Math.atan2(e.clientY - (shooter.y - 36), e.clientX - shooter.x);
    }
  }

  onPointerUp() {
    if (!this.pressStartTime || !this.running) return;
    const shooter = this.getActiveShooter();
    const power = this.getChargePower();
    this.pressStartTime = null;
    this.dragStart = null;
    this.dragCur = null;

    if (!shooter || !shooter.alive) return;

    const speed = 320 + power * 820;
    const angle = shooter.aimAngle;

    if (shooter === this.p1) {
      this.lastShot = {
        sx: shooter.x + Math.cos(angle) * 24,
        sy: shooter.y - 36 + Math.sin(angle) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle,
        power,
      };
    }

    this.fireArrow(shooter, angle, speed);
    if (shooter.tripleShot > 0) {
      shooter.tripleShot--;
      this.fireArrow(shooter, angle - 0.08, speed);
      this.fireArrow(shooter, angle + 0.08, speed);
    }

    if (this.mode === '2p') {
      this.turn = this.turn === 0 ? 1 : 0;
      this.emitHud();
    }
  }

  fireArrow(shooter, angle, speed) {
    sound.uiClick();
    this.arrows.push({
      x: shooter.x + Math.cos(angle) * 24,
      y: shooter.y - 36 + Math.sin(angle) * 24,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      owner: shooter.side,
      stuck: false,
    });
  }

  addPopup(x, y, text, color = '#fbbf24') {
    this.popups.push({ x, y, text, color, life: 1.0 });
  }

  spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 180;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        color,
        life: 0.6 + Math.random() * 0.4,
      });
    }
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
      hp: Math.max(0, Math.round(this.p1?.hp || 0)),
      wave: this.mode === '2p' ? (this.turn === 0 ? 'P1 Turn' : 'P2 Turn') : `Wave ${this.wave}`,
      score: this.score,
    });
  }

  loop(now) {
    if (this.destroyed) return;
    const dt = Math.min(0.04, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.running) {
      this.update(dt, now);
    }
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  }

  update(dt, now) {
    // Auto health regeneration for player in CPU mode
    if (this.mode === 'cpu' && this.p1 && this.p1.alive && this.p1.hp < this.p1.maxHp) {
      const prevHp = Math.round(this.p1.hp);
      this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 8 * dt);
      if (Math.round(this.p1.hp) !== prevHp) this.emitHud();
    }

    // Gentle platform bobbing for waves >= 2
    if (this.mode === 'cpu' && this.wave >= 2) {
      for (const en of this.enemies) {
        if (en.alive) en.y = en.baseY + Math.sin(now * 0.002 + en.bobPhase) * 24;
      }
    }

    // Apple power-up spawning
    this.appleTimer -= dt;
    if (!this.apple && this.appleTimer <= 0) {
      this.apple = {
        x: this.w * (0.35 + Math.random() * 0.3),
        y: this.h * (0.22 + Math.random() * 0.3),
        vy: 0,
        phase: Math.random() * Math.PI * 2,
      };
      this.appleTimer = 9;
    }
    if (this.apple) {
      this.apple.y += Math.sin(now * 0.004 + this.apple.phase) * 0.4;
    }

    // CPU AI Shooting
    if (this.mode === 'cpu') {
      for (const en of this.enemies) {
        if (!en.alive) continue;
        en.shootTimer -= dt;
        if (en.shootTimer <= 0) {
          en.shootTimer = Math.max(2.0, 3.4 - this.wave * 0.12) + Math.random() * 0.9;
          const dx = this.p1.x - en.x;
          const dy = (this.p1.y - 36) - (en.y - 36);
          const dist = Math.hypot(dx, dy);
          const speed = 520 + Math.min(350, dist * 0.45);
          const t = dist / speed;
          const aimY = dy - 0.5 * GRAVITY * t * t;
          const spread = (Math.random() - 0.5) * Math.max(0.06, 0.22 - this.wave * 0.015);
          const angle = Math.atan2(aimY, dx) + spread;
          en.aimAngle = angle;
          this.fireArrow(en, angle, speed);
        }
      }
    }

    // Ragdoll falling physics for defeated archers
    const allArchers = [this.p1, ...this.enemies];
    for (const a of allArchers) {
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 4);
      if (!a.alive) {
        a.vy += GRAVITY * dt;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.rot += a.vrot * dt;
      }
    }

    // Arrows update & hit detection
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.vy += GRAVITY * dt;
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;

      // Check Apple hit
      if (this.apple && Math.hypot(ar.x - this.apple.x, ar.y - this.apple.y) < 22) {
        if (ar.owner === 1) {
          this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 45);
          this.p1.tripleShot = 2;
          this.addPopup(this.apple.x, this.apple.y, '🍎 +45 HP & TRIPLE!', '#34d399');
        } else {
          this.addPopup(this.apple.x, this.apple.y, '🍎 POPPED!', '#fbbf24');
        }
        sound.merge?.(32);
        this.spawnParticles(this.apple.x, this.apple.y, '#ef4444', 14);
        this.apple = null;
        this.emitHud();
      }

      // Check Archer hits
      const targets = ar.owner === 1 ? this.enemies : [this.p1];
      let hit = false;
      for (const tgt of targets) {
        if (!tgt || !tgt.alive) continue;
        const headDist = Math.hypot(ar.x - tgt.x, ar.y - (tgt.y - 54));
        const bodyDist = Math.hypot(ar.x - tgt.x, ar.y - (tgt.y - 28));

        if (headDist < 17 || bodyDist < 22) {
          hit = true;
          const isHead = headDist < 17;
          let dmg;
          if (this.mode === 'cpu' && tgt === this.p1) {
            dmg = isHead ? 28 : 14;
          } else {
            dmg = isHead ? (tgt.hasHelmet ? 35 : 75) : 34;
          }
          tgt.hp -= dmg;
          tgt.hitFlash = 1;
          sound.hit?.();
          this.spawnParticles(ar.x, ar.y, isHead ? '#fbbf24' : '#ef4444', 14);
          this.addPopup(tgt.x, tgt.y - 72, isHead ? `💥 HEADSHOT -${dmg}` : `-${dmg}`, isHead ? '#fbbf24' : '#f87171');

          tgt.stuckArrows.push({
            dx: ar.x - tgt.x,
            dy: ar.y - tgt.y,
            ang: Math.atan2(ar.vy, ar.vx),
          });

          if (tgt.hp <= 0) {
            tgt.alive = false;
            tgt.vx = ar.vx * 0.25;
            tgt.vy = -180;
            tgt.vrot = (ar.vx > 0 ? 1 : -1) * 5.5;
            if (tgt !== this.p1) {
              this.score += isHead ? 150 : 100;
            }
          }
          this.emitHud();
          break;
        }
      }

      if (hit || ar.x < -60 || ar.x > this.w + 60 || ar.y > this.h + 60) {
        this.arrows.splice(i, 1);
      }
    }

    // Particles & Popups
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += GRAVITY * 0.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 35 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    // Check Wave Clear or Game Over
    if (this.mode === 'cpu') {
      if (!this.p1.alive && this.p1.y > this.h + 40) {
        this.running = false;
        this.callbacks.onGameOver?.({ title: 'DEFEATED!', sub: `Reached Wave ${this.wave}`, score: this.score });
      } else if (this.enemies.every((e) => !e.alive && e.y > this.h * 0.85)) {
        this.wave++;
        this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 35);
        this.p1.stuckArrows = [];
        this.spawnWave();
        this.emitHud();
        this.callbacks.onNotice?.(`🔥 Wave ${this.wave}! (+35 HP)`);
      }
    } else {
      if (!this.p1.alive) {
        this.running = false;
        this.callbacks.onGameOver?.({ title: 'PLAYER 2 WINS! 🏆', sub: 'Blue Archer Wins!', score: this.score });
      } else if (this.enemies[0] && !this.enemies[0].alive) {
        this.running = false;
        this.callbacks.onGameOver?.({ title: 'PLAYER 1 WINS! 🏆', sub: 'Red Archer Wins!', score: this.score });
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    if (!this.w || !this.h) return;

    // Canyon Sunset Sky + Glowing Sun + Layered Mountains
    const sky = ctx.createLinearGradient(0, 0, 0, this.h);
    sky.addColorStop(0, '#090d1a');
    sky.addColorStop(0.45, '#1e1b4b');
    sky.addColorStop(0.8, '#9a3412');
    sky.addColorStop(1, '#451a03');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.w, this.h);

    // Horizon Sun Glow
    const sunGrad = ctx.createRadialGradient(this.w * 0.5, this.h * 0.72, 10, this.w * 0.5, this.h * 0.72, this.w * 0.36);
    sunGrad.addColorStop(0, 'rgba(251, 191, 36, 0.38)');
    sunGrad.addColorStop(0.45, 'rgba(234, 88, 12, 0.16)');
    sunGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Far Mountain Ridge
    ctx.fillStyle = 'rgba(24, 24, 48, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, this.h);
    ctx.lineTo(0, this.h * 0.68);
    ctx.lineTo(this.w * 0.18, this.h * 0.50);
    ctx.lineTo(this.w * 0.38, this.h * 0.66);
    ctx.lineTo(this.w * 0.58, this.h * 0.46);
    ctx.lineTo(this.w * 0.78, this.h * 0.62);
    ctx.lineTo(this.w, this.h * 0.49);
    ctx.lineTo(this.w, this.h);
    ctx.fill();

    // Near Canyon Silhouette
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, this.h);
    ctx.lineTo(0, this.h * 0.78);
    ctx.lineTo(this.w * 0.25, this.h * 0.66);
    ctx.lineTo(this.w * 0.52, this.h * 0.82);
    ctx.lineTo(this.w * 0.82, this.h * 0.64);
    ctx.lineTo(this.w, this.h * 0.75);
    ctx.lineTo(this.w, this.h);
    ctx.fill();

    // Previous Shot Ghost Trajectory Mark (helps aiming 2nd arrow!)
    if (this.lastShot) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      for (let k = 1; k <= 16; k++) {
        const t = k * 0.065;
        const px = this.lastShot.sx + this.lastShot.vx * t;
        const py = this.lastShot.sy + this.lastShot.vy * t + 0.5 * GRAVITY * t * t;
        if (py > this.h) break;
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Aim angle & power marker near player
      const mx = this.lastShot.sx + Math.cos(this.lastShot.angle) * (45 + this.lastShot.power * 35);
      const my = this.lastShot.sy + Math.sin(this.lastShot.angle) * (45 + this.lastShot.power * 35);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Apple
    if (this.apple) {
      ctx.save();
      ctx.font = '28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍎', this.apple.x, this.apple.y);
      ctx.restore();
    }

    // Draw Archers & Platforms
    if (this.p1) this.drawArcherAndPlatform(ctx, this.p1, '#ef4444');
    for (const en of this.enemies) {
      this.drawArcherAndPlatform(ctx, en, '#38bdf8');
    }

    // Live Hold-to-Charge Trajectory Preview + Power Bar
    if (this.pressStartTime) {
      const shooter = this.getActiveShooter();
      const power = this.getChargePower();
      if (shooter && shooter.alive) {
        const speed = 320 + power * 820;
        const angle = shooter.aimAngle;
        const sx = shooter.x + Math.cos(angle) * 24;
        const sy = shooter.y - 36 + Math.sin(angle) * 24;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        ctx.fillStyle = 'rgba(253, 224, 71, 0.8)';
        for (let k = 1; k <= 14; k++) {
          const t = k * 0.055;
          const px = sx + vx * t;
          const py = sy + vy * t + 0.5 * GRAVITY * t * t;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 5 - k * 0.22), 0, Math.PI * 2);
          ctx.fill();
        }

        // Power Gauge Bar above archer
        const bw = 64;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(shooter.x - bw / 2, shooter.y - 98, bw, 9, 4);
        ctx.fill();
        ctx.fillStyle = power > 0.75 ? '#ef4444' : (power > 0.4 ? '#f59e0b' : '#38bdf8');
        ctx.beginPath();
        ctx.roundRect(shooter.x - bw / 2, shooter.y - 98, bw * power, 9, 4);
        ctx.fill();
      }
    }

    // Draw Flying Arrows
    for (const ar of this.arrows) {
      const ang = Math.atan2(ar.vy, ar.vx);
      this.drawArrowShape(ctx, ar.x, ar.y, ang, true);
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Damage / Headshot Popups
    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.fillStyle = pop.color;
      ctx.font = 'bold 18px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  drawArrowShape(ctx, x, y, ang, hasTrail = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    if (hasTrail) {
      const tr = ctx.createLinearGradient(-46, 0, -14, 0);
      tr.addColorStop(0, 'rgba(253, 224, 71, 0)');
      tr.addColorStop(1, 'rgba(253, 224, 71, 0.45)');
      ctx.strokeStyle = tr;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.lineTo(-14, 0);
      ctx.stroke();
    }

    // Feathered fletching at tail
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-22, 0); ctx.lineTo(-28, -5); ctx.lineTo(-17, -5); ctx.lineTo(-13, 0);
    ctx.lineTo(-17, 5); ctx.lineTo(-28, 5);
    ctx.closePath();
    ctx.fill();

    // Wooden/gold shaft
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();

    // Metallic arrowhead
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(9, -4.5);
    ctx.lineTo(11, 0);
    ctx.lineTo(9, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  drawArcherAndPlatform(ctx, a, color) {
    // 3D Stone & Gold Floating Pedestal Platform
    const py = a.alive ? a.y : a.baseY;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
    const pGrad = ctx.createLinearGradient(0, py, 0, py + 26);
    pGrad.addColorStop(0, '#64748b');
    pGrad.addColorStop(0.35, '#334155');
    pGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(a.x - 44, py, 88, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(a.x - 40, py + 2, 80, 3);
    ctx.restore();

    // 3D-Shaded Volumetric Armored Archer
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);

    const flash = a.hitFlash > 0.2;
    const baseLight = flash ? '#ffffff' : (a.side === 1 ? '#fca5a5' : '#7dd3fc');
    const baseMid = flash ? '#ffffff' : color;
    const baseDark = flash ? '#e2e8f0' : (a.side === 1 ? '#7f1d1d' : '#0c4a6e');

    // Flowing 3D Shaded Cape
    const capeGrad = ctx.createLinearGradient(0, -46, -a.side * 20, -10);
    capeGrad.addColorStop(0, baseMid);
    capeGrad.addColorStop(1, baseDark);
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.quadraticCurveTo(-a.side * 16, -30, -a.side * 18, -12);
    ctx.lineTo(-a.side * 5, -13);
    ctx.closePath();
    ctx.fill();

    // Quiver on back
    ctx.save();
    ctx.translate(-a.side * 8, -34);
    ctx.rotate(-a.side * 0.28);
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-3.5, -13, 7, 22, 2);
    ctx.fill();
    ctx.restore();

    // 3D Shaded Legs & Boots
    ctx.lineCap = 'round';
    ctx.strokeStyle = baseDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-3, -18); ctx.lineTo(-10, -7); ctx.lineTo(-11, 0);
    ctx.moveTo(3, -18); ctx.lineTo(10, -7); ctx.lineTo(11, 0);
    ctx.stroke();
    ctx.strokeStyle = baseMid;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-3, -18); ctx.lineTo(-10, -7); ctx.lineTo(-11, 0);
    ctx.moveTo(3, -18); ctx.lineTo(10, -7); ctx.lineTo(11, 0);
    ctx.stroke();

    // 3D Armored Torso (Cylindrical Gradient)
    const torsoGrad = ctx.createLinearGradient(-9, -46, 9, -16);
    torsoGrad.addColorStop(0, baseLight);
    torsoGrad.addColorStop(0.45, baseMid);
    torsoGrad.addColorStop(1, baseDark);
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.roundRect(-9, -46, 18, 29, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 3D Shoulder Pauldron
    const shGrad = ctx.createRadialGradient(-2, -43, 1, 0, -41, 8);
    shGrad.addColorStop(0, '#fde68a');
    shGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(a.side * 3, -41, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // 3D Spherical Head
    const headGrad = ctx.createRadialGradient(-4, -62, 2, 0, -58, 13);
    headGrad.addColorStop(0, baseLight);
    headGrad.addColorStop(0.55, baseMid);
    headGrad.addColorStop(1, baseDark);
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, -58, 12.5, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Visor / Eye slit
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(a.side > 0 ? 2 : -10, -61, 8, 3.2, 1.5);
    ctx.fill();

    // 3D Metallic Helmet for armored enemies
    if (a.hasHelmet) {
      const helmGrad = ctx.createRadialGradient(-4, -65, 2, 0, -60, 15);
      helmGrad.addColorStop(0, '#f8fafc');
      helmGrad.addColorStop(0.5, '#94a3b8');
      helmGrad.addColorStop(1, '#334155');
      ctx.fillStyle = helmGrad;
      ctx.beginPath();
      ctx.arc(0, -60, 14.5, Math.PI, 0);
      ctx.fill();
    }

    // Recurve Bow + Bowstring + Aiming Arm
    const isDrawing = this.pressStartTime && this.getActiveShooter() === a;
    const pullDist = isDrawing ? this.getChargePower() * 11 : 0;

    ctx.save();
    ctx.translate(0, -38);
    ctx.rotate(a.aimAngle);
    ctx.strokeStyle = baseMid;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(19, 0);
    ctx.stroke();

    // Bowstring
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(14, -19);
    ctx.lineTo(14 - pullDist, 0);
    ctx.lineTo(14, 19);
    ctx.stroke();

    // 3D Gold Recurve Bow arc
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(13, 0, 20, -1.15, 1.15);
    ctx.stroke();

    if (isDrawing) {
      this.drawArrowShape(ctx, 18 - pullDist, 0, 0, false);
    }
    ctx.restore();

    // Stuck arrows rendered as FULL arrows!
    for (const sa of a.stuckArrows) {
      this.drawArrowShape(ctx, sa.dx, sa.dy, sa.ang, false);
    }

    ctx.restore();

    // Health bar
    if (a.alive) {
      const bw = 60;
      const pct = Math.max(0, a.hp / a.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.roundRect(a.x - bw / 2, a.y - 86, bw, 8, 4);
      ctx.fill();
      ctx.fillStyle = pct > 0.4 ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(a.x - bw / 2, a.y - 86, bw * pct, 8, 4);
      ctx.fill();
    }
  }
}
