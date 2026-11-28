export type PedagogyTier = 'EXPLORER' | 'MAKER' | 'ENGINEER';

export interface PedagogyTierMeta {
  tier: PedagogyTier;
  label: string;
  shortLabel: string;
  ageHint: string;
  color: string;
  description: string;
  showAdvancedControls: boolean;
  showFaultInjection: boolean;
  guidedFaultHints: boolean;
  showSchematicToggle: boolean;
  ideButtonLabel: string;
}

export const PEDAGOGY_TIER_META: Record<PedagogyTier, PedagogyTierMeta> = {
  EXPLORER: {
    tier: 'EXPLORER',
    label: 'Explorador (8–12 años)',
    shortLabel: 'Explorador',
    ageHint: 'Primaria · Visual y Guiado',
    color: '#00F5D4',
    description:
      'Interfaz limpia con analogías cotidianas, misiones visuales paso a paso y prioridad a bloques visuales.',
    showAdvancedControls: false,
    showFaultInjection: false,
    guidedFaultHints: true,
    showSchematicToggle: false,
    ideButtonLabel: 'Hacerlo Real en Bloques Visuales →',
  },
  MAKER: {
    tier: 'MAKER',
    label: 'Maker (13–17 años)',
    shortLabel: 'Maker',
    ageHint: 'Secundaria · Bloques ↔ Código',
    color: '#FF00E5',
    description:
      'Unidades físicas reales, vista dual Realista/Esquemático, diagnóstico guiado con pistas y transición a código.',
    showAdvancedControls: true,
    showFaultInjection: true,
    guidedFaultHints: true,
    showSchematicToggle: true,
    ideButtonLabel: 'Hacerlo Real en el IDE (Bloques + Código) →',
  },
  ENGINEER: {
    tier: 'ENGINEER',
    label: 'Ingeniero (18+ / Técnico)',
    shortLabel: 'Ingeniero',
    ageHint: 'Técnico / Univ. · Lab-Volt Completo',
    color: '#00FF87',
    description:
      'Todos los instrumentos, filtros, lazos PID y fallas abiertas estilo Lab-Volt con salida directa a C++/MicroPython y hardware.',
    showAdvancedControls: true,
    showFaultInjection: true,
    guidedFaultHints: false,
    showSchematicToggle: true,
    ideButtonLabel: 'Hacerlo Real en C++ / Hardware →',
  },
};

/**
 * Clasifica automáticamente al estudiante en EXPLORER, MAKER o ENGINEER
 * usando su edad (StudentProfile), año escolar y nivel diagnóstico.
 */
export function resolvePedagogyTier(
  age?: number | null,
  schoolYear?: string | null,
  diagnosticLevel?: string | null,
): PedagogyTier {
  if (typeof age === 'number' && Number.isFinite(age) && age > 0) {
    if (age <= 12) return 'EXPLORER';
    if (age <= 17) return 'MAKER';
    return 'ENGINEER';
  }

  const yr = (schoolYear || '').toLowerCase();
  if (yr.includes('primaria') || yr.includes('grado')) return 'EXPLORER';
  if (yr.includes('universit') || yr.includes('técnico') || yr.includes('tecnico') || yr.includes('6.º año')) {
    return 'ENGINEER';
  }
  if (yr.includes('secundaria') || yr.includes('bachillerato') || yr.includes('año')) {
    return 'MAKER';
  }

  if (diagnosticLevel === 'advanced') return 'ENGINEER';
  if (diagnosticLevel === 'intermediate') return 'MAKER';
  return 'EXPLORER';
}

/**
 * Devuelve las rutas recomendadas en orden de prioridad según el nivel pedagógico.
 */
export function getRecommendedCourseIds(tier: PedagogyTier): string[] {
  if (tier === 'EXPLORER') {
    return ['maker-juegos-luz', 'electronica-basica', 'iot-agro-inteligente'];
  }
  if (tier === 'MAKER') {
    return ['iot-agro-inteligente', 'robotica-drones-vision', 'electronica-basica', 'maker-juegos-luz'];
  }
  return ['electromedicina-industria', 'robotica-drones-vision', 'iot-agro-inteligente', 'electronica-basica'];
}

export interface LessonIdeBridge {
  projectName: string;
  boardType: 'ESP32' | 'Arduino' | 'STM32';
  targetRoute: '/blocks' | '/schematics' | '/simulator';
  analogyByTier: Record<PedagogyTier, string>;
  starterCode: string;
}

const DEFAULT_BRIDGE: LessonIdeBridge = {
  projectName: 'Proyecto_Practica_MagIA',
  boardType: 'ESP32',
  targetRoute: '/blocks',
  analogyByTier: {
    EXPLORER: 'Piensa en tu microcontrolador como el cerebro de un robot que siente con sensores y actúa con luces o motores.',
    MAKER: 'Cada lección conecta una magnitud física (voltaje, luz, movimiento) con lógica programable y actuadores.',
    ENGINEER: 'Aplica adquisición de señal, acondicionamiento y control determinista antes de migrar a hardware real.',
  },
  starterCode: `// Proyecto generado desde Aprendiendo -> Probando -> Haciendo (MagIA-Control)\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(2, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(2, HIGH);\n  delay(400);\n  digitalWrite(2, LOW);\n  delay(400);\n}\n`,
};

export function getLessonIdeBridge(
  courseId: string,
  lessonTitle: string,
  labType?: string | null,
): LessonIdeBridge {
  if (courseId === 'maker-juegos-luz' || labType === 'creative-light-games') {
    return {
      projectName: `Luz_Juego_${lessonTitle.slice(0, 22).replace(/\s+/g, '_')}`,
      boardType: 'ESP32',
      targetRoute: '/blocks',
      analogyByTier: {
        EXPLORER: 'Una matriz LED es como un tablero de cuadraditos luminosos que se encienden al ritmo de tu música.',
        MAKER: 'Multiplexar LEDs y modular notas en un buzzer usa frecuencias PWM y arreglos de coordenadas (X, Y).',
        ENGINEER: 'Control temporal no bloqueante para matrices multiplexadas, tonos PWM y protocolos WS2812B (NeoPixel).',
      },
      starterCode: `// MagIA-Control · Juegos, Sonido e Iluminación RGB\nconst int BUZZER_PIN = 18;\nconst int LED_PIN = 2;\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n  pinMode(BUZZER_PIN, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  tone(BUZZER_PIN, 440, 200);\n  delay(350);\n  digitalWrite(LED_PIN, LOW);\n  delay(350);\n}\n`,
    };
  }

  if (courseId === 'iot-agro-inteligente' || labType === 'creative-agro-iot') {
    return {
      projectName: `Agro_IoT_${lessonTitle.slice(0, 22).replace(/\s+/g, '_')}`,
      boardType: 'ESP32',
      targetRoute: '/blocks',
      analogyByTier: {
        EXPLORER: 'Un sensor de humedad le avisa a tu planta cuándo tiene sed para encender el agua sola.',
        MAKER: 'Leemos un sensor analógico de suelo con ADC y activamos un relé/bomba con histéresis para evitar encendido continuo.',
        ENGINEER: 'Lazo cerrado con histéresis, control de relé aislado y publicación de telemetría JSON sobre MQTT/WebSockets.',
      },
      starterCode: `// MagIA-Control · Hogar Inteligente y Agropecuaria Tech\nconst int SOIL_PIN = 34;\nconst int PUMP_RELAY = 5;\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(PUMP_RELAY, OUTPUT);\n}\nvoid loop() {\n  int moisture = analogRead(SOIL_PIN);\n  digitalWrite(PUMP_RELAY, moisture < 1600 ? HIGH : LOW);\n  Serial.println(moisture);\n  delay(1000);\n}\n`,
    };
  }

  if (
    courseId === 'robotica-drones-vision' ||
    labType === 'creative-prosthetics-emg' ||
    labType === 'creative-drone-pid' ||
    labType === 'creative-vision-arm'
  ) {
    return {
      projectName: `Robotica_${lessonTitle.slice(0, 22).replace(/\s+/g, '_')}`,
      boardType: 'ESP32',
      targetRoute: '/blocks',
      analogyByTier: {
        EXPLORER: 'Como tus ojos y músculos trabajando juntos: el sensor mira o siente, y el servo se mueve al lugar exacto.',
        MAKER: 'Mapeamos señales EMG, ángulo de dron o coordenadas (X, Y) a pulsos PWM de servomotores y motores brushless.',
        ENGINEER: 'Control proporcional-derivativo (PID), filtrado de envolvente EMG y cinemática inversa en tiempo real.',
      },
      starterCode: `// MagIA-Control · Robótica, Drones, Prótesis y Visión\n#include <ESP32Servo.h>\nServo actuator;\nvoid setup() {\n  Serial.begin(115200);\n  actuator.attach(14);\n}\nvoid loop() {\n  int emg = analogRead(34);\n  int angle = map(emg, 0, 4095, 0, 180);\n  actuator.write(angle);\n  delay(50);\n}\n`,
    };
  }

  if (
    courseId === 'electromedicina-industria' ||
    labType === 'creative-biomed-ecg' ||
    labType === 'creative-industrial-pid'
  ) {
    return {
      projectName: `BioInd_${lessonTitle.slice(0, 22).replace(/\s+/g, '_')}`,
      boardType: 'ESP32',
      targetRoute: '/blocks',
      analogyByTier: {
        EXPLORER: 'Un monitor médico escucha los latidos eléctricos del corazón y dibuja una línea que sube y baja.',
        MAKER: 'Adquirimos señales biomédicas o de proceso, limpiamos interferencias y ajustamos la salida con control PID.',
        ENGINEER: 'Acondicionamiento de instrumentación, filtro notch digital 60 Hz y sintonía Ziegler-Nichols / PID industrial.',
      },
      starterCode: `// MagIA-Control · Electromedicina y Automatización Industrial\nfloat Kp = 2.0, Ki = 0.4, Kd = 0.15;\nfloat setpoint = 60.0, integral = 0, prevErr = 0;\nvoid setup() {\n  Serial.begin(115200);\n}\nvoid loop() {\n  float pv = (analogRead(34) / 4095.0) * 100.0;\n  float err = setpoint - pv;\n  integral += err * 0.1;\n  float out = constrain(Kp * err + Ki * integral + Kd * (err - prevErr) / 0.1, 0, 255);\n  prevErr = err;\n  Serial.println(out);\n  delay(100);\n}\n`,
    };
  }

  return {
    ...DEFAULT_BRIDGE,
    projectName: `Practica_${lessonTitle.slice(0, 24).replace(/\s+/g, '_')}`,
  };
}
