import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import VolumeUpRoundedIcon from '@mui/icons-material/VolumeUpRounded';
import PowerSettingsNewRoundedIcon from '@mui/icons-material/PowerSettingsNewRounded';
import { soundFx } from '../../lib/soundFx';

type MeterMode = 'OFF' | 'VDC' | 'OHM' | 'CONT' | 'MA';

interface ProtoNode {
  id: string;
  label: string;
  net: string;
  voltage: number; // respecto a GND cuando encendido
  x: number;
  y: number;
}

const PROTO_NODES: ProtoNode[] = [
  { id: 'vcc_a', label: 'Riel +5V (Izq)', net: 'VCC', voltage: 5.0, x: 95, y: 42 },
  { id: 'vcc_b', label: 'Riel +5V (Der)', net: 'VCC', voltage: 5.0, x: 390, y: 42 },
  { id: 'col_r1', label: 'Fila 10 (Tras R 220Ω)', net: 'NODE_LED', voltage: 2.1, x: 245, y: 125 },
  { id: 'col_led', label: 'Fila 10 (Ánodo LED)', net: 'NODE_LED', voltage: 2.1, x: 245, y: 165 },
  { id: 'gnd_a', label: 'Riel GND (Izq)', net: 'GND', voltage: 0.0, x: 95, y: 235 },
  { id: 'gnd_b', label: 'Riel GND (Der)', net: 'GND', voltage: 0.0, x: 390, y: 235 },
];

interface MultimeterProtoboardLabProps {
  onMissionComplete?: () => void;
}

export const MultimeterProtoboardLab: React.FC<MultimeterProtoboardLabProps> = ({
  onMissionComplete,
}) => {
  const [powerOn, setPowerOn] = useState(true);
  const [mode, setMode] = useState<MeterMode>('VDC');
  const [redNodeId, setRedNodeId] = useState('vcc_a');
  const [blackNodeId, setBlackNodeId] = useState('gnd_a');
  const [hoveredNet, setHoveredNet] = useState<string | null>(null);
  const [measuredV, setMeasuredV] = useState(false);
  const [measuredCont, setMeasuredCont] = useState(false);
  const [missionClaimed, setMissionClaimed] = useState(false);

  const redNode = PROTO_NODES.find((n) => n.id === redNodeId) || PROTO_NODES[0];
  const blackNode = PROTO_NODES.find((n) => n.id === blackNodeId) || PROTO_NODES[4];

  const sameNet = redNode.net === blackNode.net;

  const getReading = (): { display: string; unit: string; alert?: string } => {
    if (mode === 'OFF') return { display: '---', unit: 'APAGADO' };
    if (mode === 'VDC') {
      if (!powerOn) return { display: '0.00', unit: 'V DC' };
      const diff = Number((redNode.voltage - blackNode.voltage).toFixed(2));
      return { display: diff.toFixed(2), unit: 'V DC' };
    }
    if (mode === 'CONT') {
      if (powerOn) return { display: 'ERR', unit: '¡APAGA 5V!', alert: 'Apaga la alimentación antes de medir continuidad o resistencia.' };
      if (sameNet) return { display: '000.2', unit: 'Ω 🔊 BEEP!' };
      return { display: 'OL', unit: 'Sin continuidad' };
    }
    if (mode === 'OHM') {
      if (powerOn) return { display: 'ERR', unit: '¡APAGA 5V!', alert: 'Nunca midas resistencia con el circuito energizado.' };
      if (sameNet) return { display: '0.2', unit: 'Ω' };
      if (
        (redNode.net === 'VCC' && blackNode.net === 'NODE_LED') ||
        (redNode.net === 'NODE_LED' && blackNode.net === 'VCC')
      ) {
        return { display: '220.0', unit: 'Ω' };
      }
      return { display: 'OL', unit: 'MΩ' };
    }
    // mA
    if (!powerOn) return { display: '0.0', unit: 'mA' };
    return { display: '13.2', unit: 'mA (Serie)' };
  };

  const reading = getReading();

  const handleProbeSelect = (probe: 'red' | 'black', node: ProtoNode) => {
    const nextRed = probe === 'red' ? node : redNode;
    const nextBlack = probe === 'black' ? node : blackNode;
    if (probe === 'red') setRedNodeId(node.id);
    else setBlackNodeId(node.id);

    if (mode === 'CONT' && !powerOn && nextRed.net === nextBlack.net) {
      soundFx.playContinuityBeep();
      setMeasuredCont(true);
    } else {
      soundFx.playSwitchClick(true);
    }

    if (mode === 'VDC' && powerOn && Math.abs(nextRed.voltage - nextBlack.voltage) > 0.5) {
      setMeasuredV(true);
    }
  };

  const missionReady = measuredV && measuredCont;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Alert
        severity={missionClaimed ? 'success' : reading.alert ? 'error' : 'info'}
        icon={missionClaimed ? <EmojiEventsRoundedIcon /> : <VolumeUpRoundedIcon />}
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
        {reading.alert
          ? reading.alert
          : missionClaimed
            ? '¡Excelente diagnóstico! Mediste voltaje en paralelo y continuidad con la fuente apagada.'
            : `Misión: (1) Mide voltaje DC con circuito encendido ${measuredV ? '✅' : '⬜'} · (2) Apaga el circuito, cambia a Continuidad (🔊) y toca dos puntos del mismo riel ${measuredCont ? '✅' : '⬜'}.`}
      </Alert>

      <Grid container spacing={2.5}>
        {/* Protoboard Interactiva */}
        <Grid item xs={12} lg={7}>
          <Paper
            sx={{
              p: 2.5,
              borderRadius: 4,
              background: '#0A1128',
              border: '2px solid rgba(0, 212, 255, 0.3)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" fontWeight={800} color="#00D4FF">
                Protoboard Interactiva (Pasa el cursor para ver continuidad interna)
              </Typography>
              <Button
                size="small"
                variant="contained"
                color={powerOn ? 'success' : 'warning'}
                startIcon={<PowerSettingsNewRoundedIcon />}
                onClick={() => {
                  setPowerOn((p) => !p);
                  soundFx.playSwitchClick(!powerOn);
                }}
              >
                Fuente 5V: {powerOn ? 'ENCENDIDA' : 'APAGADA'}
              </Button>
            </Box>

            <svg width="100%" viewBox="0 0 490 280" style={{ display: 'block' }}>
              {/* Cuerpo del Protoboard */}
              <rect x="20" y="16" width="450" height="248" rx="14" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="2.5" />

              {/* Riel superior +5V (horizontal conectado) */}
              <rect
                x="42" y="28" width="406" height="28" rx="6"
                fill={hoveredNet === 'VCC' ? 'rgba(239,68,68,0.28)' : 'rgba(239,68,68,0.1)'}
                stroke="#EF4444" strokeWidth={hoveredNet === 'VCC' ? 2.5 : 1}
              />
              <text x="52" y="46" fill="#DC2626" fontSize="11" fontWeight="900">+5V</text>

              {/* Zona central: pistas verticales (Fila 10 resaltada) */}
              <rect
                x="220" y="88" width="50" height="106" rx="8"
                fill={hoveredNet === 'NODE_LED' ? 'rgba(0,212,255,0.3)' : 'rgba(2,132,199,0.1)'}
                stroke="#0284C7" strokeWidth={hoveredNet === 'NODE_LED' ? 2.5 : 1}
              />
              <text x="245" y="80" textAnchor="middle" fill="#0369A1" fontSize="9.5" fontWeight="800">
                Pista Vertical Fila 10 (Unida internamente)
              </text>

              {/* Riel inferior GND (horizontal conectado) */}
              <rect
                x="42" y="220" width="406" height="28" rx="6"
                fill={hoveredNet === 'GND' ? 'rgba(59,130,246,0.28)' : 'rgba(59,130,246,0.1)'}
                stroke="#2563EB" strokeWidth={hoveredNet === 'GND' ? 2.5 : 1}
              />
              <text x="52" y="238" fill="#1D4ED8" fontSize="11" fontWeight="900">GND</text>

              {/* Nodos de prueba clicables */}
              {PROTO_NODES.map((node) => {
                const isRed = node.id === redNodeId;
                const isBlack = node.id === blackNodeId;
                return (
                  <g
                    key={node.id}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredNet(node.net)}
                    onMouseLeave={() => setHoveredNet(null)}
                    onClick={() => handleProbeSelect('red', node)}
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isRed || isBlack ? 11 : 8}
                      fill={isRed ? '#EF4444' : isBlack ? '#0F172A' : '#334155'}
                      stroke={isRed ? '#FCA5A5' : isBlack ? '#00D4FF' : '#94A3B8'}
                      strokeWidth="3"
                    />
                    <text x={node.x + 15} y={node.y + 4} fill="#0F172A" fontSize="9.5" fontWeight="700">
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Selector rápido de puntas Roja (+) y Negra (-) */}
            <Grid container spacing={1.5} sx={{ mt: 1.5 }}>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" fontWeight={800} color="#EF4444" display="block" sx={{ mb: 0.5 }}>
                  Punta ROJA (+) en:
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {PROTO_NODES.map((n) => (
                    <Chip
                      key={`r-${n.id}`}
                      label={n.label}
                      size="small"
                      clickable
                      color={redNodeId === n.id ? 'error' : 'default'}
                      onClick={() => handleProbeSelect('red', n)}
                    />
                  ))}
                </Box>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="caption" fontWeight={800} color="#38BDF8" display="block" sx={{ mb: 0.5 }}>
                  Punta NEGRA (COM) en:
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {PROTO_NODES.map((n) => (
                    <Chip
                      key={`b-${n.id}`}
                      label={n.label}
                      size="small"
                      clickable
                      color={blackNodeId === n.id ? 'primary' : 'default'}
                      onClick={() => handleProbeSelect('black', n)}
                    />
                  ))}
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Multímetro Digital Virtual */}
        <Grid item xs={12} lg={5}>
          <Paper
            sx={{
              p: 3,
              borderRadius: 4,
              background: 'linear-gradient(155deg, #1E293B 0%, #0F172A 100%)',
              border: '3px solid #F59E0B',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <Typography variant="subtitle1" fontWeight={900} color="#FBBF24" textAlign="center">
              MULTÍMETRO DIGITAL CONTROL-MAGIA
            </Typography>

            {/* Pantalla LCD */}
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                backgroundColor: '#99B898',
                color: '#0A1128',
                border: '3px solid #334155',
                textAlign: 'right',
                fontFamily: 'monospace',
              }}
            >
              <Typography variant="h3" fontWeight={900} sx={{ letterSpacing: 2 }}>
                {reading.display}
              </Typography>
              <Typography variant="subtitle2" fontWeight={800}>
                {reading.unit}
              </Typography>
            </Paper>

            {/* Selector Rotativo */}
            <Box>
              <Typography variant="caption" color="#CBD5E1" fontWeight={700} display="block" sx={{ mb: 1 }}>
                Selector de Función:
              </Typography>
              <ToggleButtonGroup
                fullWidth
                exclusive
                size="small"
                value={mode}
                onChange={(_, v) => {
                  if (v) {
                    setMode(v);
                    soundFx.playSwitchClick(true);
                    if (v === 'CONT' && !powerOn && sameNet) {
                      soundFx.playContinuityBeep();
                      setMeasuredCont(true);
                    }
                  }
                }}
              >
                <ToggleButton value="OFF" sx={{ color: '#CBD5E1', fontWeight: 700 }}>OFF</ToggleButton>
                <ToggleButton value="VDC" sx={{ color: '#00D4FF', fontWeight: 800 }}>V DC</ToggleButton>
                <ToggleButton value="OHM" sx={{ color: '#F59E0B', fontWeight: 800 }}>Ω</ToggleButton>
                <ToggleButton value="CONT" sx={{ color: '#10B981', fontWeight: 800 }}>🔊 Cont</ToggleButton>
                <ToggleButton value="MA" sx={{ color: '#FF00E5', fontWeight: 800 }}>mA</ToggleButton>
              </ToggleButtonGroup>
            </Box>

            <Typography variant="caption" color="#94A3B8">
              • Rojo (+): <strong>{redNode.label}</strong>
              <br />• Negro (COM): <strong>{blackNode.label}</strong>
            </Typography>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};
