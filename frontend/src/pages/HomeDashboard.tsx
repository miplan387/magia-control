import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid,
  Paper,
  Snackbar,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import FolderCopyRoundedIcon from '@mui/icons-material/FolderCopyRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectModal } from '../components/ProjectModal';
import { useAuth } from '../context/AuthContext';
import { projectsApi } from '../lib/api';
import type { CreateProjectPayload, Project } from '../lib/api';

const QUICK_TOOLS = [
  {
    title: 'Editor de Bloques',
    description: 'Programa GPIO, lógica y sensores con bloques tipo Blockly y genera código Arduino/MicroPython.',
    path: '/blocks',
    color: '#00D4FF',
    icon: <ExtensionRoundedIcon sx={{ fontSize: 28 }} />,
    tag: 'Fase 4',
  },
  {
    title: 'Esquemáticos',
    description: 'Diseña circuitos conectando microcontroladores, resistencias, LEDs y sensores.',
    path: '/schematics',
    color: '#38BDF8',
    icon: <AccountTreeRoundedIcon sx={{ fontSize: 28 }} />,
    tag: 'Fase 5',
  },
  {
    title: 'Simulador 3D',
    description: 'Prueba tu código y tus conexiones en tiempo real con simulación interactiva Velxio.',
    path: '/simulator',
    color: '#10B981',
    icon: <ViewInArRoundedIcon sx={{ fontSize: 28 }} />,
    tag: 'Fase 6',
  },
  {
    title: 'Conectar Hardware',
    description: 'Flashea y controla ESP32, Arduino y STM32 por USB, Bluetooth BLE o Wi-Fi.',
    path: '/hardware',
    color: '#F59E0B',
    icon: <UsbRoundedIcon sx={{ fontSize: 28 }} />,
    tag: 'Fase 7',
  },
  {
    title: 'Asistente MagIA',
    description: 'Chat IA en modo Tutor educativo o modo Agente profesional para depurar y generar código.',
    path: '/chat-ia',
    color: '#FF00E5',
    icon: <AutoAwesomeRoundedIcon sx={{ fontSize: 28 }} />,
    tag: 'Fase 8',
  },
];

export const HomeDashboard: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { user } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string }>({
    open: false,
    message: '',
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await projectsApi.list();
      setProjects(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar tus proyectos.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (project: Project) => {
    setEditingProject(project);
    setModalOpen(true);
  };

  const handleSubmitModal = async (payload: CreateProjectPayload) => {
    if (editingProject) {
      const updated = await projectsApi.update(editingProject.id, payload);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setSnackbar({ open: true, message: `Proyecto "${updated.name}" actualizado.` });
    } else {
      const created = await projectsApi.create(payload);
      setProjects((prev) => [created, ...prev]);
      setSnackbar({ open: true, message: `Proyecto "${created.name}" creado con éxito.` });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    try {
      await projectsApi.remove(deletingProject.id);
      setProjects((prev) => prev.filter((p) => p.id !== deletingProject.id));
      setSnackbar({
        open: true,
        message: `Proyecto "${deletingProject.name}" eliminado.`,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar el proyecto.',
      );
    } finally {
      setDeletingProject(null);
    }
  };

  const handleOpenTool = (toolPath: string, project: Project) => {
    navigate(`${toolPath}?projectId=${project.id}`);
  };

  const esp32Count = projects.filter((p) => p.boardType === 'ESP32').length;
  const arduinoCount = projects.filter((p) => p.boardType === 'Arduino').length;
  const stm32Count = projects.filter((p) => p.boardType === 'STM32').length;

  return (
    <DashboardLayout title="Inicio" onNewProjectClick={handleOpenCreate}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {/* Hero de Bienvenida */}
        <Paper
          sx={{
            p: { xs: 3, md: 4 },
            borderRadius: 4,
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid',
            borderColor: isDark ? 'rgba(0, 245, 212, 0.3)' : 'rgba(13, 148, 136, 0.22)',
            background: isDark
              ? 'linear-gradient(135deg, rgba(6, 63, 59, 0.8) 0%, rgba(4, 47, 46, 0.84) 65%, rgba(45, 12, 68, 0.76) 100%)'
              : 'linear-gradient(135deg, #FFFFFF 0%, #CCFBF1 65%, #FAE8FF 100%)',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              top: -60,
              right: -40,
              width: 240,
              height: 240,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,0,229,0.22) 0%, rgba(0,212,255,0.08) 45%, transparent 70%)',
              pointerEvents: 'none',
            }}
          />

          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', md: 'row' },
              alignItems: { xs: 'flex-start', md: 'center' },
              justifyContent: 'space-between',
              gap: 3,
              position: 'relative',
            }}
          >
            <Box>
              <Chip
                icon={<AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} />}
                label="Sesión Activa · MagIA-Control"
                size="small"
                color="primary"
                variant="outlined"
                sx={{ mb: 1.5, fontWeight: 700 }}
              />
              <Typography variant="h4" fontWeight={800} gutterBottom>
                ¡Hola,{' '}
                <Box component="span" sx={{ color: 'primary.main' }}>
                  {user?.name || user?.email}
                </Box>
                !
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 640 }}>
                Diseña, simula y controla el mundo real con la magia de la IA. Crea un proyecto
                para ESP32, Arduino o STM32 o salta directamente a tus herramientas.
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                color="primary"
                size="large"
                startIcon={<AddRoundedIcon />}
                onClick={handleOpenCreate}
              >
                Nuevo Proyecto
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                size="large"
                startIcon={<AutoAwesomeRoundedIcon />}
                onClick={() => navigate('/chat-ia')}
              >
                Preguntar a MagIA
              </Button>
            </Box>
          </Box>

          {/* Métricas rápidas */}
          <Grid container spacing={2} sx={{ mt: 2.5 }}>
            {[
              { label: 'Total Proyectos', value: projects.length, color: '#00D4FF' },
              { label: 'Placas ESP32', value: esp32Count, color: '#38BDF8' },
              { label: 'Placas Arduino', value: arduinoCount, color: '#10B981' },
              { label: 'Placas STM32', value: stm32Count, color: '#FF00E5' },
            ].map((stat) => (
              <Grid item xs={6} sm={3} key={stat.label}>
                <Box
                  sx={{
                    p: 1.75,
                    borderRadius: 2.5,
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.04)'
                      : 'rgba(255, 255, 255, 0.78)',
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {stat.label}
                  </Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ color: stat.color }}>
                    {stat.value}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Paper>

        {error && <Alert severity="error">{error}</Alert>}

        {/* Acceso Rápido a Herramientas */}
        <Box>
          <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
            Acceso Rápido a Herramientas
          </Typography>
          <Grid container spacing={2}>
            {QUICK_TOOLS.map((tool) => (
              <Grid item xs={12} sm={6} md={4} lg={2.4} key={tool.path}>
                <Card
                  sx={{
                    height: '100%',
                    borderRadius: 3,
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      borderColor: tool.color,
                      boxShadow: isDark
                        ? `0 10px 26px rgba(0,0,0,0.4), 0 0 14px ${tool.color}30`
                        : '0 10px 24px rgba(15,23,42,0.08)',
                    },
                  }}
                >
                  <CardActionArea
                    onClick={() => navigate(tool.path)}
                    sx={{ height: '100%', alignItems: 'flex-start', display: 'flex', flexDirection: 'column' }}
                  >
                    <CardContent sx={{ width: '100%' }}>
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          mb: 1.5,
                        }}
                      >
                        <Box
                          sx={{
                            width: 44,
                            height: 44,
                            borderRadius: 2.5,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: tool.color,
                            backgroundColor: `${tool.color}18`,
                          }}
                        >
                          {tool.icon}
                        </Box>
                        <Chip
                          label={tool.tag}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: tool.color,
                            backgroundColor: `${tool.color}15`,
                          }}
                        />
                      </Box>
                      <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                        {tool.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                        {tool.description}
                      </Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>

        {/* Proyectos Recientes */}
        <Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              mb: 2,
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <FolderCopyRoundedIcon color="primary" />
              <Typography variant="h6" fontWeight={800}>
                Tus Proyectos Recientes
              </Typography>
            </Box>
            {projects.length > 0 && (
              <Button
                size="small"
                endIcon={<ArrowForwardRoundedIcon />}
                onClick={() => navigate('/projects')}
              >
                Ver todos ({projects.length})
              </Button>
            )}
          </Box>

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress color="primary" />
            </Box>
          ) : projects.length === 0 ? (
            <Paper
              sx={{
                p: 5,
                textAlign: 'center',
                borderRadius: 3.5,
                border: '2px dashed',
                borderColor: 'divider',
                backgroundColor: isDark
                  ? 'rgba(18, 28, 59, 0.45)'
                  : 'rgba(255, 255, 255, 0.7)',
              }}
            >
              <MemoryRoundedIcon sx={{ fontSize: 52, color: 'primary.main', mb: 1.5 }} />
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Aún no tienes proyectos creados
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ maxWidth: 440, mx: 'auto', mb: 3 }}
              >
                Crea tu primer proyecto para empezar a diseñar circuitos, programar con bloques
                visuales y controlar microcontroladores ESP32, Arduino o STM32.
              </Typography>
              <Button
                variant="contained"
                color="primary"
                size="large"
                startIcon={<AddRoundedIcon />}
                onClick={handleOpenCreate}
              >
                Crear mi primer proyecto
              </Button>
            </Paper>
          ) : (
            <Grid container spacing={2.5}>
              {projects.slice(0, 6).map((project) => (
                <Grid item xs={12} sm={6} lg={4} key={project.id}>
                  <ProjectCard
                    project={project}
                    onEdit={handleOpenEdit}
                    onDelete={setDeletingProject}
                    onOpenTool={handleOpenTool}
                  />
                </Grid>
              ))}
            </Grid>
          )}
        </Box>
      </Box>

      {/* Modal Crear / Editar */}
      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmitModal}
        editingProject={editingProject}
      />

      {/* Confirmación Eliminar */}
      <Dialog open={Boolean(deletingProject)} onClose={() => setDeletingProject(null)}>
        <DialogTitle>Eliminar proyecto</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Seguro que deseas eliminar <strong>{deletingProject?.name}</strong>? Esta acción no
            se puede deshacer.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeletingProject(null)} color="inherit">
            Cancelar
          </Button>
          <Button onClick={handleConfirmDelete} color="error" variant="contained">
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3500}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        message={snackbar.message}
      />
    </DashboardLayout>
  );
};
