// =============================================================================
// GESTOR DE COMPONENTES PERSONALIZADOS E IMPORTADOR DE LIBRERÍAS EXTERNAS
// Soporta creación visual (símbolo + huella PCB), persistencia local segura y
// parsers para MagIA JSON, símbolos KiCad (.kicad_sym) y footprints (.kicad_mod).
// =============================================================================

import {
  BUILTIN_ELECTRONIC_COMPONENTS,
  validateComponentLibraryImportJson,
} from './electronicComponentsCatalog';
import type {
  ComponentCategory,
  ComponentPinDef,
  ComponentPinElectricalType,
  ComponentPinSide,
  ComponentPinType,
  ComponentSymbolType,
  CustomPcbFootprintSpec,
  ElectronicComponentDef,
} from './electronicComponentsCatalog';

export const USER_CUSTOM_COMPONENTS_STORAGE_KEY = 'magia_user_custom_components_v1';

export interface CustomComponentPinDraft {
  id: string;
  label: string;
  electricalType: ComponentPinElectricalType;
}

export interface CustomComponentDraft {
  id?: string;
  name: string;
  refPrefix: string;
  category: ComponentCategory;
  libraryName: string;
  description: string;
  symbolType: ComponentSymbolType;
  accentColor: string;
  width: number;
  height: number;
  layout: 'dil' | 'single_row' | 'quad';
  pins: CustomComponentPinDraft[];
  pitchMm: number;
  rowSpacingMm: number;
  bodyWidthMm: number;
  bodyHeightMm: number;
}

export interface ExternalLibraryImportResult {
  ok: boolean;
  format: 'json' | 'kicad_sym' | 'kicad_mod' | 'legacy_kicad' | 'unknown';
  components: ElectronicComponentDef[];
  warnings: string[];
  error?: string;
}

function mapElectricalToPinType(el: ComponentPinElectricalType, label: string): ComponentPinType {
  if (/^(gnd|vss|agnd|dgnd|pgnd)$/i.test(label.trim())) return 'gnd';
  if (el === 'power_in' || el === 'power_out') return 'power';
  if (el === 'passive') return 'signal';
  return 'digital';
}

function inferElectricalTypeFromLabel(label: string): ComponentPinElectricalType {
  const clean = label.trim().toUpperCase();
  if (/^(GND|VSS|VCC|VDD|VIN|3V3|5V|12V|\+3V3|\+5V)$/.test(clean)) return 'power_in';
  if (/^(VOUT|3\.3V_OUT)$/.test(clean)) return 'power_out';
  if (/^(IN|RX|CLK|RST|EN|CS|MISO|ADC|A\d+)$/.test(clean)) return 'input';
  if (/^(OUT|TX|MOSI|PWM|LED)$/.test(clean)) return 'output';
  return 'bidirectional';
}

function assignPinSide(
  idx: number,
  total: number,
  layout: 'dil' | 'single_row' | 'quad',
): ComponentPinSide {
  if (layout === 'single_row') return 'left';
  if (layout === 'quad') {
    const perSide = Math.max(1, Math.ceil(total / 4));
    const q = Math.floor(idx / perSide) % 4;
    return q === 0 ? 'left' : q === 1 ? 'bottom' : q === 2 ? 'right' : 'top';
  }
  const half = Math.ceil(total / 2);
  return idx < half ? 'left' : 'right';
}

/**
 * Construye una definición `ElectronicComponentDef` válida y lista para Simulador,
 * Esquemático KiCad y Diseño PCB a partir del borrador del Editor Visual.
 */
export function buildCustomElectronicComponent(draft: CustomComponentDraft): ElectronicComponentDef {
  const cleanName = draft.name.trim().slice(0, 72) || 'Componente Personalizado';
  const cleanRef = (draft.refPrefix || 'U').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'U';
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'custom';
  const id =
    draft.id && draft.id.startsWith('user_')
      ? draft.id
      : `user_${slug}_${Date.now().toString(36)}`;

  const rawPins = draft.pins.length > 0 ? draft.pins.slice(0, 48) : [
    { id: 'P1', label: 'VCC', electricalType: 'power_in' as const },
    { id: 'P2', label: 'GND', electricalType: 'power_in' as const },
  ];

  const usedIds = new Set<string>();
  const pins: ComponentPinDef[] = rawPins.map((p, idx) => {
    const baseLabel = (p.label || `P${idx + 1}`).trim().slice(0, 16) || `P${idx + 1}`;
    let pinId = (p.id || baseLabel).trim().replace(/[^a-zA-Z0-9_+-]/g, '_') || `P${idx + 1}`;
    if (usedIds.has(pinId)) {
      pinId = `${pinId}_${idx + 1}`;
    }
    usedIds.add(pinId);
    const elType = p.electricalType || inferElectricalTypeFromLabel(baseLabel);
    return {
      id: pinId,
      label: baseLabel,
      side: assignPinSide(idx, rawPins.length, draft.layout),
      type: mapElectricalToPinType(elType, baseLabel),
      electricalType: elType,
    };
  });

  const rows =
    draft.layout === 'single_row'
      ? pins.length
      : draft.layout === 'quad'
        ? Math.ceil(pins.length / 4)
        : Math.ceil(pins.length / 2);

  const width = Math.max(80, Math.min(260, Math.round((draft.width || 140) / 10) * 10));
  const minHeight = Math.max(60, rows * 20 + 20);
  const height = Math.max(minHeight, Math.min(440, Math.round((draft.height || minHeight) / 10) * 10));

  const pcbFootprint: CustomPcbFootprintSpec = {
    layout: draft.layout,
    pitchMm: Math.max(0.5, Math.min(10.16, Number(draft.pitchMm) || 2.54)),
    rowSpacingMm: Math.max(2.54, Math.min(60, Number(draft.rowSpacingMm) || 7.62)),
    bodyWidthMm: Math.max(4, Math.min(120, Number(draft.bodyWidthMm) || 10.16)),
    bodyHeightMm: Math.max(4, Math.min(140, Number(draft.bodyHeightMm) || Math.max(8, rows * (Number(draft.pitchMm) || 2.54) + 2))),
    bodyDepthMm: 4.8,
  };

  return {
    id,
    name: cleanName,
    shortLabel: cleanName.slice(0, 24),
    refPrefix: cleanRef,
    category: draft.category || 'DIGITAL_IC',
    libraryName: (draft.libraryName || 'Mis Componentes').trim().slice(0, 48) || 'Mis Componentes',
    symbolType: draft.symbolType || 'ic_dip',
    description:
      (draft.description || '').trim().slice(0, 240) ||
      `Componente personalizado (${pins.length} pines, paso ${pcbFootprint.pitchMm} mm).`,
    width,
    height,
    accentColor: /^#[0-9a-fA-F]{6}$/.test(draft.accentColor) ? draft.accentColor : '#00F5D4',
    pins,
    pcbFootprint,
    defaultParams: {},
    isCustom: true,
    tags: ['custom', 'usuario', cleanRef.toLowerCase(), draft.category.toLowerCase()],
  };
}

/**
 * Parsea un archivo de librería de símbolos KiCad (`.kicad_sym`) en componentes MagIA-Control.
 */
export function parseKiCadSymLibrary(rawText: string): ExternalLibraryImportResult {
  const warnings: string[] = [];
  if (!rawText.includes('(kicad_symbol_lib')) {
    return {
      ok: false,
      format: 'kicad_sym',
      components: [],
      warnings,
      error: 'El archivo .kicad_sym no contiene una cabecera (kicad_symbol_lib ...) válida.',
    };
  }

  const components: ElectronicComponentDef[] = [];
  // Extraer bloques de símbolos de primer nivel `(symbol "Nombre" ...)` (ignorando sub-símbolos *_0_1 / *_1_1)
  const symHeaderRegex = /\(symbol\s+"([^"]+)"/g;
  const matches: Array<{ name: string; index: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = symHeaderRegex.exec(rawText)) !== null) {
    const symName = m[1];
    if (!/_\d+_\d+$/.test(symName)) {
      matches.push({ name: symName, index: m.index });
    }
  }

  for (let i = 0; i < matches.length && components.length < 40; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : rawText.length;
    const block = rawText.slice(start, end);
    const symName = matches[i].name;

    const refMatch = block.match(/\(property\s+"Reference"\s+"([^"]+)"/);
    const descMatch = block.match(/\(property\s+"(?:Description|ki_description)"\s+"([^"]+)"/);

    const pinRegex =
      /\(pin\s+([a-z_]+)\s+[a-z_]+[\s\S]*?\(name\s+"([^"]*)"[\s\S]*?\(number\s+"([^"]*)"/g;
    const extractedPins: CustomComponentPinDraft[] = [];
    let pm: RegExpExecArray | null;
    while ((pm = pinRegex.exec(block)) !== null && extractedPins.length < 48) {
      const rawEl = pm[1];
      const pinName = pm[2] && pm[2] !== '~' ? pm[2] : `P${pm[3] || extractedPins.length + 1}`;
      const pinNum = pm[3] || String(extractedPins.length + 1);
      const elMap: Record<string, ComponentPinElectricalType> = {
        power_in: 'power_in',
        power_out: 'power_out',
        input: 'input',
        output: 'output',
        bidirectional: 'bidirectional',
        passive: 'passive',
        tri_state: 'bidirectional',
        open_collector: 'output',
        open_emitter: 'output',
      };
      extractedPins.push({
        id: pinName.replace(/[^a-zA-Z0-9_+-]/g, '_') || `P${pinNum}`,
        label: pinName,
        electricalType: elMap[rawEl] || inferElectricalTypeFromLabel(pinName),
      });
    }

    if (extractedPins.length === 0) {
      warnings.push(`Símbolo "${symName}" omitido porque no declara pines explícitos.`);
      continue;
    }

    const rows = Math.ceil(extractedPins.length / 2);
    components.push(
      buildCustomElectronicComponent({
        name: symName,
        refPrefix: refMatch?.[1] || 'U',
        category: 'DIGITAL_IC',
        libraryName: 'Importado KiCad (.kicad_sym)',
        description: descMatch?.[1] || `Símbolo importado desde KiCad (${extractedPins.length} pines).`,
        symbolType: 'ic_dip',
        accentColor: '#38BDF8',
        width: 150,
        height: Math.max(70, rows * 20 + 20),
        layout: extractedPins.length <= 4 ? 'single_row' : 'dil',
        pins: extractedPins,
        pitchMm: 2.54,
        rowSpacingMm: extractedPins.length >= 20 ? 15.24 : 7.62,
        bodyWidthMm: extractedPins.length >= 20 ? 14.0 : 6.6,
        bodyHeightMm: Math.max(8, rows * 2.54 + 2.0),
      }),
    );
  }

  if (components.length === 0) {
    return {
      ok: false,
      format: 'kicad_sym',
      components: [],
      warnings,
      error: 'No se encontraron símbolos con pines válidos dentro del archivo .kicad_sym.',
    };
  }

  return { ok: true, format: 'kicad_sym', components, warnings };
}

/**
 * Parsea una huella KiCad (`.kicad_mod`) en un componente con su geometría de pads real.
 */
export function parseKiCadModFootprint(rawText: string): ExternalLibraryImportResult {
  const warnings: string[] = [];
  const header = rawText.match(/\((?:footprint|module)\s+"?([^"\s)]+)"?/);
  if (!header) {
    return {
      ok: false,
      format: 'kicad_mod',
      components: [],
      warnings,
      error: 'El archivo .kicad_mod no contiene una cabecera (footprint ...) o (module ...) válida.',
    };
  }

  const fpName = header[1];
  const padRegex = /\(pad\s+"([^"]*)"\s+(thru_hole|smd|np_thru_hole)\s+[a-z_]+\s+\(at\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g;
  const pads: Array<{ num: string; x: number; y: number }> = [];
  let pm: RegExpExecArray | null;
  while ((pm = padRegex.exec(rawText)) !== null && pads.length < 48) {
    if (pm[2] === 'np_thru_hole') continue;
    pads.push({ num: pm[1] || String(pads.length + 1), x: Number(pm[3]), y: Number(pm[4]) });
  }

  if (pads.length === 0) {
    return {
      ok: false,
      format: 'kicad_mod',
      components: [],
      warnings,
      error: `La huella "${fpName}" no contiene pads conectables.`,
    };
  }

  const xs = pads.map((p) => p.x);
  const ys = pads.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const uniqueXs = Array.from(new Set(xs.map((x) => Number(x.toFixed(2)))));
  const layout: 'dil' | 'single_row' | 'quad' =
    uniqueXs.length <= 1 ? 'single_row' : uniqueXs.length <= 2 ? 'dil' : 'quad';

  // Estimar paso entre pines consecutivos
  let pitchMm = 2.54;
  if (pads.length >= 2) {
    const diffs: number[] = [];
    for (let i = 1; i < pads.length; i++) {
      const d = Math.hypot(pads[i].x - pads[i - 1].x, pads[i].y - pads[i - 1].y);
      if (d >= 0.4 && d <= 10.2) diffs.push(d);
    }
    if (diffs.length > 0) {
      pitchMm = Number(Math.min(...diffs).toFixed(2));
    }
  }

  const comp = buildCustomElectronicComponent({
    name: fpName,
    refPrefix: 'U',
    category: 'DIGITAL_IC',
    libraryName: 'Importado KiCad (.kicad_mod)',
    description: `Huella KiCad importada (${pads.length} pads, paso ~${pitchMm} mm).`,
    symbolType: 'ic_dip',
    accentColor: '#A855F7',
    width: 150,
    height: Math.max(70, Math.ceil(pads.length / 2) * 20 + 20),
    layout,
    pins: pads.map((p) => ({
      id: `P${p.num}`,
      label: `P${p.num}`,
      electricalType: 'bidirectional',
    })),
    pitchMm,
    rowSpacingMm: Math.max(2.54, Number(spanX.toFixed(2)) || 7.62),
    bodyWidthMm: Math.max(6, Number((spanX + 2.5).toFixed(2))),
    bodyHeightMm: Math.max(6, Number((spanY + 2.5).toFixed(2))),
  });

  return { ok: true, format: 'kicad_mod', components: [comp], warnings };
}

/**
 * Importador unificado para archivos externos `.json`, `.kicad_sym` y `.kicad_mod`.
 */
export function importExternalComponentLibrary(
  rawText: string,
  filename = '',
): ExternalLibraryImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      format: 'unknown',
      components: [],
      warnings: [],
      error: 'El contenido del archivo está vacío.',
    };
  }

  const lowerName = filename.toLowerCase();

  // Detección explícita de formatos heredados de KiCad 4/5 (.lib, .dcm, .mod)
  if (
    lowerName.endsWith('.lib') ||
    lowerName.endsWith('.dcm') ||
    lowerName.endsWith('.mod') ||
    trimmed.startsWith('EESchema-LIBRARY') ||
    trimmed.startsWith('EESchema-DOCLIB') ||
    trimmed.startsWith('PCBNEW-LibModule')
  ) {
    return {
      ok: false,
      format: 'legacy_kicad',
      components: [],
      warnings: [
        'Formato heredado de KiCad 4/5 (.lib / .dcm / .mod) detectado: no está soportado directamente.',
      ],
      error:
        'Formato legado de KiCad 4/5 (.lib, .dcm o .mod) no soportado directamente. Ábrelo en KiCad 6/7/8 y expórtalo como librería moderna .kicad_sym / .kicad_mod o en formato JSON de MagIA-Control.',
    };
  }

  if (lowerName.endsWith('.kicad_sym') || trimmed.startsWith('(kicad_symbol_lib')) {
    return parseKiCadSymLibrary(trimmed);
  }
  if (
    lowerName.endsWith('.kicad_mod') ||
    trimmed.startsWith('(footprint') ||
    trimmed.startsWith('(module')
  ) {
    return parseKiCadModFootprint(trimmed);
  }

  // Intentar JSON (acepta arreglo directo o `{ components: [...] }`)
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    const rawArr =
      Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { components?: unknown }).components)
          ? (parsed as { components: unknown[] }).components
          : null;
    if (!rawArr) {
      return {
        ok: false,
        format: 'json',
        components: [],
        warnings: [],
        error: 'El JSON debe contener un arreglo de componentes o un objeto { "components": [...] }.',
      };
    }
    const validated = validateComponentLibraryImportJson(JSON.stringify(rawArr));
    if (!validated.valid) {
      return {
        ok: false,
        format: 'json',
        components: [],
        warnings: [],
        error: validated.error || 'JSON de librería inválido.',
      };
    }
    const normalized = validated.components.map((c, idx) => ({
      ...c,
      id: c.id.startsWith('user_') ? c.id : `user_${c.id}_${idx}`,
      isCustom: true,
    }));
    return {
      ok: true,
      format: 'json',
      components: normalized,
      warnings: [],
    };
  } catch {
    return {
      ok: false,
      format: 'unknown',
      components: [],
      warnings: [],
      error: 'Formato no reconocido. Sube un archivo .json (MagIA-Control), .kicad_sym o .kicad_mod.',
    };
  }
}

/**
 * Importa múltiples archivos de librería en lote (selección múltiple o carpeta `.pretty` de KiCad).
 */
export function importMultipleExternalFiles(
  files: Array<{ name: string; content: string }>,
): ExternalLibraryImportResult {
  const allComponents: ElectronicComponentDef[] = [];
  const allWarnings: string[] = [];
  let lastFormat: ExternalLibraryImportResult['format'] = 'unknown';

  for (const f of files) {
    const res = importExternalComponentLibrary(f.content, f.name);
    if (res.ok) {
      lastFormat = res.format;
      allComponents.push(...res.components);
      allWarnings.push(...res.warnings);
    } else if (res.format === 'legacy_kicad') {
      allWarnings.push(`${f.name}: ${res.error}`);
    } else if (f.name.toLowerCase().endsWith('.json') || f.name.toLowerCase().endsWith('.kicad_sym') || f.name.toLowerCase().endsWith('.kicad_mod')) {
      allWarnings.push(`${f.name}: ${res.error || 'Archivo omitido por formato inválido.'}`);
    }
  }

  if (allComponents.length === 0) {
    return {
      ok: false,
      format: allWarnings.some((w) => w.includes('KiCad 4/5')) ? 'legacy_kicad' : lastFormat,
      components: [],
      warnings: allWarnings,
      error:
        allWarnings[0] ||
        'No se encontraron archivos válidos (.json, .kicad_sym o .kicad_mod) en la selección.',
    };
  }

  return {
    ok: true,
    format: lastFormat,
    components: allComponents,
    warnings: allWarnings,
  };
}

/**
 * Fusiona componentes importados con la lista del usuario sin sobrescribir jamás
 * los IDs de la librería base (`BUILTIN_ELECTRONIC_COMPONENTS`).
 */
export function mergeImportedComponents(
  existing: ElectronicComponentDef[],
  incoming: ElectronicComponentDef[],
): ElectronicComponentDef[] {
  const builtinIds = new Set(BUILTIN_ELECTRONIC_COMPONENTS.map((b) => b.id));
  const byId = new Map<string, ElectronicComponentDef>();
  for (const item of existing) {
    if (!builtinIds.has(item.id)) byId.set(item.id, item);
  }
  for (const item of incoming) {
    const safeId = builtinIds.has(item.id) ? `user_${item.id}_${Date.now().toString(36)}` : item.id;
    byId.set(safeId, { ...item, id: safeId, isCustom: true });
  }
  return Array.from(byId.values());
}

export function loadUserCustomComponents(): ElectronicComponentDef[] {
  try {
    const raw = localStorage.getItem(USER_CUSTOM_COMPONENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const builtinIds = new Set(BUILTIN_ELECTRONIC_COMPONENTS.map((b) => b.id));
    return parsed.filter(
      (c): c is ElectronicComponentDef =>
        Boolean(c && typeof c === 'object' && typeof c.id === 'string' && !builtinIds.has(c.id) && Array.isArray(c.pins)),
    );
  } catch {
    return [];
  }
}

export function saveUserCustomComponents(list: ElectronicComponentDef[]): void {
  try {
    localStorage.setItem(USER_CUSTOM_COMPONENTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignorar error de cuota de almacenamiento
  }
}
