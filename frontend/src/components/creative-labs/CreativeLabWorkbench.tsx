import React from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Paper,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import BugReportRoundedIcon from '@mui/icons-material/BugReportRounded';
import SchemaRoundedIcon from '@mui/icons-material/SchemaRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { PEDAGOGY_TIER_META } from '../../lib/adaptivePedagogy';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';
import { soundFx } from '../../lib/soundFx';

interface CreativeLabWorkbenchProps {
  title: string;
  subtitle: string;
  pedagogyTier?: PedagogyTier;
  missionText: string;
  missionReady: boolean;
  missionClaimed: boolean;
  onClaimMission: () => void;
  faultInjected?: boolean;
  onToggleFault?: (next: boolean) => void;
  faultHint?: string;
  viewMode?: 'realistic' | 'schematic';
  onViewModeChange?: (mode: 'realistic' | 'schematic') => void;
  children: React.ReactNode;
}

export const CreativeLabWorkbench: React.FC<CreativeLabWorkbenchProps> = ({
  title,
  subtitle,
  pedagogyTier = 'MAKER',
  missionText,
  missionReady,
  missionClaimed,
  onClaimMission,
  faultInjected = false,
  onToggleFault,
  faultHint,
  viewMode = 'realistic',
  onViewModeChange,
  children,
}) => {
  const meta = PEDAGOGY_TIER_META[pedagogyTier];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Cabecera adaptativa del Laboratorio Creativo */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h6" fontWeight={900}>
              {title}
            </Typography>
            <Chip
              size="small"
              label={`Nivel: ${meta.shortLabel}`}
              sx={{
                fontWeight: 800,
                borderColor: meta.color,
                color: meta.color,
              }}
              variant="outlined"
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          {/* Vista Dual Realista / Esquemático (Maker e Ingeniero) */}
          {meta.showSchematicToggle && onViewModeChange && (
            <ToggleButtonGroup
              size="small"
              exclusive
              value={viewMode}
              onChange={(_, v) => v && onViewModeChange(v)}
              color="primary"
            >
              <ToggleButton value="realistic" sx={{ py: 0.4, px: 1.25, fontSize: '0.75rem' }}>
                <VisibilityRoundedIcon sx={{ fontSize: 15, mr: 0.5 }} /> Realista
              </ToggleButton>
              <ToggleButton value="schematic" sx={{ py: 0.4, px: 1.25, fontSize: '0.75rem' }}>
                <SchemaRoundedIcon sx={{ fontSize: 15, mr: 0.5 }} /> Esquemático
              </ToggleButton>
            </ToggleButtonGroup>
          )}

          {/* Switch Inyectar Falla estilo Lab-Volt (oculto en Explorador 8–12) */}
          {meta.showFaultInjection && onToggleFault && (
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Switch
                  size="small"
                  color="error"
                  checked={faultInjected}
                  onChange={(_, checked) => {
                    soundFx.playSwitchClick(checked);
                    onToggleFault(checked);
                  }}
                />
              }
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                  <BugReportRoundedIcon sx={{ fontSize: 16, color: faultInjected ? 'error.main' : 'text.secondary' }} />
                  <Typography variant="caption" fontWeight={800}>
                    Inyectar Falla
                  </Typography>
                </Box>
              }
            />
          )}
        </Box>
      </Box>

      {/* Misión Práctica Única y Clara */}
      <Alert
        severity={missionClaimed ? 'success' : 'info'}
        icon={<EmojiEventsRoundedIcon />}
        sx={{ borderRadius: 2.5 }}
        action={
          missionReady && !missionClaimed ? (
            <Button
              size="small"
              variant="contained"
              color="success"
              onClick={() => {
                soundFx.playFanfare();
                onClaimMission();
              }}
            >
              Completar Misión (+20 XP)
            </Button>
          ) : undefined
        }
      >
        {missionClaimed ? '¡Misión práctica superada! Ya puedes pasar al paso "Haciendo" o al Reto.' : missionText}
      </Alert>

      {/* Alerta de Falla Inyectada (con pista guiada en Maker, diagnóstico libre en Ingeniero) */}
      {faultInjected && (
        <Alert severity="error" icon={<BugReportRoundedIcon />} sx={{ borderRadius: 2.5 }}>
          <strong>Falla Activa en Banco Lab-Volt:</strong>{' '}
          {meta.guidedFaultHints
            ? faultHint || 'Observa las lecturas anómalas y ajusta los parámetros para diagnosticar el problema.'
            : 'Modo diagnóstico libre (Ingeniero): analiza las señales sin pistas automáticas y corrige la anomalía.'}
        </Alert>
      )}

      {/* Cuerpo del Laboratorio */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, md: 2.5 },
          borderRadius: 3,
          borderColor: 'rgba(0, 245, 212, 0.25)',
        }}
      >
        {children}
      </Paper>
    </Box>
  );
};
