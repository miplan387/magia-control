import { ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatMode } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SystemSettingsService } from '../settings/system-settings.service';

export interface AiChatInput {
  message: string;
  mode: ChatMode;
  projectId?: string;
  context?: {
    boardType?: string;
    codeData?: string;
    schematicSummary?: string;
    errorLog?: string;
    lessonContext?: string;
  };
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

const SLIDING_WINDOW_LIMIT = 8;
const MEMORY_CACHE_MAX = 120;

@Injectable()
export class AiService {
  private readonly memoryCache = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly settings?: SystemSettingsService,
  ) {}

  buildCacheKey(mode: ChatMode, message: string, lessonContext?: string): string {
    const normalizedMsg = message
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[¿?¡!.,;:]+/g, '')
      .replace(/\s+/g, ' ');
    const normalizedLesson = (lessonContext || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .slice(0, 120);
    return createHash('sha256')
      .update(`${mode}|${normalizedLesson}|${normalizedMsg}`)
      .digest('hex');
  }

  private setMemoryCache(key: string, value: string) {
    if (this.memoryCache.size >= MEMORY_CACHE_MAX) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey) this.memoryCache.delete(oldestKey);
    }
    this.memoryCache.set(key, value);
  }

  private async lookupCache(cacheKey: string): Promise<string | null> {
    const mem = this.memoryCache.get(cacheKey);
    if (mem) return mem;

    try {
      const hit = await this.prisma.aiCache.findUnique({ where: { cacheKey } });
      if (hit) {
        this.setMemoryCache(cacheKey, hit.response);
        this.prisma.aiCache
          .update({ where: { cacheKey }, data: { hits: { increment: 1 } } })
          .catch(() => {});
        return hit.response;
      }
    } catch {
      // Si la tabla AiCache aún no fue creada en BD, usar solo caché en memoria
    }
    return null;
  }

  private async storeCache(
    cacheKey: string,
    mode: ChatMode,
    prompt: string,
    response: string,
  ): Promise<void> {
    this.setMemoryCache(cacheKey, response);
    try {
      await this.prisma.aiCache.upsert({
        where: { cacheKey },
        update: { response, hits: { increment: 1 } },
        create: {
          cacheKey,
          mode,
          prompt: prompt.slice(0, 500),
          response,
        },
      });
    } catch {
      // Ignorar si la tabla aún no existe
    }
  }

  private buildSystemPrompt(mode: ChatMode, contextText: string): string {
    if (mode === ChatMode.tutor) {
      return [
        'Eres "MagIA", el asistente mágico y tutor educativo de la plataforma MagIA-Control.',
        'Actúas en MODO TUTOR (para niños, adolescentes y estudiantes).',
        'Reglas: sé amable, paciente y motivador; usa analogías claras de la vida real; guía paso a paso haciendo preguntas cortas y dando pistas en lugar de entregar toda la solución sin explicar; recuerda siempre la seguridad eléctrica; sé conciso (máximo 180 palabras).',
        contextText ? `\nContexto actual:\n${contextText}` : '',
      ].join(' ');
    }

    return [
      'Eres "MagIA", el agente de ingeniería embebida de la plataforma MagIA-Control.',
      'Actúas en MODO AGENTE (para makers avanzados, técnicos y profesionales).',
      'Reglas: sé conciso, preciso y técnico; entrega código Arduino C++ / MicroPython limpio, optimizado y listo para producción; identifica bugs de pines, temporización, memoria, PWM, BLE, Wi-Fi o electrónica; sugiere mejores prácticas y BOM si corresponde.',
      contextText ? `\nContexto actual:\n${contextText}` : '',
    ].join(' ');
  }

  private async callExternalLlm(
    systemPrompt: string,
    history: HistoryTurn[],
    userMessage: string,
  ): Promise<{ text: string; provider: string } | null> {
    // Ventana deslizante estricta (últimos 8 turnos) para reducir consumo de tokens ~60%
    const windowTurns = history.slice(-SLIDING_WINDOW_LIMIT);

    const geminiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (geminiKey && !geminiKey.includes('your-') && geminiKey.length > 15) {
      try {
        const contents = [
          ...windowTurns.map((t) => ({
            role: t.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: t.content.slice(0, 900) }],
          })),
          { role: 'user', parts: [{ text: userMessage }] },
        ];
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents,
            }),
          },
        );
        if (res.ok) {
          const data: any = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return { text, provider: 'gemini' };
          }
        }
      } catch {
        // Continúa al siguiente proveedor o motor local
      }
    }

    const openAiKey = this.configService.get<string>('OPENAI_API_KEY');
    if (openAiKey && !openAiKey.includes('your-') && openAiKey.length > 15) {
      try {
        const messages = [
          { role: 'system', content: systemPrompt },
          ...windowTurns.map((t) => ({
            role: t.role,
            content: t.content.slice(0, 900),
          })),
          { role: 'user', content: userMessage },
        ];
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages,
          }),
        });
        if (res.ok) {
          const data: any = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text) {
            return { text, provider: 'openai' };
          }
        }
      } catch {
        // Continúa al motor local
      }
    }

    return null;
  }

  private buildSmartLocalReply(
    mode: ChatMode,
    message: string,
    boardType: string,
    hasCode: boolean,
    lessonContext?: string,
  ): string {
    const q = message.toLowerCase();
    const lessonBanner = lessonContext ? `📘 *(En contexto de: ${lessonContext.slice(0, 80)})*\n\n` : '';

    if (mode === ChatMode.tutor) {
      if (q.includes('led') || q.includes('resistencia') || q.includes('ohm')) {
        return `${lessonBanner}✨ ¡Excelente pregunta para tu placa **${boardType}**!\n\nPiensa en el voltaje como la presión del agua en una manguera y en la resistencia como una llave que controla el chorro. Si conectas un LED sin una resistencia de **220Ω o 330Ω**, pasa demasiada corriente y puede quemarse.\n\n**Pista rápida:** Usa $R = (V_{fuente} - V_{LED}) / I_{LED}$. ¿En qué pin conectaste el ánodo (pata larga) y el cátodo fue a **GND**?`;
      }
      if (q.includes('multimetro') || q.includes('multímetro') || q.includes('protoboard') || q.includes('continuidad')) {
        return `${lessonBanner}🧪 **Consejo de Laboratorio:**\n\n1. Para medir **Voltaje (V DC)** coloca las puntas en **paralelo** al componente.\n2. Para medir **Resistencia (Ω)** o **Continuidad (pitido)**, apaga SIEMPRE primero la alimentación del circuito.\n3. En la protoboard, los rieles (+) y (-) corren horizontalmente y las columnas A–E están unidas verticalmente (separadas del lado F–J por el canal central).`;
      }
      if (q.includes('transistor') || q.includes('rele') || q.includes('relé') || q.includes('diodo')) {
        return `${lessonBanner}🔌 Un pin de tu **${boardType}** solo entrega ~20–40 mA a 3.3V/5V: nunca alcanza para un motor de 12V. Por eso usamos un **transistor NPN** (como 2N2222) con una resistencia de base de 1 kΩ para activar la bobina de un **relé**, y un **diodo flyback** en antiparalelo para absorber el pico de voltaje al apagarlo.`;
      }
      if (q.includes('simul') || q.includes('error') || q.includes('no funciona')) {
        return `${lessonBanner}🧙‍♂️ ¡No te preocupes, todo ingeniero depura sus circuitos paso a paso!\n\nRevisemos 3 cosas rápidas en tu proyecto **${boardType}**:\n1. ¿Tienes un bloque de configuración inicial (\`pinMode\` o \`Al iniciar\`)?\n2. ¿Todos los componentes comparten **GND** común?\n3. ¿Qué esperabas que pasara vs. qué ocurrió en el simulador?\n\nDime qué componente estás probando y te daré la pista exacta.`;
      }
      if (q.includes('3d') || q.includes('carcasa') || q.includes('carton')) {
        return `${lessonBanner}🛠️ ¡Me encanta que quieras dejar atrás el cartón!\n\nPara una carcasa profesional en **PLA**, mide el largo y ancho de tu **${boardType}** y agrega **+0.4 mm de tolerancia** en cada hueco de tornillo o puerto USB. Prueba el **Visor 3D interactivo y Generador STL** en *Cursos -> Taller 3D* y luego busca un taller de impresión 3D en tu ciudad desde *Materiales*.`;
      }
      return `${lessonBanner}✨ ¡Hola! Soy **MagIA** en **Modo Tutor**.\n\nEstoy mirando tu entorno con **${boardType}**${hasCode ? ' y el código actual de tu proyecto' : ''}. Sobre *"${message}"*: dividámoslo en pasos pequeños.\n\n1. Primero define qué señal entra (sensor o botón) y qué sale (LED, servo o mensaje Serial).\n2. Prueba primero una acción sencilla en el **Editor de Bloques** o el **Simulador**.\n\n¿Qué parte quieres que expliquemos primero? *(Configura \`GEMINI_API_KEY\` u \`OPENAI_API_KEY\` en \`.env\` para LLM en la nube.)*`;
    }

    // Modo Agente (Profesional)
    if (q.includes('wifi') || q.includes('ble') || q.includes('websocket')) {
      return `${lessonBanner}⚡ **MagIA Agente (${boardType}) — Conectividad en Tiempo Real**\n\nPara control bidireccional de baja latencia en **${boardType}**, usa WebSockets sobre puerto 81 o Nordic UART Service en BLE:\n\n\`\`\`cpp\n#include <WiFi.h>\n#include <WebSocketsServer.h>\n\nWebSocketsServer ws(81);\nvoid onWsEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t len) {\n  if (type == WStype_TEXT) {\n    String cmd = String((char*)payload);\n    if (cmd == "LED:1") digitalWrite(2, HIGH);\n    if (cmd == "LED:0") digitalWrite(2, LOW);\n  }\n}\n\`\`\`\n\nConéctalo directamente desde **Conectar Hardware -> Wi-Fi (WebSockets)**.`;
    }
    if (q.includes('pwm') || q.includes('servo') || q.includes('motor')) {
      return `${lessonBanner}⚡ **MagIA Agente (${boardType}) — Control PWM / Actuadores**\n\n- En **ESP32**, evita usar pines solo-entrada (\`GPIO 34-39\`) para salidas PWM.\n- Para servos SG90/MG996R usa frecuencia de **50 Hz** y alimenta el motor con fuente externa de 5V compartiendo **GND** con el microcontrolador para evitar reinicios por caída de tensión (brownout).\n- Si necesitas código optimizado sin \`delay()\` bloqueante, pídeme una máquina de estados con \`millis()\`.`;
    }
    return `${lessonBanner}⚡ **MagIA Agente (${boardType})**\n\nAnálisis contextual recibido${hasCode ? ' (código del proyecto detectado)' : ''}:\n1. **Recomendación de arquitectura:** Evita \`delay()\` largos en \`loop()\` usando temporización no bloqueante con \`millis()\`, especialmente si vas a leer sensores y comunicarte por Serial/BLE/Wi-Fi.\n2. **Validación eléctrica:** Verifica niveles lógicos (**3.3V** en ESP32/STM32 vs **5V** en Arduino UNO) antes de conectar sensores externos.\n3. **Siguiente paso:** Pídeme *"genera código no bloqueante para..."* o *"revisa errores en mi código"*. *(Configura \`GEMINI_API_KEY\` u \`OPENAI_API_KEY\` en \`.env\` para conectar LLM en la nube.)*`;
  }

  async chat(userId: string, input: AiChatInput) {
    // 1. Verificar parámetros dinámicos desde SystemSetting (ai.enabled, ai.freeDailyLimit, ai.cacheEnabled)
    const aiEnabled = this.settings ? await this.settings.getBoolean('ai.enabled', true) : true;
    if (!aiEnabled) {
      throw new ForbiddenException(
        'El asistente MagIA se encuentra pausado temporalmente por el administrador.',
      );
    }

    const freeDailyLimit = this.settings
      ? await this.settings.getNumber('ai.freeDailyLimit', 10)
      : 10;
    const cacheEnabled = this.settings
      ? await this.settings.getBoolean('ai.cacheEnabled', true)
      : true;

    // Verificar cuota diaria para cuentas gratuitas (sin afectar a admins ni suscriptores activos)
    if (freeDailyLimit >= 0 && (this.prisma as any).chatMessage?.count) {
      try {
        let isExempt = false;
        if ((this.prisma as any).user?.findUnique) {
          const u = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
          });
          if (u?.role === 'admin') isExempt = true;
        }
        if (!isExempt && (this.prisma as any).subscription?.findFirst) {
          const activeSub = await this.prisma.subscription.findFirst({
            where: { userId, status: 'active' },
            include: { plan: true },
          });
          if (activeSub && (activeSub.plan?.price ?? 0) > 0) isExempt = true;
        }
        if (!isExempt) {
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);
          const usedToday = await this.prisma.chatMessage.count({
            where: { userId, role: 'user', createdAt: { gte: startOfDay } },
          });
          if (usedToday >= freeDailyLimit) {
            throw new ForbiddenException(
              `Alcanzaste el límite diario gratuito de ${freeDailyLimit} consultas con MagIA. Actualiza tu plan para acceso ilimitado.`,
            );
          }
        }
      } catch (err) {
        if (err instanceof ForbiddenException) throw err;
      }
    }

    let projectContext = '';
    let boardType = input.context?.boardType || 'ESP32';
    let hasCode = Boolean(input.context?.codeData);
    const lessonContext = input.context?.lessonContext?.trim();

    if (input.projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: input.projectId, userId },
      });
      if (project) {
        boardType = project.boardType;
        hasCode = Boolean(project.codeData || input.context?.codeData);
        projectContext = [
          `Proyecto: ${project.name} (${project.boardType})`,
          project.description ? `Descripción: ${project.description.slice(0, 200)}` : '',
          project.codeData ? `Resumen código:\n${project.codeData.slice(0, 1200)}` : '',
        ]
          .filter(Boolean)
          .join('\n');
      }
    }

    if (input.context?.codeData && !projectContext.includes(input.context.codeData.slice(0, 40))) {
      projectContext += `\nCódigo en editor:\n${input.context.codeData.slice(0, 1200)}`;
    }
    if (input.context?.schematicSummary) {
      projectContext += `\nEsquemático: ${input.context.schematicSummary.slice(0, 400)}`;
    }
    if (input.context?.errorLog) {
      projectContext += `\nErrores reportados: ${input.context.errorLog.slice(0, 400)}`;
    }
    if (lessonContext) {
      projectContext += `\nLección/Laboratorio activo: ${lessonContext.slice(0, 300)}`;
    }

    // Determinar si la consulta es elegible para caché (pregunta teórica / de lección sin código privado)
    const isCacheable =
      cacheEnabled && !input.projectId && !input.context?.codeData && !input.context?.errorLog;
    const cacheKey = isCacheable
      ? this.buildCacheKey(input.mode, input.message, lessonContext)
      : null;

    // Recuperar ventana deslizante (últimos 8 mensajes) ANTES de insertar el nuevo turno
    const recentDbMessages = await this.prisma.chatMessage.findMany({
      where: {
        userId,
        ...(input.projectId ? { projectId: input.projectId } : { projectId: null }),
      },
      orderBy: { createdAt: 'desc' },
      take: SLIDING_WINDOW_LIMIT,
    });
    const slidingHistory: HistoryTurn[] = recentDbMessages
      .reverse()
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));

    // Guardar mensaje del usuario
    const userMsg = await this.prisma.chatMessage.create({
      data: {
        userId,
        projectId: input.projectId || null,
        role: 'user',
        mode: input.mode,
        content: input.message.trim(),
      },
    });

    let replyText: string | null = null;
    let provider = 'magia-local';
    let cached = false;

    if (cacheKey) {
      const cachedHit = await this.lookupCache(cacheKey);
      if (cachedHit) {
        replyText = cachedHit;
        provider = 'magia-cache';
        cached = true;
      }
    }

    if (!replyText) {
      const systemPrompt = this.buildSystemPrompt(input.mode, projectContext);
      const external = await this.callExternalLlm(
        systemPrompt,
        slidingHistory,
        input.message.trim(),
      );

      if (external?.text) {
        replyText = external.text;
        provider = external.provider;
      } else {
        replyText = this.buildSmartLocalReply(
          input.mode,
          input.message,
          boardType,
          hasCode,
          lessonContext,
        );
        provider = 'magia-local';
      }

      if (cacheKey && replyText) {
        await this.storeCache(cacheKey, input.mode, input.message.trim(), replyText);
      }
    }

    const assistantMsg = await this.prisma.chatMessage.create({
      data: {
        userId,
        projectId: input.projectId || null,
        role: 'assistant',
        mode: input.mode,
        content: replyText,
      },
    });

    return {
      provider,
      cached,
      windowUsed: slidingHistory.length,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    };
  }

  async getHistory(userId: string, projectId?: string) {
    return this.prisma.chatMessage.findMany({
      where: {
        userId,
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { createdAt: 'asc' },
      take: 80,
    });
  }

  async clearHistory(userId: string, projectId?: string) {
    await this.prisma.chatMessage.deleteMany({
      where: {
        userId,
        ...(projectId ? { projectId } : {}),
      },
    });
    return { cleared: true };
  }
}
