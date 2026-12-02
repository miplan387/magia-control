export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type BoardType = 'ESP32' | 'Arduino' | 'STM32';

export type UserRole = 'user' | 'admin' | 'institution' | 'guardian';

export interface DbUser {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  organizationId?: string | null;
  supabaseId?: string | null;
  createdAt?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string | null;
  boardType: BoardType;
  isPrivate?: boolean;
  blocksData?: unknown;
  schematicData?: unknown;
  codeData?: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectPayload {
  name: string;
  description?: string;
  boardType: BoardType;
}

export interface UpdateProjectPayload {
  name?: string;
  description?: string;
  boardType?: BoardType;
  blocksData?: unknown;
  schematicData?: unknown;
  codeData?: string;
}

export interface LessonQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonBlockMissionSpec {
  title: string;
  description: string;
  recommendedBoardProfile: string;
  wiringGuide: string;
  requiredBlockGroups: Array<{
    label: string;
    anyOf: string[];
  }>;
  requireZeroErcErrors: boolean;
}

export interface LessonPromptBuilderSpec {
  level: 'Intermedio' | 'Avanzado';
  title: string;
  subtitle: string;
  defaultBoard: string;
  defaultObjective: string;
  defaultPeripherals: string;
  defaultErrorHandling: string;
  defaultOutputFormat: string;
  auditChecklist: string[];
}

export interface LessonResourceItem {
  id: string;
  title: string;
  kind: 'image' | 'video' | 'pdf' | 'simulation' | 'link';
  url: string;
  caption?: string;
}

export interface CourseLesson {
  id: string;
  orderIndex?: number;
  title: string;
  summary: string;
  durationMin: number;
  xpReward: number;
  isPremium?: boolean;
  requiresIde?: boolean;
  labType?: string | null;
  labConfig?: {
    resources?: LessonResourceItem[];
    [key: string]: unknown;
  } | null;
  videoUrl?: string | null;
  videoDuration?: string | null;
  wokwiUrl?: string | null;
  simulideUrl?: string | null;
  guidePdfUrl?: string | null;
  isPublished?: boolean;
  labTool?: {
    name: string;
    type: 'internal' | 'external';
    url: string;
    instructions: string;
    blockMission?: LessonBlockMissionSpec;
    promptBuilder?: LessonPromptBuilderSpec;
  };
  theoryBlocks: string[];
  questions: LessonQuestion[];
}

export interface CourseDefinition {
  id: string;
  title: string;
  subtitle: string;
  audience: 'student' | 'teacher' | 'fabrication';
  level: string;
  ageRange: string;
  color: string;
  icon: string;
  estimatedHours: number;
  tags: string[];
  recommendedMaterials: string[];
  isPublished?: boolean;
  lessons: CourseLesson[];
}

export interface DiagnosticProfile {
  audienceRole: string;
  ageGroup: string;
  skillLevel: string;
  interests: string[];
  recommendedTrack: string;
  xp: number;
  streakDays: number;
  hearts: number;
}

export interface CourseProgressItem {
  id: string;
  courseId: string;
  lessonId: string;
  completed: boolean;
  score: number;
  attempts?: number;
  xpEarned: number;
  completedAt: string;
}

export interface StudentBadge {
  id: string;
  title: string;
  description: string;
  icon: string;
  awardedAt: string;
}

export interface StudentProfileItem {
  id: string;
  userId: string;
  fullName: string;
  nationalId: string;
  age: number;
  schoolYear: string;
  section?: string | null;
  institution: string;
  guardianName?: string | null;
  classroomId?: string | null;
  classroom?: {
    id: string;
    code: string;
    name: string;
    gradeLevel?: string;
  } | null;
  badges?: StudentBadge[];
}

export interface LeaderboardEntry {
  position: number;
  userId: string;
  displayName: string;
  schoolYear: string;
  institution: string;
  xp: number;
  averageScore: number;
  approvedLessons: number;
  streakDays: number;
  badges: StudentBadge[];
  rankTitle: string;
}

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
  startDate: string;
  endDate: string;
  fromLesson: number;
  toLesson: number;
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
  lessonNumber: number;
  termIndex: number;
  termName: string;
  targetDate: string;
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

export interface AcademicCalendarConfigItem {
  id: string;
  organizationId?: string | null;
  classroomId?: string | null;
  name: string;
  countryPreset: CountryPresetCode;
  modality: CalendarModality;
  startDate: string;
  endDate: string;
  totalWeeks: number;
  effectiveWeeks: number;
  lessonsPerWeek: number;
  gradingScale: GradingScaleCode;
  passingPercent: number;
  termsConfig: CalendarTermConfig[];
  holidays: CalendarHolidayRange[];
  schedule: LessonScheduleItem[];
}

export interface TeacherStudentRow {
  userId: string;
  fullName: string;
  nationalId: string;
  age: number | null;
  schoolYear: string;
  section: string;
  institution: string;
  guardianName: string | null;
  xp: number;
  streakDays: number;
  averageScore: number;
  finalLegalGrade?: LegalGradeResult;
  termGrades?: TermGradeSummary[];
  pacing?: PacingEvaluation | null;
  approvedLessons: number;
  totalLessons: number;
  currentLessonNumber: number;
  currentLessonTitle: string;
  totalAttempts: number;
  badges: StudentBadge[];
  rankTitle: string;
  status: 'Aprobado' | 'En Progreso' | 'Requiere Apoyo';
  lessonBreakdown: Array<{
    orderIndex: number;
    lessonId: string;
    title: string;
    completed: boolean;
    score: number | null;
    attempts: number;
  }>;
}

export interface TeacherClassroomReport {
  id: string;
  code: string;
  name: string;
  gradeLevel: string;
  studentCount: number;
  calendar?: AcademicCalendarConfigItem | null;
  students: TeacherStudentRow[];
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  mode: 'tutor' | 'agent';
  content: string;
  projectId?: string | null;
  createdAt: string;
}

export interface BillingPlan {
  id: string;
  name: string;
  price: number;
  stripePriceId?: string | null;
  features?: {
    tier?: string;
    billingPeriod?: string;
    annualPrice?: number;
    seats?: number;
    tagline?: string;
    popular?: boolean;
    items?: string[];
  };
}

export interface OrganizationItem {
  id: string;
  name: string;
  type: string;
  country: string;
  city?: string | null;
  contactName: string;
  contactEmail: string;
  planName: string;
  maxSeats: number;
  usedSeats: number;
  annualPrice: number;
  status: string;
  expiresAt?: string | null;
  createdAt: string;
}

export interface AdminOverview {
  totalUsers: number;
  totalProjects: number;
  totalOrganizations: number;
  activeOrganizations: number;
  activeSubscriptions: number;
  completedLessons: number;
  totalSeats: number;
  usedSeats: number;
  estimatedMrr: number;
  estimatedArr: number;
  totalPaymentsVolume: number;
}

export function getStoredToken(): string | null {
  return localStorage.getItem('access_token');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const rawMsg = data?.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join('. ')
      : rawMsg || `Error HTTP ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}

export interface CompileResult {
  success: boolean;
  mode: 'arduino-cli' | 'static-verified' | 'micropython-repl';
  language: 'arduino' | 'micropython';
  boardType: BoardType;
  fqbn: string;
  binaryFilename?: string;
  binaryBase64?: string;
  errors: string[];
  warnings: string[];
  logs: string[];
}

export interface ClassroomStudent {
  id: string;
  name?: string | null;
  email: string;
  diagnosticProfile?: {
    xp: number;
    streakDays: number;
    skillLevel: string;
  } | null;
  _count: {
    courseProgress: number;
    projects: number;
  };
}

export interface ClassroomItem {
  id: string;
  code: string;
  name: string;
  gradeLevel: string;
  createdAt: string;
  students: ClassroomStudent[];
}

export const projectsApi = {
  list: () => apiRequest<Project[]>('/projects'),
  getOne: (id: string) => apiRequest<Project>(`/projects/${id}`),
  create: (payload: CreateProjectPayload) =>
    apiRequest<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: UpdateProjectPayload) =>
    apiRequest<Project>(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(`/projects/${id}`, {
      method: 'DELETE',
    }),
  compile: (payload: {
    code: string;
    boardType?: BoardType;
    language?: 'arduino' | 'micropython';
    projectName?: string;
  }) =>
    apiRequest<CompileResult>('/projects/compile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export interface ProgressiveLevelSummary {
  level: 'Principiante' | 'Intermedio' | 'Avanzado';
  unlocked: boolean;
  approvedLessons: number;
  totalLessons: number;
  percent: number;
  requirementText: string | null;
}

export interface ProgressiveAccessResult {
  isSupervisor: boolean;
  currentLevel: 'Principiante' | 'Intermedio' | 'Avanzado';
  maxUnlockedLevel: 'Principiante' | 'Intermedio' | 'Avanzado';
  unlockedLevels: Array<'Principiante' | 'Intermedio' | 'Avanzado'>;
  levels: ProgressiveLevelSummary[];
  courseLocks: Record<string, { locked: boolean; level: string; reason: string | null }>;
}

export interface ReviewRecommendationItem {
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

export interface StudentAnalyticsResponse {
  student: {
    userId: string;
    name: string;
    email: string;
    schoolYear: string | null;
    section: string | null;
    institution: string | null;
    classroom: { id: string; code: string; name: string; gradeLevel: string } | null;
    organization: { id: string; name: string; planName: string } | null;
  };
  summary: {
    totalXp: number;
    streakDays: number;
    averageScore: number;
    approvedLessons: number;
    totalAttempts: number;
    passingPercent: number;
    weakTopicsCount: number;
  };
  calendar: {
    name: string;
    gradingScale: string;
    pacing: PacingEvaluation | null;
    termGrades: TermGradeSummary[];
    finalLegalGrade: LegalGradeResult;
  } | null;
  levelAccess: ProgressiveAccessResult;
  courseBreakdown: Array<{
    courseId: string;
    title: string;
    level: string;
    locked: boolean;
    lockReason: string | null;
    approvedCount: number;
    totalLessons: number;
    percent: number;
    averageScore: number;
    totalAttempts: number;
    xpEarned: number;
    lessons: Array<{
      lessonId: string;
      order: number;
      title: string;
      status: 'approved' | 'needs_review' | 'pending';
      score: number | null;
      attempts: number;
      xpEarned: number;
      completedAt: string | null;
    }>;
  }>;
  reviewRecommendations: ReviewRecommendationItem[];
}

export interface InstitutionAnalyticsResponse {
  organization: {
    id: string;
    name: string;
    planName: string;
    maxSeats: number;
    usedSeats: number;
    availableSeats: number;
    status: string;
    expiresAt: string | null;
  } | null;
  summary: {
    totalStudents: number;
    averageScore: number;
    totalApprovedLessons: number;
    studentsNeedingReview: number;
  };
  filters: {
    courses: Array<{ id: string; title: string; level: string }>;
    classrooms: Array<{ id: string; name: string }>;
    grades: string[];
    sections: string[];
  };
  students: Array<{
    userId: string;
    name: string;
    email: string;
    schoolYear: string;
    section: string;
    classroomId: string | null;
    classroomName: string;
    totalXp: number;
    streakDays: number;
    approvedLessons: number;
    totalAttempts: number;
    averageScore: number;
    weakTopicsCount: number;
  }>;
}

export interface GuardianAnalyticsResponse {
  guardianId: string;
  totalLinkedStudents: number;
  students: Array<
    StudentAnalyticsResponse & {
      linkId: string;
      relationship: string;
      verified: boolean;
    }
  >;
}

export const academyApi = {
  getCourses: () => apiRequest<CourseDefinition[]>('/academy/courses'),
  getCourse: (courseId: string) => apiRequest<CourseDefinition>(`/academy/courses/${courseId}`),
  getMyState: () =>
    apiRequest<{
      profile: DiagnosticProfile | null;
      studentProfile: StudentProfileItem | null;
      progress: CourseProgressItem[];
      badges: StudentBadge[];
      completedCount: number;
      totalXp: number;
      passingPercent?: number;
      maxLives?: number;
      calendar?: AcademicCalendarConfigItem | null;
      pacing?: PacingEvaluation | null;
      termGrades?: TermGradeSummary[];
      finalLegalGrade?: LegalGradeResult;
      levelAccess?: ProgressiveAccessResult;
      stats?: {
        averageScore: number;
        approvedCount: number;
        streakDays: number;
        rankTitle: string;
      };
    }>('/academy/me'),
  getCalendarPresets: () => apiRequest<CalendarPresetDefinition[]>('/academy/calendar/presets'),
  getCalendarConfig: (scope?: { classroomId?: string; organizationId?: string }) => {
    const params = new URLSearchParams();
    if (scope?.classroomId) params.set('classroomId', scope.classroomId);
    if (scope?.organizationId) params.set('organizationId', scope.organizationId);
    const qs = params.toString();
    return apiRequest<AcademicCalendarConfigItem | null>(
      qs ? `/academy/calendar/config?${qs}` : '/academy/calendar/config',
    );
  },
  saveCalendarConfig: (payload: {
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
  }) =>
    apiRequest<AcademicCalendarConfigItem>('/academy/calendar/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getStudentProfile: () => apiRequest<StudentProfileItem | null>('/academy/student-profile'),
  saveStudentProfile: (payload: {
    fullName: string;
    nationalId: string;
    age: number;
    schoolYear: string;
    section?: string;
    institution: string;
    guardianName?: string;
    classroomCode?: string;
  }) =>
    apiRequest<StudentProfileItem>('/academy/student-profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getLeaderboard: (scope: 'global' | 'classroom' = 'global', classroomId?: string) => {
    const params = new URLSearchParams({ scope });
    if (classroomId) params.set('classroomId', classroomId);
    return apiRequest<LeaderboardEntry[]>(`/academy/leaderboard?${params.toString()}`);
  },
  getTeacherStudents: (classroomId?: string) =>
    apiRequest<TeacherClassroomReport[]>(
      classroomId
        ? `/academy/teacher/students?classroomId=${encodeURIComponent(classroomId)}`
        : '/academy/teacher/students',
    ),
  saveDiagnostic: (payload: {
    audienceRole: string;
    ageGroup: string;
    skillLevel: string;
    interests: string[];
  }) =>
    apiRequest<{ profile: DiagnosticProfile; recommendedCourse: CourseDefinition }>(
      '/academy/diagnostic',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  completeLesson: (payload: { courseId: string; lessonId: string; score: number }) =>
    apiRequest<{
      passed: boolean;
      passingScore: number;
      progress: CourseProgressItem;
      profile: DiagnosticProfile;
      xpAwarded: number;
      newBadges: StudentBadge[];
      allBadges: StudentBadge[];
      praiseMessage: string;
    }>('/academy/lessons/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getClassrooms: () => apiRequest<ClassroomItem[]>('/academy/classrooms'),
  createClassroom: (payload: { name: string; gradeLevel?: string }) =>
    apiRequest<ClassroomItem>('/academy/classrooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinClassroom: (code: string) =>
    apiRequest<{ joined: boolean; classroom: { id: string; code: string; name: string } }>(
      '/academy/classrooms/join',
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      },
    ),
  adminListCourses: () => apiRequest<CourseDefinition[]>('/academy/admin/courses'),
  adminCreateCourse: (payload: {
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
  }) =>
    apiRequest<CourseDefinition>('/academy/admin/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateCourse: (
    courseId: string,
    payload: {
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
  ) =>
    apiRequest<CourseDefinition>(`/academy/admin/courses/${encodeURIComponent(courseId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminReorderLessons: (courseId: string, lessonIds: string[]) =>
    apiRequest<CourseDefinition>(
      `/academy/admin/courses/${encodeURIComponent(courseId)}/lessons/reorder`,
      {
        method: 'PATCH',
        body: JSON.stringify({ lessonIds }),
      },
    ),
  adminCreateLesson: (
    courseId: string,
    payload: {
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
      labConfig?: { resources?: LessonResourceItem[]; [key: string]: unknown } | null;
      labTool?: CourseLesson['labTool'] | null;
      theoryBlocks: string[];
      questions?: Array<{
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    },
  ) =>
    apiRequest<CourseLesson>(`/academy/admin/courses/${courseId}/lessons`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateLesson: (
    lessonId: string,
    payload: {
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
      labConfig?: { resources?: LessonResourceItem[]; [key: string]: unknown } | null;
      labTool?: CourseLesson['labTool'] | null;
      theoryBlocks?: string[];
      questions?: Array<{
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    },
  ) =>
    apiRequest<CourseLesson>(`/academy/admin/lessons/${encodeURIComponent(lessonId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminUpdateLessonMedia: (
    lessonId: string,
    payload: {
      videoUrl?: string | null;
      videoDuration?: string | null;
      wokwiUrl?: string | null;
      simulideUrl?: string | null;
      guidePdfUrl?: string | null;
    },
  ) =>
    apiRequest<CourseLesson & { youtubeVideoId?: string | null }>(
      `/academy/admin/lessons/${encodeURIComponent(lessonId)}/media`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),
  adminDeleteLesson: (lessonId: string) =>
    apiRequest<{ deleted: boolean; id: string }>(`/academy/admin/lessons/${lessonId}`, {
      method: 'DELETE',
    }),
  getMyAnalytics: () => apiRequest<StudentAnalyticsResponse>('/academy/analytics/me'),
  getStudentAnalytics: (studentId: string) =>
    apiRequest<StudentAnalyticsResponse>(`/academy/analytics/student/${encodeURIComponent(studentId)}`),
  getInstitutionAnalytics: (filters?: {
    organizationId?: string;
    courseId?: string;
    classroomId?: string;
    grade?: string;
    section?: string;
    studentId?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.organizationId) params.set('organizationId', filters.organizationId);
    if (filters?.courseId) params.set('courseId', filters.courseId);
    if (filters?.classroomId) params.set('classroomId', filters.classroomId);
    if (filters?.grade) params.set('grade', filters.grade);
    if (filters?.section) params.set('section', filters.section);
    if (filters?.studentId) params.set('studentId', filters.studentId);
    const qs = params.toString();
    return apiRequest<InstitutionAnalyticsResponse>(
      qs ? `/academy/analytics/institution?${qs}` : '/academy/analytics/institution',
    );
  },
  getGuardianAnalytics: () => apiRequest<GuardianAnalyticsResponse>('/academy/analytics/guardian'),
  linkGuardianStudent: (payload: {
    guardianId?: string;
    studentId?: string;
    studentEmail?: string;
    nationalId?: string;
    relationship?: string;
  }) =>
    apiRequest<{ id: string; guardianId: string; studentId: string; relationship: string; verified: boolean }>(
      '/academy/guardian-links',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  unlinkGuardianStudent: (studentId: string, guardianId?: string) =>
    apiRequest<{ deleted: boolean; guardianId: string; studentId: string }>(
      guardianId
        ? `/academy/guardian-links/${encodeURIComponent(studentId)}?guardianId=${encodeURIComponent(guardianId)}`
        : `/academy/guardian-links/${encodeURIComponent(studentId)}`,
      { method: 'DELETE' },
    ),
};

export interface SystemSettingItem {
  key: string;
  category: 'GENERAL' | 'ACADEMY' | 'AI' | 'BILLING' | string;
  label: string;
  description?: string | null;
  valueType: 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON' | string;
  value: string;
  isPublic: boolean;
  updatedAt?: string;
}

export interface SystemHealthSummary {
  databaseConnected: boolean;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  stripeConfigured: boolean;
  stripeWebhookConfigured: boolean;
  aiCacheEntries: number;
  aiCacheTotalHits: number;
}

export interface AdminSystemSettingsResponse {
  items: SystemSettingItem[];
  grouped: Record<string, SystemSettingItem[]>;
  health: SystemHealthSummary;
}

export const systemSettingsApi = {
  getPublic: () =>
    apiRequest<{ values: Record<string, unknown>; items: SystemSettingItem[] }>(
      '/admin/settings/public',
    ),
  adminGet: () => apiRequest<AdminSystemSettingsResponse>('/admin/settings'),
  adminUpdate: (updates: Array<{ key: string; value: string | number | boolean }>) =>
    apiRequest<AdminSystemSettingsResponse>('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    }),
  adminClearAiCache: () =>
    apiRequest<{ cleared: boolean; deletedCount: number }>('/admin/settings/ai-cache', {
      method: 'DELETE',
    }),
  adminUpdatePlan: (
    planId: string,
    payload: {
      name?: string;
      price?: number;
      stripePriceId?: string | null;
      tagline?: string;
      annualPrice?: number | null;
      seats?: number | null;
      items?: string[];
    },
  ) =>
    apiRequest<BillingPlan>(`/admin/settings/plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const aiApi = {
  chat: (payload: {
    message: string;
    mode: 'tutor' | 'agent';
    projectId?: string;
    context?: {
      boardType?: string;
      codeData?: string;
      schematicSummary?: string;
      errorLog?: string;
      lessonContext?: string;
    };
  }) =>
    apiRequest<{
      provider: string;
      cached?: boolean;
      userMessage: ChatMessageItem;
      assistantMessage: ChatMessageItem;
    }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getHistory: (projectId?: string) =>
    apiRequest<ChatMessageItem[]>(
      projectId ? `/ai/history?projectId=${encodeURIComponent(projectId)}` : '/ai/history',
    ),
  clearHistory: (projectId?: string) =>
    apiRequest<{ cleared: boolean }>(
      projectId ? `/ai/history?projectId=${encodeURIComponent(projectId)}` : '/ai/history',
      { method: 'DELETE' },
    ),
};

export const billingApi = {
  getPlans: () => apiRequest<BillingPlan[]>('/billing/plans'),
  getMyBilling: () =>
    apiRequest<{
      isPremium: boolean;
      planName: string;
      subscription: any;
      payments: any[];
    }>('/billing/me'),
  checkout: (planId: string, billingCycle: 'monthly' | 'yearly' = 'monthly') =>
    apiRequest<{
      mode: 'stripe' | 'sandbox';
      checkoutUrl?: string;
      message?: string;
    }>('/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ planId, billingCycle }),
    }),
  verifyLicense: () =>
    apiRequest<{ valid: boolean; plan: string; features: string[] }>(
      '/billing/license/verify',
    ),
};

export const organizationsApi = {
  submitInquiry: (payload: {
    name: string;
    type?: string;
    country?: string;
    city?: string;
    contactName: string;
    contactEmail: string;
    planName?: string;
    maxSeats?: number;
  }) =>
    apiRequest<OrganizationItem>('/organizations/inquiry', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminOverview: () => apiRequest<AdminOverview>('/organizations/admin/overview'),
  adminList: () => apiRequest<OrganizationItem[]>('/organizations/admin'),
  adminSubscriptions: () => apiRequest<any[]>('/organizations/admin/subscriptions'),
  adminCreate: (payload: Partial<OrganizationItem>) =>
    apiRequest<OrganizationItem>('/organizations/admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdate: (id: string, payload: Partial<OrganizationItem>) =>
    apiRequest<OrganizationItem>(`/organizations/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminRemove: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(`/organizations/admin/${id}`, {
      method: 'DELETE',
    }),
};

export interface LibraryCategoryItem {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  defaultColor: string;
  orderIndex: number;
  resourceCount?: number;
}

export type LibraryResourceType =
  | 'TUTORIAL'
  | 'YOUTUBE'
  | 'PDF_GUIDE'
  | 'DATASHEET'
  | 'WEB_TOOL'
  | 'SIMULATOR';

export type LibraryChapterResourceType =
  | 'YOUTUBE'
  | 'PDF_GUIDE'
  | 'DATASHEET'
  | 'WEB_TOOL'
  | 'SIMULATOR';

export interface LibraryChapterItem {
  id: string;
  section?: string;
  powerRating?: string;
  title: string;
  resourceType: LibraryChapterResourceType | string;
  url: string;
  note?: string;
  createdBy?: 'ADMIN' | 'USER';
}

export interface LibraryResourceItem {
  id: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  subtopic?: string | null;
  title: string;
  subtitle?: string | null;
  resourceType: LibraryResourceType | string;
  url: string;
  youtubeVideoId?: string | null;
  spineColor: string;
  summary: string;
  tags: string;
  pedagogyTier: 'ALL' | 'EXPLORER' | 'MAKER' | 'ENGINEER' | string;
  featured: boolean;
  orderIndex: number;
  chapters?: LibraryChapterItem[];
}

export interface LibraryResponse {
  categories: LibraryCategoryItem[];
  subtopics: string[];
  resources: LibraryResourceItem[];
  totalResources: number;
}

export const libraryApi = {
  getLibrary: (params?: { q?: string; category?: string; subtopic?: string; tier?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.subtopic && params.subtopic !== 'all') qs.set('subtopic', params.subtopic);
    if (params?.tier && params.tier !== 'ALL') qs.set('tier', params.tier);
    const query = qs.toString();
    return apiRequest<LibraryResponse>(query ? `/library?${query}` : '/library');
  },
  adminCreateCategory: (payload: {
    slug?: string;
    name: string;
    description?: string | null;
    defaultColor?: string;
    orderIndex?: number;
  }) =>
    apiRequest<LibraryCategoryItem>('/library/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateCategory: (
    id: string,
    payload: {
      slug?: string;
      name?: string;
      description?: string | null;
      defaultColor?: string;
      orderIndex?: number;
    },
  ) =>
    apiRequest<LibraryCategoryItem>(`/library/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminDeleteCategory: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(
      `/library/admin/categories/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
  adminCreateResource: (payload: {
    categoryId: string;
    subtopic?: string | null;
    title: string;
    subtitle?: string | null;
    resourceType: string;
    url: string;
    spineColor?: string;
    summary: string;
    tags?: string;
    pedagogyTier?: string;
    featured?: boolean;
    orderIndex?: number;
    chapters?: LibraryChapterItem[];
  }) =>
    apiRequest<LibraryResourceItem>('/library/admin/resources', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateResource: (
    id: string,
    payload: {
      categoryId?: string;
      subtopic?: string | null;
      title?: string;
      subtitle?: string | null;
      resourceType?: string;
      url?: string;
      spineColor?: string;
      summary?: string;
      tags?: string;
      pedagogyTier?: string;
      featured?: boolean;
      orderIndex?: number;
      chapters?: LibraryChapterItem[];
    },
  ) =>
    apiRequest<LibraryResourceItem>(`/library/admin/resources/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  addChapter: (
    resourceId: string,
    payload: {
      section?: string;
      powerRating?: string;
      title: string;
      resourceType?: string;
      url?: string;
      note?: string;
      autoGenerate?: boolean;
    },
  ) =>
    apiRequest<{ chapter: LibraryChapterItem; resource: LibraryResourceItem }>(
      `/library/resources/${encodeURIComponent(resourceId)}/chapters`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  adminDeleteResource: (id: string) =>
    apiRequest<{ deleted: boolean; id: string }>(
      `/library/admin/resources/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
};
