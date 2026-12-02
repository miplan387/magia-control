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
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import OndemandVideoRoundedIcon from '@mui/icons-material/OndemandVideoRounded';
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded';
import QuizRoundedIcon from '@mui/icons-material/QuizRounded';
import { academyApi } from '../../lib/api';
import type { CourseLesson, LessonResourceItem } from '../../lib/api';
import { DEMO_PRACTICE_VIDEO_URL, parseVideoSource } from '../../lib/academy/evaluationEngine';
import { getYouTubeThumbnailUrl } from '../../lib/mediaHelpers';

interface EditableQuestion {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface AdminLessonManagerModalProps {
  open: boolean;
  courseId: string;
  courseTitle: string;
  lesson: CourseLesson | null; // null = crear nueva lección
  onClose: () => void;
  onSaved: (savedLesson: CourseLesson, mode: 'created' | 'updated') => void;
  onDeleted?: (deletedLessonId: string) => void;
}

const LAB_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Ninguno (solo teoría + reto)' },
  { value: 'closed-circuit', label: 'Circuito Cerrado (LED + Fuente)' },
  { value: 'resistor-color', label: 'Código de Colores de Resistencias' },
  { value: 'series-parallel', label: 'Circuitos Serie y Paralelo' },
  { value: 'multimeter', label: 'Multímetro y Protoboard' },
  { value: 'transistor-relay', label: 'Transistor y Relé' },
  { value: 'digital-pwm', label: 'Señales Digitales y PWM' },
  { value: 'creative-light-games', label: 'Creative Lab: Juegos de Luces' },
  { value: 'creative-agro-iot', label: 'Creative Lab: Agro / Smart Home IoT' },
  { value: 'creative-prosthetics-emg', label: 'Creative Lab: Prótesis EMG' },
  { value: 'creative-drone-pid', label: 'Creative Lab: Control PID de Dron' },
  { value: 'creative-vision-arm', label: 'Creative Lab: Visión + Brazo Robótico' },
  { value: 'creative-biomed-ecg', label: 'Creative Lab: Biomédica ECG' },
  { value: 'creative-industrial-pid', label: 'Creative Lab: Control PID Industrial' },
];

function createEmptyQuestion(): EditableQuestion {
  return {
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
  };
}

export const AdminLessonManagerModal: React.FC<AdminLessonManagerModalProps> = ({
  open,
  courseId,
  courseTitle,
  lesson,
  onClose,
  onSaved,
  onDeleted,
}) => {
  const isEditing = Boolean(lesson);
  const [modalTab, setModalTab] = useState<'general' | 'media' | 'lab' | 'quiz'>('general');

  // Campos generales y teoría
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [durationMin, setDurationMin] = useState(6);
  const [xpReward, setXpReward] = useState(50);
  const [isPremium, setIsPremium] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [theoryBlocks, setTheoryBlocks] = useState<string[]>(['']);

  // Multimedia y recursos extra (imágenes, videos, PDFs, simulaciones)
  const [videoUrl, setVideoUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState('');
  const [guidePdfUrl, setGuidePdfUrl] = useState('');
  const [wokwiUrl, setWokwiUrl] = useState('');
  const [simulideUrl, setSimulideUrl] = useState('');
  const [resources, setResources] = useState<LessonResourceItem[]>([]);

  // Laboratorio interactivo / herramienta vinculada
  const [labType, setLabType] = useState('');
  const [labToolName, setLabToolName] = useState('');
  const [labToolType, setLabToolType] = useState<'internal' | 'external'>('internal');
  const [labToolUrl, setLabToolUrl] = useState('');
  const [labToolInstructions, setLabToolInstructions] = useState('');

  // Preguntas de Quiz
  const [questions, setQuestions] = useState<EditableQuestion[]>([]);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setModalTab('general');
    setErrorMsg(null);
    if (lesson) {
      setTitle(lesson.title || '');
      setSummary(lesson.summary || '');
      setDurationMin(lesson.durationMin || 6);
      setXpReward(lesson.xpReward || 50);
      setIsPremium(Boolean(lesson.isPremium));
      setIsPublished(lesson.isPublished !== false);
      setTheoryBlocks(lesson.theoryBlocks?.length ? [...lesson.theoryBlocks] : ['']);
      setVideoUrl(lesson.videoUrl || '');
      setVideoDuration(lesson.videoDuration || '');
      setGuidePdfUrl(lesson.guidePdfUrl || '');
      setWokwiUrl(lesson.wokwiUrl || '');
      setSimulideUrl(lesson.simulideUrl || '');
      setResources(
        Array.isArray(lesson.labConfig?.resources)
          ? lesson.labConfig!.resources.map((r) => ({ ...r }))
          : [],
      );
      setLabType(lesson.labType || '');
      setLabToolName(lesson.labTool?.name || '');
      setLabToolType(lesson.labTool?.type === 'external' ? 'external' : 'internal');
      setLabToolUrl(lesson.labTool?.url || '');
      setLabToolInstructions(lesson.labTool?.instructions || '');
      setQuestions(
        (lesson.questions || []).map((q) => ({
          prompt: q.prompt || '',
          options: [
            q.options[0] || '',
            q.options[1] || '',
            q.options[2] || '',
            q.options[3] || '',
          ],
          correctIndex: q.correctIndex ?? 0,
          explanation: q.explanation || '',
        })),
      );
    } else {
      setTitle('');
      setSummary('');
      setDurationMin(6);
      setXpReward(50);
      setIsPremium(false);
      setIsPublished(true);
      setTheoryBlocks(['']);
      setVideoUrl('');
      setVideoDuration('');
      setGuidePdfUrl('');
      setWokwiUrl('');
      setSimulideUrl('');
      setResources([]);
      setLabType('');
      setLabToolName('');
      setLabToolType('internal');
      setLabToolUrl('');
      setLabToolInstructions('');
      setQuestions([createEmptyQuestion()]);
    }
  }, [open, lesson]);

  const handleAddResource = (kind: LessonResourceItem['kind']) => {
    setResources((prev) => [
      ...prev,
      {
        id: `res_${Date.now().toString(36)}_${prev.length + 1}`,
        title: '',
        kind,
        url: '',
        caption: '',
      },
    ]);
  };

  const handleUpdateResource = (idx: number, patch: Partial<LessonResourceItem>) => {
    setResources((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleRemoveResource = (idx: number) => {
    setResources((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setErrorMsg(null);
    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanBlocks = theoryBlocks.map((b) => b.trim()).filter(Boolean);

    if (!cleanTitle) {
      setErrorMsg('El título de la lección es obligatorio.');
      setModalTab('general');
      return;
    }
    if (!cleanSummary) {
      setErrorMsg('El resumen de la lección es obligatorio.');
      setModalTab('general');
      return;
    }
    if (cleanBlocks.length === 0) {
      setErrorMsg('Agrega al menos 1 bloque teórico con el contenido esencial del tema.');
      setModalTab('general');
      return;
    }

    const cleanQuestions = questions
      .filter((q) => q.prompt.trim().length > 0)
      .map((q) => {
        const opts = q.options.map((o) => o.trim()).filter(Boolean);
        return {
          prompt: q.prompt.trim(),
          options: opts,
          correctIndex: Math.max(0, Math.min(opts.length - 1, q.correctIndex)),
          explanation: q.explanation.trim() || 'Revisa el concepto clave de la lección.',
        };
      });

    for (let i = 0; i < cleanQuestions.length; i++) {
      if (cleanQuestions[i].options.length < 2) {
        setErrorMsg(`La pregunta #${i + 1} debe tener al menos 2 opciones de respuesta.`);
        setModalTab('quiz');
        return;
      }
    }

    const cleanResources = resources
      .filter((r) => r.title.trim() && r.url.trim())
      .map((r) => ({
        id: r.id,
        title: r.title.trim(),
        kind: r.kind,
        url: r.url.trim(),
        ...(r.caption?.trim() ? { caption: r.caption.trim() } : {}),
      }));

    const mergedLabConfig = {
      ...(lesson?.labConfig || {}),
      resources: cleanResources,
    };

    const nextLabTool =
      labToolName.trim() && labToolUrl.trim()
        ? {
            ...(lesson?.labTool || {}),
            name: labToolName.trim(),
            type: labToolType,
            url: labToolUrl.trim(),
            instructions: labToolInstructions.trim() || 'Sigue la guía práctica paso a paso.',
          }
        : lesson?.labTool && !labToolName.trim() && !labToolUrl.trim()
          ? null
          : lesson?.labTool || null;

    const payload = {
      title: cleanTitle,
      summary: cleanSummary,
      durationMin: Math.max(1, Number(durationMin) || 5),
      xpReward: Math.max(5, Number(xpReward) || 50),
      isPremium,
      isPublished,
      labType: labType.trim() || null,
      videoUrl: videoUrl.trim() || null,
      videoDuration: videoDuration.trim() || null,
      guidePdfUrl: guidePdfUrl.trim() || null,
      wokwiUrl: wokwiUrl.trim() || null,
      simulideUrl: simulideUrl.trim() || null,
      labConfig: mergedLabConfig,
      labTool: nextLabTool,
      theoryBlocks: cleanBlocks,
      questions: cleanQuestions,
    };

    setSaving(true);
    try {
      if (isEditing && lesson) {
        const updated = await academyApi.adminUpdateLesson(lesson.id, payload);
        onSaved(updated, 'updated');
      } else {
        const created = await academyApi.adminCreateLesson(courseId, payload);
        onSaved(created, 'created');
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar la lección.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!lesson) return;
    const confirmed = window.confirm(
      `¿Eliminar permanentemente la lección "${lesson.title}" del curso "${courseTitle}"?`,
    );
    if (!confirmed) return;

    setDeleting(true);
    setErrorMsg(null);
    try {
      await academyApi.adminDeleteLesson(lesson.id);
      onDeleted?.(lesson.id);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo eliminar la lección.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving || deleting ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box>
          <Typography variant="h6" fontWeight={900}>
            {isEditing ? `Editar Tema / Lección` : `Nueva Lección en "${courseTitle}"`}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Curso: {courseTitle} {lesson ? `· ID: ${lesson.id}` : '· Gestión directa para Administrador'}
          </Typography>
        </Box>
        <Chip
          size="small"
          color="secondary"
          label="Modo Admin"
          sx={{ fontWeight: 800 }}
        />
      </DialogTitle>

      <Divider />

      <Tabs
        value={modalTab}
        onChange={(_, v) => setModalTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ px: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab icon={<EditNoteRoundedIcon />} iconPosition="start" value="general" label="General y Teoría" />
        <Tab
          icon={<OndemandVideoRoundedIcon />}
          iconPosition="start"
          value="media"
          label={`Media e Imágenes (${resources.length + (videoUrl ? 1 : 0) + (guidePdfUrl ? 1 : 0)})`}
        />
        <Tab icon={<ScienceRoundedIcon />} iconPosition="start" value="lab" label="Laboratorio / Simulación" />
        <Tab icon={<QuizRoundedIcon />} iconPosition="start" value="quiz" label={`Quiz (${questions.length})`} />
      </Tabs>

      <DialogContent sx={{ pt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {errorMsg && (
          <Alert severity="error" onClose={() => setErrorMsg(null)}>
            {errorMsg}
          </Alert>
        )}

        {modalTab === 'general' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Título del tema / lección"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              fullWidth
              required
              placeholder="Ej: Control PWM de velocidad con ESP32 y puente H"
            />
            <TextField
              label="Resumen motivador (1–2 frases)"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              fullWidth
              multiline
              minRows={2}
              required
              placeholder="Qué aprenderá y logrará construir el estudiante en este tema..."
            />
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                label="Duración (min)"
                type="number"
                size="small"
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                sx={{ width: 140 }}
                inputProps={{ min: 1, max: 240 }}
              />
              <TextField
                label="Recompensa XP"
                type="number"
                size="small"
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value))}
                sx={{ width: 150 }}
                inputProps={{ min: 5, max: 2000 }}
              />
              <FormControlLabel
                control={<Switch checked={isPremium} onChange={(e) => setIsPremium(e.target.checked)} color="secondary" />}
                label="Lección PRO (Premium)"
              />
              <FormControlLabel
                control={<Switch checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} color="success" />}
                label={isPublished ? 'Publicado (visible)' : 'Borrador (oculto)'}
              />
            </Box>

            <Divider />

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" fontWeight={800}>
                Bloques Teóricos (Tarjetas de Micro-Aprendizaje)
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddRoundedIcon />}
                onClick={() => setTheoryBlocks((prev) => [...prev, ''])}
              >
                Añadir Concepto
              </Button>
            </Box>

            {theoryBlocks.map((block, idx) => (
              <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <TextField
                  label={`Concepto #${idx + 1}`}
                  value={block}
                  onChange={(e) =>
                    setTheoryBlocks((prev) => prev.map((b, i) => (i === idx ? e.target.value : b)))
                  }
                  fullWidth
                  multiline
                  minRows={2}
                />
                {theoryBlocks.length > 1 && (
                  <Tooltip title="Quitar concepto">
                    <IconButton
                      color="error"
                      size="small"
                      onClick={() => setTheoryBlocks((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
            ))}
          </Box>
        )}

        {modalTab === 'media' && (() => {
          const parsedVid = parseVideoSource(videoUrl);
          return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" fontWeight={800} color="primary">
                Video Principal (Paso 5 · PostgreSQL) y Guía Descargable
              </Typography>
              <Button
                size="small"
                variant="outlined"
                color="secondary"
                onClick={() => {
                  setVideoUrl(DEMO_PRACTICE_VIDEO_URL);
                  if (!videoDuration) setVideoDuration('00:10');
                }}
                sx={{ fontWeight: 700 }}
              >
                Usar video de prueba (10s)
              </Button>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <TextField
                label="Video YouTube (watch, youtu.be, shorts, ID) o local MP4/WebM"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                sx={{ flex: 1, minWidth: 240 }}
                placeholder="https://www.youtube.com/watch?v=... o /videos/demo-practica-10s.mp4"
                helperText={
                  parsedVid.kind === 'youtube'
                    ? `✅ YouTube válido (ID: ${parsedVid.videoId})`
                    : parsedVid.kind === 'local'
                      ? `✅ Video local/MP4 válido (${parsedVid.src})`
                      : videoUrl.trim()
                        ? '⚠️ Formato no reconocido. Usa YouTube, ID de 11 caracteres o /videos/*.mp4.'
                        : 'Deja vacío si esta lección no requiere video.'
                }
              />
              <TextField
                label="Duración video"
                value={videoDuration}
                onChange={(e) => setVideoDuration(e.target.value)}
                sx={{ width: 140 }}
                placeholder="04:30"
              />
            </Box>
            {parsedVid.kind === 'youtube' && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  component="img"
                  src={getYouTubeThumbnailUrl(parsedVid.videoId)}
                  alt="Vista previa YouTube"
                  sx={{ width: 140, height: 78, borderRadius: 2, objectFit: 'cover', border: '1px solid', borderColor: 'divider' }}
                />
                <Chip size="small" color="success" label={`Miniatura YouTube verificada · ${parsedVid.videoId}`} sx={{ fontWeight: 700 }} />
              </Box>
            )}
            <TextField
              label="Guía PDF (URL HTTPS)"
              value={guidePdfUrl}
              onChange={(e) => setGuidePdfUrl(e.target.value)}
              fullWidth
              placeholder="https://.../guia-practica.pdf"
            />

            <Divider />

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle2" fontWeight={800} color="primary">
                Imágenes Didácticas y Recursos Adicionales
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button size="small" variant="outlined" startIcon={<AddRoundedIcon />} onClick={() => handleAddResource('image')}>
                  + Imagen
                </Button>
                <Button size="small" variant="outlined" startIcon={<AddRoundedIcon />} onClick={() => handleAddResource('simulation')}>
                  + Simulación
                </Button>
                <Button size="small" variant="outlined" startIcon={<AddRoundedIcon />} onClick={() => handleAddResource('link')}>
                  + Recurso / Enlace
                </Button>
              </Box>
            </Box>

            {resources.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No hay imágenes ni recursos extra vinculados. Usa los botones de arriba para añadir diagramas, imágenes HTTPS o enlaces de apoyo.
              </Typography>
            ) : (
              resources.map((res, idx) => (
                <Paper key={res.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    <FormControl size="small" sx={{ minWidth: 135 }}>
                      <InputLabel>Tipo</InputLabel>
                      <Select
                        label="Tipo"
                        value={res.kind}
                        onChange={(e) => handleUpdateResource(idx, { kind: e.target.value as LessonResourceItem['kind'] })}
                      >
                        <MenuItem value="image">Imagen</MenuItem>
                        <MenuItem value="video">Video</MenuItem>
                        <MenuItem value="pdf">PDF</MenuItem>
                        <MenuItem value="simulation">Simulación</MenuItem>
                        <MenuItem value="link">Enlace</MenuItem>
                      </Select>
                    </FormControl>
                    <TextField
                      size="small"
                      label="Título del recurso"
                      value={res.title}
                      onChange={(e) => handleUpdateResource(idx, { title: e.target.value })}
                      sx={{ flex: 1, minWidth: 180 }}
                    />
                    <IconButton color="error" size="small" onClick={() => handleRemoveResource(idx)}>
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <TextField
                    size="small"
                    label="URL (HTTPS o ruta interna /simulator)"
                    value={res.url}
                    onChange={(e) => handleUpdateResource(idx, { url: e.target.value })}
                    fullWidth
                    placeholder="https://..."
                  />
                  {res.kind === 'image' && (
                    <TextField
                      size="small"
                      label="Pie de imagen / explicación corta (opcional)"
                      value={res.caption || ''}
                      onChange={(e) => handleUpdateResource(idx, { caption: e.target.value })}
                      fullWidth
                    />
                  )}
                </Paper>
              ))
            )}
          </Box>
          );
        })()}

        {modalTab === 'lab' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Laboratorio Interactivo Integrado (Paso 2)</InputLabel>
              <Select
                label="Laboratorio Interactivo Integrado (Paso 2)"
                value={labType}
                onChange={(e) => setLabType(e.target.value)}
              >
                {LAB_TYPE_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              label="Simulador Wokwi (URL oficial https://wokwi.com/...)"
              value={wokwiUrl}
              onChange={(e) => setWokwiUrl(e.target.value)}
              fullWidth
              placeholder="https://wokwi.com/projects/..."
            />
            <TextField
              label="Archivo SimulIDE (.sim1 — URL HTTPS)"
              value={simulideUrl}
              onChange={(e) => setSimulideUrl(e.target.value)}
              fullWidth
              placeholder="https://.../circuito.sim1"
            />

            <Divider />

            <Typography variant="subtitle2" fontWeight={800} color="primary">
              Botón de Práctica / Herramienta Recomendada (opcional)
            </Typography>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <TextField
                size="small"
                label="Nombre del botón"
                value={labToolName}
                onChange={(e) => setLabToolName(e.target.value)}
                sx={{ flex: 1, minWidth: 200 }}
                placeholder="Ej: Abrir Simulador de Circuitos"
              />
              <FormControl size="small" sx={{ width: 150 }}>
                <InputLabel>Destino</InputLabel>
                <Select
                  label="Destino"
                  value={labToolType}
                  onChange={(e) => setLabToolType(e.target.value as 'internal' | 'external')}
                >
                  <MenuItem value="internal">Interno (App)</MenuItem>
                  <MenuItem value="external">Externo (URL)</MenuItem>
                </Select>
              </FormControl>
            </Box>
            <TextField
              size="small"
              label="Ruta o URL de la herramienta"
              value={labToolUrl}
              onChange={(e) => setLabToolUrl(e.target.value)}
              fullWidth
              placeholder="/simulator, /blocks, /code o https://..."
            />
            <TextField
              size="small"
              label="Instrucciones para el alumno"
              value={labToolInstructions}
              onChange={(e) => setLabToolInstructions(e.target.value)}
              fullWidth
              multiline
              minRows={2}
            />
          </Box>
        )}

        {modalTab === 'quiz' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" fontWeight={800}>
                Preguntas del Reto Interactivo (Paso 3)
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddRoundedIcon />}
                onClick={() => setQuestions((prev) => [...prev, createEmptyQuestion()])}
              >
                Añadir Pregunta
              </Button>
            </Box>

            {questions.map((q, qIdx) => (
              <Paper key={qIdx} variant="outlined" sx={{ p: 2, borderRadius: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Chip size="small" color="primary" label={`Pregunta #${qIdx + 1}`} sx={{ fontWeight: 800 }} />
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                  >
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Box>
                <TextField
                  size="small"
                  label="Enunciado de la pregunta"
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item, i) => (i === qIdx ? { ...item, prompt: e.target.value } : item)),
                    )
                  }
                  fullWidth
                />
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
                  {q.options.map((opt, oIdx) => (
                    <TextField
                      key={oIdx}
                      size="small"
                      label={`Opción ${oIdx + 1}${q.correctIndex === oIdx ? ' (Correcta)' : ''}`}
                      value={opt}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) => {
                            if (i !== qIdx) return item;
                            const nextOpts: [string, string, string, string] = [...item.options] as [
                              string,
                              string,
                              string,
                              string,
                            ];
                            nextOpts[oIdx] = e.target.value;
                            return { ...item, options: nextOpts };
                          }),
                        )
                      }
                    />
                  ))}
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
                  <FormControl size="small" sx={{ minWidth: 165 }}>
                    <InputLabel>Respuesta Correcta</InputLabel>
                    <Select
                      label="Respuesta Correcta"
                      value={q.correctIndex}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) =>
                            i === qIdx ? { ...item, correctIndex: Number(e.target.value) } : item,
                          ),
                        )
                      }
                    >
                      <MenuItem value={0}>Opción 1</MenuItem>
                      <MenuItem value={1}>Opción 2</MenuItem>
                      <MenuItem value={2}>Opción 3</MenuItem>
                      <MenuItem value={3}>Opción 4</MenuItem>
                    </Select>
                  </FormControl>
                  <TextField
                    size="small"
                    label="Explicación / retroalimentación inmediata"
                    value={q.explanation}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === qIdx ? { ...item, explanation: e.target.value } : item)),
                      )
                    }
                    sx={{ flex: 1, minWidth: 220 }}
                  />
                </Box>
              </Paper>
            ))}
          </Box>
        )}
      </DialogContent>

      <Divider />

      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
        <Box>
          {isEditing && (
            <Button
              color="error"
              variant="outlined"
              startIcon={<DeleteOutlineRoundedIcon />}
              disabled={saving || deleting}
              onClick={handleDelete}
            >
              {deleting ? 'Eliminando...' : 'Eliminar Lección'}
            </Button>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1.25 }}>
          <Button onClick={onClose} disabled={saving || deleting}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<SaveRoundedIcon />}
            disabled={saving || deleting}
            onClick={handleSave}
          >
            {saving ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Crear Lección'}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
};
