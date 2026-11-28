import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import WifiRoundedIcon from '@mui/icons-material/WifiRounded';
import DeveloperBoardRoundedIcon from '@mui/icons-material/DeveloperBoardRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import type { BoardType, CreateProjectPayload, Project } from '../lib/api';

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateProjectPayload) => Promise<void>;
  editingProject?: Project | null;
}

const BOARDS: Array<{
  type: BoardType;
  label: string;
  subtitle: string;
  accent: string;
  icon: React.ReactNode;
}> = [
  {
    type: 'ESP32',
    label: 'ESP32',
    subtitle: 'Wi-Fi + BLE · Dual Core',
    accent: '#00D4FF',
    icon: <WifiRoundedIcon />,
  },
  {
    type: 'Arduino',
    label: 'Arduino',
    subtitle: 'UNO / Mega · Ideal Educación',
    accent: '#10B981',
    icon: <DeveloperBoardRoundedIcon />,
  },
  {
    type: 'STM32',
    label: 'STM32',
    subtitle: 'ARM Cortex-M · Alto Rendimiento',
    accent: '#FF00E5',
    icon: <SpeedRoundedIcon />,
  },
];

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  onClose,
  onSubmit,
  editingProject = null,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [boardType, setBoardType] = useState<BoardType>('ESP32');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      if (editingProject) {
        setName(editingProject.name);
        setDescription(editingProject.description || '');
        setBoardType(editingProject.boardType);
      } else {
        setName('');
        setDescription('');
        setBoardType('ESP32');
      }
    }
  }, [open, editingProject]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('El nombre del proyecto debe tener al menos 2 caracteres.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim() || undefined,
        boardType,
      });
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el proyecto.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 3.5,
          border: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'background.paper',
        },
      }}
    >
      <Box component="form" onSubmit={handleSave}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <MemoryRoundedIcon color="primary" />
          <Typography variant="h6" fontWeight={800}>
            {editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            {editingProject
              ? 'Actualiza la configuración y placa de tu proyecto.'
              : 'Define el nombre, una breve descripción y elige tu microcontrolador.'}
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            label="Nombre del proyecto"
            placeholder="Ej. Semáforo Inteligente IoT"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
            fullWidth
            inputProps={{ maxLength: 100 }}
          />

          <TextField
            label="Descripción (opcional)"
            placeholder="Describe qué sensores, actuadores o lógica usará tu proyecto..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            rows={3}
            fullWidth
            inputProps={{ maxLength: 500 }}
          />

          <Box>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.25 }}>
              Tipo de Microcontrolador
            </Typography>
            <Grid container spacing={1.5}>
              {BOARDS.map((board) => {
                const selected = boardType === board.type;
                return (
                  <Grid item xs={12} sm={4} key={board.type}>
                    <Paper
                      onClick={() => setBoardType(board.type)}
                      sx={{
                        p: 1.75,
                        borderRadius: 2.5,
                        cursor: 'pointer',
                        border: '2px solid',
                        borderColor: selected ? board.accent : 'divider',
                        backgroundColor: selected
                          ? isDark
                            ? `${board.accent}18`
                            : `${board.accent}12`
                          : 'transparent',
                        transition: 'all 0.2s ease',
                        '&:hover': {
                          borderColor: board.accent,
                          transform: 'translateY(-2px)',
                        },
                      }}
                    >
                      <Box sx={{ color: board.accent, mb: 0.75 }}>{board.icon}</Box>
                      <Typography variant="subtitle2" fontWeight={800}>
                        {board.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {board.subtitle}
                      </Typography>
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
          <Button onClick={onClose} disabled={loading} color="inherit">
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {loading
              ? 'Guardando...'
              : editingProject
                ? 'Guardar Cambios'
                : 'Crear Proyecto'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};
