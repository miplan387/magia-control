// Servicio ligero de síntesis de audio procedural (Web Audio API — cero archivos MP3)

const MUTE_KEY = 'control_magia_sound_muted';

class SoundFxService {
  private ctx: AudioContext | null = null;
  private muted: boolean = localStorage.getItem(MUTE_KEY) === 'true';

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    localStorage.setItem(MUTE_KEY, String(this.muted));
    return this.muted;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delaySec = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playSwitchClick(closed = true) {
    this.playTone(closed ? 780 : 420, 0.055, 'triangle', 0.1);
  }

  playContinuityBeep() {
    this.playTone(2350, 0.24, 'square', 0.06);
  }

  playSuccessXp() {
    this.playTone(523.25, 0.12, 'sine', 0.12, 0);
    this.playTone(659.25, 0.14, 'sine', 0.12, 0.09);
    this.playTone(783.99, 0.22, 'sine', 0.14, 0.18);
  }

  playErrorBuzz() {
    this.playTone(190, 0.18, 'sawtooth', 0.09, 0);
    this.playTone(150, 0.22, 'sawtooth', 0.09, 0.14);
  }

  playBurnAlert() {
    this.playTone(140, 0.12, 'sawtooth', 0.12, 0);
    this.playTone(110, 0.25, 'sawtooth', 0.12, 0.1);
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => this.playTone(f, 0.24, 'triangle', 0.14, idx * 0.1));
  }
}

export const soundFx = new SoundFxService();
