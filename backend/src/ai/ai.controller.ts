import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ChatMode } from '@prisma/client';
import {
  Allow,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';

class ChatRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'El mensaje no puede estar vacío' })
  @MaxLength(4000)
  message: string;

  @IsEnum(ChatMode, { message: 'El modo debe ser tutor o agent' })
  mode: ChatMode;

  @IsOptional()
  @IsString()
  projectId?: string;

  @IsOptional()
  @Allow()
  context?: {
    boardType?: string;
    codeData?: string;
    schematicSummary?: string;
    errorLog?: string;
    lessonContext?: string;
  };
}

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('chat')
  chat(@Req() req: any, @Body() dto: ChatRequestDto) {
    return this.aiService.chat(req.user.id, dto);
  }

  @Get('history')
  getHistory(@Req() req: any, @Query('projectId') projectId?: string) {
    return this.aiService.getHistory(req.user.id, projectId);
  }

  @Delete('history')
  clearHistory(@Req() req: any, @Query('projectId') projectId?: string) {
    return this.aiService.clearHistory(req.user.id, projectId);
  }
}
