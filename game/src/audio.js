// VELA SURVEY — synthesized sounds via WebAudio, no audio files.
// One job: every beep, ping and hum the game makes.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.thrustNodes = null;
  }

  // Must be called from a user gesture at least once.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  ping() {
    this.tone(880, 0.5, 'sine', 0.22, 1320);
    this.tone(440, 0.7, 'sine', 0.1, 660);
  }

  deepPing() {
    this.tone(220, 1.1, 'sine', 0.25, 110);
    this.tone(330, 0.9, 'triangle', 0.12, 495);
  }

  tick() {
    this.tone(1200 + Math.random() * 300, 0.07, 'square', 0.08);
  }

  chime() {
    this.tone(523, 0.25, 'sine', 0.2);
    setTimeout(() => this.tone(784, 0.35, 'sine', 0.2), 90);
    setTimeout(() => this.tone(1047, 0.5, 'sine', 0.18), 180);
  }

  clunk() {
    this.tone(140, 0.25, 'triangle', 0.3, 70);
    this.tone(90, 0.3, 'sine', 0.2, 55);
  }

  alarm() {
    this.tone(330, 0.3, 'sawtooth', 0.14, 220);
  }

  win() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.5, 'triangle', 0.2), i * 130));
  }

  // Continuous thrust hum; call every frame with on/off.
  setThrust(on, boost) {
    if (!this.ctx || this.muted) {
      this.stopThrust();
      return;
    }
    if (on && !this.thrustNodes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = boost ? 110 : 70;
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      gain.gain.value = 0.05;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start();
      this.thrustNodes = { osc, gain };
    } else if (on && this.thrustNodes) {
      this.thrustNodes.osc.frequency.value = boost ? 110 : 70;
    } else if (!on && this.thrustNodes) {
      this.stopThrust();
    }
  }

  stopThrust() {
    if (this.thrustNodes) {
      try {
        this.thrustNodes.gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        this.thrustNodes.osc.stop(this.ctx.currentTime + 0.1);
      } catch (e) { /* already stopped */ }
      this.thrustNodes = null;
    }
  }
}
