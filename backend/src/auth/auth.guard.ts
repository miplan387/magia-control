import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token de autorización no proporcionado');
    }

    const token = authHeader.split(' ')[1];

    try {
      // Decodifica el token emitido por Supabase o JWT local
      const decoded: any = jwt.decode(token);
      if (!decoded || (!decoded.sub && !decoded.email)) {
        throw new UnauthorizedException('Token inválido');
      }

      const email = decoded.email;
      const supabaseId = decoded.sub;

      // Buscar usuario en base de datos local
      let user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { supabaseId: supabaseId },
            { email: email },
          ],
        },
      });

      // Si no existe pero el token es válido, se autosemilla con rol por defecto 'user'
      if (!user && email) {
        user = await this.prisma.user.create({
          data: {
            email: email,
            supabaseId: supabaseId || null,
            name: decoded.user_metadata?.full_name || email.split('@')[0],
            role: 'user',
          },
        });
      }

      if (!user) {
        throw new UnauthorizedException('Usuario no encontrado en la base de datos');
      }

      // Adjuntar usuario verificado a la petición HTTP
      request.user = user;
      return true;
    } catch (err) {
      throw new UnauthorizedException('Error al validar sesión de usuario');
    }
  }
}
