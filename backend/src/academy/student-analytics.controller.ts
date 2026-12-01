import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { StudentAnalyticsService } from './student-analytics.service';

class LinkGuardianStudentDto {
  @IsOptional() @IsString() @MaxLength(80) guardianId?: string;
  @IsOptional() @IsString() @MaxLength(80) studentId?: string;
  @IsOptional() @IsEmail() @MaxLength(160) studentEmail?: string;
  @IsOptional() @IsString() @MaxLength(40) nationalId?: string;
  @IsOptional() @IsString() @MaxLength(40) relationship?: string;
}

@Controller('academy')
export class StudentAnalyticsController {
  constructor(private readonly analyticsService: StudentAnalyticsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('analytics/me')
  getMyAnalytics(@Req() req: any) {
    return this.analyticsService.getStudentAnalytics(req.user.id, req.user.role, req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('analytics/student/:studentId')
  getStudentAnalytics(@Req() req: any, @Param('studentId') studentId: string) {
    return this.analyticsService.getStudentAnalytics(req.user.id, req.user.role, studentId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.institution, Role.admin)
  @Get('analytics/institution')
  getInstitutionAnalytics(
    @Req() req: any,
    @Query('organizationId') organizationId?: string,
    @Query('courseId') courseId?: string,
    @Query('classroomId') classroomId?: string,
    @Query('grade') grade?: string,
    @Query('section') section?: string,
    @Query('studentId') studentId?: string,
  ) {
    return this.analyticsService.getInstitutionAnalytics(req.user.id, req.user.role, {
      organizationId,
      courseId,
      classroomId,
      grade,
      section,
      studentId,
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.guardian, Role.admin)
  @Get('analytics/guardian')
  getGuardianAnalytics(@Req() req: any) {
    return this.analyticsService.getGuardianAnalytics(req.user.id, req.user.role);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.guardian, Role.admin)
  @Post('guardian-links')
  linkGuardian(@Req() req: any, @Body() dto: LinkGuardianStudentDto) {
    return this.analyticsService.linkGuardianToStudent(req.user.id, req.user.role, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.guardian, Role.admin)
  @Delete('guardian-links/:studentId')
  unlinkGuardian(
    @Req() req: any,
    @Param('studentId') studentId: string,
    @Query('guardianId') guardianId?: string,
  ) {
    return this.analyticsService.unlinkGuardianFromStudent(
      req.user.id,
      req.user.role,
      studentId,
      guardianId,
    );
  }
}
