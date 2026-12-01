// =============================================================================
// CLIENTE IA 100% NAVEGADOR (BYOK — COSTO $0 PARA MAGIA-CONTROL)
// Nunca envía ni almacena claves en el backend; todo vive en localStorage.
// =============================================================================

export type MagiaProviderId = 'gemini' | 'groq' | 'openrouter' | 'ollama';

export interface MagiaProviderSpec {
  id: MagiaProviderId;
  name: string;
  requiresKey: boolean;
  defaultModel: string;
  freeModels: Array<{ id: string; label: string }>;
  keyHelpUrl: string;
  keyHelpLabel: string;
  defaultEndpoint?: string;
}

export const MAGIA_PROVIDERS: Record<MagiaProviderId, MagiaProviderSpec> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini API (Capa Gratuita)',
    requiresKey: true,
    defaultModel: 'gemini-2.5-flash',
    freeModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recomendado · Gratis)' },
      { id: 'gemini-flash-lite-latest', label: 'Gemini Flash-Lite Latest (Baja saturación · Gratis)' },
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (Ultra rápido · Gratis)' },
    ],
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    keyHelpLabel: 'Obtener API Key gratuita en Google AI Studio',
  },
  groq: {
    id: 'groq',
    name: 'Groq Cloud (Ultrarrápido · Gratis)',
    requiresKey: true,
    defaultModel: 'llama-3.3-70b-versatile',
    freeModels: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile (Gratis)' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Ultra rápido)' },
      { id: 'gemma2-9b-it', label: 'Gemma 2 9B IT (Gratis)' },
    ],
    keyHelpUrl: 'https://console.groq.com/keys',
    keyHelpLabel: 'Obtener API Key gratuita en Groq Console',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter (Modelos :free)',
    requiresKey: true,
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    freeModels: [
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (:free)' },
      { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B (:free)' },
      { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (:free)' },
    ],
    keyHelpUrl: 'https://openrouter.ai/keys',
    keyHelpLabel: 'Obtener API Key gratuita en OpenRouter',
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama Local (Sin API Key · 100% Offline)',
    requiresKey: false,
    defaultModel: 'llama3.2',
    freeModels: [
      { id: 'llama3.2', label: 'Llama 3.2 (Local)' },
      { id: 'qwen2.5-coder:7b', label: 'Qwen 2.5 Coder 7B (Local)' },
      { id: 'mistral', label: 'Mistral 7B (Local)' },
    ],
    keyHelpUrl: 'https://ollama.com/',
    keyHelpLabel: 'Instalar Ollama gratis en tu PC',
    defaultEndpoint: 'http://localhost:11434',
  },
};

export interface MagiaClientConfig {
  provider: MagiaProviderId;
  model: string;
  customModel: string;
  apiKey: string;
  ollamaUrl: string;
}

export interface MagiaChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface MagiaLessonContext {
  courseTitle: string;
  courseLevel?: string;
  lessonTitle: string;
  lessonSummary: string;
  labType?: string | null;
  hardwareHint?: string;
}

export const MAGIA_CONFIG_STORAGE_KEY = 'magia_byok_config_v1';
export const MAGIA_HISTORY_STORAGE_KEY = 'magia_byok_history_v1';
export const MAGIA_WIDGET_POS_STORAGE_KEY = 'magia_widget_pos_v1';
export const MAGIA_MAX_PROMPT_LENGTH = 1500;
export const MAGIA_GEMINI_FALLBACK_MODEL = 'gemini-flash-lite-latest';

export interface MagiaWidgetPosition {
  left: number;
  top: number;
}

export interface MagiaWidgetSize {
  width: number;
  height: number;
}

export function clampWidgetSize(
  size: MagiaWidgetSize,
  viewport: { width: number; height: number },
): MagiaWidgetSize {
  const minW = Math.min(340, Math.max(260, viewport.width - 16));
  const minH = Math.min(420, Math.max(300, viewport.height - 16));
  const maxW = Math.max(minW, Math.floor(viewport.width * 0.9));
  const maxH = Math.max(minH, Math.floor(viewport.height * 0.88));
  return {
    width: Math.round(Math.min(maxW, Math.max(minW, size.width))),
    height: Math.round(Math.min(maxH, Math.max(minH, size.height))),
  };
}

export function getExpandedDimensions(
  expanded: boolean,
  viewport: { width: number; height: number },
): MagiaWidgetSize {
  const desired = expanded
    ? { width: 640, height: Math.round(viewport.height * 0.78) }
    : { width: 380, height: 520 };
  return clampWidgetSize(desired, viewport);
}

export function clampWidgetPosition(
  pos: MagiaWidgetPosition,
  widgetSize: MagiaWidgetSize,
  viewport: { width: number; height: number },
  margin = 8,
): MagiaWidgetPosition {
  const maxLeft = Math.max(margin, viewport.width - widgetSize.width - margin);
  const maxTop = Math.max(margin, viewport.height - widgetSize.height - margin);
  return {
    left: Math.round(Math.min(maxLeft, Math.max(margin, pos.left))),
    top: Math.round(Math.min(maxTop, Math.max(margin, pos.top))),
  };
}

export function loadMagiaWidgetPosition(
  storage?: Pick<Storage, 'getItem'>,
): MagiaWidgetPosition | null {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return null;
  try {
    const raw = store.getItem(MAGIA_WIDGET_POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MagiaWidgetPosition>;
    if (
      typeof parsed.left === 'number' &&
      Number.isFinite(parsed.left) &&
      typeof parsed.top === 'number' &&
      Number.isFinite(parsed.top)
    ) {
      return { left: parsed.left, top: parsed.top };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveMagiaWidgetPosition(
  pos: MagiaWidgetPosition,
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return;
  try {
    store.setItem(MAGIA_WIDGET_POS_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // Ignorar error de cuota
  }
}

export function isSafeHttpsUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed.toLowerCase().startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export type MagiaInlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'code'; value: string }
  | { type: 'image'; alt: string; url: string }
  | { type: 'link'; label: string; url: string };

export type MagiaMarkdownBlock =
  | { type: 'code'; language: string; content: string }
  | { type: 'paragraph'; tokens: MagiaInlineToken[] };

export function parseMagiaInlineTokens(text: string): MagiaInlineToken[] {
  const tokens: MagiaInlineToken[] = [];
  const pattern = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      // Imagen Markdown ![alt](url) — solo permitir https://
      if (isSafeHttpsUrl(match[2])) {
        tokens.push({ type: 'image', alt: match[1] || 'Imagen educativa', url: match[2].trim() });
      } else if (match[1]) {
        tokens.push({ type: 'text', value: match[1] });
      }
    } else if (match[3] !== undefined && match[4] !== undefined) {
      // Enlace Markdown [label](url) — solo permitir https://
      if (isSafeHttpsUrl(match[4])) {
        tokens.push({ type: 'link', label: match[3], url: match[4].trim() });
      } else {
        tokens.push({ type: 'text', value: match[3] });
      }
    } else if (match[5] !== undefined) {
      tokens.push({ type: 'bold', value: match[5] });
    } else if (match[6] !== undefined) {
      tokens.push({ type: 'code', value: match[6] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

export function parseMagiaMarkdownBlocks(content: string): MagiaMarkdownBlock[] {
  const blocks: MagiaMarkdownBlock[] = [];
  const fenceRegex = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const before = content.slice(lastIndex, match.index).trim();
      if (before) {
        blocks.push({ type: 'paragraph', tokens: parseMagiaInlineTokens(before) });
      }
    }
    blocks.push({
      type: 'code',
      language: (match[1] || '').trim(),
      content: (match[2] || '').replace(/\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    const rest = content.slice(lastIndex).trim();
    if (rest) {
      blocks.push({ type: 'paragraph', tokens: parseMagiaInlineTokens(rest) });
    }
  }
  return blocks;
}

export function createDefaultMagiaConfig(): MagiaClientConfig {
  return {
    provider: 'gemini',
    model: MAGIA_PROVIDERS.gemini.defaultModel,
    customModel: '',
    apiKey: '',
    ollamaUrl: 'http://localhost:11434',
  };
}

export function loadMagiaConfig(storage?: Pick<Storage, 'getItem'>): MagiaClientConfig {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const def = createDefaultMagiaConfig();
  if (!store) return def;
  try {
    const raw = store.getItem(MAGIA_CONFIG_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<MagiaClientConfig>;
    const provider: MagiaProviderId =
      parsed.provider && parsed.provider in MAGIA_PROVIDERS ? parsed.provider : 'gemini';
    const providerSpec = MAGIA_PROVIDERS[provider];
    const savedModel = (parsed.model || '').trim();
    const isKnownModel = providerSpec.freeModels.some((m) => m.id === savedModel);
    return {
      provider,
      model: isKnownModel ? savedModel : providerSpec.defaultModel,
      customModel: parsed.customModel || '',
      apiKey: parsed.apiKey || '',
      ollamaUrl: parsed.ollamaUrl || 'http://localhost:11434',
    };
  } catch {
    return def;
  }
}

export function saveMagiaConfig(
  cfg: MagiaClientConfig,
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return;
  try {
    store.setItem(MAGIA_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignorar error de cuota
  }
}

export function loadMagiaHistory(
  lessonKey: string,
  storage?: Pick<Storage, 'getItem'>,
): MagiaChatMessage[] {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return [];
  try {
    const raw = store.getItem(`${MAGIA_HISTORY_STORAGE_KEY}:${lessonKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-24) : [];
  } catch {
    return [];
  }
}

export function saveMagiaHistory(
  lessonKey: string,
  messages: MagiaChatMessage[],
  storage?: Pick<Storage, 'setItem'>,
): void {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return;
  try {
    store.setItem(`${MAGIA_HISTORY_STORAGE_KEY}:${lessonKey}`, JSON.stringify(messages.slice(-24)));
  } catch {
    // Ignorar error de cuota
  }
}

export function clearMagiaCredentialsAndHistory(
  lessonKey?: string,
  storage?: Pick<Storage, 'removeItem'>,
): void {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return;
  try {
    store.removeItem(MAGIA_CONFIG_STORAGE_KEY);
    if (lessonKey) {
      store.removeItem(`${MAGIA_HISTORY_STORAGE_KEY}:${lessonKey}`);
    }
  } catch {
    // Ignorar
  }
}

export function applyProviderSelection(
  cfg: MagiaClientConfig,
  provider: MagiaProviderId,
): MagiaClientConfig {
  const safeProvider: MagiaProviderId = provider in MAGIA_PROVIDERS ? provider : 'gemini';
  return {
    ...cfg,
    provider: safeProvider,
    model: MAGIA_PROVIDERS[safeProvider].defaultModel,
    customModel: '',
  };
}

export function applyModelSelection(
  cfg: MagiaClientConfig,
  model: string,
  extraAllowedIds: string[] = [],
): MagiaClientConfig {
  const spec = MAGIA_PROVIDERS[cfg.provider];
  const trimmed = model.trim();
  const valid =
    spec.freeModels.some((m) => m.id === trimmed) || extraAllowedIds.includes(trimmed);
  return {
    ...cfg,
    model: valid ? trimmed : spec.defaultModel,
    customModel: '',
  };
}

export function normalizeGeminiModel(model: string): string {
  const stripped = (model || '').trim().replace(/^(?:models\/)+/i, '').trim();
  return stripped || MAGIA_PROVIDERS.gemini.defaultModel;
}

export function resolveEffectiveModel(cfg: MagiaClientConfig): string {
  const custom = (cfg.customModel || '').trim();
  const raw = custom || (cfg.model || MAGIA_PROVIDERS[cfg.provider].defaultModel).trim();
  return cfg.provider === 'gemini' ? normalizeGeminiModel(raw) : raw;
}

async function extractApiErrorMessage(resp: Response): Promise<string | null> {
  try {
    const data = (await resp.json()) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error.trim();
    }
    if (data?.error && typeof data.error === 'object' && typeof data.error.message === 'string' && data.error.message.trim()) {
      return data.error.message.trim();
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildMagiaSystemPrompt(ctx: MagiaLessonContext): string {
  return [
    'Eres MagIA (Mago Merlín de MagIA-Control 🧙‍♂️✨), tutor pedagógico entusiasta experto en electrónica, microcontroladores (ESP32, Arduino, STM32, PIC), robótica, IoT y diseño PCB para niños, jóvenes y makers.',
    `Contexto de la lección actual: Curso "${ctx.courseTitle}"${ctx.courseLevel ? ` (Nivel ${ctx.courseLevel})` : ''} · Tema: "${ctx.lessonTitle}".`,
    `Resumen del tema: ${ctx.lessonSummary}`,
    ctx.labType ? `Laboratorio interactivo vinculado: ${ctx.labType}.` : '',
    ctx.hardwareHint ? `Hardware sugerido: ${ctx.hardwareHint}.` : '',
    'Reglas pedagógicas obligatorias:',
    '1. Responde siempre en español claro, entusiasta, motivador y paso a paso, usando emojis y metáforas sencillas de electrónica y programación.',
    '2. Nunca entregues una respuesta final o código sin explicar brevemente por qué funciona (pines, voltajes 3.3V/5V, resistencias y seguridad eléctrica básica).',
    '3. Invita siempre al estudiante a validar su circuito o firmware en el Simulador de MagIA-Control, el Multímetro o el Osciloscopio antes de conectarlo a hardware real.',
    '4. Cuando ayude a visualizar una conexión o concepto, dibuja diagramas claros con caracteres y emojis (ej.: `🔋 (+) ---- [ Resistencia ] ---- [ LED ] ---- (-) 🔌`) o sugiere una imagen/GIF educativo en Markdown `![Descripción](https://...)` con URL HTTPS segura.',
    '5. Sé conciso (máximo 240 palabras salvo cuando te pidan un código firmware completo).',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function listGeminiModels(
  apiKey: string,
): Promise<{ ok: true; models: Array<{ id: string; label: string }> } | { ok: false; error: string }> {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    return { ok: false, error: 'Ingresa tu API Key de Gemini antes de detectar modelos.' };
  }
  try {
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      method: 'GET',
      headers: { 'x-goog-api-key': cleanKey },
    });
    if (!resp.ok) {
      const apiMessage = await extractApiErrorMessage(resp);
      return {
        ok: false,
        error: apiMessage
          ? `Error al detectar modelos (${resp.status}): ${apiMessage}`
          : `Error al detectar modelos (${resp.status}). Verifica tu API Key.`,
      };
    }
    const data = (await resp.json()) as {
      models?: Array<{
        name?: string;
        displayName?: string;
        supportedGenerationMethods?: string[];
      }>;
    };
    const detected = (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => {
        const id = normalizeGeminiModel(m.name || '');
        return {
          id,
          label: m.displayName ? `${m.displayName} (${id})` : id,
        };
      })
      .filter((m, idx, arr) => Boolean(m.id) && arr.findIndex((x) => x.id === m.id) === idx);
    if (detected.length === 0) {
      return { ok: false, error: 'No se encontraron modelos compatibles con generateContent para esta API Key.' };
    }
    return { ok: true, models: detected };
  } catch {
    return {
      ok: false,
      error: 'No se pudo consultar ListModels de Gemini. Revisa tu conexión a internet.',
    };
  }
}

export async function askMagiaAssistant(params: {
  config: MagiaClientConfig;
  context: MagiaLessonContext;
  history: MagiaChatMessage[];
  userPrompt: string;
}): Promise<{ ok: true; reply: string; fallbackModelUsed?: string } | { ok: false; error: string }> {
  const { config, context, history } = params;
  const userPrompt = (params.userPrompt || '').trim().slice(0, MAGIA_MAX_PROMPT_LENGTH);
  const spec = MAGIA_PROVIDERS[config.provider];
  const model = resolveEffectiveModel(config);

  if (spec.requiresKey && !config.apiKey.trim()) {
    return {
      ok: false,
      error: `Aún no has configurado tu API Key gratuita para ${spec.name}. Pulsa el botón de Configuración (⚙️) arriba para pegarla (solo se guarda en tu navegador).`,
    };
  }

  const systemPrompt = buildMagiaSystemPrompt(context);
  const recentHistory = history.slice(-8);

  try {
    if (config.provider === 'gemini') {
      const cleanKey = config.apiKey.trim();
      const primaryModel = normalizeGeminiModel(model);
      const contents = [
        ...recentHistory.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        { role: 'user', parts: [{ text: userPrompt }] },
      ];
      const payload = JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.5, maxOutputTokens: 900 },
      });

      const callGemini = (targetModel: string) =>
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': cleanKey,
            },
            body: payload,
          },
        );

      let resp = await callGemini(primaryModel);
      let fallbackModelUsed: string | undefined;

      // Fallback automático ante alta demanda (503) hacia gemini-flash-lite-latest
      if (resp.status === 503 && primaryModel !== MAGIA_GEMINI_FALLBACK_MODEL) {
        const retryResp = await callGemini(MAGIA_GEMINI_FALLBACK_MODEL);
        if (retryResp.ok) {
          resp = retryResp;
          fallbackModelUsed = MAGIA_GEMINI_FALLBACK_MODEL;
        } else {
          resp = retryResp;
        }
      }

      if (!resp.ok) {
        const apiMessage = await extractApiErrorMessage(resp);
        if (resp.status === 429) {
          return {
            ok: false,
            error: apiMessage
              ? `Error de Gemini API (429): ${apiMessage}`
              : 'Error de Gemini API (429): Se alcanzó el límite temporal de cuota gratuita de Gemini. Espera unos segundos o cambia a Groq / OpenRouter.',
          };
        }
        return {
          ok: false,
          error: apiMessage
            ? `Error de Gemini API (${resp.status}): ${apiMessage}`
            : `Error de Gemini API (${resp.status}). Verifica tu API Key y el nombre del modelo.`,
        };
      }
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('')?.trim();
      return text
        ? { ok: true, reply: text, ...(fallbackModelUsed ? { fallbackModelUsed } : {}) }
        : { ok: false, error: 'Gemini no devolvió texto. Intenta reformular tu pregunta.' };
    }

    if (config.provider === 'ollama') {
      const base = (config.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
      const resp = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!resp.ok) {
        const apiMessage = await extractApiErrorMessage(resp);
        return {
          ok: false,
          error: apiMessage
            ? `Error de Ollama local (${resp.status}): ${apiMessage}`
            : `Ollama local respondió con error (${resp.status}). Verifica que Ollama esté corriendo y tenga el modelo "${model}" descargado.`,
        };
      }
      const data = (await resp.json()) as { message?: { content?: string } };
      const text = data.message?.content?.trim();
      return text
        ? { ok: true, reply: text }
        : { ok: false, error: 'Ollama no devolvió respuesta.' };
    }

    // Groq y OpenRouter comparten formato OpenAI Chat Completions
    const endpoint =
      config.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    };
    if (config.provider === 'openrouter') {
      headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://magia-control.app';
      headers['X-Title'] = 'MagIA-Control Academy';
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.5,
        max_tokens: 900,
        messages: [
          { role: 'system', content: systemPrompt },
          ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) {
      const apiMessage = await extractApiErrorMessage(resp);
      if (resp.status === 429) {
        return {
          ok: false,
          error: apiMessage
            ? `Error en ${spec.name} (429): ${apiMessage}`
            : `Error en ${spec.name} (429): Límite de cuota gratuita alcanzado. Espera unos segundos o cambia de modelo.`,
        };
      }
      return {
        ok: false,
        error: apiMessage
          ? `Error en ${spec.name} (${resp.status}): ${apiMessage}`
          : `Error en ${spec.name} (${resp.status}). Revisa tu API Key y el modelo seleccionado.`,
      };
    }
    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text
      ? { ok: true, reply: text }
      : { ok: false, error: `${spec.name} no devolvió respuesta.` };
  } catch {
    return {
      ok: false,
      error:
        config.provider === 'ollama'
          ? 'No se pudo conectar con Ollama en http://localhost:11434 (revisa que esté encendido y con OLLAMA_ORIGINS="*").'
          : `Error de red o CORS al contactar ${spec.name}. Comprueba tu conexión a internet o prueba otro proveedor.`,
    };
  }
}
