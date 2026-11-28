import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Slider,
  Typography,
} from '@mui/material';
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded';
import type { PedagogyTier } from '../../lib/adaptivePedagogy';
import { PEDAGOGY_TIER_META } from '../../lib/adaptivePedagogy';
import { soundFx } from '../../lib/soundFx';
import { CreativeLabWorkbench } from './CreativeLabWorkbench';

interface VisionRoboticArmLabProps {
  pedagogyTier?: PedagogyTier;
  onMissionComplete?: () => void;
}

const TARGET_PRESETS = [
  { label: 'Cubo Cian (Izq)', x: 25, y: 38, color: '#00F5D4' },
  { label: 'Esfera Magenta (Centro)', x: 55, y: 28, color: '#FF00E5' },
  { label: 'Pieza Verde (Der)', x: 80, y: 58, color: '#00FF87' },
];

export const VisionRoboticArmLab: React.FC<VisionRoboticArmLabProps> = ({
  pedagogyTier = 'MAKER',
  onMissionComplete,
}) => {
  const meta = PEDAGOGY_TIER_META[pedagogyTier];
  const [targetX, setTargetX] = useState(55);
  const [targetY, setTargetY] = useState(34);
  const [targetColor, setTargetColor] = useState('#00F5D4');
  const [hsvThreshold, setHsvThreshold] = useState(65);
  const [calibrationOffset, setCalibrationOffset] = useState(0);
  const [faultInjected, setFaultInjected] = useState(false);
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [capturedCount, setCapturedCount] = useState(0);
  const [missionClaimed, setMissionClaimed] = useState(false);

  // Coordenadas en espacio SVG (0..360 x 0..220), base del brazo en (180, 200)
  const rawPx = 40 + (targetX / 100) * 280;
  const rawPy = 28 + (targetY / 100) * 140;

  // Falla Lab-Volt: cámara desalineada +28px en X hasta que el usuario compense calibrationOffset (-28)
  const effectiveFaultShift = faultInjected ? 28 + calibrationOffset : calibrationOffset;
  const detectedX = Math.max(30, Math.min(330, rawPx + effectiveFaultShift));
  const detectedY = rawPy;

  // Cinemática inversa analítica 2-DOF simplificada (L1 = 96, L2 = 88)
  const baseX = 180;
  const baseY = 198;
  const L1 = 96;
  const L2 = 88;
  const dx = detectedX - baseX;
  const dy = baseY - detectedY;
  const dist = Math.min(L1 + L2 - 4, Math.max(24, Math.hypot(dx, dy)));
  const cosQ2 = Math.max(-1, Math.min(1, (dist * dist - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
  const q2 = Math.acos(cosQ2);
  const baseAngle = Math.atan2(dy, dx);
  const q1 = baseAngle + Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));

  const elbowX = baseX + L1 * Math.cos(q1);
  const elbowY = baseY - L1 * Math.sin(q1);
  const tipX = elbowX + L2 * Math.cos(q1 - q2);
  const tipY = elbowY - L2 * Math.sin(q1 - q2);

  const trackingErrorPx = Math.round(Math.hypot(tipX - rawPx, tipY - rawPy));
  const isLockedOn = trackingErrorPx <= 12 && hsvThreshold >= 45 && hsvThreshold <= 85;

  const angle1Deg = Math.round((q1 * 180) / Math.PI);
  const angle2Deg = Math.round((q2 * 180) / Math.PI);

  const handleViewportClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 360;
    const clickY = ((e.clientY - rect.top) / rect.height) * 220;
    const nx = Math.max(0, Math.min(100, Math.round(((clickX - 40) / 280) * 100)));
    const ny = Math.max(0, Math.min(100, Math.round(((clickY - 28) / 140) * 100)));
    setTargetX(nx);
    setTargetY(ny);
    soundFx.playSwitchClick(true);
  };

  const handleGrab = () => {
    if (isLockedOn) {
      soundFx.playSuccessXp();
      setCapturedCount((c) => c + 1);
    } else {
      soundFx.playErrorBuzz();
    }
  };

  const missionReady = capturedCount >= 1 && isLockedOn;

  return (
    <CreativeLabWorkbench
      title="Visión por Computadora y Brazo Robótico 2-DOF"
      subtitle={
        pedagogyTier === 'EXPLORER'
          ? 'Haz clic en la cámara para mover el objeto de color y captura el objetivo con la pinza robótica.'
          : 'Detección de centroide HSV (X, Y) + Cinemática Inversa para servomotores de hombro (θ1) y codo (θ2).'
      }
      pedagogyTier={pedagogyTier}
      missionText={
        pedagogyTier === 'EXPLORER'
          ? 'Misión: Elige un objeto o haz clic en la cámara y pulsa "Capturar Objeto" cuando la mira esté en verde.'
          : 'Misión: Alinea el centroide detectado con el objeto (error ≤ 12 px, sin falla activa) y ejecuta una captura precisa.'
      }
      missionReady={missionReady}
      missionClaimed={missionClaimed}
      onClaimMission={() => {
        setMissionClaimed(true);
        onMissionComplete?.();
      }}
      faultInjected={faultInjected}
      onToggleFault={(next) => {
        setFaultInjected(next);
        if (!next) setCalibrationOffset(0);
      }}
      faultHint="La cámara tiene un desfase óptico horizontal (+28 px). Ajusta el slider de Calibración X hacia -28 px para recentrar la pinza."
      viewMode={viewMode}
      onViewModeChange={setViewMode}
    >
      <Grid container spacing={2.5} alignItems="center">
        <Grid item xs={12} md={7}>
          <Paper
            variant="outlined"
            sx={{
              p: 1.5,
              borderRadius: 3,
              backgroundColor: 'rgba(2, 18, 21, 0.85)',
              borderColor: isLockedOn ? 'rgba(0, 255, 135, 0.45)' : 'rgba(245, 158, 11, 0.45)',
            }}
          >
            <svg
              viewBox="0 0 360 220"
              width="100%"
              style={{ display: 'block', cursor: 'crosshair', borderRadius: 8 }}
              onClick={handleViewportClick}
            >
              {/* Rejilla de cámara */}
              <rect x="0" y="0" width="360" height="220" fill={viewMode === 'schematic' ? '#041216' : '#062024'} />
              {[60, 120, 180, 240, 300].map((gx) => (
                <line key={gx} x1={gx} y1="0" x2={gx} y2="220" stroke="rgba(0,245,212,0.08)" strokeWidth="1" />
              ))}
              {[55, 110, 165].map((gy) => (
                <line key={gy} x1="0" y1={gy} x2="360" y2={gy} stroke="rgba(0,245,212,0.08)" strokeWidth="1" />
              ))}

              {/* Objeto real */}
              <circle
                cx={rawPx}
                cy={rawPy}
                r="14"
                fill={viewMode === 'schematic' ? 'none' : targetColor}
                stroke={targetColor}
                strokeWidth="2.5"
                opacity="0.9"
              />
              <circle cx={rawPx} cy={rawPy} r="3" fill="#FFFFFF" />

              {/* Bounding box / centroide detectado por OpenCV/ESP32-CAM */}
              <rect
                x={detectedX - 18}
                y={detectedY - 18}
                width="36"
                height="36"
                fill="none"
                stroke={isLockedOn ? '#00FF87' : '#F59E0B'}
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
              <text x={detectedX - 18} y={detectedY - 22} fill={isLockedOn ? '#00FF87' : '#F59E0B'} fontSize="9" fontWeight="700">
                CX:{Math.round(detectedX)} CY:{Math.round(detectedY)}
              </text>

              {/* Base y eslabones del brazo robótico */}
              <rect x="148" y="196" width="64" height="16" rx="4" fill="#1E293B" stroke="#00F5D4" strokeWidth="1.5" />
              <line
                x1={baseX}
                y1={baseY}
                x2={elbowX}
                y2={elbowY}
                stroke={viewMode === 'schematic' ? '#00F5D4' : '#38BDF8'}
                strokeWidth={viewMode === 'schematic' ? '3' : '9'}
                strokeLinecap="round"
              />
              <line
                x1={elbowX}
                y1={elbowY}
                x2={tipX}
                y2={tipY}
                stroke={viewMode === 'schematic' ? '#FF00E5' : '#00F5D4'}
                strokeWidth={viewMode === 'schematic' ? '3' : '7'}
                strokeLinecap="round"
              />
              <circle cx={baseX} cy={baseY} r="7" fill="#0F172A" stroke="#00F5D4" strokeWidth="2.5" />
              <circle cx={elbowX} cy={elbowY} r="6" fill="#0F172A" stroke="#FF00E5" strokeWidth="2.5" />

              {/* Pinza (efector final) */}
              <circle cx={tipX} cy={tipY} r="6" fill={isLockedOn ? '#00FF87' : '#F59E0B'} />
            </svg>
          </Paper>
        </Grid>

        <Grid item xs={12} md={5}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                color={isLockedOn ? 'success' : 'warning'}
                label={isLockedOn ? 'Objetivo Bloqueado' : `Error: ${trackingErrorPx} px`}
                sx={{ fontWeight: 800 }}
              />
              <Chip size="small" variant="outlined" label={`Capturas: ${capturedCount}`} />
              {meta.showAdvancedControls && (
                <Chip size="small" variant="outlined" label={`θ1: ${angle1Deg}° · θ2: ${angle2Deg}°`} />
              )}
            </Box>

            <Typography variant="caption" fontWeight={800} color="text.secondary">
              Objetos de prueba (o haz clic en la cámara):
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {TARGET_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  size="small"
                  variant="outlined"
                  onClick={() => {
                    setTargetX(preset.x);
                    setTargetY(preset.y);
                    setTargetColor(preset.color);
                    soundFx.playSwitchClick(true);
                  }}
                  sx={{ borderColor: preset.color, color: preset.color, fontSize: '0.72rem' }}
                >
                  {preset.label}
                </Button>
              ))}
            </Box>

            {meta.showAdvancedControls && (
              <>
                <Box>
                  <Typography variant="caption" fontWeight={700}>
                    Umbral de Segmentación HSV: {hsvThreshold}%
                  </Typography>
                  <Slider
                    size="small"
                    value={hsvThreshold}
                    min={20}
                    max={100}
                    onChange={(_, v) => setHsvThreshold(v as number)}
                  />
                </Box>

                <Box>
                  <Typography variant="caption" fontWeight={700}>
                    Calibración Óptica X (Offset): {calibrationOffset} px
                  </Typography>
                  <Slider
                    size="small"
                    value={calibrationOffset}
                    min={-40}
                    max={40}
                    color={faultInjected ? 'secondary' : 'primary'}
                    onChange={(_, v) => setCalibrationOffset(v as number)}
                  />
                </Box>
              </>
            )}

            <Button
              variant="contained"
              color={isLockedOn ? 'success' : 'primary'}
              startIcon={<CenterFocusStrongRoundedIcon />}
              onClick={handleGrab}
            >
              Capturar Objeto con Pinza
            </Button>
          </Box>
        </Grid>
      </Grid>
    </CreativeLabWorkbench>
  );
};
