import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Link as MuiLink,
  IconButton,
  Tooltip,
} from '@mui/material';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import { useNavigate } from 'react-router-dom';
import { Logo } from './Logo';
import { PcbBackground } from './PcbBackground';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';

interface LoginFormProps {
  initialMode?: 'login' | 'register';
}

export const LoginForm: React.FC<LoginFormProps> = ({ initialMode = 'login' }) => {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const { mode, toggleTheme } = useThemeContext();
  const isDark = mode === 'dark';

  const [isRegister, setIsRegister] = useState(initialMode === 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al conectar con el servidor backend';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegister((prev) => !prev);
    setError(null);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        backgroundImage: isDark
          ? 'radial-gradient(circle at 20% 20%, rgba(0, 245, 212, 0.14) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(255, 0, 229, 0.12) 0%, transparent 45%)'
          : 'radial-gradient(circle at 20% 20%, rgba(13, 148, 136, 0.12) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(192, 38, 211, 0.08) 0%, transparent 45%)',
        p: 2,
        position: 'relative',
      }}
    >
      <PcbBackground animatedPulses height={740} />
      <Tooltip title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
        <IconButton
          onClick={toggleTheme}
          color="primary"
          sx={{
            position: 'absolute',
            top: 20,
            right: 20,
            border: '1px solid',
            borderColor: 'divider',
            backgroundColor: 'background.paper',
          }}
        >
          {isDark ? <LightModeIcon /> : <DarkModeIcon />}
        </IconButton>
      </Tooltip>

      <Card
        sx={{
          position: 'relative',
          zIndex: 1,
          maxWidth: 440,
          width: '100%',
          p: 2,
          borderRadius: 4,
          boxShadow: isDark
            ? '0 16px 48px rgba(0, 245, 212, 0.18)'
            : '0 16px 40px rgba(13, 148, 136, 0.14)',
          border: '1.5px solid',
          borderColor: isRegister
            ? 'rgba(255, 0, 229, 0.4)'
            : 'rgba(0, 245, 212, 0.35)',
        }}
      >
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
            <Logo size="large" />
            <Typography
              variant="body2"
              color="text.secondary"
              align="center"
              sx={{ maxWidth: 340 }}
            >
              Diseña, simula y controla el mundo real con la magia de la IA
            </Typography>
          </Box>

          <Typography variant="h6" align="center" fontWeight={700}>
            {isRegister ? 'Crear nueva cuenta' : 'Iniciar sesión'}
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          <Box
            component="form"
            onSubmit={handleSubmit}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            {isRegister && (
              <TextField
                id="register-name"
                label="Nombre completo"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                fullWidth
                variant="outlined"
              />
            )}

            <TextField
              id="login-email"
              label="Correo electrónico"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              fullWidth
              variant="outlined"
            />

            <TextField
              id="login-password"
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              fullWidth
              variant="outlined"
              helperText={isRegister ? 'Mínimo 6 caracteres' : undefined}
            />

            <Button
              type="submit"
              variant="contained"
              color={isRegister ? 'secondary' : 'primary'}
              size="large"
              disabled={loading}
              startIcon={
                loading ? (
                  <CircularProgress size={20} color="inherit" />
                ) : isRegister ? (
                  <PersonAddIcon />
                ) : (
                  <LockOpenIcon />
                )
              }
              fullWidth
              sx={{ py: 1.3, mt: 0.5 }}
            >
              {loading
                ? isRegister
                  ? 'Creando cuenta...'
                  : 'Autenticando...'
                : isRegister
                  ? 'Registrarme gratis'
                  : 'Iniciar Sesión'}
            </Button>

            <Typography variant="body2" align="center" color="text.secondary">
              {isRegister ? '¿Ya tienes una cuenta?' : '¿No tienes cuenta todavía?'}{' '}
              <MuiLink
                component="button"
                type="button"
                onClick={toggleMode}
                underline="hover"
                sx={{
                  fontWeight: 700,
                  cursor: 'pointer',
                  color: isRegister ? 'primary.main' : 'secondary.main',
                }}
              >
                {isRegister ? 'Inicia sesión' : 'Regístrate aquí'}
              </MuiLink>
            </Typography>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default LoginForm;
