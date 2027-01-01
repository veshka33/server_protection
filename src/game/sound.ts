class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private beep(freq: number, dur: number, type: OscillatorType = 'sine', gainVal = 0.04, endFreq?: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click(): void {
    this.beep(660, 0.04, 'triangle', 0.03);
  }

  cable(): void {
    this.beep(520, 0.06, 'sine', 0.035, 880);
  }

  deploy(): void {
    this.beep(360, 0.08, 'triangle', 0.045, 720);
  }

  attack(): void {
    this.beep(280, 0.14, 'sawtooth', 0.035, 110);
  }

  block(): void {
    this.beep(980, 0.05, 'square', 0.02, 520);
  }

  hit(): void {
    this.beep(150, 0.09, 'sawtooth', 0.03, 70);
  }

  breach(): void {
    this.beep(220, 0.22, 'sawtooth', 0.05, 80);
    setTimeout(() => this.beep(440, 0.16, 'triangle', 0.04, 660), 90);
  }

  alert(): void {
    this.beep(880, 0.08, 'triangle', 0.03);
    setTimeout(() => this.beep(660, 0.1, 'triangle', 0.025), 90);
  }

  defend(): void {
    this.beep(480, 0.08, 'sine', 0.035, 960);
  }
}

export const sfx = new SoundFX();
