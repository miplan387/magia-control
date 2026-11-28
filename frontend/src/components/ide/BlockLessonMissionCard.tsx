import React from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import type { CourseLesson } from '../../lib/api';

interface BlockLessonMissionCardProps {
  courseId: string;
  lesson: CourseLesson;
  workspaceBlockTypes: Set<string>;
  ercErrorCount: number;
  completing: boolean;
  completed: boolean;
  onCompleteMission: () => void;
  onBackToLesson: () => void;
}

export const BlockLessonMissionCard: React.FC<BlockLessonMissionCardProps> = ({
  lesson,
  workspaceBlockTypes,
  ercErrorCount,
  completing,
  completed,
  onCompleteMission,
  onBackToLesson,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const mission = lesson.labTool?.blockMission;
  if (!mission) return null;

  const groupChecks = mission.requiredBlockGroups.map((group) => ({
    label: group.label,
    satisfied: group.anyOf.some((t) => workspaceBlockTypes.has(t)),
  }));

  const ercSatisfied = !mission.requireZeroErcErrors || ercErrorCount === 0;
  const allBlocksSatisfied = groupChecks.every((g) => g.satisfied);
  const allReady = allBlocksSatisfied && ercSatisfied;
  const doneCount = groupChecks.filter((g) => g.satisfied).length + (ercSatisfied ? 1 : 0);
  const totalChecks = groupChecks.length + (mission.requireZeroErcErrors ? 1 : 0);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.75,
        borderRadius: 3,
        borderWidth: 1.5,
        borderColor: completed
          ? '#10B981'
          : allReady
            ? '#00F5D4'
            : 'rgba(255, 0, 229, 0.45)',
        background: isDark
          ? 'linear-gradient(135deg, rgba(4, 37, 37, 0.92) 0%, rgba(34, 14, 52, 0.72) 100%)'
          : 'linear-gradient(135deg, #F0FDFA 0%, #FAF5FF 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Chip
            size="small"
            icon={<EmojiEventsRoundedIcon />}
            label={`Misión de Lección · +${lesson.xpReward} XP`}
            color={completed ? 'success' : 'secondary'}
            sx={{ fontWeight: 800 }}
          />
          <Typography variant="subtitle2" fontWeight={800}>
            {mission.title}
          </Typography>
          <Chip
            size="small"
            variant="outlined"
            color={allReady ? 'success' : 'warning'}
            label={`${doneCount}/${totalChecks} requisitos`}
            sx={{ fontWeight: 700, height: 22 }}
          />
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="text"
            startIcon={<ArrowBackRoundedIcon />}
            onClick={onBackToLesson}
          >
            Volver a Lección
          </Button>
          <Button
            size="small"
            variant="contained"
            color={completed ? 'success' : 'primary'}
            disabled={!allReady || completing || completed}
            startIcon={
              completing ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <CheckCircleRoundedIcon />
              )
            }
            onClick={onCompleteMission}
            sx={{
              fontWeight: 800,
              boxShadow: allReady && !completed ? '0 0 16px rgba(0, 245, 212, 0.45)' : 'none',
            }}
          >
            {completed
              ? 'Práctica Completada'
              : completing
                ? 'Verificando...'
                : 'Verificar y Completar Práctica'}
          </Button>
        </Box>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.45 }}>
        <strong>Conexión sugerida:</strong> {mission.wiringGuide}
      </Typography>

      {/* Lista de requisitos en vivo */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.85 }}>
        {groupChecks.map((chk) => (
          <Chip
            key={chk.label}
            size="small"
            icon={
              chk.satisfied ? (
                <CheckCircleRoundedIcon sx={{ color: '#10B981 !important' }} />
              ) : (
                <RadioButtonUncheckedRoundedIcon sx={{ fontSize: 16 }} />
              )
            }
            label={chk.label}
            variant={chk.satisfied ? 'filled' : 'outlined'}
            sx={{
              fontWeight: 700,
              fontSize: '0.73rem',
              bgcolor: chk.satisfied ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
              borderColor: chk.satisfied ? '#10B981' : 'divider',
            }}
          />
        ))}

        {mission.requireZeroErcErrors && (
          <Chip
            size="small"
            icon={
              ercSatisfied ? (
                <CheckCircleRoundedIcon sx={{ color: '#10B981 !important' }} />
              ) : (
                <ErrorOutlineRoundedIcon sx={{ color: '#EF4444 !important' }} />
              )
            }
            label={
              ercSatisfied
                ? '0 Errores Eléctricos/Lógicos (ERC)'
                : `${ercErrorCount} error(es) ERC por resolver`
            }
            variant={ercSatisfied ? 'filled' : 'outlined'}
            color={ercSatisfied ? 'success' : 'error'}
            sx={{
              fontWeight: 700,
              fontSize: '0.73rem',
              bgcolor: ercSatisfied ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.10)',
            }}
          />
        )}
      </Box>
    </Paper>
  );
};
