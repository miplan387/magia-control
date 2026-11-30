import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Select,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import NearMeRoundedIcon from '@mui/icons-material/NearMeRounded';
import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded';
import RadioButtonCheckedRoundedIcon from '@mui/icons-material/RadioButtonCheckedRounded';
import LayersRoundedIcon from '@mui/icons-material/LayersRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import ViewInArRoundedIcon from '@mui/icons-material/ViewInArRounded';
import RotateRightRoundedIcon from '@mui/icons-material/RotateRightRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded';
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import UndoRoundedIcon from '@mui/icons-material/UndoRounded';
import RedoRoundedIcon from '@mui/icons-material/RedoRounded';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import TextFieldsRoundedIcon from '@mui/icons-material/TextFieldsRounded';
import AdjustRoundedIcon from '@mui/icons-material/AdjustRounded';
import type {
  CircuitWire,
  ElectronicComponentDef,
  PlacedComponent,
} from '../../lib/electronicComponentsCatalog';
import {
  addCornerMountingHolesM3,
  addMountingHole,
  addSilkscreenText,
  addTrackSegmentsToPcb,
  autoRoutePcb,
  build45OrOrthoTracePoints,
  buildPadNetLookup,
  computePcbRatsnest,
  createPcbHistoryState,
  extractPcbNetsFromSchematic,
  insertViaAndToggleLayer,
  isCopperLayerAllowed,
  normalizeActiveLayerForBoard,
  pushPcbHistorySnapshot,
  redoPcbHistory,
  runPcbDrc,
  snapMm,
  undoPcbHistory,
} from '../../lib/pcb/pcbEngine';
import { getPcbPadWorldPositionMm, getSolderMaskHexPalette } from '../../lib/pcb/pcbFootprints';
import { buildGerberZipBytes, generateKiCadPcbContent } from '../../lib/pcb/pcbGerberExporter';
import { parseStandalonePcbFile, serializeStandalonePcbFile } from '../../lib/pcb/pcbTypes';
import type {
  PcbActiveLayer,
  PcbCopperLayer,
  PcbDocumentState,
  PcbDrcViolation,
  PcbLayerCount,
  PcbToolMode,
} from '../../lib/pcb/pcbTypes';

const Pcb3DViewerModal = lazy(() =>
  import('./Pcb3DViewerModal').then((m) => ({ default: m.Pcb3DViewerModal })),
);

interface PcbEditorWorkspaceProps {
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  pcbState: PcbDocumentState;
  onChangePcbState: (next: PcbDocumentState | ((prev: PcbDocumentState) => PcbDocumentState)) => void;
  onSavePcbToCloud?: () => void;
  projectName?: string;
  isCanvasLight?: boolean;
  onNotify?: (msg: string) => void;
}

const BOARD_SIZE_PRESETS = [
  { label: '50×50', w: 50, h: 50 },
  { label: '70×50', w: 70, h: 50 },
  { label: '100×80', w: 100, h: 80 },
];

const GRID_OPTIONS_MM = [2.54, 1.27, 0.635, 0.1];
const TRACK_WIDTH_OPTIONS_MM = [
  { val: 0.25, label: '0.25 mm (Señal)' },
  { val: 0.5, label: '0.50 mm (Estándar)' },
  { val: 0.8, label: '0.80 mm (Medio)' },
  { val: 1.2, label: '1.20 mm (Potencia)' },
];

export const PcbEditorWorkspace: React.FC<PcbEditorWorkspaceProps> = ({
  components,
  wires,
  catalogMap,
  pcbState,
  onChangePcbState,
  onSavePcbToCloud,
  projectName = 'MagIA_PCB',
  isCanvasLight = false,
  onNotify,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pcbFileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeLayer, setActiveLayer] = useState<PcbActiveLayer>('B.Cu');
  const [toolMode, setToolMode] = useState<PcbToolMode>('select');
  const [trackWidthMm, setTrackWidthMm] = useState<number>(0.5);
  const [routeAngleMode, setRouteAngleMode] = useState<'45deg' | 'ortho'>('45deg');

  // Historial Undo/Redo propio del Editor PCB
  const [pcbHistory, setPcbHistory] = useState(() => createPcbHistoryState());
  const [pcbSaveMenuAnchor, setPcbSaveMenuAnchor] = useState<HTMLElement | null>(null);

  // Serigrafía libre y regla de medición
  const [silkDraftText, setSilkDraftText] = useState<string>('MagIA v1.0');
  const [measurePoints, setMeasurePoints] = useState<{
    p1: { xMm: number; yMm: number };
    p2: { xMm: number; yMm: number };
  } | null>(null);

  // Selección y arrastre en mm
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedViaId, setSelectedViaId] = useState<string | null>(null);
  const [selectedHoleId, setSelectedHoleId] = useState<string | null>(null);
  const [selectedSilkId, setSelectedSilkId] = useState<string | null>(null);

  const commitPcbWithHistory = useCallback(
    (updater: PcbDocumentState | ((prev: PcbDocumentState) => PcbDocumentState)) => {
      setPcbHistory((h) => pushPcbHistorySnapshot(h, pcbState));
      onChangePcbState(updater);
    },
    [pcbState, onChangePcbState],
  );

  const handlePcbUndo = useCallback(() => {
    const res = undoPcbHistory(pcbHistory, pcbState);
    if (!res.state) return;
    setPcbHistory(res.history);
    onChangePcbState(res.state);
    onNotify?.('↩️ Deshacer aplicado en Diseño PCB.');
  }, [pcbHistory, pcbState, onChangePcbState, onNotify]);

  const handlePcbRedo = useCallback(() => {
    const res = redoPcbHistory(pcbHistory, pcbState);
    if (!res.state) return;
    setPcbHistory(res.history);
    onChangePcbState(res.state);
    onNotify?.('↪️ Rehacer aplicado en Diseño PCB.');
  }, [pcbHistory, pcbState, onChangePcbState, onNotify]);

  // Estado de trazado interactivo de pista
  const [routeStart, setRouteStart] = useState<{
    xMm: number;
    yMm: number;
    netName: string;
  } | null>(null);
  const [cursorMm, setCursorMm] = useState<{ xMm: number; yMm: number } | null>(null);

  // Viewport Zoom & Pan (en mm)
  const [zoomFactor, setZoomFactor] = useState<number>(1);
  const [panMm, setPanMm] = useState<{ xMm: number; yMm: number }>({ xMm: -12, yMm: -10 });
  const dragActionRef = useRef<
    | { kind: 'none' }
    | { kind: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
    | { kind: 'move_comp'; instanceId: string; offsetXMm: number; offsetYMm: number }
  >({ kind: 'none' });

  // DRC & Vista 3D
  const [drcOpen, setDrcOpen] = useState<boolean>(false);
  const [drcResult, setDrcResult] = useState<ReturnType<typeof runPcbDrc> | null>(null);
  const [focusedDrcPoint, setFocusedDrcPoint] = useState<{ xMm: number; yMm: number } | null>(null);
  const [viewer3DOpen, setViewer3DOpen] = useState<boolean>(false);

  // Asegurar capa válida cuando se pasa a 1 Cara
  useEffect(() => {
    setActiveLayer((prev) => normalizeActiveLayerForBoard(pcbState.board.layerCount, prev));
  }, [pcbState.board.layerCount]);

  // Netlist maestro -> Pads Nets -> Ratsnest en tiempo real
  const pcbNets = useMemo(
    () => extractPcbNetsFromSchematic(components, wires, catalogMap),
    [components, wires, catalogMap],
  );
  const padNetLookup = useMemo(() => buildPadNetLookup(pcbNets), [pcbNets]);
  const ratsnestLines = useMemo(
    () => computePcbRatsnest(pcbState, pcbNets),
    [pcbState, pcbNets],
  );

  // Recalcular tamaño viewBox en mm según zoom
  const baseViewW = pcbState.board.widthMm + 32;
  const baseViewH = pcbState.board.heightMm + 28;
  const viewW = baseViewW / zoomFactor;
  const viewH = baseViewH / zoomFactor;

  const clientToBoardMm = useCallback(
    (clientX: number, clientY: number): { xMm: number; yMm: number } => {
      const svg = svgRef.current;
      if (!svg) return { xMm: 0, yMm: 0 };
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { xMm: 0, yMm: 0 };
      const scaleX = viewW / rect.width;
      const scaleY = viewH / rect.height;
      const scale = Math.max(scaleX, scaleY);
      const renderedW = rect.width * scale;
      const renderedH = rect.height * scale;
      const ox = (renderedW - viewW) / 2;
      const oy = (renderedH - viewH) / 2;
      return {
        xMm: panMm.xMm - ox + (clientX - rect.left) * scale,
        yMm: panMm.yMm - oy + (clientY - rect.top) * scale,
      };
    },
    [panMm.xMm, panMm.yMm, viewW, viewH],
  );

  const findNearestPad = useCallback(
    (xMm: number, yMm: number, maxDistMm = 1.65) => {
      let best: { compId: string; pinId: string; xMm: number; yMm: number; netName: string; dist: number } | null = null;
      for (const p of pcbState.placements) {
        for (const pad of p.footprint.pads) {
          const pos = getPcbPadWorldPositionMm(p, pad);
          const dist = Math.hypot(pos.xMm - xMm, pos.yMm - yMm);
          if (dist <= maxDistMm && (!best || dist < best.dist)) {
            const netName = padNetLookup.get(`${p.instanceId}:${pad.pinId}`) || `Net-(${p.refDes}-${pad.pinId})`;
            best = { compId: p.instanceId, pinId: pad.pinId, xMm: pos.xMm, yMm: pos.yMm, netName, dist };
          }
        }
      }
      return best;
    },
    [pcbState.placements, padNetLookup],
  );

  const handleCenterBoard = useCallback(() => {
    setZoomFactor(1);
    setPanMm({ xMm: -16, yMm: -12 });
  }, []);

  const handleRotateSelected = useCallback(() => {
    if (!selectedCompId) return;
    commitPcbWithHistory((prev) => ({
      ...prev,
      placements: prev.placements.map((p) =>
        p.instanceId === selectedCompId
          ? { ...p, rotation: ((p.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
          : p,
      ),
    }));
  }, [selectedCompId, commitPcbWithHistory]);

  const handleDeleteSelectedItem = useCallback(() => {
    if (selectedTrackId) {
      commitPcbWithHistory((prev) => ({
        ...prev,
        tracks: prev.tracks.filter((t) => t.id !== selectedTrackId),
      }));
      setSelectedTrackId(null);
      return;
    }
    if (selectedViaId) {
      commitPcbWithHistory((prev) => ({
        ...prev,
        vias: prev.vias.filter((v) => v.id !== selectedViaId),
      }));
      setSelectedViaId(null);
      return;
    }
    if (selectedHoleId) {
      commitPcbWithHistory((prev) => ({
        ...prev,
        mountingHoles: (prev.mountingHoles || []).filter((h) => h.id !== selectedHoleId),
      }));
      setSelectedHoleId(null);
      return;
    }
    if (selectedSilkId) {
      commitPcbWithHistory((prev) => ({
        ...prev,
        silkscreen: prev.silkscreen.filter((s) => s.id !== selectedSilkId),
      }));
      setSelectedSilkId(null);
    }
  }, [selectedTrackId, selectedViaId, selectedHoleId, selectedSilkId, commitPcbWithHistory]);

  const handleLayerCountChange = (count: PcbLayerCount | null) => {
    if (!count) return;
    onChangePcbState((prev) => ({
      ...prev,
      board: { ...prev.board, layerCount: count },
      gndPour:
        count === 1 && prev.gndPour.layer === 'F.Cu'
          ? { ...prev.gndPour, layer: 'B.Cu' }
          : prev.gndPour,
    }));
    onNotify?.(
      count === 1
        ? '🟩 Placa configurada a 1 Cara (Bottom B.Cu).'
        : '🟩 Placa configurada a 2 Caras (Top F.Cu + Bottom B.Cu con Vías).',
    );
  };

  const handleInsertViaAtPoint = useCallback(
    (xMm: number, yMm: number, explicitNet?: string) => {
      const currentCopper: PcbCopperLayer = activeLayer === 'F.Cu' ? 'F.Cu' : 'B.Cu';
      const targetNet = explicitNet || routeStart?.netName || 'Net';
      const sx = snapMm(xMm, pcbState.board.gridMm);
      const sy = snapMm(yMm, pcbState.board.gridMm);

      // Si hay una pista activa en progreso, cerrar el tramo actual hasta la vía antes de cambiar de cara
      let workingDoc = pcbState;
      if (routeStart) {
        const pts = build45OrOrthoTracePoints(routeStart.xMm, routeStart.yMm, sx, sy, routeAngleMode);
        const segRes = addTrackSegmentsToPcb(workingDoc, {
          netName: routeStart.netName,
          layer: currentCopper,
          points: pts,
          widthMm: trackWidthMm,
        });
        if (!segRes.ok) {
          onNotify?.(`⚠️ ${'reason' in segRes ? segRes.reason : 'No se pudo trazar la pista.'}`);
          return;
        }
        workingDoc = segRes.state;
      }

      const viaRes = insertViaAndToggleLayer(workingDoc, currentCopper, sx, sy, targetNet);
      if (!viaRes.ok) {
        onNotify?.(`⚠️ ${'reason' in viaRes ? viaRes.reason : 'No se pudo insertar la vía.'}`);
        return;
      }
      commitPcbWithHistory(viaRes.state);
      setActiveLayer(viaRes.nextLayer);
      if (routeStart) {
        setRouteStart({ xMm: sx, yMm: sy, netName: targetNet });
      }
      onNotify?.(`🔘 Vía insertada en (${sx.toFixed(1)}, ${sy.toFixed(1)} mm) · Capa activa → ${viaRes.nextLayer}`);
    },
    [activeLayer, routeStart, pcbState, routeAngleMode, trackWidthMm, commitPcbWithHistory, onNotify],
  );

  // Atajos de teclado locales al modo PCB
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handlePcbUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handlePcbRedo();
        return;
      }

      if (e.key === 'Escape') {
        if (routeStart) {
          setRouteStart(null);
        } else if (measurePoints) {
          setMeasurePoints(null);
        } else {
          setToolMode('select');
        }
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setToolMode('route');
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setToolMode('measure');
        setRouteStart(null);
      } else if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        if (routeStart && cursorMm) {
          handleInsertViaAtPoint(cursorMm.xMm, cursorMm.yMm, routeStart.netName);
        } else {
          setToolMode('via');
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (selectedCompId) {
          e.preventDefault();
          handleRotateSelected();
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedTrackId || selectedViaId || selectedHoleId || selectedSilkId) {
          e.preventDefault();
          handleDeleteSelectedItem();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    routeStart,
    measurePoints,
    cursorMm,
    selectedCompId,
    selectedTrackId,
    selectedViaId,
    selectedHoleId,
    selectedSilkId,
    handleInsertViaAtPoint,
    handleRotateSelected,
    handleDeleteSelectedItem,
    handlePcbUndo,
    handlePcbRedo,
  ]);

  const handleAutoRoute = () => {
    const res = autoRoutePcb(pcbState, pcbNets, trackWidthMm, true);
    commitPcbWithHistory(res.state);
    onNotify?.(
      res.failedCount === 0
        ? `⚡ Auto-Router completado: ${res.routedCount} conexiones trazadas con Clases de Red (${pcbState.board.layerCount === 2 ? 'Top/Bottom + Vías' : '1 Cara B.Cu'}).`
        : `⚡ Auto-Router: ${res.routedCount} trazadas, ${res.failedCount} pendientes (ajusta separación o cambia a 2 Caras).`,
    );
  };

  const handleSavePcbLocalFile = () => {
    const safeBase =
      projectName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'diseno_pcb';
    const content = serializeStandalonePcbFile({
      name: projectName,
      rev: 'Rev 1.0',
      pcb: pcbState,
    });
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeBase}.magia.pcb.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setPcbSaveMenuAnchor(null);
    onNotify?.(
      `💾 Diseño PCB guardado en PC (${safeBase}.magia.pcb.json · ${pcbState.placements.length} huellas, ${pcbState.tracks.length} pistas).`,
    );
  };

  const handleImportPcbLocalFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseStandalonePcbFile(text);
      if (!parsed.ok) {
        onNotify?.(`⚠️ ${'error' in parsed ? parsed.error : 'Archivo PCB inválido.'}`);
        return;
      }
      commitPcbWithHistory(parsed.data.pcb);
      onNotify?.(
        `📂 Diseño PCB "${parsed.data.name}" cargado (${parsed.data.pcb.placements.length} huellas, ${parsed.data.pcb.tracks.length} pistas).`,
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? `Error al abrir PCB: ${err.message}` : 'No se pudo leer el archivo PCB.');
    }
  };

  const handleExportKiCadPcb = () => {
    const safeBase =
      projectName
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'MagIA_PCB';
    const content = generateKiCadPcbContent(pcbState, safeBase);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeBase}.kicad_pcb`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setPcbSaveMenuAnchor(null);
    onNotify?.(`🔌 Archivo nativo KiCad 7/8 descargado (${safeBase}.kicad_pcb).`);
  };

  const handleVerifyDrc = () => {
    const report = runPcbDrc(pcbState, pcbNets);
    setDrcResult(report);
    setDrcOpen(true);
    onNotify?.(
      report.passed
        ? `✓ DRC aprobado: 0 errores eléctricos (${report.warningCount} advertencias).`
        : `⚠️ DRC detectó ${report.errorCount} errores y ${report.warningCount} advertencias.`,
    );
  };

  const handleExportGerberZip = () => {
    const { zipBytes, files, zipFilename } = buildGerberZipBytes(pcbState, projectName);
    const copy = new Uint8Array(zipBytes.byteLength);
    copy.set(zipBytes);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = zipFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.(
      `📦 Paquete Gerber RS-274X + Excellon (.drl) + CPL descargado (${files.length} archivos en ${zipFilename}).`,
    );
  };

  const handleToggleGndPour = () => {
    const targetCopper: PcbCopperLayer =
      pcbState.board.layerCount === 2 && activeLayer === 'F.Cu' ? 'F.Cu' : 'B.Cu';
    onChangePcbState((prev) => ({
      ...prev,
      gndPour: {
        ...prev.gndPour,
        enabled: !prev.gndPour.enabled,
        layer: targetCopper,
      },
    }));
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 1 || e.button === 2) {
      e.preventDefault();
      dragActionRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: panMm.xMm,
        startPanY: panMm.yMm,
      };
      return;
    }

    const rawPt = clientToBoardMm(e.clientX, e.clientY);
    const nearPad = findNearestPad(rawPt.xMm, rawPt.yMm);
    const snapped = nearPad
      ? { xMm: nearPad.xMm, yMm: nearPad.yMm }
      : {
          xMm: snapMm(rawPt.xMm, pcbState.board.gridMm),
          yMm: snapMm(rawPt.yMm, pcbState.board.gridMm),
        };

    if (toolMode === 'via') {
      handleInsertViaAtPoint(snapped.xMm, snapped.yMm, nearPad?.netName);
      return;
    }

    if (toolMode === 'hole') {
      commitPcbWithHistory((prev) => addMountingHole(prev, snapped.xMm, snapped.yMm, 3.2, 6.0, 'M3'));
      onNotify?.(`🕳️ Taladro de montaje M3 colocado en (${snapped.xMm.toFixed(1)}, ${snapped.yMm.toFixed(1)} mm).`);
      return;
    }

    if (toolMode === 'silk') {
      const txt = silkDraftText.trim() || 'MagIA v1.0';
      commitPcbWithHistory((prev) => addSilkscreenText(prev, snapped.xMm, snapped.yMm, txt));
      onNotify?.(`🔤 Texto de serigrafía "${txt}" añadido en F.SilkS.`);
      return;
    }

    if (toolMode === 'measure') {
      if (!measurePoints || (measurePoints.p1.xMm !== measurePoints.p2.xMm || measurePoints.p1.yMm !== measurePoints.p2.yMm)) {
        setMeasurePoints({ p1: snapped, p2: snapped });
      } else {
        setMeasurePoints({ p1: measurePoints.p1, p2: snapped });
      }
      return;
    }

    if (toolMode === 'route') {
      const targetLayer: PcbCopperLayer = activeLayer === 'F.Cu' ? 'F.Cu' : 'B.Cu';
      if (!isCopperLayerAllowed(pcbState.board.layerCount, targetLayer)) {
        onNotify?.('⚠️ En modo 1 Cara solo puedes trazar en Bottom (B.Cu).');
        return;
      }
      if (!routeStart) {
        setRouteStart({
          xMm: snapped.xMm,
          yMm: snapped.yMm,
          netName: nearPad?.netName || `Net_${pcbState.tracks.length + 1}`,
        });
        setCursorMm(snapped);
      } else {
        const pts = build45OrOrthoTracePoints(
          routeStart.xMm,
          routeStart.yMm,
          snapped.xMm,
          snapped.yMm,
          routeAngleMode,
        );
        const res = addTrackSegmentsToPcb(pcbState, {
          netName: routeStart.netName,
          layer: targetLayer,
          points: pts,
          widthMm: trackWidthMm,
        });
        if (!res.ok) {
          onNotify?.(`⚠️ ${'reason' in res ? res.reason : 'No se pudo trazar la pista.'}`);
          return;
        }
        commitPcbWithHistory(res.state);
        // Si terminó sobre un pad distinto, cerrar la cadena; si no, continuar trazando desde aquí
        if (nearPad) {
          setRouteStart(null);
        } else {
          setRouteStart({ xMm: snapped.xMm, yMm: snapped.yMm, netName: routeStart.netName });
        }
      }
      return;
    }

    // Fondo del lienzo en modo select -> iniciar Pan suave si clic en espacio vacío
    if ((e.target as SVGElement).dataset.pcbBg === 'true') {
      setSelectedCompId(null);
      setSelectedTrackId(null);
      setSelectedViaId(null);
      dragActionRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: panMm.xMm,
        startPanY: panMm.yMm,
      };
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rawPt = clientToBoardMm(e.clientX, e.clientY);
    const nearPad = findNearestPad(rawPt.xMm, rawPt.yMm);
    const snapped = nearPad
      ? { xMm: nearPad.xMm, yMm: nearPad.yMm }
      : {
          xMm: snapMm(rawPt.xMm, pcbState.board.gridMm),
          yMm: snapMm(rawPt.yMm, pcbState.board.gridMm),
        };
    setCursorMm(snapped);

    const drag = dragActionRef.current;
    if (drag.kind === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const scale = Math.max(viewW / (rect.width || 1), viewH / (rect.height || 1));
      setPanMm({
        xMm: drag.startPanX - (e.clientX - drag.startClientX) * scale,
        yMm: drag.startPanY - (e.clientY - drag.startClientY) * scale,
      });
    } else if (drag.kind === 'move_comp') {
      const nextX = snapMm(rawPt.xMm - drag.offsetXMm, pcbState.board.gridMm);
      const nextY = snapMm(rawPt.yMm - drag.offsetYMm, pcbState.board.gridMm);
      onChangePcbState((prev) => ({
        ...prev,
        placements: prev.placements.map((p) =>
          p.instanceId === drag.instanceId ? { ...p, xMm: nextX, yMm: nextY } : p,
        ),
      }));
    }
  };

  const handleSvgPointerUp = () => {
    dragActionRef.current = { kind: 'none' };
  };

  const handleFocusViolation = (v: PcbDrcViolation) => {
    if (v.xMm === undefined || v.yMm === undefined) return;
    setFocusedDrcPoint({ xMm: v.xMm, yMm: v.yMm });
    setZoomFactor(1.7);
    setPanMm({
      xMm: v.xMm - (baseViewW / 1.7) / 2,
      yMm: v.yMm - (baseViewH / 1.7) / 2,
    });
  };

  const maskPalette = useMemo(
    () => getSolderMaskHexPalette(pcbState.board.solderMask),
    [pcbState.board.solderMask],
  );

  const previewRoutePts = useMemo(() => {
    if (toolMode !== 'route' || !routeStart || !cursorMm) return [];
    return build45OrOrthoTracePoints(
      routeStart.xMm,
      routeStart.yMm,
      cursorMm.xMm,
      cursorMm.yMm,
      routeAngleMode,
    );
  }, [toolMode, routeStart, cursorMm, routeAngleMode]);

  const edaBtnSx = {
    minWidth: 0,
    px: 0.85,
    py: 0.28,
    fontSize: '0.7rem',
    fontWeight: 700,
    textTransform: 'none' as const,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    color: '#E2E8F0',
    border: '1px solid rgba(51, 65, 85, 0.85)',
    borderRadius: 1.25,
    '&:hover': { backgroundColor: 'rgba(51, 65, 85, 0.95)' },
  };

  const activeToolSx = (active: boolean) => ({
    ...edaBtnSx,
    backgroundColor: active ? 'rgba(0, 245, 212, 0.18)' : edaBtnSx.backgroundColor,
    borderColor: active ? '#00F5D4' : 'rgba(51, 65, 85, 0.85)',
    color: active ? '#00F5D4' : '#CBD5E1',
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 }}>
      {/* BARRA RÁPIDA PCB (CONFIGURACIÓN PLACA · CAPAS · HERRAMIENTAS CAD · GERBER · VISTA 3D) */}
      <Box
        sx={{
          px: 1.25,
          py: 0.55,
          backgroundColor: 'rgba(11, 20, 34, 0.98)',
          borderBottom: '1px solid rgba(51, 65, 85, 0.85)',
          display: 'flex',
          flexDirection: 'column',
          gap: 0.55,
          flexShrink: 0,
        }}
      >
        {/* Fila A: Configuración de placa (1 vs 2 Caras, Dimensiones, Rejilla, Capa Activa) */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.7 }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={pcbState.board.layerCount}
            onChange={(_, val: PcbLayerCount | null) => handleLayerCountChange(val)}
            sx={{
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid rgba(51, 65, 85, 0.85)',
              '& .MuiToggleButton-root': {
                py: 0.25,
                px: 0.8,
                fontSize: '0.69rem',
                fontWeight: 800,
                textTransform: 'none',
                border: 0,
                color: '#94A3B8',
                '&.Mui-selected': { backgroundColor: '#10B981', color: '#031215' },
              },
            }}
          >
            <ToggleButton value={1}>1 Cara (B.Cu)</ToggleButton>
            <ToggleButton value={2}>2 Caras (F.Cu + B.Cu)</ToggleButton>
          </ToggleButtonGroup>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
            {BOARD_SIZE_PRESETS.map((pr) => (
              <Chip
                key={pr.label}
                size="small"
                clickable
                label={`${pr.label} mm`}
                onClick={() =>
                  onChangePcbState((prev) => ({
                    ...prev,
                    board: { ...prev.board, widthMm: pr.w, heightMm: pr.h },
                  }))
                }
                sx={{
                  height: 22,
                  fontSize: '0.66rem',
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  color:
                    pcbState.board.widthMm === pr.w && pcbState.board.heightMm === pr.h
                      ? '#031215'
                      : '#CBD5E1',
                  backgroundColor:
                    pcbState.board.widthMm === pr.w && pcbState.board.heightMm === pr.h
                      ? '#00F5D4'
                      : 'rgba(30,41,59,0.85)',
                }}
              />
            ))}
            <TextField
              size="small"
              type="number"
              value={pcbState.board.widthMm}
              onChange={(e) => {
                const v = Math.max(25, Math.min(300, Number(e.target.value) || 50));
                onChangePcbState((prev) => ({ ...prev, board: { ...prev.board, widthMm: v } }));
              }}
              sx={{ width: 56, '& input': { py: 0.28, px: 0.5, fontSize: '0.7rem', fontFamily: 'monospace', color: '#F8FAFC' } }}
            />
            <Typography variant="caption" sx={{ color: '#94A3B8' }}>×</Typography>
            <TextField
              size="small"
              type="number"
              value={pcbState.board.heightMm}
              onChange={(e) => {
                const v = Math.max(25, Math.min(300, Number(e.target.value) || 50));
                onChangePcbState((prev) => ({ ...prev, board: { ...prev.board, heightMm: v } }));
              }}
              sx={{ width: 56, '& input': { py: 0.28, px: 0.5, fontSize: '0.7rem', fontFamily: 'monospace', color: '#F8FAFC' } }}
            />
            <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.66rem' }}>mm</Typography>
          </Box>

          <FormControl size="small" sx={{ minWidth: 96 }}>
            <Select
              value={pcbState.board.gridMm}
              onChange={(e) =>
                onChangePcbState((prev) => ({
                  ...prev,
                  board: { ...prev.board, gridMm: Number(e.target.value) },
                }))
              }
              sx={{ fontSize: '0.69rem', fontFamily: 'monospace', color: '#E2E8F0', '& .MuiSelect-select': { py: 0.3 } }}
            >
              {GRID_OPTIONS_MM.map((g) => (
                <MenuItem key={g} value={g} sx={{ fontSize: '0.72rem', fontFamily: 'monospace' }}>
                  Grid {g} mm
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)' }} />

          {/* Selector de Capa Activa */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.45 }}>
            <Tooltip title={pcbState.board.layerCount === 1 ? 'Solo disponible en modo 2 Caras' : 'Capa superior de cobre'} arrow>
              <span>
                <Button
                  size="small"
                  disabled={pcbState.board.layerCount === 1}
                  onClick={() => setActiveLayer('F.Cu')}
                  sx={{
                    ...edaBtnSx,
                    borderColor: activeLayer === 'F.Cu' ? '#EF4444' : 'rgba(51,65,85,0.8)',
                    backgroundColor: activeLayer === 'F.Cu' ? 'rgba(239, 68, 68, 0.2)' : edaBtnSx.backgroundColor,
                    color: activeLayer === 'F.Cu' ? '#FCA5A5' : '#94A3B8',
                  }}
                >
                  🔴 Top (F.Cu)
                </Button>
              </span>
            </Tooltip>
            <Button
              size="small"
              onClick={() => setActiveLayer('B.Cu')}
              sx={{
                ...edaBtnSx,
                borderColor: activeLayer === 'B.Cu' ? '#38BDF8' : 'rgba(51,65,85,0.8)',
                backgroundColor: activeLayer === 'B.Cu' ? 'rgba(56, 189, 248, 0.2)' : edaBtnSx.backgroundColor,
                color: activeLayer === 'B.Cu' ? '#7DD3FC' : '#94A3B8',
              }}
            >
              🔵 Bottom (B.Cu)
            </Button>
            <Button
              size="small"
              onClick={() => setActiveLayer('F.SilkS')}
              sx={{
                ...edaBtnSx,
                borderColor: activeLayer === 'F.SilkS' ? '#FACC15' : 'rgba(51,65,85,0.8)',
                backgroundColor: activeLayer === 'F.SilkS' ? 'rgba(250, 204, 21, 0.18)' : edaBtnSx.backgroundColor,
                color: activeLayer === 'F.SilkS' ? '#FDE047' : '#94A3B8',
              }}
            >
              🟡 Serigrafía
            </Button>
            <Button
              size="small"
              onClick={() => setActiveLayer('Edge.Cuts')}
              sx={{
                ...edaBtnSx,
                borderColor: activeLayer === 'Edge.Cuts' ? '#E2E8F0' : 'rgba(51,65,85,0.8)',
                backgroundColor: activeLayer === 'Edge.Cuts' ? 'rgba(226, 232, 240, 0.16)' : edaBtnSx.backgroundColor,
                color: activeLayer === 'Edge.Cuts' ? '#F8FAFC' : '#94A3B8',
              }}
            >
              ⬜ Borde
            </Button>
          </Box>
        </Box>

        {/* Fila B: Herramientas CAD, Auto-Router, DRC, Gerber ZIP y Vista 3D */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.6, justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.6 }}>
            <Button
              size="small"
              startIcon={<NearMeRoundedIcon sx={{ fontSize: '14px !important' }} />}
              onClick={() => {
                setToolMode('select');
                setRouteStart(null);
              }}
              sx={activeToolSx(toolMode === 'select')}
            >
              Mover (Esc)
            </Button>
            <Button
              size="small"
              startIcon={<RotateRightRoundedIcon sx={{ fontSize: '14px !important' }} />}
              disabled={!selectedCompId}
              onClick={handleRotateSelected}
              sx={edaBtnSx}
            >
              Rotar (R)
            </Button>
            <Button
              size="small"
              startIcon={<TimelineRoundedIcon sx={{ fontSize: '14px !important' }} />}
              onClick={() => setToolMode('route')}
              sx={activeToolSx(toolMode === 'route')}
            >
              Pista (W)
            </Button>
            <FormControl size="small" sx={{ minWidth: 118 }}>
              <Select
                value={trackWidthMm}
                onChange={(e) => setTrackWidthMm(Number(e.target.value))}
                sx={{ fontSize: '0.69rem', fontFamily: 'monospace', color: '#FDE68A', '& .MuiSelect-select': { py: 0.3 } }}
              >
                {TRACK_WIDTH_OPTIONS_MM.map((tw) => (
                  <MenuItem key={tw.val} value={tw.val} sx={{ fontSize: '0.72rem', fontFamily: 'monospace' }}>
                    {tw.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button
              size="small"
              onClick={() => setRouteAngleMode((m) => (m === '45deg' ? 'ortho' : '45deg'))}
              sx={edaBtnSx}
            >
              {routeAngleMode === '45deg' ? '📐 45°' : '📏 90°'}
            </Button>

            <Tooltip title="Insertar vía metalizada / Cambiar cara F.Cu ↔ B.Cu (V)" arrow>
              <span>
                <Button
                  size="small"
                  disabled={pcbState.board.layerCount !== 2}
                  startIcon={<RadioButtonCheckedRoundedIcon sx={{ fontSize: '14px !important' }} />}
                  onClick={() => {
                    if (routeStart && cursorMm) {
                      handleInsertViaAtPoint(cursorMm.xMm, cursorMm.yMm, routeStart.netName);
                    } else {
                      setToolMode('via');
                    }
                  }}
                  sx={activeToolSx(toolMode === 'via')}
                >
                  Vía (V)
                </Button>
              </span>
            </Tooltip>

            <Button
              size="small"
              startIcon={<LayersRoundedIcon sx={{ fontSize: '14px !important' }} />}
              onClick={handleToggleGndPour}
              sx={activeToolSx(pcbState.gndPour.enabled)}
            >
              Plano GND {pcbState.gndPour.enabled ? `(${pcbState.gndPour.layer})` : ''}
            </Button>

            <Button
              size="small"
              startIcon={<AutoFixHighRoundedIcon sx={{ fontSize: '14px !important', color: '#FACC15' }} />}
              onClick={handleAutoRoute}
              sx={edaBtnSx}
            >
              Auto-Rutear
            </Button>

            <Tooltip title="Colocar taladro de montaje M3 (3.2 mm)" arrow>
              <Button
                size="small"
                startIcon={<AdjustRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={() => {
                  setToolMode('hole');
                  setRouteStart(null);
                }}
                sx={activeToolSx(toolMode === 'hole')}
              >
                Taladro M3
              </Button>
            </Tooltip>

            <Tooltip title="Añadir automáticamente 4 agujeros M3 simétricos en las esquinas de la placa" arrow>
              <Button
                size="small"
                onClick={() => {
                  commitPcbWithHistory((prev) => addCornerMountingHolesM3(prev, 4.0));
                  onNotify?.('🕳️ 4 agujeros de montaje M3 colocados en esquinas.');
                }}
                sx={edaBtnSx}
              >
                4× M3
              </Button>
            </Tooltip>

            <Button
              size="small"
              startIcon={<TextFieldsRoundedIcon sx={{ fontSize: '14px !important' }} />}
              onClick={() => {
                setToolMode('silk');
                setActiveLayer('F.SilkS');
                setRouteStart(null);
              }}
              sx={activeToolSx(toolMode === 'silk')}
            >
              Texto Silk
            </Button>
            {toolMode === 'silk' && (
              <TextField
                size="small"
                value={silkDraftText}
                onChange={(e) => setSilkDraftText(e.target.value)}
                placeholder="Texto serigrafía..."
                sx={{ width: 108, '& input': { py: 0.25, px: 0.6, fontSize: '0.69rem', fontFamily: 'monospace', color: '#FDE047' } }}
              />
            )}

            <Button
              size="small"
              startIcon={<StraightenRoundedIcon sx={{ fontSize: '14px !important' }} />}
              onClick={() => {
                setToolMode('measure');
                setRouteStart(null);
                setMeasurePoints(null);
              }}
              sx={activeToolSx(toolMode === 'measure')}
            >
              Medir (M)
            </Button>

            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)' }} />

            <Tooltip title={`Deshacer PCB (Ctrl+Z · ${pcbHistory.undoStack.length})`} arrow>
              <span>
                <IconButton size="small" disabled={pcbHistory.undoStack.length === 0} onClick={handlePcbUndo} sx={{ color: '#CBD5E1', p: 0.3 }}>
                  <UndoRoundedIcon sx={{ fontSize: 15 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={`Rehacer PCB (Ctrl+Y · ${pcbHistory.redoStack.length})`} arrow>
              <span>
                <IconButton size="small" disabled={pcbHistory.redoStack.length === 0} onClick={handlePcbRedo} sx={{ color: '#CBD5E1', p: 0.3 }}>
                  <RedoRoundedIcon sx={{ fontSize: 15 }} />
                </IconButton>
              </span>
            </Tooltip>

            <Button
              size="small"
              startIcon={<VerifiedRoundedIcon sx={{ fontSize: '14px !important', color: drcResult && !drcResult.passed ? '#F87171' : '#34D399' }} />}
              onClick={handleVerifyDrc}
              sx={edaBtnSx}
            >
              Verificar DRC
            </Button>

            {(selectedTrackId || selectedViaId || selectedHoleId || selectedSilkId) && (
              <Button
                size="small"
                startIcon={<DeleteOutlineRoundedIcon sx={{ fontSize: '14px !important', color: '#F87171' }} />}
                onClick={handleDeleteSelectedItem}
                sx={edaBtnSx}
              >
                Borrar
              </Button>
            )}

            {pcbState.tracks.length > 0 && (
              <Button
                size="small"
                onClick={() => {
                  commitPcbWithHistory((prev) => ({ ...prev, tracks: [], vias: [] }));
                  onNotify?.('🧹 Pistas y vías borradas (huellas intactas).');
                }}
                sx={edaBtnSx}
              >
                Limpiar Pistas
              </Button>
            )}

            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)' }} />

            <Button
              size="small"
              startIcon={<SaveRoundedIcon sx={{ fontSize: '14px !important', color: '#34D399' }} />}
              onClick={(e) => setPcbSaveMenuAnchor(e.currentTarget)}
              sx={{ ...edaBtnSx, borderColor: 'rgba(52, 211, 153, 0.5)' }}
            >
              Guardar PCB ▾
            </Button>

            <Button
              size="small"
              startIcon={<Inventory2RoundedIcon sx={{ fontSize: '14px !important', color: '#38BDF8' }} />}
              onClick={handleExportGerberZip}
              sx={edaBtnSx}
            >
              Gerber (.zip)
            </Button>

            <Button
              size="small"
              variant="contained"
              startIcon={<ViewInArRoundedIcon sx={{ fontSize: '15px !important' }} />}
              onClick={() => setViewer3DOpen(true)}
              sx={{
                minWidth: 0,
                px: 1.15,
                py: 0.3,
                fontSize: '0.71rem',
                fontWeight: 900,
                textTransform: 'none',
                backgroundColor: '#00F5D4',
                color: '#031215',
                '&:hover': { backgroundColor: '#22F7DC' },
              }}
            >
              Vista 3D
            </Button>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <IconButton size="small" onClick={() => setZoomFactor((z) => Math.max(0.45, z - 0.15))} sx={{ color: '#CBD5E1', p: 0.25 }}>
              <ZoomOutRoundedIcon sx={{ fontSize: 15 }} />
            </IconButton>
            <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.68rem', color: '#CBD5E1' }}>
              {Math.round(zoomFactor * 100)}%
            </Typography>
            <IconButton size="small" onClick={() => setZoomFactor((z) => Math.min(3.0, z + 0.15))} sx={{ color: '#CBD5E1', p: 0.25 }}>
              <ZoomInRoundedIcon sx={{ fontSize: 15 }} />
            </IconButton>
            <IconButton size="small" onClick={handleCenterBoard} sx={{ color: '#CBD5E1', p: 0.25 }}>
              <CenterFocusStrongRoundedIcon sx={{ fontSize: 15 }} />
            </IconButton>
            <Chip
              size="small"
              label={`Ratsnest: ${ratsnestLines.length} · Pistas: ${pcbState.tracks.length} · Vías: ${pcbState.vias.length}`}
              sx={{
                height: 21,
                fontSize: '0.65rem',
                fontFamily: 'monospace',
                fontWeight: 700,
                backgroundColor: 'rgba(15, 23, 42, 0.85)',
                color: ratsnestLines.length === 0 ? '#34D399' : '#FDE047',
                border: '1px solid rgba(51, 65, 85, 0.85)',
              }}
            />
          </Box>
        </Box>
      </Box>

      {/* PANEL DE REPORTE DRC COLAPSABLE */}
      {drcOpen && drcResult && (
        <Box
          sx={{
            px: 1.5,
            py: 0.9,
            backgroundColor: 'rgba(7, 17, 25, 0.96)',
            borderBottom: '1px solid rgba(51, 65, 85, 0.85)',
            maxHeight: 165,
            overflowY: 'auto',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="caption" fontWeight={800} sx={{ color: drcResult.passed ? '#34D399' : '#F87171' }}>
              ✓ Design Rule Check (DRC): {drcResult.errorCount} errores · {drcResult.warningCount} advertencias
            </Typography>
            <IconButton size="small" onClick={() => setDrcOpen(false)} sx={{ color: '#94A3B8', p: 0.25 }}>
              <CloseRoundedIcon sx={{ fontSize: 15 }} />
            </IconButton>
          </Box>
          {drcResult.violations.length === 0 ? (
            <Alert severity="success" sx={{ py: 0.2, fontSize: '0.74rem' }}>
              Placa libre de cortocircuitos, colisiones y redes sin rutear. Lista para fabricación Gerber.
            </Alert>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
              {drcResult.violations.map((v) => (
                <Box
                  key={v.id}
                  onClick={() => handleFocusViolation(v)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.75,
                    px: 0.9,
                    py: 0.4,
                    borderRadius: 1,
                    cursor: 'pointer',
                    backgroundColor: v.severity === 'error' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 158, 11, 0.12)',
                    border: `1px solid ${v.severity === 'error' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
                    '&:hover': { backgroundColor: 'rgba(56, 189, 248, 0.16)' },
                  }}
                >
                  {v.severity === 'error' ? (
                    <ErrorOutlineRoundedIcon sx={{ fontSize: 15, color: '#F87171' }} />
                  ) : (
                    <WarningAmberRoundedIcon sx={{ fontSize: 15, color: '#FBBF24' }} />
                  )}
                  <Typography variant="caption" sx={{ color: '#E2E8F0', fontSize: '0.72rem' }}>
                    {v.message}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      )}

      {/* LIENZO INTERACTIVO PCB (COORDENADAS EN MILÍMETROS REALES) */}
      <Box
        sx={{
          flexGrow: 1,
          minHeight: 0,
          position: 'relative',
          backgroundColor: isCanvasLight ? '#E2E8F0' : '#050C12',
          overflow: 'hidden',
        }}
      >
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          viewBox={`${panMm.xMm} ${panMm.yMm} ${viewW} ${viewH}`}
          preserveAspectRatio="xMidYMid meet"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            touchAction: 'none',
            userSelect: 'none',
            cursor: toolMode === 'route' || toolMode === 'via' ? 'crosshair' : 'default',
          }}
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerLeave={handleSvgPointerUp}
          onWheel={(e) => {
            e.preventDefault();
            setZoomFactor((z) => Math.max(0.4, Math.min(3.5, z * (e.deltaY > 0 ? 0.92 : 1.09))));
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            if (routeStart) setRouteStart(null);
          }}
        >
          <defs>
            <pattern id="pcbMmMinor" width="2.54" height="2.54" patternUnits="userSpaceOnUse">
              <circle cx="0.2" cy="0.2" r="0.12" fill="rgba(148, 163, 184, 0.35)" />
            </pattern>
            <pattern id="pcbMmMajor" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="0.12" />
            </pattern>
          </defs>

          <rect
            data-pcb-bg="true"
            x={-400}
            y={-400}
            width={1000}
            height={1000}
            fill={isCanvasLight ? '#E2E8F0' : '#050C12'}
          />

          {/* Sustrato interior de la placa PCB */}
          <rect
            data-pcb-bg="true"
            x={0}
            y={0}
            width={pcbState.board.widthMm}
            height={pcbState.board.heightMm}
            rx={pcbState.board.cornerRadiusMm}
            fill={maskPalette.boardDark}
            fillOpacity={0.85}
          />
          <rect
            data-pcb-bg="true"
            x={0}
            y={0}
            width={pcbState.board.widthMm}
            height={pcbState.board.heightMm}
            fill="url(#pcbMmMinor)"
          />
          <rect
            data-pcb-bg="true"
            x={0}
            y={0}
            width={pcbState.board.widthMm}
            height={pcbState.board.heightMm}
            fill="url(#pcbMmMajor)"
          />

          {/* Plano de Masa GND (GND Pour) */}
          {pcbState.gndPour.enabled && (
            <rect
              data-pcb-bg="true"
              x={0.8}
              y={0.8}
              width={Math.max(0, pcbState.board.widthMm - 1.6)}
              height={Math.max(0, pcbState.board.heightMm - 1.6)}
              fill={pcbState.gndPour.layer === 'F.Cu' ? '#EF4444' : '#0284C7'}
              fillOpacity={0.18}
              stroke={pcbState.gndPour.layer === 'F.Cu' ? '#EF4444' : '#38BDF8'}
              strokeWidth={0.25}
              strokeDasharray="1.2 0.8"
            />
          )}

          {/* Borde Edge.Cuts */}
          <rect
            x={0}
            y={0}
            width={pcbState.board.widthMm}
            height={pcbState.board.heightMm}
            rx={pcbState.board.cornerRadiusMm}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={activeLayer === 'Edge.Cuts' ? 0.55 : 0.3}
          />

          {/* Pistas capa Bottom B.Cu (Azul) */}
          {pcbState.tracks
            .filter((t) => t.layer === 'B.Cu')
            .map((t) => {
              const isSel = selectedTrackId === t.id;
              return (
                <line
                  key={t.id}
                  x1={t.x1Mm}
                  y1={t.y1Mm}
                  x2={t.x2Mm}
                  y2={t.y2Mm}
                  stroke={isSel ? '#FACC15' : '#38BDF8'}
                  strokeWidth={t.widthMm}
                  strokeLinecap="round"
                  opacity={activeLayer === 'B.Cu' ? 0.95 : 0.65}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTrackId(t.id);
                    setSelectedCompId(null);
                    setSelectedViaId(null);
                  }}
                />
              );
            })}

          {/* Pistas capa Top F.Cu (Rojo, solo en modo 2 caras) */}
          {pcbState.board.layerCount === 2 &&
            pcbState.tracks
              .filter((t) => t.layer === 'F.Cu')
              .map((t) => {
                const isSel = selectedTrackId === t.id;
                return (
                  <line
                    key={t.id}
                    x1={t.x1Mm}
                    y1={t.y1Mm}
                    x2={t.x2Mm}
                    y2={t.y2Mm}
                    stroke={isSel ? '#FACC15' : '#EF4444'}
                    strokeWidth={t.widthMm}
                    strokeLinecap="round"
                    opacity={activeLayer === 'F.Cu' ? 0.95 : 0.7}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTrackId(t.id);
                      setSelectedCompId(null);
                      setSelectedViaId(null);
                    }}
                  />
                );
              })}

          {/* Vías metalizadas (solo en modo 2 caras) */}
          {pcbState.board.layerCount === 2 &&
            pcbState.vias.map((v) => {
              const isSel = selectedViaId === v.id;
              return (
                <g
                  key={v.id}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedViaId(v.id);
                    setSelectedTrackId(null);
                    setSelectedCompId(null);
                  }}
                >
                  <circle
                    cx={v.xMm}
                    cy={v.yMm}
                    r={v.padDiameterMm / 2}
                    fill={isSel ? '#FACC15' : '#F59E0B'}
                    stroke="#FFFBEB"
                    strokeWidth={0.08}
                  />
                  <circle cx={v.xMm} cy={v.yMm} r={v.drillMm / 2} fill="#050C12" />
                </g>
              );
            })}

          {/* Huellas de componentes (F.SilkS + Pads THT + Nombre/Referencia) */}
          {pcbState.placements.map((comp) => {
            const isSel = selectedCompId === comp.instanceId;
            return (
              <g key={comp.instanceId}>
                {/* Serigrafía rotada alrededor de (comp.xMm, comp.yMm) */}
                <g
                  transform={`translate(${comp.xMm}, ${comp.yMm}) rotate(${comp.rotation})`}
                  style={{ cursor: toolMode === 'select' ? 'move' : 'crosshair' }}
                  onPointerDown={(e) => {
                    if (toolMode !== 'select' || e.button !== 0) return;
                    e.stopPropagation();
                    const pt = clientToBoardMm(e.clientX, e.clientY);
                    setSelectedCompId(comp.instanceId);
                    setSelectedTrackId(null);
                    setSelectedViaId(null);
                    dragActionRef.current = {
                      kind: 'move_comp',
                      instanceId: comp.instanceId,
                      offsetXMm: pt.xMm - comp.xMm,
                      offsetYMm: pt.yMm - comp.yMm,
                    };
                  }}
                >
                  <rect
                    x={-comp.footprint.courtyardWidthMm / 2}
                    y={-comp.footprint.courtyardHeightMm / 2}
                    width={comp.footprint.courtyardWidthMm}
                    height={comp.footprint.courtyardHeightMm}
                    fill="transparent"
                    stroke={isSel ? '#00F5D4' : 'rgba(148,163,184,0.22)'}
                    strokeWidth={isSel ? 0.25 : 0.1}
                    strokeDasharray="0.6 0.4"
                  />
                  {comp.footprint.silkscreenLinesMm.map((seg, idx) => (
                    <line
                      key={idx}
                      x1={seg.x1Mm}
                      y1={seg.y1Mm}
                      x2={seg.x2Mm}
                      y2={seg.y2Mm}
                      stroke={isSel ? '#00F5D4' : '#FACC15'}
                      strokeWidth={0.22}
                    />
                  ))}
                  <text
                    x={0}
                    y={-comp.footprint.bodyHeightMm / 2 - 1.0}
                    textAnchor="middle"
                    fontSize={1.7}
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill={isSel ? '#00F5D4' : '#FDE047'}
                  >
                    {comp.refDes}
                  </text>
                </g>

                {/* Pads THT con nombre de red */}
                {comp.footprint.pads.map((pad) => {
                  const pos = getPcbPadWorldPositionMm(comp, pad);
                  const netName = padNetLookup.get(`${comp.instanceId}:${pad.pinId}`) || '';
                  const rotSwap = comp.rotation === 90 || comp.rotation === 270;
                  const pw = rotSwap ? pad.padHeightMm : pad.padWidthMm;
                  const ph = rotSwap ? pad.padWidthMm : pad.padHeightMm;
                  const padFill =
                    pcbState.board.finish === 'ENIG' ? '#F59E0B' : '#CBD5E1';
                  return (
                    <g key={`${comp.instanceId}:${pad.pinId}`}>
                      <title>{`${comp.refDes}:${pad.pinId}${netName ? ` · Red: ${netName}` : ''}`}</title>
                      {pad.shape === 'rect' ? (
                        <rect
                          x={pos.xMm - pw / 2}
                          y={pos.yMm - ph / 2}
                          width={pw}
                          height={ph}
                          fill={padFill}
                          stroke="#94A3B8"
                          strokeWidth={0.08}
                        />
                      ) : (
                        <ellipse
                          cx={pos.xMm}
                          cy={pos.yMm}
                          rx={pw / 2}
                          ry={ph / 2}
                          fill={padFill}
                          stroke="#94A3B8"
                          strokeWidth={0.08}
                        />
                      )}
                      {pad.drillMm > 0 && (
                        <circle cx={pos.xMm} cy={pos.yMm} r={pad.drillMm / 2} fill="#050C12" />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Guías elásticas Ratsnest (conexiones pendientes) */}
          {ratsnestLines.map((rl, idx) => (
            <line
              key={`${rl.netName}_${idx}`}
              x1={rl.x1Mm}
              y1={rl.y1Mm}
              x2={rl.x2Mm}
              y2={rl.y2Mm}
              stroke="#FDE047"
              strokeWidth={0.18}
              strokeDasharray="0.9 0.7"
              opacity={0.78}
              pointerEvents="none"
            />
          ))}

          {/* Previsualización en vivo de pista en curso */}
          {previewRoutePts.length >= 2 && (
            <polyline
              points={previewRoutePts.map((p) => `${p.xMm},${p.yMm}`).join(' ')}
              fill="none"
              stroke={activeLayer === 'F.Cu' ? '#FCA5A5' : '#7DD3FC'}
              strokeWidth={trackWidthMm}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="1.2 0.6"
              opacity={0.9}
              pointerEvents="none"
            />
          )}

          {/* Agujeros de montaje M3 */}
          {(pcbState.mountingHoles || []).map((mh) => {
            const isSel = selectedHoleId === mh.id;
            return (
              <g
                key={mh.id}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedHoleId(mh.id);
                  setSelectedCompId(null);
                  setSelectedTrackId(null);
                  setSelectedViaId(null);
                  setSelectedSilkId(null);
                }}
              >
                <circle
                  cx={mh.xMm}
                  cy={mh.yMm}
                  r={mh.padDiameterMm / 2}
                  fill={isSel ? '#FACC15' : '#94A3B8'}
                  stroke="#E2E8F0"
                  strokeWidth={0.18}
                />
                <circle cx={mh.xMm} cy={mh.yMm} r={mh.drillMm / 2} fill="#050C12" />
                {mh.label && (
                  <text
                    x={mh.xMm}
                    y={mh.yMm - mh.padDiameterMm / 2 - 0.6}
                    textAnchor="middle"
                    fontSize={1.35}
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#FDE047"
                  >
                    {mh.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Textos libres de serigrafía F.SilkS */}
          {pcbState.silkscreen.map((s) => {
            if (s.kind !== 'text' || !s.text) return null;
            const isSel = selectedSilkId === s.id;
            return (
              <text
                key={s.id}
                x={s.xMm}
                y={s.yMm}
                fontSize={2.0}
                fontFamily="monospace"
                fontWeight="bold"
                fill={isSel ? '#00F5D4' : '#FDE047'}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedSilkId(s.id);
                  setSelectedCompId(null);
                  setSelectedTrackId(null);
                  setSelectedViaId(null);
                  setSelectedHoleId(null);
                }}
              >
                {s.text}
              </text>
            );
          })}

          {/* Regla de medición en vivo (mm y mils) */}
          {measurePoints && (() => {
            const p1 = measurePoints.p1;
            const p2 =
              toolMode === 'measure' &&
              p1.xMm === measurePoints.p2.xMm &&
              p1.yMm === measurePoints.p2.yMm &&
              cursorMm
                ? cursorMm
                : measurePoints.p2;
            const dx = Math.abs(p2.xMm - p1.xMm);
            const dy = Math.abs(p2.yMm - p1.yMm);
            const distMm = Math.hypot(dx, dy);
            const distMil = distMm / 0.0254;
            const mx = (p1.xMm + p2.xMm) / 2;
            const my = (p1.yMm + p2.yMm) / 2;
            return (
              <g pointerEvents="none">
                <line x1={p1.xMm} y1={p1.yMm} x2={p2.xMm} y2={p2.yMm} stroke="#00F5D4" strokeWidth={0.32} strokeDasharray="0.9 0.5" />
                <circle cx={p1.xMm} cy={p1.yMm} r={0.65} fill="#00F5D4" />
                <circle cx={p2.xMm} cy={p2.yMm} r={0.65} fill="#00F5D4" />
                <rect x={mx - 12} y={my - 4.4} width={24} height={3.6} rx={0.7} fill="rgba(2, 16, 22, 0.92)" stroke="#00F5D4" strokeWidth={0.18} />
                <text x={mx} y={my - 2.0} textAnchor="middle" fontSize={1.5} fontFamily="monospace" fontWeight="bold" fill="#00F5D4">
                  {distMm.toFixed(2)} mm ({Math.round(distMil)} mil)
                </text>
              </g>
            );
          })()}

          {/* Marcador de violación DRC enfocada */}
          {focusedDrcPoint && (
            <circle
              cx={focusedDrcPoint.xMm}
              cy={focusedDrcPoint.yMm}
              r={2.8}
              fill="none"
              stroke="#EF4444"
              strokeWidth={0.45}
              strokeDasharray="0.9 0.5"
              pointerEvents="none"
            />
          )}
        </svg>

        {/* Pie informativo de coordenadas y capa activa */}
        <Paper
          elevation={0}
          sx={{
            position: 'absolute',
            left: 10,
            bottom: 8,
            px: 1,
            py: 0.35,
            backgroundColor: 'rgba(4, 16, 22, 0.88)',
            border: '1px solid rgba(51, 65, 85, 0.8)',
            borderRadius: 1.5,
            pointerEvents: 'none',
          }}
        >
          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.68rem', color: '#CBD5E1' }}>
            Capa activa: <strong style={{ color: activeLayer === 'F.Cu' ? '#FCA5A5' : '#7DD3FC' }}>{activeLayer}</strong>
            {' · '}X: {cursorMm ? cursorMm.xMm.toFixed(2) : '0.00'} mm · Y: {cursorMm ? cursorMm.yMm.toFixed(2) : '0.00'} mm
            {routeStart ? ` · Trazando red "${routeStart.netName}" (V = Vía, Clic der. / Esc = Terminar)` : ''}
            {toolMode === 'measure' ? ' · Regla activa: clic en 2 puntos para medir' : ''}
            {toolMode === 'hole' ? ' · Taladro M3: clic sobre la placa para perforar' : ''}
            {toolMode === 'silk' ? ` · Serigrafía: clic para colocar "${silkDraftText}"` : ''}
          </Typography>
        </Paper>
      </Box>

      {/* INPUT OCULTO PARA ABRIR DISEÑO PCB DESDE PC (.magia.pcb.json) */}
      <input
        ref={pcbFileInputRef}
        type="file"
        accept=".json,.pcb.json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            void handleImportPcbLocalFile(f);
            e.target.value = '';
          }
        }}
      />

      {/* MENÚ GUARDAR / ABRIR / EXPORTAR DISEÑO PCB */}
      <Menu
        anchorEl={pcbSaveMenuAnchor}
        open={Boolean(pcbSaveMenuAnchor)}
        onClose={() => setPcbSaveMenuAnchor(null)}
        PaperProps={{
          sx: {
            backgroundColor: '#04171A',
            border: '1px solid rgba(0, 245, 212, 0.45)',
            minWidth: 265,
            color: '#E2E8F0',
          },
        }}
      >
        <MenuItem onClick={handleSavePcbLocalFile} sx={{ fontSize: '0.8rem', fontWeight: 700, gap: 1 }}>
          <SaveRoundedIcon sx={{ fontSize: 16, color: '#00F5D4' }} />
          💻 Guardar PCB en PC (.magia.pcb.json)
        </MenuItem>
        <MenuItem
          onClick={() => {
            setPcbSaveMenuAnchor(null);
            pcbFileInputRef.current?.click();
          }}
          sx={{ fontSize: '0.8rem', fontWeight: 700, gap: 1 }}
        >
          <FolderOpenRoundedIcon sx={{ fontSize: 16, color: '#38BDF8' }} />
          📂 Abrir PCB desde PC (.magia.pcb.json)
        </MenuItem>
        {onSavePcbToCloud && (
          <MenuItem
            onClick={() => {
              setPcbSaveMenuAnchor(null);
              onSavePcbToCloud();
            }}
            sx={{ fontSize: '0.8rem', fontWeight: 700, gap: 1 }}
          >
            <SaveRoundedIcon sx={{ fontSize: 16, color: '#34D399' }} />
            ☁️ Guardar PCB en Proyecto / Nube
          </MenuItem>
        )}
        <Divider sx={{ borderColor: 'rgba(51, 65, 85, 0.8)' }} />
        <MenuItem onClick={handleExportKiCadPcb} sx={{ fontSize: '0.8rem', fontWeight: 700, gap: 1 }}>
          <Inventory2RoundedIcon sx={{ fontSize: 16, color: '#FACC15' }} />
          🔌 Exportar KiCad PCB (.kicad_pcb)
        </MenuItem>
      </Menu>

      {/* VISOR 3D INTERACTIVO DE PRE-PRODUCCIÓN (CARGA DIFERIDA THREE.JS) */}
      {viewer3DOpen && (
        <Suspense fallback={null}>
          <Pcb3DViewerModal
            open={viewer3DOpen}
            onClose={() => setViewer3DOpen(false)}
            pcbState={pcbState}
            onChangeBoardAppearance={(patch) =>
              onChangePcbState((prev) => ({
                ...prev,
                board: { ...prev.board, ...patch },
              }))
            }
            onNotify={onNotify}
          />
        </Suspense>
      )}
    </Box>
  );
};
