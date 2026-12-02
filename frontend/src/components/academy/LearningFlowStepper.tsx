import React from 'react';
import { Box, Chip, Paper, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import TipsAndUpdatesRoundedIcon from '@mui/icons-material/TipsAndUpdatesRounded';
import type { LearningFlowGuideState } from '../../lib/academy/evaluationEngine';

export interface LearningFlowStepperProps {
  guide: LearningFlowGuideState;
}

export const LearningFlowStepper: React.FC<LearningFlowStepperProps> = ({ guide }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, md: 2 },
        borderRadius: 3,
        borderColor: isDark ? 'rgba(0, 245, 212, 0.35)' : 'rgba(13, 148, 136, 0.28)',
        background: isDark
          ? 'linear-gradient(135deg, rgba(4, 34, 38, 0.88) 0%, rgba(12, 22, 42, 0.9) 100%)'
          : 'linear-gradient(135deg, rgba(240, 253, 250, 0.96) 0%, rgba(255, 255, 255, 0.98) 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
      }}
    >
      {/* Fila de los 6 hitos conectados por flechas */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.75,
        }}
      >
        {guide.milestones.map((m, idx) => {
          const isCurrent = m.status === 'current';
          const isCompleted = m.status === 'completed';

          return (
            <React.Fragment key={m.id}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  px: 1.25,
                  py: 0.65,
                  borderRadius: 2.25,
                  border: '1.5px solid',
                  borderColor: isCurrent
                    ? '#00F5D4'
                    : isCompleted
                      ? alpha('#10B981', 0.65)
                      : isDark
                        ? 'rgba(148, 163, 184, 0.26)'
                        : 'rgba(15, 23, 42, 0.14)',
                  backgroundColor: isCurrent
                    ? isDark
                      ? 'rgba(0, 245, 212, 0.14)'
                      : 'rgba(13, 148, 136, 0.12)'
                    : isCompleted
                      ? isDark
                        ? 'rgba(16, 185, 129, 0.12)'
                        : 'rgba(16, 185, 129, 0.08)'
                      : 'transparent',
                  boxShadow: isCurrent ? '0 0 14px rgba(0, 245, 212, 0.28)' : 'none',
                  opacity: m.status === 'locked' ? 0.68 : 1,
                }}
              >
                {isCompleted ? (
                  <CheckCircleRoundedIcon sx={{ fontSize: 16, color: '#10B981' }} />
                ) : isCurrent ? (
                  <Box
                    sx={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      backgroundColor: '#00F5D4',
                      boxShadow: '0 0 8px #00F5D4',
                    }}
                  />
                ) : (
                  <LockRoundedIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
                )}

                <Typography
                  variant="caption"
                  fontWeight={isCurrent ? 900 : isCompleted ? 800 : 600}
                  sx={{
                    color: isCurrent
                      ? isDark
                        ? '#F0FDFB'
                        : '#042F2E'
                      : isCompleted
                        ? isDark
                          ? '#6EE7B7'
                          : '#065F46'
                        : 'text.secondary',
                    fontSize: '0.74rem',
                  }}
                >
                  {m.label}
                </Typography>

                {isCurrent && (
                  <Chip
                    size="small"
                    label="Estás aquí"
                    sx={{
                      height: 18,
                      fontSize: '0.63rem',
                      fontWeight: 900,
                      backgroundColor: '#00F5D4',
                      color: '#02181B',
                      '& .MuiChip-label': { px: 0.75 },
                    }}
                  />
                )}
              </Box>

              {idx < guide.milestones.length - 1 && (
                <ArrowForwardRoundedIcon
                  sx={{
                    fontSize: 16,
                    color: isCompleted ? '#10B981' : 'text.disabled',
                    opacity: 0.75,
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </Box>

      {/* Mensaje dinámico de 1 línea: Siguiente acción */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1.25,
          py: 0.75,
          borderRadius: 2,
          backgroundColor: isDark
            ? 'rgba(0, 245, 212, 0.08)'
            : 'rgba(13, 148, 136, 0.08)',
          borderLeft: '3px solid #00F5D4',
        }}
      >
        <TipsAndUpdatesRoundedIcon sx={{ fontSize: 17, color: isDark ? '#00F5D4' : '#0D9488', flexShrink: 0 }} />
        <Typography variant="caption" sx={{ fontSize: '0.78rem', lineHeight: 1.35, color: 'text.primary' }}>
          <strong style={{ color: isDark ? '#00F5D4' : '#0F766E' }}>Siguiente acción:</strong>{' '}
          {guide.nextActionText}
        </Typography>
      </Box>
    </Paper>
  );
};
