import { ARENA_HALF_SIZE, POWERUP_TYPES } from './constants.js';

export class BotAI {
  constructor() {
    this.timers = new Map();
  }

  updateBot(bot, snakes, looseCubes, powerups, dt) {
    if (!bot.alive) return;

    let state = this.timers.get(bot.id);
    if (!state) {
      state = { thinkTimer: 0, wanderAngle: bot.angle };
      this.timers.set(bot.id, state);
    }

    state.thinkTimer -= dt;
    if (state.thinkTimer > 0) return;
    state.thinkTimer = 0.14 + Math.random() * 0.1;

    bot.wantsBoost = false;

    // 1. Wall avoidance
    const margin = ARENA_HALF_SIZE - 16;
    if (Math.abs(bot.x) > margin || Math.abs(bot.z) > margin) {
      bot.targetAngle = Math.atan2(-bot.z, -bot.x);
      return;
    }

    // 2. Threat avoidance: flee from larger heads nearby
    let nearestThreat = null;
    let threatDist = 24;
    for (const other of snakes) {
      if (!other.alive || other.id === bot.id) continue;
      if (other.headValue > bot.headValue) {
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < threatDist) {
          threatDist = d;
          nearestThreat = other;
        }
      }
    }

    if (nearestThreat) {
      bot.targetAngle = Math.atan2(bot.z - nearestThreat.z, bot.x - nearestThreat.x);
      if (threatDist < 15 && bot.boostEnergy > 30) {
        bot.wantsBoost = true;
      }
      return;
    }

    // 3. Hunt smaller snakes if nearby
    let preyTarget = null;
    let preyDist = 28;
    for (const other of snakes) {
      if (!other.alive || other.id === bot.id) continue;
      if (other.headValue < bot.headValue) {
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < preyDist) {
          preyDist = d;
          preyTarget = other;
        }
      }
    }

    if (preyTarget) {
      bot.targetAngle = Math.atan2(preyTarget.z - bot.z, preyTarget.x - bot.x);
      if (preyDist < 18 && bot.boostEnergy > 45) {
        bot.wantsBoost = true;
      }
      return;
    }

    // 4. Seek nearest eatable loose cube or power-up (prefer matching value!)
    let bestTarget = null;
    let bestScore = -Infinity;

    for (const p of powerups) {
      const cfg = POWERUP_TYPES[p.type];
      const d = Math.hypot(p.x - bot.x, p.z - bot.z);
      if (cfg.isNegative) {
        if (d < 8) {
          bot.targetAngle = Math.atan2(bot.z - p.z, bot.x - p.x);
          return;
        }
        continue;
      }
      if (d < 36) {
        const score = 120 - d * 2;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = p;
        }
      }
    }

    for (const cube of looseCubes) {
      if (cube.value > bot.headValue) continue;
      const d = Math.hypot(cube.x - bot.x, cube.z - bot.z);
      if (d > 42) continue;
      const matchBonus = bot.segments.some((s) => s.value === cube.value) ? 28 : 0;
      const score = cube.value * 1.5 + matchBonus - d * 1.4;
      if (score > bestScore) {
        bestScore = score;
        bestTarget = cube;
      }
    }

    if (bestTarget) {
      bot.targetAngle = Math.atan2(bestTarget.z - bot.z, bestTarget.x - bot.x);
    } else {
      state.wanderAngle += (Math.random() - 0.5) * 0.9;
      bot.targetAngle = state.wanderAngle;
    }
  }
}
