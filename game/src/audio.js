// audio.js — procedural engine, skid, countdown and fanfare sounds (WebAudio, no files).

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 35;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;
    this.engineOsc.connect(filter);
    sub.connect(subGain).connect(filter);
    filter.connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;

    // looping filtered noise for tyre skid
    const len = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    band.Q.value = 0.8;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    noise.connect(band).connect(this.skidGain).connect(ctx.destination);
    noise.start();
  }

  setEngine(speedRatio, throttle, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 62 + speedRatio * 210 + (throttle ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.05);
    const vol = this.muted || !racing ? 0 : 0.028 + speedRatio * 0.035;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
    this.skidGain.gain.setTargetAtTime(this.muted ? 0 : (drifting ? 0.05 : 0), t, 0.06);
  }

  beep(freq, dur = 0.16, vol = 0.12) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.beep(f, 0.34, 0.13), i * 150);
    });
  }

  thud() {
    this.beep(72, 0.14, 0.16);
  }
}
