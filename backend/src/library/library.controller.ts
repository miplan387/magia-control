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
import { Throttle } from '@nestjs/throttler';
import {
  Allow,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { LibraryService } from './library.service';
import type { LibraryChapter } from './library.service';

class CreateLibraryCategoryDto {
  @IsOptional() @IsString() @MaxLength(80) slug?: string;
  @IsString() @IsNotEmpty() @MaxLength(120) name: string;
  @IsOptional() @IsString() @MaxLength(400) description?: string | null;
  @IsOptional() @IsString() @MaxLength(16) defaultColor?: string;
  @IsOptional() @IsInt() @Min(0) orderIndex?: number;
}

class UpdateLibraryCategoryDto {
  @IsOptional() @IsString() @MaxLength(80) slug?: string;
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(400) description?: string | null;
  @IsOptional() @IsString() @MaxLength(16) defaultColor?: string;
  @IsOptional() @IsInt() @Min(0) orderIndex?: number;
}

class CreateLibraryResourceDto {
  @IsString() @IsNotEmpty() categoryId: string;
  @IsOptional() @IsString() @MaxLength(120) subtopic?: string | null;
  @IsString() @IsNotEmpty() @MaxLength(180) title: string;
  @IsOptional() @IsString() @MaxLength(160) subtitle?: string | null;

  @IsIn(['TUTORIAL', 'YOUTUBE', 'PDF_GUIDE', 'DATASHEET', 'WEB_TOOL', 'SIMULATOR'])
  resourceType: string;

  @IsString() @IsNotEmpty() @MaxLength(600) url: string;
  @IsOptional() @IsString() @MaxLength(16) spineColor?: string;
  @IsString() @IsNotEmpty() @MaxLength(1200) summary: string;
  @IsOptional() @IsString() @MaxLength(400) tags?: string;

  @IsOptional()
  @IsIn(['ALL', 'EXPLORER', 'MAKER', 'ENGINEER'])
  pedagogyTier?: string;

  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsInt() @Min(0) orderIndex?: number;
  @IsOptional() @IsArray() @Allow() chapters?: LibraryChapter[];
}

class UpdateLibraryResourceDto {
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(120) subtopic?: string | null;
  @IsOptional() @IsString() @MaxLength(180) title?: string;
  @IsOptional() @IsString() @MaxLength(160) subtitle?: string | null;

  @IsOptional()
  @IsIn(['TUTORIAL', 'YOUTUBE', 'PDF_GUIDE', 'DATASHEET', 'WEB_TOOL', 'SIMULATOR'])
  resourceType?: string;

  @IsOptional() @IsString() @MaxLength(600) url?: string;
  @IsOptional() @IsString() @MaxLength(16) spineColor?: string;
  @IsOptional() @IsString() @MaxLength(1200) summary?: string;
  @IsOptional() @IsString() @MaxLength(400) tags?: string;

  @IsOptional()
  @IsIn(['ALL', 'EXPLORER', 'MAKER', 'ENGINEER'])
  pedagogyTier?: string;

  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsInt() @Min(0) orderIndex?: number;
  @IsOptional() @IsArray() @Allow() chapters?: LibraryChapter[];
}

class AddLibraryChapterDto {
  @IsOptional() @IsString() @MaxLength(120) section?: string;
  @IsOptional() @IsString() @MaxLength(120) powerRating?: string;
  @IsString() @IsNotEmpty() @MaxLength(160) title: string;

  @IsOptional()
  @IsIn(['YOUTUBE', 'PDF_GUIDE', 'DATASHEET', 'WEB_TOOL', 'SIMULATOR'])
  resourceType?: string;

  @IsOptional() @IsString() @MaxLength(600) url?: string;
  @IsOptional() @IsString() @MaxLength(280) note?: string;
  @IsOptional() @IsBoolean() autoGenerate?: boolean;
}

@Controller('library')
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get()
  getLibrary(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('subtopic') subtopic?: string,
    @Query('tier') tier?: string,
  ) {
    return this.libraryService.getLibrary({ q, category, subtopic, tier });
  }

  // ===== CREACIÓN DE TEMAS EN ÍNDICE VIRTUAL (Usuario Autenticado + Rate Limit) =====
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('resources/:id/chapters')
  addChapter(
    @Param('id') resourceId: string,
    @Req() req: any,
    @Body() dto: AddLibraryChapterDto,
  ) {
    return this.libraryService.addChapterToResource(
      resourceId,
      dto,
      req.user?.role || 'user',
    );
  }

  // ===== CRUD ADMIN CATEGORÍAS =====
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Post('admin/categories')
  createCategory(@Body() dto: CreateLibraryCategoryDto) {
    return this.libraryService.createCategory(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/categories/:id')
  updateCategory(@Param('id') id: string, @Body() dto: UpdateLibraryCategoryDto) {
    return this.libraryService.updateCategory(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Delete('admin/categories/:id')
  deleteCategory(@Param('id') id: string) {
    return this.libraryService.deleteCategory(id);
  }

  // ===== CRUD ADMIN RECURSOS / LIBROS / TUTORIALES =====
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Post('admin/resources')
  createResource(@Body() dto: CreateLibraryResourceDto) {
    return this.libraryService.createResource(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/resources/:id')
  updateResource(@Param('id') id: string, @Body() dto: UpdateLibraryResourceDto) {
    return this.libraryService.updateResource(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Delete('admin/resources/:id')
  deleteResource(@Param('id') id: string) {
    return this.libraryService.deleteResource(id);
  }
}
