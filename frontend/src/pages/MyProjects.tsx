import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid,
  InputAdornment,
  Paper,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import FolderOffRoundedIcon from '@mui/icons-material/FolderOffRounded';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectModal } from '../components/ProjectModal';
import { projectsApi } from '../lib/api';
import type { BoardType, CreateProjectPayload, Project } from '../lib/api';

const BOARD_FILTERS: Array<'ALL' | BoardType> = ['ALL', 'ESP32', 'Arduino', 'STM32'];

export const MyProjects: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [boardFilter, setBoardFilter] = useState<'ALL' | BoardType>('ALL');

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
        err instanceof Error ? err.message : 'Error al cargar los proyectos.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesBoard = boardFilter === 'ALL' || p.boardType === boardFilter;
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query);
      return matchesBoard && matchesQuery;
    });
  }, [projects, search, boardFilter]);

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
      setSnackbar({ open: true, message: `Proyecto "${created.name}" creado.` });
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

  return (
    <DashboardLayout title="Mis Proyectos" onNewProjectClick={handleOpenCreate}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Barra de filtros */}
        <Paper
          sx={{
            p: 2.5,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <TextField
            size="small"
            placeholder="Buscar por nombre o descripción..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 280 }, flexGrow: 1, maxWidth: 420 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" color="primary" />
                </InputAdornment>
              ),
            }}
          />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {BOARD_FILTERS.map((board) => (
              <Chip
                key={board}
                label={board === 'ALL' ? 'Todos' : board}
                clickable
                color={boardFilter === board ? 'primary' : 'default'}
                variant={boardFilter === board ? 'filled' : 'outlined'}
                onClick={() => setBoardFilter(board)}
                sx={{ fontWeight: 700 }}
              />
            ))}
          </Box>
        </Paper>

        {error && <Alert severity="error">{error}</Alert>}

        {/* Grid de proyectos */}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress color="primary" />
          </Box>
        ) : filteredProjects.length === 0 ? (
          <Paper
            sx={{
              p: 6,
              textAlign: 'center',
              borderRadius: 3.5,
              border: '2px dashed',
              borderColor: 'divider',
            }}
          >
            <FolderOffRoundedIcon sx={{ fontSize: 52, color: 'text.secondary', mb: 1.5 }} />
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {projects.length === 0
                ? 'Todavía no tienes proyectos'
                : 'No hay proyectos que coincidan con tu búsqueda'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {projects.length === 0
                ? 'Crea un nuevo proyecto para ESP32, Arduino o STM32 y guárdalo en PostgreSQL.'
                : 'Prueba limpiando los filtros o creando un proyecto nuevo.'}
            </Typography>
            <Button
              variant="contained"
              color="primary"
              startIcon={<AddRoundedIcon />}
              onClick={handleOpenCreate}
            >
              Nuevo Proyecto
            </Button>
          </Paper>
        ) : (
          <Grid container spacing={2.5}>
            {filteredProjects.map((project) => (
              <Grid item xs={12} sm={6} lg={4} key={project.id}>
                <ProjectCard
                  project={project}
                  onEdit={handleOpenEdit}
                  onDelete={setDeletingProject}
                  onOpenTool={(toolPath, p) => navigate(`${toolPath}?projectId=${p.id}`)}
                />
              </Grid>
            ))}
          </Grid>
        )}
      </Box>

      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmitModal}
        editingProject={editingProject}
      />

      <Dialog open={Boolean(deletingProject)} onClose={() => setDeletingProject(null)}>
        <DialogTitle>Eliminar proyecto</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Seguro que deseas eliminar <strong>{deletingProject?.name}</strong>? Se perderán sus
            datos guardados.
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
