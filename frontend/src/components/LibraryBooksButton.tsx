import React from 'react';
import { Button, Tooltip } from '@mui/material';
import type { SxProps, Theme } from '@mui/material';

interface LibraryBooksIconProps {
  width?: number;
  height?: number;
}

/**
 * Icono SVG vectorial ultra-ligero (< 1 kB):
 * Fila de 7 lomos de libros coloridos (6 verticales + 1 inclinado apoyado) sobre estante neón.
 */
export const LibraryBooksIcon: React.FC<LibraryBooksIconProps> = ({
  width = 34,
  height = 20,
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 42 22"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* 6 lomos verticales de distintos colores y alturas */}
    <rect x="1.5" y="4" width="3.8" height="14.5" rx="0.9" fill="#00F5D4" />
    <rect x="6" y="2" width="4.2" height="16.5" rx="0.9" fill="#FF00E5" />
    <rect x="10.9" y="5" width="3.8" height="13.5" rx="0.9" fill="#F59E0B" />
    <rect x="15.4" y="2.8" width="4.2" height="15.7" rx="0.9" fill="#38BDF8" />
    <rect x="20.3" y="4.2" width="3.8" height="14.3" rx="0.9" fill="#00FF87" />
    <rect x="24.8" y="1.8" width="4.2" height="16.7" rx="0.9" fill="#A855F7" />
    {/* 7.º libro inclinado apoyado contra la fila */}
    <rect
      x="31.5"
      y="3.5"
      width="4"
      height="15"
      rx="0.9"
      fill="#FB7185"
      transform="rotate(-14 33.5 18.5)"
    />
    {/* Estante base sutil */}
    <rect x="0.5" y="19.2" width="41" height="2" rx="1" fill="currentColor" opacity="0.55" />
  </svg>
);

interface LibraryBooksButtonProps {
  onClick: () => void;
  active?: boolean;
  label?: string;
  size?: 'small' | 'medium';
  sx?: SxProps<Theme>;
}

export const LibraryBooksButton: React.FC<LibraryBooksButtonProps> = ({
  onClick,
  active = false,
  label = 'Biblioteca',
  size = 'small',
  sx,
}) => (
  <Tooltip title="Abrir Biblioteca Virtual (14 categorías, Tutoriales y Datasheets)">
    <Button
      size={size}
      variant="outlined"
      onClick={onClick}
      startIcon={<LibraryBooksIcon width={32} height={18} />}
      sx={{
        fontWeight: 800,
        borderColor: active ? '#00F5D4' : 'rgba(0, 245, 212, 0.42)',
        backgroundColor: active ? 'rgba(0, 245, 212, 0.14)' : 'rgba(5, 42, 41, 0.45)',
        color: 'text.primary',
        px: 1.5,
        whiteSpace: 'nowrap',
        transition: 'all 0.2s ease',
        '&:hover': {
          borderColor: '#00F5D4',
          backgroundColor: 'rgba(0, 245, 212, 0.16)',
          boxShadow: '0 0 16px rgba(0, 245, 212, 0.42)',
          transform: 'translateY(-1px)',
        },
        ...sx,
      }}
    >
      {label}
    </Button>
  </Tooltip>
);
