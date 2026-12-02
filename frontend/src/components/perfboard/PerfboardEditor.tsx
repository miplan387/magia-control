import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  IconButton,
  ListSubheader,
  MenuItem,
  Select,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import NearMeRoundedIcon from '@mui/icons-material/NearMeRounded';
import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded';
import LinearScaleRoundedIcon from '@mui/icons-material/LinearScaleRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import RotateRightRoundedIcon from '@mui/icons-material/RotateRightRounded';
import FlipRoundedIcon from '@mui/icons-material/FlipRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded';
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import type {
  CircuitWire,
  ElectronicComponentDef,
  PlacedComponent,
} from '../../lib/electronicComponentsCatalog';
import type {
  PcbDocumentState,
  PcbSolderMaskColor,
  PcbSurfaceFinish,
} from '../../lib/pcb/pcbTypes';
import {
  PERFBOARD_CATALOG,
  PERFBOARD_PITCH_MM,
  getColNumberLabel,
  getPerfboardSpecById,
  getRowLabel,
  gridToMm,
  type PerfboardBoardSpec,
} from '../../lib/perfboard/perfboardCatalog';
import {
  computePerfboardRatsnest,
  detectPerfboardShorts,
  getPinCoordinates,
  importPerfboardFromSchematic,
  mirrorColForView,
  perfboardToPcb3DState,
  rotatePinOffset,
  type PerfboardComponent,
  type PerfboardDocumentState,
  type PerfboardPinWorld,
  type PerfboardViewSide,
  type PerfboardWire,
} from '../../lib/perfboard/perfboardEngine';

const Pcb3DViewerModal = lazy(() =>
  import('../pcb/Pcb3DViewerModal').then((m) => ({
    default: m.Pcb3DViewerModal as React.ComponentType<{
      open: boolean;
      onClose: () => void;
      pcbState: PcbDocumentState;
      onChangeBoardAppearance: (patch: {
        solderMask?: PcbSolderMaskColor;
        finish?: PcbSurfaceFinish;
      }) => void;
      onNotify?: (msg: string) => void;
      perfboardData?: PerfboardDocumentState;
    }>,
  })),
);

export type PerfboardToolMode = 'move' | 'enamel_wire' | 'solder_bridge' | 'eraser';

export interface PerfboardEditorProps {
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  perfboardState: PerfboardDocumentState;
  onChangePerfboardState: (next: PerfboardDocumentState) => void;
  projectName?: string;
  isCanvasLight?: boolean;
  onNotify?: (msg: string) => void;
}

const PX_PER_MM = 10;
const BOARD_FRAME_PAD = 36;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getComponentPinBoundsInView(
  comp: PerfboardComponent,
  viewSide: PerfboardViewSide,
  spec: PerfboardBoardSpec,
): {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
  pins: PerfboardPinWorld[];
} {
  const pins = getPinCoordinates(comp, viewSide, spec.cols, spec);
  if (pins.length === 0) {
    const vc = mirrorColForView(comp.col, viewSide, spec.cols);
    return { minCol: vc, maxCol: vc, minRow: comp.row, maxRow: comp.row, pins };
  }
  let minCol = Infinity;
  let maxCol = -Infinity;
  let minRow = Infinity;
  let maxRow = -Infinity;
  for (const p of pins) {
    if (p.viewCol < minCol) minCol = p.viewCol;
    if (p.viewCol > maxCol) maxCol = p.viewCol;
    if (p.viewRow < minRow) minRow = p.viewRow;
    if (p.viewRow > maxRow) maxRow = p.viewRow;
  }
  return { minCol, maxCol, minRow, maxRow, pins };
}

function clampCompToBoard(
  comp: PerfboardComponent,
  targetCol: number,
  targetRow: number,
  rotation: 0 | 90 | 180 | 270,
  spec: PerfboardBoardSpec,
): { col: number; row: number } {
  let minC = 0;
  let maxC = 0;
  let minR = 0;
  let maxR = 0;
  if (comp.pins.length > 0) {
    minC = Infinity;
    maxC = -Infinity;
    minR = Infinity;
    maxR = -Infinity;
    for (const pin of comp.pins) {
      const r = rotatePinOffset(pin.dCol, pin.dRow, rotation);
      if (r.dCol < minC) minC = r.dCol;
      if (r.dCol > maxC) maxC = r.dCol;
      if (r.dRow < minR) minR = r.dRow;
      if (r.dRow > maxR) maxR = r.dRow;
    }
  }
  const minAllowedCol = Math.max(0, -minC);
  const maxAllowedCol = Math.max(minAllowedCol, spec.cols - 1 - maxC);
  const minAllowedRow = Math.max(0, -minR);
  const maxAllowedRow = Math.max(minAllowedRow, spec.rows - 1 - maxR);

  return {
    col: Math.max(minAllowedCol, Math.min(maxAllowedCol, Math.round(targetCol))),
    row: Math.max(minAllowedRow, Math.min(maxAllowedRow, Math.round(targetRow))),
  };
}

interface ComponentVisualStyle {
  kind: 'resistor' | 'led' | 'capacitor' | 'transistor' | 'ic' | 'mcu' | 'connector' | 'generic';
  fill: string;
  stroke: string;
  textColor: string;
}

function resolveComponentVisualStyle(
  comp: PerfboardComponent,
  def: ElectronicComponentDef | undefined,
): ComponentVisualStyle {
  const idLower = `${comp.defId} ${comp.reference} ${def?.name ?? ''}`.toLowerCase();
  const cat = def?.category ?? '';

  if (cat === 'MCU' || idLower.includes('esp32') || idLower.includes('arduino') || idLower.includes('uno') || idLower.includes('nano')) {
    return { kind: 'mcu', fill: '#1E293B', stroke: '#38BDF8', textColor: '#F8FAFC' };
  }
  if (idLower.includes('resistor') || comp.reference.startsWith('R')) {
    return { kind: 'resistor', fill: '#E7C896', stroke: '#92400E', textColor: '#451A03' };
  }
  if (idLower.includes('led') || comp.reference.startsWith('D') && idLower.includes('led')) {
    return {
      kind: 'led',
      fill: def?.accentColor || '#EF4444',
      stroke: '#FCA5A5',
      textColor: '#FFFFFF',
    };
  }
  if (idLower.includes('cap') || comp.reference.startsWith('C')) {
    return { kind: 'capacitor', fill: '#1D4ED8', stroke: '#93C5FD', textColor: '#EFF6FF' };
  }
  if (idLower.includes('transistor') || idLower.includes('npn') || idLower.includes('pnp') || idLower.includes('mosfet') || comp.reference.startsWith('Q')) {
    return { kind: 'transistor', fill: '#1F2937', stroke: '#9CA3AF', textColor: '#F9FAFB' };
  }
  if (cat === 'DIGITAL_IC' || idLower.includes('ic') || idLower.includes('555') || idLower.includes('opamp') || idLower.includes('dip') || comp.reference.startsWith('U')) {
    return { kind: 'ic', fill: '#111827', stroke: '#94A3B8', textColor: '#F1F5F9' };
  }
  if (cat === 'POWER' || idLower.includes('header') || idLower.includes('terminal') || idLower.includes('conn') || comp.reference.startsWith('J')) {
    return { kind: 'connector', fill: '#0369A1', stroke: '#7DD3FC', textColor: '#F0F9FF' };
  }
  return {
    kind: 'generic',
    fill: def?.accentColor ? `${def.accentColor}CC` : '#334155',
    stroke: '#CBD5E1',
    textColor: '#F8FAFC',
  };
}

function buildPrintableFaceSvg(params: {
  spec: PerfboardBoardSpec;
  state: PerfboardDocumentState;
  catalogMap: Map<string, ElectronicComponentDef>;
  viewSide: PerfboardViewSide;
}): string {
  const { spec, state, catalogMap, viewSide } = params;
  const boardW = spec.widthMm * PX_PER_MM;
  const boardH = spec.heightMm * PX_PER_MM;
  const totalW = boardW + BOARD_FRAME_PAD * 2;
  const totalH = boardH + BOARD_FRAME_PAD * 2;
  const ox = BOARD_FRAME_PAD;
  const oy = BOARD_FRAME_PAD;

  const isFr4 = spec.material === 'fr4_green';
  const isBottom = viewSide === 'bottom';
  const boardFill = isFr4 ? '#166534' : isBottom ? '#8B5A2B' : '#C99559';
  const boardStroke = isFr4 ? '#0B3D1E' : '#5C3A1B';

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="100%" style="max-height:480px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">`,
  );

  // Sustrato
  parts.push(
    `<rect x="${ox}" y="${oy}" width="${boardW}" height="${boardH}" rx="8" fill="${boardFill}" stroke="${boardStroke}" stroke-width="2.5" />`,
  );

  // Coordenadas en bordes
  for (let viewCol = 0; viewCol < spec.cols; viewCol += 1) {
    const logicalCol = mirrorColForView(viewCol, viewSide, spec.cols);
    const pos = gridToMm(viewCol, 0, spec);
    const x = ox + pos.xMm * PX_PER_MM;
    const label = escapeHtml(getColNumberLabel(logicalCol));
    parts.push(
      `<text x="${x}" y="${oy - 10}" text-anchor="middle" font-size="9" font-family="monospace" font-weight="700" fill="#334155">${label}</text>`,
      `<text x="${x}" y="${oy + boardH + 17}" text-anchor="middle" font-size="9" font-family="monospace" font-weight="700" fill="#334155">${label}</text>`,
    );
  }
  for (let row = 0; row < spec.rows; row += 1) {
    const pos = gridToMm(0, row, spec);
    const y = oy + pos.yMm * PX_PER_MM + 3;
    const label = escapeHtml(getRowLabel(row));
    parts.push(
      `<text x="${ox - 12}" y="${y}" text-anchor="middle" font-size="9" font-family="monospace" font-weight="700" fill="#334155">${label}</text>`,
      `<text x="${ox + boardW + 14}" y="${y}" text-anchor="middle" font-size="9" font-family="monospace" font-weight="700" fill="#334155">${label}</text>`,
    );
  }

  // Agujeros y pads
  for (let r = 0; r < spec.rows; r += 1) {
    for (let c = 0; c < spec.cols; c += 1) {
      const pos = gridToMm(c, r, spec);
      const cx = ox + pos.xMm * PX_PER_MM;
      const cy = oy + pos.yMm * PX_PER_MM;
      if (isFr4) {
        parts.push(
          `<circle cx="${cx}" cy="${cy}" r="8.2" fill="#EAB308" stroke="#A16207" stroke-width="0.9" />`,
          `<circle cx="${cx}" cy="${cy}" r="4.1" fill="#0F172A" />`,
        );
      } else if (isBottom) {
        parts.push(
          `<circle cx="${cx}" cy="${cy}" r="8.4" fill="#C87D32" stroke="#9A5B1E" stroke-width="0.9" />`,
          `<circle cx="${cx}" cy="${cy}" r="4.1" fill="#1C1917" />`,
        );
      } else {
        parts.push(`<circle cx="${cx}" cy="${cy}" r="4.2" fill="#1C1917" stroke="#78350F" stroke-width="0.6" />`);
      }
    }
  }

  // Componentes (sólidos en top, silueta rayos X en bottom)
  for (const comp of state.components) {
    const def = catalogMap.get(comp.defId);
    const style = resolveComponentVisualStyle(comp, def);
    const bounds = getComponentPinBoundsInView(comp, viewSide, spec);
    const pMin = gridToMm(bounds.minCol, bounds.minRow, spec);
    const pMax = gridToMm(bounds.maxCol, bounds.maxRow, spec);
    const bx = ox + pMin.xMm * PX_PER_MM - 10;
    const by = oy + pMin.yMm * PX_PER_MM - 10;
    const bw = Math.max(20, (pMax.xMm - pMin.xMm) * PX_PER_MM + 20);
    const bh = Math.max(20, (pMax.yMm - pMin.yMm) * PX_PER_MM + 20);

    if (!isBottom) {
      parts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1.6" />`,
        `<text x="${bx + bw / 2}" y="${by + bh / 2 - 1}" text-anchor="middle" font-size="10" font-family="sans-serif" font-weight="800" fill="${style.textColor}">${escapeHtml(comp.reference)}</text>`,
      );
      if (comp.value) {
        parts.push(
          `<text x="${bx + bw / 2}" y="${by + bh / 2 + 10}" text-anchor="middle" font-size="8" font-family="monospace" fill="${style.textColor}">${escapeHtml(comp.value)}</text>`,
        );
      }
      for (const pin of bounds.pins) {
        const px = ox + pin.xMm * PX_PER_MM;
        const py = oy + pin.yMm * PX_PER_MM;
        parts.push(
          `<circle cx="${px}" cy="${py}" r="5.5" fill="#F8FAFC" stroke="#0F172A" stroke-width="1" />`,
          `<text x="${px}" y="${py + 2.8}" text-anchor="middle" font-size="6.5" font-family="monospace" font-weight="800" fill="#0F172A">${escapeHtml(String(pin.pinNumber))}</text>`,
        );
      }
    } else {
      parts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="none" stroke="#F8FAFC" stroke-dasharray="4 3" stroke-width="1.3" opacity="0.45" />`,
        `<text x="${bx + bw / 2}" y="${by + 11}" text-anchor="middle" font-size="8.5" font-family="monospace" font-weight="700" fill="#F8FAFC" opacity="0.55">${escapeHtml(comp.reference)}</text>`,
      );
    }
  }

  // En vista inferior: cables + gotas de soldadura + etiquetas de pin
  if (isBottom) {
    for (const w of state.wires) {
      const c1 = mirrorColForView(w.fromCol, 'bottom', spec.cols);
      const c2 = mirrorColForView(w.toCol, 'bottom', spec.cols);
      const p1 = gridToMm(c1, w.fromRow, spec);
      const p2 = gridToMm(c2, w.toRow, spec);
      const x1 = ox + p1.xMm * PX_PER_MM;
      const y1 = oy + p1.yMm * PX_PER_MM;
      const x2 = ox + p2.xMm * PX_PER_MM;
      const y2 = oy + p2.yMm * PX_PER_MM;
      if (w.type === 'solder_bridge') {
        parts.push(
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94A3B8" stroke-width="9" stroke-linecap="round" />`,
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#F1F5F9" stroke-width="4.5" stroke-linecap="round" />`,
        );
      } else {
        parts.push(
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#D97706" stroke-width="4.4" stroke-linecap="round" />`,
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#FDE68A" stroke-width="1.5" stroke-linecap="round" />`,
        );
      }
    }

    for (const comp of state.components) {
      const pins = getPinCoordinates(comp, 'bottom', spec.cols, spec);
      for (const pin of pins) {
        const px = ox + pin.xMm * PX_PER_MM;
        const py = oy + pin.yMm * PX_PER_MM;
        parts.push(
          `<circle cx="${px}" cy="${py}" r="8.6" fill="#CBD5E1" stroke="#475569" stroke-width="1.1" />`,
          `<circle cx="${px}" cy="${py}" r="3.4" fill="#0F172A" />`,
          `<text x="${px}" y="${py - 10}" text-anchor="middle" font-size="6.8" font-family="monospace" font-weight="800" fill="#FEF08A">${escapeHtml(`${pin.pinNumber}:${pin.pinLabel}`)}</text>`,
        );
      }
    }
  }

  parts.push('</svg>');
  return parts.join('');
}

export const PerfboardEditor: React.FC<PerfboardEditorProps> = ({
  components,
  wires,
  catalogMap,
  perfboardState,
  onChangePerfboardState,
  projectName = 'Proyecto Perfboard',
  isCanvasLight = false,
  onNotify,
}) => {
  const spec = useMemo(
    () => getPerfboardSpecById(perfboardState.boardId),
    [perfboardState.boardId],
  );

  const [viewSide, setViewSide] = useState<PerfboardViewSide>('top');
  const [tool, setTool] = useState<PerfboardToolMode>('move');
  const [xrayOpacity, setXrayOpacity] = useState<number>(38);
  const [showRatsnest, setShowRatsnest] = useState<boolean>(true);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [wireStartPad, setWireStartPad] = useState<{ viewCol: number; row: number } | null>(null);
  const [hoverPad, setHoverPad] = useState<{ viewCol: number; row: number } | null>(null);
  const [hoveredWireId, setHoveredWireId] = useState<string | null>(null);
  const [viewer3DOpen, setViewer3DOpen] = useState<boolean>(false);

  // Zoom y Pan
  const [zoom, setZoom] = useState<number>(1.05);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);
  const compDragRef = useRef<{
    instanceId: string;
    startViewCol: number;
    startRow: number;
    origCol: number;
    origRow: number;
  } | null>(null);

  const fr4Specs = useMemo(
    () => PERFBOARD_CATALOG.filter((b) => b.material === 'fr4_green'),
    [],
  );
  const bakeliteSpecs = useMemo(
    () => PERFBOARD_CATALOG.filter((b) => b.material === 'bakelite_brown'),
    [],
  );

  const ratsnestEdges = useMemo(
    () => computePerfboardRatsnest(perfboardState),
    [perfboardState],
  );
  const shortAlerts = useMemo(
    () => detectPerfboardShorts(perfboardState),
    [perfboardState],
  );

  const shortedWireIds = useMemo(() => {
    const s = new Set<string>();
    for (const a of shortAlerts) {
      for (const wid of a.wireIds) s.add(wid);
    }
    return s;
  }, [shortAlerts]);

  const pinLookupByViewCoord = useMemo(() => {
    const map = new Map<string, PerfboardPinWorld>();
    for (const comp of perfboardState.components) {
      const pins = getPinCoordinates(comp, viewSide, spec.cols, spec);
      for (const p of pins) {
        map.set(`${p.viewCol},${p.viewRow}`, p);
      }
    }
    return map;
  }, [perfboardState.components, viewSide, spec]);

  const pcb3DState = useMemo(
    () => (viewer3DOpen ? perfboardToPcb3DState(perfboardState, catalogMap) : null),
    [viewer3DOpen, perfboardState, catalogMap],
  );

  const enamelCount = useMemo(
    () => perfboardState.wires.filter((w) => w.type === 'enamel_wire').length,
    [perfboardState.wires],
  );
  const solderBridgeCount = useMemo(
    () => perfboardState.wires.filter((w) => w.type === 'solder_bridge').length,
    [perfboardState.wires],
  );

  const boardW = spec.widthMm * PX_PER_MM;
  const boardH = spec.heightMm * PX_PER_MM;
  const totalW = boardW + BOARD_FRAME_PAD * 2;
  const totalH = boardH + BOARD_FRAME_PAD * 2;

  const handleBoardChange = useCallback(
    (nextBoardId: string) => {
      const nextSpec = getPerfboardSpecById(nextBoardId);
      const nextComponents = perfboardState.components.map((comp) => {
        const clamped = clampCompToBoard(comp, comp.col, comp.row, comp.rotation, nextSpec);
        return { ...comp, col: clamped.col, row: clamped.row };
      });
      const nextWires = perfboardState.wires.filter(
        (w) =>
          w.fromCol >= 0 &&
          w.fromCol < nextSpec.cols &&
          w.fromRow >= 0 &&
          w.fromRow < nextSpec.rows &&
          w.toCol >= 0 &&
          w.toCol < nextSpec.cols &&
          w.toRow >= 0 &&
          w.toRow < nextSpec.rows,
      );
      onChangePerfboardState({
        boardId: nextSpec.id,
        components: nextComponents,
        wires: nextWires,
      });
      setWireStartPad(null);
      onNotify?.(`Placa cambiada a ${nextSpec.name}`);
    },
    [perfboardState, onChangePerfboardState, onNotify],
  );

  const handleRotateSelected = useCallback(() => {
    if (!selectedCompId) return;
    const nextComponents = perfboardState.components.map((comp) => {
      if (comp.instanceId !== selectedCompId) return comp;
      const nextRot = (((comp.rotation + 90) % 360) as 0 | 90 | 180 | 270);
      const clamped = clampCompToBoard(comp, comp.col, comp.row, nextRot, spec);
      return { ...comp, rotation: nextRot, col: clamped.col, row: clamped.row };
    });
    onChangePerfboardState({ ...perfboardState, components: nextComponents });
  }, [selectedCompId, perfboardState, spec, onChangePerfboardState]);

  const handleImportFromSchematic = useCallback(() => {
    const imported = importPerfboardFromSchematic({
      components,
      wires,
      catalogMap,
      boardId: perfboardState.boardId,
      existingState: perfboardState,
    });
    onChangePerfboardState(imported);
    onNotify?.(
      `Importados ${imported.components.length} componentes desde el esquemático a ${spec.name}.`,
    );
  }, [components, wires, catalogMap, perfboardState, onChangePerfboardState, onNotify, spec.name]);

  // Atajos de teclado: R para rotar, Escape para cancelar cable
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if ((e.key === 'r' || e.key === 'R') && selectedCompId && tool === 'move') {
        e.preventDefault();
        handleRotateSelected();
      } else if (e.key === 'Escape') {
        setWireStartPad(null);
        setSelectedCompId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCompId, tool, handleRotateSelected]);

  const clientToGrid = useCallback(
    (clientX: number, clientY: number): { viewCol: number; row: number } | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const svgX = ((clientX - rect.left) / rect.width) * totalW;
      const svgY = ((clientY - rect.top) / rect.height) * totalH;
      const xMm = (svgX - BOARD_FRAME_PAD) / PX_PER_MM;
      const yMm = (svgY - BOARD_FRAME_PAD) / PX_PER_MM;
      const rawCol = Math.round((xMm - spec.marginXMm) / PERFBOARD_PITCH_MM);
      const rawRow = Math.round((yMm - spec.marginYMm) / PERFBOARD_PITCH_MM);
      const viewCol = Math.max(0, Math.min(spec.cols - 1, rawCol));
      const row = Math.max(0, Math.min(spec.rows - 1, rawRow));
      return { viewCol, row };
    },
    [spec, totalW, totalH],
  );

  const handlePadClick = useCallback(
    (viewCol: number, row: number) => {
      if (tool !== 'enamel_wire' && tool !== 'solder_bridge') return;

      if (!wireStartPad) {
        setWireStartPad({ viewCol, row });
        return;
      }
      if (wireStartPad.viewCol === viewCol && wireStartPad.row === row) {
        setWireStartPad(null);
        return;
      }

      // Convertir coordenadas de vista (espejadas en bottom) a coordenadas lógicas topCol
      const fromCol = mirrorColForView(wireStartPad.viewCol, viewSide, spec.cols);
      const fromRow = wireStartPad.row;
      const toCol = mirrorColForView(viewCol, viewSide, spec.cols);
      const toRow = row;

      const startPin = pinLookupByViewCoord.get(`${wireStartPad.viewCol},${wireStartPad.row}`);
      const endPin = pinLookupByViewCoord.get(`${viewCol},${row}`);
      const inferredNet = startPin?.netName ?? endPin?.netName;

      const newWire: PerfboardWire = {
        id: `pw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: tool,
        fromCol,
        fromRow,
        toCol,
        toRow,
        netName: inferredNet,
      };

      onChangePerfboardState({
        ...perfboardState,
        wires: [...perfboardState.wires, newWire],
      });
      setWireStartPad(null);
    },
    [tool, wireStartPad, viewSide, spec.cols, pinLookupByViewCoord, perfboardState, onChangePerfboardState],
  );

  const handleDeleteWire = useCallback(
    (wireId: string) => {
      onChangePerfboardState({
        ...perfboardState,
        wires: perfboardState.wires.filter((w) => w.id !== wireId),
      });
    },
    [perfboardState, onChangePerfboardState],
  );

  const handleComponentMouseDown = useCallback(
    (e: React.MouseEvent, comp: PerfboardComponent) => {
      if (tool !== 'move' || viewSide !== 'top') return;
      e.stopPropagation();
      setSelectedCompId(comp.instanceId);
      const cell = clientToGrid(e.clientX, e.clientY);
      if (!cell) return;
      compDragRef.current = {
        instanceId: comp.instanceId,
        startViewCol: cell.viewCol,
        startRow: cell.row,
        origCol: comp.col,
        origRow: comp.row,
      };
    },
    [tool, viewSide, clientToGrid],
  );

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Pan con botón central o arrastrando fondo en modo mover
      if (e.button === 1 || (e.button === 0 && tool === 'move' && !compDragRef.current)) {
        panDragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origPanX: pan.x,
          origPanY: pan.y,
        };
      }
    },
    [tool, pan],
  );

  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (compDragRef.current) {
        const cell = clientToGrid(e.clientX, e.clientY);
        if (!cell) return;
        const drag = compDragRef.current;
        const dCol = cell.viewCol - drag.startViewCol;
        const dRow = cell.row - drag.startRow;
        const target = perfboardState.components.find((c) => c.instanceId === drag.instanceId);
        if (!target) return;
        const clamped = clampCompToBoard(
          target,
          drag.origCol + dCol,
          drag.origRow + dRow,
          target.rotation,
          spec,
        );
        if (clamped.col !== target.col || clamped.row !== target.row) {
          onChangePerfboardState({
            ...perfboardState,
            components: perfboardState.components.map((c) =>
              c.instanceId === drag.instanceId
                ? { ...c, col: clamped.col, row: clamped.row }
                : c,
            ),
          });
        }
        return;
      }

      if (panDragRef.current) {
        const dx = e.clientX - panDragRef.current.startX;
        const dy = e.clientY - panDragRef.current.startY;
        setPan({
          x: panDragRef.current.origPanX + dx,
          y: panDragRef.current.origPanY + dy,
        });
        return;
      }

      if (tool === 'enamel_wire' || tool === 'solder_bridge') {
        const cell = clientToGrid(e.clientX, e.clientY);
        setHoverPad(cell);
      }
    },
    [clientToGrid, perfboardState, spec, onChangePerfboardState, tool],
  );

  const handleCanvasMouseUp = useCallback(() => {
    compDragRef.current = null;
    panDragRef.current = null;
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      setZoom((prev) => Math.max(0.45, Math.min(3.2, Number((prev * factor).toFixed(3)))));
    }
  }, []);

  const handleExportAssemblyGuide = useCallback(() => {
    const win = window.open('', '_blank');
    if (!win) {
      onNotify?.('No se pudo abrir la ventana de impresión (verifica el bloqueador de ventanas emergentes).');
      return;
    }

    const topSvg = buildPrintableFaceSvg({
      spec,
      state: perfboardState,
      catalogMap,
      viewSide: 'top',
    });
    const bottomSvg = buildPrintableFaceSvg({
      spec,
      state: perfboardState,
      catalogMap,
      viewSide: 'bottom',
    });

    const rowsHtml = perfboardState.components
      .map((comp) => {
        const def = catalogMap.get(comp.defId);
        const coord = `${getRowLabel(comp.row)}${getColNumberLabel(comp.col)}`;
        const pinsSummary = comp.pins.map((p) => `${p.pinNumber}:${p.pinLabel}`).join(', ');
        return `<tr>
          <td><strong>${escapeHtml(comp.reference)}</strong></td>
          <td>${escapeHtml(def?.name || comp.label)}</td>
          <td>${escapeHtml(comp.value || '—')}</td>
          <td><code>${escapeHtml(coord)}</code></td>
          <td>${comp.rotation}°</td>
          <td><small>${escapeHtml(pinsSummary)}</small></td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Guía de Montaje Perfboard — ${escapeHtml(projectName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 20px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 16px; }
    .header h1 { margin: 0; font-size: 20px; }
    .meta { font-size: 12px; color: #475569; margin-top: 4px; }
    .print-btn { padding: 8px 16px; background: #0f766e; color: #fff; border: none; border-radius: 6px; font-weight: 700; cursor: pointer; }
    .faces { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 18px; }
    .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .card h2 { margin: 0 0 8px 0; font-size: 14px; color: #0f172a; }
    .mirror-note { font-size: 11px; color: #92400e; background: #fef3c7; border: 1px solid #f59e0b; padding: 4px 8px; border-radius: 6px; margin-bottom: 8px; font-weight: 600; }
    .legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; margin-bottom: 16px; padding: 10px; background: #f1f5f9; border-radius: 8px; }
    .swatch { display: inline-block; width: 18px; height: 6px; border-radius: 3px; vertical-align: middle; margin-right: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #e2e8f0; }
    @media (max-width: 900px) { .faces { grid-template-columns: 1fr; } }
    @media print { .print-btn { display: none; } body { margin: 8mm; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Guía de Montaje en Placa Perforada — ${escapeHtml(projectName)}</h1>
      <div class="meta">Placa: ${escapeHtml(spec.name)} (${spec.widthMm}×${spec.heightMm} mm · Paso 2.54 mm · ${spec.cols}×${spec.rows} perforaciones) · Componentes: ${perfboardState.components.length} · Alambres esmaltados: ${enamelCount} · Puentes de estaño: ${solderBridgeCount}</div>
    </div>
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar PDF</button>
  </div>

  <div class="faces">
    <div class="card">
      <h2>1. Vista Superior (Cara de Componentes)</h2>
      ${topSvg}
    </div>
    <div class="card">
      <h2>2. Vista Inferior en Espejo (Cara de Soldaduras)</h2>
      <div class="mirror-note">⚡ Placa volteada horizontalmente (espejo): las columnas se leen de derecha a izquierda para soldar directamente.</div>
      ${bottomSvg}
    </div>
  </div>

  <div class="legend">
    <span><span class="swatch" style="background:#D97706;"></span><strong>Alambre esmaltado</strong> (aislado, permite cruces)</span>
    <span><span class="swatch" style="background:#94A3B8;height:8px;"></span><strong>Puente de estaño</strong> (desnudo, no cruzar redes)</span>
    <span><strong>Numeración en cara inferior:</strong> <code>Pin:Señal</code> sobre cada pad soldado</span>
  </div>

  <h2 style="font-size:14px;margin:0 0 8px 0;">Tabla de Componentes</h2>
  <table>
    <thead>
      <tr>
        <th>Ref</th>
        <th>Componente</th>
        <th>Valor</th>
        <th>Origen</th>
        <th>Rotación</th>
        <th>Pines</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Sin componentes colocados.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  }, [spec, perfboardState, catalogMap, projectName, enamelCount, solderBridgeCount, onNotify]);

  const isFr4 = spec.material === 'fr4_green';
  const isBottom = viewSide === 'bottom';
  const boardFill = isFr4 ? '#166534' : isBottom ? '#8B5A2B' : '#C99559';
  const boardEdge = isFr4 ? '#0B3D1E' : '#6B4220';

  const toolbarBtnSx = {
    minWidth: 0,
    px: 0.9,
    py: 0.3,
    fontSize: '0.71rem',
    fontWeight: 700,
    textTransform: 'none' as const,
    backgroundColor: 'rgba(30, 41, 59, 0.88)',
    color: '#E2E8F0',
    border: '1px solid rgba(51, 65, 85, 0.85)',
    borderRadius: 1.25,
    '&:hover': {
      backgroundColor: 'rgba(51, 65, 85, 0.95)',
      borderColor: 'rgba(100, 116, 139, 0.95)',
    },
  };

  return (
    <Box
      sx={{
        flexGrow: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: isCanvasLight ? '#F1F5F9' : '#06151E',
        overflow: 'hidden',
      }}
    >
      {/* BARRA SUPERIOR LIMPIA Y COMPACTA */}
      <Box
        sx={{
          px: 1.25,
          py: 0.65,
          backgroundColor: 'rgba(11, 22, 36, 0.97)',
          borderBottom: '1px solid rgba(51, 65, 85, 0.85)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 0.8,
          flexShrink: 0,
        }}
      >
        {/* Selector de Tipo y Tamaño de Placa */}
        <FormControl size="small" sx={{ minWidth: 210 }}>
          <Select
            value={spec.id}
            onChange={(e) => handleBoardChange(String(e.target.value))}
            sx={{
              height: 30,
              fontSize: '0.73rem',
              fontWeight: 700,
              color: '#F8FAFC',
              backgroundColor: 'rgba(30, 41, 59, 0.9)',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(71, 85, 105, 0.85)' },
              '& .MuiSvgIcon-root': { color: '#94A3B8' },
            }}
          >
            <ListSubheader sx={{ fontSize: '0.7rem', fontWeight: 800, color: '#16A34A', lineHeight: '28px' }}>
              FR-4 Verde (Doble Cara Metalizada)
            </ListSubheader>
            {fr4Specs.map((b) => (
              <MenuItem key={b.id} value={b.id} sx={{ fontSize: '0.75rem' }}>
                {b.name}
              </MenuItem>
            ))}
            <ListSubheader sx={{ fontSize: '0.7rem', fontWeight: 800, color: '#B45309', lineHeight: '28px' }}>
              Baquelita / Fenólica (1 Cara Cobre)
            </ListSubheader>
            {bakeliteSpecs.map((b) => (
              <MenuItem key={b.id} value={b.id} sx={{ fontSize: '0.75rem' }}>
                {b.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Conmutador de cara: Top vs Bottom (Espejo) */}
        <ToggleButtonGroup
          size="small"
          exclusive
          value={viewSide}
          onChange={(_, next: PerfboardViewSide | null) => {
            if (!next) return;
            setViewSide(next);
            setWireStartPad(null);
            if (next === 'bottom' && tool === 'move') {
              setTool('enamel_wire');
            } else if (next === 'top' && (tool === 'enamel_wire' || tool === 'solder_bridge')) {
              setTool('move');
            }
          }}
          sx={{
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid rgba(71, 85, 105, 0.85)',
            '& .MuiToggleButton-root': {
              py: 0.25,
              px: 0.85,
              fontSize: '0.71rem',
              fontWeight: 800,
              textTransform: 'none',
              color: '#94A3B8',
              border: 0,
              '&.Mui-selected': {
                color: '#031215',
                backgroundColor: '#38BDF8',
                '&:hover': { backgroundColor: '#7DD3FC' },
              },
            },
          }}
        >
          <ToggleButton value="top">Vista Superior (Componentes)</ToggleButton>
          <ToggleButton value="bottom">
            <FlipRoundedIcon sx={{ fontSize: 15, mr: 0.4 }} />
            Vista Inferior / Espejo (Soldaduras)
          </ToggleButton>
        </ToggleButtonGroup>

        {/* Deslizador Modo Rayos X visible en Vista Inferior */}
        {isBottom && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.8,
              px: 1,
              py: 0.2,
              borderRadius: 1.25,
              backgroundColor: 'rgba(30, 41, 59, 0.82)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
            }}
          >
            <Typography variant="caption" sx={{ fontSize: '0.68rem', fontWeight: 700, color: '#7DD3FC', whiteSpace: 'nowrap' }}>
              Rayos X ({xrayOpacity}%)
            </Typography>
            <Slider
              size="small"
              min={0}
              max={85}
              value={xrayOpacity}
              onChange={(_, v) => setXrayOpacity(Array.isArray(v) ? v[0] : v)}
              sx={{ width: 82, py: 0.5, color: '#38BDF8' }}
            />
          </Box>
        )}

        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71, 85, 105, 0.55)', my: 0.2 }} />

        {/* Selector de herramientas */}
        <ToggleButtonGroup
          size="small"
          exclusive
          value={tool}
          onChange={(_, next: PerfboardToolMode | null) => {
            if (!next) return;
            setTool(next);
            setWireStartPad(null);
            if ((next === 'enamel_wire' || next === 'solder_bridge') && viewSide === 'top') {
              setViewSide('bottom');
              onNotify?.('Cambiado a Vista Inferior (Espejo) para trazar conexiones de soldadura.');
            }
          }}
          sx={{
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid rgba(71, 85, 105, 0.85)',
            '& .MuiToggleButton-root': {
              py: 0.25,
              px: 0.75,
              fontSize: '0.7rem',
              fontWeight: 700,
              textTransform: 'none',
              color: '#CBD5E1',
              border: 0,
              '&.Mui-selected': {
                color: '#031215',
                backgroundColor: '#00F5D4',
                '&:hover': { backgroundColor: '#22F7DC' },
              },
            },
          }}
        >
          <ToggleButton value="move">
            <Tooltip title="Mover / Rotar componente (tecla R)" arrow>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35 }}>
                <NearMeRoundedIcon sx={{ fontSize: 15 }} />
                Mover
              </Box>
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="enamel_wire">
            <Tooltip title="Alambre esmaltado (cobre aislado: permite cruces sin cortocircuito)" arrow>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35 }}>
                <TimelineRoundedIcon sx={{ fontSize: 15, color: tool === 'enamel_wire' ? '#031215' : '#F59E0B' }} />
                Alambre Esmaltado
              </Box>
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="solder_bridge">
            <Tooltip title="Puente de estaño (alerta de cortocircuito si cruza otra red)" arrow>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35 }}>
                <LinearScaleRoundedIcon sx={{ fontSize: 15, color: tool === 'solder_bridge' ? '#031215' : '#E2E8F0' }} />
                Puente Estaño
              </Box>
            </Tooltip>
          </ToggleButton>
          <ToggleButton value="eraser">
            <Tooltip title="Borrador: clic sobre cualquier cable o puente para eliminar" arrow>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35 }}>
                <DeleteOutlineRoundedIcon sx={{ fontSize: 15, color: tool === 'eraser' ? '#031215' : '#F87171' }} />
                Borrador
              </Box>
            </Tooltip>
          </ToggleButton>
        </ToggleButtonGroup>

        {selectedCompId && tool === 'move' && (
          <Tooltip title="Rotar componente seleccionado 90° (tecla R)" arrow>
            <Button
              size="small"
              startIcon={<RotateRightRoundedIcon sx={{ fontSize: '15px !important' }} />}
              onClick={handleRotateSelected}
              sx={{ ...toolbarBtnSx, borderColor: 'rgba(0, 245, 212, 0.5)', color: '#00F5D4' }}
            >
              Rotar 90°
            </Button>
          </Tooltip>
        )}

        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71, 85, 105, 0.55)', my: 0.2 }} />

        {/* Acciones de flujo */}
        <Button
          size="small"
          startIcon={<SyncRoundedIcon sx={{ fontSize: '15px !important', color: '#34D399' }} />}
          onClick={handleImportFromSchematic}
          sx={toolbarBtnSx}
        >
          Importar desde Esquemático
        </Button>

        <Button
          size="small"
          startIcon={
            showRatsnest ? (
              <VisibilityRoundedIcon sx={{ fontSize: '15px !important', color: '#38BDF8' }} />
            ) : (
              <VisibilityOffRoundedIcon sx={{ fontSize: '15px !important', color: '#64748B' }} />
            )
          }
          onClick={() => setShowRatsnest((prev) => !prev)}
          sx={{
            ...toolbarBtnSx,
            borderColor: showRatsnest ? 'rgba(56, 189, 248, 0.55)' : 'rgba(51, 65, 85, 0.85)',
          }}
        >
          Ratsnest ({ratsnestEdges.length})
        </Button>

        <Button
          size="small"
          startIcon={<PrintRoundedIcon sx={{ fontSize: '15px !important', color: '#FBBF24' }} />}
          onClick={handleExportAssemblyGuide}
          sx={toolbarBtnSx}
        >
          Exportar Guía de Montaje
        </Button>

        <Button
          size="small"
          startIcon={<ViewInArRoundedIcon sx={{ fontSize: '15px !important', color: '#A78BFA' }} />}
          onClick={() => setViewer3DOpen(true)}
          sx={{
            ...toolbarBtnSx,
            borderColor: 'rgba(167, 139, 250, 0.55)',
          }}
        >
          Vista 3D
        </Button>

        {/* Controles rápidos de zoom */}
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 0.25 }}>
          <Tooltip title="Alejar" arrow>
            <IconButton
              size="small"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z * 0.85).toFixed(2))))}
              sx={{ color: '#CBD5E1', p: 0.4 }}
            >
              <ZoomOutRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Typography variant="caption" sx={{ color: '#94A3B8', fontFamily: 'monospace', minWidth: 38, textAlign: 'center' }}>
            {Math.round(zoom * 100)}%
          </Typography>
          <Tooltip title="Acercar" arrow>
            <IconButton
              size="small"
              onClick={() => setZoom((z) => Math.min(3.2, Number((z * 1.15).toFixed(2))))}
              sx={{ color: '#CBD5E1', p: 0.4 }}
            >
              <ZoomInRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Centrar placa" arrow>
            <IconButton
              size="small"
              onClick={() => {
                setZoom(1.05);
                setPan({ x: 0, y: 0 });
              }}
              sx={{ color: '#CBD5E1', p: 0.4 }}
            >
              <CenterFocusStrongRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* BANNER VISUAL DE ESPEJO EN VISTA INFERIOR */}
      {isBottom && (
        <Box
          sx={{
            px: 1.5,
            py: 0.5,
            backgroundColor: 'rgba(180, 83, 9, 0.24)',
            borderBottom: '1px solid rgba(245, 158, 11, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <Typography variant="caption" sx={{ color: '#FDE68A', fontWeight: 800, fontSize: '0.74rem' }}>
            ⚡ VISTA INFERIOR EN ESPEJO — Placa volteada horizontalmente (columnas invertidas para soldar)
          </Typography>
          <Typography variant="caption" sx={{ color: '#FCD34D', fontSize: '0.68rem' }}>
            {wireStartPad
              ? 'Selecciona el pad de destino (Esc para cancelar)'
              : 'Haz clic en un pad origen → clic en pad destino para trazar'}
          </Typography>
        </Box>
      )}

      {/* BANNER DE ALERTA DE CORTOCIRCUITOS */}
      {shortAlerts.length > 0 && (
        <Alert
          severity="error"
          icon={<WarningAmberRoundedIcon fontSize="small" />}
          sx={{
            py: 0.2,
            px: 1.5,
            borderRadius: 0,
            backgroundColor: 'rgba(153, 27, 27, 0.92)',
            color: '#FEE2E2',
            flexShrink: 0,
            '& .MuiAlert-message': { py: 0.25, fontSize: '0.73rem', fontWeight: 700 },
          }}
        >
          {shortAlerts.length} cortocircuito(s) detectado(s): {shortAlerts[0].message}
        </Alert>
      )}

      {/* ÁREA PRINCIPAL SVG INTERACTIVA */}
      <Box
        ref={containerRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
        onWheel={handleWheel}
        sx={{
          flexGrow: 1,
          minHeight: 0,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor:
            tool === 'eraser'
              ? 'not-allowed'
              : tool === 'enamel_wire' || tool === 'solder_bridge'
                ? 'crosshair'
                : 'grab',
          userSelect: 'none',
        }}
      >
        <Box
          sx={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: compDragRef.current || panDragRef.current ? 'none' : 'transform 0.06s ease-out',
          }}
        >
          <svg
            ref={svgRef}
            width={totalW}
            height={totalH}
            viewBox={`0 0 ${totalW} ${totalH}`}
            style={{
              display: 'block',
              filter: 'drop-shadow(0 12px 28px rgba(0,0,0,0.45))',
            }}
          >
            <defs>
              <pattern id="fr4-weave" width="12" height="12" patternUnits="userSpaceOnUse">
                <path
                  d="M 0 6 H 12 M 6 0 V 12"
                  stroke="rgba(255,255,255,0.04)"
                  strokeWidth="0.8"
                />
              </pattern>
              <style>{`
                @keyframes perfShortPulse {
                  0% { opacity: 0.95; transform: scale(1); }
                  50% { opacity: 0.35; transform: scale(1.25); }
                  100% { opacity: 0.95; transform: scale(1); }
                }
                .perf-short-pulse {
                  animation: perfShortPulse 0.9s infinite ease-in-out;
                  transform-box: fill-box;
                  transform-origin: center;
                }
              `}</style>
            </defs>

            {/* Sustrato de la placa */}
            <rect
              x={BOARD_FRAME_PAD}
              y={BOARD_FRAME_PAD}
              width={boardW}
              height={boardH}
              rx={9}
              fill={boardFill}
              stroke={boardEdge}
              strokeWidth={3}
            />
            {isFr4 && (
              <rect
                x={BOARD_FRAME_PAD}
                y={BOARD_FRAME_PAD}
                width={boardW}
                height={boardH}
                rx={9}
                fill="url(#fr4-weave)"
                pointerEvents="none"
              />
            )}

            {/* Serigrafía de coordenadas en bordes (1..N columnas espejadas en bottom, A..Z filas) */}
            {Array.from({ length: spec.cols }).map((_, viewCol) => {
              const logicalCol = mirrorColForView(viewCol, viewSide, spec.cols);
              const pos = gridToMm(viewCol, 0, spec);
              const x = BOARD_FRAME_PAD + pos.xMm * PX_PER_MM;
              const label = getColNumberLabel(logicalCol);
              const textColor = isFr4
                ? '#F8FAFC'
                : isCanvasLight
                  ? '#334155'
                  : '#CBD5E1';
              return (
                <g key={`col-lbl-${viewCol}`} pointerEvents="none">
                  <text
                    x={x}
                    y={BOARD_FRAME_PAD - 10}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontFamily="monospace"
                    fontWeight={800}
                    fill={textColor}
                  >
                    {label}
                  </text>
                  <text
                    x={x}
                    y={BOARD_FRAME_PAD + boardH + 18}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontFamily="monospace"
                    fontWeight={800}
                    fill={textColor}
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {Array.from({ length: spec.rows }).map((_, row) => {
              const pos = gridToMm(0, row, spec);
              const y = BOARD_FRAME_PAD + pos.yMm * PX_PER_MM + 3.5;
              const label = getRowLabel(row);
              const textColor = isFr4
                ? '#F8FAFC'
                : isCanvasLight
                  ? '#334155'
                  : '#CBD5E1';
              return (
                <g key={`row-lbl-${row}`} pointerEvents="none">
                  <text
                    x={BOARD_FRAME_PAD - 14}
                    y={y}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontFamily="monospace"
                    fontWeight={800}
                    fill={textColor}
                  >
                    {label}
                  </text>
                  <text
                    x={BOARD_FRAME_PAD + boardW + 14}
                    y={y}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontFamily="monospace"
                    fontWeight={800}
                    fill={textColor}
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {/* Rejilla de perforaciones 2.54 mm */}
            {Array.from({ length: spec.rows }).map((_, row) =>
              Array.from({ length: spec.cols }).map((__, viewCol) => {
                const pos = gridToMm(viewCol, row, spec);
                const cx = BOARD_FRAME_PAD + pos.xMm * PX_PER_MM;
                const cy = BOARD_FRAME_PAD + pos.yMm * PX_PER_MM;
                const isStart =
                  wireStartPad?.viewCol === viewCol && wireStartPad?.row === row;
                const isHover =
                  hoverPad?.viewCol === viewCol && hoverPad?.row === row &&
                  (tool === 'enamel_wire' || tool === 'solder_bridge');

                return (
                  <g
                    key={`hole-${viewCol}-${row}`}
                    onClick={() => handlePadClick(viewCol, row)}
                    style={{
                      cursor:
                        tool === 'enamel_wire' || tool === 'solder_bridge'
                          ? 'crosshair'
                          : 'inherit',
                    }}
                  >
                    {isFr4 ? (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={8.4}
                          fill={isStart ? '#38BDF8' : isHover ? '#FDE047' : '#EAB308'}
                          stroke={isStart ? '#FFFFFF' : '#A16207'}
                          strokeWidth={isStart ? 1.8 : 0.9}
                        />
                        <circle cx={cx} cy={cy} r={4.2} fill="#0F172A" />
                      </>
                    ) : isBottom ? (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={8.6}
                          fill={isStart ? '#38BDF8' : isHover ? '#FDE047' : '#C87D32'}
                          stroke={isStart ? '#FFFFFF' : '#92400E'}
                          strokeWidth={isStart ? 1.8 : 0.9}
                        />
                        <circle cx={cx} cy={cy} r={4.2} fill="#1C1917" />
                      </>
                    ) : (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={6.5}
                          fill="transparent"
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={4.3}
                          fill="#1C1917"
                          stroke="#78350F"
                          strokeWidth={0.7}
                        />
                      </>
                    )}
                  </g>
                );
              }),
            )}

            {/* SILUETA RAYOS X DE COMPONENTES EN VISTA INFERIOR */}
            {isBottom && xrayOpacity > 0 && (
              <g opacity={xrayOpacity / 100} pointerEvents="none">
                {perfboardState.components.map((comp) => {
                  const def = catalogMap.get(comp.defId);
                  const style = resolveComponentVisualStyle(comp, def);
                  const bounds = getComponentPinBoundsInView(comp, 'bottom', spec);
                  const pMin = gridToMm(bounds.minCol, bounds.minRow, spec);
                  const pMax = gridToMm(bounds.maxCol, bounds.maxRow, spec);
                  const bx = BOARD_FRAME_PAD + pMin.xMm * PX_PER_MM - 10;
                  const by = BOARD_FRAME_PAD + pMin.yMm * PX_PER_MM - 10;
                  const bw = Math.max(20, (pMax.xMm - pMin.xMm) * PX_PER_MM + 20);
                  const bh = Math.max(20, (pMax.yMm - pMin.yMm) * PX_PER_MM + 20);

                  return (
                    <g key={`xray-${comp.instanceId}`}>
                      <rect
                        x={bx}
                        y={by}
                        width={bw}
                        height={bh}
                        rx={6}
                        fill={style.fill}
                        stroke="#F8FAFC"
                        strokeDasharray="4 3"
                        strokeWidth={1.4}
                      />
                      <text
                        x={bx + bw / 2}
                        y={by + bh / 2 + 3}
                        textAnchor="middle"
                        fontSize={10}
                        fontFamily="monospace"
                        fontWeight={800}
                        fill="#FFFFFF"
                      >
                        {comp.reference}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* CABLES EN VISTA INFERIOR (y tenuemente en superior para referencia) */}
            <g opacity={isBottom ? 1 : 0.25} pointerEvents={isBottom ? 'auto' : 'none'}>
              {perfboardState.wires.map((w) => {
                const c1 = mirrorColForView(w.fromCol, viewSide, spec.cols);
                const c2 = mirrorColForView(w.toCol, viewSide, spec.cols);
                const p1 = gridToMm(c1, w.fromRow, spec);
                const p2 = gridToMm(c2, w.toRow, spec);
                const x1 = BOARD_FRAME_PAD + p1.xMm * PX_PER_MM;
                const y1 = BOARD_FRAME_PAD + p1.yMm * PX_PER_MM;
                const x2 = BOARD_FRAME_PAD + p2.xMm * PX_PER_MM;
                const y2 = BOARD_FRAME_PAD + p2.yMm * PX_PER_MM;
                const isShorted = shortedWireIds.has(w.id);
                const isEraseHover = tool === 'eraser' && hoveredWireId === w.id;

                return (
                  <g
                    key={w.id}
                    onMouseEnter={() => setHoveredWireId(w.id)}
                    onMouseLeave={() => setHoveredWireId(null)}
                    onClick={(e) => {
                      if (tool === 'eraser') {
                        e.stopPropagation();
                        handleDeleteWire(w.id);
                      }
                    }}
                    style={{ cursor: tool === 'eraser' ? 'pointer' : 'inherit' }}
                  >
                    {(isShorted || isEraseHover) && (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#EF4444"
                        strokeWidth={w.type === 'solder_bridge' ? 14 : 10}
                        strokeLinecap="round"
                        opacity={0.75}
                        className={isShorted ? 'perf-short-pulse' : undefined}
                      />
                    )}
                    {w.type === 'solder_bridge' ? (
                      <>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#94A3B8"
                          strokeWidth={9.5}
                          strokeLinecap="round"
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#E2E8F0"
                          strokeWidth={5.2}
                          strokeLinecap="round"
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#FFFFFF"
                          strokeWidth={1.6}
                          strokeLinecap="round"
                          opacity={0.8}
                        />
                      </>
                    ) : (
                      <>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#D97706"
                          strokeWidth={4.8}
                          strokeLinecap="round"
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#F59E0B"
                          strokeWidth={2.8}
                          strokeLinecap="round"
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="#FEF3C7"
                          strokeWidth={1}
                          strokeLinecap="round"
                          opacity={0.85}
                        />
                      </>
                    )}
                  </g>
                );
              })}
            </g>

            {/* PREVIEW EN VIVO DE CABLE EN TRAZADO */}
            {isBottom && wireStartPad && hoverPad && (tool === 'enamel_wire' || tool === 'solder_bridge') && (() => {
              const p1 = gridToMm(wireStartPad.viewCol, wireStartPad.row, spec);
              const p2 = gridToMm(hoverPad.viewCol, hoverPad.row, spec);
              return (
                <line
                  x1={BOARD_FRAME_PAD + p1.xMm * PX_PER_MM}
                  y1={BOARD_FRAME_PAD + p1.yMm * PX_PER_MM}
                  x2={BOARD_FRAME_PAD + p2.xMm * PX_PER_MM}
                  y2={BOARD_FRAME_PAD + p2.yMm * PX_PER_MM}
                  stroke={tool === 'solder_bridge' ? '#E2E8F0' : '#F59E0B'}
                  strokeWidth={tool === 'solder_bridge' ? 7 : 3.5}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              );
            })()}

            {/* COMPONENTES EN VISTA SUPERIOR */}
            {!isBottom &&
              perfboardState.components.map((comp) => {
                const def = catalogMap.get(comp.defId);
                const style = resolveComponentVisualStyle(comp, def);
                const bounds = getComponentPinBoundsInView(comp, 'top', spec);
                const pMin = gridToMm(bounds.minCol, bounds.minRow, spec);
                const pMax = gridToMm(bounds.maxCol, bounds.maxRow, spec);
                const bx = BOARD_FRAME_PAD + pMin.xMm * PX_PER_MM - 10;
                const by = BOARD_FRAME_PAD + pMin.yMm * PX_PER_MM - 10;
                const bw = Math.max(20, (pMax.xMm - pMin.xMm) * PX_PER_MM + 20);
                const bh = Math.max(20, (pMax.yMm - pMin.yMm) * PX_PER_MM + 20);
                const isSelected = selectedCompId === comp.instanceId;

                return (
                  <g
                    key={comp.instanceId}
                    onMouseDown={(e) => handleComponentMouseDown(e, comp)}
                    style={{ cursor: tool === 'move' ? 'move' : 'default' }}
                  >
                    {/* Cuerpo según tipo */}
                    {style.kind === 'resistor' ? (
                      <>
                        <rect
                          x={bx + 2}
                          y={by + 2}
                          width={bw - 4}
                          height={bh - 4}
                          rx={Math.min(bw, bh) * 0.35}
                          fill={style.fill}
                          stroke={isSelected ? '#00F5D4' : style.stroke}
                          strokeWidth={isSelected ? 2.4 : 1.5}
                        />
                        {/* Bandas decorativas */}
                        <rect x={bx + bw * 0.28} y={by + 3} width={3} height={bh - 6} fill="#B91C1C" />
                        <rect x={bx + bw * 0.44} y={by + 3} width={3} height={bh - 6} fill="#B91C1C" />
                        <rect x={bx + bw * 0.6} y={by + 3} width={3} height={bh - 6} fill="#92400E" />
                      </>
                    ) : style.kind === 'led' ? (
                      <ellipse
                        cx={bx + bw / 2}
                        cy={by + bh / 2}
                        rx={Math.max(10, bw / 2 - 2)}
                        ry={Math.max(10, bh / 2 - 2)}
                        fill={style.fill}
                        fillOpacity={0.85}
                        stroke={isSelected ? '#00F5D4' : style.stroke}
                        strokeWidth={isSelected ? 2.4 : 1.6}
                      />
                    ) : style.kind === 'ic' ? (
                      <>
                        <rect
                          x={bx}
                          y={by}
                          width={bw}
                          height={bh}
                          rx={4}
                          fill={style.fill}
                          stroke={isSelected ? '#00F5D4' : style.stroke}
                          strokeWidth={isSelected ? 2.4 : 1.5}
                        />
                        <path
                          d={`M ${bx + bw / 2 - 6} ${by} A 6 6 0 0 0 ${bx + bw / 2 + 6} ${by}`}
                          fill="none"
                          stroke="#94A3B8"
                          strokeWidth={1.6}
                        />
                      </>
                    ) : (
                      <rect
                        x={bx}
                        y={by}
                        width={bw}
                        height={bh}
                        rx={style.kind === 'capacitor' ? 10 : 5}
                        fill={style.fill}
                        stroke={isSelected ? '#00F5D4' : style.stroke}
                        strokeWidth={isSelected ? 2.4 : 1.5}
                      />
                    )}

                    {/* Selección destacada */}
                    {isSelected && (
                      <rect
                        x={bx - 4}
                        y={by - 4}
                        width={bw + 8}
                        height={bh + 8}
                        rx={7}
                        fill="none"
                        stroke="#00F5D4"
                        strokeWidth={1.6}
                        strokeDasharray="5 3"
                        pointerEvents="none"
                      />
                    )}

                    {/* Etiqueta de referencia y valor */}
                    <text
                      x={bx + bw / 2}
                      y={by + bh / 2 - (comp.value ? 2 : -3)}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontFamily="sans-serif"
                      fontWeight={800}
                      fill={style.textColor}
                      pointerEvents="none"
                    >
                      {comp.reference}
                    </text>
                    {comp.value && (
                      <text
                        x={bx + bw / 2}
                        y={by + bh / 2 + 10}
                        textAnchor="middle"
                        fontSize={8.2}
                        fontFamily="monospace"
                        fontWeight={700}
                        fill={style.textColor}
                        opacity={0.9}
                        pointerEvents="none"
                      >
                        {comp.value}
                      </text>
                    )}

                    {/* Pines numerados */}
                    {bounds.pins.map((pin) => {
                      const px = BOARD_FRAME_PAD + pin.xMm * PX_PER_MM;
                      const py = BOARD_FRAME_PAD + pin.yMm * PX_PER_MM;
                      return (
                        <g key={`${comp.instanceId}-${pin.pinId}`} pointerEvents="none">
                          <circle
                            cx={px}
                            cy={py}
                            r={5.8}
                            fill={pin.pinNumber === 1 ? '#FEF08A' : '#F8FAFC'}
                            stroke="#0F172A"
                            strokeWidth={1.1}
                          />
                          <text
                            x={px}
                            y={py + 2.8}
                            textAnchor="middle"
                            fontSize={6.8}
                            fontFamily="monospace"
                            fontWeight={800}
                            fill="#0F172A"
                          >
                            {pin.pinNumber}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}

            {/* PADS SOLDADOS Y NUMERACIÓN EXACTA DE PIN + SEÑAL EN VISTA INFERIOR */}
            {isBottom &&
              perfboardState.components.map((comp) => {
                const pins = getPinCoordinates(comp, 'bottom', spec.cols, spec);
                return pins.map((pin) => {
                  const px = BOARD_FRAME_PAD + pin.xMm * PX_PER_MM;
                  const py = BOARD_FRAME_PAD + pin.yMm * PX_PER_MM;
                  const isStart =
                    wireStartPad?.viewCol === pin.viewCol && wireStartPad?.row === pin.viewRow;
                  const badgeText = `${pin.pinNumber}:${pin.pinLabel}`;
                  return (
                    <g
                      key={`bot-pin-${comp.instanceId}-${pin.pinId}`}
                      onClick={() => handlePadClick(pin.viewCol, pin.viewRow)}
                      style={{
                        cursor:
                          tool === 'enamel_wire' || tool === 'solder_bridge'
                            ? 'crosshair'
                            : 'default',
                      }}
                    >
                      {/* Gota de soldadura */}
                      <circle
                        cx={px}
                        cy={py}
                        r={8.8}
                        fill={isStart ? '#38BDF8' : '#CBD5E1'}
                        stroke={pin.pinNumber === 1 ? '#FACC15' : '#475569'}
                        strokeWidth={pin.pinNumber === 1 ? 1.8 : 1.1}
                      />
                      <circle cx={px - 2} cy={py - 2} r={2.2} fill="#FFFFFF" opacity={0.75} pointerEvents="none" />
                      <circle cx={px} cy={py} r={3.1} fill="#0F172A" pointerEvents="none" />
                      {/* Etiqueta exacta Pin + Señal */}
                      <rect
                        x={px - Math.max(14, badgeText.length * 3.1)}
                        y={py - 19}
                        width={Math.max(28, badgeText.length * 6.2)}
                        height={10.5}
                        rx={3}
                        fill="rgba(15, 23, 42, 0.88)"
                        stroke="rgba(250, 204, 21, 0.45)"
                        strokeWidth={0.6}
                        pointerEvents="none"
                      />
                      <text
                        x={px}
                        y={py - 11.4}
                        textAnchor="middle"
                        fontSize={6.8}
                        fontFamily="monospace"
                        fontWeight={800}
                        fill="#FEF08A"
                        pointerEvents="none"
                      >
                        {badgeText}
                      </text>
                    </g>
                  );
                });
              })}

            {/* RATSNEST (HILOS GUÍA PENDIENTES) */}
            {showRatsnest && (
              <g pointerEvents="none">
                {ratsnestEdges.map((edge) => {
                  const c1 = mirrorColForView(edge.fromCol, viewSide, spec.cols);
                  const c2 = mirrorColForView(edge.toCol, viewSide, spec.cols);
                  const p1 = gridToMm(c1, edge.fromRow, spec);
                  const p2 = gridToMm(c2, edge.toRow, spec);
                  return (
                    <line
                      key={edge.id}
                      x1={BOARD_FRAME_PAD + p1.xMm * PX_PER_MM}
                      y1={BOARD_FRAME_PAD + p1.yMm * PX_PER_MM}
                      x2={BOARD_FRAME_PAD + p2.xMm * PX_PER_MM}
                      y2={BOARD_FRAME_PAD + p2.yMm * PX_PER_MM}
                      stroke="#38BDF8"
                      strokeWidth={1.6}
                      strokeDasharray="5 4"
                      opacity={0.85}
                    />
                  );
                })}
              </g>
            )}

            {/* MARCADORES ROJOS PULSANTES DE CORTOCIRCUITO */}
            {shortAlerts.map((alert) => {
              const vc = mirrorColForView(alert.col, viewSide, spec.cols);
              const pos = gridToMm(vc, alert.row, spec);
              const cx = BOARD_FRAME_PAD + pos.xMm * PX_PER_MM;
              const cy = BOARD_FRAME_PAD + pos.yMm * PX_PER_MM;
              return (
                <g key={alert.id} className="perf-short-pulse" pointerEvents="none">
                  <circle cx={cx} cy={cy} r={13} fill="rgba(239, 68, 68, 0.35)" stroke="#EF4444" strokeWidth={2.2} />
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={900}
                    fill="#FFFFFF"
                  >
                    !
                  </text>
                </g>
              );
            })}
          </svg>
        </Box>
      </Box>

      {/* PANEL INFERIOR DE ESTADO BREVE */}
      <Box
        sx={{
          px: 1.5,
          py: 0.55,
          backgroundColor: 'rgba(11, 22, 36, 0.96)',
          borderTop: '1px solid rgba(51, 65, 85, 0.8)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Chip
            size="small"
            label={`${spec.name} · Paso 2.54 mm`}
            sx={{
              height: 22,
              fontSize: '0.68rem',
              fontWeight: 700,
              color: '#E2E8F0',
              backgroundColor: 'rgba(30, 41, 59, 0.9)',
            }}
          />
          <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.71rem' }}>
            Componentes: <strong style={{ color: '#F8FAFC' }}>{perfboardState.components.length}</strong>
          </Typography>
          <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.71rem' }}>
            Alambres esmaltados: <strong style={{ color: '#F59E0B' }}>{enamelCount}</strong>
          </Typography>
          <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.71rem' }}>
            Puentes de estaño: <strong style={{ color: '#E2E8F0' }}>{solderBridgeCount}</strong>
          </Typography>
          <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.71rem' }}>
            Ratsnest pendientes: <strong style={{ color: '#38BDF8' }}>{ratsnestEdges.length}</strong>
          </Typography>
        </Box>

        <Chip
          size="small"
          icon={
            shortAlerts.length > 0 ? (
              <WarningAmberRoundedIcon sx={{ fontSize: '14px !important', color: '#FCA5A5 !important' }} />
            ) : (
              <CheckCircleRoundedIcon sx={{ fontSize: '14px !important', color: '#34D399 !important' }} />
            )
          }
          label={
            shortAlerts.length > 0
              ? `${shortAlerts.length} Cortocircuito(s)`
              : '0 Cortocircuitos'
          }
          sx={{
            height: 22,
            fontSize: '0.68rem',
            fontWeight: 800,
            color: shortAlerts.length > 0 ? '#FEE2E2' : '#A7F3D0',
            backgroundColor:
              shortAlerts.length > 0 ? 'rgba(185, 28, 28, 0.7)' : 'rgba(6, 95, 70, 0.55)',
          }}
        />
      </Box>

      {/* VISOR 3D (CARGA PEREZOSA React.lazy) */}
      {viewer3DOpen && pcb3DState && (
        <Suspense fallback={null}>
          <Pcb3DViewerModal
            open={viewer3DOpen}
            onClose={() => setViewer3DOpen(false)}
            pcbState={pcb3DState}
            perfboardData={perfboardState}
            onChangeBoardAppearance={() => {
              onNotify?.('El material de la placa perforada (FR-4 / Baquelita) se selecciona en la barra superior.');
            }}
            onNotify={onNotify}
          />
        </Suspense>
      )}
    </Box>
  );
};
