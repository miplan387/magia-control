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
} from '@mui/material';
import LockOpenIcon from '@mui/icons-material/LockOpen';

interface LoginFormProps {
  onSuccess?: (token: string) => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Credenciales inválidas o error al iniciar sesión');
      }

      // Extraer token devuelto por la API
      const token = data.token || data.access_token || data.session?.access_token;

      if (token) {
        // Guardar el access_token en el localStorage
        localStorage.setItem('access_token', token);
      }

      if (onSuccess && token) {
        onSuccess(token);
      }
    } catch (err: any) {
      setError(err.message || 'Ocurrió un error al conectar con el servidor backend');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      sx={{
        maxWidth: 400,
        width: '100%',
        mx: 'auto',
        mt: 4,
        p: 2,
        borderRadius: 3,
        boxShadow: '0 8px 32px rgba(0, 212, 255, 0.15)',
        border: '1px solid rgba(0, 212, 255, 0.2)',
      }}
    >
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom align="center" fontWeight="bold">
          Iniciar Sesión
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <TextField
            id="login-email"
            label="Correo Electrónico"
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
          />

          <Button
            type="submit"
            variant="contained"
            color="primary"
            size="large"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LockOpenIcon />}
            fullWidth
            sx={{ py: 1.2 }}
          >
            {loading ? 'Autenticando...' : 'Iniciar Sesión'}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
};

export default LoginForm;
