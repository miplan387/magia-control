const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('crypto');

const { AuthService } = require('../dist/auth/auth.service');
const { RolesGuard } = require('../dist/auth/roles.guard');
const { PremiumGuard } = require('../dist/billing/premium.guard');
const { BillingService } = require('../dist/billing/billing.service');
const { ProjectsService } = require('../dist/projects/projects.service');
const { AcademyService } = require('../dist/academy/academy.service');
const {
  AcademicCalendarService,
  convertPercentToLegalGrade,
  distributeLessonsAcrossTerms,
  evaluateStudentPacing,
} = require('../dist/academy/academic-calendar.service');
const {
  StudentAnalyticsService,
  computeProgressiveAccessFromData,
} = require('../dist/academy/student-analytics.service');
const { AiService } = require('../dist/ai/ai.service');
const { SystemSettingsService } = require('../dist/settings/system-settings.service');
const { SystemSettingsController } = require('../dist/settings/system-settings.controller');
const { AcademyController } = require('../dist/academy/academy.controller');
const { LibraryService } = require('../dist/library/library.service');
const { LibraryController } = require('../dist/library/library.controller');
const { Reflector } = require('@nestjs/core');

function createMockConfig(map = {}) {
  return {
    get: (key) => map[key],
  };
}

function createExecContext(user) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  };
}

test('AuthService: registro con scrypt + JWT, bloqueo de duplicados y validación de login', async () => {
  const users = new Map();
  const prisma = {
    user: {
      findUnique: async ({ where }) => users.get(where.email) || null,
      create: async ({ data }) => {
        const u = { id: 'u-1', ...data };
        users.set(u.email, u);
        return u;
      },
      update: async ({ where, data }) => ({ id: where.id, ...data }),
    },
  };

  const auth = new AuthService(prisma, createMockConfig({ JWT_SECRET: 'test-secret-123456' }));
  const reg = await auth.register({
    name: 'Ana Maker',
    email: 'Ana@MagIA.edu',
    password: 'PasswordSegura123',
  });

  assert.equal(reg.user.email, 'ana@magia.edu');
  assert.equal(reg.user.passwordHash, undefined, 'No debe exponer passwordHash');
  assert.ok(reg.token && reg.token.split('.').length === 3, 'Debe emitir JWT válido');

  // Duplicado debe fallar
  await assert.rejects(
    () =>
      auth.register({
        name: 'Ana 2',
        email: 'ana@magia.edu',
        password: 'PasswordSegura123',
      }),
    /Ya existe una cuenta/,
  );

  // Login válido
  const logged = await auth.login({ email: 'ana@magia.edu', password: 'PasswordSegura123' });
  assert.equal(logged.user.id, 'u-1');
  assert.ok(logged.token);

  // Contraseña incorrecta debe fallar
  await assert.rejects(
    () => auth.login({ email: 'ana@magia.edu', password: 'WrongPassword' }),
    /incorrectos/,
  );
});

test('RolesGuard & PremiumGuard: control de acceso RBAC y suscripciones Premium/LPT', async () => {
  const reflector = { getAllAndOverride: () => ['admin'] };
  const rolesGuard = new RolesGuard(reflector);

  assert.equal(rolesGuard.canActivate(createExecContext({ id: '1', role: 'admin' })), true);
  assert.throws(
    () => rolesGuard.canActivate(createExecContext({ id: '2', role: 'user' })),
    /Acceso denegado/,
  );
  assert.throws(() => rolesGuard.canActivate(createExecContext(null)), /no autenticado/);

  // PremiumGuard
  const prismaFree = {
    subscription: { findFirst: async () => null },
  };
  const prismaPaid = {
    subscription: { findFirst: async () => ({ id: 'sub-1', plan: { price: 14.99 } }) },
  };

  const guardFree = new PremiumGuard(prismaFree);
  await assert.rejects(
    () => guardFree.canActivate(createExecContext({ id: 'u-free', role: 'user' })),
    /Premium/,
  );
  assert.equal(
    await guardFree.canActivate(createExecContext({ id: 'u-admin', role: 'admin' })),
    true,
  );

  const guardPaid = new PremiumGuard(prismaPaid);
  assert.equal(
    await guardPaid.canActivate(createExecContext({ id: 'u-pro', role: 'user' })),
    true,
  );
});

test('BillingService: verificación HMAC-SHA256 y protección anti-replay en Webhook Stripe', () => {
  const secret = 'whsec_test_control_magia_987654321';
  const billing = new BillingService({}, createMockConfig({ STRIPE_WEBHOOK_SECRET: secret }));

  const rawBody = Buffer.from(JSON.stringify({ type: 'checkout.session.completed' }), 'utf8');
  const nowTs = Math.floor(Date.now() / 1000);
  const validSig = createHmac('sha256', secret)
    .update(`${nowTs}.${rawBody.toString('utf8')}`, 'utf8')
    .digest('hex');

  assert.equal(billing.verifyStripeSignature(rawBody, `t=${nowTs},v1=${validSig}`), true);
  assert.equal(billing.verifyStripeSignature(rawBody, `t=${nowTs},v1=${'0'.repeat(64)}`), false);

  // Replay antiguo (> 300s)
  const oldTs = nowTs - 600;
  const oldSig = createHmac('sha256', secret)
    .update(`${oldTs}.${rawBody.toString('utf8')}`, 'utf8')
    .digest('hex');
  assert.equal(billing.verifyStripeSignature(rawBody, `t=${oldTs},v1=${oldSig}`), false);
});

test('ProjectsService: propiedad de proyectos (IDOR) y compilación/validación segura', async () => {
  const prisma = {
    project: {
      findUnique: async ({ where }) =>
        where.id === 'p-1' ? { id: 'p-1', userId: 'owner-1', name: 'Robot' } : null,
    },
  };
  const projects = new ProjectsService(prisma);

  // Propietario y admin pueden ver; otro usuario bloqueado
  assert.equal((await projects.findOneForUser('p-1', 'owner-1', 'user')).id, 'p-1');
  assert.equal((await projects.findOneForUser('p-1', 'other-2', 'admin')).id, 'p-1');
  await assert.rejects(
    () => projects.findOneForUser('p-1', 'intruder-3', 'user'),
    /No tienes permiso/,
  );

  // Seguridad: bloquear path traversal en #include
  const malicious = await projects.compileCode({
    code: '#include "../../etc/passwd"\nvoid setup() {}\nvoid loop() {}',
    boardType: 'ESP32',
    language: 'arduino',
  });
  assert.equal(malicious.success, false);
  assert.ok(malicious.errors.some((e) => e.includes('bloqueada por seguridad')));

  // Advertencia ESP32 pin solo-entrada + validación correcta
  const validCpp = await projects.compileCode({
    code: 'void setup() { pinMode(34, OUTPUT); }\nvoid loop() { delay(500); }',
    boardType: 'ESP32',
    language: 'arduino',
  });
  assert.equal(validCpp.success, true);
  assert.ok(validCpp.warnings.some((w) => w.includes('34')));

  // MicroPython REPL 0% server compile
  const validPy = await projects.compileCode({
    code: 'from machine import Pin\nimport time\nled = Pin(2, Pin.OUT)\nled.value(1)',
    boardType: 'ESP32',
    language: 'micropython',
  });
  assert.equal(validPy.success, true);
  assert.equal(validPy.mode, 'micropython-repl');
});

test('AcademyService: completado de lección con XP y gestión de aulas por código', async () => {
  let savedXp = 0;
  let createdClassroom = null;

  const prisma = {
    course: { findMany: async () => [], findUnique: async () => null },
    courseProgress: {
      findUnique: async () => null,
      upsert: async ({ create }) => ({ id: 'cp-1', ...create }),
    },
    diagnosticProfile: {
      upsert: async ({ create }) => {
        savedXp = create.xp;
        return { id: 'dp-1', ...create };
      },
    },
    classroom: {
      create: async ({ data }) => {
        createdClassroom = { id: 'cls-1', ...data };
        return createdClassroom;
      },
      findUnique: async ({ where }) =>
        createdClassroom && where.code === createdClassroom.code ? createdClassroom : null,
    },
    user: {
      update: async ({ data }) => ({ id: 'student-1', ...data }),
    },
  };

  const academy = new AcademyService(prisma);
  const completed = await academy.completeLesson('student-1', {
    courseId: 'electronica-basica',
    lessonId: 'eb-0',
    score: 100,
  });
  assert.equal(completed.xpAwarded, 50);
  assert.equal(savedXp, 50);

  const cls = await academy.createClassroom('teacher-1', 'Robótica 3A', 'Secundaria');
  assert.match(cls.code, /^MAGIA-[A-Z0-9]{4}$/);

  const joined = await academy.joinClassroom('student-1', cls.code.toLowerCase());
  assert.equal(joined.joined, true);
  assert.equal(joined.classroom.code, cls.code);
});

test('AiService: caché de respuestas teóricas (AiCache) y bypass en consultas privadas con código', async () => {
  const dbCache = new Map();
  let msgSeq = 0;

  const prisma = {
    aiCache: {
      findUnique: async ({ where }) => dbCache.get(where.cacheKey) || null,
      upsert: async ({ where, create }) => {
        dbCache.set(where.cacheKey, { ...create, hits: 1 });
        return create;
      },
      update: async () => ({}),
    },
    chatMessage: {
      findMany: async () => [],
      create: async ({ data }) => ({ id: `m-${++msgSeq}`, ...data }),
    },
    project: { findFirst: async () => null },
  };

  const ai = new AiService(prisma, createMockConfig({}));

  // 1ra consulta teórica -> genera y guarda en caché
  const r1 = await ai.chat('u-1', {
    message: '¿Cómo protejo un LED con resistencia?',
    mode: 'tutor',
    context: { lessonContext: 'Electrónica Básica · Ley de Ohm' },
  });
  assert.equal(r1.cached, false);

  // 2da consulta equivalente -> hit instantáneo desde caché
  const r2 = await ai.chat('u-2', {
    message: 'como protejo un led con resistencia',
    mode: 'tutor',
    context: { lessonContext: 'Electrónica Básica · Ley de Ohm' },
  });
  assert.equal(r2.cached, true);
  assert.equal(r2.provider, 'magia-cache');
  assert.equal(r2.assistantMessage.content, r1.assistantMessage.content);

  // Consulta con código privado -> NO debe usar caché compartida
  const r3 = await ai.chat('u-1', {
    message: '¿Cómo protejo un LED con resistencia?',
    mode: 'tutor',
    context: { codeData: 'void setup() { pinMode(5, OUTPUT); }' },
  });
  assert.equal(r3.cached, false);
});

test('AcademyService (Fases 1-4): Ficha StudentProfile, bloqueo secuencial (<70%), desbloqueo, insignias, ranking y vista docente anti-IDOR', async () => {
  const classrooms = new Map();
  const studentProfiles = new Map();
  const progressStore = new Map();
  const diagStore = new Map();
  const userStore = new Map([
    ['student-1', { id: 'student-1', name: 'Sofía Pérez', email: 'sofia@colegio.edu', classroomCode: null }],
  ]);

  const prisma = {
    course: { findMany: async () => [], findUnique: async () => null },
    classroom: {
      create: async ({ data }) => {
        const cls = { id: 'cls-99', ...data };
        classrooms.set(cls.code, cls);
        classrooms.set(cls.id, cls);
        return cls;
      },
      findUnique: async ({ where }) => classrooms.get(where.code || where.id) || null,
      findMany: async ({ where }) =>
        Array.from(new Set(classrooms.values())).filter((c) =>
          where?.teacherId ? c.teacherId === where.teacherId : true,
        ),
    },
    studentProfile: {
      upsert: async ({ where, create, update }) => {
        const existing = studentProfiles.get(where.userId);
        const saved = existing ? { ...existing, ...update } : { id: 'sp-1', ...create };
        studentProfiles.set(where.userId, saved);
        return {
          ...saved,
          classroom: saved.classroomId ? classrooms.get(saved.classroomId) || null : null,
        };
      },
      findUnique: async ({ where }) => {
        const sp = studentProfiles.get(where.userId);
        if (!sp) return null;
        return {
          ...sp,
          classroom: sp.classroomId ? classrooms.get(sp.classroomId) || null : null,
        };
      },
      update: async ({ where, data }) => {
        const sp = studentProfiles.get(where.userId);
        const updated = { ...sp, ...data };
        studentProfiles.set(where.userId, updated);
        return updated;
      },
      updateMany: async () => ({ count: 1 }),
    },
    user: {
      update: async ({ where, data }) => {
        const u = { ...(userStore.get(where.id) || { id: where.id }), ...data };
        userStore.set(where.id, u);
        return u;
      },
      findMany: async () =>
        Array.from(userStore.values()).map((u) => ({
          ...u,
          diagnosticProfile: diagStore.get(u.id) || { xp: 0, streakDays: 1 },
          studentProfile: studentProfiles.get(u.id) || null,
          courseProgress: Array.from(progressStore.values()).filter((p) => p.userId === u.id),
        })),
    },
    courseProgress: {
      findUnique: async ({ where }) => {
        const k = where.userId_courseId_lessonId;
        return progressStore.get(`${k.userId}:${k.courseId}:${k.lessonId}`) || null;
      },
      findMany: async ({ where }) =>
        Array.from(progressStore.values()).filter(
          (p) => p.userId === where.userId && (!where.courseId || p.courseId === where.courseId),
        ),
      upsert: async ({ where, create, update }) => {
        const k = where.userId_courseId_lessonId;
        const key = `${k.userId}:${k.courseId}:${k.lessonId}`;
        const existing = progressStore.get(key);
        const saved = existing
          ? {
              ...existing,
              completed: update.completed,
              score: update.score,
              attempts: (existing.attempts || 1) + 1,
            }
          : { id: `cp-${key}`, ...create };
        progressStore.set(key, saved);
        return saved;
      },
    },
    diagnosticProfile: {
      upsert: async ({ where, create, update }) => {
        const existing = diagStore.get(where.userId);
        const inc = update?.xp?.increment || 0;
        const saved = existing
          ? { ...existing, xp: existing.xp + inc }
          : { id: 'dp-1', ...create };
        diagStore.set(where.userId, saved);
        return saved;
      },
    },
  };

  const academy = new AcademyService(prisma);

  // Verificar que el curso principal ahora tiene 17 lecciones progresivas (eb-0 intro + 16 lecciones)
  const ebCourse = await academy.getCourseById('electronica-basica');
  assert.equal(ebCourse.lessons.length, 17, 'Electrónica Básica debe tener 17 lecciones');
  assert.equal(ebCourse.lessons[0].id, 'eb-0', 'Lección 1 debe ser eb-0 (¿Qué es la Electrónica?)');
  assert.equal(ebCourse.lessons[1].id, 'eb-1', 'Lección 2 debe ser eb-1 (Ley de Ohm)');
  assert.ok(ebCourse.lessons.some((l) => l.id === 'eb-blocks-1' && l.labTool?.blockMission));
  assert.ok(ebCourse.lessons.some((l) => l.id === 'eb-blocks-4' && l.labTool?.blockMission));
  const rmCourse = await academy.getCourseById('robotica-microcontroladores');
  assert.ok(rmCourse.lessons.some((l) => l.id === 'rm-3' && l.labTool?.promptBuilder));
  const iotCourse = await academy.getCourseById('iot-automatizacion-electromedicina');
  assert.ok(iotCourse.lessons.some((l) => l.id === 'iot-2' && l.labTool?.promptBuilder));

  // (a) Crear aula y ficha StudentProfile vinculada al aula
  const cls = await academy.createClassroom('teacher-1', 'Electrónica 3A', '3.er Año');
  const sp = await academy.upsertStudentProfile('student-1', {
    fullName: 'Sofía Pérez',
    nationalId: 'V-31456789',
    age: 14,
    schoolYear: '3.er Año Secundaria',
    section: 'A',
    institution: 'Colegio MagIA',
    classroomCode: cls.code,
  });
  assert.equal(sp.nationalId, 'V-31456789');
  assert.equal(sp.classroomId, cls.id);

  // Anti-IDOR en ficha de estudiante: intruso bloqueado, docente vinculado permitido
  await assert.rejects(
    () => academy.getStudentProfile('intruder-9', 'user', 'student-1'),
    /Acceso denegado/,
  );
  const teacherRead = await academy.getStudentProfile('teacher-1', 'user', 'student-1');
  assert.equal(teacherRead.nationalId, 'V-31456789');

  // (b) Bloqueo de Lección 2 (eb-1) si Lección 1 (eb-0) no está aprobada con >= 70%
  const failedL1 = await academy.completeLesson('student-1', {
    courseId: 'electronica-basica',
    lessonId: 'eb-0',
    score: 50,
  });
  assert.equal(failedL1.passed, false);
  assert.equal(failedL1.xpAwarded, 0);

  await assert.rejects(
    () =>
      academy.completeLesson('student-1', {
        courseId: 'electronica-basica',
        lessonId: 'eb-1',
        score: 100,
      }),
    /Lección bloqueada/,
  );

  // (c) Aprobar Lección 1 (eb-0) con 100% -> desbloquea Lección 2 (eb-1) + otorga insignias FIRST_SPARK y PERFECT_SCORE
  const passedL1 = await academy.completeLesson('student-1', {
    courseId: 'electronica-basica',
    lessonId: 'eb-0',
    score: 100,
  });
  assert.equal(passedL1.passed, true);
  assert.equal(passedL1.xpAwarded, 50);
  assert.ok(passedL1.newBadges.some((b) => b.id === 'FIRST_SPARK'));
  assert.ok(passedL1.newBadges.some((b) => b.id === 'PERFECT_SCORE'));

  // Ahora Lección 2 (eb-1) sí se puede completar
  const passedL2 = await academy.completeLesson('student-1', {
    courseId: 'electronica-basica',
    lessonId: 'eb-1',
    score: 85,
  });
  assert.equal(passedL2.passed, true);

  // Ranking público (NO debe filtrar cédula)
  const lb = await academy.getLeaderboard('global');
  assert.equal(lb.length, 1);
  assert.equal(lb[0].position, 1);
  assert.equal(lb[0].displayName, 'Sofía Pérez');
  assert.equal(lb[0].nationalId, undefined, 'El ranking nunca debe exponer la cédula');

  // Vista docente detallada + protección anti-IDOR
  const teacherView = await academy.getTeacherStudents('teacher-1', 'user', cls.id);
  assert.equal(teacherView.length, 1);
  assert.equal(teacherView[0].students[0].nationalId, 'V-31456789');
  assert.equal(teacherView[0].students[0].approvedLessons, 2);
  assert.equal(teacherView[0].students[0].totalLessons, 17);

  await assert.rejects(
    () => academy.getTeacherStudents('other-teacher', 'user', cls.id),
    /No tienes permiso/,
  );
});

test('AcademicCalendarService: presets VE_MPPE y VACATION_INTENSIVE, dosificación 12 lecciones, escala 0–20 y semáforo', async () => {
  const calendars = new Map();
  const classrooms = new Map([
    ['cls-ve', { id: 'cls-ve', code: 'MAGIA-VE01', name: '3ro A', teacherId: 'teacher-ve' }],
    ['cls-vac', { id: 'cls-vac', code: 'MAGIA-VAC1', name: 'Vacacional', teacherId: 'teacher-ve' }],
  ]);

  const prisma = {
    classroom: {
      findUnique: async ({ where }) => classrooms.get(where.id) || null,
    },
    academicCalendarConfig: {
      findUnique: async ({ where }) => calendars.get(where.classroomId || where.organizationId) || null,
      upsert: async ({ where, create, update }) => {
        const key = where.classroomId || where.organizationId;
        const saved = { id: `cal-${key}`, ...(calendars.get(key) || create), ...update };
        calendars.set(key, saved);
        return saved;
      },
    },
  };

  const calService = new AcademicCalendarService(prisma);

  // Presets disponibles
  const presets = calService.getPresets();
  const vePreset = presets.find((p) => p.code === 'VE_MPPE');
  const vacPreset = presets.find((p) => p.code === 'VACATION_INTENSIVE');
  assert.ok(vePreset, 'Debe existir el preset VE_MPPE');
  assert.ok(vacPreset, 'Debe existir el preset VACATION_INTENSIVE');

  // (a) Guardar calendario VE_MPPE con dosificación automática de 12 lecciones en 3 lapsos
  const savedVe = await calService.upsertConfig('teacher-ve', 'user', {
    classroomId: 'cls-ve',
    name: vePreset.defaultName,
    countryPreset: 'VE_MPPE',
    modality: 'SCHOOL_YEAR',
    startDate: vePreset.startDate,
    endDate: vePreset.endDate,
    gradingScale: 'SCALE_20',
    passingPercent: 50,
    termsConfig: vePreset.termsConfig,
    holidays: vePreset.holidays,
    autoDistributeLessons: true,
    totalLessons: 12,
  });

  assert.equal(savedVe.termsConfig.length, 3);
  assert.deepEqual(
    savedVe.termsConfig.map((t) => [t.fromLesson, t.toLesson]),
    [
      [1, 4],
      [5, 8],
      [9, 12],
    ],
  );
  assert.equal(savedVe.schedule.length, 12);

  // Guardar Plan Vacacional Intensivo (4 semanas -> 3 lecciones/semana)
  const savedVac = await calService.upsertConfig('teacher-ve', 'user', {
    classroomId: 'cls-vac',
    name: 'Plan Vacacional Agosto (4 Semanas)',
    countryPreset: 'VACATION_INTENSIVE',
    modality: 'VACATION_INTENSIVE',
    startDate: '2026-08-03',
    endDate: '2026-08-30',
    gradingScale: 'PERCENT_100',
    passingPercent: 70,
    termsConfig: vacPreset.termsConfig,
    autoDistributeLessons: true,
    totalLessons: 12,
  });
  assert.equal(savedVac.effectiveWeeks, 4);
  assert.equal(savedVac.lessonsPerWeek, 3);

  // RBAC: otro docente no puede sobrescribir el calendario del aula
  await assert.rejects(
    () =>
      calService.upsertConfig('other-teacher', 'user', {
        classroomId: 'cls-ve',
        name: 'Intento no autorizado',
        countryPreset: 'VE_MPPE',
        modality: 'SCHOOL_YEAR',
        startDate: '2026-09-14',
        endDate: '2027-07-09',
        gradingScale: 'SCALE_20',
        passingPercent: 50,
      }),
    /No tienes permiso/,
  );

  // (b) Dosificación automática para 4 períodos (Colombia)
  const distributed4 = distributeLessonsAcrossTerms(12, [
    { name: 'P1', startDate: '2026-02-01', endDate: '2026-04-01', fromLesson: 1, toLesson: 1 },
    { name: 'P2', startDate: '2026-04-02', endDate: '2026-06-01', fromLesson: 1, toLesson: 1 },
    { name: 'P3', startDate: '2026-07-01', endDate: '2026-09-01', fromLesson: 1, toLesson: 1 },
    { name: 'P4', startDate: '2026-09-02', endDate: '2026-11-25', fromLesson: 1, toLesson: 1 },
  ]);
  assert.deepEqual(
    distributed4.map((t) => [t.fromLesson, t.toLesson]),
    [
      [1, 3],
      [4, 6],
      [7, 9],
      [10, 12],
    ],
  );

  // (c) Conversión legal Escala 01–20 pts (Venezuela) y 1.0–5.0 (Colombia)
  const ve85 = convertPercentToLegalGrade(85, 'SCALE_20', 50);
  assert.equal(ve85.numericValue, 17);
  assert.equal(ve85.formatted, '17 / 20 pts');
  assert.equal(ve85.passed, true);

  const ve50 = convertPercentToLegalGrade(50, 'SCALE_20', 50);
  assert.equal(ve50.numericValue, 10);
  assert.equal(ve50.passed, true);

  const ve40 = convertPercentToLegalGrade(40, 'SCALE_20', 50);
  assert.equal(ve40.numericValue, 8);
  assert.equal(ve40.passed, false);

  const co85 = convertPercentToLegalGrade(85, 'SCALE_5', 60);
  assert.equal(co85.formatted, '4.3 / 5.0');
  assert.equal(co85.passed, true);

  // Semáforo de ritmo: evaluando en la mitad del 1er Lapso (cuando 2 lecciones deberían estar listas)
  const midFirstTerm = new Date('2026-11-15T12:00:00Z');
  const onTrack = evaluateStudentPacing(savedVe, 12, 3, midFirstTerm);
  assert.equal(onTrack.status, 'ON_TRACK');

  const slightlyBehind = evaluateStudentPacing(savedVe, 12, Math.max(0, onTrack.expectedByNow - 1), midFirstTerm);
  assert.equal(slightlyBehind.status, 'SLIGHTLY_BEHIND');

  const atRisk = evaluateStudentPacing(savedVe, 12, 0, new Date('2027-02-20T12:00:00Z'));
  assert.equal(atRisk.status, 'AT_RISK');
  assert.ok(atRisk.behindBy >= 2);
});

test('AcademyService (Rutas Temáticas Cortas + Bloqueo Secuencial + Laboratorios Creativos): 4 rutas de 4 lecciones sin regresiones', async () => {
  const progressStore = new Map();
  const diagStore = new Map();
  const studentProfiles = new Map();

  const prisma = {
    course: { findMany: async () => [], findUnique: async () => null },
    studentProfile: {
      findUnique: async ({ where }) => studentProfiles.get(where.userId) || null,
      update: async ({ where, data }) => ({ ...studentProfiles.get(where.userId), ...data }),
    },
    courseProgress: {
      findUnique: async ({ where }) => {
        const k = where.userId_courseId_lessonId;
        return progressStore.get(`${k.userId}:${k.courseId}:${k.lessonId}`) || null;
      },
      findMany: async ({ where }) =>
        Array.from(progressStore.values()).filter(
          (p) => p.userId === where.userId && (!where.courseId || p.courseId === where.courseId),
        ),
      upsert: async ({ where, create, update }) => {
        const k = where.userId_courseId_lessonId;
        const key = `${k.userId}:${k.courseId}:${k.lessonId}`;
        const existing = progressStore.get(key);
        const saved = existing
          ? { ...existing, completed: update.completed, score: update.score, attempts: (existing.attempts || 1) + 1 }
          : { id: `cp-${key}`, ...create };
        progressStore.set(key, saved);
        return saved;
      },
    },
    diagnosticProfile: {
      upsert: async ({ where, create, update }) => {
        const existing = diagStore.get(where.userId);
        const inc = update?.xp?.increment || 0;
        const saved = existing ? { ...existing, xp: existing.xp + inc } : { id: 'dp-new', ...create };
        diagStore.set(where.userId, saved);
        return saved;
      },
    },
    academicCalendarConfig: { findUnique: async () => null },
  };

  const academy = new AcademyService(prisma);
  const catalog = await academy.getCatalog();

  const expectedThematicRoutes = [
    'maker-juegos-luz',
    'iot-agro-inteligente',
    'robotica-drones-vision',
    'electromedicina-industria',
  ];

  for (const routeId of expectedThematicRoutes) {
    const course = catalog.find((c) => c.id === routeId);
    assert.ok(course, `Debe existir la ruta temática ${routeId}`);
    assert.equal(course.lessons.length, 4, `${routeId} debe tener exactamente 4 lecciones`);
    assert.equal(course.audience, 'student');
  }

  // Electrónica Básica ahora incluye 17 lecciones (eb-0 intro + 16 lecciones)
  const eb = catalog.find((c) => c.id === 'electronica-basica');
  assert.ok(eb);
  assert.equal(eb.lessons.length, 17);

  // Bloqueo secuencial en nueva ruta: mjl-2 bloqueada antes de aprobar mjl-1
  await assert.rejects(
    () =>
      academy.completeLesson('maker-1', {
        courseId: 'maker-juegos-luz',
        lessonId: 'mjl-2',
        score: 100,
      }),
    /Lección bloqueada/,
  );

  // Aprobar mjl-1 desbloquea mjl-2
  const passMjl1 = await academy.completeLesson('maker-1', {
    courseId: 'maker-juegos-luz',
    lessonId: 'mjl-1',
    score: 100,
  });
  assert.equal(passMjl1.passed, true);

  const passMjl2 = await academy.completeLesson('maker-1', {
    courseId: 'maker-juegos-luz',
    lessonId: 'mjl-2',
    score: 80,
  });
  assert.equal(passMjl2.passed, true);
});

test('SystemSettingsService + RBAC (403 user / 200 admin), normalización segura YouTube/Wokwi y aplicación dinámica de academy.defaultPassingPercent', async () => {
  const settingsStore = new Map();
  const lessonStore = new Map([
    [
      'eb-1',
      {
        id: 'eb-1',
        courseId: 'electronica-basica',
        title: 'Voltaje, Corriente y Circuito Cerrado',
        videoUrl: null,
        videoDuration: null,
        wokwiUrl: null,
        simulideUrl: null,
        guidePdfUrl: null,
      },
    ],
  ]);
  const progressStore = new Map();
  const diagStore = new Map();

  const prisma = {
    systemSetting: {
      findMany: async () => Array.from(settingsStore.values()),
      upsert: async ({ where, create, update }) => {
        const existing = settingsStore.get(where.key);
        const saved = existing ? { ...existing, ...update } : { ...create };
        settingsStore.set(where.key, saved);
        return saved;
      },
    },
    user: { count: async () => 5 },
    aiCache: {
      aggregate: async () => ({ _count: { _all: 3 }, _sum: { hits: 14 } }),
      deleteMany: async () => ({ count: 3 }),
    },
    course: { findMany: async () => [], findUnique: async () => null },
    lesson: {
      findUnique: async ({ where }) => lessonStore.get(where.id) || null,
      update: async ({ where, data }) => {
        const cur = lessonStore.get(where.id);
        const next = { ...cur, ...data };
        lessonStore.set(where.id, next);
        return next;
      },
    },
    courseProgress: {
      findUnique: async ({ where }) => {
        const k = where.userId_courseId_lessonId;
        return progressStore.get(`${k.userId}:${k.courseId}:${k.lessonId}`) || null;
      },
      findMany: async ({ where }) =>
        Array.from(progressStore.values()).filter((p) => p.userId === where.userId),
      upsert: async ({ where, create, update }) => {
        const k = where.userId_courseId_lessonId;
        const key = `${k.userId}:${k.courseId}:${k.lessonId}`;
        const existing = progressStore.get(key);
        const saved = existing
          ? { ...existing, completed: update.completed, score: update.score }
          : { id: `cp-${key}`, ...create };
        progressStore.set(key, saved);
        return saved;
      },
    },
    diagnosticProfile: {
      upsert: async ({ where, create, update }) => {
        const existing = diagStore.get(where.userId);
        const inc = update?.xp?.increment || 0;
        const saved = existing ? { ...existing, xp: existing.xp + inc } : { id: 'dp-dyn', ...create };
        diagStore.set(where.userId, saved);
        return saved;
      },
    },
    academicCalendarConfig: { findUnique: async () => null },
  };

  const secretConfig = createMockConfig({
    GEMINI_API_KEY: 'AIzaSyTestSecretKeyValue123456',
    STRIPE_SECRET_KEY: 'sk_test_superSecretStripeValue',
  });
  const settingsService = new SystemSettingsService(prisma, secretConfig);

  // (a) RBAC estricto en SystemSettingsController y AcademyController (adminUpdateLessonMedia)
  const reflector = new Reflector();
  const rolesGuard = new RolesGuard(reflector);

  const checkRolesOnHandler = (ControllerCls, methodName, role) =>
    rolesGuard.canActivate({
      getHandler: () => ControllerCls.prototype[methodName],
      getClass: () => ControllerCls,
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1', role } }) }),
    });

  // Usuario normal bloqueado (403 ForbiddenException)
  assert.throws(
    () => checkRolesOnHandler(SystemSettingsController, 'getAdminSettings', 'user'),
    /Acceso denegado: Requiere rol \[admin\]/,
  );
  assert.throws(
    () => checkRolesOnHandler(SystemSettingsController, 'patchSettings', 'user'),
    /Acceso denegado: Requiere rol \[admin\]/,
  );
  assert.throws(
    () => checkRolesOnHandler(AcademyController, 'adminUpdateLessonMedia', 'user'),
    /Acceso denegado: Requiere rol \[admin\]/,
  );

  // Admin permitido (200)
  assert.equal(checkRolesOnHandler(SystemSettingsController, 'getAdminSettings', 'admin'), true);
  assert.equal(checkRolesOnHandler(SystemSettingsController, 'patchSettings', 'admin'), true);
  assert.equal(checkRolesOnHandler(AcademyController, 'adminUpdateLessonMedia', 'admin'), true);

  // Lectura pública: SOLO settings isPublic=true y jamás expone secretos
  const pub = await settingsService.getPublicSettings();
  assert.equal(pub.values['platform.name'], 'MagIA-Control');
  assert.equal(pub.values['ai.cacheEnabled'], undefined, 'Parámetros privados no deben salir en /public');

  // Panel admin: salud muestra booleanos y NUNCA expone las claves crudas
  const adminRes = await settingsService.getAdminSettings();
  assert.equal(adminRes.health.geminiConfigured, true);
  assert.equal(adminRes.health.stripeConfigured, true);
  const serialized = JSON.stringify(adminRes);
  assert.equal(serialized.includes('AIzaSyTestSecretKeyValue123456'), false);
  assert.equal(serialized.includes('sk_test_superSecretStripeValue'), false);

  // (b) Normalización YouTube y validación segura de URLs en updateLessonMedia
  const academy = new AcademyService(prisma, undefined, settingsService);

  const updatedMedia = await academy.updateLessonMedia('eb-1', {
    videoUrl: 'https://youtu.be/dQw4w9WgXcQ?t=12',
    videoDuration: '3:32',
    wokwiUrl: 'https://wokwi.com/projects/344891652101374548',
    simulideUrl: 'https://cdn.magia-control.com/labs/eb1.sim1',
    guidePdfUrl: 'https://cdn.magia-control.com/guides/eb1.pdf',
  });
  assert.equal(updatedMedia.videoUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(updatedMedia.youtubeVideoId, 'dQw4w9WgXcQ');
  assert.equal(updatedMedia.wokwiUrl, 'https://wokwi.com/projects/344891652101374548');

  // Rechazo estricto de URLs maliciosas o dominios no autorizados
  await assert.rejects(
    () => academy.updateLessonMedia('eb-1', { videoUrl: 'javascript:alert(1)' }),
    /YouTube inválido/,
  );
  await assert.rejects(
    () => academy.updateLessonMedia('eb-1', { wokwiUrl: 'https://evil.example.com/projects/123' }),
    /wokwi\.com/,
  );
  await assert.rejects(
    () => academy.updateLessonMedia('eb-1', { simulideUrl: 'http://insecure.example.com/a.sim1' }),
    /HTTPS válido/,
  );

  // (c) Aplicación dinámica de academy.defaultPassingPercent (70 -> 80) y ai.enabled (false)
  await settingsService.updateSettings([
    { key: 'academy.defaultPassingPercent', value: 80 },
    { key: 'ai.enabled', value: false },
  ]);

  const attempt75 = await academy.completeLesson('dyn-student', {
    courseId: 'electronica-basica',
    lessonId: 'eb-0',
    score: 75,
  });
  assert.equal(attempt75.passed, false, 'Con umbral dinámico en 80%, un 75% NO debe aprobar');
  assert.equal(attempt75.passingScore, 80);

  const attempt85 = await academy.completeLesson('dyn-student', {
    courseId: 'electronica-basica',
    lessonId: 'eb-0',
    score: 85,
  });
  assert.equal(attempt85.passed, true, 'Con umbral dinámico en 80%, un 85% SÍ debe aprobar');

  const aiService = new AiService(prisma, secretConfig, settingsService);
  await assert.rejects(
    () => aiService.chat('dyn-student', { message: 'Hola MagIA', mode: 'tutor' }),
    /pausado temporalmente/,
  );
});

test('LibraryService + LibraryController: 14 categorías, filtro subtopic/búsqueda, bloqueo URLs inseguras y CRUD protegido por RBAC', async () => {
  const catStore = new Map();
  const resStore = new Map();
  let catSeq = 1;
  let resSeq = 1;

  const prisma = {
    libraryCategory: {
      findMany: async () =>
        Array.from(catStore.values())
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((c) => ({
            ...c,
            resources: Array.from(resStore.values()).filter((r) => r.categoryId === c.id),
          })),
      findUnique: async ({ where }) => {
        if (where.id) return catStore.get(where.id) || null;
        if (where.slug) {
          return Array.from(catStore.values()).find((c) => c.slug === where.slug) || null;
        }
        return null;
      },
      count: async () => catStore.size,
      create: async ({ data }) => {
        const id = `cat-${catSeq++}`;
        const saved = { id, ...data };
        catStore.set(id, saved);
        return saved;
      },
      update: async ({ where, data }) => {
        const cur = catStore.get(where.id);
        const next = { ...cur, ...data };
        catStore.set(where.id, next);
        return next;
      },
      delete: async ({ where }) => {
        catStore.delete(where.id);
        for (const [rid, r] of resStore.entries()) {
          if (r.categoryId === where.id) resStore.delete(rid);
        }
        return { id: where.id };
      },
    },
    libraryResource: {
      findUnique: async ({ where }) => resStore.get(where.id) || null,
      create: async ({ data }) => {
        const id = `res-${resSeq++}`;
        const saved = { id, createdAt: new Date(), updatedAt: new Date(), ...data };
        resStore.set(id, saved);
        return saved;
      },
      update: async ({ where, data }) => {
        const cur = resStore.get(where.id);
        const next = { ...cur, ...data, updatedAt: new Date() };
        resStore.set(where.id, next);
        return next;
      },
      delete: async ({ where }) => {
        resStore.delete(where.id);
        return { id: where.id };
      },
    },
  };

  const libService = new LibraryService(prisma);

  // (a) Catálogo base: 14 categorías + >= 28 recursos + filtro por subtopic y búsqueda
  const full = await libService.getLibrary();
  assert.equal(full.categories.length, 14, 'La biblioteca debe exponer las 14 categorías');
  assert.ok(full.resources.length >= 28, 'Debe haber al menos 28 recursos curados iniciales');

  const tutBySubtopic = await libService.getLibrary({
    category: 'tutoriales',
    subtopic: 'ESP32 y MicroPython',
  });
  assert.equal(tutBySubtopic.resources.length, 1);
  assert.ok(tutBySubtopic.resources[0].title.includes('ESP32'));

  const searchEsp32 = await libService.getLibrary({ q: 'ESP32' });
  assert.ok(searchEsp32.resources.some((r) => r.title.includes('ESP32')));

  // Categoría datasheets existe en el menú pero sin libros estáticos redundantes (modo Buscador Inteligente)
  const dsCat = full.categories.find((c) => c.slug === 'datasheets');
  assert.ok(dsCat, 'La categoría datasheets debe existir activa en el menú');
  assert.equal(dsCat.resourceCount, 0, 'La categoría datasheets no debe contener libros estáticos sembrados');
  assert.equal(
    full.resources.filter((r) => r.categorySlug === 'datasheets').length,
    0,
  );

  const searchValvula = await libService.getLibrary({ q: 'valvula' });
  assert.ok(searchValvula.resources.some((r) => r.categorySlug === 'electronica-analogica'));

  // (b) CRUD Admin + rechazo estricto de URLs inseguras (javascript:, data:, http:)
  const newCat = await libService.createCategory({
    name: 'Energías Renovables',
    description: 'Paneles solares, MPPT y baterías LiFePO4',
    defaultColor: '#00FF87',
  });
  assert.equal(newCat.slug, 'energias-renovables');

  await assert.rejects(
    () =>
      libService.createResource({
        categoryId: newCat.id,
        title: 'XSS Malicioso',
        resourceType: 'PDF_GUIDE',
        url: 'javascript:alert(1)',
        summary: 'Debe ser rechazado',
      }),
    /URL insegura/,
  );

  await assert.rejects(
    () =>
      libService.createResource({
        categoryId: newCat.id,
        title: 'Data URI Malicioso',
        resourceType: 'WEB_TOOL',
        url: 'data:text/html,<script>alert(1)</script>',
        summary: 'Debe ser rechazado',
      }),
    /URL insegura/,
  );

  const createdBook = await libService.createResource({
    categoryId: newCat.id,
    subtopic: 'Solar Fotovoltaico',
    title: 'Controlador MPPT con ESP32',
    resourceType: 'YOUTUBE',
    url: 'https://youtu.be/dQw4w9WgXcQ',
    summary: 'Diseño de cargador MPPT paso a paso.',
    tags: 'solar, mppt, esp32',
  });
  assert.equal(createdBook.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(createdBook.youtubeVideoId, 'dQw4w9WgXcQ');

  const updatedBook = await libService.updateResource(createdBook.id, {
    title: 'Controlador MPPT Solar v2',
    pedagogyTier: 'ENGINEER',
  });
  assert.equal(updatedBook.title, 'Controlador MPPT Solar v2');

  await libService.deleteResource(createdBook.id);
  await libService.deleteCategory(newCat.id);

  // (c) RBAC: RolesGuard bloquea 'user' y permite 'admin' en LibraryController
  const reflector = new Reflector();
  const rolesGuard = new RolesGuard(reflector);
  const checkRole = (method, role) =>
    rolesGuard.canActivate({
      getHandler: () => LibraryController.prototype[method],
      getClass: () => LibraryController,
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1', role } }) }),
    });

  for (const method of [
    'createCategory',
    'updateCategory',
    'deleteCategory',
    'createResource',
    'updateResource',
    'deleteResource',
  ]) {
    assert.throws(() => checkRole(method, 'user'), /Acceso denegado: Requiere rol \[admin\]/);
    assert.equal(checkRole(method, 'admin'), true);
  }
});

test('Índice Virtual de Libros: libro Arduino junto a Microcontroladores, auto-creación de temas, URL manual y bloqueo anti-SSRF/XSS', async () => {
  const catStore = new Map([
    [
      'cat-mcu',
      {
        id: 'cat-mcu',
        slug: 'microcontroladores',
        name: 'Microcontroladores',
        description: 'Familias MCU y Arduino',
        defaultColor: '#00D4FF',
        orderIndex: 7,
      },
    ],
  ]);
  const resStore = new Map([
    [
      'book-arduino',
      {
        id: 'book-arduino',
        categoryId: 'cat-mcu',
        category: catStore.get('cat-mcu'),
        subtopic: 'Ecosistema Arduino',
        title: 'Arduino: Ecosistema, Placas y Programación',
        subtitle: 'Arduino Oficial',
        resourceType: 'WEB_TOOL',
        url: 'https://docs.arduino.cc/',
        spineColor: '#00E5A0',
        summary: 'Guía enciclopédica de Arduino',
        tags: 'arduino, c++, pinout',
        pedagogyTier: 'ALL',
        featured: true,
        orderIndex: 2,
        chapters: [
          {
            id: 'ard-ch-1',
            title: 'Arquitectura y Pinout Arduino (UNO, Nano y Mega)',
            resourceType: 'WEB_TOOL',
            url: 'https://docs.arduino.cc/hardware/',
            createdBy: 'ADMIN',
          },
        ],
      },
    ],
  ]);

  const prisma = {
    libraryCategory: {
      findMany: async () => [],
      findUnique: async ({ where }) => catStore.get(where.id) || null,
    },
    libraryResource: {
      findUnique: async ({ where }) => resStore.get(where.id) || null,
      update: async ({ where, data }) => {
        const cur = resStore.get(where.id);
        const next = { ...cur, ...data };
        resStore.set(where.id, next);
        return next;
      },
    },
  };

  const libService = new LibraryService(prisma);

  // (c) Verificar existencia del libro "Arduino" inmediatamente junto a "Microcontroladores" en el catálogo sembrado
  const seeded = await libService.getLibrary({ category: 'microcontroladores' });
  const mcuBooks = seeded.resources.sort((a, b) => a.orderIndex - b.orderIndex);
  assert.ok(mcuBooks.length >= 2, 'Microcontroladores debe tener al menos 2 libros');
  assert.ok(mcuBooks[0].title.includes('Microcontroladores'));
  assert.equal(mcuBooks[1].title, 'Arduino: Ecosistema, Placas y Programación');
  assert.equal(mcuBooks[1].spineColor, '#00E5A0');
  assert.equal(mcuBooks[1].chapters.length, 4, 'El libro Arduino debe traer 4 capítulos iniciales');

  // (a) Auto-creación de tema faltante (autoGenerate: true) con sanitización anti-XSS
  const autoAdded = await libService.addChapterToResource(
    'book-arduino',
    { title: '<b>Interrupciones PWM en Arduino</b>', autoGenerate: true },
    'user',
  );
  assert.equal(autoAdded.chapter.title, 'Interrupciones PWM en Arduino');
  assert.equal(autoAdded.chapter.createdBy, 'USER');
  assert.ok(autoAdded.chapter.url.startsWith('https://docs.arduino.cc/'));

  // Creación manual con URL oficial YouTube normalizada
  const manualAdded = await libService.addChapterToResource(
    'book-arduino',
    {
      title: 'Video Práctico de Servomotores',
      resourceType: 'YOUTUBE',
      url: 'https://youtu.be/dQw4w9WgXcQ',
    },
    'user',
  );
  assert.equal(manualAdded.chapter.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(manualAdded.resource.chapters.length, 3);

  // Evitar duplicados por título
  await assert.rejects(
    () =>
      libService.addChapterToResource(
        'book-arduino',
        { title: 'Interrupciones PWM en Arduino', autoGenerate: true },
        'user',
      ),
    /ya existe/,
  );

  // (b) Bloqueo estricto de URLs inseguras y redes internas (SSRF)
  const dangerousUrls = [
    'http://docs.arduino.cc/insecure',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://127.0.0.1/admin',
    'https://localhost:3000/internal',
    'https://192.168.1.1/router',
    'https://10.0.0.5/metadata',
  ];
  for (const badUrl of dangerousUrls) {
    await assert.rejects(
      () =>
        libService.addChapterToResource(
          'book-arduino',
          { title: `Tema Malicioso ${badUrl}`, resourceType: 'WEB_TOOL', url: badUrl },
          'user',
        ),
      /URL insegura/,
      `Debe rechazar URL peligrosa o SSRF: ${badUrl}`,
    );
  }
});

test('Proyectos DIY: Apartado "Amplificadores de Audio DIY" con 6 temas clasificados por potencia, búsqueda y validación HTTPS', async () => {
  const resStore = new Map([
    [
      'book-diy-audio',
      {
        id: 'book-diy-audio',
        categoryId: 'cat-diy',
        category: { id: 'cat-diy', slug: 'proyectos-diy', name: 'Proyectos DIY' },
        title: 'Proyectos DIY: Audio, Potencia y Montajes Electrónicos',
        resourceType: 'PDF_GUIDE',
        url: 'https://sound-au.com/projects-0.htm',
        spineColor: '#F59E0B',
        summary: 'Guía DIY de audio y montajes',
        tags: 'audio, diy',
        pedagogyTier: 'ALL',
        featured: true,
        orderIndex: 1,
        chapters: [],
      },
    ],
  ]);

  const prisma = {
    libraryCategory: { findMany: async () => [] },
    libraryResource: {
      findUnique: async ({ where }) => resStore.get(where.id) || null,
      update: async ({ where, data }) => {
        const cur = resStore.get(where.id);
        const next = { ...cur, ...data };
        resStore.set(where.id, next);
        return next;
      },
    },
  };

  const libService = new LibraryService(prisma);

  // Verificar que el catálogo sembrado en proyectos-diy incluye el apartado y sus 6 amplificadores
  const diyLib = await libService.getLibrary({ category: 'proyectos-diy' });
  const audioBook = diyLib.resources.find((r) =>
    r.chapters?.some((c) => c.section === 'Amplificadores de Audio DIY'),
  );
  assert.ok(audioBook, 'Debe existir el libro de Proyectos DIY con el apartado Amplificadores de Audio DIY');

  const ampChapters = audioBook.chapters.filter((c) => c.section === 'Amplificadores de Audio DIY');
  assert.equal(ampChapters.length, 6, 'El apartado Amplificadores de Audio DIY debe contener exactamente 6 temas');

  const expectedTitles = [
    'Amplificadores Valvulares',
    'Amplificadores de Transistores',
    'Amplificadores con TDA',
    'Amplificadores Clase A',
    'Amplificadores Clase AB',
    'Amplificadores Clase D',
  ];
  assert.deepEqual(
    ampChapters.map((c) => c.title),
    expectedTitles,
  );

  for (const ch of ampChapters) {
    assert.ok(ch.powerRating && ch.powerRating.includes('W'), `${ch.title} debe incluir clasificación por potencia en Watts`);
    assert.ok(ch.url.startsWith('https://'), `${ch.title} debe tener URL HTTPS segura`);
  }

  // Búsqueda global también encuentra por capítulo/potencia (ej. "Clase D", "500 W", "TDA")
  const byClassD = await libService.getLibrary({ q: 'Clase D' });
  assert.ok(byClassD.resources.some((r) => r.title === audioBook.title));

  const byPower = await libService.getLibrary({ q: '500 W' });
  assert.ok(byPower.resources.some((r) => r.title === audioBook.title));

  // Admin puede actualizar URL, apartado y potencia con sanitización anti-XSS y validación HTTPS
  const updated = await libService.updateResource('book-diy-audio', {
    chapters: [
      {
        id: 'diy-amp-6',
        section: '<b>Amplificadores de Audio DIY</b>',
        powerRating: '100 W – 1,000 W+ RMS · Alta Potencia',
        title: 'Amplificadores Clase D',
        resourceType: 'DATASHEET',
        url: 'https://www.ti.com/lit/ds/symlink/tpa3116d2.pdf',
      },
    ],
  });
  assert.equal(updated.chapters[0].section, 'Amplificadores de Audio DIY');
  assert.equal(updated.chapters[0].powerRating, '100 W – 1,000 W+ RMS · Alta Potencia');

  // Rechaza actualización si un capítulo trae URL insegura
  await assert.rejects(
    () =>
      libService.updateResource('book-diy-audio', {
        chapters: [
          {
            id: 'bad-amp',
            section: 'Amplificadores de Audio DIY',
            powerRating: '50 W RMS',
            title: 'Amplificador Inseguro',
            resourceType: 'WEB_TOOL',
            url: 'http://127.0.0.1/evil',
          },
        ],
      }),
    /URL insegura/,
  );

  // Verificar ampliación clasificada del libro Proyectos DIY: 5 apartados y 22 temas en total
  assert.equal(
    audioBook.chapters.length,
    22,
    'El libro Proyectos DIY debe contener exactamente 22 temas en sus 5 apartados',
  );
  const diySections = Array.from(new Set(audioBook.chapters.map((c) => c.section)));
  assert.deepEqual(diySections, [
    'Amplificadores de Audio DIY',
    'Fuentes de Poder e Instrumentación (Home Lab)',
    'Hogar Inteligente y Automatización ESP32',
    'Asistentes IA de Escritorio y Pantallas (Edge AI)',
    'Energías Renovables, Agro-Tech y Telemetría',
  ]);
  for (const ch of audioBook.chapters) {
    assert.ok(ch.powerRating && ch.powerRating.length > 2, `${ch.title} debe tener powerRating`);
    assert.ok(ch.url.startsWith('https://'), `${ch.title} debe tener URL HTTPS segura`);
  }

  // Verificar los 5 nuevos libros especializados sembrados en sus categorías correspondientes
  const fullLib = await libService.getLibrary();
  const expectedNewBooks = [
    {
      categorySlug: 'robotica',
      title: 'Robótica Móvil, Drones y Prótesis Biónicas',
      minChapters: 6,
      sections: ['Robótica Terrestre y Brazos', 'Drones y Bio-Robótica'],
    },
    {
      categorySlug: 'electronica-analogica',
      title: 'Fuentes Conmutadas (SMPS), Inversores y Electrónica de Potencia',
      minChapters: 4,
      sections: ['Conversores DC-DC e Inversores'],
    },
    {
      categorySlug: 'microcontroladores',
      title: 'Familia ESP32 (S3, C3, C6, CAM) y Raspberry Pi Pico (RP2040/RP2350)',
      minChapters: 4,
      sections: ['Arquitecturas Modernas Dual-Core y RISC-V'],
    },
    {
      categorySlug: 'otras-categorias',
      title: 'Bioinstrumentación y Electromedicina DIY',
      minChapters: 4,
      sections: ['Adquisición de Bioseñales Clínicas'],
    },
    {
      categorySlug: 'tutoriales',
      title: 'Guía Maestra del Taller Maker: Soldadura, PCB e Impresión 3D',
      minChapters: 4,
      sections: ['Herramientas y Fabricación Profesional'],
    },
  ];

  for (const spec of expectedNewBooks) {
    const found = fullLib.resources.find(
      (r) => r.categorySlug === spec.categorySlug && r.title === spec.title,
    );
    assert.ok(found, `Debe existir el libro "${spec.title}" en ${spec.categorySlug}`);
    assert.equal(found.chapters.length, spec.minChapters);
    const foundSections = Array.from(new Set(found.chapters.map((c) => c.section)));
    assert.deepEqual(foundSections, spec.sections);
    for (const ch of found.chapters) {
      assert.ok(ch.url.startsWith('https://'), `URL HTTPS requerida en ${ch.title}`);
    }
  }
});

test('Biblioteca Virtual: títulos "Robótica" e "Iluminación", tema Micros SGS-Thomson ST62 y setting library.datasheetSearchUrlTemplate', async () => {
  const settingsStore = new Map();
  const prisma = {
    libraryCategory: { findMany: async () => [] },
    systemSetting: {
      findMany: async () => Array.from(settingsStore.values()),
      upsert: async ({ where, create, update }) => {
        const existing = settingsStore.get(where.key);
        const saved = existing ? { ...existing, ...update } : { ...create };
        settingsStore.set(where.key, saved);
        return saved;
      },
    },
    user: { count: async () => 1 },
  };

  const libService = new LibraryService(prisma);
  const fullLib = await libService.getLibrary();

  // (a) Renombrado de "Robótica" e "Iluminación"
  const roboticaCat = fullLib.categories.find((c) => c.slug === 'robotica');
  assert.ok(roboticaCat, 'Debe existir la categoría robotica');
  assert.equal(roboticaCat.name, 'Robótica');

  const lightingBook = fullLib.resources.find((r) => r.title.includes('NeoPixel'));
  assert.ok(lightingBook, 'Debe existir la guía de NeoPixel');
  assert.equal(lightingBook.subtopic, 'Iluminación');
  assert.equal(
    fullLib.resources.some((r) => r.subtopic === 'Iluminación y Audio'),
    false,
    'No debe quedar el subtema antiguo "Iluminación y Audio"',
  );

  // (b) Presencia del tema "Micros SGS-Thomson ST62" en el libro "Familias Clásicas y Modernas"
  const classicMcuBook = fullLib.resources.find(
    (r) =>
      r.categorySlug === 'microcontroladores' &&
      r.subtopic === 'Familias Clásicas y Modernas',
  );
  assert.ok(classicMcuBook, 'Debe existir el libro Familias Clásicas y Modernas');
  const st62Chapter = classicMcuBook.chapters.find((c) =>
    c.title.includes('Micros SGS-Thomson ST62'),
  );
  assert.ok(st62Chapter, 'Debe existir el capítulo Micros SGS-Thomson ST62');
  assert.ok(st62Chapter.url.startsWith('https://'));

  // Búsqueda por ST62 encuentra el libro
  const searchSt62 = await libService.getLibrary({ q: 'ST62T10' });
  assert.ok(searchSt62.resources.some((r) => r.title === classicMcuBook.title));

  // (c) Parámetros configurables library.datasheetSearchUrlTemplate y library.datasheetSearchCategorySlug en SystemSetting
  const settingsService = new SystemSettingsService(prisma, createMockConfig());
  const pub = await settingsService.getPublicSettings();
  assert.equal(
    pub.values['library.datasheetSearchUrlTemplate'],
    'https://www.alldatasheet.com/view.jsp?Searchword={QUERY}',
  );
  assert.equal(pub.values['library.datasheetSearchCategorySlug'], 'datasheets');

  // Rechaza plantillas inseguras (http://, javascript:, SSRF)
  await assert.rejects(
    () =>
      settingsService.updateSettings([
        { key: 'library.datasheetSearchUrlTemplate', value: 'javascript:alert({QUERY})' },
      ]),
    /URL HTTPS pública válida/,
  );

  // Permite actualizar a motor HTTPS válido (ej. Octopart)
  const updated = await settingsService.updateSettings([
    { key: 'library.datasheetSearchUrlTemplate', value: 'https://octopart.com/search?q={QUERY}' },
  ]);
  const updatedItem = updated.items.find((i) => i.key === 'library.datasheetSearchUrlTemplate');
  assert.equal(updatedItem.value, 'https://octopart.com/search?q={QUERY}');
});

test('StudentAnalyticsService + Roles institution/guardian + Anti-IDOR + Recomendaciones de Repaso + Acceso Progresivo por Nivel', async () => {
  const usersById = new Map([
    ['stu-1', { id: 'stu-1', name: 'Sofía Pérez', email: 'sofia@colegio.edu', role: 'user', organizationId: 'org-1', organization: { id: 'org-1', name: 'Colegio STEM', planName: 'Plan Aula' } }],
    ['stu-other', { id: 'stu-other', name: 'Luis Externo', email: 'luis@otro.edu', role: 'user', organizationId: 'org-2', organization: { id: 'org-2', name: 'Otro Colegio', planName: 'Plan Aula' } }],
    ['inst-1', { id: 'inst-1', name: 'Dir. Colegio STEM', email: 'dir@colegio.edu', role: 'institution', organizationId: 'org-1' }],
    ['guard-1', { id: 'guard-1', name: 'Carlos Pérez', email: 'carlos@familia.com', role: 'guardian', organizationId: null }],
  ]);

  const studentProfiles = new Map([
    ['stu-1', { userId: 'stu-1', fullName: 'Sofía Pérez', nationalId: 'V-30111222', schoolYear: '3er Año', section: 'A', institution: 'Colegio STEM', classroomId: 'cls-1', classroom: { id: 'cls-1', code: 'MAGIA-01', name: 'Robótica 3A', gradeLevel: '3er Año', teacherId: 'teacher-1' } }],
    ['stu-other', { userId: 'stu-other', fullName: 'Luis Externo', nationalId: 'V-99999999', schoolYear: '4to Año', section: 'B', institution: 'Otro Colegio', classroomId: null, classroom: null }],
  ]);

  const progressRows = [
    { userId: 'stu-1', courseId: 'electronica-basica', lessonId: 'eb-1', completed: true, score: 78, attempts: 2, xpEarned: 60, completedAt: new Date() },
    { userId: 'stu-1', courseId: 'electronica-basica', lessonId: 'eb-2', completed: false, score: 55, attempts: 1, xpEarned: 0, completedAt: new Date() },
  ];

  const guardianLinks = new Map();

  const prisma = {
    course: { findMany: async () => [] },
    user: {
      findUnique: async ({ where }) => {
        if (where.id) return usersById.get(where.id) || null;
        if (where.email) {
          const found = Array.from(usersById.values()).find((u) => u.email === where.email);
          if (!found) return null;
          return { ...found, studentProfile: studentProfiles.get(found.id) || null };
        }
        return null;
      },
    },
    studentProfile: {
      findUnique: async ({ where }) => studentProfiles.get(where.userId) || null,
    },
    diagnosticProfile: {
      findUnique: async ({ where }) => (where.userId === 'stu-1' ? { userId: 'stu-1', xp: 120, streakDays: 4 } : null),
    },
    courseProgress: {
      findMany: async ({ where }) => progressRows.filter((p) => p.userId === where.userId),
      findUnique: async ({ where }) => {
        const k = where.userId_courseId_lessonId;
        return progressRows.find((p) => p.userId === k.userId && p.courseId === k.courseId && p.lessonId === k.lessonId) || null;
      },
    },
    classroom: { count: async () => 0 },
    academicCalendarConfig: { findUnique: async () => null },
    guardianStudentLink: {
      findUnique: async ({ where }) => {
        const k = where.guardianId_studentId;
        return guardianLinks.get(`${k.guardianId}:${k.studentId}`) || null;
      },
      findMany: async ({ where }) =>
        Array.from(guardianLinks.values()).filter((l) => l.guardianId === where.guardianId && l.verified),
      upsert: async ({ where, create, update }) => {
        const k = where.guardianId_studentId;
        const key = `${k.guardianId}:${k.studentId}`;
        const existing = guardianLinks.get(key);
        const rec = existing ? { ...existing, ...update } : { id: `lnk-${guardianLinks.size + 1}`, ...create };
        guardianLinks.set(key, rec);
        return rec;
      },
    },
    organization: {
      findUnique: async ({ where }) => {
        if (where.id !== 'org-1') return null;
        return {
          id: 'org-1',
          name: 'Colegio STEM',
          planName: 'Plan Aula',
          maxSeats: 40,
          usedSeats: 1,
          status: 'active',
          expiresAt: null,
          users: [
            {
              id: 'stu-1',
              name: 'Sofía Pérez',
              email: 'sofia@colegio.edu',
              diagnosticProfile: { xp: 120, streakDays: 4 },
              studentProfile: studentProfiles.get('stu-1'),
              courseProgress: progressRows,
            },
          ],
        };
      },
    },
  };

  const cal = new AcademicCalendarService(prisma);
  const analytics = new StudentAnalyticsService(prisma, cal);
  const academy = new AcademyService(prisma, cal, undefined, analytics);

  // 1) Anti-IDOR Institución: puede ver a stu-1 (org-1), bloqueada 403 en stu-other (org-2)
  const instView = await analytics.getStudentAnalytics('inst-1', 'institution', 'stu-1');
  assert.equal(instView.summary.averageScore, 67);
  assert.ok(instView.reviewRecommendations.some((r) => r.lessonId === 'eb-2' && r.priority === 'high'));
  assert.ok(instView.reviewRecommendations.some((r) => r.lessonId === 'eb-1' && r.priority === 'medium'));

  await assert.rejects(
    () => analytics.getStudentAnalytics('inst-1', 'institution', 'stu-other'),
    /no pertenece a tu institución/,
  );

  const instOverview = await analytics.getInstitutionAnalytics('inst-1', 'institution', { grade: '3er Año' });
  assert.equal(instOverview.organization.availableSeats, 39);
  assert.equal(instOverview.students.length, 1);

  // 2) Anti-IDOR Representante: bloqueado antes del vínculo y con documento erróneo; autorizado tras verificación
  await assert.rejects(
    () => analytics.getStudentAnalytics('guard-1', 'guardian', 'stu-1'),
    /vínculo verificado/,
  );
  await assert.rejects(
    () => analytics.linkGuardianToStudent('guard-1', 'guardian', { studentEmail: 'sofia@colegio.edu', nationalId: 'WRONG-ID' }),
    /No se pudo verificar la identidad/,
  );
  await analytics.linkGuardianToStudent('guard-1', 'guardian', {
    studentEmail: 'sofia@colegio.edu',
    nationalId: 'V-30111222',
    relationship: 'Padre',
  });
  const guardOverview = await analytics.getGuardianAnalytics('guard-1', 'guardian');
  assert.equal(guardOverview.totalLinkedStudents, 1);
  assert.equal(guardOverview.students[0].student.userId, 'stu-1');

  // 3) Acceso Progresivo por Nivel: alumno Principiante bloqueado en curso Avanzado (robotica-drones-vision)
  await assert.rejects(
    () =>
      academy.completeLesson(
        'stu-1',
        { courseId: 'robotica-drones-vision', lessonId: 'rdv-1', score: 100 },
        'user',
      ),
    /desbloquear|Nivel bloqueado/,
  );

  // Al completar un curso Principiante al 100%, se desbloquea Intermedio (pero Avanzado sigue bloqueado)
  const progAccess = computeProgressiveAccessFromData({
    courses: [
      { id: 'c-beg', title: 'Base', audience: 'student', level: 'Principiante', lessons: [{ id: 'l1', title: 'L1' }] },
      { id: 'c-int', title: 'Medio', audience: 'student', level: 'Intermedio', lessons: [{ id: 'i1', title: 'I1' }] },
      { id: 'c-adv', title: 'Pro', audience: 'student', level: 'Avanzado', lessons: [{ id: 'a1', title: 'A1' }] },
    ],
    progress: [{ courseId: 'c-beg', lessonId: 'l1', completed: true, score: 90 }],
    passingPercent: 70,
    isSupervisor: false,
  });
  assert.equal(progAccess.courseLocks['c-beg'].locked, false);
  assert.equal(progAccess.courseLocks['c-int'].locked, false);
  assert.equal(progAccess.courseLocks['c-adv'].locked, true);
});
