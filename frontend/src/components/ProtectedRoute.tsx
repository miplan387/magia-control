import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Box, CircularProgress, Typography, Paper, Button } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../lib/api';
import { Logo } from './Logo';

interface ProtectedRouteProps {
  children: React.ReactElement;
  requireAdmin?: boolean;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAdmin = false,
  allowedRoles,
}) => {
  const { isAuthenticated, user, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: 'transparent',
          gap: 2,
        }}
      >
        <Logo size="medium" />
        <CircularProgress color="primary" />
        <Typography variant="body2" color="text.secondary">
          Verificando sesión en MagIA-Control...
        </Typography>
      </Box>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const deniedByAdmin = requireAdmin && user?.role !== 'admin';
  const deniedByAllowedRoles =
    Boolean(allowedRoles && allowedRoles.length > 0 && (!user || !allowedRoles.includes(user.role)));

  if (deniedByAdmin || deniedByAllowedRoles) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: 'background.default',
          p: 3,
        }}
      >
        <Paper
          sx={{
            p: 4,
            maxWidth: 480,
            textAlign: 'center',
            borderRadius: 3,
            border: '1px solid rgba(255, 0, 229, 0.3)',
          }}
        >
          <LockIcon sx={{ fontSize: 56, color: 'secondary.main', mb: 2 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Acceso Restringido
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            El panel de administración es accesible exclusivamente para usuarios con rol de{' '}
            <strong>Administrador</strong>.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => navigate('/dashboard')}
          >
            Volver al Inicio
          </Button>
        </Paper>
      </Box>
    );
  }

  return children;
};
