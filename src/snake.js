import * as THREE from 'three';
import { ARENA_HALF_SIZE, BASE_SPEED, BOOST_SPEED, TURN_SPEED, getCubeSize } from './constants.js';
import { createCubeMesh, createGroundRing, createNameplateSprite, getCubeMaterial } from './cubeVisuals.js';

export class Snake {
  constructor(scene, options) {
    this.scene = scene;
    this.id = options.id;
    this.name = options.name;
    this.isPlayer = Boolean(options.isPlayer);
    this.trimColor = options.trimColor || null;
    this.alive = true;

    this.x = options.x ?? 0;
    this.z = options.z ?? 0;
    this.angle = options.angle ?? Math.random() * Math.PI * 2;
    this.targetAngle = this.angle;

    this.score = 0;
    this.kills = 0;
    this.boostEnergy = 100;
    this.wantsBoost = false;
    this.powerups = { speed: 0, magnet: 0, double: 0, shield: 0, slow: 0 };

    // Chain of cubes, always kept descending by value (head is index 0)
    this.segments = [];
    this.pathHistory = [];

    this.nameplate = createNameplateSprite(this.name, this.isPlayer);
    this.scene.add(this.nameplate);

    this.headRing = this.isPlayer ? createGroundRing(this.trimColor || '#3b82f6') : null;
    if (this.headRing) this.scene.add(this.headRing);

    const startValue = options.startValue || 2;
    this.addSegment(startValue, true);
    if (options.extraSegments) {
      for (const v of options.extraSegments) {
        this.insertCube(v, false);
      }
    }

    // Seed initial path history behind head
    for (let i = 0; i < 60; i++) {
      this.pathHistory.push({
        x: this.x - Math.cos(this.angle) * (i * 0.35),
        z: this.z - Math.sin(this.angle) * (i * 0.35),
        angle: this.angle,
      });
    }
  }

  get head() {
    return this.segments[0];
  }

  get headValue() {
    return this.segments[0]?.value || 2;
  }

  get headRadius() {
    return (this.segments[0]?.size || 1.55) * 0.52;
  }

  get maxCube() {
    let m = 2;
    for (const seg of this.segments) {
      if (seg.value > m) m = seg.value;
    }
    return m;
  }

  addSegment(value, isHead = false) {
    const size = getCubeSize(value);
    const mesh = createCubeMesh(value, isHead ? this.trimColor : null);
    mesh.scale.set(size, size, size);
    mesh.position.set(this.x, size * 0.5, this.z);
    this.scene.add(mesh);

    const seg = {
      value,
      size,
      mesh,
      x: this.x,
      z: this.z,
      popTimer: 0.18,
    };
    this.segments.push(seg);
    return seg;
  }

  /**
   * Insert a newly collected cube into the descending-sorted chain,
   * triggering cascading 2048 merges when adjacent cubes match!
   */
  insertCube(value, withPoints = true, onMerge = null) {
    if (!this.alive) return;

    const mult = this.powerups.double > 0 ? 2 : 1;
    if (withPoints) {
      this.score += value * mult;
    }

    // Find insertion index to keep segments descending
    let insertIdx = this.segments.length;
    for (let i = 0; i < this.segments.length; i++) {
      if (value >= this.segments[i].value) {
        insertIdx = i;
        break;
      }
    }

    const size = getCubeSize(value);
    const mesh = createCubeMesh(value, insertIdx === 0 ? this.trimColor : null);
    mesh.scale.set(size, size, size);

    const refSeg = this.segments[Math.min(insertIdx, this.segments.length - 1)];
    const px = refSeg ? refSeg.x : this.x;
    const pz = refSeg ? refSeg.z : this.z;
    mesh.position.set(px, size * 0.5, pz);
    this.scene.add(mesh);

    this.segments.splice(insertIdx, 0, {
      value,
      size,
      mesh,
      x: px,
      z: pz,
      popTimer: 0.22,
    });

    // Ensure only head has trim color
    this._refreshSegmentMaterials();

    // Cascading 2048 merges
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = 0; i < this.segments.length - 1; i++) {
        if (this.segments[i].value === this.segments[i + 1].value) {
          const newVal = this.segments[i].value * 2;
          const removed = this.segments.splice(i + 1, 1)[0];
          this.scene.remove(removed.mesh);

          const survivor = this.segments[i];
          survivor.value = newVal;
          survivor.size = getCubeSize(newVal);
          survivor.popTimer = 0.28;
          survivor.mesh.material = getCubeMaterial(newVal, i === 0 ? this.trimColor : null);

          if (withPoints) {
            this.score += newVal * mult;
          }
          if (onMerge) {
            onMerge(newVal, survivor.x, survivor.z);
          }

          merged = true;
          break;
        }
      }
    }
  }

  _refreshSegmentMaterials() {
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.mesh.material = getCubeMaterial(seg.value, i === 0 ? this.trimColor : null);
    }
  }

  removeTailSegment(index) {
    if (index <= 0 || index >= this.segments.length) return null;
    const [removed] = this.segments.splice(index, 1);
    this.scene.remove(removed.mesh);
    return removed;
  }

  /**
   * Power-minus debuff: halves each cube's value (min 2) and updates visuals.
   */
  halvePower() {
    if (!this.alive) return;
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.value > 2) {
        seg.value = Math.max(2, Math.floor(seg.value / 2));
        seg.size = getCubeSize(seg.value);
        seg.popTimer = 0.25;
      }
    }
    this._refreshSegmentMaterials();
    this.score = Math.max(0, Math.floor(this.score * 0.75));
  }

  update(dt) {
    if (!this.alive) return;

    // Update power-up timers
    for (const key of Object.keys(this.powerups)) {
      if (this.powerups[key] > 0) {
        this.powerups[key] = Math.max(0, this.powerups[key] - dt);
      }
    }

    // Smooth angular turn
    let diff = this.targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = TURN_SPEED * dt;
    if (Math.abs(diff) <= maxTurn) {
      this.angle = this.targetAngle;
    } else {
      this.angle += Math.sign(diff) * maxTurn;
    }

    // Speed & Boost
    const hasTurbo = this.powerups.speed > 0;
    const isBoosting = hasTurbo || (this.wantsBoost && this.boostEnergy > 4);
    if (this.wantsBoost && !hasTurbo && this.boostEnergy > 0) {
      this.boostEnergy = Math.max(0, this.boostEnergy - 32 * dt);
    } else {
      this.boostEnergy = Math.min(100, this.boostEnergy + 16 * dt);
    }

    const speed = (isBoosting ? BOOST_SPEED : BASE_SPEED) * (this.powerups.slow > 0 ? 0.58 : 1);
    this.x += Math.cos(this.angle) * speed * dt;
    this.z += Math.sin(this.angle) * speed * dt;

    // Arena wall collision (bounce/slide cleanly inside bounds)
    const limit = ARENA_HALF_SIZE - this.headRadius - 0.5;
    if (this.x > limit) {
      this.x = limit;
      this.angle = Math.PI - this.angle;
      this.targetAngle = this.angle;
    } else if (this.x < -limit) {
      this.x = -limit;
      this.angle = Math.PI - this.angle;
      this.targetAngle = this.angle;
    }
    if (this.z > limit) {
      this.z = limit;
      this.angle = -this.angle;
      this.targetAngle = this.angle;
    } else if (this.z < -limit) {
      this.z = -limit;
      this.angle = -this.angle;
      this.targetAngle = this.angle;
    }

    // Record path history when moved enough
    const last = this.pathHistory[0];
    const distFromLast = last ? Math.hypot(this.x - last.x, this.z - last.z) : 999;
    if (distFromLast >= 0.25) {
      this.pathHistory.unshift({ x: this.x, z: this.z, angle: this.angle });
      const maxHistory = Math.max(120, this.segments.length * 22);
      if (this.pathHistory.length > maxHistory) {
        this.pathHistory.length = maxHistory;
      }
    }

    // Position head
    const head = this.segments[0];
    head.x = this.x;
    head.z = this.z;
    this._applySegmentTransform(head, this.angle, dt);

    // Position trailing segments along path history
    let targetDist = 0;
    let histIdx = 0;
    let accumDist = 0;

    for (let i = 1; i < this.segments.length; i++) {
      const prev = this.segments[i - 1];
      const seg = this.segments[i];
      targetDist += (prev.size + seg.size) * 0.52;

      while (histIdx < this.pathHistory.length - 1) {
        const p0 = this.pathHistory[histIdx];
        const p1 = this.pathHistory[histIdx + 1];
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (accumDist + segLen >= targetDist) {
          const t = segLen > 0.0001 ? (targetDist - accumDist) / segLen : 0;
          seg.x = p0.x + (p1.x - p0.x) * t;
          seg.z = p0.z + (p1.z - p0.z) * t;
          const segAngle = Math.atan2(p0.z - p1.z, p0.x - p1.x);
          this._applySegmentTransform(seg, segAngle, dt);
          break;
        }
        accumDist += segLen;
        histIdx++;
      }

      if (histIdx >= this.pathHistory.length - 1) {
        const tailPt = this.pathHistory[this.pathHistory.length - 1];
        seg.x = tailPt.x;
        seg.z = tailPt.z;
        this._applySegmentTransform(seg, tailPt.angle, dt);
      }
    }

    // Nameplate above head & player ground aura ring
    this.nameplate.position.set(this.x, head.size + 1.5, this.z);
    if (this.headRing) {
      const rScale = head.size * 0.95;
      this.headRing.scale.set(rScale, rScale, 1);
      this.headRing.position.set(this.x, 0.06, this.z);
    }
  }

  _applySegmentTransform(seg, angle, dt) {
    let popScale = 1;
    if (seg.popTimer > 0) {
      seg.popTimer = Math.max(0, seg.popTimer - dt);
      popScale = 1 + Math.sin((seg.popTimer / 0.28) * Math.PI) * 0.28;
    }
    const s = seg.size * popScale;
    seg.mesh.scale.set(s, s, s);
    seg.mesh.position.set(seg.x, s * 0.5, seg.z);
    seg.mesh.rotation.y = -angle;
  }

  destroy() {
    this.alive = false;
    for (const seg of this.segments) {
      this.scene.remove(seg.mesh);
    }
    this.segments = [];
    this.scene.remove(this.nameplate);
    if (this.headRing) {
      this.scene.remove(this.headRing);
      this.headRing.geometry.dispose();
      this.headRing.material.dispose();
    }
    if (this.nameplate.material.map) this.nameplate.material.map.dispose();
    this.nameplate.material.dispose();
  }
}
