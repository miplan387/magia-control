import { createTheme } from '@mui/material/styles';
import type { ThemeOptions } from '@mui/material/styles';

export const getControlMagiaTheme = (mode: 'dark' | 'light') => {
  const isDark = mode === 'dark';

  const themeOptions: ThemeOptions = {
    palette: {
      mode,
      primary: {
        main: isDark ? '#00F5D4' : '#0D9488',
        light: isDark ? '#5EEAD4' : '#14B8A6',
        dark: isDark ? '#00BBF9' : '#0F766E',
        contrastText: isDark ? '#02181B' : '#FFFFFF',
      },
      secondary: {
        main: isDark ? '#FF00E5' : '#C026D3',
        light: isDark ? '#FF66EE' : '#E879F9',
        dark: isDark ? '#9D00FF' : '#86198F',
        contrastText: '#FFFFFF',
      },
      success: {
        main: isDark ? '#00FF87' : '#059669',
        light: isDark ? '#5CFFAE' : '#34D399',
        dark: isDark ? '#00E5A0' : '#047857',
        contrastText: isDark ? '#02181B' : '#FFFFFF',
      },
      background: {
        default: isDark ? '#042F2E' : '#F0FDFA',
        paper: isDark ? 'rgba(5, 42, 41, 0.72)' : 'rgba(255, 255, 255, 0.92)',
      },
      text: {
        primary: isDark ? '#F0FDFB' : '#042F2E',
        secondary: isDark ? '#99D5CE' : '#335C5A',
      },
      divider: isDark ? 'rgba(0, 245, 212, 0.22)' : 'rgba(13, 148, 136, 0.2)',
    },
    typography: {
      fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
      h1: { fontWeight: 800 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 700 },
      h4: { fontWeight: 700 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 700 },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: {
            minHeight: '100%',
          },
          body: {
            minHeight: '100vh',
            backgroundColor: isDark ? '#021215' : '#F0FDFA',
            background: isDark
              ? 'linear-gradient(180deg, #042F2E 0%, #063F3B 42%, #032224 78%, #021215 100%) fixed'
              : 'linear-gradient(180deg, #F0FDFA 0%, #E6FAF6 55%, #CCFBF1 100%) fixed',
            color: isDark ? '#F0FDFB' : '#042F2E',
            transition: 'background 0.3s ease, color 0.25s ease',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            padding: '8px 18px',
            fontWeight: 700,
            transition: 'all 0.25s ease',
            '&.MuiButton-root.Mui-disabled': {
              background: '#fecaca',
              backgroundColor: '#fecaca',
              color: '#7f1d1d',
              border: '1px solid #f87171',
              boxShadow: 'none',
              opacity: 1,
              cursor: 'not-allowed',
              pointerEvents: 'auto',
              '&:hover': {
                background: '#fecaca',
                backgroundColor: '#fecaca',
                transform: 'none',
                boxShadow: 'none',
              },
              '& .MuiSvgIcon-root': {
                color: '#7f1d1d',
              },
            },
          },
          // Botón Primario / Desarrollo de Proyectos (Neón Turquesa-Cian)
          containedPrimary: {
            background: isDark
              ? 'linear-gradient(135deg, #00F5D4 0%, #00BBF9 100%)'
              : 'linear-gradient(135deg, #0D9488 0%, #0284C7 100%)',
            color: isDark ? '#02181B' : '#FFFFFF',
            fontWeight: 700,
            boxShadow: isDark
              ? '0 0 16px rgba(0, 245, 212, 0.45)'
              : '0 6px 16px rgba(13, 148, 136, 0.28)',
            '&:hover': {
              background: isDark
                ? 'linear-gradient(135deg, #1AFFDF 0%, #1AC4FF 100%)'
                : 'linear-gradient(135deg, #0F766E 0%, #0369A1 100%)',
              boxShadow: isDark
                ? '0 0 26px rgba(0, 245, 212, 0.8)'
                : '0 10px 22px rgba(13, 148, 136, 0.42)',
              transform: 'translateY(-2px)',
            },
          },
          // Botón Academia / Cursos Didácticos (Neón Magenta-Púrpura)
          containedSecondary: {
            background: isDark
              ? 'linear-gradient(135deg, #FF00E5 0%, #9D00FF 100%)'
              : 'linear-gradient(135deg, #C026D3 0%, #7C3AED 100%)',
            color: '#FFFFFF',
            fontWeight: 700,
            boxShadow: isDark
              ? '0 0 16px rgba(255, 0, 229, 0.45)'
              : '0 6px 16px rgba(192, 38, 211, 0.28)',
            '&:hover': {
              background: isDark
                ? 'linear-gradient(135deg, #FF2AEB 0%, #AE26FF 100%)'
                : 'linear-gradient(135deg, #A21CAF 0%, #6D28D9 100%)',
              boxShadow: isDark
                ? '0 0 26px rgba(255, 0, 229, 0.8)'
                : '0 10px 22px rgba(192, 38, 211, 0.42)',
              transform: 'translateY(-2px)',
            },
          },
          // Botón Acción / Simular / Hardware / Guardar (Neón Verde Lima)
          containedSuccess: {
            background: isDark
              ? 'linear-gradient(135deg, #00FF87 0%, #00E5A0 100%)'
              : 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
            color: isDark ? '#02181B' : '#FFFFFF',
            fontWeight: 700,
            boxShadow: isDark
              ? '0 0 15px rgba(0, 255, 135, 0.4)'
              : '0 6px 16px rgba(5, 150, 105, 0.28)',
            '&:hover': {
              background: isDark
                ? 'linear-gradient(135deg, #26FF9A 0%, #1AF0AF 100%)'
                : 'linear-gradient(135deg, #047857 0%, #059669 100%)',
              boxShadow: isDark
                ? '0 0 24px rgba(0, 255, 135, 0.78)'
                : '0 10px 22px rgba(5, 150, 105, 0.42)',
              transform: 'translateY(-2px)',
            },
          },
          // Botones Secundarios / Outlined (Neón Glass)
          outlined: {
            backgroundColor: isDark ? 'rgba(0, 245, 212, 0.08)' : 'rgba(13, 148, 136, 0.06)',
            border: isDark ? '1.5px solid #00F5D4' : '1.5px solid #0D9488',
            color: isDark ? '#E6FFFA' : '#0F766E',
            '&:hover': {
              backgroundColor: isDark ? 'rgba(0, 245, 212, 0.16)' : 'rgba(13, 148, 136, 0.14)',
              borderColor: isDark ? '#00F5D4' : '#0F766E',
              boxShadow: isDark
                ? '0 0 18px rgba(0, 245, 212, 0.45)'
                : '0 6px 14px rgba(13, 148, 136, 0.2)',
              transform: 'translateY(-2px)',
            },
          },
          outlinedSecondary: {
            backgroundColor: isDark ? 'rgba(255, 0, 229, 0.08)' : 'rgba(192, 38, 211, 0.06)',
            border: isDark ? '1.5px solid #FF00E5' : '1.5px solid #C026D3',
            color: isDark ? '#FDF4FF' : '#A21CAF',
            '&:hover': {
              backgroundColor: isDark ? 'rgba(255, 0, 229, 0.16)' : 'rgba(192, 38, 211, 0.14)',
              borderColor: isDark ? '#FF00E5' : '#A21CAF',
              boxShadow: isDark
                ? '0 0 18px rgba(255, 0, 229, 0.48)'
                : '0 6px 14px rgba(192, 38, 211, 0.2)',
              transform: 'translateY(-2px)',
            },
          },
          outlinedSuccess: {
            backgroundColor: isDark ? 'rgba(0, 255, 135, 0.08)' : 'rgba(5, 150, 105, 0.06)',
            border: isDark ? '1.5px solid #00FF87' : '1.5px solid #059669',
            color: isDark ? '#ECFDF5' : '#047857',
            '&:hover': {
              backgroundColor: isDark ? 'rgba(0, 255, 135, 0.16)' : 'rgba(5, 150, 105, 0.14)',
              borderColor: isDark ? '#00FF87' : '#047857',
              boxShadow: isDark
                ? '0 0 18px rgba(0, 255, 135, 0.48)'
                : '0 6px 14px rgba(5, 150, 105, 0.2)',
              transform: 'translateY(-2px)',
            },
          },
          outlinedError: {
            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(220, 38, 38, 0.05)',
            border: '1.5px solid #EF4444',
            color: isDark ? '#FCA5A5' : '#B91C1C',
            '&:hover': {
              backgroundColor: 'rgba(239, 68, 68, 0.16)',
              borderColor: '#EF4444',
              boxShadow: '0 0 16px rgba(239, 68, 68, 0.42)',
              transform: 'translateY(-2px)',
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: isDark ? 'rgba(5, 42, 41, 0.72)' : 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: isDark
              ? '1px solid rgba(0, 245, 212, 0.22)'
              : '1px solid rgba(13, 148, 136, 0.2)',
            boxShadow: isDark
              ? '0 10px 36px 0 rgba(0, 0, 0, 0.38)'
              : '0 6px 24px 0 rgba(4, 47, 46, 0.08)',
            transition: 'transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: isDark ? 'rgba(5, 42, 41, 0.72)' : 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          },
          outlined: {
            borderColor: isDark ? 'rgba(0, 245, 212, 0.22)' : 'rgba(13, 148, 136, 0.2)',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            backgroundColor: isDark ? 'rgba(4, 34, 34, 0.92)' : '#FFFFFF',
            backdropFilter: 'blur(16px)',
            border: isDark
              ? '1px solid rgba(0, 245, 212, 0.28)'
              : '1px solid rgba(13, 148, 136, 0.22)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: isDark ? 'rgba(3, 28, 29, 0.84)' : 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            borderRight: isDark
              ? '1px solid rgba(0, 245, 212, 0.22)'
              : '1px solid rgba(13, 148, 136, 0.18)',
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: isDark ? 'rgba(3, 30, 31, 0.78)' : 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          },
        },
      },
    },
  };

  return createTheme(themeOptions);
};
