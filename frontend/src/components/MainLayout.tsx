import React from 'react';
import {
  AppBar,
  Toolbar,
  Box,
  IconButton,
  Typography,
  Chip,
  Container,
  Paper,
} from '@mui/material';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { Logo } from './Logo';
import { useThemeContext } from '../context/ThemeContext';

interface MainLayoutProps {
  children?: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { mode, toggleTheme } = useThemeContext();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Header Bar */}
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          backgroundColor: mode === 'dark' ? 'rgba(10, 17, 40, 0.85)' : 'rgba(255, 255, 255, 0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: mode === 'dark' ? '1px solid rgba(0, 212, 255, 0.15)' : '1px solid #E2E8F0',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between', py: 0.5 }}>
          <Logo size="medium" />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Chip
              icon={<AutoAwesomeIcon sx={{ color: '#FF00E5 !important' }} />}
              label="Modo Oscuro Nativo Activo"
              size="small"
              variant="outlined"
              sx={{
                borderColor: '#00D4FF',
                color: mode === 'dark' ? '#00D4FF' : '#0284C7',
                fontWeight: 600,
                display: { xs: 'none', sm: 'flex' },
              }}
            />

            <IconButton onClick={toggleTheme} color="primary" title="Cambiar Tema (Oscuro/Claro)">
              {mode === 'dark' ? <LightModeIcon sx={{ color: '#00D4FF' }} /> : <DarkModeIcon />}
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Main Content Area */}
      <Box component="main" sx={{ flexGrow: 1, py: 4 }}>
        <Container maxWidth="lg">
          {children || (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Paper
                sx={{
                  p: 4,
                  borderRadius: 4,
                  background:
                    mode === 'dark'
                      ? 'linear-gradient(135deg, rgba(18, 28, 59, 0.9) 0%, rgba(10, 17, 40, 0.95) 100%)'
                      : '#FFFFFF',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <Box
                  sx={{
                    position: 'absolute',
                    top: -40,
                    right: -40,
                    width: 200,
                    height: 200,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(255,0,229,0.15) 0%, rgba(0,0,0,0) 70%)',
                    pointerEvents: 'none',
                  }}
                />
                
                <Logo size="large" />
                <Typography variant="h5" sx={{ mt: 2, color: 'text.secondary', fontWeight: 500 }}>
                  "Diseña, simula y controla el mundo real con la magia de la IA"
                </Typography>

                <Box sx={{ mt: 4, pt: 3, borderTop: '1px solid rgba(0,212,255,0.15)' }}>
                  <Typography variant="h6" sx={{ color: '#00D4FF', mb: 2, fontWeight: 700 }}>
                    ✨ Fase 1: Setup y Fundaciones Completada
                  </Typography>

                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                    <Paper sx={{ p: 2, backgroundColor: mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#F8FAFC' }}>
                      <Typography variant="subtitle1" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CheckCircleIcon sx={{ color: '#00D4FF' }} /> Base de Datos & Backend
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        Docker Compose PostgreSQL (puerto 5432), NestJS API, modelos Prisma: User, Project, Plan, Subscription, Payment, ChatMessage.
                      </Typography>
                    </Paper>

                    <Paper sx={{ p: 2, backgroundColor: mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#F8FAFC' }}>
                      <Typography variant="subtitle1" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CheckCircleIcon sx={{ color: '#FF00E5' }} /> Frontend & Branding
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        React + Vite + MUI configurado con paleta de marca (#0A1128, #00D4FF, #FF00E5), toggle de modo oscuro con persistencia.
                      </Typography>
                    </Paper>
                  </Box>
                </Box>
              </Paper>
            </Box>
          )}
        </Container>
      </Box>

      {/* Footer */}
      <Box
        component="footer"
        sx={{
          py: 2.5,
          px: 2,
          mt: 'auto',
          borderTop: mode === 'dark' ? '1px solid rgba(0, 212, 255, 0.12)' : '1px solid #E2E8F0',
          textAlign: 'center',
        }}
      >
        <Typography variant="body2" color="text.secondary">
          © {new Date().getFullYear()} Control-MagIA Platform — Todos los derechos reservados.
        </Typography>
      </Box>
    </Box>
  );
};
