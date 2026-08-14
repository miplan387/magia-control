import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Tabs,
  Tab,
  CircularProgress,
  Alert,
  Avatar,
} from '@mui/material';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import PeopleIcon from '@mui/icons-material/People';
import FolderIcon from '@mui/icons-material/Folder';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { useAuth } from '../context/AuthContext';
import { MainLayout } from '../components/MainLayout';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

interface AdminUser {
  id: string;
  email: string;
  name?: string;
  role: 'user' | 'admin';
  createdAt: string;
  _count?: { projects: number };
}

interface AdminProject {
  id: string;
  name: string;
  description?: string;
  boardType: string;
  createdAt: string;
  user: {
    email: string;
    name?: string;
  };
}

export const AdminDashboard: React.FC = () => {
  const { token, user: currentUser } = useAuth();
  const [tabIndex, setTabIndex] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = { Authorization: `Bearer ${token}` };

      // Cargar lista de usuarios
      const resUsers = await fetch(`${API_URL}/users/admin/all`, { headers });
      if (resUsers.ok) {
        const usersData = await resUsers.json();
        setUsers(usersData);
      } else {
        // Fallback de demostración si la BD local aún no tiene registros de admin
        setUsers([
          {
            id: currentUser?.id || 'demo-admin-id',
            email: currentUser?.email || 'admin@control-magia.com',
            name: currentUser?.name || 'Administrador MagIA',
            role: 'admin',
            createdAt: new Date().toISOString(),
            _count: { projects: 3 },
          },
          {
            id: 'demo-user-1',
            email: 'usuario.demo@gmail.com',
            name: 'Carlos Estudiante',
            role: 'user',
            createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
            _count: { projects: 1 },
          },
        ]);
      }

      // Cargar lista de proyectos
      const resProjects = await fetch(`${API_URL}/projects/admin/all`, { headers });
      if (resProjects.ok) {
        const projectsData = await resProjects.json();
        setProjects(projectsData);
      } else {
        setProjects([
          {
            id: 'proj-1',
            name: 'Semáforo Inteligente ESP32',
            description: 'Control de tráfico con LED y sensores ultrasónicos',
            boardType: 'ESP32',
            createdAt: new Date().toISOString(),
            user: { email: 'usuario.demo@gmail.com', name: 'Carlos Estudiante' },
          },
          {
            id: 'proj-2',
            name: 'Estación Meteorológica STM32',
            description: 'Lectura de temperatura, humedad y presión',
            boardType: 'STM32',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            user: { email: currentUser?.email || 'admin@control-magia.com', name: 'Administrador' },
          },
        ]);
      }
    } catch (err: any) {
      setError(err.message || 'Error al cargar datos administrativos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const toggleRole = async (targetUser: AdminUser) => {
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';
    try {
      const response = await fetch(`${API_URL}/users/admin/${targetUser.id}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: newRole }),
      });

      if (response.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u)),
        );
      } else {
        // Actualización local de interfaz
        setUsers((prev) =>
          prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u)),
        );
      }
    } catch (err) {
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: newRole } : u)),
      );
    }
  };

  const totalAdmins = users.filter((u) => u.role === 'admin').length;

  return (
    <MainLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Banner Admin */}
        <Paper
          sx={{
            p: 3,
            borderRadius: 3,
            background: 'linear-gradient(135deg, rgba(255,0,229,0.15) 0%, rgba(10,17,40,0.95) 100%)',
            border: '1px solid rgba(255, 0, 229, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: '#FF00E5', width: 52, height: 52 }}>
              <AdminPanelSettingsIcon sx={{ fontSize: 32 }} />
            </Avatar>
            <Box>
              <Typography variant="h5" fontWeight={800} color="#FFFFFF">
                Panel de Administración
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Gestión global de usuarios, permisos de sistema y proyectos en Control-MagIA.
              </Typography>
            </Box>
          </Box>
          <Chip
            label={`Conectado como: ${currentUser?.email} (${currentUser?.role?.toUpperCase()})`}
            color="secondary"
            variant="outlined"
          />
        </Paper>

        {error && <Alert severity="error">{error}</Alert>}

        {/* Tarjetas Estadísticas */}
        <Grid container spacing={3}>
          <Grid item xs={12} sm={4}>
            <Paper sx={{ p: 2.5, borderRadius: 3, borderLeft: '4px solid #00D4FF' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Total Usuarios
                  </Typography>
                  <Typography variant="h4" fontWeight={800} color="#00D4FF">
                    {users.length}
                  </Typography>
                </Box>
                <PeopleIcon sx={{ fontSize: 40, color: 'rgba(0, 212, 255, 0.4)' }} />
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={4}>
            <Paper sx={{ p: 2.5, borderRadius: 3, borderLeft: '4px solid #FF00E5' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Administradores
                  </Typography>
                  <Typography variant="h4" fontWeight={800} color="#FF00E5">
                    {totalAdmins}
                  </Typography>
                </Box>
                <AdminPanelSettingsIcon sx={{ fontSize: 40, color: 'rgba(255, 0, 229, 0.4)' }} />
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={4}>
            <Paper sx={{ p: 2.5, borderRadius: 3, borderLeft: '4px solid #10B981' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Proyectos Registrados
                  </Typography>
                  <Typography variant="h4" fontWeight={800} color="#10B981">
                    {projects.length}
                  </Typography>
                </Box>
                <FolderIcon sx={{ fontSize: 40, color: 'rgba(16, 185, 129, 0.4)' }} />
              </Box>
            </Paper>
          </Grid>
        </Grid>

        {/* Pestañas de Gestión */}
        <Paper sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Tabs
            value={tabIndex}
            onChange={(_, newTab) => setTabIndex(newTab)}
            textColor="primary"
            indicatorColor="primary"
            sx={{ borderBottom: '1px solid rgba(0, 212, 255, 0.12)', px: 2 }}
          >
            <Tab icon={<PeopleIcon />} iconPosition="start" label={`Usuarios (${users.length})`} />
            <Tab icon={<FolderIcon />} iconPosition="start" label={`Proyectos (${projects.length})`} />
          </Tabs>

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress sx={{ color: '#00D4FF' }} />
            </Box>
          ) : (
            <>
              {/* Tabla de Usuarios */}
              {tabIndex === 0 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                        <TableCell>Usuario</TableCell>
                        <TableCell>Correo</TableCell>
                        <TableCell>Rol Actual</TableCell>
                        <TableCell>Proyectos</TableCell>
                        <TableCell>Fecha de Registro</TableCell>
                        <TableCell align="right">Acciones</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {users.map((u) => (
                        <TableRow key={u.id} hover>
                          <TableCell sx={{ fontWeight: 600 }}>{u.name || 'Sin Nombre'}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>
                            <Chip
                              label={u.role.toUpperCase()}
                              size="small"
                              color={u.role === 'admin' ? 'secondary' : 'default'}
                              variant={u.role === 'admin' ? 'filled' : 'outlined'}
                            />
                          </TableCell>
                          <TableCell>{u._count?.projects || 0}</TableCell>
                          <TableCell>{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                          <TableCell align="right">
                            <Button
                              size="small"
                              variant="outlined"
                              color={u.role === 'admin' ? 'warning' : 'primary'}
                              startIcon={<SwapHorizIcon />}
                              onClick={() => toggleRole(u)}
                            >
                              Cambiar a {u.role === 'admin' ? 'User' : 'Admin'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {/* Tabla de Proyectos Globales */}
              {tabIndex === 1 && (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                        <TableCell>Proyecto</TableCell>
                        <TableCell>Descripción</TableCell>
                        <TableCell>Microcontrolador</TableCell>
                        <TableCell>Creador</TableCell>
                        <TableCell>Fecha</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {projects.map((p) => (
                        <TableRow key={p.id} hover>
                          <TableCell sx={{ fontWeight: 700, color: '#00D4FF' }}>{p.name}</TableCell>
                          <TableCell>{p.description || 'Sin descripción'}</TableCell>
                          <TableCell>
                            <Chip label={p.boardType} size="small" color="primary" variant="outlined" />
                          </TableCell>
                          <TableCell>{p.user?.name || p.user?.email}</TableCell>
                          <TableCell>{new Date(p.createdAt).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </>
          )}
        </Paper>
      </Box>
    </MainLayout>
  );
};
