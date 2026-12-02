import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Checkbox,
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
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminEvaluationConfigModal } from '../components/academy/AdminEvaluationConfigModal';
import { AdminLessonManagerModal } from '../components/academy/AdminLessonManagerModal';
import { AiFirmwarePracticeCard } from '../components/academy/AiFirmwarePracticeCard';
import { LearningFlowStepper } from '../components/academy/LearningFlowStepper';
import { LessonSummaryClosureCard } from '../components/academy/LessonSummaryClosureCard';
import { LessonVideoPlayer } from '../components/academy/LessonVideoPlayer';
import {
  MagicCelebrationOverlay,
  type MagicCelebrationEvent,
} from '../components/academy/MagicCelebrationOverlay';
import { Step1ConceptRunner } from '../components/academy/Step1ConceptRunner';
import {
  DEFAULT_ADMIN_EVAL_CONFIG,
  buildConceptLearningCards,
  buildSystemSettingsUpdatesFromEvalConfig,
  buildVirtualWorkshopMerlinGuide,
  canOpenVirtualWorkshop,
  clearLessonFlowSnapshot,
  computeStep1EvaluationSummary,
  createStep1Session,
  formatVirtualWorkshopLabel,
  isMicrocontrollerLesson,
  loadAdminEvaluationConfig,
  loadLessonFlowSnapshot,
  parseAdminEvaluationConfigFromPublicSettings,
  parseVideoSource,
  resetAdminEvaluationConfig,
  resolveLearningFlowGuide,
  resolveLessonFormat,
  resolveLessonNavigationGates,
  resolveLessonPracticeVideoSource,
  resolveSixStepFlowGates,
  saveAdminEvaluationConfig,
  saveLessonFlowSnapshot,
  shouldShowAiFirmwarePracticeCard,
  shouldShowIdeButton,
} from '../lib/academy/evaluationEngine';
import type {
  AdminEvaluationConfig,
  MagicCelebrationKind,
  Step1SessionState,
} from '../lib/academy/evaluationEngine';
import {
  isMagicSoundMuted,
  playLabSuccessSound,
  playLessonApprovedSound,
  playQuizSuccessSound,
  toggleMagicSoundMuted,
} from '../lib/academy/magicSound';
import { useMagiaAssistant } from '../contexts/MagiaAssistantContext';
import { academyApi, projectsApi, systemSettingsApi } from '../lib/api';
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

  const [activeTab, setActiveTab] = useState<
    'theory' | 'lab' | 'quiz' | 'workshop' | 'video' | 'summary' | 'finished'
  >('theory');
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
  const [muted, setMuted] = useState<boolean>(() => isMagicSoundMuted());
  const [labMissionCompletedByKey, setLabMissionCompletedByKey] = useState<Record<string, boolean>>({});
  const [quizPassedByKey, setQuizPassedByKey] = useState<Record<string, boolean>>({});
  const [workshopCompletedByKey, setWorkshopCompletedByKey] = useState<Record<string, boolean>>({});
  const [workshopChecklistByKey, setWorkshopChecklistByKey] = useState<Record<string, number[]>>({});
  const [videoCompletedByKey, setVideoCompletedByKey] = useState<Record<string, boolean>>({});
  const [celebration, setCelebration] = useState<MagicCelebrationEvent | null>(null);
  const [snackbar, setSnackbar] = useState('');
  const [adminEditOpen, setAdminEditOpen] = useState(false);
  const [evalConfig, setEvalConfig] = useState<AdminEvaluationConfig>(() =>
    loadAdminEvaluationConfig(),
  );
  const [adminEvalConfigOpen, setAdminEvalConfigOpen] = useState(false);
  const [savingEvalConfig, setSavingEvalConfig] = useState(false);

  // Hidratar reglas globales de evaluación desde PostgreSQL (SystemSetting público)
  useEffect(() => {
    let active = true;
    systemSettingsApi
      .getPublic()
      .then((res) => {
        if (!active || !res?.values) return;
        const hydrated = parseAdminEvaluationConfigFromPublicSettings(
          res.values,
          loadAdminEvaluationConfig(),
        );
        saveAdminEvaluationConfig(hydrated);
        setEvalConfig(hydrated);
        setPassingPercent((prev) => hydrated.passingPercentage || prev);
      })
      .catch(() => {
        // Fallback offline seguro al caché en localStorage
      });
    return () => {
      active = false;
    };
  }, []);
  const [step1SessionsByKey, setStep1SessionsByKey] = useState<
    Record<string, Step1SessionState>
  >({});
  const [masteredBlocks, setMasteredBlocks] = useState<number[]>([]);
  const { setLessonContext, sendExternalPrompt, startVirtualWorkshopGuide } = useMagiaAssistant();
  const isAdmin = user?.role === 'admin';

  const lessonKey = course && lesson ? `${course.id}:${lesson.id}` : '';
  const lessonFormat = useMemo(() => resolveLessonFormat(course?.level), [course?.level]);
  const conceptCards = useMemo(
    () => (lesson ? buildConceptLearningCards(lesson, lessonFormat) : []),
    [lesson, lessonFormat],
  );
  const currentStep1Session = useMemo<Step1SessionState | null>(() => {
    if (!lessonKey) return null;
    return step1SessionsByKey[lessonKey] ?? createStep1Session(lessonKey, lessonFormat);
  }, [lessonKey, lessonFormat, step1SessionsByKey]);

  const triggerMagicCelebration = (
    kind: MagicCelebrationKind,
    streak?: number,
    badgeTitle?: string,
  ) => {
    setCelebration({
      id: Date.now() + Math.floor(Math.random() * 1000),
      kind,
      tier: kind === 'lesson' ? 'grand' : 'micro',
      streak,
      badgeTitle,
    });
    if (kind === 'quiz') {
      playQuizSuccessSound(undefined, streak);
    } else if (kind === 'lab') {
      playLabSuccessSound();
    } else {
      playLessonApprovedSound();
    }
  };

  const handleStep1SessionChange = (next: Step1SessionState) => {
    if (!lessonKey) return;
    const prevSession = step1SessionsByKey[lessonKey];
    if (!prevSession?.completed && next.completed) {
      const summary = computeStep1EvaluationSummary(next, conceptCards, evalConfig);
      if (summary.passed) {
        triggerMagicCelebration('lab', next.bestStreak, summary.badge.title);
      }
    }
    setStep1SessionsByKey((prev) => ({
      ...prev,
      [lessonKey]: next,
    }));
  };

  // Sincroniza masteredBlocks con las fichas dominadas en Step1ConceptRunner
  useEffect(() => {
    if (!currentStep1Session) {
      setMasteredBlocks([]);
      return;
    }
    const blockIndicesSet = new Set<number>();
    for (const cardIdx of currentStep1Session.masteredCardIndices) {
      const card = conceptCards[cardIdx];
      if (!card) continue;
      for (const bIdx of card.sourceBlockIndices) {
        blockIndicesSet.add(bIdx);
      }
    }
    setMasteredBlocks(Array.from(blockIndicesSet).sort((a, b) => a - b));
  }, [currentStep1Session, conceptCards]);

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
        const restored = found ? loadLessonFlowSnapshot(c.id, found.id) : null;
        const restoredKey = found ? `${c.id}:${found.id}` : '';
        if (restored && restoredKey) {
          setActiveTab(restored.activeTab);
          if (restored.step1Session) {
            setStep1SessionsByKey((prev) => ({ ...prev, [restoredKey]: restored.step1Session! }));
          }
          if (restored.labCompleted) {
            setLabMissionCompletedByKey((prev) => ({ ...prev, [restoredKey]: true }));
          }
          if (restored.quizPassed) {
            setQuizPassedByKey((prev) => ({ ...prev, [restoredKey]: true }));
          }
          if (restored.workshopCompleted) {
            setWorkshopCompletedByKey((prev) => ({ ...prev, [restoredKey]: true }));
          }
          if (restored.workshopChecklist && restored.workshopChecklist.length > 0) {
            setWorkshopChecklistByKey((prev) => ({
              ...prev,
              [restoredKey]: restored.workshopChecklist!,
            }));
          }
          if (restored.videoCompleted) {
            setVideoCompletedByKey((prev) => ({ ...prev, [restoredKey]: true }));
          }
          if (restored.lastScore && restored.lastScore > 0) {
            setLastScore(restored.lastScore);
          }
        } else {
          setActiveTab('theory');
        }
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

  // Persistir automáticamente el paso activo y progreso en sessionStorage
  // para retomar exactamente en el Paso 4 al volver del Taller Virtual (/simulator).
  useEffect(() => {
    if (loading || !course || !lesson || !lessonKey) return;
    if (activeTab === 'finished') return;
    saveLessonFlowSnapshot(course.id, lesson.id, {
      activeTab,
      step1Session: step1SessionsByKey[lessonKey] ?? null,
      labCompleted: Boolean(labMissionCompletedByKey[lessonKey]),
      quizPassed: Boolean(quizPassedByKey[lessonKey]),
      workshopCompleted: Boolean(workshopCompletedByKey[lessonKey]),
      workshopChecklist: workshopChecklistByKey[lessonKey] ?? [],
      videoCompleted: Boolean(videoCompletedByKey[lessonKey]),
      lastScore,
    });
  }, [
    loading,
    course,
    lesson,
    lessonKey,
    activeTab,
    step1SessionsByKey,
    labMissionCompletedByKey,
    quizPassedByKey,
    workshopCompletedByKey,
    workshopChecklistByKey,
    videoCompletedByKey,
    lastScore,
  ]);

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
  const isMcuLesson = isMicrocontrollerLesson(lesson);
  const practiceVideoSource = resolveLessonPracticeVideoSource({
    lessonKey,
    lessonId: lesson.id,
    lessonIndex: currentLessonIndex,
    lessonVideoUrl: lesson.videoUrl,
    config: evalConfig,
  });
  const hasValidPracticeVideo = parseVideoSource(practiceVideoSource).kind !== 'none';
  const hasRequiredVideo = hasValidPracticeVideo && evalConfig.requireVideoWatch !== false;
  const isCurrentVideoCompleted = Boolean(lessonKey && videoCompletedByKey[lessonKey]);
  const isCurrentQuizPassed = Boolean(lessonKey && quizPassedByKey[lessonKey]);
  const isCurrentWorkshopCompleted = Boolean(lessonKey && workshopCompletedByKey[lessonKey]);
  const isCurrentLabCompleted = Boolean(
    (lessonKey && labMissionCompletedByKey[lessonKey]) || currentPracticeCompletion?.completed,
  );
  const navGates = resolveLessonNavigationGates({
    session: currentStep1Session,
    cards: conceptCards,
    evalConfig,
    lessonApproved: isLessonApproved(lesson.id),
    hasInteractiveLab,
    labMissionCompleted: isCurrentLabCompleted,
    hasRequiredVideo: false,
    videoCompleted: isCurrentVideoCompleted,
  });
  const sixStepGates = resolveSixStepFlowGates({
    step1Approved: navGates.step1Approved,
    quizPassed: isCurrentQuizPassed,
    workshopCompleted: isCurrentWorkshopCompleted,
    hasRequiredVideo,
    videoCompleted: isCurrentVideoCompleted,
    lessonApproved: isLessonApproved(lesson.id),
  });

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
    if (lessonKey) {
      setLabMissionCompletedByKey((prev) => ({ ...prev, [lessonKey]: true }));
    }
    setBonusXp((b) => b + amount);
    triggerMagicCelebration('lab');
    setSnackbar(`¡Misión interactiva superada! +${amount} XP Bonus añadidos.`);
  };

  const handleCheckAnswer = () => {
    if (selectedOpt === null || !currentQuestion) return;
    setChecked(true);
    if (selectedOpt === currentQuestion.correctIndex) {
      const nextStreak = comboStreak + 1;
      triggerMagicCelebration('quiz', nextStreak);
      setCorrectCount((c) => c + 1);
      setComboStreak(nextStreak);
    } else {
      if (!muted) soundFx.playErrorBuzz();
      setComboStreak(0);
      setHearts((h) => Math.max(0, h - 1));
    }
  };

  const handleRecoverHeart = () => {
    setHearts((h) => Math.min(5, h + 1));
    soundFx.playSuccessXp();
    setSnackbar('¡Repaso completado! Recuperaste +1 ❤️ vida.');
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 < lesson.questions.length) {
      setQIndex((i) => i + 1);
      setSelectedOpt(null);
      setChecked(false);
      return;
    }

    const score = Math.round((correctCount / Math.max(1, lesson.questions.length)) * 100);
    const passedLocally = score >= passingPercent;
    const earned = passedLocally ? Math.round(lesson.xpReward * comboMultiplier) + bonusXp : 0;
    const praise = passedLocally
      ? `🎉 ¡Excelente trabajo! Superaste el reto de "${lesson.title}" con ${score}%.`
      : `Obtuviste ${score}%. Necesitas al menos ${passingPercent}% para aprobar el reto y avanzar al Taller Virtual.`;

    // El guardado oficial de "Lección Completada" en backend (+XP e insignias)
    // se difiere exclusivamente al botón "Completar Lección ✓" del Paso 6.
    setLastScore(score);
    setLessonPassed(passedLocally);
    setPraiseMessage(praise);
    setXpAwarded(earned);

    if (passedLocally) {
      if (lessonKey) {
        setQuizPassedByKey((prev) => ({ ...prev, [lessonKey]: true }));
      }
      triggerMagicCelebration('lab');
      setActiveTab('workshop');
    } else {
      if (!muted) soundFx.playErrorBuzz();
      setActiveTab('finished');
    }
  };

  const handleOfficialCompleteLesson = async () => {
    if (!currentStep1Session) return;
    const summary = computeStep1EvaluationSummary(
      currentStep1Session,
      conceptCards,
      evalConfig,
    );
    const finalScore = lastScore > 0 ? lastScore : summary.percentage;
    const passedLocally = finalScore >= passingPercent;
    let earned = passedLocally ? Math.round(lesson.xpReward * comboMultiplier) + bonusXp : 0;
    let praise = passedLocally
      ? `🎉 ¡Excelente trabajo! Aprobaste "${lesson.title}" con ${finalScore}%.`
      : `Obtuviste ${finalScore}%. Necesitas al menos ${passingPercent}% para aprobar esta lección.`;
    let unlockedNow: StudentBadge[] = [];
    let finalPassed = passedLocally;

    if (isAuthenticated) {
      try {
        const res = await academyApi.completeLesson({
          courseId: course.id,
          lessonId: lesson.id,
          score: finalScore,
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

    setLastScore(finalScore);
    setLessonPassed(finalPassed);
    setPraiseMessage(praise);
    setNewBadges(unlockedNow);
    setXpAwarded(earned);
    clearLessonFlowSnapshot(course.id, lesson.id);
    triggerMagicCelebration('lesson', summary.bestStreak, summary.badge.title);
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
              <Tooltip title={muted ? 'Activar sonidos mágicos' : 'Silenciar sonidos mágicos'}>
                <IconButton
                  size="small"
                  aria-label={muted ? 'Activar sonidos mágicos' : 'Silenciar sonidos mágicos'}
                  onClick={() => {
                    const nextMuted = toggleMagicSoundMuted();
                    setMuted(nextMuted);
                    if (soundFx.isMuted() !== nextMuted) {
                      soundFx.toggleMute();
                    }
                  }}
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
                      <>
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
                        <Button
                          size="small"
                          variant="outlined"
                          color="primary"
                          startIcon={<TuneRoundedIcon />}
                          onClick={() => setAdminEvalConfigOpen(true)}
                          sx={{ fontWeight: 800, py: 0.25 }}
                        >
                          Configurar Evaluación (Admin)
                        </Button>
                      </>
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
                    <LearningFlowStepper
                      guide={resolveLearningFlowGuide({
                        activeTab,
                        session: currentStep1Session,
                        cards: conceptCards,
                        gates: navGates,
                        labCompleted: Boolean(
                          (lessonKey && labMissionCompletedByKey[lessonKey]) ||
                            currentPracticeCompletion?.completed,
                        ),
                        quizPassed: isCurrentQuizPassed,
                        workshopCompleted: isCurrentWorkshopCompleted,
                        hasRequiredVideo,
                        videoCompleted: isCurrentVideoCompleted,
                        lessonApproved: isLessonApproved(lesson.id),
                      })}
                    />
                  )}

              {activeTab === 'lab' && hasInteractiveLab && (
                <Paper sx={{ p: { xs: 2, md: 3 }, borderRadius: 4, border: '1px solid', borderColor: 'divider' }}>
                  {renderInteractiveLab()}
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1.5, mt: 3, flexWrap: 'wrap' }}>
                    {isMcuLesson && (
                      <Tooltip title={navGates.canClickBlocksIde ? '' : navGates.blocksIdeReason} arrow>
                        <span>
                          <Button
                            variant="outlined"
                            color="success"
                            startIcon={navGates.canClickBlocksIde ? <RocketLaunchRoundedIcon /> : <LockRoundedIcon />}
                            disabled={!navGates.canClickBlocksIde || openingIde}
                            onClick={handleOpenInIde}
                          >
                            {openingIde ? 'Preparando IDE...' : tierMeta.ideButtonLabel}
                          </Button>
                        </span>
                      </Tooltip>
                    )}

                    <Tooltip title={navGates.canAccessStep3Tab ? '' : navGates.step3TabReason} arrow>
                      <span>
                        <Button
                          variant="contained"
                          color="secondary"
                          size="large"
                          disabled={!navGates.canAccessStep3Tab}
                          startIcon={!navGates.canAccessStep3Tab ? <LockRoundedIcon /> : undefined}
                          endIcon={navGates.canAccessStep3Tab ? <ArrowForwardRoundedIcon /> : undefined}
                          onClick={() => setActiveTab('quiz')}
                          sx={{ fontWeight: 900, borderRadius: 2.5 }}
                        >
                          Continuar al Paso 3 · Haciendo y Reto
                        </Button>
                      </span>
                    </Tooltip>
                  </Box>
                </Paper>
              )}

              {/* PASO 4 · TALLER VIRTUAL (PROYECTO PRÁCTICO GUIADO POR MAGO MERLÍN) */}
              {activeTab === 'workshop' && (() => {
                const merlinGuide = buildVirtualWorkshopMerlinGuide({
                  courseId: course.id,
                  courseTitle: course.title,
                  courseLevel: course.level,
                  lessonId: lesson.id,
                  lessonTitle: lesson.title,
                  lessonSummary: lesson.summary,
                });
                return (
                  <Paper
                    variant="outlined"
                    sx={{
                      p: { xs: 2.5, md: 3.5 },
                      borderRadius: 4,
                      borderColor: 'rgba(0, 245, 212, 0.55)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <RocketLaunchRoundedIcon color="primary" />
                        <Typography variant="h6" fontWeight={900}>
                          Paso 4 · Proyecto Práctico en el Taller Virtual
                        </Typography>
                      </Box>
                      <Chip
                        size="small"
                        color={isCurrentWorkshopCompleted ? 'success' : 'primary'}
                        icon={isCurrentWorkshopCompleted ? <CheckCircleRoundedIcon /> : <AutoAwesomeRoundedIcon />}
                        label={isCurrentWorkshopCompleted ? 'Proyecto verificado' : 'Guía activa · Mago Merlín'}
                        sx={{ fontWeight: 800 }}
                      />
                    </Box>

                    <Typography variant="body2" color="text.secondary">
                      Construye el proyecto práctico de <strong>{lesson.title}</strong> en el <strong>Taller Virtual</strong> siguiendo el flujo guiado por <strong>Mago Merlín</strong> (abre el Taller Virtual o marca el checklist de pasos completados para continuar):
                    </Typography>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.35, pl: 0.5 }}>
                      {merlinGuide.steps.map((stepText, stepIdx) => {
                        const checkedSteps = (lessonKey && workshopChecklistByKey[lessonKey]) || [];
                        const isChecked = isCurrentWorkshopCompleted || checkedSteps.includes(stepIdx);
                        return (
                          <FormControlLabel
                            key={stepText}
                            control={
                              <Checkbox
                                size="small"
                                color="success"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (!lessonKey) return;
                                  const nextChecked = e.target.checked
                                    ? Array.from(new Set([...checkedSteps, stepIdx]))
                                    : checkedSteps.filter((idx) => idx !== stepIdx);
                                  setWorkshopChecklistByKey((prev) => ({
                                    ...prev,
                                    [lessonKey]: nextChecked,
                                  }));
                                  if (nextChecked.length >= merlinGuide.steps.length) {
                                    setWorkshopCompletedByKey((prev) => ({
                                      ...prev,
                                      [lessonKey]: true,
                                    }));
                                  }
                                }}
                              />
                            }
                            label={
                              <Typography variant="body2" fontWeight={700}>
                                {stepText}
                              </Typography>
                            }
                          />
                        );
                      })}
                    </Box>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, pt: 1 }}>
                      <Button
                        variant="outlined"
                        color="primary"
                        startIcon={<RocketLaunchRoundedIcon />}
                        onClick={() => {
                          if (lessonKey) {
                            setWorkshopCompletedByKey((prev) => ({ ...prev, [lessonKey]: true }));
                          }
                          saveLessonFlowSnapshot(course.id, lesson.id, {
                            activeTab: 'workshop',
                            step1Session: currentStep1Session,
                            labCompleted: isCurrentLabCompleted,
                            quizPassed: isCurrentQuizPassed,
                            workshopCompleted: true,
                            workshopChecklist: (lessonKey && workshopChecklistByKey[lessonKey]) || [],
                            videoCompleted: isCurrentVideoCompleted,
                            lastScore,
                          });
                          startVirtualWorkshopGuide(
                            { lessonKey: merlinGuide.lessonKey, context: merlinGuide.context },
                            merlinGuide.initialPrompt,
                          );
                          navigate(
                            `/simulator?lessonId=${encodeURIComponent(lesson.id)}&courseId=${encodeURIComponent(course.id)}&mode=practice`,
                          );
                        }}
                        sx={{ fontWeight: 900, borderRadius: 2.5 }}
                      >
                        Abrir Taller Virtual
                      </Button>

                      <Tooltip
                        title={sixStepGates.canAccessStep5Video ? '' : sixStepGates.step5Reason}
                        arrow
                      >
                        <span>
                          <Button
                            variant="contained"
                            color="success"
                            size="large"
                            disabled={!sixStepGates.canAccessStep5Video}
                            startIcon={!sixStepGates.canAccessStep5Video ? <LockRoundedIcon /> : undefined}
                            endIcon={sixStepGates.canAccessStep5Video ? <ArrowForwardRoundedIcon /> : undefined}
                            onClick={() => {
                              triggerMagicCelebration('lab');
                              setActiveTab('video');
                            }}
                            sx={{ fontWeight: 900, borderRadius: 2.5 }}
                          >
                            Continuar al Paso 5 · Video Real
                          </Button>
                        </span>
                      </Tooltip>
                    </Box>
                  </Paper>
                );
              })()}

              {/* PASO 5 · VIDEO REAL (ÚNICO POR TEMA) */}
              {activeTab === 'video' && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: { xs: 2.5, md: 3.5 },
                    borderRadius: 4,
                    borderColor: 'rgba(0, 245, 212, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <Typography variant="h6" fontWeight={900}>
                    Paso 5 · Video de Práctica Real del Tema
                  </Typography>

                  {hasValidPracticeVideo ? (
                    <LessonVideoPlayer
                      videoSource={practiceVideoSource}
                      required={hasRequiredVideo}
                      requireFullFinish={true}
                      completed={isCurrentVideoCompleted}
                      onVideoCompleted={() => {
                        if (lessonKey) {
                          setVideoCompletedByKey((prev) => ({ ...prev, [lessonKey]: true }));
                        }
                        triggerMagicCelebration('lab');
                        setSnackbar('🎬 ¡Video real completado! Ya puedes avanzar al Resumen y Logros.');
                      }}
                    />
                  ) : (
                    <Alert severity="info" sx={{ borderRadius: 2.5 }}>
                      Esta lección aún no tiene un video asignado en la configuración de Administración. Puedes avanzar directamente al Resumen y Logros.
                    </Alert>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1 }}>
                    <Tooltip
                      title={
                        sixStepGates.canAccessStep6Summary ? '' : sixStepGates.step6Reason
                      }
                      arrow
                    >
                      <span>
                        <Button
                          variant="contained"
                          color="primary"
                          size="large"
                          disabled={!sixStepGates.canAccessStep6Summary}
                          startIcon={!sixStepGates.canAccessStep6Summary ? <LockRoundedIcon /> : undefined}
                          endIcon={sixStepGates.canAccessStep6Summary ? <ArrowForwardRoundedIcon /> : undefined}
                          onClick={() => setActiveTab('summary')}
                          sx={{ fontWeight: 900, borderRadius: 2.5 }}
                        >
                          Continuar al Resumen
                        </Button>
                      </span>
                    </Tooltip>
                  </Box>
                </Paper>
              )}

              {/* PASO 6 · RESUMEN DEL TEMA, ESTADÍSTICAS Y BOTÓN FINAL */}
              {activeTab === 'summary' && currentStep1Session && (
                <LessonSummaryClosureCard
                  lessonTitle={lesson.title}
                  cards={conceptCards}
                  summary={computeStep1EvaluationSummary(currentStep1Session, conceptCards, evalConfig)}
                  finalAccuracyPercent={lastScore > 0 ? lastScore : computeStep1EvaluationSummary(currentStep1Session, conceptCards, evalConfig).percentage}
                  completedAlready={isLessonApproved(lesson.id)}
                  onCompleteLesson={() => {
                    void handleOfficialCompleteLesson();
                  }}
                />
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

                  {/* Bloque de apertura para la lección introductoria eb-0: Pregunta + Concepto + Video */}
                  {lesson.id === 'eb-0' && (
                    <Paper
                      variant="outlined"
                      sx={{
                        p: { xs: 2, md: 3 },
                        mb: 3,
                        borderRadius: 3.5,
                        borderColor: 'rgba(0, 245, 212, 0.5)',
                        background: isDark
                          ? 'linear-gradient(135deg, rgba(0, 245, 212, 0.08) 0%, rgba(15, 23, 42, 0.7) 100%)'
                          : 'linear-gradient(135deg, rgba(240, 253, 250, 0.95) 0%, #FFFFFF 100%)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <Box>
                        <Chip
                          size="small"
                          color="primary"
                          label="Introducción al Curso · Video de Apertura"
                          sx={{ fontWeight: 900, mb: 1 }}
                        />
                        <Typography variant="h5" fontWeight={900} gutterBottom>
                          {lesson.title}
                        </Typography>
                        <Typography
                          variant="body1"
                          sx={{
                            fontSize: { xs: '1rem', md: '1.08rem' },
                            lineHeight: 1.72,
                            fontWeight: 600,
                            color: 'text.primary',
                          }}
                        >
                          {lesson.summary}
                        </Typography>
                      </Box>

                      {hasValidPracticeVideo && (
                        <LessonVideoPlayer
                          videoSource={practiceVideoSource}
                          required={false}
                          requireFullFinish={true}
                          completed={isCurrentVideoCompleted}
                          onVideoCompleted={() => {
                            if (lessonKey) {
                              setVideoCompletedByKey((prev) => ({ ...prev, [lessonKey]: true }));
                            }
                            triggerMagicCelebration('lab');
                            setSnackbar(
                              '🎬 ¡Video de apertura completado! Tu requisito de video ya quedó acreditado para el Paso 5.',
                            );
                          }}
                        />
                      )}
                    </Paper>
                  )}

                  {currentStep1Session && (
                    <Step1ConceptRunner
                      cards={conceptCards}
                      session={currentStep1Session}
                      evalConfig={evalConfig}
                      onChangeSession={handleStep1SessionChange}
                      onGoToLab={() => {
                        setActiveTab(hasInteractiveLab ? 'lab' : 'quiz');
                      }}
                      onPlaySuccessSound={() =>
                        triggerMagicCelebration(
                          'quiz',
                          (currentStep1Session?.currentStreak || 0) + 1,
                        )
                      }
                      onPlayErrorSound={() => {
                        if (!muted) soundFx.playErrorBuzz();
                      }}
                      onNotify={(msg) => setSnackbar(msg)}
                    />
                  )}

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

                  {(() => {
                    const step1Summary = currentStep1Session
                      ? computeStep1EvaluationSummary(currentStep1Session, conceptCards, evalConfig)
                      : null;
                    const workshopAccess = canOpenVirtualWorkshop({
                      step1Completed: Boolean(currentStep1Session?.completed),
                      step1Passed: Boolean(step1Summary?.passed),
                      lessonCompleted: isLessonApproved(lesson.id),
                      practiceCompleted: Boolean(currentPracticeCompletion?.completed),
                    });
                    const merlinGuide = buildVirtualWorkshopMerlinGuide({
                      courseId: course.id,
                      courseTitle: course.title,
                      courseLevel: course.level,
                      lessonId: lesson.id,
                      lessonTitle: lesson.title,
                      lessonSummary: lesson.summary,
                    });
                    const handleOpenVirtualWorkshop = () => {
                      if (!workshopAccess.unlocked) return;
                      startVirtualWorkshopGuide(
                        {
                          lessonKey: merlinGuide.lessonKey,
                          context: merlinGuide.context,
                        },
                        merlinGuide.initialPrompt,
                      );
                      navigate(
                        `/simulator?lessonId=${encodeURIComponent(lesson.id)}&courseId=${encodeURIComponent(course.id)}&mode=practice`,
                      );
                    };

                    const showLegacyLabToolCard = Boolean(
                      lesson.labTool &&
                        (lesson.labTool.blockMission ||
                          lesson.labTool.type === 'external' ||
                          (lesson.labTool.url !== '/schematics' && lesson.labTool.url !== '/simulator')),
                    );

                    return (
                      <>
                        {showLegacyLabToolCard && lesson.labTool && (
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
                            ) : lesson.labTool.url === '/schematics' || lesson.labTool.url === '/simulator' ? (
                              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
                                {!workshopAccess.unlocked && workshopAccess.missingRequirements.length > 0 && (
                                  <Typography variant="caption" sx={{ color: '#f87171', fontWeight: 700 }}>
                                    🔒 {workshopAccess.missingRequirements.join(' ')}
                                  </Typography>
                                )}
                                <Tooltip
                                  title={
                                    workshopAccess.unlocked
                                      ? ''
                                      : workshopAccess.missingRequirements.join(' ') ||
                                        'Completa y aprueba todas las fichas del Paso 1 para desbloquear.'
                                  }
                                  arrow
                                >
                                  <span>
                                    <Button
                                      variant="contained"
                                      color={currentPracticeCompletion?.completed ? 'success' : 'primary'}
                                      disabled={!workshopAccess.unlocked}
                                      startIcon={
                                        workshopAccess.unlocked ? <RocketLaunchRoundedIcon /> : <LockRoundedIcon />
                                      }
                                      onClick={handleOpenVirtualWorkshop}
                                      sx={{ fontWeight: 800 }}
                                    >
                                      {currentPracticeCompletion?.completed
                                        ? `✅ Revisar Práctica · ${formatVirtualWorkshopLabel(lesson.labTool.name)}`
                                        : formatVirtualWorkshopLabel(lesson.labTool.name)}
                                    </Button>
                                  </span>
                                </Tooltip>
                              </Box>
                            ) : (
                              <Button
                                variant={lesson.labTool.blockMission || currentPracticeCompletion?.completed ? 'contained' : 'outlined'}
                                color={currentPracticeCompletion?.completed ? 'success' : 'primary'}
                                onClick={() => navigate(lesson.labTool!.url)}
                                sx={{ alignSelf: 'flex-start', fontWeight: 800 }}
                              >
                                {currentPracticeCompletion?.completed
                                  ? `✅ Revisar Práctica · ${formatVirtualWorkshopLabel(lesson.labTool.name)}`
                                  : formatVirtualWorkshopLabel(lesson.labTool.name)}
                              </Button>
                            )}
                          </Paper>
                        )}
                      </>
                    );
                  })()}

                  {shouldShowAiFirmwarePracticeCard(course.level, lesson.title, lesson.summary) && (
                    <AiFirmwarePracticeCard
                      lessonTitle={lesson.title}
                      courseTitle={course.title}
                      defaultExpanded={lessonRequiresIde}
                      onSendChallengeToMagia={(prompt) => sendExternalPrompt(prompt)}
                    />
                  )}

                  <Box sx={{ display: 'flex', justifyContent: isMcuLesson ? 'space-between' : 'flex-end', flexWrap: 'wrap', gap: 1.5 }}>
                    {isMcuLesson && (
                      <Tooltip title={navGates.canClickBlocksIde ? '' : navGates.blocksIdeReason} arrow>
                        <span>
                          <Button
                            variant="outlined"
                            color="success"
                            startIcon={navGates.canClickBlocksIde ? <RocketLaunchRoundedIcon /> : <LockRoundedIcon />}
                            disabled={!navGates.canClickBlocksIde || openingIde}
                            onClick={handleOpenInIde}
                          >
                            {openingIde ? 'Preparando IDE...' : tierMeta.ideButtonLabel}
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                    {!hasInteractiveLab && (
                      <Tooltip title={navGates.canAccessStep3Tab ? '' : navGates.step3TabReason} arrow>
                        <span>
                          <Button
                            variant="contained"
                            color="primary"
                            size="large"
                            disabled={!navGates.canAccessStep3Tab}
                            startIcon={!navGates.canAccessStep3Tab ? <LockRoundedIcon /> : undefined}
                            endIcon={navGates.canAccessStep3Tab ? <ArrowForwardRoundedIcon /> : undefined}
                            onClick={() => setActiveTab('quiz')}
                          >
                            Ir al Paso 3 · Haciendo y Reto
                          </Button>
                        </span>
                      </Tooltip>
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
                        {qIndex + 1 < lesson.questions.length ? 'Siguiente Pregunta' : 'Finalizar Reto'}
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
                    {shouldShowIdeButton(lesson, course) && (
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

      {isAdmin && (
        <AdminEvaluationConfigModal
          open={adminEvalConfigOpen}
          config={evalConfig}
          saving={savingEvalConfig}
          onClose={() => setAdminEvalConfigOpen(false)}
          onSave={async (next) => {
            setSavingEvalConfig(true);
            const cached = saveAdminEvaluationConfig(next);
            setEvalConfig(cached);
            setPassingPercent(cached.passingPercentage);
            try {
              await systemSettingsApi.adminUpdate(buildSystemSettingsUpdatesFromEvalConfig(cached));
              setAdminEvalConfigOpen(false);
              setSnackbar('✅ Reglas de evaluación guardadas en PostgreSQL para todos los estudiantes.');
            } catch {
              setAdminEvalConfigOpen(false);
              setSnackbar('⚠️ Guardado en caché local (sin conexión al servidor).');
            } finally {
              setSavingEvalConfig(false);
            }
          }}
          onResetDefaults={async () => {
            setSavingEvalConfig(true);
            const defaults = resetAdminEvaluationConfig();
            setEvalConfig(defaults);
            setPassingPercent(defaults.passingPercentage);
            try {
              await systemSettingsApi.adminUpdate(
                buildSystemSettingsUpdatesFromEvalConfig(DEFAULT_ADMIN_EVAL_CONFIG),
              );
              setSnackbar('🔄 Reglas de evaluación restauradas en PostgreSQL.');
            } catch {
              setSnackbar('🔄 Reglas restauradas en caché local.');
            } finally {
              setSavingEvalConfig(false);
            }
          }}
        />
      )}

      <MagicCelebrationOverlay event={celebration} onDone={() => setCelebration(null)} />

      <Snackbar open={Boolean(snackbar)} autoHideDuration={3500} onClose={() => setSnackbar('')} message={snackbar} />
    </Box>
  );
};
