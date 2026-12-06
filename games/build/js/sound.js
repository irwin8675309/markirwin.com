// ============================================================
// Build — sound.js
// All sounds are synthesised with the Web Audio API so there
// are no external audio files, no downloads, no copyright issues.
// Audio is created lazily on the first user gesture (browser rule).
// ============================================================

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this._lastColl = 0;
    this._noiseBuf = null;
  }

  _ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this._makeNoise();
      return true;
    } catch (e) { return false; }
  }

  // Call from a user gesture to unlock audio on iOS.
  resume() {
    if (!this._ensure()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.5 : 0;
  }

  _makeNoise() {
    const n = this.ctx.sampleRate * 0.4;
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
  }

  _tone(freq, dur, type = 'sine', vol = 0.3, when = 0) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(dur, vol, filterFreq, when = 0) {
    if (!this.enabled || !this.ctx || !this._noiseBuf) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  // Soft wooden "tok" when a block is placed.
  place() {
    if (!this._ensure()) return;
    this._tone(320, 0.09, 'triangle', 0.25);
    this._noise(0.06, 0.12, 1800);
  }

  pick() {
    if (!this._ensure()) return;
    this._tone(520, 0.06, 'sine', 0.14);
  }

  rotate() {
    if (!this._ensure()) return;
    this._tone(660, 0.07, 'sine', 0.16);
    this._tone(880, 0.06, 'sine', 0.10, 0.03);
  }

  // Gentle collision, throttled & scaled by impact strength.
  collision(strength) {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this._lastColl < 55) return;
    this._lastColl = now;
    const v = Math.min(strength / 18, 1);
    this._noise(0.05 + v * 0.05, 0.05 + v * 0.10, 900 + v * 1200);
    this._tone(180 + v * 120, 0.06, 'triangle', 0.05 + v * 0.08);
  }

  collapse() {
    if (!this._ensure()) return;
    this._noise(0.5, 0.22, 700);
    this._tone(120, 0.4, 'triangle', 0.12);
  }

  sparkle() {
    if (!this._ensure()) return;
    const notes = [880, 1175, 1568, 2093];
    notes.forEach((f, i) => this._tone(f, 0.18, 'sine', 0.10, i * 0.05));
  }

  complete() {
    if (!this._ensure()) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this._tone(f, 0.28, 'triangle', 0.18, i * 0.11));
  }

  tap() {
    if (!this._ensure()) return;
    this._tone(440, 0.05, 'sine', 0.10);
  }
}

export const sound = new SoundManager();