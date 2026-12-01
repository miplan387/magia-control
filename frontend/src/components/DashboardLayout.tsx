import React, { useState } from 'react';
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import FolderCopyRoundedIcon from '@mui/icons-material/FolderCopyRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import SwapHorizontalCircleRoundedIcon from '@mui/icons-material/SwapHorizontalCircleRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { Logo } from './Logo';
import { PcbBackground } from './PcbBackground';
import { LibraryBooksButton, LibraryBooksIcon } from './LibraryBooksButton';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import { useOptionalIdeWorkspace } from '../context/IdeWorkspaceContext';
import { useMagiaAssistant } from '../contexts/MagiaAssistantContext';

const DRAWER_WIDTH = 264;

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  accent?: 'primary' | 'secondary';
  badge?: string;
}

interface DashboardLayoutProps {
  title?: string;
  onNewProjectClick?: () => void;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  onNewProjectClick,
  children,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { mode, toggleTheme } = useThemeContext();
  const ideWorkspace = useOptionalIdeWorkspace();
  const { openExpanded, isOpen: isMagiaOpen } = useMagiaAssistant();
  const isDark = mode === 'dark';

  const navItems: NavItem[] = [
    { label: 'Inicio', path: '/dashboard', icon: <HomeRoundedIcon /> },
    { label: 'Mis Proyectos', path: '/projects', icon: <FolderCopyRoundedIcon /> },
    { label: 'Editor de Bloques', path: '/blocks', icon: <ExtensionRoundedIcon /> },
    { label: 'Editor de Código', path: '/code', icon: <CodeRoundedIcon /> },
    { label: 'Simulador y Esquemáticos', path: '/simulator', icon: <ViewInArRoundedIcon /> },
    { label: 'Conectar Hardware', path: '/hardware', icon: <UsbRoundedIcon /> },
    {
      label: 'Chat IA',
      path: '/chat-ia',
      icon: <AutoAwesomeRoundedIcon />,
      accent: 'secondary',
      badge: 'MagIA',
    },
    { label: 'Perfil', path: '/profile', icon: <PersonRoundedIcon /> },
    { label: 'Cursos Didácticos', path: '/cursos', icon: <SchoolRoundedIcon />, accent: 'secondary' },
    { label: 'Biblioteca', path: '/biblioteca', icon: <LibraryBooksIcon width={24} height={15} />, accent: 'primary' },
    { label: 'Materiales & 3D', path: '/materiales', icon: <LocationOnRoundedIcon /> },
    { label: 'Planes & Colegios', path: '/pricing', icon: <WorkspacePremiumRoundedIcon /> },
  ];

  if (user?.role === 'admin') {
    navItems.push({
      label: 'Admin',
      path: '/admin',
      icon: <AdminPanelSettingsRoundedIcon />,
      accent: 'secondary',
    });
  }

  const activeNav = navItems.find((item) => location.pathname === item.path);
  const pageTitle = title || activeNav?.label || 'MagIA-Control';

  const userInitials = (user?.name || user?.email || 'MC')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleNavigate = (path: string) => {
    if (path === '/chat-ia') {
      openExpanded();
      if (isMobile) {
        setMobileOpen(false);
      }
      return;
    }
    const ideRoutes = new Set(['/blocks', '/code', '/schematics', '/simulator', '/hardware']);
    if (ideRoutes.has(path)) {
      const urlProjectId = new URLSearchParams(location.search).get('projectId');
      const targetProjectId = urlProjectId || ideWorkspace?.activeProjectId || '';
      navigate(targetProjectId ? `${path}?projectId=${encodeURIComponent(targetProjectId)}` : path);
    } else {
      navigate(path);
    }
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Branding */}
      <Box
        sx={{
          px: 2.5,
          py: 2.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
        }}
        onClick={() => handleNavigate('/dashboard')}
      >
        <Logo size="small" />
      </Box>

      <Divider />

      {/* Navegación principal */}
      <List sx={{ px: 1.5, py: 2, flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {navItems.map((item) => {
          const isSelected =
            item.path === '/chat-ia' ? isMagiaOpen : location.pathname === item.path;
          const isSecondary = item.accent === 'secondary';
          const activeColor = isSecondary
            ? theme.palette.secondary.main
            : theme.palette.primary.main;

          return (
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                selected={isSelected}
                onClick={() => handleNavigate(item.path)}
                sx={{
                  borderRadius: 2.5,
                  py: 1.15,
                  px: 1.75,
                  transition: 'all 0.2s ease',
                  border: '1px solid',
                  borderColor: isSelected
                    ? isSecondary
                      ? 'rgba(255, 0, 229, 0.42)'
                      : 'rgba(0, 245, 212, 0.42)'
                    : 'transparent',
                  backgroundColor: isSelected
                    ? isSecondary
                      ? isDark
                        ? 'rgba(255, 0, 229, 0.14)'
                        : 'rgba(192, 38, 211, 0.1)'
                      : isDark
                        ? 'rgba(0, 245, 212, 0.14)'
                        : 'rgba(13, 148, 136, 0.1)'
                    : 'transparent',
                  '&:hover': {
                    backgroundColor: isDark
                      ? 'rgba(0, 245, 212, 0.08)'
                      : 'rgba(13, 148, 136, 0.08)',
                    transform: 'translateX(3px)',
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 38,
                    color: isSelected ? activeColor : 'text.secondary',
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontSize: '0.92rem',
                    fontWeight: isSelected ? 700 : 500,
                    color: isSelected ? 'text.primary' : 'text.secondary',
                  }}
                />
                {item.badge && (
                  <Chip
                    label={item.badge}
                    size="small"
                    color="secondary"
                    sx={{
                      height: 20,
                      fontSize: '0.68rem',
                      fontWeight: 700,
                    }}
                  />
                )}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Divider />

      {/* Tarjeta de perfil / Logout */}
      <Box sx={{ p: 2 }}>
        <Box
          sx={{
            p: 1.5,
            borderRadius: 2.5,
            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(2, 132, 199, 0.05)',
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <Avatar
            sx={{
              width: 38,
              height: 38,
              fontSize: '0.9rem',
              fontWeight: 800,
              background: 'linear-gradient(135deg, #00F5D4 0%, #FF00E5 100%)',
              color: '#02181B',
            }}
          >
            {userInitials}
          </Avatar>
          <Box sx={{ minWidth: 0, flexGrow: 1 }}>
            <Typography variant="body2" fontWeight={700} noWrap>
              {user?.name || 'Usuario'}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {user?.email}
            </Typography>
          </Box>
          <Tooltip title="Cerrar sesión">
            <IconButton size="small" color="error" onClick={handleLogout}>
              <LogoutRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', backgroundColor: 'transparent', position: 'relative' }}>
      <PcbBackground height={680} />
      {/* Sidebar Responsive */}
      <Box
        component="nav"
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
        aria-label="Navegación MagIA-Control"
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* Área derecha: AppBar + Contenido */}
      <Box
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
        }}
      >
        <AppBar
          position="sticky"
          elevation={0}
          sx={{
            backgroundColor: isDark
              ? 'rgba(3, 30, 31, 0.78)'
              : 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(14px)',
            borderBottom: '1px solid',
            borderColor: 'divider',
            color: 'text.primary',
          }}
        >
          <Toolbar sx={{ justifyContent: 'space-between', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              <IconButton
                color="inherit"
                edge="start"
                onClick={() => setMobileOpen(true)}
                sx={{ display: { md: 'none' } }}
              >
                <MenuIcon />
              </IconButton>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" fontWeight={700} noWrap>
                  {pageTitle}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: { xs: 'none', sm: 'block' } }}
                >
                  Diseña, simula y controla el mundo real con la magia de la IA
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <LibraryBooksButton
                onClick={() => navigate('/biblioteca')}
                active={location.pathname === '/biblioteca'}
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              />
              <Tooltip title="Volver al Portal Principal (Cursos / Desarrollo de Proyectos)">
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<SwapHorizontalCircleRoundedIcon />}
                  onClick={() => navigate('/')}
                  sx={{ display: { xs: 'none', lg: 'inline-flex' }, borderColor: 'divider' }}
                >
                  Portal Inicio
                </Button>
              </Tooltip>

              {onNewProjectClick && (
                <Button
                  variant="contained"
                  color="primary"
                  size="small"
                  startIcon={<AddRoundedIcon />}
                  onClick={onNewProjectClick}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  Nuevo Proyecto
                </Button>
              )}

              <Tooltip
                title={
                  isDark
                    ? 'Cambiar a modo claro (guardado en navegador)'
                    : 'Cambiar a modo oscuro (guardado en navegador)'
                }
              >
                <IconButton
                  onClick={toggleTheme}
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    color: isDark ? '#00F5D4' : '#0D9488',
                  }}
                >
                  {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
                </IconButton>
              </Tooltip>

              <Chip
                label={user?.role === 'admin' ? 'ADMIN' : 'FREE'}
                size="small"
                color={user?.role === 'admin' ? 'secondary' : 'primary'}
                variant="outlined"
                sx={{ fontWeight: 700, display: { xs: 'none', sm: 'flex' } }}
              />
            </Box>
          </Toolbar>
        </AppBar>

        {/* Contenido principal */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: { xs: 2, sm: 3, md: 4 },
            maxWidth: 1400,
            width: '100%',
            mx: 'auto',
            position: 'relative',
            zIndex: 1,
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
};
