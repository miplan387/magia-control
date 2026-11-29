import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CropSquareRoundedIcon from '@mui/icons-material/CropSquareRounded';
import FilterNoneRoundedIcon from '@mui/icons-material/FilterNoneRounded';
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded';
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ListAltRoundedIcon from '@mui/icons-material/ListAltRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import OpenWithRoundedIcon from '@mui/icons-material/OpenWithRounded';
import PanToolRoundedIcon from '@mui/icons-material/PanToolRounded';
import RotateRightRoundedIcon from '@mui/icons-material/RotateRightRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import type {
  CircuitWire,
  ElectronicComponentDef,
  PlacedComponent,
} from '../../lib/electronicComponentsCatalog';
import {
  buildKiCadSchematicModel,
  clampFloatingWindowRect,
  createDefaultTitleBlock,
  escapeSvgLabel,
  generateKiCadNetlistContent,
  generateKiCadSchContent,
  loadKiCadTitleBlock,
  moveKiCadSelectedGroup,
  rotateKiCadSelectedSymbols,
  runKiCadErc,
  saveKiCadTitleBlock,
  selectKiCadEntitiesInRect,
  stretchWireSegment2D,
  stretchWireVertex2D,
  toggleFloatingWindowMaximize,
} from '../../lib/kicadExporter';
import type { Point2D } from '../../lib/canvasEditorEngine';
import type {
  ErcReport,
  FloatingWindowRect,
  KiCadPinInstance,
  KiCadSelectionRect,
  KiCadSymbolInstance,
  KiCadTitleBlock,
  SchematicLayoutOverrides,
} from '../../lib/kicadExporter';
import { exportBomToCsv, generateBomFromCircuit } from '../../lib/bomGenerator';

export interface KiCadSchematicModalProps {
  open: boolean;
  onClose: () => void;
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  projectId?: string;
  projectName: string;
  boardName: string;
  authorName?: string;
  zIndex?: number;
  onFocus?: () => void;
  onNotify?: (message: string) => void;
}

interface KiCadPalette {
  paperBg: string;
  gridDot: string;
  frameStroke: string;
  icFill: string;
  icHeaderFill: string;
  stroke: string;
  pinStroke: string;
  wireStroke: string;
  wireSelectedStroke: string;
  junctionFill: string;
  refText: string;
  valText: string;
  pinNameText: string;
  pinNumText: string;
  titleBlockBg: string;
  titleText: string;
  selectionStroke: string;
}

const CLASSIC_PALETTE: KiCadPalette = {
  paperBg: '#F8F8F2',
  gridDot: '#CFCFC2',
  frameStroke: '#840000',
  icFill: '#FFFFC2',
  icHeaderFill: '#F4F4A8',
  stroke: '#840000',
  pinStroke: '#840000',
  wireStroke: '#008400',
  wireSelectedStroke: '#0064FF',
  junctionFill: '#008400',
  refText: '#006464',
  valText: '#006464',
  pinNameText: '#006464',
  pinNumText: '#840000',
  titleBlockBg: '#F8F8F2',
  titleText: '#333333',
  selectionStroke: '#0064FF',
};

const DARK_PALETTE: KiCadPalette = {
  paperBg: '#041216',
  gridDot: '#12363E',
  frameStroke: '#00F5D4',
  icFill: '#0A2229',
  icHeaderFill: '#10343E',
  stroke: '#00F5D4',
  pinStroke: '#FF66EE',
  wireStroke: '#22C55E',
  wireSelectedStroke: '#FDE047',
  junctionFill: '#00F5D4',
  refText: '#FF66EE',
  valText: '#FDE047',
  pinNameText: '#7DD3FC',
  pinNumText: '#FDBA74',
  titleBlockBg: '#061A20',
  titleText: '#CBD5E1',
  selectionStroke: '#FDE047',
};

function triggerTextDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const safeFile = filename.replace(/[^a-zA-Z0-9._-]/g, '_') || 'esquematico_magia';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFile;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getPinAnchorForBox(
  sym: KiCadSymbolInstance,
  pin: KiCadPinInstance,
): { ix: number; iy: number; textAnchor: 'start' | 'middle' | 'end'; lx: number; ly: number } {
  const cx = sym.x + sym.width / 2;
  const cy = sym.y + sym.height / 2;
  const dx = pin.worldX - cx;
  const dy = pin.worldY - cy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx < 0) {
      return { ix: pin.worldX + 10, iy: pin.worldY, textAnchor: 'start', lx: pin.worldX + 13, ly: pin.worldY + 3 };
    }
    return { ix: pin.worldX - 10, iy: pin.worldY, textAnchor: 'end', lx: pin.worldX - 13, ly: pin.worldY + 3 };
  }
  if (dy < 0) {
    return { ix: pin.worldX, iy: pin.worldY + 10, textAnchor: 'middle', lx: pin.worldX, ly: pin.worldY + 19 };
  }
  return { ix: pin.worldX, iy: pin.worldY - 10, textAnchor: 'middle', lx: pin.worldX, ly: pin.worldY - 13 };
}

function renderKiCadSymbolArtwork(
  sym: KiCadSymbolInstance,
  p: KiCadPalette,
  selected: boolean,
  interactive: boolean,
  onSymbolPointerDown: (e: React.PointerEvent<SVGGElement>, sym: KiCadSymbolInstance) => void,
): React.ReactNode {
  const { x, y, width: w, height: h, rotation, symbolType } = sym;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rotTransform = rotation !== 0 ? `rotate(${rotation} ${cx} ${cy})` : undefined;

  const isCompactPassive =
    symbolType === 'resistor' ||
    symbolType === 'potentiometer' ||
    symbolType === 'capacitor' ||
    symbolType === 'inductor' ||
    symbolType === 'diode' ||
    symbolType === 'zener' ||
    symbolType === 'led' ||
    symbolType === 'battery' ||
    symbolType === 'dc_source' ||
    symbolType === 'gnd' ||
    symbolType === 'power_rail' ||
    symbolType === 'button' ||
    symbolType === 'switch_spdt';

  const isGateOrTransistor =
    symbolType === 'npn' ||
    symbolType === 'mosfet' ||
    symbolType === 'opamp' ||
    symbolType === 'gate_and' ||
    symbolType === 'gate_or' ||
    symbolType === 'gate_not' ||
    symbolType === 'gate_nand' ||
    symbolType === 'gate_nor' ||
    symbolType === 'gate_xor';

  let bodyNode: React.ReactNode = null;

  if (symbolType === 'resistor' || symbolType === 'potentiometer') {
    const midY = y + h / 2;
    const x1 = x + 14;
    const x2 = x + w - 14;
    const span = Math.max(24, x2 - x1);
    const step = span / 6;
    const amp = Math.min(9, h * 0.28);
    const pts = [
      `${x},${midY}`,
      `${x1},${midY}`,
      `${x1 + step * 0.5},${midY - amp}`,
      `${x1 + step * 1.5},${midY + amp}`,
      `${x1 + step * 2.5},${midY - amp}`,
      `${x1 + step * 3.5},${midY + amp}`,
      `${x1 + step * 4.5},${midY - amp}`,
      `${x1 + step * 5.5},${midY + amp}`,
      `${x2},${midY}`,
      `${x + w},${midY}`,
    ].join(' ');
    bodyNode = (
      <g transform={rotTransform}>
        <polyline points={pts} fill="none" stroke={p.stroke} strokeWidth={2} strokeLinejoin="round" />
        {symbolType === 'potentiometer' && (
          <>
            <line x1={cx} y1={y + h} x2={cx} y2={midY + amp + 2} stroke={p.stroke} strokeWidth={1.8} />
            <polygon
              points={`${cx},${midY + amp - 1} ${cx - 4},${midY + amp + 6} ${cx + 4},${midY + amp + 6}`}
              fill={p.stroke}
            />
          </>
        )}
      </g>
    );
  } else if (symbolType === 'capacitor') {
    const midY = y + h / 2;
    const gap = 5;
    const plateH = Math.min(14, h * 0.42);
    const isElectrolytic =
      sym.defId === 'passive_cap_electrolytic' || sym.pins.some((pin) => pin.pinId === 'POS');
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={x} y1={midY} x2={cx - gap} y2={midY} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - gap} y1={midY - plateH} x2={cx - gap} y2={midY + plateH} stroke={p.stroke} strokeWidth={2.4} />
        {isElectrolytic ? (
          <path
            d={`M ${cx + gap + 3} ${midY - plateH} Q ${cx + gap - 3} ${midY} ${cx + gap + 3} ${midY + plateH}`}
            fill="none"
            stroke={p.stroke}
            strokeWidth={2.2}
          />
        ) : (
          <line x1={cx + gap} y1={midY - plateH} x2={cx + gap} y2={midY + plateH} stroke={p.stroke} strokeWidth={2.4} />
        )}
        <line x1={cx + gap} y1={midY} x2={x + w} y2={midY} stroke={p.stroke} strokeWidth={2} />
        {isElectrolytic && (
          <>
            <text x={cx - gap - 10} y={midY - plateH + 4} fill={p.stroke} fontSize={10.5} fontWeight={900}>
              +
            </text>
            <text x={cx + gap + 5} y={midY - plateH + 4} fill={p.stroke} fontSize={10.5} fontWeight={900}>
              -
            </text>
          </>
        )}
      </g>
    );
  } else if (symbolType === 'inductor') {
    const midY = y + h / 2;
    const x1 = x + 12;
    const x2 = x + w - 12;
    const coilW = Math.max(20, x2 - x1) / 4;
    const r = coilW / 2;
    const d = [
      `M ${x} ${midY} L ${x1} ${midY}`,
      `A ${r} ${r} 0 0 1 ${x1 + coilW} ${midY}`,
      `A ${r} ${r} 0 0 1 ${x1 + coilW * 2} ${midY}`,
      `A ${r} ${r} 0 0 1 ${x1 + coilW * 3} ${midY}`,
      `A ${r} ${r} 0 0 1 ${x2} ${midY}`,
      `L ${x + w} ${midY}`,
    ].join(' ');
    bodyNode = (
      <g transform={rotTransform}>
        <path d={d} fill="none" stroke={p.stroke} strokeWidth={2} />
      </g>
    );
  } else if (symbolType === 'diode' || symbolType === 'zener' || symbolType === 'led') {
    const midY = y + h / 2;
    const triL = cx - 9;
    const triR = cx + 8;
    const halfH = Math.min(10, h * 0.32);
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={x} y1={midY} x2={triL} y2={midY} stroke={p.stroke} strokeWidth={2} />
        <polygon
          points={`${triL},${midY - halfH} ${triL},${midY + halfH} ${triR},${midY}`}
          fill={symbolType === 'led' ? p.icFill : 'none'}
          stroke={p.stroke}
          strokeWidth={2}
        />
        <line x1={triR} y1={midY - halfH} x2={triR} y2={midY + halfH} stroke={p.stroke} strokeWidth={2.3} />
        {symbolType === 'zener' && (
          <>
            <line x1={triR} y1={midY - halfH} x2={triR + 4} y2={midY - halfH - 3} stroke={p.stroke} strokeWidth={2} />
            <line x1={triR} y1={midY + halfH} x2={triR - 4} y2={midY + halfH + 3} stroke={p.stroke} strokeWidth={2} />
          </>
        )}
        <line x1={triR} y1={midY} x2={x + w} y2={midY} stroke={p.stroke} strokeWidth={2} />
        {symbolType === 'led' && (
          <>
            <line x1={cx - 1} y1={midY - halfH - 2} x2={cx + 7} y2={midY - halfH - 10} stroke={p.stroke} strokeWidth={1.5} />
            <polygon points={`${cx + 8},${midY - halfH - 11} ${cx + 3},${midY - halfH - 9} ${cx + 6},${midY - halfH - 6}`} fill={p.stroke} />
            <line x1={cx + 5} y1={midY - halfH} x2={cx + 13} y2={midY - halfH - 8} stroke={p.stroke} strokeWidth={1.5} />
            <polygon points={`${cx + 14},${midY - halfH - 9} ${cx + 9},${midY - halfH - 7} ${cx + 12},${midY - halfH - 4}`} fill={p.stroke} />
          </>
        )}
      </g>
    );
  } else if (symbolType === 'battery' || symbolType === 'dc_source') {
    // Fidelidad 1:1 con catálogo del Simulador:
    // En 0°: NEG (-) izquierda (placa corta gruesa), POS (+) derecha (placa larga).
    // En 270° (vertical +V arriba, -GND abajo): placa larga (+) queda ARRIBA y placa corta (-) ABAJO.
    const midY = y + h / 2;
    const posPin = sym.pins.find((pin) => pin.type === 'power' || pin.pinId === 'POS' || pin.pinId === 'VOUT');
    const negPin = sym.pins.find((pin) => pin.type === 'gnd' || pin.pinId === 'NEG' || pin.pinId === 'GND');
    const isVert = rotation === 90 || rotation === 270;
    bodyNode = (
      <>
        <g transform={rotTransform}>
          <line x1={x} y1={midY} x2={cx - 11} y2={midY} stroke={p.stroke} strokeWidth={2} />
          <line x1={cx - 11} y1={midY - 8} x2={cx - 11} y2={midY + 8} stroke={p.stroke} strokeWidth={3.4} />
          <line x1={cx - 4} y1={midY - 15} x2={cx - 4} y2={midY + 15} stroke={p.stroke} strokeWidth={2.2} />
          <line x1={cx + 3} y1={midY - 8} x2={cx + 3} y2={midY + 8} stroke={p.stroke} strokeWidth={3.4} />
          <line x1={cx + 10} y1={midY - 15} x2={cx + 10} y2={midY + 15} stroke={p.stroke} strokeWidth={2.2} />
          <line x1={cx + 10} y1={midY} x2={x + w} y2={midY} stroke={p.stroke} strokeWidth={2} />
        </g>
        {posPin && (
          <text
            x={isVert ? posPin.worldX + 9 : posPin.worldX - 10}
            y={isVert ? posPin.worldY + (posPin.worldY < cy ? 14 : -6) : posPin.worldY - 8}
            fill={p.stroke}
            fontSize={11}
            fontWeight={900}
            fontFamily="monospace"
          >
            +
          </text>
        )}
        {negPin && (
          <text
            x={isVert ? negPin.worldX + 9 : negPin.worldX + 4}
            y={isVert ? negPin.worldY + (negPin.worldY > cy ? -5 : 14) : negPin.worldY - 8}
            fill={p.stroke}
            fontSize={11.5}
            fontWeight={900}
            fontFamily="monospace"
          >
            -
          </text>
        )}
      </>
    );
  } else if (symbolType === 'gnd') {
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={cx} y1={y} x2={cx} y2={y + h * 0.45} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 13} y1={y + h * 0.45} x2={cx + 13} y2={y + h * 0.45} stroke={p.stroke} strokeWidth={2.2} />
        <line x1={cx - 8} y1={y + h * 0.65} x2={cx + 8} y2={y + h * 0.65} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 3.5} y1={y + h * 0.85} x2={cx + 3.5} y2={y + h * 0.85} stroke={p.stroke} strokeWidth={1.8} />
      </g>
    );
  } else if (symbolType === 'power_rail') {
    const isArrowStyle = sym.defId === 'power_vcc';
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={cx} y1={y + h} x2={cx} y2={y + 14} stroke={p.stroke} strokeWidth={2} />
        {isArrowStyle ? (
          <polyline
            points={`${cx - 9},${y + 24} ${cx},${y + 13} ${cx + 9},${y + 24}`}
            fill="none"
            stroke={p.stroke}
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : (
          <>
            <line x1={cx - 13} y1={y + 14} x2={cx + 13} y2={y + 14} stroke={p.stroke} strokeWidth={2.5} strokeLinecap="round" />
            <circle cx={cx} cy={y + 14} r={2.5} fill={p.stroke} />
          </>
        )}
      </g>
    );
  } else if (symbolType === 'button') {
    const midY = y + h / 2;
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={x} y1={midY} x2={cx - 12} y2={midY} stroke={p.stroke} strokeWidth={2} />
        <circle cx={cx - 10} cy={midY} r={2.5} fill={p.paperBg} stroke={p.stroke} strokeWidth={1.8} />
        <circle cx={cx + 10} cy={midY} r={2.5} fill={p.paperBg} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={cx - 8} y1={midY - 2} x2={cx + 9} y2={midY - 10} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx} y1={midY - 16} x2={cx} y2={midY - 6} stroke={p.stroke} strokeWidth={1.6} />
        <line x1={cx - 7} y1={midY - 16} x2={cx + 7} y2={midY - 16} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx + 12} y1={midY} x2={x + w} y2={midY} stroke={p.stroke} strokeWidth={2} />
      </g>
    );
  } else if (symbolType === 'switch_spdt') {
    const midY = y + h / 2;
    const noY = Math.round(y + h / 3);
    const ncY = Math.round(y + (2 * h) / 3);
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={x} y1={midY} x2={cx - 10} y2={midY} stroke={p.stroke} strokeWidth={2} />
        <circle cx={cx - 8} cy={midY} r={2.5} fill={p.paperBg} stroke={p.stroke} strokeWidth={1.8} />
        <circle cx={cx + 10} cy={noY} r={2.5} fill={p.paperBg} stroke={p.stroke} strokeWidth={1.8} />
        <circle cx={cx + 10} cy={ncY} r={2.5} fill={p.paperBg} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={cx - 6} y1={midY - 1} x2={cx + 9} y2={noY + 1} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx + 12} y1={noY} x2={x + w} y2={noY} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx + 12} y1={ncY} x2={x + w} y2={ncY} stroke={p.stroke} strokeWidth={2} />
      </g>
    );
  } else if (symbolType === 'npn') {
    // B: left (x, cy), C: right (x + w, cy), E: bottom (cx, y + h)
    const r = Math.min(w, h) * 0.34;
    bodyNode = (
      <g transform={rotTransform}>
        <circle cx={cx} cy={cy} r={r} fill={p.icFill} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={x} y1={cy} x2={cx - 6} y2={cy} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 6} y1={cy - 12} x2={cx - 6} y2={cy + 12} stroke={p.stroke} strokeWidth={2.5} />
        {/* Colector hacia el pin derecho (x + w, cy) */}
        <line x1={cx - 6} y1={cy - 5} x2={cx + 10} y2={cy - 12} stroke={p.stroke} strokeWidth={2} />
        <polyline points={`${cx + 10},${cy - 12} ${cx + 14},${cy} ${x + w},${cy}`} fill="none" stroke={p.stroke} strokeWidth={2} />
        {/* Emisor con flecha hacia el pin inferior (cx, y + h) */}
        <line x1={cx - 6} y1={cy + 5} x2={cx + 6} y2={cy + 15} stroke={p.stroke} strokeWidth={2} />
        <polyline points={`${cx + 6},${cy + 15} ${cx},${cy + 20} ${cx},${y + h}`} fill="none" stroke={p.stroke} strokeWidth={2} />
        <polygon points={`${cx + 6},${cy + 15} ${cx - 1},${cy + 14} ${cx + 2},${cy + 9}`} fill={p.stroke} />
      </g>
    );
  } else if (symbolType === 'mosfet') {
    // G: left (x, cy), D: right (x + w, cy), S: bottom (cx, y + h)
    const r = Math.min(w, h) * 0.34;
    bodyNode = (
      <g transform={rotTransform}>
        <circle cx={cx} cy={cy} r={r} fill={p.icFill} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={x} y1={cy} x2={cx - 9} y2={cy} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 9} y1={cy - 11} x2={cx - 9} y2={cy + 11} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 5} y1={cy - 12} x2={cx - 5} y2={cy - 5} stroke={p.stroke} strokeWidth={2.2} />
        <line x1={cx - 5} y1={cy - 3} x2={cx - 5} y2={cy + 3} stroke={p.stroke} strokeWidth={2.2} />
        <line x1={cx - 5} y1={cy + 5} x2={cx - 5} y2={cy + 12} stroke={p.stroke} strokeWidth={2.2} />
        {/* Drain hacia el pin derecho (x + w, cy) */}
        <polyline points={`${cx - 5},${cy - 9} ${cx + 12},${cy - 9} ${cx + 12},${cy} ${x + w},${cy}`} fill="none" stroke={p.stroke} strokeWidth={1.8} />
        {/* Source hacia el pin inferior (cx, y + h) */}
        <polyline points={`${cx - 5},${cy + 9} ${cx + 8},${cy + 9} ${cx + 8},${cy + 16} ${cx},${cy + 16} ${cx},${y + h}`} fill="none" stroke={p.stroke} strokeWidth={1.8} />
        <line x1={cx - 5} y1={cy} x2={cx + 8} y2={cy} stroke={p.stroke} strokeWidth={1.5} />
        <line x1={cx + 8} y1={cy} x2={cx + 8} y2={cy + 9} stroke={p.stroke} strokeWidth={1.5} />
        <polygon points={`${cx - 5},${cy} ${cx + 1},${cy - 3} ${cx + 1},${cy + 3}`} fill={p.stroke} />
      </g>
    );
  } else if (symbolType === 'opamp' && sym.pins.length <= 5) {
    const padX = 16;
    const padY = 10;
    const inPosY = Math.round(y + h / 3);
    const inNegY = Math.round(y + (2 * h) / 3);
    bodyNode = (
      <g transform={rotTransform}>
        <line x1={x} y1={inPosY} x2={x + padX} y2={inPosY} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={x} y1={inNegY} x2={x + padX} y2={inNegY} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={cx} y1={y} x2={cx} y2={y + padY + 12} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={cx} y1={y + h} x2={cx} y2={y + h - padY - 12} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={x + w - padX} y1={cy} x2={x + w} y2={cy} stroke={p.stroke} strokeWidth={1.8} />
        <polygon
          points={`${x + padX},${y + padY} ${x + padX},${y + h - padY} ${x + w - padX},${cy}`}
          fill={p.icFill}
          stroke={p.stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <text x={x + padX + 5} y={inPosY + 4} fill={p.stroke} fontSize={11} fontWeight={800}>
          +
        </text>
        <text x={x + padX + 6} y={inNegY + 4} fill={p.stroke} fontSize={12} fontWeight={800}>
          -
        </text>
      </g>
    );
  } else if (
    symbolType === 'gate_and' ||
    symbolType === 'gate_nand' ||
    symbolType === 'gate_or' ||
    symbolType === 'gate_nor' ||
    symbolType === 'gate_xor' ||
    symbolType === 'gate_not'
  ) {
    const lx = x + 14;
    const rx = x + w - (symbolType === 'gate_nand' || symbolType === 'gate_nor' || symbolType === 'gate_not' ? 20 : 14);
    const ty = y + 8;
    const by = y + h - 8;
    const midX = (lx + rx) / 2;
    const hasBubble = symbolType === 'gate_nand' || symbolType === 'gate_nor' || symbolType === 'gate_not';

    let shape: React.ReactNode;
    if (symbolType === 'gate_and' || symbolType === 'gate_nand') {
      const r = (by - ty) / 2;
      shape = (
        <path
          d={`M ${lx} ${ty} L ${midX + 4} ${ty} A ${r} ${r} 0 0 1 ${midX + 4} ${by} L ${lx} ${by} Z`}
          fill={p.icFill}
          stroke={p.stroke}
          strokeWidth={2}
        />
      );
    } else if (symbolType === 'gate_not') {
      shape = (
        <polygon
          points={`${lx},${ty} ${lx},${by} ${rx},${cy}`}
          fill={p.icFill}
          stroke={p.stroke}
          strokeWidth={2}
        />
      );
    } else {
      shape = (
        <>
          <path
            d={`M ${lx} ${ty} Q ${midX + 6} ${ty} ${rx} ${cy} Q ${midX + 6} ${by} ${lx} ${by} Q ${lx + 10} ${cy} ${lx} ${ty} Z`}
            fill={p.icFill}
            stroke={p.stroke}
            strokeWidth={2}
          />
          {symbolType === 'gate_xor' && (
            <path
              d={`M ${lx - 5} ${ty} Q ${lx + 5} ${cy} ${lx - 5} ${by}`}
              fill="none"
              stroke={p.stroke}
              strokeWidth={2}
            />
          )}
        </>
      );
    }

    bodyNode = (
      <g transform={rotTransform}>
        {shape}
        {hasBubble && <circle cx={rx + 4} cy={cy} r={3.5} fill={p.paperBg} stroke={p.stroke} strokeWidth={1.8} />}
      </g>
    );
  } else {
    // MCU, ICs (NE555, 74HCxx, CD4017), Displays y Componentes Custom de Administrador
    const inset = 10;
    const bx = x + inset;
    const by = y + inset;
    const bw = Math.max(24, w - inset * 2);
    const bh = Math.max(24, h - inset * 2);
    bodyNode = (
      <g transform={rotTransform}>
        <rect
          x={bx}
          y={by}
          width={bw}
          height={bh}
          rx={2}
          fill={p.icFill}
          stroke={p.stroke}
          strokeWidth={2}
        />
        {bh >= 48 && <rect x={bx + 1} y={by + 1} width={bw - 2} height={15} fill={p.icHeaderFill} />}
        <text
          x={cx}
          y={bh >= 48 ? by + 11.5 : cy + 3}
          textAnchor="middle"
          fill={p.stroke}
          fontSize={Math.min(10, Math.max(7.5, bw / 14))}
          fontWeight={800}
          fontFamily="monospace"
        >
          {escapeSvgLabel(sym.value, 22)}
        </text>
        {sym.isCustomAdmin && (
          <text
            x={cx}
            y={by + bh - 5}
            textAnchor="middle"
            fill={p.refText}
            fontSize={7.5}
            fontWeight={700}
            fontFamily="monospace"
          >
            ADMIN LIB
          </text>
        )}
      </g>
    );
  }

  const pinNodes = sym.pins.map((pin) => {
    const anchor = getPinAnchorForBox(sym, pin);
    const showStub = !isCompactPassive;
    const showName = !isCompactPassive && !isGateOrTransistor;
    return (
      <g key={`${sym.instanceId}:${pin.pinId}`}>
        {showStub && (
          <line
            x1={pin.worldX}
            y1={pin.worldY}
            x2={anchor.ix}
            y2={anchor.iy}
            stroke={p.pinStroke}
            strokeWidth={1.6}
          />
        )}
        <circle
          cx={pin.worldX}
          cy={pin.worldY}
          r={2.4}
          fill={p.paperBg}
          stroke={p.pinStroke}
          strokeWidth={1.4}
        />
        {showName && (
          <text
            x={anchor.lx}
            y={anchor.ly}
            textAnchor={anchor.textAnchor}
            fill={p.pinNameText}
            fontSize={8.2}
            fontWeight={700}
            fontFamily="monospace"
          >
            {escapeSvgLabel(pin.pinName, 12)}
          </text>
        )}
        {!isCompactPassive && (
          <text
            x={(pin.worldX + anchor.ix) / 2}
            y={(pin.worldY + anchor.iy) / 2 - 3}
            textAnchor="middle"
            fill={p.pinNumText}
            fontSize={7.2}
            fontWeight={700}
            fontFamily="monospace"
          >
            {pin.pinNumber}
          </text>
        )}
      </g>
    );
  });

  const isVerticalBattery =
    (symbolType === 'battery' || symbolType === 'dc_source') &&
    (rotation === 90 || rotation === 270);
  const refX = (isVerticalBattery ? cx + 22 : cx) + (sym.refOffset?.dx || 0);
  const refY = (symbolType === 'power_rail' ? y + h + 13 : isVerticalBattery ? cy - 2 : y - 6) + (sym.refOffset?.dy || 0);
  const valX = (isVerticalBattery ? cx + 22 : cx) + (sym.valueOffset?.dx || 0);
  const valY = (symbolType === 'power_rail' ? y + 6 : isVerticalBattery ? cy + 12 : y + h + 13) + (sym.valueOffset?.dy || 0);
  const nameX = cx + (sym.nameOffset?.dx || 0);
  const nameY = y + h + 25 + (sym.nameOffset?.dy || 0);

  return (
    <g
      key={sym.instanceId}
      onPointerDown={(e) => onSymbolPointerDown(e, sym)}
      style={{ cursor: interactive ? 'move' : 'grab' }}
    >
      {/* Área transparente de agarre para mover fácilmente símbolos delgados */}
      <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} fill="transparent" />
      {selected && (
        <rect
          data-kicad-ui-only="true"
          x={x - 5}
          y={y - 5}
          width={w + 10}
          height={h + 10}
          rx={3}
          fill="none"
          stroke={p.selectionStroke}
          strokeWidth={1.8}
          strokeDasharray="4 3"
        />
      )}
      {bodyNode}
      {pinNodes}
      {sym.showReference !== false && (!sym.isGlobalPower || selected) && (
        <text
          x={refX}
          y={refY}
          textAnchor={isVerticalBattery ? 'start' : 'middle'}
          fill={p.refText}
          fontSize={10.5}
          fontWeight={800}
          fontFamily="monospace"
        >
          {escapeSvgLabel(sym.reference, 18)}
        </text>
      )}
      {sym.showValue !== false && symbolType !== 'gnd' && (
        <text
          x={valX}
          y={valY}
          textAnchor={isVerticalBattery ? 'start' : 'middle'}
          fill={symbolType === 'power_rail' ? p.stroke : p.valText}
          fontSize={symbolType === 'power_rail' ? 10.5 : 9.5}
          fontWeight={symbolType === 'power_rail' ? 900 : 700}
          fontFamily="monospace"
        >
          {escapeSvgLabel(sym.value, 24)}
        </text>
      )}
      {sym.showName && sym.displayName && (
        <text
          x={nameX}
          y={nameY}
          textAnchor="middle"
          fill={p.pinNameText}
          fontSize={8.5}
          fontWeight={600}
          fontFamily="monospace"
        >
          {escapeSvgLabel(sym.displayName, 32)}
        </text>
      )}
    </g>
  );
}

export const KiCadSchematicModal: React.FC<KiCadSchematicModalProps> = ({
  open,
  onClose,
  components,
  wires,
  catalogMap,
  projectId,
  projectName,
  boardName,
  authorName,
  zIndex = 1480,
  onFocus,
  onNotify,
}) => {
  const [winRect, setWinRect] = useState<FloatingWindowRect>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const initW = Math.min(1080, Math.max(660, vw - 72));
    const initH = Math.min(700, Math.max(480, vh - 88));
    return clampFloatingWindowRect(
      {
        x: Math.round((vw - initW) / 2),
        y: Math.round((vh - initH) / 2),
        width: initW,
        height: initH,
        maximized: false,
      },
      vw,
      vh,
    );
  });

  const [themeMode, setThemeMode] = useState<'classic' | 'dark'>('classic');
  const [toolMode, setToolMode] = useState<'edit' | 'pan'>('edit');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 40, y: 40 });
  const [showErcPanel, setShowErcPanel] = useState(false);
  const [showBomPanel, setShowBomPanel] = useState(false);
  const [ercReport, setErcReport] = useState<ErcReport | null>(null);
  const [exportImageAnchor, setExportImageAnchor] = useState<HTMLElement | null>(null);

  // Selección múltiple (individual, Shift+Clic, Marquee, Ctrl+A) y overrides CAD del plano esquemático
  const [selectedSymbolIds, setSelectedSymbolIds] = useState<Set<string>>(() => new Set());
  const [selectedWireIds, setSelectedWireIds] = useState<Set<string>>(() => new Set());
  const [marqueeRect, setMarqueeRect] = useState<KiCadSelectionRect | null>(null);
  const [layoutOverrides, setLayoutOverrides] = useState<SchematicLayoutOverrides>({
    symbolOverrides: {},
    wireMidOffsets: {},
  });

  // Cajetín Técnico editable con persistencia en localStorage por proyecto/práctica
  const titleBlockStorageKey = useMemo(
    () => projectId || projectName || 'default_schematic',
    [projectId, projectName],
  );
  const [titleBlock, setTitleBlock] = useState<KiCadTitleBlock>(() =>
    loadKiCadTitleBlock(
      projectId || projectName || 'default_schematic',
      createDefaultTitleBlock({ projectName, authorName, boardName }),
    ),
  );
  const [titleBlockDialogOpen, setTitleBlockDialogOpen] = useState(false);
  const [draftTitleBlock, setDraftTitleBlock] = useState<KiCadTitleBlock>(titleBlock);

  useEffect(() => {
    const defaults = createDefaultTitleBlock({ projectName, authorName, boardName });
    const loaded = loadKiCadTitleBlock(titleBlockStorageKey, defaults);
    setTitleBlock(loaded);
    setDraftTitleBlock(loaded);
  }, [titleBlockStorageKey, projectName, authorName, boardName]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomRef = useRef<number>(zoom);
  const panRef = useRef<{ x: number; y: number }>(pan);
  const selectedSymbolIdsRef = useRef<Set<string>>(selectedSymbolIds);
  const marqueeRectRef = useRef<KiCadSelectionRect | null>(marqueeRect);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  useEffect(() => {
    panRef.current = pan;
  }, [pan]);
  useEffect(() => {
    selectedSymbolIdsRef.current = selectedSymbolIds;
  }, [selectedSymbolIds]);
  useEffect(() => {
    marqueeRectRef.current = marqueeRect;
  }, [marqueeRect]);

  const dragModeRef = useRef<
    | null
    | { type: 'moveWin'; startClientX: number; startClientY: number; startRect: FloatingWindowRect }
    | { type: 'resizeWin'; startClientX: number; startClientY: number; startRect: FloatingWindowRect }
    | { type: 'pan'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
    | {
        type: 'moveGroup';
        startClientX: number;
        startClientY: number;
        baseModel: ReturnType<typeof buildKiCadSchematicModel>;
        baseOverrides: SchematicLayoutOverrides;
        movingIds: string[];
      }
    | {
        type: 'marquee';
        startSheetX: number;
        startSheetY: number;
        additive: boolean;
      }
    | {
        type: 'moveWire';
        wireId: string;
        kind: 'segment' | 'vertex';
        segIndex: number;
        vertexIndex: number;
        basePoints: Point2D[];
        startClientX: number;
        startClientY: number;
      }
  >(null);

  // Conversión pura sin instrumentos virtuales + overrides CAD + cajetín editable
  const model = useMemo(
    () =>
      buildKiCadSchematicModel({
        components,
        wires,
        catalogMap,
        projectName: titleBlock.title || projectName,
        boardName,
        authorName: titleBlock.author || authorName,
        titleBlock,
        layoutOverrides,
      }),
    [components, wires, catalogMap, projectName, boardName, authorName, titleBlock, layoutOverrides],
  );
  const modelRef = useRef(model);
  useEffect(() => {
    modelRef.current = model;
  }, [model]);
  const layoutOverridesRef = useRef(layoutOverrides);
  useEffect(() => {
    layoutOverridesRef.current = layoutOverrides;
  }, [layoutOverrides]);

  const bomReport = useMemo(
    () => generateBomFromCircuit(components, catalogMap),
    [components, catalogMap],
  );

  const hasManualLayout =
    Object.keys(layoutOverrides.symbolOverrides).length > 0 ||
    Object.keys(layoutOverrides.wireMidOffsets).length > 0 ||
    Object.keys(layoutOverrides.wireWaypoints || {}).length > 0;

  // Dimensiones fijas/estables de hoja con margen y cajetín técnico profesional
  const sheetGeom = useMemo(() => {
    const pad = 76;
    const titleH = 114;
    const sx = model.bounds.minX - pad;
    const sy = model.bounds.minY - pad;
    const sw = Math.max(820, model.bounds.width + pad * 2);
    const sh = Math.max(540, model.bounds.height + pad * 2 + titleH);
    return { x: sx, y: sy, width: sw, height: sh };
  }, [model.bounds]);

  const handleFitToCircuit = useCallback(() => {
    const el = viewportRef.current;
    const vpW = el ? el.clientWidth : Math.max(400, winRect.width - 24);
    const vpH = el ? el.clientHeight : Math.max(260, winRect.height - 120);
    const scaleX = (vpW - 36) / sheetGeom.width;
    const scaleY = (vpH - 36) / sheetGeom.height;
    const fitScale = Math.max(0.35, Math.min(2.0, Number(Math.min(scaleX, scaleY).toFixed(2))));
    const panX = Math.round((vpW - sheetGeom.width * fitScale) / 2 - sheetGeom.x * fitScale);
    const panY = Math.round((vpH - sheetGeom.height * fitScale) / 2 - sheetGeom.y * fitScale);
    setZoom(fitScale);
    setPan({ x: panX, y: panY });
  }, [sheetGeom, winRect.width, winRect.height]);

  // Ajustar automáticamente al abrir o cambiar maximizado (sin saltar durante arrastre manual de símbolos)
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => handleFitToCircuit(), 30);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, winRect.maximized]);

  // Recalcular ERC si el panel está abierto y cambia el circuito
  useEffect(() => {
    if (open && showErcPanel) {
      setErcReport(runKiCadErc(model, components, wires, catalogMap));
    }
  }, [open, showErcPanel, model, components, wires, catalogMap]);

  // Rotar todos los símbolos seleccionados (botón ↻ o tecla R)
  const handleRotateSelectedSymbol = useCallback(() => {
    if (selectedSymbolIds.size === 0) return;
    setLayoutOverrides((prev) => rotateKiCadSelectedSymbols(model, prev, selectedSymbolIds));
  }, [selectedSymbolIds, model]);

  useEffect(() => {
    if (!open || titleBlockDialogOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setSelectedSymbolIds(new Set(modelRef.current.symbols.map((s) => s.instanceId)));
        setSelectedWireIds(new Set(modelRef.current.wires.map((w) => w.wireId)));
      } else if ((e.key === 'r' || e.key === 'R') && selectedSymbolIdsRef.current.size > 0) {
        e.preventDefault();
        setLayoutOverrides((prev) =>
          rotateKiCadSelectedSymbols(modelRef.current, prev, selectedSymbolIdsRef.current),
        );
      } else if (e.key === 'Escape') {
        setSelectedSymbolIds(new Set());
        setSelectedWireIds(new Set());
        setMarqueeRect(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, titleBlockDialogOpen]);

  // Zoom con rueda del mouse no pasivo sobre el visor SVG
  useEffect(() => {
    const el = viewportRef.current;
    if (!open || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setZoom((prevZoom) => {
        const nextZoom = Math.max(0.3, Math.min(3.0, Number((prevZoom * factor).toFixed(3))));
        const ratio = nextZoom / prevZoom;
        setPan((prevPan) => ({
          x: mx - (mx - prevPan.x) * ratio,
          y: my - (my - prevPan.y) * ratio,
        }));
        return nextZoom;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open]);

  const clientToSheetPoint = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    const el = viewportRef.current;
    const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };
    const scale = Math.max(0.2, zoomRef.current);
    return {
      x: (clientX - rect.left - panRef.current.x) / scale,
      y: (clientY - rect.top - panRef.current.y) / scale,
    };
  }, []);

  // Listeners globales para ventana flotante, pan, marquee y arrastre grupal de símbolos/cables
  useEffect(() => {
    if (!open) return;
    const onMove = (e: PointerEvent) => {
      const mode = dragModeRef.current;
      if (!mode) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (mode.type === 'moveWin') {
        const dx = e.clientX - mode.startClientX;
        const dy = e.clientY - mode.startClientY;
        setWinRect(
          clampFloatingWindowRect(
            { ...mode.startRect, x: mode.startRect.x + dx, y: mode.startRect.y + dy, maximized: false },
            vw,
            vh,
          ),
        );
      } else if (mode.type === 'resizeWin') {
        const dx = e.clientX - mode.startClientX;
        const dy = e.clientY - mode.startClientY;
        setWinRect(
          clampFloatingWindowRect(
            {
              ...mode.startRect,
              width: mode.startRect.width + dx,
              height: mode.startRect.height + dy,
              maximized: false,
            },
            vw,
            vh,
          ),
        );
      } else if (mode.type === 'pan') {
        const dx = e.clientX - mode.startClientX;
        const dy = e.clientY - mode.startClientY;
        setPan({ x: mode.startPanX + dx, y: mode.startPanY + dy });
      } else if (mode.type === 'moveGroup') {
        const scale = Math.max(0.2, zoomRef.current);
        const dx = (e.clientX - mode.startClientX) / scale;
        const dy = (e.clientY - mode.startClientY) / scale;
        setLayoutOverrides(
          moveKiCadSelectedGroup(mode.baseModel, mode.baseOverrides, mode.movingIds, dx, dy),
        );
      } else if (mode.type === 'marquee') {
        const pt = clientToSheetPoint(e.clientX, e.clientY);
        setMarqueeRect({
          x1: mode.startSheetX,
          y1: mode.startSheetY,
          x2: pt.x,
          y2: pt.y,
        });
      } else if (mode.type === 'moveWire') {
        const scale = Math.max(0.2, zoomRef.current);
        const dx = (e.clientX - mode.startClientX) / scale;
        const dy = (e.clientY - mode.startClientY) / scale;
        const nextPts =
          mode.kind === 'vertex'
            ? stretchWireVertex2D(mode.basePoints, mode.vertexIndex, dx, dy, true, 10)
            : stretchWireSegment2D(mode.basePoints, mode.segIndex, dx, dy, true, 10);
        setLayoutOverrides((prev) => ({
          ...prev,
          wireWaypoints: {
            ...(prev.wireWaypoints || {}),
            [mode.wireId]: nextPts,
          },
        }));
      }
    };
    const onUp = () => {
      const mode = dragModeRef.current;
      if (mode && mode.type === 'marquee') {
        const rect = marqueeRectRef.current;
        if (rect && (Math.abs(rect.x2 - rect.x1) > 4 || Math.abs(rect.y2 - rect.y1) > 4)) {
          const hit = selectKiCadEntitiesInRect(modelRef.current, rect);
          setSelectedSymbolIds((prev) => {
            const next = mode.additive ? new Set(prev) : new Set<string>();
            for (const id of hit.symbolIds) next.add(id);
            return next;
          });
          setSelectedWireIds((prev) => {
            const next = mode.additive ? new Set(prev) : new Set<string>();
            for (const id of hit.wireIds) next.add(id);
            return next;
          });
        } else if (!mode.additive) {
          setSelectedSymbolIds(new Set());
          setSelectedWireIds(new Set());
        }
        setMarqueeRect(null);
      }
      dragModeRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [open, clientToSheetPoint]);

  const handleSymbolPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>, sym: KiCadSymbolInstance) => {
      if (toolMode !== 'edit' || e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      onFocus?.();

      const currentSel = selectedSymbolIdsRef.current;
      let nextMovingIds: string[];

      if (e.shiftKey) {
        const toggled = new Set(currentSel);
        if (toggled.has(sym.instanceId)) toggled.delete(sym.instanceId);
        else toggled.add(sym.instanceId);
        setSelectedSymbolIds(toggled);
        if (!toggled.has(sym.instanceId)) return;
        nextMovingIds = Array.from(toggled);
      } else if (currentSel.has(sym.instanceId) && currentSel.size > 1) {
        // Mantener selección múltiple activa y arrastrar todo el grupo en bloque
        nextMovingIds = Array.from(currentSel);
      } else {
        setSelectedSymbolIds(new Set([sym.instanceId]));
        setSelectedWireIds(new Set());
        nextMovingIds = [sym.instanceId];
      }

      dragModeRef.current = {
        type: 'moveGroup',
        startClientX: e.clientX,
        startClientY: e.clientY,
        baseModel: modelRef.current,
        baseOverrides: layoutOverridesRef.current,
        movingIds: nextMovingIds,
      };
    },
    [toolMode, onFocus],
  );

  const handleWireSegmentPointerDown = useCallback(
    (
      e: React.PointerEvent<SVGElement>,
      wireId: string,
      kind: 'segment' | 'vertex',
      segIndex: number,
      vertexIndex: number,
      basePoints: Point2D[],
    ) => {
      if (toolMode !== 'edit' || e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      onFocus?.();
      setSelectedWireIds(new Set([wireId]));
      setSelectedSymbolIds(new Set());
      dragModeRef.current = {
        type: 'moveWire',
        wireId,
        kind,
        segIndex,
        vertexIndex,
        basePoints: basePoints.map((p) => ({ ...p })),
        startClientX: e.clientX,
        startClientY: e.clientY,
      };
    },
    [toolMode, onFocus],
  );

  if (!open) return null;

  const palette = themeMode === 'classic' ? CLASSIC_PALETTE : DARK_PALETTE;
  const safeBaseName =
    (titleBlock.title || projectName || 'esquematico_magia')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'esquematico_magia';

  const handleToggleMaximize = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    setWinRect((prev) => toggleFloatingWindowMaximize(prev, vw, vh));
  };

  const handleRunErc = () => {
    const report = runKiCadErc(model, components, wires, catalogMap);
    setErcReport(report);
    setShowErcPanel(true);
    setShowBomPanel(false);
    if (report.passed) {
      onNotify?.(
        `✅ ERC KiCad completado en ${report.elapsedMs} ms: 0 errores, ${report.warningCount} advertencias.`,
      );
    } else {
      onNotify?.(
        `⚠️ ERC KiCad detectó ${report.errorCount} error(es) y ${report.warningCount} advertencia(s).`,
      );
    }
  };

  const handleExportKiCadSch = () => {
    const content = generateKiCadSchContent(model);
    triggerTextDownload(`${safeBaseName}.kicad_sch`, content, 'application/x-kicad-schematic;charset=utf-8');
    onNotify?.(`🔌 Esquemático KiCad 7/8 descargado (${safeBaseName}.kicad_sch).`);
  };

  const handleExportNetlist = () => {
    const content = generateKiCadNetlistContent(model);
    triggerTextDownload(`${safeBaseName}.net`, content, 'text/plain;charset=utf-8');
    onNotify?.(`🕸️ Netlist KiCad descargada (${safeBaseName}.net).`);
  };

  const handleExportBomCsv = () => {
    const csv = exportBomToCsv(bomReport, titleBlock.title || projectName || 'Proyecto MagIA-Control');
    triggerTextDownload(`${safeBaseName}_BOM.csv`, csv, 'text/csv;charset=utf-8');
    onNotify?.(`📋 Lista de materiales (BOM) descargada (${safeBaseName}_BOM.csv).`);
  };

  const buildCleanExportSvgString = (): string | null => {
    const svgEl = svgRef.current;
    if (!svgEl) return null;
    const contentGroup = svgEl.querySelector('[data-kicad-sheet-content="true"]');
    if (!contentGroup) return null;

    const cloneGroup = contentGroup.cloneNode(true) as SVGGElement;
    cloneGroup.removeAttribute('transform');
    // Eliminar marcos de selección y manejadores UI temporales
    cloneGroup.querySelectorAll('[data-kicad-ui-only="true"]').forEach((node) => node.remove());

    const pad = 16;
    const vx = Math.floor(sheetGeom.x - pad);
    const vy = Math.floor(sheetGeom.y - pad);
    const vw = Math.ceil(sheetGeom.width + pad * 2);
    const vh = Math.ceil(sheetGeom.height + pad * 2);

    const serializer = new XMLSerializer();
    const innerMarkup = serializer.serializeToString(cloneGroup);
    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">`,
      `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${palette.paperBg}" />`,
      innerMarkup,
      `</svg>`,
    ].join('\n');
  };

  const handleExportCleanSvg = () => {
    setExportImageAnchor(null);
    const svgText = buildCleanExportSvgString();
    if (!svgText) return;
    triggerTextDownload(`${safeBaseName}.svg`, svgText, 'image/svg+xml;charset=utf-8');
    onNotify?.(`🖼️ Plano esquemático vectorial descargado (${safeBaseName}.svg).`);
  };

  const handleExportCleanPng = () => {
    setExportImageAnchor(null);
    const svgText = buildCleanExportSvgString();
    if (!svgText) return;
    const pad = 16;
    const vw = Math.ceil(sheetGeom.width + pad * 2);
    const vh = Math.ceil(sheetGeom.height + pad * 2);
    const scale = 2; // HiDPI 2x para informes nítidos

    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = vw * scale;
      canvas.height = vh * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = palette.paperBg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, vw, vh);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `${safeBaseName}.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
            onNotify?.(`🖼️ Plano esquemático PNG descargado (${safeBaseName}.png).`);
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      onNotify?.('⚠️ No se pudo rasterizar PNG; intenta exportar como SVG.');
    };
    img.src = url;
  };

  const handleOpenTitleBlockEditor = () => {
    setDraftTitleBlock(titleBlock);
    setTitleBlockDialogOpen(true);
  };

  const handleSaveTitleBlock = () => {
    const saved = saveKiCadTitleBlock(titleBlockStorageKey, draftTitleBlock);
    setTitleBlock(saved);
    setTitleBlockDialogOpen(false);
    onNotify?.('✏️ Cajetín técnico actualizado y guardado para este proyecto.');
  };

  const handleResetLayout = () => {
    setLayoutOverrides({ symbolOverrides: {}, wireMidOffsets: {}, wireWaypoints: {} });
    setSelectedSymbolIds(new Set());
    setSelectedWireIds(new Set());
    setMarqueeRect(null);
    onNotify?.('↺ Posiciones de símbolos y cables restablecidas al plano automático.');
  };

  // Geometría del Cajetín Técnico Profesional (6 campos editables)
  const tbW = 360;
  const tbH = 96;
  const tbX = sheetGeom.x + sheetGeom.width - tbW - 14;
  const tbY = sheetGeom.y + sheetGeom.height - tbH - 14;
  const tb = model.titleBlock;

  return (
    <>
      <Paper
        elevation={18}
        onMouseDown={() => onFocus?.()}
        sx={{
          position: 'fixed',
          left: winRect.x,
          top: winRect.y,
          width: winRect.width,
          height: winRect.height,
          zIndex,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 2,
          overflow: 'hidden',
          border: '1.5px solid rgba(0, 245, 212, 0.55)',
          backgroundColor: '#04171A',
          boxShadow: '0 22px 60px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(0,245,212,0.18)',
        }}
      >
        {/* BARRA DE TÍTULO ARRASTRABLE (DOBLE CLIC MAXIMIZA/RESTAURA) */}
        <Box
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            e.preventDefault();
            onFocus?.();
            dragModeRef.current = {
              type: 'moveWin',
              startClientX: e.clientX,
              startClientY: e.clientY,
              startRect: winRect,
            };
          }}
          onDoubleClick={handleToggleMaximize}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            px: 1.25,
            py: 0.6,
            cursor: 'grab',
            userSelect: 'none',
            background: 'linear-gradient(90deg, #062126 0%, #09323A 55%, #062126 100%)',
            borderBottom: '1px solid rgba(0, 245, 212, 0.28)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, flexWrap: 'wrap' }}>
            <DragIndicatorRoundedIcon sx={{ fontSize: 18, color: '#00F5D4', flexShrink: 0 }} />
            <Typography
              variant="subtitle2"
              fontWeight={900}
              noWrap
              sx={{ color: '#F8FAFC', fontSize: '0.84rem', letterSpacing: 0.2 }}
            >
              📐 Esquemático Técnico KiCad Eeschema
            </Typography>
            <Chip
              size="small"
              label={`${model.symbols.length} símb · ${model.nets.length} redes · ${model.junctions.length} nodos`}
              sx={{
                height: 20,
                fontSize: '0.67rem',
                fontFamily: 'monospace',
                fontWeight: 700,
                color: '#00F5D4',
                backgroundColor: 'rgba(0,245,212,0.1)',
                border: '1px solid rgba(0,245,212,0.3)',
              }}
            />
            {model.excludedInstrumentCount > 0 && (
              <Tooltip title="Los instrumentos de banco (Tester, Osciloscopio, Analizador) se omiten automáticamente del plano electrónico puro" arrow>
                <Chip
                  size="small"
                  label={`${model.excludedInstrumentCount} inst. virtuales omitidos`}
                  sx={{
                    height: 20,
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    color: '#FDE047',
                    backgroundColor: 'rgba(250,204,21,0.12)',
                    border: '1px solid rgba(250,204,21,0.32)',
                  }}
                />
              </Tooltip>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35, flexShrink: 0 }}>
            <Tooltip title={winRect.maximized ? 'Restaurar tamaño flotante' : 'Maximizar visor (94% × 88%)'} arrow>
              <IconButton
                size="small"
                onClick={handleToggleMaximize}
                sx={{ color: '#00F5D4', p: 0.4 }}
                aria-label="Maximizar o restaurar visor esquemático"
              >
                {winRect.maximized ? (
                  <FilterNoneRoundedIcon sx={{ fontSize: 16 }} />
                ) : (
                  <CropSquareRoundedIcon sx={{ fontSize: 17 }} />
                )}
              </IconButton>
            </Tooltip>
            <Tooltip title="Cerrar visor esquemático" arrow>
              <IconButton
                size="small"
                onClick={onClose}
                sx={{ color: '#FDA4AF', p: 0.4 }}
                aria-label="Cerrar visor esquemático"
              >
                <CloseRoundedIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* BARRA DE HERRAMIENTAS INTERNA KICAD (HERRAMIENTAS CAD, CAJETÍN, TEMA, ERC, BOM, EXPORTACIONES, ZOOM) */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 0.55,
            px: 1.15,
            py: 0.5,
            backgroundColor: '#051C21',
            borderBottom: '1px solid rgba(0, 245, 212, 0.18)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.45, flexWrap: 'wrap' }}>
            {/* Selector de Herramienta CAD: Mover/Editar vs Pan */}
            <ToggleButtonGroup
              size="small"
              exclusive
              value={toolMode}
              onChange={(_, val) => {
                if (val) setToolMode(val);
              }}
              sx={{
                '& .MuiToggleButton-root': {
                  py: 0.22,
                  px: 0.75,
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  textTransform: 'none',
                  color: '#94A3B8',
                  borderColor: 'rgba(0,245,212,0.32)',
                  '&.Mui-selected': {
                    color: '#04171A',
                    backgroundColor: '#00F5D4',
                    '&:hover': { backgroundColor: '#22F7DC' },
                  },
                },
              }}
            >
              <ToggleButton value="edit">
                <OpenWithRoundedIcon sx={{ fontSize: 14, mr: 0.4 }} />
                Mover / Editar
              </ToggleButton>
              <ToggleButton value="pan">
                <PanToolRoundedIcon sx={{ fontSize: 14, mr: 0.4 }} />
                Pan
              </ToggleButton>
            </ToggleButtonGroup>

            <Tooltip title="Rotar 90° los símbolos seleccionados (Atajo: R)" arrow>
              <span>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={selectedSymbolIds.size === 0}
                  startIcon={<RotateRightRoundedIcon sx={{ fontSize: '14px !important' }} />}
                  onClick={handleRotateSelectedSymbol}
                  sx={{ minWidth: 0, px: 0.75, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
                >
                  Rotar
                </Button>
              </span>
            </Tooltip>

            {selectedSymbolIds.size > 0 && (
              <Chip
                size="small"
                label={
                  selectedSymbolIds.size === 1
                    ? '1 símbolo sel.'
                    : `${selectedSymbolIds.size} símbolos seleccionados`
                }
                color="info"
                variant="outlined"
                onDelete={() => {
                  setSelectedSymbolIds(new Set());
                  setSelectedWireIds(new Set());
                }}
                sx={{ height: 22, fontSize: '0.66rem', fontWeight: 800 }}
              />
            )}

            <Tooltip title="Restablecer posiciones manuales de símbolos y cables al acomodo automático" arrow>
              <span>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  disabled={!hasManualLayout}
                  startIcon={<RestartAltRoundedIcon sx={{ fontSize: '14px !important' }} />}
                  onClick={handleResetLayout}
                  sx={{ minWidth: 0, px: 0.75, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
                >
                  Restablecer Posiciones
                </Button>
              </span>
            </Tooltip>

            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(148,163,184,0.22)', my: 0.2 }} />

            {/* Editar Cajetín Técnico */}
            <Tooltip title="Personalizar Título, Autor, Institución, Revisión, Fecha y Comentario del Cajetín" arrow>
              <Button
                size="small"
                variant="outlined"
                color="info"
                startIcon={<EditRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={handleOpenTitleBlockEditor}
                sx={{ minWidth: 0, px: 0.85, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
              >
                Editar Cajetín
              </Button>
            </Tooltip>

            {/* Alternar Tema Claro / Oscuro */}
            <Tooltip title="Alternar hoja KiCad Clásico Claro / KiCad Dark PCB" arrow>
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  themeMode === 'classic' ? (
                    <LightModeRoundedIcon sx={{ fontSize: '14px !important' }} />
                  ) : (
                    <DarkModeRoundedIcon sx={{ fontSize: '14px !important' }} />
                  )
                }
                onClick={() => setThemeMode((m) => (m === 'classic' ? 'dark' : 'classic'))}
                sx={{
                  minWidth: 0,
                  px: 0.8,
                  py: 0.25,
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  borderColor: 'rgba(0,245,212,0.35)',
                  color: themeMode === 'classic' ? '#FDE047' : '#00F5D4',
                }}
              >
                {themeMode === 'classic' ? 'Claro' : 'Dark'}
              </Button>
            </Tooltip>

            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(148,163,184,0.22)', my: 0.2 }} />

            {/* Verificar ERC + BOM */}
            <Tooltip title="Verificar Reglas Eléctricas (ERC) sobre el circuito electrónico puro" arrow>
              <Button
                size="small"
                variant={showErcPanel ? 'contained' : 'outlined'}
                color={ercReport && !ercReport.passed ? 'error' : 'success'}
                startIcon={<VerifiedRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={handleRunErc}
                sx={{ minWidth: 0, px: 0.85, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
              >
                ERC
              </Button>
            </Tooltip>

            {ercReport && (
              <Chip
                size="small"
                icon={
                  ercReport.passed ? (
                    <VerifiedRoundedIcon sx={{ fontSize: '13px !important' }} />
                  ) : (
                    <ErrorOutlineRoundedIcon sx={{ fontSize: '13px !important' }} />
                  )
                }
                label={
                  ercReport.passed
                    ? `0 err (${ercReport.warningCount} adv)`
                    : `${ercReport.errorCount} err · ${ercReport.warningCount} adv`
                }
                color={ercReport.passed ? 'success' : 'error'}
                variant="outlined"
                onClick={() => setShowErcPanel((s) => !s)}
                sx={{ height: 22, fontSize: '0.67rem', fontWeight: 800, cursor: 'pointer' }}
              />
            )}

            <Tooltip title="Ver Lista de Materiales (BOM) con Footprints KiCad" arrow>
              <Button
                size="small"
                variant={showBomPanel ? 'contained' : 'outlined'}
                color="secondary"
                startIcon={<ListAltRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={() => {
                  setShowBomPanel((s) => !s);
                  setShowErcPanel(false);
                }}
                sx={{ minWidth: 0, px: 0.8, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
              >
                BOM ({bomReport.totalPhysicalCount})
              </Button>
            </Tooltip>

            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(148,163,184,0.22)', my: 0.2 }} />

            {/* Exportaciones KiCad (.kicad_sch, .net) e Imagen (SVG/PNG) */}
            <Tooltip title="Descargar archivo nativo KiCad 7/8 (.kicad_sch) con cajetín, posiciones ajustadas y Footprints PCB" arrow>
              <Button
                size="small"
                variant="contained"
                color="primary"
                disabled={model.symbols.length === 0}
                startIcon={<DownloadRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={handleExportKiCadSch}
                sx={{ minWidth: 0, px: 0.85, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
              >
                .kicad_sch
              </Button>
            </Tooltip>
            <Tooltip title="Descargar Netlist KiCad (.net)" arrow>
              <Button
                size="small"
                variant="outlined"
                color="info"
                disabled={model.symbols.length === 0}
                onClick={handleExportNetlist}
                sx={{ minWidth: 0, px: 0.7, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
              >
                .net
              </Button>
            </Tooltip>
            <Tooltip title="Exportar plano limpio con cajetín como imagen vectorial SVG o PNG para informes" arrow>
              <Button
                size="small"
                variant="outlined"
                color="success"
                disabled={model.symbols.length === 0}
                startIcon={<ImageRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={(e) => setExportImageAnchor(e.currentTarget)}
                sx={{ minWidth: 0, px: 0.8, py: 0.25, fontSize: '0.7rem', fontWeight: 800 }}
              >
                SVG/PNG
              </Button>
            </Tooltip>
          </Box>

          {/* CONTROLES DE ZOOM Y FIT */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.15,
              px: 0.45,
              py: 0.12,
              borderRadius: 1.5,
              backgroundColor: 'rgba(4, 23, 26, 0.92)',
              border: '1px solid rgba(0, 245, 212, 0.28)',
            }}
          >
            <Tooltip title="Alejar" arrow>
              <IconButton
                size="small"
                onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.15).toFixed(2))))}
                sx={{ color: '#00F5D4', p: 0.22 }}
              >
                <ZoomOutRoundedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Typography
              variant="caption"
              fontWeight={800}
              sx={{ minWidth: 36, textAlign: 'center', fontFamily: 'monospace', color: '#E2E8F0', fontSize: '0.71rem' }}
            >
              {Math.round(zoom * 100)}%
            </Typography>
            <Tooltip title="Acercar" arrow>
              <IconButton
                size="small"
                onClick={() => setZoom((z) => Math.min(3.0, Number((z + 0.15).toFixed(2))))}
                sx={{ color: '#00F5D4', p: 0.22 }}
              >
                <ZoomInRoundedIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Ajustar hoja al circuito (Fit)" arrow>
              <Button
                size="small"
                startIcon={<CenterFocusStrongRoundedIcon sx={{ fontSize: '14px !important' }} />}
                onClick={handleFitToCircuit}
                sx={{ minWidth: 0, px: 0.6, py: 0.1, fontSize: '0.69rem', fontWeight: 800, color: '#FF66EE' }}
              >
                Fit
              </Button>
            </Tooltip>
          </Box>
        </Box>

        {/* PANEL DESPLEGABLE ERC */}
        {showErcPanel && ercReport && (
          <Box
            sx={{
              px: 1.4,
              py: 0.85,
              maxHeight: 155,
              overflowY: 'auto',
              backgroundColor: '#031216',
              borderBottom: '1px solid rgba(0,245,212,0.22)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" fontWeight={800} sx={{ color: '#E2E8F0' }}>
                Informe ERC KiCad ({ercReport.elapsedMs} ms) — {ercReport.errorCount} errores · {ercReport.warningCount}{' '}
                advertencias
              </Typography>
              <Button size="small" onClick={() => setShowErcPanel(false)} sx={{ minWidth: 0, fontSize: '0.68rem' }}>
                Ocultar
              </Button>
            </Box>
            {ercReport.errors.length === 0 && ercReport.warnings.length === 0 ? (
              <Alert severity="success" sx={{ py: 0.25, fontSize: '0.76rem' }}>
                0 errores ERC y 0 advertencias. El esquemático electrónico puro está listo para exportar a KiCad 7/8 (F8).
              </Alert>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.45 }}>
                {ercReport.errors.map((err) => (
                  <Alert
                    key={err.id}
                    severity="error"
                    icon={<ErrorOutlineRoundedIcon sx={{ fontSize: 16 }} />}
                    sx={{ py: 0.15, fontSize: '0.74rem' }}
                  >
                    <strong>[{err.code}]</strong> {err.message}
                  </Alert>
                ))}
                {ercReport.warnings.map((warn) => (
                  <Alert
                    key={warn.id}
                    severity="warning"
                    icon={<WarningAmberRoundedIcon sx={{ fontSize: 16 }} />}
                    sx={{ py: 0.15, fontSize: '0.74rem' }}
                  >
                    <strong>[{warn.code}]</strong> {warn.message}
                  </Alert>
                ))}
              </Box>
            )}
          </Box>
        )}

        {/* PANEL DESPLEGABLE BOM */}
        {showBomPanel && (
          <Box
            sx={{
              px: 1.4,
              py: 0.9,
              maxHeight: 230,
              overflowY: 'auto',
              backgroundColor: '#031216',
              borderBottom: '1px solid rgba(0,245,212,0.25)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.65 }}>
              <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4' }}>
                📋 Lista de Materiales (BOM) — {bomReport.totalPhysicalCount} piezas físicas ({bomReport.totalUniqueParts}{' '}
                referencias únicas)
                {bomReport.virtualInstruments.length > 0
                  ? ` · ${bomReport.virtualInstruments.length} instrumentos virtuales excluidos de PCB`
                  : ''}
              </Typography>
              <Box sx={{ display: 'flex', gap: 0.6 }}>
                <Button
                  size="small"
                  variant="contained"
                  color="secondary"
                  disabled={bomReport.physicalParts.length === 0}
                  startIcon={<DownloadRoundedIcon sx={{ fontSize: '14px !important' }} />}
                  onClick={handleExportBomCsv}
                  sx={{ py: 0.2, px: 0.85, fontSize: '0.7rem', fontWeight: 800 }}
                >
                  Descargar CSV
                </Button>
                <Button size="small" onClick={() => setShowBomPanel(false)} sx={{ minWidth: 0, fontSize: '0.7rem' }}>
                  Cerrar
                </Button>
              </Box>
            </Box>
            {bomReport.physicalParts.length === 0 ? (
              <Typography variant="caption" color="text.secondary">
                Añade componentes físicos al lienzo para generar la lista de materiales BOM.
              </Typography>
            ) : (
              <TableContainer sx={{ maxHeight: 160, border: '1px solid rgba(0,245,212,0.18)', borderRadius: 1 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.7rem', py: 0.45 }}>
                        Referencias
                      </TableCell>
                      <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.7rem', py: 0.45 }}>
                        Cant.
                      </TableCell>
                      <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.7rem', py: 0.45 }}>
                        Componente
                      </TableCell>
                      <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.7rem', py: 0.45 }}>
                        Valor
                      </TableCell>
                      <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.7rem', py: 0.45 }}>
                        Footprint KiCad PCB
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {bomReport.physicalParts.map((row) => (
                      <TableRow key={row.key} hover>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.71rem', color: '#FF66EE', py: 0.4 }}>
                          {row.references.join(', ')}
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.71rem', fontWeight: 800, py: 0.4 }}>
                          {row.quantity}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.72rem', py: 0.4 }}>{row.name}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.71rem', color: '#FDE047', py: 0.4 }}>
                          {row.value}
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.68rem', color: '#94A3B8', py: 0.4 }}>
                          {row.footprint}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        )}

        {/* LIENZO VECTORIAL SVG KICAD INTERACTIVO */}
        <Box
          ref={viewportRef}
          onPointerDown={(e) => {
            if (e.button !== 0 && e.button !== 1) return;
            e.preventDefault();
            onFocus?.();
            // Botón central o modo Pan: desplazar vista (Pan)
            if (e.button === 1 || toolMode === 'pan') {
              dragModeRef.current = {
                type: 'pan',
                startClientX: e.clientX,
                startClientY: e.clientY,
                startPanX: pan.x,
                startPanY: pan.y,
              };
              return;
            }
            // Modo Mover / Editar sobre fondo vacío: Selección Múltiple por Lazo (Marquee)
            const pt = clientToSheetPoint(e.clientX, e.clientY);
            setMarqueeRect({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
            dragModeRef.current = {
              type: 'marquee',
              startSheetX: pt.x,
              startSheetY: pt.y,
              additive: e.shiftKey,
            };
          }}
          sx={{
            flex: 1,
            minHeight: 0,
            position: 'relative',
            overflow: 'hidden',
            cursor: toolMode === 'pan' ? 'grab' : 'crosshair',
            backgroundColor: palette.paperBg,
            userSelect: 'none',
          }}
        >
          {model.symbols.length === 0 ? (
            <Box
              sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                p: 3,
                textAlign: 'center',
              }}
            >
              <Typography variant="subtitle1" fontWeight={800} sx={{ color: palette.stroke }}>
                Hoja esquemática sin componentes electrónicos físicos
              </Typography>
              <Typography variant="body2" sx={{ color: palette.titleText, maxWidth: 440 }}>
                Coloca componentes electrónicos en el simulador o usa <strong>📂 Abrir Esquema</strong> para generar el
                plano técnico estilo KiCad limpio (sin instrumentos de banco) y exportarlo a <code>.kicad_sch</code> o{' '}
                <code>SVG/PNG</code>.
              </Typography>
            </Box>
          ) : (
            <svg ref={svgRef} width="100%" height="100%" style={{ display: 'block' }}>
              <defs>
                <pattern
                  id="kicad-dot-grid"
                  width={20 * zoom}
                  height={20 * zoom}
                  patternUnits="userSpaceOnUse"
                  x={pan.x % (20 * zoom)}
                  y={pan.y % (20 * zoom)}
                >
                  <circle cx={1} cy={1} r={1} fill={palette.gridDot} />
                </pattern>
              </defs>

              <rect width="100%" height="100%" fill={palette.paperBg} />
              <rect width="100%" height="100%" fill="url(#kicad-dot-grid)" />

              <g data-kicad-sheet-content="true" transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
                {/* Marco Técnico de Hoja KiCad */}
                <rect
                  x={sheetGeom.x}
                  y={sheetGeom.y}
                  width={sheetGeom.width}
                  height={sheetGeom.height}
                  fill="none"
                  stroke={palette.frameStroke}
                  strokeWidth={2}
                />
                <rect
                  x={sheetGeom.x + 8}
                  y={sheetGeom.y + 8}
                  width={sheetGeom.width - 16}
                  height={sheetGeom.height - 16}
                  fill="none"
                  stroke={palette.frameStroke}
                  strokeWidth={0.9}
                />

                {/* Cables Ortogonales Manhattan KiCad (estirables en X/Y por tramo y vértice) */}
                {model.wires.map((w) => {
                  if (w.points.length < 2) return null;
                  const pts = w.points.map((pt) => `${pt.x},${pt.y}`).join(' ');
                  const isWireSel = selectedWireIds.has(w.wireId);
                  const masterWire =
                    wires.find((rw) => rw.id === w.wireId) ||
                    (w.sourceWireIds.length > 0
                      ? wires.find((rw) => rw.id === w.sourceWireIds[0])
                      : undefined);
                  const rawHex = masterWire?.color;
                  const resolvedWireStroke =
                    rawHex && rawHex.startsWith('#')
                      ? themeMode === 'classic' &&
                        (rawHex.toUpperCase() === '#FFFFFF' || rawHex.toUpperCase() === '#F8FAFC')
                        ? '#334155'
                        : rawHex
                      : palette.wireStroke;
                  const cursorStyle = toolMode === 'edit' ? 'pointer' : 'grab';

                  return (
                    <g key={w.wireId}>
                      {/* Área ancha de clic sobre el cable */}
                      <polyline
                        data-kicad-ui-only="true"
                        points={pts}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={11}
                        style={{ cursor: cursorStyle }}
                        onPointerDown={(e) => {
                          const sheetPt = clientToSheetPoint(e.clientX, e.clientY);
                          let bestIdx = 0;
                          let bestDist = Infinity;
                          for (let i = 0; i < w.points.length - 1; i++) {
                            const a = w.points[i];
                            const b = w.points[i + 1];
                            const mx = (a.x + b.x) / 2;
                            const my = (a.y + b.y) / 2;
                            const d = Math.hypot(sheetPt.x - mx, sheetPt.y - my);
                            if (d < bestDist) {
                              bestDist = d;
                              bestIdx = i;
                            }
                          }
                          handleWireSegmentPointerDown(e, w.wireId, 'segment', bestIdx, -1, w.points);
                        }}
                      />
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={isWireSel ? palette.wireSelectedStroke : resolvedWireStroke}
                        strokeWidth={isWireSel ? 3 : 2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ pointerEvents: 'none' }}
                      />
                      {/* Manejadores 2D de tramos (ns-resize/ew-resize) y vértices (move) */}
                      {isWireSel && toolMode === 'edit' && (
                        <g data-kicad-ui-only="true">
                          {w.segmentHandles.map((sh) => {
                            const isHoriz = sh.orientation === 'horizontal';
                            return (
                              <g
                                key={`msh_${w.wireId}_${sh.segIndex}`}
                                style={{ cursor: isHoriz ? 'ns-resize' : 'ew-resize' }}
                                onPointerDown={(e) =>
                                  handleWireSegmentPointerDown(
                                    e,
                                    w.wireId,
                                    'segment',
                                    sh.segIndex,
                                    -1,
                                    w.points,
                                  )
                                }
                              >
                                <rect
                                  x={sh.x - (isHoriz ? 7 : 4.5)}
                                  y={sh.y - (isHoriz ? 4.5 : 7)}
                                  width={isHoriz ? 14 : 9}
                                  height={isHoriz ? 9 : 14}
                                  rx={2.5}
                                  fill={palette.paperBg}
                                  stroke={palette.wireSelectedStroke}
                                  strokeWidth={1.8}
                                />
                                <circle cx={sh.x} cy={sh.y} r={1.8} fill={palette.wireSelectedStroke} />
                              </g>
                            );
                          })}
                          {w.vertexHandles.map((vh) => (
                            <g
                              key={`mvh_${w.wireId}_${vh.vertexIndex}`}
                              style={{ cursor: 'move' }}
                              onPointerDown={(e) =>
                                handleWireSegmentPointerDown(
                                  e,
                                  w.wireId,
                                  'vertex',
                                  -1,
                                  vh.vertexIndex,
                                  w.points,
                                )
                              }
                            >
                              <circle
                                cx={vh.x}
                                cy={vh.y}
                                r={5}
                                fill="#FDE047"
                                stroke={palette.wireSelectedStroke}
                                strokeWidth={1.8}
                              />
                            </g>
                          ))}
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Nodos de Empalme reales (>= 3 ramas) */}
                {model.junctions.map((j) => (
                  <circle
                    key={j.key}
                    cx={j.x}
                    cy={j.y}
                    r={4.2}
                    fill={palette.junctionFill}
                    stroke={palette.paperBg}
                    strokeWidth={0.8}
                  />
                ))}

                {/* Símbolos Técnicos IEEE/IEC (arrastrables individual o en bloque y rotables) */}
                {model.symbols.map((sym) =>
                  renderKiCadSymbolArtwork(
                    sym,
                    palette,
                    selectedSymbolIds.has(sym.instanceId),
                    toolMode === 'edit',
                    handleSymbolPointerDown,
                  ),
                )}

                {/* Rectángulo de Selección Múltiple por Lazo (Marquee) */}
                {marqueeRect && (
                  <rect
                    data-kicad-ui-only="true"
                    x={Math.min(marqueeRect.x1, marqueeRect.x2)}
                    y={Math.min(marqueeRect.y1, marqueeRect.y2)}
                    width={Math.abs(marqueeRect.x2 - marqueeRect.x1)}
                    height={Math.abs(marqueeRect.y2 - marqueeRect.y1)}
                    fill={themeMode === 'classic' ? 'rgba(0, 100, 255, 0.10)' : 'rgba(0, 245, 212, 0.14)'}
                    stroke={palette.selectionStroke}
                    strokeWidth={1.5 / Math.max(0.4, zoom)}
                    strokeDasharray="5 3"
                    style={{ pointerEvents: 'none' }}
                  />
                )}

                {/* Cajetín Técnico Profesional Editable (clic directo abre editor) */}
                <g
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleOpenTitleBlockEditor}
                  style={{ cursor: 'pointer' }}
                >
                  <title>Haz clic para editar el Cajetín Técnico (Title Block)</title>
                  <rect
                    x={tbX}
                    y={tbY}
                    width={tbW}
                    height={tbH}
                    fill={palette.titleBlockBg}
                    stroke={palette.frameStroke}
                    strokeWidth={1.6}
                  />
                  <line x1={tbX} y1={tbY + 24} x2={tbX + tbW} y2={tbY + 24} stroke={palette.frameStroke} strokeWidth={1} />
                  <line x1={tbX} y1={tbY + 48} x2={tbX + tbW} y2={tbY + 48} stroke={palette.frameStroke} strokeWidth={1} />
                  <line x1={tbX} y1={tbY + 72} x2={tbX + tbW} y2={tbY + 72} stroke={palette.frameStroke} strokeWidth={1} />
                  <line x1={tbX + 230} y1={tbY + 24} x2={tbX + 230} y2={tbY + tbH} stroke={palette.frameStroke} strokeWidth={1} />

                  {/* Fila 1: Título del Esquema */}
                  <text x={tbX + 8} y={tbY + 16} fill={palette.stroke} fontSize={11} fontWeight={800} fontFamily="monospace">
                    {escapeSvgLabel(tb.title, 44)}
                  </text>

                  {/* Fila 2: Institución / Curso + Revisión */}
                  <text x={tbX + 8} y={tbY + 40} fill={palette.titleText} fontSize={8.8} fontWeight={700} fontFamily="monospace">
                    {escapeSvgLabel(tb.company, 32)}
                  </text>
                  <text x={tbX + 238} y={tbY + 40} fill={palette.refText} fontSize={8.8} fontWeight={800} fontFamily="monospace">
                    {escapeSvgLabel(tb.rev, 16)}
                  </text>

                  {/* Fila 3: Autor / Diseñador + Fecha */}
                  <text x={tbX + 8} y={tbY + 64} fill={palette.titleText} fontSize={8.6} fontFamily="monospace">
                    Autor: {escapeSvgLabel(tb.author, 24)}
                  </text>
                  <text x={tbX + 238} y={tbY + 64} fill={palette.titleText} fontSize={8.6} fontFamily="monospace">
                    Fecha: {escapeSvgLabel(tb.date, 12)}
                  </text>

                  {/* Fila 4: Comentario Técnico + Hoja / Resumen */}
                  <text x={tbX + 8} y={tbY + 87} fill={palette.titleText} fontSize={8.2} fontFamily="monospace">
                    {escapeSvgLabel(tb.comment || `Placa: ${model.boardName}`, 34)}
                  </text>
                  <text x={tbX + 238} y={tbY + 87} fill={palette.refText} fontSize={8.2} fontWeight={800} fontFamily="monospace">
                    {model.symbols.length} símb · Hoja 1/1
                  </text>
                </g>
              </g>
            </svg>
          )}

          {/* ETIQUETA DE AYUDA INTERACTIVA */}
          <Box
            sx={{
              position: 'absolute',
              left: 10,
              bottom: 8,
              px: 0.9,
              py: 0.3,
              borderRadius: 1,
              backgroundColor: themeMode === 'classic' ? 'rgba(248,248,242,0.9)' : 'rgba(4,23,26,0.88)',
              border: `1px solid ${themeMode === 'classic' ? 'rgba(132,0,0,0.22)' : 'rgba(0,245,212,0.25)'}`,
              pointerEvents: 'none',
            }}
          >
            <Typography variant="caption" sx={{ fontSize: '0.67rem', color: palette.titleText, fontFamily: 'monospace' }}>
              {toolMode === 'edit'
                ? 'Arrastra en fondo: Lazo (Marquee) · Shift+Clic / Ctrl+A: Selección múltiple · Arrastra grupo (Snap 10px) · R: Rotar · Botón central: Pan'
                : 'Modo Pan: Arrastra para mover la hoja · Rueda para Zoom · Doble clic en barra para Maximizar'}
            </Typography>
          </Box>

          {/* MANEJADOR DE REDIMENSIONADO EN ESQUINA INFERIOR DERECHA */}
          <Box
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onFocus?.();
              dragModeRef.current = {
                type: 'resizeWin',
                startClientX: e.clientX,
                startClientY: e.clientY,
                startRect: winRect,
              };
            }}
            title="Arrastra para redimensionar la ventana"
            sx={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              width: 22,
              height: 22,
              cursor: 'nwse-resize',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'flex-end',
              p: '3px',
            }}
          >
            <svg width={12} height={12} viewBox="0 0 12 12">
              <line x1={3} y1={11} x2={11} y2={3} stroke="#00F5D4" strokeWidth={1.6} />
              <line x1={7} y1={11} x2={11} y2={7} stroke="#00F5D4" strokeWidth={1.6} />
            </svg>
          </Box>
        </Box>
      </Paper>

      {/* MENÚ EXPORTAR IMAGEN SVG / PNG */}
      <Menu
        anchorEl={exportImageAnchor}
        open={Boolean(exportImageAnchor)}
        onClose={() => setExportImageAnchor(null)}
        sx={{ zIndex: zIndex + 40 }}
      >
        <MenuItem onClick={handleExportCleanSvg}>📐 Descargar Plano Vectorial Limpio (.svg)</MenuItem>
        <MenuItem onClick={handleExportCleanPng}>🖼️ Descargar Imagen Alta Resolución 2x (.png)</MenuItem>
      </Menu>

      {/* MODAL COMPACTO DE EDICIÓN DEL CAJETÍN TÉCNICO (TITLE BLOCK) */}
      <Dialog
        open={titleBlockDialogOpen}
        onClose={() => setTitleBlockDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        sx={{ zIndex: zIndex + 50 }}
      >
        <DialogTitle sx={{ backgroundColor: '#051C21', color: '#00F5D4', fontWeight: 900, py: 1.25 }}>
          ✏️ Editar Cajetín Técnico (Title Block KiCad)
        </DialogTitle>
        <DialogContent sx={{ backgroundColor: '#041418', pt: '16px !important' }}>
          <Typography variant="caption" sx={{ display: 'block', color: '#94A3B8', mb: 1.5 }}>
            Estos datos se muestran en el pie de página del plano esquemático, se guardan para este proyecto y se
            exportan dentro de <code>(title_block ...)</code> en el archivo <code>.kicad_sch</code>.
          </Typography>
          <Grid container spacing={1.5}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Título del Esquema"
                placeholder="Ej. Práctica Circuito Cerrado LED"
                value={draftTitleBlock.title}
                onChange={(e) => setDraftTitleBlock((prev) => ({ ...prev, title: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Autor / Diseñador"
                value={draftTitleBlock.author}
                onChange={(e) => setDraftTitleBlock((prev) => ({ ...prev, author: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Institución / Curso"
                placeholder="Laboratorio de Electrónica - MagIA-Control"
                value={draftTitleBlock.company}
                onChange={(e) => setDraftTitleBlock((prev) => ({ ...prev, company: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="Revisión"
                placeholder="Rev 1.0"
                value={draftTitleBlock.rev}
                onChange={(e) => setDraftTitleBlock((prev) => ({ ...prev, rev: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6}>
              <TextField
                fullWidth
                size="small"
                label="Fecha"
                placeholder="YYYY-MM-DD"
                value={draftTitleBlock.date}
                onChange={(e) => setDraftTitleBlock((prev) => ({ ...prev, date: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Comentario / Nota técnica"
                placeholder="Notas de voltaje, tolerancias o placa destino..."
                value={draftTitleBlock.comment}
                onChange={(e) => setDraftTitleBlock((prev) => ({ ...prev, comment: e.target.value }))}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ backgroundColor: '#051C21', borderTop: '1px solid rgba(0,245,212,0.18)', px: 2, py: 1 }}>
          <Button onClick={() => setTitleBlockDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSaveTitleBlock} sx={{ fontWeight: 800 }}>
            Guardar Cajetín
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
