import React, { useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  Grid,
  Paper,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';

export const ProfilePage: React.FC = () => {
  const { user, updateProfileName, logout } = useAuth();
  const { mode, toggleTheme } = useThemeContext();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const initials = (user?.name || user?.email || 'CM')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await updateProfileName(name);
      setFeedback({ type: 'success', text: 'Perfil actualizado correctamente.' });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo actualizar el perfil.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <DashboardLayout title="Perfil">
      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <Paper
            sx={{
              p: 3.5,
              borderRadius: 3.5,
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
              <Avatar
                sx={{
                  width: 64,
                  height: 64,
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  background: 'linear-gradient(135deg, #00F5D4 0%, #FF00E5 100%)',
                  color: '#02181B',
                }}
              >
                {initials}
              </Avatar>
              <Box>
                <Typography variant="h6" fontWeight={800}>
                  {user?.name || 'Usuario MagIA-Control'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {user?.email}
                </Typography>
                <Chip
                  label={`Rol: ${(user?.role || 'user').toUpperCase()}`}
                  size="small"
                  color={user?.role === 'admin' ? 'secondary' : 'primary'}
                  sx={{ mt: 0.75, fontWeight: 700 }}
                />
              </Box>
            </Box>

            <Divider sx={{ mb: 3 }} />

            {feedback && (
              <Alert severity={feedback.type} sx={{ mb: 2.5 }}>
                {feedback.text}
              </Alert>
            )}

            <Box
              component="form"
              onSubmit={handleSave}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}
            >
              <TextField
                label="Nombre completo"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                fullWidth
              />

              <TextField
                label="Correo electrónico"
                value={user?.email || ''}
                disabled
                fullWidth
              />

              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  disabled={saving}
                  startIcon={<SaveRoundedIcon />}
                >
                  {saving ? 'Guardando...' : 'Guardar Cambios'}
                </Button>

                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<LogoutRoundedIcon />}
                  onClick={handleLogout}
                >
                  Cerrar Sesión
                </Button>
              </Box>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={5}>
          <Paper
            sx={{
              p: 3.5,
              borderRadius: 3.5,
              border: '1px solid',
              borderColor: 'divider',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <Typography variant="h6" fontWeight={800}>
              Preferencias de Apariencia
            </Typography>
            <Typography variant="body2" color="text.secondary">
              El modo oscuro oficial Verde Marino de MagIA-Control está activo por defecto y tu preferencia se
              guarda automáticamente en el navegador.
            </Typography>

            <Box
              sx={{
                p: 2,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <DarkModeRoundedIcon color="primary" />
                <Typography variant="body2" fontWeight={600}>
                  Modo Oscuro MagIA-Control
                </Typography>
              </Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={mode === 'dark'}
                    onChange={toggleTheme}
                    color="primary"
                  />
                }
                label=""
              />
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </DashboardLayout>
  );
};
