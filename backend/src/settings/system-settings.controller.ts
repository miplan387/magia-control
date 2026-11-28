import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  Allow,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SystemSettingsService } from './system-settings.service';

class SettingUpdateItemDto {
  @IsString()
  @IsNotEmpty()
  key: string;

  @Allow()
  value: string | number | boolean;
}

class PatchSystemSettingsDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SettingUpdateItemDto)
  updates?: SettingUpdateItemDto[];

  @IsOptional()
  @IsString()
  key?: string;

  @IsOptional()
  @Allow()
  value?: string | number | boolean;
}

class UpdateAdminPlanDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsString()
  stripePriceId?: string | null;

  @IsOptional()
  @IsString()
  tagline?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  annualPrice?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  seats?: number | null;

  @IsOptional()
  @IsArray()
  items?: string[];
}

@Controller('admin/settings')
export class SystemSettingsController {
  constructor(private readonly settingsService: SystemSettingsService) {}

  /**
   * Lectura pública sin autenticación: expone SOLO parámetros marcados isPublic = true.
   */
  @Get('public')
  getPublicSettings() {
    return this.settingsService.getPublicSettings();
  }

  /**
   * Panel Administrativo: devuelve todos los parámetros agrupados + estado de salud (sin secretos).
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Get()
  getAdminSettings() {
    return this.settingsService.getAdminSettings();
  }

  /**
   * Actualización individual o por lote de parámetros de SystemSetting.
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch()
  patchSettings(@Body() dto: PatchSystemSettingsDto) {
    const items =
      dto.updates && dto.updates.length > 0
        ? dto.updates
        : dto.key
          ? [{ key: dto.key, value: dto.value as string | number | boolean }]
          : [];
    return this.settingsService.updateSettings(items);
  }

  /**
   * Limpia la tabla AiCache para regenerar respuestas teóricas.
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Delete('ai-cache')
  clearAiCache() {
    return this.settingsService.clearAiCache();
  }

  /**
   * Edición rápida de precios y beneficios de planes B2C/B2B desde /admin.
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('plans/:planId')
  updatePlan(@Param('planId') planId: string, @Body() dto: UpdateAdminPlanDto) {
    return this.settingsService.updatePlan(planId, dto);
  }
}
