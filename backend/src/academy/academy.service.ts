import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ACADEMY_COURSES, CourseDefinition } from './academy.catalog';
import { seedAcademyCatalog } from './academy.seeder';
import {
  AcademicCalendarService,
  computeTermGrades,
  convertPercentToLegalGrade,
  evaluateStudentPacing,
} from './academic-calendar.service';
import {
  StudentAnalyticsService,
  computeProgressiveAccessFromData,
} from './student-analytics.service';
import { SystemSettingsService } from '../settings/system-settings.service';
import {
  extractYouTubeVideoId,
  normalizeYouTubeUrl,
  validateSafeHttpsUrl,
  validateWokwiUrl,
} from '../settings/default-settings';

export interface SaveDiagnosticDto {
  audienceRole: string;
  ageGroup: string;
  skillLevel: string;
  interests: string[];
}

export interface CompleteLessonDto {
  courseId: string;
  lessonId: string;
  score: number;
}

export interface UpsertStudentProfileInput {
  fullName: string;
  nationalId: string;
  age: number;
  schoolYear: string;
  section?: string;
  institution: string;
  guardianName?: string;
  classroomCode?: string;
}

export interface StudentBadge {
  id: string;
  title: string;
  description: string;
  icon: string;
  awardedAt: string;
}

export const PASSING_SCORE = 70;

export const BADGE_CATALOG: Record<
  string,
  { id: string; title: string; description: string; icon: string }
> = {
  FIRST_SPARK: {
    id: 'FIRST_SPARK',
    title: 'Primera Chispa',
    description: 'Aprobaste la Lección 1 con ≥ 70%.',
    icon: 'bolt',
  },
  PERFECT_SCORE: {
    id: 'PERFECT_SCORE',
    title: 'Precisión 100%',
    description: 'Obtuviste calificación perfecta (100%) en una evaluación.',
    icon: 'star',
  },
  STREAK_3: {
    id: 'STREAK_3',
    title: 'Racha Imparable',
    description: 'Aprobaste 3 o más lecciones consecutivas o racha de 3 días.',
    icon: 'fire',
  },
  CIRCUIT_MASTER: {
    id: 'CIRCUIT_MASTER',
    title: 'Maestro de Circuitos',
    description: 'Completaste 6 lecciones fundamentales de electrónica.',
    icon: 'memory',
  },
  GRADUATE_ENGINEER: {
    id: 'GRADUATE_ENGINEER',
    title: 'Ingeniero Graduado MagIA',
    description: 'Aprobaste las 12 lecciones completas de Electrónica Básica y Aplicada.',
    icon: 'trophy',
  },
};

const DEFAULT_LAB_TYPES: Record<string, string> = {
  'eb-1': 'closed-circuit',
  'eb-2': 'resistor-color',
  'eb-3': 'series-parallel',
  'eb-4': 'multimeter',
  'eb-5': 'transistor-relay',
  'eb-6': 'digital-pwm',
  'eb-7': 'series-parallel',
  'eb-8': 'transistor-relay',
  'eb-9': 'digital-pwm',
  'eb-10': 'multimeter',
  'eb-11': 'digital-pwm',
  'eb-12': 'closed-circuit',
  'mjl-1': 'creative-light-games',
  'mjl-2': 'creative-light-games',
  'mjl-3': 'creative-light-games',
  'mjl-4': 'creative-light-games',
  'iai-1': 'creative-agro-iot',
  'iai-2': 'creative-agro-iot',
  'iai-3': 'creative-agro-iot',
  'iai-4': 'creative-agro-iot',
  'rdv-1': 'creative-prosthetics-emg',
  'rdv-2': 'creative-drone-pid',
  'rdv-3': 'creative-vision-arm',
  'rdv-4': 'creative-vision-arm',
  'emi-1': 'creative-biomed-ecg',
  'emi-2': 'creative-biomed-ecg',
  'emi-3': 'creative-industrial-pid',
  'emi-4': 'creative-industrial-pid',
};

export function computeRankTitle(approvedLessons: number, xp: number): string {
  if (approvedLessons >= 12 || xp >= 900) return 'Maestro MagIA';
  if (approvedLessons >= 6 || xp >= 450) return 'Especialista';
  if (approvedLessons >= 3 || xp >= 180) return 'Técnico';
  return 'Aprendiz';
}

export function buildPraiseMessage(
  passed: boolean,
  score: number,
  lessonTitle: string,
  newBadges: StudentBadge[],
  passingScore: number = PASSING_SCORE,
): string {
  if (!passed) {
    return `Obtuviste ${score}%. Necesitas al menos ${passingScore}% para aprobar "${lessonTitle}" y desbloquear la siguiente lección. ¡Repasa el laboratorio e inténtalo de nuevo!`;
  }
  const badgeNote =
    newBadges.length > 0
      ? ` ¡Desbloqueaste ${newBadges.map((b) => `"${b.title}"`).join(', ')}!`
      : '';
  if (score === 100) {
    return `🏆 ¡Impecable! Sacaste 100% en "${lessonTitle}". Demuestras precisión de ingeniería real.${badgeNote}`;
  }
  if (score >= 85) {
    return `⚡ ¡Excelente desempeño (${score}%) en "${lessonTitle}"! Siguiente lección desbloqueada.${badgeNote}`;
  }
  return `✅ ¡Lección "${lessonTitle}" aprobada con ${score}%! Ya puedes avanzar a la siguiente etapa.${badgeNote}`;
}

@Injectable()
export class AcademyService implements OnModuleInit {
  private readonly calendar: AcademicCalendarService;
  private readonly settings?: SystemSettingsService;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() calendarService?: AcademicCalendarService,
    @Optional() settingsService?: SystemSettingsService,
    @Optional() private readonly analyticsService?: StudentAnalyticsService,
  ) {
    this.calendar = calendarService || new AcademicCalendarService(prisma);
    this.settings = settingsService;
  }

  private async getDefaultPassingPercent(): Promise<number> {
    if (!this.settings) return PASSING_SCORE;
    return this.settings.getNumber('academy.defaultPassingPercent', PASSING_SCORE);
  }

  private async getBaseLessonXp(): Promise<number> {
    if (!this.settings) return 60;
    return this.settings.getNumber('academy.baseLessonXp', 60);
  }

  private async getMaxLives(): Promise<number> {
    if (!this.settings) return 5;
    return this.settings.getNumber('academy.maxLives', 5);
  }

  async onModuleInit() {
    try {
      const [ebLessons, totalCourses] = await Promise.all([
        this.prisma.lesson.count({
          where: { courseId: 'electronica-basica' },
        }),
        this.prisma.course.count(),
      ]);
      if (ebLessons < 12 || totalCourses < ACADEMY_COURSES.length) {
        await seedAcademyCatalog(this.prisma);
      }
    } catch {
      // Permite arrancar antes de aplicar prisma db push
    }
  }

  private mapDbCourse(c: any): CourseDefinition & { isPublished?: boolean } {
    const sortedLessons = [...(c.lessons || [])].sort(
      (a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );
    return {
      id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      audience: c.audience,
      level: c.level,
      ageRange: c.ageRange,
      color: c.color,
      icon: c.icon,
      estimatedHours: c.estimatedHours,
      tags: Array.isArray(c.tags) ? c.tags : [],
      recommendedMaterials: Array.isArray(c.recommendedMaterials) ? c.recommendedMaterials : [],
      isPublished: c.isPublished,
      lessons: sortedLessons.map((l: any, idx: number) => ({
        id: l.id,
        orderIndex: l.sortOrder ?? idx,
        title: l.title,
        summary: l.summary,
        durationMin: l.durationMin,
        xpReward: l.xpReward,
        isPremium: l.isPremium,
        isPublished: l.isPublished ?? true,
        labType: l.labType || DEFAULT_LAB_TYPES[l.id] || undefined,
        labConfig: l.labConfig || undefined,
        labTool: l.labTool || undefined,
        videoUrl: l.videoUrl || null,
        videoDuration: l.videoDuration || null,
        wokwiUrl: l.wokwiUrl || null,
        simulideUrl: l.simulideUrl || null,
        guidePdfUrl: l.guidePdfUrl || null,
        theoryBlocks: Array.isArray(l.theoryBlocks) ? l.theoryBlocks : [],
        questions: (l.questions || []).map((q: any) => ({
          id: q.id,
          prompt: q.prompt,
          options: Array.isArray(q.options) ? q.options : [],
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        })),
      })),
    };
  }

  async getCatalog(includeDrafts = false) {
    try {
      const dbCourses = await this.prisma.course.findMany({
        where: includeDrafts ? undefined : { isPublished: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          lessons: {
            where: includeDrafts ? undefined : { isPublished: true },
            orderBy: { sortOrder: 'asc' },
            include: { questions: { orderBy: { sortOrder: 'asc' } } },
          },
        },
      });
      if (dbCourses.length > 0) {
        return dbCourses.map((c) => this.mapDbCourse(c));
      }
    } catch {
      // Fallback al catálogo estático si aún no se ha ejecutado prisma db push
    }
    return ACADEMY_COURSES.map((c) => ({
      ...c,
      lessons: c.lessons.map((l, idx) => ({
        ...l,
        orderIndex: idx,
        labType: DEFAULT_LAB_TYPES[l.id],
      })),
    }));
  }

  async getCourseById(courseId: string) {
    try {
      const dbCourse = await this.prisma.course.findUnique({
        where: { id: courseId },
        include: {
          lessons: {
            where: { isPublished: true },
            orderBy: { sortOrder: 'asc' },
            include: { questions: { orderBy: { sortOrder: 'asc' } } },
          },
        },
      });
      if (dbCourse) {
        return this.mapDbCourse(dbCourse);
      }
    } catch {
      // Fallback
    }

    const course = ACADEMY_COURSES.find((c) => c.id === courseId);
    if (!course) {
      throw new NotFoundException('Curso no encontrado');
    }
    return {
      ...course,
      lessons: course.lessons.map((l, idx) => ({
        ...l,
        orderIndex: idx,
        labType: DEFAULT_LAB_TYPES[l.id],
      })),
    };
  }

  // ===== FICHA DE ESTUDIANTE (Anti-IDOR) =====
  async getStudentProfile(
    requesterId: string,
    requesterRole: Role,
    targetUserId?: string,
  ) {
    const userId = targetUserId || requesterId;
    const profile = await this.prisma.studentProfile.findUnique({
      where: { userId },
      include: { classroom: { select: { id: true, code: true, name: true, teacherId: true } } },
    });

    if (!profile) {
      if (userId !== requesterId && requesterRole !== Role.admin) {
        throw new ForbiddenException('No tienes permiso para consultar esta ficha de estudiante.');
      }
      return null;
    }

    const isOwner = profile.userId === requesterId;
    const isAdmin = requesterRole === Role.admin;
    const isLinkedTeacher = profile.classroom?.teacherId === requesterId;

    if (!isOwner && !isAdmin && !isLinkedTeacher) {
      throw new ForbiddenException('Acceso denegado a los datos personales del estudiante.');
    }

    return profile;
  }

  async upsertStudentProfile(userId: string, dto: UpsertStudentProfileInput) {
    let classroomId: string | null | undefined = undefined;
    let linkedClassroomCode: string | undefined = undefined;

    if (dto.classroomCode && dto.classroomCode.trim()) {
      const normalized = dto.classroomCode.trim().toUpperCase();
      const cls = await this.prisma.classroom.findUnique({ where: { code: normalized } });
      if (!cls) {
        throw new NotFoundException(`El código de aula "${normalized}" no existe.`);
      }
      classroomId = cls.id;
      linkedClassroomCode = cls.code;
    }

    const profile = await this.prisma.studentProfile.upsert({
      where: { userId },
      update: {
        fullName: dto.fullName.trim(),
        nationalId: dto.nationalId.trim().toUpperCase(),
        age: dto.age,
        schoolYear: dto.schoolYear.trim(),
        section: dto.section?.trim() || null,
        institution: dto.institution.trim(),
        guardianName: dto.guardianName?.trim() || null,
        ...(classroomId !== undefined ? { classroomId } : {}),
      },
      create: {
        userId,
        fullName: dto.fullName.trim(),
        nationalId: dto.nationalId.trim().toUpperCase(),
        age: dto.age,
        schoolYear: dto.schoolYear.trim(),
        section: dto.section?.trim() || null,
        institution: dto.institution.trim(),
        guardianName: dto.guardianName?.trim() || null,
        classroomId: classroomId ?? null,
        badges: [],
      },
      include: { classroom: { select: { id: true, code: true, name: true, gradeLevel: true } } },
    });

    // Sincronizar nombre y código de aula en User (sin fallar si mock mínimo en tests)
    if (this.prisma.user?.update) {
      await this.prisma.user
        .update({
          where: { id: userId },
          data: {
            name: dto.fullName.trim(),
            ...(linkedClassroomCode ? { classroomCode: linkedClassroomCode } : {}),
          },
        })
        .catch(() => {});
    }

    return profile;
  }

  // ===== CMS ADMIN =====
  async createCourse(dto: {
    id: string;
    title: string;
    subtitle: string;
    audience?: string;
    level?: string;
    ageRange?: string;
    color?: string;
    estimatedHours?: number;
    tags?: string[];
    recommendedMaterials?: string[];
    isPublished?: boolean;
  }) {
    const slug = dto.id
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    return this.prisma.course.create({
      data: {
        id: slug || `curso-${Date.now()}`,
        title: dto.title.trim(),
        subtitle: dto.subtitle.trim(),
        audience: dto.audience || 'student',
        level: dto.level || 'Principiante',
        ageRange: dto.ageRange || '10–18+ años',
        color: dto.color || '#00F5D4',
        estimatedHours: dto.estimatedHours || 4,
        tags: dto.tags || [],
        recommendedMaterials: dto.recommendedMaterials || [],
        isPublished: dto.isPublished ?? true,
      },
    });
  }

  async updateCourse(
    courseId: string,
    dto: {
      title?: string;
      subtitle?: string;
      audience?: string;
      level?: string;
      ageRange?: string;
      color?: string;
      estimatedHours?: number;
      isPublished?: boolean;
      sortOrder?: number;
    },
  ) {
    const existing = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!existing) {
      throw new NotFoundException('Curso no encontrado');
    }
    const data: Record<string, any> = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.subtitle !== undefined) data.subtitle = dto.subtitle.trim();
    if (dto.audience !== undefined) data.audience = dto.audience.trim();
    if (dto.level !== undefined) data.level = dto.level.trim();
    if (dto.ageRange !== undefined) data.ageRange = dto.ageRange.trim();
    if (dto.color !== undefined) data.color = dto.color.trim();
    if (dto.estimatedHours !== undefined) data.estimatedHours = dto.estimatedHours;
    if (dto.isPublished !== undefined) data.isPublished = Boolean(dto.isPublished);
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;

    const updated = await this.prisma.course.update({
      where: { id: courseId },
      data,
      include: {
        lessons: {
          orderBy: { sortOrder: 'asc' },
          include: { questions: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    return this.mapDbCourse(updated);
  }

  async reorderCourseLessons(courseId: string, lessonIds: string[]) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { lessons: { select: { id: true } } },
    });
    if (!course) {
      throw new NotFoundException('Curso no encontrado');
    }
    const validIds = new Set(course.lessons.map((l) => l.id));
    const orderedUnique = Array.from(new Set(lessonIds)).filter((id) => validIds.has(id));
    // Mantener al final cualquier lección del curso que no viniera en el arreglo
    for (const l of course.lessons) {
      if (!orderedUnique.includes(l.id)) {
        orderedUnique.push(l.id);
      }
    }

    await this.prisma.$transaction(
      orderedUnique.map((id, idx) =>
        this.prisma.lesson.update({
          where: { id },
          data: { sortOrder: idx },
        }),
      ),
    );

    const refreshed = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        lessons: {
          orderBy: { sortOrder: 'asc' },
          include: { questions: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    return refreshed ? this.mapDbCourse(refreshed) : null;
  }

  private validateLessonMediaFields(dto: {
    videoUrl?: string | null;
    videoDuration?: string | null;
    wokwiUrl?: string | null;
    simulideUrl?: string | null;
    guidePdfUrl?: string | null;
  }): Record<string, string | null> {
    const data: Record<string, string | null> = {};

    if (dto.videoUrl !== undefined) {
      const raw = (dto.videoUrl || '').trim();
      if (!raw) {
        data.videoUrl = null;
      } else if (/^\/videos\/[a-zA-Z0-9._/-]+\.(mp4|webm|ogg)(\?.*)?$/i.test(raw)) {
        data.videoUrl = raw;
      } else if (
        /^https:\/\/.+\.(mp4|webm|ogg)(\?.*)?$/i.test(raw) &&
        Boolean(validateSafeHttpsUrl(raw))
      ) {
        data.videoUrl = raw;
      } else {
        const normalized = normalizeYouTubeUrl(raw);
        if (!normalized) {
          throw new BadRequestException(
            'URL o ID de YouTube inválido. Usa un enlace oficial de YouTube, un ID de 11 caracteres, una ruta local /videos/*.mp4 o una URL HTTPS .mp4/.webm.',
          );
        }
        data.videoUrl = normalized.url;
      }
    }

    if (dto.videoDuration !== undefined) {
      const rawDur = (dto.videoDuration || '').trim();
      data.videoDuration = rawDur ? rawDur.slice(0, 20) : null;
    }

    if (dto.wokwiUrl !== undefined) {
      const raw = (dto.wokwiUrl || '').trim();
      if (!raw) {
        data.wokwiUrl = null;
      } else {
        const valid = validateWokwiUrl(raw);
        if (!valid) {
          throw new BadRequestException(
            'La URL de Wokwi debe ser HTTPS del dominio oficial https://wokwi.com/...',
          );
        }
        data.wokwiUrl = valid;
      }
    }

    if (dto.simulideUrl !== undefined) {
      const raw = (dto.simulideUrl || '').trim();
      if (!raw) {
        data.simulideUrl = null;
      } else {
        const valid = validateSafeHttpsUrl(raw);
        if (!valid) {
          throw new BadRequestException(
            'La URL de archivo SimulIDE (.sim1) debe ser un enlace HTTPS válido.',
          );
        }
        data.simulideUrl = valid;
      }
    }

    if (dto.guidePdfUrl !== undefined) {
      const raw = (dto.guidePdfUrl || '').trim();
      if (!raw) {
        data.guidePdfUrl = null;
      } else {
        const valid = validateSafeHttpsUrl(raw);
        if (!valid) {
          throw new BadRequestException(
            'La URL de la guía PDF debe ser un enlace HTTPS válido.',
          );
        }
        data.guidePdfUrl = valid;
      }
    }

    return data;
  }

  private sanitizeLabConfig(
    rawConfig: Record<string, any> | null | undefined,
  ): Record<string, any> | undefined {
    if (rawConfig === undefined) return undefined;
    if (rawConfig === null || typeof rawConfig !== 'object') return {};
    const next: Record<string, any> = { ...rawConfig };
    if (Array.isArray(rawConfig.resources)) {
      const allowedKinds = new Set(['image', 'video', 'pdf', 'simulation', 'link']);
      next.resources = rawConfig.resources
        .slice(0, 25)
        .map((r: any, idx: number) => {
          const title = String(r?.title || '').trim().slice(0, 120);
          const url = String(r?.url || '').trim().slice(0, 600);
          const kind = allowedKinds.has(String(r?.kind)) ? String(r.kind) : 'link';
          const caption = r?.caption ? String(r.caption).trim().slice(0, 240) : undefined;
          if (!title || !url) return null;
          const isSafe =
            url.startsWith('/') || Boolean(validateSafeHttpsUrl(url)) || Boolean(normalizeYouTubeUrl(url));
          if (!isSafe) {
            throw new BadRequestException(
              `El recurso #${idx + 1} ("${title}") debe usar una URL HTTPS válida o ruta interna.`,
            );
          }
          return {
            id: String(r?.id || `res_${idx + 1}`),
            title,
            kind,
            url,
            ...(caption ? { caption } : {}),
          };
        })
        .filter(Boolean);
    }
    return next;
  }

  private sanitizeLessonQuestions(
    questions:
      | Array<{
          prompt: string;
          options: string[];
          correctIndex: number;
          explanation: string;
        }>
      | undefined,
  ) {
    if (!questions) return undefined;
    return questions
      .slice(0, 20)
      .map((q, idx) => {
        const prompt = String(q?.prompt || '').trim();
        const options = Array.isArray(q?.options)
          ? q.options.map((o) => String(o || '').trim()).filter(Boolean)
          : [];
        if (!prompt || options.length < 2) {
          throw new BadRequestException(
            `La pregunta #${idx + 1} debe tener enunciado y al menos 2 opciones válidas.`,
          );
        }
        const correctIndex = Math.max(
          0,
          Math.min(options.length - 1, Number.isInteger(q.correctIndex) ? q.correctIndex : 0),
        );
        const explanation = String(q?.explanation || 'Revisa los conceptos clave de la lección.').trim();
        return {
          prompt,
          options,
          correctIndex,
          explanation,
          sortOrder: idx,
        };
      });
  }

  async createLesson(
    courseId: string,
    dto: {
      id?: string;
      title: string;
      summary: string;
      durationMin?: number;
      xpReward?: number;
      isPremium?: boolean;
      isPublished?: boolean;
      labType?: string | null;
      sortOrder?: number;
      videoUrl?: string | null;
      videoDuration?: string | null;
      wokwiUrl?: string | null;
      simulideUrl?: string | null;
      guidePdfUrl?: string | null;
      labConfig?: Record<string, any> | null;
      labTool?: Record<string, any> | null;
      theoryBlocks: string[];
      questions?: Array<{
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    },
  ) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Curso no encontrado');

    const lessonCount = await this.prisma.lesson.count({ where: { courseId } });
    const baseXp = await this.getBaseLessonXp();
    const lessonId =
      dto.id?.trim() || `${courseId.slice(0, 6)}-${lessonCount + 1}-${Date.now().toString().slice(-4)}`;
    const mediaData = this.validateLessonMediaFields(dto);
    const cleanConfig = this.sanitizeLabConfig(dto.labConfig);
    const cleanQuestions = this.sanitizeLessonQuestions(dto.questions);
    const cleanBlocks = (dto.theoryBlocks || []).map((b) => String(b || '').trim()).filter(Boolean);

    return this.prisma.lesson.create({
      data: {
        id: lessonId,
        courseId,
        title: dto.title.trim(),
        summary: dto.summary.trim(),
        durationMin: dto.durationMin || 5,
        xpReward: dto.xpReward || baseXp,
        isPremium: Boolean(dto.isPremium),
        isPublished: dto.isPublished ?? true,
        labType: dto.labType?.trim() || null,
        ...(cleanConfig !== undefined ? { labConfig: cleanConfig } : {}),
        ...(dto.labTool !== undefined && dto.labTool !== null ? { labTool: dto.labTool } : {}),
        ...mediaData,
        theoryBlocks: cleanBlocks,
        sortOrder: dto.sortOrder ?? lessonCount,
        questions: cleanQuestions?.length
          ? {
              create: cleanQuestions,
            }
          : undefined,
      },
      include: { questions: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async updateLesson(
    lessonId: string,
    dto: {
      title?: string;
      summary?: string;
      durationMin?: number;
      xpReward?: number;
      isPremium?: boolean;
      isPublished?: boolean;
      labType?: string | null;
      sortOrder?: number;
      videoUrl?: string | null;
      videoDuration?: string | null;
      wokwiUrl?: string | null;
      simulideUrl?: string | null;
      guidePdfUrl?: string | null;
      labConfig?: Record<string, any> | null;
      labTool?: Record<string, any> | null;
      theoryBlocks?: string[];
      questions?: Array<{
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    },
  ) {
    const existing = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!existing) {
      throw new NotFoundException('Lección no encontrada');
    }

    const mediaData = this.validateLessonMediaFields(dto);
    const cleanConfig = this.sanitizeLabConfig(dto.labConfig);
    const cleanQuestions = this.sanitizeLessonQuestions(dto.questions);

    const data: Record<string, any> = { ...mediaData };
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.summary !== undefined) data.summary = dto.summary.trim();
    if (dto.durationMin !== undefined) data.durationMin = dto.durationMin;
    if (dto.xpReward !== undefined) data.xpReward = dto.xpReward;
    if (dto.isPremium !== undefined) data.isPremium = Boolean(dto.isPremium);
    if (dto.isPublished !== undefined) data.isPublished = Boolean(dto.isPublished);
    if (dto.labType !== undefined) data.labType = dto.labType?.trim() || null;
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    if (dto.theoryBlocks !== undefined) {
      data.theoryBlocks = dto.theoryBlocks.map((b) => String(b || '').trim()).filter(Boolean);
    }
    if (cleanConfig !== undefined) {
      data.labConfig = cleanConfig;
    }
    if (dto.labTool !== undefined) {
      data.labTool = dto.labTool;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (cleanQuestions !== undefined) {
        await tx.quizQuestion.deleteMany({ where: { lessonId } });
        if (cleanQuestions.length > 0) {
          await tx.quizQuestion.createMany({
            data: cleanQuestions.map((q) => ({
              lessonId,
              prompt: q.prompt,
              options: q.options,
              correctIndex: q.correctIndex,
              explanation: q.explanation,
              sortOrder: q.sortOrder,
            })),
          });
        }
      }

      return tx.lesson.update({
        where: { id: lessonId },
        data,
        include: { questions: { orderBy: { sortOrder: 'asc' } } },
      });
    });

    return {
      ...updated,
      youtubeVideoId: updated.videoUrl ? extractYouTubeVideoId(updated.videoUrl) : null,
    };
  }

  async updateLessonMedia(
    lessonId: string,
    dto: {
      videoUrl?: string | null;
      videoDuration?: string | null;
      wokwiUrl?: string | null;
      simulideUrl?: string | null;
      guidePdfUrl?: string | null;
    },
  ) {
    const existing = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!existing) {
      throw new NotFoundException('Lección no encontrada');
    }

    const data = this.validateLessonMediaFields(dto);

    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data,
    });

    return {
      ...updated,
      youtubeVideoId: updated.videoUrl ? extractYouTubeVideoId(updated.videoUrl) : null,
    };
  }

  async deleteLesson(lessonId: string) {
    const existing = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!existing) throw new NotFoundException('Lección no encontrada');
    await this.prisma.lesson.delete({ where: { id: lessonId } });
    return { deleted: true, id: lessonId };
  }

  // ===== AULAS DOCENTES =====
  async createClassroom(teacherId: string, name: string, gradeLevel = 'Secundaria') {
    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `MAGIA-${randomPart}`;
    return this.prisma.classroom.create({
      data: {
        code,
        name: name.trim(),
        gradeLevel,
        teacherId,
      },
    });
  }

  async getMyClassrooms(teacherId: string) {
    const classrooms = await this.prisma.classroom.findMany({
      where: { teacherId },
      orderBy: { createdAt: 'desc' },
    });

    const enriched = await Promise.all(
      classrooms.map(async (cls) => {
        const students = await this.prisma.user.findMany({
          where: {
            OR: [{ classroomCode: cls.code }, { studentProfile: { classroomId: cls.id } }],
          },
          select: {
            id: true,
            name: true,
            email: true,
            diagnosticProfile: { select: { xp: true, streakDays: true, skillLevel: true } },
            studentProfile: {
              select: {
                fullName: true,
                nationalId: true,
                age: true,
                schoolYear: true,
                section: true,
                institution: true,
                badges: true,
              },
            },
            _count: { select: { courseProgress: true, projects: true } },
          },
        });
        return { ...cls, students };
      }),
    );
    return enriched;
  }

  async joinClassroom(userId: string, code: string) {
    const normalized = code.trim().toUpperCase();
    const cls = await this.prisma.classroom.findUnique({ where: { code: normalized } });
    if (!cls) throw new NotFoundException('Código de aula no encontrado');

    await this.prisma.user.update({
      where: { id: userId },
      data: { classroomCode: normalized },
    });

    if (this.prisma.studentProfile?.updateMany) {
      await this.prisma.studentProfile
        .updateMany({
          where: { userId },
          data: { classroomId: cls.id },
        })
        .catch(() => {});
    }

    return { joined: true, classroom: cls };
  }

  // ===== PANEL DOCENTE DETALLADO (Anti-IDOR) =====
  async getTeacherStudents(
    teacherId: string,
    role: Role,
    classroomId?: string,
  ) {
    const whereClause =
      role === Role.admin
        ? classroomId
          ? { id: classroomId }
          : {}
        : classroomId
          ? { id: classroomId, teacherId }
          : { teacherId };

    if (classroomId && role !== Role.admin) {
      const target = await this.prisma.classroom.findUnique({ where: { id: classroomId } });
      if (!target) throw new NotFoundException('Aula no encontrada');
      if (target.teacherId !== teacherId) {
        throw new ForbiddenException('No tienes permiso para ver los estudiantes de esta aula.');
      }
    }

    const classrooms = await this.prisma.classroom.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
    });

    const primaryCourse = await this.getCourseById('electronica-basica');
    const totalLessons = primaryCourse.lessons.length;

    const results = await Promise.all(
      classrooms.map(async (cls) => {
        const [users, clsCalendar] = await Promise.all([
          this.prisma.user.findMany({
            where: {
              OR: [{ classroomCode: cls.code }, { studentProfile: { classroomId: cls.id } }],
            },
            select: {
              id: true,
              name: true,
              email: true,
              diagnosticProfile: { select: { xp: true, streakDays: true } },
              studentProfile: true,
              courseProgress: {
                where: { courseId: 'electronica-basica' },
                orderBy: { completedAt: 'asc' },
              },
            },
          }),
          this.calendar.getConfigByClassroomId(cls.id, totalLessons),
        ]);

        const effectivePassing = clsCalendar?.passingPercent ?? PASSING_SCORE;
        const activeScale = clsCalendar?.gradingScale ?? 'PERCENT_100';

        const students = users.map((u) => {
          const progressMap = new Map(u.courseProgress.map((p) => [p.lessonId, p]));
          const approved = u.courseProgress.filter(
            (p) => p.completed && p.score >= effectivePassing,
          );
          const avgScore =
            u.courseProgress.length > 0
              ? Math.round(
                  u.courseProgress.reduce((acc, p) => acc + p.score, 0) /
                    u.courseProgress.length,
                )
              : 0;
          const totalAttempts = u.courseProgress.reduce(
            (acc, p) => acc + ((p as any).attempts ?? 1),
            0,
          );

          // Determinar lección actual (primera no aprobada o la última si completó todas)
          let currentIdx = primaryCourse.lessons.findIndex((l) => {
            const p = progressMap.get(l.id);
            return !(p && p.completed && p.score >= effectivePassing);
          });
          if (currentIdx === -1) currentIdx = totalLessons - 1;
          const currentLesson = primaryCourse.lessons[currentIdx];

          const xp = u.diagnosticProfile?.xp ?? 0;
          const badges = Array.isArray(u.studentProfile?.badges)
            ? (u.studentProfile?.badges as unknown as StudentBadge[])
            : [];

          let status: 'Aprobado' | 'En Progreso' | 'Requiere Apoyo' = 'En Progreso';
          if (approved.length >= totalLessons && avgScore >= effectivePassing) {
            status = 'Aprobado';
          } else if (u.courseProgress.length > 0 && avgScore < effectivePassing) {
            status = 'Requiere Apoyo';
          }

          const lessonProgressByNumber = new Map<number, { score: number; completed: boolean }>();
          primaryCourse.lessons.forEach((l, idx) => {
            const p = progressMap.get(l.id);
            if (p) {
              lessonProgressByNumber.set(idx + 1, {
                score: p.score,
                completed: p.completed,
              });
            }
          });

          const termEvaluation = clsCalendar
            ? computeTermGrades(clsCalendar, lessonProgressByNumber)
            : null;
          const pacing = clsCalendar
            ? evaluateStudentPacing(clsCalendar, totalLessons, approved.length)
            : null;
          const finalLegalGrade =
            termEvaluation?.finalGrade ||
            convertPercentToLegalGrade(avgScore, activeScale, effectivePassing);

          return {
            userId: u.id,
            fullName: u.studentProfile?.fullName || u.name || u.email,
            nationalId: u.studentProfile?.nationalId || 'Sin registrar',
            age: u.studentProfile?.age ?? null,
            schoolYear: u.studentProfile?.schoolYear || cls.gradeLevel,
            section: u.studentProfile?.section || '—',
            institution: u.studentProfile?.institution || '—',
            guardianName: u.studentProfile?.guardianName || null,
            xp,
            streakDays: u.diagnosticProfile?.streakDays ?? 1,
            averageScore: avgScore,
            finalLegalGrade,
            termGrades: termEvaluation?.terms || [],
            pacing,
            approvedLessons: approved.length,
            totalLessons,
            currentLessonNumber: currentIdx + 1,
            currentLessonTitle: currentLesson?.title || 'Lección 1',
            totalAttempts,
            badges,
            rankTitle: computeRankTitle(approved.length, xp),
            status,
            lessonBreakdown: primaryCourse.lessons.map((l, idx) => {
              const p = progressMap.get(l.id);
              return {
                orderIndex: idx,
                lessonId: l.id,
                title: l.title,
                completed: Boolean(p?.completed && (p?.score ?? 0) >= effectivePassing),
                score: p?.score ?? null,
                attempts: (p as any)?.attempts ?? 0,
              };
            }),
          };
        });

        return {
          id: cls.id,
          code: cls.code,
          name: cls.name,
          gradeLevel: cls.gradeLevel,
          studentCount: students.length,
          calendar: clsCalendar,
          students,
        };
      }),
    );

    return results;
  }

  // ===== RANKING / CUADRO DE HONOR (Sin PII sensible) =====
  async getLeaderboard(scope: 'global' | 'classroom' = 'global', classroomId?: string) {
    const whereUser: any = {};
    if (scope === 'classroom' && classroomId) {
      const cls = await this.prisma.classroom.findUnique({ where: { id: classroomId } });
      if (!cls) return [];
      whereUser.OR = [{ classroomCode: cls.code }, { studentProfile: { classroomId: cls.id } }];
    }

    const users = await this.prisma.user.findMany({
      where: whereUser,
      take: 100,
      select: {
        id: true,
        name: true,
        diagnosticProfile: { select: { xp: true, streakDays: true } },
        studentProfile: {
          select: {
            fullName: true,
            schoolYear: true,
            institution: true,
            badges: true,
          },
        },
        courseProgress: {
          select: { completed: true, score: true },
        },
      },
    });

    const ranked = users
      .map((u) => {
        const xp = u.diagnosticProfile?.xp ?? 0;
        const approvedLessons = u.courseProgress.filter(
          (p) => p.completed && p.score >= PASSING_SCORE,
        ).length;
        const averageScore =
          u.courseProgress.length > 0
            ? Math.round(
                u.courseProgress.reduce((acc, p) => acc + p.score, 0) /
                  u.courseProgress.length,
              )
            : 0;
        const badges = Array.isArray(u.studentProfile?.badges)
          ? (u.studentProfile?.badges as unknown as StudentBadge[])
          : [];

        return {
          userId: u.id,
          displayName: u.studentProfile?.fullName || u.name || 'Estudiante MagIA',
          schoolYear: u.studentProfile?.schoolYear || 'General',
          institution: u.studentProfile?.institution || 'Academia MagIA-Control',
          xp,
          averageScore,
          approvedLessons,
          streakDays: u.diagnosticProfile?.streakDays ?? 1,
          badges,
          rankTitle: computeRankTitle(approvedLessons, xp),
        };
      })
      .filter((r) => r.xp > 0 || r.approvedLessons > 0)
      .sort((a, b) => b.xp - a.xp || b.averageScore - a.averageScore || b.approvedLessons - a.approvedLessons)
      .slice(0, 25)
      .map((entry, idx) => ({
        position: idx + 1,
        ...entry,
      }));

    return ranked;
  }

  private computeRecommendedTrack(dto: SaveDiagnosticDto): string {
    if (dto.audienceRole === 'teacher') return 'academia-docentes';
    if (dto.interests?.includes('fabricacion-3d')) return 'fabricacion-3d-materiales';
    if (
      dto.skillLevel === 'advanced' ||
      dto.interests?.includes('electromedicina') ||
      dto.interests?.includes('iot')
    ) {
      return 'iot-automatizacion-electromedicina';
    }
    if (
      dto.skillLevel === 'intermediate' ||
      dto.interests?.includes('robotica') ||
      dto.interests?.includes('microcontroladores')
    ) {
      return 'robotica-microcontroladores';
    }
    return 'electronica-basica';
  }

  async getUserAcademyState(userId: string, userRole: Role | string = Role.user) {
    const courses = await this.getCatalog(false);
    const primaryCourse = courses.find((c) => c.id === 'electronica-basica') || courses[0];
    const totalLessons = primaryCourse.lessons.length;

    const [profile, progress, studentProfile, activeCalendar, defaultPassing, maxLives] = await Promise.all([
      this.prisma.diagnosticProfile.findUnique({ where: { userId } }),
      this.prisma.courseProgress.findMany({
        where: { userId },
        orderBy: { completedAt: 'desc' },
      }),
      this.prisma.studentProfile
        ? this.prisma.studentProfile
            .findUnique({
              where: { userId },
              include: { classroom: { select: { id: true, code: true, name: true, gradeLevel: true } } },
            })
            .catch(() => null)
        : Promise.resolve(null),
      this.calendar.resolveCalendarForUser(userId, totalLessons),
      this.getDefaultPassingPercent(),
      this.getMaxLives(),
    ]);

    const effectivePassing = activeCalendar?.passingPercent ?? defaultPassing;
    const approved = progress.filter((p) => p.completed && p.score >= effectivePassing);
    const ebApproved = progress.filter(
      (p) => p.courseId === 'electronica-basica' && p.completed && p.score >= effectivePassing,
    );
    const averageScore =
      progress.length > 0
        ? Math.round(progress.reduce((acc, p) => acc + p.score, 0) / progress.length)
        : 0;
    const totalXp = profile?.xp || progress.reduce((acc, p) => acc + p.xpEarned, 0);
    const badges = Array.isArray(studentProfile?.badges)
      ? (studentProfile?.badges as unknown as StudentBadge[])
      : [];

    const lessonProgressByNumber = new Map<number, { score: number; completed: boolean }>();
    primaryCourse.lessons.forEach((l, idx) => {
      const p = progress.find((item) => item.courseId === 'electronica-basica' && item.lessonId === l.id);
      if (p) {
        lessonProgressByNumber.set(idx + 1, { score: p.score, completed: p.completed });
      }
    });

    const pacing = activeCalendar
      ? evaluateStudentPacing(activeCalendar, totalLessons, ebApproved.length)
      : null;
    const termEvaluation = activeCalendar
      ? computeTermGrades(activeCalendar, lessonProgressByNumber)
      : null;

    const isSupervisor = this.analyticsService
      ? await this.analyticsService.isUserSupervisor(userId, userRole)
      : userRole === Role.admin || userRole === Role.institution;
    const levelAccess = computeProgressiveAccessFromData({
      courses,
      progress,
      passingPercent: effectivePassing,
      isSupervisor,
    });

    return {
      profile,
      studentProfile,
      progress,
      badges,
      completedCount: approved.length,
      totalXp,
      passingPercent: effectivePassing,
      maxLives,
      calendar: activeCalendar,
      pacing,
      termGrades: termEvaluation?.terms || [],
      finalLegalGrade:
        termEvaluation?.finalGrade ||
        convertPercentToLegalGrade(
          averageScore,
          activeCalendar?.gradingScale || 'PERCENT_100',
          effectivePassing,
        ),
      levelAccess,
      stats: {
        averageScore,
        approvedCount: approved.length,
        streakDays: profile?.streakDays ?? 1,
        rankTitle: computeRankTitle(approved.length, totalXp),
      },
    };
  }

  async saveDiagnostic(userId: string, dto: SaveDiagnosticDto) {
    const recommendedTrack = this.computeRecommendedTrack(dto);

    const profile = await this.prisma.diagnosticProfile.upsert({
      where: { userId },
      update: {
        audienceRole: dto.audienceRole,
        ageGroup: dto.ageGroup,
        skillLevel: dto.skillLevel,
        interests: dto.interests || [],
        recommendedTrack,
        lastActiveAt: new Date(),
      },
      create: {
        userId,
        audienceRole: dto.audienceRole,
        ageGroup: dto.ageGroup,
        skillLevel: dto.skillLevel,
        interests: dto.interests || [],
        recommendedTrack,
        xp: 25,
        streakDays: 1,
        hearts: 5,
      },
    });

    return {
      profile,
      recommendedCourse: await this.getCourseById(recommendedTrack),
    };
  }

  private async evaluateAndAwardBadges(
    userId: string,
    courseId: string,
    lessonIndex: number,
    score: number,
    streakDays: number,
  ): Promise<{ newBadges: StudentBadge[]; allBadges: StudentBadge[] }> {
    let existingBadges: StudentBadge[] = [];
    let hasStudentProfile = false;

    if (this.prisma.studentProfile?.findUnique) {
      try {
        const sp = await this.prisma.studentProfile.findUnique({ where: { userId } });
        if (sp) {
          hasStudentProfile = true;
          if (Array.isArray(sp.badges)) {
            existingBadges = sp.badges as unknown as StudentBadge[];
          }
        }
      } catch {
        // continuar sin bloquear si tabla aún no está lista
      }
    }

    let approvedInCourse = 1;
    if (this.prisma.courseProgress?.findMany) {
      try {
        const allCourseProgress = await this.prisma.courseProgress.findMany({
          where: { userId, courseId },
        });
        approvedInCourse = allCourseProgress.filter(
          (p) => p.completed && p.score >= PASSING_SCORE,
        ).length;
      } catch {
        approvedInCourse = lessonIndex + 1;
      }
    }

    const ownedIds = new Set(existingBadges.map((b) => b.id));
    const candidates: string[] = [];

    if (lessonIndex === 0 && score >= PASSING_SCORE) candidates.push('FIRST_SPARK');
    if (score === 100) candidates.push('PERFECT_SCORE');
    if (streakDays >= 3 || approvedInCourse >= 3) candidates.push('STREAK_3');
    if (approvedInCourse >= 6) candidates.push('CIRCUIT_MASTER');
    if (approvedInCourse >= 12) candidates.push('GRADUATE_ENGINEER');

    const nowIso = new Date().toISOString();
    const newBadges: StudentBadge[] = [];
    for (const id of candidates) {
      if (!ownedIds.has(id) && BADGE_CATALOG[id]) {
        const badge: StudentBadge = { ...BADGE_CATALOG[id], awardedAt: nowIso };
        newBadges.push(badge);
        existingBadges.push(badge);
        ownedIds.add(id);
      }
    }

    if (hasStudentProfile && newBadges.length > 0 && this.prisma.studentProfile?.update) {
      await this.prisma.studentProfile
        .update({
          where: { userId },
          data: { badges: existingBadges as any },
        })
        .catch(() => {});
    }

    return { newBadges, allBadges: existingBadges };
  }

  async completeLesson(userId: string, dto: CompleteLessonDto, userRole: Role | string = Role.user) {
    const course = await this.getCourseById(dto.courseId);
    const lessonIndex = course.lessons.findIndex((l) => l.id === dto.lessonId);
    const lesson = lessonIndex >= 0 ? course.lessons[lessonIndex] : null;
    if (!lesson) {
      throw new NotFoundException('Lección no encontrada');
    }

    // Resolver calendario institucional si el estudiante pertenece a un aula/colegio configurado;
    // para estudiantes independientes se usa el valor dinámico en SystemSetting (default 70%).
    const [activeCalendar, defaultPassing, baseLessonXp, maxLives] = await Promise.all([
      this.calendar.resolveCalendarForUser(userId, course.lessons.length),
      this.getDefaultPassingPercent(),
      this.getBaseLessonXp(),
      this.getMaxLives(),
    ]);
    const effectivePassing = activeCalendar?.passingPercent ?? defaultPassing;
    const effectiveLessonXp = baseLessonXp !== 60 ? baseLessonXp : lesson.xpReward || baseLessonXp;

    // ACCESO PROGRESIVO POR NIVEL (Principiante -> Intermedio -> Avanzado):
    // Impide a estudiantes completar cursos de niveles superiores antes de desbloquear el nivel previo
    if (this.prisma.courseProgress?.findMany) {
      const [allCourses, allUserProgress, isSupervisor] = await Promise.all([
        this.getCatalog(false),
        this.prisma.courseProgress.findMany({
          where: { userId },
          select: { courseId: true, lessonId: true, completed: true, score: true },
        }),
        this.analyticsService
          ? this.analyticsService.isUserSupervisor(userId, userRole)
          : Promise.resolve(userRole === Role.admin || userRole === Role.institution),
      ]);
      const levelAccess = computeProgressiveAccessFromData({
        courses: allCourses,
        progress: allUserProgress,
        passingPercent: effectivePassing,
        isSupervisor,
      });
      const courseLock = levelAccess.courseLocks[dto.courseId];
      if (courseLock?.locked) {
        throw new ForbiddenException(
          courseLock.reason ||
            `Nivel bloqueado: completa primero el nivel anterior antes de avanzar a ${courseLock.level}.`,
        );
      }
    }

    // PROGRESIÓN SECUENCIAL ESTRICTA:
    // Impide completar la lección N si la lección N-1 no fue aprobada con >= effectivePassing
    if (lessonIndex > 0) {
      const prevLesson = course.lessons[lessonIndex - 1];
      const prevProgress = await this.prisma.courseProgress.findUnique({
        where: {
          userId_courseId_lessonId: {
            userId,
            courseId: dto.courseId,
            lessonId: prevLesson.id,
          },
        },
      });
      if (!prevProgress || !prevProgress.completed || prevProgress.score < effectivePassing) {
        throw new ForbiddenException(
          `Lección bloqueada: primero debes aprobar la Lección ${lessonIndex} ("${prevLesson.title}") con al menos ${effectivePassing}% para continuar.`,
        );
      }
    }

    const existing = await this.prisma.courseProgress.findUnique({
      where: {
        userId_courseId_lessonId: {
          userId,
          courseId: dto.courseId,
          lessonId: dto.lessonId,
        },
      },
    });

    const passed = dto.score >= effectivePassing;
    const alreadyApproved = Boolean(existing?.completed && (existing?.score ?? 0) >= effectivePassing);
    const xpEarned = !passed ? 0 : alreadyApproved ? 15 : effectiveLessonXp;

    const progress = await this.prisma.courseProgress.upsert({
      where: {
        userId_courseId_lessonId: {
          userId,
          courseId: dto.courseId,
          lessonId: dto.lessonId,
        },
      },
      update: {
        completed: alreadyApproved || passed,
        score: Math.max(existing?.score || 0, dto.score),
        attempts: { increment: 1 },
        completedAt: new Date(),
      },
      create: {
        userId,
        courseId: dto.courseId,
        lessonId: dto.lessonId,
        completed: passed,
        score: dto.score,
        attempts: 1,
        xpEarned: passed ? effectiveLessonXp : 0,
      },
    });

    const profile = await this.prisma.diagnosticProfile.upsert({
      where: { userId },
      update: {
        ...(xpEarned > 0 ? { xp: { increment: xpEarned } } : {}),
        lastActiveAt: new Date(),
      },
      create: {
        userId,
        xp: xpEarned,
        streakDays: 1,
        hearts: maxLives,
        recommendedTrack: dto.courseId,
      },
    });

    const { newBadges, allBadges } = passed
      ? await this.evaluateAndAwardBadges(
          userId,
          dto.courseId,
          lessonIndex,
          dto.score,
          profile?.streakDays ?? 1,
        )
      : { newBadges: [], allBadges: [] };

    const legalGrade = convertPercentToLegalGrade(
      dto.score,
      activeCalendar?.gradingScale || 'PERCENT_100',
      effectivePassing,
    );

    return {
      passed,
      passingScore: effectivePassing,
      legalGrade,
      progress,
      profile,
      xpAwarded: xpEarned,
      newBadges,
      allBadges,
      praiseMessage: buildPraiseMessage(
        passed,
        dto.score,
        lesson.title,
        newBadges,
        effectivePassing,
      ),
    };
  }
}
