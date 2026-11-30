// =============================================================================
// TIPOS Y ESPECIFICACIONES DEL EDITOR PCB (1/2 CARAS, DRC, GERBER, VISTA 3D)
// =============================================================================

export type PcbLayerCount = 1 | 2;
export type PcbCopperLayer = 'F.Cu' | 'B.Cu';
export type PcbActiveLayer = 'F.Cu' | 'B.Cu' | 'F.SilkS' | 'Edge.Cuts';
export type PcbToolMode = 'select' | 'route' | 'via' | 'silk' | 'edge';
export type PcbSolderMaskColor = 'green' | 'blue' | 'black' | 'red' | 'white';
export type PcbSurfaceFinish = 'HASL' | 'ENIG';
export type PcbPadShape = 'circle' | 'rect' | 'oval';

export type Pcb3DModelType =
  | 'resistor_axial'
  | 'capacitor_ceramic'
  | 'capacitor_electrolytic'
  | 'inductor_axial'
  | 'potentiometer'
  | 'diode'
  | 'transistor_to92'
  | 'transistor_to220'
  | 'ic_dip'
  | 'led_5mm'
  | 'led_rgb'
  | 'seven_seg'
  | 'terminal_block'
  | 'pin_header'
  | 'switch_push'
  | 'switch_slide'
  | 'switch_dip'
  | 'mcu_esp32'
  | 'mcu_arduino'
  | 'mcu_stm32'
  | 'oled_module'
  | 'lcd_module'
  | 'sensor_module';

export interface PcbPadDef {
  pinId: string;
  padNumber: string;
  relXMm: number;
  relYMm: number;
  drillMm: number;
  padWidthMm: number;
  padHeightMm: number;
  shape: PcbPadShape;
  isPin1?: boolean;
}

export interface PcbLineSegmentMm {
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
}

export interface PcbFootprintDef {
  footprintId: string;
  packageName: string;
  description: string;
  pads: PcbPadDef[];
  bodyWidthMm: number;
  bodyHeightMm: number;
  bodyDepthMm: number;
  modelType: Pcb3DModelType;
  silkscreenLinesMm: PcbLineSegmentMm[];
  courtyardWidthMm: number;
  courtyardHeightMm: number;
}

export interface PcbPlacedFootprint {
  instanceId: string;
  defId: string;
  refDes: string;
  value: string;
  customName?: string;
  xMm: number;
  yMm: number;
  rotation: 0 | 90 | 180 | 270;
  layer: 'F.Cu';
  footprint: PcbFootprintDef;
  params: Record<string, string | number | boolean>;
  accentColor?: string;
}

export interface PcbTrackSegment {
  id: string;
  netName: string;
  layer: PcbCopperLayer;
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
  widthMm: number;
}

export interface PcbVia {
  id: string;
  netName: string;
  xMm: number;
  yMm: number;
  padDiameterMm: number;
  drillMm: number;
}

export interface PcbSilkscreenItem {
  id: string;
  layer: 'F.SilkS';
  kind: 'text' | 'line';
  xMm: number;
  yMm: number;
  x2Mm?: number;
  y2Mm?: number;
  text?: string;
}

export interface PcbGndPourConfig {
  enabled: boolean;
  layer: PcbCopperLayer;
  clearanceMm: number;
  netName: 'GND';
}

export interface PcbBoardSpec {
  widthMm: number;
  heightMm: number;
  thicknessMm: 1.6;
  gridMm: number;
  layerCount: PcbLayerCount;
  solderMask: PcbSolderMaskColor;
  finish: PcbSurfaceFinish;
  cornerRadiusMm: number;
}

export interface PcbNetPadRef {
  compId: string;
  pinId: string;
  refDes: string;
}

export interface PcbNetConnection {
  netName: string;
  pads: PcbNetPadRef[];
}

export interface PcbRatsnestLine {
  netName: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
}

export interface PcbDrcViolation {
  id: string;
  severity: 'error' | 'warning';
  code:
    | 'SHORT_CIRCUIT'
    | 'TRACK_CLEARANCE'
    | 'PAD_CLEARANCE'
    | 'INVALID_TOP_LAYER'
    | 'OUT_OF_BOARD'
    | 'EDGE_CLEARANCE'
    | 'UNROUTED_NET';
  message: string;
  xMm?: number;
  yMm?: number;
  layer?: PcbActiveLayer;
  itemIds?: string[];
}

export interface PcbDocumentState {
  version: 'magia-pcb-v1';
  board: PcbBoardSpec;
  placements: PcbPlacedFootprint[];
  tracks: PcbTrackSegment[];
  vias: PcbVia[];
  silkscreen: PcbSilkscreenItem[];
  gndPour: PcbGndPourConfig;
}

export function createDefaultPcbBoardSpec(): PcbBoardSpec {
  return {
    widthMm: 100,
    heightMm: 80,
    thicknessMm: 1.6,
    gridMm: 1.27,
    layerCount: 2,
    solderMask: 'green',
    finish: 'HASL',
    cornerRadiusMm: 2.0,
  };
}

export function createDefaultPcbDocumentState(): PcbDocumentState {
  return {
    version: 'magia-pcb-v1',
    board: createDefaultPcbBoardSpec(),
    placements: [],
    tracks: [],
    vias: [],
    silkscreen: [],
    gndPour: {
      enabled: false,
      layer: 'B.Cu',
      clearanceMm: 0.3,
      netName: 'GND',
    },
  };
}

export function parsePcbDocumentState(raw: unknown): PcbDocumentState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<PcbDocumentState>;
  if (obj.version !== 'magia-pcb-v1' || !obj.board || !Array.isArray(obj.placements)) {
    return null;
  }
  return {
    version: 'magia-pcb-v1',
    board: {
      widthMm: Math.max(20, Math.min(400, Number(obj.board.widthMm ?? 100))),
      heightMm: Math.max(20, Math.min(400, Number(obj.board.heightMm ?? 80))),
      thicknessMm: 1.6,
      gridMm: Number(obj.board.gridMm ?? 1.27) || 1.27,
      layerCount: obj.board.layerCount === 1 ? 1 : 2,
      solderMask:
        obj.board.solderMask === 'blue' ||
        obj.board.solderMask === 'black' ||
        obj.board.solderMask === 'red' ||
        obj.board.solderMask === 'white'
          ? obj.board.solderMask
          : 'green',
      finish: obj.board.finish === 'ENIG' ? 'ENIG' : 'HASL',
      cornerRadiusMm: Number(obj.board.cornerRadiusMm ?? 2.0),
    },
    placements: obj.placements,
    tracks: Array.isArray(obj.tracks) ? obj.tracks : [],
    vias: Array.isArray(obj.vias) ? obj.vias : [],
    silkscreen: Array.isArray(obj.silkscreen) ? obj.silkscreen : [],
    gndPour:
      obj.gndPour && typeof obj.gndPour === 'object'
        ? {
            enabled: Boolean(obj.gndPour.enabled),
            layer: obj.gndPour.layer === 'F.Cu' ? 'F.Cu' : 'B.Cu',
            clearanceMm: Number(obj.gndPour.clearanceMm ?? 0.3),
            netName: 'GND',
          }
        : { enabled: false, layer: 'B.Cu', clearanceMm: 0.3, netName: 'GND' },
  };
}
