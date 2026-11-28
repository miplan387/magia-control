import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  extractYouTubeVideoId,
  normalizeYouTubeUrl,
  validateSafeHttpsUrl,
} from '../settings/default-settings';
import {
  DEFAULT_LIBRARY_CATEGORIES,
  DEFAULT_LIBRARY_RESOURCES,
  buildDefaultChaptersForSeed,
  seedLibraryCatalog,
} from './library.seed';

export interface LibraryChapter {
  id: string;
  section?: string;
  powerRating?: string;
  title: string;
  resourceType: 'YOUTUBE' | 'PDF_GUIDE' | 'DATASHEET' | 'WEB_TOOL' | 'SIMULATOR';
  url: string;
  note?: string;
  createdBy?: 'ADMIN' | 'USER';
}

export interface AddLibraryChapterInput {
  section?: string;
  powerRating?: string;
  title: string;
  resourceType?: string;
  url?: string;
  note?: string;
  autoGenerate?: boolean;
}

export interface LibraryQueryParams {
  q?: string;
  category?: string;
  subtopic?: string;
  tier?: string;
}

export interface CreateLibraryCategoryInput {
  slug?: string;
  name: string;
  description?: string | null;
  defaultColor?: string;
  orderIndex?: number;
}

export interface UpdateLibraryCategoryInput {
  slug?: string;
  name?: string;
  description?: string | null;
  defaultColor?: string;
  orderIndex?: number;
}

export interface CreateLibraryResourceInput {
  categoryId: string;
  subtopic?: string | null;
  title: string;
  subtitle?: string | null;
  resourceType: string;
  url: string;
  spineColor?: string;
  summary: string;
  tags?: string;
  pedagogyTier?: string;
  featured?: boolean;
  orderIndex?: number;
  chapters?: LibraryChapter[];
}

export interface UpdateLibraryResourceInput {
  categoryId?: string;
  subtopic?: string | null;
  title?: string;
  subtitle?: string | null;
  resourceType?: string;
  url?: string;
  spineColor?: string;
  summary?: string;
  tags?: string;
  pedagogyTier?: string;
  featured?: boolean;
  orderIndex?: number;
  chapters?: LibraryChapter[];
}

const VALID_RESOURCE_TYPES = new Set([
  'TUTORIAL',
  'YOUTUBE',
  'PDF_GUIDE',
  'DATASHEET',
  'WEB_TOOL',
  'SIMULATOR',
]);
const VALID_CHAPTER_TYPES = new Set([
  'YOUTUBE',
  'PDF_GUIDE',
  'DATASHEET',
  'WEB_TOOL',
  'SIMULATOR',
]);
const VALID_TIERS = new Set(['ALL', 'EXPLORER', 'MAKER', 'ENGINEER']);
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const CACHE_TTL_MS = 60_000;

function sanitizePlainText(input: string, maxLen = 160): string {
  return (input || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function slugify(str: string): string {
  return normalizeText(str)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
}

@Injectable()
export class LibraryService implements OnModuleInit {
  private cacheSnapshot: {
    categories: any[];
    resources: any[];
    loadedAt: number;
  } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await seedLibraryCatalog(this.prisma);
    } catch {
      // Permite arrancar antes de aplicar prisma db push
    }
  }

  invalidateCache() {
    this.cacheSnapshot = null;
  }

  private buildFallbackSnapshot() {
    const categories = DEFAULT_LIBRARY_CATEGORIES.map((c) => ({
      id: `seed-${c.slug}`,
      ...c,
      resourceCount: DEFAULT_LIBRARY_RESOURCES.filter((r) => r.categorySlug === c.slug).length,
    }));
    const catBySlug = new Map(categories.map((c) => [c.slug, c]));
    const resources = DEFAULT_LIBRARY_RESOURCES.map((r, idx) => {
      const cat = catBySlug.get(r.categorySlug)!;
      return {
        id: `seed-res-${idx + 1}`,
        categoryId: cat.id,
        categorySlug: cat.slug,
        categoryName: cat.name,
        subtopic: r.subtopic || null,
        title: r.title,
        subtitle: r.subtitle || null,
        resourceType: r.resourceType,
        url: r.url,
        youtubeVideoId: extractYouTubeVideoId(r.url),
        spineColor: r.spineColor,
        summary: r.summary,
        tags: r.tags,
        pedagogyTier: r.pedagogyTier,
        featured: Boolean(r.featured),
        orderIndex: r.orderIndex,
        chapters: buildDefaultChaptersForSeed(r, idx),
      };
    });
    return { categories, resources, loadedAt: Date.now() };
  }

  private async loadSnapshot() {
    if (this.cacheSnapshot && Date.now() - this.cacheSnapshot.loadedAt < CACHE_TTL_MS) {
      return this.cacheSnapshot;
    }

    try {
      if ((this.prisma as any).libraryCategory?.findMany) {
        const dbCategories = await this.prisma.libraryCategory.findMany({
          orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
          include: {
            resources: {
              orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
            },
          },
        });

        if (dbCategories.length > 0) {
          const categories = dbCategories.map((c) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            description: c.description,
            defaultColor: c.defaultColor,
            orderIndex: c.orderIndex,
            resourceCount: c.resources.length,
          }));
          const resources = dbCategories.flatMap((c) =>
            c.resources.map((r) => ({
              id: r.id,
              categoryId: r.categoryId,
              categorySlug: c.slug,
              categoryName: c.name,
              subtopic: r.subtopic,
              title: r.title,
              subtitle: r.subtitle,
              resourceType: r.resourceType,
              url: r.url,
              youtubeVideoId: extractYouTubeVideoId(r.url),
              spineColor: r.spineColor,
              summary: r.summary,
              tags: r.tags,
              pedagogyTier: r.pedagogyTier,
              featured: r.featured,
              orderIndex: r.orderIndex,
              chapters: Array.isArray((r as any).chapters) ? (r as any).chapters : [],
              createdAt: r.createdAt,
              updatedAt: r.updatedAt,
            })),
          );

          this.cacheSnapshot = { categories, resources, loadedAt: Date.now() };
          return this.cacheSnapshot;
        }
      }
    } catch {
      // Fallback en memoria si tabla aún no migrada
    }

    this.cacheSnapshot = this.buildFallbackSnapshot();
    return this.cacheSnapshot;
  }

  /**
   * Valida y sanitiza estrictamente URLs de recursos (HTTPS obligatorio;
   * bloquea javascript:, data:, http: y credenciales; normaliza YouTube automáticamente).
   */
  validateAndNormalizeResourceUrl(rawUrl: string, resourceType: string): string {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) {
      throw new BadRequestException('La URL del recurso es obligatoria.');
    }

    const ytNorm = normalizeYouTubeUrl(trimmed);
    if (resourceType === 'YOUTUBE') {
      if (!ytNorm) {
        throw new BadRequestException(
          'Los recursos de tipo YOUTUBE requieren una URL oficial de YouTube o ID de 11 caracteres.',
        );
      }
      return ytNorm.url;
    }

    // Si es un tutorial o recurso que apunta a YouTube, normalizar también
    if (ytNorm) {
      return ytNorm.url;
    }

    const safeHttps = validateSafeHttpsUrl(trimmed);
    if (!safeHttps) {
      throw new BadRequestException(
        'URL insegura o inválida: solo se permiten enlaces HTTPS oficiales (se bloquean javascript:, data: y http:).',
      );
    }
    return safeHttps;
  }

  private sanitizeColor(color: string | undefined, fallback = '#00F5D4'): string {
    const c = (color || '').trim();
    return HEX_COLOR_REGEX.test(c) ? c : fallback;
  }

  private sanitizeChaptersList(
    rawChapters: LibraryChapter[] | undefined,
    defaultCreator: 'ADMIN' | 'USER' = 'ADMIN',
  ): LibraryChapter[] {
    if (!Array.isArray(rawChapters)) return [];
    const seen = new Set<string>();
    const result: LibraryChapter[] = [];

    for (const ch of rawChapters.slice(0, 60)) {
      const cleanTitle = sanitizePlainText(ch?.title || '', 160);
      if (!cleanTitle) {
        throw new BadRequestException('Cada tema del índice debe tener un título válido.');
      }

      const typeCandidate = String(ch?.resourceType || 'WEB_TOOL').toUpperCase();
      const resourceType = (
        VALID_CHAPTER_TYPES.has(typeCandidate) ? typeCandidate : 'WEB_TOOL'
      ) as LibraryChapter['resourceType'];

      const safeUrl = this.validateAndNormalizeResourceUrl(ch?.url || '', resourceType);
      const dedupeKey = `${normalizeText(cleanTitle)}|${safeUrl.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const cleanNote = ch?.note ? sanitizePlainText(ch.note, 280) : undefined;
      const cleanSection = ch?.section ? sanitizePlainText(ch.section, 120) : undefined;
      const cleanPower = ch?.powerRating ? sanitizePlainText(ch.powerRating, 120) : undefined;
      result.push({
        id: sanitizePlainText(ch?.id || '', 64) || `ch-${randomUUID().slice(0, 8)}`,
        ...(cleanSection ? { section: cleanSection } : {}),
        ...(cleanPower ? { powerRating: cleanPower } : {}),
        title: cleanTitle,
        resourceType,
        url: safeUrl,
        ...(cleanNote ? { note: cleanNote } : {}),
        createdBy: ch?.createdBy === 'USER' ? 'USER' : defaultCreator,
      });
    }

    return result;
  }

  /**
   * Genera una URL educativa verificada y segura (HTTPS oficial) cuando el usuario
   * solicita auto-crear un tema faltante en el Índice Virtual del libro.
   */
  resolveAutoGeneratedChapter(
    topicTitle: string,
    bookTitle: string,
    categorySlug: string,
  ): { url: string; resourceType: LibraryChapter['resourceType']; note: string } {
    const combined = normalizeText(`${topicTitle} ${bookTitle} ${categorySlug}`);
    const encodedTopic = encodeURIComponent(topicTitle);

    if (combined.includes('wokwi') || combined.includes('simulador')) {
      return {
        url: combined.includes('esp32')
          ? 'https://wokwi.com/esp32'
          : 'https://wokwi.com/arduino',
        resourceType: 'SIMULATOR',
        note: 'Enlace verificado generado automáticamente al simulador interactivo Wokwi.',
      };
    }

    if (combined.includes('arduino')) {
      if (combined.includes('i2c') || combined.includes('wire')) {
        return {
          url: 'https://docs.arduino.cc/learn/communication/wire/',
          resourceType: 'WEB_TOOL',
          note: 'Documentación oficial de comunicación I2C (Wire) en Arduino.',
        };
      }
      if (combined.includes('spi')) {
        return {
          url: 'https://docs.arduino.cc/learn/communication/spi/',
          resourceType: 'WEB_TOOL',
          note: 'Documentación oficial del bus SPI en Arduino.',
        };
      }
      if (combined.includes('serial') || combined.includes('uart')) {
        return {
          url: 'https://docs.arduino.cc/language-reference/en/functions/communication/serial/',
          resourceType: 'WEB_TOOL',
          note: 'Referencia oficial de comunicación Serial en Arduino.',
        };
      }
      if (combined.includes('pwm') || combined.includes('analogwrite')) {
        return {
          url: 'https://docs.arduino.cc/learn/microcontrollers/analog-output/',
          resourceType: 'WEB_TOOL',
          note: 'Guía oficial de salida PWM y modulación en Arduino.',
        };
      }
      return {
        url: `https://docs.arduino.cc/search/?q=${encodedTopic}`,
        resourceType: 'WEB_TOOL',
        note: 'Búsqueda verificada en la documentación oficial de Arduino.',
      };
    }

    if (combined.includes('esp32') || combined.includes('espressif')) {
      return {
        url: `https://docs.espressif.com/projects/esp-idf/en/stable/esp32/search.html?q=${encodedTopic}`,
        resourceType: 'WEB_TOOL',
        note: 'Documentación técnica oficial de Espressif (ESP32).',
      };
    }

    if (combined.includes('stm32')) {
      return {
        url: 'https://www.st.com/en/microcontrollers-microprocessors/stm32-32-bit-arm-cortex-mcus.html',
        resourceType: 'DATASHEET',
        note: 'Referencia técnica oficial de STMicroelectronics (STM32).',
      };
    }

    if (combined.includes('555') || combined.includes('opamp') || combined.includes('datasheet')) {
      return {
        url: `https://www.ti.com/sitesearch/en-us/docs/universalsearch.tsp?searchTerm=${encodedTopic}`,
        resourceType: 'DATASHEET',
        note: 'Búsqueda verificada de hojas de datos en Texas Instruments.',
      };
    }

    if (combined.includes('kicad') || combined.includes('pcb')) {
      return {
        url: 'https://docs.kicad.org/8.0/en/getting_started_in_kicad/getting_started_in_kicad.html',
        resourceType: 'PDF_GUIDE',
        note: 'Documentación oficial de diseño de PCB en KiCad.',
      };
    }

    if (combined.includes('mqtt') || combined.includes('iot')) {
      return {
        url: 'https://www.hivemq.com/mqtt-essentials/',
        resourceType: 'WEB_TOOL',
        note: 'Guía técnica verificada de protocolos IoT y MQTT.',
      };
    }

    if (combined.includes('lora')) {
      return {
        url: 'https://www.thethingsnetwork.org/docs/lorawan/',
        resourceType: 'WEB_TOOL',
        note: 'Documentación técnica oficial de redes LoRaWAN.',
      };
    }

    if (combined.includes('ros') || combined.includes('robot')) {
      return {
        url: 'https://docs.ros.org/en/jazzy/',
        resourceType: 'WEB_TOOL',
        note: 'Documentación técnica oficial de robótica ROS 2.',
      };
    }

    if (combined.includes('osciloscopio') || combined.includes('multimetro') || combined.includes('medicion')) {
      return {
        url: 'https://learn.sparkfun.com/tutorials/how-to-use-an-oscilloscope',
        resourceType: 'WEB_TOOL',
        note: 'Guía educativa verificada de instrumentación y mediciones en SparkFun.',
      };
    }

    if (combined.includes('plc') || combined.includes('pid') || combined.includes('ttl') || combined.includes('cmos') || combined.includes('transistor')) {
      return {
        url: `https://www.allaboutcircuits.com/search?q=${encodedTopic}`,
        resourceType: 'PDF_GUIDE',
        note: 'Recurso técnico verificado en la enciclopedia All About Circuits.',
      };
    }

    return {
      url: `https://es.wikipedia.org/wiki/Especial:Buscar?search=${encodedTopic}`,
      resourceType: 'WEB_TOOL',
      note: 'Artículo técnico de consulta verificada generado automáticamente.',
    };
  }

  /**
   * Permite a un usuario autenticado agregar un tema faltante al Índice Virtual de un libro
   * (con URL manual validada o con generación automática de URL educativa verificada).
   */
  async addChapterToResource(
    resourceId: string,
    input: AddLibraryChapterInput,
    actorRole: string = 'user',
  ) {
    const existing = await this.prisma.libraryResource.findUnique({
      where: { id: resourceId },
      include: { category: true },
    });
    if (!existing) {
      throw new NotFoundException('Libro o recurso no encontrado en la Biblioteca.');
    }

    const cleanTitle = sanitizePlainText(input.title || '', 160);
    if (cleanTitle.length < 2) {
      throw new BadRequestException('Escribe un nombre de tema de al menos 2 caracteres.');
    }

    const currentChapters: LibraryChapter[] = Array.isArray((existing as any).chapters)
      ? ([...(existing as any).chapters] as LibraryChapter[])
      : [];

    let finalUrl: string;
    let finalType: LibraryChapter['resourceType'];
    let finalNote: string | undefined = input.note
      ? sanitizePlainText(input.note, 280)
      : undefined;

    if (input.autoGenerate) {
      const auto = this.resolveAutoGeneratedChapter(
        cleanTitle,
        existing.title,
        (existing as any).category?.slug || '',
      );
      finalUrl = this.validateAndNormalizeResourceUrl(auto.url, auto.resourceType);
      finalType = auto.resourceType;
      if (!finalNote) finalNote = auto.note;
    } else {
      const typeCandidate = String(input.resourceType || 'WEB_TOOL').toUpperCase();
      finalType = (
        VALID_CHAPTER_TYPES.has(typeCandidate) ? typeCandidate : 'WEB_TOOL'
      ) as LibraryChapter['resourceType'];
      finalUrl = this.validateAndNormalizeResourceUrl(input.url || '', finalType);
    }

    // Evitar duplicados por título normalizado o URL idéntica
    const titleNorm = normalizeText(cleanTitle);
    const urlNorm = finalUrl.toLowerCase();
    const duplicate = currentChapters.find(
      (c) =>
        normalizeText(c.title) === titleNorm ||
        (!input.autoGenerate && c.url.toLowerCase() === urlNorm),
    );
    if (duplicate) {
      throw new ConflictException(
        `El tema "${duplicate.title}" o su URL ya existe en el índice de este libro.`,
      );
    }

    const cleanSection = input.section ? sanitizePlainText(input.section, 120) : undefined;
    const cleanPower = input.powerRating ? sanitizePlainText(input.powerRating, 120) : undefined;

    const newChapter: LibraryChapter = {
      id: `ch-${randomUUID().slice(0, 8)}`,
      ...(cleanSection ? { section: cleanSection } : {}),
      ...(cleanPower ? { powerRating: cleanPower } : {}),
      title: cleanTitle,
      resourceType: finalType,
      url: finalUrl,
      ...(finalNote ? { note: finalNote } : {}),
      createdBy: actorRole === 'admin' ? 'ADMIN' : 'USER',
    };

    const nextChapters = [...currentChapters, newChapter];

    const updated = await this.prisma.libraryResource.update({
      where: { id: resourceId },
      data: { chapters: nextChapters as any },
    });

    this.invalidateCache();

    return {
      chapter: newChapter,
      resource: {
        ...updated,
        chapters: nextChapters,
        youtubeVideoId: extractYouTubeVideoId(updated.url),
      },
    };
  }

  async getLibrary(params: LibraryQueryParams = {}) {
    const snapshot = await this.loadSnapshot();
    const qNorm = normalizeText((params.q || '').trim());
    const catFilter = (params.category || '').trim().toLowerCase();
    const subtopicNorm = normalizeText((params.subtopic || '').trim());
    const tierFilter = (params.tier || '').trim().toUpperCase();

    // Lista de subtemas disponibles (acotados a la categoría si hay filtro de categoría)
    const resourcesForSubtopics = catFilter
      ? snapshot.resources.filter(
          (r) =>
            r.categorySlug.toLowerCase() === catFilter ||
            r.categoryId.toLowerCase() === catFilter,
        )
      : snapshot.resources;

    const subtopicSet = new Set<string>();
    for (const r of resourcesForSubtopics) {
      if (r.subtopic && r.subtopic.trim()) {
        subtopicSet.add(r.subtopic.trim());
      }
    }
    const subtopics = Array.from(subtopicSet).sort((a, b) => a.localeCompare(b, 'es'));

    let filtered = snapshot.resources;

    if (catFilter && catFilter !== 'all') {
      filtered = filtered.filter(
        (r) =>
          r.categorySlug.toLowerCase() === catFilter ||
          r.categoryId.toLowerCase() === catFilter,
      );
    }

    if (subtopicNorm && subtopicNorm !== 'all') {
      filtered = filtered.filter(
        (r) => normalizeText(r.subtopic || '') === subtopicNorm,
      );
    }

    if (tierFilter && tierFilter !== 'ALL' && VALID_TIERS.has(tierFilter)) {
      filtered = filtered.filter(
        (r) => r.pedagogyTier === 'ALL' || r.pedagogyTier === tierFilter,
      );
    }

    if (qNorm) {
      filtered = filtered.filter((r) => {
        const chapterText = Array.isArray(r.chapters)
          ? r.chapters
              .map((c: any) => `${c.title || ''} ${c.section || ''} ${c.powerRating || ''} ${c.note || ''}`)
              .join(' ')
          : '';
        const haystack = normalizeText(
          `${r.title} ${r.subtitle || ''} ${r.summary} ${r.tags} ${r.subtopic || ''} ${r.categoryName} ${chapterText}`,
        );
        return haystack.includes(qNorm);
      });
    }

    return {
      categories: snapshot.categories,
      subtopics,
      resources: filtered,
      totalResources: snapshot.resources.length,
    };
  }

  // ===== CRUD ADMIN: CATEGORÍAS =====
  async createCategory(dto: CreateLibraryCategoryInput) {
    const name = (dto.name || '').trim();
    if (!name) throw new BadRequestException('El nombre de la categoría es obligatorio.');

    const slug = slugify(dto.slug?.trim() || name);
    if (!slug) throw new BadRequestException('No se pudo generar un identificador (slug) válido.');

    const existing = await this.prisma.libraryCategory.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException(`Ya existe una categoría con el slug "${slug}".`);
    }

    const count = await this.prisma.libraryCategory.count();
    const created = await this.prisma.libraryCategory.create({
      data: {
        slug,
        name,
        description: dto.description?.trim() || null,
        defaultColor: this.sanitizeColor(dto.defaultColor, '#00F5D4'),
        orderIndex: dto.orderIndex ?? count + 1,
      },
    });
    this.invalidateCache();
    return created;
  }

  async updateCategory(id: string, dto: UpdateLibraryCategoryInput) {
    const existing = await this.prisma.libraryCategory.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Categoría de biblioteca no encontrada.');

    let nextSlug: string | undefined;
    if (dto.slug !== undefined && dto.slug.trim()) {
      nextSlug = slugify(dto.slug.trim());
      if (nextSlug !== existing.slug) {
        const collision = await this.prisma.libraryCategory.findUnique({
          where: { slug: nextSlug },
        });
        if (collision) {
          throw new ConflictException(`Ya existe otra categoría con el slug "${nextSlug}".`);
        }
      }
    }

    const updated = await this.prisma.libraryCategory.update({
      where: { id },
      data: {
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(dto.name !== undefined && dto.name.trim() ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.defaultColor !== undefined
          ? { defaultColor: this.sanitizeColor(dto.defaultColor, existing.defaultColor) }
          : {}),
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
      },
    });
    this.invalidateCache();
    return updated;
  }

  async deleteCategory(id: string) {
    const existing = await this.prisma.libraryCategory.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Categoría de biblioteca no encontrada.');
    await this.prisma.libraryCategory.delete({ where: { id } });
    this.invalidateCache();
    return { deleted: true, id };
  }

  // ===== CRUD ADMIN: RECURSOS / LIBROS / TUTORIALES =====
  async createResource(dto: CreateLibraryResourceInput) {
    const category = await this.prisma.libraryCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) throw new NotFoundException('La categoría seleccionada no existe.');

    const resourceType = (dto.resourceType || 'PDF_GUIDE').toUpperCase();
    if (!VALID_RESOURCE_TYPES.has(resourceType)) {
      throw new BadRequestException('Tipo de recurso no válido.');
    }

    const pedagogyTier = (dto.pedagogyTier || 'ALL').toUpperCase();
    if (!VALID_TIERS.has(pedagogyTier)) {
      throw new BadRequestException('Nivel pedagógico no válido.');
    }

    const safeUrl = this.validateAndNormalizeResourceUrl(dto.url, resourceType);
    const cleanChapters = this.sanitizeChaptersList(dto.chapters, 'ADMIN');

    const created = await this.prisma.libraryResource.create({
      data: {
        categoryId: category.id,
        subtopic: dto.subtopic?.trim() || null,
        title: sanitizePlainText(dto.title, 180),
        subtitle: dto.subtitle ? sanitizePlainText(dto.subtitle, 160) : null,
        resourceType,
        url: safeUrl,
        spineColor: this.sanitizeColor(dto.spineColor, category.defaultColor),
        summary: sanitizePlainText(dto.summary, 1200),
        tags: (dto.tags || '').trim(),
        pedagogyTier,
        featured: Boolean(dto.featured),
        orderIndex: dto.orderIndex ?? 0,
        chapters: cleanChapters as any,
      },
    });

    this.invalidateCache();
    return {
      ...created,
      chapters: cleanChapters,
      youtubeVideoId: extractYouTubeVideoId(created.url),
    };
  }

  async updateResource(id: string, dto: UpdateLibraryResourceInput) {
    const existing = await this.prisma.libraryResource.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Recurso de biblioteca no encontrado.');

    if (dto.categoryId && dto.categoryId !== existing.categoryId) {
      const cat = await this.prisma.libraryCategory.findUnique({
        where: { id: dto.categoryId },
      });
      if (!cat) throw new NotFoundException('La categoría destino no existe.');
    }

    const nextType = dto.resourceType
      ? dto.resourceType.toUpperCase()
      : existing.resourceType;
    if (!VALID_RESOURCE_TYPES.has(nextType)) {
      throw new BadRequestException('Tipo de recurso no válido.');
    }

    const nextTier = dto.pedagogyTier
      ? dto.pedagogyTier.toUpperCase()
      : existing.pedagogyTier;
    if (!VALID_TIERS.has(nextTier)) {
      throw new BadRequestException('Nivel pedagógico no válido.');
    }

    const safeUrl =
      dto.url !== undefined
        ? this.validateAndNormalizeResourceUrl(dto.url, nextType)
        : existing.url;

    const cleanChapters =
      dto.chapters !== undefined
        ? this.sanitizeChaptersList(dto.chapters, 'ADMIN')
        : undefined;

    const updated = await this.prisma.libraryResource.update({
      where: { id },
      data: {
        ...(dto.categoryId ? { categoryId: dto.categoryId } : {}),
        ...(dto.subtopic !== undefined ? { subtopic: dto.subtopic?.trim() || null } : {}),
        ...(dto.title !== undefined && dto.title.trim()
          ? { title: sanitizePlainText(dto.title, 180) }
          : {}),
        ...(dto.subtitle !== undefined
          ? { subtitle: dto.subtitle ? sanitizePlainText(dto.subtitle, 160) : null }
          : {}),
        resourceType: nextType,
        url: safeUrl,
        ...(dto.spineColor !== undefined
          ? { spineColor: this.sanitizeColor(dto.spineColor, existing.spineColor) }
          : {}),
        ...(dto.summary !== undefined && dto.summary.trim()
          ? { summary: sanitizePlainText(dto.summary, 1200) }
          : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags.trim() } : {}),
        pedagogyTier: nextTier,
        ...(dto.featured !== undefined ? { featured: Boolean(dto.featured) } : {}),
        ...(dto.orderIndex !== undefined ? { orderIndex: dto.orderIndex } : {}),
        ...(cleanChapters !== undefined ? { chapters: cleanChapters as any } : {}),
      },
    });

    this.invalidateCache();
    return {
      ...updated,
      chapters: Array.isArray((updated as any).chapters) ? (updated as any).chapters : [],
      youtubeVideoId: extractYouTubeVideoId(updated.url),
    };
  }

  async deleteResource(id: string) {
    const existing = await this.prisma.libraryResource.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Recurso de biblioteca no encontrado.');
    await this.prisma.libraryResource.delete({ where: { id } });
    this.invalidateCache();
    return { deleted: true, id };
  }
}
