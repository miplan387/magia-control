import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_DEV_JWT_SECRET = 'magia-control-local-dev-secret-change-in-prod';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token de autorización no proporcionado');
    }

    const token = authHeader.split(' ')[1];
    const secret =
      this.configService.get<string>('JWT_SECRET') || DEFAULT_DEV_JWT_SECRET;

    try {
      const decoded: any = jwt.verify(token, secret);
      if (!decoded || (!decoded.sub && !decoded.email)) {
        throw new UnauthorizedException('Token inválido');
      }

      const user = await this.prisma.user.findFirst({
        where: {
          OR: [
            ...(decoded.sub ? [{ id: decoded.sub }] : []),
            ...(decoded.email ? [{ email: decoded.email }] : []),
          ],
        },
      });

      if (!user) {
        throw new UnauthorizedException('Usuario no encontrado en la base de datos');
      }

      const { passwordHash: _removed, ...safeUser } = user;
      request.user = safeUser;
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Error al validar sesión de usuario');
    }
  }
}
