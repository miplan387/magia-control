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
import SendIcon from '@mui/icons-material/Send';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export const ForgotPassword: React.FC = () => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await resetPassword(email);
      setSent(true);
    } catch (err: any) {
      setError(err.message || 'Error al enviar el enlace de recuperación.');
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
      }}
    >
      <Card
        sx={{
          maxWidth: 440,
          width: '100%',
          p: 2,
          borderRadius: 4,
          boxShadow: '0 12px 40px rgba(0, 212, 255, 0.15)',
          border: '1px solid rgba(0, 212, 255, 0.2)',
        }}
      >
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 1 }}>
            <Logo size="medium" />
            <Typography variant="h6" fontWeight={700} sx={{ mt: 2 }}>
              Recuperar Contraseña
            </Typography>
            <Typography variant="body2" color="text.secondary" textAlign="center">
              Ingresa tu correo para recibir las instrucciones de restablecimiento.
            </Typography>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}
          {sent && (
            <Alert severity="success">
              Enlace de recuperación enviado a <strong>{email}</strong>. Revisa tu bandeja de entrada.
            </Alert>
          )}

          {!sent && (
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label="Correo Electrónico"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                fullWidth
              />

              <Button
                type="submit"
                variant="contained"
                color="primary"
                size="large"
                disabled={loading}
                startIcon={<SendIcon />}
                fullWidth
              >
                {loading ? 'Enviando...' : 'Enviar Enlace de Recuperación'}
              </Button>
            </Box>
          )}

          <Box sx={{ textAlign: 'center', mt: 1 }}>
            <MuiLink
              component={Link}
              to="/login"
              sx={{ color: '#00D4FF', fontWeight: 600, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
            >
              Volver al Inicio de Sesión
            </MuiLink>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
