import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Paper,
  Typography,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SmartphoneRoundedIcon from '@mui/icons-material/SmartphoneRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';

export interface AiFirmwarePracticeCardProps {
  lessonTitle: string;
  courseTitle: string;
  defaultExpanded?: boolean;
  onSendChallengeToMagia: (prompt: string) => void;
}

const STANDARD_COMMANDS = [
  { cmd: 'LED1:ON', desc: 'Enciende salida digital D2 / LED indicador' },
  { cmd: 'LED1:OFF', desc: 'Apaga salida digital D2' },
  { cmd: 'PWM:180', desc: 'Ajusta brillo o velocidad (0–255)' },
  { cmd: 'MOTOR:STOP', desc: 'Parada segura inmediata de actuadores' },
  { cmd: 'STATUS?', desc: 'Solicita telemetría (voltaje, sensores, estado)' },
];

export const AiFirmwarePracticeCard: React.FC<AiFirmwarePracticeCardProps> = ({
  lessonTitle,
  courseTitle,
  defaultExpanded = false,
  onSendChallengeToMagia,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const builtPrompt = `Actúa como tutor de firmware para "${lessonTitle}" (${courseTitle}).
Genera un firmware limpio en Arduino/ESP32 (3.3 V) que:
1) Defina pines explícitos (ej. LED1 en GPIO2, PWM en GPIO5) y comente las resistencias de protección.
2) Procese comandos seriales/Bluetooth estándar: LED1:ON, LED1:OFF, PWM:180, MOTOR:STOP y STATUS?.
3) Explique paso a paso cómo validarlo primero en el Simulador y Osciloscopio de MagIA-Control.`;

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        mb: 2.5,
        borderRadius: 3,
        borderColor: 'rgba(168, 85, 247, 0.45)',
        background: 'linear-gradient(135deg, rgba(168,85,247,0.08) 0%, rgba(0,245,212,0.06) 100%)',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <MemoryRoundedIcon sx={{ color: '#C084FC' }} />
          <Box>
            <Typography variant="subtitle2" fontWeight={900}>
              Práctica: Firmware con IA y Control Móvil (Bluetooth / Wi-Fi)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Aprende a pedir firmware seguro a MagIA y controlarlo con apps gratuitas open-source.
            </Typography>
          </Box>
        </Box>

        <Button
          size="small"
          variant="outlined"
          color="secondary"
          endIcon={expanded ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
          onClick={() => setExpanded((v) => !v)}
          sx={{ fontWeight: 800, borderRadius: 2 }}
        >
          {expanded ? 'Ocultar guía' : 'Abrir práctica IA + Móvil'}
        </Button>
      </Box>

      <Collapse in={expanded}>
        <Divider sx={{ my: 1.5 }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            <strong>1. Cómo pedir firmware sin errores a MagIA:</strong> indica siempre tu placa (ESP32 3.3 V / Arduino 5 V), los <strong>pines exactos</strong>, el tipo de carga (LED, relé, motor) y la librería deseada. Luego pruébalo en el Simulador antes de cargar a hardware real.
          </Typography>

          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
              <SmartphoneRoundedIcon fontSize="small" color="primary" />
              <Typography variant="caption" fontWeight={900} color="primary">
                2. Protocolo Estándar de Control Móvil (compatible con Serial Bluetooth Terminal, Dabble y MQTT Dash):
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {STANDARD_COMMANDS.map((item) => (
                <Chip
                  key={item.cmd}
                  size="small"
                  variant="outlined"
                  label={`${item.cmd} — ${item.desc}`}
                  sx={{
                    fontFamily: 'monospace',
                    fontSize: '0.7rem',
                    borderColor: 'rgba(0, 245, 212, 0.35)',
                  }}
                />
              ))}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Este mismo protocolo será 100% compatible con la futura <strong>App Universal de MagIA-Control</strong>.
            </Typography>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<AutoAwesomeRoundedIcon />}
              onClick={() => onSendChallengeToMagia(builtPrompt)}
              sx={{ fontWeight: 900, borderRadius: 2 }}
            >
              Enviar reto a MagIA
            </Button>
          </Box>
        </Box>
      </Collapse>
    </Paper>
  );
};
