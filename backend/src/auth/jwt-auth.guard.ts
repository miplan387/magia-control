import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { SupabaseService } from '../lib/supabase.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token de autorización no proporcionado');
    }

    const token = authHeader.split(' ')[1];

    try {
      // Validar el token JWT con Supabase Client
      const { data, error } = await this.supabaseService.client.auth.getUser(token);

      if (error || !data.user) {
        throw new UnauthorizedException('Token inválido o expirado');
      }

      const sbUser = data.user;

      // Obtener o sincronizar el usuario en la base de datos PostgreSQL mediante Prisma
      let user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { supabaseId: sbUser.id },
            { email: sbUser.email },
          ],
        },
      });

      if (!user && sbUser.email) {
        user = await this.prisma.user.create({
          data: {
            supabaseId: sbUser.id,
            email: sbUser.email,
            name: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || sbUser.email.split('@')[0],
            role: 'user',
          },
        });
      }

      if (!user) {
        throw new UnauthorizedException('Usuario no encontrado en la base de datos');
      }

      // Adjuntar el objeto usuario autenticado a la petición HTTP
      request.user = user;
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException('Error al validar la sesión del usuario');
    }
  }
}
