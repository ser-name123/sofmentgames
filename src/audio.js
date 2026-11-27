class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.12) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  uiClick() {
    this._playTone(580, 760, 0.05, 'sine', 0.06);
  }

  pickup() {
    this._playTone(420, 640, 0.09, 'triangle', 0.1);
  }

  laser() {
    this._playTone(720, 240, 0.07, 'sawtooth', 0.032);
  }

  hit() {
    this._playTone(180, 75, 0.08, 'square', 0.06);
  }

  nitro() {
    this._playTone(160, 420, 0.16, 'sawtooth', 0.06);
  }

  merge(value) {
    const step = Math.min(14, Math.log2(value));
    const base = 340 + step * 48;
    this._playTone(base, base * 1.45, 0.16, 'sine', 0.15);
  }

  powerup() {
    this._playTone(520, 980, 0.22, 'triangle', 0.14);
  }

  kill() {
    this._playTone(260, 740, 0.24, 'sawtooth', 0.12);
  }

  win() {
    if (this.muted || !this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this._playTone(f, f * 1.02, 0.22, 'triangle', 0.14), idx * 95);
    });
  }

  gameOver() {
    this._playTone(320, 90, 0.45, 'sawtooth', 0.15);
  }
}

export const sound = new SoundEngine();
