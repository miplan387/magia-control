import React, { useState } from 'react';
import { Box, Button, Chip, Grid, Slider, Typography } from '@mui/material';
import MusicNoteRoundedIcon from '@mui/icons-material/MusicNoteRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';
import { soundFx } from '../../lib/soundFx';

interface LightGamesLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

const NOTES = [
  { name: 'Do', freq: 262, color: '#00F5D4' },
  { name: 'Re', freq: 294, color: '#38BDF8' },
  { name: 'Mi', freq: 330, color: '#00FF87' },
  { name: 'Sol', freq: 392, color: '#F59E0B' },
  { name: 'La', freq: 440, color: '#FF00E5' },
];

const SMILE_PRESET = new Set([
  '1-2', '1-5', '2-2', '2-5', '4-1', '4-6', '5-2', '5-3', '5-4', '5-5',
]);

export const LightGamesLab: React.FC<LightGamesLabProps> = ({
  pedagogyTier = 'EXPLORER',
  onMissionComplete,
}) => {
  const [pixels, setPixels] = useState<Set<string>>(() => new Set(SMILE_PRESET));
  const [rgbHue, setRgbHue] = useState(170);
  const [notesPlayed, setNotesPlayed] = useState(0);
  const [fault, setFault] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [claimed, setClaimed] = useState(false);

  const togglePixel = (r: number, c: number) => {
    const key = `${r}-${c}`;
    setPixels((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    soundFx.playSwitchClick(true);
  };

  const playNote = (freq: number) => {
    setNotesPlayed((n) => n + 1);
    if (fault) {
      soundFx.playErrorBuzz();
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      soundFx.playSuccessXp();
    }
  };

  const missionReady = pixels.size >= 6 && notesPlayed >= 2 && !fault;

  return (
    <CreativeLabWorkbench
      title="Laboratorio de Juegos, Matriz LED 8×8, Buzzer y NeoPixel RGB"
      subtitle="Enciende píxeles en la matriz, toca melodías musicales y controla una tira RGB."
      pedagogyTier={pedagogyTier}
      missionText={`Misión: Dibuja una figura con al menos 6 LEDs (${pixels.size}/6) y toca 2 notas musicales en el buzzer (${notesPlayed}/2).`}
      missionReady={missionReady}
      missionClaimed={claimed}
      onClaimMission={() => {
        setClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={fault}
      onToggleFault={setFault}
      faultHint="Pista MagIA: El pin de datos DIN de la matriz/buzzer está desconectado (sin señal). Desactiva la falla tras verificar el pin D18."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        {/* Matriz LED 8x8 */}
        <Grid item xs={12} md={6}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
            Matriz LED 8×8 ({viewMode === 'schematic' ? 'Bus MAX7219 DIN/CLK/CS' : 'Toca para encender'})
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, 1fr)',
              gap: 0.75,
              maxWidth: 280,
              p: 1.5,
              borderRadius: 2.5,
              backgroundColor: '#021215',
              border: '1.5px solid rgba(0,245,212,0.35)',
            }}
          >
            {Array.from({ length: 8 }).map((_, r) =>
              Array.from({ length: 8 }).map((__, c) => {
                const active = !fault && pixels.has(`${r}-${c}`);
                return (
                  <Box
                    key={`${r}-${c}`}
                    onClick={() => togglePixel(r, c)}
                    sx={{
                      width: '100%',
                      aspectRatio: '1',
                      borderRadius: '50%',
                      cursor: 'pointer',
                      backgroundColor: active ? `hsl(${rgbHue}, 95%, 55%)` : '#0B2527',
                      boxShadow: active ? `0 0 10px hsl(${rgbHue}, 95%, 55%)` : 'none',
                      transition: 'all 0.12s ease',
                    }}
                  />
                );
              }),
            )}
          </Box>
          <Box sx={{ display: 'flex', gap: 1, mt: 1.25 }}>
            <Button size="small" variant="outlined" onClick={() => setPixels(new Set(SMILE_PRESET))}>
              Carita Feliz
            </Button>
            <Button size="small" variant="outlined" color="secondary" onClick={() => setPixels(new Set())}>
              Limpiar
            </Button>
          </Box>
        </Grid>

        {/* Buzzer Musical + Tira NeoPixel RGB */}
        <Grid item xs={12} md={6}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <MusicNoteRoundedIcon color="secondary" fontSize="small" /> Piano Buzzer Piezoeléctrico (PWM)
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {NOTES.map((n) => (
                  <Button
                    key={n.name}
                    size="small"
                    variant="contained"
                    onClick={() => playNote(n.freq)}
                    sx={{
                      minWidth: 56,
                      background: `linear-gradient(135deg, ${n.color}, #042F2E)`,
                      color: '#FFFFFF',
                    }}
                  >
                    {n.name}
                    {pedagogyTier !== 'EXPLORER' ? ` (${n.freq}Hz)` : ''}
                  </Button>
                ))}
              </Box>
            </Box>

            <Box>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <AutoAwesomeRoundedIcon color="primary" fontSize="small" /> Color Tira NeoPixel RGB
              </Typography>
              <Slider value={rgbHue} min={0} max={360} onChange={(_, v) => setRgbHue(v as number)} />
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'space-between', p: 1.25, borderRadius: 2, backgroundColor: '#021215' }}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <Box
                    key={i}
                    sx={{
                      width: 22,
                      height: 22,
                      borderRadius: 1,
                      backgroundColor: fault ? '#1E293B' : `hsl(${(rgbHue + i * 16) % 360}, 95%, 56%)`,
                      boxShadow: fault ? 'none' : `0 0 10px hsl(${(rgbHue + i * 16) % 360}, 95%, 56%)`,
                    }}
                  />
                ))}
              </Box>
            </Box>

            {pedagogyTier !== 'EXPLORER' && (
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={`Telemetría: ${pixels.size} LEDs activos · ~${pixels.size * 18} mA · Hue ${rgbHue}°`}
              />
            )}
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
