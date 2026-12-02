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
  sanitizeAdminEvaluationConfig,
  validatePhaseWeights,
} from '../../lib/academy/evaluationEngine';
import type { AdminEvaluationConfig } from '../../lib/academy/evaluationEngine';

export interface AdminEvaluationConfigModalProps {
  open: boolean;
  config: AdminEvaluationConfig;
  saving?: boolean;
  onClose: () => void;
  onSave: (next: AdminEvaluationConfig) => void | Promise<void>;
  onResetDefaults: () => void | Promise<void>;
}

export const AdminEvaluationConfigModal: React.FC<AdminEvaluationConfigModalProps> = ({
  open,
  config,
  saving = false,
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

  useEffect(() => {
    if (!open) return;
    setMaxScore(String(config.maxScore));
    setPassingPercentage(String(config.passingPercentage));
    setWrongAnswerPenaltyPercent(String(config.wrongAnswerPenaltyPercent));
    setConceptsWeight(String(config.phaseWeights.concepts));
    setLabWeight(String(config.phaseWeights.lab));
    setChallengeWeight(String(config.phaseWeights.challengeIde));
    setRequireVideoWatch(config.requireVideoWatch !== false);
  }, [open, config]);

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
    if (!canSave || saving) return;
    const sanitized = sanitizeAdminEvaluationConfig({
      maxScore: parsedMaxScore,
      passingPercentage: parsedPassing,
      wrongAnswerPenaltyPercent: parsedPenalty,
      phaseWeights: parsedWeights,
      requireVideoWatch,
      lessonVideoOverrides: {},
    });
    void onSave(sanitized);
  };

  const handleReset = () => {
    setMaxScore(String(DEFAULT_ADMIN_EVAL_CONFIG.maxScore));
    setPassingPercentage(String(DEFAULT_ADMIN_EVAL_CONFIG.passingPercentage));
    setWrongAnswerPenaltyPercent(String(DEFAULT_ADMIN_EVAL_CONFIG.wrongAnswerPenaltyPercent));
    setConceptsWeight(String(DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights.concepts));
    setLabWeight(String(DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights.lab));
    setChallengeWeight(String(DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights.challengeIde));
    setRequireVideoWatch(true);
    void onResetDefaults();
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

        {/* Regla global de obligatoriedad de video (Paso 5) — URL administrada en PostgreSQL */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <OndemandVideoRoundedIcon color="primary" fontSize="small" />
            <Typography variant="subtitle2" fontWeight={800}>
              Política Global de Video Real (Paso 5 · PostgreSQL)
            </Typography>
          </Box>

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
                Exigir visualización de video real para desbloquear el Resumen (Paso 6)
              </Typography>
            }
          />

          <Alert severity="info" sx={{ borderRadius: 2.5, py: 0.25 }}>
            Estas reglas se guardan en <strong>PostgreSQL (SystemSetting)</strong> para todos los estudiantes. Para asignar o cambiar el video de una lección específica, usa <strong>"Editar Lección"</strong> o el <strong>Panel Admin (/admin)</strong>.
          </Alert>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Button
          size="small"
          color="inherit"
          startIcon={<RestartAltRoundedIcon />}
          disabled={saving}
          onClick={handleReset}
          sx={{ fontWeight: 700 }}
        >
          Restaurar valores por defecto
        </Button>

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={onClose} color="inherit" disabled={saving} sx={{ fontWeight: 700 }}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveRoundedIcon />}
            disabled={!canSave || saving}
            onClick={handleSave}
            sx={{ fontWeight: 900, borderRadius: 2 }}
          >
            {saving ? 'Guardando en BD...' : 'Guardar en PostgreSQL'}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
};
