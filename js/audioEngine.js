/**
 * audioEngine.js
 * Zero-dependency Web Audio API Studio Soundscape:
 *  - Calming Anime Music-Box / Celesta & Soft Pad Ambient BGM (toggleable, off by default)
 *  - Cute Tactile SFX for Headpat, Cheek Poke, Boing Jump, Expression & Costume Swaps
 */

export class StudioAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;

    this.bgmPlaying = false;
    this.sfxEnabled = true;
    this.bgmVolume = 0.36;
    this.sfxVolume = 0.55;

    this._bgmTimer = null;
    this._stepIdx = 0;

    // Dreamy C-major / A-minor anime music-box progression (frequencies in Hz)
    // Chord cycle: Fmaj7 -> G6 -> Em7 -> Am9 -> Dm7 -> G7 -> Cmaj9 -> Gsus4
    this._chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
      [164.81, 196.0, 246.94, 293.66], // Em7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [196.0, 246.94, 293.66, 349.23], // G7
      [130.81, 196.0, 246.94, 293.66], // Cmaj9
      [196.0, 261.63, 293.66, 392.0],  // Gsus4
    ];

    // Gentle celesta arpeggio notes (pentatonic sparkle)
    this._melody = [
      659.25, 587.33, 523.25, 659.25, 783.99, null, 659.25, 587.33,
      587.33, 659.25, 783.99, 880.0, 783.99, null, 659.25, 523.25,
      659.25, 783.99, 987.77, 880.0, 783.99, null, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 659.25, null, 523.25, null,
    ];
  }

  _ensureCtx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setBgmVolume(v) {
    this.bgmVolume = Math.max(0, Math.min(1, v));
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.05);
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = !!enabled;
  }

  toggleBgm() {
    if (this.bgmPlaying) {
      this.stopBgm();
      return false;
    }
    this.startBgm();
    return true;
  }

  startBgm() {
    const ctx = this._ensureCtx();
    if (!ctx || this.bgmPlaying) return;
    this.bgmPlaying = true;
    this._stepIdx = 0;

    const stepMs = 460; // ~130 BPM gentle eighth-note music box lullaby
    const tick = () => {
      if (!this.bgmPlaying) return;
      const now = ctx.currentTime;
      const idx = this._stepIdx;

      // Play soft warm velvet pad chord every 4 steps
      if (idx % 4 === 0) {
        const chord = this._chords[(Math.floor(idx / 4)) % this._chords.length];
        this._playWarmPad(ctx, chord, now, 1.95);
      }

      // Play crystalline music-box celesta note
      const note = this._melody[idx % this._melody.length];
      if (note) {
        this._playMusicBoxNote(ctx, note, now, 0.92, 0.16);
        // Occasional soft octave shimmer
        if (idx % 8 === 4) {
          this._playMusicBoxNote(ctx, note * 2, now + 0.04, 0.55, 0.045);
        }
      }

      this._stepIdx++;
      this._bgmTimer = setTimeout(tick, stepMs);
    };

    tick();
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this._bgmTimer) {
      clearTimeout(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _playWarmPad(ctx, freqs, startTime, dur) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    filter.Q.value = 0.7;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(0.085, startTime + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    filter.connect(env);
    env.connect(this.bgmGain);

    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.05);
    }
  }

  _playMusicBoxNote(ctx, freq, startTime, dur, peak) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();
    const overEnv = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 3.0, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peak, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    overEnv.gain.setValueAtTime(0.0001, startTime);
    overEnv.gain.linearRampToValueAtTime(peak * 0.16, startTime + 0.008);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.35);

    osc.connect(env);
    overtone.connect(overEnv);
    env.connect(this.bgmGain);
    overEnv.connect(this.bgmGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + dur + 0.04);
    overtone.stop(startTime + dur * 0.4);
  }

  /* ---------- Cute Interactive SFX ---------- */

  playClick() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playHeadpat() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sparkling rising harp chime (C6 -> E6 -> G6 -> C7)
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  playCheekPoke() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft squishy anime "puni" cheek boop!
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playBoing() {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Playful elastic spring bounce ("byon!")
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.24);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}
