import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Grid,
  Paper,
  Slider,
  Typography,
} from '@mui/material';
import PrecisionManufacturingRoundedIcon from '@mui/icons-material/PrecisionManufacturingRounded';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';
import { PEDAGOGY_TIER_META } from '../../lib/adaptivePedagogy';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';

interface IndustrialPidLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

interface SimMetrics {
  pvPath: string;
  finalPv: number;
  overshootPct: number;
  steadyError: number;
}

function simulateProcessPid(
  setpoint: number,
  kp: number,
  ki: number,
  kd: number,
  valveClogged: boolean,
): SimMetrics {
  const steps = 110;
  const dt = 0.2;
  let pv = 22;
  let integral = 0;
  let prevErr = setpoint - pv;
  let maxPv = pv;
  const points: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 360;
    const y = 148 - Math.max(0, Math.min(110, pv)) * 1.2;
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);

    const err = setpoint - pv;
    integral = Math.max(-45, Math.min(45, integral + err * dt));
    const deriv = (err - prevErr) / dt;
    prevErr = err;

    const rawControl = kp * err + ki * integral + kd * deriv;
    const actuatorLimit = valveClogged ? 32 : 100;
    const control = Math.max(0, Math.min(actuatorLimit, rawControl));

    // Dinámica térmica de primer orden (horno / reactor industrial)
    const heatLoss = (pv - 20) * 0.14;
    pv = Math.max(15, Math.min(115, pv + (control * 0.18 - heatLoss) * dt));
    if (pv > maxPv) maxPv = pv;
  }

  const overshootPct = Math.max(0, Math.round(((maxPv - setpoint) / Math.max(1, setpoint)) * 100));
  const steadyError = Number(Math.abs(setpoint - pv).toFixed(1));

  return {
    pvPath: points.join(' '),
    finalPv: Number(pv.toFixed(1)),
    overshootPct,
    steadyError,
  };
}

export const IndustrialPidLab: React.FC<IndustrialPidLabProps> = ({
  pedagogyTier = 'MAKER',
  onMissionComplete,
}) => {
  const meta = PEDAGOGY_TIER_META[pedagogyTier];
  const [setpoint, setSetpoint] = useState(65);
  const [kp, setKp] = useState(pedagogyTier === 'EXPLORER' ? 2.4 : 0.8);
  const [ki, setKi] = useState(pedagogyTier === 'EXPLORER' ? 0.55 : 0.05);
  const [kd, setKd] = useState(pedagogyTier === 'EXPLORER' ? 0.25 : 0.0);
  const [faultInjected, setFaultInjected] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [missionClaimed, setMissionClaimed] = useState(false);

  const metrics = useMemo(
    () => simulateProcessPid(setpoint, kp, ki, kd, faultInjected),
    [setpoint, kp, ki, kd, faultInjected],
  );

  const spY = 148 - Math.max(0, Math.min(110, setpoint)) * 1.2;
  const isSettled = !faultInjected && metrics.steadyError <= 2.5 && metrics.overshootPct <= 14;

  return (
    <CreativeLabWorkbench
      title="Controlador de Procesos PID Industrial (Estilo Lab-Volt)"
      subtitle={
        pedagogyTier === 'EXPLORER'
          ? 'Controla la temperatura del horno automático y observa cómo el gráfico alcanza tu meta.'
          : 'Lazo cerrado con sensor PT100/Termopar, válvula proporcional y sintonía Kp / Ki / Kd.'
      }
      pedagogyTier={pedagogyTier}
      missionText={
        pedagogyTier === 'EXPLORER'
          ? 'Misión: Elige una temperatura objetivo entre 50 °C y 85 °C y observa cómo la curva se estabiliza sobre la línea punteada.'
          : 'Misión: Sintoniza Kp, Ki y Kd para que el error estacionario sea ≤ 2.5 °C y el sobreimpulso ≤ 14% sin falla en la válvula.'
      }
      missionReady={isSettled && setpoint >= 50 && setpoint <= 90}
      missionClaimed={missionClaimed}
      onClaimMission={() => {
        setMissionClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={faultInjected}
      onToggleFault={setFaultInjected}
      faultHint="Válvula de vapor obstruida al 32% de su apertura máxima: el lazo no logra alcanzar el Setpoint aunque aumentes Kp. Desactiva la falla tras diagnosticarla."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        <Grid item xs={12} md={7.5}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              backgroundColor: '#021215',
              borderColor: isSettled ? 'rgba(0,255,135,0.5)' : 'rgba(0,245,212,0.3)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PrecisionManufacturingRoundedIcon color="primary" />
                <Typography variant="subtitle2" fontWeight={900}>
                  Respuesta Temporal · SP {setpoint}°C vs PV {metrics.finalPv}°C
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 0.75 }}>
                <Chip
                  size="small"
                  color={metrics.steadyError <= 2.5 ? 'success' : 'warning'}
                  label={`Error: ${metrics.steadyError}°C`}
                  sx={{ fontWeight: 800 }}
                />
                {meta.showAdvancedControls && (
                  <Chip
                    size="small"
                    color={metrics.overshootPct <= 14 ? 'info' : 'error'}
                    label={`Overshoot: ${metrics.overshootPct}%`}
                    sx={{ fontWeight: 800 }}
                  />
                )}
              </Box>
            </Box>

            <svg viewBox="0 0 360 160" width="100%" style={{ display: 'block' }}>
              {[40, 80, 120].map((gy) => (
                <line key={gy} x1="0" y1={gy} x2="360" y2={gy} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              ))}
              {/* Línea de Setpoint */}
              <line
                x1="0"
                y1={spY}
                x2="360"
                y2={spY}
                stroke="#FF00E5"
                strokeWidth="1.8"
                strokeDasharray="6 4"
              />
              <text x="6" y={Math.max(12, spY - 5)} fill="#FF00E5" fontSize="9" fontWeight="800">
                SP = {setpoint}°C
              </text>

              {/* Curva de Variable de Proceso (PV) */}
              <path
                d={metrics.pvPath}
                fill="none"
                stroke={isSettled ? '#00FF87' : '#00F5D4'}
                strokeWidth="2.6"
              />

              {viewMode === 'schematic' && (
                <text x="8" y="154" fill="#94A3B8" fontSize="8.5">
                  [SP] → (Σ) → [PID: Kp={kp.toFixed(1)} Ki={ki.toFixed(2)} Kd={kd.toFixed(2)}] → [Válvula {faultInjected ? '32% MAX' : '100%'}] → [Planta] → [PT100]
                </text>
              )}
            </svg>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4.5}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box>
              <Typography variant="caption" fontWeight={800}>
                Setpoint (Temperatura Objetivo): {setpoint} °C
              </Typography>
              <Slider value={setpoint} min={35} max={95} onChange={(_, v) => setSetpoint(v as number)} />
            </Box>

            {meta.showAdvancedControls && (
              <>
                <Box>
                  <Typography variant="caption" fontWeight={800}>
                    Ganancia Proporcional (Kp): {kp.toFixed(2)}
                  </Typography>
                  <Slider
                    size="small"
                    value={kp}
                    min={0.2}
                    max={6}
                    step={0.1}
                    onChange={(_, v) => setKp(v as number)}
                  />
                </Box>
                <Box>
                  <Typography variant="caption" fontWeight={800}>
                    Acción Integral (Ki): {ki.toFixed(2)}
                  </Typography>
                  <Slider
                    size="small"
                    value={ki}
                    min={0}
                    max={2}
                    step={0.05}
                    color="secondary"
                    onChange={(_, v) => setKi(v as number)}
                  />
                </Box>
                <Box>
                  <Typography variant="caption" fontWeight={800}>
                    Acción Derivativa (Kd): {kd.toFixed(2)}
                  </Typography>
                  <Slider
                    size="small"
                    value={kd}
                    min={0}
                    max={1.5}
                    step={0.05}
                    color="success"
                    onChange={(_, v) => setKd(v as number)}
                  />
                </Box>
              </>
            )}
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
