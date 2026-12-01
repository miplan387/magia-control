import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AcademyService } from './academy.service';
import { AcademyController } from './academy.controller';
import { AcademicCalendarService } from './academic-calendar.service';
import { StudentAnalyticsService } from './student-analytics.service';
import { StudentAnalyticsController } from './student-analytics.controller';

@Module({
  imports: [AuthModule],
  controllers: [AcademyController, StudentAnalyticsController],
  providers: [AcademyService, AcademicCalendarService, StudentAnalyticsService],
  exports: [AcademyService, AcademicCalendarService, StudentAnalyticsService],
})
export class AcademyModule {}
