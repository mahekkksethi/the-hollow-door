/**
 * Procedural dark-fantasy Web Audio synthesizer.
 * Zero external MP3 assets required — subterranean ambience, heavy stone doors, iron & bone acoustics.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private droneGain: GainNode | null = null;
  private droneStarted = false;
  private _muted = false;

  get muted(): boolean {
    return this._muted;
  }

  set muted(val: boolean) {
    this._muted = val;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(val ? 0.0001 : 0.026, this.ctx.currentTime, 0.25);
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this._muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startAmbience() {
    const ctx = this.ensureCtx();
    if (!ctx || this.droneStarted) return;
    try {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 145;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.value = 46.25; // F#1 subterranean rumble

      const fifth = ctx.createOscillator();
      fifth.type = 'triangle';
      fifth.frequency.value = 69.3; // C#2 hollow fifth

      sub.connect(filter);
      fifth.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      sub.start();
      fifth.start();
      gain.gain.setTargetAtTime(0.026, ctx.currentTime, 1.8);

      this.droneGain = gain;
      this.droneStarted = true;
    } catch {
      // Ignore autoplay blocks
    }
  }

  playStep() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(82 + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.065);
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playDoorStone() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy stone grind + iron latch click
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(58, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.52);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.linearRampToValueAtTime(110, now + 0.5);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  playGhostChime() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.startAmbience();
    // Eerie bronze bell / glass harmonic
    [440, 523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.038, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.78);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.8);
    });
  }

  playRelicWin() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    [293.66, 369.99, 440, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = ctx.currentTime + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  playHit(heavy = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(heavy ? 132 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.21);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}

export const sfx = new SoundEngine();
