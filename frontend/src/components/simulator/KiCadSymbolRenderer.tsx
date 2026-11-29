import React from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  TextField,
  Typography,
} from '@mui/material';
import { escapeSvgLabel } from '../../lib/kicadExporter';
import type {
  ComponentLabelField,
  KiCadPinInstance,
  KiCadSymbolInstance,
  KiCadTitleBlock,
} from '../../lib/kicadExporter';

export interface KiCadPalette {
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

export const KICAD_CLASSIC_PALETTE: KiCadPalette = {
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

export const KICAD_DARK_PALETTE: KiCadPalette = {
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

export interface KiCadSymbolSvgNodeProps {
  sym: KiCadSymbolInstance;
  palette: KiCadPalette;
  selected: boolean;
  interactive?: boolean;
  wiringStart?: { compId: string; pinId: string } | null;
  selectedLabelKey?: string | null;
  onPointerDownBody?: (e: React.PointerEvent<SVGGElement>, instanceId: string) => void;
  onClickBody?: (e: React.MouseEvent<SVGGElement>, instanceId: string) => void;
  onContextMenuBody?: (e: React.MouseEvent<SVGGElement>, instanceId: string) => void;
  onClickPin?: (e: React.MouseEvent, compId: string, pinId: string) => void;
  onPointerDownLabel?: (
    e: React.PointerEvent<SVGGElement>,
    instanceId: string,
    field: ComponentLabelField,
  ) => void;
  onDoubleClickLabel?: (
    e: React.MouseEvent<SVGGElement>,
    instanceId: string,
    field: ComponentLabelField,
  ) => void;
}

export const KiCadSymbolSvgNode: React.FC<KiCadSymbolSvgNodeProps> = ({
  sym,
  palette: p,
  selected,
  interactive = true,
  wiringStart,
  selectedLabelKey,
  onPointerDownBody,
  onClickBody,
  onContextMenuBody,
  onClickPin,
  onPointerDownLabel,
  onDoubleClickLabel,
}) => {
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
    (symbolType === 'opamp' && sym.pins.length <= 5) ||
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
    // En 0°: NEG (-) a la izquierda (x, cy) con placa corta gruesa, POS (+) a la derecha (x + w, cy) con placa larga.
    // Al rotar 270° (vertical en Simulador con +V arriba y -GND abajo): placa larga (+) queda ARRIBA y placa corta (-) ABAJO.
    const midY = y + h / 2;
    const posPin = sym.pins.find((pin) => pin.type === 'power' || pin.pinId === 'POS' || pin.pinId === 'VOUT');
    const negPin = sym.pins.find((pin) => pin.type === 'gnd' || pin.pinId === 'NEG' || pin.pinId === 'GND');
    const isVert = rotation === 90 || rotation === 270;
    bodyNode = (
      <>
        <g transform={rotTransform}>
          {/* Terminal negativo izquierdo (-) hasta placa corta gruesa */}
          <line x1={x} y1={midY} x2={cx - 11} y2={midY} stroke={p.stroke} strokeWidth={2} />
          <line x1={cx - 11} y1={midY - 8} x2={cx - 11} y2={midY + 8} stroke={p.stroke} strokeWidth={3.4} />
          <line x1={cx - 4} y1={midY - 15} x2={cx - 4} y2={midY + 15} stroke={p.stroke} strokeWidth={2.2} />
          <line x1={cx + 3} y1={midY - 8} x2={cx + 3} y2={midY + 8} stroke={p.stroke} strokeWidth={3.4} />
          <line x1={cx + 10} y1={midY - 15} x2={cx + 10} y2={midY + 15} stroke={p.stroke} strokeWidth={2.2} />
          {/* Terminal positivo derecho (+) desde placa larga */}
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
            style={{ pointerEvents: 'none' }}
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
            style={{ pointerEvents: 'none' }}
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
    const r = Math.min(w, h) * 0.34;
    bodyNode = (
      <g transform={rotTransform}>
        <circle cx={cx} cy={cy} r={r} fill={p.icFill} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={x} y1={cy} x2={cx - 6} y2={cy} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 6} y1={cy - 12} x2={cx - 6} y2={cy + 12} stroke={p.stroke} strokeWidth={2.5} />
        <line x1={cx - 6} y1={cy - 5} x2={cx + 10} y2={cy - 12} stroke={p.stroke} strokeWidth={2} />
        <polyline points={`${cx + 10},${cy - 12} ${cx + 14},${cy} ${x + w},${cy}`} fill="none" stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 6} y1={cy + 5} x2={cx + 6} y2={cy + 15} stroke={p.stroke} strokeWidth={2} />
        <polyline points={`${cx + 6},${cy + 15} ${cx},${cy + 20} ${cx},${y + h}`} fill="none" stroke={p.stroke} strokeWidth={2} />
        <polygon points={`${cx + 6},${cy + 15} ${cx - 1},${cy + 14} ${cx + 2},${cy + 9}`} fill={p.stroke} />
      </g>
    );
  } else if (symbolType === 'mosfet') {
    const r = Math.min(w, h) * 0.34;
    bodyNode = (
      <g transform={rotTransform}>
        <circle cx={cx} cy={cy} r={r} fill={p.icFill} stroke={p.stroke} strokeWidth={1.8} />
        <line x1={x} y1={cy} x2={cx - 9} y2={cy} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 9} y1={cy - 11} x2={cx - 9} y2={cy + 11} stroke={p.stroke} strokeWidth={2} />
        <line x1={cx - 5} y1={cy - 12} x2={cx - 5} y2={cy - 5} stroke={p.stroke} strokeWidth={2.2} />
        <line x1={cx - 5} y1={cy - 3} x2={cx - 5} y2={cy + 3} stroke={p.stroke} strokeWidth={2.2} />
        <line x1={cx - 5} y1={cy + 5} x2={cx - 5} y2={cy + 12} stroke={p.stroke} strokeWidth={2.2} />
        <polyline points={`${cx - 5},${cy - 9} ${cx + 12},${cy - 9} ${cx + 12},${cy} ${x + w},${cy}`} fill="none" stroke={p.stroke} strokeWidth={1.8} />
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
    const inset = 10;
    const bx = x + inset;
    const by = y + inset;
    const bw = Math.max(24, w - inset * 2);
    const bh = Math.max(24, h - inset * 2);
    bodyNode = (
      <g transform={rotTransform}>
        <rect x={bx} y={by} width={bw} height={bh} rx={2} fill={p.icFill} stroke={p.stroke} strokeWidth={2} />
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
    const isWireSource = wiringStart?.compId === sym.instanceId && wiringStart?.pinId === pin.pinId;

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
          r={isWireSource ? 4.5 : 2.6}
          fill={isWireSource ? p.selectionStroke : p.paperBg}
          stroke={isWireSource ? p.selectionStroke : p.pinStroke}
          strokeWidth={isWireSource ? 2 : 1.4}
        />
        {onClickPin && (
          <circle
            data-kicad-ui-only="true"
            cx={pin.worldX}
            cy={pin.worldY}
            r={9}
            fill="transparent"
            style={{ cursor: 'crosshair' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClickPin(e, sym.instanceId, pin.pinId);
            }}
          >
            <title>
              {sym.reference} · Pin {pin.pinNumber} ({pin.pinName}) — Clic para cablear
            </title>
          </circle>
        )}
        {showName && (
          <text
            x={anchor.lx}
            y={anchor.ly}
            textAnchor={anchor.textAnchor}
            fill={p.pinNameText}
            fontSize={8.2}
            fontWeight={700}
            fontFamily="monospace"
            style={{ pointerEvents: 'none' }}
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
            style={{ pointerEvents: 'none' }}
          >
            {pin.pinNumber}
          </text>
        )}
      </g>
    );
  });

  const isBoxSymbol = !isCompactPassive && !isGateOrTransistor;
  const isVerticalBattery =
    (symbolType === 'battery' || symbolType === 'dc_source') &&
    (rotation === 90 || rotation === 270);
  const baseRefX = isVerticalBattery ? cx + 22 : cx;
  const baseRefY =
    symbolType === 'power_rail' ? y + h + 13 : isVerticalBattery ? cy - 2 : y - 6;
  const baseValX = isVerticalBattery ? cx + 22 : cx;
  const baseValY =
    symbolType === 'power_rail'
      ? y + 6
      : symbolType === 'gnd'
        ? y + h + 12
        : isBoxSymbol
          ? y + h + 13
          : isVerticalBattery
            ? cy + 12
            : y + h + 13;
  const baseNameX = cx;
  const baseNameY = y + h + 25;

  const refX = baseRefX + (sym.refOffset?.dx || 0);
  const refY = baseRefY + (sym.refOffset?.dy || 0);
  const valX = baseValX + (sym.valueOffset?.dx || 0);
  const valY = baseValY + (sym.valueOffset?.dy || 0);
  const nameX = baseNameX + (sym.nameOffset?.dx || 0);
  const nameY = baseNameY + (sym.nameOffset?.dy || 0);

  const labelAnchor: 'start' | 'middle' = isVerticalBattery ? 'start' : 'middle';
  const showRefLabel = sym.showReference !== false && (!sym.isGlobalPower || selected || selectedLabelKey === `${sym.instanceId}:reference`);
  const showValLabel = sym.showValue !== false && (symbolType !== 'gnd' || sym.valueOffset?.dx !== 0 || sym.valueOffset?.dy !== 0 || selected);
  const showNameLabel = Boolean(sym.showName && sym.displayName);

  const renderIndependentLabel = (
    field: ComponentLabelField,
    text: string,
    lx: number,
    ly: number,
    anchor: 'start' | 'middle',
    color: string,
    fontSize: number,
    fontWeight: number,
  ) => {
    const labelKey = `${sym.instanceId}:${field}`;
    const isLabelSel = selectedLabelKey === labelKey;
    const estW = Math.max(22, text.length * (fontSize * 0.64) + 8);
    const boxX = anchor === 'middle' ? lx - estW / 2 : lx - 4;
    const boxY = ly - fontSize - 1;
    const boxH = fontSize + 5;
    const interactiveLabel = Boolean(onPointerDownLabel || onDoubleClickLabel);

    return (
      <g
        key={labelKey}
        style={{
          cursor: interactiveLabel ? 'grab' : 'default',
          pointerEvents: interactiveLabel ? 'all' : 'none',
          userSelect: 'none',
        }}
        onPointerDown={(e) => {
          if (!onPointerDownLabel) return;
          e.stopPropagation();
          onPointerDownLabel(e, sym.instanceId, field);
        }}
        onClick={(e) => {
          if (!interactiveLabel) return;
          e.stopPropagation();
        }}
        onDoubleClick={(e) => {
          if (!onDoubleClickLabel) return;
          e.stopPropagation();
          onDoubleClickLabel(e, sym.instanceId, field);
        }}
      >
        {interactiveLabel && (
          <rect
            data-kicad-ui-only="true"
            x={boxX}
            y={boxY}
            width={estW}
            height={boxH}
            rx={2}
            fill="transparent"
          />
        )}
        {isLabelSel && (
          <rect
            data-kicad-ui-only="true"
            x={boxX}
            y={boxY}
            width={estW}
            height={boxH}
            rx={2.5}
            fill="rgba(0, 100, 255, 0.08)"
            stroke={p.selectionStroke}
            strokeWidth={1.2}
            strokeDasharray="3 2"
          />
        )}
        <text
          x={lx}
          y={ly}
          textAnchor={anchor}
          fill={color}
          fontSize={fontSize}
          fontWeight={fontWeight}
          fontFamily="monospace"
        >
          {text}
        </text>
        {interactiveLabel && (
          <title>
            Etiqueta ({field === 'reference' ? 'Referencia' : field === 'value' ? 'Valor / Código' : 'Nombre'}): arrastra para mover solo el texto o doble clic para editar
          </title>
        )}
      </g>
    );
  };

  return (
    <g
      onPointerDown={(e) => onPointerDownBody?.(e, sym.instanceId)}
      onClick={(e) => onClickBody?.(e, sym.instanceId)}
      onContextMenu={(e) => onContextMenuBody?.(e, sym.instanceId)}
      style={{ cursor: interactive ? 'move' : 'grab' }}
    >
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
      {showRefLabel &&
        renderIndependentLabel(
          'reference',
          escapeSvgLabel(sym.reference, 18),
          refX,
          refY,
          labelAnchor,
          p.refText,
          10.5,
          800,
        )}
      {showValLabel &&
        renderIndependentLabel(
          'value',
          escapeSvgLabel(sym.value, 24),
          valX,
          valY,
          labelAnchor,
          symbolType === 'power_rail' ? p.stroke : p.valText,
          symbolType === 'power_rail' ? 10.5 : 9.5,
          symbolType === 'power_rail' ? 900 : 700,
        )}
      {showNameLabel &&
        renderIndependentLabel(
          'name',
          escapeSvgLabel(sym.displayName, 32),
          nameX,
          nameY,
          'middle',
          p.pinNameText,
          8.5,
          600,
        )}
    </g>
  );
};

export interface KiCadTitleBlockSvgProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  titleBlock: KiCadTitleBlock;
  boardName: string;
  symbolCount: number;
  palette: KiCadPalette;
  onEdit: () => void;
}

export const KiCadTitleBlockSvg: React.FC<KiCadTitleBlockSvgProps> = ({
  x,
  y,
  width = 360,
  height = 96,
  titleBlock: tb,
  boardName,
  symbolCount,
  palette,
  onEdit,
}) => (
  <g
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      onEdit();
    }}
    style={{ cursor: 'pointer' }}
  >
    <title>Haz clic para editar el Cajetín Técnico (Title Block)</title>
    <rect x={x} y={y} width={width} height={height} fill={palette.titleBlockBg} stroke={palette.frameStroke} strokeWidth={1.6} />
    <line x1={x} y1={y + 24} x2={x + width} y2={y + 24} stroke={palette.frameStroke} strokeWidth={1} />
    <line x1={x} y1={y + 48} x2={x + width} y2={y + 48} stroke={palette.frameStroke} strokeWidth={1} />
    <line x1={x} y1={y + 72} x2={x + width} y2={y + 72} stroke={palette.frameStroke} strokeWidth={1} />
    <line x1={x + 230} y1={y + 24} x2={x + 230} y2={y + height} stroke={palette.frameStroke} strokeWidth={1} />

    <text x={x + 8} y={y + 16} fill={palette.stroke} fontSize={11} fontWeight={800} fontFamily="monospace">
      {escapeSvgLabel(tb.title, 44)}
    </text>
    <text x={x + 8} y={y + 40} fill={palette.titleText} fontSize={8.8} fontWeight={700} fontFamily="monospace">
      {escapeSvgLabel(tb.company, 32)}
    </text>
    <text x={x + 238} y={y + 40} fill={palette.refText} fontSize={8.8} fontWeight={800} fontFamily="monospace">
      {escapeSvgLabel(tb.rev, 16)}
    </text>
    <text x={x + 8} y={y + 64} fill={palette.titleText} fontSize={8.6} fontFamily="monospace">
      Autor: {escapeSvgLabel(tb.author, 24)}
    </text>
    <text x={x + 238} y={y + 64} fill={palette.titleText} fontSize={8.6} fontFamily="monospace">
      Fecha: {escapeSvgLabel(tb.date, 12)}
    </text>
    <text x={x + 8} y={y + 87} fill={palette.titleText} fontSize={8.2} fontFamily="monospace">
      {escapeSvgLabel(tb.comment || `Placa: ${boardName}`, 34)}
    </text>
    <text x={x + 238} y={y + 87} fill={palette.refText} fontSize={8.2} fontWeight={800} fontFamily="monospace">
      {symbolCount} símb · Hoja 1/1
    </text>
  </g>
);

export interface KiCadTitleBlockDialogProps {
  open: boolean;
  draft: KiCadTitleBlock;
  onChange: (next: KiCadTitleBlock) => void;
  onClose: () => void;
  onSave: () => void;
  zIndex?: number;
}

export const KiCadTitleBlockDialog: React.FC<KiCadTitleBlockDialogProps> = ({
  open,
  draft,
  onChange,
  onClose,
  onSave,
  zIndex,
}) => (
  <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth sx={zIndex ? { zIndex } : undefined}>
    <DialogTitle sx={{ backgroundColor: '#051C21', color: '#00F5D4', fontWeight: 900, py: 1.25 }}>
      ✏️ Editar Cajetín Técnico (Title Block KiCad)
    </DialogTitle>
    <DialogContent sx={{ backgroundColor: '#041418', pt: '16px !important' }}>
      <Typography variant="caption" sx={{ display: 'block', color: '#94A3B8', mb: 1.5 }}>
        Estos datos se muestran en el pie de página del plano esquemático, se guardan para este proyecto y se exportan
        dentro de <code>(title_block ...)</code> en el archivo <code>.kicad_sch</code>.
      </Typography>
      <Grid container spacing={1.5}>
        <Grid item xs={12}>
          <TextField
            fullWidth
            size="small"
            label="Título del Esquema"
            placeholder="Ej. Práctica Circuito Cerrado LED"
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            size="small"
            label="Autor / Diseñador"
            value={draft.author}
            onChange={(e) => onChange({ ...draft, author: e.target.value })}
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            fullWidth
            size="small"
            label="Institución / Curso"
            placeholder="Laboratorio de Electrónica - MagIA-Control"
            value={draft.company}
            onChange={(e) => onChange({ ...draft, company: e.target.value })}
          />
        </Grid>
        <Grid item xs={6}>
          <TextField
            fullWidth
            size="small"
            label="Revisión"
            placeholder="Rev 1.0"
            value={draft.rev}
            onChange={(e) => onChange({ ...draft, rev: e.target.value })}
          />
        </Grid>
        <Grid item xs={6}>
          <TextField
            fullWidth
            size="small"
            label="Fecha"
            placeholder="YYYY-MM-DD"
            value={draft.date}
            onChange={(e) => onChange({ ...draft, date: e.target.value })}
          />
        </Grid>
        <Grid item xs={12}>
          <TextField
            fullWidth
            size="small"
            label="Comentario / Nota técnica"
            placeholder="Notas de voltaje, tolerancias o placa destino..."
            value={draft.comment}
            onChange={(e) => onChange({ ...draft, comment: e.target.value })}
          />
        </Grid>
      </Grid>
    </DialogContent>
    <DialogActions sx={{ backgroundColor: '#051C21', borderTop: '1px solid rgba(0,245,212,0.18)', px: 2, py: 1 }}>
      <Button onClick={onClose}>Cancelar</Button>
      <Button variant="contained" color="primary" onClick={onSave} sx={{ fontWeight: 800 }}>
        Guardar Cajetín
      </Button>
    </DialogActions>
  </Dialog>
);

export function buildCleanKiCadSvgMarkup(params: {
  svgElement: SVGSVGElement | null;
  sheetBounds: { x: number; y: number; width: number; height: number };
  paperBg: string;
}): { markup: string; width: number; height: number } | null {
  const { svgElement, sheetBounds, paperBg } = params;
  if (!svgElement) return null;
  const contentGroup = svgElement.querySelector('[data-kicad-sheet-content="true"]');
  if (!contentGroup) return null;

  const cloneGroup = contentGroup.cloneNode(true) as SVGGElement;
  cloneGroup.removeAttribute('transform');
  cloneGroup.querySelectorAll('[data-kicad-ui-only="true"]').forEach((node) => node.remove());

  const pad = 16;
  const vx = Math.floor(sheetBounds.x - pad);
  const vy = Math.floor(sheetBounds.y - pad);
  const vw = Math.ceil(sheetBounds.width + pad * 2);
  const vh = Math.ceil(sheetBounds.height + pad * 2);

  const serializer = new XMLSerializer();
  const innerMarkup = serializer.serializeToString(cloneGroup);
  const markup = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">`,
    `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${paperBg}" />`,
    innerMarkup,
    `</svg>`,
  ].join('\n');

  return { markup, width: vw, height: vh };
}

export function downloadKiCadPngFromSvg(params: {
  svgMarkup: string;
  width: number;
  height: number;
  paperBg: string;
  filename: string;
  onSuccess?: () => void;
  onError?: () => void;
}): void {
  const { svgMarkup, width, height, paperBg, filename, onSuccess, onError } = params;
  const scale = 2;
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = paperBg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
          onSuccess?.();
        }
      }, 'image/png');
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    onError?.();
  };
  img.src = url;
}
