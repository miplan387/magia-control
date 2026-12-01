import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';

export interface SyncUserDto {
  supabaseId: string;
  email: string;
  name?: string;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async syncUser(dto: SyncUserDto) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { supabaseId: dto.supabaseId },
          { email: dto.email },
        ],
      },
    });

    if (existing) {
      return this.prisma.user.update({
        where: { id: existing.id },
        data: {
          supabaseId: dto.supabaseId,
          name: dto.name || existing.name,
        },
      });
    }

    // Por defecto el primer usuario o usuario nuevo recibe rol 'user'
    return this.prisma.user.create({
      data: {
        supabaseId: dto.supabaseId,
        email: dto.email,
        name: dto.name || dto.email.split('@')[0],
        role: Role.user,
      },
    });
  }

  async getAllUsers() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        organizationId: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { projects: true },
        },
      },
    });
  }

  async updateProfile(userId: string, name: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { name: name.trim() },
    });

    const { passwordHash: _removed, ...safeUser } = updated;
    return safeUser;
  }

  async updateUserRole(userId: string, role: Role, organizationId?: string | null) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (organizationId) {
      const org = await this.prisma.organization.findUnique({ where: { id: organizationId } });
      if (!org) {
        throw new NotFoundException('Organización/Colegio no encontrado');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        role,
        ...(organizationId !== undefined ? { organizationId: organizationId || null } : {}),
      },
    });
    const { passwordHash: _removed, ...safeUser } = updated;
    return safeUser;
  }
}
