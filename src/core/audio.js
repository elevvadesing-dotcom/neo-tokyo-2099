// Procedural Web Audio API Engine (Music + SFX + Vehicle Engine + Weather) for NEO TOKYO 2099

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.initialized = false;
    this.muted = false;
    this.musicVolume = 0.32;
    this.sfxVolume = 0.6;
    this.musicPlaying = false;
    this.trackIndex = 0;
    this.tracks = [
      { name: 'SHIBUYA DRIFT 2099', bpm: 112, root: 45, scale: [0, 3, 5, 7, 10, 12], mood: 'neon' },
      { name: 'ECHO PROTOCOL', bpm: 124, root: 41, scale: [0, 2, 3, 7, 8, 12], mood: 'action' },
      { name: 'SAKURA RAIN', bpm: 92, root: 48, scale: [0, 2, 5, 7, 9, 12], mood: 'chill' },
      { name: 'KABUKI OVERDRIVE', bpm: 132, root: 43, scale: [0, 1, 5, 7, 8, 12], mood: 'chase' },
    ];
    this.step = 0;
    this.musicTimer = null;

    // Continuous engine & rain nodes
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
    this.rainGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this._setupContinuousNodes();
      this.initialized = true;
      this.startMusic();
    } catch {
      // Ignore audio init errors in restricted environments
    }
  }

  _setupContinuousNodes() {
    // Vehicle engine synthesizer
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = 27.5;

    this.engineOsc.connect(filter);
    this.engineSub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);
    this.engineFilter = filter;
    this.engineOsc.start();
    this.engineSub.start();

    // Rain ambient white-noise filtered loop
    const bufSize = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1600;
    rainFilter.Q.value = 0.5;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    noiseSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);
    noiseSrc.start();

    // Police siren continuous node
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'sine';
    this.sirenOsc.frequency.value = 660;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.sfxGain);
    this.sirenOsc.start();
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVolume = musicVol;
    this.sfxVolume = sfxVol;
    if (this.musicGain) this.musicGain.gain.value = this.muted ? 0 : musicVol;
    if (this.sfxGain) this.sfxGain.gain.value = this.muted ? 0 : sfxVol;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : 0.85;
    return this.muted;
  }

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  startMusic() {
    if (!this.initialized || this.musicTimer) return;
    this.musicPlaying = true;
    const tick = () => {
      if (!this.musicPlaying || !this.ctx || this.ctx.state !== 'running') return;
      const track = this.tracks[this.trackIndex];
      const t = this.ctx.currentTime;
      const stepDur = 60 / track.bpm / 4; // 16th note
      const s = this.step % 16;

      // Kick on 0, 4, 8, 12
      if (s % 4 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.frequency.setValueAtTime(125, t);
        osc.frequency.exponentialRampToValueAtTime(36, t + 0.14);
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.17);
      }

      // Snare / cyber clap on 4, 12
      if (s === 4 || s === 12) {
        this._noiseBurst(t, 0.09, 1800, 0.14, this.musicGain);
      }

      // Driving synthwave bass on 8th notes
      if (s % 2 === 0) {
        const chordOffset = [0, 0, 0, 0, 5, 5, 3, 3][Math.floor(this.step / 16) % 8];
        const freq = this.midiToFreq(track.root + chordOffset + (s % 4 === 2 ? 12 : 0));
        const osc = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(620, t);
        f.frequency.exponentialRampToValueAtTime(180, t + stepDur * 1.6);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.8);
        osc.connect(f);
        f.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + stepDur * 1.9);
      }

      // Japanese cyberpunk pentatonic arpeggio pluck
      if (s % 2 === 0 || s === 7 || s === 15) {
        const noteIdx = (this.step * 3 + (s % 5)) % track.scale.length;
        const note = track.root + 24 + track.scale[noteIdx];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(this.midiToFreq(note), t);
        g.gain.setValueAtTime(0.085, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.2);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + stepDur * 2.3);
      }

      // Warm neon pad on bar start
      if (s === 0) {
        const chordOffset = [0, 0, 5, 3][Math.floor(this.step / 16) % 4];
        const base = track.root + 12 + chordOffset;
        [0, 7, 10].forEach((interval) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(this.midiToFreq(base + interval), t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.032, t + 0.3);
          g.gain.linearRampToValueAtTime(0.001, t + stepDur * 15);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(t);
          osc.stop(t + stepDur * 15.5);
        });
      }

      this.step++;
      this.musicTimer = setTimeout(tick, stepDur * 1000);
    };
    tick();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMusic() {
    if (this.musicPlaying) this.stopMusic();
    else this.startMusic();
    return this.musicPlaying;
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % this.tracks.length;
    return this.tracks[this.trackIndex];
  }

  setTrack(idx) {
    this.trackIndex = ((idx % this.tracks.length) + this.tracks.length) % this.tracks.length;
    return this.tracks[this.trackIndex];
  }

  updateContinuous(engineActive, speedNorm, turbo, vehiclePitchMul, rainIntensity, sirenActive, timeSec) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (this.engineGain) {
      const targetVol = engineActive ? (0.06 + speedNorm * 0.12 + (turbo ? 0.06 : 0)) : 0;
      this.engineGain.gain.setTargetAtTime(targetVol, t, 0.06);
      const baseHz = (46 + speedNorm * 145 + (turbo ? 45 : 0)) * (vehiclePitchMul || 1);
      this.engineOsc.frequency.setTargetAtTime(baseHz, t, 0.05);
      this.engineSub.frequency.setTargetAtTime(baseHz * 0.5, t, 0.05);
      this.engineFilter.frequency.setTargetAtTime(220 + speedNorm * 900 + (turbo ? 600 : 0), t, 0.05);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainIntensity * 0.14, t, 0.3);
    }
    if (this.sirenGain) {
      this.sirenGain.gain.setTargetAtTime(sirenActive ? 0.055 : 0, t, 0.1);
      if (sirenActive) {
        const wail = 640 + Math.sin(timeSec * 5.2) * 210;
        this.sirenOsc.frequency.setTargetAtTime(wail, t, 0.04);
      }
    }
  }

  _noiseBurst(startTime, dur, filterHz, vol, dest) {
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterHz;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || this.sfxGain);
    src.start(startTime);
  }

  playTone(freqStart, freqEnd, dur, type = 'sine', vol = 0.2) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    }
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playFootstep(wet = true) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    this._noiseBurst(this.ctx.currentTime, 0.055, wet ? 1400 : 650, 0.06);
  }

  playJump() {
    this.playTone(180, 460, 0.14, 'triangle', 0.14);
  }

  playDodge() {
    if (!this.initialized || !this.ctx) return;
    this._noiseBurst(this.ctx.currentTime, 0.18, 900, 0.14);
    this.playTone(320, 120, 0.16, 'sine', 0.1);
  }

  playHorn(heavy = false) {
    const f = heavy ? 175 : 390;
    this.playTone(f, f, 0.26, 'sawtooth', 0.14);
    this.playTone(f * 1.25, f * 1.25, 0.26, 'sawtooth', 0.1);
  }

  playCollision(intensity = 0.5) {
    if (!this.initialized || !this.ctx) return;
    const v = Math.min(0.45, 0.1 + intensity * 0.3);
    this._noiseBurst(this.ctx.currentTime, 0.22, 360, v);
    this.playTone(140, 38, 0.24, 'triangle', v * 0.9);
  }

  playWeapon(weaponType) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (weaponType) {
      case 'pistol':
        this._noiseBurst(t, 0.09, 1800, 0.24);
        this.playTone(420, 95, 0.09, 'square', 0.14);
        break;
      case 'smg':
        this._noiseBurst(t, 0.06, 2200, 0.18);
        this.playTone(520, 140, 0.06, 'sawtooth', 0.11);
        break;
      case 'rifle':
        this._noiseBurst(t, 0.12, 1300, 0.28);
        this.playTone(320, 75, 0.12, 'sawtooth', 0.18);
        break;
      case 'shotgun':
        this._noiseBurst(t, 0.24, 720, 0.38);
        this.playTone(180, 42, 0.22, 'square', 0.25);
        break;
      case 'sniper':
        this._noiseBurst(t, 0.28, 2400, 0.34);
        this.playTone(980, 120, 0.26, 'sawtooth', 0.22);
        break;
      case 'plasma':
        this.playTone(1240, 240, 0.22, 'sawtooth', 0.22);
        this.playTone(620, 1600, 0.16, 'sine', 0.14);
        break;
      case 'katana':
      case 'energy_sword':
        this._noiseBurst(t, 0.14, 2800, 0.16);
        this.playTone(weaponType === 'energy_sword' ? 880 : 620, 240, 0.16, 'sawtooth', 0.16);
        break;
      case 'baton':
        this._noiseBurst(t, 0.12, 3400, 0.22);
        this.playTone(760, 1220, 0.1, 'square', 0.14);
        break;
      default: // fists
        this._noiseBurst(t, 0.08, 420, 0.18);
        this.playTone(160, 60, 0.09, 'triangle', 0.18);
        break;
    }
  }

  playReload() {
    this.playTone(520, 780, 0.07, 'square', 0.09);
    setTimeout(() => this.playTone(780, 1020, 0.08, 'square', 0.09), 140);
  }

  playUI(type = 'click') {
    if (type === 'click') this.playTone(720, 960, 0.05, 'sine', 0.08);
    else if (type === 'cash') {
      this.playTone(880, 1320, 0.09, 'triangle', 0.14);
      setTimeout(() => this.playTone(1320, 1760, 0.14, 'triangle', 0.14), 85);
    } else if (type === 'mission') {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.playTone(f, f, 0.18, 'triangle', 0.15), i * 110));
    } else if (type === 'alert') {
      this.playTone(440, 320, 0.18, 'sawtooth', 0.14);
    }
  }

  playThunder() {
    if (!this.initialized || !this.ctx) return;
    this._noiseBurst(this.ctx.currentTime, 1.4, 140, 0.35);
    this.playTone(88, 28, 1.2, 'sawtooth', 0.16);
  }
}
