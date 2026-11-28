import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { projectsApi } from '../lib/api';
import type { Project } from '../lib/api';
import { extractSchematicConnections } from '../lib/projectSync';

const DEFAULT_VELXIO_URL = import.meta.env.VITE_VELXIO_URL || 'http://localhost:8085';

export const SimulatorPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [simMode, setSimMode] = useState<'interactive' | 'velxio'>('interactive');

  // Estado del simulador interactivo integrado
  const [running, setRunning] = useState(false);
  const [ledOn, setLedOn] = useState(false);
  const [distanceCm, setDistanceCm] = useState(35);
  const [pwmDuty, setPwmDuty] = useState(50);
  const [servoAngle, setServoAngle] = useState(90);
  const [buttonPressed, setButtonPressed] = useState(false);
  const [tick, setTick] = useState(0);
  const [serialLog, setSerialLog] = useState<string[]>([
    '[Simulador MagIA-Control] Listo. Pulsa "Iniciar (Play)" para ejecutar tu proyecto.',
  ]);

  // Iframe Velxio / Wokwi
  const [iframeUrl, setIframeUrl] = useState(DEFAULT_VELXIO_URL);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;
  const detectedPins = useMemo(
    () => extractSchematicConnections(activeProject?.schematicData),
    [activeProject?.schematicData],
  );
  const ledPinLabel = detectedPins.find((c) => c.targetType === 'led')?.mcuPinLabel || 'D5';
  const servoPinLabel = detectedPins.find((c) => c.targetType === 'servo')?.mcuPinLabel || 'D14';

  useEffect(() => {
    projectsApi.list().then((list) => {
      setProjects(list);
      const qId = searchParams.get('projectId');
      if (qId && list.some((p) => p.id === qId)) setSelectedProjectId(qId);
      else if (list.length > 0) setSelectedProjectId(list[0].id);
    });
  }, [searchParams]);

  // Bucle de simulación en tiempo real
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setTick((t) => t + 1);
      const code = (activeProject?.codeData || '').toLowerCase();
      const usesUltrasonic = code.includes('ultrasonic') || distanceCm < 20;

      if (usesUltrasonic && distanceCm < 20) {
        setLedOn(true);
        setSerialLog((prev) => [
          ...prev.slice(-30),
          `[${new Date().toLocaleTimeString()}] ALERTA: Distancia = ${distanceCm} cm (< 20 cm) -> LED HIGH`,
        ]);
      } else {
        setLedOn((prev) => {
          const next = !prev;
          setSerialLog((logs) => [
            ...logs.slice(-30),
            `[${new Date().toLocaleTimeString()}] ${activeProject?.boardType || 'ESP32'} | GPIO LED=${next ? 'HIGH (3.3V)' : 'LOW (0V)'} | PWM=${pwmDuty}% | Servo=${servoAngle}°`,
          ]);
          return next;
        });
      }
    }, 900);

    return () => clearInterval(timer);
  }, [running, activeProject, distanceCm, pwmDuty, servoAngle]);

  const handleReset = () => {
    setRunning(false);
    setLedOn(false);
    setTick(0);
    setDistanceCm(35);
    setServoAngle(90);
    setSerialLog(['[Simulador MagIA-Control] Reiniciado (Reset hardware completo).']);
  };

  // Genera forma de onda cuadrada PWM para el osciloscopio virtual SVG
  const buildPwmPath = () => {
    const periods = 4;
    const periodW = 90;
    const highW = Math.max(4, Math.round((pwmDuty / 100) * periodW));
    const yHigh = 22;
    const yLow = 82;
    let d = `M 10 ${yLow}`;
    for (let i = 0; i < periods; i++) {
      const startX = 10 + i * periodW;
      d += ` L ${startX} ${yHigh} L ${startX + highW} ${yHigh} L ${startX + highW} ${yLow} L ${startX + periodW} ${yLow}`;
    }
    return d;
  };

  const voltageReading = running ? ((pwmDuty / 100) * (activeProject?.boardType === 'Arduino' ? 5 : 3.3)).toFixed(2) : '0.00';

  return (
    <DashboardLayout title="Simulador 3D y Laboratorio Virtual">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Barra superior de control */}
        <Paper
          sx={{
            p: 2,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 220 }}>
              <InputLabel>Proyecto en Simulación</InputLabel>
              <Select
                value={selectedProjectId}
                label="Proyecto en Simulación"
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  setSearchParams({ projectId: e.target.value });
                }}
              >
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name} ({p.boardType})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Chip
              label={running ? `EN EJECUCIÓN · Tick #${tick}` : 'EN PAUSA'}
              color={running ? 'success' : 'default'}
              size="small"
              sx={{ fontWeight: 800 }}
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              color={running ? 'warning' : 'success'}
              startIcon={running ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
              onClick={() => setRunning((r) => !r)}
            >
              {running ? 'Pausar' : 'Play'}
            </Button>
            <Button variant="outlined" startIcon={<RestartAltRoundedIcon />} onClick={handleReset}>
              Reset
            </Button>
            <Button
              variant="contained"
              color="secondary"
              startIcon={<AutoAwesomeRoundedIcon />}
              onClick={() =>
                navigate(
                  `/chat-ia?projectId=${activeProject?.id || ''}&prompt=${encodeURIComponent(
                    `Explícame en tiempo real qué está ocurriendo en la simulación de mi ${activeProject?.boardType || 'ESP32'} con LED=${ledOn ? 'ON' : 'OFF'}, distancia=${distanceCm}cm y PWM=${pwmDuty}%.`,
                  )}`,
                )
              }
            >
              Explicar con MagIA
            </Button>
          </Box>
        </Paper>

        {/* Selector de Motor de Simulación */}
        <Paper sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Tabs value={simMode} onChange={(_, v) => setSimMode(v)} sx={{ px: 2 }}>
            <Tab value="interactive" label="Simulador Interactivo Integrado + Osciloscopio" />
            <Tab value="velxio" label="Iframe Velxio (Docker) / Wokwi + SimulIDE & KiCad" />
          </Tabs>
        </Paper>

        {simMode === 'interactive' ? (
          <Grid container spacing={2.5}>
            {/* Banco Virtual Interactivo */}
            <Grid item xs={12} lg={7}>
              <Paper
                sx={{
                  p: 3,
                  borderRadius: 3.5,
                  border: '1px solid rgba(0, 212, 255, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2.5,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="h6" fontWeight={800}>
                    Placa Virtual: {activeProject?.boardType || 'ESP32'} — {activeProject?.name || 'Demo'}
                  </Typography>
                  {detectedPins.length > 0 && (
                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                      {detectedPins.map((c) => (
                        <Chip
                          key={`${c.mcuPinId}-${c.targetCompId}`}
                          size="small"
                          label={`${c.mcuPinLabel} → ${c.targetLabel}`}
                          color="primary"
                          variant="outlined"
                        />
                      ))}
                    </Box>
                  )}
                </Box>

                {/* Escena SVG Interactiva: Microcontrolador + LED + Servo */}
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 3,
                    backgroundColor: '#070D20',
                    border: '1px solid rgba(0, 212, 255, 0.2)',
                  }}
                >
                  <svg width="100%" viewBox="0 0 640 220">
                    {/* Placa MCU */}
                    <rect x="24" y="30" width="190" height="150" rx="14" fill="#121C3B" stroke="#00D4FF" strokeWidth="2.5" />
                    <rect x="75" y="75" width="85" height="60" rx="6" fill="#1E293B" stroke="#94A3B8" />
                    <text x="118" y="109" textAnchor="middle" fill="#00D4FF" fontSize="13" fontWeight="800">
                      {activeProject?.boardType || 'ESP32'}
                    </text>
                    <circle cx="55" cy="55" r="6" fill={running ? '#10B981' : '#475569'} />
                    <text x="68" y="59" fill="#94A3B8" fontSize="10">PWR</text>

                    {/* Cables */}
                    <path d="M 214 80 L 295 80" stroke="#00D4FF" strokeWidth="3" />
                    <text x="252" y="72" textAnchor="middle" fill="#00D4FF" fontSize="9.5" fontWeight="800">{ledPinLabel}</text>
                    <path d="M 214 140 L 460 140" stroke="#FF00E5" strokeWidth="3" />
                    <text x="340" y="132" textAnchor="middle" fill="#FF00E5" fontSize="9.5" fontWeight="800">{servoPinLabel} (PWM)</text>

                    {/* LED Virtual animado */}
                    <g transform="translate(300, 45)">
                      <rect width="120" height="80" rx="10" fill="#0F172A" stroke="#334155" />
                      <circle
                        cx="60"
                        cy="36"
                        r="18"
                        fill={ledOn ? '#00D4FF' : '#1E293B'}
                        stroke="#00D4FF"
                        strokeWidth="2"
                        style={{ filter: ledOn ? 'drop-shadow(0 0 14px #00D4FF)' : 'none' }}
                      />
                      <text x="60" y="70" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="700">
                        LED: {ledOn ? 'ENCENDIDO' : 'APAGADO'}
                      </text>
                    </g>

                    {/* Servo Virtual rotatorio */}
                    <g transform="translate(465, 45)">
                      <rect width="145" height="130" rx="10" fill="#0F172A" stroke="#FF00E5" />
                      <circle cx="72" cy="62" r="32" fill="#1E293B" stroke="#FF00E5" strokeWidth="2" />
                      <line
                        x1="72"
                        y1="62"
                        x2={72 + 28 * Math.cos(((servoAngle - 180) * Math.PI) / 180)}
                        y2={62 + 28 * Math.sin(((servoAngle - 180) * Math.PI) / 180)}
                        stroke="#00D4FF"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      <circle cx="72" cy="62" r="5" fill="#FF00E5" />
                      <text x="72" y="114" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="700">
                        Servo: {servoAngle}°
                      </text>
                    </g>
                  </svg>
                </Box>

                {/* Controles Interactivos de Sensores Virtuales */}
                <Grid container spacing={2.5}>
                  <Grid item xs={12} sm={4}>
                    <Typography variant="caption" fontWeight={700}>
                      Ultrasónico HC-SR04: {distanceCm} cm
                    </Typography>
                    <Slider
                      value={distanceCm}
                      min={2}
                      max={120}
                      onChange={(_, v) => setDistanceCm(v as number)}
                      color={distanceCm < 20 ? 'secondary' : 'primary'}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <Typography variant="caption" fontWeight={700}>
                      Señal PWM (Duty Cycle): {pwmDuty}%
                    </Typography>
                    <Slider
                      value={pwmDuty}
                      min={5}
                      max={95}
                      onChange={(_, v) => setPwmDuty(v as number)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <Typography variant="caption" fontWeight={700}>
                      Ángulo Servomotor: {servoAngle}°
                    </Typography>
                    <Slider
                      value={servoAngle}
                      min={0}
                      max={180}
                      onChange={(_, v) => setServoAngle(v as number)}
                      color="secondary"
                    />
                  </Grid>
                </Grid>

                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    variant={buttonPressed ? 'contained' : 'outlined'}
                    color="secondary"
                    onMouseDown={() => {
                      setButtonPressed(true);
                      setSerialLog((p) => [...p.slice(-30), '[Entrada] Pulsador D4 -> PRESIONADO (HIGH)']);
                    }}
                    onMouseUp={() => setButtonPressed(false)}
                  >
                    Mantener Pulsador Virtual (D4)
                  </Button>
                  <Chip label={`Multímetro Virtual: ${voltageReading} V DC`} color="primary" variant="outlined" />
                </Box>
              </Paper>
            </Grid>

            {/* Osciloscopio Virtual + Monitor Serial */}
            <Grid item xs={12} lg={5}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, height: '100%' }}>
                <Paper sx={{ p: 2.5, borderRadius: 3.5, backgroundColor: '#070D20', border: '1px solid rgba(0,212,255,0.25)' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="subtitle2" fontWeight={800} color="#00D4FF">
                      Osciloscopio Virtual (Canal 1 — PWM)
                    </Typography>
                    <Typography variant="caption" color="#FF00E5" fontWeight={700}>
                      1 kHz · {voltageReading}V avg
                    </Typography>
                  </Box>
                  <svg width="100%" height="105" viewBox="0 0 380 105">
                    <rect width="380" height="105" rx="8" fill="#040814" />
                    <line x1="0" y1="52" x2="380" y2="52" stroke="rgba(0,212,255,0.18)" strokeDasharray="4" />
                    <path
                      d={buildPwmPath()}
                      fill="none"
                      stroke={running ? '#00D4FF' : '#475569'}
                      strokeWidth="2.5"
                    />
                  </svg>
                </Paper>

                <Paper
                  sx={{
                    p: 2.5,
                    borderRadius: 3.5,
                    backgroundColor: '#070D20',
                    color: '#E2E8F0',
                    border: '1px solid rgba(255,0,229,0.25)',
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <TerminalRoundedIcon sx={{ color: '#FF00E5', fontSize: 18 }} />
                    <Typography variant="subtitle2" fontWeight={800}>
                      Consola Serial de Simulación
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      flexGrow: 1,
                      maxHeight: 220,
                      overflowY: 'auto',
                      fontFamily: 'monospace',
                      fontSize: '0.78rem',
                      lineHeight: 1.6,
                      color: '#38BDF8',
                    }}
                  >
                    {serialLog.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </Box>
                </Paper>
              </Box>
            </Grid>
          </Grid>
        ) : (
          <Paper sx={{ p: 3, borderRadius: 3.5, border: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                size="small"
                label="URL de Simulador Velxio (Docker) o Wokwi Embed"
                value={iframeUrl}
                onChange={(e) => setIframeUrl(e.target.value)}
                sx={{ flexGrow: 1, minWidth: 280 }}
              />
              <Button size="small" variant="outlined" onClick={() => setIframeUrl(DEFAULT_VELXIO_URL)}>
                Velxio Local (:8085)
              </Button>
              <Button
                size="small"
                variant="outlined"
                endIcon={<OpenInNewRoundedIcon />}
                href="https://wokwi.com/projects/new/esp32"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir Wokwi
              </Button>
              <Button
                size="small"
                variant="outlined"
                endIcon={<OpenInNewRoundedIcon />}
                href="https://simulide.com/p/"
                target="_blank"
                rel="noopener noreferrer"
              >
                SimulIDE
              </Button>
            </Box>

            <Alert severity="info" sx={{ mb: 2 }}>
              Para ejecutar <strong>Velxio self-hosted</strong> localmente levanta el perfil Docker:{' '}
              <code>docker compose --profile simulador up -d</code> (puerto <code>8085</code>).
            </Alert>

            <Box
              sx={{
                width: '100%',
                height: 480,
                borderRadius: 2.5,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: 'divider',
                backgroundColor: '#070D20',
              }}
            >
              <iframe
                title="Simulador Velxio MagIA-Control"
                src={iframeUrl}
                style={{ width: '100%', height: '100%', border: 'none' }}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              />
            </Box>
          </Paper>
        )}
      </Box>
    </DashboardLayout>
  );
};
