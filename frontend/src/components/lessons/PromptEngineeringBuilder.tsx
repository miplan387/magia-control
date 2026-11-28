import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  Grid,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import type { LessonPromptBuilderSpec } from '../../lib/api';

interface PromptEngineeringBuilderProps {
  spec: LessonPromptBuilderSpec;
  onSendToMagia: (assembledPrompt: string) => void;
  onNotify: (msg: string) => void;
}

export const PromptEngineeringBuilder: React.FC<PromptEngineeringBuilderProps> = ({
  spec,
  onSendToMagia,
  onNotify,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [boardPinout, setBoardPinout] = useState(spec.defaultBoard);
  const [objective, setObjective] = useState(spec.defaultObjective);
  const [peripherals, setPeripherals] = useState(spec.defaultPeripherals);
  const [errorHandling, setErrorHandling] = useState(spec.defaultErrorHandling);
  const [outputFormat, setOutputFormat] = useState(spec.defaultOutputFormat);
  const [checkedAudit, setCheckedAudit] = useState<Record<number, boolean>>({});

  const assembledPrompt = useMemo(() => {
    return [
      `Actúa como un Ingeniero Senior de Firmware Embebido (Nivel ${spec.level}).`,
      `Genera firmware en código puro (SIN bloques) cumpliendo estrictamente estas 5 especificaciones:`,
      '',
      `1. PLACA Y PINOUT EXACTO (NIVEL LÓGICO):`,
      `${boardPinout.trim()}`,
      '',
      `2. OBJETIVO Y ARQUITECTURA NO BLOQUEANTE:`,
      `${objective.trim()}`,
      '',
      `3. PERIFÉRICOS, PROTOCOLOS Y LIBRERÍAS:`,
      `${peripherals.trim()}`,
      '',
      `4. MANEJO DE ERRORES, SEGURIDAD Y FAIL-SAFE:`,
      `${errorHandling.trim()}`,
      '',
      `5. FORMATO DE SALIDA Y VERIFICACIÓN:`,
      `${outputFormat.trim()}`,
    ].join('\n');
  }, [spec.level, boardPinout, objective, peripherals, errorHandling, outputFormat]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(assembledPrompt);
      onNotify('Prompt de Ingeniería copiado al portapapeles.');
    } catch {
      onNotify('No se pudo copiar automáticamente; selecciona el texto manualmente.');
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: 3.5,
        borderColor: 'rgba(0, 245, 212, 0.45)',
        background: isDark
          ? 'linear-gradient(135deg, rgba(3, 28, 29, 0.92) 0%, rgba(16, 20, 48, 0.86) 100%)'
          : 'linear-gradient(135deg, #F0FDFA 0%, #EFF6FF 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        mb: 3,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TerminalRoundedIcon color="primary" />
          <Box>
            <Typography variant="subtitle1" fontWeight={900}>
              {spec.title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {spec.subtitle}
            </Typography>
          </Box>
        </Box>
        <Chip
          size="small"
          color="secondary"
          label={`Código Puro · ${spec.level}`}
          sx={{ fontWeight: 800 }}
        />
      </Box>

      <Grid container spacing={1.75}>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            size="small"
            multiline
            minRows={2}
            label="1. Placa y Pinout Exacto (3.3V / 5V)"
            value={boardPinout}
            onChange={(e) => setBoardPinout(e.target.value)}
          />
        </Grid>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            size="small"
            multiline
            minRows={2}
            label="2. Objetivo y Arquitectura No Bloqueante"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
          />
        </Grid>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            size="small"
            multiline
            minRows={2}
            label="3. Periféricos, Protocolos y Librerías"
            value={peripherals}
            onChange={(e) => setPeripherals(e.target.value)}
          />
        </Grid>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            size="small"
            multiline
            minRows={2}
            label="4. Manejo de Errores, Validación y Fail-Safe"
            value={errorHandling}
            onChange={(e) => setErrorHandling(e.target.value)}
          />
        </Grid>
        <Grid item xs={12}>
          <TextField
            fullWidth
            size="small"
            label="5. Formato de Salida y Criterios de Prueba"
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value)}
          />
        </Grid>
      </Grid>

      {/* Vista previa del Prompt Profesional ensamblado */}
      <Paper
        sx={{
          p: 1.75,
          borderRadius: 2.5,
          bgcolor: '#070D20',
          color: '#E2E8F0',
          border: '1px solid rgba(0, 212, 255, 0.25)',
        }}
      >
        <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4', display: 'block', mb: 0.75 }}>
          Prompt de Ingeniería Listo para MagIA / IA:
        </Typography>
        <Box
          component="pre"
          sx={{
            m: 0,
            whiteSpace: 'pre-wrap',
            fontFamily: '"JetBrains Mono", "Fira Code", monospace',
            fontSize: '0.78rem',
            lineHeight: 1.55,
            maxHeight: 210,
            overflowY: 'auto',
          }}
        >
          {assembledPrompt}
        </Box>
      </Paper>

      {/* Checklist de Auditoría Crítica */}
      {spec.auditChecklist.length > 0 && (
        <Alert severity="info" icon={<CheckCircleOutlineRoundedIcon />} sx={{ borderRadius: 2.5 }}>
          <Typography variant="caption" fontWeight={800} sx={{ display: 'block', mb: 0.5 }}>
            Checklist Obligatorio de Auditoría antes de compilar código asistido por IA:
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            {spec.auditChecklist.map((item, idx) => (
              <FormControlLabel
                key={idx}
                sx={{ m: 0, alignItems: 'flex-start' }}
                control={
                  <Checkbox
                    size="small"
                    checked={Boolean(checkedAudit[idx])}
                    onChange={(e) =>
                      setCheckedAudit((prev) => ({ ...prev, [idx]: e.target.checked }))
                    }
                    sx={{ py: 0.35 }}
                  />
                }
                label={
                  <Typography variant="caption" sx={{ lineHeight: 1.4, display: 'block', pt: 0.35 }}>
                    {item}
                  </Typography>
                }
              />
            ))}
          </Box>
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button
          variant="outlined"
          color="primary"
          startIcon={<ContentCopyRoundedIcon />}
          onClick={handleCopy}
          sx={{ fontWeight: 700 }}
        >
          Copiar Prompt Profesional
        </Button>
        <Button
          variant="contained"
          color="secondary"
          startIcon={<AutoAwesomeRoundedIcon />}
          onClick={() => onSendToMagia(assembledPrompt)}
          sx={{ fontWeight: 800 }}
        >
          Enviar al Asistente MagIA
        </Button>
      </Box>
    </Paper>
  );
};
