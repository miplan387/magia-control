import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

class SyncUserBodyDto {
  @IsString()
  @IsNotEmpty()
  supabaseId: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  name?: string;
}

class UpdateRoleDto {
  @IsEnum(Role, { message: 'El rol debe ser user, admin, institution o guardian' })
  role: Role;

  @IsOptional()
  @IsString()
  organizationId?: string | null;
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Post('sync')
  async sync(@Body() dto: SyncUserBodyDto) {
    return this.usersService.syncUser(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getProfile(@Req() req: any) {
    return req.user;
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.id, dto.name);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Get('admin/all')
  async getAllUsers() {
    return this.usersService.getAllUsers();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.admin)
  @Patch('admin/:id/role')
  async updateRole(@Param('id') userId: string, @Body() dto: UpdateRoleDto) {
    return this.usersService.updateUserRole(userId, dto.role, dto.organizationId);
  }
}
