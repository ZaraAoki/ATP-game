class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.8;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.01 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    const scaledGain = Math.max(0.001, gainLevel * this.volume);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(scaledGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playOxygen() {
    this.playTone(540, 810, 0.14, 'sine', 0.07);
    this.playTone(810, 1080, 0.12, 'triangle', 0.04, 0.05);
  }

  playAtp() {
    this.playTone(587.33, 880, 0.16, 'triangle', 0.09);
    this.playTone(880, 1174.66, 0.18, 'sine', 0.06, 0.06);
  }

  playInhale() {
    this.playTone(220, 390, 0.18, 'sine', 0.045);
  }

  playHeartbeat() {
    this.playTone(110, 65, 0.12, 'sine', 0.1);
    this.playTone(135, 75, 0.14, 'sine', 0.07, 0.11);
  }

  playBubbleClear() {
    this.playTone(680, 420, 0.12, 'triangle', 0.06);
  }

  playCheckpoint() {
    this.playTone(493.88, 739.99, 0.14, 'triangle', 0.07);
  }

  playDash() {
    this.playTone(320, 140, 0.16, 'sawtooth', 0.035);
  }

  playHit() {
    this.playTone(170, 75, 0.24, 'sawtooth', 0.08);
  }

  playStageClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.075, idx * 0.08);
    });
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.03, 0.34, 'sine', 0.085, idx * 0.09);
    });
  }
}

export const soundEngine = new SoundEngine();
