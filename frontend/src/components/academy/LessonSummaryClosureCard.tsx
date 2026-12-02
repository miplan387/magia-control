import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  Paper,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import type {
  ConceptLearningCard,
  Step1EvaluationSummary,
} from '../../lib/academy/evaluationEngine';

export interface LessonSummaryClosureCardProps {
  lessonTitle: string;
  cards: ConceptLearningCard[];
  summary: Step1EvaluationSummary;
  finalAccuracyPercent: number;
  completedAlready?: boolean;
  onCompleteLesson: () => void;
}

function useAnimatedCounter(target: number, durationMs = 750): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setValue(target);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return value;
}

export const LessonSummaryClosureCard: React.FC<LessonSummaryClosureCardProps> = ({
  lessonTitle,
  cards,
  summary,
  finalAccuracyPercent,
  completedAlready = false,
  onCompleteLesson,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const animScore = useAnimatedCounter(Math.round(summary.earnedScore), 800);
  const animAccuracy = useAnimatedCounter(Math.round(finalAccuracyPercent), 850);
  const animStreak = useAnimatedCounter(summary.bestStreak, 700);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2.5, md: 3.5 },
        borderRadius: 4,
        borderWidth: 2,
        borderColor: alpha('#00FF87', 0.55),
        background: isDark
          ? 'linear-gradient(135deg, rgba(4, 34, 38, 0.92) 0%, rgba(28, 12, 54, 0.9) 100%)'
          : 'linear-gradient(135deg, rgba(240, 253, 250, 0.98) 0%, #FFFFFF 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
      }}
    >
      {/* Encabezado */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.25 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <EmojiEventsRoundedIcon sx={{ fontSize: 36, color: '#FACC15' }} />
          <Box>
            <Typography variant="h5" fontWeight={900}>
              Paso 6 · Resumen y Logros del Tema
            </Typography>
            <Typography variant="body2" color="text.secondary" fontWeight={600}>
              {lessonTitle}
            </Typography>
          </Box>
        </Box>
        <Chip
          icon={<VerifiedRoundedIcon />}
          color="success"
          label={`${summary.badge.emoji} ${summary.badge.title}`}
          sx={{ fontWeight: 900, px: 1 }}
        />
      </Box>

      {/* Contadores animados */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={4}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              textAlign: 'center',
              borderColor: alpha('#00F5D4', 0.4),
              backgroundColor: isDark ? 'rgba(0, 245, 212, 0.08)' : 'rgba(13, 148, 136, 0.06)',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={800}>
              PUNTAJE FINAL
            </Typography>
            <Typography variant="h4" fontWeight={900} color="primary.main">
              {animScore} / {summary.maxScore}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={4}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              textAlign: 'center',
              borderColor: alpha('#00FF87', 0.45),
              backgroundColor: isDark ? 'rgba(0, 255, 135, 0.08)' : 'rgba(5, 150, 105, 0.06)',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={800}>
              PRECISIÓN
            </Typography>
            <Typography variant="h4" fontWeight={900} sx={{ color: isDark ? '#00FF87' : '#059669' }}>
              {animAccuracy}%
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={4}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              textAlign: 'center',
              borderColor: alpha('#FACC15', 0.45),
              backgroundColor: isDark ? 'rgba(250, 204, 21, 0.08)' : 'rgba(245, 158, 11, 0.08)',
            }}
          >
            <Typography variant="caption" color="text.secondary" fontWeight={800}>
              MEJOR RACHA
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
              <LocalFireDepartmentRoundedIcon sx={{ color: '#F59E0B', fontSize: 30 }} />
              <Typography variant="h4" fontWeight={900} sx={{ color: '#F59E0B' }}>
                {animStreak}
              </Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      <Divider />

      {/* Resumen estructurado de los puntos clave aprendidos */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        <Typography variant="subtitle1" fontWeight={900}>
          📚 Puntos Clave Dominados en esta Lección
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {cards.map((card, idx) => (
            <Box
              key={card.id}
              sx={{
                p: 1.5,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: alpha('#10B981', 0.35),
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.07)' : 'rgba(16, 185, 129, 0.05)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1.25,
              }}
            >
              <CheckCircleRoundedIcon sx={{ color: '#10B981', fontSize: 20, mt: 0.2, flexShrink: 0 }} />
              <Box>
                <Typography variant="subtitle2" fontWeight={800}>
                  Ficha {idx + 1}: {card.title}
                </Typography>
                {card.blocks[0] && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.45 }}>
                    {card.blocks[0].slice(0, 180)}
                    {card.blocks[0].length > 180 ? '…' : ''}
                  </Typography>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Botón único final */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1 }}>
        <Button
          variant="contained"
          color="success"
          size="large"
          startIcon={<CheckCircleRoundedIcon />}
          onClick={onCompleteLesson}
          sx={{ fontWeight: 900, px: 3.5, py: 1.35, borderRadius: 3, fontSize: '1rem' }}
        >
          {completedAlready ? 'Lección Completada ✓ (Ver Logros)' : 'Completar Lección ✓'}
        </Button>
      </Box>
    </Paper>
  );
};
