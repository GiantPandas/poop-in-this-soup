// audio.js — Web Audio sound effects (fully synthesized, no asset files) + the
// "Blue Ridge Breakdown" .ogg background track.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.music = null;
    this.muted = false;
    this.volume = 0.8;
    this._noiseBuf = null;
  }

  // Must be called from a user gesture (browser autoplay policy).
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 1.0;
    this.sfxBus.connect(this.master);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.5;
    this.musicBus.connect(this.master);

    // pre-render 1s of white noise for splashes / gags
    const len = this.ctx.sampleRate;
    this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
    if (this.music) this.music.volume = m ? 0 : 0.55;
  }

  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.master && !this.muted) this.master.gain.value = this.volume;
  }

  // ------------------------------------------------------------------ music
  loadMusic(url) {
    return new Promise((resolve, reject) => {
      const a = new Audio(url);
      a.loop = true;
      a.crossOrigin = 'anonymous';
      a.addEventListener('canplaythrough', () => resolve(a), { once: true });
      a.addEventListener('error', () => reject(new Error('music load failed')), { once: true });
      a.load();
    });
  }

  startMusic(el) {
    if (!this.ctx) this.init();
    this.stopMusic();
    this.music = el;
    try {
      const src = this.ctx.createMediaElementSource(el);
      src.connect(this.musicBus);
    } catch (e) { /* element may already be connected */ }
    el.volume = this.muted ? 0 : 0.55;
    el.play().catch(() => {});
  }

  stopMusic() {
    if (this.music) { this.music.pause(); this.music = null; }
  }

  duckMusic(amount = 0.25, time = 0.4) {
    if (!this.musicBus || !this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this.musicBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(amount, t + 0.08);
    g.linearRampToValueAtTime(0.5, t + 0.08 + time);
  }

  // ------------------------------------------------------------------ helpers
  _env(param, t, a, d, peak = 1) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(Math.max(peak, 0.0001), t + a);
    param.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  _osc(type, freq, t, dur, dest, peak = 0.5, glideTo = null) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo !== null) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    this._env(g.gain, t, 0.008, dur, peak);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  _noise(t, dur, dest, peak = 0.4, filterType = 'lowpass', freq = 1200, q = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this._noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    const g = this.ctx.createGain();
    this._env(g.gain, t, 0.01, dur, peak);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.05);
    return { src: s, filter: f, gain: g };
  }

  // ------------------------------------------------------------------ sfx
  // Wet spoon-through-broth scoop.
  scoop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 0.22, this.sfxBus, 0.35, 'bandpass', 900, 0.8);
    n.filter.frequency.exponentialRampToValueAtTime(300, t + 0.2);
    this._osc('sine', 300, t, 0.18, this.sfxBus, 0.25, 140);
  }

  // Happy gulp for a veggie.
  gulp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._osc('sine', 220, t, 0.12, this.sfxBus, 0.5, 90);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t + 0.02);
    o.frequency.exponentialRampToValueAtTime(320, t + 0.14);
    g.gain.setValueAtTime(0.0001, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(this.sfxBus);
    o.start(t + 0.02); o.stop(t + 0.25);
  }

  // Heartier chomp for a meat chunk.
  chomp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.08, this.sfxBus, 0.3, 'highpass', 1500, 1);
    this._osc('triangle', 140, t, 0.12, this.sfxBus, 0.5, 70);
    this._osc('sine', 260, t + 0.06, 0.14, this.sfxBus, 0.4, 120);
    this._noise(t + 0.05, 0.1, this.sfxBus, 0.2, 'bandpass', 700, 1);
  }

  // Big satisfying "meat feast" reward.
  meatReward() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [392, 523.25, 659.25];
    notes.forEach((f, i) => this._osc('triangle', f, t + i * 0.07, 0.16, this.sfxBus, 0.3));
  }

  // Revolting double retch: wet warble, splutter sweep, guttural thump, wet blup.
  gag() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._retch(t, 195, 0.42, 0.5);
    this._retch(t + 0.3, 150, 0.5, 0.45);
    const n = this._noise(t + 0.04, 0.55, this.sfxBus, 0.4, 'bandpass', 950, 1.6);
    n.filter.frequency.exponentialRampToValueAtTime(110, t + 0.6);
    this._osc('sine', 62, t, 0.32, this.sfxBus, 0.4, 28);
    this._osc('sine', 130, t + 0.66, 0.18, this.sfxBus, 0.42, 42);
    this._noise(t + 0.66, 0.1, this.sfxBus, 0.22, 'lowpass', 500, 1);
  }

  _retch(t, f0, dur, peak) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.34, t + dur);
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    lfo.frequency.value = 24;
    lfoG.gain.value = 46;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1500, t);
    f.frequency.exponentialRampToValueAtTime(240, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.03);
    g.gain.setValueAtTime(peak, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    lfo.start(t); lfo.stop(t + dur + 0.05);
  }

  // Combo ding that rises with the streak.
  combo(level) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 600 + Math.min(level, 8) * 80;
    this._osc('sine', base, t, 0.1, this.sfxBus, 0.3);
    this._osc('sine', base * 1.5, t + 0.06, 0.12, this.sfxBus, 0.25);
  }

  splash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 0.15, this.sfxBus, 0.25, 'highpass', 800, 0.8);
    n.filter.frequency.exponentialRampToValueAtTime(2500, t + 0.12);
  }

  uiClick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._osc('square', 880, t, 0.06, this.sfxBus, 0.15);
  }

  tick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._osc('square', 1200, t, 0.04, this.sfxBus, 0.12);
  }

  countdownBeep(final = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._osc('sine', final ? 880 : 660, t, final ? 0.4 : 0.12, this.sfxBus, 0.3);
  }

  gameOver() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 493.88, 440, 392];
    notes.forEach((f, i) => this._osc('triangle', f, t + i * 0.18, 0.3, this.sfxBus, 0.3));
    this._noise(t + 0.7, 0.5, this.sfxBus, 0.15, 'lowpass', 600, 1);
  }

  newBest() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._osc('triangle', f, t + i * 0.09, 0.22, this.sfxBus, 0.32));
  }
}