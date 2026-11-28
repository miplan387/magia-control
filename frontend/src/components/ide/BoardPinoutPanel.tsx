import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  Divider,
  IconButton,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import type { BoardPinDef, BoardProfile } from '../../lib/boardProfiles';
import type { IdeDiagnostic, PinUsage } from '../../lib/ideValidator';

interface BoardPinoutPanelProps {
  profile: BoardProfile;
  usedPins: PinUsage[];
  diagnostics: IdeDiagnostic[];
  onClose?: () => void;
  onFocusBlock?: (blockId: string) => void;
}

export const BoardPinoutPanel: React.FC<BoardPinoutPanelProps> = ({
  profile,
  usedPins,
  diagnostics,
  onClose,
  onFocusBlock,
}) => {
  const [selectedPin, setSelectedPin] = useState<BoardPinDef | null>(null);

  const leftPins = useMemo(
    () => profile.pins.filter((p) => p.side === 'left').sort((a, b) => a.pinIndex - b.pinIndex),
    [profile],
  );
  const rightPins = useMemo(
    () => profile.pins.filter((p) => p.side === 'right').sort((a, b) => a.pinIndex - b.pinIndex),
    [profile],
  );

  const usageByPin = useMemo(() => {
    const map = new Map<string, PinUsage[]>();
    for (const u of usedPins) {
      const key = u.gpio.toUpperCase();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(u);
    }
    return map;
  }, [usedPins]);

  const diagByPin = useMemo(() => {
    const map = new Map<string, IdeDiagnostic[]>();
    for (const d of diagnostics) {
      if (!d.pinGpio) continue;
      const key = d.pinGpio.toUpperCase();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(d);
    }
    return map;
  }, [diagnostics]);

  const getPinVisualState = (pin: BoardPinDef) => {
    const key = pin.gpio.toUpperCase();
    const pinDiags = diagByPin.get(key) || [];
    const pinUses = usageByPin.get(key) || [];
    const hasError = pinDiags.some((d) => d.severity === 'error');
    const hasWarn = pinDiags.some((d) => d.severity === 'warning');

    if (hasError) {
      return { color: '#EF4444', status: 'Conflicto / Error ERC', uses: pinUses, diags: pinDiags };
    }
    if (pinUses.length > 0) {
      return { color: '#00F5D4', status: `En uso: ${pinUses[0].label}`, uses: pinUses, diags: pinDiags };
    }
    if (pin.reservedBy === 'oled_i2c') {
      return { color: '#A855F7', status: 'Reservado OLED I2C', uses: pinUses, diags: pinDiags };
    }
    if (pin.capabilities.includes('power')) {
      return { color: '#DC2626', status: `Alimentación ${pin.voltage}`, uses: pinUses, diags: pinDiags };
    }
    if (pin.capabilities.includes('gnd')) {
      return { color: '#64748B', status: 'Tierra (GND)', uses: pinUses, diags: pinDiags };
    }
    if (hasWarn || pin.strapping || pin.inputOnly) {
      return {
        color: '#F59E0B',
        status: pin.inputOnly ? 'Solo Entrada (ADC)' : 'Strapping / Precaución',
        uses: pinUses,
        diags: pinDiags,
      };
    }
    return { color: '#10B981', status: 'Disponible', uses: pinUses, diags: pinDiags };
  };

  const maxRows = Math.max(leftPins.length, rightPins.length, 6);
  const rowStep = 22;
  const topOffset = profile.hasIntegratedOled ? 112 : 68;
  const svgHeight = topOffset + maxRows * rowStep + 26;
  const boardX = 112;
  const boardW = 136;

  const activeDetailPin = selectedPin || profile.pins.find((p) => usageByPin.has(p.gpio.toUpperCase())) || profile.pins[0];
  const activeDetailState = activeDetailPin ? getPinVisualState(activeDetailPin) : null;

  return (
    <Paper
      sx={{
        borderRadius: 3,
        border: '1px solid rgba(0, 245, 212, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        height: '100%',
        backgroundColor: '#041E20',
        color: '#E2E8F0',
      }}
    >
      {/* Cabecera */}
      <Box
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: '1px solid rgba(0, 245, 212, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <MemoryRoundedIcon sx={{ color: profile.accentColor, fontSize: 20 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={800} noWrap color="#FFFFFF">
              Pines del Módulo · {profile.shortName}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }} noWrap>
              {profile.mcuChip} ({profile.voltage})
            </Typography>
          </Box>
        </Box>
        {onClose && (
          <IconButton size="small" onClick={onClose} sx={{ color: '#94A3B8' }}>
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      {/* Leyenda de colores */}
      <Box
        sx={{
          px: 1.5,
          py: 0.75,
          borderBottom: '1px solid rgba(0, 245, 212, 0.12)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          fontSize: '0.7rem',
        }}
      >
        {[
          { label: 'En uso', color: '#00F5D4' },
          { label: 'Libre', color: '#10B981' },
          { label: 'OLED I2C', color: '#A855F7' },
          { label: 'Strapping/InOnly', color: '#F59E0B' },
          { label: 'Error ERC', color: '#EF4444' },
        ].map((item) => (
          <Box key={item.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: item.color }} />
            <Typography variant="caption" sx={{ color: '#CBD5E1', fontSize: '0.68rem' }}>
              {item.label}
            </Typography>
          </Box>
        ))}
      </Box>

      {/* Diagrama SVG interactivo del Pinout */}
      <Box sx={{ flexGrow: 1, overflowY: 'auto', px: 1.25, py: 1 }}>
        <svg
          viewBox={`0 0 360 ${svgHeight}`}
          width="100%"
          style={{ display: 'block', maxHeight: 370 }}
          role="img"
          aria-label={`Diagrama interactivo de pines de ${profile.name}`}
        >
          {/* Cuerpo PCB */}
          <rect
            x={boardX}
            y="18"
            width={boardW}
            height={svgHeight - 30}
            rx="12"
            fill={profile.pcbColor}
            stroke={profile.accentColor}
            strokeWidth="2"
          />

          {/* Antena Wi-Fi para ESP32 / ESP8266 */}
          {(profile.family === 'ESP32' || profile.family === 'ESP8266') && (
            <g opacity="0.85">
              <rect x={boardX + 38} y="6" width="60" height="14" rx="3" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />
              <path
                d={`M ${boardX + 46} 16 L ${boardX + 46} 9 L ${boardX + 58} 9 L ${boardX + 58} 16 L ${boardX + 70} 16 L ${boardX + 70} 9 L ${boardX + 86} 9`}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* Pantalla OLED 0.96" integrada (HW-364A) */}
          {profile.hasIntegratedOled && profile.oledConfig ? (
            <g>
              <rect
                x={boardX + 14}
                y="28"
                width={boardW - 28}
                height="62"
                rx="5"
                fill="#020B12"
                stroke="#00F5D4"
                strokeWidth="1.8"
              />
              <rect
                x={boardX + 20}
                y="34"
                width={boardW - 40}
                height="46"
                rx="2"
                fill="#031A26"
              />
              <text
                x={boardX + boardW / 2}
                y="50"
                textAnchor="middle"
                fill="#00F5D4"
                fontSize="8.5"
                fontWeight="800"
              >
                OLED 0.96" SSD1306
              </text>
              <text
                x={boardX + boardW / 2}
                y="63"
                textAnchor="middle"
                fill="#38BDF8"
                fontSize="7.5"
                fontWeight="700"
              >
                128×64 · I2C {profile.oledConfig.address}
              </text>
              <text
                x={boardX + boardW / 2}
                y="75"
                textAnchor="middle"
                fill="#A855F7"
                fontSize="7"
                fontWeight="700"
              >
                SDA:G{profile.oledConfig.sdaGpio} · SCL:G{profile.oledConfig.sclGpio}
              </text>
            </g>
          ) : (
            <g>
              <rect
                x={boardX + 26}
                y="28"
                width={boardW - 52}
                height="28"
                rx="4"
                fill="#0F172A"
                stroke="#64748B"
                strokeWidth="1"
              />
              <text
                x={boardX + boardW / 2}
                y="45"
                textAnchor="middle"
                fill="#E2E8F0"
                fontSize="8.5"
                fontWeight="800"
              >
                {profile.shortName}
              </text>
            </g>
          )}

          {/* Conector USB inferior */}
          <rect
            x={boardX + boardW / 2 - 18}
            y={svgHeight - 20}
            width="36"
            height="14"
            rx="3"
            fill="#94A3B8"
            stroke="#334155"
            strokeWidth="1.2"
          />

          {/* Pines Izquierdos */}
          {leftPins.map((pin, idx) => {
            const y = topOffset + idx * rowStep;
            const st = getPinVisualState(pin);
            const isSel = activeDetailPin?.gpio === pin.gpio;
            return (
              <g
                key={`L-${pin.gpio}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedPin(pin)}
              >
                <rect
                  x="6"
                  y={y - 8}
                  width={boardX - 16}
                  height="16"
                  rx="4"
                  fill={isSel ? `${st.color}33` : 'rgba(15,23,42,0.75)'}
                  stroke={isSel ? st.color : `${st.color}66`}
                  strokeWidth={isSel ? 1.6 : 1}
                />
                <text
                  x={boardX - 15}
                  y={y + 3}
                  textAnchor="end"
                  fill={st.uses.length > 0 ? '#00F5D4' : '#E2E8F0'}
                  fontSize="8.2"
                  fontWeight={st.uses.length > 0 || isSel ? '800' : '600'}
                >
                  {pin.shortLabel}
                </text>
                <line x1={boardX - 10} y1={y} x2={boardX} y2={y} stroke={st.color} strokeWidth="2" />
                <circle
                  cx={boardX + 6}
                  cy={y}
                  r={st.uses.length > 0 || isSel ? 5 : 4}
                  fill={st.color}
                  stroke="#021415"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {/* Pines Derechos */}
          {rightPins.map((pin, idx) => {
            const y = topOffset + idx * rowStep;
            const st = getPinVisualState(pin);
            const isSel = activeDetailPin?.gpio === pin.gpio;
            const rx = boardX + boardW;
            return (
              <g
                key={`R-${pin.gpio}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedPin(pin)}
              >
                <circle
                  cx={rx - 6}
                  cy={y}
                  r={st.uses.length > 0 || isSel ? 5 : 4}
                  fill={st.color}
                  stroke="#021415"
                  strokeWidth="1.5"
                />
                <line x1={rx} y1={y} x2={rx + 10} y2={y} stroke={st.color} strokeWidth="2" />
                <rect
                  x={rx + 10}
                  y={y - 8}
                  width={360 - (rx + 16)}
                  height="16"
                  rx="4"
                  fill={isSel ? `${st.color}33` : 'rgba(15,23,42,0.75)'}
                  stroke={isSel ? st.color : `${st.color}66`}
                  strokeWidth={isSel ? 1.6 : 1}
                />
                <text
                  x={rx + 15}
                  y={y + 3}
                  textAnchor="start"
                  fill={st.uses.length > 0 ? '#00F5D4' : '#E2E8F0'}
                  fontSize="8.2"
                  fontWeight={st.uses.length > 0 || isSel ? '800' : '600'}
                >
                  {pin.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Tarjeta de detalle del pin seleccionado */}
        {activeDetailPin && activeDetailState && (
          <Box
            sx={{
              mt: 1,
              p: 1.25,
              borderRadius: 2,
              bgcolor: 'rgba(2, 20, 22, 0.85)',
              border: `1px solid ${activeDetailState.color}66`,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Typography variant="caption" fontWeight={800} sx={{ color: '#FFFFFF' }}>
                {activeDetailPin.label}
              </Typography>
              <Chip
                size="small"
                label={activeDetailState.status}
                sx={{
                  height: 20,
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  bgcolor: `${activeDetailState.color}25`,
                  color: activeDetailState.color,
                }}
              />
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
              {activeDetailPin.capabilities.map((cap) => (
                <Chip
                  key={cap}
                  size="small"
                  label={cap.toUpperCase()}
                  variant="outlined"
                  sx={{ height: 18, fontSize: '0.64rem', color: '#CBD5E1', borderColor: 'rgba(148,163,184,0.35)' }}
                />
              ))}
              <Chip
                size="small"
                label={activeDetailPin.voltage}
                sx={{ height: 18, fontSize: '0.64rem', bgcolor: 'rgba(0,212,255,0.12)', color: '#00D4FF' }}
              />
            </Box>
            {activeDetailPin.notes && (
              <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: '#94A3B8' }}>
                {activeDetailPin.notes}
              </Typography>
            )}
          </Box>
        )}

        <Divider sx={{ my: 1.25, borderColor: 'rgba(0, 245, 212, 0.16)' }} />

        {/* Resumen de Diagnóstico ERC en vivo */}
        <Box>
          <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4', display: 'block', mb: 0.75 }}>
            🛡️ Diagnóstico Eléctrico y Lógico (ERC)
          </Typography>
          {diagnostics.length === 0 ? (
            <Alert
              severity="success"
              icon={<CheckCircleOutlineRoundedIcon fontSize="small" />}
              sx={{
                py: 0.25,
                fontSize: '0.74rem',
                bgcolor: 'rgba(16, 185, 129, 0.12)',
                color: '#A7F3D0',
                '& .MuiAlert-icon': { color: '#10B981' },
              }}
            >
              Sin conflictos eléctricos ni errores de pinout en {profile.shortName}.
            </Alert>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {diagnostics.map((d) => (
                <Tooltip
                  key={d.id}
                  title={d.blockId ? 'Clic para ubicar el bloque causante' : ''}
                  arrow
                >
                  <Box
                    onClick={() => d.blockId && onFocusBlock?.(d.blockId)}
                    sx={{
                      p: 1,
                      borderRadius: 1.75,
                      border: '1px solid',
                      borderColor: d.severity === 'error' ? 'rgba(239,68,68,0.6)' : 'rgba(245,158,11,0.5)',
                      bgcolor:
                        d.severity === 'error'
                          ? 'rgba(239, 68, 68, 0.12)'
                          : 'rgba(245, 158, 11, 0.12)',
                      cursor: d.blockId ? 'pointer' : 'default',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 0.75,
                    }}
                  >
                    {d.severity === 'error' ? (
                      <ErrorOutlineRoundedIcon sx={{ fontSize: 16, color: '#EF4444', mt: 0.2 }} />
                    ) : (
                      <WarningAmberRoundedIcon sx={{ fontSize: 16, color: '#F59E0B', mt: 0.2 }} />
                    )}
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" fontWeight={800} sx={{ color: '#FFFFFF', display: 'block' }}>
                        {d.title}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#CBD5E1', fontSize: '0.7rem', lineHeight: 1.35 }}>
                        {d.message}
                      </Typography>
                    </Box>
                  </Box>
                </Tooltip>
              ))}
            </Box>
          )}
        </Box>
      </Box>
    </Paper>
  );
};
