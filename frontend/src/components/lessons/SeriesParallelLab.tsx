import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import PowerSettingsNewRoundedIcon from '@mui/icons-material/PowerSettingsNewRounded';
import { soundFx } from '../../lib/soundFx';

interface SeriesParallelLabProps {
  onMissionComplete?: () => void;
}

export const SeriesParallelLab: React.FC<SeriesParallelLabProps> = ({ onMissionComplete }) => {
  const [topology, setTopology] = useState<'series' | 'parallel' | 'divider'>('series');
  const [voltage, setVoltage] = useState(10);
  const [r1, setR1] = useState(500);
  const [r2, setR2] = useState(500);
  const [sw1, setSw1] = useState(true);
  const [sw2, setSw2] = useState(true);
  const [missionDone, setMissionDone] = useState(false);

  // Cálculos físicos
  const seriesClosed = sw1 && sw2;
  const rTotalSeries = r1 + r2;
  const iSeriesMa = seriesClosed ? Number(((voltage / rTotalSeries) * 1000).toFixed(1)) : 0;
  const v1Series = seriesClosed ? Number((voltage * (r1 / rTotalSeries)).toFixed(2)) : 0;
  const v2Series = seriesClosed ? Number((voltage * (r2 / rTotalSeries)).toFixed(2)) : 0;

  const iBranch1Ma = sw1 ? Number(((voltage / r1) * 1000).toFixed(1)) : 0;
  const iBranch2Ma = sw2 ? Number(((voltage / r2) * 1000).toFixed(1)) : 0;
  const iParallelTotalMa = Number((iBranch1Ma + iBranch2Ma).toFixed(1));

  // Divisor de voltaje: Vout = V * R2 / (R1 + R2)
  const vOutDivider = Number((voltage * (r2 / (r1 + r2))).toFixed(2));
  const dividerMissionHit = topology === 'divider' && Math.abs(vOutDivider - 2.5) <= 0.1;

  const claimMission = () => {
    if (!missionDone) {
      setMissionDone(true);
      soundFx.playFanfare();
      onMissionComplete?.();
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <style>{`
        @keyframes spFlow { from { stroke-dashoffset: 40; } to { stroke-dashoffset: 0; } }
      `}</style>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={topology}
          onChange={(_, v) => {
            if (v) {
              setTopology(v);
              soundFx.playSwitchClick(true);
            }
          }}
        >
          <ToggleButton value="series" sx={{ fontWeight: 800 }}>Circuito Serie</ToggleButton>
          <ToggleButton value="parallel" sx={{ fontWeight: 800 }}>Circuito Paralelo</ToggleButton>
          <ToggleButton value="divider" sx={{ fontWeight: 800 }}>Divisor de Voltaje</ToggleButton>
        </ToggleButtonGroup>

        <Chip
          label={
            topology === 'series'
              ? `I total = ${iSeriesMa} mA · V1=${v1Series}V · V2=${v2Series}V`
              : topology === 'parallel'
                ? `I total = ${iParallelTotalMa} mA (Rama1: ${iBranch1Ma}mA + Rama2: ${iBranch2Ma}mA)`
                : `Vout = ${vOutDivider} V (Objetivo: 2.5 V)`
          }
          color="secondary"
          variant="outlined"
          sx={{ fontWeight: 800 }}
        />
      </Box>

      <Alert
        severity={dividerMissionHit || missionDone ? 'success' : 'info'}
        icon={<EmojiEventsRoundedIcon />}
        action={
          dividerMissionHit && !missionDone ? (
            <Button size="small" variant="contained" color="success" onClick={claimMission}>
              Reclamar +20 XP
            </Button>
          ) : undefined
        }
        sx={{ borderRadius: 3 }}
      >
        {missionDone
          ? '¡Excelente! Construiste un Divisor de Voltaje exacto a 2.5V listo para adaptar sensores a un ESP32.'
          : 'Misión: Prueba abrir el Interruptor 1 en Serie vs Paralelo, luego entra en "Divisor de Voltaje" y ajusta V, R1 y R2 para lograr Vout = 2.5 V exactos.'}
      </Alert>

      {/* Canvas SVG Interactivo */}
      <Paper
        sx={{
          p: 2.5,
          borderRadius: 4,
          background: 'radial-gradient(circle at 50% 45%, #16244D 0%, #0A1128 75%)',
          border: '2px solid rgba(0, 212, 255, 0.35)',
        }}
      >
        <svg width="100%" viewBox="0 0 700 280" style={{ display: 'block' }}>
          {/* Batería izquierda */}
          <rect x="30" y="90" width="66" height="100" rx="10" fill="#0F172A" stroke="#EF4444" strokeWidth="2.5" />
          <text x="63" y="135" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="900">{voltage}V</text>
          <text x="63" y="155" textAnchor="middle" fill="#94A3B8" fontSize="9">FUENTE</text>

          {topology === 'series' && (
            <>
              <path d="M 63 90 L 63 45 L 620 45 L 620 235 L 63 235 L 63 190" fill="none" stroke={seriesClosed ? '#00D4FF' : '#475569'} strokeWidth="6" />
              {seriesClosed && iSeriesMa > 0 && (
                <path
                  d="M 63 90 L 63 45 L 620 45 L 620 235 L 63 235 L 63 190"
                  fill="none"
                  stroke="#00F0FF"
                  strokeWidth="5"
                  strokeDasharray="4 16"
                  style={{ animation: `spFlow ${Math.max(0.4, 3.5 / Math.sqrt(Math.max(1, iSeriesMa)))}s linear infinite` }}
                />
              )}

              {/* Carga 1 */}
              <g transform="translate(210, 20)">
                <rect width="120" height="52" rx="10" fill="#121C3B" stroke={seriesClosed ? '#F59E0B' : '#475569'} strokeWidth="2.5" />
                <text x="60" y="23" textAnchor="middle" fill="#FBBF24" fontSize="12" fontWeight="800">R1 = {r1}Ω</text>
                <text x="60" y="40" textAnchor="middle" fill="#E2E8F0" fontSize="10">V1 = {v1Series}V</text>
              </g>
              {/* Carga 2 */}
              <g transform="translate(410, 20)">
                <rect width="120" height="52" rx="10" fill="#121C3B" stroke={seriesClosed ? '#FF00E5' : '#475569'} strokeWidth="2.5" />
                <text x="60" y="23" textAnchor="middle" fill="#FF66EE" fontSize="12" fontWeight="800">R2 = {r2}Ω</text>
                <text x="60" y="40" textAnchor="middle" fill="#E2E8F0" fontSize="10">V2 = {v2Series}V</text>
              </g>

              <text x="350" y="145" textAnchor="middle" fill={seriesClosed ? '#10B981' : '#EF4444'} fontSize="14" fontWeight="900">
                {seriesClosed
                  ? `EN SERIE: Misma corriente (${iSeriesMa} mA) · Voltaje se divide (${v1Series}V + ${v2Series}V = ${voltage}V)`
                  : 'CIRCUITO SERIE ABIERTO: Si falla 1 interruptor, se apagan TODAS las cargas (0 mA)'}
              </text>
            </>
          )}

          {topology === 'parallel' && (
            <>
              {/* Bus principal */}
              <path d="M 63 90 L 63 45 L 540 45" fill="none" stroke="#EF4444" strokeWidth="6" />
              <path d="M 63 190 L 63 235 L 540 235" fill="none" stroke="#38BDF8" strokeWidth="6" />
              {/* Rama 1 */}
              <line x1="270" y1="45" x2="270" y2="235" stroke={sw1 ? '#F59E0B' : '#475569'} strokeWidth="6" />
              {sw1 && (
                <line
                  x1="270" y1="45" x2="270" y2="235"
                  stroke="#00F0FF" strokeWidth="5" strokeDasharray="4 16"
                  style={{ animation: `spFlow ${Math.max(0.35, 3.5 / Math.sqrt(Math.max(1, iBranch1Ma)))}s linear infinite` }}
                />
              )}
              <rect x="205" y="105" width="130" height="65" rx="10" fill="#121C3B" stroke={sw1 ? '#F59E0B' : '#475569'} strokeWidth="2.5" />
              <text x="270" y="130" textAnchor="middle" fill="#FBBF24" fontSize="12" fontWeight="800">Rama 1: {r1}Ω</text>
              <text x="270" y="148" textAnchor="middle" fill="#FFFFFF" fontSize="10">{sw1 ? `${voltage}V · ${iBranch1Ma} mA` : 'APAGADA (0 mA)'}</text>

              {/* Rama 2 */}
              <line x1="510" y1="45" x2="510" y2="235" stroke={sw2 ? '#FF00E5' : '#475569'} strokeWidth="6" />
              {sw2 && (
                <line
                  x1="510" y1="45" x2="510" y2="235"
                  stroke="#00F0FF" strokeWidth="5" strokeDasharray="4 16"
                  style={{ animation: `spFlow ${Math.max(0.35, 3.5 / Math.sqrt(Math.max(1, iBranch2Ma)))}s linear infinite` }}
                />
              )}
              <rect x="445" y="105" width="130" height="65" rx="10" fill="#121C3B" stroke={sw2 ? '#FF00E5' : '#475569'} strokeWidth="2.5" />
              <text x="510" y="130" textAnchor="middle" fill="#FF66EE" fontSize="12" fontWeight="800">Rama 2: {r2}Ω</text>
              <text x="510" y="148" textAnchor="middle" fill="#FFFFFF" fontSize="10">{sw2 ? `${voltage}V · ${iBranch2Ma} mA` : 'APAGADA (0 mA)'}</text>
            </>
          )}

          {topology === 'divider' && (
            <>
              <path d="M 63 90 L 63 40 L 320 40 L 320 240 L 63 240 L 63 190" fill="none" stroke="#00D4FF" strokeWidth="6" />
              {/* R1 superior */}
              <rect x="260" y="65" width="120" height="46" rx="8" fill="#121C3B" stroke="#F59E0B" strokeWidth="2.5" />
              <text x="320" y="93" textAnchor="middle" fill="#FBBF24" fontSize="13" fontWeight="800">R1 = {r1} Ω</text>

              {/* Nodo Vout */}
              <line x1="320" y1="140" x2="495" y2="140" stroke="#10B981" strokeWidth="5" />
              <circle cx="320" cy="140" r="8" fill="#10B981" />
              <rect x="495" y="108" width="175" height="64" rx="12" fill="#064E3B" stroke="#10B981" strokeWidth="2.5" />
              <text x="582" y="132" textAnchor="middle" fill="#A7F3D0" fontSize="10" fontWeight="700">SALIDA Vout</text>
              <text x="582" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="900">{vOutDivider} V</text>

              {/* R2 inferior */}
              <rect x="260" y="168" width="120" height="46" rx="8" fill="#121C3B" stroke="#FF00E5" strokeWidth="2.5" />
              <text x="320" y="196" textAnchor="middle" fill="#FF66EE" fontSize="13" fontWeight="800">R2 = {r2} Ω</text>
            </>
          )}
        </svg>
      </Paper>

      {/* Controles */}
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12} sm={4}>
          <Typography variant="caption" fontWeight={800}>Voltaje Fuente: {voltage} V</Typography>
          <Slider value={voltage} min={3} max={12} step={0.5} onChange={(_, v) => setVoltage(v as number)} />
        </Grid>
        <Grid item xs={6} sm={4}>
          <Typography variant="caption" fontWeight={800}>Resistencia R1: {r1} Ω</Typography>
          <Slider value={r1} min={100} max={2000} step={100} onChange={(_, v) => setR1(v as number)} sx={{ color: '#F59E0B' }} />
        </Grid>
        <Grid item xs={6} sm={4}>
          <Typography variant="caption" fontWeight={800}>Resistencia R2: {r2} Ω</Typography>
          <Slider value={r2} min={100} max={2000} step={100} onChange={(_, v) => setR2(v as number)} sx={{ color: '#FF00E5' }} />
        </Grid>
        {topology !== 'divider' && (
          <Grid item xs={12} sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="contained"
              color={sw1 ? 'success' : 'error'}
              startIcon={<PowerSettingsNewRoundedIcon />}
              onClick={() => {
                setSw1((s) => !s);
                soundFx.playSwitchClick(!sw1);
              }}
            >
              Interruptor Rama 1: {sw1 ? 'ON' : 'OFF'}
            </Button>
            <Button
              size="small"
              variant="contained"
              color={sw2 ? 'success' : 'error'}
              startIcon={<PowerSettingsNewRoundedIcon />}
              onClick={() => {
                setSw2((s) => !s);
                soundFx.playSwitchClick(!sw2);
              }}
            >
              Interruptor Rama 2: {sw2 ? 'ON' : 'OFF'}
            </Button>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};
