import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Radio,
  RadioGroup,
  Snackbar,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import QuizRoundedIcon from '@mui/icons-material/QuizRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import VolumeUpRoundedIcon from '@mui/icons-material/VolumeUpRounded';
import VolumeOffRoundedIcon from '@mui/icons-material/VolumeOffRounded';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import RocketLaunchRoundedIcon from '@mui/icons-material/RocketLaunchRounded';
import LightbulbRoundedIcon from '@mui/icons-material/LightbulbRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminLessonManagerModal } from '../components/academy/AdminLessonManagerModal';
import { AiFirmwarePracticeCard } from '../components/academy/AiFirmwarePracticeCard';
import { useMagiaAssistant } from '../contexts/MagiaAssistantContext';
import { academyApi, projectsApi } from '../lib/api';
import type {
  CourseDefinition,
  CourseLesson,
  CourseProgressItem,
  DiagnosticProfile,
  ProgressiveAccessResult,
  StudentBadge,
  StudentProfileItem,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import { Logo } from '../components/Logo';
import { PcbBackground } from '../components/PcbBackground';
import { StudentProfileModal } from '../components/StudentProfileModal';
import { getPracticeCompletion } from '../lib/lessonPracticeCatalog';
import { LessonMediaResources } from '../components/LessonMediaResources';
import { PromptEngineeringBuilder } from '../components/lessons/PromptEngineeringBuilder';
import { soundFx } from '../lib/soundFx';
import {
  PEDAGOGY_TIER_META,
  getLessonIdeBridge,
  resolvePedagogyTier,
} from '../lib/adaptivePedagogy';
import type { PedagogyTier } from '../lib/adaptivePedagogy';
import { ClosedCircuitLab } from '../components/lessons/ClosedCircuitLab';
import { ResistorColorLab } from '../components/lessons/ResistorColorLab';
import { SeriesParallelLab } from '../components/lessons/SeriesParallelLab';
import { MultimeterProtoboardLab } from '../components/lessons/MultimeterProtoboardLab';
import { TransistorRelayLab } from '../components/lessons/TransistorRelayLab';
import { DigitalPwmLab } from '../components/lessons/DigitalPwmLab';

const LightGamesLab = lazy(() =>
  import('../components/creative-labs/LightGamesLab').then((m) => ({ default: m.LightGamesLab })),
);
const AgroSmartHomeLab = lazy(() =>
  import('../components/creative-labs/AgroSmartHomeLab').then((m) => ({ default: m.AgroSmartHomeLab })),
);
const ProstheticsEmgLab = lazy(() =>
  import('../components/creative-labs/ProstheticsEmgLab').then((m) => ({ default: m.ProstheticsEmgLab })),
);
const DronePidLab = lazy(() =>
  import('../components/creative-labs/DronePidLab').then((m) => ({ default: m.DronePidLab })),
);
const VisionRoboticArmLab = lazy(() =>
  import('../components/creative-labs/VisionRoboticArmLab').then((m) => ({ default: m.VisionRoboticArmLab })),
);
const BiomedEcgLab = lazy(() =>
  import('../components/creative-labs/BiomedEcgLab').then((m) => ({ default: m.BiomedEcgLab })),
);
const IndustrialPidLab = lazy(() =>
  import('../components/creative-labs/IndustrialPidLab').then((m) => ({ default: m.IndustrialPidLab })),
);

function resolveLabType(lesson: CourseLesson): string | null {
  if (lesson.labType) return lesson.labType;
  const map: Record<string, string> = {
    'eb-1': 'closed-circuit',
    'eb-2': 'resistor-color',
    'eb-3': 'series-parallel',
    'eb-4': 'multimeter',
    'eb-5': 'transistor-relay',
    'eb-6': 'digital-pwm',
    'eb-7': 'series-parallel',
    'eb-8': 'transistor-relay',
    'eb-9': 'digital-pwm',
    'eb-10': 'multimeter',
    'eb-11': 'digital-pwm',
    'eb-12': 'closed-circuit',
    'mjl-1': 'creative-light-games',
    'mjl-2': 'creative-light-games',
    'mjl-3': 'creative-light-games',
    'mjl-4': 'creative-light-games',
    'iai-1': 'creative-agro-iot',
    'iai-2': 'creative-agro-iot',
    'iai-3': 'creative-agro-iot',
    'iai-4': 'creative-agro-iot',
    'rdv-1': 'creative-prosthetics-emg',
    'rdv-2': 'creative-drone-pid',
    'rdv-3': 'creative-vision-arm',
    'rdv-4': 'creative-vision-arm',
    'emi-1': 'creative-biomed-ecg',
    'emi-2': 'creative-biomed-ecg',
    'emi-3': 'creative-industrial-pid',
    'emi-4': 'creative-industrial-pid',
  };
  return map[lesson.id] || null;
}

export const LessonPlayerPage: React.FC = () => {
  const { courseId = '', lessonId = '' } = useParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { toggleTheme } = useThemeContext();
  const { isAuthenticated, user } = useAuth();

  const [course, setCourse] = useState<CourseDefinition | null>(null);
  const [lesson, setLesson] = useState<CourseLesson | null>(null);
  const [progressItems, setProgressItems] = useState<CourseProgressItem[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentProfileItem | null>(null);
  const [diagnosticProfile, setDiagnosticProfile] = useState<DiagnosticProfile | null>(() => {
    try {
      const saved = localStorage.getItem('magia_diagnostic_guest');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [passingPercent, setPassingPercent] = useState<number>(70);
  const [levelAccess, setLevelAccess] = useState<ProgressiveAccessResult | null>(null);
  const [tierOverride, setTierOverride] = useState<PedagogyTier | null>(null);
  const [openingIde, setOpeningIde] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'theory' | 'lab' | 'quiz' | 'finished'>('theory');
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [hearts, setHearts] = useState(5);
  const [correctCount, setCorrectCount] = useState(0);
  const [comboStreak, setComboStreak] = useState(0);
  const [bonusXp, setBonusXp] = useState(0);
  const [xpAwarded, setXpAwarded] = useState(0);
  const [lastScore, setLastScore] = useState(0);
  const [lessonPassed, setLessonPassed] = useState(true);
  const [praiseMessage, setPraiseMessage] = useState('');
  const [newBadges, setNewBadges] = useState<StudentBadge[]>([]);
  const [muted, setMuted] = useState(soundFx.isMuted());
  const [snackbar, setSnackbar] = useState('');
  const [adminEditOpen, setAdminEditOpen] = useState(false);
  const [masteredBlocks, setMasteredBlocks] = useState<number[]>([]);
  const { setLessonContext, sendExternalPrompt } = useMagiaAssistant();
  const isAdmin = user?.role === 'admin';

  const reloadCurrentCourse = async (targetLessonId = lessonId) => {
    try {
      const freshCourse = await academyApi.getCourse(courseId);
      setCourse(freshCourse);
      const found = freshCourse.lessons.find((l) => l.id === targetLessonId) || freshCourse.lessons[0] || null;
      setLesson(found);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    setLoading(true);
    setQIndex(0);
    setSelectedOpt(null);
    setChecked(false);
    setCorrectCount(0);
    setComboStreak(0);
    setHearts(5);
    setBonusXp(0);
    setMasteredBlocks([]);

    Promise.all([
      academyApi.getCourse(courseId),
      isAuthenticated ? academyApi.getMyState().catch(() => null) : Promise.resolve(null),
    ])
      .then(([c, state]) => {
        setCourse(c);
        const found = c.lessons.find((l) => l.id === lessonId) || c.lessons[0] || null;
        setLesson(found);
        const lab = found ? resolveLabType(found) : null;
        setActiveTab('theory');
        if (state?.progress) setProgressItems(state.progress);
        if (state?.profile) setDiagnosticProfile(state.profile);
        if (state?.passingPercent) setPassingPercent(state.passingPercent);
        if (state?.levelAccess) setLevelAccess(state.levelAccess);
        if (state?.maxLives) setHearts(state.maxLives);
        if (isAuthenticated) {
          setStudentProfile(state?.studentProfile || null);
          if (!state?.studentProfile) {
            setProfileModalOpen(true);
          }
        }

        // Publicar contexto de lección activa para MagIA (Fase 4)
        if (found) {
          sessionStorage.setItem(
            'magia_active_context',
            JSON.stringify({
              source: 'lesson',
              courseTitle: c.title,
              lessonTitle: found.title,
              labType: lab,
            }),
          );
        }
      })
      .finally(() => setLoading(false));
  }, [courseId, lessonId, isAuthenticated]);

  // Atajos de teclado ágiles estilo Duolingo en Paso 3 (Quiz): teclas 1-4 seleccionan opción
  useEffect(() => {
    if (activeTab !== 'quiz' || adminEditOpen || checked || !lesson) return;
    const q = lesson.questions[qIndex];
    if (!q) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const num = Number(e.key);
      if (num >= 1 && num <= q.options.length) {
        setSelectedOpt(num - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, adminEditOpen, checked, lesson, qIndex]);

  // Inyectar contexto de la lección activa en el asistente global MagIA y limpiarlo al desmontar
  useEffect(() => {
    if (!course || !lesson) {
      setLessonContext(null);
      return;
    }
    const activeLabType = resolveLabType(lesson);
    const hasHardware = Boolean(
      lesson.requiresIde ||
        lesson.labTool?.blockMission ||
        lesson.wokwiUrl ||
        lesson.simulideUrl,
    );
    setLessonContext({
      lessonKey: `${course.id}:${lesson.id}`,
      context: {
        courseTitle: course.title,
        courseLevel: course.level,
        lessonTitle: lesson.title,
        lessonSummary: lesson.summary,
        labType: activeLabType,
        hardwareHint: hasHardware ? 'ESP32 / Arduino (3.3 V / 5 V)' : undefined,
      },
    });
    return () => {
      setLessonContext(null);
    };
  }, [course, lesson, setLessonContext]);

  if (loading || !course || !lesson) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'background.default',
        }}
      >
        <CircularProgress color="primary" />
      </Box>
    );
  }

  const progressByLesson = new Map<string, CourseProgressItem>();
  progressItems
    .filter((p) => p.courseId === course.id)
    .forEach((p) => progressByLesson.set(p.lessonId, p));

  const isLessonApproved = (id: string) => {
    const p = progressByLesson.get(id);
    if (p && p.completed && p.score >= passingPercent) return true;
    const practiceDone = getPracticeCompletion(user?.id, id);
    return Boolean(practiceDone?.completed);
  };

  const currentPracticeCompletion = getPracticeCompletion(user?.id, lesson.id);

  const completedCount = course.lessons.filter((l) => isLessonApproved(l.id)).length;
  const coursePct = Math.round((completedCount / Math.max(1, course.lessons.length)) * 100);

  const currentLessonIndex = course.lessons.findIndex((l) => l.id === lesson.id);
  const prevLesson = currentLessonIndex > 0 ? course.lessons[currentLessonIndex - 1] : null;
  const courseLevelLock = !isAdmin ? levelAccess?.courseLocks?.[course.id] : undefined;
  const isCurrentLessonLocked = Boolean(
    courseLevelLock?.locked || (!isAdmin && prevLesson && !isLessonApproved(prevLesson.id)),
  );
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex + 1 < course.lessons.length
      ? course.lessons[currentLessonIndex + 1]
      : null;

  const labType = resolveLabType(lesson);
  const hasInteractiveLab = Boolean(labType);

  // Mostrar el botón "Hacerlo Real en el IDE" SOLO cuando la lección requiere IDE
  // (microcontroladores ESP32/ESP8266/Arduino/STM32/PIC o circuitos electrónicos activos)
  const lessonRequiresIde = (() => {
    if (typeof lesson.requiresIde === 'boolean') return lesson.requiresIde;
    const conceptualOnlyCourses = new Set(['fabricacion-3d-materiales', 'academia-docentes']);
    if (conceptualOnlyCourses.has(course.id)) return false;
    const conceptualOnlyLessons = new Set(['eb-2', 'f3d-1', 'f3d-2', 'doc-1', 'doc-2']);
    if (conceptualOnlyLessons.has(lesson.id)) return false;
    if (lesson.labTool?.blockMission) return true;
    if (lesson.wokwiUrl || lesson.simulideUrl) return true;
    const toolUrl = lesson.labTool?.url || '';
    if (/^\/(blocks|code|simulator|schematics|hardware)\b/i.test(toolUrl)) return true;
    const haystack = `${lesson.title} ${lesson.summary}`.toLowerCase();
    return /(esp32|esp8266|arduino|stm32|pic16|microcontrolador|bloques|c[oó]digo|firmware|circuito|led|divisor de voltaje|mult[ií]metro|diodo|transistor|rel[eé]|pwm|osciloscopio|sensor|motor|puente h|servo|ultras[oó]nico|oled|adc|uart|i2c|buzzer|rgb|matriz|mqtt|ble|websocket|pid|ecg|emg|imu|lazo cerrado|notch|riego|hist[eé]resis|dom[oó]tica|telemetr[ií]a|pr[oó]tesis|cinem[aá]tica)/.test(
      haystack,
    );
  })();
  const autoTier = resolvePedagogyTier(
    studentProfile?.age,
    studentProfile?.schoolYear,
    diagnosticProfile?.skillLevel,
  );
  const pedagogyTier: PedagogyTier = tierOverride ?? autoTier;
  const tierMeta = PEDAGOGY_TIER_META[pedagogyTier];
  const ideBridge = getLessonIdeBridge(course.id, lesson.title, labType);
  const currentQuestion = lesson.questions[qIndex];
  const comboMultiplier = comboStreak >= 3 ? 2 : comboStreak >= 2 ? 1.5 : 1;

  const handleOpenInIde = async () => {
    setOpeningIde(true);
    const hasBlockMission = Boolean(lesson.labTool?.blockMission);
    const missionQuery = hasBlockMission
      ? `lessonId=${encodeURIComponent(lesson.id)}&courseId=${encodeURIComponent(course.id)}`
      : '';
    const baseRoute = hasBlockMission ? '/blocks' : ideBridge.targetRoute;
    try {
      sessionStorage.setItem('magia_starter_code', ideBridge.starterCode);
      if (isAuthenticated) {
        const created = await projectsApi.create({
          name: ideBridge.projectName,
          description: `Proyecto guiado creado desde la lección "${lesson.title}" (${course.title}).`,
          boardType: ideBridge.boardType,
        });
        await projectsApi.update(created.id, {
          codeData: ideBridge.starterCode,
        });
        const qs = missionQuery
          ? `?projectId=${encodeURIComponent(created.id)}&${missionQuery}`
          : `?projectId=${encodeURIComponent(created.id)}`;
        navigate(`${baseRoute}${qs}`);
      } else {
        navigate(missionQuery ? `${baseRoute}?${missionQuery}` : baseRoute);
      }
    } catch {
      navigate(missionQuery ? `${baseRoute}?${missionQuery}` : baseRoute);
    } finally {
      setOpeningIde(false);
    }
  };

  const handleMissionBonus = (amount = 20) => {
    setBonusXp((b) => b + amount);
    setSnackbar(`¡Misión interactiva superada! +${amount} XP Bonus añadidos.`);
  };

  const handleCheckAnswer = () => {
    if (selectedOpt === null || !currentQuestion) return;
    setChecked(true);
    if (selectedOpt === currentQuestion.correctIndex) {
      soundFx.playSuccessXp();
      setCorrectCount((c) => c + 1);
      setComboStreak((s) => s + 1);
    } else {
      soundFx.playErrorBuzz();
      setComboStreak(0);
      setHearts((h) => Math.max(0, h - 1));
    }
  };

  const handleRecoverHeart = () => {
    setHearts((h) => Math.min(5, h + 1));
    soundFx.playSuccessXp();
    setSnackbar('¡Repaso completado! Recuperaste +1 ❤️ vida.');
  };

  const handleNextQuestion = async () => {
    if (qIndex + 1 < lesson.questions.length) {
      setQIndex((i) => i + 1);
      setSelectedOpt(null);
      setChecked(false);
      return;
    }

    const score = Math.round((correctCount / Math.max(1, lesson.questions.length)) * 100);
    const passedLocally = score >= passingPercent;
    let earned = passedLocally ? Math.round(lesson.xpReward * comboMultiplier) + bonusXp : 0;
    let praise = passedLocally
      ? `🎉 ¡Excelente trabajo! Aprobaste "${lesson.title}" con ${score}%.`
      : `Obtuviste ${score}%. Necesitas al menos ${passingPercent}% para aprobar esta lección y desbloquear la siguiente.`;
    let unlockedNow: StudentBadge[] = [];
    let finalPassed = passedLocally;

    if (isAuthenticated) {
      try {
        const res = await academyApi.completeLesson({
          courseId: course.id,
          lessonId: lesson.id,
          score,
        });
        finalPassed = res.passed;
        earned = res.passed ? Math.round(res.xpAwarded * comboMultiplier) + bonusXp : 0;
        praise = res.praiseMessage || praise;
        unlockedNow = res.newBadges || [];
        setProgressItems((prev) => [
          ...prev.filter((p) => !(p.courseId === course.id && p.lessonId === lesson.id)),
          res.progress,
        ]);
      } catch (err: unknown) {
        setSnackbar(
          err instanceof Error
            ? err.message
            : 'No se pudo registrar tu avance. Verifica que la lección anterior esté aprobada.',
        );
        return;
      }
    }

    setLastScore(score);
    setLessonPassed(finalPassed);
    setPraiseMessage(praise);
    setNewBadges(unlockedNow);
    setXpAwarded(earned);
    if (finalPassed) {
      soundFx.playFanfare();
    } else {
      soundFx.playErrorBuzz();
    }
    setActiveTab('finished');
  };

  const handleRetryQuiz = () => {
    setQIndex(0);
    setSelectedOpt(null);
    setChecked(false);
    setCorrectCount(0);
    setComboStreak(0);
    setHearts(5);
    setActiveTab('quiz');
  };

  const renderInteractiveLab = () => {
    const labFallback = (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5 }}>
        <CircularProgress size={26} color="primary" />
        <Typography variant="body2" color="text.secondary">
          Cargando laboratorio interactivo...
        </Typography>
      </Box>
    );

    switch (labType) {
      case 'closed-circuit':
        return <ClosedCircuitLab onMissionComplete={() => handleMissionBonus(20)} />;
      case 'resistor-color':
        return <ResistorColorLab onMissionComplete={() => handleMissionBonus(25)} />;
      case 'series-parallel':
        return <SeriesParallelLab onMissionComplete={() => handleMissionBonus(20)} />;
      case 'multimeter':
        return <MultimeterProtoboardLab onMissionComplete={() => handleMissionBonus(20)} />;
      case 'transistor-relay':
        return <TransistorRelayLab onMissionComplete={() => handleMissionBonus(20)} />;
      case 'digital-pwm':
        return <DigitalPwmLab onMissionComplete={() => handleMissionBonus(20)} />;
      case 'creative-light-games':
        return (
          <Suspense fallback={labFallback}>
            <LightGamesLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(20)} />
          </Suspense>
        );
      case 'creative-agro-iot':
        return (
          <Suspense fallback={labFallback}>
            <AgroSmartHomeLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(20)} />
          </Suspense>
        );
      case 'creative-prosthetics-emg':
        return (
          <Suspense fallback={labFallback}>
            <ProstheticsEmgLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(25)} />
          </Suspense>
        );
      case 'creative-drone-pid':
        return (
          <Suspense fallback={labFallback}>
            <DronePidLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(25)} />
          </Suspense>
        );
      case 'creative-vision-arm':
        return (
          <Suspense fallback={labFallback}>
            <VisionRoboticArmLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(25)} />
          </Suspense>
        );
      case 'creative-biomed-ecg':
        return (
          <Suspense fallback={labFallback}>
            <BiomedEcgLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(25)} />
          </Suspense>
        );
      case 'creative-industrial-pid':
        return (
          <Suspense fallback={labFallback}>
            <IndustrialPidLab pedagogyTier={pedagogyTier} onMissionComplete={() => handleMissionBonus(25)} />
          </Suspense>
        );
      default:
        return null;
    }
  };

  const CARD_ACCENTS = ['#00D4FF', '#FF00E5', '#10B981', '#F59E0B'];

  return (
    <Box
      sx={{
        minHeight: '100vh',
        position: 'relative',
        backgroundColor: 'transparent',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 12% 10%, rgba(0,245,212,0.12) 0%, transparent 40%), radial-gradient(circle at 88% 15%, rgba(255,0,229,0.12) 0%, transparent 42%)'
          : 'none',
      }}
    >
      <PcbBackground height={700} />
      {/* Header del Aula Interactiva */}
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          backgroundColor: isDark ? 'rgba(3, 30, 31, 0.8)' : 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
          color: 'text.primary',
        }}
      >
        <Container maxWidth="xl">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
                <Logo size="small" />
              </Box>
              <Button size="small" variant="outlined" startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/cursos')}>
                Cursos
              </Button>
              <Button size="small" startIcon={<HomeRoundedIcon />} onClick={() => navigate('/')} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
                Portal Inicio
              </Button>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {comboStreak >= 2 && (
                <Chip
                  icon={<LocalFireDepartmentRoundedIcon sx={{ color: '#F59E0B !important' }} />}
                  label={`Racha ×${comboMultiplier}`}
                  size="small"
                  color="warning"
                  sx={{ fontWeight: 900 }}
                />
              )}
              <Chip
                icon={<BoltRoundedIcon sx={{ color: '#00D4FF !important' }} />}
                label={`+${lesson.xpReward + bonusXp} XP`}
                size="small"
                variant="outlined"
                sx={{ fontWeight: 800, borderColor: '#00D4FF' }}
              />
              <Chip
                icon={<FavoriteRoundedIcon sx={{ color: '#EF4444 !important' }} />}
                label={`${hearts}`}
                size="small"
                variant="outlined"
                sx={{ fontWeight: 800, borderColor: '#EF4444' }}
              />
              <Tooltip title={muted ? 'Activar sonidos FX' : 'Silenciar sonidos FX'}>
                <IconButton
                  size="small"
                  onClick={() => setMuted(soundFx.toggleMute())}
                  color={muted ? 'default' : 'secondary'}
                >
                  {muted ? <VolumeOffRoundedIcon /> : <VolumeUpRoundedIcon />}
                </IconButton>
              </Tooltip>
              <Tooltip title="Cambiar tema">
                <IconButton size="small" onClick={toggleTheme} color="primary">
                  {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
                </IconButton>
              </Tooltip>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      {/* Dashboard de Lección: Mapa de Progreso + Experiencia Interactiva */}
      <Container maxWidth="xl" sx={{ py: 3, position: 'relative', zIndex: 1 }}>
        <Grid container spacing={3} alignItems="flex-start">
          {/* COLUMNA IZQUIERDA: MAPA DE PROGRESO */}
          <Grid item xs={12} md={3.5} lg={3}>
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 4,
                border: '1px solid',
                borderColor: 'divider',
                position: { md: 'sticky' },
                top: { md: 84 },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <MapRoundedIcon color="primary" />
                <Typography variant="subtitle1" fontWeight={900}>
                  Mapa de Progreso
                </Typography>
              </Box>

              <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 1.5 }}>
                {course.title}
              </Typography>

              <Box sx={{ mb: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" fontWeight={700}>Avance del curso</Typography>
                  <Typography variant="caption" fontWeight={800} color="primary">
                    {completedCount}/{course.lessons.length} ({coursePct}%)
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={coursePct}
                  sx={{
                    height: 9,
                    borderRadius: 5,
                    backgroundColor: 'rgba(0,212,255,0.16)',
                    '& .MuiLinearProgress-bar': {
                      background: 'linear-gradient(90deg, #00D4FF 0%, #FF00E5 100%)',
                    },
                  }}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
                {course.lessons.map((item, idx) => {
                  const isCurrent = item.id === lesson.id;
                  const prog = progressByLesson.get(item.id);
                  const isDone = isLessonApproved(item.id);
                  const itemPrev = idx > 0 ? course.lessons[idx - 1] : null;
                  const isLocked = Boolean(itemPrev && !isLessonApproved(itemPrev.id));
                  const isLast = idx === course.lessons.length - 1;

                  return (
                    <Box key={item.id} sx={{ display: 'flex', gap: 1.5, position: 'relative', pb: isLast ? 0 : 1.75 }}>
                      {!isLast && (
                        <Box
                          sx={{
                            position: 'absolute',
                            left: 15,
                            top: 32,
                            bottom: 0,
                            width: 2,
                            backgroundColor: isDone ? '#00FF87' : 'divider',
                          }}
                        />
                      )}

                      <Box
                        sx={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          flexShrink: 0,
                          zIndex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.8rem',
                          fontWeight: 900,
                          backgroundColor: isDone
                            ? '#00FF87'
                            : isLocked
                              ? 'rgba(148,163,184,0.2)'
                              : isCurrent
                                ? '#00F5D4'
                                : isDark
                                  ? '#1E293B'
                                  : '#E2E8F0',
                          color: isDone || isCurrent ? '#02181B' : 'text.secondary',
                          boxShadow: isCurrent ? '0 0 14px rgba(0,245,212,0.65)' : 'none',
                        }}
                      >
                        {isDone ? (
                          <CheckCircleRoundedIcon sx={{ fontSize: 18 }} />
                        ) : isLocked ? (
                          <LockRoundedIcon sx={{ fontSize: 16 }} />
                        ) : (
                          idx + 1
                        )}
                      </Box>

                      <Tooltip
                        title={
                          isLocked
                            ? `Supera la lección anterior con ≥ ${passingPercent}% para desbloquear`
                            : ''
                        }
                        placement="right"
                      >
                        <Paper
                          variant="outlined"
                          onClick={() => {
                            if (isLocked) {
                              setSnackbar(
                                `Supera la lección anterior con ≥ ${passingPercent}% para desbloquear esta lección.`,
                              );
                              return;
                            }
                            navigate(`/cursos/${course.id}/leccion/${item.id}`);
                          }}
                          sx={{
                            flexGrow: 1,
                            p: 1.25,
                            borderRadius: 2.5,
                            cursor: isLocked ? 'not-allowed' : 'pointer',
                            opacity: isLocked ? 0.55 : 1,
                            borderColor: isCurrent
                              ? '#00F5D4'
                              : isDone
                                ? 'rgba(0,255,135,0.5)'
                                : 'divider',
                            backgroundColor: isCurrent
                              ? isDark
                                ? 'rgba(0, 245, 212, 0.14)'
                                : 'rgba(13, 148, 136, 0.1)'
                              : 'transparent',
                            transition: 'all 0.18s ease',
                            '&:hover': isLocked
                              ? {}
                              : { borderColor: '#FF00E5', transform: 'translateX(2px)' },
                          }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                            <Typography variant="caption" fontWeight={800} color={isCurrent ? 'primary.main' : 'text.secondary'}>
                              Lección {idx + 1} · {item.durationMin} min
                            </Typography>
                            {isDone && prog && (
                              <Chip label={`${prog.score}%`} size="small" color="success" sx={{ height: 18, fontSize: '0.62rem', fontWeight: 900 }} />
                            )}
                            {!isDone && isCurrent && (
                              <Chip label="AQUÍ" size="small" color="secondary" sx={{ height: 18, fontSize: '0.62rem', fontWeight: 900 }} />
                            )}
                          </Box>
                          <Typography variant="body2" fontWeight={isCurrent ? 800 : 600} sx={{ lineHeight: 1.3 }}>
                            {item.title}
                          </Typography>
                        </Paper>
                      </Tooltip>
                    </Box>
                  );
                })}
              </Box>

              <Divider sx={{ my: 2 }} />
              <Button
                fullWidth
                size="small"
                variant="outlined"
                color="secondary"
                startIcon={<LocationOnRoundedIcon />}
                onClick={() =>
                  navigate(
                    `/materiales?items=${encodeURIComponent(course.recommendedMaterials.join(','))}`,
                  )
                }
              >
                Materiales de este Curso
              </Button>
            </Paper>
          </Grid>

          {/* COLUMNA DERECHA */}
          <Grid item xs={12} md={8.5} lg={9}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Paper
                sx={{
                  p: { xs: 2.5, md: 3.5 },
                  borderRadius: 4,
                  border: '1px solid rgba(0, 245, 212, 0.35)',
                  background: isDark
                    ? 'linear-gradient(135deg, rgba(6, 63, 59, 0.82) 0%, rgba(5, 42, 41, 0.85) 55%, rgba(56, 14, 78, 0.78) 100%)'
                    : 'linear-gradient(135deg, #FFFFFF 0%, #CCFBF1 55%, #FAE8FF 100%)',
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.25, alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Chip
                      icon={<AutoAwesomeRoundedIcon sx={{ fontSize: 15 }} />}
                      label={`Lección ${currentLessonIndex + 1} de ${course.lessons.length}`}
                      color="primary"
                      size="small"
                      sx={{ fontWeight: 800 }}
                    />
                    <Chip label={course.level} color="secondary" size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                    <Chip
                      label="Aprendiendo → Probando → Haciendo"
                      size="small"
                      variant="outlined"
                      sx={{ fontWeight: 800, borderColor: tierMeta.color, color: tierMeta.color }}
                    />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="caption" fontWeight={800} color="text.secondary">
                      Vista:
                    </Typography>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={pedagogyTier}
                      onChange={(_, val) => val && setTierOverride(val)}
                      color="primary"
                    >
                      <ToggleButton value="EXPLORER" sx={{ py: 0.25, px: 1, fontSize: '0.72rem' }}>
                        Explorador
                      </ToggleButton>
                      <ToggleButton value="MAKER" sx={{ py: 0.25, px: 1, fontSize: '0.72rem' }}>
                        Maker
                      </ToggleButton>
                      <ToggleButton value="ENGINEER" sx={{ py: 0.25, px: 1, fontSize: '0.72rem' }}>
                        Ingeniero
                      </ToggleButton>
                    </ToggleButtonGroup>
                    <Chip label={`+${lesson.xpReward} XP`} color="secondary" size="small" sx={{ fontWeight: 800 }} />
                    {isAdmin && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="secondary"
                        startIcon={<EditRoundedIcon />}
                        onClick={() => setAdminEditOpen(true)}
                        sx={{ fontWeight: 800, py: 0.25 }}
                      >
                        Editar Lección
                      </Button>
                    )}
                  </Box>
                </Box>

                <Typography variant="h4" fontWeight={900} gutterBottom>
                  {lesson.title}
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 760, mb: 1.5 }}>
                  {lesson.summary}
                </Typography>

                {/* Barra de progreso gamificada de la sesión actual */}
                {(() => {
                  const theoryPct =
                    lesson.theoryBlocks.length > 0
                      ? masteredBlocks.length / lesson.theoryBlocks.length
                      : 1;
                  const sessionProgress =
                    activeTab === 'finished'
                      ? 100
                      : activeTab === 'quiz'
                        ? Math.round(
                            60 +
                              ((qIndex + (checked ? 1 : 0)) / Math.max(1, lesson.questions.length)) * 40,
                          )
                        : activeTab === 'lab'
                          ? 55
                          : Math.round(10 + theoryPct * 35);
                  return (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <LinearProgress
                        variant="determinate"
                        value={sessionProgress}
                        sx={{
                          flex: 1,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: 'rgba(0, 245, 212, 0.14)',
                          '& .MuiLinearProgress-bar': {
                            background: 'linear-gradient(90deg, #00F5D4, #00FF87)',
                          },
                        }}
                      />
                      <Typography variant="caption" fontWeight={900} color="primary">
                        {sessionProgress}%
                      </Typography>
                    </Box>
                  );
                })()}
              </Paper>

              {isCurrentLessonLocked ? (
                <Paper
                  sx={{
                    p: { xs: 3, md: 5 },
                    borderRadius: 4,
                    border: '2px solid rgba(255, 0, 229, 0.45)',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                  }}
                >
                  <LockRoundedIcon sx={{ fontSize: 64, color: 'secondary.main' }} />
                  <Typography variant="h5" fontWeight={900}>
                    {courseLevelLock?.locked
                      ? `Nivel ${course.level} Bloqueado — Acceso Progresivo`
                      : 'Lección Bloqueada — Progresión Secuencial'}
                  </Typography>
                  <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 520 }}>
                    {courseLevelLock?.locked ? (
                      courseLevelLock.reason
                    ) : (
                      <>
                        Supera primero la <strong>Lección {currentLessonIndex}: {prevLesson?.title}</strong> con al menos{' '}
                        <strong>{passingPercent}%</strong> para desbloquear esta etapa.
                      </>
                    )}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center' }}>
                    {!courseLevelLock?.locked && prevLesson && (
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        onClick={() => navigate(`/cursos/${course.id}/leccion/${prevLesson.id}`)}
                      >
                        Ir a Lección {currentLessonIndex}
                      </Button>
                    )}
                    <Button variant="outlined" onClick={() => navigate('/cursos')}>
                      Volver al Mapa del Curso
                    </Button>
                  </Box>
                </Paper>
              ) : (
                <>
                  {activeTab !== 'finished' && (
                    <Paper sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                      <Tabs
                        value={activeTab}
                        onChange={(_, v) => setActiveTab(v)}
                        variant="scrollable"
                        scrollButtons="auto"
                        sx={{ px: 1.5 }}
                      >
                        <Tab
                          value="theory"
                          icon={<MenuBookRoundedIcon />}
                          iconPosition="start"
                          label="1. Aprendiendo (Conceptos)"
                        />
                        {hasInteractiveLab && (
                          <Tab
                            value="lab"
                            icon={<BoltRoundedIcon />}
                            iconPosition="start"
                            label="2. Probando (Laboratorio)"
                          />
                        )}
                        <Tab
                          value="quiz"
                          icon={<QuizRoundedIcon />}
                          iconPosition="start"
                          label={`${hasInteractiveLab ? '3' : '2'}. Haciendo (${lessonRequiresIde ? 'Reto + IDE' : 'Reto'} · ${lesson.questions.length} preg.)`}
                        />
                      </Tabs>
                    </Paper>
                  )}

              {activeTab === 'lab' && hasInteractiveLab && (
                <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                  {renderInteractiveLab()}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, mt: 3, flexWrap: 'wrap' }}>
                    <Button variant="outlined" color="primary" onClick={() => setActiveTab('theory')}>
                      ← Paso 1 · Aprendiendo
                    </Button>
                    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                      {lessonRequiresIde && (
                        <Button
                          variant="outlined"
                          color="success"
                          startIcon={<RocketLaunchRoundedIcon />}
                          disabled={openingIde}
                          onClick={handleOpenInIde}
                        >
                          {openingIde ? 'Preparando IDE...' : tierMeta.ideButtonLabel}
                        </Button>
                      )}
                      <Button
                        variant="contained"
                        color="secondary"
                        size="large"
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() => setActiveTab('quiz')}
                      >
                        Paso 3 · Haciendo y Reto
                      </Button>
                    </Box>
                  </Box>
                </Paper>
              )}

              {activeTab === 'theory' && (
                <Paper sx={{ p: { xs: 2.5, md: 3.5 }, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                  <Alert
                    severity="info"
                    icon={<LightbulbRoundedIcon />}
                    sx={{
                      mb: 2.5,
                      borderRadius: 3,
                      borderLeft: `4px solid ${tierMeta.color}`,
                    }}
                  >
                    <strong>Enfoque {tierMeta.label}:</strong> {ideBridge.analogyByTier[pedagogyTier]}
                  </Alert>

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                    <Typography variant="h6" fontWeight={800}>
                      Paso 1 · Aprendiendo — Ideas Clave que Debes Dominar
                    </Typography>
                    {lesson.theoryBlocks.length > 0 && (
                      <Chip
                        size="small"
                        color={masteredBlocks.length === lesson.theoryBlocks.length ? 'success' : 'primary'}
                        variant={masteredBlocks.length === lesson.theoryBlocks.length ? 'filled' : 'outlined'}
                        label={`Conceptos dominados: ${masteredBlocks.length}/${lesson.theoryBlocks.length}`}
                        sx={{ fontWeight: 800 }}
                      />
                    )}
                  </Box>

                  <LessonMediaResources lesson={lesson} />

                  <Grid container spacing={2} sx={{ mb: 3 }}>
                    {lesson.theoryBlocks.map((paragraph, idx) => {
                      const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
                      const isMastered = masteredBlocks.includes(idx);
                      return (
                        <Grid item xs={12} md={lesson.theoryBlocks.length >= 2 ? 6 : 12} key={idx}>
                          <Paper
                            variant="outlined"
                            sx={{
                              p: 2.5,
                              height: '100%',
                              borderRadius: 3,
                              borderLeft: `5px solid ${isMastered ? '#00FF87' : accent}`,
                              borderColor: isMastered ? 'rgba(0, 255, 135, 0.55)' : undefined,
                              background: isMastered
                                ? 'linear-gradient(135deg, rgba(0,255,135,0.12) 0%, transparent 100%)'
                                : `linear-gradient(135deg, ${accent}12 0%, transparent 100%)`,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: 1.5,
                            }}
                          >
                            <Box>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
                                <Chip
                                  label={`Concepto #${idx + 1}`}
                                  size="small"
                                  sx={{ fontWeight: 800, color: '#0A1128', backgroundColor: isMastered ? '#00FF87' : accent }}
                                />
                                <Button
                                  size="small"
                                  variant={isMastered ? 'contained' : 'outlined'}
                                  color={isMastered ? 'success' : 'primary'}
                                  startIcon={<CheckCircleRoundedIcon />}
                                  onClick={() => {
                                    setMasteredBlocks((prev) => {
                                      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
                                      soundFx.playSuccessXp();
                                      return [...prev, idx];
                                    });
                                  }}
                                  sx={{ py: 0.15, px: 1, fontSize: '0.72rem', fontWeight: 800, borderRadius: 2 }}
                                >
                                  {isMastered ? '¡Entendido!' : 'Marcar listo'}
                                </Button>
                              </Box>
                              <Typography variant="body1" sx={{ lineHeight: 1.7 }}>
                                {paragraph}
                              </Typography>
                            </Box>
                          </Paper>
                        </Grid>
                      );
                    })}
                  </Grid>

                  {lesson.labTool?.promptBuilder && (
                    <PromptEngineeringBuilder
                      spec={lesson.labTool.promptBuilder}
                      onNotify={(msg) => setSnackbar(msg)}
                      onSendToMagia={(assembledPrompt) => {
                        try {
                          sessionStorage.setItem('magia_prefill_prompt', assembledPrompt);
                          void navigator.clipboard?.writeText(assembledPrompt);
                        } catch {
                          // ignore
                        }
                        sendExternalPrompt(assembledPrompt);
                      }}
                    />
                  )}

                  {lesson.labTool && (
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2.5,
                        borderRadius: 3,
                        borderColor: lesson.labTool.blockMission ? '#00F5D4' : '#FF00E5',
                        background: lesson.labTool.blockMission
                          ? 'rgba(0, 245, 212, 0.06)'
                          : 'rgba(255, 0, 229, 0.06)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.5,
                        mb: 3,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <ScienceRoundedIcon color={lesson.labTool.blockMission ? 'primary' : 'secondary'} />
                          <Typography variant="subtitle1" fontWeight={800}>
                            {lesson.labTool.blockMission
                              ? lesson.labTool.blockMission.title
                              : 'Práctica de Laboratorio Recomendada'}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          {currentPracticeCompletion?.completed && (
                            <Chip
                              size="small"
                              color="success"
                              icon={<CheckCircleRoundedIcon />}
                              label="Práctica Completada Correctamente"
                              sx={{ fontWeight: 800 }}
                            />
                          )}
                          {lesson.labTool.blockMission && (
                            <Chip
                              size="small"
                              color="primary"
                              label="Verificador Automático ERC + Bloques"
                              sx={{ fontWeight: 700 }}
                            />
                          )}
                        </Box>
                      </Box>

                      <Typography variant="body2" color="text.secondary">
                        {lesson.labTool.instructions}
                      </Typography>

                      {lesson.labTool.blockMission && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Typography variant="caption" color="text.secondary">
                            <strong>Diagrama de conexión sugerido:</strong>{' '}
                            {lesson.labTool.blockMission.wiringGuide}
                          </Typography>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                            {lesson.labTool.blockMission.requiredBlockGroups.map((g) => (
                              <Chip
                                key={g.label}
                                size="small"
                                variant="outlined"
                                label={`Requisito: ${g.label}`}
                                sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                              />
                            ))}
                            {lesson.labTool.blockMission.requireZeroErcErrors && (
                              <Chip
                                size="small"
                                color="success"
                                variant="outlined"
                                label="0 Errores Eléctricos (ERC)"
                                sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                              />
                            )}
                          </Box>
                        </Box>
                      )}

                      {lesson.labTool.type === 'external' ? (
                        <Button
                          variant="outlined"
                          color="secondary"
                          endIcon={<OpenInNewRoundedIcon />}
                          href={lesson.labTool.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          sx={{ alignSelf: 'flex-start' }}
                        >
                          {lesson.labTool.name}
                        </Button>
                      ) : (
                        <Button
                          variant={lesson.labTool.blockMission || currentPracticeCompletion?.completed ? 'contained' : 'outlined'}
                          color={currentPracticeCompletion?.completed ? 'success' : 'primary'}
                          onClick={() => {
                            const rawUrl = lesson.labTool!.url;
                            if (rawUrl === '/schematics' || rawUrl === '/simulator') {
                              navigate(
                                `/simulator?lessonId=${encodeURIComponent(lesson.id)}&courseId=${encodeURIComponent(course.id)}&mode=practice`,
                              );
                            } else {
                              navigate(rawUrl);
                            }
                          }}
                          sx={{ alignSelf: 'flex-start', fontWeight: 800 }}
                        >
                          {currentPracticeCompletion?.completed
                            ? `✅ Revisar Práctica · ${lesson.labTool.name}`
                            : lesson.labTool.name}
                        </Button>
                      )}
                    </Paper>
                  )}

                  <AiFirmwarePracticeCard
                    lessonTitle={lesson.title}
                    courseTitle={course.title}
                    defaultExpanded={lessonRequiresIde}
                    onSendChallengeToMagia={(prompt) => sendExternalPrompt(prompt)}
                  />

                  <Box sx={{ display: 'flex', justifyContent: lessonRequiresIde ? 'space-between' : 'flex-end', flexWrap: 'wrap', gap: 1.5 }}>
                    {lessonRequiresIde && (
                      <Button
                        variant="outlined"
                        color="success"
                        startIcon={<RocketLaunchRoundedIcon />}
                        disabled={openingIde}
                        onClick={handleOpenInIde}
                      >
                        {openingIde ? 'Preparando IDE...' : tierMeta.ideButtonLabel}
                      </Button>
                    )}
                    {hasInteractiveLab ? (
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() => setActiveTab('lab')}
                      >
                        Ir al Paso 2 · Probando en el Lab
                      </Button>
                    ) : (
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() => setActiveTab('quiz')}
                      >
                        Ir al Paso 3 · Haciendo y Reto
                      </Button>
                    )}
                  </Box>
                </Paper>
              )}

              {activeTab === 'quiz' && currentQuestion && (
                <Paper sx={{ p: { xs: 2.5, md: 4 }, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                  {hearts < 5 && (
                    <Alert
                      severity="warning"
                      sx={{ mb: 2, borderRadius: 2.5 }}
                      action={
                        <Button size="small" color="inherit" onClick={handleRecoverHeart}>
                          Repasar Concepto (+1 ❤️)
                        </Button>
                      }
                    >
                      Tienes {hearts}/5 vidas. Puedes recuperar una vida revisando el resumen rápido.
                    </Alert>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="overline" color="primary" fontWeight={900}>
                        Reto {qIndex + 1} de {lesson.questions.length}
                      </Typography>
                      {comboStreak >= 2 && (
                        <Chip
                          size="small"
                          color="warning"
                          icon={<LocalFireDepartmentRoundedIcon />}
                          label={`Racha ×${comboStreak}`}
                          sx={{ fontWeight: 900 }}
                        />
                      )}
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={Math.round(((qIndex + (checked ? 1 : 0)) / lesson.questions.length) * 100)}
                      sx={{ width: 160, height: 8, borderRadius: 4 }}
                    />
                  </Box>

                  <Typography variant="h5" fontWeight={800} sx={{ mb: 2.5 }}>
                    {currentQuestion.prompt}
                  </Typography>

                  <RadioGroup
                    value={selectedOpt !== null ? String(selectedOpt) : ''}
                    onChange={(e) => !checked && setSelectedOpt(Number(e.target.value))}
                  >
                    {currentQuestion.options.map((opt, idx) => (
                      <Paper
                        key={idx}
                        variant="outlined"
                        sx={{
                          p: 1.75,
                          mb: 1.25,
                          borderRadius: 3,
                          borderWidth: 2,
                          transition: 'all 0.15s ease',
                          borderColor:
                            checked && idx === currentQuestion.correctIndex
                              ? '#10B981'
                              : checked && selectedOpt === idx
                                ? '#EF4444'
                                : selectedOpt === idx
                                  ? '#00D4FF'
                                  : 'divider',
                          backgroundColor:
                            checked && idx === currentQuestion.correctIndex
                              ? 'rgba(16, 185, 129, 0.12)'
                              : selectedOpt === idx
                                ? 'rgba(0, 212, 255, 0.08)'
                                : 'transparent',
                        }}
                      >
                        <FormControlLabel
                          value={String(idx)}
                          control={<Radio />}
                          label={opt}
                          sx={{ width: '100%', m: 0 }}
                        />
                      </Paper>
                    ))}
                  </RadioGroup>

                  {checked && (
                    <Alert
                      severity={selectedOpt === currentQuestion.correctIndex ? 'success' : 'error'}
                      icon={<CheckCircleRoundedIcon />}
                      sx={{ my: 2, borderRadius: 2.5 }}
                    >
                      <strong>
                        {selectedOpt === currentQuestion.correctIndex
                          ? `¡Correcto!${comboStreak >= 2 ? ` (Racha ×${comboMultiplier})` : ''}`
                          : '¡Buen intento! Mira por qué:'}
                      </strong>{' '}
                      {currentQuestion.explanation}
                    </Alert>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mt: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      Atajo rápido: teclas 1–{currentQuestion.options.length} para elegir opción
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 2 }}>
                    {!checked ? (
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        disabled={selectedOpt === null}
                        onClick={handleCheckAnswer}
                      >
                        Comprobar Respuesta
                      </Button>
                    ) : (
                      <Button
                        variant="contained"
                        color="secondary"
                        size="large"
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={handleNextQuestion}
                      >
                        {qIndex + 1 < lesson.questions.length ? 'Siguiente Pregunta' : 'Completar Lección'}
                      </Button>
                    )}
                    </Box>
                  </Box>
                </Paper>
              )}

              {activeTab === 'finished' && (
                <Paper
                  sx={{
                    p: { xs: 3, md: 5 },
                    borderRadius: 4,
                    border: `2px solid ${lessonPassed ? '#00FF87' : '#F59E0B'}`,
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                  }}
                >
                  <EmojiEventsRoundedIcon
                    sx={{ fontSize: 78, color: lessonPassed ? '#00FF87' : '#F59E0B' }}
                  />
                  <Typography variant="h4" fontWeight={900}>
                    {lessonPassed ? '¡Lección Aprobada!' : '¡Casi lo logras! Repasa e inténtalo de nuevo'}
                  </Typography>

                  <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <Chip
                      label={`Calificación: ${lastScore}%`}
                      color={lessonPassed ? 'success' : 'warning'}
                      sx={{ fontSize: '1.05rem', fontWeight: 900, px: 2, py: 2.2 }}
                    />
                    {lessonPassed && (
                      <Chip
                        label={`+${xpAwarded} XP ganados`}
                        color="secondary"
                        sx={{ fontSize: '1.05rem', fontWeight: 900, px: 2, py: 2.2 }}
                      />
                    )}
                  </Box>

                  {/* Banner de elogio motivacional dinámico */}
                  <Alert
                    severity={lessonPassed ? 'success' : 'warning'}
                    sx={{ maxWidth: 600, borderRadius: 2.5, textAlign: 'left' }}
                  >
                    <strong>{praiseMessage}</strong>
                  </Alert>

                  {/* Insignias / Premios Virtuales recién desbloqueados */}
                  {newBadges.length > 0 && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle2" fontWeight={800} color="primary">
                        🏅 ¡Nuevos Premios Virtuales Desbloqueados!
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
                        {newBadges.map((b) => (
                          <Chip
                            key={b.id}
                            label={`🏆 ${b.title}`}
                            color="primary"
                            sx={{ fontWeight: 900, px: 1 }}
                          />
                        ))}
                      </Box>
                    </Box>
                  )}

                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center', mt: 1 }}>
                    {lessonRequiresIde && (
                      <Button
                        variant="contained"
                        color="success"
                        size="large"
                        startIcon={<RocketLaunchRoundedIcon />}
                        disabled={openingIde}
                        onClick={handleOpenInIde}
                      >
                        {openingIde ? 'Creando Proyecto...' : tierMeta.ideButtonLabel}
                      </Button>
                    )}
                    {lessonPassed && nextLesson ? (
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        endIcon={<ArrowForwardRoundedIcon />}
                        onClick={() => navigate(`/cursos/${course.id}/leccion/${nextLesson.id}`)}
                      >
                        Siguiente: {nextLesson.title}
                      </Button>
                    ) : !lessonPassed ? (
                      <>
                        <Button
                          variant="contained"
                          color="secondary"
                          size="large"
                          startIcon={<RestartAltRoundedIcon />}
                          onClick={handleRetryQuiz}
                        >
                          Reintentar Evaluación
                        </Button>
                        {hasInteractiveLab && (
                          <Button variant="outlined" color="primary" size="large" onClick={() => setActiveTab('lab')}>
                            Repasar Laboratorio
                          </Button>
                        )}
                      </>
                    ) : null}
                    <Button variant="outlined" size="large" onClick={() => navigate('/cursos')}>
                      Volver al Catálogo y Ranking
                    </Button>
                  </Box>
                </Paper>
              )}
                </>
              )}
            </Box>
          </Grid>
        </Grid>
      </Container>

      <StudentProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        existingProfile={studentProfile}
        defaultName={user?.name || ''}
        requiredToProceed={!studentProfile}
        onSaved={(saved) => {
          setStudentProfile(saved);
          setProfileModalOpen(false);
          setSnackbar('¡Ficha estudiantil registrada! Ya puedes avanzar por las 12 lecciones.');
        }}
      />

      {isAdmin && course && lesson && (
        <AdminLessonManagerModal
          open={adminEditOpen}
          courseId={course.id}
          courseTitle={course.title}
          lesson={lesson}
          onClose={() => setAdminEditOpen(false)}
          onSaved={(saved) => {
            void reloadCurrentCourse(saved.id);
            setSnackbar('✅ Lección actualizada. Los cambios ya están visibles.');
          }}
          onDeleted={() => {
            setSnackbar('🗑️ Lección eliminada.');
            navigate('/cursos');
          }}
        />
      )}

      <Snackbar open={Boolean(snackbar)} autoHideDuration={3500} onClose={() => setSnackbar('')} message={snackbar} />
    </Box>
  );
};
