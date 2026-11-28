import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type CountryPresetCode =
  | 'VE_MPPE'
  | 'CO_CAL_A'
  | 'CO_CAL_B'
  | 'MX_SEP'
  | 'ES_LOMLOE'
  | 'AR_CL_PE_SUR'
  | 'VACATION_INTENSIVE'
  | 'CUSTOM';

export type CalendarModality = 'SCHOOL_YEAR' | 'VACATION_INTENSIVE';

export type GradingScaleCode =
  | 'SCALE_20'
  | 'SCALE_10'
  | 'SCALE_5'
  | 'SCALE_7'
  | 'PERCENT_100';

export type PacingStatus = 'ON_TRACK' | 'SLIGHTLY_BEHIND' | 'AT_RISK';

export interface CalendarTermConfig {
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  fromLesson: number; // 1-based inclusive
  toLesson: number; // 1-based inclusive
}

export interface CalendarHolidayRange {
  name: string;
  startDate: string;
  endDate: string;
}

export interface CalendarPresetDefinition {
  code: CountryPresetCode;
  label: string;
  country: string;
  normativeRef: string;
  modality: CalendarModality;
  defaultName: string;
  startDate: string;
  endDate: string;
  totalWeeks: number;
  gradingScale: GradingScaleCode;
  passingPercent: number;
  passingSummary: string;
  termsConfig: CalendarTermConfig[];
  holidays: CalendarHolidayRange[];
}

export interface LegalGradeResult {
  rawPercent: number;
  numericValue: number;
  formatted: string;
  passed: boolean;
  scaleCode: GradingScaleCode;
  scaleLabel: string;
  passingLabel: string;
}

export interface LessonScheduleItem {
  lessonNumber: number; // 1-based
  termIndex: number;
  termName: string;
  targetDate: string; // YYYY-MM-DD
}

export interface PacingEvaluation {
  status: PacingStatus;
  expectedByNow: number;
  approvedCount: number;
  behindBy: number;
  lessonsPerWeek: number;
  effectiveWeeks: number;
  label: string;
  message: string;
}

export interface TermGradeSummary {
  termName: string;
  startDate: string;
  endDate: string;
  fromLesson: number;
  toLesson: number;
  approvedInTerm: number;
  totalInTerm: number;
  averagePercent: number;
  legalGrade: LegalGradeResult;
}

export interface UpsertCalendarConfigInput {
  classroomId?: string;
  organizationId?: string;
  name: string;
  countryPreset: CountryPresetCode;
  modality: CalendarModality;
  startDate: string;
  endDate: string;
  totalWeeks?: number;
  gradingScale: GradingScaleCode;
  passingPercent: number;
  termsConfig?: CalendarTermConfig[];
  holidays?: CalendarHolidayRange[];
  autoDistributeLessons?: boolean;
  totalLessons?: number;
}

export const CALENDAR_PRESETS: CalendarPresetDefinition[] = [
  {
    code: 'VE_MPPE',
    label: 'Venezuela — Año Escolar MPPE (3 Lapsos)',
    country: 'Venezuela',
    normativeRef: 'MPPE · Escala 01–20 pts (Mínima aprobatoria 10 pts)',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Año Escolar 2026–2027 (MPPE)',
    startDate: '2026-09-14',
    endDate: '2027-07-09',
    totalWeeks: 36,
    gradingScale: 'SCALE_20',
    passingPercent: 50,
    passingSummary: '10 / 20 pts (50%)',
    termsConfig: [
      { name: '1er Lapso', startDate: '2026-09-14', endDate: '2026-12-11', fromLesson: 1, toLesson: 4 },
      { name: '2do Lapso', startDate: '2027-01-11', endDate: '2027-03-26', fromLesson: 5, toLesson: 8 },
      { name: '3er Lapso', startDate: '2027-04-05', endDate: '2027-07-09', fromLesson: 9, toLesson: 12 },
    ],
    holidays: [
      { name: 'Receso Navideño', startDate: '2026-12-14', endDate: '2027-01-08' },
      { name: 'Semana Santa', startDate: '2027-03-29', endDate: '2027-04-02' },
    ],
  },
  {
    code: 'CO_CAL_A',
    label: 'Colombia — Calendario A (Decreto 1290 · 4 Períodos)',
    country: 'Colombia',
    normativeRef: 'Decreto 1290 · Escala 1.0–5.0 (Mínima 3.0)',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Año Escolar 2026 Calendario A',
    startDate: '2026-02-02',
    endDate: '2026-11-27',
    totalWeeks: 40,
    gradingScale: 'SCALE_5',
    passingPercent: 60,
    passingSummary: '3.0 / 5.0 (60%)',
    termsConfig: [
      { name: '1er Período', startDate: '2026-02-02', endDate: '2026-04-10', fromLesson: 1, toLesson: 3 },
      { name: '2do Período', startDate: '2026-04-13', endDate: '2026-06-19', fromLesson: 4, toLesson: 6 },
      { name: '3er Período', startDate: '2026-07-06', endDate: '2026-09-18', fromLesson: 7, toLesson: 9 },
      { name: '4to Período', startDate: '2026-09-21', endDate: '2026-11-27', fromLesson: 10, toLesson: 12 },
    ],
    holidays: [
      { name: 'Receso Mitad de Año', startDate: '2026-06-22', endDate: '2026-07-03' },
    ],
  },
  {
    code: 'CO_CAL_B',
    label: 'Colombia — Calendario B (Decreto 1290 · 4 Períodos)',
    country: 'Colombia',
    normativeRef: 'Decreto 1290 · Escala 1.0–5.0 (Mínima 3.0)',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Año Escolar 2026–2027 Calendario B',
    startDate: '2026-09-07',
    endDate: '2027-06-18',
    totalWeeks: 38,
    gradingScale: 'SCALE_5',
    passingPercent: 60,
    passingSummary: '3.0 / 5.0 (60%)',
    termsConfig: [
      { name: '1er Período', startDate: '2026-09-07', endDate: '2026-11-13', fromLesson: 1, toLesson: 3 },
      { name: '2do Período', startDate: '2026-11-16', endDate: '2027-02-05', fromLesson: 4, toLesson: 6 },
      { name: '3er Período', startDate: '2027-02-08', endDate: '2027-04-16', fromLesson: 7, toLesson: 9 },
      { name: '4to Período', startDate: '2027-04-19', endDate: '2027-06-18', fromLesson: 10, toLesson: 12 },
    ],
    holidays: [
      { name: 'Receso Fin de Año', startDate: '2026-12-18', endDate: '2027-01-08' },
    ],
  },
  {
    code: 'MX_SEP',
    label: 'México — Ciclo Escolar SEP / NEM (3 Trimestres)',
    country: 'México',
    normativeRef: 'SEP · Escala 5.0–10.0 (Mínima aprobatoria 6.0)',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Ciclo Escolar 2026–2027 (SEP)',
    startDate: '2026-08-24',
    endDate: '2027-07-09',
    totalWeeks: 38,
    gradingScale: 'SCALE_10',
    passingPercent: 60,
    passingSummary: '6.0 / 10 (60%)',
    termsConfig: [
      { name: '1er Trimestre', startDate: '2026-08-24', endDate: '2026-11-27', fromLesson: 1, toLesson: 4 },
      { name: '2do Trimestre', startDate: '2026-11-30', endDate: '2027-03-19', fromLesson: 5, toLesson: 8 },
      { name: '3er Trimestre', startDate: '2027-04-05', endDate: '2027-07-09', fromLesson: 9, toLesson: 12 },
    ],
    holidays: [
      { name: 'Vacaciones de Invierno', startDate: '2026-12-21', endDate: '2027-01-05' },
      { name: 'Semana Santa', startDate: '2027-03-22', endDate: '2027-04-02' },
    ],
  },
  {
    code: 'ES_LOMLOE',
    label: 'España — Curso Escolar LOMLOE (3 Evaluaciones)',
    country: 'España',
    normativeRef: 'LOMLOE · Escala 0–10 (Mínima aprobatoria 5.0)',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Curso Escolar 2026–2027 (LOMLOE)',
    startDate: '2026-09-07',
    endDate: '2027-06-22',
    totalWeeks: 36,
    gradingScale: 'SCALE_10',
    passingPercent: 50,
    passingSummary: '5.0 / 10 (50%)',
    termsConfig: [
      { name: '1.ª Evaluación', startDate: '2026-09-07', endDate: '2026-12-18', fromLesson: 1, toLesson: 4 },
      { name: '2.ª Evaluación', startDate: '2027-01-11', endDate: '2027-03-19', fromLesson: 5, toLesson: 8 },
      { name: '3.ª Evaluación', startDate: '2027-04-05', endDate: '2027-06-22', fromLesson: 9, toLesson: 12 },
    ],
    holidays: [
      { name: 'Navidad', startDate: '2026-12-21', endDate: '2027-01-08' },
      { name: 'Semana Santa', startDate: '2027-03-22', endDate: '2027-04-02' },
    ],
  },
  {
    code: 'AR_CL_PE_SUR',
    label: 'Cono Sur — Chile / Argentina / Perú (Mar–Dic)',
    country: 'Chile / Argentina / Perú',
    normativeRef: 'Escala 1.0–7.0 (Mínima 4.0 · 60%)',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Año Lectivo 2026 (Cono Sur)',
    startDate: '2026-03-02',
    endDate: '2026-12-11',
    totalWeeks: 38,
    gradingScale: 'SCALE_7',
    passingPercent: 60,
    passingSummary: '4.0 / 7.0 (60%)',
    termsConfig: [
      { name: '1er Semestre', startDate: '2026-03-02', endDate: '2026-07-03', fromLesson: 1, toLesson: 6 },
      { name: '2do Semestre', startDate: '2026-07-20', endDate: '2026-12-11', fromLesson: 7, toLesson: 12 },
    ],
    holidays: [
      { name: 'Vacaciones de Invierno', startDate: '2026-07-06', endDate: '2026-07-17' },
    ],
  },
  {
    code: 'VACATION_INTENSIVE',
    label: 'Plan Vacacional Intensivo (4 a 8 Semanas)',
    country: 'Internacional',
    normativeRef: 'Corte Único Intensivo · 3–5 lecciones/semana',
    modality: 'VACATION_INTENSIVE',
    defaultName: 'Plan Vacacional STEM Intensivo (4 Semanas)',
    startDate: '2026-07-20',
    endDate: '2026-08-14',
    totalWeeks: 4,
    gradingScale: 'PERCENT_100',
    passingPercent: 70,
    passingSummary: '70%',
    termsConfig: [
      { name: 'Corte Único Intensivo', startDate: '2026-07-20', endDate: '2026-08-14', fromLesson: 1, toLesson: 12 },
    ],
    holidays: [],
  },
  {
    code: 'CUSTOM',
    label: 'Calendario Personalizado',
    country: 'Personalizado',
    normativeRef: 'Define tus propias fechas, lapsos y escala',
    modality: 'SCHOOL_YEAR',
    defaultName: 'Calendario Académico Personalizado',
    startDate: '2026-09-01',
    endDate: '2027-06-30',
    totalWeeks: 36,
    gradingScale: 'PERCENT_100',
    passingPercent: 70,
    passingSummary: '70%',
    termsConfig: [
      { name: 'Corte 1', startDate: '2026-09-01', endDate: '2026-12-15', fromLesson: 1, toLesson: 4 },
      { name: 'Corte 2', startDate: '2027-01-10', endDate: '2027-03-31', fromLesson: 5, toLesson: 8 },
      { name: 'Corte 3', startDate: '2027-04-01', endDate: '2027-06-30', fromLesson: 9, toLesson: 12 },
    ],
    holidays: [],
  },
];

export function convertPercentToLegalGrade(
  rawPercent: number,
  gradingScale: GradingScaleCode,
  passingPercent: number,
): LegalGradeResult {
  const pct = Math.max(0, Math.min(100, Number.isFinite(rawPercent) ? rawPercent : 0));
  const passed = pct >= passingPercent;

  switch (gradingScale) {
    case 'SCALE_20': {
      const val = pct === 0 ? 1 : Math.max(1, Math.min(20, Math.round((pct / 100) * 20)));
      const minPts = Math.max(1, Math.round((passingPercent / 100) * 20));
      return {
        rawPercent: Math.round(pct),
        numericValue: val,
        formatted: `${String(val).padStart(2, '0')} / 20 pts`,
        passed,
        scaleCode: 'SCALE_20',
        scaleLabel: 'Escala 01–20 pts',
        passingLabel: `${minPts} / 20 pts`,
      };
    }
    case 'SCALE_5': {
      const val = Math.max(1.0, Math.min(5.0, Math.round((pct / 100) * 5 * 10) / 10));
      const minPts = Math.round((passingPercent / 100) * 5 * 10) / 10;
      return {
        rawPercent: Math.round(pct),
        numericValue: val,
        formatted: `${val.toFixed(1)} / 5.0`,
        passed,
        scaleCode: 'SCALE_5',
        scaleLabel: 'Escala 1.0–5.0',
        passingLabel: `${minPts.toFixed(1)} / 5.0`,
      };
    }
    case 'SCALE_10': {
      const val = Math.max(0.0, Math.min(10.0, Math.round((pct / 100) * 10 * 10) / 10));
      const minPts = Math.round((passingPercent / 100) * 10 * 10) / 10;
      return {
        rawPercent: Math.round(pct),
        numericValue: val,
        formatted: `${val.toFixed(1)} / 10`,
        passed,
        scaleCode: 'SCALE_10',
        scaleLabel: 'Escala 0–10',
        passingLabel: `${minPts.toFixed(1)} / 10`,
      };
    }
    case 'SCALE_7': {
      const val = Math.max(1.0, Math.min(7.0, Math.round((pct / 100) * 7 * 10) / 10));
      const minPts = Math.round((passingPercent / 100) * 7 * 10) / 10;
      return {
        rawPercent: Math.round(pct),
        numericValue: val,
        formatted: `${val.toFixed(1)} / 7.0`,
        passed,
        scaleCode: 'SCALE_7',
        scaleLabel: 'Escala 1.0–7.0',
        passingLabel: `${minPts.toFixed(1)} / 7.0`,
      };
    }
    default: {
      const val = Math.round(pct);
      return {
        rawPercent: val,
        numericValue: val,
        formatted: `${val}%`,
        passed,
        scaleCode: 'PERCENT_100',
        scaleLabel: 'Porcentaje 0–100%',
        passingLabel: `${Math.round(passingPercent)}%`,
      };
    }
  }
}

export function distributeLessonsAcrossTerms(
  totalLessons: number,
  terms: CalendarTermConfig[],
): CalendarTermConfig[] {
  if (!terms.length || totalLessons <= 0) return terms;
  const base = Math.floor(totalLessons / terms.length);
  let remainder = totalLessons % terms.length;
  let cursor = 1;

  return terms.map((term) => {
    const count = Math.max(1, base + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder--;
    const fromLesson = Math.min(cursor, totalLessons);
    const toLesson = Math.min(cursor + count - 1, totalLessons);
    cursor = toLesson + 1;
    return { ...term, fromLesson, toLesson };
  });
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function computeEffectiveWeeks(
  startDate: Date | string,
  endDate: Date | string,
  holidays: CalendarHolidayRange[] = [],
): number {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;

  const totalDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
  let holidayDays = 0;
  for (const h of holidays || []) {
    const hs = new Date(h.startDate).getTime();
    const he = new Date(h.endDate).getTime();
    if (Number.isFinite(hs) && Number.isFinite(he) && he >= hs) {
      holidayDays += Math.ceil((he - hs) / (1000 * 60 * 60 * 24)) + 1;
    }
  }
  const effectiveDays = Math.max(7, totalDays - holidayDays);
  return Math.max(1, Math.round(effectiveDays / 7));
}

export function computeLessonSchedule(
  calendar: {
    startDate: Date | string;
    endDate: Date | string;
    termsConfig: CalendarTermConfig[];
    holidays?: CalendarHolidayRange[];
  },
  totalLessons: number,
): { effectiveWeeks: number; lessonsPerWeek: number; schedule: LessonScheduleItem[] } {
  const effectiveWeeks = computeEffectiveWeeks(
    calendar.startDate,
    calendar.endDate,
    calendar.holidays || [],
  );
  const lessonsPerWeek = Math.round((totalLessons / effectiveWeeks) * 100) / 100;

  const terms =
    Array.isArray(calendar.termsConfig) && calendar.termsConfig.length > 0
      ? calendar.termsConfig
      : [
          {
            name: 'Período Único',
            startDate: toIsoDate(new Date(calendar.startDate)),
            endDate: toIsoDate(new Date(calendar.endDate)),
            fromLesson: 1,
            toLesson: totalLessons,
          },
        ];

  const schedule: LessonScheduleItem[] = [];
  for (let n = 1; n <= totalLessons; n++) {
    let tIdx = terms.findIndex((t) => n >= t.fromLesson && n <= t.toLesson);
    if (tIdx === -1) tIdx = terms.length - 1;
    const term = terms[tIdx];

    const spanCount = Math.max(1, term.toLesson - term.fromLesson + 1);
    const posInTerm = Math.max(1, n - term.fromLesson + 1);
    const tStart = new Date(term.startDate).getTime();
    const tEnd = new Date(term.endDate).getTime();
    const validSpan = Number.isFinite(tStart) && Number.isFinite(tEnd) && tEnd >= tStart;

    const targetMs = validSpan
      ? tStart + Math.round(((tEnd - tStart) * posInTerm) / spanCount)
      : Date.now();

    schedule.push({
      lessonNumber: n,
      termIndex: tIdx,
      termName: term.name,
      targetDate: toIsoDate(new Date(targetMs)),
    });
  }

  return { effectiveWeeks, lessonsPerWeek, schedule };
}

export function evaluateStudentPacing(
  calendar: {
    startDate: Date | string;
    endDate: Date | string;
    termsConfig: CalendarTermConfig[];
    holidays?: CalendarHolidayRange[];
  },
  totalLessons: number,
  approvedCount: number,
  now: Date = new Date(),
): PacingEvaluation {
  const { effectiveWeeks, lessonsPerWeek, schedule } = computeLessonSchedule(
    calendar,
    totalLessons,
  );
  const todayIso = toIsoDate(now);
  const expectedByNow = schedule.filter((item) => item.targetDate <= todayIso).length;
  const behindBy = Math.max(0, expectedByNow - approvedCount);

  if (behindBy === 0) {
    return {
      status: 'ON_TRACK',
      expectedByNow,
      approvedCount,
      behindBy: 0,
      lessonsPerWeek,
      effectiveWeeks,
      label: 'Al día',
      message:
        approvedCount >= totalLessons
          ? '¡Cronograma completado al 100%!'
          : 'Al día con tu cronograma escolar.',
    };
  }
  if (behindBy === 1) {
    return {
      status: 'SLIGHTLY_BEHIND',
      expectedByNow,
      approvedCount,
      behindBy: 1,
      lessonsPerWeek,
      effectiveWeeks,
      label: 'Leve atraso',
      message: 'Te falta 1 lección para estar al día con el corte actual.',
    };
  }
  return {
    status: 'AT_RISK',
    expectedByNow,
    approvedCount,
    behindBy,
    lessonsPerWeek,
    effectiveWeeks,
    label: 'En riesgo',
    message: `Llevas ${behindBy} lecciones de atraso respecto al cronograma.`,
  };
}

export function computeTermGrades(
  calendar: {
    gradingScale: GradingScaleCode;
    passingPercent: number;
    termsConfig: CalendarTermConfig[];
  },
  lessonProgressByNumber: Map<number, { score: number; completed: boolean }>,
): { terms: TermGradeSummary[]; finalGrade: LegalGradeResult } {
  const terms: TermGradeSummary[] = (calendar.termsConfig || []).map((t) => {
    const scores: number[] = [];
    let approvedInTerm = 0;
    const totalInTerm = Math.max(1, t.toLesson - t.fromLesson + 1);

    for (let n = t.fromLesson; n <= t.toLesson; n++) {
      const item = lessonProgressByNumber.get(n);
      if (item) {
        scores.push(item.score);
        if (item.completed && item.score >= calendar.passingPercent) {
          approvedInTerm++;
        }
      }
    }

    const avg = scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;

    return {
      termName: t.name,
      startDate: t.startDate,
      endDate: t.endDate,
      fromLesson: t.fromLesson,
      toLesson: t.toLesson,
      approvedInTerm,
      totalInTerm,
      averagePercent: avg,
      legalGrade: convertPercentToLegalGrade(
        avg,
        calendar.gradingScale,
        calendar.passingPercent,
      ),
    };
  });

  const allScores = Array.from(lessonProgressByNumber.values()).map((p) => p.score);
  const overallAvg = allScores.length
    ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
    : 0;

  return {
    terms,
    finalGrade: convertPercentToLegalGrade(
      overallAvg,
      calendar.gradingScale,
      calendar.passingPercent,
    ),
  };
}

@Injectable()
export class AcademicCalendarService {
  constructor(private readonly prisma: PrismaService) {}

  getPresets(): CalendarPresetDefinition[] {
    return CALENDAR_PRESETS;
  }

  private normalizeCalendarRecord(record: any, totalLessons = 12) {
    if (!record) return null;
    const termsConfig: CalendarTermConfig[] = Array.isArray(record.termsConfig)
      ? record.termsConfig
      : [];
    const holidays: CalendarHolidayRange[] = Array.isArray(record.holidays)
      ? record.holidays
      : [];
    const computed = computeLessonSchedule(
      {
        startDate: record.startDate,
        endDate: record.endDate,
        termsConfig,
        holidays,
      },
      totalLessons,
    );

    return {
      id: record.id,
      organizationId: record.organizationId,
      classroomId: record.classroomId,
      name: record.name,
      countryPreset: record.countryPreset as CountryPresetCode,
      modality: record.modality as CalendarModality,
      startDate: toIsoDate(new Date(record.startDate)),
      endDate: toIsoDate(new Date(record.endDate)),
      totalWeeks: record.totalWeeks,
      effectiveWeeks: computed.effectiveWeeks,
      lessonsPerWeek: computed.lessonsPerWeek,
      gradingScale: record.gradingScale as GradingScaleCode,
      passingPercent: record.passingPercent,
      termsConfig,
      holidays,
      schedule: computed.schedule,
    };
  }

  private async verifyScopeAccess(
    requesterId: string,
    requesterRole: Role,
    classroomId?: string,
    organizationId?: string,
  ) {
    if (!classroomId && !organizationId) {
      throw new BadRequestException(
        'Debes indicar un classroomId o un organizationId para configurar el calendario.',
      );
    }

    if (requesterRole === Role.admin) return;

    if (organizationId) {
      throw new ForbiddenException(
        'Solo los administradores pueden configurar el calendario a nivel de organización/colegio.',
      );
    }

    if (classroomId) {
      const cls = await this.prisma.classroom.findUnique({ where: { id: classroomId } });
      if (!cls) throw new NotFoundException('Aula no encontrada.');
      if (cls.teacherId !== requesterId) {
        throw new ForbiddenException(
          'No tienes permiso para modificar el calendario de un aula que no creaste.',
        );
      }
    }
  }

  async getConfig(
    requesterId: string,
    requesterRole: Role,
    classroomId?: string,
    organizationId?: string,
  ) {
    if (classroomId || organizationId) {
      await this.verifyScopeAccess(requesterId, requesterRole, classroomId, organizationId);
    } else {
      return this.resolveCalendarForUser(requesterId);
    }

    if (!this.prisma.academicCalendarConfig) return null;

    if (classroomId) {
      const found = await this.prisma.academicCalendarConfig.findUnique({
        where: { classroomId },
      });
      return this.normalizeCalendarRecord(found);
    }
    if (organizationId) {
      const found = await this.prisma.academicCalendarConfig.findUnique({
        where: { organizationId },
      });
      return this.normalizeCalendarRecord(found);
    }
    return null;
  }

  async upsertConfig(
    requesterId: string,
    requesterRole: Role,
    dto: UpsertCalendarConfigInput,
  ) {
    await this.verifyScopeAccess(
      requesterId,
      requesterRole,
      dto.classroomId,
      dto.organizationId,
    );

    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      throw new BadRequestException('La fecha de fin debe ser posterior a la fecha de inicio.');
    }

    const totalLessons = dto.totalLessons || 12;
    const preset = CALENDAR_PRESETS.find((p) => p.code === dto.countryPreset);
    let terms =
      dto.termsConfig && dto.termsConfig.length > 0
        ? dto.termsConfig
        : preset?.termsConfig || [
            {
              name: dto.modality === 'VACATION_INTENSIVE' ? 'Corte Único Intensivo' : '1er Corte',
              startDate: dto.startDate,
              endDate: dto.endDate,
              fromLesson: 1,
              toLesson: totalLessons,
            },
          ];

    if (dto.autoDistributeLessons) {
      terms = distributeLessonsAcrossTerms(totalLessons, terms);
    }

    const holidays = dto.holidays || [];
    const totalWeeks = dto.totalWeeks || computeEffectiveWeeks(start, end, holidays);

    const payload = {
      name: dto.name.trim(),
      countryPreset: dto.countryPreset,
      modality: dto.modality,
      startDate: start,
      endDate: end,
      totalWeeks,
      gradingScale: dto.gradingScale,
      passingPercent: dto.passingPercent,
      termsConfig: terms as any,
      holidays: holidays as any,
    };

    const whereUnique = dto.classroomId
      ? { classroomId: dto.classroomId }
      : { organizationId: dto.organizationId };

    const saved = await this.prisma.academicCalendarConfig.upsert({
      where: whereUnique as any,
      update: payload,
      create: {
        ...payload,
        ...(dto.classroomId ? { classroomId: dto.classroomId } : {}),
        ...(dto.organizationId ? { organizationId: dto.organizationId } : {}),
      },
    });

    return this.normalizeCalendarRecord(saved, totalLessons);
  }

  async getConfigByClassroomId(classroomId: string, totalLessons = 12) {
    if (!this.prisma.academicCalendarConfig?.findUnique) return null;
    try {
      const record = await this.prisma.academicCalendarConfig.findUnique({
        where: { classroomId },
      });
      return this.normalizeCalendarRecord(record, totalLessons);
    } catch {
      return null;
    }
  }

  /**
   * Resuelve el calendario institucional aplicable a un estudiante:
   * 1) Calendario del Classroom vinculado en StudentProfile
   * 2) Calendario del Classroom vinculado por User.classroomCode
   * 3) Calendario de la Organization del usuario
   * Si no existe ninguno, retorna null (flujo independiente con umbral 70%).
   */
  async resolveCalendarForUser(userId: string, totalLessons = 12) {
    if (!this.prisma.academicCalendarConfig?.findUnique) return null;
    try {
      let classroomId: string | null = null;
      let organizationId: string | null = null;

      if (this.prisma.studentProfile?.findUnique) {
        const sp = await this.prisma.studentProfile.findUnique({
          where: { userId },
          select: { classroomId: true },
        });
        classroomId = sp?.classroomId || null;
      }

      if (!classroomId && this.prisma.user?.findUnique) {
        const u = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { classroomCode: true, organizationId: true },
        });
        organizationId = u?.organizationId || null;
        if (u?.classroomCode && this.prisma.classroom?.findUnique) {
          const cls = await this.prisma.classroom.findUnique({
            where: { code: u.classroomCode },
            select: { id: true },
          });
          classroomId = cls?.id || null;
        }
      }

      if (classroomId) {
        const clsCal = await this.prisma.academicCalendarConfig.findUnique({
          where: { classroomId },
        });
        if (clsCal) return this.normalizeCalendarRecord(clsCal, totalLessons);
      }

      if (!organizationId && this.prisma.user?.findUnique) {
        const u = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { organizationId: true },
        });
        organizationId = u?.organizationId || null;
      }

      if (organizationId) {
        const orgCal = await this.prisma.academicCalendarConfig.findUnique({
          where: { organizationId },
        });
        if (orgCal) return this.normalizeCalendarRecord(orgCal, totalLessons);
      }
    } catch {
      return null;
    }

    return null;
  }
}
