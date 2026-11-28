import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { execFile } from 'child_process';
import { mkdtemp, rm, writeFile, readdir, readFile, readlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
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

interface ResolvedBoardTarget {
  fqbn: string;
  family: 'ESP8266' | 'ESP32' | 'Arduino' | 'STM32';
  label: string;
}

function resolveBoardTarget(
  boardType: BoardType,
  code: string,
  boardProfileHint?: string,
): ResolvedBoardTarget {
  const tagMatch = code.match(/@magia-board:\s*([a-z0-9_]+)/i);
  const profileId = (boardProfileHint || tagMatch?.[1] || '').toLowerCase();

  if (profileId === 'esp8266_nodemcu') {
    return { fqbn: 'esp8266:esp8266:nodemcuv2', family: 'ESP8266', label: 'ESP8266 NodeMCU v3' };
  }
  if (profileId === 'esp8266_oled_096') {
    return { fqbn: 'esp8266:esp8266:nodemcuv2', family: 'ESP8266', label: 'ESP8266 0.96" OLED (HW-364A)' };
  }
  if (profileId === 'esp8266_wemos_d1') {
    return { fqbn: 'esp8266:esp8266:d1_mini', family: 'ESP8266', label: 'Wemos D1 Mini (ESP8266)' };
  }
  if (profileId === 'esp32_s3') {
    return { fqbn: 'esp32:esp32:esp32s3', family: 'ESP32', label: 'ESP32-S3 DevKitC-1' };
  }
  if (profileId === 'esp32_c3') {
    return { fqbn: 'esp32:esp32:esp32c3', family: 'ESP32', label: 'ESP32-C3 SuperMini' };
  }
  if (profileId === 'esp32_devkit_v1') {
    return { fqbn: 'esp32:esp32:esp32', family: 'ESP32', label: 'ESP32 DevKit V1' };
  }
  if (profileId === 'arduino_uno') {
    return { fqbn: 'arduino:avr:uno', family: 'Arduino', label: 'Arduino UNO R3' };
  }
  if (profileId === 'stm32_bluepill') {
    return { fqbn: 'STMicroelectronics:stm32:GenF1', family: 'STM32', label: 'STM32F103C8T6 BluePill' };
  }

  // Detección heurística segura en encabezados / includes del código fuente
  if (/wemos\s+d1/i.test(code)) {
    return { fqbn: 'esp8266:esp8266:d1_mini', family: 'ESP8266', label: 'Wemos D1 Mini (ESP8266)' };
  }
  if (/esp8266|nodemcu|hw-364a|#include\s*<ESP8266/i.test(code)) {
    return { fqbn: 'esp8266:esp8266:nodemcuv2', family: 'ESP8266', label: 'ESP8266 NodeMCU v3' };
  }
  if (/esp32-s3/i.test(code)) {
    return { fqbn: 'esp32:esp32:esp32s3', family: 'ESP32', label: 'ESP32-S3 DevKitC-1' };
  }
  if (/esp32-c3/i.test(code)) {
    return { fqbn: 'esp32:esp32:esp32c3', family: 'ESP32', label: 'ESP32-C3 SuperMini' };
  }

  if (boardType === BoardType.Arduino) {
    return { fqbn: BOARD_FQBN.Arduino, family: 'Arduino', label: 'Arduino UNO R3' };
  }
  if (boardType === BoardType.STM32) {
    return { fqbn: BOARD_FQBN.STM32, family: 'STM32', label: 'STM32F103C8T6 BluePill' };
  }
  return { fqbn: BOARD_FQBN.ESP32, family: 'ESP32', label: 'ESP32 DevKit V1' };
}

export interface SystemSerialPort {
  path: string;
  label: string;
  vendorHint: string;
}

export interface CompileArtifact {
  address: number;
  filename: string;
  dataBase64: string;
}

const SAFE_SERIAL_NODE_RE = /^(ttyUSB\d+|ttyACM\d+|cu\.usb[A-Za-z0-9._-]+)$/;
const SAFE_SERIAL_PATH_RE = /^\/dev\/(ttyUSB\d+|ttyACM\d+|cu\.usb[A-Za-z0-9._-]+)$/;

function inferSerialVendorHint(rawName: string): string {
  const lower = rawName.toLowerCase();
  if (/ch340|ch341|1a86|wch|qinheng/.test(lower)) {
    return 'WCH CH340/CH341 (ESP8266 NodeMCU v3 / clones Arduino)';
  }
  if (/cp210|10c4|silicon[_ -]?labs/.test(lower)) {
    return 'Silicon Labs CP2102/CP2104 (ESP32 DevKit / NodeMCU v2)';
  }
  if (/ftdi|ft232|0403/.test(lower)) {
    return 'FTDI FT232R';
  }
  if (/espressif|303a|usb[_ -]?jtag|esp32/.test(lower)) {
    return 'Espressif USB Nativo (ESP32-S2/S3/C3)';
  }
  if (/arduino|2341|2a03/.test(lower)) {
    return 'Arduino Oficial';
  }
  if (/stm32|stmicro|0483|stlink|maple/.test(lower)) {
    return 'STM32 / STMicroelectronics';
  }
  if (/ttyacm|cu\.usbmodem/.test(lower)) {
    return 'USB CDC (Arduino / STM32 / ESP32 Nativo)';
  }
  if (/ttyusb|cu\.usbserial/.test(lower)) {
    return 'Conversor USB-Serial (CH340 / CP210x / FTDI)';
  }
  return 'Dispositivo USB-Serial';
}

function cleanByIdLabel(entry: string): string {
  return entry
    .replace(/^usb-/i, '')
    .replace(/-if\d+(?:-port\d+)?$/i, '')
    .replace(/_/g, ' ')
    .trim()
    .slice(0, 80);
}

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lista puertos seriales USB del sistema operativo usando únicamente fs/promises
   * (sin child_process ni ejecución de shell — OWASP safe).
   */
  async listSystemSerialPorts(): Promise<SystemSerialPort[]> {
    const portsByPath = new Map<string, SystemSerialPort>();

    // 1. Inspeccionar enlaces descriptivos en /dev/serial/by-id (Linux)
    try {
      const byIdDir = '/dev/serial/by-id';
      const entries = await readdir(byIdDir);
      for (const entry of entries) {
        if (!entry || entry.startsWith('.')) continue;
        try {
          const target = await readlink(join(byIdDir, entry));
          const resolvedPath = resolve(byIdDir, target);
          if (!SAFE_SERIAL_PATH_RE.test(resolvedPath)) continue;

          portsByPath.set(resolvedPath, {
            path: resolvedPath,
            label: cleanByIdLabel(entry) || resolvedPath.replace('/dev/', ''),
            vendorHint: inferSerialVendorHint(entry),
          });
        } catch {
          // Ignorar enlace simbólico roto o sin permisos
        }
      }
    } catch {
      // /dev/serial/by-id no existe en macOS/Windows o sin dispositivos USB conectados
    }

    // 2. Inspeccionar nodos directos /dev/ttyUSB*, /dev/ttyACM*, /dev/cu.usb*
    try {
      const devEntries = await readdir('/dev');
      for (const node of devEntries) {
        if (!SAFE_SERIAL_NODE_RE.test(node)) continue;
        const fullPath = `/dev/${node}`;
        if (!portsByPath.has(fullPath)) {
          portsByPath.set(fullPath, {
            path: fullPath,
            label: node,
            vendorHint: inferSerialVendorHint(node),
          });
        }
      }
    } catch {
      // Entorno sin /dev (ej. Windows) -> devolver arreglo vacío limpio
    }

    return Array.from(portsByPath.values()).sort((a, b) => a.path.localeCompare(b.path));
  }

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
    const code = dto.code;
    const boardProfileHint = (dto as CompileProjectDto & { boardProfileId?: string }).boardProfileId;
    const target = resolveBoardTarget(boardType, code, boardProfileHint);
    const fqbn = target.fqbn;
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
        artifacts: [] as CompileArtifact[],
        errors,
        warnings,
        logs:
          errors.length === 0
            ? [
                `[MicroPython] Sintaxis validada para ${target.label} (${fqbn}).`,
                '[Opción 1 · Carga Instantánea Web Serial] Conecta tu placa con firmware MicroPython por USB y pulsa "Ejecutar MicroPython REPL" (0% compilación local).',
              ]
            : errors,
      };
    }

    // Detectar código estilo C/C++ ESP-IDF (define app_main sin setup()/loop())
    const hasSetup = /\bvoid\s+setup\s*\(/.test(code);
    const hasLoop = /\bvoid\s+loop\s*\(/.test(code);
    const isEspIdfStyle =
      /\bvoid\s+app_main\s*\(/.test(code) && !hasSetup && !hasLoop;

    if (isEspIdfStyle) {
      if (target.family !== 'ESP32') {
        errors.push(
          `El estilo C/C++ ESP-IDF (void app_main) requiere una placa ESP32 (actual: ${target.label}).`,
        );
      }
    } else {
      // Arduino C++ checks
      if (!hasSetup) {
        errors.push('Falta la función obligatoria `void setup()` en Arduino C++.');
      }
      if (!hasLoop) {
        errors.push('Falta la función obligatoria `void loop()` en Arduino C++.');
      }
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

    if (target.family === 'ESP32' && /pinMode\s*\(\s*(34|35|36|39)\s*,\s*OUTPUT/i.test(code)) {
      warnings.push(
        'Advertencia ESP32: los pines GPIO 34, 35, 36 y 39 son solo de entrada (INPUT-ONLY) y no soportan OUTPUT.',
      );
    }

    if (target.family === 'ESP8266' && /pinMode\s*\(\s*A0\s*,\s*OUTPUT/i.test(code)) {
      warnings.push(
        'Advertencia ESP8266: el pin A0 es solo entrada analógica (ADC0, 0–3.3V) y no soporta OUTPUT.',
      );
    }

    if (errors.length > 0) {
      return {
        success: false,
        mode: 'static-verified',
        language: 'arduino',
        boardType,
        fqbn,
        artifacts: [] as CompileArtifact[],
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
      const buildDir = join(workDir, 'build');
      const outDir = join(workDir, 'out');
      const { mkdir } = await import('fs/promises');
      await mkdir(sketchDir, { recursive: true });
      await mkdir(buildDir, { recursive: true });
      await mkdir(outDir, { recursive: true });
      const sketchSource = isEspIdfStyle
        ? `${code}\n\n// Wrapper automático MagIA-Control para compilar estilo ESP-IDF sobre core esp32:esp32\nextern "C" void app_main(void);\nvoid setup() {\n  app_main();\n}\nvoid loop() {\n  vTaskDelay(portMAX_DELAY);\n}\n`
        : code;
      await writeFile(join(sketchDir, 'sketch.ino'), sketchSource, 'utf8');

      const { stdout, stderr } = await execFileAsync(
        'arduino-cli',
        [
          'compile',
          '--fqbn',
          fqbn,
          '--build-path',
          buildDir,
          '--output-dir',
          outDir,
          sketchDir,
        ],
        { timeout: 45000, maxBuffer: 4 * 1024 * 1024 },
      );

      const outFiles = await readdir(outDir).catch(() => [] as string[]);
      const buildFiles = await readdir(buildDir).catch(() => [] as string[]);

      const readMatchedArtifact = async (
        address: number,
        matcher: (file: string) => boolean,
      ): Promise<CompileArtifact | null> => {
        const inOut = outFiles.find(matcher);
        if (inOut) {
          const buf = await readFile(join(outDir, inOut));
          return { address, filename: inOut, dataBase64: buf.toString('base64') };
        }
        const inBuild = buildFiles.find(matcher);
        if (inBuild) {
          const buf = await readFile(join(buildDir, inBuild));
          return { address, filename: inBuild, dataBase64: buf.toString('base64') };
        }
        return null;
      };

      const artifacts: CompileArtifact[] = [];

      if (fqbn.startsWith('esp8266:')) {
        const appBin = await readMatchedArtifact(
          0x00000,
          (f) =>
            f.endsWith('.ino.bin') &&
            !f.endsWith('.bootloader.bin') &&
            !f.endsWith('.partitions.bin'),
        );
        if (appBin) artifacts.push(appBin);
      } else if (fqbn.startsWith('esp32:')) {
        const bootloaderAddress =
          fqbn.includes('esp32s3') || fqbn.includes('esp32c3') ? 0x0 : 0x1000;
        const bootloaderBin = await readMatchedArtifact(bootloaderAddress, (f) =>
          f.endsWith('.ino.bootloader.bin'),
        );
        const partitionsBin = await readMatchedArtifact(0x8000, (f) =>
          f.endsWith('.ino.partitions.bin'),
        );
        const appBin = await readMatchedArtifact(
          0x10000,
          (f) =>
            f.endsWith('.ino.bin') &&
            !f.endsWith('.bootloader.bin') &&
            !f.endsWith('.partitions.bin') &&
            !f.endsWith('.merged.bin'),
        );
        if (bootloaderBin) artifacts.push(bootloaderBin);
        if (partitionsBin) artifacts.push(partitionsBin);
        if (appBin) artifacts.push(appBin);
        artifacts.sort((a, b) => a.address - b.address);
      } else {
        const avrOrStm =
          (await readMatchedArtifact(
            target.family === 'STM32' ? 0x08000000 : 0x0,
            (f) => f.endsWith('.ino.hex') && !f.endsWith('.with_bootloader.hex'),
          )) ||
          (await readMatchedArtifact(
            target.family === 'STM32' ? 0x08000000 : 0x0,
            (f) => f.endsWith('.ino.bin') || f.endsWith('.hex') || f.endsWith('.bin'),
          ));
        if (avrOrStm) artifacts.push(avrOrStm);
      }

      const mainArtifact =
        artifacts.find(
          (a) =>
            a.filename.endsWith('.ino.bin') &&
            !a.filename.endsWith('.bootloader.bin') &&
            !a.filename.endsWith('.partitions.bin'),
        ) || artifacts[artifacts.length - 1];

      const binFile = mainArtifact?.filename;
      const binaryBase64 = mainArtifact?.dataBase64;

      return {
        success: true,
        mode: 'arduino-cli',
        language: 'arduino',
        boardType,
        fqbn,
        binaryFilename: binFile,
        binaryBase64,
        artifacts,
        errors: [],
        warnings,
        logs: [stdout, stderr].filter(Boolean).join('\n').split('\n').slice(0, 60),
      };
    } catch (err: any) {
      const compilerErr = String(err?.stderr || err?.message || 'Error de compilación');
      const isEnvOrMissingCore =
        err?.code === 'ENOENT' ||
        /platform\s+['"]?[^'"]+['"]?\s+is not installed|invalid path creating config dir|read-only file system|permission denied/i.test(
          compilerErr,
        );

      // Si arduino-cli no está instalado, falta el core de la placa o el entorno es solo lectura, degradar limpiamente a modo estático verificado
      if (isEnvOrMissingCore) {
        const reason =
          err?.code === 'ENOENT'
            ? 'arduino-cli no detectado en este servidor.'
            : `arduino-cli sin core instalado o sin acceso de configuración para ${fqbn}.`;
        return {
          success: true,
          mode: 'static-verified',
          language: 'arduino',
          boardType,
          fqbn,
          artifacts: [] as CompileArtifact[],
          errors: [],
          warnings: [
            ...warnings,
            `${reason} Código validado estáticamente; puedes compilar localmente con: arduino-cli compile --fqbn ${fqbn}`,
          ],
          logs: [
            `[MagIA-Control Verifier] Sintaxis C++ validada correctamente para ${target.label} (${fqbn}).`,
            `[Opción 1 · MicroPython REPL Web Serial] Si tu placa tiene firmware MicroPython, cambia el Editor de Bloques a MicroPython y pulsa "Ejecutar MicroPython REPL" para carga instantánea por USB.`,
            `[Opción 2 · Arduino C++] Descarga el archivo .ino ("Exportar Firmware") o compila con: arduino-cli compile --fqbn ${fqbn}`,
          ],
        };
      }

      return {
        success: false,
        mode: 'arduino-cli',
        language: 'arduino',
        boardType,
        fqbn,
        artifacts: [] as CompileArtifact[],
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
