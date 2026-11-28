import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AcademyService } from './academy.service';
import { AcademyController } from './academy.controller';
import { AcademicCalendarService } from './academic-calendar.service';

@Module({
  imports: [AuthModule],
  controllers: [AcademyController],
  providers: [AcademyService, AcademicCalendarService],
  exports: [AcademyService, AcademicCalendarService],
})
export class AcademyModule {}
