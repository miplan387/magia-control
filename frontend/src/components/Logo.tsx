import React from 'react';
import { Box, Typography } from '@mui/material';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'medium', showText = true }) => {
  const dimensions = {
    small: { icon: 28, font: '1.1rem' },
    medium: { icon: 38, font: '1.5rem' },
    large: { icon: 54, font: '2.2rem' },
  }[size];

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, userSelect: 'none' }}>
      <Box
        sx={{
          width: dimensions.icon,
          height: dimensions.icon,
          borderRadius: '10px',
          background: 'linear-gradient(135deg, #00D4FF 0%, #FF00E5 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 20px rgba(0, 212, 255, 0.4)',
          position: 'relative',
        }}
      >
        <svg
          width={dimensions.icon * 0.65}
          height={dimensions.icon * 0.65}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#0A1128"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Microcontroller Chip + Magic Sparkle */}
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6v6H9z" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3" />
          <path d="M12 6l.8 2.2L15 9l-2.2.8L12 12l-.8-2.2L9 9l2.2-.8z" stroke="#FF00E5" fill="#FF00E5" />
        </svg>
      </Box>

      {showText && (
        <Typography
          variant="h6"
          sx={{
            fontSize: dimensions.font,
            fontWeight: 800,
            letterSpacing: '-0.5px',
            background: 'linear-gradient(90deg, #FFFFFF 0%, #00D4FF 60%, #FF00E5 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          Control-<span style={{ color: '#FF00E5', WebkitTextFillColor: '#FF00E5' }}>MagIA</span>
        </Typography>
      )}
    </Box>
  );
};
