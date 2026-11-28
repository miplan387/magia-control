import React, { useEffect, useState } from 'react';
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
  Typography,
} from '@mui/material';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import TimerRoundedIcon from '@mui/icons-material/TimerRounded';
import WhatshotRoundedIcon from '@mui/icons-material/WhatshotRounded';
import { soundFx } from '../../lib/soundFx';

const COLOR_DIGITS = [
  { name: 'Negro', value: 0, hex: '#111827', text: '#FFFFFF' },
  { name: 'Marrón', value: 1, hex: '#92400E', text: '#FFFFFF' },
  { name: 'Rojo', value: 2, hex: '#EF4444', text: '#FFFFFF' },
  { name: 'Naranja', value: 3, hex: '#F97316', text: '#0A1128' },
  { name: 'Amarillo', value: 4, hex: '#EAB308', text: '#0A1128' },
  { name: 'Verde', value: 5, hex: '#22C55E', text: '#0A1128' },
  { name: 'Azul', value: 6, hex: '#3B82F6', text: '#FFFFFF' },
  { name: 'Violeta', value: 7, hex: '#A855F7', text: '#FFFFFF' },
  { name: 'Gris', value: 8, hex: '#6B7280', text: '#FFFFFF' },
  { name: 'Blanco', value: 9, hex: '#F8FAFC', text: '#0A1128' },
];

const MULTIPLIERS = [
  { name: 'Negro (×1 Ω)', factor: 1, hex: '#111827' },
  { name: 'Marrón (×10 Ω)', factor: 10, hex: '#92400E' },
  { name: 'Rojo (×100 Ω)', factor: 100, hex: '#EF4444' },
  { name: 'Naranja (×1 kΩ)', factor: 1000, hex: '#F97316' },
  { name: 'Amarillo (×10 kΩ)', factor: 10000, hex: '#EAB308' },
  { name: 'Verde (×100 kΩ)', factor: 100000, hex: '#22C55E' },
];

const TOLERANCES = [
  { name: 'Dorado (±5%)', label: '±5%', hex: '#F59E0B' },
  { name: 'Plateado (±10%)', label: '±10%', hex: '#CBD5E1' },
  { name: 'Marrón (±1%)', label: '±1%', hex: '#92400E' },
];

const CHALLENGE_POOL = [
  { b1: 2, b2: 2, mult: 1, answer: '220 Ω', options: ['220 Ω', '2.2 kΩ', '22 Ω'] },
  { b1: 1, b2: 0, mult: 2, answer: '1 kΩ', options: ['100 Ω', '1 kΩ', '10 kΩ'] },
  { b1: 4, b2: 7, mult: 1, answer: '470 Ω', options: ['470 Ω', '4.7 kΩ', '47 Ω'] },
  { b1: 1, b2: 0, mult: 3, answer: '10 kΩ', options: ['1 kΩ', '10 kΩ', '100 kΩ'] },
];

function formatOhms(ohms: number): string {
  if (ohms >= 1_000_000) return `${(ohms / 1_000_000).toFixed(2)} MΩ`;
  if (ohms >= 1_000) return `${(ohms / 1_000).toFixed(ohms % 1000 === 0 ? 0 : 1)} kΩ`;
  return `${ohms} Ω`;
}

interface ResistorColorLabProps {
  onMissionComplete?: () => void;
}

export const ResistorColorLab: React.FC<ResistorColorLabProps> = ({ onMissionComplete }) => {
  const [b1, setB1] = useState(2); // Rojo
  const [b2, setB2] = useState(2); // Rojo
  const [multIdx, setMultIdx] = useState(1); // Marrón x10 -> 220 Ω
  const [tolIdx, setTolIdx] = useState(0); // Dorado ±5%
  const [testVoltage, setTestVoltage] = useState(5);

  // Reto cronometrado
  const [challengeActive, setChallengeActive] = useState(false);
  const [round, setRound] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [hits, setHits] = useState(0);
  const [missionWon, setMissionWon] = useState(false);

  const activeB1 = challengeActive ? CHALLENGE_POOL[round].b1 : b1;
  const activeB2 = challengeActive ? CHALLENGE_POOL[round].b2 : b2;
  const activeMult = challengeActive ? CHALLENGE_POOL[round].mult : multIdx;

  const resistanceOhms = (activeB1 * 10 + activeB2) * MULTIPLIERS[activeMult].factor;
  const powerMw = resistanceOhms > 0 ? Number((((testVoltage * testVoltage) / resistanceOhms) * 1000).toFixed(1)) : 0;
  const isOverheated = powerMw > 250;

  useEffect(() => {
    if (!challengeActive) return;
    if (timeLeft <= 0) {
      setChallengeActive(false);
      soundFx.playErrorBuzz();
      return;
    }
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [challengeActive, timeLeft]);

  const startChallenge = () => {
    setChallengeActive(true);
    setRound(0);
    setHits(0);
    setTimeLeft(30);
    soundFx.playSwitchClick(true);
  };

  const handleAnswerChallenge = (opt: string) => {
    const current = CHALLENGE_POOL[round];
    if (opt === current.answer) {
      soundFx.playSuccessXp();
      const nextHits = hits + 1;
      setHits(nextHits);
      if (round + 1 >= CHALLENGE_POOL.length) {
        setChallengeActive(false);
        if (!missionWon) {
          setMissionWon(true);
          soundFx.playFanfare();
          onMissionComplete?.();
        }
      } else {
        setRound((r) => r + 1);
      }
    } else {
      soundFx.playErrorBuzz();
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Barra de Reto Cronometrado */}
      <Alert
        severity={missionWon ? 'success' : challengeActive ? 'warning' : 'info'}
        icon={missionWon ? <EmojiEventsRoundedIcon /> : <TimerRoundedIcon />}
        action={
          !challengeActive ? (
            <Button size="small" variant="contained" color="secondary" onClick={startChallenge}>
              {missionWon ? 'Jugar de nuevo' : 'Iniciar Reto 30s (+25 XP)'}
            </Button>
          ) : (
            <Chip label={`⏱ ${timeLeft}s · ${hits}/${CHALLENGE_POOL.length}`} color="warning" sx={{ fontWeight: 800 }} />
          )
        }
        sx={{ borderRadius: 3 }}
      >
        {missionWon
          ? '¡Dominaste el Código de Colores! Identificaste las 4 resistencias antes de que se acabara el tiempo.'
          : challengeActive
            ? `Ronda ${round + 1}/${CHALLENGE_POOL.length}: Observa las 3 primeras bandas y elige el valor exacto:`
            : 'Mueve los colores para descifrar cualquier resistencia y supera el reto cronometrado de 30 segundos.'}
      </Alert>

      {/* Resistencia 3D / SVG Grande Interactiva */}
      <Paper
        sx={{
          p: 3,
          borderRadius: 4,
          background: 'radial-gradient(circle at 50% 45%, #16244D 0%, #0A1128 75%)',
          border: '2px solid',
          borderColor: isOverheated ? '#EF4444' : 'rgba(0, 212, 255, 0.35)',
          textAlign: 'center',
        }}
      >
        <svg width="100%" viewBox="0 0 680 185" style={{ maxWidth: 660, display: 'block', margin: '0 auto' }}>
          <defs>
            <linearGradient id="resBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5DEB3" />
              <stop offset="50%" stopColor="#E3C088" />
              <stop offset="100%" stopColor="#B8894A" />
            </linearGradient>
            <linearGradient id="metalLead" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>

          {/* Resplandor térmico si excede 250 mW */}
          {isOverheated && (
            <ellipse cx="340" cy="92" rx="185" ry="62" fill="rgba(239, 68, 68, 0.25)" />
          )}

          {/* Terminales metálicos */}
          <rect x="20" y="84" width="140" height="16" rx="4" fill="url(#metalLead)" />
          <rect x="520" y="84" width="140" height="16" rx="4" fill="url(#metalLead)" />

          {/* Cuerpo cerámico */}
          <path
            d="M 160 44 C 160 34, 215 34, 230 50 L 450 50 C 465 34, 520 34, 520 44 L 520 140 C 520 150, 465 150, 450 134 L 230 134 C 215 150, 160 150, 160 140 Z"
            fill="url(#resBody)"
            stroke={isOverheated ? '#EF4444' : '#92400E'}
            strokeWidth="3"
          />

          {/* 4 Bandas de color */}
          <rect x="205" y="42" width="28" height="100" rx="3" fill={COLOR_DIGITS[activeB1].hex} />
          <rect x="278" y="50" width="28" height="84" rx="3" fill={COLOR_DIGITS[activeB2].hex} />
          <rect x="352" y="50" width="28" height="84" rx="3" fill={MULTIPLIERS[activeMult].hex} />
          <rect x="448" y="42" width="24" height="100" rx="3" fill={TOLERANCES[tolIdx].hex} />

          {/* Etiquetas de cada banda */}
          <g fill="#CBD5E1" fontSize="11" fontWeight="700" textAnchor="middle">
            <text x="219" y="170">1.º Dígito ({activeB1})</text>
            <text x="292" y="170">2.º Dígito ({activeB2})</text>
            <text x="366" y="170">Multiplicador</text>
            <text x="460" y="170">Tolerancia</text>
          </g>
        </svg>

        {challengeActive ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 2, flexWrap: 'wrap' }}>
            {CHALLENGE_POOL[round].options.map((opt) => (
              <Button
                key={opt}
                variant="contained"
                color="primary"
                size="large"
                onClick={() => handleAnswerChallenge(opt)}
                sx={{ minWidth: 130, fontSize: '1.05rem', fontWeight: 900 }}
              >
                {opt}
              </Button>
            ))}
          </Box>
        ) : (
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip
              label={`Valor: ${formatOhms(resistanceOhms)} ${TOLERANCES[tolIdx].label}`}
              color="primary"
              sx={{ fontSize: '1rem', fontWeight: 900, py: 2.2, px: 1 }}
            />
            <Chip
              icon={<WhatshotRoundedIcon />}
              label={`Potencia a ${testVoltage}V: ${powerMw} mW ${isOverheated ? '(¡EXCEDE 250 mW!)' : '(Segura 1/4W)'}`}
              color={isOverheated ? 'error' : 'success'}
              variant="outlined"
              sx={{ fontWeight: 800 }}
            />
          </Box>
        )}
      </Paper>

      {/* Controles de Bandas y Ley de Joule */}
      {!challengeActive && (
        <Grid container spacing={2}>
          <Grid item xs={6} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Banda 1 (Decena)</InputLabel>
              <Select
                value={b1}
                label="Banda 1 (Decena)"
                onChange={(e) => {
                  setB1(Number(e.target.value));
                  soundFx.playSwitchClick(true);
                }}
              >
                {COLOR_DIGITS.slice(1).map((c) => (
                  <MenuItem key={c.value} value={c.value}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: c.hex, border: '1px solid #94A3B8' }} />
                      {c.name} ({c.value})
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={6} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Banda 2 (Unidad)</InputLabel>
              <Select
                value={b2}
                label="Banda 2 (Unidad)"
                onChange={(e) => {
                  setB2(Number(e.target.value));
                  soundFx.playSwitchClick(true);
                }}
              >
                {COLOR_DIGITS.map((c) => (
                  <MenuItem key={c.value} value={c.value}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: c.hex, border: '1px solid #94A3B8' }} />
                      {c.name} ({c.value})
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={6} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Banda 3 (Multiplicador)</InputLabel>
              <Select
                value={multIdx}
                label="Banda 3 (Multiplicador)"
                onChange={(e) => {
                  setMultIdx(Number(e.target.value));
                  soundFx.playSwitchClick(true);
                }}
              >
                {MULTIPLIERS.map((m, idx) => (
                  <MenuItem key={m.name} value={idx}>
                    {m.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={6} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Banda 4 (Tolerancia)</InputLabel>
              <Select
                value={tolIdx}
                label="Banda 4 (Tolerancia)"
                onChange={(e) => setTolIdx(Number(e.target.value))}
              >
                {TOLERANCES.map((t, idx) => (
                  <MenuItem key={t.name} value={idx}>
                    {t.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
              <Typography variant="caption" fontWeight={800}>
                Prueba Térmica (Ley de Joule P = V² / R) — Voltaje aplicado: {testVoltage} V
              </Typography>
              <Slider
                value={testVoltage}
                min={1}
                max={24}
                step={0.5}
                onChange={(_, v) => setTestVoltage(v as number)}
                color={isOverheated ? 'error' : 'primary'}
              />
            </Paper>
          </Grid>
        </Grid>
      )}
    </Box>
  );
};
