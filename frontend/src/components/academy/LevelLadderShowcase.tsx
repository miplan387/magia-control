import React from 'react';
import {
  Box,
  Chip,
  Paper,
  Typography,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import type { DiagnosticProfile, ProgressiveAccessResult } from '../../lib/api';
import type { LevelFilterValue } from './AcademyHeroOnboarding';
import {
  SEVEN_ACADEMY_LEVELS,
  resolveSevenLevelStatus,
} from '../../lib/academyLevels';
import type { AcademyLadderLevelDef } from '../../lib/academyLevels';

export { SEVEN_ACADEMY_LEVELS, resolveSevenLevelStatus };
export type { AcademyLadderLevelDef };

function renderLevelIllustration(num: AcademyLadderLevelDef['number'], color: string): React.ReactNode {
  switch (num) {
    case 1: // Circuito + Rayo
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <path d="M24 10L14 24H22L20 34L30 20H22L24 10Z" fill={color} />
        </svg>
      );
    case 2: // LED luminoso
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <path d="M16 25V19C16 15.69 18.69 13 22 13C25.31 13 28 15.69 28 19V25H16Z" stroke={color} strokeWidth="2" />
          <path d="M14 25H30M19 25V32M25 25V31" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="M22 8V10M11 14L13 15.5M33 14L31 15.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 3: // Microcontrolador ESP32
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <rect x="14" y="14" width="16" height="16" rx="3" stroke={color} strokeWidth="2" />
          <rect x="18" y="18" width="8" height="8" rx="1" fill={color} />
          <path d="M18 10V14M22 10V14M26 10V14M18 30V34M22 30V34M26 30V34M10 18H14M10 22H14M10 26H14M30 18H34M30 22H34M30 26H34" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 4: // Sensores & IoT Wi-Fi
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <path d="M12 19C17.5 13.5 26.5 13.5 32 19" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 23.5C19.3 20.2 24.7 20.2 28 23.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="22" cy="29" r="3" fill={color} />
        </svg>
      );
    case 5: // Robótica / Brazo & PID
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <path d="M13 32H31M17 32L21 22L28 15" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="21" cy="22" r="2.8" fill={color} />
          <path d="M28 15L32 12M28 15L32 18" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 6: // PCB & 3D
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <rect x="11" y="12" width="22" height="20" rx="3" stroke={color} strokeWidth="1.9" />
          <path d="M16 18H22L26 22H29" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="18" r="2" fill={color} />
          <circle cx="29" cy="22" r="2" fill={color} />
          <circle cx="17" cy="26" r="2" fill={color} />
          <path d="M19 26H28" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 7: // Experto / Bio-Tech & IA
      return (
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="38" height="38" rx="11" fill={`${color}18`} stroke={color} strokeWidth="1.6" />
          <path d="M9 24H15L18.5 14L23.5 31L27 21L29.5 24H35" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export interface LevelLadderShowcaseProps {
  isDark: boolean;
  levelAccess: ProgressiveAccessResult | null;
  profile: DiagnosticProfile | null;
  selectedLevel: LevelFilterValue;
  activeLadderId: string | null;
  onSelectLadderLevel: (level: AcademyLadderLevelDef) => void;
  onResetFilter: () => void;
}

export const LevelLadderShowcase: React.FC<LevelLadderShowcaseProps> = ({
  isDark,
  levelAccess,
  profile,
  selectedLevel,
  activeLadderId,
  onSelectLadderLevel,
  onResetFilter,
}) => {
  return (
    <Box sx={{ mb: 3 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1,
          mb: 1.5,
        }}
      >
        <Box>
          <Typography variant="subtitle1" fontWeight={900}>
            Ruta Escalonada de 7 Niveles (Principiante → Experto)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Selecciona cualquier nivel para enfocar sus cursos y requisitos de progresión.
          </Typography>
        </Box>
        <Chip
          size="small"
          clickable
          label="Ver los 7 niveles"
          color={selectedLevel === 'ALL' ? 'primary' : 'default'}
          variant={selectedLevel === 'ALL' ? 'filled' : 'outlined'}
          onClick={onResetFilter}
          sx={{ fontWeight: 800 }}
        />
      </Box>

      {/* Grilla simétrica y uniforme para los 7 niveles */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
            lg: 'repeat(7, minmax(0, 1fr))',
          },
          gap: 1.4,
          alignItems: 'stretch',
        }}
      >
        {SEVEN_ACADEMY_LEVELS.map((lvl) => {
          const status = resolveSevenLevelStatus(lvl, levelAccess, profile);
          const isSelected = activeLadderId === lvl.id;
          const isLocked = status === 'locked';

          return (
            <Paper
              key={lvl.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectLadderLevel(lvl)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectLadderLevel(lvl);
                }
              }}
              variant="outlined"
              sx={{
                p: 1.6,
                borderRadius: 3,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1.1,
                opacity: isLocked ? 0.78 : 1,
                borderWidth: isSelected ? 2 : 1,
                borderColor: isSelected
                  ? lvl.color
                  : status === 'recommended'
                    ? `${lvl.color}99`
                    : `${lvl.color}44`,
                background: isSelected
                  ? `linear-gradient(160deg, ${lvl.accentBg} 0%, ${isDark ? 'rgba(6, 20, 30, 0.92)' : 'rgba(255,255,255,0.95)'} 100%)`
                  : isDark
                    ? 'rgba(8, 22, 32, 0.84)'
                    : 'rgba(255, 255, 255, 0.92)',
                boxShadow: isSelected ? `0 0 20px ${lvl.color}44` : 'none',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  borderColor: lvl.color,
                  boxShadow: `0 8px 20px ${lvl.color}33`,
                },
              }}
            >
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.9 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                  <Chip
                    size="small"
                    label={`Nivel ${lvl.number}`}
                    sx={{
                      height: 20,
                      fontSize: '0.67rem',
                      fontWeight: 900,
                      backgroundColor: `${lvl.color}22`,
                      color: lvl.color,
                      border: `1px solid ${lvl.color}66`,
                    }}
                  />
                  {status === 'recommended' ? (
                    <AutoAwesomeRoundedIcon sx={{ fontSize: 16, color: '#FACC15' }} />
                  ) : isLocked ? (
                    <LockRoundedIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                  ) : (
                    <CheckCircleRoundedIcon sx={{ fontSize: 15, color: '#00FF87' }} />
                  )}
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {renderLevelIllustration(lvl.number, lvl.color)}
                  <Typography
                    variant="subtitle2"
                    fontWeight={900}
                    sx={{ lineHeight: 1.15, fontSize: '0.84rem', color: isDark ? '#F8FAFC' : '#0F172A' }}
                  >
                    {lvl.name}
                  </Typography>
                </Box>

                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ lineHeight: 1.4, fontSize: '0.72rem' }}
                >
                  {lvl.shortGoal}
                </Typography>
              </Box>

              <Box sx={{ pt: 0.5, borderTop: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" fontWeight={800} sx={{ color: isLocked ? 'text.secondary' : lvl.color, fontSize: '0.68rem' }}>
                  {status === 'recommended'
                    ? '★ Recomendado'
                    : isLocked
                      ? `Bloqueado (${lvl.mappedTier})`
                      : 'Disponible'}
                </Typography>
              </Box>
            </Paper>
          );
        })}
      </Box>
    </Box>
  );
};
