import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  InputAdornment,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import OndemandVideoRoundedIcon from '@mui/icons-material/OndemandVideoRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import {
  DEFAULT_ADMIN_EVAL_CONFIG,
  DEMO_PRACTICE_VIDEO_URL,
  sanitizeAdminEvaluationConfig,
  validatePhaseWeights,
} from '../../lib/academy/evaluationEngine';
import type { AdminEvaluationConfig } from '../../lib/academy/evaluationEngine';

export interface AdminEvaluationConfigModalProps {
  open: boolean;
  config: AdminEvaluationConfig;
  currentLessonKey?: string;
  currentLessonTitle?: string;
  currentLessonVideoSource?: string;
  onClose: () => void;
  onSave: (next: AdminEvaluationConfig) => void;
  onResetDefaults: () => void;
}

export const AdminEvaluationConfigModal: React.FC<AdminEvaluationConfigModalProps> = ({
  open,
  config,
  currentLessonKey,
  currentLessonTitle,
  currentLessonVideoSource,
  onClose,
  onSave,
  onResetDefaults,
}) => {
  const [maxScore, setMaxScore] = useState<string>(String(config.maxScore));
  const [passingPercentage, setPassingPercentage] = useState<string>(
    String(config.passingPercentage),
  );
  const [wrongAnswerPenaltyPercent, setWrongAnswerPenaltyPercent] = useState<string>(
    String(config.wrongAnswerPenaltyPercent),
  );
  const [conceptsWeight, setConceptsWeight] = useState<string>(
    String(config.phaseWeights.concepts),
  );
  const [labWeight, setLabWeight] = useState<string>(String(config.phaseWeights.lab));
  const [challengeWeight, setChallengeWeight] = useState<string>(
    String(config.phaseWeights.challengeIde),
  );
  const [requireVideoWatch, setRequireVideoWatch] = useState<boolean>(
    config.requireVideoWatch !== false,
  );
  const [lessonVideoInput, setLessonVideoInput] = useState<string>(currentLessonVideoSource || '');

  useEffect(() => {
    if (!open) return;
    setMaxScore(String(config.maxScore));
    setPassingPercentage(String(config.passingPercentage));
    setWrongAnswerPenaltyPercent(String(config.wrongAnswerPenaltyPercent));
    setConceptsWeight(String(config.phaseWeights.concepts));
    setLabWeight(String(config.phaseWeights.lab));
    setChallengeWeight(String(config.phaseWeights.challengeIde));
    setRequireVideoWatch(config.requireVideoWatch !== false);
    setLessonVideoInput(currentLessonVideoSource || '');
  }, [open, config, currentLessonVideoSource]);

  const parsedMaxScore = Number(maxScore);
  const parsedPassing = Number(passingPercentage);
  const parsedPenalty = Number(wrongAnswerPenaltyPercent);
  const parsedWeights = {
    concepts: Number(conceptsWeight),
    lab: Number(labWeight),
    challengeIde: Number(challengeWeight),
  };

  const weightsCheck = validatePhaseWeights(parsedWeights);

  const isMaxScoreValid =
    maxScore.trim() !== '' && Number.isFinite(parsedMaxScore) && parsedMaxScore >= 5 && parsedMaxScore <= 1000;
  const isPassingValid =
    passingPercentage.trim() !== '' &&
    Number.isFinite(parsedPassing) &&
    parsedPassing >= 10 &&
    parsedPassing <= 100;
  const isPenaltyValid =
    wrongAnswerPenaltyPercent.trim() !== '' &&
    Number.isFinite(parsedPenalty) &&
    parsedPenalty >= 0 &&
    parsedPenalty <= 100;

  const canSave = isMaxScoreValid && isPassingValid && isPenaltyValid && weightsCheck.valid;

  const handleSave = () => {
    if (!canSave) return;
    const nextOverrides: Record<string, string> = { ...(config.lessonVideoOverrides || {}) };
    if (currentLessonKey) {
      nextOverrides[currentLessonKey] = lessonVideoInput.trim();
    }
    const sanitized = sanitizeAdminEvaluationConfig({
      maxScore: parsedMaxScore,
      passingPercentage: parsedPassing,
      wrongAnswerPenaltyPercent: parsedPenalty,
      phaseWeights: parsedWeights,
      requireVideoWatch,
      lessonVideoOverrides: nextOverrides,
    });
    onSave(sanitized);
  };

  const handleReset = () => {
    setMaxScore(String(DEFAULT_ADMIN_EVAL_CONFIG.maxScore));
    setPassingPercentage(String(DEFAULT_ADMIN_EVAL_CONFIG.passingPercentage));
    setWrongAnswerPenaltyPercent(String(DEFAULT_ADMIN_EVAL_CONFIG.wrongAnswerPenaltyPercent));
    setConceptsWeight(String(DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights.concepts));
    setLabWeight(String(DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights.lab));
    setChallengeWeight(String(DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights.challengeIde));
    setRequireVideoWatch(true);
    setLessonVideoInput('');
    onResetDefaults();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          border: '1px solid',
          borderColor: 'divider',
        },
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.25, pb: 1 }}>
        <TuneRoundedIcon color="primary" />
        <Box>
          <Typography variant="h6" fontWeight={900} lineHeight={1.2}>
            Configurar Evaluación (Admin)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Define la escala de calificación, umbral de aprobación, penalización y pesos de fase.
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Puntaje Máximo */}
        <Box>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              mb: 1,
            }}
          >
            <Typography variant="subtitle2" fontWeight={800}>
              Escala de Puntaje Máximo
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.75 }}>
              <Chip
                size="small"
                label="Escala 20"
                clickable
                color={Number(maxScore) === 20 ? 'primary' : 'default'}
                variant={Number(maxScore) === 20 ? 'filled' : 'outlined'}
                onClick={() => setMaxScore('20')}
                sx={{ fontWeight: 800 }}
              />
              <Chip
                size="small"
                label="Escala 100"
                clickable
                color={Number(maxScore) === 100 ? 'primary' : 'default'}
                variant={Number(maxScore) === 100 ? 'filled' : 'outlined'}
                onClick={() => setMaxScore('100')}
                sx={{ fontWeight: 800 }}
              />
            </Box>
          </Box>
          <TextField
            fullWidth
            size="small"
            type="number"
            label="Puntaje máximo (5 – 1000)"
            value={maxScore}
            onChange={(e) => setMaxScore(e.target.value)}
            error={!isMaxScoreValid}
            helperText={!isMaxScoreValid ? 'Ingresa un valor entre 5 y 1000.' : 'Ejemplo: 20 pts o 100 pts.'}
            InputProps={{
              endAdornment: <InputAdornment position="end">pts</InputAdornment>,
            }}
          />
        </Box>

        {/* Umbral aprobatorio y penalización */}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Mínimo aprobatorio (%)"
              value={passingPercentage}
              onChange={(e) => setPassingPercentage(e.target.value)}
              error={!isPassingValid}
              helperText={!isPassingValid ? 'Debe estar entre 10% y 100%.' : 'Ej. 70% para APROBADO.'}
              InputProps={{
                endAdornment: <InputAdornment position="end">%</InputAdornment>,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Penalización por error (%)"
              value={wrongAnswerPenaltyPercent}
              onChange={(e) => setWrongAnswerPenaltyPercent(e.target.value)}
              error={!isPenaltyValid}
              helperText={
                !isPenaltyValid
                  ? 'Debe estar entre 0% y 100%.'
                  : 'Se descuenta por fallo en cada pregunta (piso mínimo: 0 pts).'
              }
              InputProps={{
                endAdornment: <InputAdornment position="end">%</InputAdornment>,
              }}
            />
          </Grid>
        </Grid>

        <Divider />

        {/* Pesos por fase */}
        <Box>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              mb: 1.5,
            }}
          >
            <Typography variant="subtitle2" fontWeight={800}>
              Distribución de Pesos por Fase (debe sumar 100%)
            </Typography>
            <Chip
              size="small"
              icon={
                weightsCheck.valid ? (
                  <CheckCircleRoundedIcon sx={{ fontSize: 16 }} />
                ) : (
                  <ErrorOutlineRoundedIcon sx={{ fontSize: 16 }} />
                )
              }
              color={weightsCheck.valid ? 'success' : 'error'}
              label={`Suma total: ${weightsCheck.total}%`}
              sx={{ fontWeight: 900 }}
            />
          </Box>

          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Paso 1 · Conceptos %"
                value={conceptsWeight}
                onChange={(e) => setConceptsWeight(e.target.value)}
                error={!weightsCheck.valid}
                InputProps={{
                  endAdornment: <InputAdornment position="end">%</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Paso 2 · Laboratorio %"
                value={labWeight}
                onChange={(e) => setLabWeight(e.target.value)}
                error={!weightsCheck.valid}
                InputProps={{
                  endAdornment: <InputAdornment position="end">%</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Paso 3 · Reto + IDE %"
                value={challengeWeight}
                onChange={(e) => setChallengeWeight(e.target.value)}
                error={!weightsCheck.valid}
                InputProps={{
                  endAdornment: <InputAdornment position="end">%</InputAdornment>,
                }}
              />
            </Grid>
          </Grid>

          {!weightsCheck.valid && weightsCheck.error && (
            <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2.5 }}>
              {weightsCheck.error}
            </Alert>
          )}
        </Box>

        <Divider />

        {/* Configuración de Video de Práctica Real (YouTube o local MP4/WebM) */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <OndemandVideoRoundedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle2" fontWeight={800}>
                Video de Práctica Real (Paso 2 · Laboratorio)
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              onClick={() => setLessonVideoInput(DEMO_PRACTICE_VIDEO_URL)}
              sx={{ fontWeight: 700, py: 0.25 }}
            >
              Usar video de prueba (10s)
            </Button>
          </Box>

          <TextField
            fullWidth
            size="small"
            label={
              currentLessonTitle
                ? `Enlace/ID de YouTube o ruta local (${currentLessonTitle.slice(0, 32)})`
                : 'Enlace/ID de YouTube o ruta de video local'
            }
            placeholder="Ej. https://youtu.be/... o /videos/demo-practica-10s.mp4"
            value={lessonVideoInput}
            onChange={(e) => setLessonVideoInput(e.target.value)}
            helperText="Deja vacío si esta lección no requiere video. Soporta YouTube, youtu.be, Shorts y archivos locales .mp4/.webm."
          />

          <FormControlLabel
            control={
              <Switch
                checked={requireVideoWatch}
                onChange={(e) => setRequireVideoWatch(e.target.checked)}
                color="primary"
              />
            }
            label={
              <Typography variant="body2" fontWeight={700}>
                Exigir ver el video (mín. 80%) para avanzar al Paso 3
              </Typography>
            }
          />
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Button
          size="small"
          color="inherit"
          startIcon={<RestartAltRoundedIcon />}
          onClick={handleReset}
          sx={{ fontWeight: 700 }}
        >
          Restaurar valores por defecto
        </Button>

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={onClose} color="inherit" sx={{ fontWeight: 700 }}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveRoundedIcon />}
            disabled={!canSave}
            onClick={handleSave}
            sx={{ fontWeight: 900, borderRadius: 2 }}
          >
            Guardar configuración
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
};
