// =============================================================================
// MOTOR PCB: NETLIST -> RATSNEST, ENRUTADO 1/2 CARAS, AUTO-ROUTER A* Y DRC
// =============================================================================

import type {
  CircuitWire,
  ElectronicComponentDef,
  PlacedComponent,
} from '../electronicComponentsCatalog';
import { formatComponentValue, getGlobalPowerNetName } from '../kicadExporter';
import {
  computeFootprintWorldBoundsMm,
  createPlacedFootprint,
  getPcbPadWorldPositionMm,
  isPhysicalPcbComponent,
} from './pcbFootprints';
import type {
  PcbBoardSpec,
  PcbCopperLayer,
  PcbDocumentState,
  PcbDrcViolation,
  PcbLayerCount,
  PcbMountingHole,
  PcbNetConnection,
  PcbNetPadRef,
  PcbPlacedFootprint,
  PcbRatsnestLine,
  PcbSilkscreenItem,
  PcbTrackSegment,
  PcbVia,
} from './pcbTypes';

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function snapMm(valueMm: number, gridMm: number): number {
  const g = gridMm > 0 ? gridMm : 1.27;
  return r3(Math.round(valueMm / g) * g);
}

export function isCopperLayerAllowed(layerCount: PcbLayerCount, layer: PcbCopperLayer): boolean {
  if (layerCount === 1) return layer === 'B.Cu';
  return layer === 'F.Cu' || layer === 'B.Cu';
}

export function normalizeActiveLayerForBoard(
  layerCount: PcbLayerCount,
  currentLayer: 'F.Cu' | 'B.Cu' | 'F.SilkS' | 'Edge.Cuts',
): 'F.Cu' | 'B.Cu' | 'F.SilkS' | 'Edge.Cuts' {
  if (layerCount === 1 && currentLayer === 'F.Cu') return 'B.Cu';
  return currentLayer;
}

// =============================================================================
// 1. EXTRACCIÓN NETLIST (UNION-FIND CON REDES GLOBALES Y NODOS DE UNIÓN)
// =============================================================================
export function extractPcbNetsFromSchematic(
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
): PcbNetConnection[] {
  const compMap = new Map<string, PlacedComponent>();
  for (const c of components) compMap.set(c.instanceId, c);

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

  // A) Registrar pines de todos los componentes, unir nodos de unión internos y redes Power globales
  const firstPowerRootByName = new Map<string, string>();
  const forcedNetNameByRootKey = new Map<string, string>();

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;

    for (const p of def.pins) {
      ensure(`${c.instanceId}:${p.id}`);
    }

    if (def.symbolType === 'junction' && def.pins.length > 1) {
      const anchor = `${c.instanceId}:${def.pins[0].id}`;
      for (let i = 1; i < def.pins.length; i++) {
        unite(anchor, `${c.instanceId}:${def.pins[i].id}`);
      }
    }

    const globalNet = getGlobalPowerNetName(c, def);
    if (globalNet && def.pins.length > 0) {
      const pKey = `${c.instanceId}:${def.pins[0].id}`;
      forcedNetNameByRootKey.set(pKey, globalNet);
      const existing = firstPowerRootByName.get(globalNet);
      if (existing) {
        unite(existing, pKey);
      } else {
        firstPowerRootByName.set(globalNet, pKey);
      }
    }
  }

  // B) Unir todos los cables del esquema maestro
  for (const w of wires) {
    const a = `${w.fromCompId}:${w.fromPinId}`;
    const b = `${w.toCompId}:${w.toPinId}`;
    ensure(a);
    ensure(b);
    unite(a, b);
  }

  // C) Agrupar únicamente pads físicos montables en PCB por raíz eléctrica
  const physicalGroups = new Map<
    string,
    { forcedName?: string; pads: PcbNetPadRef[] }
  >();

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!isPhysicalPcbComponent(def)) continue;
    for (const p of def!.pins) {
      const key = `${c.instanceId}:${p.id}`;
      const root = find(key);
      let grp = physicalGroups.get(root);
      if (!grp) {
        grp = { pads: [] };
        physicalGroups.set(root, grp);
      }
      // Verificar si alguna clave en esta clase pertenece a un símbolo Power global o pin GND
      if (!grp.forcedName) {
        if (p.type === 'gnd' && /^gnd|vss|0v|-gnd$/i.test(p.id + ' ' + p.label)) {
          // Solo usar GND automático si otro elemento ya está conectado a GND o si forma una red GND
        }
      }
      grp.pads.push({
        compId: c.instanceId,
        pinId: p.id,
        refDes: c.label,
      });
    }
  }

  // Propagar nombres de redes globales Power/GND hacia sus grupos físicos
  for (const [key, gName] of forcedNetNameByRootKey.entries()) {
    const root = find(key);
    const grp = physicalGroups.get(root);
    if (grp) {
      grp.forcedName = gName;
    }
  }

  // También si una red contiene un pin GND explícito conectado a una fuente GND (-GND / 0V) sin símbolo GND suelto
  const nets: PcbNetConnection[] = [];
  let autoNetIdx = 1;
  for (const grp of physicalGroups.values()) {
    if (grp.pads.length < 2) continue;
    let netName = grp.forcedName;
    if (!netName) {
      // Si la red conecta un pin `gnd` explícito con otro pin `gnd`, nombrarla GND para aprovechar Plano de Masa
      const hasGndPin = grp.pads.some((pad) => {
        const comp = compMap.get(pad.compId);
        const def = comp ? catalogMap.get(comp.defId) : undefined;
        const pDef = def?.pins.find((x) => x.id === pad.pinId);
        return pDef?.type === 'gnd';
      });
      if (hasGndPin) {
        netName = 'GND';
      } else {
        const first = grp.pads[0];
        netName = `Net-(${first.refDes}-${first.pinId})`;
        autoNetIdx += 1;
      }
    }
    void autoNetIdx;
    nets.push({ netName, pads: grp.pads });
  }

  // Fusionar múltiples islas marcadas todas como `'GND'` solo si tenían símbolo GND global (ya unidas en paso A).
  // Evitar colisiones de nombres auto-generados
  const seenNames = new Map<string, number>();
  for (const n of nets) {
    const count = seenNames.get(n.netName) || 0;
    if (count > 0 && n.netName !== 'GND') {
      seenNames.set(n.netName, count + 1);
      n.netName = `${n.netName}_${count + 1}`;
    } else {
      seenNames.set(n.netName, 1);
    }
  }

  return nets;
}

/**
 * Construye el mapa `${compId}:${pinId} -> netName`.
 */
export function buildPadNetLookup(nets: PcbNetConnection[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const net of nets) {
    for (const p of net.pads) {
      map.set(`${p.compId}:${p.pinId}`, net.netName);
    }
  }
  return map;
}

// =============================================================================
// 2. SINCRONIZACIÓN ESQUEMÁTICO -> PCB (AUTO-UBICACIÓN DE COMPONENTES NUEVOS)
// =============================================================================
function rectsOverlapMm(
  a: { minXMm: number; minYMm: number; maxXMm: number; maxYMm: number },
  b: { minXMm: number; minYMm: number; maxXMm: number; maxYMm: number },
  padMm = 2.0,
): boolean {
  return !(
    a.maxXMm + padMm <= b.minXMm ||
    a.minXMm >= b.maxXMm + padMm ||
    a.maxYMm + padMm <= b.minYMm ||
    a.minYMm >= b.maxYMm + padMm
  );
}

export function syncSchematicToPcbState(
  prevState: PcbDocumentState,
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
): PcbDocumentState {
  const prevById = new Map<string, PcbPlacedFootprint>();
  for (const p of prevState.placements) {
    prevById.set(p.instanceId, p);
  }

  const nextPlacements: PcbPlacedFootprint[] = [];
  const newCompsToPlace: Array<{ comp: PlacedComponent; def: ElectronicComponentDef }> = [];

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!isPhysicalPcbComponent(def)) continue;
    const formattedVal = formatComponentValue(c, def!);
    const existing = prevById.get(c.instanceId);
    if (existing) {
      nextPlacements.push({
        ...existing,
        defId: c.defId,
        refDes: c.label,
        value: formattedVal,
        customName: c.labelMeta?.customName,
        params: { ...c.params },
        accentColor: def!.accentColor,
      });
    } else {
      newCompsToPlace.push({ comp: c, def: def! });
    }
  }

  // Expandir placa automáticamente si es necesario para componentes grandes (Arduino/ESP32)
  let boardW = prevState.board.widthMm;
  let boardH = prevState.board.heightMm;

  // Ordenar componentes nuevos: MCUs primero para darles ubicación central ordenada
  newCompsToPlace.sort((a, b) => {
    const scoreA = a.def.category === 'MCU' ? 0 : 1;
    const scoreB = b.def.category === 'MCU' ? 0 : 1;
    return scoreA - scoreB;
  });

  const gridStep = 2.54;
  for (const { comp, def } of newCompsToPlace) {
    const candidate = createPlacedFootprint(comp, def, 25, 25, formatComponentValue(comp, def));
    const fpW = candidate.footprint.courtyardWidthMm;
    const fpH = candidate.footprint.courtyardHeightMm;
    if (fpW + 14 > boardW) boardW = Math.ceil((fpW + 20) / 10) * 10;
    if (fpH + 14 > boardH) boardH = Math.ceil((fpH + 20) / 10) * 10;

    let placedOk = false;
    const startX = Math.max(8, snapMm(fpW / 2 + 5, gridStep));
    const startY = Math.max(8, snapMm(fpH / 2 + 5, gridStep));

    for (let y = startY; y <= boardH - fpH / 2 - 4 && !placedOk; y += 5.08) {
      for (let x = startX; x <= boardW - fpW / 2 - 4; x += 5.08) {
        const probe: PcbPlacedFootprint = { ...candidate, xMm: r3(x), yMm: r3(y) };
        const probeBounds = computeFootprintWorldBoundsMm(probe);
        const collides = nextPlacements.some((other) =>
          rectsOverlapMm(probeBounds, computeFootprintWorldBoundsMm(other), 2.5),
        );
        if (!collides) {
          nextPlacements.push(probe);
          placedOk = true;
          break;
        }
      }
    }

    if (!placedOk) {
      // Colocar en fila inferior y ampliar altura de placa si se agotó el espacio
      const fallbackX = snapMm(Math.max(fpW / 2 + 6, 15), gridStep);
      const fallbackY = snapMm(boardH + fpH / 2 + 4, gridStep);
      boardH = Math.ceil((fallbackY + fpH / 2 + 8) / 10) * 10;
      nextPlacements.push({ ...candidate, xMm: fallbackX, yMm: fallbackY });
    }
  }

  void wires;

  return {
    ...prevState,
    board: {
      ...prevState.board,
      widthMm: boardW,
      heightMm: boardH,
    },
    placements: nextPlacements,
  };
}

// =============================================================================
// 3. GEOMETRÍA Y CONECTIVIDAD DE COBRE -> RATSNEST (AIRWIRES)
// =============================================================================
function distPointToSegmentSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) return (px - x1) ** 2 + (py - y1) ** 2;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

function segmentsIntersectOrClose(
  a1x: number,
  a1y: number,
  a2x: number,
  a2y: number,
  b1x: number,
  b1y: number,
  b2x: number,
  b2y: number,
  tolMm: number,
): boolean {
  const minDist = distanceBetweenSegmentsMm(a1x, a1y, a2x, a2y, b1x, b1y, b2x, b2y);
  return minDist <= tolMm;
}

export function distanceBetweenSegmentsMm(
  ax1: number,
  ay1: number,
  ax2: number,
  ay2: number,
  bx1: number,
  by1: number,
  bx2: number,
  by2: number,
): number {
  const orient = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const onSeg = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    qx <= Math.max(px, rx) + 1e-6 &&
    qx >= Math.min(px, rx) - 1e-6 &&
    qy <= Math.max(py, ry) + 1e-6 &&
    qy >= Math.min(py, ry) - 1e-6;

  const d1 = orient(bx1, by1, bx2, by2, ax1, ay1);
  const d2 = orient(bx1, by1, bx2, by2, ax2, ay2);
  const d3 = orient(ax1, ay1, ax2, ay2, bx1, by1);
  const d4 = orient(ax1, ay1, ax2, ay2, bx2, by2);

  if (((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
      ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))) {
    return 0;
  }
  if (Math.abs(d1) <= 1e-6 && onSeg(bx1, by1, ax1, ay1, bx2, by2)) return 0;
  if (Math.abs(d2) <= 1e-6 && onSeg(bx1, by1, ax2, ay2, bx2, by2)) return 0;
  if (Math.abs(d3) <= 1e-6 && onSeg(ax1, ay1, bx1, by1, ax2, ay2)) return 0;
  if (Math.abs(d4) <= 1e-6 && onSeg(ax1, ay1, bx2, by2, ax2, ay2)) return 0;

  return Math.sqrt(
    Math.min(
      distPointToSegmentSq(ax1, ay1, bx1, by1, bx2, by2),
      distPointToSegmentSq(ax2, ay2, bx1, by1, bx2, by2),
      distPointToSegmentSq(bx1, by1, ax1, ay1, ax2, ay2),
      distPointToSegmentSq(bx2, by2, ax1, ay1, ax2, ay2),
    ),
  );
}

interface PlacedPadWorld {
  compId: string;
  pinId: string;
  refDes: string;
  xMm: number;
  yMm: number;
  radiusMm: number;
  isTht: boolean;
}

function collectPlacedPadWorlds(
  placements: PcbPlacedFootprint[],
): Map<string, PlacedPadWorld> {
  const res = new Map<string, PlacedPadWorld>();
  for (const p of placements) {
    for (const pad of p.footprint.pads) {
      const world = getPcbPadWorldPositionMm(p, pad);
      res.set(`${p.instanceId}:${pad.pinId}`, {
        compId: p.instanceId,
        pinId: pad.pinId,
        refDes: p.refDes,
        xMm: world.xMm,
        yMm: world.yMm,
        radiusMm: Math.max(pad.padWidthMm, pad.padHeightMm) / 2,
        isTht: pad.drillMm > 0,
      });
    }
  }
  return res;
}

/**
 * Calcula las líneas guía elásticas (Ratsnest) únicamente entre pads que aún no están
 * conectados físicamente mediante cobre válido (`tracks`, `vias` o `GND Pour`).
 */
export function computePcbRatsnest(
  doc: PcbDocumentState,
  nets: PcbNetConnection[],
): PcbRatsnestLine[] {
  const padWorldMap = collectPlacedPadWorlds(doc.placements);
  const lines: PcbRatsnestLine[] = [];
  const layerCount = doc.board.layerCount;

  // Si GND Pour está activado en una capa permitida, conecta todos los pads THT de la red GND
  const pourActive = doc.gndPour.enabled && isCopperLayerAllowed(layerCount, doc.gndPour.layer);

  for (const net of nets) {
    const netPads: PlacedPadWorld[] = [];
    for (const ref of net.pads) {
      const pw = padWorldMap.get(`${ref.compId}:${ref.pinId}`);
      if (pw) netPads.push(pw);
    }
    if (netPads.length < 2) continue;

    // Si es red GND con plano de masa GND activo y todos los pads son THT (o en la capa del pour), quedan conectados
    if (pourActive && net.netName === 'GND') {
      continue;
    }

    // Construir islas conectadas por tracks + vias
    const activeTracks = doc.tracks.filter(
      (t) => isCopperLayerAllowed(layerCount, t.layer) && (!t.netName || t.netName === net.netName),
    );
    const activeVias = layerCount === 2 ? doc.vias.filter((v) => !v.netName || v.netName === net.netName) : [];

    // Nodos en Union-Find: pads [0..N-1], tracks [N..N+T-1], vias [N+T..N+T+V-1]
    const total = netPads.length + activeTracks.length + activeVias.length;
    const uf = Array.from({ length: total }, (_, i) => i);
    const ufFind = (i: number): number => {
      while (uf[i] !== i) {
        uf[i] = uf[uf[i]];
        i = uf[i];
      }
      return i;
    };
    const ufUnion = (a: number, b: number) => {
      const ra = ufFind(a);
      const rb = ufFind(b);
      if (ra !== rb) uf[rb] = ra;
    };

    const trackOffset = netPads.length;
    const viaOffset = trackOffset + activeTracks.length;

    // Conectar pads a tracks que los toquen
    for (let pi = 0; pi < netPads.length; pi++) {
      const p = netPads[pi];
      for (let ti = 0; ti < activeTracks.length; ti++) {
        const t = activeTracks[ti];
        const tol = p.radiusMm + t.widthMm / 2 + 0.15;
        if (distPointToSegmentSq(p.xMm, p.yMm, t.x1Mm, t.y1Mm, t.x2Mm, t.y2Mm) <= tol * tol) {
          ufUnion(pi, trackOffset + ti);
        }
      }
    }

    // Conectar tracks entre sí en la misma capa
    for (let i = 0; i < activeTracks.length; i++) {
      for (let j = i + 1; j < activeTracks.length; j++) {
        const a = activeTracks[i];
        const b = activeTracks[j];
        if (a.layer !== b.layer) continue;
        const tol = (a.widthMm + b.widthMm) / 2 + 0.12;
        if (segmentsIntersectOrClose(a.x1Mm, a.y1Mm, a.x2Mm, a.y2Mm, b.x1Mm, b.y1Mm, b.x2Mm, b.y2Mm, tol)) {
          ufUnion(trackOffset + i, trackOffset + j);
        }
      }
    }

    // Conectar vías a tracks en cualquier capa (puente F.Cu <-> B.Cu en modo 2 caras)
    for (let vi = 0; vi < activeVias.length; vi++) {
      const v = activeVias[vi];
      for (let ti = 0; ti < activeTracks.length; ti++) {
        const t = activeTracks[ti];
        const tol = v.padDiameterMm / 2 + t.widthMm / 2 + 0.15;
        if (distPointToSegmentSq(v.xMm, v.yMm, t.x1Mm, t.y1Mm, t.x2Mm, t.y2Mm) <= tol * tol) {
          ufUnion(viaOffset + vi, trackOffset + ti);
        }
      }
    }

    // Prim's MST sobre las islas desconectadas de netPads para generar las guías Ratsnest mínimas
    const visitedRoots = new Set<number>([ufFind(0)]);
    const allPadRoots = new Set<number>(netPads.map((_, idx) => ufFind(idx)));

    while (visitedRoots.size < allPadRoots.size) {
      let bestDist = Infinity;
      let bestA: PlacedPadWorld | null = null;
      let bestB: PlacedPadWorld | null = null;
      let bestBRoot = -1;

      for (let i = 0; i < netPads.length; i++) {
        if (!visitedRoots.has(ufFind(i))) continue;
        for (let j = 0; j < netPads.length; j++) {
          const rj = ufFind(j);
          if (visitedRoots.has(rj)) continue;
          const d = (netPads[i].xMm - netPads[j].xMm) ** 2 + (netPads[i].yMm - netPads[j].yMm) ** 2;
          if (d < bestDist) {
            bestDist = d;
            bestA = netPads[i];
            bestB = netPads[j];
            bestBRoot = rj;
          }
        }
      }

      if (!bestA || !bestB || bestBRoot < 0) break;
      visitedRoots.add(bestBRoot);
      lines.push({
        netName: net.netName,
        fromCompId: bestA.compId,
        fromPinId: bestA.pinId,
        toCompId: bestB.compId,
        toPinId: bestB.pinId,
        x1Mm: bestA.xMm,
        y1Mm: bestA.yMm,
        x2Mm: bestB.xMm,
        y2Mm: bestB.yMm,
      });
    }
  }

  return lines;
}

// =============================================================================
// 4. TRAZADO MANUAL DE PISTAS (45° / ORTOGONAL) Y VALIDACIÓN DE CAPAS (1 vs 2 CARAS)
// =============================================================================
export function build45OrOrthoTracePoints(
  x1Mm: number,
  y1Mm: number,
  x2Mm: number,
  y2Mm: number,
  mode: '45deg' | 'ortho' = '45deg',
): Array<{ xMm: number; yMm: number }> {
  const x1 = r3(x1Mm);
  const y1 = r3(y1Mm);
  const x2 = r3(x2Mm);
  const y2 = r3(y2Mm);
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
    return [{ xMm: x1, yMm: y1 }];
  }
  if (Math.abs(dx) < 1e-4 || Math.abs(dy) < 1e-4 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 1e-4) {
    return [
      { xMm: x1, yMm: y1 },
      { xMm: x2, yMm: y2 },
    ];
  }
  if (mode === 'ortho') {
    return [
      { xMm: x1, yMm: y1 },
      { xMm: x2, yMm: y1 },
      { xMm: x2, yMm: y2 },
    ];
  }
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  const sx = dx >= 0 ? 1 : -1;
  const sy = dy >= 0 ? 1 : -1;
  if (adx > ady) {
    const midX = r3(x1 + sx * (adx - ady));
    return [
      { xMm: x1, yMm: y1 },
      { xMm: midX, yMm: y1 },
      { xMm: x2, yMm: y2 },
    ];
  }
  const midY = r3(y1 + sy * (ady - adx));
  return [
    { xMm: x1, yMm: y1 },
    { xMm: x1, yMm: midY },
    { xMm: x2, yMm: y2 },
  ];
}

export function addTrackSegmentsToPcb(
  doc: PcbDocumentState,
  params: {
    netName: string;
    layer: PcbCopperLayer;
    points: Array<{ xMm: number; yMm: number }>;
    widthMm: number;
  },
): { ok: true; state: PcbDocumentState; addedTracks: PcbTrackSegment[] } | { ok: false; reason: string } {
  if (!isCopperLayerAllowed(doc.board.layerCount, params.layer)) {
    return {
      ok: false,
      reason: `La placa está en modo 1 Cara (solo Bottom B.Cu). Cambia a 2 Caras para trazar en ${params.layer}.`,
    };
  }
  const addedTracks: PcbTrackSegment[] = [];
  for (let i = 0; i < params.points.length - 1; i++) {
    const a = params.points[i];
    const b = params.points[i + 1];
    if (Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm) < 0.05) continue;
    addedTracks.push({
      id: `trk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}_${i}`,
      netName: params.netName || 'Unconnected',
      layer: params.layer,
      x1Mm: r3(a.xMm),
      y1Mm: r3(a.yMm),
      x2Mm: r3(b.xMm),
      y2Mm: r3(b.yMm),
      widthMm: Math.max(0.15, Math.min(3.0, params.widthMm)),
    });
  }
  return {
    ok: true,
    addedTracks,
    state: {
      ...doc,
      tracks: [...doc.tracks, ...addedTracks],
    },
  };
}

export function insertViaAndToggleLayer(
  doc: PcbDocumentState,
  currentLayer: PcbCopperLayer,
  xMm: number,
  yMm: number,
  netName: string,
  padDiameterMm = 0.8,
  drillMm = 0.4,
): { ok: true; state: PcbDocumentState; nextLayer: PcbCopperLayer; via: PcbVia } | { ok: false; reason: string } {
  if (doc.board.layerCount !== 2) {
    return {
      ok: false,
      reason: 'Las vías metalizadas entre caras solo están disponibles en placas de 2 Caras (Top F.Cu + Bottom B.Cu).',
    };
  }
  const via: PcbVia = {
    id: `via_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    netName: netName || 'Net',
    xMm: r3(xMm),
    yMm: r3(yMm),
    padDiameterMm,
    drillMm,
  };
  const nextLayer: PcbCopperLayer = currentLayer === 'F.Cu' ? 'B.Cu' : 'F.Cu';
  return {
    ok: true,
    via,
    nextLayer,
    state: {
      ...doc,
      vias: [...doc.vias, via],
    },
  };
}

// =============================================================================
// 5. CLASES DE RED (NET CLASSES), AUTO-ROUTER A*, AGUJEROS M3, SERIGRAFÍA E HISTORIAL
// =============================================================================
const POWER_NET_REGEX = /^(gnd|vcc|vdd|vss|vin|vout|vbat|\+?3\.?3v|\+?5v|\+?12v|\+?9v)$/i;

/**
 * Resuelve el ancho de pista recomendado por Clase de Red (Net Class):
 * Redes de potencia/masa (`GND`, `VCC`, `+5V`, `+3.3V`, `+12V`) -> `0.80 mm` por defecto;
 * Redes de señal -> `signalWidthMm`.
 */
export function getNetClassTrackWidthMm(
  netName: string,
  signalWidthMm = 0.35,
  powerWidthMm = 0.8,
): number {
  if (POWER_NET_REGEX.test(netName.trim())) {
    return Math.max(signalWidthMm, powerWidthMm);
  }
  return signalWidthMm;
}

export function autoRoutePcb(
  doc: PcbDocumentState,
  nets: PcbNetConnection[],
  trackWidthMm = 0.4,
  useNetClasses = true,
): {
  state: PcbDocumentState;
  routedCount: number;
  failedCount: number;
} {
  const step = 1.27;
  const cols = Math.max(8, Math.floor(doc.board.widthMm / step) + 1);
  const rows = Math.max(8, Math.floor(doc.board.heightMm / step) + 1);
  const layers: PcbCopperLayer[] = doc.board.layerCount === 2 ? ['B.Cu', 'F.Cu'] : ['B.Cu'];

  const toGrid = (mm: number, maxIdx: number) =>
    Math.max(1, Math.min(maxIdx - 2, Math.round(mm / step)));

  const padWorldMap = collectPlacedPadWorlds(doc.placements);
  const padNetLookup = buildPadNetLookup(nets);

  // Construir máscara de obstáculos por celda
  const occupiedByNet = new Map<string, string>(); // `${li}:${gx}:${gy}` -> netName
  const cellKey = (li: number, gx: number, gy: number) => `${li}:${gx}:${gy}`;

  const markCircle = (cxMm: number, cyMm: number, radiusMm: number, netName: string, layerIdxList: number[]) => {
    const rCells = Math.ceil((radiusMm + 0.55) / step);
    const cgx = Math.round(cxMm / step);
    const cgy = Math.round(cyMm / step);
    for (const li of layerIdxList) {
      for (let dy = -rCells; dy <= rCells; dy++) {
        for (let dx = -rCells; dx <= rCells; dx++) {
          if (dx * dx + dy * dy <= rCells * rCells) {
            const gx = cgx + dx;
            const gy = cgy + dy;
            if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
              occupiedByNet.set(cellKey(li, gx, gy), netName);
            }
          }
        }
      }
    }
  };

  // Marcar todos los pads en todas las capas
  const allLayerIndices = layers.map((_, idx) => idx);
  for (const [pk, pw] of padWorldMap.entries()) {
    const nName = padNetLookup.get(pk) || `__pad_${pk}`;
    markCircle(pw.xMm, pw.yMm, pw.radiusMm, nName, allLayerIndices);
  }

  // Marcar tracks ya existentes
  let nextTracks = [...doc.tracks];
  let nextVias = [...doc.vias];

  const markSegment = (t: PcbTrackSegment) => {
    const li = layers.indexOf(t.layer);
    if (li < 0) return;
    const len = Math.hypot(t.x2Mm - t.x1Mm, t.y2Mm - t.y1Mm);
    const steps = Math.max(1, Math.ceil(len / (step * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      markCircle(t.x1Mm + (t.x2Mm - t.x1Mm) * k, t.y1Mm + (t.y2Mm - t.y1Mm) * k, t.widthMm / 2 + 0.15, t.netName, [li]);
    }
  };
  for (const t of nextTracks) markSegment(t);

  const pendingRats = computePcbRatsnest(doc, nets);
  let routedCount = 0;
  let failedCount = 0;

  // Ordenar conexiones cortas primero para maximizar éxito en rejilla
  const sortedRats = [...pendingRats].sort(
    (a, b) => Math.hypot(a.x2Mm - a.x1Mm, a.y2Mm - a.y1Mm) - Math.hypot(b.x2Mm - b.x1Mm, b.y2Mm - b.y1Mm),
  );

  const dirs = [
    [1, 0, 1.0],
    [-1, 0, 1.0],
    [0, 1, 1.0],
    [0, -1, 1.0],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  for (const wire of sortedRats) {
    const sx = toGrid(wire.x1Mm, cols);
    const sy = toGrid(wire.y1Mm, rows);
    const ex = toGrid(wire.x2Mm, cols);
    const ey = toGrid(wire.y2Mm, rows);

    // A* compacto con límite de nodos
    interface Node {
      li: number;
      gx: number;
      gy: number;
      g: number;
      f: number;
    }
    const open: Node[] = [{ li: 0, gx: sx, gy: sy, g: 0, f: Math.hypot(ex - sx, ey - sy) }];
    const gScore = new Map<string, number>([[cellKey(0, sx, sy), 0]]);
    const cameFrom = new Map<string, { li: number; gx: number; gy: number }>();
    const closed = new Set<string>();

    let goalNode: { li: number; gx: number; gy: number } | null = null;
    let iter = 0;
    const maxIter = 5500;

    while (open.length > 0 && iter < maxIter) {
      iter += 1;
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const cur = open.splice(bestIdx, 1)[0];
      const ck = cellKey(cur.li, cur.gx, cur.gy);
      if (closed.has(ck)) continue;
      closed.add(ck);

      if (cur.gx === ex && cur.gy === ey) {
        goalNode = { li: cur.li, gx: cur.gx, gy: cur.gy };
        break;
      }

      // Movimientos planares en la misma capa
      for (const [dx, dy, cost] of dirs) {
        const nx = cur.gx + dx;
        const ny = cur.gy + dy;
        if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) continue;
        const nk = cellKey(cur.li, nx, ny);
        if (closed.has(nk)) continue;
        const occ = occupiedByNet.get(nk);
        const isEndpoint = (nx === sx && ny === sy) || (nx === ex && ny === ey);
        if (occ && occ !== wire.netName && !isEndpoint) continue;

        const nextG = cur.g + cost;
        const prevG = gScore.get(nk);
        if (prevG === undefined || nextG < prevG) {
          gScore.set(nk, nextG);
          cameFrom.set(nk, { li: cur.li, gx: cur.gx, gy: cur.gy });
          open.push({
            li: cur.li,
            gx: nx,
            gy: ny,
            g: nextG,
            f: nextG + Math.hypot(ex - nx, ey - ny),
          });
        }
      }

      // Cambio de capa con Vía (solo 2 caras)
      if (layers.length === 2) {
        const otherLi = cur.li === 0 ? 1 : 0;
        const nk = cellKey(otherLi, cur.gx, cur.gy);
        const occ = occupiedByNet.get(nk);
        if (!closed.has(nk) && (!occ || occ === wire.netName)) {
          const viaPenalty = 6.0;
          const nextG = cur.g + viaPenalty;
          const prevG = gScore.get(nk);
          if (prevG === undefined || nextG < prevG) {
            gScore.set(nk, nextG);
            cameFrom.set(nk, { li: cur.li, gx: cur.gx, gy: cur.gy });
            open.push({
              li: otherLi,
              gx: cur.gx,
              gy: cur.gy,
              g: nextG,
              f: nextG + Math.hypot(ex - cur.gx, ey - cur.gy),
            });
          }
        }
      }
    }

    if (!goalNode) {
      failedCount += 1;
      continue;
    }

    // Reconstruir ruta
    const path: Array<{ li: number; gx: number; gy: number }> = [];
    let walk: { li: number; gx: number; gy: number } | undefined = goalNode;
    while (walk) {
      path.push(walk);
      walk = cameFrom.get(cellKey(walk.li, walk.gx, walk.gy));
    }
    path.reverse();

    // Convertir a puntos en mm exactos en extremos
    const worldPts = path.map((pt, idx) => {
      if (idx === 0) return { li: pt.li, xMm: wire.x1Mm, yMm: wire.y1Mm };
      if (idx === path.length - 1) return { li: pt.li, xMm: wire.x2Mm, yMm: wire.y2Mm };
      return { li: pt.li, xMm: r3(pt.gx * step), yMm: r3(pt.gy * step) };
    });

    // Agrupar segmentos colineales por capa e insertar vías en transiciones de capa
    let segStart = worldPts[0];
    let prevPt = worldPts[0];
    let prevDir: [number, number] | null = null;

    const commitSeg = (a: { li: number; xMm: number; yMm: number }, b: { xMm: number; yMm: number }) => {
      if (Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm) < 0.05) return;
      const resolvedWidth = useNetClasses
        ? getNetClassTrackWidthMm(wire.netName, trackWidthMm, 0.8)
        : trackWidthMm;
      const trk: PcbTrackSegment = {
        id: `auto_${Date.now().toString(36)}_${nextTracks.length}_${Math.random().toString(36).slice(2, 5)}`,
        netName: wire.netName,
        layer: layers[a.li],
        x1Mm: a.xMm,
        y1Mm: a.yMm,
        x2Mm: b.xMm,
        y2Mm: b.yMm,
        widthMm: resolvedWidth,
      };
      nextTracks.push(trk);
      markSegment(trk);
    };

    for (let i = 1; i < worldPts.length; i++) {
      const cur = worldPts[i];
      if (cur.li !== prevPt.li) {
        commitSeg(segStart, prevPt);
        const via: PcbVia = {
          id: `autovia_${Date.now().toString(36)}_${nextVias.length}`,
          netName: wire.netName,
          xMm: prevPt.xMm,
          yMm: prevPt.yMm,
          padDiameterMm: 0.8,
          drillMm: 0.4,
        };
        nextVias.push(via);
        markCircle(via.xMm, via.yMm, 0.45, wire.netName, allLayerIndices);
        segStart = cur;
        prevPt = cur;
        prevDir = null;
        continue;
      }
      const dir: [number, number] = [Math.sign(cur.xMm - prevPt.xMm), Math.sign(cur.yMm - prevPt.yMm)];
      if (prevDir && (dir[0] !== prevDir[0] || dir[1] !== prevDir[1])) {
        commitSeg(segStart, prevPt);
        segStart = prevPt;
      }
      prevDir = dir;
      prevPt = cur;
    }
    commitSeg(segStart, prevPt);
    routedCount += 1;
  }

  return {
    routedCount,
    failedCount,
    state: {
      ...doc,
      tracks: nextTracks,
      vias: nextVias,
    },
  };
}

// =============================================================================
// 6. MOTOR DRC (DESIGN RULE CHECK)
// =============================================================================
export function runPcbDrc(
  doc: PcbDocumentState,
  nets: PcbNetConnection[],
): { passed: boolean; errorCount: number; warningCount: number; violations: PcbDrcViolation[] } {
  const violations: PcbDrcViolation[] = [];
  const minClearanceMm = 0.25;
  const edgeMarginMm = 0.8;

  // 1. Pistas inválidas en Top F.Cu cuando la placa es de 1 Cara
  if (doc.board.layerCount === 1) {
    for (const t of doc.tracks) {
      if (t.layer === 'F.Cu') {
        violations.push({
          id: `drc_top_${t.id}`,
          severity: 'error',
          code: 'INVALID_TOP_LAYER',
          message: `Pista "${t.netName}" en Top (F.Cu) prohibida en modo 1 Cara (Bottom B.Cu).`,
          xMm: (t.x1Mm + t.x2Mm) / 2,
          yMm: (t.y1Mm + t.y2Mm) / 2,
          layer: 'F.Cu',
          itemIds: [t.id],
        });
      }
    }
  }

  // 2. Cortocircuitos y separación mínima entre pistas de distinta red en la misma capa
  for (let i = 0; i < doc.tracks.length; i++) {
    for (let j = i + 1; j < doc.tracks.length; j++) {
      const a = doc.tracks[i];
      const b = doc.tracks[j];
      if (a.layer !== b.layer) continue;
      if (a.netName && b.netName && a.netName === b.netName) continue;

      const centerDist = distanceBetweenSegmentsMm(
        a.x1Mm,
        a.y1Mm,
        a.x2Mm,
        a.y2Mm,
        b.x1Mm,
        b.y1Mm,
        b.x2Mm,
        b.y2Mm,
      );
      const halfWidths = (a.widthMm + b.widthMm) / 2;
      const airGap = centerDist - halfWidths;
      if (airGap <= 0) {
        violations.push({
          id: `drc_short_${a.id}_${b.id}`,
          severity: 'error',
          code: 'SHORT_CIRCUIT',
          message: `Cortocircuito en ${a.layer}: pista "${a.netName}" cruza a "${b.netName}".`,
          xMm: (a.x1Mm + a.x2Mm + b.x1Mm + b.x2Mm) / 4,
          yMm: (a.y1Mm + a.y2Mm + b.y1Mm + b.y2Mm) / 4,
          layer: a.layer,
          itemIds: [a.id, b.id],
        });
      } else if (airGap < minClearanceMm) {
        violations.push({
          id: `drc_clr_${a.id}_${b.id}`,
          severity: 'error',
          code: 'TRACK_CLEARANCE',
          message: `Separación insuficiente (${airGap.toFixed(2)} mm < ${minClearanceMm} mm) entre "${a.netName}" y "${b.netName}" en ${a.layer}.`,
          xMm: (a.x1Mm + b.x1Mm) / 2,
          yMm: (a.y1Mm + b.y1Mm) / 2,
          layer: a.layer,
          itemIds: [a.id, b.id],
        });
      }
    }
  }

  // 3. Pistas pasando demasiado cerca de pads de distinta red
  const padWorldMap = collectPlacedPadWorlds(doc.placements);
  const padNetLookup = buildPadNetLookup(nets);
  for (const [pk, pad] of padWorldMap.entries()) {
    const padNet = padNetLookup.get(pk) || `__nc_${pk}`;
    for (const t of doc.tracks) {
      if (t.netName === padNet) continue;
      const dist = Math.sqrt(distPointToSegmentSq(pad.xMm, pad.yMm, t.x1Mm, t.y1Mm, t.x2Mm, t.y2Mm));
      const airGap = dist - pad.radiusMm - t.widthMm / 2;
      if (airGap < 0.2) {
        violations.push({
          id: `drc_padclr_${pk}_${t.id}`,
          severity: 'error',
          code: 'PAD_CLEARANCE',
          message: `Pista "${t.netName}" (${t.layer}) viola separación contra pad ${pad.refDes}:${pad.pinId} (red "${padNet}").`,
          xMm: pad.xMm,
          yMm: pad.yMm,
          layer: t.layer,
          itemIds: [t.id, pad.compId],
        });
      }
    }
  }

  // 4. Componentes fuera del borde Edge.Cuts
  const bSpec: PcbBoardSpec = doc.board;
  for (const p of doc.placements) {
    for (const pad of p.footprint.pads) {
      const world = getPcbPadWorldPositionMm(p, pad);
      const r = Math.max(pad.padWidthMm, pad.padHeightMm) / 2;
      if (
        world.xMm - r < 0 ||
        world.yMm - r < 0 ||
        world.xMm + r > bSpec.widthMm ||
        world.yMm + r > bSpec.heightMm
      ) {
        violations.push({
          id: `drc_oob_${p.instanceId}_${pad.pinId}`,
          severity: 'error',
          code: 'OUT_OF_BOARD',
          message: `El pad ${p.refDes}:${pad.pinId} sobresale fuera del borde de placa (${bSpec.widthMm}×${bSpec.heightMm} mm).`,
          xMm: world.xMm,
          yMm: world.yMm,
          layer: 'Edge.Cuts',
          itemIds: [p.instanceId],
        });
        break;
      } else if (
        world.xMm - r < edgeMarginMm ||
        world.yMm - r < edgeMarginMm ||
        world.xMm + r > bSpec.widthMm - edgeMarginMm ||
        world.yMm + r > bSpec.heightMm - edgeMarginMm
      ) {
        violations.push({
          id: `drc_edge_${p.instanceId}_${pad.pinId}`,
          severity: 'warning',
          code: 'EDGE_CLEARANCE',
          message: `Pad ${p.refDes}:${pad.pinId} muy cercano (< ${edgeMarginMm} mm) al corte Edge.Cuts.`,
          xMm: world.xMm,
          yMm: world.yMm,
          layer: 'Edge.Cuts',
          itemIds: [p.instanceId],
        });
        break;
      }
    }
  }

  // 5. Redes pendientes sin rutear (Ratsnest pendiente)
  const unrouted = computePcbRatsnest(doc, nets);
  const groupedUnrouted = new Set<string>();
  for (const r of unrouted) {
    if (groupedUnrouted.has(r.netName)) continue;
    groupedUnrouted.add(r.netName);
    violations.push({
      id: `drc_unrouted_${r.netName}`,
      severity: 'error',
      code: 'UNROUTED_NET',
      message: `Red sin rutear completa: "${r.netName}" (${r.fromCompId === r.toCompId ? r.fromPinId : 'pads desconectados'}).`,
      xMm: (r.x1Mm + r.x2Mm) / 2,
      yMm: (r.y1Mm + r.y2Mm) / 2,
      layer: 'B.Cu',
    });
  }

  const errorCount = violations.filter((v) => v.severity === 'error').length;
  const warningCount = violations.filter((v) => v.severity === 'warning').length;
  return {
    passed: errorCount === 0,
    errorCount,
    warningCount,
    violations,
  };
}

// =============================================================================
// 7. AGUJEROS DE MONTAJE M3, SERIGRAFÍA LIBRE E HISTORIAL UNDO/REDO PCB
// =============================================================================
export function addMountingHole(
  doc: PcbDocumentState,
  xMm: number,
  yMm: number,
  drillMm = 3.2,
  padDiameterMm = 6.0,
  label = 'M3',
): PcbDocumentState {
  const existing = doc.mountingHoles || [];
  const hole: PcbMountingHole = {
    id: `mh_${Date.now().toString(36)}_${existing.length + 1}_${Math.random().toString(36).slice(2, 5)}`,
    xMm: r3(xMm),
    yMm: r3(yMm),
    drillMm,
    padDiameterMm,
    label,
  };
  return {
    ...doc,
    mountingHoles: [...existing, hole],
  };
}

export function addCornerMountingHolesM3(doc: PcbDocumentState, insetMm = 4.0): PcbDocumentState {
  const w = doc.board.widthMm;
  const h = doc.board.heightMm;
  const m = Math.max(3.5, Math.min(insetMm, Math.min(w, h) / 4));
  const corners: Array<[number, number, string]> = [
    [m, m, 'H1'],
    [w - m, m, 'H2'],
    [w - m, h - m, 'H3'],
    [m, h - m, 'H4'],
  ];
  let next = doc;
  for (const [cx, cy, lbl] of corners) {
    const already = (next.mountingHoles || []).some((mh) => Math.hypot(mh.xMm - cx, mh.yMm - cy) < 2.0);
    if (!already) {
      next = addMountingHole(next, cx, cy, 3.2, 6.0, lbl);
    }
  }
  return next;
}

export function addSilkscreenText(
  doc: PcbDocumentState,
  xMm: number,
  yMm: number,
  text: string,
): PcbDocumentState {
  const clean = text.trim().slice(0, 36);
  if (!clean) return doc;
  const item: PcbSilkscreenItem = {
    id: `silk_${Date.now().toString(36)}_${doc.silkscreen.length + 1}`,
    layer: 'F.SilkS',
    kind: 'text',
    xMm: r3(xMm),
    yMm: r3(yMm),
    text: clean,
  };
  return {
    ...doc,
    silkscreen: [...doc.silkscreen, item],
  };
}

export interface PcbHistoryState {
  undoStack: PcbDocumentState[];
  redoStack: PcbDocumentState[];
}

function clonePcbDoc(doc: PcbDocumentState): PcbDocumentState {
  return JSON.parse(JSON.stringify(doc)) as PcbDocumentState;
}

export function createPcbHistoryState(): PcbHistoryState {
  return { undoStack: [], redoStack: [] };
}

export function pushPcbHistorySnapshot(
  history: PcbHistoryState,
  current: PcbDocumentState,
  maxSteps = 40,
): PcbHistoryState {
  return {
    undoStack: [...history.undoStack.slice(-(maxSteps - 1)), clonePcbDoc(current)],
    redoStack: [],
  };
}

export function undoPcbHistory(
  history: PcbHistoryState,
  current: PcbDocumentState,
): { history: PcbHistoryState; state: PcbDocumentState | null } {
  if (history.undoStack.length === 0) return { history, state: null };
  const prev = history.undoStack[history.undoStack.length - 1];
  return {
    history: {
      undoStack: history.undoStack.slice(0, -1),
      redoStack: [...history.redoStack, clonePcbDoc(current)],
    },
    state: clonePcbDoc(prev),
  };
}

export function redoPcbHistory(
  history: PcbHistoryState,
  current: PcbDocumentState,
): { history: PcbHistoryState; state: PcbDocumentState | null } {
  if (history.redoStack.length === 0) return { history, state: null };
  const next = history.redoStack[history.redoStack.length - 1];
  return {
    history: {
      undoStack: [...history.undoStack, clonePcbDoc(current)],
      redoStack: history.redoStack.slice(0, -1),
    },
    state: clonePcbDoc(next),
  };
}
