import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import RocketLaunchRoundedIcon from '@mui/icons-material/RocketLaunchRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import type { CourseDefinition } from '../../lib/api';

export interface DiagnosticSurveySubmission {
  audienceRole: string;
  ageGroup: string;
  skillLevel: 'beginner' | 'intermediate' | 'advanced';
  interests: string[];
  recommendedLevel: 'Principiante' | 'Intermedio' | 'Avanzado';
  recommendedCourseId: string;
}

interface LevelDiagnosticModalProps {
  open: boolean;
  courses: CourseDefinition[];
  saving?: boolean;
  onClose: () => void;
  onStartRecommended: (submission: DiagnosticSurveySubmission) => Promise<void> | void;
  onExploreAllLevels: () => void;
}

const STAGE_OPTIONS = [
  { id: '8-12', role: 'student', title: '8 a 12 años', subtitle: 'Nivel Explorador · Primaria', emoji: '🚀' },
  { id: '13-17', role: 'student', title: '13 a 17 años', subtitle: 'Nivel Maker · Secundaria', emoji: '⚡' },
  { id: '18+', role: 'student', title: '18+ años', subtitle: 'Universidad, Técnico o Autodidacta', emoji: '🛠️' },
  { id: 'teacher', role: 'teacher', title: 'Docente / Colegio', subtitle: 'Dictar clases y gestionar aulas STEM', emoji: '🎓' },
];

const EXP_OPTIONS: Array<{
  id: 'beginner' | 'intermediate' | 'advanced';
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'beginner',
    title: 'Empiezo desde cero',
    subtitle: 'Quiero entender voltaje, resistencias, LEDs y mediciones sin quemar nada.',
    badge: 'Principiante',
  },
  {
    id: 'intermediate',
    title: 'Tengo bases / Arduino o bloques',
    subtitle: 'Ya armé circuitos básicos y quiero programar ESP32, sensores e IoT.',
    badge: 'Intermedio',
  },
  {
    id: 'advanced',
    title: 'Experiencia en circuitos y código',
    subtitle: 'Busco retos de robótica, control PID, electromedicina y diseño PCB 3D.',
    badge: 'Avanzado',
  },
];

const GOAL_OPTIONS = [
  {
    id: 'electronica',
    title: 'Electrónica y Laboratorio',
    subtitle: 'Circuitos reales, tester, osciloscopio y bloques guiados.',
    icon: <BoltRoundedIcon color="primary" />,
  },
  {
    id: 'iot',
    title: 'ESP32, Robótica e IoT',
    subtitle: 'Domótica, agro inteligente, matrices LED y automatización.',
    icon: <MemoryRoundedIcon color="info" />,
  },
  {
    id: 'fabricacion-3d',
    title: 'Diseño PCB y Carcasas 3D',
    subtitle: 'Pasar del esquemático a placa Gerber y caja .STL impresa en 3D.',
    icon: <ViewInArRoundedIcon color="warning" />,
  },
  {
    id: 'docencia',
    title: 'Enseñar en Aula STEM',
    subtitle: 'Rúbricas, calendario escolar y seguimiento de estudiantes.',
    icon: <SchoolRoundedIcon color="secondary" />,
  },
];

export const LevelDiagnosticModal: React.FC<LevelDiagnosticModalProps> = ({
  open,
  courses,
  saving = false,
  onClose,
  onStartRecommended,
  onExploreAllLevels,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [stageId, setStageId] = useState('13-17');
  const [skillLevel, setSkillLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [goalId, setGoalId] = useState('electronica');

  useEffect(() => {
    if (open) {
      setStep(1);
    }
  }, [open]);

  const recommendation = useMemo(() => {
    const selectedStage = STAGE_OPTIONS.find((s) => s.id === stageId) || STAGE_OPTIONS[1];
    const audienceRole = selectedStage.role;
    const ageGroup = stageId === 'teacher' ? '18+' : stageId;

    const recommendedLevel: 'Principiante' | 'Intermedio' | 'Avanzado' =
      skillLevel === 'advanced'
        ? 'Avanzado'
        : skillLevel === 'intermediate'
          ? 'Intermedio'
          : 'Principiante';

    const studentCourses = courses.filter((c) => c.audience === 'student');
    const matchingCourse =
      studentCourses.find((c) => c.level === recommendedLevel) ||
      studentCourses.find((c) => c.id === 'electronica-basica') ||
      courses[0];

    const reason =
      recommendedLevel === 'Principiante'
        ? 'Ideal para construir bases sólidas en circuitos, mediciones y programación guiada sin fricción.'
        : recommendedLevel === 'Intermedio'
          ? 'Aprovecha tus bases previas para crear proyectos reales con ESP32, sensores y automatización.'
          : 'Enfocado en retos de ingeniería aplicada: control PID, robótica avanzada y manufactura PCB.';

    return {
      audienceRole,
      ageGroup,
      skillLevel,
      interests: [goalId],
      recommendedLevel,
      recommendedCourseId: matchingCourse?.id || 'electronica-basica',
      recommendedCourseTitle: matchingCourse?.title || 'Electrónica Básica y Aplicada',
      reason,
    };
  }, [stageId, skillLevel, goalId, courses]);

  const progressPct = step === 4 ? 100 : Math.round((step / 3) * 100);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="level-diagnostic-title"
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesomeRoundedIcon color="secondary" />
          <Box>
            <Typography id="level-diagnostic-title" variant="h6" fontWeight={900}>
              {step === 4 ? 'Tu Ruta Recomendada' : 'Ubica tu Nivel Ideal'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {step === 4 ? 'Resultado personalizado listo' : `Paso ${step} de 3 · 30 segundos · Puedes salir cuando quieras`}
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose} aria-label="Salir de la encuesta">
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <LinearProgress
        variant="determinate"
        value={progressPct}
        sx={{
          height: 5,
          backgroundColor: 'rgba(0, 245, 212, 0.14)',
          '& .MuiLinearProgress-bar': {
            background: 'linear-gradient(90deg, #00F5D4, #FF00E5)',
          },
        }}
      />

      <DialogContent sx={{ pt: 2.5, pb: 2 }}>
        {step === 1 && (
          <Box>
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
              1. ¿Cuál es tu etapa o edad actual?
            </Typography>
            <Grid container spacing={1.5}>
              {STAGE_OPTIONS.map((opt) => {
                const active = stageId === opt.id;
                return (
                  <Grid item xs={12} sm={6} key={opt.id}>
                    <Paper
                      onClick={() => setStageId(opt.id)}
                      variant="outlined"
                      sx={{
                        p: 1.75,
                        borderRadius: 3,
                        cursor: 'pointer',
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? '#00F5D4' : 'divider',
                        backgroundColor: active ? 'rgba(0, 245, 212, 0.1)' : 'transparent',
                        transition: 'all 0.18s ease',
                        '&:hover': { borderColor: '#00F5D4', transform: 'translateY(-2px)' },
                      }}
                    >
                      <Typography variant="h5" sx={{ mb: 0.5 }}>{opt.emoji}</Typography>
                      <Typography variant="subtitle2" fontWeight={800}>{opt.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{opt.subtitle}</Typography>
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        )}

        {step === 2 && (
          <Box>
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
              2. ¿Qué tanta experiencia tienes en electrónica y programación?
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {EXP_OPTIONS.map((opt) => {
                const active = skillLevel === opt.id;
                return (
                  <Paper
                    key={opt.id}
                    onClick={() => setSkillLevel(opt.id)}
                    variant="outlined"
                    sx={{
                      p: 1.75,
                      borderRadius: 3,
                      cursor: 'pointer',
                      borderWidth: active ? 2 : 1,
                      borderColor: active ? '#38BDF8' : 'divider',
                      backgroundColor: active ? 'rgba(56, 189, 248, 0.1)' : 'transparent',
                      transition: 'all 0.18s ease',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 1.5,
                      '&:hover': { borderColor: '#38BDF8' },
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle2" fontWeight={800}>{opt.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{opt.subtitle}</Typography>
                    </Box>
                    <Chip size="small" label={opt.badge} color={active ? 'info' : 'default'} sx={{ fontWeight: 800 }} />
                  </Paper>
                );
              })}
            </Box>
          </Box>
        )}

        {step === 3 && (
          <Box>
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
              3. ¿Cuál es tu objetivo principal en la Academia?
            </Typography>
            <Grid container spacing={1.5}>
              {GOAL_OPTIONS.map((opt) => {
                const active = goalId === opt.id;
                return (
                  <Grid item xs={12} sm={6} key={opt.id}>
                    <Paper
                      onClick={() => setGoalId(opt.id)}
                      variant="outlined"
                      sx={{
                        p: 1.75,
                        height: '100%',
                        borderRadius: 3,
                        cursor: 'pointer',
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? '#FF00E5' : 'divider',
                        backgroundColor: active ? 'rgba(255, 0, 229, 0.09)' : 'transparent',
                        transition: 'all 0.18s ease',
                        '&:hover': { borderColor: '#FF00E5', transform: 'translateY(-2px)' },
                      }}
                    >
                      <Box sx={{ mb: 0.75 }}>{opt.icon}</Box>
                      <Typography variant="subtitle2" fontWeight={800}>{opt.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{opt.subtitle}</Typography>
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        )}

        {step === 4 && (
          <Paper
            variant="outlined"
            sx={{
              p: 2.5,
              borderRadius: 3.5,
              borderColor: 'rgba(0, 245, 212, 0.5)',
              background: 'linear-gradient(135deg, rgba(0,245,212,0.12), rgba(255,0,229,0.08))',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1.25,
            }}
          >
            <CheckCircleRoundedIcon sx={{ fontSize: 48, color: '#00FF87' }} />
            <Chip
              color="primary"
              label={`Nivel Recomendado: ${recommendation.recommendedLevel}`}
              sx={{ fontWeight: 900 }}
            />
            <Typography variant="h6" fontWeight={900}>
              {recommendation.recommendedCourseTitle}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 440 }}>
              {recommendation.reason}
            </Typography>
          </Paper>
        )}
      </DialogContent>

      <Divider />

      <DialogActions sx={{ px: 2.5, py: 1.75, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Button color="inherit" onClick={onClose} sx={{ fontWeight: 700 }}>
          Salir de la encuesta
        </Button>

        {step < 4 ? (
          <Box sx={{ display: 'flex', gap: 1 }}>
            {step > 1 && (
              <Button
                variant="outlined"
                startIcon={<ArrowBackRoundedIcon />}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
              >
                Atrás
              </Button>
            )}
            <Button
              variant="contained"
              color="secondary"
              endIcon={<ArrowForwardRoundedIcon />}
              onClick={() => setStep((s) => ((s + 1) as 2 | 3 | 4))}
            >
              {step === 3 ? 'Ver Resultado' : 'Siguiente'}
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              onClick={() => {
                onExploreAllLevels();
                onClose();
              }}
            >
              Explorar todos los niveles
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<RocketLaunchRoundedIcon />}
              disabled={saving}
              onClick={() =>
                onStartRecommended({
                  audienceRole: recommendation.audienceRole,
                  ageGroup: recommendation.ageGroup,
                  skillLevel: recommendation.skillLevel,
                  interests: recommendation.interests,
                  recommendedLevel: recommendation.recommendedLevel,
                  recommendedCourseId: recommendation.recommendedCourseId,
                })
              }
              sx={{ fontWeight: 900 }}
            >
              {saving ? 'Aplicando...' : 'Empezar este nivel'}
            </Button>
          </Box>
        )}
      </DialogActions>
    </Dialog>
  );
};
