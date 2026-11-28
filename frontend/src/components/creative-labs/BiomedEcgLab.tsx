import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  FormControlLabel,
  Grid,
  Paper,
  Slider,
  Switch,
  Typography,
} from '@mui/material';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';
import { PEDAGOGY_TIER_META } from '../../lib/adaptivePedagogy';
import { soundFx } from '../../lib/soundFx';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';

interface BiomedEcgLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

function generateEcgPath(bpm: number, noiseLevel: number, notchEnabled: boolean, electrodeLoose: boolean): string {
  const points: string[] = [];
  const samples = 220;
  const cycles = Math.max(1.4, (bpm / 60) * 2.2);
  const effectiveNoise = notchEnabled ? noiseLevel * 0.12 : noiseLevel;

  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * 360;
    const t = ((i / samples) * cycles) % 1;
    let y = 78;

    if (electrodeLoose) {
      // Señal flotante por electrodo RA/LA desconectado
      y = 78 + Math.sin(i * 0.75) * 32 + Math.cos(i * 0.23) * 14;
    } else {
      // Onda P
      if (t > 0.12 && t < 0.22) {
        y -= Math.sin(((t - 0.12) / 0.1) * Math.PI) * 9;
      }
      // Complejo QRS
      if (t >= 0.28 && t < 0.31) y += 10;
      else if (t >= 0.31 && t < 0.35) y -= 56 * Math.sin(((t - 0.31) / 0.04) * Math.PI);
      else if (t >= 0.35 && t < 0.38) y += 16;
      // Onda T
      else if (t > 0.48 && t < 0.65) {
        y -= Math.sin(((t - 0.48) / 0.17) * Math.PI) * 15;
      }

      // Interferencia de red eléctrica 60 Hz
      y += Math.sin(i * 1.9) * (effectiveNoise * 0.32);
    }

    const clampedY = Math.max(10, Math.min(130, y));
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${clampedY.toFixed(1)}`);
  }
  return points.join(' ');
}

function generateSpo2Path(bpm: number): string {
  const points: string[] = [];
  const samples = 140;
  const cycles = Math.max(1.4, (bpm / 60) * 2.2);
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * 360;
    const t = ((i / samples) * cycles) % 1;
    const wave =
      Math.exp(-Math.pow((t - 0.22) / 0.1, 2)) * 22 +
      Math.exp(-Math.pow((t - 0.48) / 0.16, 2)) * 10;
    const y = 38 - wave;
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(' ');
}

export const BiomedEcgLab: React.FC<BiomedEcgLabProps> = ({
  pedagogyTier = 'MAKER',
  onMissionComplete,
}) => {
  const meta = PEDAGOGY_TIER_META[pedagogyTier];
  const [bpm, setBpm] = useState(74);
  const [noise60Hz, setNoise60Hz] = useState(pedagogyTier === 'EXPLORER' ? 8 : 55);
  const [notchFilter, setNotchFilter] = useState(pedagogyTier === 'EXPLORER');
  const [faultInjected, setFaultInjected] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [missionClaimed, setMissionClaimed] = useState(false);

  const ecgPath = useMemo(
    () => generateEcgPath(bpm, noise60Hz, notchFilter, faultInjected),
    [bpm, noise60Hz, notchFilter, faultInjected],
  );
  const spo2Path = useMemo(() => generateSpo2Path(bpm), [bpm]);

  const snrDb = faultInjected
    ? 2
    : Math.max(6, Math.round(34 - (notchFilter ? noise60Hz * 0.1 : noise60Hz * 0.4)));
  const spo2Pct = bpm > 135 ? 95 : bpm < 52 ? 96 : 98;
  const rhythmLabel = faultInjected
    ? 'LEAD OFF (Electrodo Suelto)'
    : bpm < 60
      ? 'Bradicardia Simulada'
      : bpm > 100
        ? 'Taquicardia Simulada'
        : 'Ritmo Sinusal Normal';

  const signalClean = !faultInjected && snrDb >= 24 && bpm >= 60 && bpm <= 100;

  return (
    <CreativeLabWorkbench
      title="Monitor Biomédico ECG (PQRST) y Oximetría SpO₂"
      subtitle={
        pedagogyTier === 'EXPLORER'
          ? 'Observa los latidos del corazón en vivo y ajusta la frecuencia para mantener un ritmo saludable.'
          : 'Adquisición diferencial con amplificador de instrumentación AD8232/INA128 + Filtro Notch 60 Hz.'
      }
      pedagogyTier={pedagogyTier}
      missionText={
        pedagogyTier === 'EXPLORER'
          ? 'Misión: Ajusta el pulso entre 60 y 100 LPM para ver un "Ritmo Sinusal Normal" y reclama tu XP.'
          : 'Misión: Activa el Filtro Notch 60 Hz, asegura SNR ≥ 24 dB sin falla de electrodo y calibra un ritmo normal (60–100 LPM).'
      }
      missionReady={signalClean}
      missionClaimed={missionClaimed}
      onClaimMission={() => {
        setMissionClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={faultInjected}
      onToggleFault={setFaultInjected}
      faultHint="Se simuló desconexión del electrodo RA (Lead-Off). La entrada diferencial queda flotando con ruido masivo; desactiva la falla para reconectar el electrodo."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        <Grid item xs={12} md={8}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              backgroundColor: '#021215',
              borderColor: signalClean ? 'rgba(0, 255, 135, 0.5)' : 'rgba(239, 68, 68, 0.45)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MonitorHeartRoundedIcon sx={{ color: signalClean ? '#00FF87' : '#EF4444' }} />
                <Typography variant="subtitle2" fontWeight={900} sx={{ color: '#00FF87' }}>
                  ECG Derivación II · {faultInjected ? '---' : `${bpm} LPM`}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Chip size="small" label={`SpO₂ ${spo2Pct}%`} sx={{ backgroundColor: 'rgba(0,245,212,0.16)', color: '#00F5D4', fontWeight: 800 }} />
                {meta.showAdvancedControls && (
                  <Chip size="small" label={`SNR: ${snrDb} dB`} color={snrDb >= 24 ? 'success' : 'warning'} sx={{ fontWeight: 800 }} />
                )}
              </Box>
            </Box>

            {/* Trazo ECG SVG */}
            <svg viewBox="0 0 360 135" width="100%" style={{ display: 'block' }}>
              {[30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((gx) => (
                <line key={gx} x1={gx} y1="0" x2={gx} y2="135" stroke="rgba(0,255,135,0.08)" strokeWidth="1" />
              ))}
              {[30, 65, 100].map((gy) => (
                <line key={gy} x1="0" y1={gy} x2="360" y2={gy} stroke="rgba(0,255,135,0.08)" strokeWidth="1" />
              ))}
              <path
                d={ecgPath}
                fill="none"
                stroke={faultInjected ? '#EF4444' : '#00FF87'}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {viewMode === 'schematic' && (
                <text x="8" y="16" fill="#94A3B8" fontSize="9">
                  [Electrodos RA/LA/RL] → [INA128 G=1000] → [Notch 60Hz: {notchFilter ? 'ON' : 'OFF'}] → [ADC 12-bit]
                </text>
              )}
            </svg>

            {/* Onda Plestimográfica SpO2 */}
            <Typography variant="caption" sx={{ color: '#00F5D4', fontWeight: 800, display: 'block', mt: 1 }}>
              Pletismografía Óptica (IR/Rojo) · SpO₂
            </Typography>
            <svg viewBox="0 0 360 44" width="100%" style={{ display: 'block' }}>
              <path d={spo2Path} fill="none" stroke="#00F5D4" strokeWidth="2" />
            </svg>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Chip
              label={rhythmLabel}
              color={signalClean ? 'success' : faultInjected ? 'error' : 'warning'}
              sx={{ fontWeight: 900, alignSelf: 'flex-start' }}
            />

            <Box>
              <Typography variant="caption" fontWeight={800}>
                Frecuencia Cardíaca Simulada: {bpm} LPM
              </Typography>
              <Slider
                value={bpm}
                min={45}
                max={150}
                onChange={(_, v) => setBpm(v as number)}
                color="primary"
              />
            </Box>

            {meta.showAdvancedControls && (
              <>
                <Box>
                  <Typography variant="caption" fontWeight={800}>
                    Interferencia Red Eléctrica (60 Hz): {noise60Hz}%
                  </Typography>
                  <Slider
                    value={noise60Hz}
                    min={0}
                    max={100}
                    onChange={(_, v) => setNoise60Hz(v as number)}
                    color="secondary"
                  />
                </Box>

                <FormControlLabel
                  control={
                    <Switch
                      checked={notchFilter}
                      color="success"
                      onChange={(_, checked) => {
                        soundFx.playSwitchClick(checked);
                        setNotchFilter(checked);
                      }}
                    />
                  }
                  label={
                    <Typography variant="body2" fontWeight={800}>
                      Filtro Notch Digital 60 Hz
                    </Typography>
                  }
                />
              </>
            )}
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
