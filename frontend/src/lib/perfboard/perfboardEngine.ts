// =============================================================================
// MOTOR LÓGICO PURO DE PLACAS PERFORADAS COMERCIALES (PERFBOARD 2.54 mm)
// Rejilla 2.54 mm, espejo horizontal Top <-> Bottom, detección de cortos
// (enamel_wire vs solder_bridge), Ratsnest con Union-Find y puente a Vista 3D.
// =============================================================================

import type {
  CircuitWire,
  ElectronicComponentDef,
  PlacedComponent,
} from '../electronicComponentsCatalog';
import {
  buildPadNetLookup,
  extractPcbNetsFromSchematic,
  syncSchematicToPcbState,
} from '../pcb/pcbEngine';
import { resolveFootprintForDef } from '../pcb/pcbFootprints';
import {
  createDefaultPcbDocumentState,
  type PcbDocumentState,
  type PcbFootprintDef,
  type PcbPlacedFootprint,
  type PcbTrackSegment,
} from '../pcb/pcbTypes';
import {
  DEFAULT_PERFBOARD_ID,
  PERFBOARD_PITCH_MM,
  getPerfboardSpecById,
  gridToMm,
  type PerfboardBoardSpec,
} from './perfboardCatalog';

export type WireConnection = CircuitWire;

export type PerfboardViewSide = 'top' | 'bottom';
export type PerfboardWireType = 'enamel_wire' | 'solder_bridge';

export interface PerfboardPinOffset {
  pinNumber: number;
  pinId: string;
  pinLabel: string;
  dCol: number;
  dRow: number;
  netName?: string;
}

export interface PerfboardComponent {
  instanceId: string;
  defId: string;
  reference: string;
  label: string;
  value?: string;
  col: number;
  row: number;
  rotation: 0 | 90 | 180 | 270;
  spanCols: number;
  spanRows: number;
  pins: PerfboardPinOffset[];
}

export interface PerfboardPinWorld {
  componentId: string;
  reference: string;
  pinNumber: number;
  pinId: string;
  pinLabel: string;
  netName?: string;
  topCol: number;
  topRow: number;
  viewCol: number;
  viewRow: number;
  xMm: number;
  yMm: number;
}

export interface PerfboardWire {
  id: string;
  type: PerfboardWireType;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  netName?: string;
  color?: string;
}

export interface PerfboardShortAlert {
  id: string;
  message: string;
  wireIds: string[];
  col: number;
  row: number;
  nets: [string, string];
}

export interface PerfboardRatsnestEdge {
  id: string;
  netName: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  fromLabel: string;
  toLabel: string;
}

export interface PerfboardDocumentState {
  boardId: string;
  components: PerfboardComponent[];
  wires: PerfboardWire[];
}

const coordKey = (col: number, row: number): string => `${col},${row}`;
const cleanZero = (n: number): number => (Object.is(n, -0) ? 0 : n);
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

// =============================================================================
// 1. ESTADO POR DEFECTO, SNAP, ROTACIÓN Y ESPEJO HORIZONTAL
// =============================================================================

export function createDefaultPerfboardState(
  boardId: string = DEFAULT_PERFBOARD_ID,
): PerfboardDocumentState {
  const spec = getPerfboardSpecById(boardId);
  return {
    boardId: spec.id,
    components: [],
    wires: [],
  };
}

export function snapToPerfboardGrid(
  col: number,
  row: number,
  spec: PerfboardBoardSpec,
): { col: number; row: number } {
  const c = Math.max(0, Math.min(spec.cols - 1, Math.round(col)));
  const r = Math.max(0, Math.min(spec.rows - 1, Math.round(row)));
  return { col: cleanZero(c), row: cleanZero(r) };
}

export function rotatePinOffset(
  dCol: number,
  dRow: number,
  rotation: 0 | 90 | 180 | 270,
): { dCol: number; dRow: number } {
  switch (rotation) {
    case 90:
      return { dCol: cleanZero(-dRow), dRow: cleanZero(dCol) };
    case 180:
      return { dCol: cleanZero(-dCol), dRow: cleanZero(-dRow) };
    case 270:
      return { dCol: cleanZero(dRow), dRow: cleanZero(-dCol) };
    case 0:
    default:
      return { dCol: cleanZero(dCol), dRow: cleanZero(dRow) };
  }
}

export function mirrorColForView(
  topCol: number,
  viewSide: PerfboardViewSide,
  boardCols: number,
): number {
  return viewSide === 'bottom' ? boardCols - 1 - topCol : topCol;
}

export function getPinCoordinates(
  component: PerfboardComponent,
  viewSide: PerfboardViewSide,
  boardCols: number,
  spec?: PerfboardBoardSpec,
): PerfboardPinWorld[] {
  return component.pins.map((pin) => {
    const rot = rotatePinOffset(pin.dCol, pin.dRow, component.rotation);
    const topCol = component.col + rot.dCol;
    const topRow = component.row + rot.dRow;
    const viewCol = mirrorColForView(topCol, viewSide, boardCols);
    const viewRow = topRow;
    const posMm = spec
      ? gridToMm(viewCol, viewRow, spec)
      : {
          xMm: round3(viewCol * PERFBOARD_PITCH_MM),
          yMm: round3(viewRow * PERFBOARD_PITCH_MM),
        };

    return {
      componentId: component.instanceId,
      reference: component.reference,
      pinNumber: pin.pinNumber,
      pinId: pin.pinId,
      pinLabel: pin.pinLabel,
      netName: pin.netName,
      topCol,
      topRow,
      viewCol,
      viewRow,
      xMm: posMm.xMm,
      yMm: posMm.yMm,
    };
  });
}

// =============================================================================
// 2. CONVERSIÓN DE HUELLAS PCB (mm) A OFFSETS ENTEROS 2.54 mm SIN COLISIÓN
// =============================================================================

function findNearestFreeOffset(
  targetCol: number,
  targetRow: number,
  occupied: Set<string>,
): { dCol: number; dRow: number } {
  if (!occupied.has(coordKey(targetCol, targetRow))) {
    return { dCol: targetCol, dRow: targetRow };
  }
  for (let radius = 1; radius <= 16; radius += 1) {
    // Priorizar expansión ortogonal primero
    const candidates: Array<[number, number]> = [
      [targetCol + radius, targetRow],
      [targetCol - radius, targetRow],
      [targetCol, targetRow + radius],
      [targetCol, targetRow - radius],
    ];
    for (let dc = -radius; dc <= radius; dc += 1) {
      for (let dr = -radius; dr <= radius; dr += 1) {
        if (Math.abs(dc) === radius || Math.abs(dr) === radius) {
          candidates.push([targetCol + dc, targetRow + dr]);
        }
      }
    }
    for (const [c, r] of candidates) {
      if (!occupied.has(coordKey(c, r))) {
        return { dCol: c, dRow: r };
      }
    }
  }
  return { dCol: targetCol, dRow: targetRow };
}

export function getPerfboardPinOffsetsFromDef(
  def: ElectronicComponentDef | undefined,
  footprint: PcbFootprintDef,
): PerfboardPinOffset[] {
  const defPinMap = new Map<string, { label: string }>();
  if (def) {
    for (const p of def.pins) {
      defPinMap.set(p.id, { label: p.label });
    }
  }

  const pads = footprint.pads;
  if (!pads || pads.length === 0) {
    if (!def || def.pins.length === 0) return [];
    const mid = Math.floor((def.pins.length - 1) / 2);
    return def.pins.map((p, idx) => ({
      pinNumber: idx + 1,
      pinId: p.id,
      pinLabel: p.label || p.id,
      dCol: 0,
      dRow: cleanZero(idx - mid),
    }));
  }

  // Detectar componentes inline con paso < 2.0 mm (p. ej. transistores TO-92 de 1.27 mm)
  // que en placa perforada real abren sus patas a paso entero de 2.54 mm.
  const xs = pads.map((p) => p.relXMm);
  const ys = pads.map((p) => p.relYMm);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);

  let rawCoords: Array<{ dCol: number; dRow: number }> | null = null;

  if (pads.length >= 2 && spanY < 0.5) {
    const sortedIndices = pads
      .map((p, i) => ({ x: p.relXMm, i }))
      .sort((a, b) => a.x - b.x);
    let minStep = Infinity;
    for (let k = 1; k < sortedIndices.length; k += 1) {
      const diff = Math.abs(sortedIndices[k].x - sortedIndices[k - 1].x);
      if (diff > 0.01 && diff < minStep) minStep = diff;
    }
    if (minStep < 2.0) {
      rawCoords = new Array<{ dCol: number; dRow: number }>(pads.length);
      sortedIndices.forEach((entry, orderIdx) => {
        rawCoords![entry.i] = { dCol: orderIdx, dRow: 0 };
      });
    }
  } else if (pads.length >= 2 && spanX < 0.5) {
    const sortedIndices = pads
      .map((p, i) => ({ y: p.relYMm, i }))
      .sort((a, b) => a.y - b.y);
    let minStep = Infinity;
    for (let k = 1; k < sortedIndices.length; k += 1) {
      const diff = Math.abs(sortedIndices[k].y - sortedIndices[k - 1].y);
      if (diff > 0.01 && diff < minStep) minStep = diff;
    }
    if (minStep < 2.0) {
      rawCoords = new Array<{ dCol: number; dRow: number }>(pads.length);
      sortedIndices.forEach((entry, orderIdx) => {
        rawCoords![entry.i] = { dCol: 0, dRow: orderIdx };
      });
    }
  }

  // Cuantización general a rejilla 2.54 mm con resolución de colisiones
  const occupied = new Set<string>();
  const resolved: Array<{
    pinNumber: number;
    pinId: string;
    pinLabel: string;
    dCol: number;
    dRow: number;
  }> = [];

  pads.forEach((pad, idx) => {
    const targetCol = rawCoords
      ? rawCoords[idx].dCol
      : Math.round(pad.relXMm / PERFBOARD_PITCH_MM);
    const targetRow = rawCoords
      ? rawCoords[idx].dRow
      : Math.round(pad.relYMm / PERFBOARD_PITCH_MM);

    const free = findNearestFreeOffset(targetCol, targetRow, occupied);
    occupied.add(coordKey(free.dCol, free.dRow));

    const parsedNum = Number.parseInt(pad.padNumber, 10);
    const pinNumber = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : idx + 1;
    const pinLabel = defPinMap.get(pad.pinId)?.label ?? pad.pinId;

    resolved.push({
      pinNumber,
      pinId: pad.pinId,
      pinLabel,
      dCol: free.dCol,
      dRow: free.dRow,
    });
  });

  // Recentrando los offsets enteros alrededor de (0, 0)
  const minC = Math.min(...resolved.map((p) => p.dCol));
  const maxC = Math.max(...resolved.map((p) => p.dCol));
  const minR = Math.min(...resolved.map((p) => p.dRow));
  const maxR = Math.max(...resolved.map((p) => p.dRow));
  const centerC = Math.floor((minC + maxC) / 2);
  const centerR = Math.floor((minR + maxR) / 2);

  return resolved.map((p) => ({
    ...p,
    dCol: cleanZero(p.dCol - centerC),
    dRow: cleanZero(p.dRow - centerR),
  }));
}

function computeComponentPinBounds(
  pins: PerfboardPinOffset[],
  rotation: 0 | 90 | 180 | 270,
): { minC: number; maxC: number; minR: number; maxR: number; spanCols: number; spanRows: number } {
  if (pins.length === 0) {
    return { minC: 0, maxC: 0, minR: 0, maxR: 0, spanCols: 1, spanRows: 1 };
  }
  let minC = Infinity;
  let maxC = -Infinity;
  let minR = Infinity;
  let maxR = -Infinity;
  for (const pin of pins) {
    const r = rotatePinOffset(pin.dCol, pin.dRow, rotation);
    if (r.dCol < minC) minC = r.dCol;
    if (r.dCol > maxC) maxC = r.dCol;
    if (r.dRow < minR) minR = r.dRow;
    if (r.dRow > maxR) maxR = r.dRow;
  }
  return {
    minC,
    maxC,
    minR,
    maxR,
    spanCols: maxC - minC + 1,
    spanRows: maxR - minR + 1,
  };
}

function clampComponentOriginToBoard(
  col: number,
  row: number,
  pins: PerfboardPinOffset[],
  rotation: 0 | 90 | 180 | 270,
  spec: PerfboardBoardSpec,
): { col: number; row: number } {
  const b = computeComponentPinBounds(pins, rotation);
  const minAllowedCol = Math.max(0, -b.minC);
  const maxAllowedCol = Math.max(minAllowedCol, spec.cols - 1 - b.maxC);
  const minAllowedRow = Math.max(0, -b.minR);
  const maxAllowedRow = Math.max(minAllowedRow, spec.rows - 1 - b.maxR);

  return {
    col: cleanZero(Math.max(minAllowedCol, Math.min(maxAllowedCol, Math.round(col)))),
    row: cleanZero(Math.max(minAllowedRow, Math.min(maxAllowedRow, Math.round(row)))),
  };
}

// =============================================================================
// 3. IMPORTACIÓN DESDE ESQUEMÁTICO (AUTO-COLOCACIÓN SIN SOLAPAMIENTO EN 2.54 mm)
// =============================================================================

interface GridBox {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}

function boxesOverlap(a: GridBox, b: GridBox, padding: number): boolean {
  return !(
    a.maxCol + padding < b.minCol ||
    a.minCol > b.maxCol + padding ||
    a.maxRow + padding < b.minRow ||
    a.minRow > b.maxRow + padding
  );
}

export function importPerfboardFromSchematic(params: {
  components: PlacedComponent[];
  wires: WireConnection[];
  catalogMap: Map<string, ElectronicComponentDef>;
  boardId?: string;
  existingState?: PerfboardDocumentState;
}): PerfboardDocumentState {
  const boardId = params.boardId ?? params.existingState?.boardId ?? DEFAULT_PERFBOARD_ID;
  const spec = getPerfboardSpecById(boardId);

  // Reutilizar syncSchematicToPcbState para filtrar instrumentos virtuales y resolver footprints
  const pcbSynced = syncSchematicToPcbState(
    createDefaultPcbDocumentState(),
    params.components,
    params.wires,
    params.catalogMap,
  );
  const nets = extractPcbNetsFromSchematic(params.components, params.wires, params.catalogMap);
  const padNetLookup = buildPadNetLookup(nets);

  const existingById = new Map<string, PerfboardComponent>();
  if (params.existingState) {
    for (const c of params.existingState.components) {
      existingById.set(c.instanceId, c);
    }
  }

  const placedComponents: PerfboardComponent[] = [];
  const occupiedBoxes: GridBox[] = [];
  const newToPlace: Array<{
    placement: PcbPlacedFootprint;
    def: ElectronicComponentDef | undefined;
    pins: PerfboardPinOffset[];
    baseSpanCols: number;
    baseSpanRows: number;
  }> = [];

  for (const placement of pcbSynced.placements) {
    const def = params.catalogMap.get(placement.defId);
    const rawPins = getPerfboardPinOffsetsFromDef(def, placement.footprint);
    const pinsWithNets: PerfboardPinOffset[] = rawPins.map((p) => ({
      ...p,
      netName: padNetLookup.get(`${placement.instanceId}:${p.pinId}`),
    }));

    const baseBounds = computeComponentPinBounds(pinsWithNets, 0);
    const existing = existingById.get(placement.instanceId);

    if (existing) {
      const clamped = clampComponentOriginToBoard(
        existing.col,
        existing.row,
        pinsWithNets,
        existing.rotation,
        spec,
      );
      const rotBounds = computeComponentPinBounds(pinsWithNets, existing.rotation);
      const updated: PerfboardComponent = {
        instanceId: placement.instanceId,
        defId: placement.defId,
        reference: placement.refDes,
        label: placement.customName || placement.refDes,
        value: placement.value || undefined,
        col: clamped.col,
        row: clamped.row,
        rotation: existing.rotation,
        spanCols: baseBounds.spanCols,
        spanRows: baseBounds.spanRows,
        pins: pinsWithNets,
      };
      placedComponents.push(updated);
      occupiedBoxes.push({
        minCol: updated.col + rotBounds.minC,
        maxCol: updated.col + rotBounds.maxC,
        minRow: updated.row + rotBounds.minR,
        maxRow: updated.row + rotBounds.maxR,
      });
    } else {
      newToPlace.push({
        placement,
        def,
        pins: pinsWithNets,
        baseSpanCols: baseBounds.spanCols,
        baseSpanRows: baseBounds.spanRows,
      });
    }
  }

  // Colocar componentes más grandes / MCUs primero para maximizar aprovechamiento de rejilla
  newToPlace.sort((a, b) => {
    const areaA = a.baseSpanCols * a.baseSpanRows;
    const areaB = b.baseSpanCols * b.baseSpanRows;
    const mcuScoreA = a.def?.category === 'MCU' ? 1 : 0;
    const mcuScoreB = b.def?.category === 'MCU' ? 1 : 0;
    if (mcuScoreA !== mcuScoreB) return mcuScoreB - mcuScoreA;
    return areaB - areaA;
  });

  for (const item of newToPlace) {
    const rotation = item.placement.rotation;
    const rotBounds = computeComponentPinBounds(item.pins, rotation);
    const minCol = Math.max(0, -rotBounds.minC);
    const maxCol = Math.max(minCol, spec.cols - 1 - rotBounds.maxC);
    const minRow = Math.max(0, -rotBounds.minR);
    const maxRow = Math.max(minRow, spec.rows - 1 - rotBounds.maxR);

    let chosenCol = minCol;
    let chosenRow = minRow;
    let placedOk = false;

    // Primer intento: 1 agujero de margen libre alrededor; segundo intento: 0 margen (pegado sin solapar)
    for (const padding of [1, 0]) {
      for (let r = minRow; r <= maxRow && !placedOk; r += 1) {
        for (let c = minCol; c <= maxCol; c += 1) {
          const candidateBox: GridBox = {
            minCol: c + rotBounds.minC,
            maxCol: c + rotBounds.maxC,
            minRow: r + rotBounds.minR,
            maxRow: r + rotBounds.maxR,
          };
          const collides = occupiedBoxes.some((box) => boxesOverlap(candidateBox, box, padding));
          if (!collides) {
            chosenCol = c;
            chosenRow = r;
            occupiedBoxes.push(candidateBox);
            placedOk = true;
            break;
          }
        }
      }
      if (placedOk) break;
    }

    if (!placedOk) {
      occupiedBoxes.push({
        minCol: chosenCol + rotBounds.minC,
        maxCol: chosenCol + rotBounds.maxC,
        minRow: chosenRow + rotBounds.minR,
        maxRow: chosenRow + rotBounds.maxR,
      });
    }

    placedComponents.push({
      instanceId: item.placement.instanceId,
      defId: item.placement.defId,
      reference: item.placement.refDes,
      label: item.placement.customName || item.placement.refDes,
      value: item.placement.value || undefined,
      col: chosenCol,
      row: chosenRow,
      rotation,
      spanCols: item.baseSpanCols,
      spanRows: item.baseSpanRows,
      pins: item.pins,
    });
  }

  // Preservar cables existentes que permanezcan dentro de los límites de la placa
  const preservedWires: PerfboardWire[] = params.existingState
    ? params.existingState.wires.filter(
        (w) =>
          w.fromCol >= 0 &&
          w.fromCol < spec.cols &&
          w.fromRow >= 0 &&
          w.fromRow < spec.rows &&
          w.toCol >= 0 &&
          w.toCol < spec.cols &&
          w.toRow >= 0 &&
          w.toRow < spec.rows,
      )
    : [];

  return {
    boardId: spec.id,
    components: placedComponents,
    wires: preservedWires,
  };
}

// =============================================================================
// 4. GEOMETRÍA DE SEGMENTOS Y DETECCIÓN DE CORTOCIRCUITOS
// =============================================================================

interface Point2D {
  x: number;
  y: number;
}

function cross2D(o: Point2D, a: Point2D, b: Point2D): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function pointDistanceToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function pointOnSegmentStrict(p: Point2D, a: Point2D, b: Point2D): boolean {
  const eps = 1e-6;
  return (
    Math.abs(cross2D(a, b, p)) <= eps &&
    p.x >= Math.min(a.x, b.x) - eps &&
    p.x <= Math.max(a.x, b.x) + eps &&
    p.y >= Math.min(a.y, b.y) - eps &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

/**
 * Calcula si dos segmentos 2D se intersecan o tocan (cruce propio, unión en T o solape colineal)
 * y devuelve el punto aproximado de intersección.
 */
function segmentsIntersectPoint(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
): Point2D | null {
  const eps = 1e-6;
  const o1 = cross2D(a1, a2, b1);
  const o2 = cross2D(a1, a2, b2);
  const o3 = cross2D(b1, b2, a1);
  const o4 = cross2D(b1, b2, a2);

  // Cruce propio estricto
  if (((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
      ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))) {
    const denom = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
    if (Math.abs(denom) > 1e-9) {
      const t = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / denom;
      return {
        x: a1.x + t * (a2.x - a1.x),
        y: a1.y + t * (a2.y - a1.y),
      };
    }
  }

  // Casos colineales o extremos tocándose
  if (Math.abs(o1) <= eps && pointOnSegmentStrict(b1, a1, a2)) return b1;
  if (Math.abs(o2) <= eps && pointOnSegmentStrict(b2, a1, a2)) return b2;
  if (Math.abs(o3) <= eps && pointOnSegmentStrict(a1, b1, b2)) return a1;
  if (Math.abs(o4) <= eps && pointOnSegmentStrict(a2, b1, b2)) return a2;

  return null;
}

function getAllWorldPinsTop(state: PerfboardDocumentState): PerfboardPinWorld[] {
  const spec = getPerfboardSpecById(state.boardId);
  const all: PerfboardPinWorld[] = [];
  for (const comp of state.components) {
    all.push(...getPinCoordinates(comp, 'top', spec.cols, spec));
  }
  return all;
}

function getIntegerPointsOnSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  maxDist = 0.35,
): Array<{ col: number; row: number }> {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const a: Point2D = { x: x1, y: y1 };
  const b: Point2D = { x: x2, y: y2 };
  const pts: Array<{ col: number; row: number }> = [];

  for (let c = minX; c <= maxX; c += 1) {
    for (let r = minY; r <= maxY; r += 1) {
      if (pointDistanceToSegment({ x: c, y: r }, a, b) <= maxDist) {
        pts.push({ col: c, row: r });
      }
    }
  }
  return pts;
}

/**
 * Detecta cortocircuitos en la placa perforada:
 * - `enamel_wire` (alambre esmaltado): permite cruces geométricos con otros cables y pasar
 *   por encima de pads intermedios SIN corto; solo reporta corto si conecta explícitamente
 *   dos redes distintas en sus extremos (o comparte agujero extremo con otra red distinta).
 * - `solder_bridge` (puente de estaño): reporta corto si conecta dos redes distintas, si
 *   toca un pad intermedio de otra red en su trazo, o si cruza/toca otro `solder_bridge`
 *   de una red distinta.
 */
export function detectPerfboardShorts(
  state: PerfboardDocumentState,
): PerfboardShortAlert[] {
  const allPins = getAllWorldPinsTop(state);
  const padNetByCoord = new Map<string, { netName: string; label: string }>();

  for (const pin of allPins) {
    if (pin.netName) {
      padNetByCoord.set(coordKey(pin.topCol, pin.topRow), {
        netName: pin.netName,
        label: `${pin.reference}.${pin.pinLabel}`,
      });
    }
  }

  const alerts: PerfboardShortAlert[] = [];
  const seenKeys = new Set<string>();

  const pushAlert = (params: {
    wireIds: string[];
    col: number;
    row: number;
    netA: string;
    netB: string;
    message: string;
  }) => {
    const sortedNets: [string, string] =
      params.netA < params.netB ? [params.netA, params.netB] : [params.netB, params.netA];
    const sortedWires = [...params.wireIds].sort();
    const dedupeKey = `${sortedWires.join('|')}@${params.col},${params.row}:${sortedNets[0]}<>` + sortedNets[1];
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    alerts.push({
      id: `short-${alerts.length + 1}`,
      message: params.message,
      wireIds: sortedWires,
      col: params.col,
      row: params.row,
      nets: sortedNets,
    });
  };

  // Paso 1: Determinar la red efectiva de cada cable a partir de sus extremos/pads y propagar
  // a lo largo de cadenas conectadas en agujeros compartidos (sin fusionar redes conflictivas).
  const wireNet = new Map<string, string>();

  for (const w of state.wires) {
    const fromPad = padNetByCoord.get(coordKey(w.fromCol, w.fromRow));
    const toPad = padNetByCoord.get(coordKey(w.toCol, w.toRow));

    if (fromPad && toPad && fromPad.netName !== toPad.netName) {
      pushAlert({
        wireIds: [w.id],
        col: w.toCol,
        row: w.toRow,
        netA: fromPad.netName,
        netB: toPad.netName,
        message:
          w.type === 'enamel_wire'
            ? `Corto en alambre esmaltado: conecta ${fromPad.label} (${fromPad.netName}) con ${toPad.label} (${toPad.netName}).`
            : `Corto en puente de estaño: conecta ${fromPad.label} (${fromPad.netName}) con ${toPad.label} (${toPad.netName}).`,
      });
      wireNet.set(w.id, fromPad.netName);
    } else if (fromPad) {
      wireNet.set(w.id, fromPad.netName);
    } else if (toPad) {
      wireNet.set(w.id, toPad.netName);
    } else if (w.netName) {
      wireNet.set(w.id, w.netName);
    }
  }

  // Propagar redes a cables que empiezan/terminan en agujeros intermedios sin pad
  const endpointToWires = new Map<string, PerfboardWire[]>();
  const registerEndpoint = (k: string, w: PerfboardWire) => {
    const list = endpointToWires.get(k);
    if (list) list.push(w);
    else endpointToWires.set(k, [w]);
  };
  for (const w of state.wires) {
    registerEndpoint(coordKey(w.fromCol, w.fromRow), w);
    registerEndpoint(coordKey(w.toCol, w.toRow), w);
  }

  let changed = true;
  let guard = 0;
  while (changed && guard < state.wires.length + 2) {
    changed = false;
    guard += 1;
    for (const w of state.wires) {
      if (wireNet.has(w.id)) continue;
      const neighborNets = new Set<string>();
      for (const k of [coordKey(w.fromCol, w.fromRow), coordKey(w.toCol, w.toRow)]) {
        const list = endpointToWires.get(k) ?? [];
        for (const other of list) {
          if (other.id === w.id) continue;
          const n = wireNet.get(other.id);
          if (n) neighborNets.add(n);
        }
      }
      if (neighborNets.size >= 1) {
        const firstNet = neighborNets.values().next().value as string;
        wireNet.set(w.id, firstNet);
        changed = true;
      }
    }
  }

  // Paso 2: Verificar extremos compartidos en el mismo agujero con redes distintas
  // (tanto para enamel_wire como solder_bridge, porque ambos extremos están soldados al mismo pad).
  for (const [k, wiresAtHole] of endpointToWires.entries()) {
    if (wiresAtHole.length < 2) continue;
    const [colStr, rowStr] = k.split(',');
    const col = Number(colStr);
    const row = Number(rowStr);
    for (let i = 0; i < wiresAtHole.length; i += 1) {
      const wA = wiresAtHole[i];
      const netA = wireNet.get(wA.id);
      if (!netA) continue;
      for (let j = i + 1; j < wiresAtHole.length; j += 1) {
        const wB = wiresAtHole[j];
        const netB = wireNet.get(wB.id);
        if (!netB || netA === netB) continue;
        pushAlert({
          wireIds: [wA.id, wB.id],
          col,
          row,
          netA,
          netB,
          message: `Cortocircuito en agujero (${col + 1}, ${row + 1}): unión entre redes ${netA} y ${netB}.`,
        });
      }
    }
  }

  // Paso 3: Reglas exclusivas de `solder_bridge` (puente de estaño)
  const solderBridges = state.wires.filter((w) => w.type === 'solder_bridge');

  // 3a) Pads intermedios tocados por un `solder_bridge`
  for (const bridge of solderBridges) {
    const pts = getIntegerPointsOnSegment(
      bridge.fromCol,
      bridge.fromRow,
      bridge.toCol,
      bridge.toRow,
      0.35,
    );
    let bridgeNet = wireNet.get(bridge.id);

    for (const pt of pts) {
      const padInfo = padNetByCoord.get(coordKey(pt.col, pt.row));
      if (!padInfo) continue;

      if (!bridgeNet) {
        bridgeNet = padInfo.netName;
        wireNet.set(bridge.id, bridgeNet);
      } else if (bridgeNet !== padInfo.netName) {
        pushAlert({
          wireIds: [bridge.id],
          col: pt.col,
          row: pt.row,
          netA: bridgeNet,
          netB: padInfo.netName,
          message: `Corto en puente de estaño (${bridgeNet}): toca el pad ${padInfo.label} de la red ${padInfo.netName}.`,
        });
      }
    }
  }

  // 3b) Cruces o contactos geométricos entre dos `solder_bridge` de redes distintas
  for (let i = 0; i < solderBridges.length; i += 1) {
    const w1 = solderBridges[i];
    const net1 = wireNet.get(w1.id);
    if (!net1) continue;

    const a1: Point2D = { x: w1.fromCol, y: w1.fromRow };
    const a2: Point2D = { x: w1.toCol, y: w1.toRow };

    for (let j = i + 1; j < solderBridges.length; j += 1) {
      const w2 = solderBridges[j];
      const net2 = wireNet.get(w2.id);
      if (!net2 || net1 === net2) continue;

      const b1: Point2D = { x: w2.fromCol, y: w2.fromRow };
      const b2: Point2D = { x: w2.toCol, y: w2.toRow };
      const hit = segmentsIntersectPoint(a1, a2, b1, b2);
      if (hit) {
        const hitCol = Math.round(hit.x);
        const hitRow = Math.round(hit.y);
        pushAlert({
          wireIds: [w1.id, w2.id],
          col: hitCol,
          row: hitRow,
          netA: net1,
          netB: net2,
          message: `Cruce en cortocircuito entre puentes de estaño de las redes ${net1} y ${net2}.`,
        });
      }
    }
  }

  return alerts;
}

// =============================================================================
// 5. RATSNEST CON UNION-FIND + MST (DESAPARECE AL COMPLETAR CONEXIONES)
// =============================================================================

export function computePerfboardRatsnest(
  state: PerfboardDocumentState,
): PerfboardRatsnestEdge[] {
  const allPins = getAllWorldPinsTop(state);
  const pinsByNet = new Map<string, PerfboardPinWorld[]>();

  for (const pin of allPins) {
    if (!pin.netName) continue;
    const list = pinsByNet.get(pin.netName);
    if (list) list.push(pin);
    else pinsByNet.set(pin.netName, [pin]);
  }

  // Union-Find sobre coordenadas de rejilla entera `"col,row"`
  const parent = new Map<string, string>();
  const ensure = (k: string) => {
    if (!parent.has(k)) parent.set(k, k);
  };
  const find = (k: string): string => {
    ensure(k);
    let cur = k;
    while (parent.get(cur) !== cur) {
      cur = parent.get(cur)!;
    }
    let walk = k;
    while (walk !== cur) {
      const nxt = parent.get(walk)!;
      parent.set(walk, cur);
      walk = nxt;
    }
    return cur;
  };
  const unite = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (const pin of allPins) {
    ensure(coordKey(pin.topCol, pin.topRow));
  }

  // Unir conectividad física de todos los cables (`enamel_wire` y `solder_bridge`)
  for (const w of state.wires) {
    const fromK = coordKey(w.fromCol, w.fromRow);
    const toK = coordKey(w.toCol, w.toRow);
    unite(fromK, toK);

    // Un puente de estaño también conecta eléctricamente los pads sobre los que pasa directamente
    if (w.type === 'solder_bridge') {
      const pts = getIntegerPointsOnSegment(w.fromCol, w.fromRow, w.toCol, w.toRow, 0.15);
      for (const pt of pts) {
        unite(fromK, coordKey(pt.col, pt.row));
      }
    }
  }

  const edges: PerfboardRatsnestEdge[] = [];

  for (const [netName, netPins] of pinsByNet.entries()) {
    if (netPins.length < 2) continue;

    // Agrupar los pines de esta red por componente conexa actual
    const clusterMap = new Map<string, PerfboardPinWorld[]>();
    for (const pin of netPins) {
      const root = find(coordKey(pin.topCol, pin.topRow));
      const grp = clusterMap.get(root);
      if (grp) grp.push(pin);
      else clusterMap.set(root, [pin]);
    }

    const clusters = Array.from(clusterMap.values());
    if (clusters.length <= 1) continue;

    // Algoritmo de Prim sobre clusters para generar el MST mínimo de conexiones pendientes
    const inTree = new Set<number>([0]);
    while (inTree.size < clusters.length) {
      let bestDistSq = Infinity;
      let bestTargetCluster = -1;
      let bestFromPin: PerfboardPinWorld | null = null;
      let bestToPin: PerfboardPinWorld | null = null;

      for (const srcIdx of inTree) {
        const srcPins = clusters[srcIdx];
        for (let dstIdx = 0; dstIdx < clusters.length; dstIdx += 1) {
          if (inTree.has(dstIdx)) continue;
          const dstPins = clusters[dstIdx];

          for (const pA of srcPins) {
            for (const pB of dstPins) {
              const dc = pA.topCol - pB.topCol;
              const dr = pA.topRow - pB.topRow;
              const d2 = dc * dc + dr * dr;
              if (d2 < bestDistSq) {
                bestDistSq = d2;
                bestTargetCluster = dstIdx;
                bestFromPin = pA;
                bestToPin = pB;
              }
            }
          }
        }
      }

      if (bestTargetCluster === -1 || !bestFromPin || !bestToPin) break;
      inTree.add(bestTargetCluster);

      edges.push({
        id: `rats-${netName}-${edges.length + 1}`,
        netName,
        fromCol: bestFromPin.topCol,
        fromRow: bestFromPin.topRow,
        toCol: bestToPin.topCol,
        toRow: bestToPin.topRow,
        fromLabel: `${bestFromPin.reference}.${bestFromPin.pinLabel}`,
        toLabel: `${bestToPin.reference}.${bestToPin.pinLabel}`,
      });
    }
  }

  return edges;
}

// =============================================================================
// 6. CONVERSIÓN A PcbDocumentState PARA REUTILIZAR EL VISOR 3D (Pcb3DViewerModal)
// =============================================================================

function buildFallbackFootprint(comp: PerfboardComponent): PcbFootprintDef {
  const wMm = Math.max(2.54, comp.spanCols * PERFBOARD_PITCH_MM);
  const hMm = Math.max(2.54, comp.spanRows * PERFBOARD_PITCH_MM);
  return {
    footprintId: `Perfboard:Generic_${comp.defId}`,
    packageName: `Perfboard_${comp.spanCols}x${comp.spanRows}`,
    description: comp.label,
    pads: comp.pins.map((p) => ({
      pinId: p.pinId,
      padNumber: String(p.pinNumber),
      relXMm: round3(p.dCol * PERFBOARD_PITCH_MM),
      relYMm: round3(p.dRow * PERFBOARD_PITCH_MM),
      drillMm: 1.0,
      padWidthMm: 1.8,
      padHeightMm: 1.8,
      shape: p.pinNumber === 1 ? 'rect' : 'circle',
      isPin1: p.pinNumber === 1,
    })),
    bodyWidthMm: round3(wMm),
    bodyHeightMm: round3(hMm),
    bodyDepthMm: 6.0,
    modelType: 'sensor_module',
    silkscreenLinesMm: [],
    courtyardWidthMm: round3(wMm + 1.0),
    courtyardHeightMm: round3(hMm + 1.0),
  };
}

export function perfboardToPcb3DState(
  state: PerfboardDocumentState,
  catalogMap: Map<string, ElectronicComponentDef>,
): PcbDocumentState {
  const spec = getPerfboardSpecById(state.boardId);

  const placements: PcbPlacedFootprint[] = state.components.map((comp) => {
    const def = catalogMap.get(comp.defId);
    const footprint = def ? resolveFootprintForDef(def) : buildFallbackFootprint(comp);
    const posMm = gridToMm(comp.col, comp.row, spec);

    return {
      instanceId: comp.instanceId,
      defId: comp.defId,
      refDes: comp.reference,
      value: comp.value ?? '',
      customName: comp.label !== comp.reference ? comp.label : undefined,
      xMm: posMm.xMm,
      yMm: posMm.yMm,
      rotation: comp.rotation,
      layer: 'F.Cu',
      footprint,
      params: def ? { ...def.defaultParams } : {},
      accentColor: def?.accentColor,
    };
  });

  const tracks: PcbTrackSegment[] = state.wires.map((w) => {
    const p1 = gridToMm(w.fromCol, w.fromRow, spec);
    const p2 = gridToMm(w.toCol, w.toRow, spec);
    return {
      id: w.id,
      netName: w.netName ?? '',
      layer: 'B.Cu',
      x1Mm: p1.xMm,
      y1Mm: p1.yMm,
      x2Mm: p2.xMm,
      y2Mm: p2.yMm,
      widthMm: w.type === 'solder_bridge' ? 1.15 : 0.35,
    };
  });

  return {
    version: 'magia-pcb-v1',
    board: {
      widthMm: spec.widthMm,
      heightMm: spec.heightMm,
      thicknessMm: 1.6,
      gridMm: PERFBOARD_PITCH_MM,
      layerCount: spec.doubleSided ? 2 : 1,
      solderMask: spec.material === 'fr4_green' ? 'green' : 'red',
      finish: 'HASL',
      cornerRadiusMm: 1.5,
    },
    placements,
    tracks,
    vias: [],
    silkscreen: [],
    mountingHoles: [],
    gndPour: {
      enabled: false,
      layer: 'B.Cu',
      clearanceMm: 0.3,
      netName: 'GND',
    },
  };
}
