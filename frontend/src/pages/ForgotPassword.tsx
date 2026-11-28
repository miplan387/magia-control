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

export const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'background.default',
        p: 2,
      }}
    >
      <Card
        sx={{
          maxWidth: 440,
          width: '100%',
          p: 2,
          borderRadius: 4,
        }}
      >
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 1 }}>
            <Logo size="medium" />
            <Typography variant="h6" fontWeight={700} sx={{ mt: 2 }}>
              Recuperar Contraseña
            </Typography>
            <Typography variant="body2" color="text.secondary" textAlign="center">
              Ingresa tu correo para solicitar el restablecimiento de acceso.
            </Typography>
          </Box>

          {sent ? (
            <Alert severity="info">
              Si existe una cuenta asociada a <strong>{email}</strong>, contacta con tu
              administrador o revisa tu correo si Supabase Auth está habilitado.
            </Alert>
          ) : (
            <Box
              component="form"
              onSubmit={handleSubmit}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            >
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
                startIcon={<SendIcon />}
                fullWidth
              >
                Solicitar Recuperación
              </Button>
            </Box>
          )}

          <Box sx={{ textAlign: 'center', mt: 1 }}>
            <MuiLink
              component={Link}
              to="/login"
              sx={{ color: 'primary.main', fontWeight: 600, textDecoration: 'none' }}
            >
              Volver al Inicio de Sesión
            </MuiLink>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
