import React from 'react';
import {
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Typography,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import type { DiagnosticProfile } from '../../lib/api';

export type LevelFilterValue = 'ALL' | 'Principiante' | 'Intermedio' | 'Avanzado';

interface AcademyHeroOnboardingProps {
  isDark: boolean;
  profile: DiagnosticProfile | null;
  onOpenDiagnostic: () => void;
  onQuickStart?: () => void;
  quickStartLabel?: string;
  onOpenMaterials: () => void;
}

export const AcademyHeroOnboarding: React.FC<AcademyHeroOnboardingProps> = ({
  isDark,
  profile,
  onOpenDiagnostic,
  onQuickStart,
  quickStartLabel,
  onOpenMaterials,
}) => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 2.5 }}>
      {/* HERO ABOVE-THE-FOLD: VALOR + MÉTODO + GRÁFICO PROGRESIVO SVG */}
      <Paper
        sx={{
          p: { xs: 2.5, md: 3.25 },
          borderRadius: 4,
          border: '1px solid rgba(0, 245, 212, 0.35)',
          background: isDark
            ? 'linear-gradient(135deg, rgba(6, 28, 38, 0.94) 0%, rgba(28, 12, 48, 0.88) 100%)'
            : 'linear-gradient(135deg, #FFFFFF 0%, #ECFEFF 58%, #FDF4FF 100%)',
          boxShadow: isDark ? '0 12px 36px rgba(0, 0, 0, 0.35)' : '0 8px 24px rgba(13, 148, 136, 0.08)',
        }}
      >
        <Grid container spacing={3} alignItems="center">
          <Grid item xs={12} md={7}>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.25 }}>
              <Chip
                size="small"
                color="primary"
                label="7 Niveles · De Principiante a Experto"
                sx={{ fontWeight: 800 }}
              />
              <Chip
                size="small"
                variant="outlined"
                color="secondary"
                label="Aprendiendo → Probando → Haciendo"
                sx={{ fontWeight: 800 }}
              />
            </Box>

            <Typography variant="h4" fontWeight={900} sx={{ lineHeight: 1.15, mb: 1 }}>
              Domina Electrónica, Robótica e IoT paso a paso
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2, maxWidth: 600 }}>
              {profile
                ? `Tu perfil activo (${profile.ageGroup} años · nivel ${profile.skillLevel}) ya está listo. Avanza por retos cortos, laboratorios interactivos y proyectos reales.`
                : 'Aprende con micro-lecciones interactivas, simulador de circuitos en vivo y laboratorios creativos diseñados para escalar desde cero hasta ingeniería aplicada.'}
            </Typography>

            <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                color="secondary"
                size="large"
                startIcon={<AutoAwesomeRoundedIcon />}
                onClick={onOpenDiagnostic}
                sx={{ fontWeight: 900, borderRadius: 2.5 }}
              >
                {profile ? 'Rehacer Encuesta de Nivel' : 'Ubicar mi Nivel (30 seg)'}
              </Button>
              {onQuickStart && (
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  startIcon={<PlayArrowRoundedIcon />}
                  onClick={onQuickStart}
                  sx={{ fontWeight: 900, borderRadius: 2.5 }}
                >
                  {quickStartLabel || 'Empezar ahora'}
                </Button>
              )}
              <Button
                variant="outlined"
                color="primary"
                startIcon={<LocationOnRoundedIcon />}
                onClick={onOpenMaterials}
                sx={{ borderRadius: 2.5 }}
              >
                Materiales & 3D
              </Button>
            </Box>
          </Grid>

          {/* Gráfico Visual SVG de Escalera Progresiva */}
          <Grid item xs={12} md={5}>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 3,
                border: '1px solid rgba(0, 245, 212, 0.25)',
                backgroundColor: isDark ? 'rgba(3, 15, 22, 0.72)' : 'rgba(255, 255, 255, 0.75)',
              }}
            >
              <svg width="100%" viewBox="0 0 420 185" fill="none" role="img" aria-label="Ruta progresiva de 7 niveles">
                <defs>
                  <linearGradient id="ladderGrad" x1="25" y1="150" x2="390" y2="30" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#00F5D4" />
                    <stop offset="50%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#FF00E5" />
                  </linearGradient>
                </defs>
                <path
                  d="M45 142 C 130 142, 145 94, 210 94 C 275 94, 290 46, 375 46"
                  stroke="url(#ladderGrad)"
                  strokeWidth="4"
                  strokeDasharray="7 5"
                  strokeLinecap="round"
                />
                <rect x="18" y="118" width="116" height="52" rx="12" fill="rgba(0,245,212,0.14)" stroke="#00F5D4" strokeWidth="1.6" />
                <text x="30" y="139" fill="#00F5D4" fontSize="11" fontWeight="900">NV 1–2 · BASE</text>
                <text x="30" y="156" fill={isDark ? '#CBD5E1' : '#334155'} fontSize="9.5">Circuitos · LEDs · Lab</text>

                <rect x="152" y="68" width="116" height="52" rx="12" fill="rgba(56,189,248,0.14)" stroke="#38BDF8" strokeWidth="1.6" />
                <text x="164" y="89" fill="#38BDF8" fontSize="11" fontWeight="900">NV 3–4 · MAKER</text>
                <text x="164" y="106" fill={isDark ? '#CBD5E1' : '#334155'} fontSize="9.5">ESP32 · Sensores · IoT</text>

                <rect x="286" y="18" width="116" height="52" rx="12" fill="rgba(255,0,229,0.14)" stroke="#FF00E5" strokeWidth="1.6" />
                <text x="298" y="39" fill="#FF00E5" fontSize="11" fontWeight="900">NV 5–7 · EXPERTO</text>
                <text x="298" y="56" fill={isDark ? '#CBD5E1' : '#334155'} fontSize="9.5">PID · PCB 3D · Bio-IA</text>
              </svg>
            </Box>
          </Grid>
        </Grid>
      </Paper>
    </Box>
  );
};
