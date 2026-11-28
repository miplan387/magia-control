import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Slider,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import { soundFx } from '../../lib/soundFx';

type GateType = 'AND' | 'OR' | 'XOR' | 'NOT';

interface DigitalPwmLabProps {
  onMissionComplete?: () => void;
}

export const DigitalPwmLab: React.FC<DigitalPwmLabProps> = ({ onMissionComplete }) => {
  const [duty, setDuty] = useState(50);
  const [freqHz, setFreqHz] = useState(500);
  const [gate, setGate] = useState<GateType>('AND');
  const [inA, setInA] = useState(true);
  const [inB, setInB] = useState(false);
  const [missionClaimed, setMissionClaimed] = useState(false);

  const avgVoltage = Number(((duty / 100) * 3.3).toFixed(2));
  const servoAngle = Math.round((duty / 100) * 180);

  const gateOutput =
    gate === 'AND'
      ? inA && inB
      : gate === 'OR'
        ? inA || inB
        : gate === 'XOR'
          ? inA !== inB
          : !inA;

  const missionHit = duty >= 72 && duty <= 78 && gateOutput;

  // Traza 1: Onda PWM cuadrada proporcional a frecuencia y duty cycle
  const buildPwmPath = () => {
    const cycles = Math.max(2, Math.min(8, Math.round(freqHz / 220)));
    const w = 440 / cycles;
    const highW = Math.max(3, (duty / 100) * w);
    let d = `M 10 105`;
    for (let i = 0; i < cycles; i++) {
      const x = 10 + i * w;
      d += ` L ${x} 25 L ${x + highW} 25 L ${x + highW} 105 L ${x + w} 105`;
    }
    return d;
  };

  // Traza 2: Nivel analógico promedio (Y entre 105=0V y 25=3.3V)
  const avgY = 105 - (duty / 100) * 80;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Alert
        severity={missionClaimed || missionHit ? 'success' : 'info'}
        icon={<EmojiEventsRoundedIcon />}
        action={
          missionHit && !missionClaimed ? (
            <Button
              size="small"
              variant="contained"
              color="success"
              onClick={() => {
                setMissionClaimed(true);
                soundFx.playFanfare();
                onMissionComplete?.();
              }}
            >
              Reclamar +20 XP
            </Button>
          ) : undefined
        }
        sx={{ borderRadius: 3 }}
      >
        {missionClaimed
          ? '¡Dominaste el Osciloscopio PWM y las Compuertas Lógicas! Ya entiendes el lenguaje digital de los microcontroladores.'
          : 'Misión: Ajusta el Duty Cycle cerca del 75% (≈2.48V promedio en el osciloscopio) y haz que la salida de tu Compuerta Lógica sea 1 (HIGH).'}
      </Alert>

      <Grid container spacing={2.5}>
        {/* Osciloscopio Doble Traza + LED/Servo */}
        <Grid item xs={12} lg={7}>
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 4,
              backgroundColor: '#070D20',
              border: '2px solid rgba(0, 212, 255, 0.35)',
              color: '#FFFFFF',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" fontWeight={800} color="#00D4FF">
                Osciloscopio Digital de Doble Traza (CH1 PWM · CH2 Voltaje Promedio)
              </Typography>
              <Chip
                label={`CH2 Promedio: ${avgVoltage} V · ${freqHz} Hz`}
                size="small"
                color="secondary"
                sx={{ fontWeight: 800 }}
              />
            </Box>

            <svg width="100%" viewBox="0 0 640 150" style={{ display: 'block' }}>
              <rect x="0" y="0" width="460" height="135" rx="10" fill="#040814" stroke="#1E293B" />
              {/* Retícula */}
              <g stroke="rgba(0,212,255,0.14)" strokeDasharray="3 3">
                <line x1="0" y1="25" x2="460" y2="25" />
                <line x1="0" y1="65" x2="460" y2="65" />
                <line x1="0" y1="105" x2="460" y2="105" />
              </g>
              {/* CH1: Señal PWM */}
              <path d={buildPwmPath()} fill="none" stroke="#00D4FF" strokeWidth="2.8" />
              {/* CH2: Voltaje promedio */}
              <line x1="10" y1={avgY} x2="450" y2={avgY} stroke="#FF00E5" strokeWidth="2.5" strokeDasharray="7 4" />
              <text x="16" y="18" fill="#00D4FF" fontSize="9" fontWeight="700">CH1: PWM 3.3V ({duty}%)</text>
              <text x="320" y="18" fill="#FF66EE" fontSize="9" fontWeight="700">CH2: V_avg = {avgVoltage}V</text>

              {/* LED + Servo reaccionando en vivo */}
              <g transform="translate(480, 8)">
                <rect width="150" height="126" rx="10" fill="#0F172A" stroke="#334155" />
                <circle
                  cx="42"
                  cy="54"
                  r="18"
                  fill="#00D4FF"
                  fillOpacity={0.12 + (duty / 100) * 0.88}
                  stroke="#00D4FF"
                  strokeWidth="2"
                />
                <text x="42" y="96" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontWeight="700">
                  LED {duty}%
                </text>

                {/* Servo */}
                <circle cx="110" cy="54" r="24" fill="#1E293B" stroke="#FF00E5" strokeWidth="2" />
                <line
                  x1="110"
                  y1="54"
                  x2={110 + 20 * Math.cos(((servoAngle - 180) * Math.PI) / 180)}
                  y2={54 + 20 * Math.sin(((servoAngle - 180) * Math.PI) / 180)}
                  stroke="#00D4FF"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <text x="110" y="96" textAnchor="middle" fill="#FF66EE" fontSize="9.5" fontWeight="700">
                  Servo {servoAngle}°
                </text>
              </g>
            </svg>

            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" fontWeight={800} color="#00D4FF">
                  Ciclo de Trabajo (Duty Cycle): {duty}%
                </Typography>
                <Slider value={duty} min={0} max={100} onChange={(_, v) => setDuty(v as number)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" fontWeight={800} color="#FF66EE">
                  Frecuencia PWM: {freqHz} Hz
                </Typography>
                <Slider
                  value={freqHz}
                  min={200}
                  max={1800}
                  step={100}
                  onChange={(_, v) => setFreqHz(v as number)}
                  color="secondary"
                />
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Compuertas Lógicas Interactivas */}
        <Grid item xs={12} lg={5}>
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 4,
              border: '1px solid',
              borderColor: 'divider',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <Typography variant="subtitle1" fontWeight={800}>
              Compuertas Lógicas Digitales (0 / 1)
            </Typography>

            <ToggleButtonGroup
              fullWidth
              exclusive
              size="small"
              value={gate}
              onChange={(_, v) => {
                if (v) {
                  setGate(v);
                  soundFx.playSwitchClick(true);
                }
              }}
              color="secondary"
            >
              <ToggleButton value="AND" sx={{ fontWeight: 800 }}>AND</ToggleButton>
              <ToggleButton value="OR" sx={{ fontWeight: 800 }}>OR</ToggleButton>
              <ToggleButton value="XOR" sx={{ fontWeight: 800 }}>XOR</ToggleButton>
              <ToggleButton value="NOT" sx={{ fontWeight: 800 }}>NOT</ToggleButton>
            </ToggleButtonGroup>

            <Box sx={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', py: 1 }}>
              <Box textAlign="center">
                <Typography variant="caption" fontWeight={800} display="block">Entrada A</Typography>
                <Switch
                  checked={inA}
                  onChange={() => {
                    setInA((a) => !a);
                    soundFx.playSwitchClick(!inA);
                  }}
                />
                <Chip label={inA ? '1 (HIGH)' : '0 (LOW)'} size="small" color={inA ? 'primary' : 'default'} />
              </Box>

              {gate !== 'NOT' && (
                <Box textAlign="center">
                  <Typography variant="caption" fontWeight={800} display="block">Entrada B</Typography>
                  <Switch
                    checked={inB}
                    onChange={() => {
                      setInB((b) => !b);
                      soundFx.playSwitchClick(!inB);
                    }}
                  />
                  <Chip label={inB ? '1 (HIGH)' : '0 (LOW)'} size="small" color={inB ? 'primary' : 'default'} />
                </Box>
              )}
            </Box>

            <Paper
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 3,
                textAlign: 'center',
                borderColor: gateOutput ? '#10B981' : 'divider',
                backgroundColor: gateOutput ? 'rgba(16,185,129,0.12)' : 'transparent',
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                SALIDA {gate}
              </Typography>
              <Typography variant="h4" fontWeight={900} color={gateOutput ? 'success.main' : 'text.secondary'}>
                {gateOutput ? '1 · HIGH (3.3V)' : '0 · LOW (0V)'}
              </Typography>
            </Paper>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};
