// Synthesized SFX + sequenced synthwave music via Web Audio. No samples.
export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noiseBuf!: AudioBuffer;
  muted = false;
  private musicOn = false;
  private nextNote = 0;
  private step = 0;
  private timer: number | null = null;
  private intensity = 0; // 0 menu, 1 game, 2 boss
  transpose = 0; // semitones, per sector
  silent = false; // suppress SFX (attract mode)
  private lastShot = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('cv_muted') === '1';
    } catch {}
    // iOS Safari only unlocks audio inside touchend/click/keydown handlers
    const unlock = () => this.unlock();
    for (const ev of ['touchend', 'click', 'keydown']) document.addEventListener(ev, unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    });
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    // play one silent sample: required by older iOS to fully unlock output
    const sil = c.createBufferSource();
    sil.buffer = c.createBuffer(1, 1, 22050);
    sil.connect(c.destination);
    sil.start(0);
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    this.sfx = c.createGain();
    this.sfx.gain.value = 0.55;
    this.sfx.connect(this.master);
    this.music = c.createGain();
    this.music.gain.value = 0.32;
    this.music.connect(this.master);
    // space reverb: generated stereo impulse response (no samples)
    const irLen = Math.floor(c.sampleRate * 2.2);
    const ir = c.createBuffer(2, irLen, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3.2);
    }
    const verb = c.createConvolver();
    verb.buffer = ir;
    const verbOut = c.createGain();
    verbOut.gain.value = 0.32;
    verb.connect(verbOut).connect(this.master);
    const sfxSend = c.createGain();
    sfxSend.gain.value = 0.35;
    this.sfx.connect(sfxSend).connect(verb);
    const musSend = c.createGain();
    musSend.gain.value = 0.25;
    this.music.connect(musSend).connect(verb);
    const len = c.sampleRate * 1;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startMusic();
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem('cv_muted', m ? '1' : '0');
    } catch {}
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }
  setIntensity(i: number) {
    this.intensity = i;
  }

  private env(g: GainNode, t: number, a: number, peak: number, d: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  private osc(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, dest?: AudioNode, when = 0) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this.env(g, t, 0.004, vol, dur);
    o.connect(g).connect(dest || this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private noise(dur: number, vol: number, f0: number, f1: number, q = 1, when = 0, dest?: AudioNode) {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    this.env(g, t, 0.005, vol, dur);
    s.connect(f).connect(g).connect(dest || this.sfx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  shoot() {
    if (!this.ctx || this.silent) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShot < 0.05) return;
    this.lastShot = now;
    this.osc('square', 1400 + Math.random() * 120, 380, 0.07, 0.07);
    this.noise(0.03, 0.05, 6000, 2000);
  }
  /** stereo panner routed into the SFX bus (pan -1 … 1 from screen x) */
  private panner(pan: number) {
    const c = this.ctx!;
    if (!c.createStereoPanner || !pan) return this.sfx;
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.sfx);
    return p;
  }
  hit(pan = 0) {
    if (!this.ctx || this.silent) return;
    this.osc('triangle', 520, 260, 0.05, 0.08, this.panner(pan));
  }
  explode(size = 1, pan = 0) {
    if (!this.ctx || this.silent) return;
    const d = this.panner(pan * 0.8);
    this.noise(0.25 + size * 0.35, 0.35 + size * 0.2, 3000 + size * 1500, 80, 1.5, 0, d);
    this.osc('sine', 140 + Math.random() * 30, 35, 0.25 + size * 0.3, 0.45, d);
    if (size > 1.5) this.noise(1.2, 0.4, 900, 40, 0.7, 0.08, d);
  }
  playerHit() {
    if (!this.ctx || this.silent) return;
    this.osc('sawtooth', 300, 40, 0.6, 0.35);
    this.noise(0.7, 0.5, 2500, 60, 2);
  }
  charge() {
    if (!this.ctx || this.silent) return;
    this.osc('sawtooth', 120, 900, 1.0, 0.06);
  }
  laser() {
    if (!this.ctx || this.silent) return;
    this.osc('sawtooth', 220, 110, 0.6, 0.18);
    this.osc('square', 440, 200, 0.5, 0.08);
    this.noise(0.6, 0.25, 5000, 800, 2);
  }
  warp() {
    if (!this.ctx || this.silent) return;
    this.osc('sawtooth', 60, 1200, 1.4, 0.12);
    this.noise(2.0, 0.25, 400, 6000, 1);
  }
  private lastGem = 0;
  gem(chain: number) {
    if (!this.ctx || this.silent) return;
    if (this.ctx.currentTime - this.lastGem < 0.03) return;
    this.lastGem = this.ctx.currentTime;
    const f = 1200 * Math.pow(2, Math.min(chain, 24) / 12);
    this.osc('sine', f, f * 1.02, 0.06, 0.04);
  }
  graze() {
    if (!this.ctx || this.silent) return;
    this.osc('sine', 2400, 3200, 0.04, 0.03);
  }
  powerup() {
    if (!this.ctx || this.silent) return;
    [523, 659, 784, 1046].forEach((f, i) => this.osc('square', f, f * 1.01, 0.09, 0.07, undefined, i * 0.055));
  }
  bomb() {
    if (!this.ctx || this.silent) return;
    this.osc('sawtooth', 80, 30, 1.2, 0.5);
    this.noise(1.5, 0.6, 5000, 50, 0.8);
  }
  setPaused(p: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(t);
    this.music.gain.setTargetAtTime(p ? 0.06 : 0.32, t, p ? 0.08 : 0.25);
  }
  /** temporarily lower the music (sirens, fanfares) */
  duck(amount = 0.35, dur = 2) {
    if (!this.ctx) return;
    const g = this.music.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.32 * amount, t, 0.05);
    g.setTargetAtTime(0.32, t + dur, 0.4);
  }
  fanfare() {
    if (!this.ctx || this.silent) return;
    this.duck(0.3, 1.6);
    const seq = [0, 4, 7, 12, 7, 12, 16, 19];
    seq.forEach((st, i) => {
      const f = 523.25 * Math.pow(2, st / 12);
      this.osc('square', f, f, i === seq.length - 1 ? 0.6 : 0.12, 0.07, undefined, i * 0.09);
      this.osc('triangle', f / 2, f / 2, 0.14, 0.06, undefined, i * 0.09);
    });
  }
  signalLost() {
    if (!this.ctx || this.silent) return;
    this.duck(0.15, 3);
    [12, 7, 3, 0, -5].forEach((st, i) => {
      const f = 440 * Math.pow(2, st / 12);
      this.osc('sawtooth', f, f * 0.98, 0.35, 0.06, undefined, i * 0.22);
    });
  }
  warning() {
    if (!this.ctx || this.silent) return;
    this.duck(0.4, 1.6);
    for (let i = 0; i < 3; i++) {
      this.osc('square', 440, 440, 0.25, 0.12, undefined, i * 0.5);
      this.osc('square', 330, 330, 0.25, 0.12, undefined, i * 0.5 + 0.25);
    }
  }
  milestone(level: number) {
    if (!this.ctx || this.silent) return;
    const base = 660 * Math.pow(2, level / 12);
    [0, 4, 7, 12].forEach((st, i) => this.osc('triangle', base * Math.pow(2, st / 12), base * Math.pow(2, st / 12), 0.12, 0.08, undefined, i * 0.04));
  }
  uiSelect() {
    if (!this.ctx || this.silent) return;
    this.osc('square', 880, 1320, 0.06, 0.06);
  }

  // ---------- music: lookahead scheduler ----------
  private startMusic() {
    if (this.musicOn || !this.ctx) return;
    this.musicOn = true;
    this.nextNote = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }
  private schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const bpm = this.intensity === 2 ? 138 : 124;
    const sixteenth = 60 / bpm / 4;
    while (this.nextNote < c.currentTime + 0.12) {
      this.playStep(this.step, this.nextNote, sixteenth);
      this.nextNote += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }
  private playStep(s: number, t: number, len: number) {
    const c = this.ctx!;
    const bar = Math.floor(s / 16);
    // progression in A minor: Am F C G
    const roots = this.intensity === 2 ? [45, 46, 45, 43] : [45, 41, 48, 43];
    const root = roots[bar] + this.transpose;
    const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
    const i = s % 16;
    // bass: driving 8ths w/ octave bounce
    if (i % 2 === 0) {
      const n = root - 12 + (i % 4 === 2 ? 12 : 0);
      const o = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.value = midi(n);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(this.intensity ? 1400 : 700, t);
      f.frequency.exponentialRampToValueAtTime(200, t + len * 1.8);
      f.Q.value = 6;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * 1.9);
      o.connect(f).connect(g).connect(this.music);
      o.start(t);
      o.stop(t + len * 2);
    }
    if (this.intensity === 0) {
      // menu: pad-ish arpeggio only
      if (i % 4 === 0) this.arp(midi(root + 12 + [0, 3, 7, 10][(i / 4) | 0]), t, len * 3, 0.06);
      return;
    }
    // kick
    if (i % 4 === 0) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(this.music);
      o.start(t);
      o.stop(t + 0.2);
    }
    // snare
    if (i === 4 || i === 12) this.noiseAt(t, 0.12, 0.3, 4000);
    // hats
    if (i % 2 === 1) this.noiseAt(t, 0.03, 0.08, 9000);
    // lead motif on alternating cycles (call & response over the arp)
    this.cycle = s === 0 ? this.cycle + 1 : this.cycle;
    if (this.cycle % 2 === 1) {
      const motif = [12, -1, 15, -1, 19, 17, 15, -1, 14, -1, 12, -1, 10, -1, 7, -1];
      const n = motif[i];
      if (n >= 0 && (bar < 3 || i < 8)) this.lead(midi(root + 12 + n), t, len * 1.8);
    }
    // arp lead
    const chord = [0, 3, 7, 12, 15, 12, 7, 3];
    if (i % 2 === 0) this.arp(midi(root + 12 + chord[(i / 2) % 8] + (bar === 2 ? 4 - 3 : 0)), t, len * 1.5, this.intensity === 2 ? 0.07 : 0.05);
  }
  private cycle = 0;
  private lead(freq: number, t: number, dur: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o2.type = 'sawtooth';
    o.frequency.value = freq;
    o2.frequency.value = freq * 1.006; // detune for width
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f);
    o2.connect(f);
    f.connect(g).connect(this.music);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  private arp(freq: number, t: number, dur: number, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  private noiseAt(t: number, dur: number, vol: number, hp: number) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.music);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }
}
