import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_SYSTEM_SETTINGS,
  seedSystemSettings,
  validateSafeHttpsUrl,
} from './default-settings';

export interface SystemSettingRecord {
  key: string;
  category: string;
  label: string;
  description: string | null;
  valueType: string;
  value: string;
  isPublic: boolean;
  updatedAt?: Date | string;
}

export interface UpdateSettingItemInput {
  key: string;
  value: string | number | boolean;
}

export interface UpdatePlanAdminInput {
  name?: string;
  price?: number;
  stripePriceId?: string | null;
  tagline?: string;
  annualPrice?: number | null;
  seats?: number | null;
  items?: string[];
}

const CACHE_TTL_MS = 60_000;

const ALLOWED_HARDWARE_CATEGORIES = new Set([
  'SENSORS',
  'MOTORS',
  'RELAYS',
  'LIGHT_SOUND',
  'DISPLAYS',
  'COMMUNICATION',
  'POWER',
  'SIGNAL_ADAPTATION',
]);

const ALLOWED_COMPONENT_LIBRARY_CATEGORIES = new Set([
  'MCU',
  'PASSIVES',
  'SEMICONDUCTORS',
  'DIGITAL_IC',
  'SWITCHES',
  'DISPLAYS',
  'INSTRUMENTS',
  'SENSORS',
  'MOTORS',
  'POWER',
]);

const ALLOWED_COMPONENT_PIN_SIDES = new Set(['left', 'right', 'top', 'bottom']);
const ALLOWED_COMPONENT_PIN_TYPES = new Set(['power', 'gnd', 'digital', 'analog', 'signal', 'probe']);
const ALLOWED_COMPONENT_SYMBOL_TYPES = new Set([
  'mcu',
  'resistor',
  'potentiometer',
  'capacitor',
  'inductor',
  'battery',
  'dc_source',
  'gnd',
  'diode',
  'zener',
  'npn',
  'mosfet',
  'opamp',
  'gate_and',
  'gate_or',
  'gate_not',
  'gate_nand',
  'gate_nor',
  'gate_xor',
  'ic_dip',
  'ic_555',
  'button',
  'switch_spdt',
  'dip_switch',
  'connector',
  'led',
  'led_rgb',
  'seven_seg',
  'lcd_16x2',
  'glcd',
  'oled',
  'multimeter_digital',
  'multimeter_analog',
  'oscilloscope_digital',
  'oscilloscope_analog',
  'spectrum_analyzer',
  'signal_generator',
  'logic_probe',
  'logic_analyzer',
  'generic',
]);

function sanitizeCustomComponentLibrariesJson(rawStr: string): string {
  if (rawStr.length > 256 * 1024) {
    throw new BadRequestException(
      'ide.customComponentLibraries supera el tamaño máximo permitido (256 KB).',
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawStr);
  } catch {
    throw new BadRequestException('ide.customComponentLibraries contiene JSON inválido.');
  }
  if (!Array.isArray(parsed)) {
    throw new BadRequestException('ide.customComponentLibraries debe ser un arreglo JSON.');
  }
  if (parsed.length > 150) {
    throw new BadRequestException(
      'Se permite un máximo de 150 componentes electrónicos personalizados en la librería.',
    );
  }

  const sanitized = parsed
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const name = sanitizePlainText(obj.name, 90);
      if (!name) return null;

      const rawCategory = String(obj.category || 'PASSIVES').toUpperCase().trim();
      const category = ALLOWED_COMPONENT_LIBRARY_CATEGORIES.has(rawCategory)
        ? rawCategory
        : 'PASSIVES';

      const idBase = sanitizePlainText(
        obj.id || `lib_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${idx}`,
        64,
      ).replace(/[^a-zA-Z0-9_-]/g, '_');

      const rawSymbol = String(obj.symbolType || 'generic').toLowerCase().trim();
      const symbolType = ALLOWED_COMPONENT_SYMBOL_TYPES.has(rawSymbol) ? rawSymbol : 'generic';

      const rawColor = String(obj.accentColor || '').trim();
      const accentColor = /^#[0-9A-Fa-f]{6}$/.test(rawColor) ? rawColor : '#00F5D4';

      const widthNum = Math.round(Number(obj.width));
      const heightNum = Math.round(Number(obj.height));
      const width = Number.isFinite(widthNum) ? Math.max(60, Math.min(280, widthNum)) : 120;
      const height = Number.isFinite(heightNum) ? Math.max(44, Math.min(240, heightNum)) : 72;

      const rawPins = Array.isArray(obj.pins) ? obj.pins.slice(0, 40) : [];
      const pins = rawPins
        .map((pinItem, pIdx) => {
          if (typeof pinItem === 'string') {
            const lbl = sanitizePlainText(pinItem, 20);
            if (!lbl) return null;
            return {
              id: `p${pIdx + 1}`,
              label: lbl,
              side: pIdx % 2 === 0 ? 'left' : 'right',
              type: /^(vcc|3v3|5v|vin|\+)$/i.test(lbl)
                ? 'power'
                : /^(gnd|vss|-)$/i.test(lbl)
                  ? 'gnd'
                  : 'signal',
            };
          }
          if (!pinItem || typeof pinItem !== 'object') return null;
          const p = pinItem as Record<string, unknown>;
          const label = sanitizePlainText(p.label || p.id || `P${pIdx + 1}`, 20);
          if (!label) return null;
          const id =
            sanitizePlainText(p.id || `p${pIdx + 1}`, 24).replace(/[^a-zA-Z0-9_-]/g, '_') ||
            `p${pIdx + 1}`;
          const sideRaw = String(p.side || (pIdx % 2 === 0 ? 'left' : 'right')).toLowerCase();
          const side = ALLOWED_COMPONENT_PIN_SIDES.has(sideRaw) ? sideRaw : 'left';
          const typeRaw = String(p.type || 'signal').toLowerCase();
          const type = ALLOWED_COMPONENT_PIN_TYPES.has(typeRaw) ? typeRaw : 'signal';
          return { id, label, side, type };
        })
        .filter(Boolean);

      const defaultParams: Record<string, string | number | boolean> = {};
      if (obj.defaultParams && typeof obj.defaultParams === 'object' && !Array.isArray(obj.defaultParams)) {
        const entries = Object.entries(obj.defaultParams as Record<string, unknown>).slice(0, 12);
        for (const [k, v] of entries) {
          const cleanKey = sanitizePlainText(k, 32).replace(/[^a-zA-Z0-9_]/g, '_');
          if (!cleanKey) continue;
          if (typeof v === 'number' && Number.isFinite(v)) {
            defaultParams[cleanKey] = v;
          } else if (typeof v === 'boolean') {
            defaultParams[cleanKey] = v;
          } else {
            defaultParams[cleanKey] = sanitizePlainText(v, 64);
          }
        }
      }

      const rawDatasheetUrl = String(obj.datasheetUrl ?? '').trim();
      let datasheetUrl: string | undefined;
      if (rawDatasheetUrl) {
        const validated = validateSafeHttpsUrl(rawDatasheetUrl);
        if (!validated) {
          throw new BadRequestException(
            `La URL de datasheet del componente "${name}" debe ser una dirección HTTPS pública válida (https://...).`,
          );
        }
        datasheetUrl = validated;
      }

      return {
        id: idBase || `custom_comp_${idx}`,
        name,
        shortLabel: sanitizePlainText(obj.shortLabel || name, 28),
        category,
        libraryName: sanitizePlainText(obj.libraryName || 'Librería Personalizada', 60),
        symbolType,
        description: sanitizePlainText(obj.description || '', 260),
        width,
        height,
        accentColor,
        pins:
          pins.length > 0
            ? pins
            : [
                { id: 'p1', label: 'IN', side: 'left', type: 'signal' },
                { id: 'p2', label: 'OUT', side: 'right', type: 'signal' },
              ],
        defaultParams,
        ...(datasheetUrl ? { datasheetUrl } : {}),
        isCustom: true,
      };
    })
    .filter(Boolean);

  return JSON.stringify(sanitized);
}

function sanitizePlainText(input: unknown, maxLen = 220): string {
  return String(input ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeCustomHardwareModulesJson(rawStr: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawStr);
  } catch {
    throw new BadRequestException('ide.customHardwareModules contiene JSON inválido.');
  }
  if (!Array.isArray(parsed)) {
    throw new BadRequestException('ide.customHardwareModules debe ser un arreglo JSON.');
  }
  if (parsed.length > 100) {
    throw new BadRequestException('Se permite un máximo de 100 módulos personalizados.');
  }

  const sanitized = parsed
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const name = sanitizePlainText(obj.name, 90);
      if (!name) return null;

      const rawCategory = String(obj.category || 'SENSORS').toUpperCase().trim();
      const category = ALLOWED_HARDWARE_CATEGORIES.has(rawCategory) ? rawCategory : 'SENSORS';
      const idBase = sanitizePlainText(obj.id || `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${idx}`, 64)
        .replace(/[^a-zA-Z0-9_-]/g, '_');

      const toCleanList = (val: unknown, maxItems = 8, maxLen = 220): string[] => {
        if (!Array.isArray(val)) return [];
        return val
          .map((item) => sanitizePlainText(item, maxLen))
          .filter(Boolean)
          .slice(0, maxItems);
      };

      const rawPins = Array.isArray(obj.pins)
        ? obj.pins.map((p) => sanitizePlainText(p, 24)).filter(Boolean).slice(0, 16)
        : typeof obj.pins === 'string'
          ? obj.pins
              .split(',')
              .map((p) => sanitizePlainText(p, 24))
              .filter(Boolean)
              .slice(0, 16)
          : ['VCC', 'GND', 'SIG'];

      const unitCost = Number(obj.unitCostUsd);
      const rawRefUrl = String(obj.referenceUrl ?? '').trim();
      const rawDatasheetUrl = String(obj.datasheetUrl ?? '').trim();

      let referenceUrl: string | undefined;
      if (rawRefUrl) {
        const validated = validateSafeHttpsUrl(rawRefUrl);
        if (!validated) {
          throw new BadRequestException(
            `La URL de referencia del módulo "${name}" debe ser una dirección HTTPS pública válida (https://...).`,
          );
        }
        referenceUrl = validated;
      }

      let datasheetUrl: string | undefined;
      if (rawDatasheetUrl) {
        const validated = validateSafeHttpsUrl(rawDatasheetUrl);
        if (!validated) {
          throw new BadRequestException(
            `La URL de datasheet del módulo "${name}" debe ser una dirección HTTPS pública válida (https://...).`,
          );
        }
        datasheetUrl = validated;
      }

      return {
        id: idBase || `custom_mod_${idx}`,
        name,
        shortLabel: sanitizePlainText(obj.shortLabel || name, 32),
        category,
        voltageRange: sanitizePlainText(obj.voltageRange || '3.3V – 5V DC', 48),
        interfaceType: sanitizePlainText(obj.interfaceType || 'Digital', 48),
        description: sanitizePlainText(obj.description || '', 260),
        pins: rawPins.length > 0 ? rawPins : ['VCC', 'GND', 'SIG'],
        keySpecs: toCleanList(obj.keySpecs, 8, 180),
        advantages: toCleanList(obj.advantages, 6, 200),
        disadvantages: toCleanList(obj.disadvantages, 6, 200),
        esp32CompatibilityNote: sanitizePlainText(obj.esp32CompatibilityNote || '', 240),
        wiringNotes: sanitizePlainText(obj.wiringNotes || '', 240),
        ...(referenceUrl ? { referenceUrl } : {}),
        ...(datasheetUrl ? { datasheetUrl } : {}),
        unitCostUsd: Number.isFinite(unitCost) && unitCost >= 0 && unitCost <= 9999 ? unitCost : 2.5,
      };
    })
    .filter(Boolean);

  return JSON.stringify(sanitized);
}

function isRealSecretConfigured(raw: string | undefined, minLen = 12): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.length < minLen) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('your-') ||
    lower.includes('your_') ||
    lower.includes('placeholder') ||
    lower.includes('changeme')
  ) {
    return false;
  }
  return true;
}

export function parseTypedSettingValue(valueType: string, rawValue: string): unknown {
  if (valueType === 'NUMBER') {
    const n = Number(rawValue);
    return Number.isFinite(n) ? n : 0;
  }
  if (valueType === 'BOOLEAN') {
    return rawValue === 'true' || rawValue === '1';
  }
  if (valueType === 'JSON') {
    try {
      return JSON.parse(rawValue);
    } catch {
      return null;
    }
  }
  return rawValue;
}

@Injectable()
export class SystemSettingsService implements OnModuleInit {
  private cacheMap = new Map<string, SystemSettingRecord>();
  private cacheLoadedAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService?: ConfigService,
  ) {}

  async onModuleInit() {
    try {
      await seedSystemSettings(this.prisma);
      await this.refreshCache();
    } catch {
      // Permite levantar incluso antes de aplicar prisma db push
    }
  }

  invalidateCache() {
    this.cacheMap.clear();
    this.cacheLoadedAt = 0;
  }

  private async ensureCacheLoaded(): Promise<Map<string, SystemSettingRecord>> {
    const now = Date.now();
    if (this.cacheMap.size > 0 && now - this.cacheLoadedAt < CACHE_TTL_MS) {
      return this.cacheMap;
    }
    return this.refreshCache();
  }

  private async refreshCache(): Promise<Map<string, SystemSettingRecord>> {
    const map = new Map<string, SystemSettingRecord>();
    for (const def of DEFAULT_SYSTEM_SETTINGS) {
      map.set(def.key, { ...def });
    }

    try {
      if ((this.prisma as any).systemSetting?.findMany) {
        const rows = await this.prisma.systemSetting.findMany({
          orderBy: [{ category: 'asc' }, { key: 'asc' }],
        });
        for (const row of rows) {
          map.set(row.key, row);
        }
      }
    } catch {
      // Fallback seguro a los valores por defecto si la tabla aún no existe
    }

    this.cacheMap = map;
    this.cacheLoadedAt = Date.now();
    return this.cacheMap;
  }

  async getString(key: string, fallback: string): Promise<string> {
    const map = await this.ensureCacheLoaded();
    const item = map.get(key);
    return item ? item.value : fallback;
  }

  async getNumber(key: string, fallback: number): Promise<number> {
    const map = await this.ensureCacheLoaded();
    const item = map.get(key);
    if (!item) return fallback;
    const parsed = Number(item.value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  async getBoolean(key: string, fallback: boolean): Promise<boolean> {
    const map = await this.ensureCacheLoaded();
    const item = map.get(key);
    if (!item) return fallback;
    return item.value === 'true' || item.value === '1';
  }

  /**
   * Devuelve únicamente las configuraciones marcadas isPublic = true.
   * Nunca filtra secretos ni parámetros privados de infraestructura.
   */
  async getPublicSettings() {
    const map = await this.ensureCacheLoaded();
    const publicItems: SystemSettingRecord[] = [];
    const values: Record<string, unknown> = {};

    for (const item of map.values()) {
      if (item.isPublic) {
        publicItems.push(item);
        values[item.key] = parseTypedSettingValue(item.valueType, item.value);
      }
    }

    return {
      values,
      items: publicItems,
    };
  }

  async getSystemHealth() {
    let databaseConnected = false;
    let aiCacheEntries = 0;
    let aiCacheTotalHits = 0;

    try {
      if ((this.prisma as any).user?.count) {
        await this.prisma.user.count();
        databaseConnected = true;
      } else if ((this.prisma as any).systemSetting?.findMany) {
        await this.prisma.systemSetting.findMany({ take: 1 });
        databaseConnected = true;
      }
    } catch {
      databaseConnected = false;
    }

    try {
      if ((this.prisma as any).aiCache?.aggregate) {
        const agg = await this.prisma.aiCache.aggregate({
          _count: { _all: true },
          _sum: { hits: true },
        });
        aiCacheEntries = agg?._count?._all ?? 0;
        aiCacheTotalHits = agg?._sum?.hits ?? 0;
      } else if ((this.prisma as any).aiCache?.count) {
        aiCacheEntries = await this.prisma.aiCache.count();
      }
    } catch {
      // tabla AiCache opcional en entornos mínimos
    }

    const geminiKey =
      this.configService?.get<string>('GEMINI_API_KEY') ?? process.env.GEMINI_API_KEY;
    const openaiKey =
      this.configService?.get<string>('OPENAI_API_KEY') ?? process.env.OPENAI_API_KEY;
    const stripeKey =
      this.configService?.get<string>('STRIPE_SECRET_KEY') ?? process.env.STRIPE_SECRET_KEY;
    const stripeWebhook =
      this.configService?.get<string>('STRIPE_WEBHOOK_SECRET') ??
      process.env.STRIPE_WEBHOOK_SECRET;

    return {
      databaseConnected,
      geminiConfigured: isRealSecretConfigured(geminiKey, 15),
      openaiConfigured: isRealSecretConfigured(openaiKey, 15),
      stripeConfigured: isRealSecretConfigured(stripeKey, 12) && Boolean(stripeKey?.startsWith('sk_')),
      stripeWebhookConfigured: isRealSecretConfigured(stripeWebhook, 16),
      aiCacheEntries,
      aiCacheTotalHits,
    };
  }

  async getAdminSettings() {
    const map = await this.refreshCache();
    const items = Array.from(map.values());
    const grouped: Record<string, SystemSettingRecord[]> = {
      GENERAL: [],
      ACADEMY: [],
      AI: [],
      BILLING: [],
    };

    for (const item of items) {
      if (!grouped[item.category]) grouped[item.category] = [];
      grouped[item.category].push(item);
    }

    const health = await this.getSystemHealth();

    return {
      items,
      grouped,
      health,
    };
  }

  private normalizeSettingValue(valueType: string, raw: string | number | boolean, key: string): string {
    if (valueType === 'NUMBER') {
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        throw new BadRequestException(`El parámetro "${key}" requiere un valor numérico válido.`);
      }
      if (key === 'academy.maxScore' && (n < 5 || n > 1000)) {
        throw new BadRequestException('La escala de puntaje máximo debe estar entre 5 y 1000.');
      }
      if (key === 'academy.defaultPassingPercent' && (n < 10 || n > 100)) {
        throw new BadRequestException('El porcentaje de aprobación debe estar entre 10 y 100.');
      }
      if (key === 'academy.wrongAnswerPenaltyPercent' && (n < 0 || n > 100)) {
        throw new BadRequestException('La penalización por respuesta incorrecta debe estar entre 0 y 100.');
      }
      if (key === 'academy.maxLives' && (n < 1 || n > 20)) {
        throw new BadRequestException('Las vidas iniciales deben estar entre 1 y 20.');
      }
      if (key === 'academy.baseLessonXp' && (n < 5 || n > 1000)) {
        throw new BadRequestException('El XP base por lección debe estar entre 5 y 1000.');
      }
      if (key === 'ai.freeDailyLimit' && (n < 0 || n > 1000)) {
        throw new BadRequestException('El límite diario de IA debe estar entre 0 y 1000.');
      }
      return String(n);
    }

    if (valueType === 'BOOLEAN') {
      if (typeof raw === 'boolean') return raw ? 'true' : 'false';
      const normalized = String(raw).trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return 'true';
      if (normalized === 'false' || normalized === '0') return 'false';
      throw new BadRequestException(`El parámetro "${key}" requiere un valor booleano (true/false).`);
    }

    if (valueType === 'JSON') {
      const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
      if (key === 'ide.customHardwareModules') {
        return sanitizeCustomHardwareModulesJson(str);
      }
      if (key === 'ide.customComponentLibraries') {
        return sanitizeCustomComponentLibrariesJson(str);
      }
      if (key === 'academy.phaseWeights') {
        let parsed: any;
        try {
          parsed = JSON.parse(str);
        } catch {
          throw new BadRequestException('academy.phaseWeights debe ser un objeto JSON válido.');
        }
        const concepts = Number(parsed?.concepts);
        const lab = Number(parsed?.lab);
        const challengeIde = Number(parsed?.challengeIde);
        if (
          ![concepts, lab, challengeIde].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)
        ) {
          throw new BadRequestException(
            'Los pesos de fase (concepts, lab, challengeIde) deben ser números entre 0 y 100.',
          );
        }
        const total = Math.round((concepts + lab + challengeIde) * 100) / 100;
        if (Math.abs(total - 100) > 1e-6) {
          throw new BadRequestException(
            `La suma de los pesos por fase debe ser exactamente 100% (actual: ${total}%).`,
          );
        }
        return JSON.stringify({
          concepts: Math.round(concepts * 100) / 100,
          lab: Math.round(lab * 100) / 100,
          challengeIde: Math.round(challengeIde * 100) / 100,
        });
      }
      try {
        JSON.parse(str);
        return str;
      } catch {
        throw new BadRequestException(`El parámetro "${key}" contiene JSON inválido.`);
      }
    }

    const cleaned = String(raw ?? '').trim().slice(0, 1000);
    if (key === 'library.datasheetSearchUrlTemplate') {
      const sampleUrl = cleaned.includes('{QUERY}')
        ? cleaned.replace(/\{QUERY\}/g, 'NE555')
        : `${cleaned}NE555`;
      if (!validateSafeHttpsUrl(sampleUrl)) {
        throw new BadRequestException(
          'La plantilla de búsqueda de Datasheets debe ser una URL HTTPS pública válida (ej. https://www.alldatasheet.com/view.jsp?Searchword={QUERY}).',
        );
      }
    }
    return cleaned;
  }

  async updateSettings(updates: UpdateSettingItemInput[]) {
    if (!Array.isArray(updates) || updates.length === 0) {
      throw new BadRequestException('Debes enviar al menos un parámetro para actualizar.');
    }

    const currentMap = await this.ensureCacheLoaded();

    for (const entry of updates) {
      const key = (entry?.key || '').trim();
      const meta =
        currentMap.get(key) || DEFAULT_SYSTEM_SETTINGS.find((d) => d.key === key);

      if (!meta) {
        throw new BadRequestException(`Parámetro de configuración desconocido: "${key}".`);
      }

      const serializedValue = this.normalizeSettingValue(meta.valueType, entry.value, key);

      if ((this.prisma as any).systemSetting?.upsert) {
        await this.prisma.systemSetting.upsert({
          where: { key },
          update: { value: serializedValue },
          create: {
            key: meta.key,
            category: meta.category,
            label: meta.label,
            description: meta.description,
            valueType: meta.valueType,
            value: serializedValue,
            isPublic: meta.isPublic,
          },
        });
      }
    }

    this.invalidateCache();
    return this.getAdminSettings();
  }

  async clearAiCache() {
    let deletedCount = 0;
    if ((this.prisma as any).aiCache?.deleteMany) {
      const res = await this.prisma.aiCache.deleteMany({});
      deletedCount = res?.count ?? 0;
    }
    return { cleared: true, deletedCount };
  }

  async updatePlan(planId: string, dto: UpdatePlanAdminInput) {
    const existing = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!existing) {
      throw new NotFoundException('Plan no encontrado');
    }

    const prevFeatures: Record<string, any> =
      existing.features && typeof existing.features === 'object'
        ? { ...(existing.features as Record<string, any>) }
        : {};

    if (dto.tagline !== undefined) prevFeatures.tagline = dto.tagline.trim();
    if (dto.annualPrice !== undefined) {
      if (dto.annualPrice === null || dto.annualPrice <= 0) {
        delete prevFeatures.annualPrice;
      } else {
        prevFeatures.annualPrice = Number(dto.annualPrice);
      }
    }
    if (dto.seats !== undefined) {
      if (dto.seats === null || dto.seats <= 0) {
        delete prevFeatures.seats;
      } else {
        prevFeatures.seats = Math.round(Number(dto.seats));
      }
    }
    if (Array.isArray(dto.items)) {
      prevFeatures.items = dto.items.map((s) => String(s).trim()).filter(Boolean);
    }

    return this.prisma.plan.update({
      where: { id: planId },
      data: {
        ...(dto.name !== undefined && dto.name.trim() ? { name: dto.name.trim() } : {}),
        ...(dto.price !== undefined ? { price: Math.max(0, Number(dto.price)) } : {}),
        ...(dto.stripePriceId !== undefined
          ? { stripePriceId: dto.stripePriceId?.trim() || null }
          : {}),
        features: prevFeatures,
      },
    });
  }
}
