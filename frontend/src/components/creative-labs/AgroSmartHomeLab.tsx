import React, { useState } from 'react';
import { Box, Button, Chip, Grid, Slider, Typography } from '@mui/material';
import WaterDropRoundedIcon from '@mui/icons-material/WaterDropRounded';
import ThermostatRoundedIcon from '@mui/icons-material/ThermostatRounded';
import NfcRoundedIcon from '@mui/icons-material/NfcRounded';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';
import { soundFx } from '../../lib/soundFx';

interface AgroSmartHomeLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

export const AgroSmartHomeLab: React.FC<AgroSmartHomeLabProps> = ({
  pedagogyTier = 'MAKER',
  onMissionComplete,
}) => {
  const [soilMoisture, setSoilMoisture] = useState(65);
  const [temperature, setTemperature] = useState(25);
  const [threshold, setThreshold] = useState(40);
  const [doorUnlocked, setDoorUnlocked] = useState(false);
  const [fault, setFault] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [claimed, setClaimed] = useState(false);

  const pumpActive = !fault && soilMoisture < threshold;
  const fanActive = !fault && temperature > 30;
  const missionReady = pumpActive && (pedagogyTier === 'EXPLORER' || doorUnlocked);

  return (
    <CreativeLabWorkbench
      title="Laboratorio Agropecuaria Tech & Hogar Inteligente IoT"
      subtitle="Automatiza el riego por humedad del suelo, ventilación de invernadero y acceso RFID."
      pedagogyTier={pedagogyTier}
      missionText={
        pedagogyTier === 'EXPLORER'
          ? 'Misión: Baja la humedad del suelo para que se encienda sola la bomba de riego.'
          : 'Misión: Activa el riego automático bajando la humedad bajo el umbral y desbloquea la puerta con la tarjeta RFID.'
      }
      missionReady={missionReady}
      missionClaimed={claimed}
      onClaimMission={() => {
        setClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={fault}
      onToggleFault={setFault}
      faultHint="Pista MagIA: El relé de la bomba no recibe 5V en la bobina (contacto abierto). Revisa alimentación externa."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        <Grid item xs={12} md={6}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>
              <Typography variant="caption" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <WaterDropRoundedIcon color="primary" fontSize="small" /> Humedad del Suelo: {soilMoisture}%
              </Typography>
              <Slider value={soilMoisture} min={5} max={95} onChange={(_, v) => setSoilMoisture(v as number)} />
            </Box>

            <Box>
              <Typography variant="caption" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ThermostatRoundedIcon color="warning" fontSize="small" /> Temperatura Invernadero: {temperature} °C
              </Typography>
              <Slider value={temperature} min={12} max={45} color="secondary" onChange={(_, v) => setTemperature(v as number)} />
            </Box>

            {pedagogyTier !== 'EXPLORER' && (
              <Box>
                <Typography variant="caption" fontWeight={800}>
                  Umbral de Activación Bomba (Histéresis): {threshold}%
                </Typography>
                <Slider value={threshold} min={20} max={70} onChange={(_, v) => setThreshold(v as number)} />
              </Box>
            )}

            <Button
              variant={doorUnlocked ? 'contained' : 'outlined'}
              color={doorUnlocked ? 'success' : 'secondary'}
              startIcon={<NfcRoundedIcon />}
              onClick={() => {
                const next = !doorUnlocked;
                setDoorUnlocked(next);
                soundFx.playSwitchClick(next);
              }}
            >
              {doorUnlocked ? 'Tarjeta RFID Válida · Puerta Abierta' : 'Acercar Tarjeta RFID (Domótica)'}
            </Button>
          </Box>
        </Grid>

        <Grid item xs={12} md={6}>
          <Box
            sx={{
              p: 2,
              borderRadius: 3,
              backgroundColor: '#021215',
              border: '1px solid rgba(0,245,212,0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
            }}
          >
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Chip
                label={pumpActive ? '💧 BOMBA DE RIEGO: ON' : '💧 BOMBA: OFF'}
                color={pumpActive ? 'primary' : 'default'}
                sx={{ fontWeight: 800 }}
              />
              <Chip
                label={fanActive ? '🌀 VENTILADOR: ON' : '🌀 VENTILADOR: OFF'}
                color={fanActive ? 'secondary' : 'default'}
                sx={{ fontWeight: 800 }}
              />
              <Chip
                label={doorUnlocked ? '🔓 RFID: ACCESO OK' : '🔒 RFID: CERRADO'}
                color={doorUnlocked ? 'success' : 'default'}
                sx={{ fontWeight: 800 }}
              />
            </Box>

            <svg width="100%" viewBox="0 0 360 130">
              {/* Invernadero estilizado */}
              <polygon points="30,60 110,16 190,60" fill="none" stroke="#00F5D4" strokeWidth="2.5" />
              <rect x="30" y="60" width="160" height="58" fill="rgba(0,245,212,0.08)" stroke="#00F5D4" strokeWidth="2" />
              {/* Suelo + gotas */}
              <rect x="32" y="96" width="156" height="20" fill={soilMoisture < threshold ? '#78350F' : '#14532D'} />
              {pumpActive && (
                <g fill="#00F5D4">
                  <circle cx="70" cy="76" r="4" />
                  <circle cx="110" cy="82" r="4" />
                  <circle cx="150" cy="76" r="4" />
                </g>
              )}
              {/* Nodo ESP32 MQTT */}
              <rect x="225" y="28" width="115" height="78" rx="10" fill="#052A29" stroke="#FF00E5" strokeWidth="2" />
              <text x="282" y="54" textAnchor="middle" fill="#00F5D4" fontSize="11" fontWeight="800">
                ESP32 IoT
              </text>
              <text x="282" y="74" textAnchor="middle" fill="#F0FDFB" fontSize="9.5">
                {viewMode === 'schematic' ? 'ADC34 · RELAY D5' : `H:${soilMoisture}% T:${temperature}°C`}
              </text>
              <text x="282" y="92" textAnchor="middle" fill="#00FF87" fontSize="9">
                {fault ? 'ERR: RELAY' : 'MQTT: ONLINE'}
              </text>
            </svg>

            {pedagogyTier !== 'EXPLORER' && (
              <Typography variant="caption" sx={{ fontFamily: 'monospace', color: '#99D5CE' }}>
                {`MQTT payload -> {"soil":${soilMoisture},"temp":${temperature},"pump":${pumpActive},"rfid":${doorUnlocked}}`}
              </Typography>
            )}
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
