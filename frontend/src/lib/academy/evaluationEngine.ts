// =============================================================================
// MOTOR PURO DE EVALUACIÓN PROGRESIVA DE ACADEMIA (MICRO → MINI → MAXI)
// =============================================================================
// 100% TypeScript puro, sin dependencias de React, MUI, DOM ni import.meta.env.
// Compilable y testeable directamente en Node (tsc --module commonjs) y Vite.

// -----------------------------------------------------------------------------
// 1. TIPOS Y CONSTANTES EXPORTADAS
// -----------------------------------------------------------------------------

export type LessonFormat = 'micro' | 'mini' | 'maxi';

export interface PhaseWeights {
  concepts: number;
  lab: number;
  challengeIde: number;
}

export interface AdminEvaluationConfig {
  maxScore: number;
  passingPercentage: number;
  wrongAnswerPenaltyPercent: number;
  phaseWeights: PhaseWeights;
  requireVideoWatch?: boolean;
  lessonVideoOverrides?: Record<string, string>;
}

export interface LessonFormatMeta {
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  blocksPerCard: number;
  questionsPerCard: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PhaseWeightsValidationResult {
  valid: boolean;
  total: number;
  error?: string;
}

export interface ConceptQuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  hint: string;
  explanation: string;
}

export interface ConceptLearningCard {
  id: string;
  index: number;
  title: string;
  blocks: string[];
  sourceBlockIndices: number[];
  questions: ConceptQuizQuestion[];
  labInvitation: string;
}

export interface LessonInputLike {
  id: string;
  title: string;
  summary?: string;
  theoryBlocks: string[];
  questions?: Array<{
    id?: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation?: string;
  }>;
}

export interface Step1QuestionAttempt {
  questionId: string;
  wrongIndices: number[];
  wrongCount: number;
  solved: boolean;
}

export interface Step1SessionState {
  lessonKey: string;
  format: LessonFormat;
  currentCardIndex: number;
  cardStage: 'reading' | 'question';
  currentQuestionIndex: number;
  masteredCardIndices: number[];
  labVerifiedByCard: Record<number, boolean>;
  attempts: Record<string, Step1QuestionAttempt>;
  currentStreak: number;
  bestStreak: number;
  completed: boolean;
}

export interface VirtualBadge {
  id: string;
  title: string;
  emoji: string;
  description: string;
  color: string;
}

export interface Step1EvaluationSummary {
  earnedScore: number;
  maxScore: number;
  percentage: number;
  passingPercentage: number;
  status: 'APROBADO' | 'REPROBADO';
  passed: boolean;
  totalQuestions: number;
  solvedQuestions: number;
  totalWrongAttempts: number;
  bestStreak: number;
  badge: VirtualBadge;
  conceptsToReinforce: Array<{
    cardIndex: number;
    title: string;
    wrongAttempts: number;
  }>;
}

export const ADMIN_EVAL_CONFIG_STORAGE_KEY = 'magia_academy_eval_config_v1';

export const DEFAULT_ADMIN_EVAL_CONFIG: AdminEvaluationConfig = {
  maxScore: 100,
  passingPercentage: 70,
  wrongAnswerPenaltyPercent: 25,
  phaseWeights: {
    concepts: 40,
    lab: 30,
    challengeIde: 30,
  },
  requireVideoWatch: true,
  lessonVideoOverrides: {},
};

export const LESSON_FORMAT_META: Record<LessonFormat, LessonFormatMeta> = {
  micro: {
    label: 'Micro-lección',
    shortLabel: 'Micro',
    description:
      '1 concepto breve a la vez con 1 pregunta inmediata de 4 opciones para dominar los fundamentos paso a paso.',
    color: '#00F5D4',
    blocksPerCard: 1,
    questionsPerCard: 1,
  },
  mini: {
    label: 'Mini-lección',
    shortLabel: 'Mini',
    description:
      'Agrupa 2 conceptos relacionados o un caso práctico guiado con verificación de 2 preguntas por ficha.',
    color: '#38BDF8',
    blocksPerCard: 2,
    questionsPerCard: 2,
  },
  maxi: {
    label: 'Maxi-lección',
    shortLabel: 'Maxi',
    description:
      'Ficha técnica amplia (arquitectura, firmware y criterios de diseño) con evaluación de análisis y resolución de fallas.',
    color: '#A855F7',
    blocksPerCard: 3,
    questionsPerCard: 2,
  },
};

// -----------------------------------------------------------------------------
// HELPERS INTERNOS DE NORMALIZACIÓN Y UTILIDADES
// -----------------------------------------------------------------------------

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function isValidLessonFormat(value: unknown): value is LessonFormat {
  return value === 'micro' || value === 'mini' || value === 'maxi';
}

function cloneDefaultConfig(): AdminEvaluationConfig {
  return {
    maxScore: DEFAULT_ADMIN_EVAL_CONFIG.maxScore,
    passingPercentage: DEFAULT_ADMIN_EVAL_CONFIG.passingPercentage,
    wrongAnswerPenaltyPercent: DEFAULT_ADMIN_EVAL_CONFIG.wrongAnswerPenaltyPercent,
    phaseWeights: { ...DEFAULT_ADMIN_EVAL_CONFIG.phaseWeights },
  };
}

function resolveDefaultStorage(): StorageLike | null {
  try {
    const g = globalThis as { localStorage?: StorageLike };
    if (
      g &&
      g.localStorage &&
      typeof g.localStorage.getItem === 'function' &&
      typeof g.localStorage.setItem === 'function' &&
      typeof g.localStorage.removeItem === 'function'
    ) {
      return g.localStorage;
    }
  } catch {
    // Entorno sin acceso a localStorage (Node, SSR o navegación restringida)
  }
  return null;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

// -----------------------------------------------------------------------------
// 2. PROGRESIÓN AUTOMÁTICA POR NIVEL
// -----------------------------------------------------------------------------

export function resolveLessonFormat(
  courseLevel?: string,
  overrideFormat?: LessonFormat,
): LessonFormat {
  if (isValidLessonFormat(overrideFormat)) {
    return overrideFormat;
  }
  if (!courseLevel || typeof courseLevel !== 'string') {
    return 'micro';
  }

  const normalized = normalizeText(courseLevel);

  if (
    normalized.includes('avanzado') ||
    normalized.includes('advanced') ||
    normalized.includes('experto') ||
    normalized.includes('expert') ||
    /nivel\s*[567]\b/.test(normalized) ||
    /lvl-?[567]\b/.test(normalized)
  ) {
    return 'maxi';
  }

  if (
    normalized.includes('intermedio') ||
    normalized.includes('intermediate') ||
    /nivel\s*[34]\b/.test(normalized) ||
    /lvl-?[34]\b/.test(normalized)
  ) {
    return 'mini';
  }

  if (
    normalized.includes('principiante') ||
    normalized.includes('beginner') ||
    normalized.includes('basico') ||
    normalized.includes('basic') ||
    /nivel\s*[12]\b/.test(normalized) ||
    /lvl-?[12]\b/.test(normalized)
  ) {
    return 'micro';
  }

  return 'micro';
}

// -----------------------------------------------------------------------------
// 3. CONFIGURACIÓN DE ADMINISTRADOR Y PERSISTENCIA SEGURA
// -----------------------------------------------------------------------------

export function validatePhaseWeights(weights: PhaseWeights): PhaseWeightsValidationResult {
  if (!weights || typeof weights !== 'object') {
    return {
      valid: false,
      total: 0,
      error: 'La distribución de pesos por fase es inválida.',
    };
  }

  const { concepts, lab, challengeIde } = weights;
  const values = [concepts, lab, challengeIde];

  if (!values.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return {
      valid: false,
      total: 0,
      error: 'Los pesos de cada fase deben ser números finitos.',
    };
  }

  const total = roundToTwo(concepts + lab + challengeIde);

  if (values.some((v) => v < 0)) {
    return {
      valid: false,
      total,
      error: 'Ningún peso de fase puede ser negativo.',
    };
  }

  if (Math.abs(total - 100) > 1e-6) {
    return {
      valid: false,
      total,
      error: `La suma de los pesos de fase debe ser exactamente 100% (actual: ${total}%).`,
    };
  }

  return { valid: true, total: 100 };
}

export function sanitizeAdminEvaluationConfig(raw: unknown): AdminEvaluationConfig {
  const defaults = cloneDefaultConfig();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const candidate = raw as Partial<AdminEvaluationConfig>;

  const maxScore =
    typeof candidate.maxScore === 'number' && Number.isFinite(candidate.maxScore)
      ? Math.round(Math.min(1000, Math.max(5, candidate.maxScore)))
      : defaults.maxScore;

  const passingPercentage =
    typeof candidate.passingPercentage === 'number' && Number.isFinite(candidate.passingPercentage)
      ? Math.round(Math.min(100, Math.max(10, candidate.passingPercentage)))
      : defaults.passingPercentage;

  const wrongAnswerPenaltyPercent =
    typeof candidate.wrongAnswerPenaltyPercent === 'number' &&
    Number.isFinite(candidate.wrongAnswerPenaltyPercent)
      ? Math.round(Math.min(100, Math.max(0, candidate.wrongAnswerPenaltyPercent)))
      : defaults.wrongAnswerPenaltyPercent;

  let phaseWeights = { ...defaults.phaseWeights };
  if (candidate.phaseWeights && typeof candidate.phaseWeights === 'object') {
    const check = validatePhaseWeights(candidate.phaseWeights);
    if (check.valid) {
      phaseWeights = {
        concepts: roundToTwo(candidate.phaseWeights.concepts),
        lab: roundToTwo(candidate.phaseWeights.lab),
        challengeIde: roundToTwo(candidate.phaseWeights.challengeIde),
      };
    }
  }

  const requireVideoWatch =
    typeof candidate.requireVideoWatch === 'boolean'
      ? candidate.requireVideoWatch
      : true;

  const lessonVideoOverrides: Record<string, string> = {};
  if (candidate.lessonVideoOverrides && typeof candidate.lessonVideoOverrides === 'object') {
    for (const [k, v] of Object.entries(candidate.lessonVideoOverrides)) {
      if (typeof k === 'string' && typeof v === 'string') {
        lessonVideoOverrides[k] = v.trim();
      }
    }
  }

  return {
    maxScore,
    passingPercentage,
    wrongAnswerPenaltyPercent,
    phaseWeights,
    requireVideoWatch,
    lessonVideoOverrides,
  };
}

export function loadAdminEvaluationConfig(storage?: StorageLike): AdminEvaluationConfig {
  const target = storage ?? resolveDefaultStorage();
  if (!target) {
    return cloneDefaultConfig();
  }

  try {
    const serialized = target.getItem(ADMIN_EVAL_CONFIG_STORAGE_KEY);
    if (!serialized) {
      return cloneDefaultConfig();
    }
    const parsed: unknown = JSON.parse(serialized);
    return sanitizeAdminEvaluationConfig(parsed);
  } catch {
    return cloneDefaultConfig();
  }
}

export function saveAdminEvaluationConfig(
  config: AdminEvaluationConfig,
  storage?: StorageLike,
): AdminEvaluationConfig {
  const sanitized = sanitizeAdminEvaluationConfig(config);
  const target = storage ?? resolveDefaultStorage();
  if (target) {
    try {
      target.setItem(ADMIN_EVAL_CONFIG_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignorar errores de cuota o almacenamiento privado
    }
  }
  return sanitized;
}

export function resetAdminEvaluationConfig(storage?: StorageLike): AdminEvaluationConfig {
  const target = storage ?? resolveDefaultStorage();
  if (target) {
    try {
      target.removeItem(ADMIN_EVAL_CONFIG_STORAGE_KEY);
    } catch {
      // Ignorar errores de almacenamiento privado
    }
  }
  return cloneDefaultConfig();
}

/**
 * Hidrata AdminEvaluationConfig a partir de los valores públicos de PostgreSQL
 * devueltos por GET /admin/settings/public (con fallback seguro si falta alguna clave).
 */
export function parseAdminEvaluationConfigFromPublicSettings(
  values: Record<string, unknown> | null | undefined,
  fallback?: AdminEvaluationConfig,
): AdminEvaluationConfig {
  const base = sanitizeAdminEvaluationConfig(fallback ?? DEFAULT_ADMIN_EVAL_CONFIG);
  if (!values || typeof values !== 'object') {
    return base;
  }

  const rawMaxScore = values['academy.maxScore'];
  const rawPassing = values['academy.defaultPassingPercent'];
  const rawPenalty = values['academy.wrongAnswerPenaltyPercent'];
  const rawWeights = values['academy.phaseWeights'];
  const rawRequireVideo = values['academy.requireVideoCompletion'];

  let parsedWeights = base.phaseWeights;
  if (typeof rawWeights === 'string') {
    try {
      const obj = JSON.parse(rawWeights);
      if (obj && typeof obj === 'object') {
        parsedWeights = obj as PhaseWeights;
      }
    } catch {
      // Mantener fallback
    }
  } else if (rawWeights && typeof rawWeights === 'object') {
    parsedWeights = rawWeights as PhaseWeights;
  }

  return sanitizeAdminEvaluationConfig({
    maxScore: rawMaxScore !== undefined ? Number(rawMaxScore) : base.maxScore,
    passingPercentage: rawPassing !== undefined ? Number(rawPassing) : base.passingPercentage,
    wrongAnswerPenaltyPercent:
      rawPenalty !== undefined ? Number(rawPenalty) : base.wrongAnswerPenaltyPercent,
    phaseWeights: parsedWeights,
    requireVideoWatch:
      typeof rawRequireVideo === 'boolean'
        ? rawRequireVideo
        : rawRequireVideo !== undefined
          ? String(rawRequireVideo) === 'true' || String(rawRequireVideo) === '1'
          : base.requireVideoWatch,
    lessonVideoOverrides: {},
  });
}

/**
 * Serializa AdminEvaluationConfig al formato de actualizaciones por lote
 * esperado por PATCH /admin/settings en PostgreSQL.
 */
export function buildSystemSettingsUpdatesFromEvalConfig(
  config: AdminEvaluationConfig,
): Array<{ key: string; value: string | number | boolean }> {
  const sanitized = sanitizeAdminEvaluationConfig(config);
  return [
    { key: 'academy.maxScore', value: sanitized.maxScore },
    { key: 'academy.defaultPassingPercent', value: sanitized.passingPercentage },
    { key: 'academy.wrongAnswerPenaltyPercent', value: sanitized.wrongAnswerPenaltyPercent },
    { key: 'academy.phaseWeights', value: JSON.stringify(sanitized.phaseWeights) },
    { key: 'academy.requireVideoCompletion', value: sanitized.requireVideoWatch !== false },
  ];
}

// -----------------------------------------------------------------------------
// 3B. PERSISTENCIA DE FLUJO EN SESSIONSTORAGE (RETORNO DESDE TALLER VIRTUAL)
// -----------------------------------------------------------------------------

export const LESSON_FLOW_SESSION_PREFIX = 'magia_lesson_flow_v1:';

export interface LessonFlowSessionSnapshot {
  activeTab: 'theory' | 'lab' | 'quiz' | 'workshop' | 'video' | 'summary' | 'finished';
  step1Session?: Step1SessionState | null;
  labCompleted?: boolean;
  quizPassed?: boolean;
  workshopCompleted?: boolean;
  workshopChecklist?: number[];
  videoCompleted?: boolean;
  lastScore?: number;
  updatedAt: number;
}

function resolveDefaultSessionStorage(): StorageLike | null {
  try {
    const g = globalThis as { sessionStorage?: StorageLike };
    if (
      g &&
      g.sessionStorage &&
      typeof g.sessionStorage.getItem === 'function' &&
      typeof g.sessionStorage.setItem === 'function' &&
      typeof g.sessionStorage.removeItem === 'function'
    ) {
      return g.sessionStorage;
    }
  } catch {
    // Entorno sin sessionStorage
  }
  return null;
}

export function buildLessonFlowSessionKey(courseId: string, lessonId: string): string {
  return `${LESSON_FLOW_SESSION_PREFIX}${courseId}:${lessonId}`;
}

export function saveLessonFlowSnapshot(
  courseId: string,
  lessonId: string,
  snapshot: Omit<LessonFlowSessionSnapshot, 'updatedAt'>,
  storage?: StorageLike,
): void {
  if (!courseId || !lessonId) return;
  const target = storage ?? resolveDefaultSessionStorage();
  if (!target) return;
  try {
    const payload: LessonFlowSessionSnapshot = {
      ...snapshot,
      updatedAt: Date.now(),
    };
    target.setItem(buildLessonFlowSessionKey(courseId, lessonId), JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota
  }
}

export function loadLessonFlowSnapshot(
  courseId: string,
  lessonId: string,
  storage?: StorageLike,
): LessonFlowSessionSnapshot | null {
  if (!courseId || !lessonId) return null;
  const target = storage ?? resolveDefaultSessionStorage();
  if (!target) return null;
  try {
    const raw = target.getItem(buildLessonFlowSessionKey(courseId, lessonId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LessonFlowSessionSnapshot>;
    const validTabs = new Set(['theory', 'lab', 'quiz', 'workshop', 'video', 'summary', 'finished']);
    if (!parsed || typeof parsed !== 'object' || !parsed.activeTab || !validTabs.has(parsed.activeTab)) {
      return null;
    }
    return {
      activeTab: parsed.activeTab,
      step1Session: parsed.step1Session ?? null,
      labCompleted: Boolean(parsed.labCompleted),
      quizPassed: Boolean(parsed.quizPassed),
      workshopCompleted: Boolean(parsed.workshopCompleted),
      workshopChecklist: Array.isArray(parsed.workshopChecklist)
        ? parsed.workshopChecklist.filter((n) => typeof n === 'number')
        : [],
      videoCompleted: Boolean(parsed.videoCompleted),
      lastScore: typeof parsed.lastScore === 'number' ? parsed.lastScore : 0,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearLessonFlowSnapshot(
  courseId: string,
  lessonId: string,
  storage?: StorageLike,
): void {
  if (!courseId || !lessonId) return;
  const target = storage ?? resolveDefaultSessionStorage();
  if (!target) return;
  try {
    target.removeItem(buildLessonFlowSessionKey(courseId, lessonId));
  } catch {
    // Ignorar
  }
}

// -----------------------------------------------------------------------------
// 4. BANCO DE PREGUNTAS EXPLÍCITAS + GENERADOR AUTOMÁTICO COHERENTE
// -----------------------------------------------------------------------------

interface ExplicitBankEntry {
  id: string;
  keywords: string[];
  titleKeywords?: string[];
  question: Omit<ConceptQuizQuestion, 'id'>;
}

const EXPLICIT_QUESTION_BANK: ExplicitBankEntry[] = [
  // --- Circuito Cerrado, Voltaje, Corriente y Ley de Ohm ---
  {
    id: 'bank-ohm-closed-circuit',
    keywords: ['circuito cerrado', 'circuito abierto', 'camino continuo', 'interruptor', 'flujo de electrones', 'bucle'],
    titleKeywords: ['circuito cerrado', 'ley de ohm'],
    question: {
      prompt: '¿Qué condición es indispensable para que exista corriente eléctrica continua en un circuito con una fuente y un LED?',
      options: [
        'Debe existir un camino conductor cerrado desde el polo positivo hasta la referencia GND.',
        'Basta con conectar únicamente el polo positivo de la fuente al ánodo del LED.',
        'El circuito debe permanecer abierto para que el voltaje se acumule sin pérdida.',
        'La fuente debe estar desconectada de GND para evitar caídas de potencial.',
      ],
      correctIndex: 0,
      hint: 'Piensa en la corriente como agua en una tubería circular: si el retorno está cortado, el flujo se detiene por completo.',
      explanation:
        'Sin un lazo cerrado de retorno hacia GND (circuito cerrado), los electrones no pueden completar el recorrido y la corriente es 0 A.',
    },
  },
  {
    id: 'bank-ohm-voltage-vs-current',
    keywords: ['voltaje', 'corriente', 'amperio', 'voltio', 'diferencia de potencial', 'presion electrica'],
    titleKeywords: ['voltaje', 'corriente', 'ley de ohm'],
    question: {
      prompt: '¿Cuál es la diferencia fundamental entre Voltaje (V) y Corriente eléctrica (I)?',
      options: [
        'El voltaje es el flujo de electrones por segundo y la corriente es la oposición del cable.',
        'El voltaje es la diferencia de potencial que impulsa la carga, mientras la corriente es la cantidad de carga que circula por segundo.',
        'Ambos miden exactamente lo mismo, pero el voltaje se usa en DC y la corriente en AC.',
        'La corriente se mide en voltios y el voltaje se mide en ohmios.',
      ],
      correctIndex: 1,
      hint: 'Relaciona el voltaje con la presión que empuja y la corriente con el caudal que realmente circula por el conductor.',
      explanation:
        'El voltaje (V) representa la diferencia de potencial eléctrico que impulsa a los portadores de carga; la corriente (I, en amperios) mide la tasa de flujo de esa carga.',
    },
  },
  {
    id: 'bank-ohm-formula-calc',
    keywords: ['ley de ohm', 'v = i', 'i = v / r', 'ohmios', 'resistencia', 'calculo'],
    titleKeywords: ['ley de ohm', 'circuito cerrado'],
    question: {
      prompt: 'Según la Ley de Ohm (V = I × R), si aplicas 5 V sobre una resistencia de 250 Ω, ¿qué corriente circula por ella?',
      options: [
        '20 mA (0.02 A)',
        '50 mA (0.05 A)',
        '2 A (2000 mA)',
        '1250 mA (1.25 A)',
      ],
      correctIndex: 0,
      hint: 'Despeja la corriente usando I = V / R y recuerda que 1 A equivale a 1000 mA.',
      explanation:
        'Aplicando I = V / R = 5 V / 250 Ω = 0.02 A, lo que equivale exactamente a 20 mA.',
    },
  },
  {
    id: 'bank-ohm-led-limiting-resistor',
    keywords: ['resistencia limitadora', 'led', 'quemar', 'proteger', 'sobrecorriente', '220', '330'],
    titleKeywords: ['ley de ohm', 'led', 'circuito cerrado'],
    question: {
      prompt: '¿Por qué es obligatorio colocar una resistencia limitadora en serie con un LED al conectarlo a una fuente de 5 V?',
      options: [
        'Para aumentar el voltaje de la fuente por encima de 5 V y encender el LED más rápido.',
        'Para invertir la polaridad del LED automáticamente si se conecta al revés.',
        'Para limitar la corriente a un rango seguro (típicamente 10–20 mA) y evitar quemar el LED por sobrecorriente.',
        'Para almacenar energía y mantener el LED encendido cuando se desconecta la batería.',
      ],
      correctIndex: 2,
      hint: 'Un LED apenas opone resistencia una vez supera su voltaje umbral (~2 V); sin un límite externo la corriente se dispara.',
      explanation:
        'La resistencia absorbe el exceso de voltaje (Vcc − Vf) y fija la corriente mediante R = (Vcc − Vf) / I, protegiendo al LED de daños térmicos.',
    },
  },
  {
    id: 'bank-ohm-resistance-inverse',
    keywords: ['aumenta la resistencia', 'disminuye la corriente', 'inversamente proporcional', 'oposicion'],
    titleKeywords: ['ley de ohm'],
    question: {
      prompt: 'En un circuito con voltaje fijo de 9 V, ¿qué ocurre con la corriente si duplicas el valor de la resistencia?',
      options: [
        'La corriente se duplica.',
        'La corriente permanece idéntica.',
        'La corriente se reduce a la mitad.',
        'El voltaje de la fuente cae a 0 V.',
      ],
      correctIndex: 2,
      hint: 'Observa I = V / R: la resistencia está en el denominador.',
      explanation:
        'A voltaje constante, la corriente es inversamente proporcional a la resistencia; al duplicar R, I se divide entre 2.',
    },
  },

  // --- Código de colores de resistencias y Ley de Joule ---
  {
    id: 'bank-resistor-color-code',
    keywords: ['codigo de colores', 'bandas', 'rojo', 'marron', 'tolerancia', 'multiplicador', 'resistencias'],
    titleKeywords: ['codigo de colores', 'resistencias', 'joule'],
    question: {
      prompt: 'En una resistencia estándar de 4 bandas con colores Rojo – Rojo – Marrón – Dorado, ¿cuál es su valor nominal?',
      options: [
        '22 Ω ±5%',
        '220 Ω ±5%',
        '2.2 kΩ ±5%',
        '10 kΩ ±5%',
      ],
      correctIndex: 1,
      hint: 'Rojo = 2, Rojo = 2, y la tercera banda Marrón multiplica por 10¹ (agrega un cero).',
      explanation:
        'Las dos primeras bandas forman el número 22 y el multiplicador Marrón (×10) da 220 Ω; la banda dorada indica ±5% de tolerancia.',
    },
  },
  {
    id: 'bank-joule-power',
    keywords: ['potencia', 'ley de joule', 'vatios', 'watts', 'calor', 'disipacion', '1/4 w'],
    titleKeywords: ['potencia', 'joule', 'resistencias'],
    question: {
      prompt: '¿Qué indica la potencia nominal (por ejemplo, 1/4 W) de una resistencia según la Ley de Joule (P = V × I)?',
      options: [
        'La cantidad máxima de calor que puede disipar de forma segura sin sobrecalentarse ni dañarse.',
        'El voltaje mínimo necesario para que la resistencia comience a conducir.',
        'La frecuencia máxima de trabajo en hercios.',
        'La cantidad de energía que la resistencia genera por sí sola.',
      ],
      correctIndex: 0,
      hint: 'Cuando pasa corriente por una resistencia, la energía eléctrica se transforma en calor (P = V × I = I² × R).',
      explanation:
        'Si la potencia disipada supera la potencia nominal de la resistencia (ej. 0.25 W), el componente se sobrecalienta y puede quemarse.',
    },
  },

  // --- LEDs y polaridad ---
  {
    id: 'bank-led-polarity',
    keywords: ['anodo', 'catodo', 'polaridad', 'diodo', 'pata larga', 'pata corta', 'led'],
    titleKeywords: ['led', 'diodo', 'polaridad'],
    question: {
      prompt: '¿Cómo se identifica correctamente la polaridad de un LED estándar para que conduzca y emita luz?',
      options: [
        'Los LEDs no tienen polaridad y funcionan igual en cualquier orientación.',
        'El Ánodo (+) suele tener la pata más larga y va hacia el potencial positivo; el Cátodo (−) es la pata corta o lado plano y va hacia GND.',
        'El Cátodo (+) siempre se conecta directo a +5 V y el Ánodo (−) a GND.',
        'Ambas patas deben conectarse a la misma fila de GND.',
      ],
      correctIndex: 1,
      hint: 'Un LED es un diodo emisor de luz: solo conduce en polarización directa (Ánodo más positivo que Cátodo).',
      explanation:
        'En un LED típico, el Ánodo (+) corresponde al terminal más largo y el Cátodo (−) al terminal más corto junto al borde plano de la cápsula.',
    },
  },

  // --- Protoboard y conexiones serie / paralelo ---
  {
    id: 'bank-protoboard-rails',
    keywords: ['protoboard', 'breadboard', 'filas', 'rieles', 'bus', 'canal central', 'alimentacion'],
    titleKeywords: ['protoboard', 'multimetro'],
    question: {
      prompt: 'En una protoboard estándar, ¿cómo están interconectados internamente los orificios de la zona central de componentes?',
      options: [
        'Todos los orificios del tablero están unidos entre sí formando un solo nodo.',
        'Cada grupo horizontal de 5 orificios a un lado del canal central está conectado entre sí, aislado del lado opuesto del canal.',
        'Solo se conectan en diagonal de esquina a esquina.',
        'Los rieles laterales rojo y azul están conectados directamente entre sí.',
      ],
      correctIndex: 1,
      hint: 'Recuerda por qué los circuitos integrados (DIP) se colocan justo montados sobre la ranura o canal central.',
      explanation:
        'El canal central separa eléctricamente la columna A–E de la F–J, evitando que los pines opuestos de un chip queden en cortocircuito.',
    },
  },
  {
    id: 'bank-series-parallel',
    keywords: ['serie', 'paralelo', 'misma corriente', 'mismo voltaje', 'ramas', 'equivalente'],
    titleKeywords: ['serie', 'paralelo', 'divisor'],
    question: {
      prompt: '¿Qué afirmación describe correctamente la diferencia entre componentes conectados en serie y en paralelo?',
      options: [
        'En serie comparten la misma corriente y el voltaje se reparte; en paralelo comparten el mismo voltaje y la corriente se divide entre ramas.',
        'En serie comparten el mismo voltaje y en paralelo comparten la misma corriente.',
        'Conectar resistencias en paralelo siempre aumenta la resistencia total por encima de la mayor.',
        'Si se abre un componente en paralelo, se apagan automáticamente todas las demás ramas.',
      ],
      correctIndex: 0,
      hint: 'En serie hay un único camino para la corriente; en paralelo todos los componentes ven los mismos dos nodos de voltaje.',
      explanation:
        'En una conexión en serie la corriente es idéntica en cada elemento, mientras que en paralelo todos los elementos reciben el mismo voltaje entre sus extremos.',
    },
  },

  // --- Divisor de voltaje ---
  {
    id: 'bank-voltage-divider',
    keywords: ['divisor de voltaje', 'vout', 'nodo intermedio', 'r1', 'r2', 'atenuar'],
    titleKeywords: ['divisor de voltaje', 'serie', 'paralelo'],
    question: {
      prompt: 'Si construyes un divisor de voltaje con dos resistencias iguales (R1 = 10 kΩ y R2 = 10 kΩ) entre 5 V y GND, ¿qué voltaje medirás en el nodo intermedio?',
      options: [
        '5.0 V',
        '0.0 V',
        '2.5 V',
        '10.0 V',
      ],
      correctIndex: 2,
      hint: 'Usa Vout = Vin × R2 / (R1 + R2). Si R1 y R2 son iguales, el voltaje se divide en dos partes iguales.',
      explanation:
        'Con R1 = R2, el factor R2 / (R1 + R2) es 0.5, por lo que Vout = 5 V × 0.5 = 2.5 V.',
    },
  },

  // --- Multímetro ---
  {
    id: 'bank-multimeter-usage',
    keywords: ['multimetro', 'tester', 'voltimetro', 'amperimetro', 'ohmetro', 'continuidad'],
    titleKeywords: ['multimetro', 'medicion'],
    question: {
      prompt: '¿Cuál es la forma segura y correcta de medir voltaje DC con un multímetro digital?',
      options: [
        'Conectando las puntas en serie rompiendo el cable del circuito.',
        'Conectando las puntas en paralelo con el componente o entre el nodo a medir y GND.',
        'Colocando el selector en modo resistencia (Ω) con la fuente encendida.',
        'Conectando la punta roja a GND y cortocircuitando la fuente.',
      ],
      correctIndex: 1,
      hint: 'El voltímetro tiene una impedancia muy alta para no alterar el circuito; se coloca tocando los dos puntos cuya diferencia de potencial deseas conocer.',
      explanation:
        'El voltaje siempre se mide en paralelo entre dos nodos (ej. nodo de prueba y GND); la corriente se mide en serie y la resistencia con el circuito desenergizado.',
    },
  },

  // --- Transistores y sensores ---
  {
    id: 'bank-transistor-switch',
    keywords: ['transistor', 'npn', 'base', 'colector', 'emisor', 'conmutacion', 'interruptor'],
    titleKeywords: ['transistor', 'sensor', 'rele'],
    question: {
      prompt: 'Al usar un transistor NPN (como un 2N2222) como interruptor controlado por un pin de microcontrolador, ¿qué función cumple la resistencia de base?',
      options: [
        'Limitar la corriente que entra por la base para proteger tanto el pin del MCU como la unión base-emisor del transistor.',
        'Aumentar el voltaje de la carga por encima de la alimentación principal.',
        'Impedir que el colector reciba corriente cuando la base está activa.',
        'Convertir una señal analógica en comunicación I2C.',
      ],
      correctIndex: 0,
      hint: 'La unión base-emisor de un transistor BJT se comporta como un diodo (~0.7 V); sin resistencia de base la corriente sería excesiva.',
      explanation:
        'Una pequeña corriente controlada en la base (mediante una resistencia típica de 1 kΩ–10 kΩ) satura el transistor para conmutar una corriente mayor entre colector y emisor.',
    },
  },
  {
    id: 'bank-sensors-adc',
    keywords: ['sensor', 'ldr', 'termistor', 'analogico', 'adc', 'potenciometro', 'lectura'],
    titleKeywords: ['sensor', 'analogico', 'iot'],
    question: {
      prompt: '¿Por qué un sensor resistivo como una fotorresistencia (LDR) suele conectarse formando un divisor de voltaje antes de entrar a un pin ADC?',
      options: [
        'Porque el pin ADC mide variaciones de voltaje, y el divisor convierte el cambio de resistencia del sensor en un voltaje legible.',
        'Porque el LDR entrega directamente datos serie por protocolo UART.',
        'Para que el microcontrolador pueda alimentarse desde el LDR sin batería.',
        'Para convertir la señal analógica en una onda cuadrada de 50 Hz.',
      ],
      correctIndex: 0,
      hint: 'Un convertidor Analógico-Digital (ADC) lee niveles de voltaje, no ohmios directamente.',
      explanation:
        'Al combinar el LDR con una resistencia fija en un divisor de voltaje, los cambios de luz varían la resistencia y producen un voltaje proporcional medible por el ADC.',
    },
  },

  // --- Pines digitales, PWM y Arduino / ESP32 ---
  {
    id: 'bank-mcu-pwm',
    keywords: ['pwm', 'ciclo de trabajo', 'duty cycle', 'brillo', 'modulacion', 'ancho de pulso', 'servo'],
    titleKeywords: ['pwm', 'arduino', 'esp32', 'mcu'],
    question: {
      prompt: '¿Cómo logra una señal PWM regular el brillo de un LED o la velocidad de un motor DC usando un pin digital?',
      options: [
        'Cambiando el valor físico de la resistencia interna del LED.',
        'Conmutando rápidamente entre HIGH y LOW y variando el porcentaje de tiempo en alto (ciclo de trabajo / duty cycle).',
        'Reduciendo la frecuencia del reloj del microcontrolador a 1 Hz.',
        'Invirtiendo la polaridad de la fuente principal cada segundo.',
      ],
      correctIndex: 1,
      hint: 'Un pin digital solo tiene dos estados (encendido/apagado), pero al alternarlos muy rápido el ojo o el motor perciben el valor promedio.',
      explanation:
        'PWM (Modulación por Ancho de Pulso) mantiene fija la amplitud digital y varía el duty cycle (0% a 100%) para controlar la potencia media entregada.',
    },
  },
  {
    id: 'bank-mcu-logic-levels',
    keywords: ['esp32', 'arduino', '3.3v', '3.3 v', 'gpio', 'nivel logico', 'digitalwrite', 'pinmode'],
    titleKeywords: ['esp32', 'arduino', 'mcu', 'digital'],
    question: {
      prompt: 'Al diseñar un circuito con un ESP32 DevKit V1, ¿qué precaución crítica debes tener con sus pines GPIO respecto a señales de 5 V?',
      options: [
        'Los GPIO del ESP32 operan con lógica de 3.3 V; aplicar 5 V directos sin divisor o conversor de nivel puede dañar el chip.',
        'Los GPIO del ESP32 aceptan hasta 24 V directos sin ningún componente adicional.',
        'Un ESP32 solo puede leer señales analógicas y carece de pines digitales.',
        'Todos los pines del ESP32 entregan 12 V para mover motores directamente.',
      ],
      correctIndex: 0,
      hint: 'Compara el voltaje lógico de un Arduino Uno (5 V) con la arquitectura moderna de 3.3 V del ESP32.',
      explanation:
        'El ESP32 trabaja a 3.3 V lógicos; conectar entradas de 5 V directamente excede su especificación absoluta y requiere adaptación de nivel.',
    },
  },
];

function extractCardTitle(blocks: string[], fallbackTitle: string, cardIndex: number): string {
  const first = (blocks[0] ?? '').replace(/\*\*/g, '').replace(/^#+\s*/, '').trim();
  if (!first) {
    return `${fallbackTitle} — Ficha ${cardIndex + 1}`;
  }

  const colonIdx = first.indexOf(':');
  if (colonIdx > 3 && colonIdx <= 64) {
    return first.slice(0, colonIdx).trim();
  }

  const dotIdx = first.indexOf('.');
  if (dotIdx > 3 && dotIdx <= 68) {
    return first.slice(0, dotIdx).trim();
  }

  if (first.length <= 68) {
    return first;
  }

  return `${first.slice(0, 65).trim()}…`;
}

function summarizeSnippet(text: string, maxLen = 110): string {
  const cleaned = text.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

function findMatchingExplicitQuestions(
  cardBlocksText: string,
  lessonTitle: string,
  needed: number,
  usedIds: Set<string>,
): ConceptQuizQuestion[] {
  const normCard = normalizeText(cardBlocksText);
  const normTitle = normalizeText(lessonTitle);

  const scored: Array<{ entry: ExplicitBankEntry; score: number }> = [];

  for (const entry of EXPLICIT_QUESTION_BANK) {
    if (usedIds.has(entry.id)) continue;

    let score = 0;
    for (const kw of entry.keywords) {
      if (normCard.includes(normalizeText(kw))) {
        score += 3;
      }
    }
    if (entry.titleKeywords) {
      for (const tkw of entry.titleKeywords) {
        if (normTitle.includes(normalizeText(tkw))) {
          score += 1;
        }
      }
    }

    if (score >= 3) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const selected: ConceptQuizQuestion[] = [];
  for (const item of scored) {
    if (selected.length >= needed) break;
    usedIds.add(item.entry.id);
    selected.push({
      id: item.entry.id,
      ...item.entry.question,
      options: [...item.entry.question.options] as [string, string, string, string],
    });
  }

  return selected;
}

function takeLessonProvidedQuestions(
  lesson: LessonInputLike,
  needed: number,
  usedPrompts: Set<string>,
  cardIndex: number,
): ConceptQuizQuestion[] {
  if (!Array.isArray(lesson.questions) || lesson.questions.length === 0) {
    return [];
  }

  const picked: ConceptQuizQuestion[] = [];
  for (let i = 0; i < lesson.questions.length; i++) {
    if (picked.length >= needed) break;
    const rawQ = lesson.questions[i];
    if (!rawQ || typeof rawQ.prompt !== 'string' || !Array.isArray(rawQ.options)) {
      continue;
    }

    const promptKey = normalizeText(rawQ.prompt);
    if (!promptKey || usedPrompts.has(promptKey)) continue;

    const cleanOptions = rawQ.options
      .map((opt) => (typeof opt === 'string' ? opt.trim() : ''))
      .filter((opt) => opt.length > 0);

    // Exigir 4 opciones distintas
    const uniqueOptions: string[] = [];
    for (const opt of cleanOptions) {
      if (!uniqueOptions.some((existing) => normalizeText(existing) === normalizeText(opt))) {
        uniqueOptions.push(opt);
      }
    }
    if (uniqueOptions.length < 4) continue;

    const correctOpt = cleanOptions[rawQ.correctIndex];
    const mappedCorrectIndex = correctOpt
      ? uniqueOptions.slice(0, 4).findIndex((o) => normalizeText(o) === normalizeText(correctOpt))
      : -1;
    const validCorrectIndex =
      mappedCorrectIndex >= 0 && mappedCorrectIndex <= 3
        ? mappedCorrectIndex
        : Math.max(0, Math.min(3, Math.trunc(rawQ.correctIndex || 0)));

    usedPrompts.add(promptKey);
    picked.push({
      id: rawQ.id || `${lesson.id}-lq-${cardIndex}-${i}`,
      prompt: rawQ.prompt.trim(),
      options: [
        uniqueOptions[0],
        uniqueOptions[1],
        uniqueOptions[2],
        uniqueOptions[3],
      ],
      correctIndex: validCorrectIndex,
      hint: 'Relee la idea central de la ficha actual y descarta las opciones que contradicen el principio físico o de diseño.',
      explanation:
        rawQ.explanation?.trim() ||
        `La respuesta correcta es "${uniqueOptions[validCorrectIndex]}", tal como se fundamenta en la lección.`,
    });
  }

  return picked;
}

function generateCoherentFallbackQuestion(
  lessonId: string,
  cardTitle: string,
  blocks: string[],
  cardIndex: number,
  qIndex: number,
  format: LessonFormat,
): ConceptQuizQuestion {
  const primaryBlock = blocks[qIndex % blocks.length] ?? blocks[0] ?? cardTitle;
  const snippet = summarizeSnippet(primaryBlock, 115);

  const distractorsPool: string[] = [
    'Ignorar la referencia GND y dejar el circuito abierto para reducir el consumo de energía.',
    'Conectar la alimentación principal en cortocircuito directo para estabilizar la señal.',
    'Omitir por completo las protecciones y especificaciones del componente durante el montaje.',
    'Sustituir el principio descrito por conexiones aleatorias sin verificar polaridad ni límites.',
    'Aplicar un voltaje arbitrario superior al nominal sin calcular la corriente resultante.',
  ];

  // Elegir 3 distractores distintos al concepto real
  const offset = (cardIndex + qIndex) % distractorsPool.length;
  const distractors: string[] = [];
  for (let i = 0; i < distractorsPool.length && distractors.length < 3; i++) {
    const candidate = distractorsPool[(offset + i) % distractorsPool.length];
    if (normalizeText(candidate) !== normalizeText(snippet)) {
      distractors.push(candidate);
    }
  }

  // Posicionar la respuesta correcta de forma determinista pero variada (0..3)
  const correctIndex = (cardIndex + qIndex * 2) % 4;
  const ordered: string[] = [];
  let dIdx = 0;
  for (let pos = 0; pos < 4; pos++) {
    if (pos === correctIndex) {
      ordered.push(snippet);
    } else {
      ordered.push(distractors[dIdx++] ?? `Alternativa incorrecta ${pos + 1}`);
    }
  }

  const promptByFormat =
    format === 'maxi'
      ? `Al analizar "${cardTitle}" y prevenir fallas de diseño, ¿qué criterio técnico es correcto?`
      : format === 'mini'
        ? `En relación con "${cardTitle}", ¿cuál afirmación aplica correctamente en la práctica?`
        : `Según lo estudiado en "${cardTitle}", ¿qué enunciado resume correctamente el concepto?`;

  return {
    id: `${lessonId}-auto-c${cardIndex}-q${qIndex}`,
    prompt: promptByFormat,
    options: [ordered[0], ordered[1], ordered[2], ordered[3]],
    correctIndex,
    hint: `Concéntrate en la idea principal de "${cardTitle}" y descarta las prácticas inseguras o contradictorias.`,
    explanation: `El criterio correcto coincide directamente con el fundamento de la ficha: "${snippet}".`,
  };
}

export function buildLabInvitationCopy(
  lessonTitle: string,
  cardBlocks: string[],
  format: LessonFormat,
): string {
  const combined = normalizeText(`${lessonTitle} ${cardBlocks.join(' ')}`);

  if (
    combined.includes('ley de ohm') ||
    combined.includes('circuito cerrado') ||
    (combined.includes('voltaje') && combined.includes('corriente'))
  ) {
    return '🔬 Compruébalo en el Laboratorio: prueba la Ley de Ohm y mide voltaje y corriente en vivo';
  }

  if (combined.includes('codigo de colores') || combined.includes('joule')) {
    return '🔬 Compruébalo en el Laboratorio: ajusta resistencias, observa sus bandas de color y mide su valor real';
  }

  if (combined.includes('divisor de voltaje') || combined.includes('serie') || combined.includes('paralelo')) {
    return '🔬 Compruébalo en el Laboratorio: arma un divisor resistivo y compara voltajes en serie y paralelo';
  }

  if (combined.includes('multimetro') || combined.includes('protoboard')) {
    return '🔬 Compruébalo en el Laboratorio: usa el multímetro digital para medir nodos y continuidad sin riesgo';
  }

  if (combined.includes('led') || combined.includes('anodo') || combined.includes('catodo')) {
    return '🔬 Compruébalo en el Laboratorio: conecta un LED con su resistencia limitadora y verifica su polaridad';
  }

  if (combined.includes('transistor') || combined.includes('sensor') || combined.includes('ldr')) {
    return '🔬 Compruébalo en el Laboratorio: activa cargas con transistores y observa la respuesta del sensor en vivo';
  }

  if (combined.includes('pwm') || combined.includes('esp32') || combined.includes('arduino') || combined.includes('gpio')) {
    return '🔬 Compruébalo en el Laboratorio: genera señales PWM y analiza la forma de onda en el osciloscopio';
  }

  if (combined.includes('pcb') || combined.includes('kicad') || combined.includes('gerber')) {
    return '🔬 Compruébalo en el Laboratorio: sincroniza tu circuito al editor PCB y valida las reglas de diseño DRC';
  }

  if (format === 'maxi') {
    return `🔬 Compruébalo en el Laboratorio: valida la arquitectura y diagnostica fallas de "${lessonTitle}" en vivo`;
  }
  if (format === 'mini') {
    return `🔬 Compruébalo en el Laboratorio: monta el caso práctico de "${lessonTitle}" y verifica las mediciones`;
  }
  return `🔬 Compruébalo en el Laboratorio: experimenta "${lessonTitle}" en el simulador interactivo`;
}

export function buildConceptLearningCards(
  lesson: LessonInputLike,
  format: LessonFormat,
): ConceptLearningCard[] {
  const meta = LESSON_FORMAT_META[format];
  const rawBlocks = Array.isArray(lesson.theoryBlocks)
    ? lesson.theoryBlocks.map((b) => (typeof b === 'string' ? b.trim() : '')).filter((b) => b.length > 0)
    : [];

  const effectiveBlocks =
    rawBlocks.length > 0
      ? rawBlocks
      : [lesson.summary?.trim() || lesson.title.trim() || 'Fundamentos de la lección'];

  const cards: ConceptLearningCard[] = [];
  const usedExplicitIds = new Set<string>();
  const usedPrompts = new Set<string>();

  for (let start = 0; start < effectiveBlocks.length; start += meta.blocksPerCard) {
    const cardIndex = cards.length;
    const slice = effectiveBlocks.slice(start, start + meta.blocksPerCard);
    const sourceBlockIndices = slice.map((_, offset) => start + offset);
    const cardTitle = extractCardTitle(slice, lesson.title, cardIndex);
    const cardText = slice.join(' ');

    // 1) Banco explícito pedagógico
    const explicitQs = findMatchingExplicitQuestions(
      cardText,
      lesson.title,
      meta.questionsPerCard,
      usedExplicitIds,
    );
    for (const q of explicitQs) {
      usedPrompts.add(normalizeText(q.prompt));
    }

    const questions: ConceptQuizQuestion[] = [...explicitQs];

    // 2) Preguntas existentes en lesson.questions (si tienen 4 opciones válidas)
    if (questions.length < meta.questionsPerCard) {
      const fromLesson = takeLessonProvidedQuestions(
        lesson,
        meta.questionsPerCard - questions.length,
        usedPrompts,
        cardIndex,
      );
      questions.push(...fromLesson);
    }

    // 3) Generador coherente basado en el contenido real del bloque
    let autoCounter = 0;
    while (questions.length < meta.questionsPerCard) {
      const generated = generateCoherentFallbackQuestion(
        lesson.id,
        cardTitle,
        slice,
        cardIndex,
        autoCounter,
        format,
      );
      questions.push(generated);
      autoCounter += 1;
    }

    cards.push({
      id: `${lesson.id}-card-${format}-${cardIndex}`,
      index: cardIndex,
      title: cardTitle,
      blocks: slice,
      sourceBlockIndices,
      questions,
      labInvitation: buildLabInvitationCopy(lesson.title, slice, format),
    });
  }

  return cards;
}

// -----------------------------------------------------------------------------
// 5. MOTOR DE SESIÓN INTERACTIVA Y CÁLCULO DE ESTADÍSTICAS
// -----------------------------------------------------------------------------

export function createStep1Session(lessonKey: string, format: LessonFormat): Step1SessionState {
  return {
    lessonKey,
    format,
    currentCardIndex: 0,
    cardStage: 'reading',
    currentQuestionIndex: 0,
    masteredCardIndices: [],
    labVerifiedByCard: {},
    attempts: {},
    currentStreak: 0,
    bestStreak: 0,
    completed: false,
  };
}

export function markCardLabVerified(
  state: Step1SessionState,
  cardIndex: number,
): Step1SessionState {
  if (!Number.isInteger(cardIndex) || cardIndex < 0) return state;
  if (state.labVerifiedByCard[cardIndex]) return state;
  return {
    ...state,
    labVerifiedByCard: {
      ...state.labVerifiedByCard,
      [cardIndex]: true,
    },
  };
}

export function canAdvanceFromCard(
  state: Step1SessionState,
  cards: ConceptLearningCard[],
  options?: { requireLabVerification?: boolean },
): { allowed: boolean; requiresLabVerification: boolean; reason?: string } {
  const card = cards[state.currentCardIndex];
  if (!card) {
    return { allowed: true, requiresLabVerification: false };
  }
  // Si aún quedan preguntas dentro de la misma ficha (mini/maxi), se puede pasar a la siguiente pregunta sin bloquear
  if (state.currentQuestionIndex + 1 < card.questions.length) {
    return { allowed: true, requiresLabVerification: false };
  }
  const allCardQuestionsSolved = card.questions.every(
    (q) => state.attempts[q.id]?.solved === true,
  );
  if (!allCardQuestionsSolved) {
    return {
      allowed: false,
      requiresLabVerification: false,
      reason: 'Responde correctamente la verificación de esta ficha para continuar.',
    };
  }
  if (options?.requireLabVerification) {
    const verified = Boolean(state.labVerifiedByCard[state.currentCardIndex]);
    if (!verified) {
      return {
        allowed: false,
        requiresLabVerification: true,
        reason: 'Comprueba este concepto en el Laboratorio para desbloquear',
      };
    }
  }
  return { allowed: true, requiresLabVerification: false };
}

export function advanceToQuestionPhase(state: Step1SessionState): Step1SessionState {
  if (state.cardStage === 'question') {
    return state;
  }
  return {
    ...state,
    cardStage: 'question',
    currentQuestionIndex: 0,
  };
}

export function submitConceptAnswer(
  state: Step1SessionState,
  cards: ConceptLearningCard[],
  optionIndex: number,
): {
  nextState: Step1SessionState;
  isCorrect: boolean;
  hint?: string;
  explanation?: string;
  cardMasteredNow: boolean;
} {
  const card = cards[state.currentCardIndex];
  const question = card?.questions[state.currentQuestionIndex];

  if (!card || !question) {
    return {
      nextState: state,
      isCorrect: false,
      cardMasteredNow: false,
    };
  }

  const prevAttempt: Step1QuestionAttempt = state.attempts[question.id] ?? {
    questionId: question.id,
    wrongIndices: [],
    wrongCount: 0,
    solved: false,
  };

  const isCorrect = optionIndex === question.correctIndex;

  // Si la pregunta ya fue resuelta (ej. en modo repaso), no alterar puntaje ni racha
  if (prevAttempt.solved) {
    return {
      nextState: state,
      isCorrect,
      hint: isCorrect ? undefined : question.hint,
      explanation: isCorrect ? question.explanation : undefined,
      cardMasteredNow: false,
    };
  }

  if (isCorrect) {
    const updatedAttempt: Step1QuestionAttempt = {
      ...prevAttempt,
      solved: true,
    };
    const nextAttempts: Record<string, Step1QuestionAttempt> = {
      ...state.attempts,
      [question.id]: updatedAttempt,
    };
    const nextStreak = state.currentStreak + 1;
    const nextBestStreak = Math.max(state.bestStreak, nextStreak);

    const allCardQuestionsSolved = card.questions.every(
      (q) => nextAttempts[q.id]?.solved === true,
    );
    const alreadyMastered = state.masteredCardIndices.includes(state.currentCardIndex);
    const cardMasteredNow = allCardQuestionsSolved && !alreadyMastered;
    const nextMasteredCardIndices = cardMasteredNow
      ? [...state.masteredCardIndices, state.currentCardIndex].sort((a, b) => a - b)
      : state.masteredCardIndices;

    return {
      nextState: {
        ...state,
        cardStage: 'question',
        attempts: nextAttempts,
        currentStreak: nextStreak,
        bestStreak: nextBestStreak,
        masteredCardIndices: nextMasteredCardIndices,
      },
      isCorrect: true,
      explanation: question.explanation,
      cardMasteredNow,
    };
  }

  // Respuesta incorrecta: acumula penalización y reinicia racha actual
  const nextWrongIndices = prevAttempt.wrongIndices.includes(optionIndex)
    ? prevAttempt.wrongIndices
    : [...prevAttempt.wrongIndices, optionIndex];

  const updatedAttempt: Step1QuestionAttempt = {
    ...prevAttempt,
    wrongIndices: nextWrongIndices,
    wrongCount: prevAttempt.wrongCount + 1,
    solved: false,
  };

  return {
    nextState: {
      ...state,
      cardStage: 'question',
      attempts: {
        ...state.attempts,
        [question.id]: updatedAttempt,
      },
      currentStreak: 0,
    },
    isCorrect: false,
    hint: question.hint,
    cardMasteredNow: false,
  };
}

export function advanceAfterCorrectAnswer(
  state: Step1SessionState,
  cards: ConceptLearningCard[],
  options?: { requireLabVerification?: boolean },
): Step1SessionState {
  if (cards.length === 0) {
    return { ...state, completed: true };
  }

  const card = cards[state.currentCardIndex];
  if (!card) {
    return { ...state, completed: true };
  }

  // Si la ficha actual (mini/maxi) tiene más preguntas, avanzar a la siguiente pregunta
  if (state.currentQuestionIndex + 1 < card.questions.length) {
    return {
      ...state,
      cardStage: 'question',
      currentQuestionIndex: state.currentQuestionIndex + 1,
    };
  }

  // Si se exige comprobación en el Laboratorio antes de pasar a la siguiente ficha
  if (options?.requireLabVerification && !state.labVerifiedByCard[state.currentCardIndex]) {
    return state;
  }

  // Pasar a la siguiente ficha en fase de lectura
  if (state.currentCardIndex + 1 < cards.length) {
    return {
      ...state,
      currentCardIndex: state.currentCardIndex + 1,
      cardStage: 'reading',
      currentQuestionIndex: 0,
    };
  }

  // Última ficha completada
  return {
    ...state,
    completed: true,
  };
}

export function selectReviewCard(
  state: Step1SessionState,
  targetIndex: number,
): Step1SessionState {
  if (!Number.isInteger(targetIndex) || targetIndex < 0) {
    return state;
  }

  const highestMastered =
    state.masteredCardIndices.length > 0 ? Math.max(...state.masteredCardIndices) : -1;
  const activeFrontierIndex = highestMastered + 1;

  const isAllowed =
    targetIndex === state.currentCardIndex ||
    state.masteredCardIndices.includes(targetIndex) ||
    targetIndex === activeFrontierIndex;

  if (!isAllowed) {
    return state;
  }

  return {
    ...state,
    currentCardIndex: targetIndex,
    cardStage: 'reading',
    currentQuestionIndex: 0,
  };
}

export function restartStep1Session(state: Step1SessionState): Step1SessionState {
  return createStep1Session(state.lessonKey, state.format);
}

export function computeQuestionEarnedPoints(
  basePoints: number,
  wrongCount: number,
  penaltyPercent: number,
): number {
  const safeBase = Number.isFinite(basePoints) ? Math.max(0, basePoints) : 0;
  const safeWrong = Number.isFinite(wrongCount) ? Math.max(0, wrongCount) : 0;
  const safePenalty = Number.isFinite(penaltyPercent)
    ? Math.min(100, Math.max(0, penaltyPercent))
    : 0;

  return Math.max(0, safeBase * (1 - safeWrong * (safePenalty / 100)));
}

export function resolveVirtualBadge(
  percentage: number,
  passingPercentage: number,
): VirtualBadge {
  const safePct = Number.isFinite(percentage) ? percentage : 0;
  const safePass = Number.isFinite(passingPercentage) ? passingPercentage : 70;

  if (safePct >= 95) {
    return {
      id: 'chispa-maestra',
      title: 'Chispa Maestra',
      emoji: '⚡',
      description: 'Dominio sobresaliente de los conceptos clave con precisión casi perfecta.',
      color: '#FACC15',
    };
  }

  if (safePct >= 80) {
    return {
      id: 'aprendiz-maker',
      title: 'Aprendiz Maker',
      emoji: '🚀',
      description: 'Excelente comprensión teórica y gran solidez para llevarlo al laboratorio.',
      color: '#00F5D4',
    };
  }

  if (safePct >= safePass) {
    return {
      id: 'circuito-activo',
      title: 'Circuito Activo',
      emoji: '💡',
      description: 'Has superado el umbral de aprobación y estás listo para practicar.',
      color: '#38BDF8',
    };
  }

  return {
    id: 'en-entrenamiento',
    title: 'En Entrenamiento',
    emoji: '🔧',
    description: 'Repasa los conceptos señalados y vuelve a intentarlo para mejorar tu puntaje.',
    color: '#F59E0B',
  };
}

export function computeStep1EvaluationSummary(
  state: Step1SessionState,
  cards: ConceptLearningCard[],
  config: AdminEvaluationConfig,
): Step1EvaluationSummary {
  const safeConfig = sanitizeAdminEvaluationConfig(config);
  const allQuestionsCount = cards.reduce((acc, c) => acc + c.questions.length, 0);

  if (allQuestionsCount === 0) {
    const badge = resolveVirtualBadge(0, safeConfig.passingPercentage);
    return {
      earnedScore: 0,
      maxScore: safeConfig.maxScore,
      percentage: 0,
      passingPercentage: safeConfig.passingPercentage,
      status: 'REPROBADO',
      passed: false,
      totalQuestions: 0,
      solvedQuestions: 0,
      totalWrongAttempts: 0,
      bestStreak: state.bestStreak,
      badge,
      conceptsToReinforce: [],
    };
  }

  const basePointsPerQuestion = safeConfig.maxScore / allQuestionsCount;
  let rawEarned = 0;
  let solvedQuestions = 0;
  let totalWrongAttempts = 0;
  const conceptsToReinforce: Array<{
    cardIndex: number;
    title: string;
    wrongAttempts: number;
  }> = [];

  for (const card of cards) {
    let cardWrongAttempts = 0;
    for (const q of card.questions) {
      const attempt = state.attempts[q.id];
      const wrongCount = attempt?.wrongCount ?? 0;
      totalWrongAttempts += wrongCount;
      cardWrongAttempts += wrongCount;

      if (attempt?.solved) {
        solvedQuestions += 1;
        rawEarned += computeQuestionEarnedPoints(
          basePointsPerQuestion,
          wrongCount,
          safeConfig.wrongAnswerPenaltyPercent,
        );
      }
    }

    if (cardWrongAttempts > 0) {
      conceptsToReinforce.push({
        cardIndex: card.index,
        title: card.title,
        wrongAttempts: cardWrongAttempts,
      });
    }
  }

  conceptsToReinforce.sort((a, b) => b.wrongAttempts - a.wrongAttempts);

  const earnedScore = Math.min(safeConfig.maxScore, Math.max(0, roundToTwo(rawEarned)));
  const percentage =
    safeConfig.maxScore > 0
      ? Math.min(100, Math.max(0, roundToTwo((earnedScore / safeConfig.maxScore) * 100)))
      : 0;
  const passed = percentage >= safeConfig.passingPercentage;
  const badge = resolveVirtualBadge(percentage, safeConfig.passingPercentage);

  return {
    earnedScore,
    maxScore: safeConfig.maxScore,
    percentage,
    passingPercentage: safeConfig.passingPercentage,
    status: passed ? 'APROBADO' : 'REPROBADO',
    passed,
    totalQuestions: allQuestionsCount,
    solvedQuestions,
    totalWrongAttempts,
    bestStreak: state.bestStreak,
    badge,
    conceptsToReinforce,
  };
}

// -----------------------------------------------------------------------------
// 6. FILTRO DE PRÁCTICA FIRMWARE IA + TALLER VIRTUAL GUIADO POR MAGO MERLÍN
// -----------------------------------------------------------------------------

const WIRELESS_MCU_REGEX = /\b(wi-?fi|bluetooth|ble|mqtt|esp-?now|control\s+m[oó]vil)\b/i;

/**
 * Determina si debe mostrarse la ficha "Práctica: Firmware con IA y Control Móvil (Bluetooth / Wi-Fi)".
 * - Oculta en nivel Principiante (salvo lecciones explícitas de conectividad Wi-Fi/Bluetooth).
 * - Visible siempre en niveles Intermedio y Avanzado.
 */
export function shouldShowAiFirmwarePracticeCard(
  courseLevel?: string,
  lessonTitle?: string,
  lessonSummary?: string,
): boolean {
  const format = resolveLessonFormat(courseLevel);
  if (format === 'mini' || format === 'maxi') {
    return true;
  }
  const combined = `${lessonTitle || ''} ${lessonSummary || ''}`;
  return WIRELESS_MCU_REGEX.test(combined);
}

/**
 * Renombra etiquetas heredadas "Editor de Esquemáticos MagIA-Control" a "Taller Virtual"
 * manteniendo intactas las rutas internas.
 */
export function formatVirtualWorkshopLabel(rawLabel?: string): string {
  const clean = (rawLabel || '').trim();
  if (!clean) return 'Abrir Taller Virtual';
  return clean.replace(/editor\s+de\s+esquem[aá]ticos(\s+magia-control)?/gi, 'Taller Virtual');
}

export interface VirtualWorkshopAccessResult {
  unlocked: boolean;
  missingRequirements: string[];
}

/**
 * Evalúa si el estudiante ha aprobado el tema para desbloquear el Proyecto Práctico en el Taller Virtual.
 */
export function canOpenVirtualWorkshop(params: {
  step1Completed: boolean;
  step1Passed: boolean;
  lessonCompleted?: boolean;
  practiceCompleted?: boolean;
  requiresPracticeCompletion?: boolean;
}): VirtualWorkshopAccessResult {
  if (params.lessonCompleted) {
    return { unlocked: true, missingRequirements: [] };
  }
  const missing: string[] = [];
  if (!params.step1Completed) {
    missing.push('Completa y comprueba en el Laboratorio todas las fichas del Paso 1.');
  } else if (!params.step1Passed) {
    missing.push('Alcanza el porcentaje mínimo aprobatorio en el Paso 1.');
  }
  if (params.requiresPracticeCompletion && !params.practiceCompleted) {
    missing.push('Completa la práctica recomendada del tema.');
  }
  return {
    unlocked: missing.length === 0,
    missingRequirements: missing,
  };
}

export interface VirtualWorkshopMerlinGuide {
  lessonKey: string;
  format: LessonFormat;
  steps: string[];
  context: {
    courseTitle: string;
    courseLevel?: string;
    lessonTitle: string;
    lessonSummary: string;
    labType: string;
    hardwareHint: string;
  };
  initialPrompt: string;
}

/**
 * Construye el contexto y la guía paso a paso de Mago Merlín para el Taller Virtual
 * adaptada estrictamente al nivel del curso (Principiante vs. Intermedio/Avanzado).
 */
export function buildVirtualWorkshopMerlinGuide(params: {
  courseId?: string;
  courseTitle: string;
  courseLevel?: string;
  lessonId?: string;
  lessonTitle: string;
  lessonSummary?: string;
}): VirtualWorkshopMerlinGuide {
  const format = resolveLessonFormat(params.courseLevel);
  const isBeginner = format === 'micro';

  const steps = isBeginner
    ? [
        '1) Simulación del proyecto e instrumentos virtuales (multímetro/osciloscopio).',
        '2) Dibujo del Esquemático del circuito.',
        '3) Montaje en Placa Perforada (2.54 mm) con vista superior/inferior en espejo.',
      ]
    : [
        '1) Simulación del proyecto e instrumentos virtuales (multímetro/osciloscopio).',
        '2) Dibujo del Esquemático completo.',
        '3) Diseño de PCB o Montaje en Placa Perforada listo para fabricación.',
      ];

  const levelLabel = params.courseLevel || (isBeginner ? 'Principiante' : 'Intermedio');
  const workflowSummary = steps.join(' ');
  const lessonKey = `workshop:${params.courseId || 'course'}:${params.lessonId || 'lesson'}`;

  return {
    lessonKey,
    format,
    steps,
    context: {
      courseTitle: `Taller Virtual · ${params.courseTitle}`,
      courseLevel: levelLabel,
      lessonTitle: `Proyecto Práctico: ${params.lessonTitle}`,
      lessonSummary: `${params.lessonSummary ? `${params.lessonSummary} ` : ''}Flujo guiado del Taller Virtual (${levelLabel}): ${workflowSummary}`,
      labType: 'simulator',
      hardwareHint: isBeginner
        ? 'Simulador + Esquemático + Placa Perforada (2.54 mm)'
        : 'Simulador + Esquemático + Diseño PCB / Placa Perforada',
    },
    initialPrompt: [
      `🧙‍♂️ ¡Hola MagIA! Acabo de aprobar el tema "${params.lessonTitle}" (Nivel ${levelLabel}) y abrí el Taller Virtual para construir mi proyecto práctico.`,
      `Guíame paso a paso siguiendo este flujo:`,
      ...steps,
      'Empieza indicándome qué componentes colocar primero en el Simulador y cómo verificarlos con los instrumentos virtuales.',
    ].join('\n'),
  };
}

// -----------------------------------------------------------------------------
// 7. BLINDAJE SECUENCIAL DE PESTAÑAS Y BOTONES DE NAVEGACIÓN (PASO 1 -> 2 -> 3)
// -----------------------------------------------------------------------------

const MICROCONTROLLER_LESSON_REGEX =
  /\b(esp32|esp8266|esp-?32|esp-?8266|arduino|stm32|pic16|pic18|microcontrolador(?:es)?|mcu|gpio|firmware|blockly|bloques\s+visuales|wi-?fi|bluetooth|ble|mqtt|uart|i2c|spi|servo)\b/i;

export interface MicrocontrollerLessonLike {
  id?: string;
  title?: string;
  summary?: string;
  labTool?: {
    blockMission?: unknown;
    url?: string;
  } | null;
}

/**
 * Determina si una lección trata explícitamente sobre microcontroladores, módulos ESP
 * o programación visual/firmware. En lecciones de electrónica básica (ej. Ley de Ohm,
 * LEDs, resistencias, divisores de voltaje) devuelve false para ocultar el botón de
 * Bloques Visuales / IDE.
 */
export function isMicrocontrollerLesson(lesson: MicrocontrollerLessonLike | null | undefined): boolean {
  if (!lesson) return false;
  if (lesson.labTool?.blockMission) return true;
  const toolUrl = (lesson.labTool?.url || '').trim();
  if (/^\/(blocks|code|hardware)\b/i.test(toolUrl)) return true;
  const haystack = `${lesson.title || ''} ${lesson.summary || ''}`;
  return MICROCONTROLLER_LESSON_REGEX.test(haystack);
}

const IDE_BUTTON_KEYWORDS_REGEX =
  /(?:^|[^a-z0-9])(microcontrolador(?:es)?|mcu|esp32|esp8266|esp-[a-z0-9]*|arduino|stm32|rp2040|micro:bit|blockly|firmware|gpio|iot|mqtt|ble|programacion|codigo)(?=$|[^a-z0-9])/i;

export interface IdeButtonLessonLike extends MicrocontrollerLessonLike {
  labType?: string | null;
  theoryBlocks?: string[];
  labTool?: {
    name?: string;
    instructions?: string;
    blockMission?: unknown;
    url?: string;
  } | null;
}

export interface IdeButtonCourseLike {
  id?: string;
  title?: string;
}

/**
 * Determina si en la pantalla de cierre ("¡Lección Aprobada!") debe mostrarse
 * el botón "Hacerlo Real en el IDE (Bloques + Código) →".
 * Devuelve true únicamente para lecciones relacionadas con microcontroladores,
 * módulos ESP, IoT o programación, y false para electrónica básica/analógica/discreta
 * (como Ley de Ohm, Código de Colores de Resistencias, Serie/Paralelo, Multímetro, Diodos/Transistores/Relés).
 */
export function shouldShowIdeButton(
  lesson: IdeButtonLessonLike | null | undefined,
  course?: IdeButtonCourseLike | null,
): boolean {
  if (!lesson) return false;
  if (lesson.id === 'eb-0') return false;
  if (lesson.labTool?.blockMission) return true;
  const toolUrl = (lesson.labTool?.url || '').trim();
  if (/^\/(blocks|code|hardware)\b/i.test(toolUrl)) return true;

  const rawText = [
    lesson.title || '',
    lesson.summary || '',
    ...(Array.isArray(lesson.theoryBlocks) ? lesson.theoryBlocks : []),
    lesson.labType || '',
    lesson.labTool?.name || '',
    lesson.labTool?.instructions || '',
    course?.title || '',
  ].join(' ');

  // Normalizar (sin tildes, minúsculas) y excluir la frase "codigo de colores"
  // para evitar falsos positivos en "Código de Colores de Resistencias".
  const normalized = normalizeText(rawText).replace(/\bcodigo\s+de\s+colores\b/g, ' ');
  return IDE_BUTTON_KEYWORDS_REGEX.test(normalized);
}

export interface LessonNavigationGates {
  currentCardQuizSolved: boolean;
  step1Approved: boolean;
  canAccessLabTab: boolean;
  canAccessStep3Tab: boolean;
  canClickBottomGoToLab: boolean;
  canClickVirtualWorkshop: boolean;
  canClickBlocksIde: boolean;
  labTabReason: string;
  step3TabReason: string;
  bottomLabReason: string;
  blocksIdeReason: string;
}

/**
 * Calcula de forma centralizada los bloqueos progresivos de las pestañas superiores
 * y botones de acción de LessonPlayerPage para impedir saltarse el flujo secuencial.
 */
export function resolveLessonNavigationGates(params: {
  session: Step1SessionState | null;
  cards: ConceptLearningCard[];
  evalConfig: AdminEvaluationConfig;
  lessonApproved?: boolean;
  hasInteractiveLab?: boolean;
  labMissionCompleted?: boolean;
  hasRequiredVideo?: boolean;
  videoCompleted?: boolean;
}): LessonNavigationGates {
  const {
    session,
    cards,
    evalConfig,
    lessonApproved = false,
    hasInteractiveLab = false,
    labMissionCompleted = false,
    hasRequiredVideo = false,
    videoCompleted = false,
  } = params;
  const summary = session ? computeStep1EvaluationSummary(session, cards, evalConfig) : null;
  const step1Approved = Boolean(lessonApproved) || Boolean(session?.completed && summary?.passed);

  let currentCardQuizSolved = step1Approved;
  if (!currentCardQuizSolved && session) {
    const activeCard = cards[session.currentCardIndex];
    if (activeCard && activeCard.questions.length > 0) {
      currentCardQuizSolved =
        session.masteredCardIndices.includes(session.currentCardIndex) ||
        activeCard.questions.every((q) => session.attempts[q.id]?.solved === true);
    }
  }

  const blockedByLab = Boolean(hasInteractiveLab && !labMissionCompleted && !lessonApproved);
  const blockedByVideo = Boolean(hasRequiredVideo && !videoCompleted && !lessonApproved);
  const canAccessStep3Tab = step1Approved && !blockedByLab && !blockedByVideo;
  const step3TabReason = !step1Approved
    ? 'Completa y aprueba todas las fichas del Paso 1 para habilitar el Laboratorio y el Reto.'
    : blockedByLab
      ? 'Supera la misión interactiva del Laboratorio para desbloquear el Paso 3 · Haciendo y Reto.'
      : blockedByVideo
        ? 'Ve al menos el 80% del video de práctica real para continuar.'
        : '';

  return {
    currentCardQuizSolved,
    step1Approved,
    canAccessLabTab: step1Approved,
    canAccessStep3Tab,
    canClickBottomGoToLab: step1Approved,
    canClickVirtualWorkshop: step1Approved,
    canClickBlocksIde: step1Approved,
    labTabReason: 'Completa y aprueba todas las fichas del Paso 1 para habilitar el Laboratorio.',
    step3TabReason:
      step3TabReason ||
      'Supera el Paso 1 y la misión interactiva del Laboratorio para habilitar el Paso 3.',
    bottomLabReason: 'Completa y aprueba todas las fichas del Paso 1 para habilitar este acceso directo.',
    blocksIdeReason: 'Aprueba primero las fichas del Paso 1 para habilitar el entorno de Bloques Visuales / IDE.',
  };
}

// -----------------------------------------------------------------------------
// 8. INDICADOR VISUAL PERMANENTE (STEPPER + GUÍA ACTIVA) Y CELEBRACIONES
// -----------------------------------------------------------------------------

export type LearningFlowStepStatus = 'completed' | 'current' | 'locked';

export interface LearningFlowMilestone {
  id: 'step1' | 'step2' | 'step3' | 'step4' | 'step5' | 'step6';
  number: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  status: LearningFlowStepStatus;
}

export interface LearningFlowGuideState {
  milestones: LearningFlowMilestone[];
  activeStepNumber: 1 | 2 | 3 | 4 | 5 | 6;
  nextActionText: string;
}

export interface SixStepFlowGates {
  canAccessStep4Workshop: boolean;
  canAccessStep5Video: boolean;
  canAccessStep6Summary: boolean;
  canCompleteLesson: boolean;
  step5Reason: string;
  step6Reason: string;
}

/**
 * Calcula los bloqueos lineales de los Pasos 4, 5 y 6:
 * - Paso 5 (Video Real) requiere completar el Proyecto del Taller Virtual (Paso 4).
 * - Paso 6 (Resumen y Logros) requiere finalizar el Video Real (si la lección tiene video obligatorio).
 */
export function resolveSixStepFlowGates(params: {
  step1Approved: boolean;
  quizPassed?: boolean;
  workshopCompleted?: boolean;
  hasRequiredVideo?: boolean;
  videoCompleted?: boolean;
  lessonApproved?: boolean;
}): SixStepFlowGates {
  const {
    step1Approved,
    quizPassed = false,
    workshopCompleted = false,
    hasRequiredVideo = false,
    videoCompleted = false,
    lessonApproved = false,
  } = params;

  const canAccessStep4Workshop = Boolean(step1Approved || quizPassed || lessonApproved);
  const canAccessStep5Video = Boolean(workshopCompleted || lessonApproved);
  const videoRequirementSatisfied = !hasRequiredVideo || videoCompleted;
  const canAccessStep6Summary = Boolean(
    (canAccessStep5Video && videoRequirementSatisfied) || lessonApproved,
  );

  return {
    canAccessStep4Workshop,
    canAccessStep5Video,
    canAccessStep6Summary,
    canCompleteLesson: canAccessStep6Summary,
    step5Reason: 'Completa primero tu proyecto en el Taller Virtual para desbloquear el Video Real.',
    step6Reason: 'Finaliza la reproducción real del video para continuar al Resumen y completar la lección.',
  };
}

export function resolveLearningFlowGuide(params: {
  activeTab: 'theory' | 'lab' | 'quiz' | 'workshop' | 'video' | 'summary' | 'finished';
  session: Step1SessionState | null;
  cards: ConceptLearningCard[];
  gates: LessonNavigationGates;
  labCompleted?: boolean;
  quizPassed?: boolean;
  workshopCompleted?: boolean;
  hasRequiredVideo?: boolean;
  videoCompleted?: boolean;
  lessonApproved?: boolean;
}): LearningFlowGuideState {
  const {
    activeTab,
    session,
    cards,
    gates,
    labCompleted = false,
    quizPassed = false,
    workshopCompleted = false,
    hasRequiredVideo = false,
    videoCompleted = false,
    lessonApproved = false,
  } = params;

  const step1Done = gates.step1Approved;
  const step2Done = Boolean(labCompleted || lessonApproved);
  const step3Done = Boolean(quizPassed || lessonApproved || activeTab === 'workshop' || activeTab === 'video' || activeTab === 'summary' || activeTab === 'finished');
  const step4Done = Boolean(workshopCompleted || lessonApproved || activeTab === 'video' || activeTab === 'summary' || activeTab === 'finished');
  const step5Done = Boolean((!hasRequiredVideo && step4Done) || videoCompleted || lessonApproved || activeTab === 'summary' || activeTab === 'finished');
  const step6Done = Boolean(lessonApproved || activeTab === 'finished');

  let activeStepNumber: 1 | 2 | 3 | 4 | 5 | 6 = 1;
  if (activeTab === 'lab') {
    activeStepNumber = 2;
  } else if (activeTab === 'quiz') {
    activeStepNumber = 3;
  } else if (activeTab === 'workshop') {
    activeStepNumber = 4;
  } else if (activeTab === 'video') {
    activeStepNumber = 5;
  } else if (activeTab === 'summary' || activeTab === 'finished') {
    activeStepNumber = 6;
  }

  const doneByStep: Record<1 | 2 | 3 | 4 | 5 | 6, boolean> = {
    1: step1Done,
    2: step2Done,
    3: step3Done,
    4: step4Done,
    5: step5Done,
    6: step6Done,
  };

  const labels: Array<{ id: LearningFlowMilestone['id']; number: 1 | 2 | 3 | 4 | 5 | 6; label: string }> = [
    { id: 'step1', number: 1, label: '1. Aprendiendo (Fichas + Quiz)' },
    { id: 'step2', number: 2, label: '2. Probando (Lab)' },
    { id: 'step3', number: 3, label: '3. Haciendo (Reto)' },
    { id: 'step4', number: 4, label: '4. Taller Virtual' },
    { id: 'step5', number: 5, label: '5. Video Real' },
    { id: 'step6', number: 6, label: '6. Resumen y Logros' },
  ];

  const milestones: LearningFlowMilestone[] = labels.map((item) => ({
    ...item,
    status:
      item.number === activeStepNumber
        ? 'current'
        : doneByStep[item.number]
          ? 'completed'
          : 'locked',
  }));

  // Mensaje dinámico de 1 línea "Siguiente acción:"
  let nextActionText = "Lee la Ficha 1 y pulsa '¡Entendido! Hacer Quiz'.";

  if (activeTab === 'lab') {
    nextActionText = step2Done
      ? "¡Misión de Laboratorio superada! Pulsa 'Continuar al Paso 3 · Haciendo y Reto →'."
      : 'Supera la misión interactiva del Laboratorio para desbloquear el Paso 3 · Haciendo y Reto.';
  } else if (activeTab === 'quiz') {
    nextActionText = "Responde el reto final y pulsa 'Finalizar Reto →' para avanzar al Taller Virtual.";
  } else if (activeTab === 'workshop') {
    nextActionText = step4Done
      ? "Proyecto del Taller Virtual verificado. Pulsa 'Continuar al Paso 5 · Video Real →'."
      : "Abre el Taller Virtual o completa el checklist del proyecto para desbloquear el Paso 5 · Video Real.";
  } else if (activeTab === 'video') {
    nextActionText =
      hasRequiredVideo && !videoCompleted
        ? 'Finaliza el video de práctica real para desbloquear el Resumen y completar la lección.'
        : "Video completado. Pulsa 'Continuar al Resumen →' para ver tus logros.";
  } else if (activeTab === 'summary') {
    nextActionText = "Revisa tu resumen del tema y pulsa 'Completar Lección ✓' para celebrar tu logro.";
  } else if (activeTab === 'finished') {
    nextActionText = '¡Lección completada! Avanza a la siguiente lección o explora el Taller Virtual.';
  } else if (step1Done) {
    nextActionText =
      "¡Paso 1 completado! Pulsa 'Avanzar al Paso 2 · Laboratorio →' para practicar en vivo.";
  } else if (session) {
    const cardNum = session.currentCardIndex + 1;
    if (session.cardStage === 'reading') {
      nextActionText = `Lee la Ficha ${cardNum} y pulsa '¡Entendido! Hacer Quiz'.`;
    } else if (!gates.currentCardQuizSolved) {
      nextActionText = 'Responde la pregunta para verificar el concepto.';
    } else if (cardNum < cards.length) {
      nextActionText = `Pulsa 'Siguiente ficha →' para continuar con la Ficha ${cardNum + 1}.`;
    } else {
      nextActionText = "Pulsa 'Ver resultados del Paso 1 →' para completar el Paso 1.";
    }
  }

  return {
    milestones,
    activeStepNumber,
    nextActionText,
  };
}

export type MagicCelebrationKind = 'quiz' | 'lab' | 'lesson';
export type MagicCelebrationTier = 'micro' | 'grand';

export interface MagicCelebrationPreset {
  kind: MagicCelebrationKind;
  tier: MagicCelebrationTier;
  title: string;
  subtitle: string;
  durationMs: number;
  accentColor: string;
}

export const MAGIC_CELEBRATION_PRESETS: Record<MagicCelebrationKind, MagicCelebrationPreset> = {
  quiz: {
    kind: 'quiz',
    tier: 'micro',
    title: '✨ ¡Chispa perfecta!',
    subtitle: 'Concepto dominado · Mago Merlín celebra tu progreso',
    durationMs: 3000,
    accentColor: '#00F5D4',
  },
  lab: {
    kind: 'lab',
    tier: 'micro',
    title: '⚡ ¡Práctica verificada!',
    subtitle: 'Comprobación completada con éxito',
    durationMs: 3000,
    accentColor: '#FACC15',
  },
  lesson: {
    kind: 'lesson',
    tier: 'grand',
    title: '🏆 ¡Lección Completada! ¡Gran Logro!',
    subtitle: 'Fuegos artificiales de Mago Merlín · Insignia desbloqueada',
    durationMs: 3500,
    accentColor: '#00FF87',
  },
};

export function buildCelebrationHeadline(
  kind: MagicCelebrationKind,
  streak?: number,
): string {
  if (kind === 'quiz' && typeof streak === 'number' && streak >= 2) {
    return `🔥 ¡Racha de ${streak} seguidas!`;
  }
  return MAGIC_CELEBRATION_PRESETS[kind].title;
}

// -----------------------------------------------------------------------------
// 9. REPRODUCTOR MULTIMEDIA DE PRÁCTICA REAL (YOUTUBE + VIDEO LOCAL MP4/WEBM)
// -----------------------------------------------------------------------------

export const DEMO_PRACTICE_VIDEO_URL = '/videos/demo-practica-10s.mp4';
export const VIDEO_COMPLETION_THRESHOLD = 0.8;

export type ParsedVideoSource =
  | { kind: 'none' }
  | { kind: 'youtube'; videoId: string; embedUrl: string }
  | { kind: 'local'; src: string };

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const LOCAL_VIDEO_EXT_REGEX = /\.(mp4|webm|ogg)(\?.*)?$/i;

/**
 * Detecta de forma segura el origen de video (ID/URL de YouTube o ruta local/directa MP4/WebM).
 * Bloquea esquemas inseguros (javascript:, data:, vbscript:).
 */
export function parseVideoSource(rawSource?: string | null): ParsedVideoSource {
  const trimmed = (rawSource || '').trim();
  if (!trimmed) return { kind: 'none' };
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return { kind: 'none' };
  }

  // 1) ID directo de YouTube (11 caracteres)
  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return {
      kind: 'youtube',
      videoId: trimmed,
      embedUrl: `https://www.youtube-nocookie.com/embed/${trimmed}?rel=0&enablejsapi=1`,
    };
  }

  // 2) URL de YouTube (watch?v=, youtu.be/, shorts/, embed/)
  if (/^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(trimmed)) {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const url = new URL(withProto);
      let videoId = '';
      if (url.hostname.includes('youtu.be')) {
        videoId = url.pathname.replace(/^\/+/, '').split('/')[0] || '';
      } else if (url.pathname.startsWith('/shorts/')) {
        videoId = url.pathname.replace('/shorts/', '').split('/')[0] || '';
      } else if (url.pathname.startsWith('/embed/')) {
        videoId = url.pathname.replace('/embed/', '').split('/')[0] || '';
      } else {
        videoId = url.searchParams.get('v') || '';
      }
      if (YOUTUBE_ID_REGEX.test(videoId)) {
        return {
          kind: 'youtube',
          videoId,
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&enablejsapi=1`,
        };
      }
    } catch {
      return { kind: 'none' };
    }
  }

  // 3) Ruta local (/videos/..., ./...) o URL HTTPS directa MP4/WebM/OGG
  if (
    trimmed.startsWith('/videos/') ||
    (trimmed.startsWith('/') && LOCAL_VIDEO_EXT_REGEX.test(trimmed)) ||
    (trimmed.startsWith('https://') && LOCAL_VIDEO_EXT_REGEX.test(trimmed))
  ) {
    return { kind: 'local', src: trimmed };
  }

  return { kind: 'none' };
}

/**
 * Resuelve la fuente de video de práctica real para una lección.
 * Fuente única de verdad: `lessonVideoUrl` en PostgreSQL (`Lesson.videoUrl`),
 * con fallback al video de prueba local `/videos/demo-practica-10s.mp4` en la primera lección.
 */
export function resolveLessonPracticeVideoSource(params: {
  lessonKey?: string;
  lessonId?: string;
  lessonIndex?: number;
  lessonVideoUrl?: string | null;
  config?: AdminEvaluationConfig;
}): string {
  const { lessonId, lessonIndex, lessonVideoUrl } = params;

  if (lessonVideoUrl && lessonVideoUrl.trim()) {
    return lessonVideoUrl.trim();
  }
  if (lessonIndex === 0 || lessonId === 'eb-1') {
    return DEMO_PRACTICE_VIDEO_URL;
  }
  return '';
}

/**
 * Acumula únicamente tiempo real reproducido hacia adelante (evitando saltos/seeking tramposos).
 */
export function accumulateWatchedVideoSeconds(params: {
  prevWatchedSec: number;
  prevTimeSec: number;
  currentTimeSec: number;
  durationSec: number;
}): { watchedSec: number; ratio: number; reachedThreshold: boolean } {
  const { prevWatchedSec, prevTimeSec, currentTimeSec, durationSec } = params;
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { watchedSec: prevWatchedSec, ratio: 0, reachedThreshold: false };
  }
  const delta = currentTimeSec - prevTimeSec;
  // Solo acumular avance natural de reproducción (entre 0 y 2.5 s por tick)
  const validDelta = delta > 0 && delta <= 2.5 ? delta : 0;
  const watchedSec = Math.min(durationSec, Math.max(0, prevWatchedSec + validDelta));
  const ratio = Math.min(1, watchedSec / durationSec);
  return {
    watchedSec,
    ratio,
    reachedThreshold: ratio >= VIDEO_COMPLETION_THRESHOLD,
  };
}
