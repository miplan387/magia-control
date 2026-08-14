import React from 'react';
import { Navigate } from 'react-router-dom';
import { Box, CircularProgress, Typography, Paper, Button } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';

interface ProtectedRouteProps {
  children: React.ReactElement;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAdmin = false,
}) => {
  const { session, user, loading } = useAuth();

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: '#0A1128',
          gap: 2,
        }}
      >
        <Logo size="medium" />
        <CircularProgress sx={{ color: '#00D4FF' }} />
        <Typography variant="body2" color="text.secondary">
          Verificando sesión en Control-MagIA...
        </Typography>
      </Box>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user?.role !== 'admin') {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: '#0A1128',
          p: 3,
        }}
      >
        <Paper
          sx={{
            p: 4,
            maxWidth: 480,
            textAlign: 'center',
            borderRadius: 3,
            backgroundColor: '#121C3B',
            border: '1px solid rgba(255, 0, 229, 0.3)',
          }}
        >
          <LockIcon sx={{ fontSize: 56, color: '#FF00E5', mb: 2 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Acceso Restringido
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            El panel de administración es accesible exclusivamente para usuarios con rol de <strong>Administrador</strong>.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => (window.location.href = '/')}
          >
            Volver al Inicio
          </Button>
        </Paper>
      </Box>
    );
  }

  return children;
};
