import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import PowerSettingsNewRoundedIcon from '@mui/icons-material/PowerSettingsNewRounded';
import { soundFx } from '../../lib/soundFx';

interface TransistorRelayLabProps {
  onMissionComplete?: () => void;
}

export const TransistorRelayLab: React.FC<TransistorRelayLabProps> = ({ onMissionComplete }) => {
  const [diodeMode, setDiodeMode] = useState<'forward' | 'reverse'>('forward');
  const [gpioHigh, setGpioHigh] = useState(false);
  const [testedReverse, setTestedReverse] = useState(false);
  const [testedRelay, setTestedRelay] = useState(false);
  const [missionClaimed, setMissionClaimed] = useState(false);

  // Corrientes reales de etapa de potencia
  const baseCurrentMa = gpioHigh ? 2.6 : 0; // (3.3V - 0.7V) / 1kΩ = 2.6 mA
  const collectorCurrentMa = gpioHigh ? 68 : 0; // Bobina relé 12V (~176Ω)
  const motorRunning = gpioHigh;

  const toggleGpio = () => {
    const next = !gpioHigh;
    setGpioHigh(next);
    soundFx.playSwitchClick(next);
    if (next) setTestedRelay(true);
  };

  const missionReady = testedReverse && testedRelay;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <style>{`
        @keyframes spinMotor { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      <Alert
        severity={missionClaimed ? 'success' : 'info'}
        icon={<EmojiEventsRoundedIcon />}
        action={
          missionReady && !missionClaimed ? (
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
          ? '¡Dominado! Controlaste un motor de 12V usando solo 2.6 mA desde un pin de 3.3V de tu ESP32.'
          : `Misión: (1) Comprueba que el diodo bloquea en Polarización Inversa ${testedReverse ? '✅' : '⬜'} · (2) Activa el pin GPIO del ESP32 para conmutar el Transistor NPN + Relé 12V ${testedRelay ? '✅' : '⬜'}.`}
      </Alert>

      <Grid container spacing={2.5}>
        {/* Etapa Transistor NPN + Relé Electromecánico + Motor 12V */}
        <Grid item xs={12} lg={8}>
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 4,
              background: 'radial-gradient(circle at 50% 45%, #16244D 0%, #0A1128 75%)',
              border: '2px solid rgba(255, 0, 229, 0.35)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" fontWeight={800} color="#00D4FF">
                Control de Potencia: ESP32 (3.3V) → Transistor NPN → Relé 12V → Motor
              </Typography>
              <Button
                size="small"
                variant="contained"
                color={gpioHigh ? 'success' : 'secondary'}
                startIcon={<PowerSettingsNewRoundedIcon />}
                onClick={toggleGpio}
              >
                Pin GPIO D2: {gpioHigh ? 'HIGH (3.3V)' : 'LOW (0V)'}
              </Button>
            </Box>

            <svg width="100%" viewBox="0 0 680 250" style={{ display: 'block' }}>
              {/* Bloque ESP32 */}
              <rect x="20" y="72" width="110" height="96" rx="10" fill="#121C3B" stroke="#00D4FF" strokeWidth="2.5" />
              <text x="75" y="108" textAnchor="middle" fill="#00D4FF" fontSize="13" fontWeight="900">ESP32</text>
              <text x="75" y="128" textAnchor="middle" fill="#FFFFFF" fontSize="10">GPIO D2</text>
              <text x="75" y="146" textAnchor="middle" fill={gpioHigh ? '#10B981' : '#94A3B8'} fontSize="10" fontWeight="800">
                {gpioHigh ? `3.3V · ${baseCurrentMa.toFixed(1)}mA` : '0V · 0mA'}
              </text>

              {/* Resistencia de base 1k */}
              <line x1="130" y1="120" x2="170" y2="120" stroke={gpioHigh ? '#10B981' : '#475569'} strokeWidth="4" />
              <rect x="170" y="108" width="54" height="24" rx="5" fill="#1E293B" stroke="#F59E0B" strokeWidth="2" />
              <text x="197" y="124" textAnchor="middle" fill="#FBBF24" fontSize="9.5" fontWeight="800">1 kΩ</text>
              <line x1="224" y1="120" x2="262" y2="120" stroke={gpioHigh ? '#10B981' : '#475569'} strokeWidth="4" />

              {/* Transistor NPN */}
              <circle cx="286" cy="120" r="28" fill="#0F172A" stroke={gpioHigh ? '#00D4FF' : '#64748B'} strokeWidth="2.5" />
              <line x1="276" y1="104" x2="276" y2="136" stroke="#FFFFFF" strokeWidth="4" />
              <line x1="276" y1="112" x2="298" y2="96" stroke="#FFFFFF" strokeWidth="3" />
              <line x1="276" y1="128" x2="298" y2="144" stroke="#FFFFFF" strokeWidth="3" />
              <text x="286" y="166" textAnchor="middle" fill="#CBD5E1" fontSize="9.5" fontWeight="800">NPN 2N2222</text>
              <text x="286" y="180" textAnchor="middle" fill={gpioHigh ? '#00D4FF' : '#64748B'} fontSize="8.8">
                Ic = {collectorCurrentMa} mA
              </text>

              {/* Conexión Colector -> Bobina del Relé */}
              <path d="M 298 96 L 298 62 L 385 62" fill="none" stroke={gpioHigh ? '#FF00E5' : '#475569'} strokeWidth="4" />
              <line x1="298" y1="144" x2="298" y2="215" stroke="#38BDF8" strokeWidth="4" />
              <text x="298" y="232" textAnchor="middle" fill="#38BDF8" fontSize="10" fontWeight="800">GND</text>

              {/* Relé Electromecánico 12V */}
              <rect x="385" y="34" width="130" height="168" rx="12" fill="#121C3B" stroke={gpioHigh ? '#FF00E5' : '#64748B'} strokeWidth="2.5" />
              <text x="450" y="54" textAnchor="middle" fill="#FF66EE" fontSize="11" fontWeight="900">RELÉ 12V</text>

              {/* Bobina */}
              <rect x="400" y="68" width="44" height="58" rx="6" fill={gpioHigh ? 'rgba(255,0,229,0.28)' : '#1E293B'} stroke="#FF00E5" strokeWidth="2" />
              <text x="422" y="100" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">BOBINA</text>
              <text x="422" y="140" textAnchor="middle" fill="#94A3B8" fontSize="8">1N4007</text>

              {/* Contacto Móvil COM -> NC / NO */}
              <circle cx="485" cy="145" r="5" fill="#CBD5E1" />
              <circle cx="468" cy="84" r="5" fill="#94A3B8" />
              <circle cx="502" cy="84" r="5" fill="#10B981" />
              <line
                x1="485"
                y1="145"
                x2={gpioHigh ? 502 : 468}
                y2="84"
                stroke={gpioHigh ? '#10B981' : '#F59E0B'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <text x="466" y="73" textAnchor="middle" fill="#94A3B8" fontSize="8">NC</text>
              <text x="502" y="73" textAnchor="middle" fill="#10B981" fontSize="8" fontWeight="800">NO</text>

              {/* Cableado hacia Motor 12V */}
              <line x1="515" y1="115" x2="565" y2="115" stroke={motorRunning ? '#10B981' : '#475569'} strokeWidth="5" />

              {/* Motor 12V con rotor animado */}
              <g transform="translate(612, 115)">
                <circle cx="0" cy="0" r="42" fill="#0F172A" stroke={motorRunning ? '#10B981' : '#64748B'} strokeWidth="3" />
                <g style={{ animation: motorRunning ? 'spinMotor 0.7s linear infinite' : 'none' }}>
                  <line x1="-26" y1="0" x2="26" y2="0" stroke={motorRunning ? '#00D4FF' : '#475569'} strokeWidth="6" strokeLinecap="round" />
                  <line x1="0" y1="-26" x2="0" y2="26" stroke={motorRunning ? '#FF00E5' : '#475569'} strokeWidth="6" strokeLinecap="round" />
                </g>
                <circle cx="0" cy="0" r="9" fill="#FFFFFF" />
                <text x="0" y="62" textAnchor="middle" fill={motorRunning ? '#10B981' : '#94A3B8'} fontSize="11" fontWeight="900">
                  {motorRunning ? 'MOTOR 12V: ON' : 'MOTOR: OFF'}
                </text>
              </g>
            </svg>
          </Paper>
        </Grid>

        {/* Probador de Diodo (Directa vs Inversa) */}
        <Grid item xs={12} lg={4}>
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
              Válvula de 1 Sentido: El Diodo
            </Typography>
            <ToggleButtonGroup
              fullWidth
              exclusive
              size="small"
              value={diodeMode}
              onChange={(_, v) => {
                if (v) {
                  setDiodeMode(v);
                  soundFx.playSwitchClick(v === 'forward');
                  if (v === 'reverse') setTestedReverse(true);
                }
              }}
              color="primary"
            >
              <ToggleButton value="forward" sx={{ fontWeight: 700 }}>Polarización Directa</ToggleButton>
              <ToggleButton value="reverse" sx={{ fontWeight: 700 }}>Polarización Inversa</ToggleButton>
            </ToggleButtonGroup>

            <Paper
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 3,
                textAlign: 'center',
                borderColor: diodeMode === 'forward' ? '#10B981' : '#EF4444',
                backgroundColor: diodeMode === 'forward' ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
              }}
            >
              <Typography variant="h5" fontWeight={900} color={diodeMode === 'forward' ? 'success.main' : 'error.main'}>
                {diodeMode === 'forward' ? '⚡ CONDUCE (+ → −)' : '🛑 BLOQUEA (0 mA)'}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                {diodeMode === 'forward'
                  ? 'Ánodo en positivo y Cátodo en negativo: la corriente fluye (caída ~0.7V).'
                  : 'Polaridad invertida: el diodo actúa como muro aislante y protege tu circuito contra baterías al revés.'}
              </Typography>
            </Paper>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 'auto' }}>
              <Typography variant="caption" fontWeight={700}>
                Conmutación rápida GPIO:
              </Typography>
              <Switch checked={gpioHigh} onChange={toggleGpio} color="secondary" />
            </Box>
            <Chip
              label={`Ganancia de corriente: ${gpioHigh ? `${baseCurrentMa.toFixed(1)} mA -> ${collectorCurrentMa} mA + Carga 12V` : 'En reposo (0 mA)'}`}
              size="small"
              color="primary"
              variant="outlined"
            />
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};
