import React from 'react';
import {
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import type { LeaderboardEntry, StudentBadge, StudentProfileItem } from '../lib/api';

interface StudentAchievementsPanelProps {
  isAuthenticated: boolean;
  studentProfile: StudentProfileItem | null;
  averageScore: number;
  approvedCount: number;
  totalLessons: number;
  xp: number;
  streakDays: number;
  rankTitle: string;
  badges: StudentBadge[];
  leaderboard: LeaderboardEntry[];
  leaderboardScope: 'global' | 'classroom';
  onScopeChange: (scope: 'global' | 'classroom') => void;
  onEditProfile: () => void;
  currentUserId?: string;
}

const ALL_BADGES = [
  {
    id: 'FIRST_SPARK',
    title: 'Primera Chispa',
    hint: 'Aprueba la Lección 1 con ≥ 70%',
    color: '#00F5D4',
    icon: <BoltRoundedIcon />,
  },
  {
    id: 'PERFECT_SCORE',
    title: 'Precisión 100%',
    hint: 'Obtén 100% en cualquier evaluación',
    color: '#F59E0B',
    icon: <StarRoundedIcon />,
  },
  {
    id: 'STREAK_3',
    title: 'Racha Imparable',
    hint: 'Aprueba 3+ lecciones o racha de 3 días',
    color: '#FB7185',
    icon: <LocalFireDepartmentRoundedIcon />,
  },
  {
    id: 'CIRCUIT_MASTER',
    title: 'Maestro de Circuitos',
    hint: 'Completa 6 lecciones fundamentales',
    color: '#FF00E5',
    icon: <MemoryRoundedIcon />,
  },
  {
    id: 'GRADUATE_ENGINEER',
    title: 'Ingeniero Graduado MagIA',
    hint: 'Aprueba las 12 lecciones completas',
    color: '#00FF87',
    icon: <EmojiEventsRoundedIcon />,
  },
];

const MEDALS = ['🥇', '🥈', '🥉'];

export const StudentAchievementsPanel: React.FC<StudentAchievementsPanelProps> = ({
  isAuthenticated,
  studentProfile,
  averageScore,
  approvedCount,
  totalLessons,
  xp,
  streakDays,
  rankTitle,
  badges,
  leaderboard,
  leaderboardScope,
  onScopeChange,
  onEditProfile,
  currentUserId,
}) => {
  const unlockedMap = new Map(badges.map((b) => [b.id, b]));
  const pct = Math.min(100, Math.round((approvedCount / Math.max(1, totalLessons)) * 100));

  return (
    <Grid container spacing={2.5}>
      {/* Tarjeta de Rendimiento + Vitrina de Insignias */}
      <Grid item xs={12} lg={6}>
        <Paper
          sx={{
            p: 3,
            borderRadius: 3.5,
            border: '1px solid rgba(0, 245, 212, 0.28)',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 2.25,
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography variant="h6" fontWeight={900}>
                Mi Rendimiento y Premios Virtuales
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {studentProfile
                  ? `${studentProfile.fullName} · ${studentProfile.schoolYear}${studentProfile.section ? ` "${studentProfile.section}"` : ''} · ${studentProfile.institution}`
                  : 'Completa tu Ficha Estudiantil para guardar insignias y aparecer con tu grado en el Cuadro de Honor.'}
              </Typography>
            </Box>
            {isAuthenticated && (
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<BadgeRoundedIcon />}
                onClick={onEditProfile}
              >
                {studentProfile ? 'Mi Ficha' : 'Completar Ficha'}
              </Button>
            )}
          </Box>

          {/* 4 KPIs Académicos */}
          <Grid container spacing={1.5}>
            {[
              { label: 'Rango Actual', value: rankTitle, color: '#00F5D4' },
              { label: 'Promedio', value: `${averageScore}%`, color: averageScore >= 70 ? '#00FF87' : '#F59E0B' },
              { label: 'Lecciones', value: `${approvedCount}/${totalLessons}`, color: '#FF00E5' },
              { label: 'XP / Racha', value: `${xp} · ${streakDays}d`, color: '#38BDF8' },
            ].map((kpi) => (
              <Grid item xs={6} sm={3} key={kpi.label}>
                <Paper
                  variant="outlined"
                  sx={{ p: 1.4, borderRadius: 2.5, textAlign: 'center', borderColor: `${kpi.color}44` }}
                >
                  <Typography variant="caption" color="text.secondary" display="block">
                    {kpi.label}
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={900} sx={{ color: kpi.color }}>
                    {kpi.value}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" fontWeight={700}>
                Camino de Rango: Aprendiz → Técnico → Especialista → Maestro MagIA
              </Typography>
              <Typography variant="caption" fontWeight={800} color="primary">
                {pct}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={pct}
              sx={{
                height: 8,
                borderRadius: 4,
                backgroundColor: 'rgba(0, 245, 212, 0.14)',
                '& .MuiLinearProgress-bar': {
                  background: 'linear-gradient(90deg, #00F5D4 0%, #FF00E5 100%)',
                },
              }}
            />
          </Box>

          {/* Vitrina de Insignias */}
          <Box>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
              Vitrina de Insignias ({badges.length}/{ALL_BADGES.length})
            </Typography>
            <Grid container spacing={1.25}>
              {ALL_BADGES.map((b) => {
                const earned = unlockedMap.get(b.id);
                return (
                  <Grid item xs={6} sm={4} key={b.id}>
                    <Tooltip
                      title={
                        earned
                          ? `Desbloqueada el ${new Date(earned.awardedAt).toLocaleDateString('es-ES')}`
                          : `Bloqueada: ${b.hint}`
                      }
                    >
                      <Paper
                        variant="outlined"
                        sx={{
                          p: 1.25,
                          borderRadius: 2.5,
                          textAlign: 'center',
                          opacity: earned ? 1 : 0.48,
                          borderColor: earned ? b.color : 'divider',
                          boxShadow: earned ? `0 0 14px ${b.color}33` : 'none',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 0.5,
                        }}
                      >
                        <Box sx={{ color: earned ? b.color : 'text.secondary' }}>
                          {earned ? b.icon : <LockRoundedIcon fontSize="small" />}
                        </Box>
                        <Typography variant="caption" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                          {b.title}
                        </Typography>
                      </Paper>
                    </Tooltip>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        </Paper>
      </Grid>

      {/* Tabla de Ranking / Cuadro de Honor */}
      <Grid item xs={12} lg={6}>
        <Paper
          sx={{
            p: 3,
            borderRadius: 3.5,
            border: '1px solid rgba(255, 0, 229, 0.28)',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <EmojiEventsRoundedIcon sx={{ color: '#F59E0B', fontSize: 28 }} />
              <Box>
                <Typography variant="h6" fontWeight={900}>
                  Cuadro de Honor · Ranking
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Los mejores puntajes por XP y promedio académico
                </Typography>
              </Box>
            </Box>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={leaderboardScope}
              onChange={(_, val) => val && onScopeChange(val)}
              color="primary"
            >
              <ToggleButton value="global" sx={{ px: 1.5, fontWeight: 700 }}>
                Global
              </ToggleButton>
              <ToggleButton
                value="classroom"
                disabled={!studentProfile?.classroomId}
                sx={{ px: 1.5, fontWeight: 700 }}
              >
                Mi Aula
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <TableContainer sx={{ maxHeight: 300 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>Estudiante</TableCell>
                  <TableCell align="center">Prom.</TableCell>
                  <TableCell align="center">XP</TableCell>
                  <TableCell align="right">Rango</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {leaderboard.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      <Typography variant="caption" color="text.secondary">
                        Aún no hay puntajes registrados. ¡Aprueba la Lección 1 y sé el primero en el podio!
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  leaderboard.slice(0, 10).map((row) => {
                    const isMe = currentUserId && row.userId === currentUserId;
                    return (
                      <TableRow
                        key={row.userId}
                        hover
                        sx={{
                          backgroundColor: isMe ? 'rgba(0, 245, 212, 0.12)' : 'transparent',
                        }}
                      >
                        <TableCell sx={{ fontWeight: 900 }}>
                          {MEDALS[row.position - 1] || `#${row.position}`}
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" fontWeight={800} display="block">
                            {row.displayName} {isMe ? '(Tú)' : ''}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                            {row.schoolYear} · {row.badges.length}🏅
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            size="small"
                            label={`${row.averageScore}%`}
                            color={row.averageScore >= 85 ? 'success' : 'primary'}
                            variant="outlined"
                            sx={{ height: 22, fontWeight: 800 }}
                          />
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 900, color: 'primary.main' }}>
                          {row.xp}
                        </TableCell>
                        <TableCell align="right">
                          <Chip size="small" label={row.rankTitle} color="secondary" variant="outlined" sx={{ height: 22 }} />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Grid>
    </Grid>
  );
};
