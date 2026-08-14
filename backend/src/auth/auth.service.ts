import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../lib/supabase.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseService: SupabaseService,
  ) { }

  async register(registerDto: RegisterDto) {
    const { email, password, name } = registerDto;
    //const client = this.supabaseService.client;
    const client = this.supabaseService.getClient();

    // 1. Crear usuario en Supabase Auth
    const { data: sbData, error: sbError } = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          name: name,
        },
      },
    });

    if (sbError) {
      throw new BadRequestException(`Error al registrar en Supabase: ${sbError.message}`);
    }

    if (!sbData.user) {
      throw new BadRequestException('No se pudo crear el usuario en Supabase');
    }

    const supabaseId = sbData.user.id;

    // 2. Sincronizar / crear usuario en PostgreSQL vía Prisma
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [{ supabaseId }, { email }],
      },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          supabaseId,
          email,
          name,
          role: 'user',
        },
      });
    } else if (!user.supabaseId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          supabaseId,
          name: name || user.name,
        },
      });
    }

    return {
      message: 'Usuario registrado exitosamente',
      user,
      session: sbData.session,
      token: sbData.session?.access_token || null,
    };
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;
    //const client = this.supabaseService.client;
    const client = this.supabaseService.getClient();
    // 1. Iniciar sesión en Supabase Auth
    const { data: sbData, error: sbError } = await client.auth.signInWithPassword({
      email,
      password,
    });

    if (sbError) {
      throw new UnauthorizedException(`Credenciales inválidas: ${sbError.message}`);
    }

    if (!sbData.user) {
      throw new UnauthorizedException('No se pudo autenticar el usuario en Supabase');
    }

    const supabaseId = sbData.user.id;

    // 2. Buscar/Sincronizar usuario en PostgreSQL vía Prisma
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [{ supabaseId }, { email }],
      },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          supabaseId,
          email,
          name: sbData.user.user_metadata?.full_name || sbData.user.user_metadata?.name || email.split('@')[0],
          role: 'user',
        },
      });
    } else if (!user.supabaseId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { supabaseId },
      });
    }

    return {
      message: 'Inicio de sesión exitoso',
      user,
      session: sbData.session,
      token: sbData.session?.access_token || null,
    };
  }
}
