// Pitch Legends — sound engine.
// One job: every sound and the menu music, synthesized live with WebAudio.
// No audio files exist; all tones and noise are generated in code.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.cheerNodes = [];
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return; // No audio device (e.g. headless test runs): the game stays silent.
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, filterFreq, when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = filterFreq; filt.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(t0);
  }

  kick(power = 1) {
    this.ensure();
    this.tone(150, 0.12, 'sine', 0.5 * power, 0, 55);
    this.noise(0.06, 0.18 * power, 900);
  }

  pass() {
    this.ensure();
    this.tone(220, 0.08, 'triangle', 0.25, 0, 140);
  }

  bounce() {
    this.ensure();
    this.tone(120, 0.07, 'sine', 0.18, 0, 70);
  }

  whistle(kind) {
    this.ensure();
    const blow = (when, dur) => {
      this.tone(2350, dur, 'square', 0.10, when);
      this.tone(2480, dur, 'square', 0.08, when);
    };
    if (kind === 'kickoff') blow(0, 0.35);
    else if (kind === 'goal') { blow(0, 0.25); blow(0.35, 0.25); }
    else if (kind === 'half') { blow(0, 0.3); blow(0.4, 0.3); blow(0.8, 0.6); }
    else if (kind === 'full') { blow(0, 0.35); blow(0.45, 0.35); blow(0.9, 0.9); }
    else blow(0, 0.3);
  }

  cheer(big = false) {
    this.ensure();
    const dur = big ? 2.6 : 1.4;
    this.noise(dur, big ? 0.5 : 0.32, 1100);
    this.noise(dur * 0.8, 0.22, 2400, 0.05);
    // A rising goal jingle over the roar.
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, 0.08 + i * 0.11));
  }

  groan() {
    this.ensure();
    this.noise(0.9, 0.2, 500);
    this.tone(196, 0.5, 'sawtooth', 0.06, 0, 130);
  }

  click() {
    this.ensure();
    this.tone(660, 0.06, 'square', 0.12);
  }

  // Gentle menu loop: a simple four-chord pad arpeggio, scheduled per bar.
  startMusic() {
    this.ensure();
    if (!this.ctx || this.musicTimer) return;
    const chords = [
      [261.63, 329.63, 392.0],   // C major
      [196.0, 246.94, 293.66],   // G major
      [220.0, 261.63, 329.63],   // A minor
      [174.61, 220.0, 261.63],   // F major
    ];
    this.musicStep = 0;
    const bar = () => {
      if (!this.ctx) return;
      const chord = chords[this.musicStep % chords.length];
      chord.forEach((f, i) => this.tone(f, 1.15, 'triangle', 0.055, i * 0.16));
      this.tone(chord[0] / 2, 1.3, 'sine', 0.06, 0);
      this.musicStep++;
    };
    bar();
    this.musicTimer = window.setInterval(bar, 1250);
  }

  stopMusic() {
    if (this.musicTimer) { window.clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
