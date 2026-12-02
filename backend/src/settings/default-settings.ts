import { PrismaClient } from '@prisma/client';

export type SettingCategory = 'GENERAL' | 'ACADEMY' | 'AI' | 'BILLING';
export type SettingValueType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON';

export interface SystemSettingSeed {
  key: string;
  category: SettingCategory;
  label: string;
  description: string;
  valueType: SettingValueType;
  value: string;
  isPublic: boolean;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingSeed[] = [
  // GENERAL · Identidad y Portada
  {
    key: 'platform.name',
    category: 'GENERAL',
    label: 'Nombre de la Plataforma',
    description: 'Nombre visible de marca en portada, cabeceras y documentos.',
    valueType: 'STRING',
    value: 'MagIA-Control',
    isPublic: true,
  },
  {
    key: 'platform.tagline',
    category: 'GENERAL',
    label: 'Subtítulo Principal (Tagline)',
    description: 'Frase principal mostrada en la portada y metadatos.',
    valueType: 'STRING',
    value: 'Plataforma Didáctica y Desarrollo de Proyectos',
    isPublic: true,
  },
  {
    key: 'platform.announcementEnabled',
    category: 'GENERAL',
    label: 'Activar Banner de Anuncio Global',
    description: 'Muestra un aviso destacado en la parte superior para todos los usuarios.',
    valueType: 'BOOLEAN',
    value: 'false',
    isPublic: true,
  },
  {
    key: 'platform.announcement',
    category: 'GENERAL',
    label: 'Texto del Anuncio Global',
    description: 'Mensaje breve para novedades, fechas de feria científica o mantenimiento.',
    valueType: 'STRING',
    value: '',
    isPublic: true,
  },
  {
    key: 'platform.supportEmail',
    category: 'GENERAL',
    label: 'Correo de Soporte Técnico',
    description: 'Correo visible para consultas de estudiantes, padres y colegios.',
    valueType: 'STRING',
    value: 'soporte@magia-control.com',
    isPublic: true,
  },
  {
    key: 'ide.defaultBoardProfile',
    category: 'GENERAL',
    label: 'Placa Predeterminada del IDE (Editor de Bloques y Esquemáticos)',
    description:
      'Perfil de placa seleccionado por defecto para nuevos proyectos en el IDE (ej. esp32_devkit_v1, esp32_s3, esp32_c3, esp8266_nodemcu, esp8266_wemos_d1, esp8266_oled_096, arduino_uno, stm32_bluepill).',
    valueType: 'STRING',
    value: 'esp32_devkit_v1',
    isPublic: true,
  },

  // ACADEMY · Reglas Académicas
  {
    key: 'academy.maxScore',
    category: 'ACADEMY',
    label: 'Escala de Puntaje Máximo de Evaluación',
    description:
      'Puntaje máximo de referencia en las evaluaciones de la Academia (ej. 20, 100 o 1000 puntos).',
    valueType: 'NUMBER',
    value: '100',
    isPublic: true,
  },
  {
    key: 'academy.defaultPassingPercent',
    category: 'ACADEMY',
    label: 'Nota Mínima de Aprobación por Defecto (%)',
    description:
      'Porcentaje mínimo requerido para aprobar una lección y desbloquear la siguiente cuando no existe un calendario institucional activo.',
    valueType: 'NUMBER',
    value: '70',
    isPublic: true,
  },
  {
    key: 'academy.wrongAnswerPenaltyPercent',
    category: 'ACADEMY',
    label: 'Penalización por Respuesta Incorrecta (%)',
    description:
      'Porcentaje descontado del valor de una pregunta por cada intento fallido en el Paso 1 (piso mínimo 0 pts).',
    valueType: 'NUMBER',
    value: '20',
    isPublic: true,
  },
  {
    key: 'academy.phaseWeights',
    category: 'ACADEMY',
    label: 'Distribución de Pesos por Fase (JSON = 100%)',
    description:
      'Distribución porcentual entre Conceptos, Laboratorio y Reto/IDE (debe sumar exactamente 100%).',
    valueType: 'JSON',
    value: '{"concepts":40,"lab":30,"challengeIde":30}',
    isPublic: true,
  },
  {
    key: 'academy.requireVideoCompletion',
    category: 'ACADEMY',
    label: 'Exigir Visualización de Video Real (Paso 5)',
    description:
      'Cuando está activo, el alumno debe completar la reproducción real del video asignado para desbloquear el Resumen y cierre.',
    valueType: 'BOOLEAN',
    value: 'true',
    isPublic: true,
  },
  {
    key: 'academy.baseLessonXp',
    category: 'ACADEMY',
    label: 'XP Base por Lección Aprobada',
    description: 'Experiencia otorgada al aprobar una lección estándar y valor sugerido al crear nuevas lecciones.',
    valueType: 'NUMBER',
    value: '60',
    isPublic: true,
  },
  {
    key: 'academy.maxLives',
    category: 'ACADEMY',
    label: 'Vidas Iniciales por Evaluación',
    description: 'Cantidad máxima de corazones (vidas) disponibles durante un reto práctico.',
    valueType: 'NUMBER',
    value: '5',
    isPublic: true,
  },
  {
    key: 'academy.allowGuestPreview',
    category: 'ACADEMY',
    label: 'Permitir Exploración Invitada de Cursos',
    description: 'Habilita que visitantes sin cuenta prueben las lecciones abiertas antes de registrarse.',
    valueType: 'BOOLEAN',
    value: 'true',
    isPublic: true,
  },
  {
    key: 'library.datasheetSearchUrlTemplate',
    category: 'ACADEMY',
    label: 'URL Base del Buscador de Datasheets ({QUERY})',
    description:
      'Plantilla HTTPS usada por el Dashboard Buscador Inteligente de Datasheets en la Biblioteca Virtual. Usa {QUERY} donde se insertará la matrícula del componente.',
    valueType: 'STRING',
    value: 'https://www.alldatasheet.com/view.jsp?Searchword={QUERY}',
    isPublic: true,
  },
  {
    key: 'library.datasheetSearchCategorySlug',
    category: 'ACADEMY',
    label: 'Categoría con Modo Buscador Especializado (Slug)',
    description:
      'Slug de la categoría de Biblioteca que renderiza directamente el Dashboard Buscador Inteligente de Componentes (por defecto: datasheets).',
    valueType: 'STRING',
    value: 'datasheets',
    isPublic: true,
  },
  {
    key: 'ide.customHardwareModules',
    category: 'ACADEMY',
    label: 'Catálogo de Módulos Comerciales Personalizados (IDE JSON)',
    description:
      'Lista JSON de módulos comerciales creados por el administrador (nombre, categoría, voltaje, interfaz, pines, especificaciones, ventajas y desventajas) disponibles en Bloques y Esquemáticos.',
    valueType: 'JSON',
    value: '[]',
    isPublic: true,
  },
  {
    key: 'ide.customComponentLibraries',
    category: 'ACADEMY',
    label: 'Librerías Personalizadas de Componentes Electrónicos (Simulador JSON)',
    description:
      'Catálogo JSON extensible por el administrador para añadir componentes electrónicos, circuitos integrados e instrumentos personalizados al Simulador y Esquemáticos sin modificar código fuente.',
    valueType: 'JSON',
    value: '[]',
    isPublic: true,
  },

  // AI · Asistente MagIA
  {
    key: 'ai.enabled',
    category: 'AI',
    label: 'Habilitar Asistente MagIA Globalmente',
    description: 'Activa o pausa el chat del Tutor y Agente MagIA en toda la plataforma.',
    valueType: 'BOOLEAN',
    value: 'true',
    isPublic: true,
  },
  {
    key: 'ai.freeDailyLimit',
    category: 'AI',
    label: 'Límite Diario de Consultas IA (Plan Gratuito)',
    description: 'Máximo de mensajes diarios al asistente MagIA para cuentas sin suscripción activa.',
    valueType: 'NUMBER',
    value: '10',
    isPublic: true,
  },
  {
    key: 'ai.cacheEnabled',
    category: 'AI',
    label: 'Usar Caché de Respuestas Teóricas (AiCache)',
    description: 'Reutiliza respuestas teóricas frecuentes para reducir consumo de tokens y latencia.',
    valueType: 'BOOLEAN',
    value: 'true',
    isPublic: false,
  },

  // BILLING · Datos Comerciales y Planes
  {
    key: 'billing.currency',
    category: 'BILLING',
    label: 'Moneda Base Comercial',
    description: 'Código ISO de moneda mostrada en precios de planes y licencias escolares.',
    valueType: 'STRING',
    value: 'USD',
    isPublic: true,
  },
  {
    key: 'billing.contactWhatsapp',
    category: 'BILLING',
    label: 'WhatsApp Comercial / Colegios',
    description: 'Número de contacto para cotizaciones B2B de colegios e instituciones.',
    valueType: 'STRING',
    value: '+58 412-0000000',
    isPublic: true,
  },
  {
    key: 'billing.salesEmail',
    category: 'BILLING',
    label: 'Correo de Ventas Institucionales',
    description: 'Dirección de correo para solicitudes de licencias anuales escolares.',
    valueType: 'STRING',
    value: 'colegios@magia-control.com',
    isPublic: true,
  },
];

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const WOKWI_HOSTS = new Set(['wokwi.com', 'www.wokwi.com']);

/**
 * Extrae y valida estrictamente un ID de video de YouTube (11 caracteres seguros)
 * desde enlaces oficiales (watch?v=, youtu.be/, shorts/, embed/, youtube-nocookie) o ID directo.
 */
export function extractYouTubeVideoId(rawInput: string): string | null {
  const input = (rawInput || '').trim();
  if (!input) return null;

  if (YOUTUBE_ID_REGEX.test(input)) {
    return input;
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let candidate: string | null = null;
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = parsed.pathname.split('/').filter(Boolean)[0] || null;
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v');
  } else {
    const parts = parsed.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
      candidate = parts[1];
    }
  }

  return candidate && YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
}

export function normalizeYouTubeUrl(rawInput: string): { url: string; videoId: string } | null {
  const videoId = extractYouTubeVideoId(rawInput);
  if (!videoId) return null;
  return {
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

function isPrivateOrLocalHostname(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:')
  ) {
    return true;
  }

  // Bloquear IPv4 privadas / loopback / link-local / CGNAT (protección anti-SSRF)
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
    return true; // Exigir dominios públicos legítimos (bloquear IPs literales directas)
  }

  // Exigir al menos un punto de dominio público válido
  if (!host.includes('.')) {
    return true;
  }
  return false;
}

/**
 * Valida URL HTTPS estricta (sin credenciales incrustadas, sin esquemas peligrosos
 * y con protección anti-SSRF bloqueando localhost, redes privadas e IPs internas).
 * Si `allowedHosts` está definido, exige coincidencia exacta con los dominios permitidos.
 */
export function validateSafeHttpsUrl(rawInput: string, allowedHosts?: Set<string>): string | null {
  const input = (rawInput || '').trim();
  if (!input) return null;

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrLocalHostname(host)) {
    return null;
  }
  if (allowedHosts && !allowedHosts.has(host)) {
    return null;
  }

  return parsed.toString();
}

export function validateWokwiUrl(rawInput: string): string | null {
  return validateSafeHttpsUrl(rawInput, WOKWI_HOSTS);
}

/**
 * Seeder estrictamente idempotente: crea cada configuración base SOLO si no existe aún,
 * respetando siempre los cambios guardados por el administrador.
 */
export async function seedSystemSettings(client: PrismaClient) {
  if (!(client as any).systemSetting?.upsert) return;
  for (const item of DEFAULT_SYSTEM_SETTINGS) {
    await client.systemSetting.upsert({
      where: { key: item.key },
      update: {},
      create: {
        key: item.key,
        category: item.category,
        label: item.label,
        description: item.description,
        valueType: item.valueType,
        value: item.value,
        isPublic: item.isPublic,
      },
    });
  }
}
