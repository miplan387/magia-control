import React from 'react';
import { Box, Chip, FormControlLabel, Paper, Switch, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import SmartToyRoundedIcon from '@mui/icons-material/SmartToyRounded';

export type WorkflowStepId = 'board' | 'logic' | 'erc' | 'simulate' | 'hardware';

interface WorkflowStepperBarProps {
  boardShortName: string;
  pinoutInspected: boolean;
  blockCount: number;
  activeModulesCount: number;
  hasSetupLoop: boolean;
  errorCount: number;
  warningCount: number;
  schematicSynced: boolean;
  assistantMode?: boolean;
  onToggleAssistantMode?: (enabled: boolean) => void;
  onStepClick: (step: WorkflowStepId) => void;
}

export const WorkflowStepperBar: React.FC<WorkflowStepperBarProps> = ({
  boardShortName,
  pinoutInspected,
  blockCount,
  activeModulesCount,
  hasSetupLoop,
  errorCount,
  warningCount,
  schematicSynced,
  assistantMode = true,
  onToggleAssistantMode,
  onStepClick,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const ercStatus: 'error' | 'warning' | 'ok' =
    errorCount > 0 ? 'error' : warningCount > 0 ? 'warning' : 'ok';

  // Determinar etapa activa sugerida
  const activeStep: WorkflowStepId =
    errorCount > 0
      ? 'erc'
      : !hasSetupLoop || blockCount < 2
        ? 'logic'
        : warningCount > 0
          ? 'erc'
          : !schematicSynced
            ? 'erc'
            : 'simulate';

  const steps: Array<{
    id: WorkflowStepId;
    num: number;
    title: string;
    subtitle: string;
    tooltip: string;
    status: 'done' | 'active' | 'warning' | 'error' | 'idle';
    icon: React.ReactNode;
  }> = [
    {
      id: 'board',
      num: 1,
      title: '1. Placa y Pines',
      subtitle: pinoutInspected ? `${boardShortName} · Pinout OK` : boardShortName,
      tooltip: 'Haz clic para abrir el visor interactivo "Pines del Módulo".',
      status: pinoutInspected ? 'done' : 'active',
      icon: <MemoryRoundedIcon sx={{ fontSize: 17 }} />,
    },
    {
      id: 'logic',
      num: 2,
      title: '2. Lógica y Módulos',
      subtitle: `${blockCount} bloques · ${activeModulesCount} mód.`,
      tooltip: 'Ensambla bloques en Inicio/Bucle y añade Módulos Arduino.',
      status: hasSetupLoop && blockCount >= 2 ? 'done' : 'active',
      icon: <ExtensionRoundedIcon sx={{ fontSize: 17 }} />,
    },
    {
      id: 'erc',
      num: 3,
      title: '3. ERC y Esquemático',
      subtitle:
        ercStatus === 'error'
          ? `${errorCount} error(es) ERC`
          : ercStatus === 'warning'
            ? `${warningCount} alerta(s) ERC`
            : schematicSynced
              ? '0 errores · Sincronizado'
              : '0 errores · Ver circuito',
      tooltip: 'Haz clic para revisar el diagnóstico ERC y sincronizar con Esquemáticos.',
      status:
        ercStatus === 'error'
          ? 'error'
          : ercStatus === 'warning'
            ? 'warning'
            : schematicSynced
              ? 'done'
              : activeStep === 'erc'
                ? 'active'
                : 'idle',
      icon:
        ercStatus === 'error' ? (
          <ErrorOutlineRoundedIcon sx={{ fontSize: 17 }} />
        ) : ercStatus === 'warning' ? (
          <WarningAmberRoundedIcon sx={{ fontSize: 17 }} />
        ) : (
          <VerifiedUserRoundedIcon sx={{ fontSize: 17 }} />
        ),
    },
    {
      id: 'simulate',
      num: 4,
      title: '4. Simulación',
      subtitle: 'Probar comportamiento',
      tooltip: 'Guarda y abre el Simulador virtual del proyecto.',
      status: activeStep === 'simulate' ? 'active' : 'idle',
      icon: <PlayArrowRoundedIcon sx={{ fontSize: 17 }} />,
    },
    {
      id: 'hardware',
      num: 5,
      title: '5. Carga a Hardware',
      subtitle: 'USB / Compilar / .ino',
      tooltip: 'Guarda y abre Conectar Hardware para compilar o cargar por USB.',
      status: 'idle',
      icon: <UsbRoundedIcon sx={{ fontSize: 17 }} />,
    },
  ];

  const getColors = (status: 'done' | 'active' | 'warning' | 'error' | 'idle') => {
    switch (status) {
      case 'error':
        return {
          border: '#EF4444',
          bg: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.08)',
          accent: '#EF4444',
        };
      case 'warning':
        return {
          border: '#F59E0B',
          bg: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.09)',
          accent: '#F59E0B',
        };
      case 'done':
        return {
          border: isDark ? 'rgba(0, 245, 212, 0.55)' : '#0D9488',
          bg: isDark ? 'rgba(0, 245, 212, 0.10)' : 'rgba(13, 148, 136, 0.07)',
          accent: isDark ? '#00F5D4' : '#0F766E',
        };
      case 'active':
        return {
          border: '#00D4FF',
          bg: isDark ? 'rgba(0, 212, 255, 0.14)' : 'rgba(2, 132, 199, 0.10)',
          accent: isDark ? '#00D4FF' : '#0284C7',
        };
      default:
        return {
          border: isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.14)',
          bg: isDark ? 'rgba(4, 37, 37, 0.55)' : 'rgba(240, 253, 250, 0.7)',
          accent: isDark ? '#94A3B8' : '#475569',
        };
    }
  };

  // En Modo Pro (Asistente OFF), barra ultracompacta sin guía intrusiva manteniendo estado ERC y sincronización
  if (!assistantMode) {
    return (
      <Paper
        variant="outlined"
        sx={{
          px: 1.75,
          py: 0.75,
          borderRadius: 2.5,
          borderColor:
            errorCount > 0
              ? 'rgba(239, 68, 68, 0.55)'
              : isDark
                ? 'rgba(0, 245, 212, 0.22)'
                : 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Chip size="small" label={`Modo Pro · ${boardShortName}`} color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
          <Chip
            size="small"
            label={
              errorCount > 0
                ? `${errorCount} error(es) ERC`
                : warningCount > 0
                  ? `${warningCount} alerta(s) ERC`
                  : 'ERC OK · Sincronización Permanente'
            }
            color={errorCount > 0 ? 'error' : warningCount > 0 ? 'warning' : 'success'}
            variant="outlined"
            onClick={() => onStepClick('erc')}
            sx={{ fontWeight: 700, cursor: 'pointer' }}
          />
        </Box>
        {onToggleAssistantMode && (
          <Tooltip title="Activa el Modo Asistido para ver guía visual paso a paso y sugerencias Esquemático ↔ Bloques" arrow>
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Switch
                  size="small"
                  checked={false}
                  onChange={(_, checked) => onToggleAssistantMode(checked)}
                  color="primary"
                />
              }
              label={
                <Typography variant="caption" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <SmartToyRoundedIcon sx={{ fontSize: 15 }} />
                  Asistente: OFF
                </Typography>
              }
            />
          </Tooltip>
        )}
      </Paper>
    );
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        px: 1.5,
        py: 1,
        borderRadius: 3,
        borderColor:
          errorCount > 0
            ? 'rgba(239, 68, 68, 0.55)'
            : isDark
              ? 'rgba(0, 245, 212, 0.25)'
              : 'divider',
        background: isDark
          ? 'linear-gradient(90deg, rgba(3,28,29,0.92) 0%, rgba(6,55,53,0.72) 50%, rgba(3,28,29,0.92) 100%)'
          : 'linear-gradient(90deg, #F0FDFA 0%, #FFFFFF 50%, #F0FDFA 100%)',
        overflowX: 'auto',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minWidth: 880,
          gap: 0.5,
        }}
      >
        {steps.map((step, idx) => {
          const colors = getColors(step.status);
          return (
            <React.Fragment key={step.id}>
              <Tooltip title={step.tooltip} arrow>
                <Box
                  role="button"
                  tabIndex={0}
                  onClick={() => onStepClick(step.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStepClick(step.id);
                    }
                  }}
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 1.25,
                    py: 0.75,
                    borderRadius: 2,
                    border: '1.5px solid',
                    borderColor: colors.border,
                    backgroundColor: colors.bg,
                    cursor: 'pointer',
                    transition: 'transform 140ms ease, box-shadow 140ms ease',
                    '&:hover': {
                      transform: 'translateY(-1px)',
                      boxShadow: `0 0 0 1px ${colors.border}`,
                    },
                  }}
                >
                  <Box
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      bgcolor: `${colors.accent}22`,
                      color: colors.accent,
                      border: `1px solid ${colors.accent}66`,
                      flexShrink: 0,
                    }}
                  >
                    {step.icon}
                  </Box>
                  <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        fontWeight: 800,
                        lineHeight: 1.2,
                        color: 'text.primary',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {step.title}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        fontSize: '0.68rem',
                        color:
                          step.status === 'error'
                            ? '#EF4444'
                            : step.status === 'warning'
                              ? '#F59E0B'
                              : 'text.secondary',
                        fontWeight: step.status === 'error' || step.status === 'warning' ? 700 : 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {step.subtitle}
                    </Typography>
                  </Box>
                  {step.id === 'erc' && (errorCount > 0 || warningCount > 0) && (
                    <Chip
                      size="small"
                      label={errorCount > 0 ? errorCount : warningCount}
                      color={errorCount > 0 ? 'error' : 'warning'}
                      sx={{ height: 18, fontSize: '0.68rem', fontWeight: 800 }}
                    />
                  )}
                </Box>
              </Tooltip>

              {idx < steps.length - 1 && (
                <svg
                  width="24"
                  height="16"
                  viewBox="0 0 24 16"
                  style={{ flexShrink: 0, opacity: 0.8 }}
                  aria-hidden="true"
                >
                  <line
                    x1="2"
                    y1="8"
                    x2="18"
                    y2="8"
                    stroke={isDark ? '#00F5D4' : '#0D9488'}
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                  <polyline
                    points="14,4 20,8 14,12"
                    fill="none"
                    stroke={isDark ? '#00F5D4' : '#0D9488'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </React.Fragment>
          );
        })}

        {onToggleAssistantMode && (
          <Tooltip title="Desactiva el Modo Asistido para pasar a Modo Pro limpio (la sincronización permanece siempre activa)" arrow>
            <Box
              sx={{
                ml: 1,
                pl: 1,
                borderLeft: '1px solid',
                borderColor: 'divider',
                flexShrink: 0,
              }}
            >
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={assistantMode}
                    onChange={(_, checked) => onToggleAssistantMode(checked)}
                    color="primary"
                  />
                }
                label={
                  <Typography
                    variant="caption"
                    fontWeight={800}
                    color="primary"
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.4, whiteSpace: 'nowrap' }}
                  >
                    <SmartToyRoundedIcon sx={{ fontSize: 15 }} />
                    Asistente: ON
                  </Typography>
                }
              />
            </Box>
          </Tooltip>
        )}
      </Box>
    </Paper>
  );
};
