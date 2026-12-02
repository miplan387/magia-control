// =============================================================================
// CATÁLOGO DE PLACAS PERFORADAS COMERCIALES (PERFBOARD / PROTOBOARD SOLDABLE)
// Rejilla estricta de paso 2.54 mm (0.1") — FR-4 Verde doble cara y Baquelita
// =============================================================================

export const PERFBOARD_PITCH_MM = 2.54;

export type PerfboardMaterial = 'fr4_green' | 'bakelite_brown';

export interface PerfboardBoardSpec {
  id: string;
  name: string;
  material: PerfboardMaterial;
  materialLabel: string;
  doubleSided: boolean;
  platedHoles: boolean;
  hasEdgeSilkscreen: boolean;
  widthMm: number;
  heightMm: number;
  cols: number;
  rows: number;
  marginXMm: number;
  marginYMm: number;
  thicknessMm: number;
  boardColorHex: string;
  edgeColorHex: string;
  padColorHex: string;
  holeColorHex: string;
  silkColorHex: string;
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

function computeCenteredMarginMm(totalMm: number, count: number): number {
  const spanMm = Math.max(0, count - 1) * PERFBOARD_PITCH_MM;
  return round3(Math.max(1.27, (totalMm - spanMm) / 2));
}

function makeFr4Spec(params: {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  cols: number;
  rows: number;
}): PerfboardBoardSpec {
  return {
    ...params,
    material: 'fr4_green',
    materialLabel: 'FR-4 Verde (Doble Cara Metalizada)',
    doubleSided: true,
    platedHoles: true,
    hasEdgeSilkscreen: true,
    marginXMm: computeCenteredMarginMm(params.widthMm, params.cols),
    marginYMm: computeCenteredMarginMm(params.heightMm, params.rows),
    thicknessMm: 1.6,
    boardColorHex: '#0F6A3B',
    edgeColorHex: '#094324',
    padColorHex: '#D8DEE9',
    holeColorHex: '#0F172A',
    silkColorHex: '#F8FAFC',
  };
}

function makeBakeliteSpec(params: {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  cols: number;
  rows: number;
}): PerfboardBoardSpec {
  return {
    ...params,
    material: 'bakelite_brown',
    materialLabel: 'Baquelita / Fenólica (1 Cara Cobre)',
    doubleSided: false,
    platedHoles: false,
    hasEdgeSilkscreen: false,
    marginXMm: computeCenteredMarginMm(params.widthMm, params.cols),
    marginYMm: computeCenteredMarginMm(params.heightMm, params.rows),
    thicknessMm: 1.6,
    boardColorHex: '#B67A44',
    edgeColorHex: '#7A4B23',
    padColorHex: '#D98A4E',
    holeColorHex: '#1C1917',
    silkColorHex: '#3B2313',
  };
}

export const DEFAULT_PERFBOARD_ID = 'fr4-50x70';

export const PERFBOARD_CATALOG: readonly PerfboardBoardSpec[] = [
  // FR-4 Verde (doble cara, agujeros metalizados, serigrafía A-Z / 1-N en bordes)
  makeFr4Spec({
    id: 'fr4-20x80',
    name: 'FR-4 Verde 20×80 mm (6×28)',
    widthMm: 20,
    heightMm: 80,
    cols: 6,
    rows: 28,
  }),
  makeFr4Spec({
    id: 'fr4-30x70',
    name: 'FR-4 Verde 30×70 mm (10×24)',
    widthMm: 30,
    heightMm: 70,
    cols: 10,
    rows: 24,
  }),
  makeFr4Spec({
    id: 'fr4-40x60',
    name: 'FR-4 Verde 40×60 mm (14×20)',
    widthMm: 40,
    heightMm: 60,
    cols: 14,
    rows: 20,
  }),
  makeFr4Spec({
    id: 'fr4-50x70',
    name: 'FR-4 Verde 50×70 mm (18×24)',
    widthMm: 50,
    heightMm: 70,
    cols: 18,
    rows: 24,
  }),

  // Baquelita / Fenólica (marrón/crema, una cara, lado superior liso e islas de cobre en lado inferior)
  makeBakeliteSpec({
    id: 'bak-50x70',
    name: 'Baquelita 50×70 mm (18×24)',
    widthMm: 50,
    heightMm: 70,
    cols: 18,
    rows: 24,
  }),
  makeBakeliteSpec({
    id: 'bak-70x90',
    name: 'Baquelita 70×90 mm (24×32)',
    widthMm: 70,
    heightMm: 90,
    cols: 24,
    rows: 32,
  }),
  makeBakeliteSpec({
    id: 'bak-90x150',
    name: 'Baquelita 90×150 mm (32×54)',
    widthMm: 90,
    heightMm: 150,
    cols: 32,
    rows: 54,
  }),
];

/**
 * Busca una especificación de placa perforada por su ID.
 * Si no existe, devuelve la placa por defecto (`fr4-50x70`).
 */
export function getPerfboardSpecById(id?: string): PerfboardBoardSpec {
  if (id) {
    const found = PERFBOARD_CATALOG.find((b) => b.id === id);
    if (found) return found;
  }
  return PERFBOARD_CATALOG.find((b) => b.id === DEFAULT_PERFBOARD_ID) ?? PERFBOARD_CATALOG[0];
}

/**
 * Convierte un índice 0-based en etiqueta alfabética tipo hoja de cálculo:
 * 0 -> 'A', 25 -> 'Z', 26 -> 'AA', 27 -> 'AB', etc.
 */
export function indexToAlphaLabel(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let result = '';
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

/**
 * Etiqueta alfabética de fila (0-based -> 'A'..'Z', 'AA'..).
 */
export function getRowLabel(row: number): string {
  return indexToAlphaLabel(row);
}

/**
 * Etiqueta numérica 1-based de columna (0-based -> '1'..'N').
 */
export function getColNumberLabel(col: number): string {
  return String(Math.max(0, Math.floor(col)) + 1);
}

/**
 * Etiqueta de columna (1-based: '1'..'N').
 */
export function getColumnLabel(col: number): string {
  return getColNumberLabel(col);
}

/**
 * Convierte coordenadas de rejilla entera (col, row) a milímetros absolutos
 * respecto al origen superior izquierdo (0, 0) de la placa perforada.
 */
export function gridToMm(
  col: number,
  row: number,
  spec: PerfboardBoardSpec,
): { xMm: number; yMm: number } {
  return {
    xMm: round3(spec.marginXMm + col * PERFBOARD_PITCH_MM),
    yMm: round3(spec.marginYMm + row * PERFBOARD_PITCH_MM),
  };
}

/**
 * Convierte coordenadas en milímetros a índices enteros de rejilla clamped a la placa.
 */
export function mmToGrid(
  xMm: number,
  yMm: number,
  spec: PerfboardBoardSpec,
): { col: number; row: number } {
  const rawCol = Math.round((xMm - spec.marginXMm) / PERFBOARD_PITCH_MM);
  const rawRow = Math.round((yMm - spec.marginYMm) / PERFBOARD_PITCH_MM);
  return {
    col: Math.max(0, Math.min(spec.cols - 1, rawCol)),
    row: Math.max(0, Math.min(spec.rows - 1, rawRow)),
  };
}
