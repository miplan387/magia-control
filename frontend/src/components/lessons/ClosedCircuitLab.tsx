import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import PowerSettingsNewRoundedIcon from '@mui/icons-material/PowerSettingsNewRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import { soundFx } from '../../lib/soundFx';

type ElementKey = 'voltage' | 'current' | 'resistor' | 'load' | 'switch';
type LoadKind = 'led_red' | 'led_cyan' | 'bulb';
type OhmTarget = 'V' | 'I' | 'R';

const RESISTOR_DIGIT_COLORS = [
  '#111827', // 0 Negro
  '#92400E', // 1 Marrón
  '#EF4444', // 2 Rojo
  '#F97316', // 3 Naranja
  '#EAB308', // 4 Amarillo
  '#22C55E', // 5 Verde
  '#3B82F6', // 6 Azul
  '#A855F7', // 7 Violeta
  '#6B7280', // 8 Gris
  '#F8FAFC', // 9 Blanco
];

function getResistorBands(ohms: number): [string, string, string, string] {
  if (ohms <= 0) return ['#334155', '#334155', '#334155', '#F59E0B'];
  const rounded = Math.max(10, Math.round(ohms));
  const str = String(rounded);
  const d1 = Number(str[0]) || 0;
  const d2 = Number(str[1]) || 0;
  const zeros = Math.max(0, Math.min(6, str.length - 2));
  return [
    RESISTOR_DIGIT_COLORS[d1],
    RESISTOR_DIGIT_COLORS[d2],
    RESISTOR_DIGIT_COLORS[zeros],
    '#F59E0B', // Dorado ±5%
  ];
}

const LOADS: Record<
  LoadKind,
  { label: string; vf: number; color: string; maxMa: number; safeMin: number; safeMax: number }
> = {
  led_red: { label: 'LED Rojo (2.0V)', vf: 2.0, color: '#FF3B5C', maxMa: 30, safeMin: 12, safeMax: 24 },
  led_cyan: { label: 'LED Cian (3.0V)', vf: 3.0, color: '#00D4FF', maxMa: 30, safeMin: 12, safeMax: 24 },
  bulb: { label: 'Bombilla Mini (1.2V)', vf: 1.2, color: '#FACC15', maxMa: 80, safeMin: 18, safeMax: 65 },
};

interface ClosedCircuitLabProps {
  onMissionComplete?: () => void;
}

export const ClosedCircuitLab: React.FC<ClosedCircuitLabProps> = ({ onMissionComplete }) => {
  const [viewMode, setViewMode] = useState<'realistic' | 'schematic'>('realistic');
  const [switchClosed, setSwitchClosed] = useState<boolean>(true);
  const [voltage, setVoltage] = useState<number>(5);
  const [resistance, setResistance] = useState<number>(220);
  const [loadKind, setLoadKind] = useState<LoadKind>('led_cyan');
  const [focusedElement, setFocusedElement] = useState<ElementKey>('voltage');
  const [ohmTarget, setOhmTarget] = useState<OhmTarget>('I');
  const [missionClaimed, setMissionClaimed] = useState(false);

  const load = LOADS[loadKind];

  // Cálculo físico real del circuito
  const physics = useMemo(() => {
    if (!switchClosed) {
      return {
        currentMa: 0,
        vResistor: 0,
        vLoad: 0,
        powerMw: 0,
        status: 'open' as const,
        brightness: 0,
      };
    }

    if (voltage < load.vf) {
      return {
        currentMa: 0,
        vResistor: 0,
        vLoad: voltage,
        powerMw: 0,
        status: 'undervoltage' as const,
        brightness: 0,
      };
    }

    const effectiveR = Math.max(1, resistance);
    const vDrop = voltage - load.vf;
    const currentA = vDrop / effectiveR;
    const currentMa = Number((currentA * 1000).toFixed(1));
    const powerMw = Number((voltage * currentMa).toFixed(1));

    if (resistance === 0 || currentMa > load.maxMa) {
      return {
        currentMa: resistance === 0 ? 450 : currentMa,
        vResistor: vDrop,
        vLoad: load.vf,
        powerMw: resistance === 0 ? voltage * 450 : powerMw,
        status: 'burned' as const,
        brightness: 1,
      };
    }

    if (currentMa >= load.safeMin && currentMa <= load.safeMax) {
      return {
        currentMa,
        vResistor: Number(vDrop.toFixed(2)),
        vLoad: load.vf,
        powerMw,
        status: 'optimal' as const,
        brightness: Math.min(1, 0.45 + (currentMa / load.safeMax) * 0.55),
      };
    }

    return {
      currentMa,
      vResistor: Number(vDrop.toFixed(2)),
      vLoad: load.vf,
      powerMw,
      status: currentMa < load.safeMin ? ('dim' as const) : ('high' as const),
      brightness: Math.min(1, Math.max(0.15, currentMa / load.safeMax)),
    };
  }, [switchClosed, voltage, resistance, load]);

  const bands = useMemo(() => getResistorBands(resistance), [resistance]);

  // Velocidad de animación de electrones inversamente proporcional a la corriente
  const flowDurationSec = useMemo(() => {
    if (!switchClosed || physics.currentMa <= 0.1 || physics.status === 'burned') return 0;
    const clamped = Math.min(60, Math.max(2, physics.currentMa));
    return Number((6.5 / Math.sqrt(clamped)).toFixed(2));
  }, [switchClosed, physics.currentMa, physics.status]);

  const missionAchieved = switchClosed && physics.status === 'optimal';

  const handleClaimMission = () => {
    if (!missionClaimed) {
      setMissionClaimed(true);
      soundFx.playFanfare();
      onMissionComplete?.();
    }
  };

  const ELEMENT_INFO: Record<
    ElementKey,
    { title: string; badge: string; color: string; analogy: string; liveValue: string; tip: string }
  > = {
    voltage: {
      title: 'Voltaje / Fuente (V)',
      badge: 'La Presión Eléctrica',
      color: '#EF4444',
      analogy:
        'Es como la bomba de agua o la altura de un tanque: cuanto mayor es el voltaje, con más fuerza empuja a los electrones por el circuito.',
      liveValue: `${voltage.toFixed(1)} V DC`,
      tip: 'Prueba subir el deslizador de Voltaje y verás cómo los electrones aceleran al instante.',
    },
    current: {
      title: 'Corriente Eléctrica (I)',
      badge: 'El Flujo de Electrones',
      color: '#00D4FF',
      analogy:
        'Es la cantidad de agua (electrones) que pasa por un punto del cable cada segundo. Se mide en Amperios (A) o miliamperios (mA).',
      liveValue: `${physics.currentMa} mA`,
      tip: 'Los puntos azules brillantes muestran el flujo: si abres el interruptor, ¡el flujo se frena en seco!',
    },
    resistor: {
      title: 'Resistencia (R)',
      badge: 'El Freno Protector',
      color: '#F59E0B',
      analogy:
        'Es como estrechar una manguera: limita cuánta corriente pasa para proteger componentes delicados como un LED.',
      liveValue: `${resistance} Ω (Caída: ${physics.vResistor} V)`,
      tip: 'Observa cómo cambian las bandas de color reales al mover la resistencia. ¡Nunca la pongas en 0 Ω con un LED!',
    },
    load: {
      title: `Carga (${load.label})`,
      badge: 'Quien Hace el Trabajo',
      color: '#FF00E5',
      analogy:
        'Es el componente que aprovecha la energía eléctrica y la convierte en luz, calor, sonido o movimiento.',
      liveValue: `Vf = ${load.vf} V · Potencia = ${physics.powerMw} mW`,
      tip: 'Cambia entre LED Cian, LED Rojo o Bombilla y observa cómo cambia la corriente necesaria.',
    },
    switch: {
      title: 'Interruptor (Circuito Abierto / Cerrado)',
      badge: 'El Puente de Control',
      color: '#10B981',
      analogy:
        'Un puente levadizo: cuando está cerrado los electrones cruzan sin problema; cuando se abre, el circuito se interrumpe.',
      liveValue: switchClosed ? 'CERRADO (Flujo Activo)' : 'ABIERTO (0 mA)',
      tip: 'Haz clic directamente sobre el interruptor en el dibujo para abrir o cerrar el circuito.',
    },
  };

  const activeInfo = ELEMENT_INFO[focusedElement];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* CSS keyframes para flujo suave de electrones y chispas */}
      <style>{`
        @keyframes magiaElectronFlow {
          from { stroke-dashoffset: 48; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes magiaPulseBurn {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.12); }
        }
      `}</style>

      {/* Cabecera de controles rápidos del laboratorio */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Chip
            icon={<BoltRoundedIcon />}
            label="Laboratorio Vivo Interactivo"
            color="primary"
            sx={{ fontWeight: 800 }}
          />
          <ToggleButtonGroup
            size="small"
            exclusive
            value={viewMode}
            onChange={(_, v) => v && setViewMode(v)}
            color="secondary"
          >
            <ToggleButton value="realistic" sx={{ fontWeight: 700, px: 1.5 }}>
              <VisibilityRoundedIcon sx={{ fontSize: 16, mr: 0.6 }} />
              Vista Realista
            </ToggleButton>
            <ToggleButton value="schematic" sx={{ fontWeight: 700, px: 1.5 }}>
              <AccountTreeRoundedIcon sx={{ fontSize: 16, mr: 0.6 }} />
              Vista Esquemática
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <ToggleButtonGroup
          size="small"
          exclusive
          value={loadKind}
          onChange={(_, v) => v && setLoadKind(v)}
          color="primary"
        >
          <ToggleButton value="led_cyan" sx={{ fontWeight: 700 }}>LED Cian</ToggleButton>
          <ToggleButton value="led_red" sx={{ fontWeight: 700 }}>LED Rojo</ToggleButton>
          <ToggleButton value="bulb" sx={{ fontWeight: 700 }}>Bombilla</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Misión Interactiva estilo Brilliant / Duolingo */}
      <Alert
        severity={
          physics.status === 'burned'
            ? 'error'
            : missionAchieved
              ? 'success'
              : 'info'
        }
        icon={
          physics.status === 'burned' ? (
            <WarningAmberRoundedIcon />
          ) : missionAchieved ? (
            <EmojiEventsRoundedIcon />
          ) : (
            <AutoAwesomeRoundedIcon />
          )
        }
        action={
          missionAchieved && !missionClaimed ? (
            <Button size="small" variant="contained" color="success" onClick={handleClaimMission}>
              Reclamar +20 XP
            </Button>
          ) : missionClaimed ? (
            <Chip icon={<CheckCircleRoundedIcon />} label="¡Misión Completada!" color="success" size="small" />
          ) : undefined
        }
        sx={{ borderRadius: 3 }}
      >
        {physics.status === 'burned' ? (
          <>
            <strong>¡SOBRECARGA ({physics.currentMa} mA)!</strong> Demasiada corriente quemó tu{' '}
            {load.label}. Sube la <strong>Resistencia (Ω)</strong> o baja el <strong>Voltaje</strong> para rescatarlo.
          </>
        ) : missionAchieved ? (
          <>
            <strong>¡Misión Lograda!</strong> Conseguiste una corriente óptima de{' '}
            <strong>{physics.currentMa} mA</strong> (zona segura {load.safeMin}–{load.safeMax} mA). ¡Tu circuito brilla perfecto y seguro!
          </>
        ) : (
          <>
            <strong>Misión Interactiva:</strong> Cierra el interruptor y ajusta el Voltaje y la
            Resistencia para lograr una corriente segura entre <strong>{load.safeMin} mA y {load.safeMax} mA</strong> sin quemar la carga.
          </>
        )}
      </Alert>

      {/* Escenario Principal: Circuito SVG Colorido Animado + Tarjeta del Elemento */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={8}>
          <Paper
            sx={{
              p: 2,
              borderRadius: 4,
              background:
                'radial-gradient(circle at 50% 45%, #16244D 0%, #0A1128 70%, #060B1A 100%)',
              border: '2px solid',
              borderColor:
                physics.status === 'burned'
                  ? '#EF4444'
                  : missionAchieved
                    ? '#10B981'
                    : 'rgba(0, 212, 255, 0.35)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Píldoras rápidas para resaltar cada parte */}
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5, justifyContent: 'center' }}>
              {(
                [
                  { key: 'voltage', label: '1. Voltaje (V)', color: '#EF4444' },
                  { key: 'switch', label: '2. Interruptor', color: '#10B981' },
                  { key: 'resistor', label: '3. Resistencia (Ω)', color: '#F59E0B' },
                  { key: 'load', label: '4. Carga (LED)', color: '#FF00E5' },
                  { key: 'current', label: '5. Corriente (mA)', color: '#00D4FF' },
                ] as Array<{ key: ElementKey; label: string; color: string }>
              ).map((item) => (
                <Chip
                  key={item.key}
                  label={item.label}
                  size="small"
                  clickable
                  onClick={() => setFocusedElement(item.key)}
                  sx={{
                    fontWeight: 700,
                    fontSize: '0.73rem',
                    color: focusedElement === item.key ? '#0A1128' : '#E2E8F0',
                    backgroundColor:
                      focusedElement === item.key ? item.color : 'rgba(255,255,255,0.06)',
                    border: `1px solid ${item.color}88`,
                  }}
                />
              ))}
            </Box>

            {/* SVG INTERACTIVO DEL CIRCUITO CERRADO */}
            <svg width="100%" viewBox="0 0 720 380" style={{ display: 'block', userSelect: 'none' }}>
              <defs>
                <filter id="neonGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <radialGradient id="ledHalo">
                  <stop offset="0%" stopColor={load.color} stopOpacity={physics.brightness * 0.9} />
                  <stop offset="55%" stopColor={load.color} stopOpacity={physics.brightness * 0.3} />
                  <stop offset="100%" stopColor={load.color} stopOpacity="0" />
                </radialGradient>
                <linearGradient id="batteryBody" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1E293B" />
                  <stop offset="50%" stopColor="#0F172A" />
                  <stop offset="100%" stopColor="#334155" />
                </linearGradient>
              </defs>

              {/* Cuadrícula tecnológica sutil */}
              <g opacity="0.12" stroke="#00D4FF" strokeWidth="0.7">
                {[60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660].map((x) => (
                  <line key={`vx-${x}`} x1={x} y1="10" x2={x} y2="370" />
                ))}
                {[60, 120, 180, 240, 300].map((y) => (
                  <line key={`hy-${y}`} x1="10" y1={y} x2="710" y2={y} />
                ))}
              </g>

              {/* CABLEADO DEL CIRCUITO CERRADO */}
              {/* Rama positiva superior (rojo vibrante) */}
              <path
                d="M 115 140 L 115 72 L 220 72"
                fill="none"
                stroke="#EF4444"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Después del interruptor hasta resistencia */}
              <path
                d="M 310 72 L 395 72"
                fill="none"
                stroke={switchClosed ? '#EF4444' : '#475569'}
                strokeWidth="7"
                strokeLinecap="round"
              />
              {/* Después de resistencia hasta Carga (LED) */}
              <path
                d="M 525 72 L 605 72 L 605 145"
                fill="none"
                stroke={switchClosed ? '#F59E0B' : '#475569'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Retorno negativo inferior hacia polo (-) de batería */}
              <path
                d="M 605 245 L 605 316 L 115 316 L 115 262"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* ELECTRONES LUMINOSOS ANIMADOS (FLUJO DE CORRIENTE) */}
              {flowDurationSec > 0 && (
                <path
                  d="M 115 140 L 115 72 L 605 72 L 605 316 L 115 316 L 115 262"
                  fill="none"
                  stroke="#00F0FF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="3 21"
                  filter="url(#neonGlow)"
                  style={{
                    animation: `magiaElectronFlow ${flowDurationSec}s linear infinite`,
                    cursor: 'pointer',
                  }}
                  onClick={() => setFocusedElement('current')}
                />
              )}

              {/* Etiqueta flotante de Corriente en el cable inferior */}
              <g
                transform="translate(275, 294)"
                style={{ cursor: 'pointer' }}
                onClick={() => setFocusedElement('current')}
              >
                <rect
                  width="175"
                  height="42"
                  rx="21"
                  fill="#0A1128"
                  stroke={focusedElement === 'current' ? '#00D4FF' : '#38BDF8'}
                  strokeWidth={focusedElement === 'current' ? 3 : 1.5}
                />
                <text x="87" y="18" textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="700">
                  AMPERÍMETRO (CORRIENTE I)
                </text>
                <text
                  x="87"
                  y="34"
                  textAnchor="middle"
                  fill={physics.status === 'burned' ? '#EF4444' : '#00D4FF'}
                  fontSize="14"
                  fontWeight="900"
                >
                  {physics.currentMa} mA {flowDurationSec > 0 ? '⚡→' : '(Detenida)'}
                </text>
              </g>

              {/* 1. BATERÍA / FUENTE DE VOLTAJE */}
              <g
                transform="translate(65, 140)"
                style={{ cursor: 'pointer' }}
                onClick={() => setFocusedElement('voltage')}
              >
                {focusedElement === 'voltage' && (
                  <rect x="-10" y="-12" width="120" height="145" rx="18" fill="rgba(239,68,68,0.14)" stroke="#EF4444" strokeDasharray="5" />
                )}
                {viewMode === 'realistic' ? (
                  <>
                    <rect x="34" y="-8" width="32" height="10" rx="3" fill="#CBD5E1" />
                    <rect x="14" y="2" width="72" height="118" rx="12" fill="url(#batteryBody)" stroke="#EF4444" strokeWidth="2.5" />
                    <rect x="14" y="2" width="72" height="32" rx="10" fill="#EF4444" />
                    <text x="50" y="23" textAnchor="middle" fill="#FFFFFF" fontSize="16" fontWeight="900">
                      +
                    </text>
                    <text x="50" y="64" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="900">
                      {voltage}V
                    </text>
                    <text x="50" y="82" textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="700">
                      FUENTE DC
                    </text>
                    <text x="50" y="109" textAnchor="middle" fill="#38BDF8" fontSize="18" fontWeight="900">
                      −
                    </text>
                  </>
                ) : (
                  <>
                    <rect x="10" y="0" width="80" height="120" rx="10" fill="#0F172A" stroke="#EF4444" strokeWidth="2" />
                    <line x1="25" y1="45" x2="75" y2="45" stroke="#EF4444" strokeWidth="4" />
                    <line x1="37" y1="68" x2="63" y2="68" stroke="#38BDF8" strokeWidth="6" />
                    <text x="72" y="38" fill="#EF4444" fontSize="14" fontWeight="900">+</text>
                    <text x="50" y="102" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800">V = {voltage}V</text>
                  </>
                )}
              </g>

              {/* 2. INTERRUPTOR INTERACTIVO (CLIC PARA ABRIR/CERRAR) */}
              <g
                transform="translate(220, 42)"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  setSwitchClosed((prev) => !prev);
                  setFocusedElement('switch');
                }}
              >
                <rect
                  x="-8"
                  y="-6"
                  width="106"
                  height="64"
                  rx="12"
                  fill={focusedElement === 'switch' ? 'rgba(16,185,129,0.16)' : 'rgba(15,23,42,0.75)'}
                  stroke={switchClosed ? '#10B981' : '#F59E0B'}
                  strokeWidth="2"
                />
                <circle cx="8" cy="30" r="6" fill="#CBD5E1" />
                <circle cx="82" cy="30" r="6" fill="#CBD5E1" />
                <line
                  x1="8"
                  y1="30"
                  x2={switchClosed ? 82 : 72}
                  y2={switchClosed ? 30 : 4}
                  stroke={switchClosed ? '#10B981' : '#F59E0B'}
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <text x="45" y="50" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="800">
                  {switchClosed ? 'CERRADO (Clic)' : 'ABIERTO (Clic)'}
                </text>
              </g>

              {/* 3. RESISTENCIA CON BANDAS DE COLOR REALES */}
              <g
                transform="translate(395, 42)"
                style={{ cursor: 'pointer' }}
                onClick={() => setFocusedElement('resistor')}
              >
                {focusedElement === 'resistor' && (
                  <rect x="-8" y="-8" width="146" height="72" rx="14" fill="rgba(245,158,11,0.15)" stroke="#F59E0B" strokeDasharray="5" />
                )}
                {viewMode === 'realistic' ? (
                  <>
                    <rect x="8" y="10" width="114" height="36" rx="14" fill="#E5C08B" stroke="#B45309" strokeWidth="2.5" />
                    {/* 4 bandas de color calculadas */}
                    <rect x="26" y="11" width="11" height="34" fill={bands[0]} />
                    <rect x="46" y="11" width="11" height="34" fill={bands[1]} />
                    <rect x="66" y="11" width="11" height="34" fill={bands[2]} />
                    <rect x="94" y="11" width="9" height="34" fill={bands[3]} />
                  </>
                ) : (
                  <polyline
                    points="0,30 16,30 24,14 38,46 52,14 66,46 80,14 94,46 106,30 130,30"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                )}
                <text x="65" y="-12" textAnchor="middle" fill="#FBBF24" fontSize="12" fontWeight="800">
                  RESISTENCIA: {resistance} Ω
                </text>
                <text x="65" y="64" textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="700">
                  Caída: {physics.vResistor} V
                </text>
              </g>

              {/* 4. CARGA (LED / BOMBILLA CON BRILLO DINÁMICO O CHISPAS SI SE QUEMA) */}
              <g
                transform="translate(548, 145)"
                style={{ cursor: 'pointer' }}
                onClick={() => setFocusedElement('load')}
              >
                {focusedElement === 'load' && (
                  <rect x="-12" y="-10" width="138" height="122" rx="16" fill="rgba(255,0,229,0.14)" stroke="#FF00E5" strokeDasharray="5" />
                )}

                {/* Halo de luz proporcional a la corriente */}
                {physics.brightness > 0 && physics.status !== 'burned' && (
                  <circle cx="57" cy="48" r={45 + physics.brightness * 28} fill="url(#ledHalo)" />
                )}

                {viewMode === 'realistic' ? (
                  <>
                    <path
                      d="M 35 66 L 35 38 A 22 22 0 0 1 79 38 L 79 66 Z"
                      fill={
                        physics.status === 'burned'
                          ? '#3F3F46'
                          : physics.brightness > 0
                            ? load.color
                            : '#1E293B'
                      }
                      fillOpacity={physics.status === 'burned' ? 0.9 : 0.35 + physics.brightness * 0.65}
                      stroke={physics.status === 'burned' ? '#EF4444' : load.color}
                      strokeWidth="3"
                    />
                    <rect x="28" y="66" width="58" height="10" rx="4" fill="#94A3B8" />
                  </>
                ) : (
                  <>
                    <polygon points="38,28 76,28 57,62" fill={physics.brightness > 0 ? load.color : 'none'} stroke={load.color} strokeWidth="3" />
                    <line x1="36" y1="64" x2="78" y2="64" stroke={load.color} strokeWidth="3" />
                  </>
                )}

                {/* Efecto animado de sobrecarga / quemado */}
                {physics.status === 'burned' && (
                  <g style={{ transformOrigin: '57px 45px', animation: 'magiaPulseBurn 0.55s infinite' }}>
                    <text x="57" y="48" textAnchor="middle" fontSize="28">💥</text>
                    <text x="57" y="96" textAnchor="middle" fill="#EF4444" fontSize="11" fontWeight="900">
                      ¡QUEMADO!
                    </text>
                  </g>
                )}

                {physics.status !== 'burned' && (
                  <text x="57" y="96" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
                    {physics.status === 'optimal'
                      ? '✨ BRILLO ÓPTIMO'
                      : physics.status === 'open'
                        ? 'APAGADO'
                        : physics.status === 'undervoltage'
                          ? 'VOLTAJE BAJO'
                          : 'ENCENDIDO'}
                  </text>
                )}
              </g>
            </svg>

            {/* Panel de Sliders Interactivos debajo del circuito */}
            <Grid container spacing={2.5} sx={{ mt: 1, px: 1 }}>
              <Grid item xs={12} sm={4}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" fontWeight={800} color="#EF4444">
                    Voltaje Fuente (V)
                  </Typography>
                  <Typography variant="caption" fontWeight={800} color="#FFFFFF">
                    {voltage} V
                  </Typography>
                </Box>
                <Slider
                  value={voltage}
                  min={1.5}
                  max={12}
                  step={0.5}
                  onChange={(_, v) => {
                    setVoltage(v as number);
                    setFocusedElement('voltage');
                  }}
                  sx={{ color: '#EF4444' }}
                />
              </Grid>

              <Grid item xs={12} sm={5}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" fontWeight={800} color="#F59E0B">
                    Resistencia Protectora (Ω)
                  </Typography>
                  <Typography variant="caption" fontWeight={800} color="#FFFFFF">
                    {resistance} Ω
                  </Typography>
                </Box>
                <Slider
                  value={resistance}
                  min={0}
                  max={1000}
                  step={10}
                  onChange={(_, v) => {
                    setResistance(v as number);
                    setFocusedElement('resistor');
                  }}
                  sx={{ color: '#F59E0B' }}
                />
              </Grid>

              <Grid item xs={12} sm={3} sx={{ display: 'flex', alignItems: 'center' }}>
                <Button
                  fullWidth
                  variant="contained"
                  color={switchClosed ? 'success' : 'warning'}
                  startIcon={<PowerSettingsNewRoundedIcon />}
                  onClick={() => {
                    setSwitchClosed((s) => !s);
                    setFocusedElement('switch');
                  }}
                >
                  {switchClosed ? 'Cerrar: ON' : 'Abierto: OFF'}
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Columna derecha: Inspector del Elemento + Triángulo Interactivo de Ohm */}
        <Grid item xs={12} lg={4}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%' }}>
            {/* Tarjeta explicativa dinámica del elemento seleccionado */}
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 3.5,
                border: `2px solid ${activeInfo.color}88`,
                background: `linear-gradient(155deg, ${activeInfo.color}18 0%, transparent 100%)`,
              }}
            >
              <Chip
                label={activeInfo.badge}
                size="small"
                sx={{
                  mb: 1,
                  fontWeight: 800,
                  color: '#0A1128',
                  backgroundColor: activeInfo.color,
                }}
              />
              <Typography variant="h6" fontWeight={900} gutterBottom>
                {activeInfo.title}
              </Typography>
              <Typography variant="subtitle2" sx={{ color: activeInfo.color, fontWeight: 800, mb: 1 }}>
                Lectura en vivo: {activeInfo.liveValue}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.6 }}>
                {activeInfo.analogy}
              </Typography>
              <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                <Typography variant="caption" fontWeight={600}>
                  💡 <strong>Tip MagIA:</strong> {activeInfo.tip}
                </Typography>
              </Paper>
            </Paper>

            {/* Triángulo Interactivo de la Ley de Ohm */}
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 3.5,
                border: '1px solid',
                borderColor: 'divider',
                flexGrow: 1,
              }}
            >
              <Typography variant="subtitle2" fontWeight={800} gutterBottom>
                🔺 Triángulo Interactivo — Ley de Ohm
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                Toca una letra para ver cómo se calcula con tus datos reales:
              </Typography>

              <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1.5 }}>
                <svg width="190" height="145" viewBox="0 0 200 155">
                  <polygon points="100,8 190,145 10,145" fill="rgba(0,212,255,0.08)" stroke="#00D4FF" strokeWidth="2.5" />
                  <line x1="55" y1="78" x2="145" y2="78" stroke="#00D4FF" strokeWidth="2" />
                  <line x1="100" y1="78" x2="100" y2="145" stroke="#00D4FF" strokeWidth="2" />

                  {/* V */}
                  <g style={{ cursor: 'pointer' }} onClick={() => setOhmTarget('V')}>
                    <circle cx="100" cy="52" r="20" fill={ohmTarget === 'V' ? '#EF4444' : '#121C3B'} stroke="#EF4444" strokeWidth="2" />
                    <text x="100" y="58" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="900">V</text>
                  </g>
                  {/* I */}
                  <g style={{ cursor: 'pointer' }} onClick={() => setOhmTarget('I')}>
                    <circle cx="66" cy="116" r="20" fill={ohmTarget === 'I' ? '#00D4FF' : '#121C3B'} stroke="#00D4FF" strokeWidth="2" />
                    <text x="66" y="122" textAnchor="middle" fill={ohmTarget === 'I' ? '#0A1128' : '#FFFFFF'} fontSize="18" fontWeight="900">I</text>
                  </g>
                  {/* R */}
                  <g style={{ cursor: 'pointer' }} onClick={() => setOhmTarget('R')}>
                    <circle cx="134" cy="116" r="20" fill={ohmTarget === 'R' ? '#F59E0B' : '#121C3B'} stroke="#F59E0B" strokeWidth="2" />
                    <text x="134" y="122" textAnchor="middle" fill={ohmTarget === 'R' ? '#0A1128' : '#FFFFFF'} fontSize="18" fontWeight="900">R</text>
                  </g>
                </svg>
              </Box>

              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, textAlign: 'center' }}>
                {ohmTarget === 'I' && (
                  <>
                    <Typography variant="subtitle2" fontWeight={800} color="primary">
                      I = (V − V_carga) / R
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      ({voltage}V − {load.vf}V) / {resistance || 1}Ω ={' '}
                      <strong>{physics.currentMa} mA</strong>
                    </Typography>
                  </>
                )}
                {ohmTarget === 'V' && (
                  <>
                    <Typography variant="subtitle2" fontWeight={800} color="#EF4444">
                      V_resistor = I × R
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {(physics.currentMa / 1000).toFixed(3)}A × {resistance}Ω ={' '}
                      <strong>{physics.vResistor} V</strong> (+ {load.vf}V carga)
                    </Typography>
                  </>
                )}
                {ohmTarget === 'R' && (
                  <>
                    <Typography variant="subtitle2" fontWeight={800} color="#F59E0B">
                      R_ideal = (V − V_carga) / 0.020A
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Para 20mA seguros necesitas ≈{' '}
                      <strong>{Math.max(0, Math.round((voltage - load.vf) / 0.02))} Ω</strong>
                    </Typography>
                  </>
                )}
              </Paper>
            </Paper>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
};
