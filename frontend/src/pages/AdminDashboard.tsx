import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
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
  Tooltip,
  Typography,
} from '@mui/material';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import PeopleIcon from '@mui/icons-material/People';
import FolderIcon from '@mui/icons-material/Folder';
import SchoolIcon from '@mui/icons-material/School';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import { LibraryBooksIcon } from '../components/LibraryBooksButton';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { AcademicCalendarPanel } from '../components/AcademicCalendarPanel';
import { AdminLessonManagerModal } from '../components/academy/AdminLessonManagerModal';
import { academyApi, apiRequest, organizationsApi } from '../lib/api';
import type { AdminOverview, CourseDefinition, CourseLesson, OrganizationItem } from '../lib/api';

const AdminSystemSettingsPanel = lazy(() =>
  import('../components/AdminSystemSettingsPanel').then((m) => ({
    default: m.AdminSystemSettingsPanel,
  })),
);
const AdminLibraryPanel = lazy(() =>
  import('../components/AdminLibraryPanel').then((m) => ({
    default: m.AdminLibraryPanel,
  })),
);

interface AdminUser {
  id: string;
  email: string;
  name?: string;
  role: 'user' | 'admin';
  createdAt: string;
  _count?: { projects: number };
}

interface AdminProject {
  id: string;
  name: string;
  description?: string;
  boardType: string;
  createdAt: string;
  user: { email: string; name?: string };
}

export const AdminDashboard: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [tabIndex, setTabIndex] = useState(0);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [courses, setCourses] = useState<CourseDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState('');

  // Filtro por nivel y edición directa en Pestaña 5 (CMS Cursos)
  const [cmsLevelFilter, setCmsLevelFilter] = useState<string>('Todos');
  const [editingCourse, setEditingCourse] = useState<{
    id: string;
    title: string;
    subtitle: string;
    audience: string;
    level: string;
    color: string;
    estimatedHours: number;
    isPublished: boolean;
  } | null>(null);
  const [editingLessonTarget, setEditingLessonTarget] = useState<{
    courseId: string;
    courseTitle: string;
    lesson: CourseLesson;
  } | null>(null);
  const [reorderingCourseId, setReorderingCourseId] = useState<string | null>(null);

  // Modal CMS: Nuevo Curso
  const [courseModal, setCourseModal] = useState(false);
  const [newCourse, setNewCourse] = useState({
    id: '',
    title: '',
    subtitle: '',
    audience: 'student',
    level: 'Principiante',
    ageRange: '10–18 años',
    color: '#00D4FF',
    estimatedHours: 6,
  });

  // Modal CMS: Nueva Lección
  const [lessonModalCourseId, setLessonModalCourseId] = useState<string | null>(null);
  const [newLesson, setNewLesson] = useState({
    title: '',
    summary: '',
    durationMin: 6,
    xpReward: 50,
    labType: 'closed-circuit',
    theoryText: '',
    questionPrompt: '',
    optionA: '',
    optionB: '',
    optionC: '',
    correctIndex: 0,
    explanation: '',
  });

  // Modal nuevo cliente / colegio
  const [orgModal, setOrgModal] = useState(false);
  const [newOrg, setNewOrg] = useState({
    name: '',
    type: 'Colegio Privado',
    country: 'Venezuela',
    city: '',
    contactName: '',
    contactEmail: '',
    planName: 'Colegio Plan Aula',
    maxSeats: 40,
    annualPrice: 590,
    status: 'active',
  });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, uList, pList, oList, sList, cList] = await Promise.all([
        organizationsApi.adminOverview(),
        apiRequest<AdminUser[]>('/users/admin/all'),
        apiRequest<AdminProject[]>('/projects/admin/all'),
        organizationsApi.adminList(),
        organizationsApi.adminSubscriptions(),
        academyApi.adminListCourses().catch(() => []),
      ]);
      setOverview(ov);
      setUsers(uList);
      setProjects(pList);
      setOrganizations(oList);
      setSubscriptions(sList);
      setCourses(cList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar datos administrativos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleRole = async (targetUser: AdminUser) => {
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';
    await apiRequest(`/users/admin/${targetUser.id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: newRole }),
    });
    setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u)));
    setSnackbar(`Rol actualizado a ${newRole.toUpperCase()}.`);
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await organizationsApi.adminCreate(newOrg);
    setOrganizations((prev) => [created, ...prev]);
    setOrgModal(false);
    setSnackbar(`Cliente "${created.name}" registrado con licencia anual.`);
    fetchData();
  };

  const handleToggleOrgStatus = async (org: OrganizationItem) => {
    const nextStatus = org.status === 'active' ? 'expired' : 'active';
    const updated = await organizationsApi.adminUpdate(org.id, { status: nextStatus });
    setOrganizations((prev) => prev.map((o) => (o.id === org.id ? updated : o)));
    setSnackbar(`Licencia de "${org.name}" marcada como ${nextStatus}.`);
  };

  const handleDeleteOrg = async (org: OrganizationItem) => {
    await organizationsApi.adminRemove(org.id);
    setOrganizations((prev) => prev.filter((o) => o.id !== org.id));
    setSnackbar(`Cliente "${org.name}" eliminado.`);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = (newCourse.id || newCourse.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    await academyApi.adminCreateCourse({
      ...newCourse,
      id: slug,
      tags: [newCourse.level, newCourse.audience],
      recommendedMaterials: ['ESP32 DevKit', 'Protoboard', 'Multímetro Digital'],
    });
    setCourseModal(false);
    setNewCourse({
      id: '',
      title: '',
      subtitle: '',
      audience: 'student',
      level: 'Principiante',
      ageRange: '10–18 años',
      color: '#00D4FF',
      estimatedHours: 6,
    });
    setSnackbar(`Curso "${newCourse.title}" publicado en la base de datos.`);
    fetchData();
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonModalCourseId) return;
    const theoryBlocks = newLesson.theoryText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const questions =
      newLesson.questionPrompt.trim() && newLesson.optionA.trim() && newLesson.optionB.trim()
        ? [
            {
              prompt: newLesson.questionPrompt.trim(),
              options: [newLesson.optionA.trim(), newLesson.optionB.trim(), newLesson.optionC.trim()].filter(Boolean),
              correctIndex: newLesson.correctIndex,
              explanation: newLesson.explanation.trim() || 'Respuesta correcta validada en el laboratorio.',
            },
          ]
        : [];
    await academyApi.adminCreateLesson(lessonModalCourseId, {
      title: newLesson.title,
      summary: newLesson.summary,
      durationMin: newLesson.durationMin,
      xpReward: newLesson.xpReward,
      labType: newLesson.labType === 'none' ? undefined : newLesson.labType,
      theoryBlocks: theoryBlocks.length ? theoryBlocks : [newLesson.summary],
      questions,
    });
    setLessonModalCourseId(null);
    setNewLesson({
      title: '',
      summary: '',
      durationMin: 6,
      xpReward: 50,
      labType: 'closed-circuit',
      theoryText: '',
      questionPrompt: '',
      optionA: '',
      optionB: '',
      optionC: '',
      correctIndex: 0,
      explanation: '',
    });
    setSnackbar('Lección añadida y publicada inmediatamente en /cursos.');
    fetchData();
  };

  const handleDeleteLesson = async (lessonId: string) => {
    await academyApi.adminDeleteLesson(lessonId);
    setSnackbar('Lección eliminada del catálogo.');
    fetchData();
  };

  const handleSaveEditedCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    const updated = await academyApi.adminUpdateCourse(editingCourse.id, {
      title: editingCourse.title,
      subtitle: editingCourse.subtitle,
      audience: editingCourse.audience,
      level: editingCourse.level,
      color: editingCourse.color,
      estimatedHours: editingCourse.estimatedHours,
      isPublished: editingCourse.isPublished,
    });
    setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setEditingCourse(null);
    setSnackbar(`Curso "${updated.title}" actualizado en PostgreSQL.`);
  };

  const handleToggleCoursePublished = async (course: CourseDefinition) => {
    const nextPublished = course.isPublished === false;
    const updated = await academyApi.adminUpdateCourse(course.id, { isPublished: nextPublished });
    setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setSnackbar(
      `Curso "${course.title}" marcado como ${nextPublished ? 'Publicado' : 'Borrador'}.`,
    );
  };

  const handleToggleLessonPublished = async (courseId: string, lesson: CourseLesson) => {
    const nextPublished = lesson.isPublished === false;
    await academyApi.adminUpdateLesson(lesson.id, { isPublished: nextPublished });
    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? {
              ...c,
              lessons: c.lessons.map((l) =>
                l.id === lesson.id ? { ...l, isPublished: nextPublished } : l,
              ),
            }
          : c,
      ),
    );
    setSnackbar(
      `Lección "${lesson.title}" marcada como ${nextPublished ? 'Publicada' : 'Borrador'}.`,
    );
  };

  const handleMoveLesson = async (
    course: CourseDefinition,
    index: number,
    direction: -1 | 1,
  ) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= course.lessons.length) return;
    const nextIds = course.lessons.map((l) => l.id);
    const [moved] = nextIds.splice(index, 1);
    nextIds.splice(targetIdx, 0, moved);
    setReorderingCourseId(course.id);
    try {
      const updated = await academyApi.adminReorderLessons(course.id, nextIds);
      if (updated) {
        setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      }
      setSnackbar(`Orden de lecciones actualizado en "${course.title}".`);
    } finally {
      setReorderingCourseId(null);
    }
  };

  const CMS_LEVEL_FILTERS = ['Todos', 'Principiante', 'Intermedio', 'Avanzado', 'Docentes'] as const;
  const filteredCmsCourses =
    cmsLevelFilter === 'Todos'
      ? courses
      : courses.filter((c) => (c.level || '').toLowerCase() === cmsLevelFilter.toLowerCase());

  return (
    <DashboardLayout title="Panel Admin MagIA-Control — Clientes, Colegios y Suscripciones">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Banner Admin */}
        <Paper
          sx={{
            p: 3,
            borderRadius: 3.5,
            background: 'linear-gradient(135deg, rgba(255,0,229,0.18) 0%, rgba(5,42,41,0.88) 100%)',
            border: '1px solid rgba(0, 245, 212, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: '#FF00E5', width: 52, height: 52 }}>
              <AdminPanelSettingsIcon sx={{ fontSize: 32 }} />
            </Avatar>
            <Box>
              <Typography variant="h5" fontWeight={800} color="#FFFFFF">
                Control Comercial y Académico (Admin CRM)
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                Gestiona colegios privados, licencias anuales, suscripciones, usuarios y proyectos.
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <Button variant="contained" color="primary" startIcon={<AddRoundedIcon />} onClick={() => setOrgModal(true)}>
              Nuevo Colegio / Cliente
            </Button>
            <Chip label={currentUser?.email} color="secondary" variant="outlined" />
          </Box>
        </Paper>

        {error && <Alert severity="error">{error}</Alert>}

        {/* KPIs de Negocio */}
        <Grid container spacing={2.5}>
          {[
            { label: 'ARR Estimado (Anual)', value: `$${overview?.estimatedArr ?? 0}`, color: '#10B981' },
            { label: 'Colegios / Clientes', value: `${overview?.activeOrganizations ?? 0} / ${overview?.totalOrganizations ?? 0}`, color: '#FF00E5' },
            { label: 'Licencias Escolares', value: `${overview?.usedSeats ?? 0} / ${overview?.totalSeats ?? 0}`, color: '#F59E0B' },
            { label: 'Usuarios / Proyectos', value: `${overview?.totalUsers ?? users.length} / ${overview?.totalProjects ?? projects.length}`, color: '#00D4FF' },
          ].map((kpi) => (
            <Grid item xs={12} sm={6} md={3} key={kpi.label}>
              <Paper sx={{ p: 2.5, borderRadius: 3, borderLeft: `4px solid ${kpi.color}` }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  {kpi.label}
                </Typography>
                <Typography variant="h4" fontWeight={900} sx={{ color: kpi.color }}>
                  {kpi.value}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>

        {/* Pestañas CRM */}
        <Paper sx={{ borderRadius: 3, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
          <Tabs
            value={tabIndex}
            onChange={(_, v) => setTabIndex(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 2 }}
          >
            <Tab icon={<SchoolIcon />} iconPosition="start" label={`Colegios y Clientes (${organizations.length})`} />
            <Tab icon={<MonetizationOnIcon />} iconPosition="start" label={`Suscripciones (${subscriptions.length})`} />
            <Tab icon={<PeopleIcon />} iconPosition="start" label={`Usuarios (${users.length})`} />
            <Tab icon={<FolderIcon />} iconPosition="start" label={`Proyectos (${projects.length})`} />
            <Tab icon={<MenuBookRoundedIcon />} iconPosition="start" label={`CMS Cursos (${courses.length})`} />
            <Tab icon={<CalendarMonthRoundedIcon />} iconPosition="start" label="Calendarios Escolares" />
            <Tab icon={<SettingsRoundedIcon />} iconPosition="start" label="Configuración General" />
            <Tab icon={<LibraryBooksIcon width={24} height={15} />} iconPosition="start" label="Biblioteca Virtual" />
          </Tabs>

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {tabIndex === 0 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Institución / Cliente</TableCell>
                        <TableCell>Ubicación</TableCell>
                        <TableCell>Contacto</TableCell>
                        <TableCell>Plan & Cupos</TableCell>
                        <TableCell>Licencia Anual</TableCell>
                        <TableCell>Estado</TableCell>
                        <TableCell align="right">Acciones</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {organizations.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                            Aún no hay colegios o clientes registrados. Haz clic en "Nuevo Colegio / Cliente" o prueba el formulario en /pricing.
                          </TableCell>
                        </TableRow>
                      ) : (
                        organizations.map((org) => (
                          <TableRow key={org.id} hover>
                            <TableCell>
                              <Typography variant="body2" fontWeight={700}>{org.name}</Typography>
                              <Typography variant="caption" color="text.secondary">{org.type}</Typography>
                            </TableCell>
                            <TableCell>{[org.city, org.country].filter(Boolean).join(', ')}</TableCell>
                            <TableCell>
                              <Typography variant="caption" display="block" fontWeight={700}>{org.contactName}</Typography>
                              <Typography variant="caption" color="text.secondary">{org.contactEmail}</Typography>
                            </TableCell>
                            <TableCell>
                              {org.planName} ({org.usedSeats}/{org.maxSeats})
                            </TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#10B981' }}>
                              ${org.annualPrice} USD/año
                            </TableCell>
                            <TableCell>
                              <Chip
                                label={org.status.toUpperCase()}
                                size="small"
                                color={org.status === 'active' ? 'success' : org.status === 'trial' ? 'warning' : 'error'}
                              />
                            </TableCell>
                            <TableCell align="right">
                              <Button size="small" onClick={() => handleToggleOrgStatus(org)}>
                                {org.status === 'active' ? 'Pausar' : 'Activar'}
                              </Button>
                              <Button size="small" color="error" onClick={() => handleDeleteOrg(org)}>
                                <DeleteOutlineRoundedIcon fontSize="small" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {tabIndex === 1 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Usuario</TableCell>
                        <TableCell>Plan</TableCell>
                        <TableCell>Precio</TableCell>
                        <TableCell>Estado</TableCell>
                        <TableCell>Vencimiento</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {subscriptions.map((s) => (
                        <TableRow key={s.id} hover>
                          <TableCell>{s.user?.name || s.user?.email}</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>{s.plan?.name}</TableCell>
                          <TableCell>${s.plan?.price} USD</TableCell>
                          <TableCell>
                            <Chip label={s.status.toUpperCase()} size="small" color={s.status === 'active' ? 'success' : 'default'} />
                          </TableCell>
                          <TableCell>{s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString('es-ES') : '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {tabIndex === 2 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Usuario</TableCell>
                        <TableCell>Correo</TableCell>
                        <TableCell>Rol</TableCell>
                        <TableCell>Proyectos</TableCell>
                        <TableCell align="right">Acciones</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {users.map((u) => (
                        <TableRow key={u.id} hover>
                          <TableCell sx={{ fontWeight: 600 }}>{u.name || 'Sin Nombre'}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>
                            <Chip label={u.role.toUpperCase()} size="small" color={u.role === 'admin' ? 'secondary' : 'default'} />
                          </TableCell>
                          <TableCell>{u._count?.projects || 0}</TableCell>
                          <TableCell align="right">
                            <Button size="small" variant="outlined" startIcon={<SwapHorizIcon />} onClick={() => toggleRole(u)}>
                              Cambiar a {u.role === 'admin' ? 'User' : 'Admin'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {tabIndex === 3 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Proyecto</TableCell>
                        <TableCell>Microcontrolador</TableCell>
                        <TableCell>Creador</TableCell>
                        <TableCell>Fecha</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {projects.map((p) => (
                        <TableRow key={p.id} hover>
                          <TableCell sx={{ fontWeight: 700, color: 'primary.main' }}>{p.name}</TableCell>
                          <TableCell><Chip label={p.boardType} size="small" color="primary" variant="outlined" /></TableCell>
                          <TableCell>{p.user?.name || p.user?.email}</TableCell>
                          <TableCell>{new Date(p.createdAt).toLocaleDateString('es-ES')}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {tabIndex === 4 && (
                <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                    <Box>
                      <Typography variant="h6" fontWeight={800}>
                        CMS Académico Dinámico (PostgreSQL)
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Filtra por nivel, edita cursos y lecciones (incluyendo video, teoría, lab y quiz), reordena lecciones y controla estado Publicado / Borrador sin tocar código.
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      color="secondary"
                      startIcon={<AddRoundedIcon />}
                      onClick={() => setCourseModal(true)}
                    >
                      Nuevo Curso
                    </Button>
                  </Box>

                  {/* Filtro por Nivel */}
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                    {CMS_LEVEL_FILTERS.map((lvl) => {
                      const count =
                        lvl === 'Todos'
                          ? courses.length
                          : courses.filter((c) => (c.level || '').toLowerCase() === lvl.toLowerCase()).length;
                      const active = cmsLevelFilter === lvl;
                      return (
                        <Chip
                          key={lvl}
                          label={`${lvl} (${count})`}
                          clickable
                          color={active ? 'primary' : 'default'}
                          variant={active ? 'filled' : 'outlined'}
                          onClick={() => setCmsLevelFilter(lvl)}
                          sx={{ fontWeight: active ? 900 : 700 }}
                        />
                      );
                    })}
                  </Box>

                  {filteredCmsCourses.map((course) => {
                    const isCoursePublished = course.isPublished !== false;
                    return (
                    <Paper
                      key={course.id}
                      variant="outlined"
                      sx={{
                        p: 2,
                        borderRadius: 2.5,
                        borderLeft: `4px solid ${course.color || '#00D4FF'}`,
                        opacity: isCoursePublished ? 1 : 0.78,
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.25, mb: 1.5 }}>
                        <Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography variant="subtitle1" fontWeight={800}>
                              {course.title}
                            </Typography>
                            <Chip
                              size="small"
                              label={isCoursePublished ? 'Publicado' : 'Borrador'}
                              color={isCoursePublished ? 'success' : 'warning'}
                              variant={isCoursePublished ? 'filled' : 'outlined'}
                              sx={{ fontWeight: 800, height: 22 }}
                            />
                          </Box>
                          <Typography variant="caption" color="text.secondary">
                            ID: <code>{course.id}</code> · Audiencia: {course.audience} · Nivel: {course.level} · {course.estimatedHours}h · {course.lessons.length} lecciones
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <FormControlLabel
                            sx={{ mr: 0.5 }}
                            control={
                              <Switch
                                size="small"
                                color="success"
                                checked={isCoursePublished}
                                onChange={() => void handleToggleCoursePublished(course)}
                              />
                            }
                            label={
                              <Typography variant="caption" fontWeight={700}>
                                {isCoursePublished ? 'Publicado' : 'Borrador'}
                              </Typography>
                            }
                          />
                          <Button
                            size="small"
                            variant="outlined"
                            color="secondary"
                            startIcon={<EditRoundedIcon />}
                            onClick={() =>
                              setEditingCourse({
                                id: course.id,
                                title: course.title,
                                subtitle: course.subtitle,
                                audience: course.audience,
                                level: course.level,
                                color: course.color || '#00D4FF',
                                estimatedHours: course.estimatedHours || 6,
                                isPublished: isCoursePublished,
                              })
                            }
                          >
                            Editar Curso
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            color="primary"
                            startIcon={<AddRoundedIcon />}
                            onClick={() => setLessonModalCourseId(course.id)}
                          >
                            Añadir Lección
                          </Button>
                        </Box>
                      </Box>

                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell width={86}>Orden</TableCell>
                            <TableCell>Lección</TableCell>
                            <TableCell>Estado</TableCell>
                            <TableCell>Laboratorio</TableCell>
                            <TableCell>XP / Duración</TableCell>
                            <TableCell>Preguntas</TableCell>
                            <TableCell align="right">Acciones</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {course.lessons.map((lesson, lIdx) => {
                            const isLessonPub = lesson.isPublished !== false;
                            return (
                            <TableRow key={lesson.id} hover sx={{ opacity: isLessonPub ? 1 : 0.65 }}>
                              <TableCell>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                                  <Tooltip title="Subir orden">
                                    <span>
                                      <IconButton
                                        size="small"
                                        disabled={lIdx === 0 || reorderingCourseId === course.id}
                                        onClick={() => void handleMoveLesson(course, lIdx, -1)}
                                      >
                                        <ArrowUpwardRoundedIcon sx={{ fontSize: 16 }} />
                                      </IconButton>
                                    </span>
                                  </Tooltip>
                                  <Tooltip title="Bajar orden">
                                    <span>
                                      <IconButton
                                        size="small"
                                        disabled={lIdx === course.lessons.length - 1 || reorderingCourseId === course.id}
                                        onClick={() => void handleMoveLesson(course, lIdx, 1)}
                                      >
                                        <ArrowDownwardRoundedIcon sx={{ fontSize: 16 }} />
                                      </IconButton>
                                    </span>
                                  </Tooltip>
                                </Box>
                              </TableCell>
                              <TableCell sx={{ fontWeight: 600 }}>
                                <Typography variant="body2" fontWeight={700}>
                                  {lIdx + 1}. {lesson.title}
                                </Typography>
                                {lesson.videoUrl && (
                                  <Chip
                                    size="small"
                                    label="Video asignado"
                                    color="info"
                                    variant="outlined"
                                    sx={{ mt: 0.35, height: 18, fontSize: '0.65rem', fontWeight: 700 }}
                                  />
                                )}
                              </TableCell>
                              <TableCell>
                                <Switch
                                  size="small"
                                  color="success"
                                  checked={isLessonPub}
                                  onChange={() => void handleToggleLessonPublished(course.id, lesson)}
                                />
                              </TableCell>
                              <TableCell>
                                <Chip
                                  label={lesson.labType || 'Teoría / Externo'}
                                  size="small"
                                  color={lesson.labType ? 'primary' : 'default'}
                                  variant="outlined"
                                />
                              </TableCell>
                              <TableCell>+{lesson.xpReward} XP · {lesson.durationMin}m</TableCell>
                              <TableCell>{lesson.questions?.length || 0}</TableCell>
                              <TableCell align="right">
                                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                    startIcon={<EditRoundedIcon fontSize="small" />}
                                    onClick={() =>
                                      setEditingLessonTarget({
                                        courseId: course.id,
                                        courseTitle: course.title,
                                        lesson,
                                      })
                                    }
                                  >
                                    Editar Lección
                                  </Button>
                                  <Button
                                    size="small"
                                    color="error"
                                    onClick={() => handleDeleteLesson(lesson.id)}
                                  >
                                    <DeleteOutlineRoundedIcon fontSize="small" />
                                  </Button>
                                </Box>
                              </TableCell>
                            </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </Paper>
                    );
                  })}
                </Box>
              )}

              {tabIndex === 5 && (
                <Box sx={{ p: 3 }}>
                  <AcademicCalendarPanel
                    mode="organization"
                    targets={organizations.map((o) => ({
                      id: o.id,
                      label: `${o.name} (${o.country})`,
                    }))}
                    totalLessons={
                      courses.find((c) => c.id === 'electronica-basica')?.lessons.length || 12
                    }
                    onSaved={(saved) =>
                      setSnackbar(`Calendario institucional "${saved.name}" actualizado.`)
                    }
                  />
                </Box>
              )}

              {tabIndex === 6 && (
                <Box sx={{ p: 3 }}>
                  <Suspense
                    fallback={
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                        <CircularProgress color="primary" />
                      </Box>
                    }
                  >
                    <AdminSystemSettingsPanel
                      courses={courses}
                      onCoursesChanged={fetchData}
                      onNotify={setSnackbar}
                    />
                  </Suspense>
                </Box>
              )}

              {tabIndex === 7 && (
                <Box sx={{ p: 3 }}>
                  <Suspense
                    fallback={
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                        <CircularProgress color="primary" />
                      </Box>
                    }
                  >
                    <AdminLibraryPanel onNotify={setSnackbar} />
                  </Suspense>
                </Box>
              )}
            </>
          )}
        </Paper>
      </Box>

      {/* Modal Crear Colegio / Cliente */}
      <Dialog open={orgModal} onClose={() => setOrgModal(false)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleCreateOrg}>
          <DialogTitle fontWeight={800}>Registrar Nuevo Colegio o Cliente B2B</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField size="small" label="Nombre del Colegio / Institución" required value={newOrg.name} onChange={(e) => setNewOrg((p) => ({ ...p, name: e.target.value }))} />
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField size="small" fullWidth label="País" value={newOrg.country} onChange={(e) => setNewOrg((p) => ({ ...p, country: e.target.value }))} />
              </Grid>
              <Grid item xs={6}>
                <TextField size="small" fullWidth label="Ciudad" value={newOrg.city} onChange={(e) => setNewOrg((p) => ({ ...p, city: e.target.value }))} />
              </Grid>
            </Grid>
            <TextField size="small" label="Nombre del Contacto" required value={newOrg.contactName} onChange={(e) => setNewOrg((p) => ({ ...p, contactName: e.target.value }))} />
            <TextField size="small" type="email" label="Correo de Contacto" required value={newOrg.contactEmail} onChange={(e) => setNewOrg((p) => ({ ...p, contactEmail: e.target.value }))} />
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField size="small" type="number" fullWidth label="Cupos (Licencias)" value={newOrg.maxSeats} onChange={(e) => setNewOrg((p) => ({ ...p, maxSeats: Number(e.target.value) }))} />
              </Grid>
              <Grid item xs={6}>
                <TextField size="small" type="number" fullWidth label="Precio Anual (USD)" value={newOrg.annualPrice} onChange={(e) => setNewOrg((p) => ({ ...p, annualPrice: Number(e.target.value) }))} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setOrgModal(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" color="secondary">Guardar Cliente</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Modal CMS: Crear Curso */}
      <Dialog open={courseModal} onClose={() => setCourseModal(false)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleCreateCourse}>
          <DialogTitle fontWeight={800}>Publicar Nuevo Curso en la Academia</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField size="small" label="Título del Curso" required value={newCourse.title} onChange={(e) => setNewCourse((p) => ({ ...p, title: e.target.value }))} />
            <TextField size="small" label="Slug / ID (opcional)" placeholder="ej. robotica-escolar-2" value={newCourse.id} onChange={(e) => setNewCourse((p) => ({ ...p, id: e.target.value }))} />
            <TextField size="small" label="Subtítulo / Descripción" required multiline rows={2} value={newCourse.subtitle} onChange={(e) => setNewCourse((p) => ({ ...p, subtitle: e.target.value }))} />
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Audiencia</InputLabel>
                  <Select value={newCourse.audience} label="Audiencia" onChange={(e) => setNewCourse((p) => ({ ...p, audience: e.target.value }))}>
                    <MenuItem value="student">Estudiantes</MenuItem>
                    <MenuItem value="teacher">Docentes</MenuItem>
                    <MenuItem value="fabrication">Taller 3D y Materiales</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <TextField size="small" fullWidth label="Nivel" value={newCourse.level} onChange={(e) => setNewCourse((p) => ({ ...p, level: e.target.value }))} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setCourseModal(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" color="secondary">Publicar Curso</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Modal CMS: Crear Lección */}
      <Dialog open={Boolean(lessonModalCourseId)} onClose={() => setLessonModalCourseId(null)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleCreateLesson}>
          <DialogTitle fontWeight={800}>Añadir Lección Interactiva</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, pt: 1 }}>
            <TextField size="small" label="Título de la Lección" required value={newLesson.title} onChange={(e) => setNewLesson((p) => ({ ...p, title: e.target.value }))} />
            <TextField size="small" label="Resumen corto" required value={newLesson.summary} onChange={(e) => setNewLesson((p) => ({ ...p, summary: e.target.value }))} />
            <Grid container spacing={1.5}>
              <Grid item xs={4}>
                <TextField size="small" type="number" fullWidth label="Duración (min)" value={newLesson.durationMin} onChange={(e) => setNewLesson((p) => ({ ...p, durationMin: Number(e.target.value) }))} />
              </Grid>
              <Grid item xs={4}>
                <TextField size="small" type="number" fullWidth label="Recompensa XP" value={newLesson.xpReward} onChange={(e) => setNewLesson((p) => ({ ...p, xpReward: Number(e.target.value) }))} />
              </Grid>
              <Grid item xs={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Laboratorio</InputLabel>
                  <Select value={newLesson.labType} label="Laboratorio" onChange={(e) => setNewLesson((p) => ({ ...p, labType: e.target.value }))}>
                    <MenuItem value="none">Sin lab</MenuItem>
                    <MenuItem value="closed-circuit">Circuito Cerrado</MenuItem>
                    <MenuItem value="resistor-color">Resistencias</MenuItem>
                    <MenuItem value="series-parallel">Serie / Paralelo</MenuItem>
                    <MenuItem value="multimeter">Multímetro + Proto</MenuItem>
                    <MenuItem value="transistor-relay">Transistor + Relé</MenuItem>
                    <MenuItem value="digital-pwm">Osciloscopio PWM</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            <TextField size="small" label="Bloques de teoría (1 párrafo por línea)" multiline rows={3} value={newLesson.theoryText} onChange={(e) => setNewLesson((p) => ({ ...p, theoryText: e.target.value }))} />
            <TextField size="small" label="Pregunta de Quiz (opcional)" value={newLesson.questionPrompt} onChange={(e) => setNewLesson((p) => ({ ...p, questionPrompt: e.target.value }))} />
            <Grid container spacing={1}>
              <Grid item xs={4}>
                <TextField size="small" fullWidth label="Opción A (Correcta)" value={newLesson.optionA} onChange={(e) => setNewLesson((p) => ({ ...p, optionA: e.target.value }))} />
              </Grid>
              <Grid item xs={4}>
                <TextField size="small" fullWidth label="Opción B" value={newLesson.optionB} onChange={(e) => setNewLesson((p) => ({ ...p, optionB: e.target.value }))} />
              </Grid>
              <Grid item xs={4}>
                <TextField size="small" fullWidth label="Opción C" value={newLesson.optionC} onChange={(e) => setNewLesson((p) => ({ ...p, optionC: e.target.value }))} />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setLessonModalCourseId(null)}>Cancelar</Button>
            <Button type="submit" variant="contained" color="primary">Guardar Lección</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Modal CMS: Editar Curso */}
      <Dialog open={Boolean(editingCourse)} onClose={() => setEditingCourse(null)} maxWidth="sm" fullWidth>
        {editingCourse && (
          <Box component="form" onSubmit={handleSaveEditedCourse}>
            <DialogTitle fontWeight={800}>Editar Curso ({editingCourse.id})</DialogTitle>
            <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
              <TextField
                size="small"
                label="Título del Curso"
                required
                value={editingCourse.title}
                onChange={(e) => setEditingCourse((p) => (p ? { ...p, title: e.target.value } : p))}
              />
              <TextField
                size="small"
                label="Subtítulo / Descripción"
                required
                multiline
                rows={2}
                value={editingCourse.subtitle}
                onChange={(e) => setEditingCourse((p) => (p ? { ...p, subtitle: e.target.value } : p))}
              />
              <Grid container spacing={1.5}>
                <Grid item xs={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Nivel</InputLabel>
                    <Select
                      value={editingCourse.level}
                      label="Nivel"
                      onChange={(e) => setEditingCourse((p) => (p ? { ...p, level: e.target.value } : p))}
                    >
                      <MenuItem value="Principiante">Principiante</MenuItem>
                      <MenuItem value="Intermedio">Intermedio</MenuItem>
                      <MenuItem value="Avanzado">Avanzado</MenuItem>
                      <MenuItem value="Docentes">Docentes</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Audiencia</InputLabel>
                    <Select
                      value={editingCourse.audience}
                      label="Audiencia"
                      onChange={(e) => setEditingCourse((p) => (p ? { ...p, audience: e.target.value } : p))}
                    >
                      <MenuItem value="student">Estudiantes</MenuItem>
                      <MenuItem value="teacher">Docentes</MenuItem>
                      <MenuItem value="fabrication">Taller 3D y Materiales</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
              <Grid container spacing={1.5} alignItems="center">
                <Grid item xs={4}>
                  <TextField
                    size="small"
                    type="number"
                    fullWidth
                    label="Horas estimadas"
                    value={editingCourse.estimatedHours}
                    onChange={(e) =>
                      setEditingCourse((p) => (p ? { ...p, estimatedHours: Number(e.target.value) } : p))
                    }
                  />
                </Grid>
                <Grid item xs={4}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Color Hex"
                    value={editingCourse.color}
                    onChange={(e) => setEditingCourse((p) => (p ? { ...p, color: e.target.value } : p))}
                  />
                </Grid>
                <Grid item xs={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        color="success"
                        checked={editingCourse.isPublished}
                        onChange={(e) =>
                          setEditingCourse((p) => (p ? { ...p, isPublished: e.target.checked } : p))
                        }
                      />
                    }
                    label={editingCourse.isPublished ? 'Publicado' : 'Borrador'}
                  />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
              <Button onClick={() => setEditingCourse(null)}>Cancelar</Button>
              <Button type="submit" variant="contained" color="primary">
                Guardar Cambios
              </Button>
            </DialogActions>
          </Box>
        )}
      </Dialog>

      {/* Modal CMS: Editar Lección completa (teoría, video, lab, quiz) */}
      {editingLessonTarget && (
        <AdminLessonManagerModal
          open={Boolean(editingLessonTarget)}
          courseId={editingLessonTarget.courseId}
          courseTitle={editingLessonTarget.courseTitle}
          lesson={editingLessonTarget.lesson}
          onClose={() => setEditingLessonTarget(null)}
          onSaved={() => {
            setEditingLessonTarget(null);
            setSnackbar('Lección actualizada en PostgreSQL.');
            fetchData();
          }}
          onDeleted={() => {
            setEditingLessonTarget(null);
            setSnackbar('Lección eliminada del catálogo.');
            fetchData();
          }}
        />
      )}

      <Snackbar open={Boolean(snackbar)} autoHideDuration={3500} onClose={() => setSnackbar('')} message={snackbar} />
    </DashboardLayout>
  );
};
