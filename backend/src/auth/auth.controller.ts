import { Controller, Post, Body, HttpCode, HttpStatus, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    const result = await this.authService.login(loginDto);

    // 🔥 Si el servicio devuelve undefined, evitamos el 204 y mostramos un error claro
    if (!result) {
      throw new BadRequestException(
        'El servicio de autenticación no devolvió datos. Asegúrate de que auth.service.ts tenga un return explícito con el objeto del usuario y el token.'
      );
    }

    return result;
  }
}