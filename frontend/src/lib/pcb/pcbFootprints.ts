// =============================================================================
// CATÁLOGO DE HUELLAS FÍSICAS PCB (MILÍMETROS REALES, PASO 2.54 mm / THT / MÓDULOS)
// =============================================================================

import type {
  ComponentPinDef,
  ElectronicComponentDef,
  PlacedComponent,
} from '../electronicComponentsCatalog';
import { isExcludedVirtualInstrument } from '../kicadExporter';
import type {
  Pcb3DModelType,
  PcbFootprintDef,
  PcbLineSegmentMm,
  PcbPadDef,
  PcbPlacedFootprint,
  PcbSolderMaskColor,
} from './pcbTypes';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

function makeBoxLines(w: number, h: number): PcbLineSegmentMm[] {
  const hw = round3(w / 2);
  const hh = round3(h / 2);
  return [
    { x1Mm: -hw, y1Mm: -hh, x2Mm: hw, y2Mm: -hh },
    { x1Mm: hw, y1Mm: -hh, x2Mm: hw, y2Mm: hh },
    { x1Mm: hw, y1Mm: hh, x2Mm: -hw, y2Mm: hh },
    { x1Mm: -hw, y1Mm: hh, x2Mm: -hw, y2Mm: -hh },
  ];
}

function buildDualRowModuleFootprint(params: {
  footprintId: string;
  packageName: string;
  description: string;
  pins: ComponentPinDef[];
  rowSpacingMm: number;
  pitchMm?: number;
  bodyWidthMm: number;
  bodyHeightMm: number;
  bodyDepthMm: number;
  modelType: Pcb3DModelType;
}): PcbFootprintDef {
  const {
    footprintId,
    packageName,
    description,
    pins,
    rowSpacingMm,
    pitchMm = 2.54,
    bodyWidthMm,
    bodyHeightMm,
    bodyDepthMm,
    modelType,
  } = params;

  const leftPins = pins.filter((p) => p.side === 'left' || p.side === 'top');
  const rightPins = pins.filter((p) => p.side === 'right' || p.side === 'bottom');
  const rows = Math.max(leftPins.length, rightPins.length, 1);
  const startY = -((rows - 1) * pitchMm) / 2;
  const halfRowX = rowSpacingMm / 2;

  const pads: PcbPadDef[] = [];
  leftPins.forEach((p, idx) => {
    pads.push({
      pinId: p.id,
      padNumber: String(idx + 1),
      relXMm: round3(-halfRowX),
      relYMm: round3(startY + idx * pitchMm),
      drillMm: 1.0,
      padWidthMm: 1.85,
      padHeightMm: 1.75,
      shape: idx === 0 ? 'rect' : 'oval',
      isPin1: idx === 0,
    });
  });

  rightPins.forEach((p, idx) => {
    pads.push({
      pinId: p.id,
      padNumber: String(leftPins.length + idx + 1),
      relXMm: round3(halfRowX),
      relYMm: round3(startY + idx * pitchMm),
      drillMm: 1.0,
      padWidthMm: 1.85,
      padHeightMm: 1.75,
      shape: 'oval',
    });
  });

  const silkLines = makeBoxLines(bodyWidthMm, bodyHeightMm);
  // Muesca de orientación en el borde superior (lado Pin 1)
  const topY = round3(-bodyHeightMm / 2);
  silkLines.push({ x1Mm: -2.0, y1Mm: topY, x2Mm: 2.0, y2Mm: topY + 1.8 });

  return {
    footprintId,
    packageName,
    description,
    pads,
    bodyWidthMm,
    bodyHeightMm,
    bodyDepthMm,
    modelType,
    silkscreenLinesMm: silkLines,
    courtyardWidthMm: round3(Math.max(bodyWidthMm, rowSpacingMm + 2.6) + 2.0),
    courtyardHeightMm: round3(Math.max(bodyHeightMm, rows * pitchMm) + 2.0),
  };
}

function buildDipIcFootprint(params: {
  footprintId: string;
  packageName: string;
  description: string;
  pins: ComponentPinDef[];
  rowSpacingMm?: number;
  modelType?: Pcb3DModelType;
}): PcbFootprintDef {
  const {
    footprintId,
    packageName,
    description,
    pins,
    rowSpacingMm = 7.62,
    modelType = 'ic_dip',
  } = params;
  const half = Math.ceil(pins.length / 2);
  const rows = Math.max(half, 2);
  const pitchMm = 2.54;
  const startY = -((rows - 1) * pitchMm) / 2;
  const halfX = rowSpacingMm / 2;

  const pads: PcbPadDef[] = [];
  pins.forEach((p, idx) => {
    const isLeft = idx < half;
    const rowIdx = isLeft ? idx : rows - 1 - (idx - half);
    pads.push({
      pinId: p.id,
      padNumber: String(idx + 1),
      relXMm: round3(isLeft ? -halfX : halfX),
      relYMm: round3(startY + Math.max(0, rowIdx) * pitchMm),
      drillMm: 0.85,
      padWidthMm: 1.7,
      padHeightMm: 1.6,
      shape: idx === 0 ? 'rect' : 'oval',
      isPin1: idx === 0,
    });
  });

  const bodyW = round3(Math.max(4.6, rowSpacingMm - 1.6));
  const bodyH = round3(rows * pitchMm + 1.5);
  const silk = makeBoxLines(bodyW, bodyH);
  silk.push({ x1Mm: -1.4, y1Mm: -bodyH / 2, x2Mm: 1.4, y2Mm: -bodyH / 2 + 1.4 });

  return {
    footprintId,
    packageName,
    description,
    pads,
    bodyWidthMm: bodyW,
    bodyHeightMm: bodyH,
    bodyDepthMm: 4.2,
    modelType,
    silkscreenLinesMm: silk,
    courtyardWidthMm: round3(rowSpacingMm + 3.2),
    courtyardHeightMm: round3(bodyH + 2.0),
  };
}

function buildInlineHeaderFootprint(params: {
  footprintId: string;
  packageName: string;
  description: string;
  pins: ComponentPinDef[];
  pitchMm: number;
  bodyDepthMm: number;
  bodyWidthMm: number;
  modelType: Pcb3DModelType;
  drillMm?: number;
  padSizeMm?: number;
}): PcbFootprintDef {
  const {
    footprintId,
    packageName,
    description,
    pins,
    pitchMm,
    bodyDepthMm,
    bodyWidthMm,
    modelType,
    drillMm = 1.0,
    padSizeMm = 1.9,
  } = params;
  const count = Math.max(pins.length, 1);
  const startX = -((count - 1) * pitchMm) / 2;

  const pads: PcbPadDef[] = pins.map((p, idx) => ({
    pinId: p.id,
    padNumber: String(idx + 1),
    relXMm: round3(startX + idx * pitchMm),
    relYMm: 0,
    drillMm,
    padWidthMm: padSizeMm,
    padHeightMm: padSizeMm,
    shape: idx === 0 ? 'rect' : 'circle',
    isPin1: idx === 0,
  }));

  const bodyLen = round3(Math.max(count * pitchMm + 1.2, 5.2));
  return {
    footprintId,
    packageName,
    description,
    pads,
    bodyWidthMm: bodyLen,
    bodyHeightMm: bodyWidthMm,
    bodyDepthMm,
    modelType,
    silkscreenLinesMm: makeBoxLines(bodyLen, bodyWidthMm),
    courtyardWidthMm: round3(bodyLen + 2.0),
    courtyardHeightMm: round3(bodyWidthMm + 2.2),
  };
}

/**
 * Determina si un componente del esquema corresponde a una pieza física montable en PCB.
 * Excluye instrumentos virtuales de laboratorio y símbolos abstractos de net global (GND, VCC, Nodos).
 */
export function isPhysicalPcbComponent(def: ElectronicComponentDef | undefined): boolean {
  if (!def) return false;
  if (isExcludedVirtualInstrument(def)) return false;
  if (def.symbolType === 'gnd' || def.symbolType === 'power_rail' || def.symbolType === 'junction') {
    return false;
  }
  return true;
}

/**
 * Mapea una definición de componente del catálogo de MagIA-Control a su huella física real en mm.
 */
export function resolveFootprintForDef(def: ElectronicComponentDef): PcbFootprintDef {
  const pins = def.pins || [];

  // 0. HUELLA PERSONALIZADA EXPLÍCITA (Creador de Componentes / Importación .kicad_mod / JSON)
  if (def.pcbFootprint) {
    const fp = def.pcbFootprint;
    const pitchMm = Math.max(0.5, Math.min(10.16, Number(fp.pitchMm) || 2.54));
    const bodyW = Math.max(4.0, Number(fp.bodyWidthMm) || 12.0);
    const bodyH = Math.max(4.0, Number(fp.bodyHeightMm) || 16.0);
    const bodyD = Math.max(1.5, Number(fp.bodyDepthMm) || 4.5);
    const cleanId = def.shortLabel.replace(/[^a-zA-Z0-9_-]+/g, '_') || def.id;

    if (fp.layout === 'single_row') {
      return buildInlineHeaderFootprint({
        footprintId: `Custom:${cleanId}_1x${pins.length}_P${pitchMm}mm`,
        packageName: `${cleanId}_1x${pins.length}`,
        description: `Huella personalizada 1 fila (${pins.length} pines, paso ${pitchMm} mm)`,
        pins,
        pitchMm,
        bodyWidthMm: bodyH,
        bodyDepthMm: bodyD,
        modelType: 'ic_dip',
      });
    }

    if (fp.layout === 'quad') {
      const pads: PcbPadDef[] = [];
      const perSide = Math.max(1, Math.ceil(pins.length / 4));
      const span = (perSide - 1) * pitchMm;
      const halfW = bodyW / 2 + 1.0;
      const halfH = bodyH / 2 + 1.0;
      pins.forEach((p, idx) => {
        const sideIdx = Math.floor(idx / perSide) % 4;
        const localIdx = idx % perSide;
        const offset = -span / 2 + localIdx * pitchMm;
        let relXMm = 0;
        let relYMm = 0;
        if (sideIdx === 0) {
          relXMm = -halfW;
          relYMm = offset;
        } else if (sideIdx === 1) {
          relXMm = offset;
          relYMm = halfH;
        } else if (sideIdx === 2) {
          relXMm = halfW;
          relYMm = -offset;
        } else {
          relXMm = -offset;
          relYMm = -halfH;
        }
        pads.push({
          pinId: p.id,
          padNumber: String(idx + 1),
          relXMm: round3(relXMm),
          relYMm: round3(relYMm),
          drillMm: pitchMm >= 2.0 ? 0.85 : 0,
          padWidthMm: Math.min(1.7, pitchMm * 0.68),
          padHeightMm: Math.min(1.7, pitchMm * 0.68),
          shape: idx === 0 ? 'rect' : 'circle',
          isPin1: idx === 0,
        });
      });
      return {
        footprintId: `Custom:${cleanId}_QFP-${pins.length}_P${pitchMm}mm`,
        packageName: `${cleanId}_QFP-${pins.length}`,
        description: `Huella personalizada 4 lados (${pins.length} pines, paso ${pitchMm} mm)`,
        pads,
        bodyWidthMm: bodyW,
        bodyHeightMm: bodyH,
        bodyDepthMm: bodyD,
        modelType: 'ic_dip',
        silkscreenLinesMm: makeBoxLines(bodyW, bodyH),
        courtyardWidthMm: round3(bodyW + 4.0),
        courtyardHeightMm: round3(bodyH + 4.0),
      };
    }

    return buildDualRowModuleFootprint({
      footprintId: `Custom:${cleanId}_DIL-${pins.length}_P${pitchMm}mm`,
      packageName: `${cleanId}_DIL-${pins.length}`,
      description: `Huella personalizada DIL (${pins.length} pines, paso ${pitchMm} mm, sep. ${fp.rowSpacingMm} mm)`,
      pins,
      rowSpacingMm: Math.max(2.54, Number(fp.rowSpacingMm) || 7.62),
      pitchMm,
      bodyWidthMm: bodyW,
      bodyHeightMm: bodyH,
      bodyDepthMm: bodyD,
      modelType: 'ic_dip',
    });
  }

  // 1. MICROCONTROLADORES Y TARJETAS DE DESARROLLO
  if (def.id === 'mcu_esp32_devkit') {
    return buildDualRowModuleFootprint({
      footprintId: 'Module:ESP32_DevKit_V1',
      packageName: 'ESP32_DevKit_V1',
      description: 'Módulo DOIT ESP32 DevKit V1 real de 30 pines (15×2, paso 2.54 mm, separación 25.4 mm)',
      pins,
      rowSpacingMm: 25.4,
      pitchMm: 2.54,
      bodyWidthMm: 28.0,
      bodyHeightMm: 51.5,
      bodyDepthMm: 11.5,
      modelType: 'mcu_esp32',
    });
  }
  if (def.id === 'mcu_esp32_s3') {
    return buildDualRowModuleFootprint({
      footprintId: 'Module:ESP32_S3_DevKitC',
      packageName: 'ESP32_S3_DevKitC',
      description: 'Módulo ESP32-S3 DevKitC (paso 2.54 mm, separación 25.4 mm)',
      pins,
      rowSpacingMm: 25.4,
      pitchMm: 2.54,
      bodyWidthMm: 28.0,
      bodyHeightMm: 48.0,
      bodyDepthMm: 11.5,
      modelType: 'mcu_esp32',
    });
  }
  if (def.id === 'mcu_esp8266_nodemcu') {
    return buildDualRowModuleFootprint({
      footprintId: 'Module:NodeMCU_Amica_V2',
      packageName: 'NodeMCU_Amica_V2',
      description: 'NodeMCU ESP8266 Amica V2 (paso 2.54 mm, separación 22.86 mm)',
      pins,
      rowSpacingMm: 22.86,
      pitchMm: 2.54,
      bodyWidthMm: 25.4,
      bodyHeightMm: 46.0,
      bodyDepthMm: 11.0,
      modelType: 'mcu_esp32',
    });
  }
  if (def.id === 'mcu_arduino_uno') {
    return buildDualRowModuleFootprint({
      footprintId: 'Module:Arduino_UNO_Shield',
      packageName: 'Arduino_UNO_Shield',
      description: 'Shield Arduino UNO R3 (headers laterales 2.54 mm, sep. 45.72 mm)',
      pins,
      rowSpacingMm: 45.72,
      pitchMm: 2.54,
      bodyWidthMm: 53.34,
      bodyHeightMm: 62.0,
      bodyDepthMm: 13.0,
      modelType: 'mcu_arduino',
    });
  }
  if (def.id === 'mcu_stm32_bluepill') {
    return buildDualRowModuleFootprint({
      footprintId: 'Package_DIP:STM32_BluePill_W15.24mm',
      packageName: 'STM32_BluePill',
      description: 'STM32F103C8T6 BluePill (headers 2.54 mm, sep. 15.24 mm)',
      pins,
      rowSpacingMm: 15.24,
      pitchMm: 2.54,
      bodyWidthMm: 22.5,
      bodyHeightMm: 50.0,
      bodyDepthMm: 10.5,
      modelType: 'mcu_stm32',
    });
  }
  if (def.id === 'mcu_pic16f877a' || def.id === 'mcu_8051_at89c51') {
    return buildDipIcFootprint({
      footprintId: 'Package_DIP:DIP-40_W15.24mm',
      packageName: 'DIP-40_W15.24mm',
      description: 'Encapsulado DIP-40 estándar 15.24 mm',
      pins,
      rowSpacingMm: 15.24,
    });
  }
  if (def.id === 'mcu_avr_atmega328p') {
    return buildDipIcFootprint({
      footprintId: 'Package_DIP:DIP-28_W7.62mm',
      packageName: 'DIP-28_W7.62mm',
      description: 'Encapsulado DIP-28 estrecho 7.62 mm',
      pins,
      rowSpacingMm: 7.62,
    });
  }
  if (def.id === 'mcu_pic16f84a') {
    return buildDipIcFootprint({
      footprintId: 'Package_DIP:DIP-18_W7.62mm',
      packageName: 'DIP-18_W7.62mm',
      description: 'Encapsulado DIP-18 estrecho 7.62 mm',
      pins,
      rowSpacingMm: 7.62,
    });
  }

  // 2. PASIVOS Y FUENTES (THT ESTÁNDAR)
  if (def.symbolType === 'resistor') {
    const p1 = pins[0]?.id || 'P1';
    const p2 = pins[1]?.id || 'P2';
    return {
      footprintId: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
      packageName: 'R_Axial_P10.16mm',
      description: 'Resistencia axial 1/4 W (paso 10.16 mm)',
      pads: [
        { pinId: p1, padNumber: '1', relXMm: -5.08, relYMm: 0, drillMm: 0.8, padWidthMm: 1.65, padHeightMm: 1.65, shape: 'circle', isPin1: true },
        { pinId: p2, padNumber: '2', relXMm: 5.08, relYMm: 0, drillMm: 0.8, padWidthMm: 1.65, padHeightMm: 1.65, shape: 'circle' },
      ],
      bodyWidthMm: 6.5,
      bodyHeightMm: 2.5,
      bodyDepthMm: 2.8,
      modelType: 'resistor_axial',
      silkscreenLinesMm: makeBoxLines(6.8, 2.8),
      courtyardWidthMm: 12.8,
      courtyardHeightMm: 4.4,
    };
  }

  if (def.symbolType === 'inductor') {
    const p1 = pins[0]?.id || 'P1';
    const p2 = pins[1]?.id || 'P2';
    return {
      footprintId: 'Inductor_THT:L_Axial_L7.0mm_D3.3mm_P10.16mm_Horizontal',
      packageName: 'L_Axial_P10.16mm',
      description: 'Inductor axial (paso 10.16 mm)',
      pads: [
        { pinId: p1, padNumber: '1', relXMm: -5.08, relYMm: 0, drillMm: 0.85, padWidthMm: 1.75, padHeightMm: 1.75, shape: 'circle', isPin1: true },
        { pinId: p2, padNumber: '2', relXMm: 5.08, relYMm: 0, drillMm: 0.85, padWidthMm: 1.75, padHeightMm: 1.75, shape: 'circle' },
      ],
      bodyWidthMm: 7.2,
      bodyHeightMm: 3.4,
      bodyDepthMm: 3.6,
      modelType: 'inductor_axial',
      silkscreenLinesMm: makeBoxLines(7.6, 3.8),
      courtyardWidthMm: 13.0,
      courtyardHeightMm: 5.0,
    };
  }

  if (def.symbolType === 'potentiometer') {
    const pA = pins[0]?.id || 'A';
    const pB = pins[1]?.id || 'B';
    const pW = pins[2]?.id || 'W';
    return {
      footprintId: 'Potentiometer_THT:Potentiometer_Bourns_3386P_Vertical',
      packageName: 'Potentiometer_3P_P2.54mm',
      description: 'Trimpot / Potenciómetro 3 pines paso 2.54 mm',
      pads: [
        { pinId: pA, padNumber: '1', relXMm: -2.54, relYMm: 0, drillMm: 0.9, padWidthMm: 1.7, padHeightMm: 1.7, shape: 'rect', isPin1: true },
        { pinId: pW, padNumber: '2', relXMm: 0, relYMm: -2.54, drillMm: 0.9, padWidthMm: 1.7, padHeightMm: 1.7, shape: 'circle' },
        { pinId: pB, padNumber: '3', relXMm: 2.54, relYMm: 0, drillMm: 0.9, padWidthMm: 1.7, padHeightMm: 1.7, shape: 'circle' },
      ],
      bodyWidthMm: 9.5,
      bodyHeightMm: 9.5,
      bodyDepthMm: 6.5,
      modelType: 'potentiometer',
      silkscreenLinesMm: makeBoxLines(9.6, 9.6),
      courtyardWidthMm: 11.4,
      courtyardHeightMm: 11.4,
    };
  }

  if (def.id === 'passive_cap_electrolytic') {
    const pos = pins[0]?.id || 'POS';
    const neg = pins[1]?.id || 'NEG';
    return {
      footprintId: 'Capacitor_THT:CP_Radial_D8.0mm_P3.50mm',
      packageName: 'CP_Radial_D8_P3.5mm',
      description: 'Capacitor electrolítico radial polarizado (+ pad cuadrado)',
      pads: [
        { pinId: pos, padNumber: '1', relXMm: -1.75, relYMm: 0, drillMm: 0.8, padWidthMm: 1.75, padHeightMm: 1.75, shape: 'rect', isPin1: true },
        { pinId: neg, padNumber: '2', relXMm: 1.75, relYMm: 0, drillMm: 0.8, padWidthMm: 1.75, padHeightMm: 1.75, shape: 'circle' },
      ],
      bodyWidthMm: 8.0,
      bodyHeightMm: 8.0,
      bodyDepthMm: 11.5,
      modelType: 'capacitor_electrolytic',
      silkscreenLinesMm: makeBoxLines(8.4, 8.4),
      courtyardWidthMm: 10.2,
      courtyardHeightMm: 10.2,
    };
  }

  if (def.symbolType === 'capacitor') {
    const p1 = pins[0]?.id || 'P1';
    const p2 = pins[1]?.id || 'P2';
    return {
      footprintId: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm',
      packageName: 'C_Disc_P5.00mm',
      description: 'Capacitor cerámico disco (paso 5.00 mm)',
      pads: [
        { pinId: p1, padNumber: '1', relXMm: -2.5, relYMm: 0, drillMm: 0.8, padWidthMm: 1.65, padHeightMm: 1.65, shape: 'circle', isPin1: true },
        { pinId: p2, padNumber: '2', relXMm: 2.5, relYMm: 0, drillMm: 0.8, padWidthMm: 1.65, padHeightMm: 1.65, shape: 'circle' },
      ],
      bodyWidthMm: 5.2,
      bodyHeightMm: 2.6,
      bodyDepthMm: 5.5,
      modelType: 'capacitor_ceramic',
      silkscreenLinesMm: makeBoxLines(5.6, 3.0),
      courtyardWidthMm: 8.2,
      courtyardHeightMm: 4.8,
    };
  }

  if (def.symbolType === 'battery' || def.symbolType === 'dc_source') {
    const p1 = pins[0]?.id || 'POS';
    const p2 = pins[1]?.id || 'NEG';
    return buildInlineHeaderFootprint({
      footprintId: 'TerminalBlock:TerminalBlock_bornier-2_P5.08mm',
      packageName: 'TerminalBlock_2P_P5.08mm',
      description: 'Bornera de alimentación 2 pines paso 5.08 mm',
      pins: [
        { id: p1, label: '+', side: 'right', type: 'power' },
        { id: p2, label: '-', side: 'left', type: 'gnd' },
      ],
      pitchMm: 5.08,
      bodyWidthMm: 8.2,
      bodyDepthMm: 10.0,
      modelType: 'terminal_block',
      drillMm: 1.3,
      padSizeMm: 2.5,
    });
  }

  // 3. SEMICONDUCTORES
  if (def.symbolType === 'diode' || def.symbolType === 'zener') {
    const pA = pins[0]?.id || 'A';
    const pK = pins[1]?.id || 'K';
    return {
      footprintId: 'Diode_THT:D_DO-41_SOD81_P10.16mm_Horizontal',
      packageName: 'D_DO-41_P10.16mm',
      description: 'Diodo axial DO-41 (Cátodo en pad cuadrado)',
      pads: [
        { pinId: pA, padNumber: '1', relXMm: -5.08, relYMm: 0, drillMm: 0.9, padWidthMm: 1.8, padHeightMm: 1.8, shape: 'circle' },
        { pinId: pK, padNumber: '2', relXMm: 5.08, relYMm: 0, drillMm: 0.9, padWidthMm: 1.8, padHeightMm: 1.8, shape: 'rect', isPin1: true },
      ],
      bodyWidthMm: 5.2,
      bodyHeightMm: 2.7,
      bodyDepthMm: 3.0,
      modelType: 'diode',
      silkscreenLinesMm: [
        ...makeBoxLines(5.6, 3.0),
        { x1Mm: 1.8, y1Mm: -1.5, x2Mm: 1.8, y2Mm: 1.5 },
      ],
      courtyardWidthMm: 13.0,
      courtyardHeightMm: 4.8,
    };
  }

  if (def.symbolType === 'npn') {
    return buildInlineHeaderFootprint({
      footprintId: 'Package_TO_SOT_THT:TO-92_Inline_Wide',
      packageName: 'TO-92_Inline_P2.54mm',
      description: 'Transistor NPN TO-92 inline paso 2.54 mm',
      pins,
      pitchMm: 2.54,
      bodyWidthMm: 4.5,
      bodyDepthMm: 5.2,
      modelType: 'transistor_to92',
      drillMm: 0.75,
      padSizeMm: 1.55,
    });
  }

  if (def.symbolType === 'mosfet') {
    return buildInlineHeaderFootprint({
      footprintId: 'Package_TO_SOT_THT:TO-220-3_Vertical',
      packageName: 'TO-220-3_Vertical',
      description: 'MOSFET de potencia TO-220 vertical paso 2.54 mm',
      pins,
      pitchMm: 2.54,
      bodyWidthMm: 4.8,
      bodyDepthMm: 15.5,
      modelType: 'transistor_to220',
      drillMm: 1.0,
      padSizeMm: 1.85,
    });
  }

  if (def.symbolType === 'opamp' || def.symbolType === 'ic_555') {
    return buildDipIcFootprint({
      footprintId: 'Package_DIP:DIP-8_W7.62mm',
      packageName: 'DIP-8_W7.62mm',
      description: 'Circuito integrado DIP-8 paso 2.54 mm (7.62 mm)',
      pins,
      rowSpacingMm: 7.62,
    });
  }

  if (
    def.symbolType.startsWith('gate_') ||
    def.symbolType === 'ic_dip' ||
    def.category === 'DIGITAL_IC'
  ) {
    const n = Math.max(pins.length, 8);
    const pkg = n > 14 ? 'DIP-16_W7.62mm' : 'DIP-14_W7.62mm';
    return buildDipIcFootprint({
      footprintId: `Package_DIP:${pkg}`,
      packageName: pkg,
      description: `Circuito integrado lógico ${pkg}`,
      pins,
      rowSpacingMm: 7.62,
    });
  }

  // 4. INTERRUPTORES Y CONECTORES
  if (def.symbolType === 'button') {
    const pA = pins[0]?.id || 'A';
    const pB = pins[1]?.id || 'B';
    return {
      footprintId: 'Button_Switch_THT:SW_PUSH_6mm',
      packageName: 'SW_PUSH_6mm',
      description: 'Pulsador táctil THT 6×6 mm',
      pads: [
        { pinId: pA, padNumber: '1', relXMm: -3.25, relYMm: 0, drillMm: 1.0, padWidthMm: 1.9, padHeightMm: 1.9, shape: 'circle', isPin1: true },
        { pinId: pB, padNumber: '2', relXMm: 3.25, relYMm: 0, drillMm: 1.0, padWidthMm: 1.9, padHeightMm: 1.9, shape: 'circle' },
      ],
      bodyWidthMm: 6.2,
      bodyHeightMm: 6.2,
      bodyDepthMm: 5.0,
      modelType: 'switch_push',
      silkscreenLinesMm: makeBoxLines(6.4, 6.4),
      courtyardWidthMm: 9.2,
      courtyardHeightMm: 8.2,
    };
  }

  if (def.symbolType === 'switch_spdt') {
    return buildInlineHeaderFootprint({
      footprintId: 'Button_Switch_THT:SW_Slide_SPDT_P2.54mm',
      packageName: 'SW_Slide_SPDT',
      description: 'Interruptor deslizante SPDT 3 pines paso 2.54 mm',
      pins,
      pitchMm: 2.54,
      bodyWidthMm: 4.5,
      bodyDepthMm: 5.5,
      modelType: 'switch_slide',
      drillMm: 0.9,
      padSizeMm: 1.7,
    });
  }

  if (def.symbolType === 'dip_switch') {
    return buildDipIcFootprint({
      footprintId: 'Button_Switch_THT:SW_DIP_SPSTx04_W7.62mm_P2.54mm',
      packageName: 'SW_DIP_4P',
      description: 'Banco DIP Switch 4 canales paso 2.54 mm',
      pins,
      rowSpacingMm: 7.62,
      modelType: 'switch_dip',
    });
  }

  if (def.symbolType === 'connector') {
    const isTerminal = def.id.includes('terminal');
    return buildInlineHeaderFootprint({
      footprintId: isTerminal
        ? `TerminalBlock:TerminalBlock_bornier-${pins.length}_P5.08mm`
        : `Connector_PinHeader_2.54mm:PinHeader_1x0${pins.length}_P2.54mm_Vertical`,
      packageName: isTerminal ? `TerminalBlock_${pins.length}P_P5.08mm` : `PinHeader_1x0${pins.length}_P2.54mm`,
      description: isTerminal ? `Bornera ${pins.length} pines 5.08 mm` : `Header ${pins.length} pines 2.54 mm`,
      pins,
      pitchMm: isTerminal ? 5.08 : 2.54,
      bodyWidthMm: isTerminal ? 8.2 : 2.54,
      bodyDepthMm: isTerminal ? 10.0 : 8.5,
      modelType: isTerminal ? 'terminal_block' : 'pin_header',
      drillMm: isTerminal ? 1.3 : 1.0,
      padSizeMm: isTerminal ? 2.4 : 1.75,
    });
  }

  // 5. LEDS Y PANTALLAS
  if (def.symbolType === 'led') {
    const pA = pins[0]?.id || 'A';
    const pK = pins[1]?.id || 'K';
    return {
      footprintId: 'LED_THT:LED_D5.0mm',
      packageName: 'LED_D5.0mm',
      description: 'LED THT 5 mm paso 2.54 mm (Cátodo en pad cuadrado)',
      pads: [
        { pinId: pA, padNumber: '1', relXMm: -1.27, relYMm: 0, drillMm: 0.9, padWidthMm: 1.75, padHeightMm: 1.75, shape: 'circle' },
        { pinId: pK, padNumber: '2', relXMm: 1.27, relYMm: 0, drillMm: 0.9, padWidthMm: 1.75, padHeightMm: 1.75, shape: 'rect', isPin1: true },
      ],
      bodyWidthMm: 5.4,
      bodyHeightMm: 5.4,
      bodyDepthMm: 8.6,
      modelType: 'led_5mm',
      silkscreenLinesMm: makeBoxLines(5.6, 5.6),
      courtyardWidthMm: 7.4,
      courtyardHeightMm: 7.4,
    };
  }

  if (def.symbolType === 'led_rgb') {
    return buildInlineHeaderFootprint({
      footprintId: 'LED_THT:LED_D5.0mm-4_RGB',
      packageName: 'LED_RGB_D5.0mm_4P',
      description: 'LED RGB 5 mm 4 pines paso 2.54 mm',
      pins,
      pitchMm: 2.54,
      bodyWidthMm: 5.6,
      bodyDepthMm: 8.6,
      modelType: 'led_rgb',
      drillMm: 0.85,
      padSizeMm: 1.65,
    });
  }

  if (def.symbolType === 'seven_seg') {
    return buildDualRowModuleFootprint({
      footprintId: 'Display_7Segment:7SegmentLED_LTS6760',
      packageName: '7Segment_DIP',
      description: 'Display 7 segmentos THT paso 2.54 mm',
      pins,
      rowSpacingMm: 12.7,
      pitchMm: 2.54,
      bodyWidthMm: 12.6,
      bodyHeightMm: 17.5,
      bodyDepthMm: 8.0,
      modelType: 'seven_seg',
    });
  }

  if (def.symbolType === 'oled') {
    return buildInlineHeaderFootprint({
      footprintId: 'Display:OLED_SSD1306_0.96in_4P_P2.54mm',
      packageName: 'OLED_SSD1306_0.96in',
      description: 'Módulo OLED I2C 0.96" 4 pines 2.54 mm',
      pins,
      pitchMm: 2.54,
      bodyWidthMm: 27.0,
      bodyDepthMm: 4.5,
      modelType: 'oled_module',
      drillMm: 1.0,
      padSizeMm: 1.75,
    });
  }

  if (def.symbolType === 'lcd_16x2' || def.symbolType === 'glcd') {
    return buildInlineHeaderFootprint({
      footprintId: `Display:${def.symbolType.toUpperCase()}_Header_P2.54mm`,
      packageName: def.symbolType === 'lcd_16x2' ? 'LCD_16x2_Header' : 'GLCD_128x64_Header',
      description: 'Módulo LCD gráfico/alfanumérico header 2.54 mm',
      pins,
      pitchMm: 2.54,
      bodyWidthMm: 36.0,
      bodyDepthMm: 9.0,
      modelType: 'lcd_module',
      drillMm: 1.0,
      padSizeMm: 1.75,
    });
  }

  // 6. FALLBACK PARA SENSORES, MOTORES Y MÓDULOS PERSONALIZADOS
  if (pins.length >= 6) {
    return buildDipIcFootprint({
      footprintId: `Module:Custom_DIP_${pins.length}P_W7.62mm`,
      packageName: `Module_DIP_${pins.length}P`,
      description: `${def.name} (huella modular paso 2.54 mm)`,
      pins,
      rowSpacingMm: 7.62,
      modelType: 'sensor_module',
    });
  }

  return buildInlineHeaderFootprint({
    footprintId: `Module:${def.id}_Header_${Math.max(pins.length, 1)}P_P2.54mm`,
    packageName: `Header_1x0${Math.max(pins.length, 1)}_P2.54mm`,
    description: `${def.name} (header paso 2.54 mm)`,
    pins,
    pitchMm: 2.54,
    bodyWidthMm: 6.5,
    bodyDepthMm: 6.0,
    modelType: 'sensor_module',
    drillMm: 1.0,
    padSizeMm: 1.8,
  });
}

/**
 * Calcula las coordenadas absolutas (en mm respecto al origen superior izquierdo de la placa)
 * de un pad perteneciente a un footprint colocado y rotado (0°, 90°, 180°, 270°).
 */
export function getPcbPadWorldPositionMm(
  placed: PcbPlacedFootprint,
  pad: PcbPadDef,
): { xMm: number; yMm: number } {
  let rx = pad.relXMm;
  let ry = pad.relYMm;
  switch (placed.rotation) {
    case 90:
      [rx, ry] = [-pad.relYMm, pad.relXMm];
      break;
    case 180:
      [rx, ry] = [-pad.relXMm, -pad.relYMm];
      break;
    case 270:
      [rx, ry] = [pad.relYMm, -pad.relXMm];
      break;
    default:
      break;
  }
  return {
    xMm: round3(placed.xMm + rx),
    yMm: round3(placed.yMm + ry),
  };
}

/**
 * Devuelve la envolvente exterior (bounding box) en mm del footprint colocado.
 */
export function computeFootprintWorldBoundsMm(placed: PcbPlacedFootprint): {
  minXMm: number;
  minYMm: number;
  maxXMm: number;
  maxYMm: number;
} {
  const rotSwap = placed.rotation === 90 || placed.rotation === 270;
  const hw = (rotSwap ? placed.footprint.courtyardHeightMm : placed.footprint.courtyardWidthMm) / 2;
  const hh = (rotSwap ? placed.footprint.courtyardWidthMm : placed.footprint.courtyardHeightMm) / 2;
  return {
    minXMm: round3(placed.xMm - hw),
    minYMm: round3(placed.yMm - hh),
    maxXMm: round3(placed.xMm + hw),
    maxYMm: round3(placed.yMm + hh),
  };
}

/**
 * Construye el snapshot PcbPlacedFootprint inicial para un componente del esquema.
 */
export function createPlacedFootprint(
  comp: PlacedComponent,
  def: ElectronicComponentDef,
  xMm: number,
  yMm: number,
  formattedValue: string,
): PcbPlacedFootprint {
  return {
    instanceId: comp.instanceId,
    defId: comp.defId,
    refDes: comp.label,
    value: formattedValue,
    customName: comp.labelMeta?.customName,
    xMm: round3(xMm),
    yMm: round3(yMm),
    rotation: comp.rotation,
    layer: 'F.Cu',
    footprint: resolveFootprintForDef(def),
    params: { ...comp.params },
    accentColor: def.accentColor,
  };
}

export function getSolderMaskHexPalette(color: PcbSolderMaskColor): {
  boardDark: string;
  boardSurface: string;
  boardLightTraceTint: string;
  label: string;
} {
  switch (color) {
    case 'blue':
      return {
        boardDark: '#0A2558',
        boardSurface: '#123D8A',
        boardLightTraceTint: '#1D4ED8',
        label: 'Azul Clásico',
      };
    case 'black':
      return {
        boardDark: '#111827',
        boardSurface: '#1F2937',
        boardLightTraceTint: '#334155',
        label: 'Negro Mate',
      };
    case 'red':
      return {
        boardDark: '#691015',
        boardSurface: '#991B1B',
        boardLightTraceTint: '#B91C1C',
        label: 'Rojo Carmesí',
      };
    case 'white':
      return {
        boardDark: '#CBD5E1',
        boardSurface: '#E2E8F0',
        boardLightTraceTint: '#F1F5F9',
        label: 'Blanco Industrial',
      };
    case 'green':
    default:
      return {
        boardDark: '#063B20',
        boardSurface: '#0B5E34',
        boardLightTraceTint: '#15803D',
        label: 'Verde Clásico',
      };
  }
}
