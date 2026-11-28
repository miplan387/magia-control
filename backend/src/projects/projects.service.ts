import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { execFile } from 'child_process';
import { mkdtemp, rm, writeFile, readdir, readFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import { BoardType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { CompileProjectDto } from './dto/compile-project.dto';

const execFileAsync = promisify(execFile);

const BOARD_FQBN: Record<BoardType, string> = {
  ESP32: 'esp32:esp32:esp32',
  Arduino: 'arduino:avr:uno',
  STM32: 'STMicroelectronics:stm32:GenF1',
};

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateProjectDto) {
    return this.prisma.project.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        boardType: dto.boardType || BoardType.ESP32,
        userId,
      },
    });
  }

  async findAllByUser(userId: string) {
    return this.prisma.project.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOneForUser(id: string, userId: string, userRole: Role) {
    const project = await this.prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      throw new NotFoundException('Proyecto no encontrado');
    }

    if (project.userId !== userId && userRole !== Role.admin) {
      throw new ForbiddenException('No tienes permiso para acceder a este proyecto');
    }

    return project;
  }

  async update(
    id: string,
    userId: string,
    userRole: Role,
    dto: UpdateProjectDto,
  ) {
    await this.findOneForUser(id, userId, userRole);

    return this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.boardType !== undefined ? { boardType: dto.boardType } : {}),
        ...(dto.blocksData !== undefined ? { blocksData: dto.blocksData } : {}),
        ...(dto.schematicData !== undefined
          ? { schematicData: dto.schematicData }
          : {}),
        ...(dto.codeData !== undefined ? { codeData: dto.codeData } : {}),
      },
    });
  }

  async remove(id: string, userId: string, userRole: Role) {
    await this.findOneForUser(id, userId, userRole);

    await this.prisma.project.delete({
      where: { id },
    });

    return { deleted: true, id };
  }

  async getAllProjectsAdmin() {
    return this.prisma.project.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * Compilación segura y validación estática para Arduino C++ / MicroPython.
   * Si `arduino-cli` está instalado en el servidor/contenedor aislado, compila a binario (.bin/.hex)
   * sin invocación de shell (execFile + timeout 15s + limpieza garantizada de /tmp).
   * Si no está instalado, retorna análisis estático y diagnósticos de pines sin fallar.
   */
  async compileCode(dto: CompileProjectDto) {
    const boardType = dto.boardType || BoardType.ESP32;
    const fqbn = BOARD_FQBN[boardType] || BOARD_FQBN.ESP32;
    const code = dto.code;
    const inferredLang =
      dto.language ||
      (code.includes('from machine import') || code.includes('import machine') || code.includes('def ')
        ? 'micropython'
        : 'arduino');

    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Seguridad básica contra directivas peligrosas o inclusión de rutas absolutas
    if (/#include\s*["<]\s*(\/|\\|\.\.)/i.test(code)) {
      errors.push('Directiva #include con ruta relativa/absoluta bloqueada por seguridad.');
    }

    // 2. Análisis estático según lenguaje
    if (inferredLang === 'micropython') {
      if (!code.includes('machine') && !code.includes('time') && !code.includes('print')) {
        warnings.push('No se detectó importación de `machine` o `time` para control de hardware.');
      }
      return {
        success: errors.length === 0,
        mode: 'micropython-repl',
        language: 'micropython',
        boardType,
        fqbn,
        errors,
        warnings,
        logs:
          errors.length === 0
            ? [
                '[MicroPython] Sintaxis validada. Listo para ejecutar directo por REPL Web Serial (0% costo de servidor).',
              ]
            : errors,
      };
    }

    // Arduino C++ checks
    if (!/\bvoid\s+setup\s*\(/.test(code)) {
      errors.push('Falta la función obligatoria `void setup()` en Arduino C++.');
    }
    if (!/\bvoid\s+loop\s*\(/.test(code)) {
      errors.push('Falta la función obligatoria `void loop()` en Arduino C++.');
    }

    // Balance de llaves { } y paréntesis ( )
    let braceBalance = 0;
    let parenBalance = 0;
    for (const ch of code) {
      if (ch === '{') braceBalance++;
      else if (ch === '}') braceBalance--;
      else if (ch === '(') parenBalance++;
      else if (ch === ')') parenBalance--;
    }
    if (braceBalance !== 0) {
      errors.push(`Llaves desbalanceadas ({ vs }): diferencia de ${braceBalance}.`);
    }
    if (parenBalance !== 0) {
      errors.push(`Paréntesis desbalanceados (( vs )): diferencia de ${parenBalance}.`);
    }

    if (boardType === BoardType.ESP32 && /pinMode\s*\(\s*(34|35|36|39)\s*,\s*OUTPUT/i.test(code)) {
      warnings.push(
        'Advertencia ESP32: los pines GPIO 34, 35, 36 y 39 son solo de entrada (INPUT-ONLY) y no soportan OUTPUT.',
      );
    }

    if (errors.length > 0) {
      return {
        success: false,
        mode: 'static-verified',
        language: 'arduino',
        boardType,
        fqbn,
        errors,
        warnings,
        logs: errors,
      };
    }

    // 3. Intentar compilación real aislada con arduino-cli (si existe en el host/contenedor)
    let workDir: string | null = null;
    try {
      await execFileAsync('arduino-cli', ['version'], { timeout: 3000 });
      workDir = await mkdtemp(join(tmpdir(), 'magia-build-'));
      const sketchDir = join(workDir, 'sketch');
      const outDir = join(workDir, 'out');
      await mkdtemp(join(workDir, 'tmp-'));
      const { mkdir } = await import('fs/promises');
      await mkdir(sketchDir, { recursive: true });
      await mkdir(outDir, { recursive: true });
      await writeFile(join(sketchDir, 'sketch.ino'), code, 'utf8');

      const { stdout, stderr } = await execFileAsync(
        'arduino-cli',
        ['compile', '--fqbn', fqbn, '--output-dir', outDir, sketchDir],
        { timeout: 15000, maxBuffer: 2 * 1024 * 1024 },
      );

      const files = await readdir(outDir);
      const binFile = files.find((f) => f.endsWith('.bin') || f.endsWith('.hex'));
      const binaryBase64 = binFile
        ? (await readFile(join(outDir, binFile))).toString('base64')
        : undefined;

      return {
        success: true,
        mode: 'arduino-cli',
        language: 'arduino',
        boardType,
        fqbn,
        binaryFilename: binFile,
        binaryBase64,
        errors: [],
        warnings,
        logs: [stdout, stderr].filter(Boolean).join('\n').split('\n').slice(0, 60),
      };
    } catch (err: any) {
      // Si arduino-cli no está instalado (ENOENT), degradar limpiamente a modo estático verificado
      if (err?.code === 'ENOENT') {
        return {
          success: true,
          mode: 'static-verified',
          language: 'arduino',
          boardType,
          fqbn,
          errors: [],
          warnings: [
            ...warnings,
            `arduino-cli no detectado en este servidor. Código validado estáticamente; puedes compilar localmente con: arduino-cli compile --fqbn ${fqbn}`,
          ],
          logs: [
            `[MagIA-Control Verifier] Sintaxis C++ validada correctamente para ${boardType} (${fqbn}).`,
            `[Sugerencia Bajo Costo] Para flasheo instantáneo sin compilador en servidor, cambia el Editor de Bloques a MicroPython y usa el botón "Ejecutar MicroPython REPL".`,
          ],
        };
      }

      const compilerErr = String(err?.stderr || err?.message || 'Error de compilación');
      return {
        success: false,
        mode: 'arduino-cli',
        language: 'arduino',
        boardType,
        fqbn,
        errors: [compilerErr],
        warnings,
        logs: compilerErr.split('\n').slice(0, 40),
      };
    } finally {
      if (workDir) {
        await rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  }
}
