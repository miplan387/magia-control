import React from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import HeightRoundedIcon from '@mui/icons-material/HeightRounded';
import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded';
import { formatFrequencyMetric, formatVoltageMetric } from '../../lib/oscilloscopeMetrics';

export interface OscilloscopeUsageModalProps {
  open: boolean;
  onClose: () => void;
  isAnalog: boolean;
  vDiv: number;
  msDiv: number;
}

export const OscilloscopeUsageModal: React.FC<OscilloscopeUsageModalProps> = ({
  open,
  onClose,
  isAnalog,
  vDiv,
  msDiv,
}) => {
  // Ejemplos dinámicos calculados con la escala actual del osciloscopio
  const exampleVpp = 2 * vDiv;
  const exampleVp = exampleVpp / 2;
  const examplePeriodMs = 4 * msDiv;
  const exampleFreqHz = examplePeriodMs > 0 ? 1000 / examplePeriodMs : 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <HelpOutlineRoundedIcon color="primary" />
          <Box>
            <Typography variant="h6" fontWeight={900}>
              Guía Rápida de Uso · Osciloscopio {isAnalog ? 'Analógico (CRT)' : 'Digital (DSO)'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Cuadrícula 10 divisiones horizontales × 8 divisiones verticales
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="Cerrar guía de uso">
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <Divider />

      <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* 1. Ajuste básico */}
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, borderColor: 'rgba(0, 245, 212, 0.35)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
            <TuneRoundedIcon fontSize="small" color="primary" />
            <Typography variant="subtitle2" fontWeight={800}>
              1. Ajuste básico de escalas (V/div y t/div)
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            • <strong>Escala vertical (V/div):</strong> ajusta la altura de la onda para que ocupe entre 2 y 6 cuadros verticales sin tocar ni saturar los bordes superior/inferior.
            <br />
            • <strong>Base de tiempos (ms/div):</strong> ajusta el ancho horizontal para ver entre 2 y 4 ciclos completos y nítidos.
            <br />
            • <strong>Trigger y HOLD:</strong> usa el nivel de Trigger para estabilizar la señal y <strong>HOLD</strong> para congelar el trazo mientras cuentas divisiones.
          </Typography>
        </Paper>

        {/* 2. Amplitud */}
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, borderColor: 'rgba(56, 189, 248, 0.35)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <HeightRoundedIcon fontSize="small" color="info" />
              <Typography variant="subtitle2" fontWeight={800}>
                2. Cómo medir y calcular la Amplitud
              </Typography>
            </Box>
            <Chip size="small" label={`Actual: ${vDiv} V/div`} color="info" variant="outlined" sx={{ fontWeight: 800 }} />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            Cuenta los cuadros verticales desde el valle inferior hasta la cresta superior de la onda:
          </Typography>
          <Box
            sx={{
              mt: 1,
              p: 1,
              borderRadius: 1.5,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              fontFamily: 'monospace',
              fontSize: '0.8rem',
            }}
          >
            Vpp = (divisiones verticales) × (V/div) &nbsp;|&nbsp; Vpico = Vpp / 2
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
            Ejemplo con tu escala actual ({vDiv} V/div): si la onda mide <strong>2 div</strong> de alto →{' '}
            <strong>Vpp = {formatVoltageMetric(exampleVpp)}</strong> y{' '}
            <strong>Vpico = {formatVoltageMetric(exampleVp)}</strong>.
          </Typography>
        </Paper>

        {/* 3. Frecuencia */}
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5, borderColor: 'rgba(255, 0, 229, 0.35)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <TimelineRoundedIcon fontSize="small" color="secondary" />
              <Typography variant="subtitle2" fontWeight={800}>
                3. Cómo medir y calcular la Frecuencia
              </Typography>
            </Box>
            <Chip size="small" label={`Actual: ${msDiv} ms/div`} color="secondary" variant="outlined" sx={{ fontWeight: 800 }} />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
            Mide las divisiones horizontales de <strong>1 ciclo completo</strong> (de cresta a cresta) para obtener el período <strong>T</strong> y luego calcula su inverso:
          </Typography>
          <Box
            sx={{
              mt: 1,
              p: 1,
              borderRadius: 1.5,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              fontFamily: 'monospace',
              fontSize: '0.8rem',
            }}
          >
            T = (div horizontales de 1 ciclo) × (t/div) &nbsp;|&nbsp; f = 1 / T
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
            Ejemplo con tu base actual ({msDiv} ms/div): si 1 ciclo ocupa <strong>4 div</strong> →{' '}
            <strong>T = {examplePeriodMs} ms</strong> ({(examplePeriodMs / 1000).toFixed(4)} s) →{' '}
            <strong>f = {formatFrequencyMetric(exampleFreqHz)}</strong>.
          </Typography>
        </Paper>
      </DialogContent>

      <Divider />

      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button variant="contained" color="primary" onClick={onClose}>
          Entendido
        </Button>
      </DialogActions>
    </Dialog>
  );
};
