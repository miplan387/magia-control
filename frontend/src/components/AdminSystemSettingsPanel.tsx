import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import PaletteRoundedIcon from '@mui/icons-material/PaletteRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import OndemandVideoRoundedIcon from '@mui/icons-material/OndemandVideoRounded';
import SmartToyRoundedIcon from '@mui/icons-material/SmartToyRounded';
import MonetizationOnRoundedIcon from '@mui/icons-material/MonetizationOnRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import {
  academyApi,
  billingApi,
  systemSettingsApi,
} from '../lib/api';
import type {
  BillingPlan,
  CourseDefinition,
  CourseLesson,
  SystemHealthSummary,
  SystemSettingItem,
} from '../lib/api';
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
} from '../lib/mediaHelpers';
import { AdminHardwareModulesPanel } from './AdminHardwareModulesPanel';

interface AdminSystemSettingsPanelProps {
  courses: CourseDefinition[];
  onCoursesChanged: () => void;
  onNotify: (msg: string) => void;
}

interface MediaDraft {
  lessonId: string;
  lessonTitle: string;
  videoUrl: string;
  videoDuration: string;
  wokwiUrl: string;
  simulideUrl: string;
  guidePdfUrl: string;
}

interface PlanDraft {
  id: string;
  name: string;
  price: number;
  stripePriceId: string;
  tagline: string;
  annualPrice: string;
  seats: string;
  itemsText: string;
}

export const AdminSystemSettingsPanel: React.FC<AdminSystemSettingsPanelProps> = ({
  courses,
  onCoursesChanged,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [settings, setSettings] = useState<SystemSettingItem[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [health, setHealth] = useState<SystemHealthSummary | null>(null);
  const [plans, setPlans] = useState<BillingPlan[]>([]);

  // Tab 3: Multimedia por Lección
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [mediaDraft, setMediaDraft] = useState<MediaDraft | null>(null);
  const [savingMedia, setSavingMedia] = useState(false);
  const [previewVideoId, setPreviewVideoId] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  // Tab 5: Edición de Plan
  const [planDraft, setPlanDraft] = useState<PlanDraft | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, plansRes] = await Promise.all([
        systemSettingsApi.adminGet(),
        billingApi.getPlans().catch(() => []),
      ]);
      setSettings(settingsRes.items);
      const valMap: Record<string, string> = {};
      settingsRes.items.forEach((s) => {
        valMap[s.key] = s.value;
      });
      setValues(valMap);
      setHealth(settingsRes.health);
      setPlans(plansRes);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las configuraciones del sistema.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!selectedCourseId && courses.length > 0) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0] || null,
    [courses, selectedCourseId],
  );

  const settingsByCategory = (cat: string) =>
    settings.filter((s) => s.category === cat && s.key !== 'ide.customHardwareModules');

  const handleSaveCustomHardwareModules = async (nextJson: string) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await systemSettingsApi.adminUpdate([
        { key: 'ide.customHardwareModules', value: nextJson },
      ]);
      setSettings(updated.items);
      setValues((prev) => ({ ...prev, 'ide.customHardwareModules': nextJson }));
      setHealth(updated.health);
      onNotify('Catálogo de módulos comerciales del IDE actualizado en tiempo real.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar módulos comerciales.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategory = async (category: string) => {
    setSaving(true);
    setError(null);
    try {
      const catItems = settingsByCategory(category);
      const updates = catItems.map((item) => ({
        key: item.key,
        value: values[item.key] ?? item.value,
      }));
      const updated = await systemSettingsApi.adminUpdate(updates);
      setSettings(updated.items);
      setHealth(updated.health);
      onNotify(`Configuraciones de "${category}" guardadas y activas en tiempo real.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar configuraciones.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearAiCache = async () => {
    setSaving(true);
    try {
      const res = await systemSettingsApi.adminClearAiCache();
      onNotify(`Caché de IA limpiada (${res.deletedCount} registros eliminados).`);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al limpiar caché IA.');
    } finally {
      setSaving(false);
    }
  };

  const openMediaEditor = (lesson: CourseLesson) => {
    setMediaDraft({
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      videoUrl: lesson.videoUrl || '',
      videoDuration: lesson.videoDuration || '',
      wokwiUrl: lesson.wokwiUrl || '',
      simulideUrl: lesson.simulideUrl || '',
      guidePdfUrl: lesson.guidePdfUrl || '',
    });
  };

  const handleSaveMedia = async () => {
    if (!mediaDraft) return;
    setSavingMedia(true);
    setError(null);
    try {
      await academyApi.adminUpdateLessonMedia(mediaDraft.lessonId, {
        videoUrl: mediaDraft.videoUrl.trim() || '',
        videoDuration: mediaDraft.videoDuration.trim() || '',
        wokwiUrl: mediaDraft.wokwiUrl.trim() || '',
        simulideUrl: mediaDraft.simulideUrl.trim() || '',
        guidePdfUrl: mediaDraft.guidePdfUrl.trim() || '',
      });
      setMediaDraft(null);
      onNotify(`Multimedia actualizada para "${mediaDraft.lessonTitle}".`);
      onCoursesChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al guardar enlaces multimedia.');
    } finally {
      setSavingMedia(false);
    }
  };

  const openPlanEditor = (plan: BillingPlan) => {
    setPlanDraft({
      id: plan.id,
      name: plan.name,
      price: plan.price,
      stripePriceId: plan.stripePriceId || '',
      tagline: plan.features?.tagline || '',
      annualPrice: plan.features?.annualPrice ? String(plan.features.annualPrice) : '',
      seats: plan.features?.seats ? String(plan.features.seats) : '',
      itemsText: (plan.features?.items || []).join('\n'),
    });
  };

  const handleSavePlan = async () => {
    if (!planDraft) return;
    setSavingPlan(true);
    setError(null);
    try {
      const updated = await systemSettingsApi.adminUpdatePlan(planDraft.id, {
        name: planDraft.name,
        price: Number(planDraft.price),
        stripePriceId: planDraft.stripePriceId.trim() || null,
        tagline: planDraft.tagline,
        annualPrice: planDraft.annualPrice.trim() ? Number(planDraft.annualPrice) : null,
        seats: planDraft.seats.trim() ? Number(planDraft.seats) : null,
        items: planDraft.itemsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      });
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setPlanDraft(null);
      onNotify(`Plan "${updated.name}" actualizado en PostgreSQL.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al actualizar el plan.');
    } finally {
      setSavingPlan(false);
    }
  };

  const renderSettingField = (item: SystemSettingItem) => {
    const val = values[item.key] ?? item.value;

    if (item.valueType === 'BOOLEAN') {
      const checked = val === 'true' || val === '1';
      return (
        <Paper
          key={item.key}
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: checked ? 'rgba(0, 245, 212, 0.4)' : 'divider',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="subtitle2" fontWeight={800}>
              {item.label}
            </Typography>
            {item.description && (
              <Typography variant="caption" color="text.secondary">
                {item.description}
              </Typography>
            )}
          </Box>
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Switch
                color="primary"
                checked={checked}
                onChange={(_, next) =>
                  setValues((prev) => ({ ...prev, [item.key]: next ? 'true' : 'false' }))
                }
              />
            }
            label={checked ? 'Activo' : 'Inactivo'}
          />
        </Paper>
      );
    }

    return (
      <TextField
        key={item.key}
        fullWidth
        size="small"
        type={item.valueType === 'NUMBER' ? 'number' : 'text'}
        label={item.label}
        helperText={item.description || item.key}
        value={val}
        onChange={(e) => setValues((prev) => ({ ...prev, [item.key]: e.target.value }))}
      />
    );
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  const draftVideoId = mediaDraft ? extractYouTubeVideoId(mediaDraft.videoUrl) : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h6" fontWeight={900}>
          Centro de Configuraciones Generales y Multimedia
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Administra identidad, reglas académicas, enlaces YouTube/Wokwi/SimulIDE por lección, límites de MagIA y precios comerciales sin tocar código.
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2.5 }}>
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', borderColor: 'rgba(0,245,212,0.28)' }}>
        <Tabs
          value={subTab}
          onChange={(_, v) => setSubTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1.5 }}
        >
          <Tab icon={<PaletteRoundedIcon />} iconPosition="start" label="1. Identidad y Portada" />
          <Tab icon={<SchoolRoundedIcon />} iconPosition="start" label="2. Reglas Académicas" />
          <Tab icon={<OndemandVideoRoundedIcon />} iconPosition="start" label="3. Multimedia y Simuladores" />
          <Tab icon={<SmartToyRoundedIcon />} iconPosition="start" label="4. IA MagIA y Estado" />
          <Tab icon={<MonetizationOnRoundedIcon />} iconPosition="start" label="5. Planes y Precios" />
          <Tab icon={<MemoryRoundedIcon />} iconPosition="start" label="6. Módulos Comerciales IDE" />
        </Tabs>

        <Box sx={{ p: { xs: 2, md: 3 } }}>
          {/* TAB 1: IDENTIDAD Y PORTADA */}
          {subTab === 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {settingsByCategory('GENERAL').map(renderSettingField)}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<SaveRoundedIcon />}
                  disabled={saving}
                  onClick={() => handleSaveCategory('GENERAL')}
                >
                  {saving ? 'Guardando...' : 'Guardar Identidad y Portada'}
                </Button>
              </Box>
            </Box>
          )}

          {/* TAB 2: REGLAS ACADÉMICAS */}
          {subTab === 1 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert severity="info" sx={{ borderRadius: 2.5 }}>
                Estos valores se aplican dinámicamente a todos los estudiantes independientes. Si un colegio o aula tiene un Calendario Escolar Normativo configurado, su escala y umbral institucional tienen prioridad.
              </Alert>
              {settingsByCategory('ACADEMY').map(renderSettingField)}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<SaveRoundedIcon />}
                  disabled={saving}
                  onClick={() => handleSaveCategory('ACADEMY')}
                >
                  {saving ? 'Guardando...' : 'Guardar Reglas Académicas'}
                </Button>
              </Box>
            </Box>
          )}

          {/* TAB 3: MULTIMEDIA Y SIMULADORES POR LECCIÓN */}
          {subTab === 2 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                <FormControl size="small" sx={{ minWidth: 320 }}>
                  <InputLabel>Seleccionar Curso</InputLabel>
                  <Select
                    label="Seleccionar Curso"
                    value={selectedCourse?.id || ''}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                  >
                    {courses.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.title} ({c.lessons.length} lecciones)
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Typography variant="caption" color="text.secondary">
                  Soporta YouTube (<code>watch?v=</code>, <code>youtu.be/</code>, <code>shorts/</code> o ID), Wokwi (<code>https://wokwi.com/...</code>), SimulIDE (<code>.sim1</code>) y Guías PDF HTTPS.
                </Typography>
              </Box>

              {selectedCourse && (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>#</TableCell>
                        <TableCell>Lección</TableCell>
                        <TableCell>Estado Multimedia</TableCell>
                        <TableCell align="right">Acciones</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {selectedCourse.lessons.map((lesson, idx) => {
                        const vid = extractYouTubeVideoId(lesson.videoUrl);
                        return (
                          <TableRow key={lesson.id} hover>
                            <TableCell sx={{ fontWeight: 800 }}>{idx + 1}</TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={700}>
                                {lesson.title}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                ID: <code>{lesson.id}</code>
                                {lesson.videoDuration ? ` · Video ${lesson.videoDuration}` : ''}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                                <Chip
                                  size="small"
                                  label={vid ? 'Con Video' : 'Sin Video'}
                                  color={vid ? 'success' : 'default'}
                                  variant={vid ? 'filled' : 'outlined'}
                                />
                                {lesson.wokwiUrl && (
                                  <Chip size="small" label="Con Wokwi" color="secondary" />
                                )}
                                {lesson.simulideUrl && (
                                  <Chip size="small" label="Con SimulIDE" color="primary" />
                                )}
                                {lesson.guidePdfUrl && (
                                  <Chip size="small" label="Con PDF" color="info" />
                                )}
                              </Box>
                            </TableCell>
                            <TableCell align="right">
                              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                {vid && (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="success"
                                    startIcon={<PlayArrowRoundedIcon />}
                                    onClick={() => {
                                      setPreviewVideoId(vid);
                                      setPreviewTitle(lesson.title);
                                    }}
                                  >
                                    Probar
                                  </Button>
                                )}
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="primary"
                                  startIcon={<EditRoundedIcon />}
                                  onClick={() => openMediaEditor(lesson)}
                                >
                                  Configurar
                                </Button>
                              </Box>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          )}

          {/* TAB 4: IA MAGIA Y ESTADO DEL SISTEMA */}
          {subTab === 3 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Grid container spacing={2}>
                {[
                  { label: 'PostgreSQL (Base de Datos)', ok: Boolean(health?.databaseConnected) },
                  { label: 'Google Gemini API', ok: Boolean(health?.geminiConfigured) },
                  { label: 'OpenAI API', ok: Boolean(health?.openaiConfigured) },
                  { label: 'Stripe Pagos', ok: Boolean(health?.stripeConfigured) },
                ].map((svc) => (
                  <Grid item xs={12} sm={6} md={3} key={svc.label}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2,
                        borderRadius: 2.5,
                        borderColor: svc.ok ? 'rgba(0, 255, 135, 0.45)' : 'rgba(245, 158, 11, 0.4)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.75,
                      }}
                    >
                      <Typography variant="caption" fontWeight={700} color="text.secondary">
                        {svc.label}
                      </Typography>
                      <Chip
                        size="small"
                        icon={svc.ok ? <CheckCircleRoundedIcon /> : <CancelRoundedIcon />}
                        label={svc.ok ? 'Configurado / Activo' : 'Modo Local / Sin Clave'}
                        color={svc.ok ? 'success' : 'warning'}
                        sx={{ fontWeight: 800, alignSelf: 'flex-start' }}
                      />
                    </Paper>
                  </Grid>
                ))}
              </Grid>

              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  borderColor: 'rgba(255, 0, 229, 0.35)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography variant="subtitle2" fontWeight={800}>
                    Caché de Respuestas Teóricas (AiCache)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Entradas almacenadas: <strong>{health?.aiCacheEntries ?? 0}</strong> · Aciertos ahorrados: <strong>{health?.aiCacheTotalHits ?? 0}</strong>
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteSweepRoundedIcon />}
                  disabled={saving}
                  onClick={handleClearAiCache}
                >
                  Limpiar Caché de Respuestas IA
                </Button>
              </Paper>

              <Divider />
              {settingsByCategory('AI').map(renderSettingField)}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<SaveRoundedIcon />}
                  disabled={saving}
                  onClick={() => handleSaveCategory('AI')}
                >
                  {saving ? 'Guardando...' : 'Guardar Configuración de IA'}
                </Button>
              </Box>
            </Box>
          )}

          {/* TAB 5: PLANES Y PRECIOS */}
          {subTab === 4 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={800}>
                Parámetros Comerciales Globales
              </Typography>
              <Grid container spacing={2}>
                {settingsByCategory('BILLING').map((item) => (
                  <Grid item xs={12} md={4} key={item.key}>
                    {renderSettingField(item)}
                  </Grid>
                ))}
              </Grid>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<SaveRoundedIcon />}
                  disabled={saving}
                  onClick={() => handleSaveCategory('BILLING')}
                >
                  {saving ? 'Guardando...' : 'Guardar Datos Comerciales'}
                </Button>
              </Box>

              <Divider />
              <Typography variant="subtitle1" fontWeight={800}>
                Catálogo de Planes B2C y B2B (Tabla Plan)
              </Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Plan</TableCell>
                      <TableCell>Precio Base</TableCell>
                      <TableCell>Anual / Cupos</TableCell>
                      <TableCell>Stripe Price ID</TableCell>
                      <TableCell align="right">Editar</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {plans.map((plan) => (
                      <TableRow key={plan.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={800}>
                            {plan.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {plan.features?.tagline || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 800, color: '#00FF87' }}>
                          ${plan.price} {values['billing.currency'] || 'USD'}
                        </TableCell>
                        <TableCell>
                          {plan.features?.annualPrice ? `$${plan.features.annualPrice}/año` : ''}
                          {plan.features?.seats ? ` · ${plan.features.seats} cupos` : ''}
                          {!plan.features?.annualPrice && !plan.features?.seats ? '—' : ''}
                        </TableCell>
                        <TableCell>
                          <code>{plan.stripePriceId || 'Sandbox'}</code>
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<EditRoundedIcon />}
                            onClick={() => openPlanEditor(plan)}
                          >
                            Editar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* TAB 6: MÓDULOS COMERCIALES DEL IDE */}
          {subTab === 5 && (
            <AdminHardwareModulesPanel
              rawJsonValue={values['ide.customHardwareModules'] || '[]'}
              saving={saving}
              onSaveCustomModulesJson={handleSaveCustomHardwareModules}
            />
          )}
        </Box>
      </Paper>

      {/* Modal Editor Multimedia por Lección */}
      <Dialog open={Boolean(mediaDraft)} onClose={() => setMediaDraft(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={800}>
          Multimedia y Simuladores · {mediaDraft?.lessonTitle}
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={8}>
              <TextField
                fullWidth
                size="small"
                label="URL o ID de YouTube"
                placeholder="https://youtu.be/dQw4w9WgXcQ o ID de 11 caracteres"
                value={mediaDraft?.videoUrl || ''}
                onChange={(e) =>
                  setMediaDraft((p) => (p ? { ...p, videoUrl: e.target.value } : null))
                }
                helperText={
                  mediaDraft?.videoUrl.trim()
                    ? draftVideoId
                      ? `ID detectado: ${draftVideoId}`
                      : 'Enlace o ID de YouTube no reconocido'
                    : 'Déjalo vacío para quitar el video.'
                }
                error={Boolean(mediaDraft?.videoUrl.trim() && !draftVideoId)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                label="Duración (opcional)"
                placeholder="ej. 4:35"
                value={mediaDraft?.videoDuration || ''}
                onChange={(e) =>
                  setMediaDraft((p) => (p ? { ...p, videoDuration: e.target.value } : null))
                }
              />
            </Grid>
          </Grid>

          {draftVideoId && (
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                borderRadius: 2.5,
                borderColor: 'rgba(0, 245, 212, 0.45)',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <Box
                component="img"
                src={getYouTubeThumbnailUrl(draftVideoId)}
                alt="Miniatura YouTube"
                sx={{ width: 128, height: 72, objectFit: 'cover', borderRadius: 1.5 }}
              />
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="caption" fontWeight={800} color="primary" display="block">
                  Miniatura HD Lista
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  color="success"
                  startIcon={<PlayArrowRoundedIcon />}
                  sx={{ mt: 0.75 }}
                  onClick={() => {
                    setPreviewVideoId(draftVideoId);
                    setPreviewTitle(mediaDraft?.lessonTitle || 'Vista Previa');
                  }}
                >
                  Probar Reproducción
                </Button>
              </Box>
            </Paper>
          )}

          <TextField
            fullWidth
            size="small"
            label="URL Proyecto Wokwi (https://wokwi.com/...)"
            placeholder="https://wokwi.com/projects/..."
            value={mediaDraft?.wokwiUrl || ''}
            onChange={(e) =>
              setMediaDraft((p) => (p ? { ...p, wokwiUrl: e.target.value } : null))
            }
          />
          <TextField
            fullWidth
            size="small"
            label="URL Archivo SimulIDE (.sim1 HTTPS)"
            placeholder="https://.../circuito.sim1"
            value={mediaDraft?.simulideUrl || ''}
            onChange={(e) =>
              setMediaDraft((p) => (p ? { ...p, simulideUrl: e.target.value } : null))
            }
          />
          <TextField
            fullWidth
            size="small"
            label="URL Guía PDF Opcional (HTTPS)"
            placeholder="https://.../guia-leccion.pdf"
            value={mediaDraft?.guidePdfUrl || ''}
            onChange={(e) =>
              setMediaDraft((p) => (p ? { ...p, guidePdfUrl: e.target.value } : null))
            }
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setMediaDraft(null)}>Cancelar</Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveRoundedIcon />}
            disabled={savingMedia || Boolean(mediaDraft?.videoUrl.trim() && !draftVideoId)}
            onClick={handleSaveMedia}
          >
            {savingMedia ? 'Guardando...' : 'Guardar Multimedia'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal Vista Previa YouTube (youtube-nocookie.com) */}
      <Dialog open={Boolean(previewVideoId)} onClose={() => setPreviewVideoId(null)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={800}>Vista Previa · {previewTitle}</DialogTitle>
        <DialogContent>
          {previewVideoId && (
            <Box
              sx={{
                position: 'relative',
                width: '100%',
                paddingTop: '56.25%',
                borderRadius: 2,
                overflow: 'hidden',
                border: '1px solid rgba(0,245,212,0.5)',
              }}
            >
              <iframe
                src={getYouTubeEmbedUrl(previewVideoId)}
                title={`Vista previa ${previewTitle}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewVideoId(null)}>Cerrar</Button>
        </DialogActions>
      </Dialog>

      {/* Modal Editor de Plan B2C/B2B */}
      <Dialog open={Boolean(planDraft)} onClose={() => setPlanDraft(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={800}>Editar Plan Comercial · {planDraft?.name}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, pt: 1 }}>
          <TextField
            size="small"
            label="Nombre del Plan"
            value={planDraft?.name || ''}
            onChange={(e) => setPlanDraft((p) => (p ? { ...p, name: e.target.value } : null))}
          />
          <Grid container spacing={1.5}>
            <Grid item xs={4}>
              <TextField
                size="small"
                fullWidth
                type="number"
                label="Precio Base"
                value={planDraft?.price ?? 0}
                onChange={(e) =>
                  setPlanDraft((p) => (p ? { ...p, price: Number(e.target.value) } : null))
                }
              />
            </Grid>
            <Grid item xs={4}>
              <TextField
                size="small"
                fullWidth
                type="number"
                label="Precio Anual"
                value={planDraft?.annualPrice || ''}
                onChange={(e) =>
                  setPlanDraft((p) => (p ? { ...p, annualPrice: e.target.value } : null))
                }
              />
            </Grid>
            <Grid item xs={4}>
              <TextField
                size="small"
                fullWidth
                type="number"
                label="Cupos (B2B)"
                value={planDraft?.seats || ''}
                onChange={(e) =>
                  setPlanDraft((p) => (p ? { ...p, seats: e.target.value } : null))
                }
              />
            </Grid>
          </Grid>
          <TextField
            size="small"
            label="Stripe Price ID (opcional)"
            placeholder="price_123..."
            value={planDraft?.stripePriceId || ''}
            onChange={(e) =>
              setPlanDraft((p) => (p ? { ...p, stripePriceId: e.target.value } : null))
            }
          />
          <TextField
            size="small"
            label="Descripción corta (Tagline)"
            value={planDraft?.tagline || ''}
            onChange={(e) => setPlanDraft((p) => (p ? { ...p, tagline: e.target.value } : null))}
          />
          <TextField
            size="small"
            multiline
            rows={4}
            label="Beneficios (uno por línea)"
            value={planDraft?.itemsText || ''}
            onChange={(e) =>
              setPlanDraft((p) => (p ? { ...p, itemsText: e.target.value } : null))
            }
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setPlanDraft(null)}>Cancelar</Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveRoundedIcon />}
            disabled={savingPlan}
            onClick={handleSavePlan}
          >
            {savingPlan ? 'Guardando...' : 'Guardar Plan'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
