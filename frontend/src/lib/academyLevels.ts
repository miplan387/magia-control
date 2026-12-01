export interface LevelAccessLike {
  levels: Array<{ level: string; unlocked: boolean }>;
}

export interface DiagnosticProfileLike {
  skillLevel: string;
}

export interface AcademyLadderLevelDef {
  number: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  id: string;
  name: string;
  shortGoal: string;
  mappedTier: 'Principiante' | 'Intermedio' | 'Avanzado';
  color: string;
  accentBg: string;
}

export const SEVEN_ACADEMY_LEVELS: AcademyLadderLevelDef[] = [
  {
    number: 1,
    id: 'lvl-1-principiante',
    name: 'Principiante',
    shortGoal: 'Circuitos básicos, voltaje, corriente, Ley de Ohm y mediciones seguras.',
    mappedTier: 'Principiante',
    color: '#00F5D4',
    accentBg: 'rgba(0, 245, 212, 0.12)',
  },
  {
    number: 2,
    id: 'lvl-2-explorador-leds',
    name: 'Explorador LED & Lógica',
    shortGoal: 'LEDs, resistencias, juegos de luces, transistores y compuertas lógicas.',
    mappedTier: 'Principiante',
    color: '#2DD4BF',
    accentBg: 'rgba(45, 212, 191, 0.12)',
  },
  {
    number: 3,
    id: 'lvl-3-maker-mcu',
    name: 'Maker MCU',
    shortGoal: 'Programación de ESP32, Arduino y bloques visuales con señales PWM.',
    mappedTier: 'Intermedio',
    color: '#38BDF8',
    accentBg: 'rgba(56, 189, 248, 0.12)',
  },
  {
    number: 4,
    id: 'lvl-4-sensores-iot',
    name: 'Sensores & IoT',
    shortGoal: 'Riego inteligente, domótica, pantallas OLED I2C y control móvil Wi-Fi/BLE.',
    mappedTier: 'Intermedio',
    color: '#60A5FA',
    accentBg: 'rgba(96, 165, 250, 0.12)',
  },
  {
    number: 5,
    id: 'lvl-5-robotica-control',
    name: 'Robótica & Control',
    shortGoal: 'Motores, servocontrol, estabilización PID y brazos robóticos con visión.',
    mappedTier: 'Avanzado',
    color: '#A855F7',
    accentBg: 'rgba(168, 85, 247, 0.12)',
  },
  {
    number: 6,
    id: 'lvl-6-pcb-3d',
    name: 'Diseño PCB & 3D',
    shortGoal: 'Esquemáticos KiCad, placas de 2 caras, Gerber/Excellon y carcasas STL.',
    mappedTier: 'Avanzado',
    color: '#EC4899',
    accentBg: 'rgba(236, 72, 153, 0.12)',
  },
  {
    number: 7,
    id: 'lvl-7-experto',
    name: 'Experto',
    shortGoal: 'Electromedicina ECG/EMG, automatización industrial e ingeniería asistida con IA.',
    mappedTier: 'Avanzado',
    color: '#F59E0B',
    accentBg: 'rgba(245, 158, 11, 0.12)',
  },
];

export type LadderCardStatus = 'available' | 'recommended' | 'locked';

export function resolveSevenLevelStatus(
  level: AcademyLadderLevelDef,
  levelAccess: LevelAccessLike | null,
  profile: DiagnosticProfileLike | null,
): LadderCardStatus {
  const tierInfo = levelAccess?.levels.find((l) => l.level === level.mappedTier);
  const unlocked = tierInfo ? tierInfo.unlocked : level.mappedTier === 'Principiante';
  if (!unlocked) return 'locked';

  if (profile) {
    const recTier =
      profile.skillLevel === 'advanced'
        ? 'Avanzado'
        : profile.skillLevel === 'intermediate'
          ? 'Intermedio'
          : 'Principiante';
    if (
      (recTier === 'Principiante' && level.number === 1) ||
      (recTier === 'Intermedio' && level.number === 3) ||
      (recTier === 'Avanzado' && level.number === 5)
    ) {
      return 'recommended';
    }
  }
  return 'available';
}
