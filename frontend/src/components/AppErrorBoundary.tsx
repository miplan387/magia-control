import React from 'react';
import {
  Alert,
  Box,
  Button,
  Collapse,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import BugReportRoundedIcon from '@mui/icons-material/BugReportRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';

export interface AppErrorBoundaryProps {
  children: React.ReactNode;
  scopeLabel?: string;
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
  componentStack: string;
  showDetails: boolean;
  copied: boolean;
}

const INITIAL_STATE: AppErrorBoundaryState = {
  hasError: false,
  errorMessage: '',
  errorStack: '',
  componentStack: '',
  showDetails: false,
  copied: false,
};

/**
 * ErrorBoundary quirúrgico de React para impedir pantallas en blanco ante
 * excepciones inesperadas en tiempo de renderizado (ej. Simulador, Academia o IDE).
 * Permite recuperar la vista conservando el autoguardado local y copiar el diagnóstico.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { ...INITIAL_STATE };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado de renderizado en la interfaz.',
      errorStack: error?.stack || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[AppErrorBoundary:${this.props.scopeLabel || 'Global'}] Excepción capturada:`,
      error,
      info.componentStack,
    );
    this.setState({
      componentStack: info.componentStack || '',
    });
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ ...INITIAL_STATE });
    }
  }

  private handleReset = (): void => {
    this.setState({ ...INITIAL_STATE });
  };

  private handleCopyDiagnostics = async (): Promise<void> => {
    const report = [
      `Módulo: ${this.props.scopeLabel || 'Aplicación MagIA-Control'}`,
      `Ruta: ${typeof window !== 'undefined' ? window.location.href : 'N/A'}`,
      `Error: ${this.state.errorMessage}`,
      this.state.errorStack ? `\nStack:\n${this.state.errorStack}` : '',
      this.state.componentStack ? `\nComponent Stack:${this.state.componentStack}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(report);
      this.setState({ copied: true });
      window.setTimeout(() => {
        this.setState({ copied: false });
      }, 2500);
    } catch {
      // Fallback silencioso si el portapapeles no está disponible
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const scope = this.props.scopeLabel || 'la vista actual';

    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, md: 4 },
          backgroundColor: 'background.default',
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            maxWidth: 680,
            width: '100%',
            p: { xs: 2.5, md: 3.5 },
            borderRadius: 4,
            borderColor: 'error.main',
            borderWidth: 1.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <BugReportRoundedIcon color="error" sx={{ fontSize: 34 }} />
            <Box>
              <Typography variant="h6" fontWeight={900}>
                Se detectó un error inesperado en {scope}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                MagIA-Control evitó el cierre en blanco para proteger tu sesión y tu autoguardado local.
              </Typography>
            </Box>
          </Stack>

          <Alert severity="error" sx={{ borderRadius: 2.5, wordBreak: 'break-word' }}>
            <strong>Detalle técnico:</strong> {this.state.errorMessage}
          </Alert>

          <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
            <Button
              variant="contained"
              color="primary"
              startIcon={<RefreshRoundedIcon />}
              onClick={this.handleReset}
              sx={{ fontWeight: 800, borderRadius: 2.5 }}
            >
              Recuperar vista
            </Button>
            <Button
              variant="outlined"
              color="secondary"
              startIcon={<ContentCopyRoundedIcon />}
              onClick={() => {
                void this.handleCopyDiagnostics();
              }}
              sx={{ fontWeight: 800, borderRadius: 2.5 }}
            >
              {this.state.copied ? '¡Diagnóstico copiado!' : 'Copiar diagnóstico'}
            </Button>
            <Button
              variant="outlined"
              startIcon={<HomeRoundedIcon />}
              onClick={() => {
                this.handleReset();
                if (typeof window !== 'undefined') {
                  window.location.assign('/dashboard');
                }
              }}
              sx={{ fontWeight: 700, borderRadius: 2.5 }}
            >
              Ir al Dashboard
            </Button>
            <Button
              size="small"
              variant="text"
              endIcon={
                this.state.showDetails ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />
              }
              onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
              sx={{ ml: 'auto', fontWeight: 700 }}
            >
              {this.state.showDetails ? 'Ocultar traza' : 'Ver traza'}
            </Button>
          </Stack>

          <Collapse in={this.state.showDetails}>
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 1.75,
                borderRadius: 2.5,
                fontSize: '0.72rem',
                lineHeight: 1.45,
                maxHeight: 240,
                overflow: 'auto',
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                color: '#E2E8F0',
                fontFamily: 'monospace',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {[this.state.errorStack, this.state.componentStack].filter(Boolean).join('\n\n') ||
                'Sin traza adicional disponible.'}
            </Box>
          </Collapse>
        </Paper>
      </Box>
    );
  }
}
