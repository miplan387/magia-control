import React from 'react';
import {
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Grid,
  IconButton,
  Paper,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { PcbBackground } from '../components/PcbBackground';
import { LibraryBooksButton } from '../components/LibraryBooksButton';
import { useThemeContext } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export const LandingPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { toggleTheme } = useThemeContext();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        position: 'relative',
        backgroundColor: 'transparent',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 18% 10%, rgba(0, 245, 212, 0.14) 0%, transparent 42%), radial-gradient(circle at 82% 18%, rgba(255, 0, 229, 0.12) 0%, transparent 44%)'
          : 'radial-gradient(circle at 18% 10%, rgba(13, 148, 136, 0.12) 0%, transparent 42%), radial-gradient(circle at 82% 18%, rgba(192, 38, 211, 0.08) 0%, transparent 44%)',
        display: 'flex',
        flexDirection: 'column',
        overflowX: 'hidden',
      }}
    >
      {/* Pistas vectoriales de circuito impreso (PCB) con quiebres a 45°, vías y micro-pulsos */}
      <PcbBackground animatedPulses height={780} />

      {/* Header Público con Botones de Autenticación */}
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          backgroundColor: isDark ? 'rgba(3, 30, 31, 0.78)' : 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
          color: 'text.primary',
          zIndex: 10,
        }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', gap: 2 }}>
            <Box sx={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
              <Logo size="medium" />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <LibraryBooksButton onClick={() => navigate('/biblioteca')} />
              <Button
                size="small"
                color="inherit"
                onClick={() => navigate('/materiales')}
                sx={{ display: { xs: 'none', md: 'inline-flex' } }}
              >
                Materiales & 3D Local
              </Button>
              <Button
                size="small"
                color="inherit"
                onClick={() => navigate('/pricing')}
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              >
                Planes y Colegios
              </Button>

              <Tooltip title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
                <IconButton
                  onClick={toggleTheme}
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                  color="primary"
                >
                  {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
                </IconButton>
              </Tooltip>

              {isAuthenticated ? (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => navigate('/dashboard')}
                >
                  Mi Cuenta ({user?.name?.split(' ')[0] || 'Panel'})
                </Button>
              ) : (
                <>
                  <Button
                    variant="outlined"
                    color="primary"
                    startIcon={<LoginRoundedIcon />}
                    onClick={() => navigate('/login')}
                  >
                    Iniciar Sesión
                  </Button>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<PersonAddRoundedIcon />}
                    onClick={() => navigate('/register')}
                    sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                  >
                    Registrarse
                  </Button>
                </>
              )}
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      {/* Hero + Los 2 Mega-Botones Centrados */}
      <Container maxWidth="lg" sx={{ py: { xs: 5, md: 7 }, flexGrow: 1, position: 'relative', zIndex: 1 }}>
        <Box sx={{ textAlign: 'center', maxWidth: 860, mx: 'auto', mb: 5 }}>
          <Chip
            icon={
              <AutoAwesomeRoundedIcon
                sx={{ fontSize: 16, color: isDark ? '#00F5D4 !important' : '#0D9488 !important' }}
              />
            }
            label="Plataforma Didáctica y Desarrollo de Proyectos"
            variant="outlined"
            sx={{
              mb: 2.25,
              fontWeight: 700,
              px: 1.5,
              py: 2.1,
              borderRadius: '999px',
              backgroundColor: isDark ? 'rgba(0, 245, 212, 0.1)' : 'rgba(13, 148, 136, 0.1)',
              border: isDark ? '1.5px solid #00F5D4' : '1.5px solid #0D9488',
              color: isDark ? '#F0FDFB' : '#042F2E',
              boxShadow: isDark ? '0 0 18px rgba(0, 245, 212, 0.25)' : 'none',
              backdropFilter: 'blur(8px)',
            }}
          />
          <Typography
            variant="h2"
            sx={{
              fontSize: { xs: '2.1rem', sm: '2.9rem', md: '3.45rem' },
              fontWeight: 900,
              lineHeight: 1.12,
              mb: 2,
            }}
          >
            Diseña, simula y controla el mundo real con{' '}
            <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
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
              <Box component="span" sx={{ color: isDark ? '#F0FDFB' : '#042F2E' }}>
                -Control
              </Box>
            </Box>
          </Typography>
          <Typography
            variant="h6"
            color="text.secondary"
            sx={{ fontWeight: 400, maxWidth: 740, mx: 'auto', mb: 2 }}
          >
            Adaptada a <strong>todas las edades y niveles</strong> — desde niños, padres y docentes
            escolares hasta técnicos e ingenieros. Regístrate gratis para guardar el progreso de tus{' '}
            <strong>cursos</strong> y tus <strong>proyectos</strong>.
          </Typography>
        </Box>

        {/* LOS 2 BOTONES GRANDES CENTRADOS */}
        <Grid container spacing={3.5} justifyContent="center" sx={{ mb: 6 }}>
          {/* Puerta 1: Cursos Didácticos */}
          <Grid item xs={12} md={6}>
            <Card
              onClick={() => navigate('/cursos')}
              sx={{
                height: '100%',
                borderRadius: 4,
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                border: '1.5px solid',
                borderColor: isDark ? 'rgba(255, 0, 229, 0.42)' : 'rgba(192, 38, 211, 0.35)',
                background: isDark
                  ? 'linear-gradient(145deg, rgba(40, 12, 58, 0.72) 0%, rgba(5, 42, 41, 0.8) 100%)'
                  : 'linear-gradient(145deg, rgba(255,255,255,0.94) 0%, #FDF4FF 100%)',
                backdropFilter: 'blur(12px)',
                '&:hover': {
                  transform: 'translateY(-6px)',
                  borderColor: '#FF00E5',
                  boxShadow: isDark
                    ? '0 20px 50px rgba(255, 0, 229, 0.32)'
                    : '0 20px 40px rgba(192, 38, 211, 0.18)',
                },
              }}
            >
              <CardContent sx={{ p: { xs: 3, md: 4 }, display: 'flex', flexDirection: 'column', height: '100%' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Box
                    sx={{
                      width: 62,
                      height: 62,
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #FF00E5 0%, #9D00FF 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#FFFFFF',
                      boxShadow: '0 8px 24px rgba(255, 0, 229, 0.4)',
                    }}
                  >
                    <SchoolRoundedIcon sx={{ fontSize: 34 }} />
                  </Box>
                  <Chip label="Estilo Duolingo + Docentes" color="secondary" size="small" sx={{ fontWeight: 700 }} />
                </Box>

                <Typography variant="h4" fontWeight={800} gutterBottom>
                  Cursos Didácticos
                </Typography>

                <Typography variant="body1" color="text.secondary" sx={{ mb: 3, flexGrow: 1 }}>
                  Responde una breve encuesta de edad y nivel para desbloquear tu ruta personalizada:
                  electrónica básica y digital, mediciones de laboratorio, robótica, diseño 3D de
                  carcasas, electromedicina, apps smartphone y un apartado especial para{' '}
                  <strong>Docentes</strong>.
                </Typography>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 3 }}>
                  {['Encuesta de Nivel', 'XP y Rachas', 'Apartado Docentes', 'Taller 3D', 'KiCad / SimulIDE / Wokwi'].map(
                    (tag) => (
                      <Chip key={tag} label={tag} size="small" variant="outlined" />
                    ),
                  )}
                </Box>

                <Button
                  variant="contained"
                  color="secondary"
                  size="large"
                  fullWidth
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{ py: 1.5, fontSize: '1.05rem' }}
                >
                  Entrar a Cursos Didácticos
                </Button>
              </CardContent>
            </Card>
          </Grid>

          {/* Puerta 2: Desarrollo de Proyectos */}
          <Grid item xs={12} md={6}>
            <Card
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/blocks')}
              sx={{
                height: '100%',
                borderRadius: 4,
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                border: '1.5px solid',
                borderColor: isDark ? 'rgba(0, 245, 212, 0.45)' : 'rgba(13, 148, 136, 0.35)',
                background: isDark
                  ? 'linear-gradient(145deg, rgba(6, 63, 59, 0.78) 0%, rgba(3, 34, 36, 0.86) 100%)'
                  : 'linear-gradient(145deg, rgba(255,255,255,0.94) 0%, #CCFBF1 100%)',
                backdropFilter: 'blur(12px)',
                '&:hover': {
                  transform: 'translateY(-6px)',
                  borderColor: isDark ? '#00F5D4' : '#0D9488',
                  boxShadow: isDark
                    ? '0 20px 50px rgba(0, 245, 212, 0.3)'
                    : '0 20px 40px rgba(13, 148, 136, 0.18)',
                },
              }}
            >
              <CardContent sx={{ p: { xs: 3, md: 4 }, display: 'flex', flexDirection: 'column', height: '100%' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Box
                    sx={{
                      width: 62,
                      height: 62,
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #00F5D4 0%, #00BBF9 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#02181B',
                      boxShadow: '0 8px 24px rgba(0, 245, 212, 0.4)',
                    }}
                  >
                    <MemoryRoundedIcon sx={{ fontSize: 34 }} />
                  </Box>
                  <Chip label="Acceso Gratuito" color="primary" size="small" sx={{ fontWeight: 800 }} />
                </Box>

                <Typography variant="h4" fontWeight={800} gutterBottom>
                  Desarrollo de Proyectos
                </Typography>

                <Typography variant="body1" color="text.secondary" sx={{ mb: 3, flexGrow: 1 }}>
                  Accede gratis a nuestro IDE completo para <strong>ESP32, Arduino y STM32</strong>:
                  editor visual por bloques (Arduino C++ y MicroPython), diseñador de esquemáticos
                  con BOM, simulador en tiempo real, carga por USB/BLE/Wi-Fi y asistente IA{' '}
                  <strong>MagIA</strong>.
                </Typography>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 3 }}>
                  {['Blockly C++/MicroPython', 'Esquemáticos SVG/PNG', 'Simulador', 'USB / BLE / Wi-Fi', 'Asistente MagIA'].map(
                    (tag) => (
                      <Chip key={tag} label={tag} size="small" variant="outlined" />
                    ),
                  )}
                </Box>

                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  fullWidth
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{ py: 1.5, fontSize: '1.05rem' }}
                >
                  Entrar a Desarrollo de Proyectos
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Pilares diferenciales inferiores */}
        <Grid container spacing={2.5}>
          {[
            {
              icon: <ViewInArRoundedIcon color="warning" />,
              title: 'Adiós al cartón: Diseño y Carcasas 3D',
              text: 'Aprende a diseñar carcasas reales (.STL) en 3D y elegir materiales adecuados para llevar tus proyectos escolares a nivel profesional.',
              action: () => navigate('/cursos?tab=fabrication'),
              btn: 'Abrir Taller 3D',
            },
            {
              icon: <LocationOnRoundedIcon color="primary" />,
              title: 'Buscador Local de Materiales & Servicios 3D',
              text: 'Geolocalización para encontrar componentes electrónicos y talleres de impresión 3D cerca de ti + MercadoLibre, Amazon, AliExpress e IA.',
              action: () => navigate('/materiales'),
              btn: 'Buscar en mi ciudad',
            },
            {
              icon: <GroupsRoundedIcon color="secondary" />,
              title: 'Colegios Privados y Docentes STEAM',
              text: 'Licencias anuales por aula o institución, capacitación docente, rúbricas PDF listas y seguimiento de estudiantes por aula.',
              action: () => navigate('/pricing'),
              btn: 'Ver Planes Escolares',
            },
          ].map((item) => (
            <Grid item xs={12} md={4} key={item.title}>
              <Paper
                sx={{
                  p: 3,
                  height: '100%',
                  borderRadius: 3,
                  border: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.25,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {item.icon}
                  <Typography variant="subtitle1" fontWeight={800}>
                    {item.title}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
                  {item.text}
                </Typography>
                <Button size="small" onClick={item.action} sx={{ alignSelf: 'flex-start', px: 0 }}>
                  {item.btn} →
                </Button>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>

      <Box
        component="footer"
        sx={{
          py: 2.5,
          px: 2,
          borderTop: '1px solid',
          borderColor: 'divider',
          textAlign: 'center',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}
        >
          <WorkspacePremiumRoundedIcon fontSize="small" color="primary" />
          MagIA-Control — Plataforma Didáctica y Desarrollo de Proyectos · Siempre puedes volver a este inicio.
        </Typography>
      </Box>
    </Box>
  );
};
