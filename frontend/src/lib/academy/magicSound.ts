// =============================================================================
// MOTOR DE SONIDO MÁGICO POR CAPAS (Web Audio API — Sin MP3 externos)
// Arpegio tipo arpa/campanillas + destello suave de varita (shimmer) + escalado por racha.
// Seguro en entornos sin audio (tests Node / SSR) y con preferencia Mute en localStorage.
// =============================================================================

export const MAGIC_SOUND_MUTE_STORAGE_KEY = 'magia_academy_sound_muted_v1';

export interface SoundStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type AudioContextCtor = new () => AudioContext;

let sharedAudioCtx: AudioContext | null = null;

function getStorage(custom?: SoundStorageLike): SoundStorageLike | null {
  if (custom) return custom;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ignore
  }
  return null;
}

export function isMagicSoundMuted(storage?: SoundStorageLike): boolean {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    return store.getItem(MAGIC_SOUND_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMagicSoundMuted(muted: boolean, storage?: SoundStorageLike): boolean {
  const store = getStorage(storage);
  if (store) {
    try {
      store.setItem(MAGIC_SOUND_MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // ignore
    }
  }
  return muted;
}

export function toggleMagicSoundMuted(storage?: SoundStorageLike): boolean {
  const next = !isMagicSoundMuted(storage);
  return setMagicSoundMuted(next, storage);
}

/**
 * Calcula el multiplicador de tono según la racha de aciertos consecutivos.
 * Sube suavemente por semitonos (hasta +7 semitonos) para hacer cada acierto más gratificante.
 */
export function computeStreakPitchMultiplier(streak = 1): number {
  const safeStreak = Number.isFinite(streak) ? Math.max(1, Math.floor(streak)) : 1;
  const semitoneShift = Math.min(7, safeStreak - 1);
  return Math.pow(2, semitoneShift / 12);
}

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const win = window as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    const Ctor = win.AudioContext || win.webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

interface LayeredNote {
  freq: number;
  startSec: number;
  durationSec: number;
  gain: number;
  type?: OscillatorType;
  shimmer?: boolean;
}

function playLayeredSequence(
  notes: LayeredNote[],
  pitchMultiplier = 1,
  storage?: SoundStorageLike,
): boolean {
  if (isMagicSoundMuted(storage)) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    const now = ctx.currentTime + 0.015;
    for (const note of notes) {
      const baseFreq = note.freq * pitchMultiplier;

      // Capa principal (arpa / campanilla cálida)
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = note.type || 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now + note.startSec);

      gainNode.gain.setValueAtTime(0.0001, now + note.startSec);
      gainNode.gain.linearRampToValueAtTime(note.gain, now + note.startSec + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.startSec + Math.max(0.06, note.durationSec),
      );

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + note.startSec);
      osc.stop(now + note.startSec + note.durationSec + 0.04);

      // Capa de destello de varita mágica (shimmer a 2x octava con envolvente etérea)
      if (note.shimmer) {
        const shimmerOsc = ctx.createOscillator();
        const shimmerGain = ctx.createGain();
        shimmerOsc.type = 'sine';
        shimmerOsc.frequency.setValueAtTime(baseFreq * 2, now + note.startSec + 0.015);
        shimmerOsc.frequency.exponentialRampToValueAtTime(
          baseFreq * 2.02,
          now + note.startSec + note.durationSec,
        );

        shimmerGain.gain.setValueAtTime(0.0001, now + note.startSec + 0.015);
        shimmerGain.gain.linearRampToValueAtTime(note.gain * 0.38, now + note.startSec + 0.05);
        shimmerGain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + note.startSec + Math.max(0.08, note.durationSec * 1.15),
        );

        shimmerOsc.connect(shimmerGain);
        shimmerGain.connect(ctx.destination);
        shimmerOsc.start(now + note.startSec + 0.015);
        shimmerOsc.stop(now + note.startSec + note.durationSec * 1.2 + 0.04);
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Arpegio mágico ascendente tipo arpa/campanillas + shimmer (~0.65 s).
 * Escala el tono suavemente según la racha de aciertos seguidos (`streak`).
 */
export function playQuizSuccessSound(storage?: SoundStorageLike, streak = 1): boolean {
  const pitch = computeStreakPitchMultiplier(streak);
  return playLayeredSequence(
    [
      { freq: 523.25, startSec: 0.0, durationSec: 0.22, gain: 0.11, type: 'triangle', shimmer: true }, // C5
      { freq: 659.25, startSec: 0.09, durationSec: 0.24, gain: 0.12, type: 'triangle', shimmer: true }, // E5
      { freq: 783.99, startSec: 0.18, durationSec: 0.26, gain: 0.12, type: 'sine', shimmer: true }, // G5
      { freq: 1046.5, startSec: 0.27, durationSec: 0.4, gain: 0.14, type: 'sine', shimmer: true }, // C6
    ],
    pitch,
    storage,
  );
}

/** Acorde ascendente brillante de laboratorio / video verificado (~1.05 s) */
export function playLabSuccessSound(storage?: SoundStorageLike): boolean {
  return playLayeredSequence(
    [
      { freq: 523.25, startSec: 0.0, durationSec: 0.26, gain: 0.1, type: 'triangle', shimmer: true }, // C5
      { freq: 659.25, startSec: 0.11, durationSec: 0.28, gain: 0.11, type: 'triangle', shimmer: true }, // E5
      { freq: 783.99, startSec: 0.22, durationSec: 0.32, gain: 0.12, type: 'sine', shimmer: true }, // G5
      { freq: 987.77, startSec: 0.34, durationSec: 0.34, gain: 0.12, type: 'sine', shimmer: true }, // B5
      { freq: 1046.5, startSec: 0.46, durationSec: 0.56, gain: 0.14, type: 'sine', shimmer: true }, // C6
    ],
    1,
    storage,
  );
}

/** Fanfarria mágica cálida por capas para Gran Premiación (~1.5 s) */
export function playLessonApprovedSound(storage?: SoundStorageLike): boolean {
  return playLayeredSequence(
    [
      { freq: 523.25, startSec: 0.0, durationSec: 0.28, gain: 0.11, type: 'triangle', shimmer: true }, // C5
      { freq: 659.25, startSec: 0.13, durationSec: 0.28, gain: 0.12, type: 'triangle', shimmer: true }, // E5
      { freq: 783.99, startSec: 0.26, durationSec: 0.32, gain: 0.13, type: 'triangle', shimmer: true }, // G5
      { freq: 1046.5, startSec: 0.42, durationSec: 0.4, gain: 0.14, type: 'sine', shimmer: true }, // C6
      { freq: 987.77, startSec: 0.62, durationSec: 0.24, gain: 0.11, type: 'sine', shimmer: false }, // B5
      { freq: 1046.5, startSec: 0.78, durationSec: 0.72, gain: 0.15, type: 'sine', shimmer: true }, // C6
      { freq: 1318.51, startSec: 0.84, durationSec: 0.66, gain: 0.11, type: 'sine', shimmer: true }, // E6
      { freq: 1567.98, startSec: 0.9, durationSec: 0.62, gain: 0.09, type: 'sine', shimmer: true }, // G6
    ],
    1,
    storage,
  );
}
