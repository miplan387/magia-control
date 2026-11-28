import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const DEFAULT_DEV_JWT_SECRET = 'magia-control-local-dev-secret-change-in-prod';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getJwtSecret(): string {
    return this.configService.get<string>('JWT_SECRET') || DEFAULT_DEV_JWT_SECRET;
  }

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const derivedKey = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derivedKey}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 2) {
      return false;
    }
    const [salt, keyHex] = parts;
    const derivedKey = scryptSync(password, salt, 64);
    const keyBuffer = Buffer.from(keyHex, 'hex');

    if (derivedKey.length !== keyBuffer.length) {
      return false;
    }

    return timingSafeEqual(derivedKey, keyBuffer);
  }

  private signToken(user: { id: string; email: string; role: string }): string {
    return jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      this.getJwtSecret(),
      { expiresIn: '7d' },
    );
  }

  async register(registerDto: RegisterDto) {
    const email = registerDto.email.trim().toLowerCase();
    const name = registerDto.name.trim();
    const { password } = registerDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    const passwordHash = this.hashPassword(password);

    let user;
    if (existingUser) {
      if (existingUser.passwordHash) {
        throw new ConflictException(
          'Ya existe una cuenta registrada con este correo electrónico',
        );
      }

      // Usuario previo sin contraseña local (migrado desde Supabase): establecer contraseña local
      user = await this.prisma.user.update({
        where: { id: existingUser.id },
        data: {
          passwordHash,
          name: name || existingUser.name,
        },
      });
    } else {
      user = await this.prisma.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: 'user',
        },
      });
    }

    const token = this.signToken(user);
    const { passwordHash: _removed, ...safeUser } = user;

    return {
      message: 'Usuario registrado exitosamente',
      user: safeUser,
      token,
    };
  }

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();
    const { password } = loginDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Correo electrónico o contraseña incorrectos');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'Esta cuenta no tiene contraseña local configurada. Regístrate con este correo para crear una contraseña local.',
      );
    }

    const isPasswordValid = this.verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Correo electrónico o contraseña incorrectos');
    }

    const token = this.signToken(user);
    const { passwordHash: _removed, ...safeUser } = user;

    return {
      message: 'Inicio de sesión exitoso',
      user: safeUser,
      token,
    };
  }
}
