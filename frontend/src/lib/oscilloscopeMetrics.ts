// =============================================================================
// HELPERS PUROS DE MEDICIÓN NUMÉRICA PARA OSCILOSCOPIO DIGITAL (AMPLITUD Y FRECUENCIA)
// =============================================================================

export interface OscilloscopeSignalLike {
  waveform: 'dc' | 'sine' | 'square' | 'triangle' | 'sawtooth';
  freqHz: number;
  vpp: number;
  offsetV: number;
  dutyPct?: number;
}

export interface OscilloscopeReadout {
  status: 'signal' | 'dc' | 'idle';
  vppV: number;
  vPeakV: number;
  dcV: number;
  freqHz: number;
  periodSec: number | null;
  amplitudeLabel: string;
  vppLabel: string;
  frequencyLabel: string;
  periodLabel: string;
  waveformLabel: string;
}

export function formatVoltageMetric(volts: number): string {
  const absV = Math.abs(volts);
  if (!Number.isFinite(absV) || absV < 0.0005) return '0.0 mV';
  if (absV < 1) {
    return `${(absV * 1000).toFixed(1)} mV`;
  }
  return `${absV.toFixed(2)} V`;
}

export function formatFrequencyMetric(freqHz: number): string {
  if (!Number.isFinite(freqHz) || freqHz <= 0) return '0 Hz';
  if (freqHz >= 1_000_000) {
    return `${(freqHz / 1_000_000).toFixed(2)} MHz`;
  }
  if (freqHz >= 1_000) {
    return `${(freqHz / 1_000).toFixed(2)} kHz`;
  }
  return freqHz >= 100 ? `${freqHz.toFixed(1)} Hz` : `${freqHz.toFixed(2)} Hz`;
}

export function formatPeriodMetric(periodSec: number | null): string {
  if (periodSec === null || !Number.isFinite(periodSec) || periodSec <= 0) return '—';
  if (periodSec < 1e-3) {
    return `${(periodSec * 1e6).toFixed(1)} µs`;
  }
  if (periodSec < 1) {
    return `${(periodSec * 1e3).toFixed(2)} ms`;
  }
  return `${periodSec.toFixed(3)} s`;
}

/**
 * Calcula las lecturas numéricas en tiempo real (amplitud Vp / Vpp, frecuencia y período)
 * para el panel de indicadores del Osciloscopio Digital.
 */
export function computeOscilloscopeReadout(
  sig: OscilloscopeSignalLike | undefined,
  dcVoltageV: number,
  running: boolean,
): OscilloscopeReadout {
  if (!running) {
    return {
      status: 'idle',
      vppV: 0,
      vPeakV: 0,
      dcV: 0,
      freqHz: 0,
      periodSec: null,
      amplitudeLabel: '—',
      vppLabel: '—',
      frequencyLabel: 'Detenido',
      periodLabel: '—',
      waveformLabel: 'Simulación pausada',
    };
  }

  const hasAc = Boolean(sig && sig.waveform !== 'dc' && sig.freqHz > 0 && sig.vpp > 0.0005);
  if (hasAc && sig) {
    const vppV = Math.abs(sig.vpp);
    const vPeakV = vppV / 2;
    const freqHz = sig.freqHz;
    const periodSec = 1 / freqHz;
    return {
      status: 'signal',
      vppV,
      vPeakV,
      dcV: sig.offsetV,
      freqHz,
      periodSec,
      amplitudeLabel: formatVoltageMetric(vPeakV),
      vppLabel: formatVoltageMetric(vppV),
      frequencyLabel: formatFrequencyMetric(freqHz),
      periodLabel: formatPeriodMetric(periodSec),
      waveformLabel: sig.waveform.toUpperCase(),
    };
  }

  const cleanDc = Number.isFinite(dcVoltageV) ? dcVoltageV : 0;
  const hasDcSignal = Math.abs(cleanDc) >= 0.005;
  return {
    status: hasDcSignal ? 'dc' : 'idle',
    vppV: 0,
    vPeakV: Math.abs(cleanDc),
    dcV: cleanDc,
    freqHz: 0,
    periodSec: null,
    amplitudeLabel: hasDcSignal ? formatVoltageMetric(cleanDc) : 'Sin señal',
    vppLabel: hasDcSignal ? '0.0 mV (DC)' : '—',
    frequencyLabel: hasDcSignal ? 'DC (0 Hz)' : 'Sin señal',
    periodLabel: '—',
    waveformLabel: hasDcSignal ? 'DC' : 'Sin conexión',
  };
}
