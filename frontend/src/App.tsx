import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { Box, CircularProgress, Typography } from '@mui/material';
import { ThemeContextProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { IdeWorkspaceProvider } from './context/IdeWorkspaceContext';
import { MagiaAssistantProvider, useMagiaAssistant } from './contexts/MagiaAssistantContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { Logo } from './components/Logo';
import { MagiaTutorWidget } from './components/academy/MagiaTutorWidget';

// Code splitting / Lazy loading para optimización de carga (Fase 11)
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const CoursesHubPage = lazy(() =>
  import('./pages/CoursesHubPage').then((m) => ({ default: m.CoursesHubPage })),
);
const LessonPlayerPage = lazy(() =>
  import('./pages/LessonPlayerPage').then((m) => ({ default: m.LessonPlayerPage })),
);
const MaterialsFinderPage = lazy(() =>
  import('./pages/MaterialsFinderPage').then((m) => ({ default: m.MaterialsFinderPage })),
);
const LibraryPage = lazy(() =>
  import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })),
);
const PricingPage = lazy(() =>
  import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })),
);
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() =>
  import('./pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword })),
);
const HomeDashboard = lazy(() =>
  import('./pages/HomeDashboard').then((m) => ({ default: m.HomeDashboard })),
);
const MyProjects = lazy(() =>
  import('./pages/MyProjects').then((m) => ({ default: m.MyProjects })),
);
const BlocksEditorPage = lazy(() =>
  import('./pages/BlocksEditorPage').then((m) => ({ default: m.BlocksEditorPage })),
);
const CodeEditorPage = lazy(() =>
  import('./pages/CodeEditorPage').then((m) => ({ default: m.CodeEditorPage })),
);
const SimulatorPage = lazy(() =>
  import('./pages/SimulatorPage').then((m) => ({ default: m.SimulatorPage })),
);
const HardwareConnectPage = lazy(() =>
  import('./pages/HardwareConnectPage').then((m) => ({ default: m.HardwareConnectPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);

const PageLoader: React.FC = () => (
  <Box
    sx={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
      gap: 2,
    }}
  >
    <Logo size="medium" />
    <CircularProgress color="primary" />
    <Typography variant="body2" color="text.secondary">
      Cargando módulo de MagIA-Control...
    </Typography>
  </Box>
);

const SchematicsRedirect: React.FC = () => {
  const [params] = useSearchParams();
  const next = new URLSearchParams(params);
  if (!next.get('mode')) {
    next.set('mode', 'schematic');
  }
  return <Navigate to={`/simulator?${next.toString()}`} replace />;
};

const ChatIaRedirect: React.FC = () => {
  const [params] = useSearchParams();
  const { openExpanded, sendExternalPrompt } = useMagiaAssistant();

  useEffect(() => {
    openExpanded();
    const promptParam = params.get('prompt');
    if (promptParam && promptParam.trim()) {
      sendExternalPrompt(promptParam);
    }
  }, [openExpanded, params, sendExternalPrompt]);

  return <Navigate to="/dashboard" replace />;
};

const HIDDEN_MAGIA_ROUTES = new Set(['/login', '/register', '/forgot-password']);

const GlobalMagiaTutorHost: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const {
    isOpen,
    isExpanded,
    lessonKey,
    lessonContext,
    hasExplicitLessonContext,
    externalPrompt,
    setOpen,
    toggleExpanded,
  } = useMagiaAssistant();

  if (HIDDEN_MAGIA_ROUTES.has(location.pathname)) {
    return null;
  }
  if (!isAuthenticated && !hasExplicitLessonContext) {
    return null;
  }

  return (
    <MagiaTutorWidget
      lessonKey={lessonKey}
      context={lessonContext}
      externalPrompt={externalPrompt}
      controlledOpen={isOpen}
      controlledExpanded={isExpanded}
      onOpenChange={setOpen}
      onToggleExpanded={toggleExpanded}
    />
  );
};

const PublicOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (!loading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

const RouteAwareErrorBoundary: React.FC<{
  children: React.ReactNode;
  scopeLabel?: string;
}> = ({ children, scopeLabel }) => {
  const location = useLocation();
  return (
    <AppErrorBoundary
      scopeLabel={scopeLabel}
      resetKey={`${location.pathname}${location.search}`}
    >
      {children}
    </AppErrorBoundary>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeContextProvider>
      <AuthProvider>
        <IdeWorkspaceProvider>
          <BrowserRouter>
            <MagiaAssistantProvider>
            <RouteAwareErrorBoundary scopeLabel="MagIA-Control">
            <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Portal Público Dual (Cursos Didácticos / Desarrollo de Proyectos) */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/cursos" element={<CoursesHubPage />} />
              <Route path="/cursos/:courseId/leccion/:lessonId" element={<LessonPlayerPage />} />
              <Route path="/biblioteca" element={<LibraryPage />} />
              <Route path="/materiales" element={<MaterialsFinderPage />} />
              <Route path="/pricing" element={<PricingPage />} />

              {/* Autenticación */}
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <Login />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/register"
                element={
                  <PublicOnlyRoute>
                    <Register />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              {/* Plataforma de Desarrollo de Proyectos (Protegida) */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <HomeDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/projects"
                element={
                  <ProtectedRoute>
                    <MyProjects />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/blocks"
                element={
                  <ProtectedRoute>
                    <BlocksEditorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/code"
                element={
                  <ProtectedRoute>
                    <CodeEditorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/schematics"
                element={
                  <ProtectedRoute>
                    <SchematicsRedirect />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/simulator"
                element={
                  <ProtectedRoute>
                    <RouteAwareErrorBoundary scopeLabel="Simulador y Esquemáticos">
                      <SimulatorPage />
                    </RouteAwareErrorBoundary>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/hardware"
                element={
                  <ProtectedRoute>
                    <HardwareConnectPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/chat-ia"
                element={
                  <ProtectedRoute>
                    <ChatIaRedirect />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
            </RouteAwareErrorBoundary>
            <GlobalMagiaTutorHost />
            </MagiaAssistantProvider>
          </BrowserRouter>
        </IdeWorkspaceProvider>
      </AuthProvider>
    </ThemeContextProvider>
  );
};

export default App;
