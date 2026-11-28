import React from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  Paper,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import CableRoundedIcon from '@mui/icons-material/CableRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import PublicRoundedIcon from '@mui/icons-material/PublicRounded';
import {
  MODULE_CATEGORY_LABELS,
  resolveModuleDatasheetUrl,
  resolveModuleReferenceUrl,
  resolveModuleSeeedUrl,
  resolveModuleWaveshareUrl,
} from '../../lib/hardwareModules';
import type { HardwareModuleSpec } from '../../lib/hardwareModules';

interface ModuleDatasheetCardModalProps {
  module: HardwareModuleSpec | null;
  open: boolean;
  onClose: () => void;
  onInsertBlock?: (blockType: string, module: HardwareModuleSpec) => void;
  onInsertToSchematic?: (module: HardwareModuleSpec) => void;
}

export const ModuleDatasheetCardModal: React.FC<ModuleDatasheetCardModalProps> = ({
  module,
  open,
  onClose,
  onInsertBlock,
  onInsertToSchematic,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  if (!module) return null;

  const pinColorByRole = (role: string) => {
    switch (role) {
      case 'vcc':
        return '#EF4444';
      case 'gnd':
        return '#94A3B8';
      case 'sda':
      case 'scl':
        return '#FF00E5';
      case 'pwm':
        return '#F59E0B';
      case 'analog':
        return '#22C55E';
      case 'spi':
      case 'uart':
        return '#38BDF8';
      default:
        return '#00F5D4';
    }
  };

  const primaryBlock = module.associatedBlockTypes[0];
  const referenceUrl = resolveModuleReferenceUrl(module);
  const waveshareUrl = resolveModuleWaveshareUrl(module);
  const seeedUrl = resolveModuleSeeedUrl(module);
  const datasheetUrl = resolveModuleDatasheetUrl(module);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.3rem',
              bgcolor: `${module.color}22`,
              border: `1.5px solid ${module.color}`,
              flexShrink: 0,
            }}
          >
            {module.badgeIcon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" fontWeight={800} lineHeight={1.2} noWrap>
              {module.name}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.4, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label={MODULE_CATEGORY_LABELS[module.category]}
                sx={{
                  height: 20,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  bgcolor: `${module.color}22`,
                  color: isDark ? '#F0FDFB' : '#0F172A',
                  border: `1px solid ${module.color}66`,
                }}
              />
              {module.isCustom && (
                <Chip size="small" color="secondary" label="Personalizado (Admin)" sx={{ height: 20, fontSize: '0.68rem' }} />
              )}
              <Chip
                size="small"
                variant="outlined"
                label={`BOM est. $${module.unitCostUsd.toFixed(2)} USD`}
                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
              />
            </Box>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {module.description}
        </Typography>

        {/* Barra destacada de redirección a Wiki Real, Imágenes y Datasheet */}
        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            borderRadius: 2.5,
            borderColor: 'rgba(0, 245, 212, 0.45)',
            background: isDark
              ? 'linear-gradient(135deg, rgba(4, 37, 37, 0.92) 0%, rgba(7, 48, 56, 0.86) 100%)'
              : 'linear-gradient(135deg, #ECFEFF 0%, #F0FDFA 100%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.15,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            <Box>
              <Typography variant="caption" fontWeight={800} color="primary" sx={{ display: 'block' }}>
                Documentación Oficial, Fotos Reales y Hoja de Datos
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Abre la ficha real del fabricante o busca este módulo en catálogos técnicos en una pestaña nueva.
              </Typography>
            </Box>

            <Button
              component="a"
              href={referenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="contained"
              size="small"
              endIcon={<OpenInNewRoundedIcon />}
              sx={{
                fontWeight: 800,
                px: 2,
                py: 0.85,
                borderRadius: 2,
                background: 'linear-gradient(90deg, #00F5D4 0%, #00D4FF 100%)',
                color: '#031C1D',
                boxShadow: '0 0 16px rgba(0, 245, 212, 0.38)',
                '&:hover': {
                  background: 'linear-gradient(90deg, #2DD4BF 0%, #38BDF8 100%)',
                  boxShadow: '0 0 22px rgba(0, 245, 212, 0.55)',
                },
              }}
            >
              Ver Imagen Real, Wiki y Datasheet
            </Button>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Button
              component="a"
              href={waveshareUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="outlined"
              color="primary"
              startIcon={<PublicRoundedIcon sx={{ fontSize: 15 }} />}
              endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 14 }} />}
              sx={{ fontSize: '0.73rem', fontWeight: 700, py: 0.35 }}
            >
              Waveshare Wiki
            </Button>
            <Button
              component="a"
              href={seeedUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="outlined"
              color="success"
              startIcon={<PublicRoundedIcon sx={{ fontSize: 15 }} />}
              endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 14 }} />}
              sx={{ fontSize: '0.73rem', fontWeight: 700, py: 0.35 }}
            >
              Seeed Studio
            </Button>
            <Button
              component="a"
              href={datasheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={<DescriptionRoundedIcon sx={{ fontSize: 15 }} />}
              endIcon={<OpenInNewRoundedIcon sx={{ fontSize: 14 }} />}
              sx={{ fontSize: '0.73rem', fontWeight: 700, py: 0.35 }}
            >
              Hoja de Datos (Datasheet)
            </Button>
          </Box>
        </Paper>

        {/* Resumen Eléctrico + Diagrama de Pines SVG */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={7}>
            <Paper
              variant="outlined"
              sx={{
                p: 1.75,
                borderRadius: 2.5,
                height: '100%',
                borderColor: 'rgba(0, 245, 212, 0.28)',
                bgcolor: isDark ? 'rgba(3, 28, 29, 0.75)' : 'rgba(240, 253, 250, 0.6)',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
              }}
            >
              <Typography variant="subtitle2" fontWeight={800} color="primary">
                Especificaciones Técnicas Clave
              </Typography>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Chip
                  size="small"
                  icon={<BoltRoundedIcon />}
                  label={`Voltaje: ${module.voltageRange}`}
                  color="warning"
                  variant="outlined"
                  sx={{ fontWeight: 700 }}
                />
                <Chip
                  size="small"
                  icon={<CableRoundedIcon />}
                  label={`Interfaz: ${module.interfaceType}`}
                  color="primary"
                  variant="outlined"
                  sx={{ fontWeight: 700 }}
                />
              </Box>

              <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {module.keySpecs.length > 0 ? (
                  module.keySpecs.map((spec, idx) => (
                    <Typography key={idx} component="li" variant="caption" sx={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                      {spec}
                    </Typography>
                  ))
                ) : (
                  <Typography component="li" variant="caption" color="text.secondary">
                    Sin especificaciones adicionales registradas.
                  </Typography>
                )}
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} md={5}>
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                borderRadius: 2.5,
                height: '100%',
                borderColor: `${module.color}55`,
                bgcolor: isDark ? '#021517' : '#0F172A',
                color: '#E2E8F0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4', mb: 0.5 }}>
                Diagrama de Pines ({module.pins.length})
              </Typography>
              <svg
                viewBox={`0 0 ${module.width + 80} ${module.height + 24}`}
                width="100%"
                style={{ maxHeight: 148, display: 'block' }}
                role="img"
                aria-label={`Pines de ${module.name}`}
              >
                <g transform="translate(40, 12)">
                  <rect
                    width={module.width}
                    height={module.height}
                    rx={10}
                    fill="#08282D"
                    stroke={module.color}
                    strokeWidth="2"
                  />
                  <rect width={module.width} height={22} rx={8} fill={`${module.color}33`} />
                  <text
                    x={module.width / 2}
                    y={15}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="9.5"
                    fontWeight="800"
                  >
                    {module.shortLabel}
                  </text>
                  {module.pins.map((pin) => {
                    const isLeft = pin.dx === 0;
                    const pColor = pinColorByRole(pin.role);
                    return (
                      <g key={pin.id}>
                        <line
                          x1={isLeft ? -16 : module.width}
                          y1={pin.dy}
                          x2={isLeft ? 0 : module.width + 16}
                          y2={pin.dy}
                          stroke={pColor}
                          strokeWidth="2.2"
                        />
                        <circle
                          cx={pin.dx}
                          cy={pin.dy}
                          r={4.5}
                          fill={pColor}
                          stroke="#021517"
                          strokeWidth="1.5"
                        />
                        <text
                          x={isLeft ? 9 : module.width - 9}
                          y={pin.dy + 3}
                          textAnchor={isLeft ? 'start' : 'end'}
                          fill="#E2E8F0"
                          fontSize="8.2"
                          fontWeight="700"
                        >
                          {pin.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            </Paper>
          </Grid>
        </Grid>

        {/* Ventajas vs Desventajas */}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <Paper
              variant="outlined"
              sx={{
                p: 1.75,
                borderRadius: 2.5,
                height: '100%',
                borderColor: 'rgba(16, 185, 129, 0.5)',
                bgcolor: isDark ? 'rgba(16, 185, 129, 0.10)' : 'rgba(16, 185, 129, 0.06)',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1 }}>
                <CheckCircleOutlineRoundedIcon sx={{ color: '#10B981', fontSize: 19 }} />
                <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#10B981' }}>
                  Ventajas Técnicas
                </Typography>
              </Box>
              <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                {module.advantages.map((adv, idx) => (
                  <Typography key={idx} component="li" variant="caption" sx={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                    {adv}
                  </Typography>
                ))}
              </Box>
            </Paper>
          </Grid>

          <Grid item xs={12} sm={6}>
            <Paper
              variant="outlined"
              sx={{
                p: 1.75,
                borderRadius: 2.5,
                height: '100%',
                borderColor: 'rgba(245, 158, 11, 0.55)',
                bgcolor: isDark ? 'rgba(245, 158, 11, 0.10)' : 'rgba(245, 158, 11, 0.07)',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1 }}>
                <WarningAmberRoundedIcon sx={{ color: '#F59E0B', fontSize: 19 }} />
                <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#F59E0B' }}>
                  Desventajas y Precauciones
                </Typography>
              </Box>
              <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'flex', flexDirection: 'column', gap: 0.6 }}>
                {module.disadvantages.map((dis, idx) => (
                  <Typography key={idx} component="li" variant="caption" sx={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                    {dis}
                  </Typography>
                ))}
              </Box>
            </Paper>
          </Grid>
        </Grid>

        {/* Compatibilidad ESP32 / ESP8266 y notas de cableado */}
        <Alert
          severity={module.esp32CompatibilityNote.includes('⚠️') ? 'warning' : 'info'}
          icon={<MemoryRoundedIcon />}
          sx={{ borderRadius: 2.5 }}
        >
          <Typography variant="caption" fontWeight={800} sx={{ display: 'block' }}>
            Compatibilidad ESP32 / ESP8266 (3.3V):
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.45 }}>
            {module.esp32CompatibilityNote}
          </Typography>
          {module.wiringNotes && (
            <>
              <Divider sx={{ my: 0.75 }} />
              <Typography variant="caption" sx={{ display: 'block' }}>
                <strong>Nota de cableado:</strong> {module.wiringNotes}
              </Typography>
            </>
          )}
        </Alert>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 1.75,
          borderTop: '1px solid',
          borderColor: 'divider',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Button onClick={onClose} color="inherit">
          Cerrar
        </Button>

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {onInsertBlock && primaryBlock && (
            <Button
              variant="contained"
              color="primary"
              startIcon={<ExtensionRoundedIcon />}
              onClick={() => {
                onInsertBlock(primaryBlock, module);
                onClose();
              }}
              sx={{ fontWeight: 700 }}
            >
              Insertar Bloque en Workspace
            </Button>
          )}
          {onInsertToSchematic && (
            <Button
              variant="contained"
              color="secondary"
              startIcon={<AccountTreeRoundedIcon />}
              onClick={() => {
                onInsertToSchematic(module);
                onClose();
              }}
              sx={{ fontWeight: 700 }}
            >
              Usar / Insertar en Esquemático
            </Button>
          )}
        </Box>
      </DialogActions>
    </Dialog>
  );
};
