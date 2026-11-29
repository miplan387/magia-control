// =============================================================================
// MOTOR CAD PROFESIONAL PARA LIENZO DE ESQUEMÁTICOS (ESTILO KICAD / PROTEUS / WOKWI)
// Funciones puras y deterministas para transformación de coordenadas con zoom,
// snap-to-grid, arrastre grupal, selección múltiple por área (marquee),
// portapapeles con remapeo de IDs/cables, historial Undo/Redo (50 pasos),
// ruteo ortogonal Manhattan y snapping magnético de pines.
// =============================================================================

import { getPlacedPinWorldPosition } from './electronicComponentsCatalog';
import type {
  CircuitWire,
  ComponentPinSide,
  ComponentPinType,
  ElectronicComponentDef,
  PlacedComponent,
} from './electronicComponentsCatalog';

export const LOGICAL_BOARD_W = 2400;
export const LOGICAL_BOARD_H = 1600;
export const VIEW_BASE_W = 1280;
export const VIEW_BASE_H = 800;
export const DEFAULT_GRID_SIZE = 10;
export const MAX_HISTORY_STEPS = 50;

export interface Point2D {
  x: number;
  y: number;
}

export interface CanvasSnapshot {
  components: PlacedComponent[];
  wires: CircuitWire[];
}

export interface CanvasHistoryState {
  undoStack: CanvasSnapshot[];
  redoStack: CanvasSnapshot[];
}

export interface CanvasClipboardData {
  components: PlacedComponent[];
  wires: CircuitWire[];
}

export interface MarqueeRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface ClientCoordParams {
  clientX: number;
  clientY: number;
  rectLeft: number;
  rectTop: number;
  rectWidth: number;
  rectHeight: number;
  panX: number;
  panY: number;
  zoomScale: number;
  scrollLeft?: number;
  scrollTop?: number;
}

export interface NearestPinHit {
  compId: string;
  compLabel: string;
  pinId: string;
  pinLabel: string;
  pinType: ComponentPinType;
  worldPos: Point2D;
  distance: number;
}

export interface NearestWireHit {
  wire: CircuitWire;
  closestPoint: Point2D;
  distance: number;
}

/**
 * Resuelve el estado inicial del lienzo al navegar a /simulator:
 * - Si NO hay `lessonId` ni `loadPractice`: SIEMPRE arranca completamente limpio (components=[], wires=[]).
 * - Si hay `lessonId` en `mode=practice`: restaura el autoguardado si existe, o lienzo limpio si es primera vez.
 */
export function resolveInitialCanvasState(params: {
  modeParam: string | null;
  lessonIdParam: string | null;
  loadPracticeParam?: string | null;
  savedPracticeLesson?: CanvasSnapshot | null;
  savedCustomPractice?: CanvasSnapshot | null;
}): CanvasSnapshot {
  const {
    modeParam,
    lessonIdParam,
    loadPracticeParam,
    savedPracticeLesson,
    savedCustomPractice,
  } = params;

  if (modeParam === 'practice' && lessonIdParam) {
    if (savedPracticeLesson) {
      return cloneSnapshot(savedPracticeLesson);
    }
    return { components: [], wires: [] };
  }

  if (loadPracticeParam && savedCustomPractice) {
    return cloneSnapshot(savedCustomPractice);
  }

  // Por defecto al entrar a "Simulador y Esquemáticos": tablero completamente limpio
  return { components: [], wires: [] };
}

/**
 * Permite múltiples cables en el mismo pin (conexiones en paralelo, ej. Batería + Resistencia + Tester).
 * Solo bloquea auto-bucles sobre el mismo pin o cables duplicados exactamente iguales entre los mismos 2 pines.
 */
export function canConnectPins(
  from: { compId: string; pinId: string },
  to: { compId: string; pinId: string },
  existingWires: CircuitWire[],
): boolean {
  if (from.compId === to.compId && from.pinId === to.pinId) return false;
  const duplicate = existingWires.some(
    (w) =>
      (w.fromCompId === from.compId &&
        w.fromPinId === from.pinId &&
        w.toCompId === to.compId &&
        w.toPinId === to.pinId) ||
      (w.fromCompId === to.compId &&
        w.fromPinId === to.pinId &&
        w.toCompId === from.compId &&
        w.toPinId === from.pinId),
  );
  return !duplicate;
}

export function cloneSnapshot(snapshot: CanvasSnapshot): CanvasSnapshot {
  return {
    components: snapshot.components.map((c) => ({
      ...c,
      params: { ...c.params },
    })),
    wires: snapshot.wires.map((w) => ({ ...w })),
  };
}

export function snapValue(val: number, enabled: boolean, gridSize = DEFAULT_GRID_SIZE): number {
  if (!enabled || gridSize <= 1) return Math.round(val);
  return Math.round(val / gridSize) * gridSize;
}

/**
 * Convierte coordenadas de pantalla (clientX/clientY) a coordenadas lógicas del tablero
 * respetando exactamente `preserveAspectRatio="xMinYMin meet"`, zoomScale, pan y scroll.
 */
export function clientToCanvasCoords(params: ClientCoordParams): Point2D {
  const {
    clientX,
    clientY,
    rectLeft,
    rectTop,
    rectWidth,
    rectHeight,
    panX,
    panY,
    zoomScale,
    scrollLeft = 0,
    scrollTop = 0,
  } = params;

  const safeZoom = Math.max(0.4, Math.min(2.2, zoomScale || 1));
  const vbW = VIEW_BASE_W / safeZoom;
  const vbH = VIEW_BASE_H / safeZoom;
  const scale = Math.min(Math.max(1, rectWidth) / vbW, Math.max(1, rectHeight) / vbH);

  return {
    x: Math.round(panX + (clientX - rectLeft + scrollLeft) / scale),
    y: Math.round(panY + (clientY - rectTop + scrollTop) / scale),
  };
}

/**
 * Calcula el nuevo panOffset al hacer zoom focal manteniendo el punto bajo el cursor fijo.
 */
export function computeFocalZoomPan(params: {
  clientX: number;
  clientY: number;
  rectLeft: number;
  rectTop: number;
  rectWidth: number;
  rectHeight: number;
  prevPanX: number;
  prevPanY: number;
  prevZoom: number;
  nextZoom: number;
}): Point2D {
  const {
    clientX,
    clientY,
    rectLeft,
    rectTop,
    rectWidth,
    rectHeight,
    prevPanX,
    prevPanY,
    prevZoom,
    nextZoom,
  } = params;

  const prevScale = Math.min(
    Math.max(1, rectWidth) / (VIEW_BASE_W / prevZoom),
    Math.max(1, rectHeight) / (VIEW_BASE_H / prevZoom),
  );
  const nextScale = Math.min(
    Math.max(1, rectWidth) / (VIEW_BASE_W / nextZoom),
    Math.max(1, rectHeight) / (VIEW_BASE_H / nextZoom),
  );

  const localDx = clientX - rectLeft;
  const localDy = clientY - rectTop;
  const focusX = prevPanX + localDx / prevScale;
  const focusY = prevPanY + localDy / prevScale;

  return {
    x: Math.round(focusX - localDx / nextScale),
    y: Math.round(focusY - localDy / nextScale),
  };
}

/**
 * Desplaza uno o múltiples componentes seleccionados preservando sus posiciones relativas
 * y respetando los límites del tablero 2400x1600 px + Snap-to-Grid opcional.
 */
export function moveSelectedComponents(params: {
  components: PlacedComponent[];
  selectedCompIds: Set<string>;
  startPositions: Map<string, Point2D>;
  deltaX: number;
  deltaY: number;
  snapEnabled: boolean;
  gridSize?: number;
  catalogMap: Map<string, ElectronicComponentDef>;
}): PlacedComponent[] {
  const {
    components,
    selectedCompIds,
    startPositions,
    deltaX,
    deltaY,
    snapEnabled,
    gridSize = DEFAULT_GRID_SIZE,
    catalogMap,
  } = params;

  if (selectedCompIds.size === 0) return components;

  // Limitar el delta grupal para que ningún componente salga del tablero y se conserve la geometría relativa
  let minAllowedDx = -Infinity;
  let maxAllowedDx = Infinity;
  let minAllowedDy = -Infinity;
  let maxAllowedDy = Infinity;

  for (const c of components) {
    if (!selectedCompIds.has(c.instanceId)) continue;
    const orig = startPositions.get(c.instanceId) || { x: c.x, y: c.y };
    const def = catalogMap.get(c.defId);
    const w = def?.width ?? 120;
    const h = def?.height ?? 80;
    minAllowedDx = Math.max(minAllowedDx, 10 - orig.x);
    maxAllowedDx = Math.min(maxAllowedDx, LOGICAL_BOARD_W - w - 10 - orig.x);
    minAllowedDy = Math.max(minAllowedDy, 10 - orig.y);
    maxAllowedDy = Math.min(maxAllowedDy, LOGICAL_BOARD_H - h - 10 - orig.y);
  }

  const clampedMinDx = snapEnabled ? Math.ceil(minAllowedDx / gridSize) * gridSize : minAllowedDx;
  const clampedMaxDx = snapEnabled ? Math.floor(maxAllowedDx / gridSize) * gridSize : maxAllowedDx;
  const clampedMinDy = snapEnabled ? Math.ceil(minAllowedDy / gridSize) * gridSize : minAllowedDy;
  const clampedMaxDy = snapEnabled ? Math.floor(maxAllowedDy / gridSize) * gridSize : maxAllowedDy;

  const snappedDx = snapValue(deltaX, snapEnabled, gridSize);
  const snappedDy = snapValue(deltaY, snapEnabled, gridSize);
  const finalDx = Math.max(clampedMinDx, Math.min(clampedMaxDx, snappedDx));
  const finalDy = Math.max(clampedMinDy, Math.min(clampedMaxDy, snappedDy));

  return components.map((c) => {
    if (!selectedCompIds.has(c.instanceId)) return c;
    const orig = startPositions.get(c.instanceId) || { x: c.x, y: c.y };
    const nx = orig.x + finalDx;
    const ny = orig.y + finalDy;
    return { ...c, x: nx, y: ny };
  });
}

/**
 * Normaliza un rectángulo de selección (marquee) independientemente de la dirección de arrastre.
 */
export function normalizeMarqueeRect(rect: MarqueeRect): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} {
  const minX = Math.min(rect.startX, rect.endX);
  const maxX = Math.max(rect.startX, rect.endX);
  const minY = Math.min(rect.startY, rect.endY);
  const maxY = Math.max(rect.startY, rect.endY);
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/**
 * Selecciona todos los componentes y cables contenidos o intersectados por un área marquee.
 */
export function selectEntitiesInMarquee(params: {
  marquee: MarqueeRect;
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  existingCompIds?: Set<string>;
  existingWireIds?: Set<string>;
  additive?: boolean;
}): { compIds: Set<string>; wireIds: Set<string> } {
  const {
    marquee,
    components,
    wires,
    catalogMap,
    existingCompIds,
    existingWireIds,
    additive = false,
  } = params;

  const { minX, minY, maxX, maxY } = normalizeMarqueeRect(marquee);
  const compIds = new Set<string>(additive && existingCompIds ? existingCompIds : []);
  const wireIds = new Set<string>(additive && existingWireIds ? existingWireIds : []);

  const compMap = new Map<string, PlacedComponent>();
  for (const c of components) {
    compMap.set(c.instanceId, c);
    const def = catalogMap.get(c.defId);
    const w = def?.width ?? 120;
    const h = def?.height ?? 80;
    const intersects = c.x <= maxX && c.x + w >= minX && c.y <= maxY && c.y + h >= minY;
    if (intersects) {
      compIds.add(c.instanceId);
    }
  }

  const pointInside = (p: Point2D) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;

  for (const w of wires) {
    if (compIds.has(w.fromCompId) && compIds.has(w.toCompId)) {
      wireIds.add(w.id);
      continue;
    }
    const c1 = compMap.get(w.fromCompId);
    const c2 = compMap.get(w.toCompId);
    const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
    const d2 = c2 ? catalogMap.get(c2.defId) : undefined;
    if (!c1 || !c2 || !d1 || !d2) continue;
    const p1 = getPlacedPinWorldPosition(c1, d1, w.fromPinId);
    const p2 = getPlacedPinWorldPosition(c2, d2, w.toPinId);
    const mid: Point2D = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    if (pointInside(p1) || pointInside(p2) || pointInside(mid)) {
      wireIds.add(w.id);
    }
  }

  return { compIds, wireIds };
}

/**
 * Incrementa inteligentemente una referencia electrónica (ej. R1 -> R2, U1 -> U2, LED1 -> LED2)
 * evitando colisiones con las etiquetas ya presentes en el circuito.
 */
export function nextUniqueComponentLabel(baseLabel: string, usedLabels: Set<string>): string {
  const match = baseLabel.trim().match(/^([A-Za-z_]+)(\d+)$/);
  const prefix = match ? match[1] : (baseLabel.trim() || 'COMP');
  let num = match ? Number(match[2]) + 1 : 2;
  let candidate = `${prefix}${num}`;
  while (usedLabels.has(candidate)) {
    num += 1;
    candidate = `${prefix}${num}`;
  }
  usedLabels.add(candidate);
  return candidate;
}

/**
 * Copia todos los componentes seleccionados junto con los cables internos que los conectan entre sí.
 */
export function copySelectionToClipboard(
  components: PlacedComponent[],
  wires: CircuitWire[],
  selectedCompIds: Set<string>,
): CanvasClipboardData | null {
  if (selectedCompIds.size === 0) return null;
  const copiedComps = components
    .filter((c) => selectedCompIds.has(c.instanceId))
    .map((c) => ({ ...c, params: { ...c.params } }));
  if (copiedComps.length === 0) return null;

  const copiedWires = wires
    .filter((w) => selectedCompIds.has(w.fromCompId) && selectedCompIds.has(w.toCompId))
    .map((w) => ({ ...w }));

  return { components: copiedComps, wires: copiedWires };
}

let pasteCounter = 0;

/**
 * Pega el portapapeles generando nuevos IDs únicos, incrementando referencias (R1->R2)
 * y reconstruyendo exactamente los cables internos desplazados (+offsetX, +offsetY).
 */
export function pasteClipboard(params: {
  clipboard: CanvasClipboardData;
  existingComponents: PlacedComponent[];
  existingWires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  offsetX?: number;
  offsetY?: number;
  snapEnabled?: boolean;
}): {
  components: PlacedComponent[];
  wires: CircuitWire[];
  pastedCompIds: Set<string>;
  pastedWireIds: Set<string>;
} {
  const {
    clipboard,
    existingComponents,
    existingWires,
    catalogMap,
    offsetX = 20,
    offsetY = 20,
    snapEnabled = true,
  } = params;

  const usedIds = new Set(existingComponents.map((c) => c.instanceId));
  const usedWireIds = new Set(existingWires.map((w) => w.id));
  const usedLabels = new Set(existingComponents.map((c) => c.label));
  const idMap = new Map<string, string>();

  const pastedComps: PlacedComponent[] = [];
  const pastedCompIds = new Set<string>();

  for (const src of clipboard.components) {
    pasteCounter += 1;
    let newId = `${src.defId}_cp_${Date.now().toString(36)}_${pasteCounter}`;
    while (usedIds.has(newId)) {
      pasteCounter += 1;
      newId = `${src.defId}_cp_${Date.now().toString(36)}_${pasteCounter}`;
    }
    usedIds.add(newId);
    idMap.set(src.instanceId, newId);

    const def = catalogMap.get(src.defId);
    const w = def?.width ?? 120;
    const h = def?.height ?? 80;
    const nx = Math.max(10, Math.min(LOGICAL_BOARD_W - w - 10, snapValue(src.x + offsetX, snapEnabled)));
    const ny = Math.max(10, Math.min(LOGICAL_BOARD_H - h - 10, snapValue(src.y + offsetY, snapEnabled)));

    const newComp: PlacedComponent = {
      ...src,
      instanceId: newId,
      label: nextUniqueComponentLabel(src.label, usedLabels),
      x: nx,
      y: ny,
      params: { ...src.params },
    };
    pastedComps.push(newComp);
    pastedCompIds.add(newId);
  }

  const pastedWires: CircuitWire[] = [];
  const pastedWireIds = new Set<string>();

  for (const w of clipboard.wires) {
    const newFrom = idMap.get(w.fromCompId);
    const newTo = idMap.get(w.toCompId);
    if (!newFrom || !newTo) continue;
    pasteCounter += 1;
    let newWireId = `w_cp_${Date.now().toString(36)}_${pasteCounter}`;
    while (usedWireIds.has(newWireId)) {
      pasteCounter += 1;
      newWireId = `w_cp_${Date.now().toString(36)}_${pasteCounter}`;
    }
    usedWireIds.add(newWireId);
    pastedWires.push({
      ...w,
      id: newWireId,
      fromCompId: newFrom,
      toCompId: newTo,
    });
    pastedWireIds.add(newWireId);
  }

  return {
    components: [...existingComponents, ...pastedComps],
    wires: [...existingWires, ...pastedWires],
    pastedCompIds,
    pastedWireIds,
  };
}

/**
 * Elimina atómicamente todos los componentes y cables seleccionados.
 */
export function deleteSelection(
  components: PlacedComponent[],
  wires: CircuitWire[],
  selectedCompIds: Set<string>,
  selectedWireIds: Set<string>,
): CanvasSnapshot {
  const nextComponents = components.filter((c) => !selectedCompIds.has(c.instanceId));
  const nextWires = wires.filter(
    (w) =>
      !selectedWireIds.has(w.id) &&
      !selectedCompIds.has(w.fromCompId) &&
      !selectedCompIds.has(w.toCompId),
  );
  return { components: nextComponents, wires: nextWires };
}

/**
 * Rota 90° en sentido horario todos los componentes seleccionados.
 */
export function rotateSelectedComponents(
  components: PlacedComponent[],
  selectedCompIds: Set<string>,
): PlacedComponent[] {
  if (selectedCompIds.size === 0) return components;
  return components.map((c) =>
    selectedCompIds.has(c.instanceId)
      ? { ...c, rotation: (((c.rotation + 90) % 360) as 0 | 90 | 180 | 270) }
      : c,
  );
}

// =============================================================================
// PILA INMUTABLE DE HISTORIAL UNDO / REDO (HASTA 50 PASOS)
// =============================================================================
export function createHistoryState(): CanvasHistoryState {
  return { undoStack: [], redoStack: [] };
}

export function pushHistorySnapshot(
  history: CanvasHistoryState,
  snapshot: CanvasSnapshot,
  maxSteps = MAX_HISTORY_STEPS,
): CanvasHistoryState {
  const cloned = cloneSnapshot(snapshot);
  const nextUndo = [...history.undoStack, cloned].slice(-maxSteps);
  return {
    undoStack: nextUndo,
    redoStack: [],
  };
}

export function undoHistory(
  history: CanvasHistoryState,
  current: CanvasSnapshot,
  maxSteps = MAX_HISTORY_STEPS,
): { history: CanvasHistoryState; snapshot: CanvasSnapshot | null } {
  if (history.undoStack.length === 0) {
    return { history, snapshot: null };
  }
  const previous = history.undoStack[history.undoStack.length - 1];
  const nextUndo = history.undoStack.slice(0, -1);
  const nextRedo = [...history.redoStack, cloneSnapshot(current)].slice(-maxSteps);
  return {
    history: { undoStack: nextUndo, redoStack: nextRedo },
    snapshot: cloneSnapshot(previous),
  };
}

export function redoHistory(
  history: CanvasHistoryState,
  current: CanvasSnapshot,
  maxSteps = MAX_HISTORY_STEPS,
): { history: CanvasHistoryState; snapshot: CanvasSnapshot | null } {
  if (history.redoStack.length === 0) {
    return { history, snapshot: null };
  }
  const next = history.redoStack[history.redoStack.length - 1];
  const nextRedo = history.redoStack.slice(0, -1);
  const nextUndo = [...history.undoStack, cloneSnapshot(current)].slice(-maxSteps);
  return {
    history: { undoStack: nextUndo, redoStack: nextRedo },
    snapshot: cloneSnapshot(next),
  };
}

// =============================================================================
// RUTEO ORTOGONAL MANHATTAN, PIN SNAPPING Y PUNTOS DE NODO (ESTILO KICAD)
// =============================================================================
function rotatePinSide(side: ComponentPinSide, rotation: 0 | 90 | 180 | 270): ComponentPinSide {
  const order: ComponentPinSide[] = ['right', 'bottom', 'left', 'top'];
  const idx = order.indexOf(side);
  const steps = Math.round(rotation / 90) % 4;
  return order[(idx + steps + 4) % 4];
}

function getSideStub(p: Point2D, side: ComponentPinSide, stubLen = 18): Point2D {
  switch (side) {
    case 'left':
      return { x: p.x - stubLen, y: p.y };
    case 'right':
      return { x: p.x + stubLen, y: p.y };
    case 'top':
      return { x: p.x, y: p.y - stubLen };
    case 'bottom':
      return { x: p.x, y: p.y + stubLen };
  }
}

/**
 * Calcula los vértices ortogonales limpios (ruta Manhattan) de un cable entre dos pines.
 */
export function getManhattanWirePoints(
  p1: Point2D,
  p2: Point2D,
  side1: ComponentPinSide = 'right',
  rot1: 0 | 90 | 180 | 270 = 0,
  side2: ComponentPinSide = 'left',
  rot2: 0 | 90 | 180 | 270 = 0,
): Point2D[] {
  const s1 = rotatePinSide(side1, rot1);
  const s2 = rotatePinSide(side2, rot2);
  const stub1 = Math.hypot(p2.x - p1.x, p2.y - p1.y) < 36 ? 0 : 16;
  const stub2 = stub1;
  const e1 = stub1 > 0 ? getSideStub(p1, s1, stub1) : p1;
  const e2 = stub2 > 0 ? getSideStub(p2, s2, stub2) : p2;

  const pts: Point2D[] = [p1, e1];
  const horizFirst = s1 === 'left' || s1 === 'right';
  const horizEnd = s2 === 'left' || s2 === 'right';

  if (horizFirst && horizEnd) {
    const midX = Math.round((e1.x + e2.x) / 2);
    pts.push({ x: midX, y: e1.y }, { x: midX, y: e2.y });
  } else if (!horizFirst && !horizEnd) {
    const midY = Math.round((e1.y + e2.y) / 2);
    pts.push({ x: e1.x, y: midY }, { x: e2.x, y: midY });
  } else if (horizFirst && !horizEnd) {
    pts.push({ x: e2.x, y: e1.y });
  } else {
    pts.push({ x: e1.x, y: e2.y });
  }

  pts.push(e2, p2);

  const clean: Point2D[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) < 1) continue;
    clean.push(pts[i]);
  }
  return clean;
}

/**
 * Construye una ruta ortogonal limpia estilo Manhattan con esquinas ligeramente suavizadas.
 */
export function buildManhattanWirePath(
  p1: Point2D,
  p2: Point2D,
  side1: ComponentPinSide = 'right',
  rot1: 0 | 90 | 180 | 270 = 0,
  side2: ComponentPinSide = 'left',
  rot2: 0 | 90 | 180 | 270 = 0,
): string {
  const clean = getManhattanWirePoints(p1, p2, side1, rot1, side2, rot2);

  if (clean.length <= 2) {
    return `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
  }

  // Suavizar vértices con radio de esquina sutil (6px) para estética EDA limpia
  const radius = 6;
  let d = `M ${clean[0].x} ${clean[0].y}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    const next = clean[i + 1];
    const dPrev = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const dNext = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(radius, dPrev / 2, dNext / 2);
    if (r < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }
    const ax = curr.x - ((curr.x - prev.x) / dPrev) * r;
    const ay = curr.y - ((curr.y - prev.y) / dPrev) * r;
    const bx = curr.x + ((next.x - curr.x) / dNext) * r;
    const by = curr.y + ((next.y - curr.y) / dNext) * r;
    d += ` L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${curr.x} ${curr.y} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

/**
 * Distancia euclidiana exacta de un punto a un segmento [a, b] y proyección más cercana.
 */
export function distancePointToSegment(
  pt: Point2D,
  a: Point2D,
  b: Point2D,
): { distance: number; closest: Point2D } {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    return { distance: Math.hypot(pt.x - a.x, pt.y - a.y), closest: { x: a.x, y: a.y } };
  }
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * vx + (pt.y - a.y) * vy) / lenSq));
  const closest = { x: Math.round(a.x + t * vx), y: Math.round(a.y + t * vy) };
  return { distance: Math.hypot(pt.x - closest.x, pt.y - closest.y), closest };
}

/**
 * Detecta el punto más cercano sobre cualquier segmento de un cable existente (`<= maxDistance`).
 */
export function findNearestWireHit(
  point: Point2D,
  wires: CircuitWire[],
  components: PlacedComponent[],
  catalogMap: Map<string, ElectronicComponentDef>,
  maxDistance = 10,
): NearestWireHit | null {
  const compMap = new Map(components.map((c) => [c.instanceId, c]));
  let best: NearestWireHit | null = null;

  for (const w of wires) {
    const c1 = compMap.get(w.fromCompId);
    const c2 = compMap.get(w.toCompId);
    const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
    const d2 = c2 ? catalogMap.get(c2.defId) : undefined;
    if (!c1 || !c2 || !d1 || !d2) continue;
    const p1 = getPlacedPinWorldPosition(c1, d1, w.fromPinId);
    const p2 = getPlacedPinWorldPosition(c2, d2, w.toPinId);
    const pinDef1 = d1.pins.find((p) => p.id === w.fromPinId);
    const pinDef2 = d2.pins.find((p) => p.id === w.toPinId);
    const pts = getManhattanWirePoints(
      p1,
      p2,
      pinDef1?.side || 'right',
      c1.rotation,
      pinDef2?.side || 'left',
      c2.rotation,
    );

    for (let i = 0; i < pts.length - 1; i++) {
      const hit = distancePointToSegment(point, pts[i], pts[i + 1]);
      if (hit.distance <= maxDistance && (!best || hit.distance < best.distance)) {
        best = {
          wire: w,
          closestPoint: hit.closest,
          distance: hit.distance,
        };
      }
    }
  }
  return best;
}

let junctionCounter = 0;

/**
 * Divide un cable existente en 2 segmentos unidos por un Nodo de Unión (`conn_junction_node`)
 * en `splitPoint`, y opcionalmente conecta de inmediato el cable nuevo (`connectFrom`) al nodo.
 */
export function splitWireWithJunctionNode(params: {
  wireId: string;
  splitPoint: Point2D;
  components: PlacedComponent[];
  wires: CircuitWire[];
  connectFrom?: { compId: string; pinId: string } | null;
  newWireColor?: string;
  snapEnabled?: boolean;
}): {
  components: PlacedComponent[];
  wires: CircuitWire[];
  junctionComp: PlacedComponent | null;
  createdWireIds: string[];
} {
  const {
    wireId,
    splitPoint,
    components,
    wires,
    connectFrom,
    newWireColor = '#00F5D4',
    snapEnabled = true,
  } = params;

  const targetWire = wires.find((w) => w.id === wireId);
  if (!targetWire) {
    return { components, wires, junctionComp: null, createdWireIds: [] };
  }

  const usedIds = new Set(components.map((c) => c.instanceId));
  const usedLabels = new Set(components.map((c) => c.label));
  junctionCounter += 1;
  let jId = `junc_${Date.now().toString(36)}_${junctionCounter}`;
  while (usedIds.has(jId)) {
    junctionCounter += 1;
    jId = `junc_${Date.now().toString(36)}_${junctionCounter}`;
  }

  const jLabel = nextUniqueComponentLabel('N0', usedLabels);
  // El nodo mide 18x18 y su pin 'N' está exactamente en el centro (9, 9)
  const jx = Math.max(10, Math.min(LOGICAL_BOARD_W - 28, snapValue(splitPoint.x - 9, snapEnabled)));
  const jy = Math.max(10, Math.min(LOGICAL_BOARD_H - 28, snapValue(splitPoint.y - 9, snapEnabled)));

  const junctionComp: PlacedComponent = {
    instanceId: jId,
    defId: 'conn_junction_node',
    label: jLabel,
    x: jx,
    y: jy,
    rotation: 0,
    params: {},
  };

  const stamp = `${Date.now().toString(36)}_${junctionCounter}`;
  const segA: CircuitWire = {
    id: `w_ja_${stamp}`,
    fromCompId: targetWire.fromCompId,
    fromPinId: targetWire.fromPinId,
    toCompId: jId,
    toPinId: 'N',
    color: targetWire.color,
  };
  const segB: CircuitWire = {
    id: `w_jb_${stamp}`,
    fromCompId: jId,
    fromPinId: 'N',
    toCompId: targetWire.toCompId,
    toPinId: targetWire.toPinId,
    color: targetWire.color,
  };

  const createdWireIds = [segA.id, segB.id];
  const nextWires = wires.filter((w) => w.id !== wireId);
  nextWires.push(segA, segB);

  if (connectFrom && (connectFrom.compId !== jId || connectFrom.pinId !== 'N')) {
    const branchWire: CircuitWire = {
      id: `w_jbr_${stamp}`,
      fromCompId: connectFrom.compId,
      fromPinId: connectFrom.pinId,
      toCompId: jId,
      toPinId: 'N',
      color: newWireColor,
    };
    nextWires.push(branchWire);
    createdWireIds.push(branchWire.id);
  }

  return {
    components: [...components, junctionComp],
    wires: nextWires,
    junctionComp,
    createdWireIds,
  };
}

/**
 * Solucionador DC/Divisor Union-Find puro (compartible entre pruebas y verificación)
 * para validar voltajes en nodos, baterías, resistencias, nodos de empalme y testers en paralelo.
 */
export function solveCircuitDcNodes(
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
  running = true,
): Record<string, number> {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    let cur = x;
    while (cur !== r) {
      const nxt = parent.get(cur) || r;
      parent.set(cur, r);
      cur = nxt;
    }
    return r;
  };
  const unite = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      const key = `${c.instanceId}:${p.id}`;
      if (!parent.has(key)) parent.set(key, key);
    }
    if (def.symbolType === 'button' && Boolean(c.params.pressed)) {
      unite(`${c.instanceId}:A`, `${c.instanceId}:B`);
    }
  }

  for (const w of wires) {
    const a = `${w.fromCompId}:${w.fromPinId}`;
    const b = `${w.toCompId}:${w.toPinId}`;
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    unite(a, b);
  }

  const netVoltage = new Map<string, number>();
  const netStrong = new Set<string>();
  const setStrong = (pinKey: string, v: number) => {
    const root = find(pinKey);
    netVoltage.set(root, v);
    netStrong.add(root);
  };

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    if (def.symbolType === 'gnd') {
      setStrong(`${c.instanceId}:GND`, 0);
    } else if (def.symbolType === 'battery') {
      setStrong(`${c.instanceId}:NEG`, 0);
      setStrong(`${c.instanceId}:POS`, running ? Number(c.params.voltageV ?? 9) : 0);
    } else if (def.symbolType === 'dc_source') {
      setStrong(`${c.instanceId}:GND`, 0);
      setStrong(`${c.instanceId}:VOUT`, running ? Number(c.params.voltageV ?? 5) : 0);
    } else if (def.symbolType === 'mcu') {
      const logicV = Number(c.params.voltageV ?? def.defaultParams.voltageV ?? 3.3);
      for (const p of def.pins) {
        if (p.type === 'gnd') setStrong(`${c.instanceId}:${p.id}`, 0);
        else if (p.type === 'power') setStrong(`${c.instanceId}:${p.id}`, running ? (/5v|vin/i.test(p.label) ? 5 : logicV) : 0);
      }
    }
  }

  for (let pass = 0; pass < 4; pass++) {
    const pulls = new Map<string, Array<{ v: number; r: number }>>();
    const addPull = (key: string, v: number, r: number) => {
      const root = find(key);
      if (netStrong.has(root)) return;
      const arr = pulls.get(root) || [];
      arr.push({ v, r: Math.max(1, r) });
      pulls.set(root, arr);
    };

    for (const c of components) {
      const def = catalogMap.get(c.defId);
      if (!def) continue;
      if (def.symbolType === 'resistor') {
        const r = Math.max(1, Number(c.params.resistanceOhm ?? 330));
        const r1 = find(`${c.instanceId}:P1`);
        const r2 = find(`${c.instanceId}:P2`);
        if (netVoltage.has(r1)) addPull(`${c.instanceId}:P2`, netVoltage.get(r1)!, r);
        if (netVoltage.has(r2)) addPull(`${c.instanceId}:P1`, netVoltage.get(r2)!, r);
      } else if (def.symbolType === 'potentiometer') {
        const w = Math.max(0, Math.min(100, Number(c.params.wiperPct ?? 50))) / 100;
        const va = netVoltage.get(find(`${c.instanceId}:A`)) ?? 0;
        const vb = netVoltage.get(find(`${c.instanceId}:B`)) ?? 0;
        const wr = find(`${c.instanceId}:W`);
        if (!netStrong.has(wr)) netVoltage.set(wr, vb + (va - vb) * w);
      }
    }

    for (const [root, arr] of pulls.entries()) {
      let num = 0;
      let den = 0;
      for (const p of arr) {
        num += p.v / p.r;
        den += 1 / p.r;
      }
      if (den > 0) netVoltage.set(root, num / den);
    }
  }

  const out: Record<string, number> = {};
  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      const key = `${c.instanceId}:${p.id}`;
      out[key] = Number((netVoltage.get(find(key)) ?? 0).toFixed(3));
    }
  }
  return out;
}

/**
 * Encuentra el pin más cercano al cursor dentro del radio magnético (`maxRadius = 14px`).
 */
export function findNearestPin(
  point: Point2D,
  components: PlacedComponent[],
  catalogMap: Map<string, ElectronicComponentDef>,
  maxRadius = 14,
  exclude?: { compId: string; pinId: string } | null,
): NearestPinHit | null {
  let best: NearestPinHit | null = null;
  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      if (exclude && exclude.compId === c.instanceId && exclude.pinId === p.id) continue;
      const wp = getPlacedPinWorldPosition(c, def, p.id);
      const dist = Math.hypot(point.x - wp.x, point.y - wp.y);
      if (dist <= maxRadius && (!best || dist < best.distance)) {
        best = {
          compId: c.instanceId,
          compLabel: c.label,
          pinId: p.id,
          pinLabel: p.label,
          pinType: p.type,
          worldPos: wp,
          distance: dist,
        };
      }
    }
  }
  return best;
}

/**
 * Detecta pines con 2 o más cables conectados para dibujar puntos de nodo/empalme EDA.
 */
export function findWireJunctionDots(
  wires: CircuitWire[],
  components: PlacedComponent[],
  catalogMap: Map<string, ElectronicComponentDef>,
): Array<{ key: string; x: number; y: number; color: string }> {
  const counts = new Map<string, { count: number; color: string }>();
  const bump = (key: string, color: string) => {
    const prev = counts.get(key);
    counts.set(key, { count: (prev?.count || 0) + 1, color: prev?.color || color });
  };

  for (const w of wires) {
    bump(`${w.fromCompId}:${w.fromPinId}`, w.color);
    bump(`${w.toCompId}:${w.toPinId}`, w.color);
  }

  const compMap = new Map(components.map((c) => [c.instanceId, c]));
  const dots: Array<{ key: string; x: number; y: number; color: string }> = [];
  for (const [key, meta] of counts.entries()) {
    if (meta.count < 2) continue;
    const [compId, pinId] = key.split(':');
    const comp = compMap.get(compId);
    const def = comp ? catalogMap.get(comp.defId) : undefined;
    if (!comp || !def) continue;
    const wp = getPlacedPinWorldPosition(comp, def, pinId);
    dots.push({ key, x: wp.x, y: wp.y, color: meta.color });
  }
  return dots;
}
