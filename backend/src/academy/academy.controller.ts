import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  Allow,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Role } from '@prisma/client';
import { AcademyService } from './academy.service';
import { AcademicCalendarService } from './academic-calendar.service';
import type {
  CalendarHolidayRange,
  CalendarModality,
  CalendarTermConfig,
  CountryPresetCode,
  GradingScaleCode,
} from './academic-calendar.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

class DiagnosticBodyDto {
  @IsString() @IsNotEmpty() audienceRole: string;
  @IsString() @IsNotEmpty() ageGroup: string;
  @IsString() @IsNotEmpty() skillLevel: string;
  @IsOptional() @IsArray() interests?: string[];
}

class CompleteLessonBodyDto {
  @IsString() @IsNotEmpty() courseId: string;
  @IsString() @IsNotEmpty() lessonId: string;
  @IsInt() @Min(0) @Max(100) score: number;
}

class UpsertStudentProfileDto {
  @IsString() @IsNotEmpty() @MaxLength(120) fullName: string;
  @IsString() @IsNotEmpty() @MaxLength(40) nationalId: string;
  @IsInt() @Min(5) @Max(99) age: number;
  @IsString() @IsNotEmpty() @MaxLength(60) schoolYear: string;
  @IsOptional() @IsString() @MaxLength(40) section?: string;
  @IsString() @IsNotEmpty() @MaxLength(140) institution: string;
  @IsOptional() @IsString() @MaxLength(120) guardianName?: string;
  @IsOptional() @IsString() @MaxLength(30) classroomCode?: string;
}

class CreateCourseDto {
  @IsString() @IsNotEmpty() id: string;
  @IsString() @IsNotEmpty() title: string;
  @IsString() @IsNotEmpty() subtitle: string;
  @IsOptional() @IsString() audience?: string;
  @IsOptional() @IsString() level?: string;
  @IsOptional() @IsString() ageRange?: string;
  @IsOptional() @IsString() color?: string;
  @IsOptional() @IsInt() @Min(1) estimatedHours?: number;
  @IsOptional() @IsArray() tags?: string[];
  @IsOptional() @IsArray() recommendedMaterials?: string[];
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

class UpdateCourseDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(180) title?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(1200) subtitle?: string;
  @IsOptional() @IsString() audience?: string;
  @IsOptional() @IsString() level?: string;
  @IsOptional() @IsString() ageRange?: string;
  @IsOptional() @IsString() color?: string;
  @IsOptional() @IsInt() @Min(1) @Max(500) estimatedHours?: number;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(500) sortOrder?: number;
}

class ReorderLessonsDto {
  @IsArray()
  @IsString({ each: true })
  lessonIds: string[];
}

class CreateLessonDto {
  @IsOptional() @IsString() @MaxLength(80) id?: string;
  @IsString() @IsNotEmpty() @MaxLength(180) title: string;
  @IsString() @IsNotEmpty() @MaxLength(1200) summary: string;
  @IsOptional() @IsInt() @Min(1) @Max(240) durationMin?: number;
  @IsOptional() @IsInt() @Min(5) @Max(2000) xpReward?: number;
  @IsOptional() @IsBoolean() isPremium?: boolean;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsString() @MaxLength(80) labType?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(500) sortOrder?: number;
  @IsOptional() @IsString() @MaxLength(500) videoUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(30) videoDuration?: string | null;
  @IsOptional() @IsString() @MaxLength(500) wokwiUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(500) simulideUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(500) guidePdfUrl?: string | null;
  @IsOptional() @Allow() labConfig?: Record<string, any> | null;
  @IsOptional() @Allow() labTool?: Record<string, any> | null;
  @IsArray() theoryBlocks: string[];
  @IsOptional() @IsArray() @Allow() questions?: Array<{
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

class UpdateLessonDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(180) title?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(1200) summary?: string;
  @IsOptional() @IsInt() @Min(1) @Max(240) durationMin?: number;
  @IsOptional() @IsInt() @Min(5) @Max(2000) xpReward?: number;
  @IsOptional() @IsBoolean() isPremium?: boolean;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsString() @MaxLength(80) labType?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(500) sortOrder?: number;
  @IsOptional() @IsString() @MaxLength(500) videoUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(30) videoDuration?: string | null;
  @IsOptional() @IsString() @MaxLength(500) wokwiUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(500) simulideUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(500) guidePdfUrl?: string | null;
  @IsOptional() @Allow() labConfig?: Record<string, any> | null;
  @IsOptional() @Allow() labTool?: Record<string, any> | null;
  @IsOptional() @IsArray() theoryBlocks?: string[];
  @IsOptional() @IsArray() @Allow() questions?: Array<{
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

class CreateClassroomDto {
  @IsString() @IsNotEmpty() name: string;
  @IsOptional() @IsString() gradeLevel?: string;
}

class JoinClassroomDto {
  @IsString() @IsNotEmpty() code: string;
}

class UpdateLessonMediaDto {
  @IsOptional() @IsString() @MaxLength(500) videoUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(30) videoDuration?: string | null;
  @IsOptional() @IsString() @MaxLength(500) wokwiUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(500) simulideUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(500) guidePdfUrl?: string | null;
}

class UpsertCalendarConfigDto {
  @IsOptional() @IsString() classroomId?: string;
  @IsOptional() @IsString() organizationId?: string;
  @IsString() @IsNotEmpty() @MaxLength(140) name: string;

  @IsIn([
    'VE_MPPE',
    'CO_CAL_A',
    'CO_CAL_B',
    'MX_SEP',
    'ES_LOMLOE',
    'AR_CL_PE_SUR',
    'VACATION_INTENSIVE',
    'CUSTOM',
  ])
  countryPreset: CountryPresetCode;

  @IsIn(['SCHOOL_YEAR', 'VACATION_INTENSIVE'])
  modality: CalendarModality;

  @IsString() @IsNotEmpty() startDate: string;
  @IsString() @IsNotEmpty() endDate: string;

  @IsOptional() @IsInt() @Min(1) @Max(60) totalWeeks?: number;

  @IsIn(['SCALE_20', 'SCALE_10', 'SCALE_5', 'SCALE_7', 'PERCENT_100'])
  gradingScale: GradingScaleCode;

  @IsNumber() @Min(10) @Max(100) passingPercent: number;

  @IsOptional() @Allow() termsConfig?: CalendarTermConfig[];
  @IsOptional() @Allow() holidays?: CalendarHolidayRange[];
  @IsOptional() @IsBoolean() autoDistributeLessons?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(100) totalLessons?: number;
}

@Controller('academy')
export class AcademyController {
  constructor(
    private readonly academyService: AcademyService,
    private readonly calendarService: AcademicCalendarService,
  ) {}

  @Get('calendar/presets')
  getCalendarPresets() {
    return this.calendarService.getPresets();
  }

  @UseGuards(JwtAuthGuard)
  @Get('calendar/config')
  getCalendarConfig(
    @Req() req: any,
    @Query('classroomId') classroomId?: string,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.calendarService.getConfig(
      req.user.id,
      req.user.role,
      classroomId,
      organizationId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('calendar/config')
  upsertCalendarConfig(@Req() req: any, @Body() dto: UpsertCalendarConfigDto) {
    return this.calendarService.upsertConfig(req.user.id, req.user.role, dto);
  }

  @Get('courses')
  getCatalog() {
    return this.academyService.getCatalog(false);
  }

  @Get('courses/:courseId')
  getCourse(@Param('courseId') courseId: string) {
    return this.academyService.getCourseById(courseId);
  }

  @Get('leaderboard')
  getLeaderboard(
    @Query('scope') scope?: 'global' | 'classroom',
    @Query('classroomId') classroomId?: string,
  ) {
    return this.academyService.getLeaderboard(
      scope === 'classroom' ? 'classroom' : 'global',
      classroomId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMyState(@Req() req: any) {
    return this.academyService.getUserAcademyState(req.user.id, req.user.role);
  }

  @UseGuards(JwtAuthGuard)
  @Get('student-profile')
  getStudentProfile(@Req() req: any, @Query('userId') targetUserId?: string) {
    return this.academyService.getStudentProfile(
      req.user.id,
      req.user.role,
      targetUserId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('student-profile')
  upsertStudentProfile(@Req() req: any, @Body() dto: UpsertStudentProfileDto) {
    return this.academyService.upsertStudentProfile(req.user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('diagnostic')
  saveDiagnostic(@Req() req: any, @Body() dto: DiagnosticBodyDto) {
    return this.academyService.saveDiagnostic(req.user.id, {
      ...dto,
      interests: dto.interests || [],
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post('lessons/complete')
  completeLesson(@Req() req: any, @Body() dto: CompleteLessonBodyDto) {
    return this.academyService.completeLesson(req.user.id, dto, req.user.role);
  }

  // Aulas Docentes y Panel de Rendimiento (Anti-IDOR)
  @UseGuards(JwtAuthGuard)
  @Get('classrooms')
  getMyClassrooms(@Req() req: any) {
    return this.academyService.getMyClassrooms(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('classrooms')
  createClassroom(@Req() req: any, @Body() dto: CreateClassroomDto) {
    return this.academyService.createClassroom(req.user.id, dto.name, dto.gradeLevel);
  }

  @UseGuards(JwtAuthGuard)
  @Post('classrooms/join')
  joinClassroom(@Req() req: any, @Body() dto: JoinClassroomDto) {
    return this.academyService.joinClassroom(req.user.id, dto.code);
  }

  @UseGuards(JwtAuthGuard)
  @Get('teacher/students')
  getTeacherStudents(@Req() req: any, @Query('classroomId') classroomId?: string) {
    return this.academyService.getTeacherStudents(req.user.id, req.user.role, classroomId);
  }

  // CMS Académico (Solo Admin)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Get('admin/courses')
  adminListCourses() {
    return this.academyService.getCatalog(true);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Post('admin/courses')
  adminCreateCourse(@Body() dto: CreateCourseDto) {
    return this.academyService.createCourse(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/courses/:courseId')
  adminUpdateCourse(
    @Param('courseId') courseId: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.academyService.updateCourse(courseId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/courses/:courseId/lessons/reorder')
  adminReorderLessons(
    @Param('courseId') courseId: string,
    @Body() dto: ReorderLessonsDto,
  ) {
    return this.academyService.reorderCourseLessons(courseId, dto.lessonIds);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Post('admin/courses/:courseId/lessons')
  adminCreateLesson(
    @Param('courseId') courseId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.academyService.createLesson(courseId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/lessons/:lessonId')
  adminUpdateLesson(
    @Param('lessonId') lessonId: string,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.academyService.updateLesson(lessonId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/lessons/:id/media')
  adminUpdateLessonMedia(
    @Param('id') lessonId: string,
    @Body() dto: UpdateLessonMediaDto,
  ) {
    return this.academyService.updateLessonMedia(lessonId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Delete('admin/lessons/:lessonId')
  adminDeleteLesson(@Param('lessonId') lessonId: string) {
    return this.academyService.deleteLesson(lessonId);
  }
}
