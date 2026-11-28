import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { academyApi } from '../lib/api';
import type {
  AcademicCalendarConfigItem,
  CalendarHolidayRange,
  CalendarModality,
  CalendarPresetDefinition,
  CalendarTermConfig,
  CountryPresetCode,
  GradingScaleCode,
} from '../lib/api';

interface ScopeOption {
  id: string;
  label: string;
}

interface AcademicCalendarPanelProps {
  mode: 'classroom' | 'organization';
  targets: ScopeOption[];
  totalLessons?: number;
  onSaved?: (config: AcademicCalendarConfigItem) => void;
}

const SCALE_LABELS: Record<GradingScaleCode, string> = {
  SCALE_20: 'Escala 01–20 pts (Venezuela MPPE)',
  SCALE_5: 'Escala 1.0–5.0 (Colombia Decreto 1290)',
  SCALE_10: 'Escala 0–10 / 5–10 (México SEP / España LOMLOE)',
  SCALE_7: 'Escala 1.0–7.0 (Cono Sur / Chile)',
  PERCENT_100: 'Porcentaje 0–100% (Internacional / Vacacional)',
};

function addDaysIso(startIso: string, days: number): string {
  const d = new Date(`${startIso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return startIso;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function calcEffectiveWeeks(startIso: string, endIso: string, holidays: CalendarHolidayRange[]): number {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 1;
  const totalDays = Math.max(1, Math.ceil((e - s) / (1000 * 60 * 60 * 24)));
  let holidayDays = 0;
  for (const h of holidays) {
    const hs = new Date(h.startDate).getTime();
    const he = new Date(h.endDate).getTime();
    if (Number.isFinite(hs) && Number.isFinite(he) && he >= hs) {
      holidayDays += Math.ceil((he - hs) / (1000 * 60 * 60 * 24)) + 1;
    }
  }
  return Math.max(1, Math.round(Math.max(7, totalDays - holidayDays) / 7));
}

function formatPassingPreview(scale: GradingScaleCode, passingPct: number): string {
  if (scale === 'SCALE_20') return `${Math.max(1, Math.round((passingPct / 100) * 20))} / 20 pts`;
  if (scale === 'SCALE_5') return `${((passingPct / 100) * 5).toFixed(1)} / 5.0`;
  if (scale === 'SCALE_10') return `${((passingPct / 100) * 10).toFixed(1)} / 10`;
  if (scale === 'SCALE_7') return `${((passingPct / 100) * 7).toFixed(1)} / 7.0`;
  return `${Math.round(passingPct)}%`;
}

export const AcademicCalendarPanel: React.FC<AcademicCalendarPanelProps> = ({
  mode,
  targets,
  totalLessons = 12,
  onSaved,
}) => {
  const [presets, setPresets] = useState<CalendarPresetDefinition[]>([]);
  const [selectedTargetId, setSelectedTargetId] = useState<string>(targets[0]?.id || '');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Estado del formulario de calendario
  const [countryPreset, setCountryPreset] = useState<CountryPresetCode>('VE_MPPE');
  const [modality, setModality] = useState<CalendarModality>('SCHOOL_YEAR');
  const [name, setName] = useState('Año Escolar 2026–2027 (MPPE)');
  const [startDate, setStartDate] = useState('2026-09-14');
  const [endDate, setEndDate] = useState('2027-07-09');
  const [gradingScale, setGradingScale] = useState<GradingScaleCode>('SCALE_20');
  const [passingPercent, setPassingPercent] = useState<number>(50);
  const [termsConfig, setTermsConfig] = useState<CalendarTermConfig[]>([]);
  const [holidays, setHolidays] = useState<CalendarHolidayRange[]>([]);

  // Mantener selección sincronizada cuando llegan aulas/organizaciones
  useEffect(() => {
    if (!selectedTargetId && targets.length > 0) {
      setSelectedTargetId(targets[0].id);
    }
  }, [targets, selectedTargetId]);

  const applyPresetValues = (preset: CalendarPresetDefinition) => {
    setCountryPreset(preset.code);
    setModality(preset.modality);
    setName(preset.defaultName);
    setStartDate(preset.startDate);
    setEndDate(preset.endDate);
    setGradingScale(preset.gradingScale);
    setPassingPercent(preset.passingPercent);
    setTermsConfig(preset.termsConfig.map((t) => ({ ...t })));
    setHolidays(preset.holidays.map((h) => ({ ...h })));
  };

  useEffect(() => {
    academyApi
      .getCalendarPresets()
      .then((list) => {
        setPresets(list);
        if (list.length > 0 && termsConfig.length === 0) {
          applyPresetValues(list[0]);
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cargar configuración guardada para el aula u organización seleccionada
  useEffect(() => {
    if (!selectedTargetId || presets.length === 0) return;
    setFeedback(null);
    academyApi
      .getCalendarConfig(
        mode === 'classroom'
          ? { classroomId: selectedTargetId }
          : { organizationId: selectedTargetId },
      )
      .then((existing) => {
        if (existing) {
          setCountryPreset(existing.countryPreset);
          setModality(existing.modality);
          setName(existing.name);
          setStartDate(existing.startDate);
          setEndDate(existing.endDate);
          setGradingScale(existing.gradingScale);
          setPassingPercent(existing.passingPercent);
          setTermsConfig(existing.termsConfig || []);
          setHolidays(existing.holidays || []);
        } else {
          const defaultPreset = presets.find((p) => p.code === 'VE_MPPE') || presets[0];
          if (defaultPreset) applyPresetValues(defaultPreset);
        }
      })
      .catch(() => {});
  }, [selectedTargetId, mode, presets]);

  const handlePresetChange = (code: CountryPresetCode) => {
    const found = presets.find((p) => p.code === code);
    if (found) applyPresetValues(found);
  };

  const handleVacationWeeksQuick = (weeks: number) => {
    const newEnd = addDaysIso(startDate, weeks * 7 - 1);
    setCountryPreset('VACATION_INTENSIVE');
    setModality('VACATION_INTENSIVE');
    setName(`Plan Vacacional STEM Intensivo (${weeks} Semanas)`);
    setEndDate(newEnd);
    setTermsConfig([
      {
        name: `Corte Único Intensivo (${weeks} Sem.)`,
        startDate,
        endDate: newEnd,
        fromLesson: 1,
        toLesson: totalLessons,
      },
    ]);
    setHolidays([]);
  };

  const handleAutoDistribute = () => {
    if (termsConfig.length === 0) return;
    const base = Math.floor(totalLessons / termsConfig.length);
    let rem = totalLessons % termsConfig.length;
    let cursor = 1;
    const next = termsConfig.map((t) => {
      const count = Math.max(1, base + (rem > 0 ? 1 : 0));
      if (rem > 0) rem--;
      const fromLesson = Math.min(cursor, totalLessons);
      const toLesson = Math.min(cursor + count - 1, totalLessons);
      cursor = toLesson + 1;
      return { ...t, fromLesson, toLesson };
    });
    setTermsConfig(next);
  };

  const effectiveWeeks = useMemo(
    () => calcEffectiveWeeks(startDate, endDate, holidays),
    [startDate, endDate, holidays],
  );
  const lessonsPerWeek = useMemo(
    () => Math.round((totalLessons / effectiveWeeks) * 100) / 100,
    [totalLessons, effectiveWeeks],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId) {
      setFeedback({
        type: 'error',
        text:
          mode === 'classroom'
            ? 'Crea o selecciona un aula primero.'
            : 'Registra o selecciona un colegio primero.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const saved = await academyApi.saveCalendarConfig({
        ...(mode === 'classroom'
          ? { classroomId: selectedTargetId }
          : { organizationId: selectedTargetId }),
        name,
        countryPreset,
        modality,
        startDate,
        endDate,
        totalWeeks: effectiveWeeks,
        gradingScale,
        passingPercent,
        termsConfig,
        holidays,
        totalLessons,
      });
      setFeedback({
        type: 'success',
        text: `Calendario "${saved.name}" guardado. Dosificación activa: ${saved.lessonsPerWeek} lecciones/semana en ${saved.effectiveWeeks} semanas efectivas.`,
      });
      onSaved?.(saved);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo guardar el calendario.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={26} />
      </Box>
    );
  }

  return (
    <Paper
      component="form"
      onSubmit={handleSave}
      sx={{
        p: 3,
        borderRadius: 3.5,
        border: '1px solid rgba(0, 245, 212, 0.28)',
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <CalendarMonthRoundedIcon color="primary" sx={{ fontSize: 32 }} />
          <Box>
            <Typography variant="h6" fontWeight={900}>
              Motor de Calendarios Escolares Normativos y Dosificación Adaptativa
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Adapta las {totalLessons} lecciones y la escala de notas al calendario oficial de tu país o a un Plan Vacacional Intensivo.
            </Typography>
          </Box>
        </Box>

        {targets.length > 0 && (
          <FormControl size="small" sx={{ minWidth: 240 }}>
            <InputLabel>{mode === 'classroom' ? 'Aula a Configurar' : 'Colegio / Organización'}</InputLabel>
            <Select
              value={selectedTargetId}
              label={mode === 'classroom' ? 'Aula a Configurar' : 'Colegio / Organización'}
              onChange={(e) => setSelectedTargetId(e.target.value)}
            >
              {targets.map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </Box>

      {targets.length === 0 && (
        <Alert severity="info">
          {mode === 'classroom'
            ? 'Crea primero un aula en el panel de abajo para vincularle un calendario normativo o plan vacacional.'
            : 'Registra primero un colegio en la pestaña "Colegios y Clientes" para configurarle su calendario escolar.'}
        </Alert>
      )}

      {feedback && <Alert severity={feedback.type}>{feedback.text}</Alert>}

      {/* Selector de Preset Normativo + Plan Vacacional Rápido */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <FormControl fullWidth size="small">
            <InputLabel>Preset Normativo por País / Modalidad</InputLabel>
            <Select
              value={countryPreset}
              label="Preset Normativo por País / Modalidad"
              onChange={(e) => handlePresetChange(e.target.value as CountryPresetCode)}
            >
              {presets.map((p) => (
                <MenuItem key={p.code} value={p.code}>
                  {p.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            size="small"
            label="Nombre del Período / Plan"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Grid>

        {modality === 'VACATION_INTENSIVE' && (
          <Grid item xs={12}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="caption" fontWeight={800} color="secondary">
                Duración rápida de Plan Vacacional:
              </Typography>
              {[
                { label: '1 Mes (4 semanas)', w: 4 },
                { label: '6 Semanas', w: 6 },
                { label: '2 Meses (8 semanas)', w: 8 },
              ].map((opt) => (
                <Chip
                  key={opt.w}
                  label={opt.label}
                  clickable
                  size="small"
                  color="secondary"
                  variant="outlined"
                  onClick={() => handleVacationWeeksQuick(opt.w)}
                />
              ))}
            </Box>
          </Grid>
        )}

        <Grid item xs={12} sm={6} md={3}>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="Fecha de Inicio"
            InputLabelProps={{ shrink: true }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="Fecha de Fin"
            InputLabelProps={{ shrink: true }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </Grid>
        <Grid item xs={12} sm={8} md={4}>
          <FormControl fullWidth size="small">
            <InputLabel>Escala Legal de Calificación</InputLabel>
            <Select
              value={gradingScale}
              label="Escala Legal de Calificación"
              onChange={(e) => setGradingScale(e.target.value as GradingScaleCode)}
            >
              {(Object.keys(SCALE_LABELS) as GradingScaleCode[]).map((code) => (
                <MenuItem key={code} value={code}>
                  {SCALE_LABELS[code]}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={4} md={2}>
          <TextField
            fullWidth
            size="small"
            type="number"
            label="Mín. Aprobar (%)"
            inputProps={{ min: 10, max: 100 }}
            value={passingPercent}
            onChange={(e) => setPassingPercent(Number(e.target.value))}
          />
        </Grid>
      </Grid>

      {/* Vista Previa Automática de Dosificación */}
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          borderRadius: 2.5,
          borderColor: 'rgba(0, 245, 212, 0.35)',
          backgroundColor: 'rgba(0, 245, 212, 0.06)',
        }}
      >
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={6} sm={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Semanas Efectivas
            </Typography>
            <Typography variant="h6" fontWeight={900} color="primary">
              {effectiveWeeks} sem.
            </Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Ritmo Sugerido
            </Typography>
            <Typography variant="h6" fontWeight={900} color="secondary">
              {lessonsPerWeek} lecc./sem
            </Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Nota Mín. Legal
            </Typography>
            <Typography variant="h6" fontWeight={900} sx={{ color: '#00FF87' }}>
              {formatPassingPreview(gradingScale, passingPercent)}
            </Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography variant="caption" color="text.secondary" display="block">
              Cortes / Lapsos
            </Typography>
            <Typography variant="h6" fontWeight={900}>
              {termsConfig.length} corte(s)
            </Typography>
          </Grid>
        </Grid>
      </Paper>

      {/* Cortes / Lapsos y Distribución de Lecciones */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25, flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle2" fontWeight={800}>
            Cortes Evaluativos / Lapsos y Asignación de Lecciones (1–{totalLessons})
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              color="primary"
              startIcon={<AutoFixHighRoundedIcon />}
              onClick={handleAutoDistribute}
            >
              Distribuir Lecciones Automáticamente
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={<AddRoundedIcon />}
              onClick={() =>
                setTermsConfig((prev) => [
                  ...prev,
                  {
                    name: `Corte ${prev.length + 1}`,
                    startDate,
                    endDate,
                    fromLesson: Math.min(totalLessons, (prev[prev.length - 1]?.toLesson || 0) + 1),
                    toLesson: totalLessons,
                  },
                ])
              }
            >
              Añadir Lapso
            </Button>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {termsConfig.map((term, idx) => (
            <Paper key={idx} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
              <Grid container spacing={1.25} alignItems="center">
                <Grid item xs={12} sm={3}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Nombre del Corte"
                    value={term.name}
                    onChange={(e) =>
                      setTermsConfig((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={6} sm={2.5}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Inicio"
                    InputLabelProps={{ shrink: true }}
                    value={term.startDate}
                    onChange={(e) =>
                      setTermsConfig((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, startDate: e.target.value } : item)),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={6} sm={2.5}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Fin"
                    InputLabelProps={{ shrink: true }}
                    value={term.endDate}
                    onChange={(e) =>
                      setTermsConfig((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, endDate: e.target.value } : item)),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={5} sm={1.5}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label="Desde L#"
                    inputProps={{ min: 1, max: totalLessons }}
                    value={term.fromLesson}
                    onChange={(e) =>
                      setTermsConfig((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, fromLesson: Number(e.target.value) } : item,
                        ),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={5} sm={1.5}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label="Hasta L#"
                    inputProps={{ min: 1, max: totalLessons }}
                    value={term.toLesson}
                    onChange={(e) =>
                      setTermsConfig((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, toLesson: Number(e.target.value) } : item,
                        ),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={2} sm={1} sx={{ textAlign: 'right' }}>
                  <IconButton
                    size="small"
                    color="error"
                    disabled={termsConfig.length <= 1}
                    onClick={() => setTermsConfig((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Grid>
              </Grid>
            </Paper>
          ))}
        </Box>
      </Box>

      {/* Recesos / Días No Laborables */}
      <Divider />
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="caption" fontWeight={800} color="text.secondary">
            Recesos y Días No Laborables ({holidays.length}) — se descuentan automáticamente de las semanas efectivas
          </Typography>
          <Button
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() =>
              setHolidays((prev) => [
                ...prev,
                { name: 'Receso Escolar', startDate, endDate: addDaysIso(startDate, 5) },
              ])
            }
          >
            Añadir Receso
          </Button>
        </Box>

        {holidays.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {holidays.map((h, idx) => (
              <Grid container spacing={1} alignItems="center" key={idx}>
                <Grid item xs={12} sm={5}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Motivo"
                    value={h.name}
                    onChange={(e) =>
                      setHolidays((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={5} sm={3}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Inicio"
                    InputLabelProps={{ shrink: true }}
                    value={h.startDate}
                    onChange={(e) =>
                      setHolidays((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, startDate: e.target.value } : item)),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={5} sm={3}>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    label="Fin"
                    InputLabelProps={{ shrink: true }}
                    value={h.endDate}
                    onChange={(e) =>
                      setHolidays((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, endDate: e.target.value } : item)),
                      )
                    }
                  />
                </Grid>
                <Grid item xs={2} sm={1} sx={{ textAlign: 'right' }}>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setHolidays((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Grid>
              </Grid>
            ))}
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          type="submit"
          variant="contained"
          color="success"
          size="large"
          disabled={saving || !selectedTargetId}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveRoundedIcon />}
        >
          {saving ? 'Guardando Calendario...' : 'Guardar Configuración de Calendario'}
        </Button>
      </Box>
    </Paper>
  );
};
