import React from 'react';
import {
  Box,
  Card,
  CardActions,
  CardContent,
  Chip,
  IconButton,
  Tooltip,
  Typography,
  Button,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import type { BoardType, Project } from '../lib/api';

interface ProjectCardProps {
  project: Project;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
  onOpenTool: (toolPath: string, project: Project) => void;
}

const BOARD_COLORS: Record<BoardType, { color: string; bg: string }> = {
  ESP32: { color: '#00D4FF', bg: 'rgba(0, 212, 255, 0.14)' },
  Arduino: { color: '#10B981', bg: 'rgba(16, 185, 129, 0.14)' },
  STM32: { color: '#FF00E5', bg: 'rgba(255, 0, 229, 0.14)' },
};

export const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  onEdit,
  onDelete,
  onOpenTool,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const boardStyle = BOARD_COLORS[project.boardType] || BOARD_COLORS.ESP32;

  const formattedDate = new Date(project.updatedAt).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 3,
        position: 'relative',
        overflow: 'hidden',
        '&:hover': {
          transform: 'translateY(-4px)',
          borderColor: boardStyle.color,
          boxShadow: isDark
            ? `0 12px 32px rgba(0, 0, 0, 0.45), 0 0 18px ${boardStyle.color}25`
            : `0 12px 28px rgba(15, 23, 42, 0.1)`,
        },
      }}
    >
      {/* Barra superior de acento */}
      <Box
        sx={{
          height: 4,
          width: '100%',
          background: `linear-gradient(90deg, ${boardStyle.color}, #FF00E5)`,
        }}
      />

      <CardContent sx={{ flexGrow: 1, pb: 1.5 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 1,
            mb: 1.25,
          }}
        >
          <Chip
            label={project.boardType}
            size="small"
            sx={{
              fontWeight: 800,
              fontSize: '0.72rem',
              color: boardStyle.color,
              backgroundColor: boardStyle.bg,
              border: `1px solid ${boardStyle.color}40`,
            }}
          />

          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Tooltip title="Editar proyecto">
              <IconButton size="small" onClick={() => onEdit(project)}>
                <EditRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Eliminar proyecto">
              <IconButton size="small" color="error" onClick={() => onDelete(project)}>
                <DeleteOutlineRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Typography variant="h6" fontWeight={700} gutterBottom noWrap title={project.name}>
          {project.name}
        </Typography>

        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: 40,
            mb: 2,
          }}
        >
          {project.description || 'Proyecto listo para programar por bloques, diseñar esquemático y simular.'}
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
          <AccessTimeRoundedIcon sx={{ fontSize: 15 }} />
          <Typography variant="caption">Actualizado: {formattedDate}</Typography>
        </Box>
      </CardContent>

      <CardActions
        sx={{
          px: 2,
          pb: 2,
          pt: 0.5,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Button
          size="small"
          variant="contained"
          color="primary"
          startIcon={<ExtensionRoundedIcon />}
          onClick={() => onOpenTool('/blocks', project)}
          sx={{ flexGrow: 1, fontSize: '0.78rem' }}
        >
          Abrir Bloques
        </Button>

        <Tooltip title="Abrir en Esquemáticos">
          <IconButton
            size="small"
            color="primary"
            sx={{ border: '1px solid', borderColor: 'divider' }}
            onClick={() => onOpenTool('/schematics', project)}
          >
            <AccountTreeRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Tooltip title="Abrir en Simulador 3D">
          <IconButton
            size="small"
            color="secondary"
            sx={{ border: '1px solid', borderColor: 'divider' }}
            onClick={() => onOpenTool('/simulator', project)}
          >
            <ViewInArRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </CardActions>
    </Card>
  );
};
