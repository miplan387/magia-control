import {
  Allow,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BoardType } from '@prisma/client';

export class UpdateProjectDto {
  @IsOptional()
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El nombre no puede superar los 100 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto' })
  @MaxLength(500, { message: 'La descripción no puede superar los 500 caracteres' })
  description?: string;

  @IsOptional()
  @IsEnum(BoardType, {
    message: 'El microcontrolador debe ser ESP32, Arduino o STM32',
  })
  boardType?: BoardType;

  @IsOptional()
  @Allow()
  blocksData?: any;

  @IsOptional()
  @Allow()
  schematicData?: any;

  @IsOptional()
  @IsString()
  codeData?: string;
}
