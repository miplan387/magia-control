import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import FamilyRestroomRoundedIcon from '@mui/icons-material/FamilyRestroomRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import { useNavigate } from 'react-router-dom';
import { academyApi } from '../../lib/api';
import type {
  GuardianAnalyticsResponse,
  InstitutionAnalyticsResponse,
  StudentAnalyticsResponse,
  UserRole,
} from '../../lib/api';

interface StudentAnalyticsPanelProps {
  userRole: UserRole;
  isAuthenticated: boolean;
}

const StudentDetailCard: React.FC<{
  data: StudentAnalyticsResponse;
  onNavigate: (url: string) => void;
}> = ({ data, onNavigate }) => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* KPIs Principales */}
      <Grid container spacing={2}>
        {[
          { label: 'Promedio Global', value: `${data.summary.averageScore}%`, color: '#00F5D4' },
          { label: 'Lecciones Aprobadas', value: `${data.summary.approvedLessons}`, color: '#00FF87' },
          { label: 'XP Acumulado', value: `${data.summary.totalXp} XP`, color: '#38BDF8' },
          { label: 'Racha / Intentos', value: `${data.summary.streakDays}d · ${data.summary.totalAttempts} int.`, color: '#F59E0B' },
        ].map((kpi) => (
          <Grid item xs={6} md={3} key={kpi.label}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, borderColor: `${kpi.color}44` }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                {kpi.label}
              </Typography>
              <Typography variant="h5" fontWeight={900} sx={{ color: kpi.color }}>
                {kpi.value}
              </Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* Progresión por Nivel (Principiante -> Intermedio -> Avanzado) */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
        <Typography variant="subtitle1" fontWeight={800} gutterBottom>
          Ruta Progresiva por Nivel (Nivel activo: {data.levelAccess.currentLevel})
        </Typography>
        <Grid container spacing={2}>
          {data.levelAccess.levels.map((lvl) => (
            <Grid item xs={12} md={4} key={lvl.level}>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.75,
                  borderRadius: 2.5,
                  borderColor: lvl.unlocked ? 'rgba(0, 245, 212, 0.45)' : 'divider',
                  opacity: lvl.unlocked ? 1 : 0.72,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    {lvl.level}
                  </Typography>
                  <Chip
                    size="small"
                    icon={lvl.unlocked ? <CheckCircleRoundedIcon /> : <LockRoundedIcon />}
                    label={lvl.unlocked ? `${lvl.percent}%` : 'Bloqueado'}
                    color={lvl.unlocked ? 'success' : 'default'}
                    sx={{ fontWeight: 800 }}
                  />
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={lvl.percent}
                  sx={{ height: 7, borderRadius: 4, mb: 0.75 }}
                />
                <Typography variant="caption" color="text.secondary" display="block">
                  {lvl.approvedLessons}/{lvl.totalLessons} lecciones aprobadas
                </Typography>
                {lvl.requirementText && (
                  <Typography variant="caption" color="warning.main" display="block" sx={{ mt: 0.5 }}>
                    {lvl.requirementText}
                  </Typography>
                )}
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Recomendaciones Accionables de Repaso */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, borderColor: 'rgba(245, 158, 11, 0.4)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <AutoFixHighRoundedIcon color="warning" />
          <Typography variant="subtitle1" fontWeight={800}>
            Recomendaciones de Repaso y Refuerzo ({data.reviewRecommendations.length})
          </Typography>
        </Box>

        {data.reviewRecommendations.length === 0 ? (
          <Alert severity="success">
            ¡Excelente desempeño! No hay temas pendientes de refuerzo en este momento.
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {data.reviewRecommendations.map((rec) => (
              <Paper
                key={`${rec.courseId}:${rec.lessonId}`}
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1.5,
                  borderColor:
                    rec.priority === 'high'
                      ? 'rgba(239, 68, 68, 0.5)'
                      : rec.priority === 'medium'
                        ? 'rgba(245, 158, 11, 0.45)'
                        : 'rgba(0, 245, 212, 0.35)',
                }}
              >
                <Box sx={{ flex: 1, minWidth: 220 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', mb: 0.4 }}>
                    <Chip
                      size="small"
                      label={
                        rec.priority === 'high'
                          ? 'Repaso Urgente'
                          : rec.priority === 'medium'
                            ? 'Reforzar Tema'
                            : 'Siguiente Paso'
                      }
                      color={rec.priority === 'high' ? 'error' : rec.priority === 'medium' ? 'warning' : 'primary'}
                      sx={{ fontWeight: 800, height: 20, fontSize: '0.68rem' }}
                    />
                    <Typography variant="subtitle2" fontWeight={800}>
                      {rec.lessonTitle}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      ({rec.courseTitle} · {rec.courseLevel})
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {rec.reason}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant={rec.priority === 'high' ? 'contained' : 'outlined'}
                  color={rec.priority === 'high' ? 'warning' : 'primary'}
                  startIcon={<PlayArrowRoundedIcon />}
                  onClick={() => onNavigate(rec.actionUrl)}
                >
                  {rec.priority === 'low' ? 'Ir a la Lección' : 'Repasar Ahora'}
                </Button>
              </Paper>
            ))}
          </Box>
        )}
      </Paper>

      {/* Desglose por Curso */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
        <Typography variant="subtitle1" fontWeight={800} gutterBottom>
          Avance Detallado por Curso
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {data.courseBreakdown.map((c) => (
            <Box key={c.courseId} sx={{ p: 1.25, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    {c.title}
                  </Typography>
                  <Chip size="small" label={c.level} variant="outlined" sx={{ height: 20, fontSize: '0.68rem' }} />
                  {c.locked && (
                    <Chip size="small" icon={<LockRoundedIcon />} label="Nivel bloqueado" sx={{ height: 20, fontSize: '0.68rem' }} />
                  )}
                </Box>
                <Typography variant="caption" fontWeight={800} color="primary">
                  {c.approvedCount}/{c.totalLessons} ({c.percent}%) · Prom: {c.averageScore}% · {c.totalAttempts} int.
                </Typography>
              </Box>
              <LinearProgress variant="determinate" value={c.percent} sx={{ height: 6, borderRadius: 3 }} />
            </Box>
          ))}
        </Box>
      </Paper>
    </Box>
  );
};

export const StudentAnalyticsPanel: React.FC<StudentAnalyticsPanelProps> = ({
  userRole,
  isAuthenticated,
}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [myAnalytics, setMyAnalytics] = useState<StudentAnalyticsResponse | null>(null);
  const [instAnalytics, setInstAnalytics] = useState<InstitutionAnalyticsResponse | null>(null);
  const [guardianAnalytics, setGuardianAnalytics] = useState<GuardianAnalyticsResponse | null>(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<StudentAnalyticsResponse | null>(null);

  // Filtros de Institución
  const [courseFilter, setCourseFilter] = useState('');
  const [classroomFilter, setClassroomFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');

  // Formulario de vínculo seguro para Representante
  const [linkEmail, setLinkEmail] = useState('');
  const [linkNationalId, setLinkNationalId] = useState('');
  const [linkRelationship, setLinkRelationship] = useState('Padre / Madre');
  const [linkFeedback, setLinkFeedback] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);

  const loadData = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      if (userRole === 'institution') {
        const res = await academyApi.getInstitutionAnalytics({
          courseId: courseFilter || undefined,
          classroomId: classroomFilter || undefined,
          grade: gradeFilter || undefined,
          section: sectionFilter || undefined,
        });
        setInstAnalytics(res);
      } else if (userRole === 'guardian') {
        const res = await academyApi.getGuardianAnalytics();
        setGuardianAnalytics(res);
      } else {
        const res = await academyApi.getMyAnalytics();
        setMyAnalytics(res);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isAuthenticated, userRole, courseFilter, classroomFilter, gradeFilter, sectionFilter]);

  const handleInspectStudent = async (studentId: string) => {
    setErrorMsg(null);
    try {
      const detail = await academyApi.getStudentAnalytics(studentId);
      setSelectedStudentDetail(detail);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sin autorización para inspeccionar este alumno.');
    }
  };

  const handleLinkStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinking(true);
    setErrorMsg(null);
    setLinkFeedback(null);
    try {
      await academyApi.linkGuardianStudent({
        studentEmail: linkEmail.trim(),
        nationalId: linkNationalId.trim(),
        relationship: linkRelationship.trim() || 'Representante',
      });
      setLinkEmail('');
      setLinkNationalId('');
      setLinkFeedback('✅ Alumno vinculado y verificado correctamente.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo verificar el vínculo.');
    } finally {
      setLinking(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <Alert severity="info">
        Inicia sesión para consultar tus estadísticas de aprendizaje y recomendaciones personalizadas de repaso.
      </Alert>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {userRole === 'institution' ? (
            <SchoolRoundedIcon color="primary" />
          ) : userRole === 'guardian' ? (
            <FamilyRestroomRoundedIcon color="secondary" />
          ) : (
            <AssessmentRoundedIcon color="primary" />
          )}
          <Typography variant="h6" fontWeight={900}>
            {userRole === 'institution'
              ? 'Panel de Estadísticas del Colegio / Institución'
              : userRole === 'guardian'
                ? 'Seguimiento de Representados (Padre / Representante)'
                : 'Mis Estadísticas y Recomendaciones de Repaso'}
          </Typography>
        </Box>
        <Chip
          size="small"
          color="primary"
          variant="outlined"
          label={`Rol activo: ${userRole.toUpperCase()}`}
          sx={{ fontWeight: 800 }}
        />
      </Box>

      {errorMsg && (
        <Alert severity="error" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      )}
      {linkFeedback && (
        <Alert severity="success" onClose={() => setLinkFeedback(null)}>
          {linkFeedback}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress />
        </Box>
      ) : userRole === 'institution' && instAnalytics ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Resumen de Licencias / Asientos de la Institución */}
          {instAnalytics.organization && (
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, borderColor: 'rgba(0, 245, 212, 0.4)' }}>
              <Typography variant="subtitle1" fontWeight={900} gutterBottom>
                {instAnalytics.organization.name} · {instAnalytics.organization.planName}
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">Asientos Licenciados</Typography>
                  <Typography variant="h6" fontWeight={900} color="primary">
                    {instAnalytics.organization.usedSeats} / {instAnalytics.organization.maxSeats}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">Asientos Disponibles</Typography>
                  <Typography variant="h6" fontWeight={900} color="success.main">
                    {instAnalytics.organization.availableSeats}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">Promedio Institucional</Typography>
                  <Typography variant="h6" fontWeight={900}>
                    {instAnalytics.summary.averageScore}%
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">Alumnos con Alerta de Repaso</Typography>
                  <Typography variant="h6" fontWeight={900} color="warning.main">
                    {instAnalytics.summary.studentsNeedingReview}
                  </Typography>
                </Grid>
              </Grid>
            </Paper>
          )}

          {/* Filtros Institucionales */}
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Curso</InputLabel>
              <Select label="Curso" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                <MenuItem value="">Todos los cursos</MenuItem>
                {instAnalytics.filters.courses.map((c) => (
                  <MenuItem key={c.id} value={c.id}>{c.title}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Aula</InputLabel>
              <Select label="Aula" value={classroomFilter} onChange={(e) => setClassroomFilter(e.target.value)}>
                <MenuItem value="">Todas las aulas</MenuItem>
                {instAnalytics.filters.classrooms.map((cls) => (
                  <MenuItem key={cls.id} value={cls.id}>{cls.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Grado</InputLabel>
              <Select label="Grado" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)}>
                <MenuItem value="">Todos</MenuItem>
                {instAnalytics.filters.grades.map((g) => (
                  <MenuItem key={g} value={g}>{g}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>Sección</InputLabel>
              <Select label="Sección" value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
                <MenuItem value="">Todas</MenuItem>
                {instAnalytics.filters.sections.map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {/* Tabla de Alumnos de la Institución */}
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Alumno</TableCell>
                  <TableCell>Aula / Grado</TableCell>
                  <TableCell align="center">Aprobadas</TableCell>
                  <TableCell align="center">Promedio</TableCell>
                  <TableCell align="center">XP</TableCell>
                  <TableCell align="center">Alertas Repaso</TableCell>
                  <TableCell align="right">Detalle</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {instAnalytics.students.map((st) => (
                  <TableRow key={st.userId} hover>
                    <TableCell>
                      <Typography variant="subtitle2" fontWeight={700}>{st.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{st.email}</Typography>
                    </TableCell>
                    <TableCell>{st.classroomName} · {st.schoolYear} {st.section}</TableCell>
                    <TableCell align="center">{st.approvedLessons}</TableCell>
                    <TableCell align="center"><strong>{st.averageScore}%</strong></TableCell>
                    <TableCell align="center">{st.totalXp}</TableCell>
                    <TableCell align="center">
                      {st.weakTopicsCount > 0 ? (
                        <Chip size="small" icon={<WarningAmberRoundedIcon />} color="warning" label={st.weakTopicsCount} />
                      ) : (
                        <Chip size="small" color="success" label="OK" />
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined" onClick={() => handleInspectStudent(st.userId)}>
                        Ver Analítica
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {selectedStudentDetail && (
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, borderColor: 'primary.main' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" fontWeight={900}>
                  Detalle de {selectedStudentDetail.student.name}
                </Typography>
                <Button size="small" onClick={() => setSelectedStudentDetail(null)}>Cerrar detalle</Button>
              </Box>
              <StudentDetailCard data={selectedStudentDetail} onNavigate={(u) => navigate(u)} />
            </Paper>
          )}
        </Box>
      ) : userRole === 'guardian' && guardianAnalytics ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Vinculación Segura de Representado */}
          <Paper component="form" onSubmit={handleLinkStudent} variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography variant="subtitle2" fontWeight={800} gutterBottom>
              Vincular un Alumno Representado (Verificación por Correo + Documento Oficial)
            </Typography>
            <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center', mt: 1 }}>
              <TextField
                size="small"
                label="Correo del alumno"
                type="email"
                required
                value={linkEmail}
                onChange={(e) => setLinkEmail(e.target.value)}
                sx={{ flex: 1, minWidth: 200 }}
              />
              <TextField
                size="small"
                label="Cédula / ID en ficha"
                required
                value={linkNationalId}
                onChange={(e) => setLinkNationalId(e.target.value)}
                sx={{ width: 180 }}
              />
              <TextField
                size="small"
                label="Parentesco"
                value={linkRelationship}
                onChange={(e) => setLinkRelationship(e.target.value)}
                sx={{ width: 150 }}
              />
              <Button type="submit" variant="contained" startIcon={<PersonAddAlt1RoundedIcon />} disabled={linking}>
                {linking ? 'Verificando...' : 'Vincular'}
              </Button>
            </Box>
          </Paper>

          {guardianAnalytics.students.length === 0 ? (
            <Alert severity="info">
              Aún no tienes alumnos vinculados. Usa el formulario superior con el correo y documento registrado en la ficha estudiantil de tu representado.
            </Alert>
          ) : (
            guardianAnalytics.students.map((st) => (
              <Paper key={st.student.userId} variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
                  <Box>
                    <Typography variant="h6" fontWeight={900}>{st.student.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {st.relationship} · {st.student.institution || 'Estudiante independiente'} {st.student.schoolYear ? `· ${st.student.schoolYear}` : ''}
                    </Typography>
                  </Box>
                  <Chip size="small" color="success" label="Vínculo Verificado" sx={{ fontWeight: 800 }} />
                </Box>
                <Divider sx={{ mb: 2 }} />
                <StudentDetailCard data={st} onNavigate={(u) => navigate(u)} />
              </Paper>
            ))
          )}
        </Box>
      ) : myAnalytics ? (
        <StudentDetailCard data={myAnalytics} onNavigate={(u) => navigate(u)} />
      ) : null}
    </Box>
  );
};
