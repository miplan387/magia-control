import React, { useState } from 'react';
import { Box, Chip, Grid, Slider, Typography } from '@mui/material';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';

interface DronePidLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

export const DronePidLab: React.FC<DronePidLabProps> = ({
  pedagogyTier = 'MAKER',
  onMissionComplete,
}) => {
  const [kp, setKp] = useState(1.2);
  const [ki, setKi] = useState(0.2);
  const [kd, setKd] = useState(0.4);
  const [wind, setWind] = useState(18);
  const [fault, setFault] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [claimed, setClaimed] = useState(false);

  // Ángulo residual calculado según Kp/Kd y ráfaga de viento
  const damping = Math.max(0.2, kp * 0.7 + kd * 1.4 + ki * 0.3);
  const rawTilt = fault ? 28 : Math.round((wind / damping) - 4);
  const tiltDeg = Math.max(-32, Math.min(32, rawTilt));
  const isStable = !fault && Math.abs(tiltDeg) <= 4;

  return (
    <CreativeLabWorkbench
      title="Laboratorio de Estabilización PID para Dron Cuadricóptero"
      subtitle="Ajusta el controlador de vuelo para mantener el dron nivelado frente a ráfagas de viento."
      pedagogyTier={pedagogyTier}
      missionText="Misión: Ajusta el estabilizador para que la inclinación del dron quede entre -4° y +4° (vuelo estable)."
      missionReady={isStable}
      missionClaimed={claimed}
      onClaimMission={() => {
        setClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={fault}
      onToggleFault={setFault}
      faultHint="Pista MagIA: El motor derecho perdió 40% de empuje (ESC descalibrado)."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        <Grid item xs={12} md={6}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box>
              <Typography variant="caption" fontWeight={800}>
                {pedagogyTier === 'EXPLORER'
                  ? `Fuerza del Estabilizador Automático: ${kp.toFixed(1)}`
                  : `Ganancia Proporcional Kp: ${kp.toFixed(1)}`}
              </Typography>
              <Slider value={kp} min={0.2} max={4.0} step={0.1} onChange={(_, v) => setKp(v as number)} />
            </Box>

            {pedagogyTier !== 'EXPLORER' && (
              <Box>
                <Typography variant="caption" fontWeight={800}>
                  Ganancia Derivativa Kd (Amortiguamiento): {kd.toFixed(2)}
                </Typography>
                <Slider value={kd} min={0} max={2.5} step={0.1} color="secondary" onChange={(_, v) => setKd(v as number)} />
              </Box>
            )}

            {pedagogyTier === 'ENGINEER' && (
              <>
                <Box>
                  <Typography variant="caption" fontWeight={800}>
                    Ganancia Integral Ki: {ki.toFixed(2)}
                  </Typography>
                  <Slider value={ki} min={0} max={1.5} step={0.05} onChange={(_, v) => setKi(v as number)} />
                </Box>
                <Box>
                  <Typography variant="caption" fontWeight={800}>
                    Perturbación de Viento Lateral: {wind} km/h
                  </Typography>
                  <Slider value={wind} min={5} max={35} color="warning" onChange={(_, v) => setWind(v as number)} />
                </Box>
              </>
            )}
          </Box>
        </Grid>

        <Grid item xs={12} md={6}>
          <Box sx={{ p: 2, borderRadius: 3, backgroundColor: '#021215', border: '1px solid rgba(0,245,212,0.3)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Chip
                size="small"
                label={`Inclinación: ${tiltDeg > 0 ? `+${tiltDeg}°` : `${tiltDeg}°`}`}
                color={isStable ? 'success' : 'warning'}
                sx={{ fontWeight: 900 }}
              />
              <Chip
                size="small"
                variant="outlined"
                label={isStable ? 'ESTABLE' : 'OSCILANDO'}
                color={isStable ? 'success' : 'error'}
              />
            </Box>
            <svg width="100%" viewBox="0 0 340 130">
              <line x1="20" y1="70" x2="320" y2="70" stroke="rgba(0,245,212,0.22)" strokeDasharray="5" />
              <g transform={`translate(170, 70) rotate(${tiltDeg})`}>
                <line x1="-88" y1="0" x2="88" y2="0" stroke="#00F5D4" strokeWidth="6" strokeLinecap="round" />
                <rect x="-26" y="-12" width="52" height="24" rx="6" fill="#063F3B" stroke="#FF00E5" strokeWidth="2" />
                <text x="0" y="4" textAnchor="middle" fill="#F0FDFB" fontSize="9" fontWeight="800">
                  {viewMode === 'schematic' ? 'IMU' : 'DRON'}
                </text>
                <line x1="-108" y1="-12" x2="-68" y2="-12" stroke="#00FF87" strokeWidth="4" />
                <line x1="68" y1="-12" x2="108" y2="-12" stroke={fault ? '#EF4444' : '#00FF87'} strokeWidth="4" />
              </g>
            </svg>
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
