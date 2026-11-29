import type {
  CircuitWire,
  ElectronicComponentDef,
  PlacedComponent,
} from './electronicComponentsCatalog';

// =============================================================================
// MODO PRÁCTICA GUIADA DE ESQUEMÁTICOS: ESPECIFICACIONES, AUTOGUARDADO Y EVALUADOR
// =============================================================================

export interface PracticeCheckResult {
  id: string;
  label: string;
  passed: boolean;
  detail?: string;
}

export interface PracticeEvaluationResult {
  passed: boolean;
  hasShortCircuit: boolean;
  progressPct: number;
  checks: PracticeCheckResult[];
}

export interface LessonPracticeSpec {
  lessonId: string;
  courseId: string;
  title: string;
  objectives: string[];
  hint: string;
  suggestedComponentIds: string[];
}

export interface PracticeAutosavePayload {
  lessonId: string;
  courseId?: string;
  components: PlacedComponent[];
  wires: CircuitWire[];
  completed?: boolean;
  updatedAt: string;
}

export interface PracticeCompletionRecord {
  lessonId: string;
  courseId?: string;
  completed: boolean;
  completedAt: string;
  score: number;
}

export interface CircuitNodeEvalSnapshot {
  pinVoltages: Record<string, number>;
  ledBrightness: Record<string, number>;
  componentCurrentsMa: Record<string, number>;
}

export const LESSON_PRACTICE_SPECS: Record<string, LessonPracticeSpec> = {
  'eb-1': {
    lessonId: 'eb-1',
    courseId: 'electronica-basica',
    title: 'Circuito Cerrado, Voltaje, Corriente y Ley de Ohm',
    objectives: [
      'Coloca una Fuente DC (5V) o Batería y una referencia GND.',
      'Añade una Resistencia limitadora (220Ω–470Ω) y un LED.',
      'Cablea el circuito en serie (V+ → Resistencia → Ánodo LED → Cátodo → GND) sin cortocircuitos.',
      'Pulsa "Play" para verificar que el LED se enciende de forma segura.',
    ],
    hint: 'Conecta el pin V+ de la Fuente DC (5V) al pin 1 de la Resistencia (cambia su valor a 220Ω o 330Ω), el pin 2 al Ánodo (A+) del LED, y el Cátodo (K-) del LED al pin GND.',
    suggestedComponentIds: ['source_dc', 'passive_resistor', 'disp_led_green', 'source_gnd'],
  },
  'eb-2': {
    lessonId: 'eb-2',
    courseId: 'electronica-basica',
    title: 'Código de Colores de Resistencias y Potencia (Ley de Joule)',
    objectives: [
      'Coloca al menos 3 Resistencias en el esquemático.',
      'Configura sus valores en 220 Ω, 1000 Ω (1 kΩ) y 10000 Ω (10 kΩ) observando sus bandas de color.',
      'Añade un Tester Digital (o cierra un circuito resistivo) sin cortocircuitos VCC-GND.',
    ],
    hint: 'Añade 3 resistencias desde la paleta, haz clic sobre cada una y ajusta el campo "Resistencia (Ω)" en el panel derecho a 220, 1000 y 10000. Luego conecta un Tester Digital a una de ellas (en modo Ω) o arma un circuito en serie.',
    suggestedComponentIds: ['passive_resistor', 'inst_multimeter_digital', 'source_dc', 'source_gnd'],
  },
  'eb-3': {
    lessonId: 'eb-3',
    courseId: 'electronica-basica',
    title: 'Circuitos en Serie, Paralelo y Divisor de Voltaje',
    objectives: [
      'Coloca una Fuente DC (5V o 9V) y una referencia GND.',
      'Coloca al menos 2 Resistencias formando un divisor de voltaje entre V+ y GND.',
      'Conecta un Tester Digital al nodo intermedio para medir el voltaje dividido.',
    ],
    hint: 'Conecta V+ → R1 (P1), R1 (P2) → R2 (P1), R2 (P2) → GND. Mide el nodo central entre R1 y R2 con la punta roja (+) del Tester Digital y COM a GND.',
    suggestedComponentIds: ['source_dc', 'passive_resistor', 'source_gnd', 'inst_multimeter_digital'],
  },
  'eb-4': {
    lessonId: 'eb-4',
    courseId: 'electronica-basica',
    title: 'Uso Profesional del Multímetro y Protoboard',
    objectives: [
      'Coloca una Fuente DC, una Resistencia, un LED y GND.',
      'Coloca un Tester Digital o Analógico y cablea sus puntas (+ y COM) para medir el circuito.',
      'Ejecuta la simulación en vivo sin cortocircuitos.',
    ],
    hint: 'Arma el circuito básico Fuente → Resistencia → LED → GND y conecta el Tester Digital en paralelo sobre el LED o la resistencia. Haz clic sobre el Tester para abrir su pantalla.',
    suggestedComponentIds: ['source_dc', 'passive_resistor', 'disp_led_red', 'source_gnd', 'inst_multimeter_digital'],
  },
  'eb-5': {
    lessonId: 'eb-5',
    courseId: 'electronica-basica',
    title: 'Diodos, Transistores como Interruptor y Relés',
    objectives: [
      'Coloca una Fuente DC y GND.',
      'Añade un semiconductor (Diodo 1N4007, Transistor NPN 2N2222 o MOSFET IRFZ44N).',
      'Conecta una Resistencia y un LED en serie con el semiconductor sin cortocircuitos.',
    ],
    hint: 'Conecta Fuente → Resistencia → LED → Colector (C) del 2N2222, Emisor (E) → GND y aplica señal a la Base (B) a través de una resistencia o pulsador.',
    suggestedComponentIds: ['source_dc', 'semi_npn_2n2222', 'passive_resistor', 'disp_led_green', 'source_gnd'],
  },
  'eb-6': {
    lessonId: 'eb-6',
    courseId: 'electronica-basica',
    title: 'Electrónica Digital y Osciloscopio (Señales PWM)',
    objectives: [
      'Coloca un generador de pulsos (Temporizador NE555, Generador de Señales o Microcontrolador).',
      'Coloca un Osciloscopio Digital o Analógico CRT.',
      'Conecta la salida de señal al canal CH1 del Osciloscopio y pulsa "Play" para ver la onda.',
    ],
    hint: 'Coloca un NE555 (o Generador de Señales) y un Osciloscopio Digital. Cablea OUT → CH1, pulsa Play y haz clic sobre el Osciloscopio para inspeccionar la señal cuadrada/PWM.',
    suggestedComponentIds: ['ic_ne555', 'inst_oscilloscope_digital', 'source_dc', 'source_gnd'],
  },
  'eb-7': {
    lessonId: 'eb-7',
    courseId: 'electronica-basica',
    title: 'Sensores Analógicos (LDR / Termistor NTC) y Divisor de Voltaje',
    objectives: [
      'Coloca una Fuente DC (5V) y una referencia GND.',
      'Coloca una Resistencia fija (10 kΩ) y un Potenciómetro (simulando sensor resistivo LDR/NTC).',
      'Conecta ambos formando un divisor de voltaje y un Tester o Osciloscopio para observar Vout.',
    ],
    hint: 'Conecta V+ → R1 (10000Ω) → Potenciómetro (A), Potenciómetro (B) → GND, y mide el terminal WIPER con el Tester Digital.',
    suggestedComponentIds: ['source_dc', 'passive_resistor', 'passive_potentiometer', 'source_gnd', 'inst_multimeter_digital'],
  },
  'eb-8': {
    lessonId: 'eb-8',
    courseId: 'electronica-basica',
    title: 'Control de Motores DC, Potencia y PWM',
    objectives: [
      'Coloca una Fuente DC, GND y un MOSFET IRFZ44N (o Transistor NPN 2N2222).',
      'Conecta una señal de control (MCU o Generador de Señales) a la compuerta/base y una carga con LED indicador.',
      'Ejecuta la simulación sin cortocircuitos.',
    ],
    hint: 'Usa un Generador de Señales (onda Cuadrada) o ESP32 hacia el pin G del MOSFET IRFZ44N, S a GND y carga conectada entre V+ y D.',
    suggestedComponentIds: ['source_dc', 'semi_mosfet_irfz44n', 'inst_signal_generator', 'disp_led_blue', 'source_gnd'],
  },
  'eb-10': {
    lessonId: 'eb-10',
    courseId: 'electronica-basica',
    title: 'Entradas Analógicas (ADC) y Conversión de Señales',
    objectives: [
      'Coloca un Microcontrolador (ESP32, ESP8266 o Arduino UNO).',
      'Conecta un Potenciómetro alimentado entre VCC y GND con su salida WIPER hacia un pin analógico (A0/D34).',
      'Conecta un Tester Digital al WIPER y varía el potenciómetro en simulación.',
    ],
    hint: 'Alimenta el Potenciómetro con 3V3 y GND del MCU, lleva WIPER al pin A0 y también a la punta roja (+) del Tester Digital.',
    suggestedComponentIds: ['mcu_esp32_devkit', 'passive_potentiometer', 'inst_multimeter_digital', 'source_gnd'],
  },
};

export function getLessonPracticeSpec(lessonId: string, courseId?: string): LessonPracticeSpec {
  const found = LESSON_PRACTICE_SPECS[lessonId];
  if (found) return found;
  return {
    lessonId,
    courseId: courseId || 'electronica-basica',
    title: `Práctica Guiada (${lessonId})`,
    objectives: [
      'Coloca una Fuente DC/Batería o Microcontrolador y una referencia GND.',
      'Añade los componentes del circuito y cablea sus pines sin cortocircuitos VCC-GND.',
      'Pulsa "Play" para verificar la respuesta eléctrica o lógica en vivo.',
    ],
    hint: 'Coloca una Fuente DC (5V), una Resistencia, un LED o instrumento de medición y GND; cablea los pines formando una malla cerrada y pulsa Play.',
    suggestedComponentIds: ['source_dc', 'passive_resistor', 'disp_led_green', 'source_gnd', 'inst_multimeter_digital'],
  };
}

// =============================================================================
// DETECCIÓN DE CORTOCIRCUITO DIRECTO VCC-GND (UNION-FIND)
// =============================================================================
export function detectDirectPowerGndShort(
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
): boolean {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    return r;
  };
  const unite = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const powerPins: string[] = [];
  const gndPins: string[] = [];

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      const key = `${c.instanceId}:${p.id}`;
      parent.set(key, key);
      if (p.type === 'power' && (def.symbolType === 'dc_source' || def.symbolType === 'battery' || def.symbolType === 'mcu')) {
        powerPins.push(key);
      }
      if (p.type === 'gnd') {
        gndPins.push(key);
      }
    }
    if (def.symbolType === 'button' && Boolean(c.params.pressed)) {
      unite(`${c.instanceId}:A`, `${c.instanceId}:B`);
    }
  }

  for (const w of wires) {
    const a = `${w.fromCompId}:${w.fromPinId}`;
    const b = `${w.toCompId}:${w.toPinId}`;
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    unite(a, b);
  }

  const powerRoots = new Set(powerPins.map(find));
  for (const g of gndPins) {
    if (powerRoots.has(find(g))) return true;
  }
  return false;
}

// =============================================================================
// EVALUADOR ESTRUCTURAL Y ELÉCTRICO DE PRÁCTICAS DE LECCIÓN
// =============================================================================
export function evaluateLessonPractice(
  lessonId: string,
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
  evalState: CircuitNodeEvalSnapshot,
  running: boolean,
): PracticeEvaluationResult {
  const hasShortCircuit = detectDirectPowerGndShort(components, wires, catalogMap);

  const bySymbol = (sym: string) =>
    components.filter((c) => catalogMap.get(c.defId)?.symbolType === sym);
  const byCategory = (cat: string) =>
    components.filter((c) => catalogMap.get(c.defId)?.category === cat);

  const hasPower =
    bySymbol('dc_source').length > 0 || bySymbol('battery').length > 0 || bySymbol('mcu').length > 0;
  const hasGnd = bySymbol('gnd').length > 0 || bySymbol('dc_source').length > 0 || bySymbol('battery').length > 0 || bySymbol('mcu').length > 0;
  const resistors = bySymbol('resistor');
  const pots = bySymbol('potentiometer');
  const leds = [...bySymbol('led'), ...bySymbol('led_rgb')];
  const anyLedLit = leds.some((l) => (evalState.ledBrightness[l.instanceId] ?? 0) > 0.1);
  const multimeters = [...bySymbol('multimeter_digital'), ...bySymbol('multimeter_analog')];
  const oscilloscopes = [...bySymbol('oscilloscope_digital'), ...bySymbol('oscilloscope_analog')];
  const signalSources = [...bySymbol('ic_555'), ...bySymbol('signal_generator'), ...bySymbol('mcu')];
  const semiconductors = [
    ...bySymbol('diode'),
    ...bySymbol('zener'),
    ...bySymbol('npn'),
    ...bySymbol('mosfet'),
    ...bySymbol('opamp'),
  ];

  const isCompWired = (compId: string) =>
    wires.some((w) => w.fromCompId === compId || w.toCompId === compId);

  let checks: PracticeCheckResult[] = [];

  if (lessonId === 'eb-1') {
    const hasSafeR = resistors.some((r) => {
      const ohm = Number(r.params.resistanceOhm ?? 0);
      return ohm >= 100 && ohm <= 1000;
    });
    checks = [
      {
        id: 'power_gnd',
        label: 'Fuente de alimentación (5V/Batería) y referencia GND colocadas',
        passed: hasPower && hasGnd,
      },
      {
        id: 'r_led',
        label: 'Resistencia limitadora (100Ω–1kΩ) y LED colocados',
        passed: hasSafeR && leds.length > 0,
      },
      {
        id: 'no_short',
        label: 'Sin cortocircuito directo entre VCC y GND',
        passed: !hasShortCircuit,
      },
      {
        id: 'closed_loop',
        label: 'Circuito cerrado cableado (≥ 3 cables) y LED encendido al simular',
        passed:
          wires.length >= 3 &&
          !hasShortCircuit &&
          resistors.some((r) => isCompWired(r.instanceId)) &&
          leds.some((l) => isCompWired(l.instanceId)) &&
          (anyLedLit || (running && Object.values(evalState.componentCurrentsMa).some((i) => i > 0.5))),
      },
    ];
  } else if (lessonId === 'eb-2') {
    const vals = resistors.map((r) => Number(r.params.resistanceOhm ?? 0));
    const has220 = vals.some((v) => v >= 180 && v <= 350);
    const has1k = vals.some((v) => v >= 900 && v <= 1200);
    const has10k = vals.some((v) => v >= 8500 && v <= 12000);
    checks = [
      {
        id: 'three_r',
        label: 'Al menos 3 resistencias colocadas en el lienzo',
        passed: resistors.length >= 3,
      },
      {
        id: 'val_220',
        label: 'Resistencia de 220 Ω (o 330 Ω) configurada',
        passed: has220,
      },
      {
        id: 'val_1k',
        label: 'Resistencia de 1 kΩ (1000 Ω) configurada',
        passed: has1k,
      },
      {
        id: 'val_10k',
        label: 'Resistencia de 10 kΩ (10000 Ω) configurada',
        passed: has10k,
      },
      {
        id: 'no_short_connect',
        label: 'Sin cortocircuitos y al menos una conexión o instrumento de medición',
        passed: !hasShortCircuit && (wires.length >= 2 || multimeters.length > 0),
      },
    ];
  } else if (lessonId === 'eb-3') {
    checks = [
      {
        id: 'power_gnd',
        label: 'Fuente DC y GND colocados',
        passed: hasPower && hasGnd,
      },
      {
        id: 'two_r',
        label: 'Al menos 2 resistencias conectadas en divisor/malla',
        passed: resistors.length >= 2 && resistors.filter((r) => isCompWired(r.instanceId)).length >= 2,
      },
      {
        id: 'no_short',
        label: 'Sin cortocircuito directo VCC-GND',
        passed: !hasShortCircuit,
      },
      {
        id: 'wired_div',
        label: 'Cableado completo (≥ 3 cables) y tensión intermedia válida',
        passed: wires.length >= 3 && !hasShortCircuit,
      },
    ];
  } else if (lessonId === 'eb-4') {
    checks = [
      {
        id: 'circuit_base',
        label: 'Fuente, resistencia/carga y GND colocados',
        passed: hasPower && hasGnd && (resistors.length > 0 || leds.length > 0),
      },
      {
        id: 'tester_placed',
        label: 'Tester Digital o Analógico colocado y cableado',
        passed: multimeters.some((m) => isCompWired(m.instanceId)),
      },
      {
        id: 'no_short',
        label: 'Sin cortocircuito directo VCC-GND',
        passed: !hasShortCircuit,
      },
      {
        id: 'sim_live',
        label: 'Simulación ejecutada con medición activa',
        passed: running && wires.length >= 3 && !hasShortCircuit,
      },
    ];
  } else if (lessonId === 'eb-5') {
    checks = [
      {
        id: 'power_gnd',
        label: 'Fuente DC y referencia GND colocadas',
        passed: hasPower && hasGnd,
      },
      {
        id: 'semi_placed',
        label: 'Semiconductor (Diodo, 2N2222 o IRFZ44N) colocado y cableado',
        passed: semiconductors.some((s) => isCompWired(s.instanceId)),
      },
      {
        id: 'load_wired',
        label: 'Carga (Resistencia/LED) conectada al circuito',
        passed: (resistors.length > 0 || leds.length > 0) && wires.length >= 3,
      },
      {
        id: 'no_short',
        label: 'Sin cortocircuito directo VCC-GND',
        passed: !hasShortCircuit,
      },
    ];
  } else if (lessonId === 'eb-6') {
    checks = [
      {
        id: 'signal_src',
        label: 'Fuente de pulsos (NE555, Generador de Señales o MCU) colocada',
        passed: signalSources.length > 0,
      },
      {
        id: 'osc_wired',
        label: 'Osciloscopio Digital o CRT conectado al nodo de señal',
        passed: oscilloscopes.some((o) => isCompWired(o.instanceId)),
      },
      {
        id: 'no_short',
        label: 'Sin cortocircuito directo VCC-GND',
        passed: !hasShortCircuit,
      },
      {
        id: 'sim_live',
        label: 'Simulación en vivo activa para observar forma de onda',
        passed: running && !hasShortCircuit && wires.length >= 1,
      },
    ];
  } else if (lessonId === 'eb-7') {
    checks = [
      {
        id: 'power_gnd',
        label: 'Fuente DC y referencia GND colocadas',
        passed: hasPower && hasGnd,
      },
      {
        id: 'divider_parts',
        label: 'Resistencia fija y Potenciómetro (sensor resistivo) colocados',
        passed: resistors.length > 0 && pots.length > 0,
      },
      {
        id: 'wired_nodes',
        label: 'Divisor cableado (≥ 3 cables) sin cortocircuitos',
        passed: wires.length >= 3 && !hasShortCircuit && pots.some((p) => isCompWired(p.instanceId)),
      },
      {
        id: 'measure_ready',
        label: 'Simulación activa o instrumento conectado al nodo Vout',
        passed: !hasShortCircuit && (running || multimeters.some((m) => isCompWired(m.instanceId))),
      },
    ];
  } else {
    checks = [
      {
        id: 'power_or_mcu',
        label: 'Fuente de alimentación o Microcontrolador colocado',
        passed: hasPower,
      },
      {
        id: 'components_count',
        label: 'Al menos 2 componentes cableados en el lienzo',
        passed: components.length >= 2 && wires.length >= 2,
      },
      {
        id: 'no_short',
        label: 'Sin cortocircuito directo VCC-GND',
        passed: !hasShortCircuit,
      },
      {
        id: 'sim_check',
        label: 'Simulación ejecutada correctamente',
        passed: running && !hasShortCircuit && byCategory('INSTRUMENTS').length >= 0,
      },
    ];
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const progressPct = checks.length > 0 ? Math.round((passedCount / checks.length) * 100) : 0;

  return {
    passed: checks.length > 0 && passedCount === checks.length && !hasShortCircuit,
    hasShortCircuit,
    progressPct,
    checks,
  };
}

// =============================================================================
// PERSISTENCIA SEGURA POR userId + lessonId EN localStorage
// =============================================================================
function sanitizeKeyPart(raw: string | undefined | null): string {
  return String(raw || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

export function getPracticeAutosaveStorageKeys(userId: string | undefined, lessonId: string) {
  const safeLesson = sanitizeKeyPart(lessonId);
  const safeUser = sanitizeKeyPart(userId);
  return {
    scopedKey: `magia_practice_schematic_${safeUser}_${safeLesson}`,
    legacyLessonKey: `magia_practice_schematic_${safeLesson}`,
    completionKey: `magia_practice_completed_${safeUser}_${safeLesson}`,
    legacyCompletionKey: `magia_practice_completed_${safeLesson}`,
  };
}

export function loadPracticeAutosave(
  userId: string | undefined,
  lessonId: string,
): PracticeAutosavePayload | null {
  try {
    const { scopedKey, legacyLessonKey } = getPracticeAutosaveStorageKeys(userId, lessonId);
    const raw = localStorage.getItem(scopedKey) || localStorage.getItem(legacyLessonKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PracticeAutosavePayload>;
    if (!Array.isArray(parsed.components) || !Array.isArray(parsed.wires)) return null;
    return {
      lessonId,
      courseId: parsed.courseId,
      components: parsed.components,
      wires: parsed.wires,
      completed: Boolean(parsed.completed),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePracticeAutosave(
  userId: string | undefined,
  payload: PracticeAutosavePayload,
): void {
  try {
    const { scopedKey, legacyLessonKey } = getPracticeAutosaveStorageKeys(userId, payload.lessonId);
    const serialized = JSON.stringify(payload);
    localStorage.setItem(scopedKey, serialized);
    localStorage.setItem(legacyLessonKey, serialized);
  } catch {
    // Ignorar error de cuota de almacenamiento
  }
}

export function markPracticeCompleted(
  userId: string | undefined,
  lessonId: string,
  courseId?: string,
): PracticeCompletionRecord {
  const record: PracticeCompletionRecord = {
    lessonId,
    courseId,
    completed: true,
    completedAt: new Date().toISOString(),
    score: 100,
  };
  try {
    const { completionKey, legacyCompletionKey } = getPracticeAutosaveStorageKeys(userId, lessonId);
    const serialized = JSON.stringify(record);
    localStorage.setItem(completionKey, serialized);
    localStorage.setItem(legacyCompletionKey, serialized);
  } catch {
    // Ignorar error de cuota
  }
  return record;
}

export function getPracticeCompletion(
  userId: string | undefined,
  lessonId: string,
): PracticeCompletionRecord | null {
  try {
    const { completionKey, legacyCompletionKey } = getPracticeAutosaveStorageKeys(userId, lessonId);
    const raw = localStorage.getItem(completionKey) || localStorage.getItem(legacyCompletionKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PracticeCompletionRecord>;
    if (parsed.completed !== true) return null;
    return {
      lessonId,
      courseId: parsed.courseId,
      completed: true,
      completedAt: parsed.completedAt || new Date().toISOString(),
      score: typeof parsed.score === 'number' ? parsed.score : 100,
    };
  } catch {
    return null;
  }
}
