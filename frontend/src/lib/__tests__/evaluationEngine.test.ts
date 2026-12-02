import {
  ADMIN_EVAL_CONFIG_STORAGE_KEY,
  DEFAULT_ADMIN_EVAL_CONFIG,
  DEMO_PRACTICE_VIDEO_URL,
  MAGIC_CELEBRATION_PRESETS,
  accumulateWatchedVideoSeconds,
  advanceAfterCorrectAnswer,
  advanceToQuestionPhase,
  buildCelebrationHeadline,
  buildConceptLearningCards,
  buildSystemSettingsUpdatesFromEvalConfig,
  buildVirtualWorkshopMerlinGuide,
  canAdvanceFromCard,
  canOpenVirtualWorkshop,
  clearLessonFlowSnapshot,
  computeQuestionEarnedPoints,
  computeStep1EvaluationSummary,
  createStep1Session,
  formatVirtualWorkshopLabel,
  isMicrocontrollerLesson,
  loadAdminEvaluationConfig,
  loadLessonFlowSnapshot,
  markCardLabVerified,
  parseAdminEvaluationConfigFromPublicSettings,
  parseVideoSource,
  resetAdminEvaluationConfig,
  resolveLearningFlowGuide,
  resolveLessonFormat,
  resolveLessonNavigationGates,
  resolveLessonPracticeVideoSource,
  resolveSixStepFlowGates,
  resolveVirtualBadge,
  restartStep1Session,
  saveAdminEvaluationConfig,
  saveLessonFlowSnapshot,
  selectReviewCard,
  shouldShowAiFirmwarePracticeCard,
  shouldShowIdeButton,
  submitConceptAnswer,
  validatePhaseWeights,
} from '../academy/evaluationEngine';
import {
  computeStreakPitchMultiplier,
  isMagicSoundMuted,
  playLabSuccessSound,
  playLessonApprovedSound,
  playQuizSuccessSound,
  setMagicSoundMuted,
  toggleMagicSoundMuted,
} from '../academy/magicSound';
import {
  INITIAL_MAGIA_ASSISTANT_STATE,
  magiaAssistantReducer,
  resolveEffectiveMagiaRegistration,
} from '../../contexts/magiaAssistantState';
import type {
  AdminEvaluationConfig,
  LessonInputLike,
  Step1SessionState,
  StorageLike,
} from '../academy/evaluationEngine';

declare const require: ((id: string) => unknown) | undefined;

interface NodeProcessLike {
  env?: Record<string, string | undefined>;
  cwd?: () => string;
  exitCode?: number;
}

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    throw new Error(`Assertion failed: ${msg}`);
  }
}

function assertEqual<T>(actual: T, expected: T, msg: string): void {
  if (actual !== expected) {
    throw new Error(
      `Assertion failed: ${msg} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

function assertAlmostEqual(actual: number, expected: number, eps: number, msg: string): void {
  if (Math.abs(actual - expected) > eps) {
    throw new Error(
      `Assertion failed: ${msg} — expected ~${expected} (±${eps}), got ${actual}`,
    );
  }
}

function createMockStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string): string | null {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

function buildOhmLesson(): LessonInputLike {
  return {
    id: 'lesson-ohm-1',
    title: 'Circuito Cerrado, Voltaje, Corriente y Ley de Ohm',
    summary: 'Fundamentos de circuitos eléctricos, voltaje, corriente y Ley de Ohm con LED.',
    theoryBlocks: [
      'Circuito cerrado: para que exista corriente continua desde la fuente hasta la carga, debe existir un camino continuo cerrado hasta GND.',
      'Voltaje y Corriente: el voltaje (voltio) es la diferencia de potencial que impulsa la carga, y la corriente (amperio) es el flujo de electrones.',
      'Ley de Ohm: la relación V = I × R permite calcular la corriente en amperios a partir del voltaje y la resistencia en ohmios.',
      'Resistencia limitadora para LED: siempre se coloca una resistencia de 220 Ω o 330 Ω en serie con el LED para protegerlo de sobrecorriente.',
    ],
  };
}

export function runAcademyEvaluationEngineTests(): { passed: number; total: number } {
  let passed = 0;

  // ===========================================================================
  // TEST 1: Progresión de niveles (micro/mini/maxi) y generación de fichas/preguntas
  // ===========================================================================
  {
    assertEqual(resolveLessonFormat('Principiante'), 'micro', 'Principiante -> micro');
    assertEqual(resolveLessonFormat('Nivel 1 - Básico'), 'micro', 'Nivel 1 Básico -> micro');
    assertEqual(resolveLessonFormat(undefined), 'micro', 'Nivel indefinido -> micro');
    assertEqual(resolveLessonFormat('Intermedio'), 'mini', 'Intermedio -> mini');
    assertEqual(resolveLessonFormat('Nivel 3'), 'mini', 'Nivel 3 -> mini');
    assertEqual(resolveLessonFormat('Avanzado'), 'maxi', 'Avanzado -> maxi');
    assertEqual(resolveLessonFormat('Nivel 5 - Experto'), 'maxi', 'Nivel 5 Experto -> maxi');

    // Override explícito
    assertEqual(resolveLessonFormat('Principiante', 'maxi'), 'maxi', 'Override explícito Principiante -> maxi');
    assertEqual(resolveLessonFormat('Avanzado', 'micro'), 'micro', 'Override explícito Avanzado -> micro');
    assertEqual(resolveLessonFormat('Avanzado', 'mini'), 'mini', 'Override explícito Avanzado -> mini');

    // Generación de fichas para Circuito Cerrado, Voltaje, Corriente y Ley de Ohm (micro)
    const ohmLesson = buildOhmLesson();
    const microCards = buildConceptLearningCards(ohmLesson, 'micro');
    assertEqual(microCards.length, 4, 'Formato micro genera 1 ficha por cada bloque (4 fichas)');

    for (const card of microCards) {
      assertEqual(card.blocks.length, 1, `Ficha micro ${card.index} contiene exactamente 1 bloque`);
      assertEqual(card.questions.length, 1, `Ficha micro ${card.index} contiene exactamente 1 pregunta`);
      const q = card.questions[0];
      assertEqual(q.options.length, 4, `Pregunta ${q.id} tiene 4 opciones`);
      assert(q.correctIndex >= 0 && q.correctIndex <= 3, `correctIndex válido en ${q.id}`);
      assert(q.hint.trim().length > 10, `Hint pedagógico presente en ${q.id}`);
      assert(q.explanation.trim().length > 10, `Explicación presente en ${q.id}`);
      assert(
        card.labInvitation.toLowerCase().includes('laboratorio') &&
          card.labInvitation.toLowerCase().includes('ley de ohm'),
        `labInvitation contextual de Ley de Ohm en ficha ${card.index}`,
      );
    }

    // Agrupación mini (2 bloques por ficha, 2 preguntas por ficha)
    const miniCards = buildConceptLearningCards(ohmLesson, 'mini');
    assertEqual(miniCards.length, 2, 'Formato mini agrupa 4 bloques en 2 fichas de 2 bloques');
    assertEqual(miniCards[0].blocks.length, 2, 'Ficha mini 0 tiene 2 bloques');
    assertEqual(miniCards[1].blocks.length, 2, 'Ficha mini 1 tiene 2 bloques');
    assertEqual(miniCards[0].questions.length, 2, 'Ficha mini 0 tiene 2 preguntas');
    assertEqual(miniCards[1].questions.length, 2, 'Ficha mini 1 tiene 2 preguntas');

    // Agrupación maxi (hasta 3 bloques por ficha, 2 preguntas por ficha)
    const maxiCards = buildConceptLearningCards(ohmLesson, 'maxi');
    assertEqual(maxiCards.length, 2, 'Formato maxi agrupa 4 bloques en 2 fichas (3 + 1)');
    assertEqual(maxiCards[0].blocks.length, 3, 'Ficha maxi 0 tiene 3 bloques');
    assertEqual(maxiCards[1].blocks.length, 1, 'Ficha maxi 1 tiene 1 bloque restante');
    assertEqual(maxiCards[0].questions.length, 2, 'Ficha maxi 0 tiene 2 preguntas');
    assertEqual(maxiCards[1].questions.length, 2, 'Ficha maxi 1 tiene 2 preguntas');

    // Lección genérica sin banco explícito ni questions propias -> genera preguntas coherentes de 4 opciones
    const genericLesson: LessonInputLike = {
      id: 'lesson-generic-telemetry',
      title: 'Telemetría Acústica Submarina de Largo Alcance',
      theoryBlocks: [
        'Atenuación en agua salada: las ondas acústicas de baja frecuencia sufren menor absorción en el océano profundo.',
        'Modulación BFSK submarina: alterna dos frecuencias portadoras para minimizar errores por multitrayecto.',
        'Sincronización de tramas: un preámbulo conocido permite al receptor detectar el inicio exacto del paquete.',
      ],
    };
    const genericMicroCards = buildConceptLearningCards(genericLesson, 'micro');
    assertEqual(genericMicroCards.length, 3, 'Lección genérica genera 3 fichas en formato micro');
    for (const card of genericMicroCards) {
      assertEqual(card.questions.length, 1, `Ficha genérica ${card.index} genera 1 pregunta automática`);
      const q = card.questions[0];
      assertEqual(q.options.length, 4, `Pregunta automática ${q.id} tiene 4 opciones`);
      assertEqual(new Set(q.options).size, 4, `Las 4 opciones de ${q.id} son distintas entre sí`);
      assert(q.correctIndex >= 0 && q.correctIndex <= 3, `correctIndex válido en ${q.id}`);
      assert(q.hint.trim().length > 0, `Hint generado en ${q.id}`);
      assert(card.labInvitation.includes(genericLesson.title), `labInvitation referencia la lección genérica`);
    }

    console.log('PASS: Test 1 — Progresión de niveles (micro/mini/maxi) y generación de fichas/preguntas');
    passed++;
  }

  // ===========================================================================
  // TEST 2: Cálculo de puntaje sin errores y con múltiples errores (piso 0)
  // ===========================================================================
  {
    assertAlmostEqual(computeQuestionEarnedPoints(25, 0, 25), 25, 1e-6, '0 errores -> 25 pts');
    assertAlmostEqual(computeQuestionEarnedPoints(25, 1, 25), 18.75, 1e-6, '1 error -> 18.75 pts');
    assertAlmostEqual(computeQuestionEarnedPoints(25, 2, 25), 12.5, 1e-6, '2 errores -> 12.5 pts');
    assertAlmostEqual(computeQuestionEarnedPoints(25, 4, 25), 0, 1e-6, '4 errores -> 0 pts');
    assertAlmostEqual(computeQuestionEarnedPoints(25, 7, 25), 0, 1e-6, '7 errores -> piso estricto 0 pts (nunca negativo)');

    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');

    // 2a) Sesión completa perfecta (100%)
    let perfectSession = createStep1Session('course-1::lesson-ohm-1', 'micro');
    for (let i = 0; i < cards.length; i++) {
      perfectSession = advanceToQuestionPhase(perfectSession);
      const q = cards[i].questions[0];
      const res = submitConceptAnswer(perfectSession, cards, q.correctIndex);
      assertEqual(res.isCorrect, true, `Respuesta correcta en ficha ${i}`);
      assertEqual(res.cardMasteredNow, true, `Ficha ${i} dominada`);
      perfectSession = advanceAfterCorrectAnswer(res.nextState, cards);
    }
    assertEqual(perfectSession.completed, true, 'Sesión perfecta marcada como completada');

    const perfectSummary = computeStep1EvaluationSummary(
      perfectSession,
      cards,
      DEFAULT_ADMIN_EVAL_CONFIG,
    );
    assertEqual(perfectSummary.earnedScore, 100, 'Sesión perfecta obtiene 100/100');
    assertEqual(perfectSummary.percentage, 100, 'Sesión perfecta obtiene 100%');
    assertEqual(perfectSummary.status, 'APROBADO', 'Sesión perfecta está APROBADO');
    assertEqual(perfectSummary.passed, true, 'Sesión perfecta passed === true');
    assertEqual(perfectSummary.totalWrongAttempts, 0, 'Sesión perfecta tiene 0 errores');
    assertEqual(perfectSummary.bestStreak, 4, 'Sesión perfecta tiene bestStreak === 4');
    assertEqual(perfectSummary.conceptsToReinforce.length, 0, 'Sesión perfecta no requiere refuerzo');

    // 2b) Sesión con >= 5 errores en la misma pregunta (piso 0) y resto perfecto
    let multiErrSession = createStep1Session('course-1::lesson-ohm-1', 'micro');
    for (let i = 0; i < cards.length; i++) {
      multiErrSession = advanceToQuestionPhase(multiErrSession);
      const q = cards[i].questions[0];
      if (i === 0) {
        const wrongIdx = (q.correctIndex + 1) % 4;
        for (let err = 0; err < 6; err++) {
          const wrongRes = submitConceptAnswer(multiErrSession, cards, wrongIdx);
          assertEqual(wrongRes.isCorrect, false, `Intento fallido ${err + 1} en ficha 0`);
          assert(typeof wrongRes.hint === 'string' && wrongRes.hint.length > 0, 'Pista devuelta tras error');
          multiErrSession = wrongRes.nextState;
        }
      }
      const okRes = submitConceptAnswer(multiErrSession, cards, q.correctIndex);
      assertEqual(okRes.isCorrect, true, `Acierto final en ficha ${i}`);
      multiErrSession = advanceAfterCorrectAnswer(okRes.nextState, cards);
    }

    const multiErrSummary = computeStep1EvaluationSummary(
      multiErrSession,
      cards,
      DEFAULT_ADMIN_EVAL_CONFIG,
    );
    assertEqual(multiErrSummary.earnedScore, 75, 'Pregunta con 6 errores aporta 0 (no negativo); 3 restantes suman 75');
    assertEqual(multiErrSummary.percentage, 75, 'Porcentaje resultante es 75%');
    assertEqual(multiErrSummary.totalWrongAttempts, 6, 'Se contabilizan exactamente 6 intentos fallidos');
    assertEqual(multiErrSummary.conceptsToReinforce.length, 1, '1 concepto marcado para reforzar');
    assertEqual(multiErrSummary.conceptsToReinforce[0].cardIndex, 0, 'Concepto a reforzar es Ficha 0');
    assertEqual(multiErrSummary.conceptsToReinforce[0].wrongAttempts, 6, 'Ficha 0 reporta 6 errores');

    console.log('PASS: Test 2 — Cálculo de puntaje sin errores y con múltiples errores (piso estricto 0)');
    passed++;
  }

  // ===========================================================================
  // TEST 3: Evaluación APROBADO vs REPROBADO y configuración de Administrador
  // ===========================================================================
  {
    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');

    // Construir sesión con exactamente 75% de rendimiento (Ficha 1 con 4 errores -> 0 pts; otras 3 perfectas)
    let session75 = createStep1Session('course-1::lesson-ohm-1', 'micro');
    for (let i = 0; i < cards.length; i++) {
      session75 = advanceToQuestionPhase(session75);
      const q = cards[i].questions[0];
      if (i === 1) {
        const wrongIdx = (q.correctIndex + 1) % 4;
        for (let e = 0; e < 4; e++) {
          session75 = submitConceptAnswer(session75, cards, wrongIdx).nextState;
        }
      }
      const res = submitConceptAnswer(session75, cards, q.correctIndex);
      session75 = advanceAfterCorrectAnswer(res.nextState, cards);
    }

    const configPass70: AdminEvaluationConfig = {
      maxScore: 20,
      passingPercentage: 70,
      wrongAnswerPenaltyPercent: 25,
      phaseWeights: { concepts: 40, lab: 30, challengeIde: 30 },
    };
    const summaryPass = computeStep1EvaluationSummary(session75, cards, configPass70);
    assertEqual(summaryPass.earnedScore, 15, 'Con maxScore=20 y 75%, earnedScore === 15');
    assertEqual(summaryPass.maxScore, 20, 'maxScore === 20');
    assertEqual(summaryPass.percentage, 75, 'percentage === 75%');
    assertEqual(summaryPass.status, 'APROBADO', '75% con umbral 70% -> APROBADO');
    assertEqual(summaryPass.passed, true, 'passed === true');

    const configPass85: AdminEvaluationConfig = {
      ...configPass70,
      passingPercentage: 85,
    };
    const summaryFail = computeStep1EvaluationSummary(session75, cards, configPass85);
    assertEqual(summaryFail.earnedScore, 15, 'Con maxScore=20 y 75%, earnedScore sigue siendo 15');
    assertEqual(summaryFail.percentage, 75, 'percentage sigue siendo 75%');
    assertEqual(summaryFail.status, 'REPROBADO', '75% con umbral 85% -> REPROBADO');
    assertEqual(summaryFail.passed, false, 'passed === false');
    assertEqual(summaryFail.conceptsToReinforce.length, 1, 'Lista conceptsToReinforce tiene 1 ficha');
    assertEqual(summaryFail.conceptsToReinforce[0].cardIndex, 1, 'Ficha 1 listada en conceptsToReinforce');
    assertEqual(summaryFail.conceptsToReinforce[0].title, cards[1].title, 'Título de ficha en conceptsToReinforce coincide');

    // Persistencia con StorageLike mockeado
    const mockStorage = createMockStorage();
    const initialLoaded = loadAdminEvaluationConfig(mockStorage);
    assertEqual(initialLoaded.maxScore, DEFAULT_ADMIN_EVAL_CONFIG.maxScore, 'Storage vacío devuelve maxScore por defecto');
    assertEqual(
      initialLoaded.passingPercentage,
      DEFAULT_ADMIN_EVAL_CONFIG.passingPercentage,
      'Storage vacío devuelve passingPercentage por defecto',
    );

    const customConfig: AdminEvaluationConfig = {
      maxScore: 20,
      passingPercentage: 85,
      wrongAnswerPenaltyPercent: 20,
      phaseWeights: { concepts: 50, lab: 25, challengeIde: 25 },
    };
    const saved = saveAdminEvaluationConfig(customConfig, mockStorage);
    assert(mockStorage.store.has(ADMIN_EVAL_CONFIG_STORAGE_KEY), 'saveAdminEvaluationConfig escribe en la clave esperada');
    assertEqual(saved.maxScore, 20, 'saveAdminEvaluationConfig devuelve maxScore=20');

    const reloaded = loadAdminEvaluationConfig(mockStorage);
    assertEqual(reloaded.maxScore, 20, 'loadAdminEvaluationConfig recupera maxScore=20');
    assertEqual(reloaded.passingPercentage, 85, 'loadAdminEvaluationConfig recupera passingPercentage=85');
    assertEqual(reloaded.wrongAnswerPenaltyPercent, 20, 'loadAdminEvaluationConfig recupera penalización=20');
    assertEqual(reloaded.phaseWeights.concepts, 50, 'loadAdminEvaluationConfig recupera phaseWeights.concepts=50');
    assertEqual(reloaded.phaseWeights.lab, 25, 'loadAdminEvaluationConfig recupera phaseWeights.lab=25');
    assertEqual(reloaded.phaseWeights.challengeIde, 25, 'loadAdminEvaluationConfig recupera phaseWeights.challengeIde=25');

    const reset = resetAdminEvaluationConfig(mockStorage);
    assertEqual(mockStorage.store.has(ADMIN_EVAL_CONFIG_STORAGE_KEY), false, 'resetAdminEvaluationConfig limpia el storage');
    assertEqual(reset.maxScore, DEFAULT_ADMIN_EVAL_CONFIG.maxScore, 'reset restaura maxScore por defecto');
    assertEqual(
      loadAdminEvaluationConfig(mockStorage).passingPercentage,
      DEFAULT_ADMIN_EVAL_CONFIG.passingPercentage,
      'Tras reset, load devuelve passingPercentage por defecto',
    );

    console.log('PASS: Test 3 — Evaluación APROBADO vs REPROBADO y configuración de Administrador');
    passed++;
  }

  // ===========================================================================
  // TEST 4: Validación de phaseWeights (= 100%) e insignias virtuales
  // ===========================================================================
  {
    const validWeights = validatePhaseWeights({ concepts: 40, lab: 30, challengeIde: 30 });
    assertEqual(validWeights.valid, true, '40+30+30 -> valid: true');
    assertEqual(validWeights.total, 100, '40+30+30 -> total: 100');

    const overWeights = validatePhaseWeights({ concepts: 50, lab: 30, challengeIde: 30 });
    assertEqual(overWeights.valid, false, '50+30+30 -> valid: false');
    assertEqual(overWeights.total, 110, '50+30+30 -> total: 110');
    assert(typeof overWeights.error === 'string' && overWeights.error.length > 0, 'Error descriptivo para suma 110');

    const negativeWeights = validatePhaseWeights({ concepts: -10, lab: 60, challengeIde: 50 });
    assertEqual(negativeWeights.valid, false, 'Peso negativo -> valid: false');
    assert(typeof negativeWeights.error === 'string' && negativeWeights.error.length > 0, 'Error descriptivo para peso negativo');

    // Insignias virtuales
    assertEqual(resolveVirtualBadge(100, 70).title, 'Chispa Maestra', '100% -> Chispa Maestra');
    assertEqual(resolveVirtualBadge(95, 70).title, 'Chispa Maestra', '95% -> Chispa Maestra');
    assertEqual(resolveVirtualBadge(94.9, 70).title, 'Aprendiz Maker', '94.9% -> Aprendiz Maker');
    assertEqual(resolveVirtualBadge(80, 70).title, 'Aprendiz Maker', '80% -> Aprendiz Maker');
    assertEqual(resolveVirtualBadge(79.9, 70).title, 'Circuito Activo', '79.9% (>=70%) -> Circuito Activo');
    assertEqual(resolveVirtualBadge(70, 70).title, 'Circuito Activo', '70% (>=70%) -> Circuito Activo');
    assertEqual(resolveVirtualBadge(69.9, 70).title, 'En Entrenamiento', '69.9% (<70%) -> En Entrenamiento');
    assertEqual(resolveVirtualBadge(75, 80).title, 'En Entrenamiento', '75% (<80% passing) -> En Entrenamiento');

    console.log('PASS: Test 4 — Validación de phaseWeights (= 100%) e insignias virtuales');
    passed++;
  }

  // ===========================================================================
  // TEST 5: Preservación de estado al navegar al Laboratorio y control de revisión
  // ===========================================================================
  {
    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');
    const lessonKey = 'course-electronica-1::lesson-ohm-1';

    let session = createStep1Session(lessonKey, 'micro');

    // Dominar Ficha 0
    session = advanceToQuestionPhase(session);
    session = advanceAfterCorrectAnswer(
      submitConceptAnswer(session, cards, cards[0].questions[0].correctIndex).nextState,
      cards,
    );

    // Dominar Ficha 1
    session = advanceToQuestionPhase(session);
    session = advanceAfterCorrectAnswer(
      submitConceptAnswer(session, cards, cards[1].questions[0].correctIndex).nextState,
      cards,
    );

    // En Ficha 2: pasar a fase 'question' y registrar 1 intento fallido
    assertEqual(session.currentCardIndex, 2, 'Sesión avanzó a Ficha 2');
    session = advanceToQuestionPhase(session);
    assertEqual(session.cardStage, 'question', 'Ficha 2 en fase question');

    const q2 = cards[2].questions[0];
    const wrongIdxQ2 = (q2.correctIndex + 1) % 4;
    const wrongRes = submitConceptAnswer(session, cards, wrongIdxQ2);
    assertEqual(wrongRes.isCorrect, false, 'Intento fallido registrado en Ficha 2');
    session = wrongRes.nextState;

    const scoreBeforeLab = computeStep1EvaluationSummary(session, cards, DEFAULT_ADMIN_EVAL_CONFIG);

    // Simular guardado en step1SessionsByKey al navegar de 'theory' -> 'lab' y regresar a 'theory'
    const step1SessionsByKey: Record<string, Step1SessionState> = {};
    let activeStep: 'theory' | 'lab' | 'challenge' = 'theory';
    step1SessionsByKey[lessonKey] = JSON.parse(JSON.stringify(session)) as Step1SessionState;

    // Ir al Laboratorio Virtual
    activeStep = 'lab';
    assertEqual(activeStep, 'lab', 'Navegación al Laboratorio Virtual');

    // Regresar a Paso 1 ('theory') y restaurar sesión
    activeStep = 'theory';
    const restoredSession = step1SessionsByKey[lessonKey];
    assert(restoredSession !== undefined, 'Sesión preservada en step1SessionsByKey');
    assertEqual(restoredSession.currentCardIndex, 2, 'currentCardIndex preservado en Ficha 2');
    assertEqual(restoredSession.cardStage, 'question', 'cardStage preservado en question');
    assertEqual(restoredSession.attempts[q2.id]?.wrongCount, 1, 'Intento fallido en Ficha 2 preservado');
    assertEqual(restoredSession.masteredCardIndices.length, 2, 'Fichas dominadas [0, 1] preservadas');

    const scoreAfterLab = computeStep1EvaluationSummary(
      restoredSession,
      cards,
      DEFAULT_ADMIN_EVAL_CONFIG,
    );
    assertEqual(scoreAfterLab.earnedScore, scoreBeforeLab.earnedScore, 'Puntaje parcial preservado 100% intacto');
    assertEqual(scoreAfterLab.totalWrongAttempts, scoreBeforeLab.totalWrongAttempts, 'Conteo de errores preservado');

    // Control de revisión sin saltar fichas
    const reviewedCard0 = selectReviewCard(restoredSession, 0);
    assertEqual(reviewedCard0.currentCardIndex, 0, 'selectReviewCard permite volver a Ficha 0 ya dominada');
    assertEqual(reviewedCard0.cardStage, 'reading', 'Al revisar Ficha 0 entra en fase reading');

    const blockedFutureJump = selectReviewCard(reviewedCard0, 3);
    assertEqual(
      blockedFutureJump.currentCardIndex,
      0,
      'selectReviewCard bloquea saltar a Ficha 3 futura pendiente',
    );

    const backToFrontier = selectReviewCard(reviewedCard0, 2);
    assertEqual(
      backToFrontier.currentCardIndex,
      2,
      'selectReviewCard permite regresar a la ficha frontera activa (Ficha 2)',
    );

    // Reinicio limpio con restartStep1Session
    const restarted = restartStep1Session(restoredSession);
    assertEqual(restarted.lessonKey, lessonKey, 'restartStep1Session conserva lessonKey');
    assertEqual(restarted.format, 'micro', 'restartStep1Session conserva format');
    assertEqual(restarted.currentCardIndex, 0, 'restartStep1Session reinicia a Ficha 0');
    assertEqual(restarted.cardStage, 'reading', 'restartStep1Session reinicia a fase reading');
    assertEqual(restarted.masteredCardIndices.length, 0, 'restartStep1Session limpia fichas dominadas');
    assertEqual(Object.keys(restarted.attempts).length, 0, 'restartStep1Session limpia intentos');
    assertEqual(restarted.completed, false, 'restartStep1Session limpia completed');

    const restartedSummary = computeStep1EvaluationSummary(
      restarted,
      cards,
      DEFAULT_ADMIN_EVAL_CONFIG,
    );
    assertEqual(restartedSummary.earnedScore, 0, 'Puntaje tras reiniciar es 0');
    assertEqual(restartedSummary.totalWrongAttempts, 0, 'Errores tras reiniciar es 0');

    console.log('PASS: Test 5 — Preservación de estado hacia/desde Laboratorio, control de revisión y reinicio');
    passed++;
  }

  // ===========================================================================
  // TEST 6: Avance lineal directo entre fichas del Paso 1 (y modo estricto opcional)
  // ===========================================================================
  {
    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');
    let session = createStep1Session('c1:l1', 'micro');

    // Responder correctamente Ficha 0 sin haber ido al Laboratorio
    session = advanceToQuestionPhase(session);
    session = submitConceptAnswer(session, cards, cards[0].questions[0].correctIndex).nextState;

    // Por defecto (flujo 100% lineal): habilita Siguiente ficha directamente sin exigir Lab
    const directAdvance = canAdvanceFromCard(session, cards);
    assertEqual(directAdvance.allowed, true, 'Siguiente Ficha habilitada directamente al acertar Ficha 0');
    assertEqual(directAdvance.requiresLabVerification, false, 'No exige visitar Laboratorio entre fichas');

    // Con opción explícita requireLabVerification=true sigue bloqueando si se pide
    const strictBeforeLab = canAdvanceFromCard(session, cards, { requireLabVerification: true });
    assertEqual(strictBeforeLab.allowed, false, 'Modo estricto opcional bloquea antes de Lab');
    const blockedNext = advanceAfterCorrectAnswer(session, cards, { requireLabVerification: true });
    assertEqual(blockedNext.currentCardIndex, 0, 'Modo estricto opcional no avanza sin Lab');

    // Avance lineal directo a Ficha 1
    session = advanceAfterCorrectAnswer(session, cards);
    assertEqual(session.currentCardIndex, 1, 'Avanza directamente a Ficha 1 tras acertar Ficha 0');
    assertEqual(session.cardStage, 'reading', 'Ficha 1 inicia en fase lectura');

    console.log('PASS: Test 6 — Avance lineal directo entre fichas del Paso 1 sin bucle al Laboratorio');
    passed++;
  }

  // ===========================================================================
  // TEST 7: Ocultamiento de "Firmware con IA y Control Móvil" en nivel Principiante
  // ===========================================================================
  {
    assertEqual(
      shouldShowAiFirmwarePracticeCard(
        'Principiante',
        'Circuito Cerrado, Voltaje, Corriente y Ley de Ohm',
        'Aprende cómo fluye la corriente en un circuito básico.',
      ),
      false,
      'Oculta en nivel Principiante (Ley de Ohm)',
    );
    assertEqual(
      shouldShowAiFirmwarePracticeCard('Principiante', 'LEDs y Resistencias', 'Polaridad ánodo y cátodo.'),
      false,
      'Oculta en nivel Principiante (LEDs)',
    );
    assertEqual(
      shouldShowAiFirmwarePracticeCard('Intermedio', 'Control de Motores PWM', 'Uso de puente H con ESP32.'),
      true,
      'Visible en nivel Intermedio',
    );
    assertEqual(
      shouldShowAiFirmwarePracticeCard('Avanzado', 'Control PID Industrial', 'Lazo cerrado y telemetría.'),
      true,
      'Visible en nivel Avanzado',
    );
    assertEqual(
      shouldShowAiFirmwarePracticeCard(
        'Principiante',
        'Proyecto ESP32 con Bluetooth',
        'Control móvil por BLE.',
      ),
      true,
      'Visible si la lección trata explícitamente de Bluetooth/Wi-Fi',
    );

    console.log('PASS: Test 7 — Filtro de Práctica Firmware con IA y Control Móvil por nivel (oculta en Principiante)');
    passed++;
  }

  // ===========================================================================
  // TEST 8: Renombrado a "Taller Virtual", desbloqueo y guía Mago Merlín por nivel
  // ===========================================================================
  {
    // 1) Renombrado consistente
    assertEqual(
      formatVirtualWorkshopLabel('Abrir Editor de Esquemáticos MagIA-Control'),
      'Abrir Taller Virtual',
      'Renombra Abrir Editor de Esquemáticos MagIA-Control -> Abrir Taller Virtual',
    );
    assertEqual(
      formatVirtualWorkshopLabel('Practicar en Editor de Esquemáticos'),
      'Practicar en Taller Virtual',
      'Renombra Practicar en Editor de Esquemáticos -> Practicar en Taller Virtual',
    );

    // 2) Desbloqueo solo al aprobar el tema
    const lockedIncomplete = canOpenVirtualWorkshop({
      step1Completed: false,
      step1Passed: false,
    });
    assertEqual(lockedIncomplete.unlocked, false, 'Taller Virtual bloqueado si Paso 1 no está completado');
    assert(lockedIncomplete.missingRequirements.length > 0, 'Reporta requisitos pendientes');

    const lockedFailed = canOpenVirtualWorkshop({
      step1Completed: true,
      step1Passed: false,
    });
    assertEqual(lockedFailed.unlocked, false, 'Taller Virtual bloqueado si reprobó Paso 1');

    const unlockedApproved = canOpenVirtualWorkshop({
      step1Completed: true,
      step1Passed: true,
    });
    assertEqual(unlockedApproved.unlocked, true, 'Taller Virtual desbloqueado al aprobar el tema');
    assertEqual(unlockedApproved.missingRequirements.length, 0, 'Sin requisitos pendientes al aprobar');

    // 3) Flujo guiado de Mago Merlín según nivel
    const guideBeginner = buildVirtualWorkshopMerlinGuide({
      courseId: 'electronica-basica',
      courseTitle: 'Electrónica Básica',
      courseLevel: 'Principiante',
      lessonId: 'eb-1',
      lessonTitle: 'Circuito Cerrado y Ley de Ohm',
    });
    assertEqual(guideBeginner.steps.length, 3, 'Guía Principiante tiene 3 pasos');
    assert(guideBeginner.steps[0].includes('Simulación'), 'Paso 1 Principiante: Simulación e instrumentos');
    assert(guideBeginner.steps[1].includes('Esquemático'), 'Paso 2 Principiante: Dibujo del Esquemático');
    assert(
      guideBeginner.steps[2].includes('Placa Perforada') && !guideBeginner.steps[2].includes('Diseño de PCB'),
      'Paso 3 Principiante: Montaje en Placa Perforada (sin exigir PCB)',
    );

    const guideIntermediate = buildVirtualWorkshopMerlinGuide({
      courseId: 'esp32-iot',
      courseTitle: 'ESP32 e IoT',
      courseLevel: 'Intermedio',
      lessonId: 'iot-1',
      lessonTitle: 'Control PWM de Motor',
    });
    assertEqual(guideIntermediate.steps.length, 3, 'Guía Intermedio tiene 3 pasos');
    assert(
      guideIntermediate.steps[2].includes('Diseño de PCB') && guideIntermediate.steps[2].includes('Placa Perforada'),
      'Paso 3 Intermedio/Avanzado: Diseño de PCB o Montaje en Placa Perforada',
    );

    // 4) Inyección del modo guiado en MagiaAssistantContext al entrar al Taller Virtual (/simulator)
    const workshopState = magiaAssistantReducer(INITIAL_MAGIA_ASSISTANT_STATE, {
      type: 'START_WORKSHOP_GUIDE',
      registration: { lessonKey: guideBeginner.lessonKey, context: guideBeginner.context },
      initialPrompt: guideBeginner.initialPrompt,
      id: 999,
    });
    assertEqual(workshopState.isOpen, true, 'START_WORKSHOP_GUIDE abre automáticamente a Mago Merlín');
    assertEqual(
      workshopState.externalPrompt?.prompt,
      guideBeginner.initialPrompt,
      'Envía prompt inicial paso a paso de Mago Merlín',
    );
    const activeInWorkshop = resolveEffectiveMagiaRegistration(
      null,
      '/simulator',
      workshopState.workshopGuide,
    );
    assertEqual(
      activeInWorkshop.lessonKey,
      guideBeginner.lessonKey,
      'Contexto guiado del Taller Virtual se mantiene activo al navegar a /simulator',
    );

    console.log('PASS: Test 8 — Taller Virtual: renombrado, desbloqueo por aprobación y guía Mago Merlín por nivel');
    passed++;
  }

  // ===========================================================================
  // TEST 9: Botón "¡Entendido! Hacer Quiz", bloqueo unificado Taller Virtual y tema rojo claro disabled
  // ===========================================================================
  {
    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };

      const runnerSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/components/academy/Step1ConceptRunner.tsx'),
        'utf8',
      );
      assert(
        runnerSrc.includes('¡Entendido! Hacer Quiz'),
        'Step1ConceptRunner usa el texto "¡Entendido! Hacer Quiz"',
      );
      assert(
        !runnerSrc.includes('¡Entendido! Ir a la pregunta'),
        'Step1ConceptRunner ya no contiene el texto antiguo "¡Entendido! Ir a la pregunta"',
      );
      assert(
        runnerSrc.includes("background: '#bbf7d0'") &&
          runnerSrc.includes("color: '#14532d'") &&
          runnerSrc.includes("border: '1px solid #4ade80'"),
        'Opción correcta del Quiz sobrescribe &.Mui-disabled en verde claro de alto contraste',
      );
      assert(
        runnerSrc.includes("rgba(255,255,255,0.04)") &&
          runnerSrc.includes("rgba(255,255,255,0.45)"),
        'Opciones no seleccionadas tras acertar usan tono neutro sutil en lugar de rojo claro',
      );
      assert(
        !runnerSrc.includes('Probar en el Laboratorio'),
        'No existe botón antiguo "Probar en el Laboratorio" en Step1ConceptRunner',
      );
      const verifiedIdx = runnerSrc.indexOf('¡Correcto! Concepto verificado');
      const nextBtnIdx = runnerSrc.indexOf('getNextButtonLabel()', verifiedIdx);
      assert(
        verifiedIdx > 0 && nextBtnIdx > verifiedIdx,
        'Tras "¡Correcto! Concepto verificado" aparece directamente el botón de siguiente ficha sin botón de Laboratorio intermedio',
      );
      assert(
        !runnerSrc.slice(verifiedIdx, nextBtnIdx).includes('onGoToLab'),
        'La verificación de ficha intermedia ya no contiene botón de Laboratorio',
      );
      assert(
        runnerSrc.includes('Avanzar al Paso 2 · Laboratorio'),
        'Resultados aprobados del Paso 1 muestran el único botón principal "Avanzar al Paso 2 · Laboratorio"',
      );

      const lessonSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/pages/LessonPlayerPage.tsx'),
        'utf8',
      );
      assert(
        !lessonSrc.includes('Proyecto Práctico del Tema · Taller Virtual'),
        'Tarjeta residual de Taller Virtual eliminada del Paso 1 (theory)',
      );

      const themeSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/theme/theme.ts'),
        'utf8',
      );
      assert(
        themeSrc.includes("'&.MuiButton-root.Mui-disabled'") &&
          themeSrc.includes("background: '#fecaca'") &&
          themeSrc.includes("color: '#7f1d1d'") &&
          themeSrc.includes("border: '1px solid #f87171'") &&
          themeSrc.includes("cursor: 'not-allowed'"),
        'Tema global MUI define estilo rojo claro de alto contraste para todos los botones bloqueados',
      );
    }

    console.log('PASS: Test 9 — Botón "¡Entendido! Hacer Quiz", bloqueo unificado Taller Virtual y tema rojo claro global');
    passed++;
  }

  // ===========================================================================
  // TEST 10: Blindaje secuencial de pestañas (Paso 2/3), Ir al Paso 2 y Bloques Visuales
  // ===========================================================================
  {
    const ohmLesson = buildOhmLesson();
    for (const fmt of ['micro', 'mini', 'maxi'] as const) {
      const cards = buildConceptLearningCards(ohmLesson, fmt);
      let session = createStep1Session(`c1:l1:${fmt}`, fmt);

      // Al iniciar: Paso 2, Paso 3, botón inferior Ir al Paso 2, Taller Virtual y Bloques están bloqueados
      const initialGates = resolveLessonNavigationGates({
        session,
        cards,
        evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      });
      assertEqual(initialGates.canAccessLabTab, false, `[${fmt}] Pestaña 2. Probando bloqueada al iniciar`);
      assertEqual(initialGates.canAccessStep3Tab, false, `[${fmt}] Pestaña 3. Haciendo bloqueada al iniciar`);
      assertEqual(initialGates.canClickBottomGoToLab, false, `[${fmt}] Botón Ir al Paso 2 bloqueado al iniciar`);
      assertEqual(initialGates.canClickVirtualWorkshop, false, `[${fmt}] Abrir Taller Virtual bloqueado al iniciar`);
      assertEqual(initialGates.canClickBlocksIde, false, `[${fmt}] Bloques Visuales bloqueado al iniciar`);

      // Aprobar todas las preguntas de la Ficha 0
      session = advanceToQuestionPhase(session);
      for (let qIdx = 0; qIdx < cards[0].questions.length; qIdx++) {
        const q = cards[0].questions[qIdx];
        session = submitConceptAnswer(session, cards, q.correctIndex).nextState;
        if (qIdx + 1 < cards[0].questions.length) {
          session = advanceAfterCorrectAnswer(session, cards, { requireLabVerification: true });
        }
      }

      // Al aprobar solo Ficha 0: Paso 2 y Paso 3 siguen bloqueados hasta completar todo el Paso 1
      const afterCard0Quiz = resolveLessonNavigationGates({
        session,
        cards,
        evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      });
      assertEqual(afterCard0Quiz.canAccessLabTab, false, `[${fmt}] Paso 2 sigue bloqueado hasta completar todo el Paso 1`);
      assertEqual(afterCard0Quiz.canAccessStep3Tab, false, `[${fmt}] Paso 3 sigue bloqueado hasta completar todo el Paso 1`);
      assertEqual(afterCard0Quiz.canClickBottomGoToLab, false, `[${fmt}] Botón inferior Ir al Paso 2 sigue bloqueado hasta aprobar Paso 1`);

      // Completar el resto de fichas de corrido (sin Lab intermedio) hasta aprobar todo el Paso 1
      session = advanceAfterCorrectAnswer(session, cards);
      while (!session.completed) {
        const card = cards[session.currentCardIndex];
        session = advanceToQuestionPhase(session);
        for (let qIdx = 0; qIdx < card.questions.length; qIdx++) {
          session = submitConceptAnswer(session, cards, card.questions[qIdx].correctIndex).nextState;
          if (qIdx + 1 < card.questions.length) {
            session = advanceAfterCorrectAnswer(session, cards);
          }
        }
        session = advanceAfterCorrectAnswer(session, cards);
      }

      const finalGates = resolveLessonNavigationGates({
        session,
        cards,
        evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      });
      assertEqual(finalGates.step1Approved, true, `[${fmt}] Paso 1 aprobado`);
      assertEqual(finalGates.canAccessLabTab, true, `[${fmt}] Pestaña 2. Probando habilitada al aprobar`);
      assertEqual(finalGates.canAccessStep3Tab, true, `[${fmt}] Pestaña 3. Haciendo habilitada al aprobar Paso 1`);
      assertEqual(finalGates.canClickBottomGoToLab, true, `[${fmt}] Ir al Paso 2 habilitado al aprobar Paso 1`);
      assertEqual(finalGates.canClickVirtualWorkshop, true, `[${fmt}] Abrir Taller Virtual habilitado al aprobar Paso 1`);
      assertEqual(finalGates.canClickBlocksIde, true, `[${fmt}] Bloques Visuales habilitado al aprobar Paso 1`);
    }

    // Visibilidad de "Hacerlo Real en Bloques Visuales" por tema (isMicrocontrollerLesson)
    assertEqual(
      isMicrocontrollerLesson({
        id: 'eb-1',
        title: 'Circuito Cerrado, Voltaje, Corriente y Ley de Ohm',
        summary: 'Aprende cómo fluye la corriente en un circuito básico con resistencia y LED.',
      }),
      false,
      'Lección básica de Ley de Ohm NO es de microcontroladores (oculta Bloques Visuales)',
    );
    assertEqual(
      isMicrocontrollerLesson({
        id: 'esp-1',
        title: 'Primer proyecto con ESP32 y GPIO',
        summary: 'Controla salidas digitales y PWM en ESP32 DevKit V1.',
      }),
      true,
      'Lección de ESP32 SÍ es de microcontroladores (muestra Bloques Visuales bloqueado hasta aprobar)',
    );
    assertEqual(
      isMicrocontrollerLesson({
        id: 'blk-1',
        title: 'Semáforo Automático',
        summary: 'Lógica secuencial.',
        labTool: { blockMission: { title: 'Misión Bloques' }, url: '/blocks' },
      }),
      true,
      'Lección con blockMission/url=/blocks SÍ habilita sección de Bloques Visuales',
    );

    console.log('PASS: Test 10 — Blindaje secuencial de pestañas (Paso 2/3), Ir al Paso 2 y visibilidad/bloqueo de Bloques Visuales');
    passed++;
  }

  // ===========================================================================
  // TEST 11: Stepper + guía dinámica, botón único Paso 2, magicSound y Celebraciones
  // ===========================================================================
  {
    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');
    let session = createStep1Session('c1:l1:flow', 'micro');

    // 1) Stepper en Lectura de Ficha 1 (6 hitos lineales)
    let gates = resolveLessonNavigationGates({ session, cards, evalConfig: DEFAULT_ADMIN_EVAL_CONFIG });
    let guide = resolveLearningFlowGuide({ activeTab: 'theory', session, cards, gates });
    assertEqual(guide.activeStepNumber, 1, 'Paso activo es 1 en Lectura');
    assertEqual(guide.milestones.length, 6, 'Stepper lineal tiene 6 hitos claros');
    assert(
      guide.nextActionText.includes("Lee la Ficha 1 y pulsa '¡Entendido! Hacer Quiz'"),
      'Siguiente acción correcta en Lectura de Ficha 1',
    );

    // 2) Stepper en Quiz sin responder
    session = advanceToQuestionPhase(session);
    gates = resolveLessonNavigationGates({ session, cards, evalConfig: DEFAULT_ADMIN_EVAL_CONFIG });
    guide = resolveLearningFlowGuide({ activeTab: 'theory', session, cards, gates });
    assert(
      guide.nextActionText.includes('Responde la pregunta para verificar el concepto'),
      'Siguiente acción correcta en Quiz sin responder',
    );

    // 3) Stepper en Quiz acertado -> guía directo a Siguiente ficha (sin pasar por Lab)
    session = submitConceptAnswer(session, cards, cards[0].questions[0].correctIndex).nextState;
    gates = resolveLessonNavigationGates({ session, cards, evalConfig: DEFAULT_ADMIN_EVAL_CONFIG });
    guide = resolveLearningFlowGuide({ activeTab: 'theory', session, cards, gates });
    assert(
      guide.nextActionText.includes("Pulsa 'Siguiente ficha →' para continuar con la Ficha 2"),
      'Siguiente acción correcta tras acertar Ficha 1 (directo a Ficha 2)',
    );

    // 4) Completar todo el Paso 1 de corrido -> mensaje de Paso 1 completado y en Lab exige misión interactiva
    for (let i = 0; i < cards.length; i++) {
      if (i > 0) {
        session = advanceToQuestionPhase(session);
        session = submitConceptAnswer(session, cards, cards[i].questions[0].correctIndex).nextState;
      }
      session = advanceAfterCorrectAnswer(session, cards);
    }
    gates = resolveLessonNavigationGates({
      session,
      cards,
      evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      hasInteractiveLab: true,
      labMissionCompleted: false,
    });
    const guideStep1Done = resolveLearningFlowGuide({ activeTab: 'theory', session, cards, gates });
    assert(
      guideStep1Done.nextActionText.includes("Avanzar al Paso 2 · Laboratorio →"),
      'Siguiente acción correcta al aprobar todo el Paso 1',
    );
    const guideLabBeforeMission = resolveLearningFlowGuide({
      activeTab: 'lab',
      session,
      cards,
      gates,
      labCompleted: false,
    });
    assert(
      guideLabBeforeMission.nextActionText.includes('Supera la misión interactiva del Laboratorio'),
      'Siguiente acción en Laboratorio indica superar la misión para desbloquear el Paso 3',
    );
    const guideLabAfterMission = resolveLearningFlowGuide({
      activeTab: 'lab',
      session,
      cards,
      gates,
      labCompleted: true,
    });
    assert(
      guideLabAfterMission.nextActionText.includes('Continuar al Paso 3 · Haciendo y Reto →'),
      'Siguiente acción en Laboratorio tras superar misión invita al Paso 3',
    );

    // 6) magicSound.ts: mute en localStorage y seguro sin AudioContext en Node
    const mem = new Map<string, string>();
    const soundStore = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    assertEqual(isMagicSoundMuted(soundStore), false, 'Sonido mágico activado por defecto');
    assertEqual(toggleMagicSoundMuted(soundStore), true, 'toggleMagicSoundMuted silencia y persiste');
    assertEqual(isMagicSoundMuted(soundStore), true, 'Estado silenciado leído desde storage');
    assertEqual(playQuizSuccessSound(soundStore), false, 'No reproduce sonido cuando está silenciado');
    setMagicSoundMuted(false, soundStore);
    // En Node sin window.AudioContext no debe lanzar error
    assertEqual(playQuizSuccessSound(soundStore), false, 'playQuizSuccessSound seguro sin AudioContext');
    assertEqual(playLabSuccessSound(soundStore), false, 'playLabSuccessSound seguro sin AudioContext');
    assertEqual(playLessonApprovedSound(soundStore), false, 'playLessonApprovedSound seguro sin AudioContext');

    // 7) Presets de celebraciones mágicas (>= 3000 ms) y verificación estructural en LessonPlayerPage / Overlay
    assert(MAGIC_CELEBRATION_PRESETS.quiz.durationMs >= 3000, 'Duración quiz >= 3000 ms');
    assert(MAGIC_CELEBRATION_PRESETS.lab.durationMs >= 3000, 'Duración lab >= 3000 ms');
    assert(MAGIC_CELEBRATION_PRESETS.lesson.durationMs >= 3000, 'Duración lesson >= 3000 ms');

    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };

      const lessonSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/pages/LessonPlayerPage.tsx'),
        'utf8',
      );
      assert(lessonSrc.includes('<LearningFlowStepper'), 'LessonPlayerPage monta LearningFlowStepper');
      assert(lessonSrc.includes('<MagicCelebrationOverlay'), 'LessonPlayerPage monta MagicCelebrationOverlay');
      assert(
        !lessonSrc.includes('Ir al Paso 2 · Probando en el Lab'),
        'Botón inferior redundante de Paso 2 eliminado (Paso 1 aprobado tiene un único botón principal)',
      );

      const overlaySrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/components/academy/MagicCelebrationOverlay.tsx'),
        'utf8',
      );
      assert(overlaySrc.includes("pointerEvents: 'none'"), 'Overlay mágico no bloquea interacción del usuario');
      assert(overlaySrc.includes('window.setTimeout') && overlaySrc.includes('window.clearTimeout'), 'Overlay mágico se limpia automáticamente por temporizador');
    }

    console.log('PASS: Test 11 — Stepper + guía dinámica, botón único Paso 2, magicSound y Celebraciones Mágicas (~3s)');
    passed++;
  }

  // ===========================================================================
  // TEST 12: Reproductor multimedia (YouTube + local MP4/WebM), umbral 80% y bloqueo Paso 3
  // ===========================================================================
  {
    // 1) Detección de orígenes de video (YouTube vs local vs bloqueados)
    const ytId = parseVideoSource('dQw4w9WgXcQ');
    assertEqual(ytId.kind, 'youtube', 'Detecta ID directo de YouTube');
    if (ytId.kind === 'youtube') {
      assertEqual(ytId.videoId, 'dQw4w9WgXcQ', 'Extrae videoId exacto');
      assert(ytId.embedUrl.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ'), 'Usa embed nocookie con enablejsapi');
    }

    const ytWatch = parseVideoSource('https://www.youtube.com/watch?v=abcDEF12345&t=12s');
    assertEqual(ytWatch.kind, 'youtube', 'Detecta youtube.com/watch?v=...');
    const ytShort = parseVideoSource('https://youtu.be/xyz98765432');
    assertEqual(ytShort.kind, 'youtube', 'Detecta youtu.be/...');
    const ytShorts = parseVideoSource('https://www.youtube.com/shorts/AbCdEfGhIjK');
    assertEqual(ytShorts.kind, 'youtube', 'Detecta youtube.com/shorts/...');

    const localDemo = parseVideoSource(DEMO_PRACTICE_VIDEO_URL);
    assertEqual(localDemo.kind, 'local', 'Detecta video local /videos/demo-practica-10s.mp4');
    const webmUrl = parseVideoSource('https://cdn.example.com/demo.webm');
    assertEqual(webmUrl.kind, 'local', 'Detecta video directo .webm HTTPS');
    assertEqual(parseVideoSource('javascript:alert(1)').kind, 'none', 'Bloquea esquema javascript:');
    assertEqual(parseVideoSource('').kind, 'none', 'Cadena vacía devuelve kind=none');

    // 2) Resolución de video por defecto en primera lección y override Admin
    const defaultFirstLessonVideo = resolveLessonPracticeVideoSource({
      lessonKey: 'c1:eb-1',
      lessonId: 'eb-1',
      lessonIndex: 0,
      config: DEFAULT_ADMIN_EVAL_CONFIG,
    });
    assertEqual(defaultFirstLessonVideo, DEMO_PRACTICE_VIDEO_URL, 'Primera lección usa /videos/demo-practica-10s.mp4 por defecto');

    const secondLessonNoVideo = resolveLessonPracticeVideoSource({
      lessonKey: 'c1:eb-2',
      lessonId: 'eb-2',
      lessonIndex: 1,
      config: DEFAULT_ADMIN_EVAL_CONFIG,
    });
    assertEqual(secondLessonNoVideo, '', 'Lección sin video devuelve cadena vacía');

    // 3) Seguimiento anti-salto (80% real)
    const jumpCheat = accumulateWatchedVideoSeconds({
      prevWatchedSec: 0,
      prevTimeSec: 0,
      currentTimeSec: 9.5,
      durationSec: 10,
    });
    assertEqual(jumpCheat.watchedSec, 0, 'Salto directo al final (9.5s) NO suma tiempo visto');
    assertEqual(jumpCheat.reachedThreshold, false, 'Salto tramposo no completa el 80%');

    let watched = 0;
    let prevT = 0;
    for (let t = 1; t <= 8; t++) {
      const r = accumulateWatchedVideoSeconds({
        prevWatchedSec: watched,
        prevTimeSec: prevT,
        currentTimeSec: t,
        durationSec: 10,
      });
      watched = r.watchedSec;
      prevT = t;
      if (t < 8) {
        assertEqual(r.reachedThreshold, false, `A los ${t}s (< 80%) aún no completa`);
      } else {
        assertEqual(r.reachedThreshold, true, 'A los 8s (>= 80%) completa el video');
      }
    }

    // 4) Bloqueo del Paso 3 cuando hay video obligatorio pendiente vs sin video
    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');
    let session = createStep1Session('c1:eb-1', 'micro');
    for (let i = 0; i < cards.length; i++) {
      session = advanceToQuestionPhase(session);
      session = submitConceptAnswer(session, cards, cards[i].questions[0].correctIndex).nextState;
      session = markCardLabVerified(session, i);
      session = advanceAfterCorrectAnswer(session, cards, { requireLabVerification: true });
    }

    const blockedByVideo = resolveLessonNavigationGates({
      session,
      cards,
      evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      hasRequiredVideo: true,
      videoCompleted: false,
    });
    assertEqual(blockedByVideo.canAccessStep3Tab, false, 'Paso 3 bloqueado mientras el video obligatorio esté < 80%');
    assert(
      blockedByVideo.step3TabReason.includes('80%'),
      'Mensaje de bloqueo indica ver al menos el 80% del video',
    );

    const unlockedAfterVideo = resolveLessonNavigationGates({
      session,
      cards,
      evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      hasRequiredVideo: true,
      videoCompleted: true,
    });
    assertEqual(unlockedAfterVideo.canAccessStep3Tab, true, 'Paso 3 desbloqueado al completar el video (>= 80%)');

    const unlockedNoVideo = resolveLessonNavigationGates({
      session,
      cards,
      evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      hasRequiredVideo: false,
      videoCompleted: false,
    });
    assertEqual(unlockedNoVideo.canAccessStep3Tab, true, 'Paso 3 NO se bloquea cuando la lección no tiene video asignado');

    // 5) Confirmar existencia física del video de prueba de 10s
    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { existsSync: (p: string) => boolean; statSync: (p: string) => { size: number } };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };
      const demoPath = pathMod.resolve(nodeProc.cwd(), 'public/videos/demo-practica-10s.mp4');
      assert(fsMod.existsSync(demoPath), 'Existe frontend/public/videos/demo-practica-10s.mp4');
      assert(fsMod.statSync(demoPath).size > 10000, 'El archivo demo-practica-10s.mp4 tiene tamaño válido (> 10 KB)');
    }

    console.log('PASS: Test 12 — Reproductor multimedia (YouTube/MP4), umbral 80% anti-salto, bloqueo Paso 3 y video demo 10s');
    passed++;
  }

  // ===========================================================================
  // TEST 13: Flujo lineal de 6 pasos, Paso 2 sin video ni retroceso, streak audio y Canvas Grand
  // ===========================================================================
  {
    // 1) Bloqueos lineales Paso 4 -> Paso 5 (Video Real) -> Paso 6 (Resumen y Logros)
    const beforeWorkshop = resolveSixStepFlowGates({
      step1Approved: true,
      quizPassed: true,
      workshopCompleted: false,
      hasRequiredVideo: true,
      videoCompleted: false,
    });
    assertEqual(beforeWorkshop.canAccessStep4Workshop, true, 'Paso 4 habilitado tras aprobar Paso 1 / Reto');
    assertEqual(beforeWorkshop.canAccessStep5Video, false, 'Paso 5 (Video Real) bloqueado hasta completar el proyecto del Taller Virtual');
    assertEqual(beforeWorkshop.canAccessStep6Summary, false, 'Paso 6 (Resumen) bloqueado mientras falta Taller y Video');

    const afterWorkshopBeforeVideo = resolveSixStepFlowGates({
      step1Approved: true,
      quizPassed: true,
      workshopCompleted: true,
      hasRequiredVideo: true,
      videoCompleted: false,
    });
    assertEqual(afterWorkshopBeforeVideo.canAccessStep5Video, true, 'Paso 5 desbloqueado tras completar el proyecto');
    assertEqual(afterWorkshopBeforeVideo.canAccessStep6Summary, false, 'Paso 6 bloqueado hasta finalizar el video obligatorio');

    const afterVideoCompleted = resolveSixStepFlowGates({
      step1Approved: true,
      quizPassed: true,
      workshopCompleted: true,
      hasRequiredVideo: true,
      videoCompleted: true,
    });
    assertEqual(afterVideoCompleted.canAccessStep6Summary, true, 'Paso 6 desbloqueado al finalizar el video');
    assertEqual(afterVideoCompleted.canCompleteLesson, true, 'Botón Completar Lección ✓ habilitado en Paso 6');

    const noVideoAssigned = resolveSixStepFlowGates({
      step1Approved: true,
      quizPassed: true,
      workshopCompleted: true,
      hasRequiredVideo: false,
      videoCompleted: false,
    });
    assertEqual(noVideoAssigned.canAccessStep6Summary, true, 'Sin video asignado, Paso 6 no se bloquea');

    // 2) Escalado de tono por racha en magicSound.ts y titular dinámico
    assertEqual(computeStreakPitchMultiplier(1), 1, 'Racha 1 mantiene tono base');
    assert(computeStreakPitchMultiplier(3) > computeStreakPitchMultiplier(1), 'Racha 3 sube el tono respecto a racha 1');
    assertEqual(playQuizSuccessSound(undefined, 3), false, 'playQuizSuccessSound(streak=3) seguro sin AudioContext');
    assert(buildCelebrationHeadline('quiz', 3).includes('Racha de 3'), 'Titular dinámico celebra racha de 3 seguidas');
    assertEqual(MAGIC_CELEBRATION_PRESETS.quiz.tier, 'micro', 'Quiz usa modo micro (~3000 ms)');
    assertEqual(MAGIC_CELEBRATION_PRESETS.lesson.tier, 'grand', 'Completar lección usa modo grand (~3500 ms)');
    assert(MAGIC_CELEBRATION_PRESETS.lesson.durationMs >= 3500, 'Gran Premiación dura >= 3500 ms');

    // 3) Verificación estructural: Paso 2 sin LessonVideoPlayer ni flecha de retroceso, sin <Tabs> duplicados, y canvas limpio
    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };

      const lessonSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/pages/LessonPlayerPage.tsx'),
        'utf8',
      );
      assert(!lessonSrc.includes('<Tabs'), 'Barra duplicada <Tabs> eliminada durante el recorrido activo');
      assert(!lessonSrc.includes('← Paso 1 · Aprendiendo'), 'Eliminado botón de retroceso ← Paso 1 · Aprendiendo');

      const labSectionStart = lessonSrc.indexOf("activeTab === 'lab'");
      const workshopSectionStart = lessonSrc.indexOf("activeTab === 'workshop'");
      const labSection = lessonSrc.slice(labSectionStart, workshopSectionStart);
      assert(!labSection.includes('<LessonVideoPlayer'), 'Paso 2 (Laboratorio) ya NO renderiza LessonVideoPlayer');
      assert(!labSection.includes('Continuar a la Ficha'), 'Paso 2 ya NO contiene botón de retorno a fichas del Paso 1');
      assert(labSection.includes('Continuar al Paso 3 · Haciendo y Reto'), 'Paso 2 avanza linealmente al Paso 3');

      const videoSectionStart = lessonSrc.indexOf("activeTab === 'video'");
      const summarySectionStart = lessonSrc.indexOf("activeTab === 'summary'");
      const videoSection = lessonSrc.slice(videoSectionStart, summarySectionStart);
      assert(videoSection.includes('<LessonVideoPlayer'), 'Paso 5 (Video Real) renderiza el único LessonVideoPlayer del tema');
      assert(videoSection.includes('Continuar al Resumen'), 'Paso 5 tiene botón Continuar al Resumen');

      const summarySrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/components/academy/LessonSummaryClosureCard.tsx'),
        'utf8',
      );
      assert(summarySrc.includes('Completar Lección ✓'), 'Paso 6 tiene el botón único final Completar Lección ✓');

      const overlaySrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/components/academy/MagicCelebrationOverlay.tsx'),
        'utf8',
      );
      assert(overlaySrc.includes('<canvas') && overlaySrc.includes('cancelAnimationFrame'), 'MagicCelebrationOverlay renderiza canvas de partículas con cleanup');
    }

    console.log('PASS: Test 13 — Flujo lineal de 6 pasos, Paso 2 limpio hacia adelante, audio con racha y Gran Premiación canvas');
    passed++;
  }

  // ===========================================================================
  // TEST 14: Cero bucles Paso 1<->2, compuerta Lab en Paso 2, cierre diferido Paso 3->6 y candado Paso 4
  // ===========================================================================
  {
    const ohmLesson = buildOhmLesson();
    const cards = buildConceptLearningCards(ohmLesson, 'micro');
    let session = createStep1Session('c1:l1:linear', 'micro');

    // 1) En Paso 1, acertar Ficha 0 habilita directamente Ficha 1 sin requerir ir al Laboratorio
    session = advanceToQuestionPhase(session);
    session = submitConceptAnswer(session, cards, cards[0].questions[0].correctIndex).nextState;
    assertEqual(canAdvanceFromCard(session, cards).allowed, true, 'Paso 1: Ficha 0 habilita Ficha 1 sin ir al Lab');
    session = advanceAfterCorrectAnswer(session, cards);
    assertEqual(session.currentCardIndex, 1, 'Paso 1: avanza directamente a Ficha 1');

    // Completar el resto del Paso 1 de corrido
    while (!session.completed) {
      session = advanceToQuestionPhase(session);
      session = submitConceptAnswer(session, cards, cards[session.currentCardIndex].questions[0].correctIndex).nextState;
      session = advanceAfterCorrectAnswer(session, cards);
    }

    // 2) En Paso 2, avanzar al Paso 3 exige superar la misión interactiva del Laboratorio
    const gatesLabPending = resolveLessonNavigationGates({
      session,
      cards,
      evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      hasInteractiveLab: true,
      labMissionCompleted: false,
    });
    assertEqual(gatesLabPending.step1Approved, true, 'Paso 1 aprobado');
    assertEqual(gatesLabPending.canAccessLabTab, true, 'Paso 2 habilitado al aprobar Paso 1');
    assertEqual(gatesLabPending.canAccessStep3Tab, false, 'Paso 3 BLOQUEADO hasta superar misión interactiva del Laboratorio');

    const gatesLabDone = resolveLessonNavigationGates({
      session,
      cards,
      evalConfig: DEFAULT_ADMIN_EVAL_CONFIG,
      hasInteractiveLab: true,
      labMissionCompleted: true,
    });
    assertEqual(gatesLabDone.canAccessStep3Tab, true, 'Paso 3 DESBLOQUEADO tras superar misión interactiva del Laboratorio');

    // 3) Verificación estructural: Paso 3 NO guarda en backend (solo Paso 6), Paso 1 sin Taller Virtual, Paso 4 bloqueado hasta abrir/checklist
    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };

      const lessonSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/pages/LessonPlayerPage.tsx'),
        'utf8',
      );

      const handleNextStart = lessonSrc.indexOf('const handleNextQuestion =');
      const handleOfficialStart = lessonSrc.indexOf('const handleOfficialCompleteLesson =');
      const handleNextBody = lessonSrc.slice(handleNextStart, handleOfficialStart);
      assert(
        !handleNextBody.includes('academyApi.completeLesson'),
        'Paso 3 (handleNextQuestion) NO dispara academyApi.completeLesson en backend',
      );
      assert(
        handleNextBody.includes("setActiveTab('workshop')"),
        'Paso 3 aprobado avanza al Paso 4 (workshop)',
      );

      const handleOfficialEnd = lessonSrc.indexOf('const handleRetryQuiz =', handleOfficialStart);
      const handleOfficialBody = lessonSrc.slice(handleOfficialStart, handleOfficialEnd);
      assert(
        handleOfficialBody.includes('academyApi.completeLesson'),
        'El guardado oficial academyApi.completeLesson ocurre exclusivamente en Paso 6 (handleOfficialCompleteLesson)',
      );
      assert(
        lessonSrc.includes("'Finalizar Reto'"),
        'Última pregunta del Paso 3 muestra botón "Finalizar Reto"',
      );

      const workshopSectionStart = lessonSrc.indexOf("activeTab === 'workshop'");
      const videoSectionStart = lessonSrc.indexOf("activeTab === 'video'");
      const workshopSection = lessonSrc.slice(workshopSectionStart, videoSectionStart);
      assert(
        workshopSection.includes('disabled={!sixStepGates.canAccessStep5Video}'),
        'Paso 4 bloquea "Continuar al Paso 5 · Video Real" hasta abrir Taller Virtual o completar checklist',
      );
      assert(
        workshopSection.includes('<Checkbox'),
        'Paso 4 incluye checklist interactivo de pasos del reto práctico',
      );
    }

    console.log('PASS: Test 14 — Flujo 100% lineal: cero bucles Paso 1<->2, compuerta Lab, cierre diferido Paso 3->6 y candado Paso 4');
    passed++;
  }

  // ===========================================================================
  // TEST 15: Reglas de evaluación en PostgreSQL (SystemSetting), video único BD, CMS Cursos y sessionStorage Paso 4
  // ===========================================================================
  {
    // 1) Hidratación desde GET /admin/settings/public y serialización a PATCH /admin/settings
    const hydrated = parseAdminEvaluationConfigFromPublicSettings({
      'academy.maxScore': 20,
      'academy.defaultPassingPercent': 75,
      'academy.wrongAnswerPenaltyPercent': 15,
      'academy.phaseWeights': { concepts: 50, lab: 25, challengeIde: 25 },
      'academy.requireVideoCompletion': false,
    });
    assertEqual(hydrated.maxScore, 20, 'Hidrata academy.maxScore = 20 desde PostgreSQL');
    assertEqual(hydrated.passingPercentage, 75, 'Hidrata academy.defaultPassingPercent = 75');
    assertEqual(hydrated.wrongAnswerPenaltyPercent, 15, 'Hidrata academy.wrongAnswerPenaltyPercent = 15');
    assertEqual(hydrated.phaseWeights.concepts, 50, 'Hidrata phaseWeights.concepts = 50');
    assertEqual(hydrated.requireVideoWatch, false, 'Hidrata academy.requireVideoCompletion = false');

    // Si los pesos del servidor no suman 100%, mantiene fallback seguro que sí suma 100%
    const badWeights = parseAdminEvaluationConfigFromPublicSettings({
      'academy.phaseWeights': { concepts: 50, lab: 50, challengeIde: 50 },
    });
    assertEqual(
      validatePhaseWeights(badWeights.phaseWeights).valid,
      true,
      'Rechaza pesos inválidos (!= 100%) y conserva suma exacta 100%',
    );

    const patchUpdates = buildSystemSettingsUpdatesFromEvalConfig(hydrated);
    assertEqual(patchUpdates.length, 5, 'Serializa exactamente las 5 claves globales de SystemSetting');
    assert(
      patchUpdates.some((u) => u.key === 'academy.requireVideoCompletion' && u.value === false),
      'Incluye academy.requireVideoCompletion en el payload de PATCH /admin/settings',
    );

    // 2) Fuente única de video en PostgreSQL (Lesson.videoUrl) + demo local 10s en primera lección
    const dbVideo = resolveLessonPracticeVideoSource({
      lessonId: 'eb-3',
      lessonIndex: 2,
      lessonVideoUrl: 'https://youtu.be/dQw4w9WgXcQ',
      config: hydrated,
    });
    assertEqual(dbVideo, 'https://youtu.be/dQw4w9WgXcQ', 'Lee la URL de video directamente desde Lesson.videoUrl de BD');

    // 3) Persistencia de Paso 4 en sessionStorage al volver del Taller Virtual y limpieza al completar Paso 6
    const memSession = new Map<string, string>();
    const sessionStore = {
      getItem: (k: string) => memSession.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memSession.set(k, v);
      },
      removeItem: (k: string) => {
        memSession.delete(k);
      },
    };
    saveLessonFlowSnapshot(
      'electronica-basica',
      'eb-1',
      {
        activeTab: 'workshop',
        labCompleted: true,
        quizPassed: true,
        workshopCompleted: true,
        workshopChecklist: [0, 1, 2],
        videoCompleted: false,
        lastScore: 95,
      },
      sessionStore,
    );
    const restored = loadLessonFlowSnapshot('electronica-basica', 'eb-1', sessionStore);
    assert(restored !== null, 'Restaura snapshot de sessionStorage al volver del Taller Virtual');
    assertEqual(restored?.activeTab, 'workshop', 'Retoma exactamente en el Paso 4 (workshop)');
    assertEqual(restored?.workshopCompleted, true, 'Conserva workshopCompleted=true para avanzar al Paso 5');
    assertEqual(restored?.lastScore, 95, 'Conserva lastScore del reto');

    clearLessonFlowSnapshot('electronica-basica', 'eb-1', sessionStore);
    assertEqual(
      loadLessonFlowSnapshot('electronica-basica', 'eb-1', sessionStore),
      null,
      'Limpia sessionStorage al completar el Paso 6',
    );

    // 4) Verificación estructural: AdminEvaluationConfigModal sin override local, CMS Cursos con filtro/reordenar/borrador
    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };

      const evalModalSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/components/academy/AdminEvaluationConfigModal.tsx'),
        'utf8',
      );
      assert(
        !evalModalSrc.includes('lessonVideoInput'),
        'AdminEvaluationConfigModal ya NO tiene override temporal de URL de video en localStorage',
      );
      assert(
        evalModalSrc.includes('Guardar en PostgreSQL'),
        'AdminEvaluationConfigModal guarda reglas globales en PostgreSQL',
      );

      const adminDashSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/pages/AdminDashboard.tsx'),
        'utf8',
      );
      assert(
        adminDashSrc.includes('CMS_LEVEL_FILTERS') &&
          adminDashSrc.includes('Editar Curso') &&
          adminDashSrc.includes('Editar Lección') &&
          adminDashSrc.includes('adminReorderLessons') &&
          adminDashSrc.includes('AdminLessonManagerModal'),
        'AdminDashboard Pestaña 5 incluye filtro por nivel, Editar Curso, Editar Lección, reordenamiento y Borrador/Publicado',
      );
    }

    console.log('PASS: Test 15 — SystemSetting PostgreSQL, video único BD, CMS Cursos por nivel y sessionStorage Paso 4');
    passed++;
  }

  // ===========================================================================
  // TEST 16: Visibilidad condicional de "Hacerlo Real en el IDE" (shouldShowIdeButton)
  // ===========================================================================
  {
    const basicCourse = { id: 'electronica-basica', title: 'Electrónica Básica y Aplicada' };
    const mcuCourse = { id: 'robotica-microcontroladores', title: 'Robótica y Microcontroladores (ESP32, Arduino y STM32)' };
    const iotCourse = { id: 'iot-agro-inteligente', title: 'Hogar Inteligente y Agropecuaria Tech' };

    // Casos FALSE: lección introductoria eb-0 y electrónica básica / analógica / discreta
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-0',
          title: '¿Qué es la Electrónica?',
          summary: 'La electrónica es la rama de la ciencia y la ingeniería que estudia y controla el flujo de electrones.',
          theoryBlocks: ['Analógica, Digital, de Potencia y Sistemas Embebidos/IoT.'],
        },
        basicCourse,
      ),
      false,
      'Oculta botón IDE en la lección introductoria eb-0 ("¿Qué es la Electrónica?")',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-1',
          title: 'Circuito Cerrado, Voltaje, Corriente y Ley de Ohm',
          summary: 'Aprende cómo fluye la corriente en un circuito básico con batería, resistencia y LED.',
          theoryBlocks: ['La Ley de Ohm relaciona voltaje, corriente y resistencia: V = I * R.'],
          labType: 'closed-circuit',
        },
        basicCourse,
      ),
      false,
      'Oculta botón IDE en Ley de Ohm',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-2',
          title: 'Código de Colores de Resistencias y Potencia (Ley de Joule)',
          summary: 'Lee las bandas del código de colores y calcula la potencia disipada.',
          theoryBlocks: ['Usa el código de colores EIA para identificar el valor en ohmios.'],
          labType: 'resistor-color',
        },
        basicCourse,
      ),
      false,
      'Oculta botón IDE en Código de Colores de Resistencias (sin falso positivo por "código")',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-3',
          title: 'Circuitos en Serie, Paralelo y Divisor de Voltaje',
          summary: 'Calcula resistencias equivalentes y caídas de tensión.',
          labType: 'series-parallel',
        },
        basicCourse,
      ),
      false,
      'Oculta botón IDE en Serie y Paralelo',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-4',
          title: 'Uso Profesional del Multímetro y Protoboard',
          summary: 'Mide voltaje, corriente y continuidad de forma segura.',
          labType: 'multimeter',
        },
        basicCourse,
      ),
      false,
      'Oculta botón IDE en Multímetro y Protoboard',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-5',
          title: 'Diodos, Transistores como Interruptor y Relés',
          summary: 'Controla cargas con NPN y relés electromecánicos.',
          labType: 'transistor-relay',
        },
        basicCourse,
      ),
      false,
      'Oculta botón IDE en Diodos, Transistores y Relés',
    );

    // Casos TRUE: microcontroladores, ESP, Arduino, IoT, programación
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'eb-9',
          title: 'Introducción a Microcontroladores y Editor de Bloques (ESP32 / ESP8266)',
          summary: 'Programa salidas GPIO en tu ESP32.',
        },
        basicCourse,
      ),
      true,
      'Muestra botón IDE en lección de ESP32 / Microcontroladores',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'rm-1',
          title: 'Tu Primer Programa: Setup, Loop y GPIO',
          summary: 'Controla pines digitales con Arduino y STM32.',
        },
        mcuCourse,
      ),
      true,
      'Muestra botón IDE en lección de Arduino / Robótica MCU',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'iot-1',
          title: 'Control Bidireccional por WebSockets y BLE',
          summary: 'Telemetría IoT con MQTT y firmware para ESP-32.',
        },
        iotCourse,
      ),
      true,
      'Muestra botón IDE en lección de IoT / MQTT / BLE',
    );
    assertEqual(
      shouldShowIdeButton(
        {
          id: 'rp-1',
          title: 'Lógica con RP2040 y micro:bit',
          summary: 'Programación por bloques con Blockly y código.',
        },
        basicCourse,
      ),
      true,
      'Muestra botón IDE en lección de RP2040 / micro:bit / Blockly / Programación',
    );

    // Verificación estructural en LessonPlayerPage.tsx
    const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
    if (typeof require === 'function' && nodeProc?.cwd) {
      const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
      const pathMod = require('path') as { resolve: (...args: string[]) => string };

      const lessonSrc = fsMod.readFileSync(
        pathMod.resolve(nodeProc.cwd(), 'src/pages/LessonPlayerPage.tsx'),
        'utf8',
      );
      const finishedStart = lessonSrc.indexOf("activeTab === 'finished'");
      const finishedSection = lessonSrc.slice(finishedStart);
      assert(
        finishedSection.includes('shouldShowIdeButton(lesson, course)'),
        'Pantalla "¡Lección Aprobada!" condiciona el botón IDE usando shouldShowIdeButton(lesson, course)',
      );
      assert(
        lessonSrc.includes("lesson.id === 'eb-0'") &&
          lessonSrc.includes('Introducción al Curso · Video de Apertura'),
        'LessonPlayerPage muestra el bloque de concepto y video de apertura en Paso 1 para eb-0',
      );
    }

    console.log('PASS: Test 16 — Visibilidad condicional del botón IDE en "¡Lección Aprobada!" (shouldShowIdeButton)');
    passed++;
  }

  console.log(`\nResultado Academy Evaluation Engine Tests: ${passed}/16 pruebas aprobadas.`);
  return { passed, total: 16 };
}

const nodeProcess = (globalThis as { process?: NodeProcessLike }).process;
if (nodeProcess?.env?.RUN_ACADEMY_EVAL_TESTS === '1') {
  try {
    runAcademyEvaluationEngineTests();
  } catch (err) {
    console.error(err);
    if (nodeProcess) nodeProcess.exitCode = 1;
  }
}
