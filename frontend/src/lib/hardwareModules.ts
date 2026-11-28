import type { BoardProfile } from './boardProfiles';

export type HardwareModuleCategory =
  | 'SENSORS'
  | 'MOTORS'
  | 'RELAYS'
  | 'LIGHT_SOUND'
  | 'DISPLAYS'
  | 'COMMUNICATION'
  | 'POWER'
  | 'SIGNAL_ADAPTATION';

export type ModulePinRole =
  | 'vcc'
  | 'gnd'
  | 'signal'
  | 'trig'
  | 'echo'
  | 'sda'
  | 'scl'
  | 'in1'
  | 'in2'
  | 'analog'
  | 'pwm'
  | 'spi'
  | 'uart'
  | 'passive';

export interface ModulePinDef {
  id: string;
  label: string;
  dx: number;
  dy: number;
  role: ModulePinRole;
}

export interface HardwareModuleSpec {
  id: string;
  type: string;
  name: string;
  shortLabel: string;
  category: HardwareModuleCategory;
  description: string;
  defaultValue: string;
  voltage: string;
  voltageRange: string;
  interfaceType: string;
  keySpecs: string[];
  advantages: string[];
  disadvantages: string[];
  esp32CompatibilityNote: string;
  wiringNotes?: string;
  referenceUrl?: string;
  datasheetUrl?: string;
  color: string;
  width: number;
  height: number;
  bomName: string;
  unitCostUsd: number;
  associatedBlockTypes: string[];
  badgeIcon: string;
  isCustom?: boolean;
  pins: ModulePinDef[];
}

export type HardwareModuleDef = HardwareModuleSpec;

export interface CustomHardwareModuleInput {
  id?: string;
  name: string;
  shortLabel?: string;
  category: HardwareModuleCategory;
  voltageRange: string;
  interfaceType: string;
  description?: string;
  pins: string[];
  keySpecs: string[];
  advantages: string[];
  disadvantages: string[];
  esp32CompatibilityNote?: string;
  wiringNotes?: string;
  referenceUrl?: string;
  datasheetUrl?: string;
  unitCostUsd?: number;
}

export const MODULE_CATEGORY_ORDER: HardwareModuleCategory[] = [
  'SENSORS',
  'MOTORS',
  'RELAYS',
  'LIGHT_SOUND',
  'DISPLAYS',
  'COMMUNICATION',
  'POWER',
  'SIGNAL_ADAPTATION',
];

export const MODULE_CATEGORY_LABELS: Record<HardwareModuleCategory, string> = {
  SENSORS: '1. Sensores Comerciales',
  MOTORS: '2. Controladores de Motores',
  RELAYS: '3. Relés y Potencia',
  LIGHT_SOUND: '4. Iluminación y Sonido',
  DISPLAYS: '5. Pantallas y OLEDs',
  COMMUNICATION: '6. Comunicación y Conectividad',
  POWER: '7. Energía y Reguladores',
  SIGNAL_ADAPTATION: '8. Adaptación de Señales',
};

export const MODULE_CATEGORY_SHORT_LABELS: Record<HardwareModuleCategory, string> = {
  SENSORS: 'Sensores',
  MOTORS: 'Motores',
  RELAYS: 'Relés',
  LIGHT_SOUND: 'Luz/Audio',
  DISPLAYS: 'Pantallas',
  COMMUNICATION: 'Comms',
  POWER: 'Energía',
  SIGNAL_ADAPTATION: 'Señales',
};

export const MODULE_CATEGORY_COLORS: Record<HardwareModuleCategory, string> = {
  SENSORS: '#14B8A6',
  MOTORS: '#A855F7',
  RELAYS: '#3B82F6',
  LIGHT_SOUND: '#EC4899',
  DISPLAYS: '#00F5D4',
  COMMUNICATION: '#06B6D4',
  POWER: '#F59E0B',
  SIGNAL_ADAPTATION: '#10B981',
};

function inferPinRole(label: string): ModulePinRole {
  const u = label.toUpperCase();
  if (u.includes('VCC') || u.includes('5V') || u.includes('3V') || u.includes('3.3') || u.includes('VIN') || u.includes('IN+') || u.includes('OUT+')) return 'vcc';
  if (u.includes('GND') || u.includes('IN-') || u.includes('OUT-') || u === '-') return 'gnd';
  if (u.includes('SDA')) return 'sda';
  if (u.includes('SCL')) return 'scl';
  if (u.includes('TRIG')) return 'trig';
  if (u.includes('ECHO')) return 'echo';
  if (u === 'IN1') return 'in1';
  if (u === 'IN2') return 'in2';
  if (u.includes('PWM') || u.includes('STEP') || u.includes('SIG')) return 'pwm';
  if (u.includes('TX') || u.includes('RX')) return 'uart';
  if (u.includes('MOSI') || u.includes('MISO') || u.includes('SCK') || u.includes('CS') || u.includes('DIN') || u.includes('CLK')) return 'spi';
  if (u.includes('AO') || u.includes('A0') || u.includes('OUT') || u.includes('ADC')) return 'analog';
  return 'signal';
}

export function buildPinsLayout(pinLabels: string[], width = 132): { pins: ModulePinDef[]; height: number } {
  const leftLabels: string[] = [];
  const rightLabels: string[] = [];
  pinLabels.forEach((lbl, idx) => {
    if (pinLabels.length <= 4) {
      leftLabels.push(lbl);
    } else if (idx < Math.ceil(pinLabels.length / 2)) {
      leftLabels.push(lbl);
    } else {
      rightLabels.push(lbl);
    }
  });

  const rows = Math.max(leftLabels.length, rightLabels.length, 2);
  const startY = 28;
  const stepY = 18;
  const height = Math.max(66, startY + rows * stepY + 10);

  const pins: ModulePinDef[] = [
    ...leftLabels.map((label, i) => ({
      id: label.toLowerCase().replace(/[^a-z0-9]+/g, '_') || `p_l_${i}`,
      label,
      dx: 0,
      dy: startY + i * stepY,
      role: inferPinRole(label),
    })),
    ...rightLabels.map((label, i) => ({
      id: label.toLowerCase().replace(/[^a-z0-9]+/g, '_') || `p_r_${i}`,
      label,
      dx: width,
      dy: startY + i * stepY,
      role: inferPinRole(label),
    })),
  ];
  return { pins, height };
}

const BASE_HARDWARE_MODULES: HardwareModuleSpec[] = [
  // =========================================================================
  // 1. SENSORES COMERCIALES (ESP32 / Arduino) — 15 módulos (12 solicitados + LDR/Pulsador/Pot)
  // =========================================================================
  {
    id: 'dht11',
    type: 'dht11',
    name: 'Sensor Temperatura y Humedad DHT11',
    shortLabel: 'DHT11',
    category: 'SENSORS',
    description: 'Sensor digital básico de temperatura y humedad relativa para prácticas educativas.',
    defaultValue: '0–50°C · 20–80%',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.5V DC',
    interfaceType: 'Digital 1-Wire propietario',
    keySpecs: [
      'Rango temperatura: 0 °C a 50 °C (±2 °C)',
      'Rango humedad: 20 % a 80 % RH (±5 %)',
      'Frecuencia máxima de muestreo: 1 Hz (1 lectura/seg)',
      'Consumo típico: 0.3 mA en medición',
    ],
    advantages: [
      'Muy económico y ampliamente soportado por librerías Arduino/MicroPython.',
      'Solo ocupa un único pin GPIO digital (en módulo PCB ya incluye resistencia pull-up).',
    ],
    disadvantages: [
      'Baja precisión (±2 °C) y no mide temperaturas bajo cero.',
      'Latencia lenta: exige esperar al menos 1 segundo entre lecturas consecutivas.',
    ],
    esp32CompatibilityNote: '100% compatible con ESP32 y ESP8266 alimentado a 3.3V (no requiere level shifter).',
    wiringNotes: 'Conecta DATA a cualquier GPIO digital libre; en sensor suelto (4 pines) agrega pull-up de 10kΩ a 3.3V.',
    color: '#06B6D4',
    width: 120,
    height: 76,
    bomName: 'Módulo Sensor DHT11',
    unitCostUsd: 1.4,
    associatedBlockTypes: ['magia_dht_read'],
    badgeIcon: '🌡️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 26, role: 'vcc' },
      { id: 'data', label: 'DATA', dx: 0, dy: 46, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'dht',
    type: 'dht',
    name: 'Sensor DHT22 (AM2302) Alta Precisión',
    shortLabel: 'DHT22 / AM2302',
    category: 'SENSORS',
    description: 'Versión precisa de temperatura y humedad relativa con soporte bajo cero.',
    defaultValue: '-40–80°C · 0.1°C',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.5V DC',
    interfaceType: 'Digital 1-Wire propietario',
    keySpecs: [
      'Rango temperatura: -40 °C a +80 °C (±0.5 °C)',
      'Rango humedad: 0 % a 100 % RH (±2 %)',
      'Resolución: 0.1 °C y 0.1 % RH',
      'Frecuencia de muestreo: 0.5 Hz (cada 2 segundos)',
    ],
    advantages: [
      'Cuatro veces más preciso que el DHT11 y opera en climas bajo cero.',
      'Compatible pin a pin y en código con la misma librería DHT.',
    ],
    disadvantages: [
      'Tiempo de muestreo aún más lento (2 segundos entre lecturas).',
      'Sensible a condensación prolongada en exteriores sin carcasa.',
    ],
    esp32CompatibilityNote: 'Compatible directo a 3.3V en ESP32/ESP8266; evita pines strapping al arrancar.',
    wiringNotes: 'Requiere pull-up de 4.7kΩ–10kΩ entre DATA y VCC si no viene en módulo PCB.',
    color: '#0EA5E9',
    width: 126,
    height: 76,
    bomName: 'Módulo Sensor DHT22 (AM2302)',
    unitCostUsd: 3.6,
    associatedBlockTypes: ['magia_dht_read'],
    badgeIcon: '🌡️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 26, role: 'vcc' },
      { id: 'data', label: 'DATA', dx: 0, dy: 46, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'bme280',
    type: 'bme280',
    name: 'Sensor Ambiental BME280 (Temp/Hum/Presión)',
    shortLabel: 'BME280 I2C',
    category: 'SENSORS',
    description: 'Sensor barométrico industrial Bosch de temperatura, humedad y presión atmosférica.',
    defaultValue: 'I2C 0x76/0x77',
    voltage: '3.3V',
    voltageRange: '1.8V – 3.6V DC (módulos con LDO: 5V)',
    interfaceType: 'I2C (0x76 / 0x77) o SPI',
    keySpecs: [
      'Temperatura: -40 °C a +85 °C (±1.0 °C)',
      'Presión: 300 a 1100 hPa (±1 hPa → altimetría ±1 m)',
      'Humedad: 0–100 % RH (±3 %)',
      'Consumo ultrabajo: 3.6 µA a 1 Hz',
    ],
    advantages: [
      'Comparte el bus I2C con pantallas OLED y otros sensores sin gastar pines extra.',
      'Respuesta ultrarrápida y excelente precisión para estaciones meteorológicas e IoT a batería.',
    ],
    disadvantages: [
      'Muchos módulos baratos son BMP280 (sin humedad) o solo toleran 3.3V sin regulador.',
      'Puede sufrir leve autocalentamiento si se muestrea continuamente a alta frecuencia.',
    ],
    esp32CompatibilityNote: 'Ideal para ESP32/ESP8266 a 3.3V nativo. Conecta SDA/SCL al bus I2C de la placa.',
    wiringNotes: 'Verifica la dirección I2C (0x76 con SDO a GND, 0x77 con SDO a VCC).',
    color: '#0D9488',
    width: 126,
    height: 86,
    bomName: 'Módulo Sensor Ambiental BME280 (I2C)',
    unitCostUsd: 4.2,
    associatedBlockTypes: ['magia_bme280_read'],
    badgeIcon: '🌤️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
    ],
  },
  {
    id: 'ds18b20',
    type: 'ds18b20',
    name: 'Sonda Térmica DS18B20 (Sumergible 1-Wire)',
    shortLabel: 'DS18B20 1-Wire',
    category: 'SENSORS',
    description: 'Sensor digital de temperatura en encapsulado metálico impermeable con dirección única de 64 bits.',
    defaultValue: '-55 a 125°C',
    voltage: '3.3V–5V',
    voltageRange: '3.0V – 5.5V DC',
    interfaceType: 'Bus Dallas 1-Wire',
    keySpecs: [
      'Rango: -55 °C a +125 °C (±0.5 °C entre -10 °C y +85 °C)',
      'Resolución programable: 9 a 12 bits (0.0625 °C)',
      'Múltiples sondas en un solo cable (ROM única de 64 bits)',
      'Versión sonda acero inoxidable resistente al agua',
    ],
    advantages: [
      'Permite conectar decenas de sensores en paralelo usando un solo pin GPIO.',
      'Soporta líquidos, acuarios, suelos y cables largos sin pérdida analógica.',
    ],
    disadvantages: [
      'Conversión de 12 bits tarda hasta 750 ms (puede bloquear si no se lee asíncrono).',
      'Obligatorio colocar resistencia pull-up externa de 4.7 kΩ entre DATA y VCC.',
    ],
    esp32CompatibilityNote: 'Totalmente compatible con ESP32/ESP8266 a 3.3V con pull-up de 4.7 kΩ a 3.3V.',
    wiringNotes: 'Cable rojo=VCC, negro=GND, amarillo/blanco=DATA + resistencia 4.7kΩ a VCC.',
    color: '#0284C7',
    width: 126,
    height: 76,
    bomName: 'Sonda Temperatura DS18B20 Impermeable',
    unitCostUsd: 2.3,
    associatedBlockTypes: ['magia_digital_read'],
    badgeIcon: '💧',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 26, role: 'vcc' },
      { id: 'dq', label: 'DQ', dx: 0, dy: 46, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'ultrasonic',
    type: 'ultrasonic',
    name: 'Sensor Ultrasónico HC-SR04',
    shortLabel: 'HC-SR04',
    category: 'SENSORS',
    description: 'Mide distancias de 2 cm a 400 cm mediante pulsos ultrasónicos a 40 kHz.',
    defaultValue: '2–400 cm',
    voltage: '5V',
    voltageRange: '5.0V DC (versión HC-SR04P: 3.3V–5V)',
    interfaceType: 'Digital (TRIG / ECHO pulso)',
    keySpecs: [
      'Rango: 2 cm a 400 cm · Resolución ~0.3 cm',
      'Ángulo de detección efectivo: 15°',
      'Frecuencia ultrasónica: 40 kHz · Corriente: 15 mA',
      'Pulso de disparo TRIG: 10 µs',
    ],
    advantages: [
      'Bajo costo, fácil de programar y no se ve afectado por luz solar ni objetos transparentes.',
      'Ideal para robots evita-obstáculos y medición de nivel de tanques.',
    ],
    disadvantages: [
      'El pin ECHO del modelo clásico entrega 5V (riesgo para entradas 3.3V de ESP32/ESP8266).',
      'Superficies blandas (tela, espuma) o ángulos muy inclinados absorben o desvían el eco.',
    ],
    esp32CompatibilityNote: '⚠️ Usar divisor resistivo (1kΩ + 2kΩ) o conversor 5V→3.3V en ECHO (o comprar versión HC-SR04P 3.3V).',
    wiringNotes: 'Alimentar VCC con 5V (VIN); nunca asignar TRIG y ECHO al mismo GPIO.',
    color: '#14B8A6',
    width: 124,
    height: 82,
    bomName: 'Sensor Ultrasónico HC-SR04',
    unitCostUsd: 1.8,
    associatedBlockTypes: ['magia_ultrasonic_read'],
    badgeIcon: '📏',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'trig', label: 'TRIG', dx: 0, dy: 44, role: 'trig' },
      { id: 'echo', label: 'ECHO', dx: 0, dy: 64, role: 'echo' },
      { id: 'gnd', label: 'GND', dx: 124, dy: 44, role: 'gnd' },
    ],
  },
  {
    id: 'vl53l0x',
    type: 'vl53l0x',
    name: 'Sensor Láser ToF VL53L0X (I2C)',
    shortLabel: 'VL53L0X Láser',
    category: 'SENSORS',
    description: 'Telémetro óptico láser Tiempo de Vuelo (Time-of-Flight) infrarrojo de 940 nm.',
    defaultValue: '3–200 cm I2C',
    voltage: '3.3V–5V',
    voltageRange: '2.8V – 5.0V DC (con regulador integrado)',
    interfaceType: 'I2C (0x29)',
    keySpecs: [
      'Rango: 30 mm a 2000 mm (precisión ±3 %)',
      'Láser VCSEL 940 nm Clase 1 (seguro para la vista)',
      'Tiempo de lectura: 20 ms – 50 ms',
      'Interfaz I2C hasta 400 kHz con pin XSHUT',
    ],
    advantages: [
      'Haz estrecho y milimétrico: no rebota en paredes cercanas como el ultrasonido.',
      'Funciona nativo a 3.3V por bus I2C sin divisores de voltaje.',
    ],
    disadvantages: [
      'La luz solar directa intensa reduce su alcance máximo.',
      'Superficies negras mate muy oscuras o espejos en ángulo reducen precisión.',
    ],
    esp32CompatibilityNote: '100% compatible nativo a 3.3V por I2C con ESP32 y ESP8266.',
    wiringNotes: 'Conecta SDA y SCL al bus I2C; usa XSHUT para cambiar dirección si conectas varios.',
    color: '#00D4FF',
    width: 126,
    height: 86,
    bomName: 'Módulo Sensor Láser ToF VL53L0X',
    unitCostUsd: 4.5,
    associatedBlockTypes: ['magia_ultrasonic_read'],
    badgeIcon: '🎯',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
    ],
  },
  {
    id: 'mpu6050',
    type: 'mpu6050',
    name: 'IMU 6-DOF MPU6050 (Acelerómetro + Giroscopio)',
    shortLabel: 'MPU6050 IMU',
    category: 'SENSORS',
    description: 'Unidad de medición inercial de 6 ejes con procesador digital de movimiento (DMP).',
    defaultValue: '6-DOF I2C 0x68',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC (regulador 3.3V en placa GY-521)',
    interfaceType: 'I2C (0x68 / 0x69)',
    keySpecs: [
      'Acelerómetro 3 ejes: ±2g / ±4g / ±8g / ±16g (ADC 16-bit)',
      'Giroscopio 3 ejes: ±250 a ±2000 °/s (ADC 16-bit)',
      'Sensor de temperatura interna del silicio',
      'Soporte de interrupción INT y bus auxiliar I2C',
    ],
    advantages: [
      'Alta resolución 16-bit para robots autobalanceados, drones y control por gestos.',
      'Estándar universal con librerías optimizadas para filtro complementario y Kalman.',
    ],
    disadvantages: [
      'Sin magnetómetro: el eje Yaw (guiñada) sufre deriva acumulada con el tiempo.',
      'Requiere calibración de offsets en reposo para mediciones angulares precisas.',
    ],
    esp32CompatibilityNote: 'Compatible directo por I2C 3.3V en ESP32/ESP8266 (pin AD0 selecciona 0x68 o 0x69).',
    color: '#6366F1',
    width: 128,
    height: 86,
    bomName: 'Módulo IMU 6 Ejes MPU6050 (GY-521)',
    unitCostUsd: 2.6,
    associatedBlockTypes: [],
    badgeIcon: '🧭',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
    ],
  },
  {
    id: 'pir',
    type: 'pir',
    name: 'Sensor Movimiento PIR HC-SR501',
    shortLabel: 'PIR HC-SR501',
    category: 'SENSORS',
    description: 'Detector infrarrojo pasivo de movimiento humano con lente Fresnel y potenciómetros de ajuste.',
    defaultValue: '3–7 m · 3.3V OUT',
    voltage: '5V',
    voltageRange: '4.5V – 20V DC (salida lógica 3.3V)',
    interfaceType: 'Digital (OUT 3.3V)',
    keySpecs: [
      'Alcance ajustable: 3 m a 7 m · Cono ~110°',
      'Retardo de pulso ajustable: 5 s a 300 s',
      'Salida digital nativa de 3.3V (compatible directa con ESP32)',
      'Consumo en reposo muy bajo (~65 µA)',
    ],
    advantages: [
      'Salida lógica de 3.3V segura para ESP32/ESP8266 aunque se alimente con 5V.',
      'Ajuste por hardware de sensibilidad y tiempo de retención.',
    ],
    disadvantages: [
      'Requiere ~30–60 segundos de estabilización térmica al encender.',
      'Puede dar falsos disparos cerca de ventanas soleadas, calefactores o mascotas.',
    ],
    esp32CompatibilityNote: 'Alimenta VCC con 5V (VIN), pero su pin OUT ya entrega 3.3V seguro para cualquier GPIO.',
    color: '#10B981',
    width: 122,
    height: 76,
    bomName: 'Sensor Movimiento PIR HC-SR501',
    unitCostUsd: 1.9,
    associatedBlockTypes: ['magia_pir_read'],
    badgeIcon: '🏃',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 26, role: 'vcc' },
      { id: 'out', label: 'OUT', dx: 0, dy: 46, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'mq2',
    type: 'mq2',
    name: 'Sensor de Gas y Humo MQ-2',
    shortLabel: 'Gas MQ-2',
    category: 'SENSORS',
    description: 'Sensor electroquímico de SnO2 para detección de GLP, propano, metano, hidrógeno y humo.',
    defaultValue: '300–10000 ppm',
    voltage: '5V',
    voltageRange: '5.0V DC (±0.1V para calentador interno)',
    interfaceType: 'Analógico (AO) + Digital (DO)',
    keySpecs: [
      'Gases: GLP, propano, metano, alcohol, humo (300–10,000 ppm)',
      'Consumo calentador interno: ~150–180 mA a 5V',
      'Salida analógica proporcional (AO) y umbral ajustable (DO)',
      'Tiempo de precalentamiento inicial: 20 s – 3 min',
    ],
    advantages: [
      'Doble salida (AO para lectura continua y DO con comparador LM393 para alarmas rápidas).',
      'Alta sensibilidad a fugas domésticas de gas y humo.',
    ],
    disadvantages: [
      'Alto consumo energético por su resistencia calefactora (no apto para baterías pequeñas).',
      'No distingue qué gas específico está presente; entrega hasta 5V en AO (riesgo en ADC 3.3V).',
    ],
    esp32CompatibilityNote: '⚠️ Alimenta a 5V y coloca un divisor resistivo en AO para no superar 3.3V en el ADC de ESP32/ESP8266.',
    color: '#FB923C',
    width: 124,
    height: 82,
    bomName: 'Módulo Sensor Gas/Humo MQ-2',
    unitCostUsd: 2.4,
    associatedBlockTypes: ['magia_analog_read'],
    badgeIcon: '💨',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'do', label: 'DO', dx: 0, dy: 60, role: 'signal' },
      { id: 'ao', label: 'AO', dx: 0, dy: 76, role: 'analog' },
    ],
  },
  {
    id: 'soil_moisture',
    type: 'soil_moisture',
    name: 'Sensor Humedad de Suelo Capacitivo v1.2',
    shortLabel: 'Humedad Suelo',
    category: 'SENSORS',
    description: 'Sonda capacitiva anticorrosión para agricultura inteligente y riego automatizado.',
    defaultValue: 'Capacitivo ADC',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.5V DC',
    interfaceType: 'Analógico (AOUT 0–3.0V)',
    keySpecs: [
      'Salida analógica inversamente proporcional a la humedad (0–3.0V)',
      'Tecnología capacitiva con PCB recubierto (sin electrodos metálicos expuestos)',
      'Corriente de operación: ~5 mA',
      'Regulador TL555 / LDO integrado',
    ],
    advantages: [
      'No sufre electrólisis ni corrosión como los sensores resistivos de horquilla.',
      'Salida limitada a ~3.0V: directamente compatible con ADC de ESP32 y ESP8266.',
    ],
    disadvantages: [
      'Requiere calibración en seco (aire) y en húmedo (agua) para convertir a % real.',
      'La electrónica superior del PCB no es sumergible (conviene sellar bordes con barniz/silicona).',
    ],
    esp32CompatibilityNote: '100% compatible a 3.3V con ESP32 (ADC1: GPIO 32–39) y ESP8266 (A0).',
    color: '#22C55E',
    width: 126,
    height: 76,
    bomName: 'Sensor Humedad de Suelo Capacitivo v1.2',
    unitCostUsd: 1.8,
    associatedBlockTypes: ['magia_analog_read'],
    badgeIcon: '🌱',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 26, role: 'vcc' },
      { id: 'ao', label: 'AOUT', dx: 0, dy: 46, role: 'analog' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'max30102',
    type: 'max30102',
    name: 'Sensor Biomédico MAX30102 (Pulso y SpO2)',
    shortLabel: 'MAX30102 SpO2',
    category: 'SENSORS',
    description: 'Oxímetro de pulso y monitor de frecuencia cardíaca óptico con LEDs rojo e infrarrojo.',
    defaultValue: 'PPG I2C 0x57',
    voltage: '3.3V',
    voltageRange: '3.3V DC (1.8V interno con LDO en placa)',
    interfaceType: 'I2C (0x57)',
    keySpecs: [
      'LED Rojo (660 nm) + LED IR (880 nm) + fotodetector integrado',
      'ADC de 18 bits con rechazo de luz ambiental',
      'Buffer FIFO de 32 muestras e interrupción INT',
      'Consumo en modo espera: 0.7 µA',
    ],
    advantages: [
      'Permite proyectos biomédicos reales (BPM y saturación O2) en formato diminuto.',
      'Comunicación I2C nativa a 3.3V con filtrado óptico integrado.',
    ],
    disadvantages: [
      'Muy sensible a artefactos de movimiento si el dedo presiona demasiado o se mueve.',
      'El cálculo de SpO2 requiere algoritmos de señal (AC/DC ratio) y calibración.',
    ],
    esp32CompatibilityNote: 'Excelente pareja con ESP32 a 3.3V (el doble núcleo procesa bien el filtrado PPG).',
    color: '#F43F5E',
    width: 128,
    height: 86,
    bomName: 'Módulo Oxímetro y Pulso MAX30102',
    unitCostUsd: 4.0,
    associatedBlockTypes: [],
    badgeIcon: '❤️',
    pins: [
      { id: 'vcc', label: 'VIN', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
    ],
  },
  {
    id: 'acs712',
    type: 'acs712',
    name: 'Sensor de Corriente Hall ACS712 (5A / 20A / 30A)',
    shortLabel: 'ACS712 Corriente',
    category: 'SENSORS',
    description: 'Mide corriente AC y DC por efecto Hall con aislamiento galvánico de 2.1 kV.',
    defaultValue: 'Hall ±5A/20A/30A',
    voltage: '5V',
    voltageRange: '5.0V DC estricto',
    interfaceType: 'Analógico (OUT centrado en VCC/2 = 2.5V)',
    keySpecs: [
      'Sensibilidad: 185 mV/A (5A), 100 mV/A (20A), 66 mV/A (30A)',
      'Resistencia interna del conductor: 1.2 mΩ',
      'Aislamiento eléctrico: 2.1 kV RMS entre terminales IP+/IP- y lógica',
      'Ancho de banda: 80 kHz (mide DC y AC 50/60 Hz)',
    ],
    advantages: [
      'Mide corriente bidireccional (AC y DC) sin insertar resistencias shunt calientes.',
      'Provee aislamiento galvánico respecto a la carga de potencia.',
    ],
    disadvantages: [
      'Solo opera a 5V: su salida alcanza 4.5V (excede el límite de 3.3V de ESP32/ESP8266).',
      'Susceptible a campos magnéticos externos y ruido en corrientes muy bajas (<100 mA).',
    ],
    esp32CompatibilityNote: '⚠️ Usar divisor resistivo o ADC ADS1115 en la salida OUT para proteger el ADC 3.3V de ESP32.',
    color: '#EAB308',
    width: 126,
    height: 76,
    bomName: 'Módulo Sensor Corriente ACS712 (20A)',
    unitCostUsd: 2.5,
    associatedBlockTypes: ['magia_analog_read'],
    badgeIcon: '⚡',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 26, role: 'vcc' },
      { id: 'out', label: 'OUT', dx: 0, dy: 46, role: 'analog' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'ldr',
    type: 'ldr',
    name: 'Módulo Sensor de Luz LDR (Fotorresistencia)',
    shortLabel: 'Módulo LDR',
    category: 'SENSORS',
    description: 'Fotorresistencia GL5528 con comparador LM393 y salidas analógica/digital.',
    defaultValue: 'Luz ADC',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC',
    interfaceType: 'Analógico (AO) / Digital (DO)',
    keySpecs: [
      'Resistencia en luz: ~5–10 kΩ · Oscuridad: >1 MΩ',
      'Pico espectral: 540 nm (espectro visible humano)',
      'Potenciómetro integrado para umbral digital DO',
    ],
    advantages: [
      'Muy económico y sencillo para farolas automáticas y seguidores solares.',
      'Al alimentarlo con 3.3V su salida AO es directamente segura para ESP32/ESP8266.',
    ],
    disadvantages: [
      'Respuesta no lineal en Lux (requiere curva de calibración si buscas Lux exactos).',
      'Contiene sulfuro de cadmio y respuesta lenta (~30 ms) frente a fotodiodos.',
    ],
    esp32CompatibilityNote: '100% compatible alimentado a 3.3V conectado a cualquier pin ADC.',
    color: '#F59E0B',
    width: 118,
    height: 74,
    bomName: 'Módulo Sensor de Luz LDR',
    unitCostUsd: 1.1,
    associatedBlockTypes: ['magia_ldr_read'],
    badgeIcon: '☀️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'ao', label: 'AO', dx: 0, dy: 44, role: 'analog' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'button',
    type: 'button',
    name: 'Pulsador Táctil (Botón Momentáneo)',
    shortLabel: 'Pulsador',
    category: 'SENSORS',
    description: 'Interruptor momentáneo normalmente abierto (NO) ideal con INPUT_PULLUP interno.',
    defaultValue: 'NO 6×6mm',
    voltage: '3.3V–5V',
    voltageRange: '0V – 12V DC (máx 50 mA)',
    interfaceType: 'Digital (INPUT_PULLUP)',
    keySpecs: [
      'Contacto momentáneo SPST normalmente abierto',
      'Corriente máxima de contacto: 50 mA',
      'Vida útil típica: 100,000 ciclos',
    ],
    advantages: [
      'Con INPUT_PULLUP no requiere resistencia externa.',
      'Compatible con cualquier microcontrolador.',
    ],
    disadvantages: [
      'Presenta rebote mecánico (bounce) de 5–20 ms al presionar.',
      'En ESP32 GPIO 34–39 no hay resistencia pull-up interna (requiere 10kΩ externa).',
    ],
    esp32CompatibilityNote: 'Usa GPIOs con pull-up interno (evita GPIO 34–39 sin resistencia externa).',
    color: '#38BDF8',
    width: 104,
    height: 56,
    bomName: 'Botón Pulsador Táctil 6x6mm',
    unitCostUsd: 0.15,
    associatedBlockTypes: ['magia_button_read', 'magia_digital_read'],
    badgeIcon: '🔘',
    pins: [
      { id: 'a', label: 'SIG', dx: 0, dy: 30, role: 'signal' },
      { id: 'b', label: 'GND', dx: 104, dy: 30, role: 'gnd' },
    ],
  },
  {
    id: 'potentiometer',
    type: 'potentiometer',
    name: 'Potenciómetro Rotativo Lineal 10kΩ',
    shortLabel: 'Potenciómetro 10k',
    category: 'SENSORS',
    description: 'Divisor de voltaje manual variable para regular brillo, ángulos de servo o consignas PID.',
    defaultValue: '10 kΩ Lineal',
    voltage: '3.3V–5V',
    voltageRange: '0V – VCC (3.3V en ESP32/ESP8266)',
    interfaceType: 'Analógico (ADC)',
    keySpecs: [
      'Resistencia total: 10 kΩ curva B (lineal)',
      'Ángulo de rotación: ~270°',
      'Potencia disipada: 0.2 W',
    ],
    advantages: [
      'Control manual continuo, intuitivo y sin latencia.',
      'El valor 10 kΩ minimiza el consumo (<0.5 mA) y entrega buena impedancia al ADC.',
    ],
    disadvantages: [
      'Desgaste mecánico en uso intensivo y ligero ruido eléctrico en el cursor.',
      'En ESP32 el ADC presenta ligera no linealidad en los extremos (<0.1V y >3.1V).',
    ],
    esp32CompatibilityNote: 'Alimenta el extremo VCC con 3.3V (nunca 5V) para no dañar el ADC de ESP32/ESP8266.',
    color: '#CA8A04',
    width: 120,
    height: 74,
    bomName: 'Potenciómetro Lineal 10kΩ',
    unitCostUsd: 0.5,
    associatedBlockTypes: ['magia_pot_read', 'magia_analog_read'],
    badgeIcon: '🎛️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'wiper', label: 'OUT', dx: 0, dy: 44, role: 'analog' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },

  // =========================================================================
  // 2. CONTROLADORES DE MOTORES (DC, PAP, Servos, Brushless) — 8 módulos
  // =========================================================================
  {
    id: 'l298n',
    type: 'l298n',
    name: 'Puente H Dual L298N (Motores DC / PAP)',
    shortLabel: 'Puente H L298N',
    category: 'MOTORS',
    description: 'Driver clásico bipolar dual para controlar 2 motores DC bidireccionales o 1 motor paso a paso bipolar.',
    defaultValue: '2A/ch · 5–35V',
    voltage: '5V–35V',
    voltageRange: 'Motor: 5V – 35V DC · Lógica: 5V',
    interfaceType: 'Digital + PWM (IN1–IN4, ENA/ENB)',
    keySpecs: [
      'Corriente máxima: 2A por canal (pico 3A) con disipador',
      'Regulador 78M05 integrado (entrega 5V si Vmotor ≤ 12V)',
      'Diodos de rueda libre (flyback) incorporados',
      'Control de sentido (IN1/IN2) y velocidad (PWM en ENA/ENB)',
    ],
    advantages: [
      'Robusto, económico, soporta hasta 35V y fácil de cablear con borneras de tornillo.',
      'Permite alimentar el microcontrolador desde su salida 5V auxiliar (con jumper puesto).',
    ],
    disadvantages: [
      'Tecnología BJT antigua: pierde entre 1.8V y 3.2V de caída de tensión (se calienta bastante).',
      'Ineficiente para baterías de 3.7V–6V (mejor usar TB6612FNG).',
    ],
    esp32CompatibilityNote: 'Acepta lógica 3.3V en IN1–IN4/ENA (umbral VIH = 2.3V). Une siempre el GND de ESP32 con GND del L298N.',
    color: '#DC2626',
    width: 136,
    height: 92,
    bomName: 'Módulo Driver Puente H L298N',
    unitCostUsd: 3.1,
    associatedBlockTypes: ['magia_l298n_motor'],
    badgeIcon: '⚙️',
    pins: [
      { id: 'in1', label: 'IN1', dx: 0, dy: 26, role: 'in1' },
      { id: 'in2', label: 'IN2', dx: 0, dy: 46, role: 'in2' },
      { id: 'vcc', label: '12V', dx: 0, dy: 66, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 82, role: 'gnd' },
    ],
  },
  {
    id: 'tb6612fng',
    type: 'tb6612fng',
    name: 'Driver Dual MOSFET TB6612FNG (Motores DC)',
    shortLabel: 'TB6612FNG',
    category: 'MOTORS',
    description: 'Reemplazo moderno basado en MOSFET del L298N con altísima eficiencia y tamaño compacto.',
    defaultValue: '1.2A cont / 3.2A pico',
    voltage: '2.7V–15V',
    voltageRange: 'Motor VM: 4.5V–13.5V · Lógica VCC: 2.7V–5.5V',
    interfaceType: 'Digital + PWM (AIN1/AIN2/PWMA/STBY)',
    keySpecs: [
      'Corriente: 1.2 A continua por canal (pico 3.2 A)',
      'Resistencia interna Rds(on) ~0.5 Ω (mínima pérdida de voltaje)',
      'Frecuencia PWM soportada hasta 100 kHz',
      'Pin STBY para modo reposo de ultrabajo consumo',
    ],
    advantages: [
      'Casi no se calienta ni desperdicia voltaje de batería comparado con el L298N.',
      'Tamaño miniatura ideal para robots minisumo, seguidores de línea y chasis a baterías LiPo.',
    ],
    disadvantages: [
      'Menor voltaje máximo (13.5V–15V) que el L298N (35V).',
      'Requiere poner el pin STBY en HIGH (o a 3.3V) para habilitar los motores.',
    ],
    esp32CompatibilityNote: 'Excelente con ESP32/ESP8266: conecta VCC lógico a 3.3V y VM a la batería del motor.',
    color: '#9333EA',
    width: 136,
    height: 98,
    bomName: 'Módulo Driver Motor MOSFET TB6612FNG',
    unitCostUsd: 2.9,
    associatedBlockTypes: ['magia_l298n_motor'],
    badgeIcon: '🏎️',
    pins: [
      { id: 'vm', label: 'VM', dx: 0, dy: 26, role: 'vcc' },
      { id: 'vcc', label: 'VCC', dx: 0, dy: 44, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
      { id: 'stby', label: 'STBY', dx: 0, dy: 80, role: 'signal' },
      { id: 'in1', label: 'AIN1', dx: 136, dy: 26, role: 'in1' },
      { id: 'in2', label: 'AIN2', dx: 136, dy: 44, role: 'in2' },
      { id: 'pwma', label: 'PWMA', dx: 136, dy: 62, role: 'pwm' },
    ],
  },
  {
    id: 'a4988',
    type: 'a4988',
    name: 'Driver Motor Paso a Paso A4988 (NEMA 17)',
    shortLabel: 'PAP A4988',
    category: 'MOTORS',
    description: 'Controlador microstepping bipolar con interfaz simple de 2 pines (STEP / DIR) para CNC e impresoras 3D.',
    defaultValue: '1/16 Microstep · 2A',
    voltage: '8V–35V',
    voltageRange: 'Motor VMOT: 8V–35V · Lógica VDD: 3V–5.5V',
    interfaceType: 'Digital STEP / DIR',
    keySpecs: [
      'Corriente: hasta 1A sin disipador, 2A con disipador + ventilación',
      'Micropasos: Full, 1/2, 1/4, 1/8 y 1/16',
      'Limitador de corriente ajustable mediante potenciómetro Vref',
      'Protección térmica y contra cortocircuito',
    ],
    advantages: [
      'Solo requiere 2 pines del microcontrolador (STEP y DIR) para mover un motor NEMA 17.',
      'Económico y con limitación activa de corriente por hardware.',
    ],
    disadvantages: [
      'Se destruye al instante si desconectas el motor con alimentación encendida.',
      'Requiere capacitor electrolítico de 100 µF en VMOT para evitar picos inductivos.',
    ],
    esp32CompatibilityNote: 'Compatible directo con lógica 3.3V conectando VDD a 3.3V y puenteando RESET con SLEEP.',
    color: '#EF4444',
    width: 136,
    height: 98,
    bomName: 'Driver Paso a Paso A4988 con Disipador',
    unitCostUsd: 2.2,
    associatedBlockTypes: ['magia_stepper_move'],
    badgeIcon: '🔩',
    pins: [
      { id: 'vmot', label: 'VMOT', dx: 0, dy: 26, role: 'vcc' },
      { id: 'vdd', label: 'VDD', dx: 0, dy: 44, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
      { id: 'step', label: 'STEP', dx: 136, dy: 26, role: 'pwm' },
      { id: 'dir', label: 'DIR', dx: 136, dy: 44, role: 'signal' },
      { id: 'en', label: 'EN', dx: 136, dy: 62, role: 'signal' },
    ],
  },
  {
    id: 'drv8825',
    type: 'drv8825',
    name: 'Driver Motor Paso a Paso DRV8825 (1/32 Microstep)',
    shortLabel: 'PAP DRV8825',
    category: 'MOTORS',
    description: 'Driver paso a paso bipolar de mayor potencia y micropaso fino (hasta 1/32) compatible con zócalo StepStick.',
    defaultValue: '1/32 Microstep · 2.5A',
    voltage: '8.2V–45V',
    voltageRange: 'Motor VMOT: 8.2V – 45V · Lógica interna 3.3V',
    interfaceType: 'Digital STEP / DIR',
    keySpecs: [
      'Corriente: hasta 1.5A sin disipador / 2.2–2.5A refrigerado',
      'Micropasos hasta 1/32 (movimiento más suave que A4988)',
      'No requiere alimentación lógica VDD externa (regulador interno)',
      'Voltaje máximo de motor hasta 45V DC',
    ],
    advantages: [
      'Mayor corriente, mayor voltaje (45V) y el doble de resolución (1/32) frente al A4988.',
      'Compatible directo con señales de 3.3V y 5V sin pin VDD separado.',
    ],
    disadvantages: [
      'Genera ruido audible (silbido) a bajas velocidades frente a drivers TMC2209.',
      'El potenciómetro Vref suele venir invertido respecto al A4988 (verifica pinout antes de enchufar).',
    ],
    esp32CompatibilityNote: '100% compatible con ESP32/ESP8266 a 3.3V en STEP y DIR; usa condensador 100 µF en VMOT.',
    color: '#7C3AED',
    width: 136,
    height: 98,
    bomName: 'Driver Paso a Paso DRV8825 con Disipador',
    unitCostUsd: 3.0,
    associatedBlockTypes: ['magia_stepper_move'],
    badgeIcon: '⚙️',
    pins: [
      { id: 'vmot', label: 'VMOT', dx: 0, dy: 26, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 44, role: 'gnd' },
      { id: 'fault', label: 'FLT', dx: 0, dy: 62, role: 'signal' },
      { id: 'step', label: 'STEP', dx: 136, dy: 26, role: 'pwm' },
      { id: 'dir', label: 'DIR', dx: 136, dy: 44, role: 'signal' },
      { id: 'en', label: 'EN', dx: 136, dy: 62, role: 'signal' },
    ],
  },
  {
    id: 'uln2003_28byj48',
    type: 'uln2003_28byj48',
    name: 'Driver Unipolar ULN2003 + Motor 28BYJ-48',
    shortLabel: 'ULN2003 + 28BYJ',
    category: 'MOTORS',
    description: 'Kit educativo de motor paso a paso unipolar 5V con reductora 1:64 y matriz Darlington ULN2003.',
    defaultValue: '5V · 2048 pasos/rev',
    voltage: '5V',
    voltageRange: '5V – 12V DC (motor estándar 5V)',
    interfaceType: 'Digital 4 fases (IN1–IN4)',
    keySpecs: [
      'Pasos por revolución completa: 2048 (paso completo) / 4096 (medio paso)',
      'Reductora interna ~64:1 · Corriente ~240 mA',
      '4 LEDs indicadores de bobina activa en la placa ULN2003',
      'Conector JST directo sin soldadura',
    ],
    advantages: [
      'Súper económico, seguro y didáctico (los LEDs muestran la secuencia de fases en vivo).',
      'Buen torque a bajas revoluciones gracias a su caja reductora.',
    ],
    disadvantages: [
      'Muy lento (~10–15 RPM máximo) y presenta holgura mecánica (backlash) en engranajes.',
      'Consume 4 pines GPIO del microcontrolador.',
    ],
    esp32CompatibilityNote: 'Alimenta la placa ULN2003 con 5V externo (no desde 3.3V) y conecta IN1–IN4 a GPIOs de ESP32.',
    color: '#8B5CF6',
    width: 136,
    height: 102,
    bomName: 'Kit Motor 28BYJ-48 + Driver ULN2003',
    unitCostUsd: 3.4,
    associatedBlockTypes: ['magia_stepper_move'],
    badgeIcon: '🔄',
    pins: [
      { id: 'in1', label: 'IN1', dx: 0, dy: 24, role: 'in1' },
      { id: 'in2', label: 'IN2', dx: 0, dy: 42, role: 'in2' },
      { id: 'in3', label: 'IN3', dx: 0, dy: 60, role: 'signal' },
      { id: 'in4', label: 'IN4', dx: 0, dy: 78, role: 'signal' },
      { id: 'vcc', label: '5V', dx: 136, dy: 34, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 136, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'pca9685',
    type: 'pca9685',
    name: 'Controlador 16 Canales PWM / Servos PCA9685 (I2C)',
    shortLabel: 'PCA9685 16ch I2C',
    category: 'MOTORS',
    description: 'Expansor I2C de 16 canales PWM de 12 bits ideal para brazos robóticos, hexápodos y dimerización LED.',
    defaultValue: '16ch 12-bit I2C',
    voltage: '3.3V–5V',
    voltageRange: 'Lógica VCC: 3.3V–5V · Bornera V+ servos: 5V–6V',
    interfaceType: 'I2C (0x40 – 0x7F, hasta 62 placas en cascada)',
    keySpecs: [
      '16 canales PWM independientes con resolución de 12 bits (4096 pasos)',
      'Frecuencia configurable: 24 Hz a 1526 Hz (50 Hz para servos)',
      'Bornera de potencia independiente V+ para alimentar múltiples servos',
      '6 puentes de dirección I2C (hasta 992 servos con 2 pines)',
    ],
    advantages: [
      'Controla hasta 16 servomotores usando solo 2 pines (SDA y SCL) sin jitter por CPU.',
      'Separa la alimentación de potencia de los servos (5V/6V) de la lógica 3.3V del ESP32.',
    ],
    disadvantages: [
      'Todos los 16 canales comparten la misma frecuencia PWM base.',
      'Requiere fuente externa de 5V de al menos 2A–5A en la bornera V+ para mover varios servos.',
    ],
    esp32CompatibilityNote: 'Ideal para ESP32/ESP8266: conecta VCC a 3.3V y V+ (bornera verde) a fuente externa 5V.',
    color: '#A855F7',
    width: 138,
    height: 92,
    bomName: 'Módulo Controlador 16 Servos PCA9685 (I2C)',
    unitCostUsd: 4.4,
    associatedBlockTypes: ['magia_servo_write'],
    badgeIcon: '🦾',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 78, role: 'sda' },
      { id: 'vplus', label: 'V+ 5V', dx: 138, dy: 42, role: 'vcc' },
    ],
  },
  {
    id: 'esc_bldc_30a',
    type: 'esc_bldc_30a',
    name: 'ESC Brushless 30A (Controlador BLDC PWM)',
    shortLabel: 'ESC BLDC 30A',
    category: 'MOTORS',
    description: 'Variador electrónico trifásico para motores brushless (drones, aeromodelismo y tracción eléctrica).',
    defaultValue: '30A · 2S–4S LiPo',
    voltage: '7.4V–14.8V',
    voltageRange: 'Batería: 2S–4S LiPo (7.4V–16.8V) · BEC 5V/2A',
    interfaceType: 'PWM Servo (1000–2000 µs a 50 Hz)',
    keySpecs: [
      'Corriente continua: 30 A (pico 40 A por 10 s)',
      'Salida BEC integrada de 5V / 2A para receptor/MCU',
      'Señal de control estándar RC: 1000 µs (paro) a 2000 µs (máximo)',
      'Salidas trifásicas U/V/W con protecciones térmicas y bajo voltaje',
    ],
    advantages: [
      'Permite aprovechar la altísima relación potencia/peso y eficiencia de motores sin escobillas.',
      'Se controla exactamente igual que un servomotor usando la librería Servo.',
    ],
    disadvantages: [
      'Exige secuencia obligatoria de armado/calibración (señal mínima) antes de girar.',
      'PELIGRO: retirar siempre hélices durante pruebas de banco; corrientes altas requieren cables gruesos.',
    ],
    esp32CompatibilityNote: 'Conecta solo señal PWM y GND al ESP32 (evita conectar el cable rojo +5V BEC si ya alimentas por USB).',
    color: '#D946EF',
    width: 130,
    height: 78,
    bomName: 'Controlador ESC Brushless 30A con BEC',
    unitCostUsd: 9.8,
    associatedBlockTypes: ['magia_servo_write'],
    badgeIcon: '🚁',
    pins: [
      { id: 'sig', label: 'PWM', dx: 0, dy: 26, role: 'pwm' },
      { id: 'bec', label: '5V BEC', dx: 0, dy: 46, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 64, role: 'gnd' },
    ],
  },
  {
    id: 'servo',
    type: 'servo',
    name: 'Servomotor SG90 Micro (0–180°)',
    shortLabel: 'Servo SG90',
    category: 'MOTORS',
    description: 'Micro servomotor de posición angular controlada con lazo cerrado interno.',
    defaultValue: '0–180° · 1.8 kg·cm',
    voltage: '5V',
    voltageRange: '4.8V – 6.0V DC',
    interfaceType: 'PWM 50 Hz (500–2400 µs)',
    keySpecs: [
      'Torque: 1.8 kg·cm a 4.8V · Velocidad: 0.1 s / 60°',
      'Corriente en vacío: ~100 mA · Corriente de bloqueo (stall): ~650 mA',
      'Ángulo nominal: 0° a 180°',
    ],
    advantages: [
      'Control angular directo con 1 solo pin PWM sin necesidad de driver externo.',
      'Compacto y económico para brazos didácticos, barreras y cámaras pan-tilt.',
    ],
    disadvantages: [
      'Engranajes plásticos frágiles si se fuerza mecánicamente contra un tope.',
      'Picos de corriente pueden reiniciar el ESP32/Arduino si se alimenta desde el USB.',
    ],
    esp32CompatibilityNote: 'Alimenta el servo con 5V externo (GND común); señal PWM 3.3V funciona bien en SG90.',
    color: '#C084FC',
    width: 118,
    height: 74,
    bomName: 'Servomotor SG90 9g',
    unitCostUsd: 2.5,
    associatedBlockTypes: ['magia_servo_write'],
    badgeIcon: '🦾',
    pins: [
      { id: 'sig', label: 'PWM', dx: 0, dy: 24, role: 'pwm' },
      { id: 'vcc', label: '5V', dx: 0, dy: 44, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },

  // =========================================================================
  // 3. MÓDULOS DE RELÉ Y POTENCIA — 4 módulos
  // =========================================================================
  {
    id: 'relay',
    type: 'relay',
    name: 'Relé Optoacoplado 1 Canal (5V / 3.3V)',
    shortLabel: 'Relé 1CH Opto',
    category: 'RELAYS',
    description: 'Interruptor electromecánico aislado por optoacoplador para conmutar cargas AC o DC.',
    defaultValue: '10A 250VAC',
    voltage: '5V',
    voltageRange: '5V DC (algunos modelos 3.3V o disparo H/L por jumper)',
    interfaceType: 'Digital (IN activo bajo o alto)',
    keySpecs: [
      'Capacidad contactos: 10A a 250V AC / 10A a 30V DC',
      'Contactos COM, NO (Normalmente Abierto) y NC (Cerrado)',
      'Consumo bobina activa: ~70 mA · Diodo flyback y optoacoplador',
    ],
    advantages: [
      'Aislamiento físico real entre el circuito de control y la red eléctrica.',
      'Conmuta tanto corriente alterna (lámparas, bombas) como continua.',
    ],
    disadvantages: [
      'Desgaste mecánico y chispas en cargas inductivas; no sirve para PWM rápido.',
      'Muchos módulos 5V son activos en BAJO y pueden no disparar bien con 3.3V sin transistor.',
    ],
    esp32CompatibilityNote: 'Prefiere módulos con jumper High/Low Trigger y optoacoplador, o versión bobina 3.3V.',
    color: '#3B82F6',
    width: 126,
    height: 76,
    bomName: 'Módulo Relé Optoacoplado 1 Canal',
    unitCostUsd: 1.5,
    associatedBlockTypes: ['magia_relay_write'],
    badgeIcon: '🔌',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'in', label: 'IN', dx: 0, dy: 44, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'relay_4ch',
    type: 'relay_4ch',
    name: 'Módulo 4 Relés Optoacoplados (Domótica)',
    shortLabel: 'Módulo 4 Relés',
    category: 'RELAYS',
    description: 'Banco de 4 relés independientes con aislamiento óptico JD-VCC para tableros domóticos.',
    defaultValue: '4×10A 250VAC',
    voltage: '5V',
    voltageRange: '5V DC (JD-VCC separado para bobinas ~300 mA total)',
    interfaceType: 'Digital 4 canales (IN1–IN4)',
    keySpecs: [
      '4 canales independientes de 10A / 250VAC cada uno',
      'Jumper JD-VCC para aislamiento galvánico total con doble fuente',
      'LED de estado individual por canal',
    ],
    advantages: [
      'Ordenado y compacto para automatización de 4 zonas (luces, riego, ventiladores).',
      'Retirando el jumper JD-VCC se obtiene aislamiento real frente a ruido inductivo.',
    ],
    disadvantages: [
      '4 bobinas activas consumen ~280–320 mA (requiere fuente 5V estable, no solo USB débil).',
      'Suele activarse con lógica invertida (LOW = encendido).',
    ],
    esp32CompatibilityNote: 'Alimenta JD-VCC con 5V externo y VCC de lógica con 3.3V (o usa adaptador de nivel si no dispara).',
    color: '#2563EB',
    width: 138,
    height: 102,
    bomName: 'Módulo 4 Relés Optoacoplados 5V',
    unitCostUsd: 4.5,
    associatedBlockTypes: ['magia_relay_write'],
    badgeIcon: '🎛️',
    pins: [
      { id: 'in1', label: 'IN1', dx: 0, dy: 24, role: 'signal' },
      { id: 'in2', label: 'IN2', dx: 0, dy: 42, role: 'signal' },
      { id: 'in3', label: 'IN3', dx: 0, dy: 60, role: 'signal' },
      { id: 'in4', label: 'IN4', dx: 0, dy: 78, role: 'signal' },
      { id: 'vcc', label: '5V', dx: 138, dy: 34, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 138, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'ssr_40da',
    type: 'ssr_40da',
    name: 'Relé de Estado Sólido SSR-40DA (AC Zero-Cross)',
    shortLabel: 'SSR-40DA',
    category: 'RELAYS',
    description: 'Relé electrónico sin partes móviles basado en TRIAC para cargas resistivas AC de alta potencia.',
    defaultValue: '40A · 24–380VAC',
    voltage: '3V–32V DC',
    voltageRange: 'Entrada control: 3V – 32V DC · Carga: 24–380V AC',
    interfaceType: 'Digital directo (3V–32V DC, ~10 mA)',
    keySpecs: [
      'Corriente nominal: hasta 40A AC (con disipador de aluminio obligatorio >5A)',
      'Disparo por cruce por cero (Zero-Crossing) que reduce ruido EMI',
      'Entrada directa desde 3V DC: compatible sin driver adicional con ESP32',
      'Sin chispas ni clic mecánico (millones de ciclos)',
    ],
    advantages: [
      'Silencioso, ultrarrápido y con disparo desde 3.3V directo del microcontrolador.',
      'Ideal para control PID térmico de hornos, incubadoras y resistencias calefactoras AC.',
    ],
    disadvantages: [
      'SOLO funciona con corriente alterna (AC); nunca apaga si se usa con carga DC.',
      'Genera calor (~1.2W por amperio) y requiere disipador térmico obligatorio en cargas altas.',
    ],
    esp32CompatibilityNote: 'Disparo directo desde GPIO 3.3V (consume ~8–12 mA) conectando + a GPIO y - a GND.',
    color: '#1D4ED8',
    width: 132,
    height: 76,
    bomName: 'Relé de Estado Sólido SSR-40DA',
    unitCostUsd: 6.5,
    associatedBlockTypes: ['magia_relay_write'],
    badgeIcon: '🔥',
    pins: [
      { id: 'in_pos', label: 'DC+', dx: 0, dy: 30, role: 'signal' },
      { id: 'in_neg', label: 'DC-', dx: 0, dy: 52, role: 'gnd' },
      { id: 'ac1', label: 'AC1', dx: 132, dy: 30, role: 'passive' },
      { id: 'ac2', label: 'AC2', dx: 132, dy: 52, role: 'passive' },
    ],
  },
  {
    id: 'mosfet_irf520',
    type: 'mosfet_irf520',
    name: 'Módulo MOSFET de Potencia (IRF520 / AOD4184)',
    shortLabel: 'MOSFET PWM DC',
    category: 'RELAYS',
    description: 'Etapa de conmutación DC de estado sólido para controlar tiras LED 12V, válvulas, bombas y velocidad PWM.',
    defaultValue: 'DC PWM · 0–24V',
    voltage: '3.3V–5V',
    voltageRange: 'Control SIG: 3.3V–5V · Carga DC: hasta 24V–40V',
    interfaceType: 'Digital / PWM (SIG)',
    keySpecs: [
      'AOD4184 (Logic-Level): hasta 15A continuo · Rds(on) < 10 mΩ',
      'IRF520 (estándar): ~1–2A a 5V (hasta 5A con >8V en gate)',
      'Permite regulación PWM silenciosa de brillo LED 12V o bombas DC',
    ],
    advantages: [
      'Soporta PWM de alta frecuencia sin desgaste mecánico ni ruido.',
      'La versión AOD4184 (dual MOSFET) satura perfectamente con 3.3V del ESP32.',
    ],
    disadvantages: [
      'SOLO para cargas de corriente continua (DC), nunca corriente alterna AC.',
      'El IRF520 clásico NO es logic-level: a 3.3V apenas conduce y se calienta (prefiere AOD4184 o IRLZ44N).',
    ],
    esp32CompatibilityNote: '⚠️ Con ESP32/ESP8266 (3.3V) usa preferentemente módulos AOD4184 / LR7843 en lugar del IRF520.',
    color: '#0EA5E9',
    width: 132,
    height: 76,
    bomName: 'Módulo Driver MOSFET DC (AOD4184 / IRF520)',
    unitCostUsd: 1.8,
    associatedBlockTypes: ['magia_relay_write', 'magia_analog_write'],
    badgeIcon: '⚡',
    pins: [
      { id: 'sig', label: 'SIG', dx: 0, dy: 26, role: 'pwm' },
      { id: 'vcc', label: 'VCC', dx: 0, dy: 44, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },

  // =========================================================================
  // 4. ILUMINACIÓN Y SONIDO — 7 módulos
  // =========================================================================
  {
    id: 'neopixel',
    type: 'neopixel',
    name: 'Tira / Anillo NeoPixel WS2812B (RGB Direccionable)',
    shortLabel: 'NeoPixel WS2812B',
    category: 'LIGHT_SOUND',
    description: 'LEDs RGB inteligentes de 24 bits controlables individualmente en cascada por un solo cable de datos.',
    defaultValue: 'WS2812B · 5V',
    voltage: '5V',
    voltageRange: '5.0V DC (cada LED consume hasta 60 mA en blanco 100%)',
    interfaceType: 'Serial 1-Wire 800 kHz (DIN)',
    keySpecs: [
      '16.7 millones de colores (24-bit RGB) por LED individual',
      'Consumo máximo: 60 mA por píxel (20 mA por canal R/G/B)',
      'Encadenables mediante DOUT → DIN usando un solo pin GPIO',
      'Recomendado: resistor 330–470 Ω en DIN y capacitor 1000 µF en 5V',
    ],
    advantages: [
      'Controla cientos de LEDs con animaciones complejas usando únicamente 1 pin.',
      'Alta luminosidad y librerías FastLED / Adafruit_NeoPixel maduras.',
    ],
    disadvantages: [
      'Temporización estricta (800 kHz): deshabilita interrupciones brevemente al actualizar.',
      'Tiras largas demandan fuentes 5V de varios amperios (nunca alimentar >8 LEDs desde el pin 5V USB).',
    ],
    esp32CompatibilityNote: 'En tiradas largas o >5V usa un conversor 3.3V→5V (74AHCT125) en DIN para evitar parpadeos.',
    color: '#FF00E5',
    width: 128,
    height: 76,
    bomName: 'Anillo / Tira NeoPixel WS2812B',
    unitCostUsd: 3.2,
    associatedBlockTypes: ['magia_digital_write'],
    badgeIcon: '🌈',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'din', label: 'DIN', dx: 0, dy: 44, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'led_rgb_ky016',
    type: 'led_rgb_ky016',
    name: 'Módulo LED RGB SMD KY-016',
    shortLabel: 'LED RGB KY-016',
    category: 'LIGHT_SOUND',
    description: 'LED RGB SMD 5050 de cátodo común con resistencias limitadoras integradas para mezcla de colores PWM.',
    defaultValue: 'RGB PWM 3ch',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC',
    interfaceType: '3 canales PWM (R, G, B)',
    keySpecs: [
      'LED SMD 5050 cátodo común con resistencias de 150 Ω integradas',
      'Control independiente de Rojo, Verde y Azul mediante analogWrite()',
      'Corriente típica: ~20 mA por canal',
    ],
    advantages: [
      'Muy simple de entender y programar sin librerías externas.',
      'Ideal para enseñar mezcla aditiva RGB y modulación PWM.',
    ],
    disadvantages: [
      'Consume 3 pines PWM del microcontrolador por cada LED.',
      'Menor brillo y flexibilidad que un WS2812B cuando necesitas varios LEDs.',
    ],
    esp32CompatibilityNote: 'Totalmente compatible con 3 pines PWM de ESP32/ESP8266 a 3.3V.',
    color: '#EC4899',
    width: 122,
    height: 86,
    bomName: 'Módulo LED RGB SMD KY-016',
    unitCostUsd: 0.9,
    associatedBlockTypes: ['magia_analog_write'],
    badgeIcon: '🎨',
    pins: [
      { id: 'r', label: 'R', dx: 0, dy: 24, role: 'pwm' },
      { id: 'g', label: 'G', dx: 0, dy: 42, role: 'pwm' },
      { id: 'b', label: 'B', dx: 0, dy: 60, role: 'pwm' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 76, role: 'gnd' },
    ],
  },
  {
    id: 'buzzer_active',
    type: 'buzzer_active',
    name: 'Buzzer Activo 5V (Oscilador Integrado)',
    shortLabel: 'Buzzer Activo',
    category: 'LIGHT_SOUND',
    description: 'Zumbador piezoeléctrico con oscilador interno que pita con solo aplicar nivel lógico HIGH.',
    defaultValue: 'Tono fijo ~2.3 kHz',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC',
    interfaceType: 'Digital ON / OFF',
    keySpecs: [
      'Frecuencia fija interna: ~2300 Hz (±300 Hz)',
      'Presión sonora: ~85 dB a 10 cm',
      'Consumo típico: 25–30 mA (módulo incluye transistor driver)',
    ],
    advantages: [
      'Se activa con un simple digitalWrite(pin, HIGH) sin usar timers ni tone().',
      'Ideal para alarmas sonoras simples de sensores PIR, gas o ultrasonido.',
    ],
    disadvantages: [
      'No puede reproducir melodías ni cambiar de nota musical.',
      'Un buzzer suelto sin transistor puede exigir >25 mA al pin GPIO de ESP32.',
    ],
    esp32CompatibilityNote: 'Usa módulos con transistor incorporado (3 pines VCC/GND/IO) para proteger el GPIO de ESP32.',
    color: '#F472B6',
    width: 118,
    height: 74,
    bomName: 'Módulo Buzzer Activo 5V',
    unitCostUsd: 0.85,
    associatedBlockTypes: ['magia_digital_write'],
    badgeIcon: '🔔',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'io', label: 'I/O', dx: 0, dy: 44, role: 'signal' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'buzzer',
    type: 'buzzer',
    name: 'Buzzer Pasivo Piezoeléctrico (Melodías / Tonos)',
    shortLabel: 'Buzzer Pasivo',
    category: 'LIGHT_SOUND',
    description: 'Transductor piezoeléctrico que reproduce cualquier frecuencia audible controlada por PWM / tone().',
    defaultValue: '31 Hz – 20 kHz',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC',
    interfaceType: 'PWM / tone()',
    keySpecs: [
      'Rango audible configurable: 100 Hz a 8 kHz (óptimo 1.5–4 kHz)',
      'Permite notas musicales, sirenas y alertas diferenciadas',
      'Impedancia piezoeléctrica segura para señales PWM',
    ],
    advantages: [
      'Permite generar melodías, escalas musicales y distintos tonos de alerta.',
      'Muy bajo costo y compatible con el bloque Buzzer Tono en Arduino y MicroPython.',
    ],
    disadvantages: [
      'Requiere señal oscilante PWM/tone() (no suena si solo pones HIGH fijo).',
      'Volumen menor que un altavoz con amplificador I2S.',
    ],
    esp32CompatibilityNote: 'Compatible directo con PWM en ESP32 y ESP8266.',
    color: '#EC4899',
    width: 114,
    height: 64,
    bomName: 'Módulo Buzzer Pasivo',
    unitCostUsd: 0.75,
    associatedBlockTypes: ['magia_buzzer_tone'],
    badgeIcon: '🔊',
    pins: [
      { id: 'sig', label: 'S/+', dx: 0, dy: 28, role: 'pwm' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 48, role: 'gnd' },
    ],
  },
  {
    id: 'dfplayer_mini',
    type: 'dfplayer_mini',
    name: 'Reproductor MP3 DFPlayer Mini (MicroSD UART)',
    shortLabel: 'DFPlayer MP3',
    category: 'LIGHT_SOUND',
    description: 'Decodificador hardware de audio MP3/WAV desde tarjeta MicroSD con amplificador 3W integrado.',
    defaultValue: 'MP3 UART · 3W',
    voltage: '3.3V–5V',
    voltageRange: '3.2V – 5.0V DC (recomendado 4.2V–5V para altavoz)',
    interfaceType: 'UART Serial (9600 baudios TX/RX)',
    keySpecs: [
      'Soporta tarjetas MicroSD FAT16/FAT32 hasta 32 GB (MP3/WAV/WMA)',
      'Amplificador mono de 3W integrado (altavoz directo 4Ω/8Ω)',
      '30 niveles de volumen y 6 ecualizaciones por comandos UART',
      'DAC de 24 bits con salida estéreo DAC_L / DAC_R',
    ],
    advantages: [
      'Libera al 100% la CPU del Arduino/ESP32: solo envías "reproducir pista #1" por Serial.',
      'Excelente para robots parlantes, guías de museo y alarmas con voz real.',
    ],
    disadvantages: [
      'Sensible a ruido de alimentación (conviene resistencia de 1 kΩ en serie con RX).',
      'Exige estructura de carpetas estricta (/mp3/0001.mp3) en la MicroSD.',
    ],
    esp32CompatibilityNote: 'Alimenta VCC con 5V (o 4.2V), usa UART2 de ESP32 (GPIO 16/17) con resistor 1 kΩ en RX.',
    color: '#DB2777',
    width: 132,
    height: 86,
    bomName: 'Módulo Reproductor MP3 DFPlayer Mini',
    unitCostUsd: 2.8,
    associatedBlockTypes: ['magia_dfplayer_play'],
    badgeIcon: '🎵',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'rx', label: 'RX', dx: 0, dy: 42, role: 'uart' },
      { id: 'tx', label: 'TX', dx: 0, dy: 60, role: 'uart' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 76, role: 'gnd' },
    ],
  },
  {
    id: 'max98357a',
    type: 'max98357a',
    name: 'Amplificador Audio Digital I2S MAX98357A (3.2W)',
    shortLabel: 'Audio I2S MAX98357A',
    category: 'LIGHT_SOUND',
    description: 'DAC + Amplificador Clase D de alta eficiencia que recibe audio digital directo por bus I2S.',
    defaultValue: 'I2S · 3.2W Clase D',
    voltage: '2.7V–5.5V',
    voltageRange: '2.7V – 5.5V DC',
    interfaceType: 'Bus Digital I2S (BCLK, LRC, DIN)',
    keySpecs: [
      'Potencia: 3.2 W en 4 Ω a 5V (1.8 W en 8 Ω) sin filtro de salida',
      'Eficiencia Clase D > 92 % · Ganancia seleccionable (3 a 15 dB)',
      'Frecuencias de muestreo I2S: 8 kHz a 96 kHz',
    ],
    advantages: [
      'Audio cristalino sin ruido analógico (el DAC está integrado en el amplificador).',
      'Ideal para asistentes de voz IA, radio por internet Wi-Fi y síntesis TTS en ESP32.',
    ],
    disadvantages: [
      'Requiere bus I2S hardware (no compatible con Arduino UNO clásico).',
      'Salida mono (necesitas dos módulos configurados L/R para estéreo).',
    ],
    esp32CompatibilityNote: 'Diseñado para ESP32 / ESP32-S3 (soporta I2S nativo en casi cualquier GPIO).',
    color: '#E11D48',
    width: 136,
    height: 92,
    bomName: 'Módulo Amplificador I2S MAX98357A (3.2W)',
    unitCostUsd: 3.9,
    associatedBlockTypes: [],
    badgeIcon: '🎧',
    pins: [
      { id: 'vin', label: 'VIN', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'bclk', label: 'BCLK', dx: 136, dy: 24, role: 'signal' },
      { id: 'lrc', label: 'LRC', dx: 136, dy: 42, role: 'signal' },
      { id: 'din', label: 'DIN', dx: 136, dy: 60, role: 'signal' },
    ],
  },
  {
    id: 'led',
    type: 'led',
    name: 'LED 5mm + Resistencia 220Ω',
    shortLabel: 'LED 5mm',
    category: 'LIGHT_SOUND',
    description: 'Indicador luminoso básico para señalización digital y prácticas de PWM.',
    defaultValue: '5mm · 20 mA',
    voltage: '2V–3.3V',
    voltageRange: 'Vf: 1.8V (rojo) – 3.2V (azul/blanco) con R 220Ω',
    interfaceType: 'Digital / PWM',
    keySpecs: [
      'Corriente nominal: 10–20 mA (limitar siempre con resistencia 220–330 Ω)',
      'Ánodo (+) pata larga, Cátodo (-) pata corta / bisel plano',
    ],
    advantages: [
      'Económico, inmediato para depuración visual y aprendizaje de electrónica.',
      'Bajo consumo compatible con salidas digitales de cualquier MCU.',
    ],
    disadvantages: [
      'Se quema (y puede dañar el pin del MCU) si se conecta sin resistencia limitadora.',
    ],
    esp32CompatibilityNote: 'En ESP32 (3.3V) usa resistencia de 150 Ω a 220 Ω en serie para mantener corriente <12 mA.',
    color: '#EF4444',
    width: 98,
    height: 56,
    bomName: 'Diodo LED 5mm',
    unitCostUsd: 0.1,
    associatedBlockTypes: ['magia_digital_write', 'magia_analog_write'],
    badgeIcon: '💡',
    pins: [
      { id: 'anode', label: '+', dx: 0, dy: 30, role: 'signal' },
      { id: 'cathode', label: '-', dx: 98, dy: 30, role: 'gnd' },
    ],
  },

  // =========================================================================
  // 5. PANTALLAS DE CARACTERES, GRÁFICAS Y OLEDS — 6 módulos
  // =========================================================================
  {
    id: 'oled_ssd1306',
    type: 'oled_ssd1306',
    name: 'Pantalla OLED 0.96" SSD1306 (I2C 128×64)',
    shortLabel: 'OLED 0.96" SSD1306',
    category: 'DISPLAYS',
    description: 'Display gráfico autoemisivo de alto contraste por bus I2C (integrado en placa ESP8266 HW-364A).',
    defaultValue: '128×64 · I2C 0x3C',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC',
    interfaceType: 'I2C (0x3C / 0x3D)',
    keySpecs: [
      'Resolución: 128×64 píxeles monocromo (blanco, azul o bicolor amarillo/azul)',
      'Controlador SSD1306 · Consumo típico ~15–25 mA',
      'Sin retroiluminación: negros puros y ángulo de visión >160°',
    ],
    advantages: [
      'Solo ocupa 2 pines (SDA y SCL) y ofrece gráficos, iconos, barras y fuentes nítidas.',
      'Compatible nativa con 3.3V en ESP32/ESP8266 y librerías Adafruit/MicroPython.',
    ],
    disadvantages: [
      'Tamaño pequeño (0.96") para lectura a distancia y susceptible a burn-in si muestra texto fijo meses.',
      'El framebuffer ocupa 1 KB de RAM (en Arduino UNO es la mitad de la SRAM total).',
    ],
    esp32CompatibilityNote: '100% compatible a 3.3V. En ESP8266 0.96" OLED Module ya viene cableada en SDA=GPIO14 y SCL=GPIO12.',
    color: '#00F5D4',
    width: 136,
    height: 86,
    bomName: 'Pantalla OLED 0.96" SSD1306 I2C',
    unitCostUsd: 3.5,
    associatedBlockTypes: ['magia_oled_init', 'magia_oled_print', 'magia_oled_clear'],
    badgeIcon: '🖥️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
    ],
  },
  {
    id: 'oled_sh1106',
    type: 'oled_sh1106',
    name: 'Pantalla OLED 1.3" SH1106 (I2C 128×64)',
    shortLabel: 'OLED 1.3" SH1106',
    category: 'DISPLAYS',
    description: 'Display OLED un 35% más grande y legible que la 0.96", con controlador SH1106.',
    defaultValue: '1.3" · SH1106 0x3C',
    voltage: '3.3V–5V',
    voltageRange: '3.3V – 5.0V DC',
    interfaceType: 'I2C (0x3C)',
    keySpecs: [
      'Diagonal 1.3" · Resolución 128×64 píxeles (RAM interna 132×64)',
      'Controlador SH1106 (offset horizontal de 2 píxeles respecto a SSD1306)',
      'Alto brillo y excelente contraste en interiores',
    ],
    advantages: [
      'Mucho más cómoda de leer en paneles e instrumentos que la OLED 0.96".',
      'Mismo cableado I2C de 4 pines y bajo consumo.',
    ],
    disadvantages: [
      'Si usas el driver de SSD1306 en vez de SH1106 aparece una franja de ruido en el borde derecho.',
      'Cuidado: algunos módulos invierten el orden de pines VCC y GND respecto a la SSD1306.',
    ],
    esp32CompatibilityNote: 'Compatible nativo a 3.3V por I2C; usa librería U8g2 o Adafruit_SH110X.',
    color: '#2DD4BF',
    width: 136,
    height: 86,
    bomName: 'Pantalla OLED 1.3" SH1106 I2C',
    unitCostUsd: 4.8,
    associatedBlockTypes: ['magia_oled_init', 'magia_oled_print', 'magia_oled_clear'],
    badgeIcon: '🖥️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
    ],
  },
  {
    id: 'lcd_i2c',
    type: 'lcd_i2c',
    name: 'Pantalla LCD 16×2 con Mochila I2C PCF8574',
    shortLabel: 'LCD 16×2 I2C',
    category: 'DISPLAYS',
    description: 'Clásico display alfanumérico de 2 líneas × 16 caracteres con adaptador I2C que reduce de 12 a 2 pines.',
    defaultValue: '16×2 · I2C 0x27',
    voltage: '5V',
    voltageRange: '5.0V DC (requiere 5V para contraste legible)',
    interfaceType: 'I2C (0x27 o 0x3F)',
    keySpecs: [
      '2 filas × 16 columnas · Controlador HD44780 + expansor PCF8574',
      'Potenciómetro trasero integrado para ajuste de contraste',
      'Retroiluminación LED controlable por software o jumper',
    ],
    advantages: [
      'Muy legible incluso bajo luz ambiental fuerte y casi no consume RAM del MCU.',
      'Solo usa 2 pines (SDA/SCL) en lugar de 6–10 pines paralelos.',
    ],
    disadvantages: [
      'No permite gráficos libres (solo texto y 8 caracteres personalizados 5×8).',
      'Exige 5V de alimentación: con ESP32 conviene adaptador de nivel I2C 3.3V↔5V.',
    ],
    esp32CompatibilityNote: '⚠️ Alimenta VCC a 5V (VIN); recomendable usar conversor de nivel I2C BSS138 en SDA/SCL.',
    color: '#34D399',
    width: 136,
    height: 86,
    bomName: 'Pantalla LCD 16x2 con Mochila I2C',
    unitCostUsd: 3.2,
    associatedBlockTypes: ['magia_lcd_i2c_print'],
    badgeIcon: '📟',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 60, role: 'sda' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 76, role: 'scl' },
    ],
  },
  {
    id: 'lcd_20x4_i2c',
    type: 'lcd_20x4_i2c',
    name: 'Pantalla LCD 20×4 con Mochila I2C',
    shortLabel: 'LCD 20×4 I2C',
    category: 'DISPLAYS',
    description: 'Display alfanumérico amplio de 4 líneas × 20 caracteres ideal para menús y tableros de control.',
    defaultValue: '20×4 · I2C 0x27',
    voltage: '5V',
    voltageRange: '5.0V DC',
    interfaceType: 'I2C (0x27 o 0x3F)',
    keySpecs: [
      '4 filas × 20 columnas (80 caracteres simultáneos)',
      'Mochila I2C PCF8574 con control de backlight',
      'Consumo típico con luz de fondo: ~40–60 mA',
    ],
    advantages: [
      'Muestra múltiples variables a la vez (temperatura, humedad, hora, estado de relés).',
      'Usa exactamente la misma librería LiquidCrystal_I2C que la 16×2.',
    ],
    disadvantages: [
      'Tamaño físico grande (98×60 mm) y requiere alimentación de 5V.',
      'Sin capacidades gráficas avanzadas.',
    ],
    esp32CompatibilityNote: 'Alimenta a 5V (VIN) y usa conversor de nivel I2C 3.3V↔5V para máxima seguridad.',
    color: '#10B981',
    width: 138,
    height: 86,
    bomName: 'Pantalla LCD 20x4 con Mochila I2C',
    unitCostUsd: 5.5,
    associatedBlockTypes: ['magia_lcd_i2c_print'],
    badgeIcon: '📟',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 60, role: 'sda' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 76, role: 'scl' },
    ],
  },
  {
    id: 'tft_ili9341',
    type: 'tft_ili9341',
    name: 'Pantalla TFT SPI ILI9341 2.8" Táctil Color',
    shortLabel: 'TFT 2.8" ILI9341',
    category: 'DISPLAYS',
    description: 'Display gráfico a todo color 320×240 con panel táctil resistivo XPT2046 y lector SD integrados.',
    defaultValue: '320×240 Color SPI',
    voltage: '3.3V',
    voltageRange: 'Alimentación 3.3V–5V · Lógica estrictamente 3.3V',
    interfaceType: 'SPI Alta Velocidad (MOSI/MISO/SCK/CS/DC/RST)',
    keySpecs: [
      'Resolución: 320×240 píxeles · 65K colores (RGB565)',
      'Controlador gráfico ILI9341 + táctil XPT2046 + ranura SD',
      'Velocidad SPI hasta 40 MHz en ESP32 (excelente con LVGL / TFT_eSPI)',
    ],
    advantages: [
      'Permite interfaces gráficas HMI profesionales con botones táctiles y gráficas en tiempo real.',
      'Con ESP32 y TFT_eSPI alcanza tasas de refresco muy fluidas.',
    ],
    disadvantages: [
      'Consume entre 6 y 9 pines GPIO (SPI + CS + DC + RST + T_CS).',
      'Sus pines lógicos NO son tolerantes a 5V (con Arduino UNO requiere conversores de nivel).',
    ],
    esp32CompatibilityNote: 'Pareja perfecta para ESP32 / ESP32-S3 (lógica 3.3V nativa y SPI de 40 MHz).',
    color: '#06B6D4',
    width: 140,
    height: 108,
    bomName: 'Pantalla TFT SPI 2.8" ILI9341 Táctil',
    unitCostUsd: 11.5,
    associatedBlockTypes: [],
    badgeIcon: '📱',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'cs', label: 'CS', dx: 0, dy: 60, role: 'spi' },
      { id: 'dc', label: 'DC', dx: 0, dy: 78, role: 'signal' },
      { id: 'mosi', label: 'MOSI', dx: 140, dy: 24, role: 'spi' },
      { id: 'sck', label: 'SCK', dx: 140, dy: 42, role: 'spi' },
      { id: 'rst', label: 'RST', dx: 140, dy: 60, role: 'signal' },
      { id: 'led', label: 'LED', dx: 140, dy: 78, role: 'pwm' },
    ],
  },
  {
    id: 'matrix_max7219',
    type: 'matrix_max7219',
    name: 'Matriz LED 8×8 MAX7219 (SPI Cascada)',
    shortLabel: 'Matriz MAX7219',
    category: 'DISPLAYS',
    description: 'Controlador multiplexado de 64 LEDs (8×8) encadenable en módulos de 4 matrices (32×8) para carteles.',
    defaultValue: '8×8 · SPI 3 pines',
    voltage: '5V',
    voltageRange: '4.5V – 5.5V DC',
    interfaceType: 'SPI (DIN, CS, CLK)',
    keySpecs: [
      'Controla 64 LEDs por chip con 16 niveles de brillo por software',
      'Encadenable hasta 8+ módulos (ej. módulo 4-en-1 de 32×8)',
      'Consumo máximo por matriz 8×8 totalmente encendida: ~160–320 mA',
    ],
    advantages: [
      'Solo 3 pines (DIN, CS, CLK) controlan cientos de LEDs con texto deslizante.',
      'Excelente visibilidad a distancia para relojes, marcadores y letreros.',
    ],
    disadvantages: [
      'En módulos 4-en-1 encendidos al 100% requiere fuente 5V externa (>1A).',
      'Monocromático (usualmente rojo, verde o azul) y requiere ajustar orientación en librería MD_Parola.',
    ],
    esp32CompatibilityNote: 'Alimenta VCC con 5V; la lógica 3.3V de ESP32 suele funcionar en cables cortos (ideal con level shifter).',
    color: '#EF4444',
    width: 132,
    height: 92,
    bomName: 'Módulo Matriz LED 8x8 MAX7219',
    unitCostUsd: 2.9,
    associatedBlockTypes: [],
    badgeIcon: '🟥',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'din', label: 'DIN', dx: 0, dy: 60, role: 'spi' },
      { id: 'cs', label: 'CS', dx: 132, dy: 34, role: 'spi' },
      { id: 'clk', label: 'CLK', dx: 132, dy: 60, role: 'spi' },
    ],
  },

  // =========================================================================
  // 6. COMUNICACIÓN Y CONECTIVIDAD — 6 módulos
  // =========================================================================
  {
    id: 'nrf24l01',
    type: 'nrf24l01',
    name: 'Transceptor RF 2.4 GHz nRF24L01+ (SPI)',
    shortLabel: 'RF nRF24L01+',
    category: 'COMMUNICATION',
    description: 'Radio transceptor inalámbrico ultrarrápido en banda ISM 2.4 GHz para telemetría y radiocontrol.',
    defaultValue: '2.4GHz · 2 Mbps',
    voltage: '3.3V',
    voltageRange: '1.9V – 3.6V DC estricto (pines SPI tolerantes a 5V)',
    interfaceType: 'SPI + CE / CSN',
    keySpecs: [
      'Tasas de datos: 250 kbps, 1 Mbps y 2 Mbps · 125 canales',
      'Alcance: ~100 m (PCB) hasta 1 km (versión PA+LNA con antena externa)',
      'Auto-ACK y retransmisión por hardware · Modo bajo consumo 900 nA',
    ],
    advantages: [
      'Latencia ultrabaja ideal para controles remotos RC, drones y redes de sensores.',
      'Muy económico y bajo consumo frente a Wi-Fi.',
    ],
    disadvantages: [
      'SE QUEMA al instante si se alimenta VCC con 5V (solo 3.3V).',
      'Muy sensible a ruido en 3.3V: exige capacitor de 10–100 µF entre VCC y GND (o placa adaptadora).',
    ],
    esp32CompatibilityNote: 'Compatible por VSPI (GPIO 18/19/23) a 3.3V; agrega capacitor 47 µF junto al módulo.',
    color: '#06B6D4',
    width: 136,
    height: 102,
    bomName: 'Módulo Transceptor RF nRF24L01+',
    unitCostUsd: 2.1,
    associatedBlockTypes: [],
    badgeIcon: '📡',
    pins: [
      { id: 'vcc', label: '3.3V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'ce', label: 'CE', dx: 0, dy: 60, role: 'signal' },
      { id: 'csn', label: 'CSN', dx: 0, dy: 78, role: 'spi' },
      { id: 'sck', label: 'SCK', dx: 136, dy: 28, role: 'spi' },
      { id: 'mosi', label: 'MOSI', dx: 136, dy: 48, role: 'spi' },
      { id: 'miso', label: 'MISO', dx: 136, dy: 68, role: 'spi' },
    ],
  },
  {
    id: 'lora_sx1278',
    type: 'lora_sx1278',
    name: 'Módulo LoRa Largo Alcance SX1278 / RA-02 (SPI)',
    shortLabel: 'LoRa SX1278',
    category: 'COMMUNICATION',
    description: 'Transceptor de espectro ensanchado LoRa (433 MHz / 915 MHz) para enlaces IoT de kilómetros.',
    defaultValue: '433MHz · 2–10 km',
    voltage: '3.3V',
    voltageRange: '1.8V – 3.7V DC (lógica estricta 3.3V)',
    interfaceType: 'SPI (SCK, MISO, MOSI, NSS, RST, DIO0)',
    keySpecs: [
      'Sensibilidad: hasta -148 dBm · Potencia TX hasta +20 dBm (100 mW)',
      'Alcance en línea de vista: 2 a 10+ km con antena sintonizada',
      'Corriente pico TX: ~120 mA · Sleep: 0.2 µA',
    ],
    advantages: [
      'Atraviesa edificios, fincas agrícolas y zonas rurales sin depender de Wi-Fi ni SIM celular.',
      'Consumo energético mínimo para nodos solares o con batería de larga duración.',
    ],
    disadvantages: [
      'Ancho de banda muy bajo (solo paquetes pequeños de texto/telemetría, no audio/video).',
      'NUNCA encender en transmisión sin antena conectada (puede dañar la etapa RF).',
    ],
    esp32CompatibilityNote: 'Ideal para ESP32 a 3.3V nativo (no requiere conversor de nivel; con Arduino UNO sí lo exige).',
    color: '#0891B2',
    width: 138,
    height: 102,
    bomName: 'Módulo LoRa SX1278 / RA-02 (433MHz)',
    unitCostUsd: 6.2,
    associatedBlockTypes: [],
    badgeIcon: '🛰️',
    pins: [
      { id: 'vcc', label: '3.3V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'nss', label: 'NSS', dx: 0, dy: 60, role: 'spi' },
      { id: 'rst', label: 'RST', dx: 0, dy: 78, role: 'signal' },
      { id: 'sck', label: 'SCK', dx: 138, dy: 28, role: 'spi' },
      { id: 'mosi', label: 'MOSI', dx: 138, dy: 48, role: 'spi' },
      { id: 'miso', label: 'MISO', dx: 138, dy: 68, role: 'spi' },
    ],
  },
  {
    id: 'bt_hc05',
    type: 'bt_hc05',
    name: 'Módulo Bluetooth HC-05 / HM-10 (UART)',
    shortLabel: 'Bluetooth HC-05',
    category: 'COMMUNICATION',
    description: 'Puente serial inalámbrico Bluetooth Clásico (HC-05) o BLE 4.0 (HM-10) para controlar proyectos desde celular.',
    defaultValue: 'UART 9600 bps',
    voltage: '3.6V–6V',
    voltageRange: 'Alimentación 3.6V–6V · Lógica RX/TX 3.3V',
    interfaceType: 'UART Serial (TX / RX)',
    keySpecs: [
      'Alcance clase 2: ~10 metros en interiores',
      'HC-05: Bluetooth 2.0 SPP (Android) · HM-10: BLE 4.0 (Android e iOS)',
      'Configurable mediante comandos AT (nombre, PIN, baudios)',
    ],
    advantages: [
      'Agrega conectividad móvil instantánea a placas sin radio como Arduino UNO o STM32.',
      'Funciona como un puerto Serial transparente muy fácil de programar.',
    ],
    disadvantages: [
      'HC-05 no es compatible con iPhone/iOS (para iOS usa HM-10 BLE o un ESP32).',
      'En Arduino UNO el pin RX del HC-05 (3.3V) necesita divisor resistivo 1kΩ+2kΩ desde TX 5V.',
    ],
    esp32CompatibilityNote: 'ESP32 ya tiene Bluetooth/BLE integrado; este módulo es clave para Arduino UNO y STM32.',
    color: '#3B82F6',
    width: 130,
    height: 86,
    bomName: 'Módulo Bluetooth HC-05 / HM-10',
    unitCostUsd: 4.5,
    associatedBlockTypes: ['magia_serial_begin', 'magia_serial_print'],
    badgeIcon: '📶',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'txd', label: 'TXD', dx: 0, dy: 60, role: 'uart' },
      { id: 'rxd', label: 'RXD', dx: 0, dy: 76, role: 'uart' },
    ],
  },
  {
    id: 'rs485_max485',
    type: 'rs485_max485',
    name: 'Conversor Industrial RS-485 MAX485 (Modbus RTU)',
    shortLabel: 'RS-485 MAX485',
    category: 'COMMUNICATION',
    description: 'Transceptor diferencial half-duplex para comunicaciones industriales Modbus RTU hasta 1200 metros.',
    defaultValue: 'Modbus · 1200 m',
    voltage: '5V',
    voltageRange: '5.0V DC (versión MAX3485: 3.3V nativo)',
    interfaceType: 'UART + Control dirección DE/RE',
    keySpecs: [
      'Par diferencial A/B inmune a ruido electromagnético industrial',
      'Distancia máxima: hasta 1200 metros · Hasta 32 nodos en bus',
      'Resistencia de terminación de 120 Ω incluida en placa',
    ],
    advantages: [
      'Conecta sensores industriales, variadores de frecuencia (VFD), PLC y medidores de energía.',
      'Altísima inmunidad al ruido en fábricas y largas tiradas de cable.',
    ],
    disadvantages: [
      'Comunicación half-duplex: debes alternar DE/RE entre transmitir y recibir (o usar módulos auto-dirección).',
      'El MAX485 clásico opera a 5V (usa conversor de nivel o chip MAX3485 en ESP32).',
    ],
    esp32CompatibilityNote: '⚠️ Con ESP32 usa módulo basado en MAX3485 (3.3V) o coloca divisor/level-shifter en pin RO.',
    color: '#0284C7',
    width: 136,
    height: 92,
    bomName: 'Módulo Conversor RS-485 MAX485',
    unitCostUsd: 1.5,
    associatedBlockTypes: ['magia_serial_begin', 'magia_serial_print'],
    badgeIcon: '🏭',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'ro', label: 'RO/RX', dx: 0, dy: 60, role: 'uart' },
      { id: 'di', label: 'DI/TX', dx: 0, dy: 76, role: 'uart' },
      { id: 'dere', label: 'DE/RE', dx: 136, dy: 48, role: 'signal' },
    ],
  },
  {
    id: 'can_mcp2515',
    type: 'can_mcp2515',
    name: 'Módulo Bus CAN Automotriz MCP2515 + TJA1050 (SPI)',
    shortLabel: 'CAN Bus MCP2515',
    category: 'COMMUNICATION',
    description: 'Controlador y transceptor CAN 2.0B para diagnóstico automotriz OBD-II y redes robóticas.',
    defaultValue: 'CAN 2.0B · 1 Mbps',
    voltage: '5V',
    voltageRange: '5.0V DC (transceptor TJA1050 exige 5V)',
    interfaceType: 'SPI (CS, SCK, SI, SO, INT)',
    keySpecs: [
      'Soporta CAN 2.0B hasta 1 Mbps (estándar OBD-II 500 kbps)',
      'Oscilador de cristal 8 MHz o 16 MHz en placa (verificar en librería)',
      'Jumper J1 para resistencia de terminación de 120 Ω (CANH / CANL)',
    ],
    advantages: [
      'Permite leer telemetría real de vehículos (RPM, velocidad, códigos OBD-II) y maquinaria.',
      'Protocolo determinista con detección automática de errores CRC.',
    ],
    disadvantages: [
      'El transceptor TJA1050 requiere 5V (para ESP32 es más directo usar un transceptor SN65HVD230 de 3.3V con el TWAI interno).',
      'Si el cristal es de 8 MHz y la librería asume 16 MHz, el baudrate queda a la mitad.',
    ],
    esp32CompatibilityNote: '⚠️ Usar level shifter en SO (MISO) hacia ESP32, o preferir transceptor CAN 3.3V (SN65HVD230) en el CAN nativo de ESP32.',
    color: '#0EA5E9',
    width: 138,
    height: 98,
    bomName: 'Módulo CAN Bus MCP2515 (SPI)',
    unitCostUsd: 3.4,
    associatedBlockTypes: [],
    badgeIcon: '🚗',
    pins: [
      { id: 'vcc', label: '5V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'cs', label: 'CS', dx: 0, dy: 60, role: 'spi' },
      { id: 'int', label: 'INT', dx: 0, dy: 78, role: 'signal' },
      { id: 'sck', label: 'SCK', dx: 138, dy: 28, role: 'spi' },
      { id: 'si', label: 'MOSI', dx: 138, dy: 48, role: 'spi' },
      { id: 'so', label: 'MISO', dx: 138, dy: 68, role: 'spi' },
    ],
  },
  {
    id: 'rfid_rc522',
    type: 'rfid_rc522',
    name: 'Lector RFID / NFC 13.56 MHz MFRC522 (SPI)',
    shortLabel: 'RFID RC522',
    category: 'COMMUNICATION',
    description: 'Lector y grabador de tarjetas y llaveros MIFARE 13.56 MHz para control de acceso y asistencia escolar.',
    defaultValue: '13.56MHz · SPI',
    voltage: '3.3V',
    voltageRange: '3.3V DC estricto',
    interfaceType: 'SPI (SDA/SS, SCK, MOSI, MISO, RST)',
    keySpecs: [
      'Frecuencia: 13.56 MHz (tarjetas MIFARE Classic 1K / NTAG)',
      'Distancia de lectura: 2 cm a 5 cm',
      'Consumo típico: 13–26 mA a 3.3V',
    ],
    advantages: [
      'Económico, fiable y perfecto para cerraduras electrónicas y registro de asistencia.',
      'Opera nativamente a 3.3V con ESP32 y ESP8266.',
    ],
    disadvantages: [
      'NO soporta 5V en VCC (daño irreversible) y su alcance se limita a pocos centímetros.',
      'No lee tarjetas RFID de baja frecuencia (125 kHz EM4100).',
    ],
    esp32CompatibilityNote: '100% compatible directo a 3.3V por SPI en ESP32/ESP8266.',
    color: '#14B8A6',
    width: 138,
    height: 102,
    bomName: 'Kit Lector RFID RC522 + Tarjeta y Llavero',
    unitCostUsd: 2.7,
    associatedBlockTypes: [],
    badgeIcon: '🪪',
    pins: [
      { id: 'vcc', label: '3.3V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'rst', label: 'RST', dx: 0, dy: 60, role: 'signal' },
      { id: 'sda', label: 'SS/SDA', dx: 0, dy: 78, role: 'spi' },
      { id: 'sck', label: 'SCK', dx: 138, dy: 28, role: 'spi' },
      { id: 'mosi', label: 'MOSI', dx: 138, dy: 48, role: 'spi' },
      { id: 'miso', label: 'MISO', dx: 138, dy: 68, role: 'spi' },
    ],
  },

  // =========================================================================
  // 7. ENERGÍA Y REGULADORES — 7 módulos (5 reguladores + Fuente/GND)
  // =========================================================================
  {
    id: 'buck_lm2596',
    type: 'buck_lm2596',
    name: 'Regulador Step-Down Buck LM2596 (3A)',
    shortLabel: 'Buck LM2596',
    category: 'POWER',
    description: 'Convertidor DC-DC reductor conmutado de alta eficiencia para bajar de 12V/24V a 5V o 3.3V.',
    defaultValue: '4–40V → 1.25–37V',
    voltage: '4V–40V',
    voltageRange: 'Entrada: 4V–40V DC · Salida ajustable: 1.25V–37V DC',
    interfaceType: 'Energía DC-DC (IN+/IN- → OUT+/OUT-)',
    keySpecs: [
      'Corriente máxima: 2A continua (3A con disipador adicional)',
      'Eficiencia típica: 80–90 % (mucho menos calor que un 7805 lineal)',
      'Potenciómetro multivuelta de ajuste fino de voltaje',
    ],
    advantages: [
      'Evita el sobrecalentamiento de reguladores lineales (7805) al alimentar proyectos desde 12V o 24V.',
      'Ideal para alimentar ESP32, servos y tiras LED 5V desde baterías 3S/12V.',
    ],
    disadvantages: [
      'Ajustar siempre con multímetro ANTES de conectar la placa (suele venir de fábrica en voltaje alto).',
      'La entrada debe ser al menos 1.5V mayor que la salida deseada.',
    ],
    esp32CompatibilityNote: 'Calibra exactamente a 5.0V (para pin VIN) o 3.3V estables antes de conectar el ESP32.',
    color: '#F59E0B',
    width: 132,
    height: 76,
    bomName: 'Módulo Regulador Buck Step-Down LM2596',
    unitCostUsd: 1.6,
    associatedBlockTypes: [],
    badgeIcon: '🔋',
    pins: [
      { id: 'in_p', label: 'IN+', dx: 0, dy: 28, role: 'vcc' },
      { id: 'in_n', label: 'IN-', dx: 0, dy: 52, role: 'gnd' },
      { id: 'out_p', label: 'OUT+', dx: 132, dy: 28, role: 'vcc' },
      { id: 'out_n', label: 'OUT-', dx: 132, dy: 52, role: 'gnd' },
    ],
  },
  {
    id: 'buck_mp1584',
    type: 'buck_mp1584',
    name: 'Regulador Step-Down Mini MP1584EN (Ultra Compacto)',
    shortLabel: 'Buck MP1584EN',
    category: 'POWER',
    description: 'Convertidor reductor DC-DC de tamaño miniatura (22×17 mm) con frecuencia de conmutación de 1.5 MHz.',
    defaultValue: '4.5–28V → 0.8–20V',
    voltage: '4.5V–28V',
    voltageRange: 'Entrada: 4.5V–28V · Salida: 0.8V–20V DC',
    interfaceType: 'Energía DC-DC',
    keySpecs: [
      'Corriente: 1.8A continua (pico 3A) en formato ultracompacto',
      'Eficiencia hasta 92 % · Conmutación a 1.5 MHz (bajo rizado)',
      'Tamaño 4 veces menor que el módulo LM2596',
    ],
    advantages: [
      'Cabe dentro de drones, robots miniatura y cajas empotradas.',
      'Mayor eficiencia y menor tamaño de bobina que el LM2596.',
    ],
    disadvantages: [
      'El trimpot miniatura es delicado (si se gira con fuerza puede romperse y subir la salida a VIN).',
      'Para proyectos críticos prefiere la versión de voltaje fijo (5V o 3.3V por puente de soldadura).',
    ],
    esp32CompatibilityNote: 'Ideal para nodos IoT compactos; verifica salida con multímetro antes de conectar ESP32.',
    color: '#D97706',
    width: 128,
    height: 76,
    bomName: 'Módulo Mini Buck MP1584EN',
    unitCostUsd: 1.5,
    associatedBlockTypes: [],
    badgeIcon: '⚡',
    pins: [
      { id: 'in_p', label: 'IN+', dx: 0, dy: 28, role: 'vcc' },
      { id: 'in_n', label: 'IN-', dx: 0, dy: 52, role: 'gnd' },
      { id: 'out_p', label: 'OUT+', dx: 128, dy: 28, role: 'vcc' },
      { id: 'out_n', label: 'OUT-', dx: 128, dy: 52, role: 'gnd' },
    ],
  },
  {
    id: 'boost_mt3608',
    type: 'boost_mt3608',
    name: 'Elevador Step-Up Boost MT3608 (2A)',
    shortLabel: 'Boost MT3608',
    category: 'POWER',
    description: 'Convertidor DC-DC elevador para subir una celda de litio 3.7V a 5V, 9V o 12V.',
    defaultValue: '2–24V → hasta 28V',
    voltage: '2V–24V',
    voltageRange: 'Entrada: 2V–24V · Salida ajustable: hasta 28V DC',
    interfaceType: 'Energía DC-DC Step-Up',
    keySpecs: [
      'Corriente máxima de entrada: 2A (salida proporcional al factor de elevación)',
      'Eficiencia hasta 93 % · Frecuencia 1.2 MHz',
      'Permite alimentar circuitos 5V/12V desde una sola pila 18650 (3.7V)',
    ],
    advantages: [
      'Convierte fácilmente 3.7V de batería Li-Ion en 5V para sensores HC-SR04/MQ-2 o 12V para relés.',
      'Muy económico y compacto.',
    ],
    disadvantages: [
      'Solo eleva voltaje (la salida siempre debe ser ≥ entrada); sin protección contra cortocircuito en salida.',
      'A veces requiere dar 10+ vueltas iniciales al potenciómetro antes de notar el cambio de voltaje.',
    ],
    esp32CompatibilityNote: 'Excelente combinado con TP4056 + 18650 para obtener 5V estables en proyectos portátiles.',
    color: '#EA580C',
    width: 128,
    height: 76,
    bomName: 'Módulo Elevador Boost MT3608',
    unitCostUsd: 1.4,
    associatedBlockTypes: [],
    badgeIcon: '📈',
    pins: [
      { id: 'in_p', label: 'IN+', dx: 0, dy: 28, role: 'vcc' },
      { id: 'in_n', label: 'IN-', dx: 0, dy: 52, role: 'gnd' },
      { id: 'out_p', label: 'OUT+', dx: 128, dy: 28, role: 'vcc' },
      { id: 'out_n', label: 'OUT-', dx: 128, dy: 52, role: 'gnd' },
    ],
  },
  {
    id: 'tp4056',
    type: 'tp4056',
    name: 'Cargador Batería Litio TP4056 USB-C con Protección',
    shortLabel: 'Cargador TP4056',
    category: 'POWER',
    description: 'Cargador lineal de 1A para celdas Li-Ion/LiPo 1S (3.7V/4.2V) con circuito protector DW01A.',
    defaultValue: '1S Li-Ion · 1A · DW01',
    voltage: '5V USB',
    voltageRange: 'Entrada: 5V USB-C · Batería: 3.7V (corte 4.2V)',
    interfaceType: 'Energía Carga + Protección (B+/B-, OUT+/OUT-)',
    keySpecs: [
      'Corriente de carga: 1A por defecto (ajustable cambiando Rprog)',
      'Protección contra sobredescarga (2.5V) y sobrecorriente (3A) con DW01A',
      'LED rojo (cargando) y LED azul/verde (carga completa)',
    ],
    advantages: [
      'Hace seguros los proyectos portátiles con baterías 18650 o LiPo.',
      'Conector USB-C moderno y costo muy bajo.',
    ],
    disadvantages: [
      'No tiene "load sharing" real: no conviene cargar la batería mientras la carga consume >200 mA simultáneamente.',
      'Solo para 1 celda en paralelo (1S); nunca usar con baterías en serie (2S/3S).',
    ],
    esp32CompatibilityNote: 'Conecta la salida OUT+/OUT- a un regulador LDO 3.3V (HT7333) o al pin VIN mediante Boost 5V.',
    color: '#EF4444',
    width: 132,
    height: 82,
    bomName: 'Módulo Cargador Litio TP4056 USB-C con Protección',
    unitCostUsd: 1.2,
    associatedBlockTypes: [],
    badgeIcon: '🔌',
    pins: [
      { id: 'in_p', label: '5V+', dx: 0, dy: 26, role: 'vcc' },
      { id: 'in_n', label: 'GND', dx: 0, dy: 46, role: 'gnd' },
      { id: 'b_p', label: 'B+', dx: 132, dy: 24, role: 'vcc' },
      { id: 'out_p', label: 'OUT+', dx: 132, dy: 46, role: 'vcc' },
      { id: 'out_n', label: 'OUT-', dx: 132, dy: 66, role: 'gnd' },
    ],
  },
  {
    id: 'mb102',
    type: 'mb102',
    name: 'Fuente de Alimentación para Protoboard MB102',
    shortLabel: 'Fuente MB102',
    category: 'POWER',
    description: 'Módulo de alimentación dual (3.3V y 5V independientes) que encaja directo sobre los rieles del protoboard.',
    defaultValue: '3.3V / 5V · 700 mA',
    voltage: '6.5V–12V',
    voltageRange: 'Jack DC: 6.5V–12V o USB 5V → Salidas 3.3V / 5V',
    interfaceType: 'Energía Dual Protoboard',
    keySpecs: [
      'Dos rieles independientes seleccionables por jumper: 0V, 3.3V o 5V',
      'Corriente máxima combinada: ~700 mA (reguladores AMS1117)',
      'Interruptor ON/OFF y LED indicador de encendido',
    ],
    advantages: [
      'Evita alimentar servos o múltiples sensores desde el puerto USB de la computadora.',
      'Ofrece 3.3V y 5V simultáneos listos en el protoboard para prototipado rápido.',
    ],
    disadvantages: [
      'Reguladores lineales AMS1117 se calientan mucho si entras con 12V y consumes >400 mA (usa 7.5V–9V idealmente).',
      'No sustituye una fuente de alta corriente para motores grandes.',
    ],
    esp32CompatibilityNote: 'Configura un riel a 5V (sensores/servos) y el otro a 3.3V (lógica ESP32) compartiendo GND.',
    color: '#B45309',
    width: 132,
    height: 76,
    bomName: 'Módulo Fuente Protoboard MB102 (3.3V/5V)',
    unitCostUsd: 1.9,
    associatedBlockTypes: [],
    badgeIcon: '🔋',
    pins: [
      { id: 'v5', label: '5V', dx: 132, dy: 24, role: 'vcc' },
      { id: 'v33', label: '3.3V', dx: 132, dy: 44, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 132, dy: 62, role: 'gnd' },
    ],
  },
  {
    id: 'power',
    type: 'power',
    name: 'Fuente VCC Genérica (5V / 3.3V DC)',
    shortLabel: 'Fuente VCC',
    category: 'POWER',
    description: 'Símbolo de riel positivo regulado para diagramas esquemáticos.',
    defaultValue: '5V DC',
    voltage: '5V',
    voltageRange: '3.3V / 5V / 12V DC',
    interfaceType: 'Riel de Potencia',
    keySpecs: ['Nodo positivo de referencia para alimentación de módulos'],
    advantages: ['Simplifica el cableado de alimentación en el lienzo esquemático.'],
    disadvantages: ['Verificar siempre el voltaje máximo soportado por cada módulo conectado.'],
    esp32CompatibilityNote: 'No conectar rieles de 5V directamente a pines marcados 3.3V o GPIOs de ESP32.',
    color: '#DC2626',
    width: 92,
    height: 50,
    bomName: 'Fuente de Alimentación 5V',
    unitCostUsd: 3.5,
    associatedBlockTypes: [],
    badgeIcon: '🔋',
    pins: [{ id: 'out', label: '+V', dx: 92, dy: 28, role: 'vcc' }],
  },
  {
    id: 'gnd',
    type: 'gnd',
    name: 'Tierra Común (GND / 0V)',
    shortLabel: 'Tierra GND',
    category: 'POWER',
    description: 'Referencia común de 0V obligatoria entre microcontrolador, sensores y fuentes externas.',
    defaultValue: '0V GND',
    voltage: '0V',
    voltageRange: '0V Referencia',
    interfaceType: 'Referencia Común',
    keySpecs: ['Unifica el potencial de referencia de todo el circuito'],
    advantages: ['Elimina cables cruzados redundantes en el esquemático.'],
    disadvantages: ['Olvidar unir tierras entre dos fuentes provoca lecturas erráticas o bloqueos.'],
    esp32CompatibilityNote: 'Une siempre el GND de fuentes externas (motores/relés) con un pin GND del ESP32.',
    color: '#64748B',
    width: 92,
    height: 50,
    bomName: 'Bus Tierra (GND)',
    unitCostUsd: 0,
    associatedBlockTypes: [],
    badgeIcon: '⏚',
    pins: [{ id: 'gnd', label: 'GND', dx: 0, dy: 28, role: 'gnd' }],
  },

  // =========================================================================
  // 8. ADAPTACIÓN DE SEÑALES Y CONVERSIÓN — 5 módulos (4 solicitados + Resistencia)
  // =========================================================================
  {
    id: 'level_shifter_bss138',
    type: 'level_shifter_bss138',
    name: 'Conversor Nivel Lógico Bidireccional 3.3V ↔ 5V (BSS138)',
    shortLabel: 'Level Shifter 4ch',
    category: 'SIGNAL_ADAPTATION',
    description: 'Adaptador bidireccional de 4 canales con MOSFET BSS138 para conectar buses I2C/UART entre 3.3V y 5V.',
    defaultValue: '4ch 3.3V↔5V',
    voltage: '3.3V / 5V',
    voltageRange: 'LV: 1.8V–3.3V · HV: 3.3V–5V',
    interfaceType: 'Bidireccional I2C / UART / Digital',
    keySpecs: [
      '4 canales bidireccionales independientes con pull-ups de 10 kΩ',
      'Diseñado específicamente para I2C (open-drain) y UART',
      'Protege los pines 3.3V de ESP32/ESP8266 frente a módulos 5V',
    ],
    advantages: [
      'Bidireccional automático sin pin de dirección: ideal para SDA/SCL de LCD 16×2 o sensores 5V.',
      'Muy económico y compacto para protoboard.',
    ],
    disadvantages: [
      'Demasiado lento para SPI de alta velocidad (>4 MHz) o NeoPixel 800 kHz (usar 74AHCT125 para esos).',
      'Requiere conectar ambas referencias (LV a 3.3V y HV a 5V) para operar.',
    ],
    esp32CompatibilityNote: 'Accesorio esencial al mezclar ESP32/ESP8266 (3.3V) con módulos Arduino de 5V.',
    color: '#10B981',
    width: 136,
    height: 92,
    bomName: 'Conversor Nivel Lógico 4 Canales BSS138',
    unitCostUsd: 0.9,
    associatedBlockTypes: [],
    badgeIcon: '🔀',
    pins: [
      { id: 'lv', label: 'LV 3.3V', dx: 0, dy: 24, role: 'vcc' },
      { id: 'lv1', label: 'LV1', dx: 0, dy: 44, role: 'signal' },
      { id: 'lv2', label: 'LV2', dx: 0, dy: 64, role: 'signal' },
      { id: 'hv', label: 'HV 5V', dx: 136, dy: 24, role: 'vcc' },
      { id: 'hv1', label: 'HV1', dx: 136, dy: 44, role: 'signal' },
      { id: 'hv2', label: 'HV2', dx: 136, dy: 64, role: 'signal' },
    ],
  },
  {
    id: 'ads1115',
    type: 'ads1115',
    name: 'ADC de Precisión 16-bit ADS1115 (4 Canales I2C)',
    shortLabel: 'ADC ADS1115 16-bit',
    category: 'SIGNAL_ADAPTATION',
    description: 'Conversor analógico-digital de 16 bits con amplificador de ganancia programable (PGA) por bus I2C.',
    defaultValue: '16-bit · 4ch I2C',
    voltage: '2.0V–5.5V',
    voltageRange: '2.0V – 5.5V DC',
    interfaceType: 'I2C (0x48 – 0x4B)',
    keySpecs: [
      '4 entradas single-ended o 2 diferenciales de 16 bits reales',
      'Ganancia programable (PGA) desde ±0.256V hasta ±6.144V',
      'Velocidad: 8 a 860 muestras por segundo (SPS)',
      'Referencia de voltaje interna de alta estabilidad',
    ],
    advantages: [
      'Resuelve la limitación del único ADC en ESP8266 y la no-linealidad del ADC interno del ESP32.',
      'Mide milivoltios con precisión de laboratorio (celdas de carga, shunts, sensores químicos).',
    ],
    disadvantages: [
      'Tasa de muestreo máxima de 860 SPS (no apto para audio ni osciloscopio rápido).',
      'Nunca aplicar en A0–A3 un voltaje superior a VDD + 0.3V.',
    ],
    esp32CompatibilityNote: 'Imprescindible en ESP8266 cuando necesitas >1 sensor analógico y en ESP32 para instrumentación precisa.',
    color: '#059669',
    width: 138,
    height: 98,
    bomName: 'Módulo ADC 16-bit 4 Canales ADS1115 (I2C)',
    unitCostUsd: 3.8,
    associatedBlockTypes: ['magia_analog_read'],
    badgeIcon: '📊',
    pins: [
      { id: 'vdd', label: 'VDD', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 78, role: 'sda' },
      { id: 'a0', label: 'A0', dx: 138, dy: 30, role: 'analog' },
      { id: 'a1', label: 'A1', dx: 138, dy: 52, role: 'analog' },
      { id: 'a2', label: 'A2', dx: 138, dy: 74, role: 'analog' },
    ],
  },
  {
    id: 'mcp4725',
    type: 'mcp4725',
    name: 'DAC 12-bit MCP4725 (Salida Analógica Real I2C)',
    shortLabel: 'DAC MCP4725 12-bit',
    category: 'SIGNAL_ADAPTATION',
    description: 'Conversor digital-analógico de 12 bits (4096 niveles) con EEPROM interna para generar voltajes continuos reales.',
    defaultValue: '12-bit · 0–VCC I2C',
    voltage: '2.7V–5.5V',
    voltageRange: '2.7V – 5.5V DC',
    interfaceType: 'I2C (0x60 / 0x61)',
    keySpecs: [
      'Resolución: 12 bits (4096 pasos de voltaje real continuo, sin PWM)',
      'EEPROM interna que recuerda el último valor al reiniciar',
      'Soporta I2C Fast Mode Plus (hasta 3.4 MHz)',
    ],
    advantages: [
      'Genera señales analógicas limpias (ondas senoidales, consignas 0–5V, control de VFD).',
      'Agrega DAC real a placas que carecen de él (Arduino UNO, ESP8266, ESP32-S3/C3).',
    ],
    disadvantages: [
      'Salida de baja corriente (~25 mA máx): requiere op-amp seguidor para cargas exigentes.',
      'Solo 1 canal por módulo (hasta 2 módulos en el mismo bus I2C).',
    ],
    esp32CompatibilityNote: 'Compatible nativo a 3.3V por I2C (rango salida 0–3.3V) o 5V con level shifter.',
    color: '#0D9488',
    width: 136,
    height: 86,
    bomName: 'Módulo DAC 12-bit MCP4725 (I2C)',
    unitCostUsd: 2.6,
    associatedBlockTypes: [],
    badgeIcon: '〰️',
    pins: [
      { id: 'vcc', label: 'VCC', dx: 0, dy: 24, role: 'vcc' },
      { id: 'gnd', label: 'GND', dx: 0, dy: 42, role: 'gnd' },
      { id: 'scl', label: 'SCL', dx: 0, dy: 60, role: 'scl' },
      { id: 'sda', label: 'SDA', dx: 0, dy: 76, role: 'sda' },
      { id: 'vout', label: 'VOUT', dx: 136, dy: 48, role: 'analog' },
    ],
  },
  {
    id: 'pc817_4ch',
    type: 'pc817_4ch',
    name: 'Optoacoplador Aislador PC817 (4 Canales)',
    shortLabel: 'Opto PC817 4ch',
    category: 'SIGNAL_ADAPTATION',
    description: 'Módulo de aislamiento óptico de 4 canales para proteger entradas/salidas contra voltajes de 12V–24V y ruido.',
    defaultValue: '4ch · Aislamiento 5kV',
    voltage: '3.3V–24V',
    voltageRange: 'Entrada: 3.3V–24V DC · Salida: 1.8V–24V DC',
    interfaceType: 'Digital Aislado (hasta ~4 kHz)',
    keySpecs: [
      '4 optoacopladores PC817 independientes con LEDs de estado',
      'Aislamiento galvánico hasta 5000 V RMS',
      'Convierte señales industriales de sensores 24V (NPN/PNP) a 3.3V seguros',
    ],
    advantages: [
      'Protege el microcontrolador frente a picos de tensión, lazos de tierra y sensores industriales 12V/24V.',
      'Permite separar completamente la tierra (GND) de campo de la tierra lógica.',
    ],
    disadvantages: [
      'Frecuencia máxima limitada (~4 kHz): no sirve para I2C, SPI ni UART rápido.',
      'Muchos módulos PC817 invierten la lógica (HIGH en entrada → LOW en salida).',
    ],
    esp32CompatibilityNote: 'Excelente barrera de protección para leer finales de carrera y sensores industriales 24V en ESP32.',
    color: '#16A34A',
    width: 138,
    height: 92,
    bomName: 'Módulo Optoacoplador Aislador PC817 (4 Canales)',
    unitCostUsd: 2.2,
    associatedBlockTypes: ['magia_digital_read'],
    badgeIcon: '🛡️',
    pins: [
      { id: 'in1', label: 'IN1', dx: 0, dy: 26, role: 'signal' },
      { id: 'in2', label: 'IN2', dx: 0, dy: 48, role: 'signal' },
      { id: 'gnd_in', label: 'GND1', dx: 0, dy: 70, role: 'gnd' },
      { id: 'out1', label: 'V1', dx: 138, dy: 26, role: 'signal' },
      { id: 'out2', label: 'V2', dx: 138, dy: 48, role: 'signal' },
      { id: 'gnd_out', label: 'GND2', dx: 138, dy: 70, role: 'gnd' },
    ],
  },
  {
    id: 'resistor',
    type: 'resistor',
    name: 'Resistencia 220Ω (1/4W Película Metálica)',
    shortLabel: 'Resistencia 220Ω',
    category: 'SIGNAL_ADAPTATION',
    description: 'Componente pasivo esencial para limitar corriente en LEDs, divisores de voltaje y pull-ups.',
    defaultValue: '220 Ω · 1/4W',
    voltage: '0–50V',
    voltageRange: 'Potencia máxima 0.25 W',
    interfaceType: 'Pasivo 2 terminales',
    keySpecs: ['Valor estándar: 220 Ω (±1% o ±5%)', 'Disipación máxima: 1/4 W (250 mW)'],
    advantages: ['Indispensable para proteger LEDs y construir divisores resistivos 5V→3.3V.'],
    disadvantages: ['Disipa energía en forma de calor; no regula voltajes ante cargas variables.'],
    esp32CompatibilityNote: 'Usa divisores 1kΩ + 2kΩ para bajar señales digitales de 5V a 3.3V en ESP32.',
    color: '#F59E0B',
    width: 104,
    height: 50,
    bomName: 'Resistencia 220Ω 1/4W',
    unitCostUsd: 0.05,
    associatedBlockTypes: [],
    badgeIcon: '〰️',
    pins: [
      { id: 'p1', label: '1', dx: 0, dy: 28, role: 'passive' },
      { id: 'p2', label: '2', dx: 104, dy: 28, role: 'passive' },
    ],
  },
];

const MODULE_REFERENCE_CATALOG: Record<
  string,
  { referenceUrl: string; datasheetUrl?: string; searchTerm?: string }
> = {
  // 1. Sensores Comerciales
  dht11: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-TemperatureAndHumidity_Sensor/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=DHT11',
    searchTerm: 'DHT11',
  },
  dht: {
    referenceUrl: 'https://www.waveshare.com/wiki/DHT22_Temperature-Humidity_Sensor',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=DHT22',
    searchTerm: 'DHT22',
  },
  bme280: {
    referenceUrl: 'https://www.waveshare.com/wiki/BME280_Environmental_Sensor',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=BME280',
    searchTerm: 'BME280',
  },
  ds18b20: {
    referenceUrl: 'https://www.waveshare.com/wiki/1-Wire_Temperature_Sensor',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=DS18B20',
    searchTerm: 'DS18B20',
  },
  ultrasonic: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Ultrasonic_Ranger/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=HC-SR04',
    searchTerm: 'HC-SR04',
  },
  vl53l0x: {
    referenceUrl: 'https://www.waveshare.com/wiki/VL53L0X_Distance_Sensor',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=VL53L0X',
    searchTerm: 'VL53L0X',
  },
  mpu6050: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-6-Axis_AccelerometerAndGyroscope/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MPU-6050',
    searchTerm: 'MPU6050',
  },
  pir: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-PIR_Motion_Sensor/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=HC-SR501',
    searchTerm: 'HC-SR501',
  },
  mq2: {
    referenceUrl: 'https://www.waveshare.com/wiki/MQ-2_Gas_Sensor',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MQ-2',
    searchTerm: 'MQ-2',
  },
  soil_moisture: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Capacitive_Moisture_Sensor-Corrosion-Resistant/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=TL555',
    searchTerm: 'Capacitive Soil Moisture',
  },
  max30102: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Finger-clip_Heart_Rate_Sensor/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MAX30102',
    searchTerm: 'MAX30102',
  },
  acs712: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Electricity_Sensor/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=ACS712',
    searchTerm: 'ACS712',
  },
  ldr: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Light_Sensor/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=GL5528',
    searchTerm: 'LDR Light Sensor',
  },
  button: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Button/',
    searchTerm: 'Tactile Push Button',
  },
  potentiometer: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Rotary_Angle_Sensor/',
    searchTerm: '10k Potentiometer',
  },

  // 2. Controladores de Motores
  l298n: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-I2C_Motor_Driver_V1.3/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=L298N',
    searchTerm: 'L298N',
  },
  tb6612fng: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-I2C_Motor_Driver-TB6612FNG/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=TB6612FNG',
    searchTerm: 'TB6612FNG',
  },
  a4988: {
    referenceUrl: 'https://www.waveshare.com/wiki/Special:Search?search=A4988',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=A4988',
    searchTerm: 'A4988',
  },
  drv8825: {
    referenceUrl: 'https://www.waveshare.com/wiki/Stepper_Motor_HAT',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=DRV8825',
    searchTerm: 'DRV8825',
  },
  uln2003_28byj48: {
    referenceUrl: 'https://wiki.seeedstudio.com/28BYJ-48-Stepper-Motor/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=ULN2003',
    searchTerm: 'ULN2003 28BYJ-48',
  },
  pca9685: {
    referenceUrl: 'https://www.waveshare.com/wiki/Servo_Driver_HAT',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=PCA9685',
    searchTerm: 'PCA9685',
  },
  esc_bldc_30a: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=Brushless+ESC+30A',
    searchTerm: 'Brushless ESC 30A',
  },
  servo: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Servo/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SG90',
    searchTerm: 'SG90 Servo',
  },

  // 3. Relés y Potencia
  relay: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Relay/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SRD-05VDC-SL-C',
    searchTerm: '1 Channel Relay',
  },
  relay_4ch: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-4-Channel_SPDT_Relay/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SRD-05VDC-SL-C',
    searchTerm: '4 Channel Relay',
  },
  ssr_40da: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Solid_State_Relay_V2/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SSR-40DA',
    searchTerm: 'SSR-40DA',
  },
  mosfet_irf520: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-MOSFET/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=IRF520',
    searchTerm: 'IRF520 AOD4184 MOSFET',
  },

  // 4. Iluminación y Sonido
  neopixel: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-RGB_LED_Ring-20-WS2813Mini/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=WS2812B',
    searchTerm: 'WS2812B',
  },
  led_rgb_ky016: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Chainable_RGB_LED/',
    searchTerm: 'KY-016 RGB LED',
  },
  buzzer_active: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Buzzer/',
    searchTerm: 'Active Buzzer 5V',
  },
  buzzer: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Buzzer/',
    searchTerm: 'Passive Buzzer',
  },
  dfplayer_mini: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-MP3_v2.0/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=YX5200',
    searchTerm: 'DFPlayer Mini',
  },
  max98357a: {
    referenceUrl: 'https://www.waveshare.com/wiki/Special:Search?search=MAX98357A',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MAX98357A',
    searchTerm: 'MAX98357A',
  },
  led: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-LED_Socket_Kit/',
    searchTerm: 'LED 5mm',
  },

  // 5. Pantallas y OLEDs
  oled_ssd1306: {
    referenceUrl: 'https://www.waveshare.com/wiki/0.96inch_OLED_Module',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SSD1306',
    searchTerm: '0.96inch OLED SSD1306',
  },
  oled_sh1106: {
    referenceUrl: 'https://www.waveshare.com/wiki/1.3inch_OLED_Module',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SH1106',
    searchTerm: '1.3inch OLED SH1106',
  },
  lcd_i2c: {
    referenceUrl: 'https://www.waveshare.com/wiki/LCD1602_I2C_Module',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=PCF8574',
    searchTerm: 'LCD1602 I2C',
  },
  lcd_20x4_i2c: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-16x2_LCD_Series/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=HD44780',
    searchTerm: 'LCD 20x4 I2C',
  },
  tft_ili9341: {
    referenceUrl: 'https://www.waveshare.com/wiki/2.8inch_TFT_Touch_Shield',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=ILI9341',
    searchTerm: 'ILI9341 2.8 TFT',
  },
  matrix_max7219: {
    referenceUrl: 'https://www.waveshare.com/wiki/Special:Search?search=MAX7219',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MAX7219',
    searchTerm: 'MAX7219',
  },

  // 6. Comunicación y Conectividad
  nrf24l01: {
    referenceUrl: 'https://www.waveshare.com/wiki/NRF24L01_RF_Board',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=NRF24L01',
    searchTerm: 'NRF24L01',
  },
  lora_sx1278: {
    referenceUrl: 'https://www.waveshare.com/wiki/SX1278_LoRa_HAT',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=SX1278',
    searchTerm: 'SX1278 LoRa',
  },
  bt_hc05: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-Serial_Bluetooth_v3.0/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=HC-05',
    searchTerm: 'HC-05 Bluetooth',
  },
  rs485_max485: {
    referenceUrl: 'https://www.waveshare.com/wiki/RS485_Board_(5V)',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MAX485',
    searchTerm: 'MAX485 RS485',
  },
  can_mcp2515: {
    referenceUrl: 'https://www.waveshare.com/wiki/RS485_CAN_HAT',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MCP2515',
    searchTerm: 'MCP2515 CAN',
  },
  rfid_rc522: {
    referenceUrl: 'https://www.waveshare.com/wiki/Special:Search?search=RC522',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MFRC522',
    searchTerm: 'MFRC522 RC522',
  },

  // 7. Energía y Reguladores
  buck_lm2596: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=LM2596',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=LM2596',
    searchTerm: 'LM2596',
  },
  buck_mp1584: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=MP1584EN',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MP1584EN',
    searchTerm: 'MP1584EN',
  },
  boost_mt3608: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=MT3608',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MT3608',
    searchTerm: 'MT3608',
  },
  tp4056: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=TP4056',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=TP4056',
    searchTerm: 'TP4056',
  },
  mb102: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=MB102+Breadboard+Power',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=AMS1117',
    searchTerm: 'MB102 Power Supply',
  },
  power: {
    referenceUrl: 'https://www.waveshare.com/wiki/Main_Page',
    searchTerm: 'DC Power Supply',
  },
  gnd: {
    referenceUrl: 'https://www.waveshare.com/wiki/Main_Page',
    searchTerm: 'Ground Reference',
  },

  // 8. Adaptación de Señales
  level_shifter_bss138: {
    referenceUrl: 'https://www.waveshare.com/wiki/Logic_Level_Converter',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=BSS138',
    searchTerm: 'Logic Level Converter BSS138',
  },
  ads1115: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-4-Channel_16-Bit_ADC-ADS1115/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=ADS1115',
    searchTerm: 'ADS1115',
  },
  mcp4725: {
    referenceUrl: 'https://wiki.seeedstudio.com/Grove-12-bit-Magnetic-Rotary-Position-Sensor-AS5600/',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=MCP4725',
    searchTerm: 'MCP4725',
  },
  pc817_4ch: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=PC817+Optocoupler',
    datasheetUrl: 'https://www.alldatasheet.com/view.jsp?Searchword=PC817',
    searchTerm: 'PC817',
  },
  resistor: {
    referenceUrl: 'https://www.seeedstudio.com/catalogsearch/result/?q=Resistor+Kit',
    searchTerm: 'Resistor 220 Ohm',
  },
};

export const HARDWARE_MODULES: HardwareModuleSpec[] = BASE_HARDWARE_MODULES.map((mod) => {
  const ref = MODULE_REFERENCE_CATALOG[mod.id];
  if (!ref) return mod;
  return {
    ...mod,
    referenceUrl: ref.referenceUrl,
    ...(ref.datasheetUrl ? { datasheetUrl: ref.datasheetUrl } : {}),
  };
});

/**
 * Valida estrictamente que una URL sea HTTPS pública segura (anti-XSS / anti-SSRF):
 * rechaza javascript:, data:, http:, credenciales incrustadas, localhost e IPs privadas.
 */
export function isSafePublicHttpsUrl(raw?: string | null): boolean {
  const input = String(raw || '').trim();
  if (!input) return false;
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    !host.includes('.') ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.includes(':')
  ) {
    return false;
  }
  return true;
}

function getModuleSearchQuery(mod: HardwareModuleSpec): string {
  return MODULE_REFERENCE_CATALOG[mod.id]?.searchTerm || mod.shortLabel || mod.name;
}

/**
 * Resuelve la URL HTTPS principal del módulo (wiki oficial, imágenes reales y documentación).
 * Si un módulo personalizado no tiene `referenceUrl` válida, genera búsqueda segura en Waveshare Wiki.
 */
export function resolveModuleReferenceUrl(mod: HardwareModuleSpec): string {
  if (mod.referenceUrl && isSafePublicHttpsUrl(mod.referenceUrl)) {
    return mod.referenceUrl.trim();
  }
  return `https://www.waveshare.com/wiki/Special:Search?search=${encodeURIComponent(getModuleSearchQuery(mod))}`;
}

export function resolveModuleWaveshareUrl(mod: HardwareModuleSpec): string {
  return `https://www.waveshare.com/wiki/Special:Search?search=${encodeURIComponent(getModuleSearchQuery(mod))}`;
}

export function resolveModuleSeeedUrl(mod: HardwareModuleSpec): string {
  return `https://www.seeedstudio.com/catalogsearch/result/?q=${encodeURIComponent(getModuleSearchQuery(mod))}`;
}

export function resolveModuleDatasheetUrl(mod: HardwareModuleSpec): string {
  if (mod.datasheetUrl && isSafePublicHttpsUrl(mod.datasheetUrl)) {
    return mod.datasheetUrl.trim();
  }
  return `https://www.alldatasheet.com/view.jsp?Searchword=${encodeURIComponent(getModuleSearchQuery(mod))}`;
}

function stripUnsafeText(input: unknown, maxLen = 220): string {
  return String(input ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Convierte y sanitiza módulos personalizados definidos por el admin en `ide.customHardwareModules`
 * a la misma interfaz HardwareModuleSpec para Bloques y Esquemáticos.
 */
export function parseCustomHardwareModules(raw: unknown): HardwareModuleSpec[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return [];
    }
  } else {
    return [];
  }

  const results: HardwareModuleSpec[] = [];
  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const name = stripUnsafeText(obj.name, 90);
    if (!name) return;

    const rawCat = String(obj.category || 'SENSORS').toUpperCase() as HardwareModuleCategory;
    const category: HardwareModuleCategory = MODULE_CATEGORY_ORDER.includes(rawCat)
      ? rawCat
      : 'SENSORS';
    const id =
      stripUnsafeText(obj.id || `custom_${idx}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, 64) ||
      `custom_mod_${idx}`;

    const pinLabels = Array.isArray(obj.pins)
      ? obj.pins.map((p) => stripUnsafeText(p, 24)).filter(Boolean)
      : ['VCC', 'GND', 'SIG'];
    const { pins, height } = buildPinsLayout(pinLabels.length > 0 ? pinLabels : ['VCC', 'GND', 'SIG'], 134);

    const cleanList = (val: unknown) =>
      Array.isArray(val) ? val.map((v) => stripUnsafeText(v, 200)).filter(Boolean) : [];

    const voltageRange = stripUnsafeText(obj.voltageRange || '3.3V – 5V DC', 48);
    const interfaceType = stripUnsafeText(obj.interfaceType || 'Digital', 48);
    const unitCost = Number(obj.unitCostUsd);
    const rawRefUrl = typeof obj.referenceUrl === 'string' ? obj.referenceUrl.trim() : '';
    const rawDsUrl = typeof obj.datasheetUrl === 'string' ? obj.datasheetUrl.trim() : '';

    results.push({
      id,
      type: id,
      name,
      shortLabel: stripUnsafeText(obj.shortLabel || name, 28),
      category,
      description: stripUnsafeText(obj.description || `${name} (${interfaceType})`, 260),
      defaultValue: interfaceType,
      voltage: voltageRange,
      voltageRange,
      interfaceType,
      keySpecs: cleanList(obj.keySpecs),
      advantages: cleanList(obj.advantages),
      disadvantages: cleanList(obj.disadvantages),
      esp32CompatibilityNote: stripUnsafeText(
        obj.esp32CompatibilityNote || 'Verificar nivel lógico 3.3V para placas ESP32/ESP8266.',
        240,
      ),
      wiringNotes: stripUnsafeText(obj.wiringNotes || '', 240),
      ...(isSafePublicHttpsUrl(rawRefUrl) ? { referenceUrl: rawRefUrl } : {}),
      ...(isSafePublicHttpsUrl(rawDsUrl) ? { datasheetUrl: rawDsUrl } : {}),
      color: MODULE_CATEGORY_COLORS[category] || '#00F5D4',
      width: 134,
      height,
      bomName: name,
      unitCostUsd: Number.isFinite(unitCost) && unitCost >= 0 ? unitCost : 2.5,
      associatedBlockTypes: [],
      badgeIcon: '🧩',
      isCustom: true,
      pins,
    });
  });

  return results;
}

export function mergeHardwareModules(customRaw: unknown): HardwareModuleSpec[] {
  const custom = parseCustomHardwareModules(customRaw);
  const existingIds = new Set(HARDWARE_MODULES.map((m) => m.id));
  const uniqueCustom = custom.filter((c) => !existingIds.has(c.id));
  return [...HARDWARE_MODULES, ...uniqueCustom];
}

export function getHardwareModuleByType(
  type: string,
  catalog: HardwareModuleSpec[] = HARDWARE_MODULES,
): HardwareModuleSpec | undefined {
  return catalog.find((m) => m.type === type || m.id === type);
}

/**
 * Construye una plantilla esquemática SVG realista para cualquiera de las 8 placas
 * en BOARD_PROFILES, respetando lados (left/right) y coordenadas de pines.
 */
export function buildBoardSchematicTemplate(profile: BoardProfile) {
  const leftPins = profile.pins
    .filter((p) => p.side === 'left')
    .sort((a, b) => a.pinIndex - b.pinIndex);
  const rightPins = profile.pins
    .filter((p) => p.side === 'right')
    .sort((a, b) => a.pinIndex - b.pinIndex);

  const maxSideCount = Math.max(leftPins.length, rightPins.length, 4);
  const pinSpacing = 18;
  const topPadding = profile.hasIntegratedOled ? 78 : 38;
  const width = 188;
  const height = topPadding + maxSideCount * pinSpacing + 14;

  const pins = [
    ...leftPins.map((p, idx) => ({
      id: `gpio_${p.gpio.toLowerCase()}`,
      label: p.shortLabel,
      dx: 0,
      dy: topPadding + idx * pinSpacing,
    })),
    ...rightPins.map((p, idx) => ({
      id: `gpio_${p.gpio.toLowerCase()}`,
      label: p.shortLabel,
      dx: width,
      dy: topPadding + idx * pinSpacing,
    })),
  ];

  return {
    type: `board:${profile.id}`,
    boardProfileId: profile.id,
    label: profile.shortName,
    defaultValue: profile.hasIntegratedOled ? 'OLED 0.96" I2C' : `${profile.voltage} · ${profile.family}`,
    width,
    height,
    color: profile.accentColor,
    bomName: profile.bomName,
    unitCostUsd: profile.unitCostUsd,
    hasIntegratedOled: Boolean(profile.hasIntegratedOled),
    pins,
  };
}
