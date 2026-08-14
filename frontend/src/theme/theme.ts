import { createTheme } from '@mui/material/styles';
import type { ThemeOptions } from '@mui/material/styles';

export const getControlMagiaTheme = (mode: 'dark' | 'light') => {
  const isDark = mode === 'dark';

  const themeOptions: ThemeOptions = {
    palette: {
      mode,
      primary: {
        main: '#00D4FF', // Cyan Neón
        light: '#5CE1FF',
        dark: '#00A3CC',
        contrastText: '#0A1128',
      },
      secondary: {
        main: '#FF00E5', // Magenta IA MagIA
        light: '#FF66EE',
        dark: '#B300A1',
        contrastText: '#FFFFFF',
      },
      background: {
        default: isDark ? '#0A1128' : '#F8FAFC',
        paper: isDark ? '#121C3B' : '#FFFFFF',
      },
      text: {
        primary: isDark ? '#FFFFFF' : '#0F172A',
        secondary: isDark ? '#94A3B8' : '#475569',
      },
      divider: isDark ? 'rgba(0, 212, 255, 0.15)' : 'rgba(15, 23, 42, 0.12)',
    },
    typography: {
      fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
      h1: { fontWeight: 800 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 700 },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            padding: '8px 20px',
            boxShadow: 'none',
            '&:hover': {
              boxShadow: isDark
                ? '0 0 15px rgba(0, 212, 255, 0.4)'
                : '0 4px 12px rgba(0, 212, 255, 0.2)',
            },
          },
          containedPrimary: {
            background: 'linear-gradient(135deg, #00D4FF 0%, #0088FF 100%)',
            color: '#0A1128',
            fontWeight: 700,
          },
          containedSecondary: {
            background: 'linear-gradient(135deg, #FF00E5 0%, #9900FF 100%)',
            color: '#FFFFFF',
            fontWeight: 700,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: isDark ? '#121C3B' : '#FFFFFF',
            border: isDark ? '1px solid rgba(0, 212, 255, 0.12)' : '1px solid #E2E8F0',
            boxShadow: isDark
              ? '0 8px 32px 0 rgba(0, 0, 0, 0.37)'
              : '0 4px 20px 0 rgba(0, 0, 0, 0.05)',
            backdropFilter: 'blur(8px)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: isDark ? '#080E21' : '#FFFFFF',
            borderRight: isDark ? '1px solid rgba(0, 212, 255, 0.12)' : '1px solid #E2E8F0',
          },
        },
      },
    },
  };

  return createTheme(themeOptions);
};
