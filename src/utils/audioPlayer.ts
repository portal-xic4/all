// Ambient Lo-Fi Web Audio synthesizer so the Focus Music Player produces real gentle soundscapes without external MP3 dependencies

class LoFiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private intervalId: number | null = null;
  private isPlaying = false;
  private playRequestId = 0;
  private chordIndex = 0;
  private chords: number[][] = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7
  ];
  private volume = 0.25;

  private ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) throw new Error('Browser ini tidak mendukung Web Audio.');
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
  }

  public setChords(newChords: number[][]) {
    if (newChords && newChords.length > 0) {
      this.chords = newChords;
      this.chordIndex = 0;
    }
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isPlaying ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
  }

  private triggerChord() {
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const chord = this.chords[this.chordIndex % this.chords.length];
    this.chordIndex++;

    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, now);

      const startOffset = idx * 0.045;
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + 3.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now + startOffset);
      osc.stop(now + startOffset + 3.3);
    });
  }

  public async play() {
    this.ensureContext();
    if (this.isPlaying) return;
    if (!this.ctx || !this.masterGain) throw new Error('Audio belum siap diputar.');

    const requestId = ++this.playRequestId;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    if (requestId !== this.playRequestId) return;
    if (this.ctx.state !== 'running') throw new Error('Browser tidak dapat mengaktifkan output audio.');

    this.isPlaying = true;
    this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    this.triggerChord();
    this.intervalId = window.setInterval(() => {
      this.triggerChord();
    }, 3200);
  }

  public pause() {
    this.playRequestId += 1;
    this.isPlaying = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    }
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const lofiAudio = new LoFiAudioEngine();
