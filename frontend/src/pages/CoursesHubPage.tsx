import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Slider,
  Snackbar,
  Tab,
  Tabs,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import AssignmentTurnedInRoundedIcon from '@mui/icons-material/AssignmentTurnedInRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { PcbBackground } from '../components/PcbBackground';
import { LibraryBooksButton } from '../components/LibraryBooksButton';
import { StudentProfileModal } from '../components/StudentProfileModal';
import { StudentAchievementsPanel } from '../components/StudentAchievementsPanel';
import { TeacherGradebookPanel } from '../components/TeacherGradebookPanel';
import { AcademicCalendarPanel } from '../components/AcademicCalendarPanel';
import { AdminLessonManagerModal } from '../components/academy/AdminLessonManagerModal';
import { StudentAnalyticsPanel } from '../components/academy/StudentAnalyticsPanel';
import { AcademyHeroOnboarding } from '../components/academy/AcademyHeroOnboarding';
import type { LevelFilterValue } from '../components/academy/AcademyHeroOnboarding';
import { LevelLadderShowcase } from '../components/academy/LevelLadderShowcase';
import { LevelDiagnosticModal } from '../components/academy/LevelDiagnosticModal';
import type { DiagnosticSurveySubmission } from '../components/academy/LevelDiagnosticModal';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import { academyApi } from '../lib/api';
import { getPracticeCompletion } from '../lib/lessonPracticeCatalog';
import type {
  AcademicCalendarConfigItem,
  CourseDefinition,
  CourseLesson,
  CourseProgressItem,
  DiagnosticProfile,
  LeaderboardEntry,
  LegalGradeResult,
  PacingEvaluation,
  ProgressiveAccessResult,
  StudentBadge,
  StudentProfileItem,
  TeacherClassroomReport,
} from '../lib/api';
import { buildEnclosureStl } from '../lib/stlGenerator';
import { DEFAULT_RUBRIC_CRITERIA, openPrintableRubricPdf } from '../lib/rubricPdf';
import {
  PEDAGOGY_TIER_META,
  getRecommendedCourseIds,
  resolvePedagogyTier,
} from '../lib/adaptivePedagogy';

const StlViewer3D = lazy(() =>
  import('../components/StlViewer3D').then((m) => ({ default: m.StlViewer3D })),
);

const PLA_COLORS = [
  { label: 'Cian MagIA', value: '#00D4FF' },
  { label: 'Magenta IA', value: '#FF00E5' },
  { label: 'Negro Mate', value: '#334155' },
  { label: 'Naranja Maker', value: '#F59E0B' },
  { label: 'Blanco PLA', value: '#E2E8F0' },
];

export const CoursesHubPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { toggleTheme } = useThemeContext();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTabParam = searchParams.get('tab');
  const [tab, setTab] = useState<'students' | 'teachers' | 'fabrication' | 'analytics'>(
    initialTabParam === 'teachers'
      ? 'teachers'
      : initialTabParam === 'fabrication'
        ? 'fabrication'
        : initialTabParam === 'analytics' || user?.role === 'institution' || user?.role === 'guardian'
          ? 'analytics'
          : 'students',
  );
  const [levelAccess, setLevelAccess] = useState<ProgressiveAccessResult | null>(null);

  const [courses, setCourses] = useState<CourseDefinition[]>([]);
  const [profile, setProfile] = useState<DiagnosticProfile | null>(() => {
    try {
      const saved = localStorage.getItem('magia_diagnostic_guest');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [progress, setProgress] = useState<CourseProgressItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Encuesta diagnóstica gráfica y filtro visual de 7 niveles
  const [diagOpen, setDiagOpen] = useState(false);
  const [savingDiag, setSavingDiag] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<LevelFilterValue>('ALL');
  const [activeLadderId, setActiveLadderId] = useState<string | null>(null);

  // Generador paramétrico de carcasa 3D (.STL) + Visor Three.js
  const [boxLength, setBoxLength] = useState(90);
  const [boxWidth, setBoxWidth] = useState(60);
  const [boxHeight, setBoxHeight] = useState(32);
  const [boxWall, setBoxWall] = useState(2.5);
  const [boxName, setBoxName] = useState('Carcasa_ESP32_Proyecto');
  const [usbCutout, setUsbCutout] = useState(true);
  const [oledCutout, setOledCutout] = useState(false);
  const [ultrasonicCutout, setUltrasonicCutout] = useState(false);
  const [filamentColor, setFilamentColor] = useState('#00D4FF');

  const [snackbar, setSnackbar] = useState('');

  // Ficha estudiantil, logros, ranking y panel docente detallado
  const [studentProfile, setStudentProfile] = useState<StudentProfileItem | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [pendingLessonUrl, setPendingLessonUrl] = useState<string | null>(null);
  const [badges, setBadges] = useState<StudentBadge[]>([]);
  const [studentStats, setStudentStats] = useState({
    averageScore: 0,
    approvedCount: 0,
    streakDays: 1,
    rankTitle: 'Aprendiz',
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardScope, setLeaderboardScope] = useState<'global' | 'classroom'>('global');
  const [studentCalendar, setStudentCalendar] = useState<AcademicCalendarConfigItem | null>(null);
  const [studentPacing, setStudentPacing] = useState<PacingEvaluation | null>(null);
  const [studentLegalGrade, setStudentLegalGrade] = useState<LegalGradeResult | null>(null);
  const [passingPercent, setPassingPercent] = useState<number>(70);

  // Apartado Docentes: Aulas con rendimiento detallado y Generador de Rúbricas PDF
  const [teacherReports, setTeacherReports] = useState<TeacherClassroomReport[]>([]);
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('Secundaria');
  const [joinCode, setJoinCode] = useState('');
  const [rubricOpen, setRubricOpen] = useState(false);
  const [rubricSchool, setRubricSchool] = useState('Colegio Innovación STEM');
  const [rubricTeacher, setRubricTeacher] = useState('Prof. Tecnología');
  const [rubricProject, setRubricProject] = useState('Prototipo Robótico con ESP32 y Carcasa 3D');
  const [rubricGrade, setRubricGrade] = useState('3.er Año / Secundaria');

  // Gestión de lecciones integrada para rol Admin
  const isAdmin = user?.role === 'admin';
  const [adminLessonModal, setAdminLessonModal] = useState<{
    open: boolean;
    courseId: string;
    courseTitle: string;
    lesson: CourseLesson | null;
  }>({ open: false, courseId: '', courseTitle: '', lesson: null });

  const refreshCoursesCatalog = async () => {
    try {
      const list = await academyApi.getCourses();
      setCourses(list);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [list, lb] = await Promise.all([
          academyApi.getCourses(),
          academyApi.getLeaderboard('global').catch(() => []),
        ]);
        setCourses(list);
        setLeaderboard(lb);
        if (isAuthenticated) {
          const [state, reports] = await Promise.all([
            academyApi.getMyState(),
            academyApi.getTeacherStudents().catch(() => []),
          ]);
          if (state.profile) setProfile(state.profile);
          setStudentProfile(state.studentProfile || null);
          setProgress(state.progress || []);
          setBadges(state.badges || []);
          if (state.stats) setStudentStats(state.stats);
          setStudentCalendar(state.calendar || null);
          setStudentPacing(state.pacing || null);
          setStudentLegalGrade(state.finalLegalGrade || null);
          if (state.levelAccess) setLevelAccess(state.levelAccess);
          if (state.passingPercent) setPassingPercent(state.passingPercent);
          setTeacherReports(reports);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isAuthenticated]);

  const handleLeaderboardScopeChange = async (scope: 'global' | 'classroom') => {
    setLeaderboardScope(scope);
    try {
      const lb = await academyApi.getLeaderboard(
        scope,
        scope === 'classroom' ? studentProfile?.classroomId || undefined : undefined,
      );
      setLeaderboard(lb);
    } catch {
      setLeaderboard([]);
    }
  };

  const progressByKey = new Map<string, CourseProgressItem>();
  progress.forEach((p) => progressByKey.set(`${p.courseId}:${p.lessonId}`, p));

  const isLessonApproved = (courseId: string, lessonId: string) => {
    const p = progressByKey.get(`${courseId}:${lessonId}`);
    if (p && p.completed && p.score >= passingPercent) return true;
    const practiceDone = getPracticeCompletion(user?.id, lessonId);
    return Boolean(practiceDone?.completed);
  };

  const handleOpenLesson = (courseId: string, lessonId: string) => {
    const targetUrl = `/cursos/${courseId}/leccion/${lessonId}`;
    if (isAuthenticated && !studentProfile) {
      setPendingLessonUrl(targetUrl);
      setProfileModalOpen(true);
      return;
    }
    navigate(targetUrl);
  };

  const handleSaveDiagnostic = async (sub: DiagnosticSurveySubmission) => {
    setSavingDiag(true);
    try {
      if (isAuthenticated) {
        const res = await academyApi.saveDiagnostic({
          audienceRole: sub.audienceRole,
          ageGroup: sub.ageGroup,
          skillLevel: sub.skillLevel,
          interests: sub.interests,
        });
        setProfile(res.profile);
        if (sub.audienceRole === 'teacher') setTab('teachers');
        else if (sub.interests.includes('fabricacion-3d')) setTab('fabrication');
        else {
          setTab('students');
          setSelectedLevel(sub.recommendedLevel);
        }
        setSnackbar(`¡Ruta personalizada asignada: ${res.recommendedCourse.title}! (+25 XP)`);
      } else {
        const guestProfile: DiagnosticProfile = {
          audienceRole: sub.audienceRole,
          ageGroup: sub.ageGroup,
          skillLevel: sub.skillLevel,
          interests: sub.interests,
          recommendedTrack: sub.recommendedCourseId,
          xp: 25,
          streakDays: 1,
          hearts: 5,
        };
        localStorage.setItem('magia_diagnostic_guest', JSON.stringify(guestProfile));
        setProfile(guestProfile);
        if (sub.audienceRole === 'teacher') setTab('teachers');
        else {
          setTab('students');
          setSelectedLevel(sub.recommendedLevel);
        }
        setSnackbar(`¡Nivel recomendado: ${sub.recommendedLevel}! Regístrate para guardar tu XP en la nube.`);
      }
      setDiagOpen(false);
    } catch (err: unknown) {
      setSnackbar(err instanceof Error ? err.message : 'Error al guardar diagnóstico.');
    } finally {
      setSavingDiag(false);
    }
  };

  const handleDownloadStl = () => {
    const stlContent = buildEnclosureStl({
      lengthMm: boxLength,
      widthMm: boxWidth,
      heightMm: boxHeight,
      wallMm: boxWall,
      usbCutout,
      oledCutout,
      ultrasonicCutout,
    });
    const blob = new Blob([stlContent], { type: 'model/stl' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${boxName.replace(/[^a-zA-Z0-9_-]/g, '_')}.stl`;
    a.click();
    URL.revokeObjectURL(url);
    setSnackbar(
      `Archivo ${boxName}.stl (${boxLength}×${boxWidth}×${boxHeight} mm) descargado listo para imprimir en 3D.`,
    );
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    try {
      await academyApi.createClassroom({ name: newClassName.trim(), gradeLevel: newClassGrade });
      const updated = await academyApi.getTeacherStudents();
      setTeacherReports(updated);
      setNewClassName('');
      setSnackbar('¡Aula creada! Comparte el código MAGIA-XXXX con tus estudiantes.');
    } catch (err: unknown) {
      setSnackbar(err instanceof Error ? err.message : 'Inicia sesión para crear aulas.');
    }
  };

  const handleJoinClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    try {
      const res = await academyApi.joinClassroom(joinCode.trim());
      setJoinCode('');
      setSnackbar(`¡Te uniste al aula "${res.classroom.name}" (${res.classroom.code})!`);
    } catch (err: unknown) {
      setSnackbar(err instanceof Error ? err.message : 'Código de aula inválido.');
    }
  };

  const handleGenerateRubricPdf = () => {
    const opened = openPrintableRubricPdf({
      schoolName: rubricSchool,
      teacherName: rubricTeacher,
      projectTitle: rubricProject,
      gradeLevel: rubricGrade,
      criteria: DEFAULT_RUBRIC_CRITERIA,
    });
    if (!opened) {
      setSnackbar('Permite ventanas emergentes para abrir el visor de impresión/PDF.');
    } else {
      setRubricOpen(false);
    }
  };

  const pedagogyTier = resolvePedagogyTier(
    studentProfile?.age,
    studentProfile?.schoolYear,
    profile?.skillLevel,
  );
  const tierMeta = PEDAGOGY_TIER_META[pedagogyTier];
  const recommendedByTier = getRecommendedCourseIds(pedagogyTier);
  const topRecommendedId = recommendedByTier[0];

  const studentCourses = [...courses.filter((c) => c.audience === 'student')].sort((a, b) => {
    const idxA = recommendedByTier.indexOf(a.id);
    const idxB = recommendedByTier.indexOf(b.id);
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    return rankA - rankB;
  });
  const teacherCourses = courses.filter((c) => c.audience === 'teacher');
  const fabricationCourses = courses.filter((c) => c.audience === 'fabrication');

  const xp = profile?.xp ?? 0;
  const streak = profile?.streakDays ?? 1;
  const hearts = profile?.hearts ?? 5;
  const currentLevel = Math.floor(xp / 150) + 1;

  const renderCourseCard = (course: CourseDefinition) => {
    const isRecommended =
      profile?.recommendedTrack === course.id || topRecommendedId === course.id;
    const isTierTopPick = topRecommendedId === course.id;
    const doneCount = course.lessons.filter((l) => isLessonApproved(course.id, l.id)).length;
    const pct = course.lessons.length
      ? Math.round((doneCount / course.lessons.length) * 100)
      : 0;
    const firstPendingIdx = course.lessons.findIndex((l) => !isLessonApproved(course.id, l.id));

    return (
      <Card
        key={course.id}
        sx={{
          borderRadius: 3.5,
          border: '2px solid',
          borderColor: isRecommended ? course.color : 'divider',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <Box sx={{ height: 6, background: `linear-gradient(90deg, ${course.color}, #FF00E5)` }} />
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Chip
                label={course.level}
                size="small"
                sx={{ fontWeight: 800, color: course.color, backgroundColor: `${course.color}1A` }}
              />
              <Chip label={course.ageRange} size="small" variant="outlined" />
              {isRecommended && (
                <Chip
                  icon={<AutoAwesomeRoundedIcon sx={{ fontSize: 15 }} />}
                  label={
                    isTierTopPick
                      ? `Recomendado · Nivel ${tierMeta.shortLabel}`
                      : 'Recomendado para ti'
                  }
                  size="small"
                  color="secondary"
                  sx={{ fontWeight: 700 }}
                />
              )}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="caption" fontWeight={700} color="text.secondary">
                {doneCount}/{course.lessons.length} lecciones · {pct}%
              </Typography>
              {isAdmin && (
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<AddRoundedIcon />}
                  onClick={() =>
                    setAdminLessonModal({
                      open: true,
                      courseId: course.id,
                      courseTitle: course.title,
                      lesson: null,
                    })
                  }
                  sx={{ py: 0.2, px: 1, fontSize: '0.72rem', fontWeight: 800 }}
                >
                  Nueva Lección
                </Button>
              )}
            </Box>
          </Box>

          <Typography variant="h6" fontWeight={800} gutterBottom>
            {course.title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {course.subtitle}
          </Typography>

          <LinearProgress
            variant="determinate"
            value={pct}
            sx={{
              height: 8,
              borderRadius: 4,
              mb: 2.5,
              backgroundColor: `${course.color}20`,
              '& .MuiLinearProgress-bar': { backgroundColor: course.color },
            }}
          />

          {/* Banner de Cronograma Escolar Normativo del Estudiante */}
          {course.id === 'electronica-basica' && studentCalendar && (
            <Alert
              severity={
                studentPacing?.status === 'AT_RISK'
                  ? 'error'
                  : studentPacing?.status === 'SLIGHTLY_BEHIND'
                    ? 'warning'
                    : 'success'
              }
              icon={<CalendarMonthRoundedIcon />}
              sx={{ mb: 2, borderRadius: 2.5 }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Box>
                  <Typography variant="caption" fontWeight={900} display="block">
                    {studentCalendar.name} · Ritmo: {studentCalendar.lessonsPerWeek} lecc./semana
                  </Typography>
                  <Typography variant="caption">
                    {studentPacing?.message || 'Al día con tu cronograma.'}
                    {studentLegalGrade ? ` · Promedio actual: ${studentLegalGrade.formatted}` : ''}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={
                    studentPacing?.status === 'AT_RISK'
                      ? `🔴 Atraso (${studentPacing.behindBy})`
                      : studentPacing?.status === 'SLIGHTLY_BEHIND'
                        ? '🟡 Falta 1 lección'
                        : '🟢 Al día'
                  }
                  sx={{ fontWeight: 900 }}
                />
              </Box>
            </Alert>
          )}

          {/* Bloqueo de acceso progresivo por nivel (Principiante -> Intermedio -> Avanzado) */}
          {!isAdmin && levelAccess?.courseLocks?.[course.id]?.locked && (
            <Alert severity="warning" icon={<LockRoundedIcon />} sx={{ mb: 2, borderRadius: 2.5 }}>
              <strong>Nivel {course.level} bloqueado temporalmente:</strong>{' '}
              {levelAccess.courseLocks[course.id].reason}
            </Alert>
          )}

          {/* Camino de nodos secuencial estilo Duolingo con candados y cortes por Lapso */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {course.lessons.map((lesson, idx) => {
              const lessonNum = idx + 1;
              const prog = progressByKey.get(`${course.id}:${lesson.id}`);
              const isDone = isLessonApproved(course.id, lesson.id);
              const prevLesson = idx > 0 ? course.lessons[idx - 1] : null;
              const isCourseLevelLocked = Boolean(!isAdmin && levelAccess?.courseLocks?.[course.id]?.locked);
              const isLocked = Boolean(
                isCourseLevelLocked || (prevLesson && !isLessonApproved(course.id, prevLesson.id)),
              );
              const isCurrent = !isLocked && !isDone && idx === firstPendingIdx;

              const calForCourse = course.id === 'electronica-basica' ? studentCalendar : null;
              const termHeader = calForCourse?.termsConfig.find((t) => t.fromLesson === lessonNum);
              const schedItem = calForCourse?.schedule.find((s) => s.lessonNumber === lessonNum);

              return (
                <React.Fragment key={lesson.id}>
                  {termHeader && (
                    <Box
                      sx={{
                        mt: idx === 0 ? 0.25 : 1.5,
                        mb: 0.25,
                        px: 1.5,
                        py: 0.75,
                        borderRadius: 2,
                        backgroundColor: 'rgba(0, 245, 212, 0.1)',
                        borderLeft: '4px solid #00F5D4',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1,
                      }}
                    >
                      <Typography variant="caption" fontWeight={900} color="primary">
                        📅 {termHeader.name} · Lecciones {termHeader.fromLesson}–{termHeader.toLesson}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontWeight={700}>
                        {termHeader.startDate} → {termHeader.endDate}
                      </Typography>
                    </Box>
                  )}
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.6,
                      borderRadius: 2.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.5,
                      opacity: isLocked ? 0.58 : 1,
                      borderColor: isDone
                        ? '#00FF87'
                        : isCurrent
                          ? '#00F5D4'
                          : 'divider',
                      boxShadow: isCurrent ? '0 0 16px rgba(0, 245, 212, 0.22)' : 'none',
                      backgroundColor: isDone
                        ? 'rgba(0, 255, 135, 0.08)'
                        : isCurrent
                          ? 'rgba(0, 245, 212, 0.09)'
                          : isDark
                            ? 'rgba(255,255,255,0.02)'
                            : 'rgba(13,148,136,0.03)',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          backgroundColor: isDone
                            ? '#00FF87'
                            : isLocked
                              ? 'rgba(148, 163, 184, 0.18)'
                              : `${course.color}28`,
                          color: isDone ? '#02181B' : isLocked ? 'text.secondary' : course.color,
                        }}
                      >
                        {isDone ? (
                          <CheckCircleRoundedIcon fontSize="small" />
                        ) : isLocked ? (
                          <LockRoundedIcon fontSize="small" />
                        ) : (
                          lessonNum
                        )}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                          <Typography variant="subtitle2" fontWeight={700} noWrap>
                            {lesson.title}
                          </Typography>
                          {isDone && prog && (
                            <Chip
                              label={`${prog.score}%`}
                              size="small"
                              color="success"
                              sx={{ height: 20, fontSize: '0.7rem', fontWeight: 900 }}
                            />
                          )}
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block" noWrap>
                          {isLocked
                            ? `Supera la lección anterior con ≥ ${passingPercent}% para desbloquear${schedItem ? ` · Meta: ${schedItem.targetDate}` : ''}`
                            : `${lesson.durationMin} min · +${lesson.xpReward} XP${schedItem ? ` · Meta: ${schedItem.targetDate}` : ''}${prog && !isDone ? ` · Último intento: ${prog.score}%` : ''}`}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                      {isAdmin && (
                        <Tooltip title="Editar tema, multimedia, recursos o quiz (Admin)">
                          <IconButton
                            size="small"
                            color="secondary"
                            onClick={() =>
                              setAdminLessonModal({
                                open: true,
                                courseId: course.id,
                                courseTitle: course.title,
                                lesson,
                              })
                            }
                          >
                            <EditRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip
                        title={
                          isLocked && !isAdmin
                            ? `Supera la lección anterior con ≥ ${passingPercent}% para desbloquear`
                            : isDone
                              ? 'Repasar lección'
                              : 'Iniciar lección'
                        }
                      >
                        <span>
                          <Button
                            size="small"
                            variant={isDone ? 'outlined' : 'contained'}
                            color={isDone ? 'success' : 'primary'}
                            disabled={isLocked && !isAdmin}
                            startIcon={isLocked && !isAdmin ? <LockRoundedIcon /> : <PlayArrowRoundedIcon />}
                            onClick={() => handleOpenLesson(course.id, lesson.id)}
                            sx={{ flexShrink: 0 }}
                          >
                            {isLocked && !isAdmin ? 'Bloqueada' : isDone ? 'Repasar' : 'Iniciar'}
                          </Button>
                        </span>
                      </Tooltip>
                    </Box>
                  </Paper>
                </React.Fragment>
              );
            })}
          </Box>

          {/* Materiales del curso conectados al Buscador Local */}
          <Divider sx={{ my: 2 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {course.recommendedMaterials.slice(0, 3).map((mat) => (
                <Chip key={mat} label={mat} size="small" variant="outlined" />
              ))}
            </Box>
            <Button
              size="small"
              startIcon={<LocationOnRoundedIcon />}
              onClick={() =>
                navigate(
                  `/materiales?items=${encodeURIComponent(course.recommendedMaterials.join(','))}`,
                )
              }
            >
              Buscar materiales en mi ciudad
            </Button>
          </Box>
        </CardContent>
      </Card>
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'transparent', position: 'relative' }}>
      <PcbBackground height={700} />
      {/* Barra superior gamificada estilo Duolingo */}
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
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', py: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
                <Logo size="small" />
              </Box>
              <Button
                size="small"
                variant="outlined"
                startIcon={<HomeRoundedIcon />}
                onClick={() => navigate('/')}
              >
                Portal Inicio
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<MemoryRoundedIcon />}
                onClick={() => navigate('/dashboard')}
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Ir a Proyectos
              </Button>
              <LibraryBooksButton onClick={() => navigate('/biblioteca')} />
            </Box>

            {/* Contadores estilo Duolingo */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Chip
                icon={<LocalFireDepartmentRoundedIcon sx={{ color: '#F59E0B !important' }} />}
                label={`${streak} días`}
                size="small"
                variant="outlined"
                sx={{ fontWeight: 800, borderColor: '#F59E0B' }}
              />
              <Chip
                icon={<BoltRoundedIcon sx={{ color: '#00D4FF !important' }} />}
                label={`${xp} XP · Nv.${currentLevel}`}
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

              <Tooltip title="Cambiar tema">
                <IconButton size="small" onClick={toggleTheme} color="primary">
                  {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
                </IconButton>
              </Tooltip>

              {!isAuthenticated && (
                <Button size="small" variant="contained" color="secondary" onClick={() => navigate('/register')}>
                  Guardar Progreso
                </Button>
              )}
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4, position: 'relative', zIndex: 1 }}>
        {/* Hero Above-the-Fold + Selector Visual y Animado de Niveles */}
        {(() => {
          const firstUnlockedCourse =
            studentCourses.find(
              (c) =>
                !levelAccess?.courseLocks?.[c.id]?.locked &&
                c.lessons.some((l) => !isLessonApproved(c.id, l.id)),
            ) || studentCourses[0];
          const firstNextLesson = firstUnlockedCourse?.lessons.find(
            (l) => !isLessonApproved(firstUnlockedCourse.id, l.id),
          );
          return (
            <>
              <AcademyHeroOnboarding
                isDark={isDark}
                profile={profile}
                onOpenDiagnostic={() => setDiagOpen(true)}
                onQuickStart={
                  firstUnlockedCourse && firstNextLesson
                    ? () => handleOpenLesson(firstUnlockedCourse.id, firstNextLesson.id)
                    : undefined
                }
                quickStartLabel={
                  firstNextLesson
                    ? `Empezar: ${firstNextLesson.title.slice(0, 26)}${firstNextLesson.title.length > 26 ? '…' : ''}`
                    : 'Empezar ahora'
                }
                onOpenMaterials={() => navigate('/materiales')}
              />
              <LevelLadderShowcase
                isDark={isDark}
                levelAccess={levelAccess}
                profile={profile}
                selectedLevel={selectedLevel}
                activeLadderId={activeLadderId}
                onSelectLadderLevel={(lvl) => {
                  const toggleOff = activeLadderId === lvl.id;
                  setActiveLadderId(toggleOff ? null : lvl.id);
                  setSelectedLevel(toggleOff ? 'ALL' : lvl.mappedTier);
                  if (tab !== 'students') {
                    setTab('students');
                    setSearchParams({ tab: 'students' });
                  }
                  const target = document.getElementById('courses-grid-anchor');
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
                onResetFilter={() => {
                  setActiveLadderId(null);
                  setSelectedLevel('ALL');
                }}
              />
            </>
          );
        })()}

        {!isAuthenticated && (
          <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2.5 }}>
            Estás explorando en modo visitante. Puedes ubicar tu nivel y probar lecciones gratis;{' '}
            <strong>regístrate</strong> para guardar tus XP, rachas y certificados en la nube.
          </Alert>
        )}

        {/* Pestañas Principales: Estudiantes | Docentes | Taller 3D & Materiales */}
        <Paper sx={{ borderRadius: 3, mb: 3, border: '1px solid', borderColor: 'divider' }}>
          <Tabs
            value={tab}
            onChange={(_, v) => {
              setTab(v);
              setSearchParams({ tab: v });
            }}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab
              value="students"
              icon={<BoltRoundedIcon />}
              iconPosition="start"
              label="Rutas Estudiantes (Todas las Edades)"
            />
            <Tab
              value="analytics"
              icon={<AssessmentRoundedIcon />}
              iconPosition="start"
              label={
                user?.role === 'institution'
                  ? 'Panel Colegio / Institución'
                  : user?.role === 'guardian'
                    ? 'Panel Representante'
                    : 'Estadísticas y Repaso'
              }
            />
            <Tab
              value="teachers"
              icon={<SchoolRoundedIcon />}
              iconPosition="start"
              label="Apartado Docentes & Colegios"
            />
            <Tab
              value="fabrication"
              icon={<ViewInArRoundedIcon />}
              iconPosition="start"
              label="Taller 3D, Carcasas y Materiales"
            />
          </Tabs>
        </Paper>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress color="primary" />
          </Box>
        ) : (
          <>
            {/* PESTAÑA ESTADÍSTICAS, MI RENDIMIENTO, CUADRO DE HONOR Y REPASO */}
            {tab === 'analytics' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <StudentAnalyticsPanel
                  userRole={user?.role || 'user'}
                  isAuthenticated={isAuthenticated}
                />
                <StudentAchievementsPanel
                  isAuthenticated={isAuthenticated}
                  studentProfile={studentProfile}
                  averageScore={studentStats.averageScore}
                  approvedCount={studentStats.approvedCount}
                  totalLessons={
                    courses.find((c) => c.id === 'electronica-basica')?.lessons.length || 12
                  }
                  xp={xp}
                  streakDays={streak}
                  rankTitle={studentStats.rankTitle}
                  badges={badges}
                  leaderboard={leaderboard}
                  leaderboardScope={leaderboardScope}
                  onScopeChange={handleLeaderboardScopeChange}
                  onEditProfile={() => {
                    setPendingLessonUrl(null);
                    setProfileModalOpen(true);
                  }}
                  currentUserId={user?.id}
                />
              </Box>
            )}

            {/* PESTAÑA ESTUDIANTES (ENFOCADA EN CURSOS Y NIVELES SIN SATURACIÓN) */}
            {tab === 'students' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* Acceso rápido estilo Duolingo: Continuar tu ruta */}
                {(() => {
                  const activeCourse =
                    studentCourses.find((c) => c.lessons.some((l) => !isLessonApproved(c.id, l.id))) ||
                    studentCourses[0];
                  const nextLesson = activeCourse?.lessons.find(
                    (l) => !isLessonApproved(activeCourse.id, l.id),
                  );
                  if (!activeCourse || !nextLesson) return null;
                  const doneInCourse = activeCourse.lessons.filter((l) =>
                    isLessonApproved(activeCourse.id, l.id),
                  ).length;
                  const nextIdx = activeCourse.lessons.findIndex((l) => l.id === nextLesson.id) + 1;
                  return (
                    <Paper
                      sx={{
                        p: 2.25,
                        borderRadius: 3.5,
                        border: '1.5px solid rgba(0, 245, 212, 0.45)',
                        background: isDark
                          ? 'linear-gradient(120deg, rgba(0,245,212,0.12), rgba(255,0,229,0.08))'
                          : 'linear-gradient(120deg, rgba(13,148,136,0.10), rgba(192,38,211,0.06))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 2,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 240 }}>
                        <BoltRoundedIcon sx={{ fontSize: 34, color: '#00F5D4' }} />
                        <Box>
                          <Typography variant="caption" fontWeight={900} color="primary" sx={{ letterSpacing: 0.6 }}>
                            CONTINUAR TU RUTA · {activeCourse.title.toUpperCase()} ({doneInCourse}/{activeCourse.lessons.length})
                          </Typography>
                          <Typography variant="subtitle1" fontWeight={900}>
                            Lección {nextIdx}: {nextLesson.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {nextLesson.durationMin} min · +{nextLesson.xpReward} XP · Micro-clase + Lab + Reto
                          </Typography>
                        </Box>
                      </Box>
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        startIcon={<PlayArrowRoundedIcon />}
                        onClick={() => handleOpenLesson(activeCourse.id, nextLesson.id)}
                        sx={{ fontWeight: 900, borderRadius: 2.5 }}
                      >
                        Continuar ahora (+{nextLesson.xpReward} XP)
                      </Button>
                    </Paper>
                  );
                })()}

                <Grid id="courses-grid-anchor" container spacing={3}>
                  {(selectedLevel === 'ALL'
                    ? studentCourses
                    : studentCourses.filter((c) => c.level === selectedLevel)
                  ).map((course) => (
                    <Grid item xs={12} md={course.id === 'electronica-basica' ? 12 : 6} key={course.id}>
                      {renderCourseCard(course)}
                    </Grid>
                  ))}
                </Grid>

                {/* Unirse a un Aula Escolar por Código (Estudiantes) */}
                {isAuthenticated && (
                  <Paper
                    component="form"
                    onSubmit={handleJoinClassroom}
                    sx={{
                      p: 2.5,
                      borderRadius: 3,
                      border: '1px solid rgba(0, 212, 255, 0.3)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                      <GroupsRoundedIcon color="primary" />
                      <Box>
                        <Typography variant="subtitle2" fontWeight={800}>
                          ¿Tienes un código de aula de tu profesor?
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Ingresa el código (ej. MAGIA-A1B2) para compartir tu XP y avance con tu docente.
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <TextField
                        size="small"
                        placeholder="MAGIA-XXXX"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        sx={{ width: 150 }}
                      />
                      <Button type="submit" size="small" variant="contained" color="primary">
                        Unirme
                      </Button>
                    </Box>
                  </Paper>
                )}

                {/* Puentes a Laboratorios Virtuales Open Source */}
                <Paper sx={{ p: 3, borderRadius: 3.5, border: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="h6" fontWeight={800} gutterBottom>
                    Laboratorios Virtuales Open-Source Integrados y Recomendados
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Practica sin riesgo de dañar componentes combinando nuestro IDE con los mejores
                    simuladores educativos gratuitos:
                  </Typography>
                  <Grid container spacing={2}>
                    {[
                      {
                        name: 'MagIA-Control IDE (Bloques + Esquemáticos + Simulador)',
                        desc: 'Entorno web integrado con ESP32, Arduino y STM32.',
                        action: () => navigate('/blocks'),
                        external: false,
                      },
                      {
                        name: 'Wokwi (Simulador IoT en Navegador)',
                        desc: 'Excelente para prácticas de ESP32, Arduino y pantallas OLED.',
                        url: 'https://wokwi.com/',
                        external: true,
                      },
                      {
                        name: 'SimulIDE (Laboratorio de Mediciones)',
                        desc: 'Ideal para multímetro, osciloscopio y electrónica analógica/digital.',
                        url: 'https://simulide.com/p/',
                        external: true,
                      },
                      {
                        name: 'KiCad (Diseño PCB Profesional)',
                        desc: 'Estándar open-source para diseñar placas de circuito impreso reales.',
                        url: 'https://www.kicad.org/',
                        external: true,
                      },
                    ].map((lab) => (
                      <Grid item xs={12} sm={6} md={3} key={lab.name}>
                        <Paper variant="outlined" sx={{ p: 2, height: '100%', borderRadius: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Typography variant="subtitle2" fontWeight={800}>
                            {lab.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1 }}>
                            {lab.desc}
                          </Typography>
                          {lab.external ? (
                            <Button
                              size="small"
                              endIcon={<OpenInNewRoundedIcon />}
                              href={lab.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Abrir Recurso
                            </Button>
                          ) : (
                            <Button size="small" variant="contained" onClick={lab.action}>
                              Abrir aquí
                            </Button>
                          )}
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </Paper>
              </Box>
            )}

            {/* PESTAÑA DOCENTES */}
            {tab === 'teachers' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Alert severity="info" icon={<SchoolRoundedIcon />} sx={{ borderRadius: 3 }}>
                  <strong>Espacio Exclusivo para Docentes y Colegios Privados:</strong> Capacitación
                  práctica para dictar tecnología, guías por edad y rúbricas listas para ferias de
                  ciencias.
                </Alert>

                <Grid container spacing={3}>
                  {teacherCourses.map((course) => (
                    <Grid item xs={12} md={7} key={course.id}>
                      {renderCourseCard(course)}
                    </Grid>
                  ))}

                  <Grid item xs={12} md={5}>
                    <Paper
                      sx={{
                        p: 3,
                        borderRadius: 3.5,
                        border: '1px solid rgba(168, 85, 247, 0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <AssignmentTurnedInRoundedIcon color="secondary" />
                        <Typography variant="h6" fontWeight={800}>
                          Kit Docente para el Aula
                        </Typography>
                      </Box>
                      <Typography variant="body2" color="text.secondary">
                        Herramientas listas para ahorrar horas de preparación y estandarizar proyectos
                        escolares de alto nivel:
                      </Typography>
                      {[
                        'Rúbrica de Feria de Ciencias (Funcionalidad 35%, Carcasa/Materiales 25%, BOM/Esquemático 20%, Exposición 20%)',
                        'Secuencia Didáctica 12 semanas (Primaria Alta / Secundaria / Técnica)',
                        'Checklist de Seguridad Eléctrica en Laboratorio Escolar',
                      ].map((item) => (
                        <Paper key={item} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                          <Typography variant="caption" fontWeight={600}>
                            ✓ {item}
                          </Typography>
                        </Paper>
                      ))}
                      <Button
                        variant="contained"
                        color="primary"
                        startIcon={<PictureAsPdfRoundedIcon />}
                        onClick={() => setRubricOpen(true)}
                      >
                        Generar Rúbrica Escolar en PDF
                      </Button>
                      <Button
                        variant="outlined"
                        color="secondary"
                        onClick={() => navigate('/pricing')}
                      >
                        Solicitar Licencia Anual para mi Colegio
                      </Button>
                    </Paper>
                  </Grid>
                </Grid>

                {/* Panel Docente Detallado: Rendimiento, Búsqueda por Nombre/Cédula y Actas CSV/PDF */}
                <TeacherGradebookPanel
                  isAuthenticated={isAuthenticated}
                  reports={teacherReports}
                  newClassName={newClassName}
                  newClassGrade={newClassGrade}
                  onNewClassNameChange={setNewClassName}
                  onNewClassGradeChange={setNewClassGrade}
                  onCreateClassroom={handleCreateClassroom}
                  onLoginClick={() => navigate('/login')}
                  onFeedback={setSnackbar}
                />

                {/* Panel de Configuración de Calendario Escolar / Plan Vacacional por Aula */}
                {isAuthenticated && (
                  <AcademicCalendarPanel
                    mode="classroom"
                    targets={teacherReports.map((r) => ({
                      id: r.id,
                      label: `${r.name} (${r.code})`,
                    }))}
                    totalLessons={
                      courses.find((c) => c.id === 'electronica-basica')?.lessons.length || 12
                    }
                    onSaved={async () => {
                      const updated = await academyApi.getTeacherStudents().catch(() => teacherReports);
                      setTeacherReports(updated);
                      setSnackbar('Calendario y boletines del aula actualizados.');
                    }}
                  />
                )}
              </Box>
            )}

            {/* PESTAÑA TALLER 3D & MATERIALES */}
            {tab === 'fabrication' && (
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  {fabricationCourses.map((course) => renderCourseCard(course))}
                </Grid>

                {/* Generador Paramétrico de Carcasas STL */}
                <Grid item xs={12} md={6}>
                  <Paper
                    sx={{
                      p: 3,
                      borderRadius: 3.5,
                      border: '1px solid rgba(245, 158, 11, 0.4)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <ViewInArRoundedIcon sx={{ color: '#F59E0B', fontSize: 30 }} />
                      <Box>
                        <Typography variant="h6" fontWeight={800}>
                          Generador Rápido de Carcasa 3D (.STL)
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Crea la caja a medida para tu ESP32/Arduino y envíala a imprimir en 3D en tu ciudad
                        </Typography>
                      </Box>
                    </Box>

                    {/* Visor Interactivo 3D Three.js WebGL */}
                    <Suspense
                      fallback={
                        <Box
                          sx={{
                            height: 270,
                            borderRadius: 3,
                            backgroundColor: '#070D20',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <CircularProgress color="primary" size={28} />
                        </Box>
                      }
                    >
                      <StlViewer3D
                        lengthMm={boxLength}
                        widthMm={boxWidth}
                        heightMm={boxHeight}
                        wallMm={boxWall}
                        usbCutout={usbCutout}
                        oledCutout={oledCutout}
                        ultrasonicCutout={ultrasonicCutout}
                        filamentColor={filamentColor}
                      />
                    </Suspense>

                    {/* Ranuras opcionales y color PLA */}
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Chip
                        label="Puerto USB lateral"
                        clickable
                        size="small"
                        color={usbCutout ? 'primary' : 'default'}
                        variant={usbCutout ? 'filled' : 'outlined'}
                        onClick={() => setUsbCutout((v) => !v)}
                      />
                      <Chip
                        label="Ranura HC-SR04"
                        clickable
                        size="small"
                        color={ultrasonicCutout ? 'primary' : 'default'}
                        variant={ultrasonicCutout ? 'filled' : 'outlined'}
                        onClick={() => setUltrasonicCutout((v) => !v)}
                      />
                      <Chip
                        label='Ventana OLED 0.96"'
                        clickable
                        size="small"
                        color={oledCutout ? 'secondary' : 'default'}
                        variant={oledCutout ? 'filled' : 'outlined'}
                        onClick={() => setOledCutout((v) => !v)}
                      />
                      <Box sx={{ display: 'flex', gap: 0.6, ml: 'auto', alignItems: 'center' }}>
                        {PLA_COLORS.map((c) => (
                          <Tooltip key={c.value} title={`PLA ${c.label}`}>
                            <Box
                              onClick={() => setFilamentColor(c.value)}
                              sx={{
                                width: 18,
                                height: 18,
                                borderRadius: '50%',
                                backgroundColor: c.value,
                                cursor: 'pointer',
                                border: filamentColor === c.value ? '2px solid #FFFFFF' : '1px solid rgba(255,255,255,0.25)',
                                boxShadow: filamentColor === c.value ? `0 0 8px ${c.value}` : 'none',
                              }}
                            />
                          </Tooltip>
                        ))}
                      </Box>
                    </Box>

                    <TextField
                      size="small"
                      label="Nombre del diseño"
                      value={boxName}
                      onChange={(e) => setBoxName(e.target.value)}
                      fullWidth
                    />

                    <Box>
                      <Typography variant="caption" fontWeight={700}>
                        Largo: {boxLength} mm · Ancho: {boxWidth} mm · Alto: {boxHeight} mm · Pared: {boxWall} mm
                      </Typography>
                      <Grid container spacing={2} sx={{ mt: 0.5 }}>
                        <Grid item xs={6}>
                          <Typography variant="caption">Largo (mm)</Typography>
                          <Slider value={boxLength} min={40} max={200} onChange={(_, v) => setBoxLength(v as number)} />
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="caption">Ancho (mm)</Typography>
                          <Slider value={boxWidth} min={30} max={160} onChange={(_, v) => setBoxWidth(v as number)} />
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="caption">Alto (mm)</Typography>
                          <Slider value={boxHeight} min={15} max={100} onChange={(_, v) => setBoxHeight(v as number)} />
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="caption">Espesor pared (mm)</Typography>
                          <Slider value={boxWall} min={1.6} max={4} step={0.2} onChange={(_, v) => setBoxWall(v as number)} />
                        </Grid>
                      </Grid>
                    </Box>

                    <Alert severity="success" sx={{ py: 0.5 }}>
                      <strong>Especificación recomendada para el taller 3D:</strong> Material{' '}
                      <strong>PLA</strong>, capa <strong>0.20 mm</strong>, relleno{' '}
                      <strong>20%</strong>, sin soportes. Volumen aprox.:{' '}
                      {Math.round((boxLength * boxWidth * boxHeight) / 1000)} cm³.
                    </Alert>

                    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                      <Button
                        variant="contained"
                        color="primary"
                        startIcon={<DownloadRoundedIcon />}
                        onClick={handleDownloadStl}
                      >
                        Descargar Carcasa .STL
                      </Button>
                      <Button
                        variant="outlined"
                        color="secondary"
                        startIcon={<LocationOnRoundedIcon />}
                        onClick={() =>
                          navigate(
                            `/materiales?items=${encodeURIComponent(
                              `Servicio de impresión 3D PLA (${boxLength}x${boxWidth}x${boxHeight}mm),Tornillos M3,Separadores nylon`,
                            )}`,
                          )
                        }
                      >
                        Buscar Impresión 3D cerca de mí
                      </Button>
                    </Box>

                    <Divider />
                    <Typography variant="caption" color="text.secondary">
                      ¿Quieres personalizar orificios y tapas? Abre tu <code>.STL</code> en herramientas
                      gratuitas:
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {[
                        { label: 'Tinkercad 3D (Escolar)', url: 'https://www.tinkercad.com/' },
                        { label: 'FreeCAD (Open Source)', url: 'https://www.freecad.org/' },
                        { label: 'Onshape (CAD Nube)', url: 'https://www.onshape.com/en/education/' },
                      ].map((cad) => (
                        <Button
                          key={cad.label}
                          size="small"
                          variant="outlined"
                          endIcon={<OpenInNewRoundedIcon />}
                          href={cad.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {cad.label}
                        </Button>
                      ))}
                    </Box>
                  </Paper>
                </Grid>
              </Grid>
            )}
          </>
        )}
      </Container>

      {/* Modal Encuesta Gráfica de Nivel con Salida Visible */}
      <LevelDiagnosticModal
        open={diagOpen}
        courses={courses}
        saving={savingDiag}
        onClose={() => setDiagOpen(false)}
        onStartRecommended={handleSaveDiagnostic}
        onExploreAllLevels={() => {
          setSelectedLevel('ALL');
          setTab('students');
          setSearchParams({ tab: 'students' });
        }}
      />

      {/* Modal Generador de Rúbrica PDF (100% Cliente) */}
      <Dialog open={rubricOpen} onClose={() => setRubricOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={800}>Generador de Rúbrica Escolar en PDF</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Personaliza el encabezado de tu colegio y genera una rúbrica lista para imprimir o guardar como PDF (sin consumo de servidor).
          </Typography>
          <TextField size="small" label="Nombre del Colegio / Institución" value={rubricSchool} onChange={(e) => setRubricSchool(e.target.value)} />
          <TextField size="small" label="Nombre del Docente" value={rubricTeacher} onChange={(e) => setRubricTeacher(e.target.value)} />
          <TextField size="small" label="Título del Proyecto / Feria" value={rubricProject} onChange={(e) => setRubricProject(e.target.value)} />
          <TextField size="small" label="Grado / Año" value={rubricGrade} onChange={(e) => setRubricGrade(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setRubricOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" startIcon={<PictureAsPdfRoundedIcon />} onClick={handleGenerateRubricPdf}>
            Generar e Imprimir PDF
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal Ficha del Estudiante (Obligatorio antes de Lección 1 o editable) */}
      <StudentProfileModal
        open={profileModalOpen}
        onClose={() => {
          setProfileModalOpen(false);
          setPendingLessonUrl(null);
        }}
        existingProfile={studentProfile}
        defaultName={user?.name || ''}
        requiredToProceed={Boolean(pendingLessonUrl)}
        onSaved={(saved) => {
          setStudentProfile(saved);
          setProfileModalOpen(false);
          setSnackbar('¡Ficha estudiantil guardada correctamente!');
          if (pendingLessonUrl) {
            const url = pendingLessonUrl;
            setPendingLessonUrl(null);
            navigate(url);
          }
        }}
      />

      {/* Modal de Gestión de Lecciones (Solo Admin) */}
      {isAdmin && (
        <AdminLessonManagerModal
          open={adminLessonModal.open}
          courseId={adminLessonModal.courseId}
          courseTitle={adminLessonModal.courseTitle}
          lesson={adminLessonModal.lesson}
          onClose={() => setAdminLessonModal((prev) => ({ ...prev, open: false }))}
          onSaved={(_saved, mode) => {
            void refreshCoursesCatalog();
            setSnackbar(
              mode === 'created'
                ? '✅ Nueva lección creada y publicada en el curso.'
                : '✅ Cambios de la lección guardados correctamente.',
            );
          }}
          onDeleted={() => {
            void refreshCoursesCatalog();
            setSnackbar('🗑️ Lección eliminada del curso.');
          }}
        />
      )}

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={4000}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </Box>
  );
};
