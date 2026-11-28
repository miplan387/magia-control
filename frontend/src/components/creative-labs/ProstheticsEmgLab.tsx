import React, { useState } from 'react';
import { Box, Chip, Grid, Slider, Typography } from '@mui/material';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';

interface ProstheticsEmgLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

export const ProstheticsEmgLab: React.FC<ProstheticsEmgLabProps> = ({
  pedagogyTier = 'MAKER',
  onMissionComplete,
}) => {
  const [emgSignal, setEmgSignal] = useState(25);
  const [threshold, setThreshold] = useState(55);
  const [fault, setFault] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [claimed, setClaimed] = useState(false);

  const effectiveEmg = fault ? 0 : emgSignal;
  const gripActive = effectiveEmg >= threshold;
  const fingerCurl = gripActive ? Math.min(100, Math.round(((effectiveEmg - threshold) / (100 - threshold + 1)) * 100 + 35)) : 8;

  return (
    <CreativeLabWorkbench
      title="Laboratorio de Prótesis Mioeléctrica (Señal Muscular EMG)"
      subtitle="Traduce impulsos eléctricos del antebrazo (mV) en agarre controlado de una mano biónica."
      pedagogyTier={pedagogyTier}
      missionText="Misión: Contrae el músculo virtual por encima del umbral para cerrar los dedos de la mano biónica."
      missionReady={gripActive && !fault}
      missionClaimed={claimed}
      onClaimMission={() => {
        setClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={fault}
      onToggleFault={setFault}
      faultHint="Pista MagIA: Electrodo de referencia EMG desprendido (lectura fija en 0 mV)."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        <Grid item xs={12} md={6}>
          <Typography variant="caption" fontWeight={800}>
            Contracción Muscular EMG: {effectiveEmg}% ({((effectiveEmg / 100) * 3.3).toFixed(2)} V)
          </Typography>
          <Slider value={emgSignal} min={0} max={100} onChange={(_, v) => setEmgSignal(v as number)} />

          {pedagogyTier !== 'EXPLORER' && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" fontWeight={800}>
                Umbral de Disparo de Agarre: {threshold}%
              </Typography>
              <Slider value={threshold} min={30} max={80} color="secondary" onChange={(_, v) => setThreshold(v as number)} />
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
            <Chip
              label={gripActive ? '✊ AGARRE ACTIVO (Servo 145°)' : '🖐️ MANO ABIERTA (Servo 15°)'}
              color={gripActive ? 'success' : 'primary'}
              sx={{ fontWeight: 800 }}
            />
            {pedagogyTier === 'ENGINEER' && (
              <Chip size="small" variant="outlined" label={`Envolvente RMS: ${(effectiveEmg * 0.042).toFixed(2)} mV`} />
            )}
          </Box>
        </Grid>

        <Grid item xs={12} md={6}>
          <Box sx={{ p: 2, borderRadius: 3, backgroundColor: '#021215', border: '1px solid rgba(0,245,212,0.3)' }}>
            <svg width="100%" viewBox="0 0 320 155">
              {/* Palma biónica */}
              <rect x="115" y="78" width="90" height="62" rx="14" fill="#063F3B" stroke="#00F5D4" strokeWidth="2.5" />
              <text x="160" y="114" textAnchor="middle" fill="#00F5D4" fontSize="11" fontWeight="800">
                {viewMode === 'schematic' ? 'SG90 ×5' : 'EMG HAND'}
              </text>
              {/* 4 dedos articulados que se encogen al cerrar */}
              {[124, 146, 168, 190].map((x, idx) => {
                const len = Math.max(20, 56 - Math.round((fingerCurl / 100) * 34));
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={78 - len}
                    width="14"
                    height={len}
                    rx="6"
                    fill={gripActive ? '#FF00E5' : '#00F5D4'}
                    opacity="0.88"
                  />
                );
              })}
              {/* Pulgar */}
              <rect
                x={gripActive ? 92 : 76}
                y="92"
                width="34"
                height="14"
                rx="6"
                fill={gripActive ? '#00FF87' : '#38BDF8'}
              />
            </svg>
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
