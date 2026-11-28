import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PremiumGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Autenticación requerida');
    }

    if (user.role === Role.admin) {
      return true;
    }

    const activeSub = await this.prisma.subscription.findFirst({
      where: {
        userId: user.id,
        status: 'active',
        plan: { price: { gt: 0 } },
      },
      include: { plan: true },
    });

    if (!activeSub) {
      throw new ForbiddenException(
        'Esta funcionalidad requiere un plan Premium activo en MagIA-Control.',
      );
    }

    return true;
  }
}
