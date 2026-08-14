import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  Link as MuiLink,
} from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await signUp(email, password, name);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2500);
    } catch (err: any) {
      setError(err.message || 'Error al crear la cuenta. Inténtalo nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0A1128',
        p: 2,
        background: 'radial-gradient(circle at 50% 30%, rgba(255, 0, 229, 0.1) 0%, rgba(10, 17, 40, 1) 70%)',
      }}
    >
      <Card
        sx={{
          maxWidth: 440,
          width: '100%',
          p: 2,
          borderRadius: 4,
          boxShadow: '0 12px 40px rgba(255, 0, 229, 0.15)',
          border: '1px solid rgba(255, 0, 229, 0.2)',
        }}
      >
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 1 }}>
            <Logo size="large" />
            <Typography variant="h6" fontWeight={700} sx={{ mt: 1.5 }}>
              Crear Nueva Cuenta
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Únete a la plataforma de microcontroladores asistida por IA
            </Typography>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}
          {success && (
            <Alert severity="success">
              ¡Cuenta creada exitosamente! Redirigiendo al inicio de sesión...
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Nombre Completo"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
            />

            <TextField
              label="Correo Electrónico"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              fullWidth
            />

            <TextField
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              fullWidth
              helperText="Mínimo 6 caracteres"
            />

            <Button
              type="submit"
              variant="contained"
              color="secondary"
              size="large"
              disabled={loading || success}
              startIcon={<PersonAddIcon />}
              fullWidth
            >
              {loading ? 'Creando cuenta...' : 'Registrarme'}
            </Button>
          </Box>

          <Box sx={{ textAlign: 'center', mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              ¿Ya tienes una cuenta?{' '}
              <MuiLink
                component={Link}
                to="/login"
                sx={{ color: '#00D4FF', fontWeight: 600, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
              >
                Inicia sesión aquí
              </MuiLink>
            </Typography>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
