import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ACADEMY_COURSES } from './academy.catalog';
import {
  AcademicCalendarService,
  computeTermGrades,
  convertPercentToLegalGrade,
  evaluateStudentPacing,
} from './academic-calendar.service';

export type ProgressiveLevelName = 'Principiante' | 'Intermedio' | 'Avanzado';

const LEVEL_ORDER: ProgressiveLevelName[] = ['Principiante', 'Intermedio', 'Avanzado'];
const UNLOCK_THRESHOLD_RATIO = 0.6; // 60% del nivel previo (o 1 curso completo del nivel previo)

export interface CourseLikeForAnalytics {
  id: string;
  title: string;
  audience: string;
  level: string;
  lessons: Array<{
    id: string;
    title: string;
    xpReward?: number;
    labType?: string | null;
  }>;
}

export interface ReviewRecommendation {
  courseId: string;
  courseTitle: string;
  courseLevel: string;
  lessonId: string;
  lessonTitle: string;
  priority: 'high' | 'medium' | 'low';
  score: number | null;
  attempts: number;
  reason: string;
  actionUrl: string;
  hasLab: boolean;
}

export interface ProgressiveLevelSummary {
  level: ProgressiveLevelName;
  unlocked: boolean;
  approvedLessons: number;
  totalLessons: number;
  percent: number;
  requirementText: string | null;
}

export interface ProgressiveAccessResult {
  isSupervisor: boolean;
  currentLevel: ProgressiveLevelName;
  maxUnlockedLevel: ProgressiveLevelName;
  unlockedLevels: ProgressiveLevelName[];
  levels: ProgressiveLevelSummary[];
  courseLocks: Record<string, { locked: boolean; level: string; reason: string | null }>;
}

export function normalizeProgressiveLevel(rawLevel: string): ProgressiveLevelName | null {
  const clean = (rawLevel || '').trim().toLowerCase();
  if (clean.includes('principiante') || clean.includes('beginner')) return 'Principiante';
  if (clean.includes('intermedio') || clean.includes('intermediate')) return 'Intermedio';
  if (clean.includes('avanzado') || clean.includes('advanced')) return 'Avanzado';
  return null;
}

export function computeProgressiveAccessFromData(params: {
  courses: CourseLikeForAnalytics[];
  progress: Array<{ courseId: string; lessonId: string; completed: boolean; score: number }>;
  passingPercent: number;
  isSupervisor: boolean;
}): ProgressiveAccessResult {
  const { courses, progress, passingPercent, isSupervisor } = params;

  const approvedSet = new Set<string>();
  for (const p of progress) {
    if (p.completed && p.score >= passingPercent) {
      approvedSet.add(`${p.courseId}:${p.lessonId}`);
    }
  }

  const studentCourses = courses.filter(
    (c) => c.audience === 'student' && normalizeProgressiveLevel(c.level) !== null,
  );

  const levelStats = new Map<
    ProgressiveLevelName,
    { total: number; approved: number; completedAnyCourse: boolean }
  >();
  for (const lvl of LEVEL_ORDER) {
    levelStats.set(lvl, { total: 0, approved: 0, completedAnyCourse: false });
  }

  for (const course of studentCourses) {
    const lvl = normalizeProgressiveLevel(course.level);
    if (!lvl) continue;
    const bucket = levelStats.get(lvl)!;
    const totalInCourse = course.lessons.length;
    const approvedInCourse = course.lessons.filter((l) =>
      approvedSet.has(`${course.id}:${l.id}`),
    ).length;
    bucket.total += totalInCourse;
    bucket.approved += approvedInCourse;
    if (totalInCourse > 0 && approvedInCourse >= totalInCourse) {
      bucket.completedAnyCourse = true;
    }
  }

  const unlockedSet = new Set<ProgressiveLevelName>(['Principiante']);
  const levels: ProgressiveLevelSummary[] = [];

  for (let i = 0; i < LEVEL_ORDER.length; i++) {
    const lvl = LEVEL_ORDER[i];
    const stat = levelStats.get(lvl)!;
    const pct = stat.total > 0 ? Math.round((stat.approved / stat.total) * 100) : 0;

    let unlocked = isSupervisor || i === 0;
    let requirementText: string | null = null;

    if (!unlocked && i > 0) {
      const prevLvl = LEVEL_ORDER[i - 1];
      const prevStat = levelStats.get(prevLvl)!;
      const neededLessons = Math.max(1, Math.ceil(prevStat.total * UNLOCK_THRESHOLD_RATIO));
      const prevCleared =
        prevStat.total === 0 ||
        prevStat.completedAnyCourse ||
        prevStat.approved >= neededLessons;
      unlocked = prevCleared;
      if (!unlocked) {
        const missing = Math.max(1, neededLessons - prevStat.approved);
        requirementText = `Aprueba al menos ${neededLessons} lecciones de nivel ${prevLvl} (te faltan ${missing}) o completa 1 curso ${prevLvl} con ≥ ${passingPercent}% para desbloquear ${lvl}.`;
      }
    }

    if (unlocked) unlockedSet.add(lvl);
    levels.push({
      level: lvl,
      unlocked,
      approvedLessons: stat.approved,
      totalLessons: stat.total,
      percent: pct,
      requirementText,
    });
  }

  const unlockedLevels = LEVEL_ORDER.filter((l) => unlockedSet.has(l));
  const maxUnlockedLevel = unlockedLevels[unlockedLevels.length - 1] || 'Principiante';

  // Nivel actual: el primer nivel desbloqueado que aún tiene lecciones pendientes
  const activeLevel =
    levels.find((l) => l.unlocked && l.totalLessons > 0 && l.approvedLessons < l.totalLessons)
      ?.level || maxUnlockedLevel;

  const courseLocks: Record<string, { locked: boolean; level: string; reason: string | null }> = {};
  for (const course of courses) {
    const lvl = normalizeProgressiveLevel(course.level);
    if (!lvl || course.audience !== 'student' || isSupervisor) {
      courseLocks[course.id] = { locked: false, level: course.level, reason: null };
      continue;
    }
    const lvlInfo = levels.find((x) => x.level === lvl);
    const locked = Boolean(lvlInfo && !lvlInfo.unlocked);
    courseLocks[course.id] = {
      locked,
      level: lvl,
      reason: locked ? lvlInfo?.requirementText || `Requiere completar el nivel anterior.` : null,
    };
  }

  return {
    isSupervisor,
    currentLevel: activeLevel,
    maxUnlockedLevel,
    unlockedLevels,
    levels,
    courseLocks,
  };
}

@Injectable()
export class StudentAnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calendar: AcademicCalendarService,
  ) {}

  private async loadCoursesForAnalytics(): Promise<CourseLikeForAnalytics[]> {
    try {
      const dbCourses = await this.prisma.course.findMany({
        where: { isPublished: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          lessons: {
            orderBy: { sortOrder: 'asc' },
            select: { id: true, title: true, xpReward: true, labType: true },
          },
        },
      });
      if (dbCourses.length > 0) {
        return dbCourses;
      }
    } catch {
      // Fallback al catálogo estático
    }
    return ACADEMY_COURSES.map((c) => ({
      id: c.id,
      title: c.title,
      audience: c.audience,
      level: c.level,
      lessons: c.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        xpReward: l.xpReward,
        labType: l.labType || null,
      })),
    }));
  }

  async isUserSupervisor(userId: string, userRole?: Role | string): Promise<boolean> {
    if (userRole === Role.admin || userRole === Role.institution) return true;
    if (!this.prisma.classroom?.count) return false;
    try {
      const ownedClassrooms = await this.prisma.classroom.count({
        where: { teacherId: userId },
      });
      return ownedClassrooms > 0;
    } catch {
      return false;
    }
  }

  async evaluateUserProgressiveAccess(
    userId: string,
    userRole: Role | string = Role.user,
    passingPercent = 70,
    preloadedCourses?: CourseLikeForAnalytics[],
    preloadedProgress?: Array<{ courseId: string; lessonId: string; completed: boolean; score: number }>,
  ): Promise<ProgressiveAccessResult> {
    const [courses, progress, isSupervisor] = await Promise.all([
      preloadedCourses ? Promise.resolve(preloadedCourses) : this.loadCoursesForAnalytics(),
      preloadedProgress
        ? Promise.resolve(preloadedProgress)
        : this.prisma.courseProgress.findMany({
            where: { userId },
            select: { courseId: true, lessonId: true, completed: true, score: true },
          }),
      this.isUserSupervisor(userId, userRole),
    ]);

    return computeProgressiveAccessFromData({
      courses,
      progress,
      passingPercent,
      isSupervisor,
    });
  }

  async assertCourseLevelAccess(
    userId: string,
    userRole: Role | string,
    courseId: string,
    passingPercent = 70,
  ): Promise<void> {
    const access = await this.evaluateUserProgressiveAccess(userId, userRole, passingPercent);
    const lock = access.courseLocks[courseId];
    if (lock?.locked) {
      throw new ForbiddenException(
        lock.reason ||
          `Acceso progresivo bloqueado: completa primero el nivel anterior antes de cursar nivel ${lock.level}.`,
      );
    }
  }

  /**
   * Verificación estricta Anti-IDOR para consultar estadísticas de un alumno.
   */
  async assertCanViewStudentAnalytics(
    requesterId: string,
    requesterRole: Role | string,
    targetStudentId: string,
  ): Promise<void> {
    if (requesterId === targetStudentId || requesterRole === Role.admin) {
      return;
    }

    // 1. Colegio / Institución: solo alumnos pertenecientes a su misma Organization
    if (requesterRole === Role.institution) {
      const [requesterUser, targetUser] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: requesterId },
          select: { organizationId: true },
        }),
        this.prisma.user.findUnique({
          where: { id: targetStudentId },
          select: { organizationId: true },
        }),
      ]);
      if (
        requesterUser?.organizationId &&
        targetUser?.organizationId &&
        requesterUser.organizationId === targetUser.organizationId
      ) {
        return;
      }
      throw new ForbiddenException(
        'Acceso denegado: este estudiante no pertenece a tu institución educativa.',
      );
    }

    // 2. Padre / Representante: requiere vínculo verificado en GuardianStudentLink
    if (requesterRole === Role.guardian) {
      const link = await this.prisma.guardianStudentLink.findUnique({
        where: {
          guardianId_studentId: {
            guardianId: requesterId,
            studentId: targetStudentId,
          },
        },
      });
      if (link && link.verified) {
        return;
      }
      throw new ForbiddenException(
        'Acceso denegado: no tienes un vínculo verificado como representante de este alumno.',
      );
    }

    // 3. Docente autorizado: el estudiante debe pertenecer a un aula donde teacherId === requesterId
    const studentProfile = await this.prisma.studentProfile
      .findUnique({
        where: { userId: targetStudentId },
        include: { classroom: { select: { teacherId: true } } },
      })
      .catch(() => null);

    if (studentProfile?.classroom?.teacherId === requesterId) {
      return;
    }

    throw new ForbiddenException(
      'Acceso denegado: no tienes permisos para consultar las estadísticas de este estudiante.',
    );
  }

  async getStudentAnalytics(
    requesterId: string,
    requesterRole: Role | string,
    targetStudentId: string,
  ) {
    await this.assertCanViewStudentAnalytics(requesterId, requesterRole, targetStudentId);

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetStudentId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
        organization: { select: { id: true, name: true, planName: true } },
      },
    });
    if (!targetUser) {
      throw new NotFoundException('Estudiante no encontrado');
    }

    const courses = await this.loadCoursesForAnalytics();
    const primaryCourse = courses.find((c) => c.id === 'electronica-basica') || courses[0];

    const [profile, progress, studentProfile, activeCalendar] = await Promise.all([
      this.prisma.diagnosticProfile.findUnique({ where: { userId: targetStudentId } }),
      this.prisma.courseProgress.findMany({
        where: { userId: targetStudentId },
        orderBy: { completedAt: 'desc' },
      }),
      this.prisma.studentProfile
        .findUnique({
          where: { userId: targetStudentId },
          include: { classroom: { select: { id: true, code: true, name: true, gradeLevel: true } } },
        })
        .catch(() => null),
      this.calendar.resolveCalendarForUser(targetStudentId, primaryCourse?.lessons.length || 12),
    ]);

    const effectivePassing = activeCalendar?.passingPercent ?? 70;
    const progressMap = new Map<string, (typeof progress)[number]>();
    for (const p of progress) {
      progressMap.set(`${p.courseId}:${p.lessonId}`, p);
    }

    const levelAccess = await this.evaluateUserProgressiveAccess(
      targetStudentId,
      targetUser.role,
      effectivePassing,
      courses,
      progress,
    );

    const reviewRecommendations: ReviewRecommendation[] = [];
    const courseBreakdown = courses
      .filter((c) => c.audience === 'student')
      .map((course) => {
        const lessonsDetail = course.lessons.map((lesson, idx) => {
          const p = progressMap.get(`${course.id}:${lesson.id}`);
          const approved = Boolean(p && p.completed && p.score >= effectivePassing);
          const status: 'approved' | 'needs_review' | 'pending' = approved
            ? 'approved'
            : p
              ? 'needs_review'
              : 'pending';

          // Detección de temas con bajo dominio o múltiples intentos para recomendaciones de repaso
          if (p && (!p.completed || p.score < effectivePassing)) {
            reviewRecommendations.push({
              courseId: course.id,
              courseTitle: course.title,
              courseLevel: course.level,
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              priority: 'high',
              score: p.score,
              attempts: p.attempts,
              reason: `Puntaje de ${p.score}% (mínimo aprobatorio ${effectivePassing}%). Repasa la teoría y el laboratorio antes de reintentar.`,
              actionUrl: `/cursos/${course.id}/leccion/${lesson.id}`,
              hasLab: Boolean(lesson.labType),
            });
          } else if (p && approved && (p.score < 85 || p.attempts >= 2)) {
            reviewRecommendations.push({
              courseId: course.id,
              courseTitle: course.title,
              courseLevel: course.level,
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              priority: 'medium',
              score: p.score,
              attempts: p.attempts,
              reason:
                p.score < 85
                  ? `Aprobado con margen justo (${p.score}%). Un repaso rápido afianzará el tema.`
                  : `Requirió ${p.attempts} intentos para aprobar (${p.score}%). Recomendado repasar para consolidar.`,
              actionUrl: `/cursos/${course.id}/leccion/${lesson.id}`,
              hasLab: Boolean(lesson.labType),
            });
          }

          return {
            lessonId: lesson.id,
            order: idx + 1,
            title: lesson.title,
            status,
            score: p?.score ?? null,
            attempts: p?.attempts ?? 0,
            xpEarned: p?.xpEarned ?? 0,
            completedAt: p?.completedAt ?? null,
          };
        });

        const approvedCount = lessonsDetail.filter((l) => l.status === 'approved').length;
        const attempted = lessonsDetail.filter((l) => l.score !== null);
        const courseAvg =
          attempted.length > 0
            ? Math.round(attempted.reduce((acc, l) => acc + (l.score || 0), 0) / attempted.length)
            : 0;
        const totalAttempts = lessonsDetail.reduce((acc, l) => acc + l.attempts, 0);
        const xpEarned = lessonsDetail.reduce((acc, l) => acc + l.xpEarned, 0);
        const percent =
          course.lessons.length > 0
            ? Math.round((approvedCount / course.lessons.length) * 100)
            : 0;

        // Sugerir próxima lección pendiente del nivel activo si aún no hay recomendaciones de alta prioridad
        const isUnlocked = !levelAccess.courseLocks[course.id]?.locked;
        if (isUnlocked && approvedCount < course.lessons.length) {
          const nextPending = lessonsDetail.find((l) => l.status === 'pending');
          if (nextPending) {
            reviewRecommendations.push({
              courseId: course.id,
              courseTitle: course.title,
              courseLevel: course.level,
              lessonId: nextPending.lessonId,
              lessonTitle: nextPending.title,
              priority: 'low',
              score: null,
              attempts: 0,
              reason: `Siguiente tema recomendado en tu nivel ${course.level} para seguir avanzando.`,
              actionUrl: `/cursos/${course.id}/leccion/${nextPending.lessonId}`,
              hasLab: Boolean(course.lessons.find((x) => x.id === nextPending.lessonId)?.labType),
            });
          }
        }

        return {
          courseId: course.id,
          title: course.title,
          level: course.level,
          locked: !isUnlocked,
          lockReason: levelAccess.courseLocks[course.id]?.reason || null,
          approvedCount,
          totalLessons: course.lessons.length,
          percent,
          averageScore: courseAvg,
          totalAttempts,
          xpEarned,
          lessons: lessonsDetail,
        };
      });

    // Ordenar recomendaciones: high -> medium -> low (máximo 8 accionables)
    const priorityRank = { high: 0, medium: 1, low: 2 };
    reviewRecommendations.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);

    const approvedAll = progress.filter((p) => p.completed && p.score >= effectivePassing);
    const totalAttempts = progress.reduce((acc, p) => acc + p.attempts, 0);
    const averageScore =
      progress.length > 0
        ? Math.round(progress.reduce((acc, p) => acc + p.score, 0) / progress.length)
        : 0;
    const totalXp = profile?.xp || progress.reduce((acc, p) => acc + p.xpEarned, 0);

    // Evaluación de calendario escolar / cortes si aplica
    const ebApprovedCount = progress.filter(
      (p) => p.courseId === 'electronica-basica' && p.completed && p.score >= effectivePassing,
    ).length;
    const lessonProgressByNumber = new Map<number, { score: number; completed: boolean }>();
    (primaryCourse?.lessons || []).forEach((l, idx) => {
      const p = progressMap.get(`${primaryCourse.id}:${l.id}`);
      if (p) lessonProgressByNumber.set(idx + 1, { score: p.score, completed: p.completed });
    });

    const pacing = activeCalendar
      ? evaluateStudentPacing(activeCalendar, primaryCourse?.lessons.length || 12, ebApprovedCount)
      : null;
    const termEvaluation = activeCalendar
      ? computeTermGrades(activeCalendar, lessonProgressByNumber)
      : null;

    return {
      student: {
        userId: targetUser.id,
        name: studentProfile?.fullName || targetUser.name || targetUser.email,
        email: targetUser.email,
        schoolYear: studentProfile?.schoolYear || null,
        section: studentProfile?.section || null,
        institution: studentProfile?.institution || targetUser.organization?.name || null,
        classroom: studentProfile?.classroom || null,
        organization: targetUser.organization || null,
      },
      summary: {
        totalXp,
        streakDays: profile?.streakDays ?? 1,
        averageScore,
        approvedLessons: approvedAll.length,
        totalAttempts,
        passingPercent: effectivePassing,
        weakTopicsCount: reviewRecommendations.filter((r) => r.priority !== 'low').length,
      },
      calendar: activeCalendar
        ? {
            name: activeCalendar.name,
            gradingScale: activeCalendar.gradingScale,
            pacing,
            termGrades: termEvaluation?.terms || [],
            finalLegalGrade:
              termEvaluation?.finalGrade ||
              convertPercentToLegalGrade(averageScore, activeCalendar.gradingScale, effectivePassing),
          }
        : null,
      levelAccess,
      courseBreakdown,
      reviewRecommendations: reviewRecommendations.slice(0, 8),
    };
  }

  /**
   * Analítica institucional (Colegio / Institución) con aislamiento estricto por organizationId.
   */
  async getInstitutionAnalytics(
    requesterId: string,
    requesterRole: Role | string,
    filters: {
      organizationId?: string;
      courseId?: string;
      classroomId?: string;
      grade?: string;
      section?: string;
      studentId?: string;
    } = {},
  ) {
    if (requesterRole !== Role.institution && requesterRole !== Role.admin) {
      throw new ForbiddenException(
        'Acceso denegado: este panel es exclusivo para cuentas de Colegio/Institución o Administrador.',
      );
    }

    let resolvedOrgId = filters.organizationId;
    if (requesterRole === Role.institution) {
      const reqUser = await this.prisma.user.findUnique({
        where: { id: requesterId },
        select: { organizationId: true },
      });
      if (!reqUser?.organizationId) {
        throw new ForbiddenException(
          'Tu cuenta institucional aún no tiene una organización/colegio asignado.',
        );
      }
      resolvedOrgId = reqUser.organizationId;
    }

    if (!resolvedOrgId) {
      const firstOrg = await this.prisma.organization.findFirst({ orderBy: { createdAt: 'desc' } });
      if (!firstOrg) {
        return {
          organization: null,
          summary: { totalStudents: 0, averageScore: 0, totalApprovedLessons: 0, studentsNeedingReview: 0 },
          filters: { courses: [], classrooms: [], grades: [], sections: [] },
          students: [],
        };
      }
      resolvedOrgId = firstOrg.id;
    }

    const organization = await this.prisma.organization.findUnique({
      where: { id: resolvedOrgId },
      include: {
        users: {
          where: { role: Role.user },
          select: {
            id: true,
            name: true,
            email: true,
            diagnosticProfile: { select: { xp: true, streakDays: true } },
            studentProfile: {
              include: { classroom: { select: { id: true, code: true, name: true, gradeLevel: true } } },
            },
            courseProgress: true,
          },
        },
      },
    });
    if (!organization) {
      throw new NotFoundException('Institución/Colegio no encontrado');
    }

    const courses = await this.loadCoursesForAnalytics();
    const passingPercent = 70;

    const allStudents = organization.users.map((u) => {
      const filteredProgress = filters.courseId
        ? u.courseProgress.filter((p) => p.courseId === filters.courseId)
        : u.courseProgress;
      const approved = filteredProgress.filter((p) => p.completed && p.score >= passingPercent);
      const needsReview = filteredProgress.filter((p) => !p.completed || p.score < 80);
      const avgScore =
        filteredProgress.length > 0
          ? Math.round(
              filteredProgress.reduce((acc, p) => acc + p.score, 0) / filteredProgress.length,
            )
          : 0;
      return {
        userId: u.id,
        name: u.studentProfile?.fullName || u.name || u.email,
        email: u.email,
        schoolYear: u.studentProfile?.schoolYear || 'Sin grado',
        section: u.studentProfile?.section || 'Sin sección',
        classroomId: u.studentProfile?.classroom?.id || null,
        classroomName: u.studentProfile?.classroom?.name || 'Sin aula',
        totalXp: u.diagnosticProfile?.xp || filteredProgress.reduce((a, p) => a + p.xpEarned, 0),
        streakDays: u.diagnosticProfile?.streakDays ?? 1,
        approvedLessons: approved.length,
        totalAttempts: filteredProgress.reduce((a, p) => a + p.attempts, 0),
        averageScore: avgScore,
        weakTopicsCount: needsReview.length,
      };
    });

    const filteredStudents = allStudents.filter((s) => {
      if (filters.classroomId && s.classroomId !== filters.classroomId) return false;
      if (filters.grade && s.schoolYear !== filters.grade) return false;
      if (filters.section && s.section !== filters.section) return false;
      if (filters.studentId && s.userId !== filters.studentId) return false;
      return true;
    });

    const avgGlobal =
      filteredStudents.length > 0
        ? Math.round(
            filteredStudents.reduce((acc, s) => acc + s.averageScore, 0) / filteredStudents.length,
          )
        : 0;

    const classroomsMap = new Map<string, string>();
    const gradesSet = new Set<string>();
    const sectionsSet = new Set<string>();
    for (const s of allStudents) {
      if (s.classroomId) classroomsMap.set(s.classroomId, s.classroomName);
      if (s.schoolYear) gradesSet.add(s.schoolYear);
      if (s.section) sectionsSet.add(s.section);
    }

    return {
      organization: {
        id: organization.id,
        name: organization.name,
        planName: organization.planName,
        maxSeats: organization.maxSeats,
        usedSeats: Math.max(organization.usedSeats, allStudents.length),
        availableSeats: Math.max(0, organization.maxSeats - Math.max(organization.usedSeats, allStudents.length)),
        status: organization.status,
        expiresAt: organization.expiresAt,
      },
      summary: {
        totalStudents: filteredStudents.length,
        averageScore: avgGlobal,
        totalApprovedLessons: filteredStudents.reduce((acc, s) => acc + s.approvedLessons, 0),
        studentsNeedingReview: filteredStudents.filter((s) => s.weakTopicsCount > 0).length,
      },
      filters: {
        courses: courses
          .filter((c) => c.audience === 'student')
          .map((c) => ({ id: c.id, title: c.title, level: c.level })),
        classrooms: Array.from(classroomsMap.entries()).map(([id, name]) => ({ id, name })),
        grades: Array.from(gradesSet),
        sections: Array.from(sectionsSet),
      },
      students: filteredStudents,
    };
  }

  /**
   * Analítica para Padre / Representante (solo sus estudiantes con vínculo verificado).
   */
  async getGuardianAnalytics(requesterId: string, requesterRole: Role | string) {
    if (requesterRole !== Role.guardian && requesterRole !== Role.admin) {
      throw new ForbiddenException(
        'Acceso denegado: este panel es exclusivo para cuentas de Padre/Representante o Administrador.',
      );
    }

    const links = await this.prisma.guardianStudentLink.findMany({
      where: { guardianId: requesterId, verified: true },
      orderBy: { createdAt: 'desc' },
    });

    const students = await Promise.all(
      links.map(async (lnk) => {
        const analytics = await this.getStudentAnalytics(requesterId, requesterRole, lnk.studentId);
        return {
          linkId: lnk.id,
          relationship: lnk.relationship,
          verified: lnk.verified,
          ...analytics,
        };
      }),
    );

    return {
      guardianId: requesterId,
      totalLinkedStudents: students.length,
      students,
    };
  }

  /**
   * Vinculación segura de Representante <-> Alumno:
   * - Admin puede vincular por guardianId + studentId.
   * - Representante debe verificar correo del alumno + cédula/ID oficial (StudentProfile.nationalId).
   */
  async linkGuardianToStudent(
    requesterId: string,
    requesterRole: Role | string,
    dto: {
      guardianId?: string;
      studentId?: string;
      studentEmail?: string;
      nationalId?: string;
      relationship?: string;
    },
  ) {
    if (requesterRole !== Role.guardian && requesterRole !== Role.admin) {
      throw new ForbiddenException('Solo un Representante o Administrador puede crear vínculos familiares.');
    }

    let targetGuardianId = requesterId;
    let targetStudentId = dto.studentId;

    if (requesterRole === Role.admin) {
      if (!dto.guardianId || !dto.studentId) {
        throw new BadRequestException('Admin debe indicar guardianId y studentId para crear el vínculo.');
      }
      targetGuardianId = dto.guardianId;
      targetStudentId = dto.studentId;
    } else {
      const email = (dto.studentEmail || '').trim().toLowerCase();
      const natId = (dto.nationalId || '').trim();
      if (!email || !natId) {
        throw new BadRequestException(
          'Por seguridad, debes ingresar el correo del alumno y su número de documento/cédula registrado en su ficha.',
        );
      }
      const student = await this.prisma.user.findUnique({
        where: { email },
        include: { studentProfile: true },
      });
      if (!student || !student.studentProfile || student.studentProfile.nationalId.trim() !== natId) {
        throw new ForbiddenException(
          'No se pudo verificar la identidad del alumno. Comprueba el correo y documento registrados en su ficha estudiantil.',
        );
      }
      if (student.id === requesterId) {
        throw new BadRequestException('No puedes vincularte a ti mismo como representado.');
      }
      targetStudentId = student.id;
    }

    return this.prisma.guardianStudentLink.upsert({
      where: {
        guardianId_studentId: {
          guardianId: targetGuardianId,
          studentId: targetStudentId!,
        },
      },
      update: {
        relationship: (dto.relationship || 'Representante').trim().slice(0, 40),
        verified: true,
      },
      create: {
        guardianId: targetGuardianId,
        studentId: targetStudentId!,
        relationship: (dto.relationship || 'Representante').trim().slice(0, 40),
        verified: true,
      },
    });
  }

  async unlinkGuardianFromStudent(
    requesterId: string,
    requesterRole: Role | string,
    studentId: string,
    guardianIdParam?: string,
  ) {
    if (requesterRole !== Role.guardian && requesterRole !== Role.admin) {
      throw new ForbiddenException('No autorizado para eliminar vínculos familiares.');
    }
    const targetGuardianId =
      requesterRole === Role.admin && guardianIdParam ? guardianIdParam : requesterId;
    const existing = await this.prisma.guardianStudentLink.findUnique({
      where: {
        guardianId_studentId: { guardianId: targetGuardianId, studentId },
      },
    });
    if (!existing) {
      throw new NotFoundException('Vínculo representante-alumno no encontrado.');
    }
    await this.prisma.guardianStudentLink.delete({ where: { id: existing.id } });
    return { deleted: true, guardianId: targetGuardianId, studentId };
  }
}
