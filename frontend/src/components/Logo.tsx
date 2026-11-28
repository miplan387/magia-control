import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'medium', showText = true }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const dimensions = {
    small: { icon: 30, font: '1.12rem' },
    medium: { icon: 38, font: '1.42rem' },
    large: { icon: 54, font: '2.15rem' },
  }[size];

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.4, userSelect: 'none' }}>
      <Box
        sx={{
          width: dimensions.icon,
          height: dimensions.icon,
          borderRadius: '10px',
          background: 'linear-gradient(135deg, #00F5D4 0%, #FF00E5 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: isDark
            ? '0 0 20px rgba(0, 245, 212, 0.48), 0 0 10px rgba(255, 0, 229, 0.25)'
            : '0 4px 14px rgba(13, 148, 136, 0.35)',
          flexShrink: 0,
        }}
      >
        <svg
          width={dimensions.icon * 0.65}
          height={dimensions.icon * 0.65}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#02181B"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6v6H9z" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3" />
          <path
            d="M12 6l.8 2.2L15 9l-2.2.8L12 12l-.8-2.2L9 9l2.2-.8z"
            stroke="#FF00E5"
            fill="#FF00E5"
          />
        </svg>
      </Box>

      {showText && (
        <Typography
          variant="h6"
          sx={{
            fontSize: dimensions.font,
            fontWeight: 900,
            letterSpacing: '-0.4px',
            display: 'inline-flex',
            alignItems: 'center',
            lineHeight: 1.1,
          }}
        >
          <Box
            component="span"
            sx={{
              background: isDark
                ? 'linear-gradient(90deg, #00F5D4 0%, #FF00E5 100%)'
                : 'linear-gradient(90deg, #0D9488 0%, #C026D3 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            MagIA
          </Box>
          <Box
            component="span"
            sx={{
              color: isDark ? '#F0FDFB' : '#042F2E',
              WebkitTextFillColor: isDark ? '#F0FDFB' : '#042F2E',
            }}
          >
            -Control
          </Box>
        </Typography>
      )}
    </Box>
  );
};
