import React, { useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  Paper,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';

export const BLOCKS_TUTORIAL_STORAGE_KEY = 'magia_blocks_tutorial_dismissed_v1';

interface BlocksQuickTutorialModalProps {
  open: boolean;
  onClose: () => void;
}

const TUTORIAL_CARDS = [
  {
    step: 'Paso 1',
    title: 'Elige tu Placa y revisa "Pines del Módulo"',
    accent: '#00F5D4',
    desc: 'Selecciona ESP32, ESP8266, ESP8266 OLED 0.96", Arduino UNO o STM32. Los selectores de pines se adaptan automáticamente y el visor muestra pines ocupados, strapping y reservados.',
    svg: (
      <svg viewBox="0 0 220 110" width="100%" height="104" role="img" aria-label="Diagrama de placa y pines">
        <rect x="48" y="12" width="124" height="86" rx="10" fill="#062C2E" stroke="#00F5D4" strokeWidth="2" />
        <rect x="76" y="22" width="68" height="34" rx="4" fill="#04151B" stroke="#00D4FF" strokeWidth="1.5" />
        <text x="110" y="38" textAnchor="middle" fill="#00F5D4" fontSize="9" fontWeight="700">OLED 0.96"</text>
        <text x="110" y="50" textAnchor="middle" fill="#94A3B8" fontSize="7">SDA:G14 SCL:G12</text>
        {[26, 44, 62, 80].map((y, i) => (
          <g key={y}>
            <circle cx="48" cy={y} r="5" fill={i === 1 ? '#00F5D4' : '#10B981'} stroke="#021415" strokeWidth="1.5" />
            <circle cx="172" cy={y} r="5" fill={i === 2 ? '#A855F7' : '#00D4FF'} stroke="#021415" strokeWidth="1.5" />
          </g>
        ))}
        <rect x="86" y="68" width="48" height="18" rx="3" fill="#0F4C5C" stroke="#00F5D4" strokeWidth="1" />
        <text x="110" y="80" textAnchor="middle" fill="#E2E8F0" fontSize="8" fontWeight="700">ESP8266</text>
      </svg>
    ),
  },
  {
    step: 'Paso 2',
    title: 'Arrastra Bloques y Módulos Arduino',
    accent: '#00D4FF',
    desc: 'Usa el bloque "Al iniciar / Por siempre" y la categoría "Módulos Arduino" (OLED, DHT11/22, HC-SR04, PIR, LDR, Relé, Buzzer, L298N, Servo). El código C++ o MicroPython se genera al instante.',
    svg: (
      <svg viewBox="0 0 220 110" width="100%" height="104" role="img" aria-label="Diagrama de bloques y módulos">
        <rect x="14" y="14" width="112" height="24" rx="6" fill="#7C3AED" />
        <text x="24" y="30" fill="#FFFFFF" fontSize="9" fontWeight="700">⚡ Setup / Loop</text>
        <rect x="26" y="42" width="124" height="22" rx="6" fill="#0F766E" stroke="#00F5D4" strokeWidth="1" />
        <text x="34" y="56" fill="#FFFFFF" fontSize="8.5" fontWeight="700">🖥️ OLED escribir "Hola"</text>
        <rect x="26" y="68" width="124" height="22" rx="6" fill="#059669" />
        <text x="34" y="82" fill="#FFFFFF" fontSize="8.5" fontWeight="700">🌡️ Leer DHT11 en Pin 5</text>
        <path d="M 156 54 L 176 54" stroke="#00D4FF" strokeWidth="2" strokeDasharray="3 2" />
        <rect x="178" y="32" width="32" height="46" rx="6" fill="#0B2239" stroke="#00D4FF" strokeWidth="1.5" />
        <text x="194" y="53" textAnchor="middle" fill="#00D4FF" fontSize="8" fontWeight="700">.ino</text>
        <text x="194" y="66" textAnchor="middle" fill="#FF66EE" fontSize="8" fontWeight="700">.py</text>
      </svg>
    ),
  },
  {
    step: 'Paso 3',
    title: 'Valida Alertas ERC y Esquemáticos',
    accent: '#F59E0B',
    desc: 'El motor ERC detecta en vivo colisiones de GPIO, escritura en pines solo-entrada (ESP32 34–39) o conflictos OLED. Al abrir "Esquemáticos", tus módulos y cables se sincronizan.',
    svg: (
      <svg viewBox="0 0 220 110" width="100%" height="104" role="img" aria-label="Diagrama de validación ERC y esquemáticos">
        <path d="M55 16 L88 28 L88 58 C88 76 72 88 55 94 C38 88 22 76 22 58 L22 28 Z" fill="#063735" stroke="#10B981" strokeWidth="2" />
        <polyline points="42,56 52,66 70,44" fill="none" stroke="#00F5D4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <text x="55" y="106" textAnchor="middle" fill="#10B981" fontSize="8" fontWeight="700">ERC 0 Errores</text>
        <path d="M 96 54 L 128 54" stroke="#F59E0B" strokeWidth="2" />
        <polygon points="126,50 134,54 126,58" fill="#F59E0B" />
        <rect x="138" y="22" width="68" height="64" rx="8" fill="#031C1D" stroke="#00D4FF" strokeWidth="1.5" />
        <rect x="148" y="34" width="20" height="40" rx="3" fill="#0B2E33" stroke="#00F5D4" />
        <line x1="168" y1="46" x2="188" y2="46" stroke="#00D4FF" strokeWidth="2" />
        <circle cx="192" cy="46" r="5" fill="#EF4444" />
        <line x1="168" y1="62" x2="188" y2="62" stroke="#FF00E5" strokeWidth="2" />
        <rect x="186" y="56" width="12" height="12" rx="2" fill="#A855F7" />
      </svg>
    ),
  },
  {
    step: 'Paso 4',
    title: 'Simula o Carga al Hardware Real',
    accent: '#FF00E5',
    desc: 'Prueba tu lógica en el Simulador virtual antes de conectar cables y luego usa "Cargar" para compilar, descargar .ino/.py o ejecutar MicroPython en vivo por USB Web Serial.',
    svg: (
      <svg viewBox="0 0 220 110" width="100%" height="104" role="img" aria-label="Diagrama de simulación y carga USB">
        <rect x="16" y="24" width="66" height="54" rx="8" fill="#0B1E3B" stroke="#FF00E5" strokeWidth="1.8" />
        <polygon points="44,40 60,51 44,62" fill="#FF00E5" />
        <text x="49" y="92" textAnchor="middle" fill="#CBD5E1" fontSize="8" fontWeight="700">Simulador</text>
        <path d="M 88 51 L 128 51" stroke="#00F5D4" strokeWidth="2.5" strokeDasharray="4 2" />
        <polygon points="126,46 135,51 126,56" fill="#00F5D4" />
        <rect x="140" y="26" width="64" height="50" rx="8" fill="#062C2E" stroke="#10B981" strokeWidth="2" />
        <rect x="134" y="43" width="8" height="16" rx="2" fill="#94A3B8" />
        <text x="172" y="55" textAnchor="middle" fill="#00F5D4" fontSize="9" fontWeight="800">USB / MCU</text>
        <text x="172" y="92" textAnchor="middle" fill="#10B981" fontSize="8" fontWeight="700">Hardware Real</text>
      </svg>
    ),
  },
];

export const BlocksQuickTutorialModal: React.FC<BlocksQuickTutorialModalProps> = ({
  open,
  onClose,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BLOCKS_TUTORIAL_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleClose = () => {
    try {
      if (dontShowAgain) {
        localStorage.setItem(BLOCKS_TUTORIAL_STORAGE_KEY, 'true');
      } else {
        localStorage.removeItem(BLOCKS_TUTORIAL_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <SchoolRoundedIcon color="primary" />
          <Box>
            <Typography variant="h6" fontWeight={800} lineHeight={1.2}>
              Guía Visual Rápida del Editor de Bloques
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Flujo profesional de ingeniería en 4 pasos para ESP32, ESP8266 OLED, Arduino y STM32
            </Typography>
          </Box>
        </Box>
        <Chip label="MagIA IDE" size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
      </DialogTitle>

      <DialogContent sx={{ pt: 2.5 }}>
        <Grid container spacing={2}>
          {TUTORIAL_CARDS.map((card) => (
            <Grid item xs={12} sm={6} key={card.step}>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.75,
                  height: '100%',
                  borderRadius: 2.5,
                  borderColor: `${card.accent}55`,
                  backgroundColor: isDark ? 'rgba(3, 28, 29, 0.72)' : 'rgba(240, 253, 250, 0.6)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Chip
                    size="small"
                    label={card.step}
                    sx={{
                      bgcolor: `${card.accent}22`,
                      color: card.accent,
                      fontWeight: 800,
                      height: 22,
                    }}
                  />
                </Box>
                <Box
                  sx={{
                    borderRadius: 2,
                    p: 0.75,
                    bgcolor: isDark ? '#021517' : '#0F172A',
                    border: '1px solid rgba(0, 245, 212, 0.2)',
                  }}
                >
                  {card.svg}
                </Box>
                <Typography variant="subtitle2" fontWeight={800}>
                  {card.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                  {card.desc}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 1.75,
          borderTop: '1px solid',
          borderColor: 'divider',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
            />
          }
          label={
            <Typography variant="caption" color="text.secondary">
              No mostrar automáticamente de nuevo
            </Typography>
          }
        />
        <Button
          variant="contained"
          color="primary"
          startIcon={<CheckCircleRoundedIcon />}
          onClick={handleClose}
          sx={{ fontWeight: 700 }}
        >
          ¡Entendido, empezar a programar!
        </Button>
      </DialogActions>
    </Dialog>
  );
};
