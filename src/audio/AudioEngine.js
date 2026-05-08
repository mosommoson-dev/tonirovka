// Web Audio API engine. Owns the AudioContext and produces:
//  - engine sound (RPM-driven sawtooth + filter)
//  - krakalki (short procedural samples)
//  - radio loops (procedural drums + bass + lead per mood)
//  - bass-driven gain so radio "hits" trigger external screen-shake events

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineNodes = null;
    this.radioNodes = null;
    this.radioMood = 'shanson';
    this.bassListener = () => {};
    this._beatTimer = null;
    this._barTimer = null;
    this._t0 = 0;
    this.audioBass = 0; // 0..1 last bass kick value, externally readable
    this._radioMaster = null;
    this._engineMaster = null;
    this._sfxMaster = null;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this._t0 = this.ctx.currentTime;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(this.ctx.destination);

    this._radioMaster = this.ctx.createGain();
    this._radioMaster.gain.value = 0.55;
    this._radioMaster.connect(this.master);

    this._engineMaster = this.ctx.createGain();
    this._engineMaster.gain.value = 0.40;
    this._engineMaster.connect(this.master);

    this._sfxMaster = this.ctx.createGain();
    this._sfxMaster.gain.value = 0.85;
    this._sfxMaster.connect(this.master);

    this._buildEngine();
    this._startRadio();
    return this.ctx;
  }

  resumeIfNeeded() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // ─── ENGINE ───
  _buildEngine() {
    // Two detuned sawtooths through bandpass + low-freq pulse
    const t = this.ctx.currentTime;
    const a = this.ctx.createOscillator();
    const b = this.ctx.createOscillator();
    a.type = 'sawtooth';
    b.type = 'sawtooth';
    a.frequency.value = 60;
    b.frequency.value = 90;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 220;
    filter.Q.value = 1.0;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 800;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0;
    a.connect(filter); b.connect(filter);
    filter.connect(lp); lp.connect(gain);
    gain.connect(this._engineMaster);

    // tiny "knock" osc gives texture
    const knock = this.ctx.createOscillator();
    knock.type = 'square';
    knock.frequency.value = 12;
    const knockGain = this.ctx.createGain();
    knockGain.gain.value = 0.0;
    const knockFilter = this.ctx.createBiquadFilter();
    knockFilter.type = 'lowpass';
    knockFilter.frequency.value = 150;
    knock.connect(knockGain); knockGain.connect(knockFilter); knockFilter.connect(this._engineMaster);

    a.start(t); b.start(t); knock.start(t);
    this.engineNodes = { a, b, filter, lp, gain, knock, knockGain };
  }

  setEngineState(rpm01, throttle, basePitch = 1.0) {
    if (!this.engineNodes) return;
    const { a, b, filter, gain, knockGain } = this.engineNodes;
    // map rpm01 (0-1) to base frequencies
    const lowF = (50 + rpm01 * 320) * basePitch;
    a.frequency.setTargetAtTime(lowF, this.ctx.currentTime, 0.06);
    b.frequency.setTargetAtTime(lowF * 1.5, this.ctx.currentTime, 0.06);
    filter.frequency.setTargetAtTime(180 + rpm01 * 1400, this.ctx.currentTime, 0.06);
    const targetGain = 0.05 + rpm01 * 0.25 + throttle * 0.06;
    gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
    knockGain.gain.setTargetAtTime(0.02 + rpm01 * 0.06, this.ctx.currentTime, 0.05);
  }

  setEngineMul(mul) {
    if (this._engineMaster) this._engineMaster.gain.value = 0.40 * mul;
  }

  // ─── KRAKALKI ───
  playKrakalka(id) {
    this.ensure();
    const ctx = this.ctx;
    const t = ctx.currentTime;
    switch (id) {
      case 'duck': this._tone([
        { f: 320, dur: 0.10, type: 'square', g: 0.55 },
        { f: 280, dur: 0.10, type: 'square', g: 0.55, delay: 0.12 },
        { f: 320, dur: 0.10, type: 'square', g: 0.55, delay: 0.24 },
      ], t); break;
      case 'truck': this._tone([
        { f: 110, dur: 0.5, type: 'sawtooth', g: 0.45 },
        { f: 145, dur: 0.5, type: 'sawtooth', g: 0.4, delay: 0.05 },
      ], t); break;
      case 'lyalya': this._tone([
        { f: 392, dur: 0.18, type: 'square', g: 0.4 },
        { f: 440, dur: 0.18, type: 'square', g: 0.4, delay: 0.18 },
        { f: 392, dur: 0.18, type: 'square', g: 0.4, delay: 0.36 },
        { f: 330, dur: 0.30, type: 'square', g: 0.4, delay: 0.54 },
      ], t); break;
      case 'siren': this._sirenSweep(t, 0.7); break;
      case 'ilyich': this._tone([
        { f: 220, dur: 0.7, type: 'sawtooth', g: 0.5 },
        { f: 165, dur: 0.7, type: 'sawtooth', g: 0.4, delay: 0.05 },
      ], t); break;
      default: this._tone([{ f: 600, dur: 0.18, type: 'square', g: 0.45 }], t);
    }
  }

  _tone(steps, baseTime) {
    const ctx = this.ctx;
    for (const s of steps) {
      const start = baseTime + (s.delay || 0);
      const o = ctx.createOscillator();
      o.type = s.type || 'square';
      o.frequency.value = s.f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(s.g, start + 0.01);
      g.gain.linearRampToValueAtTime(0, start + s.dur);
      o.connect(g); g.connect(this._sfxMaster);
      o.start(start); o.stop(start + s.dur + 0.02);
    }
  }

  _sirenSweep(t, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.04);
    g.gain.linearRampToValueAtTime(0.0, t + dur);
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(1500, t + dur * 0.5);
    o.frequency.exponentialRampToValueAtTime(600, t + dur);
    o.connect(g); g.connect(this._sfxMaster);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ─── RADIO ───
  setRadioMood(mood) {
    this.ensure();
    this.radioMood = mood;
    if (mood === 'off') {
      this._radioMaster.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.1);
    } else {
      this._radioMaster.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.1);
    }
  }

  setRadioBoost(audioTier01) {
    // Better audio system → louder, more bass headroom
    if (this._radioMaster) {
      this._radioMaster.gain.value = 0.4 + audioTier01 * 0.6;
    }
  }

  _startRadio() {
    // 16-step grid, 120bpm. Beat = 0.5s. Two-bar loop.
    const ctx = this.ctx;
    const bpm = 120;
    const beat = 60 / bpm;
    const step = beat / 4; // 16th
    let stepIdx = 0;
    const start = ctx.currentTime + 0.2;
    const loop = () => {
      const now = ctx.currentTime;
      const next = start + stepIdx * step;
      if (next > now - 0.05) this._scheduleStep(stepIdx, next);
      stepIdx++;
    };
    // tight scheduler: every 50ms schedule next steps up to 0.4s ahead
    this._radioInterval = setInterval(() => {
      const now = ctx.currentTime;
      while (start + stepIdx * step < now + 0.4) loop();
    }, 50);
  }

  _scheduleStep(stepIdx, time) {
    const ctx = this.ctx;
    if (this.radioMood === 'off') return;
    const step16 = stepIdx % 16;
    const step8 = stepIdx % 8;
    const bar = Math.floor(stepIdx / 16);

    // Bass kick on every 4th 16th in most stations (4/4 hits)
    const beatIndex = step16 % 4;
    const onBeat = beatIndex === 0;
    const onOffbeat = step16 === 4 || step16 === 12;

    switch (this.radioMood) {
      case 'shanson':
        // gentle minor chords, sad accordeon-ish
        if (step16 === 0 || step16 === 8) this._kick(time, 0.25);
        if (onOffbeat) this._snare(time, 0.13);
        if (step16 % 2 === 0) {
          const notes = [220, 247, 261, 247];
          this._lead(time, notes[Math.floor(stepIdx / 8) % notes.length], 0.45, 'triangle', 0.13);
        }
        break;
      case 'blat':
        if (onBeat) this._kick(time, 0.32);
        if (onOffbeat) this._snare(time, 0.18);
        if (step16 % 2 === 1) this._hat(time, 0.07);
        if (step16 === 0 || step16 === 6) {
          const seq = [110, 110, 130, 98];
          this._bass(time, seq[bar % seq.length], 0.55, 0.22);
        }
        break;
      case 'hardbass':
        if (onBeat) this._kick(time, 0.6);
        if (step16 % 2 === 0 && step16 !== 0) this._hat(time, 0.10);
        // sawtooth bassline (Russian hardbass signature)
        if (onBeat || onOffbeat) {
          const seq = [82, 82, 73, 82, 92, 82, 65, 82];
          this._bass(time, seq[stepIdx % seq.length], 0.30, 0.45, 'sawtooth');
        }
        break;
      case 'eurodance':
        if (onBeat) this._kick(time, 0.4);
        if (onOffbeat) this._hat(time, 0.10);
        // arpeggios
        if (step16 % 2 === 0) {
          const notes = [261, 329, 392, 523, 392, 329];
          this._lead(time, notes[stepIdx % notes.length], 0.18, 'square', 0.16);
        }
        if (step16 === 0) this._bass(time, 65, 0.50, 0.30);
        break;
    }

    // Notify external listener about bass hits → screen shake
    if (onBeat || step16 === 8) {
      setTimeout(() => {
        this.audioBass = 1.0;
        this.bassListener?.(1.0);
      }, Math.max(0, (time - ctx.currentTime) * 1000));
    }
  }

  _kick(t, gain = 0.4) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g); g.connect(this._radioMaster);
    o.start(t); o.stop(t + 0.30);
  }

  _snare(t, gain = 0.18) {
    const buf = this._noiseBuffer();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1500;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.20);
    src.connect(filter); filter.connect(g); g.connect(this._radioMaster);
    src.start(t); src.stop(t + 0.22);
  }

  _hat(t, gain = 0.08) {
    const buf = this._noiseBuffer();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(filter); filter.connect(g); g.connect(this._radioMaster);
    src.start(t); src.stop(t + 0.08);
  }

  _bass(t, freq, dur = 0.4, gain = 0.25, type = 'sawtooth') {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.linearRampToValueAtTime(0.0, t + dur);
    o.connect(filter); filter.connect(g); g.connect(this._radioMaster);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _lead(t, freq, dur = 0.3, type = 'square', gain = 0.16) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(filter); filter.connect(g); g.connect(this._radioMaster);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noiseBuffer() {
    if (this._noiseBuf) return this._noiseBuf;
    const len = 0.4 * this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const arr = buf.getChannelData(0);
    for (let i = 0; i < len; i++) arr[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
    return buf;
  }

  setMasterMute(muted) {
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.05);
  }
}
