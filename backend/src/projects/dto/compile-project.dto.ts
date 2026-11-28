import { IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { BoardType } from '@prisma/client';

export class CompileProjectDto {
  @IsString()
  @IsNotEmpty({ message: 'El código fuente no puede estar vacío' })
  @MaxLength(50000, { message: 'El código excede el límite seguro de 50 KB' })
  code: string;

  @IsOptional()
  @IsEnum(BoardType)
  boardType?: BoardType;

  @IsOptional()
  @IsIn(['arduino', 'micropython'])
  language?: 'arduino' | 'micropython';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  projectName?: string;
}
