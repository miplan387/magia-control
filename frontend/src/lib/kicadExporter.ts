// =============================================================================
// MOTOR DE CONVERSIÓN ESQUEMÁTICA TIPO KICAD, ERC Y EXPORTACIÓN KICAD 7/8
// Genera modelos esquemáticos IEEE/IEC de alto rendimiento (< 20ms en 60+ comp.),
// validación ERC, archivos S-Expression `.kicad_sch` (v20231120) con Footprints
// estándar PCB y Netlists `.net` con sanitización OWASP estricta.
// =============================================================================

import {
  capacitorValueToUf,
  getComponentPinLocalPosition,
  getPlacedPinWorldPosition,
  inductorValueToMh,
  mhToDisplayUnit,
  ohmsToDisplayUnit,
  resistorValueToOhms,
  ufToDisplayUnit,
} from './electronicComponentsCatalog';
import type {
  CapacitorUnit,
  CircuitWire,
  ComponentPinDef,
  ComponentPinSide,
  ComponentSymbolType,
  ElectronicComponentDef,
  InductorUnit,
  PlacedComponent,
  ResistorUnit,
} from './electronicComponentsCatalog';
import type { Point2D } from './canvasEditorEngine';
import { detectDirectPowerGndShort } from './lessonPracticeCatalog';
import { parsePcbDocumentState } from './pcb/pcbTypes';
import type { PcbDocumentState } from './pcb/pcbTypes';

export interface KiCadPinInstance {
  pinId: string;
  pinNumber: string;
  pinName: string;
  side: ComponentPinSide;
  type: ComponentPinDef['type'];
  localX: number;
  localY: number;
  worldX: number;
  worldY: number;
  mmX: number;
  mmY: number;
}

export interface KiCadSymbolInstance {
  instanceId: string;
  defId: string;
  libId: string;
  reference: string;
  value: string;
  displayName: string;
  footprint: string;
  symbolType: ComponentSymbolType;
  isVirtualInstrument: boolean;
  isCustomAdmin: boolean;
  isGlobalPower: boolean;
  powerNetName?: string;
  refOffset: { dx: number; dy: number };
  valueOffset: { dx: number; dy: number };
  nameOffset: { dx: number; dy: number };
  showReference: boolean;
  showValue: boolean;
  showName: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  mmX: number;
  mmY: number;
  pins: KiCadPinInstance[];
}

export interface WireSegmentHandle {
  segIndex: number;
  orientation: 'horizontal' | 'vertical';
  dragAxis: 'x' | 'y';
  x: number;
  y: number;
}

export interface WireVertexHandle {
  vertexIndex: number;
  x: number;
  y: number;
}

export type WireWithWaypoints = CircuitWire & { waypoints?: Point2D[] };

export interface KiCadWireSegment {
  wireId: string;
  sourceWireIds: string[];
  netName: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  points: Point2D[];
  mmPoints: Point2D[];
  midOffsetPx: number;
  handleAxis: 'x' | 'y';
  handlePoint: Point2D;
  segmentHandles: WireSegmentHandle[];
  vertexHandles: WireVertexHandle[];
}

export interface KiCadJunctionPoint {
  key: string;
  x: number;
  y: number;
  mmX: number;
  mmY: number;
  netName: string;
}

export interface KiCadNet {
  code: number;
  name: string;
  nodes: Array<{ ref: string; pinNumber: string; pinName: string }>;
}

export interface KiCadTitleBlock {
  title: string;
  author: string;
  company: string;
  rev: string;
  date: string;
  comment: string;
}

export interface SchematicSymbolOverride {
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
}

export interface SchematicLayoutOverrides {
  symbolOverrides: Record<string, SchematicSymbolOverride>;
  wireMidOffsets: Record<string, number>;
  wireWaypoints?: Record<string, Point2D[]>;
}

export interface KiCadSchematicModel {
  projectName: string;
  boardName: string;
  generatedAt: string;
  titleBlock: KiCadTitleBlock;
  excludedInstrumentCount: number;
  symbols: KiCadSymbolInstance[];
  wires: KiCadWireSegment[];
  junctions: KiCadJunctionPoint[];
  nets: KiCadNet[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
}

export interface ErcIssue {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
  ref?: string;
}

export interface ErcReport {
  passed: boolean;
  errorCount: number;
  warningCount: number;
  errors: ErcIssue[];
  warnings: ErcIssue[];
  elapsedMs: number;
}

export interface FloatingWindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
  maximized: boolean;
  restoreRect?: { x: number; y: number; width: number; height: number };
}

// =============================================================================
// SANITIZACIÓN OWASP PARA S-EXPRESSION Y SVG
// =============================================================================
export function escapeSExprString(raw: unknown, maxLen = 120): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .trim()
    .slice(0, maxLen);
}

export function escapeSvgLabel(raw: unknown, maxLen = 64): string {
  return String(raw ?? '')
    .replace(/[<>&"']/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function deterministicUuid(seed: string): string {
  // UUID v4 determinista para reproducibilidad en KiCad 7/8 sin depender de crypto en tests
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  const hex = (n: number, len = 8) => (n >>> 0).toString(16).padStart(len, '0').slice(0, len);
  const a = hex(h1, 8);
  const b = hex(h2, 4);
  const c = `4${hex(h1 ^ h2, 3)}`;
  const d = `8${hex(h1 + h2, 3)}`;
  const e = `${hex(Math.imul(h1, 31) ^ h2, 8)}${hex(Math.imul(h2, 17) ^ h1, 4)}`;
  return `${a}-${b}-${c}-${d}-${e}`;
}

function pxToKiCadMm(px: number): number {
  // Escala limpia a rejilla KiCad de 1.27 mm (50 mil)
  return Math.round((px * 0.254) / 1.27) * 1.27;
}

function fmtMm(v: number): string {
  return Number(v.toFixed(2)).toString();
}

// =============================================================================
// MAPEO DE FOOTPRINTS PCB ESTÁNDAR KICAD 7/8 Y FORMATEO DE VALORES
// =============================================================================
export function resolveKiCadFootprint(def: ElectronicComponentDef): string {
  const byId: Record<string, string> = {
    mcu_esp32_devkit: 'Module:ESP32-DevKitV1',
    mcu_esp32_s3: 'Module:ESP32-S3-DevKitC-1',
    mcu_esp8266_nodemcu: 'Module:NodeMCU_Amica_R2',
    mcu_arduino_uno: 'Module:Arduino_UNO_R3',
    mcu_stm32_bluepill: 'Module:STM32_BluePill',
    mcu_pic16f877a: 'Package_DIP:DIP-40_W15.24mm',
    mcu_pic16f84a: 'Package_DIP:DIP-18_W7.62mm',
    mcu_avr_atmega328p: 'Package_DIP:DIP-28_W7.62mm',
    mcu_8051_at89c51: 'Package_DIP:DIP-40_W15.24mm',
    passive_resistor: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
    passive_potentiometer: 'Potentiometer_THT:Potentiometer_Bourns_3386P_Vertical',
    passive_cap_ceramic: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm',
    passive_cap_electrolytic: 'Capacitor_THT:CP_Radial_D6.3mm_P2.50mm',
    passive_inductor: 'Inductor_THT:L_Axial_L9.5mm_D4.0mm_P12.70mm_Horizontal',
    source_battery: 'Battery:BatteryHolder_Keystone_2460_1xAA',
    source_dc: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical',
    source_gnd: 'TestPoint:TestPoint_Pad_D1.5mm',
    semi_diode_1n4007: 'Diode_THT:D_DO-41_SOD81_P10.16mm_Horizontal',
    semi_zener: 'Diode_THT:D_DO-41_SOD81_P10.16mm_Horizontal',
    semi_npn_2n2222: 'Package_TO_SOT_THT:TO-92_Inline',
    semi_mosfet_irfz44n: 'Package_TO_SOT_THT:TO-220-3_Vertical',
    analog_opamp_lm741: 'Package_DIP:DIP-8_W7.62mm',
    analog_opamp_lm358: 'Package_DIP:DIP-8_W7.62mm',
    ic_ne555: 'Package_DIP:DIP-8_W7.62mm',
    ic_74hc08: 'Package_DIP:DIP-14_W7.62mm',
    ic_74hc32: 'Package_DIP:DIP-14_W7.62mm',
    ic_74hc04: 'Package_DIP:DIP-14_W7.62mm',
    ic_74hc00: 'Package_DIP:DIP-14_W7.62mm',
    ic_74hc02: 'Package_DIP:DIP-14_W7.62mm',
    ic_74hc86: 'Package_DIP:DIP-14_W7.62mm',
    ic_74hc74: 'Package_DIP:DIP-14_W7.62mm',
    ic_cd4017: 'Package_DIP:DIP-16_W7.62mm',
    sw_pushbutton: 'Button_Switch_THT:SW_PUSH_6mm',
    sw_spdt: 'Button_Switch_THT:SW_Slide_1P2T_CK_OS102011MS2Q',
    sw_dip4: 'Button_Switch_THT:SW_DIP_SPSTx04_Slide_9.78x12.34mm_W7.62mm_P2.54mm',
    conn_terminal_2p: 'TerminalBlock:TerminalBlock_bornier-2_P5.08mm',
    conn_terminal_3p: 'TerminalBlock:TerminalBlock_bornier-3_P5.08mm',
    conn_header_4p: 'Connector_PinHeader_2.54mm:PinHeader_1x04_P2.54mm_Vertical',
    disp_led_red: 'LED_THT:LED_D5.0mm',
    disp_led_green: 'LED_THT:LED_D5.0mm',
    disp_led_blue: 'LED_THT:LED_D5.0mm',
    disp_led_yellow: 'LED_THT:LED_D5.0mm',
    disp_led_white: 'LED_THT:LED_D5.0mm',
    disp_led_rgb: 'LED_THT:LED_D5.0mm-4_RGB',
    disp_7seg_ca: 'Display_7Segment:7SegmentLED_LTS6760_LTS6780',
    disp_7seg_cc: 'Display_7Segment:7SegmentLED_LTS6760_LTS6780',
    disp_lcd_16x2: 'Display:WC1602A',
    disp_glcd_128x64: 'Display:AG12864E',
    disp_oled_ssd1306: 'Display:OLED_0.96in_128x64_I2C',
  };
  if (byId[def.id]) return byId[def.id];
  if (def.category === 'INSTRUMENTS') return 'TestPoint:TestPoint_2Pads_Pitch2.54mm_Drill0.8mm';
  const pinCount = Math.max(2, Math.min(40, def.pins.length));
  if (def.symbolType === 'ic_dip' || def.symbolType === 'mcu') {
    const dipN = pinCount <= 8 ? 8 : pinCount <= 14 ? 14 : pinCount <= 16 ? 16 : pinCount <= 28 ? 28 : 40;
    return `Package_DIP:DIP-${dipN}_W${dipN >= 40 ? '15.24' : '7.62'}mm`;
  }
  return `Connector_PinHeader_2.54mm:PinHeader_1x${String(pinCount).padStart(2, '0')}_P2.54mm_Vertical`;
}

/**
 * Devuelve el nombre canónico de red eléctrica global para símbolos de alimentación
 * de 1 pin (`GND`, `VCC`, `+3.3V`, `+5V`, `+12V`) o `null` si no es un símbolo Power global.
 */
export function getGlobalPowerNetName(
  comp: PlacedComponent,
  def: ElectronicComponentDef,
): string | null {
  if (def.symbolType === 'gnd') return 'GND';
  if (def.symbolType === 'power_rail') {
    const raw = String(comp.params.powerNet ?? def.defaultParams.powerNet ?? def.shortLabel ?? 'VCC').trim();
    return raw || 'VCC';
  }
  return null;
}

export function formatComponentValue(
  comp: PlacedComponent,
  def: ElectronicComponentDef,
): string {
  const customVal = comp.labelMeta?.customValue?.trim();
  if (customVal) {
    return customVal;
  }
  switch (def.symbolType) {
    case 'resistor': {
      const ohms = Number(comp.params.resistanceOhm ?? def.defaultParams.resistanceOhm ?? 330);
      const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
      return ohmsToDisplayUnit(ohms, unitHint).formatted;
    }
    case 'potentiometer': {
      const ohms = Number(comp.params.resistanceOhm ?? 10000);
      const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
      return `${ohmsToDisplayUnit(ohms, unitHint).formatted} (${Number(comp.params.wiperPct ?? 50)}%)`;
    }
    case 'capacitor': {
      const uf = Number(comp.params.capacitanceUf ?? def.defaultParams.capacitanceUf ?? 10);
      const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
      return ufToDisplayUnit(uf, unitHint).formatted;
    }
    case 'inductor': {
      const mh = Number(comp.params.inductanceMh ?? def.defaultParams.inductanceMh ?? 10);
      const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
      return mhToDisplayUnit(mh, unitHint).formatted;
    }
    case 'battery':
    case 'dc_source':
      return `${Number(comp.params.voltageV ?? def.defaultParams.voltageV ?? 5)}V DC`;
    case 'gnd':
      return 'GND';
    case 'power_rail':
      return getGlobalPowerNetName(comp, def) || def.shortLabel || 'VCC';
    case 'zener':
      return `Zener ${Number(comp.params.vz ?? 5.1)}V`;
    case 'ic_555':
      return `NE555 (${Number(comp.params.freqHz ?? 2)}Hz)`;
    case 'seven_seg':
      return String(comp.params.commonType || 'cathode') === 'anode' ? '7-Seg CA' : '7-Seg CC';
    default:
      return def.shortLabel;
  }
}

function getStandardRefPrefix(def: ElectronicComponentDef): string {
  switch (def.symbolType) {
    case 'resistor':
      return 'R';
    case 'potentiometer':
      return 'RV';
    case 'capacitor':
      return 'C';
    case 'inductor':
      return 'L';
    case 'diode':
    case 'zener':
    case 'led':
    case 'led_rgb':
      return 'D';
    case 'npn':
    case 'mosfet':
      return 'Q';
    case 'battery':
      return 'BT';
    case 'dc_source':
      return 'PWR';
    case 'gnd':
      return 'GND';
    case 'power_rail':
      return '#PWR';
    case 'button':
    case 'switch_spdt':
    case 'dip_switch':
      return 'SW';
    case 'connector':
      return 'J';
    case 'seven_seg':
    case 'lcd_16x2':
    case 'glcd':
    case 'oled':
      return 'DS';
    default:
      return def.category === 'INSTRUMENTS' ? 'TP' : 'U';
  }
}

function resolveLibId(def: ElectronicComponentDef): string {
  if (def.id === 'source_gnd' || def.symbolType === 'gnd') return 'power:GND';
  if (def.id === 'power_vcc') return 'power:VCC';
  if (def.id === 'power_3v3') return 'power:+3V3';
  if (def.id === 'power_5v') return 'power:+5V';
  if (def.id === 'power_12v') return 'power:+12V';
  if (def.symbolType === 'power_rail') return 'power:VCC';
  const safeId = def.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  const libPrefix =
    def.category === 'PASSIVES'
      ? 'Device'
      : def.category === 'SEMICONDUCTORS'
        ? 'Transistor_Analog'
        : def.category === 'DIGITAL_IC'
          ? '74xx_CMOS'
          : def.category === 'MCU'
            ? 'MCU_MagIA'
            : def.category === 'DISPLAYS'
              ? 'Display_Opto'
              : def.category === 'INSTRUMENTS'
                ? 'MagIA_Lab'
                : 'MagIA_Custom';
  return `${libPrefix}:${safeId}`;
}

// =============================================================================
// FILTRO ESTRICTO DE INSTRUMENTOS VIRTUALES, CAJETÍN EDITABLE Y OVERRIDES CAD
// =============================================================================
export const EXCLUDED_VIRTUAL_INSTRUMENT_TYPES = new Set<ComponentSymbolType>([
  'multimeter_digital',
  'multimeter_analog',
  'oscilloscope_digital',
  'oscilloscope_analog',
  'spectrum_analyzer',
  'signal_generator',
  'logic_probe',
  'logic_analyzer',
]);

export function isExcludedVirtualInstrument(def: ElectronicComponentDef | undefined): boolean {
  if (!def) return false;
  return def.category === 'INSTRUMENTS' || EXCLUDED_VIRTUAL_INSTRUMENT_TYPES.has(def.symbolType);
}

export function createDefaultTitleBlock(params: {
  projectName?: string;
  authorName?: string;
  boardName?: string;
}): KiCadTitleBlock {
  const today = new Date().toISOString().slice(0, 10);
  return {
    title: escapeSvgLabel(params.projectName || 'Proyecto MagIA-Control', 72),
    author: escapeSvgLabel(params.authorName || 'Estudiante MagIA-Control', 48),
    company: 'Laboratorio de Electrónica - MagIA-Control',
    rev: 'Rev 1.0',
    date: today,
    comment: escapeSvgLabel(
      params.boardName ? `Placa / Base: ${params.boardName}` : 'Esquemático generado por MagIA-Control EDA',
      90,
    ),
  };
}

function getTitleBlockStorageKey(projectKey: string): string {
  const clean = String(projectKey || 'default')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return `magia_kicad_titleblock_${clean || 'default'}`;
}

export function loadKiCadTitleBlock(projectKey: string, defaults: KiCadTitleBlock): KiCadTitleBlock {
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    if (!storage) return defaults;
    const raw = storage.getItem(getTitleBlockStorageKey(projectKey));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<KiCadTitleBlock>;
    return {
      title: escapeSvgLabel(parsed.title ?? defaults.title, 72) || defaults.title,
      author: escapeSvgLabel(parsed.author ?? defaults.author, 48),
      company: escapeSvgLabel(parsed.company ?? defaults.company, 72),
      rev: escapeSvgLabel(parsed.rev ?? defaults.rev, 24) || 'Rev 1.0',
      date: escapeSvgLabel(parsed.date ?? defaults.date, 20) || defaults.date,
      comment: escapeSvgLabel(parsed.comment ?? defaults.comment, 96),
    };
  } catch {
    return defaults;
  }
}

export function saveKiCadTitleBlock(projectKey: string, tb: KiCadTitleBlock): KiCadTitleBlock {
  const sanitized: KiCadTitleBlock = {
    title: escapeSvgLabel(tb.title, 72) || 'Esquemático MagIA-Control',
    author: escapeSvgLabel(tb.author, 48),
    company: escapeSvgLabel(tb.company, 72),
    rev: escapeSvgLabel(tb.rev, 24) || 'Rev 1.0',
    date: escapeSvgLabel(tb.date, 20) || new Date().toISOString().slice(0, 10),
    comment: escapeSvgLabel(tb.comment, 96),
  };
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    if (storage) {
      storage.setItem(getTitleBlockStorageKey(projectKey), JSON.stringify(sanitized));
    }
  } catch {
    // Ignorar cuota llena o modo privado
  }
  return sanitized;
}

export function applySchematicLayoutOverrides(
  components: PlacedComponent[],
  overrides?: SchematicLayoutOverrides,
): PlacedComponent[] {
  if (!overrides || Object.keys(overrides.symbolOverrides || {}).length === 0) {
    return components;
  }
  return components.map((c) => {
    const ov = overrides.symbolOverrides[c.instanceId];
    if (!ov) return c;
    return {
      ...c,
      x: Math.round(ov.x / 10) * 10,
      y: Math.round(ov.y / 10) * 10,
      rotation: ov.rotation,
    };
  });
}

/**
 * Limpia una polilínea ortogonal eliminando puntos duplicados, puntos colineales redundantes
 * y cualquier retroceso de 180° (rabos o stubs sobresalientes al aire).
 */
export function simplifyOrthogonalPolyline(rawPoints: Point2D[]): Point2D[] {
  if (rawPoints.length <= 1) return rawPoints.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
  let pts = rawPoints.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));

  let changed = true;
  while (changed && pts.length >= 2) {
    changed = false;
    // 1) Eliminar duplicados consecutivos
    const dedup: Point2D[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = dedup[dedup.length - 1];
      if (pts[i].x === prev.x && pts[i].y === prev.y) {
        changed = true;
        continue;
      }
      dedup.push(pts[i]);
    }
    pts = dedup;

    // 2) Eliminar vértices colineales (tanto en avance como en retroceso 180° / rabo sobresaliente)
    if (pts.length >= 3) {
      const simp: Point2D[] = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const a = simp[simp.length - 1];
        const b = pts[i];
        const c = pts[i + 1];
        const sameX = a.x === b.x && b.x === c.x;
        const sameY = a.y === b.y && b.y === c.y;
        if (sameX || sameY) {
          changed = true;
          continue;
        }
        simp.push(b);
      }
      simp.push(pts[pts.length - 1]);
      pts = simp;
    }
  }
  return pts;
}

function rotateSide90(side: ComponentPinSide, rotation: 0 | 90 | 180 | 270): ComponentPinSide {
  const order: ComponentPinSide[] = ['right', 'bottom', 'left', 'top'];
  const idx = order.indexOf(side);
  const steps = Math.round(rotation / 90) % 4;
  return order[(idx + steps + 4) % 4];
}

export interface AxisBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function getRotatedSymbolBox(comp: PlacedComponent, def: ElectronicComponentDef): AxisBox {
  const cx = comp.x + def.width / 2;
  const cy = comp.y + def.height / 2;
  const isQuarter = comp.rotation === 90 || comp.rotation === 270;
  const halfW = (isQuarter ? def.height : def.width) / 2;
  const halfH = (isQuarter ? def.width : def.height) / 2;
  return {
    minX: Math.round(cx - halfW),
    minY: Math.round(cy - halfH),
    maxX: Math.round(cx + halfW),
    maxY: Math.round(cy + halfH),
  };
}

function segmentCrossesBoxInterior(a: Point2D, b: Point2D, box: AxisBox): boolean {
  const pad = 4;
  const x1 = box.minX + pad;
  const x2 = box.maxX - pad;
  const y1 = box.minY + pad;
  const y2 = box.maxY - pad;
  if (x1 >= x2 || y1 >= y2) return false;

  if (a.x === b.x) {
    if (a.x <= x1 || a.x >= x2) return false;
    const sMinY = Math.min(a.y, b.y);
    const sMaxY = Math.max(a.y, b.y);
    return sMaxY > y1 && sMinY < y2;
  }
  if (a.y === b.y) {
    if (a.y <= y1 || a.y >= y2) return false;
    const sMinX = Math.min(a.x, b.x);
    const sMaxX = Math.max(a.x, b.x);
    return sMaxX > x1 && sMinX < x2;
  }
  return false;
}

function polylineCrossesBoxes(pts: Point2D[], boxes: AxisBox[]): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    for (const box of boxes) {
      if (segmentCrossesBoxInterior(pts[i], pts[i + 1], box)) return true;
    }
  }
  return false;
}

function polylineManhattanLength(pts: Point2D[]): number {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.abs(pts[i + 1].x - pts[i].x) + Math.abs(pts[i + 1].y - pts[i].y);
  }
  return total;
}

/**
 * Enrutador ortogonal limpio estilo KiCad Eeschema:
 * - Inicia EXACTAMENTE en `p1` y termina EXACTAMENTE en `p2` sin stubs colgantes ni retrocesos 180°.
 * - Evita cruzar por el interior del cuerpo de los símbolos conectados (`box1`, `box2`).
 */
export function routeOrthogonalNet(
  p1: Point2D,
  p2: Point2D,
  side1: ComponentPinSide = 'right',
  rot1: 0 | 90 | 180 | 270 = 0,
  side2: ComponentPinSide = 'left',
  rot2: 0 | 90 | 180 | 270 = 0,
  box1?: AxisBox,
  box2?: AxisBox,
): Point2D[] {
  const a = { x: Math.round(p1.x), y: Math.round(p1.y) };
  const b = { x: Math.round(p2.x), y: Math.round(p2.y) };
  const boxes = [box1, box2].filter((bx): bx is AxisBox => Boolean(bx));

  if (a.x === b.x || a.y === b.y) {
    const direct = simplifyOrthogonalPolyline([a, b]);
    if (boxes.length === 0 || !polylineCrossesBoxes(direct, boxes)) {
      return direct;
    }
  }

  const s1 = rotateSide90(side1, rot1);
  const s2 = rotateSide90(side2, rot2);
  const h1 = s1 === 'left' || s1 === 'right';
  const h2 = s2 === 'left' || s2 === 'right';

  const candidates: Point2D[][] = [];

  // Candidatos L ortogonales
  const lHorizFirst = simplifyOrthogonalPolyline([a, { x: b.x, y: a.y }, b]);
  const lVertFirst = simplifyOrthogonalPolyline([a, { x: a.x, y: b.y }, b]);

  if (h1 && !h2) {
    const towardHoriz = (s1 === 'right' && b.x >= a.x) || (s1 === 'left' && b.x <= a.x);
    candidates.push(towardHoriz ? lHorizFirst : lVertFirst, towardHoriz ? lVertFirst : lHorizFirst);
  } else if (!h1 && h2) {
    const towardVert = (s1 === 'bottom' && b.y >= a.y) || (s1 === 'top' && b.y <= a.y);
    candidates.push(towardVert ? lVertFirst : lHorizFirst, towardVert ? lHorizFirst : lVertFirst);
  } else if (h1 && h2) {
    const midX = Math.round((a.x + b.x) / 2);
    candidates.push(
      simplifyOrthogonalPolyline([a, { x: midX, y: a.y }, { x: midX, y: b.y }, b]),
      lHorizFirst,
      lVertFirst,
    );
  } else {
    const midY = Math.round((a.y + b.y) / 2);
    candidates.push(
      simplifyOrthogonalPolyline([a, { x: a.x, y: midY }, { x: b.x, y: midY }, b]),
      lVertFirst,
      lHorizFirst,
    );
  }

  // Si ningún candidato simple evita el cuerpo del símbolo, añadir desvíos perimetrales limpios
  if (boxes.length > 0) {
    const margin = 18;
    const minBx = Math.min(...boxes.map((bx) => bx.minX)) - margin;
    const maxBx = Math.max(...boxes.map((bx) => bx.maxX)) + margin;
    const minBy = Math.min(...boxes.map((bx) => bx.minY)) - margin;
    const maxBy = Math.max(...boxes.map((bx) => bx.maxY)) + margin;

    candidates.push(
      simplifyOrthogonalPolyline([a, { x: maxBx, y: a.y }, { x: maxBx, y: b.y }, b]),
      simplifyOrthogonalPolyline([a, { x: minBx, y: a.y }, { x: minBx, y: b.y }, b]),
      simplifyOrthogonalPolyline([a, { x: a.x, y: minBy }, { x: b.x, y: minBy }, b]),
      simplifyOrthogonalPolyline([a, { x: a.x, y: maxBy }, { x: b.x, y: maxBy }, b]),
    );
  }

  // Elegir el primer candidato preferido que NO atraviese el cuerpo de los símbolos
  if (boxes.length > 0) {
    const cleanCandidates = candidates.filter((c) => !polylineCrossesBoxes(c, boxes));
    if (cleanCandidates.length > 0) {
      // Priorizar los candidatos simples (primeros en lista) o el más corto entre los desvíos
      const primaryClean = cleanCandidates.find((c) => c.length <= 4);
      if (primaryClean) return primaryClean;
      cleanCandidates.sort((u, v) => polylineManhattanLength(u) - polylineManhattanLength(v));
      return cleanCandidates[0];
    }
  }

  return candidates[0] || simplifyOrthogonalPolyline([a, b]);
}

/**
 * Aplica un desplazamiento perpendicular al tramo medio de una polilínea ortogonal Manhattan,
 * manteniendo fijos el punto de origen y el punto de destino sobre los pines reales,
 * y simplificando puntos colineales/retrocesos.
 */
export function applyWireMidOffset(
  basePoints: Point2D[],
  offsetPx: number,
): { points: Point2D[]; handleAxis: 'x' | 'y'; handlePoint: Point2D } {
  const clean = simplifyOrthogonalPolyline(basePoints);
  const off = Math.round(offsetPx / 10) * 10;

  if (clean.length < 2) {
    const p = clean[0] || { x: 0, y: 0 };
    return { points: clean, handleAxis: 'y', handlePoint: p };
  }

  // Caso 2 puntos (línea recta horizontal o vertical)
  if (clean.length === 2) {
    const [p0, p1] = clean;
    const isHoriz = Math.abs(p1.x - p0.x) >= Math.abs(p1.y - p0.y);
    const axis: 'x' | 'y' = isHoriz ? 'y' : 'x';
    if (off === 0) {
      return {
        points: clean,
        handleAxis: axis,
        handlePoint: { x: Math.round((p0.x + p1.x) / 2), y: Math.round((p0.y + p1.y) / 2) },
      };
    }
    if (isHoriz) {
      const m1 = { x: p0.x, y: p0.y + off };
      const m2 = { x: p1.x, y: p1.y + off };
      return {
        points: simplifyOrthogonalPolyline([p0, m1, m2, p1]),
        handleAxis: 'y',
        handlePoint: { x: Math.round((m1.x + m2.x) / 2), y: m1.y },
      };
    }
    const m1 = { x: p0.x + off, y: p0.y };
    const m2 = { x: p1.x + off, y: p1.y };
    return {
      points: simplifyOrthogonalPolyline([p0, m1, m2, p1]),
      handleAxis: 'x',
      handlePoint: { x: m1.x, y: Math.round((m1.y + m2.y) / 2) },
    };
  }

  // Caso 3 puntos (ruta en L: p0 -> p1 -> p2)
  if (clean.length === 3) {
    const [p0, p1, p2] = clean;
    const firstHoriz = Math.abs(p1.y - p0.y) <= Math.abs(p1.x - p0.x);
    if (off === 0) {
      return {
        points: clean,
        handleAxis: firstHoriz ? 'x' : 'y',
        handlePoint: { x: Math.round((p1.x + p2.x) / 2), y: Math.round((p1.y + p2.y) / 2) },
      };
    }
    if (firstHoriz) {
      const midX = p1.x + off;
      const pts = simplifyOrthogonalPolyline([p0, { x: midX, y: p0.y }, { x: midX, y: p2.y }, p2]);
      return {
        points: pts,
        handleAxis: 'x',
        handlePoint: { x: midX, y: Math.round((p0.y + p2.y) / 2) },
      };
    }
    const midY = p1.y + off;
    const pts = simplifyOrthogonalPolyline([p0, { x: p0.x, y: midY }, { x: p2.x, y: midY }, p2]);
    return {
      points: pts,
      handleAxis: 'y',
      handlePoint: { x: Math.round((p0.x + p2.x) / 2), y: midY },
    };
  }

  // Caso >= 4 puntos (ruta Z ortogonal con tramo medio clean[midIdx] -> clean[midIdx + 1])
  const midIdx = Math.floor((clean.length - 1) / 2);
  const a = clean[midIdx];
  const b = clean[midIdx + 1];
  const isSegVertical = Math.abs(a.x - b.x) <= Math.abs(a.y - b.y);
  const axis: 'x' | 'y' = isSegVertical ? 'x' : 'y';

  const shifted = clean.map((pt, idx) => {
    if (idx !== midIdx && idx !== midIdx + 1) return pt;
    return axis === 'x' ? { x: pt.x + off, y: pt.y } : { x: pt.x, y: pt.y + off };
  });

  const na = shifted[midIdx];
  const nb = shifted[midIdx + 1];
  return {
    points: simplifyOrthogonalPolyline(shifted),
    handleAxis: axis,
    handlePoint: { x: Math.round((na.x + nb.x) / 2), y: Math.round((na.y + nb.y) / 2) },
  };
}

/**
 * Filtra exclusivamente el circuito electrónico puro:
 * 1) Elimina todos los instrumentos virtuales de medición (INST*).
 * 2) Elimina cualquier cable conectado a un instrumento excluido.
 * 3) Contrae nodos de empalme (`conn_junction_node`) que queden con 2 ramas en un cable directo limpio,
 *    y elimina nodos huérfanos con 0 o 1 rama para que no queden líneas ni puntos sueltos.
 */
export function pruneCircuitForKiCad(
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
): {
  pureComponents: PlacedComponent[];
  pureWires: CircuitWire[];
  wireOriginMap: Map<string, string[]>;
  excludedInstrumentCount: number;
} {
  const excludedIds = new Set<string>();
  const keptComponents: PlacedComponent[] = [];

  for (const comp of components) {
    const def = catalogMap.get(comp.defId);
    if (isExcludedVirtualInstrument(def)) {
      excludedIds.add(comp.instanceId);
      continue;
    }
    keptComponents.push(comp);
  }

  let activeWires = wires.filter(
    (w) => !excludedIds.has(w.fromCompId) && !excludedIds.has(w.toCompId),
  );
  const wireOriginMap = new Map<string, string[]>();
  for (const w of activeWires) {
    wireOriginMap.set(w.id, [w.id]);
  }
  const removedJunctionIds = new Set<string>();

  // Iterar hasta estabilizar (en caso de múltiples nodos encadenados)
  let changed = true;
  while (changed) {
    changed = false;
    for (const comp of keptComponents) {
      if (removedJunctionIds.has(comp.instanceId)) continue;
      const def = catalogMap.get(comp.defId);
      if (!def || def.symbolType !== 'junction') continue;

      const incident = activeWires.filter(
        (w) => w.fromCompId === comp.instanceId || w.toCompId === comp.instanceId,
      );

      if (incident.length <= 1) {
        // Nodo huérfano (0 o 1 rama): eliminar nodo y cable suelto
        removedJunctionIds.add(comp.instanceId);
        activeWires = activeWires.filter(
          (w) => w.fromCompId !== comp.instanceId && w.toCompId !== comp.instanceId,
        );
        changed = true;
      } else if (incident.length === 2) {
        // Nodo de paso con solo 2 ramas tras quitar instrumento: unir en un único cable directo
        const [w1, w2] = incident;
        const end1 =
          w1.fromCompId === comp.instanceId
            ? { compId: w1.toCompId, pinId: w1.toPinId }
            : { compId: w1.fromCompId, pinId: w1.fromPinId };
        const end2 =
          w2.fromCompId === comp.instanceId
            ? { compId: w2.toCompId, pinId: w2.toPinId }
            : { compId: w2.fromCompId, pinId: w2.fromPinId };

        removedJunctionIds.add(comp.instanceId);
        activeWires = activeWires.filter((w) => w.id !== w1.id && w.id !== w2.id);

        if (end1.compId !== end2.compId || end1.pinId !== end2.pinId) {
          const mergedId = `${w1.id}__${w2.id}`;
          const orig1 = wireOriginMap.get(w1.id) || [w1.id];
          const orig2 = wireOriginMap.get(w2.id) || [w2.id];
          wireOriginMap.set(mergedId, [...orig1, ...orig2]);
          activeWires.push({
            id: mergedId,
            fromCompId: end1.compId,
            fromPinId: end1.pinId,
            toCompId: end2.compId,
            toPinId: end2.pinId,
            color: w1.color,
          });
        }
        changed = true;
      }
    }
  }

  const pureComponents = keptComponents.filter((c) => !removedJunctionIds.has(c.instanceId));
  return {
    pureComponents,
    pureWires: activeWires,
    wireOriginMap,
    excludedInstrumentCount: excludedIds.size,
  };
}

// =============================================================================
// GEOMETRÍA EXACTA DE PINES KICAD (FIDELIDAD 1:1 CON LA ORIENTACIÓN DEL SIMULADOR)
// =============================================================================
export function getKiCadPinLocalSpec(
  def: ElectronicComponentDef,
  pinId: string,
): { x: number; y: number; side: ComponentPinSide } {
  const pin = def.pins.find((p) => p.id === pinId);
  if (!pin) {
    return { x: Math.round(def.width / 2), y: Math.round(def.height / 2), side: 'right' };
  }
  // Correspondencia estricta 1:1 con el catálogo del simulador en todas las rotaciones (0°, 90°, 180°, 270°)
  const local = getComponentPinLocalPosition(def, pinId);
  return { x: local.x, y: local.y, side: pin.side };
}

export function getKiCadPinWorldPosition(
  comp: PlacedComponent,
  def: ElectronicComponentDef,
  pinId: string,
): { x: number; y: number; side: ComponentPinSide; localX: number; localY: number } {
  const spec = getKiCadPinLocalSpec(def, pinId);
  const cx = def.width / 2;
  const cy = def.height / 2;
  const dx = spec.x - cx;
  const dy = spec.y - cy;

  let rx = dx;
  let ry = dy;
  if (comp.rotation === 90) {
    rx = -dy;
    ry = dx;
  } else if (comp.rotation === 180) {
    rx = -dx;
    ry = -dy;
  } else if (comp.rotation === 270) {
    rx = dy;
    ry = -dx;
  }

  return {
    x: Math.round(comp.x + cx + rx),
    y: Math.round(comp.y + cy + ry),
    side: spec.side,
    localX: spec.x - cx,
    localY: spec.y - cy,
  };
}

// =============================================================================
// CONVERSOR TOPOLÓGICO NETLIST-FIRST SIMULADOR -> MODELO ESQUEMÁTICO KICAD
// 1) Union-Find sobre el circuito COMPLETO (incluyendo instrumentos y nodos)
// 2) Exclusión de instrumentos virtuales (INST*)
// 3) Preservación de cables puros + síntesis MST ortogonal si un instrumento
//    hacía puente entre pines reales (0 conexiones rotas, 0 cables huérfanos)
// =============================================================================
export function buildKiCadSchematicModel(params: {
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  projectName?: string;
  boardName?: string;
  authorName?: string;
  titleBlock?: Partial<KiCadTitleBlock>;
  layoutOverrides?: SchematicLayoutOverrides;
}): KiCadSchematicModel {
  const {
    components: rawComponents,
    wires: rawWires,
    catalogMap,
    projectName = 'Proyecto MagIA-Control',
    boardName = 'MagIA EDA',
    authorName,
    titleBlock: customTitleBlock,
    layoutOverrides,
  } = params;

  const defaultTb = createDefaultTitleBlock({ projectName, authorName, boardName });
  const titleBlock: KiCadTitleBlock = {
    title: escapeSvgLabel(customTitleBlock?.title ?? defaultTb.title, 72) || defaultTb.title,
    author: escapeSvgLabel(customTitleBlock?.author ?? defaultTb.author, 48),
    company: escapeSvgLabel(customTitleBlock?.company ?? defaultTb.company, 72),
    rev: escapeSvgLabel(customTitleBlock?.rev ?? defaultTb.rev, 24) || 'Rev 1.0',
    date: escapeSvgLabel(customTitleBlock?.date ?? defaultTb.date, 20) || defaultTb.date,
    comment: escapeSvgLabel(customTitleBlock?.comment ?? defaultTb.comment, 96),
  };

  // 1) NETLIST-FIRST: Union-Find sobre el circuito COMPLETO antes de excluir instrumentos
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

  const firstGlobalPowerPinByNet = new Map<string, string>();
  for (const c of rawComponents) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      const k = `${c.instanceId}:${p.id}`;
      parent.set(k, k);
    }
    const powerNet = getGlobalPowerNetName(c, def);
    if (powerNet && def.pins[0]) {
      const pinKey = `${c.instanceId}:${def.pins[0].id}`;
      const existing = firstGlobalPowerPinByNet.get(powerNet);
      if (existing) {
        unite(existing, pinKey);
      } else {
        firstGlobalPowerPinByNet.set(powerNet, pinKey);
      }
    }
  }
  for (const w of rawWires) {
    const a = `${w.fromCompId}:${w.fromPinId}`;
    const b = `${w.toCompId}:${w.toPinId}`;
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    unite(a, b);
  }

  // 2) Podar instrumentos virtuales y aplicar overrides de posición/rotación sobre componentes puros
  const { pureComponents, pureWires, wireOriginMap, excludedInstrumentCount } = pruneCircuitForKiCad(
    rawComponents,
    rawWires,
    catalogMap,
  );
  const components = applySchematicLayoutOverrides(pureComponents, layoutOverrides);

  const compMap = new Map<string, PlacedComponent>();
  for (const c of components) {
    compMap.set(c.instanceId, c);
  }

  // 3) Asignar referencias esquemáticas estándar (BT1, PWR1, R1, U1, D1...) y construir símbolos
  const usedRefs = new Set<string>();
  const prefixCounts = new Map<string, number>();

  const allocateRef = (comp: PlacedComponent, def: ElectronicComponentDef): string => {
    const expectedPrefix = getStandardRefPrefix(def);
    const rawClean = escapeSvgLabel(comp.label, 16).replace(/\s+/g, '_');

    // Baterías, Fuentes DC y Símbolos Power usan prefijo estándar (BTn/PWRn),
    // pero respetan referencias personalizadas explícitas editadas por el usuario (ej. BAT_9V, PWR_MAIN)
    const enforceStrictPrefix =
      def.symbolType === 'battery' ||
      def.symbolType === 'dc_source' ||
      def.symbolType === 'gnd' ||
      def.symbolType === 'power_rail';

    const escapedPrefix = expectedPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchesStrict = new RegExp(`^${escapedPrefix}\\d+$`).test(rawClean);
    const isExplicitCustomRef =
      /^[A-Za-z#][A-Za-z0-9_-]{1,18}$/.test(rawClean) &&
      /[_-]/.test(rawClean) &&
      !/^IC\d+$/i.test(rawClean);
    const isStandardAlready = enforceStrictPrefix
      ? matchesStrict || isExplicitCustomRef
      : /^[A-Za-z#][A-Za-z0-9_-]{1,18}$/.test(rawClean) && !/^IC\d+$/i.test(rawClean);

    if (isStandardAlready && !usedRefs.has(rawClean)) {
      usedRefs.add(rawClean);
      return rawClean;
    }

    let n = (prefixCounts.get(expectedPrefix) || 0) + 1;
    let cand = `${expectedPrefix}${n}`;
    while (usedRefs.has(cand)) {
      n += 1;
      cand = `${expectedPrefix}${n}`;
    }
    prefixCounts.set(expectedPrefix, n);
    usedRefs.add(cand);
    return cand;
  };

  const symbols: KiCadSymbolInstance[] = [];
  const junctionCompIds = new Set<string>();

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const trackPoint = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const comp of components) {
    const def = catalogMap.get(comp.defId);
    if (!def) continue;

    if (def.symbolType === 'junction') {
      junctionCompIds.add(comp.instanceId);
      const wp = getPlacedPinWorldPosition(comp, def, 'N');
      trackPoint(wp.x, wp.y);
      continue;
    }

    const ref = allocateRef(comp, def);

    const pins: KiCadPinInstance[] = def.pins.map((p, idx) => {
      const wp = getKiCadPinWorldPosition(comp, def, p.id);
      trackPoint(wp.x, wp.y);
      return {
        pinId: p.id,
        pinNumber: String(idx + 1),
        pinName: escapeSvgLabel(p.label, 20),
        side: wp.side,
        type: p.type,
        localX: wp.localX,
        localY: wp.localY,
        worldX: wp.x,
        worldY: wp.y,
        mmX: pxToKiCadMm(wp.x),
        mmY: pxToKiCadMm(wp.y),
      };
    });

    trackPoint(comp.x, comp.y);
    trackPoint(comp.x + def.width, comp.y + def.height);

    const powerNetName = getGlobalPowerNetName(comp, def);
    const isGlobalPower = powerNetName !== null;

    const sym: KiCadSymbolInstance = {
      instanceId: comp.instanceId,
      defId: def.id,
      libId: resolveLibId(def),
      reference: ref,
      value: escapeSvgLabel(formatComponentValue(comp, def), 36),
      displayName: escapeSvgLabel(comp.labelMeta?.customName?.trim() || def.name, 48),
      footprint: resolveKiCadFootprint(def),
      symbolType: def.symbolType,
      isVirtualInstrument: false,
      isCustomAdmin: Boolean(def.isCustom),
      isGlobalPower,
      powerNetName: powerNetName || undefined,
      refOffset: {
        dx: Number(comp.labelMeta?.refOffset?.dx ?? 0),
        dy: Number(comp.labelMeta?.refOffset?.dy ?? 0),
      },
      valueOffset: {
        dx: Number(comp.labelMeta?.valueOffset?.dx ?? 0),
        dy: Number(comp.labelMeta?.valueOffset?.dy ?? 0),
      },
      nameOffset: {
        dx: Number(comp.labelMeta?.nameOffset?.dx ?? 0),
        dy: Number(comp.labelMeta?.nameOffset?.dy ?? 0),
      },
      showReference: comp.labelMeta?.showReference !== false,
      showValue: comp.labelMeta?.showValue !== false,
      showName: Boolean(comp.labelMeta?.showName),
      x: comp.x,
      y: comp.y,
      width: def.width,
      height: def.height,
      rotation: comp.rotation,
      mmX: pxToKiCadMm(comp.x + def.width / 2),
      mmY: pxToKiCadMm(comp.y + def.height / 2),
      pins,
    };
    symbols.push(sym);
  }

  // 4) Agrupar pines reales por red eléctrica completa (extraída ANTES de quitar instrumentos)
  interface RealPinEntry {
    compId: string;
    pinId: string;
    pinKey: string;
    sym: KiCadSymbolInstance;
    pin: KiCadPinInstance;
  }

  const rootToName = new Map<string, string>();
  const rootToRealPins = new Map<string, RealPinEntry[]>();

  for (const sym of symbols) {
    for (const pin of sym.pins) {
      const pinKey = `${sym.instanceId}:${pin.pinId}`;
      const root = find(pinKey);
      const list = rootToRealPins.get(root) || [];
      list.push({ compId: sym.instanceId, pinId: pin.pinId, pinKey, sym, pin });
      rootToRealPins.set(root, list);

      if (pin.type === 'gnd' || sym.symbolType === 'gnd') {
        rootToName.set(root, 'GND');
      } else if (sym.symbolType === 'power_rail' && sym.powerNetName) {
        rootToName.set(root, sym.powerNetName);
      } else if (pin.type === 'power' && !rootToName.has(root)) {
        const cleanV = sym.value.replace(/\s+/g, '');
        rootToName.set(
          root,
          sym.symbolType === 'dc_source' || sym.symbolType === 'battery' ? `+${cleanV}` : `+${pin.pinName}`,
        );
      }
    }
  }

  let autoNetIdx = 1;
  const nets: KiCadNet[] = [];
  const activeNetRoots = new Set<string>();
  let netCode = 1;
  const rootToNetCode = new Map<string, number>();

  for (const [root, pinEntries] of rootToRealPins.entries()) {
    if (pinEntries.length < 2) continue;
    activeNetRoots.add(root);
    let name = rootToName.get(root);
    if (!name) {
      name = `Net-(${pinEntries[0].sym.reference}-Pad${pinEntries[0].pin.pinNumber})`;
      if (!name) name = `NET_${autoNetIdx++}`;
      rootToName.set(root, name);
    }
    const code = netCode++;
    rootToNetCode.set(root, code);
    nets.push({
      code,
      name,
      nodes: pinEntries.map((e) => ({
        ref: e.sym.reference,
        pinNumber: e.pin.pinNumber,
        pinName: e.pin.pinName,
      })),
    });
  }

  // 5) Preservar cables puros activos + sintetizar puentes MST ortogonales para redes divididas
  //    cuando un instrumento virtual hacía de puente (ej. LED:K -> DMM:COM -> BT1:NEG)
  const effectiveWires: CircuitWire[] = pureWires.filter((w) => {
    const rootA = find(`${w.fromCompId}:${w.fromPinId}`);
    const rootB = find(`${w.toCompId}:${w.toPinId}`);
    return activeNetRoots.has(rootA) && rootA === rootB;
  });

  for (const root of activeNetRoots) {
    const entries = rootToRealPins.get(root) || [];
    if (entries.length < 2) continue;

    // Verificar qué pines reales de esta red ya están conectados entre sí por `effectiveWires`
    const localParent = new Map<string, string>();
    const lFind = (x: string): string => {
      let r = x;
      while (localParent.has(r) && localParent.get(r) !== r) r = localParent.get(r)!;
      let cur = x;
      while (cur !== r) {
        const nxt = localParent.get(cur) || r;
        localParent.set(cur, r);
        cur = nxt;
      }
      return r;
    };
    const lUnite = (a: string, b: string) => {
      const ra = lFind(a);
      const rb = lFind(b);
      if (ra !== rb) localParent.set(ra, rb);
    };

    for (const e of entries) localParent.set(e.pinKey, e.pinKey);
    // Pre-unir símbolos de alimentación global (GND, VCC, +3.3V, +5V, +12V) con el mismo nombre
    // para que el MST NUNCA trace cables largos innecesarios entre dos símbolos GND/VCC separados.
    const firstGlobalLocalByNet = new Map<string, string>();
    for (const e of entries) {
      if (e.sym.isGlobalPower && e.sym.powerNetName) {
        const prev = firstGlobalLocalByNet.get(e.sym.powerNetName);
        if (prev) {
          lUnite(prev, e.pinKey);
        } else {
          firstGlobalLocalByNet.set(e.sym.powerNetName, e.pinKey);
        }
      }
    }
    for (const w of effectiveWires) {
      const ka = `${w.fromCompId}:${w.fromPinId}`;
      const kb = `${w.toCompId}:${w.toPinId}`;
      if (find(ka) !== root) continue;
      if (!localParent.has(ka)) localParent.set(ka, ka);
      if (!localParent.has(kb)) localParent.set(kb, kb);
      lUnite(ka, kb);
    }

    // Construir aristas candidatas entre pares de pines reales en sub-componentes desconectados (MST Kruskal)
    const candidates: Array<{ a: RealPinEntry; b: RealPinEntry; dist: number }> = [];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const ea = entries[i];
        const eb = entries[j];
        if (lFind(ea.pinKey) === lFind(eb.pinKey)) continue;
        const dist =
          Math.abs(ea.pin.worldX - eb.pin.worldX) + Math.abs(ea.pin.worldY - eb.pin.worldY);
        candidates.push({ a: ea, b: eb, dist });
      }
    }

    candidates.sort((u, v) => u.dist - v.dist);
    const code = rootToNetCode.get(root) || 0;
    for (const cand of candidates) {
      if (lFind(cand.a.pinKey) === lFind(cand.b.pinKey)) continue;
      lUnite(cand.a.pinKey, cand.b.pinKey);
      const sortedKeys = [cand.a.pinKey, cand.b.pinKey].sort();
      effectiveWires.push({
        id: `mst_${code}_${sortedKeys[0]}__${sortedKeys[1]}`,
        fromCompId: cand.a.compId,
        fromPinId: cand.a.pinId,
        toCompId: cand.b.compId,
        toPinId: cand.b.pinId,
        color: '#008400',
      });
    }
  }

  // 6) Construir segmentos ortogonales Manhattan + puntos de unión (junction dots)
  const wireSegments: KiCadWireSegment[] = [];
  const pinWireCounts = new Map<
    string,
    { count: number; x: number; y: number; netName: string; root: string; isJunctionComp: boolean }
  >();

  const bumpPinCount = (
    key: string,
    pt: Point2D,
    netName: string,
    root: string,
    isJunctionComp: boolean,
  ) => {
    const prev = pinWireCounts.get(key);
    pinWireCounts.set(key, {
      count: (prev?.count || 0) + 1,
      x: pt.x,
      y: pt.y,
      netName,
      root,
      isJunctionComp,
    });
  };

  for (const w of effectiveWires) {
    const c1 = compMap.get(w.fromCompId);
    const c2 = compMap.get(w.toCompId);
    const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
    const d2 = c2 ? catalogMap.get(c2.defId) : undefined;
    if (!c1 || !c2 || !d1 || !d2) continue;

    const wp1 =
      d1.symbolType === 'junction'
        ? { ...getPlacedPinWorldPosition(c1, d1, w.fromPinId), side: 'right' as ComponentPinSide }
        : getKiCadPinWorldPosition(c1, d1, w.fromPinId);
    const wp2 =
      d2.symbolType === 'junction'
        ? { ...getPlacedPinWorldPosition(c2, d2, w.toPinId), side: 'left' as ComponentPinSide }
        : getKiCadPinWorldPosition(c2, d2, w.toPinId);

    const box1 = d1.symbolType === 'junction' ? undefined : getRotatedSymbolBox(c1, d1);
    const box2 = d2.symbolType === 'junction' ? undefined : getRotatedSymbolBox(c2, d2);
    const basePts = routeOrthogonalNet(
      { x: wp1.x, y: wp1.y },
      { x: wp2.x, y: wp2.y },
      wp1.side,
      c1.rotation,
      wp2.side,
      c2.rotation,
      box1,
      box2,
    );
    const midOffsetPx = layoutOverrides?.wireMidOffsets?.[w.id] ?? w.routeOffset ?? 0;
    const savedWaypoints =
      layoutOverrides?.wireWaypoints?.[w.id] ?? (w as WireWithWaypoints).waypoints;
    const reanchored = savedWaypoints
      ? reanchorOrthogonalWaypoints(savedWaypoints, { x: wp1.x, y: wp1.y }, { x: wp2.x, y: wp2.y })
      : null;

    let pts: Point2D[];
    let handleAxis: 'x' | 'y';
    let handlePoint: Point2D;
    if (reanchored && reanchored.length >= 2) {
      pts = reanchored;
      const midIdx = Math.floor((pts.length - 1) / 2);
      const ma = pts[midIdx];
      const mb = pts[midIdx + 1];
      const isSegVert = Math.abs(ma.x - mb.x) <= Math.abs(ma.y - mb.y);
      handleAxis = isSegVert ? 'x' : 'y';
      handlePoint = { x: Math.round((ma.x + mb.x) / 2), y: Math.round((ma.y + mb.y) / 2) };
    } else {
      const shifted = applyWireMidOffset(basePts, midOffsetPx);
      pts = shifted.points;
      handleAxis = shifted.handleAxis;
      handlePoint = shifted.handlePoint;
    }
    const { segmentHandles, vertexHandles } = computeWire2DHandles(pts);
    const root = find(`${w.fromCompId}:${w.fromPinId}`);
    const netName = rootToName.get(root) || `NET_${w.id}`;

    for (const pt of pts) trackPoint(pt.x, pt.y);
    bumpPinCount(
      `${w.fromCompId}:${w.fromPinId}`,
      { x: wp1.x, y: wp1.y },
      netName,
      root,
      d1.symbolType === 'junction',
    );
    bumpPinCount(
      `${w.toCompId}:${w.toPinId}`,
      { x: wp2.x, y: wp2.y },
      netName,
      root,
      d2.symbolType === 'junction',
    );

    wireSegments.push({
      wireId: w.id,
      sourceWireIds: wireOriginMap.get(w.id) || [],
      netName,
      fromCompId: w.fromCompId,
      fromPinId: w.fromPinId,
      toCompId: w.toCompId,
      toPinId: w.toPinId,
      points: pts,
      mmPoints: pts.map((pt) => ({ x: pxToKiCadMm(pt.x), y: pxToKiCadMm(pt.y) })),
      midOffsetPx,
      handleAxis,
      handlePoint,
      segmentHandles,
      vertexHandles,
    });
  }

  const junctions: KiCadJunctionPoint[] = [];
  const seenJunctionCoords = new Set<string>();

  // Nodos explícitos `conn_junction_node` con >= 3 ramas reales
  for (const jId of junctionCompIds) {
    const c = compMap.get(jId);
    const d = c ? catalogMap.get(c.defId) : undefined;
    if (!c || !d) continue;
    const branchCount = pinWireCounts.get(`${jId}:N`)?.count ?? 0;
    if (branchCount < 3) continue;
    const wp = getPlacedPinWorldPosition(c, d, 'N');
    const coordKey = `${wp.x},${wp.y}`;
    if (seenJunctionCoords.has(coordKey)) continue;
    seenJunctionCoords.add(coordKey);
    const netName = rootToName.get(find(`${jId}:N`)) || 'NET_JUNCTION';
    junctions.push({
      key: `jcomp:${jId}`,
      x: wp.x,
      y: wp.y,
      mmX: pxToKiCadMm(wp.x),
      mmY: pxToKiCadMm(wp.y),
      netName,
    });
  }

  // Pines reales donde confluyen >= 2 cables en una red de >= 3 terminales reales (1 pin + 2+ cables = T/estrella real)
  for (const [key, meta] of pinWireCounts.entries()) {
    if (meta.isJunctionComp) continue;
    const netPinCount = (rootToRealPins.get(meta.root) || []).length;
    if (meta.count < 2 || netPinCount < 3) continue;
    const coordKey = `${meta.x},${meta.y}`;
    if (seenJunctionCoords.has(coordKey)) continue;
    seenJunctionCoords.add(coordKey);
    junctions.push({
      key: `jpin:${key}`,
      x: meta.x,
      y: meta.y,
      mmX: pxToKiCadMm(meta.x),
      mmY: pxToKiCadMm(meta.y),
      netName: meta.netName,
    });
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 900;
    maxY = 560;
  }

  const pad = 48;
  const bMinX = Math.floor(minX - pad);
  const bMinY = Math.floor(minY - pad);
  const bMaxX = Math.ceil(maxX + pad);
  const bMaxY = Math.ceil(maxY + pad);

  return {
    projectName: escapeSvgLabel(titleBlock.title || projectName, 72),
    boardName: escapeSvgLabel(boardName, 48),
    generatedAt: new Date().toISOString(),
    titleBlock,
    excludedInstrumentCount,
    symbols,
    wires: wireSegments,
    junctions,
    nets,
    bounds: {
      minX: bMinX,
      minY: bMinY,
      maxX: bMaxX,
      maxY: bMaxY,
      width: Math.max(320, bMaxX - bMinX),
      height: Math.max(240, bMaxY - bMinY),
    },
  };
}

// =============================================================================
// SELECCIÓN MÚLTIPLE POR LAZO (MARQUEE) Y MOVIMIENTO GRUPAL EN ESQUEMÁTICO KICAD
// =============================================================================
export interface KiCadSelectionRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function selectKiCadEntitiesInRect(
  model: KiCadSchematicModel,
  rect: KiCadSelectionRect,
): { symbolIds: string[]; wireIds: string[] } {
  const minX = Math.min(rect.x1, rect.x2);
  const maxX = Math.max(rect.x1, rect.x2);
  const minY = Math.min(rect.y1, rect.y2);
  const maxY = Math.max(rect.y1, rect.y2);

  const symbolIds: string[] = [];
  for (const sym of model.symbols) {
    const sx1 = sym.x;
    const sy1 = sym.y;
    const sx2 = sym.x + sym.width;
    const sy2 = sym.y + sym.height;
    const intersects = sx1 <= maxX && sx2 >= minX && sy1 <= maxY && sy2 >= minY;
    if (intersects) symbolIds.push(sym.instanceId);
  }

  const wireIds: string[] = [];
  for (const w of model.wires) {
    const hit = w.points.some((pt) => pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY);
    if (hit) wireIds.push(w.wireId);
  }

  return { symbolIds, wireIds };
}

export function moveKiCadSelectedGroup(
  model: KiCadSchematicModel,
  currentOverrides: SchematicLayoutOverrides,
  selectedSymbolIds: Iterable<string>,
  deltaX: number,
  deltaY: number,
): SchematicLayoutOverrides {
  const snapDx = Math.round(deltaX / 10) * 10;
  const snapDy = Math.round(deltaY / 10) * 10;
  const selSet = new Set(selectedSymbolIds);
  if (selSet.size === 0 || (snapDx === 0 && snapDy === 0)) {
    return currentOverrides;
  }

  const nextSymbolOverrides = { ...currentOverrides.symbolOverrides };
  for (const sym of model.symbols) {
    if (!selSet.has(sym.instanceId)) continue;
    nextSymbolOverrides[sym.instanceId] = {
      x: Math.round((sym.x + snapDx) / 10) * 10,
      y: Math.round((sym.y + snapDy) / 10) * 10,
      rotation: sym.rotation,
    };
  }

  return {
    ...currentOverrides,
    symbolOverrides: nextSymbolOverrides,
  };
}

export function rotateKiCadSelectedSymbols(
  model: KiCadSchematicModel,
  currentOverrides: SchematicLayoutOverrides,
  selectedSymbolIds: Iterable<string>,
): SchematicLayoutOverrides {
  const selSet = new Set(selectedSymbolIds);
  if (selSet.size === 0) return currentOverrides;

  const nextSymbolOverrides = { ...currentOverrides.symbolOverrides };
  for (const sym of model.symbols) {
    if (!selSet.has(sym.instanceId)) continue;
    const nextRot = (((sym.rotation + 90) % 360) as 0 | 90 | 180 | 270);
    nextSymbolOverrides[sym.instanceId] = {
      x: sym.x,
      y: sym.y,
      rotation: nextRot,
    };
  }

  return {
    ...currentOverrides,
    symbolOverrides: nextSymbolOverrides,
  };
}

/**
 * Elimina de forma real y sincronizada componentes y cables seleccionados desde la Vista Esquemática KiCad
 * sobre el circuito maestro del Simulador:
 * - Borra cables directos (`wireId` maestro).
 * - Borra cables contraídos de nodos de paso (`sourceWireIds`).
 * - Borra puentes MST sintetizados a través de instrumentos virtuales excluidos rompiendo el camino real entre sus extremos.
 * - Limpia nodos `conn_junction_node` huérfanos que queden con <= 1 cable.
 */
export function deleteKiCadSelectionFromCircuit(params: {
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  kicadModel: KiCadSchematicModel;
  selectedCompIds: Set<string>;
  selectedWireIds: Set<string>;
}): { components: PlacedComponent[]; wires: CircuitWire[]; deletedWireCount: number } {
  const { components, wires, catalogMap, kicadModel, selectedCompIds, selectedWireIds } = params;

  const masterWireIdsToRemove = new Set<string>();
  const segById = new Map<string, KiCadWireSegment>();
  for (const seg of kicadModel.wires) {
    segById.set(seg.wireId, seg);
  }

  // 1) Cables directos y cables contraídos (`sourceWireIds`)
  const mstSegmentsToSever: KiCadWireSegment[] = [];
  for (const wid of selectedWireIds) {
    const seg = segById.get(wid);
    if (!seg) {
      masterWireIdsToRemove.add(wid);
      continue;
    }
    if (seg.sourceWireIds.length > 0) {
      for (const origId of seg.sourceWireIds) masterWireIdsToRemove.add(origId);
    } else {
      mstSegmentsToSever.push(seg);
    }
  }

  // 2) Puentes MST sintetizados a través de instrumentos/nodos excluidos -> cortar camino en el grafo maestro
  if (mstSegmentsToSever.length > 0) {
    const excludedOrJunctionCompIds = new Set<string>();
    for (const c of components) {
      const def = catalogMap.get(c.defId);
      if (def && (isExcludedVirtualInstrument(def) || def.symbolType === 'junction')) {
        excludedOrJunctionCompIds.add(c.instanceId);
      }
    }

    for (const seg of mstSegmentsToSever) {
      const startKey = `${seg.fromCompId}:${seg.fromPinId}`;
      const goalKey = `${seg.toCompId}:${seg.toPinId}`;

      // Repetir BFS mientras exista un camino entre startKey y goalKey pasando por instrumentos/nodos
      for (let guard = 0; guard < 16; guard++) {
        const adj = new Map<string, Array<{ nextKey: string; wireId: string }>>();
        for (const w of wires) {
          if (masterWireIdsToRemove.has(w.id)) continue;
          const ka = `${w.fromCompId}:${w.fromPinId}`;
          const kb = `${w.toCompId}:${w.toPinId}`;
          const la = adj.get(ka) || [];
          la.push({ nextKey: kb, wireId: w.id });
          adj.set(ka, la);
          const lb = adj.get(kb) || [];
          lb.push({ nextKey: ka, wireId: w.id });
          adj.set(kb, lb);
        }

        const visited = new Set<string>([startKey]);
        const prevEdge = new Map<string, { prevKey: string; wireId: string }>();
        const queue: string[] = [startKey];
        let found = false;

        while (queue.length > 0 && !found) {
          const cur = queue.shift()!;
          for (const edge of adj.get(cur) || []) {
            if (visited.has(edge.nextKey)) continue;
            if (edge.nextKey === goalKey) {
              prevEdge.set(edge.nextKey, { prevKey: cur, wireId: edge.wireId });
              found = true;
              break;
            }
            const nextCompId = edge.nextKey.split(':')[0];
            if (excludedOrJunctionCompIds.has(nextCompId)) {
              visited.add(edge.nextKey);
              prevEdge.set(edge.nextKey, { prevKey: cur, wireId: edge.wireId });
              queue.push(edge.nextKey);
            }
          }
        }

        if (!found) break;
        // Eliminar las aristas del puente encontradas
        let cursor = goalKey;
        while (cursor !== startKey) {
          const e = prevEdge.get(cursor);
          if (!e) break;
          masterWireIdsToRemove.add(e.wireId);
          cursor = e.prevKey;
        }
      }
    }
  }

  let nextComponents = components.filter((c) => !selectedCompIds.has(c.instanceId));
  let nextWires = wires.filter(
    (w) =>
      !masterWireIdsToRemove.has(w.id) &&
      !selectedCompIds.has(w.fromCompId) &&
      !selectedCompIds.has(w.toCompId),
  );

  // 3) Podar nodos `conn_junction_node` huérfanos que hayan quedado con <= 1 cable tras borrar
  let cleaned = true;
  while (cleaned) {
    cleaned = false;
    const orphanJunctionIds = new Set<string>();
    for (const c of nextComponents) {
      const def = catalogMap.get(c.defId);
      if (!def || def.symbolType !== 'junction') continue;
      const deg = nextWires.filter((w) => w.fromCompId === c.instanceId || w.toCompId === c.instanceId).length;
      if (deg <= 1) {
        orphanJunctionIds.add(c.instanceId);
      }
    }
    if (orphanJunctionIds.size > 0) {
      nextComponents = nextComponents.filter((c) => !orphanJunctionIds.has(c.instanceId));
      nextWires = nextWires.filter(
        (w) => !orphanJunctionIds.has(w.fromCompId) && !orphanJunctionIds.has(w.toCompId),
      );
      cleaned = true;
    }
  }

  return {
    components: nextComponents,
    wires: nextWires,
    deletedWireCount: Math.max(0, wires.length - nextWires.length),
  };
}

// =============================================================================
// MOTOR DE VERIFICACIÓN ELÉCTRICA ERC (< 5 ms)
// =============================================================================
export function runKiCadErc(
  model: KiCadSchematicModel,
  rawComponents: PlacedComponent[],
  rawWires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
): ErcReport {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { pureComponents: components } = pruneCircuitForKiCad(
    rawComponents,
    rawWires,
    catalogMap,
  );
  // Usar los cables sintetizados Netlist-First del modelo (incluyendo puentes MST)
  const synthesizedWires: CircuitWire[] = model.wires.map((w) => ({
    id: w.wireId,
    fromCompId: w.fromCompId,
    fromPinId: w.fromPinId,
    toCompId: w.toCompId,
    toPinId: w.toPinId,
    color: '#008400',
  }));
  const errors: ErcIssue[] = [];
  const warnings: ErcIssue[] = [];

  if (model.symbols.length === 0) {
    errors.push({
      id: 'erc_empty',
      severity: 'error',
      code: 'ERC_EMPTY_SCHEMATIC',
      message: 'El esquemático está vacío. Coloca componentes y conéctalos antes de exportar.',
    });
  } else {
    // 1. Cortocircuito directo entre fuentes y GND
    if (detectDirectPowerGndShort(components, synthesizedWires, catalogMap)) {
      errors.push({
        id: 'erc_vcc_gnd_short',
        severity: 'error',
        code: 'ERC_POWER_SHORT',
        message: 'Cortocircuito directo detectado entre alimentación (VCC/V+) y tierra (GND).',
      });
    }

    // 2. Verificar presencia de nodo de referencia GND
    const hasGnd = model.symbols.some(
      (s) => s.symbolType === 'gnd' || s.pins.some((p) => p.type === 'gnd'),
    );
    if (!hasGnd) {
      warnings.push({
        id: 'erc_no_gnd',
        severity: 'warning',
        code: 'ERC_MISSING_GND',
        message: 'Falta nodo de referencia GND (0V) en el esquemático.',
      });
    }

    // 3. Verificar pines conectados por símbolo (usando los cables sintetizados Netlist-First)
    const wiredPinSet = new Set<string>();
    for (const w of synthesizedWires) {
      wiredPinSet.add(`${w.fromCompId}:${w.fromPinId}`);
      wiredPinSet.add(`${w.toCompId}:${w.toPinId}`);
    }

    for (const sym of model.symbols) {
      if (sym.symbolType === 'gnd' || sym.symbolType === 'power_rail') continue;
      const connectedCount = sym.pins.filter((p) => wiredPinSet.has(`${sym.instanceId}:${p.pinId}`)).length;
      if (connectedCount === 0) {
        warnings.push({
          id: `erc_unwired_${sym.instanceId}`,
          severity: 'warning',
          code: 'ERC_UNCONNECTED_SYMBOL',
          ref: sym.reference,
          message: `El símbolo ${sym.reference} (${sym.value}) no tiene ningún pin conectado.`,
        });
      } else if (
        (sym.symbolType === 'resistor' || sym.symbolType === 'led' || sym.symbolType === 'diode') &&
        connectedCount < 2
      ) {
        warnings.push({
          id: `erc_floating_${sym.instanceId}`,
          severity: 'warning',
          code: 'ERC_FLOATING_PIN',
          ref: sym.reference,
          message: `Pin flotante detectado en ${sym.reference} (${connectedCount}/2 terminales conectados).`,
        });
      }
    }
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    passed: errors.length === 0,
    errorCount: errors.length,
    warningCount: warnings.length,
    errors,
    warnings,
    elapsedMs: Number(Math.max(0.01, t1 - t0).toFixed(2)),
  };
}

// =============================================================================
// EXPORTADOR KICAD 7/8 `.kicad_sch` (S-EXPRESSION VERSIÓN 20231120)
// =============================================================================
export function generateKiCadSchContent(model: KiCadSchematicModel): string {
  const docUuid = deterministicUuid(`doc:${model.projectName}:${model.symbols.length}:${model.wires.length}`);
  const lines: string[] = [];

  lines.push('(kicad_sch');
  lines.push('  (version 20231120)');
  lines.push('  (generator "magia-control-eda")');
  lines.push('  (generator_version "8.0")');
  lines.push(`  (uuid "${docUuid}")`);
  lines.push('  (paper "A4")');
  const tb = model.titleBlock;
  lines.push('  (title_block');
  lines.push(`    (title "${escapeSExprString(tb.title || model.projectName)}")`);
  lines.push(`    (date "${escapeSExprString(tb.date || model.generatedAt.slice(0, 10))}")`);
  lines.push(`    (rev "${escapeSExprString(tb.rev || 'Rev 1.0')}")`);
  lines.push(`    (company "${escapeSExprString(tb.company || 'MagIA-Control EDA')}")`);
  lines.push(`    (comment 1 "Autor: ${escapeSExprString(tb.author || 'Estudiante MagIA-Control')}")`);
  if (tb.comment) {
    lines.push(`    (comment 2 "${escapeSExprString(tb.comment)}")`);
  }
  lines.push(`    (comment 3 "Placa: ${escapeSExprString(model.boardName)}")`);
  lines.push('  )');

  // Sección lib_symbols: define cada símbolo único con su rectángulo y todos sus pines
  lines.push('  (lib_symbols');
  const emittedLibs = new Set<string>();
  for (const sym of model.symbols) {
    if (emittedLibs.has(sym.libId)) continue;
    emittedLibs.add(sym.libId);

    const halfW = Number(Math.max(5.08, pxToKiCadMm(sym.width) / 2).toFixed(2));
    const halfH = Number(Math.max(3.81, pxToKiCadMm(sym.height) / 2).toFixed(2));
    const safeLib = escapeSExprString(sym.libId);
    const refPrefix = sym.isGlobalPower ? '#PWR' : sym.reference.replace(/\d+$/, '') || 'U';
    const powerDirective = sym.isGlobalPower ? ' (power) (pin_names (offset 0))' : '';
    const inBomFlag = sym.isGlobalPower || sym.isVirtualInstrument ? 'no' : 'yes';

    lines.push(`    (symbol "${safeLib}"${powerDirective} (in_bom ${inBomFlag}) (on_board ${inBomFlag})`);
    lines.push(
      `      (property "Reference" "${escapeSExprString(refPrefix)}" (at 0 ${fmtMm(halfH + 2.54)} 0) (effects (font (size 1.27 1.27))${sym.isGlobalPower ? ' hide' : ''}))`,
    );
    lines.push(`      (property "Value" "${escapeSExprString(sym.value)}" (at 0 ${fmtMm(-halfH - 2.54)} 0) (effects (font (size 1.27 1.27))))`);
    lines.push(`      (property "Footprint" "${escapeSExprString(sym.footprint)}" (at 0 0 0) (effects (font (size 1.27 1.27)) hide))`);
    lines.push(`      (symbol "${safeLib}_0_1"`);
    if (sym.isGlobalPower) {
      lines.push(`        (polyline (pts (xy 0 0) (xy 0 ${fmtMm(sym.symbolType === 'gnd' ? -2.54 : 2.54)})) (stroke (width 0.254) (type default)) (fill (type none)))`);
    } else {
      lines.push(`        (rectangle (start ${fmtMm(-halfW)} ${fmtMm(halfH)}) (end ${fmtMm(halfW)} ${fmtMm(-halfH)}) (stroke (width 0.254) (type default)) (fill (type background)))`);
    }
    lines.push('      )');
    lines.push(`      (symbol "${safeLib}_1_1"`);
    for (const pin of sym.pins) {
      // Usar coordenadas locales sin rotar (rotation = 0) para evitar doble rotación en KiCad 7/8
      const lx = fmtMm(pxToKiCadMm(pin.localX));
      const ly = fmtMm(-pxToKiCadMm(pin.localY));
      const angle = pin.side === 'left' ? 0 : pin.side === 'right' ? 180 : pin.side === 'top' ? 270 : 90;
      const pinKind =
        sym.isGlobalPower || pin.type === 'power' || pin.type === 'gnd'
          ? 'power_in'
          : pin.type === 'digital' || pin.type === 'analog'
            ? 'bidirectional'
            : 'passive';
      lines.push(
        `        (pin ${pinKind} line (at ${lx} ${ly} ${angle}) (length 2.54) (name "${escapeSExprString(sym.isGlobalPower ? (sym.powerNetName || sym.value) : pin.pinName)}" (effects (font (size 1.27 1.27)))) (number "${escapeSExprString(pin.pinNumber)}" (effects (font (size 1.27 1.27)))))`,
      );
    }
    lines.push('      )');
    lines.push('    )');
  }
  lines.push('  )');

  // Nodos de unión (junctions)
  for (const j of model.junctions) {
    lines.push(
      `  (junction (at ${fmtMm(j.mmX)} ${fmtMm(j.mmY)}) (diameter 0.9144) (color 0 132 0 1) (uuid "${deterministicUuid(`j:${j.key}`)}"))`,
    );
  }

  // Cables ortogonales Manhattan
  for (const w of model.wires) {
    for (let i = 0; i < w.mmPoints.length - 1; i++) {
      const a = w.mmPoints[i];
      const b = w.mmPoints[i + 1];
      if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01) continue;
      lines.push(
        `  (wire (pts (xy ${fmtMm(a.x)} ${fmtMm(a.y)}) (xy ${fmtMm(b.x)} ${fmtMm(b.y)})) (stroke (width 0) (type default)) (uuid "${deterministicUuid(`w:${w.wireId}:${i}`)}"))`,
      );
    }
  }

  // Instancias de símbolos colocados con Footprints PCB listos para F8
  for (const sym of model.symbols) {
    const symUuid = deterministicUuid(`sym:${sym.instanceId}`);
    const excludeFromBoard = sym.isVirtualInstrument || sym.isGlobalPower;
    const refX = sym.mmX + pxToKiCadMm(sym.refOffset.dx);
    const refY = sym.mmY - 5.08 + pxToKiCadMm(sym.refOffset.dy);
    const valX = sym.mmX + pxToKiCadMm(sym.valueOffset.dx);
    const valY = sym.mmY + 5.08 + pxToKiCadMm(sym.valueOffset.dy);
    const nameX = sym.mmX + pxToKiCadMm(sym.nameOffset.dx);
    const nameY = sym.mmY + 8.89 + pxToKiCadMm(sym.nameOffset.dy);
    const refHide = !sym.showReference || sym.isGlobalPower ? ' hide' : '';
    const valHide = !sym.showValue ? ' hide' : '';

    lines.push(
      `  (symbol (lib_id "${escapeSExprString(sym.libId)}") (at ${fmtMm(sym.mmX)} ${fmtMm(sym.mmY)} ${sym.rotation}) (unit 1) (in_bom ${excludeFromBoard ? 'no' : 'yes'}) (on_board ${excludeFromBoard ? 'no' : 'yes'}) (uuid "${symUuid}")`,
    );
    lines.push(
      `    (property "Reference" "${escapeSExprString(sym.reference)}" (at ${fmtMm(refX)} ${fmtMm(refY)} 0) (effects (font (size 1.27 1.27))${refHide}))`,
    );
    lines.push(
      `    (property "Value" "${escapeSExprString(sym.value)}" (at ${fmtMm(valX)} ${fmtMm(valY)} 0) (effects (font (size 1.27 1.27))${valHide}))`,
    );
    lines.push(
      `    (property "Footprint" "${escapeSExprString(sym.footprint)}" (at ${fmtMm(sym.mmX)} ${fmtMm(sym.mmY)} 0) (effects (font (size 1.27 1.27)) hide))`,
    );
    if (sym.showName && sym.displayName) {
      lines.push(
        `    (property "Description" "${escapeSExprString(sym.displayName)}" (at ${fmtMm(nameX)} ${fmtMm(nameY)} 0) (effects (font (size 1.016 1.016))))`,
      );
    }
    for (const pin of sym.pins) {
      lines.push(`    (pin "${escapeSExprString(pin.pinNumber)}" (uuid "${deterministicUuid(`pin:${sym.instanceId}:${pin.pinId}`)}"))`);
    }
    lines.push('    (instances');
    lines.push(`      (project "${escapeSExprString(model.projectName)}"`);
    lines.push(`        (path "/${docUuid}" (reference "${escapeSExprString(sym.reference)}") (unit 1))`);
    lines.push('      )');
    lines.push('    )');
    lines.push('  )');
  }

  lines.push('  (sheet_instances');
  lines.push('    (path "/" (page "1"))');
  lines.push('  )');
  lines.push(')');
  return lines.join('\n');
}

// =============================================================================
// EXPORTADOR NETLIST KICAD `.net` (S-EXPRESSION)
// =============================================================================
export function generateKiCadNetlistContent(model: KiCadSchematicModel): string {
  const lines: string[] = [];
  lines.push('(export (version "E")');
  lines.push('  (design');
  lines.push(`    (source "${escapeSExprString(model.projectName)}.kicad_sch")`);
  lines.push(`    (date "${escapeSExprString(model.generatedAt)}")`);
  lines.push('    (tool "MagIA-Control EDA 8.0")');
  lines.push('  )');
  lines.push('  (components');
  for (const sym of model.symbols) {
    lines.push(`    (comp (ref "${escapeSExprString(sym.reference)}")`);
    lines.push(`      (value "${escapeSExprString(sym.value)}")`);
    lines.push(`      (footprint "${escapeSExprString(sym.footprint)}")`);
    lines.push(`      (libsource (lib "${escapeSExprString(sym.libId.split(':')[0])}") (part "${escapeSExprString(sym.libId.split(':')[1] || sym.defId)}"))`);
    lines.push('    )');
  }
  lines.push('  )');
  lines.push('  (nets');
  for (const net of model.nets) {
    lines.push(`    (net (code "${net.code}") (name "${escapeSExprString(net.name)}")`);
    for (const node of net.nodes) {
      lines.push(`      (node (ref "${escapeSExprString(node.ref)}") (pin "${escapeSExprString(node.pinNumber)}") (pinfunction "${escapeSExprString(node.pinName)}"))`);
    }
    lines.push('    )');
  }
  lines.push('  )');
  lines.push(')');
  return lines.join('\n');
}

/**
 * Valida que un documento S-Expression tenga paréntesis perfectamente balanceados fuera de strings.
 */
export function validateSExpressionBalance(text: string): {
  balanced: boolean;
  depth: number;
  error?: string;
} {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth < 0) {
        return { balanced: false, depth, error: `Paréntesis de cierre inesperado en índice ${i}` };
      }
    }
  }

  if (inString) {
    return { balanced: false, depth, error: 'Cadena sin cerrar al final del archivo S-Expression' };
  }
  return {
    balanced: depth === 0,
    depth,
    ...(depth !== 0 ? { error: `Paréntesis sin cerrar (profundidad final ${depth})` } : {}),
  };
}

// =============================================================================
// AUDITORÍA GEOMÉTRICA DE CABLES (CERO EXTREMOS SUELTOS, CERO RABOS/RETROCESOS)
// =============================================================================
export interface KiCadWireGeometryAudit {
  valid: boolean;
  danglingEndpoints: number;
  nonOrthogonalSegments: number;
  foldbackStubs: number;
  issues: string[];
}

export function auditKiCadWireGeometry(model: KiCadSchematicModel): KiCadWireGeometryAudit {
  const validAnchors = new Set<string>();
  for (const sym of model.symbols) {
    for (const pin of sym.pins) {
      validAnchors.add(`${Math.round(pin.worldX)},${Math.round(pin.worldY)}`);
    }
  }
  for (const j of model.junctions) {
    validAnchors.add(`${Math.round(j.x)},${Math.round(j.y)}`);
  }

  let danglingEndpoints = 0;
  let nonOrthogonalSegments = 0;
  let foldbackStubs = 0;
  const issues: string[] = [];

  for (const w of model.wires) {
    if (w.points.length < 2) {
      danglingEndpoints += 1;
      issues.push(`Cable ${w.wireId} tiene menos de 2 puntos.`);
      continue;
    }

    const pStart = w.points[0];
    const pEnd = w.points[w.points.length - 1];
    const startKey = `${Math.round(pStart.x)},${Math.round(pStart.y)}`;
    const endKey = `${Math.round(pEnd.x)},${Math.round(pEnd.y)}`;

    if (!validAnchors.has(startKey)) {
      danglingEndpoints += 1;
      issues.push(`Extremo inicial suelto en cable ${w.wireId} (${startKey}).`);
    }
    if (!validAnchors.has(endKey)) {
      danglingEndpoints += 1;
      issues.push(`Extremo final suelto en cable ${w.wireId} (${endKey}).`);
    }

    for (let i = 0; i < w.points.length - 1; i++) {
      const a = w.points[i];
      const b = w.points[i + 1];
      if (a.x !== b.x && a.y !== b.y) {
        nonOrthogonalSegments += 1;
        issues.push(`Segmento diagonal en cable ${w.wireId} índice ${i}.`);
      }
    }

    for (let i = 1; i < w.points.length - 1; i++) {
      const a = w.points[i - 1];
      const b = w.points[i];
      const c = w.points[i + 1];
      if ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) {
        foldbackStubs += 1;
        issues.push(`Punto colineal o retroceso 180° en cable ${w.wireId} vértice ${i}.`);
      }
    }
  }

  return {
    valid: danglingEndpoints === 0 && nonOrthogonalSegments === 0 && foldbackStubs === 0,
    danglingEndpoints,
    nonOrthogonalSegments,
    foldbackStubs,
    issues,
  };
}

// =============================================================================
// UTILIDADES PURAS DE GEOMETRÍA PARA VENTANA FLOTANTE DEL VISOR ESQUEMÁTICO
// =============================================================================
export function clampFloatingWindowRect(
  rect: FloatingWindowRect,
  viewportW: number,
  viewportH: number,
  minW = 480,
  minH = 360,
): FloatingWindowRect {
  const safeVw = Math.max(minW + 16, viewportW);
  const safeVh = Math.max(minH + 16, viewportH);
  const width = Math.max(minW, Math.min(safeVw - 16, Math.round(rect.width)));
  const height = Math.max(minH, Math.min(safeVh - 16, Math.round(rect.height)));
  const x = Math.max(8, Math.min(safeVw - Math.min(width, 160), Math.round(rect.x)));
  const y = Math.max(8, Math.min(safeVh - 56, Math.round(rect.y)));
  return { ...rect, x, y, width, height };
}

export function toggleFloatingWindowMaximize(
  rect: FloatingWindowRect,
  viewportW: number,
  viewportH: number,
): FloatingWindowRect {
  if (!rect.maximized) {
    const expW = Math.max(480, Math.round(viewportW * 0.94));
    const expH = Math.max(360, Math.round(viewportH * 0.88));
    return {
      x: Math.max(8, Math.round((viewportW - expW) / 2)),
      y: Math.max(8, Math.round((viewportH - expH) / 2)),
      width: expW,
      height: expH,
      maximized: true,
      restoreRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };
  }
  const base = rect.restoreRect || { x: 80, y: 64, width: 920, height: 600 };
  return clampFloatingWindowRect({ ...base, maximized: false }, viewportW, viewportH);
}

// =============================================================================
// OPERACIONES CAD PURAS: ESTIRAMIENTO INDIVIDUAL DE CABLES Y ETIQUETAS MOVIBLES
// =============================================================================
export type ComponentLabelField = 'reference' | 'value' | 'name';

/**
 * Estira exclusivamente la ruta ortogonal de un cable (`routeOffset`) sin alterar
 * las coordenadas `(x, y)` de ningún componente ni desconectar pines.
 */
export function stretchWireRouteOffset(
  wires: CircuitWire[],
  wireId: string,
  nextOffsetPx: number,
  snapEnabled = true,
  gridStep = 10,
): CircuitWire[] {
  const clamped = Math.max(-600, Math.min(600, nextOffsetPx));
  const snapped = snapEnabled ? Math.round(clamped / gridStep) * gridStep : Math.round(clamped);
  return wires.map((w) => (w.id === wireId ? { ...w, routeOffset: snapped } : w));
}

/**
 * Mueve de forma independiente una etiqueta (`reference`, `value` o `name`) alrededor
 * de su componente sin modificar `(comp.x, comp.y)` ni las coordenadas de sus pines.
 */
export function moveComponentLabel(
  components: PlacedComponent[],
  instanceId: string,
  field: ComponentLabelField,
  deltaX: number,
  deltaY: number,
  snapEnabled = true,
  gridStep = 5,
): PlacedComponent[] {
  const key =
    field === 'reference' ? 'refOffset' : field === 'value' ? 'valueOffset' : 'nameOffset';
  return components.map((c) => {
    if (c.instanceId !== instanceId) return c;
    const prev = c.labelMeta?.[key] || { dx: 0, dy: 0 };
    const rawDx = Math.max(-240, Math.min(240, prev.dx + deltaX));
    const rawDy = Math.max(-240, Math.min(240, prev.dy + deltaY));
    const dx = snapEnabled ? Math.round(rawDx / gridStep) * gridStep : Math.round(rawDx);
    const dy = snapEnabled ? Math.round(rawDy / gridStep) * gridStep : Math.round(rawDy);
    return {
      ...c,
      labelMeta: {
        ...c.labelMeta,
        [key]: { dx, dy },
      },
    };
  });
}

/**
 * Restaura los offsets de las etiquetas (`reference`, `value`, `name`) a su posición
 * centrada estándar alrededor del símbolo sin mover el componente.
 */
export function resetComponentLabelOffsets(
  components: PlacedComponent[],
  instanceId: string,
): PlacedComponent[] {
  return components.map((c) => {
    if (c.instanceId !== instanceId) return c;
    return {
      ...c,
      labelMeta: {
        ...c.labelMeta,
        refOffset: { dx: 0, dy: 0 },
        valueOffset: { dx: 0, dy: 0 },
        nameOffset: { dx: 0, dy: 0 },
      },
    };
  });
}

// =============================================================================
// FASE 1: ESTIRAMIENTO ORTOGONAL 2D DE CABLES (TRAMOS X/Y + VÉRTICES INTERMEDIOS)
// =============================================================================
function snapCoord(v: number, snapEnabled: boolean, gridStep: number): number {
  if (!snapEnabled || gridStep <= 1) return Math.round(v);
  return Math.round(v / gridStep) * gridStep;
}

/**
 * Calcula los manejadores arrastrables en el punto medio de cada tramo horizontal (`ns-resize`)
 * y vertical (`ew-resize`), además de los vértices intermedios (`move`).
 */
export function computeWire2DHandles(points: Point2D[]): {
  segmentHandles: WireSegmentHandle[];
  vertexHandles: WireVertexHandle[];
} {
  const clean = simplifyOrthogonalPolyline(points);
  const segmentHandles: WireSegmentHandle[] = [];
  const vertexHandles: WireVertexHandle[] = [];

  for (let i = 0; i < clean.length - 1; i++) {
    const a = clean[i];
    const b = clean[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 6) continue;
    const isHoriz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    segmentHandles.push({
      segIndex: i,
      orientation: isHoriz ? 'horizontal' : 'vertical',
      dragAxis: isHoriz ? 'y' : 'x',
      x: Math.round((a.x + b.x) / 2),
      y: Math.round((a.y + b.y) / 2),
    });
  }

  for (let i = 1; i < clean.length - 1; i++) {
    vertexHandles.push({
      vertexIndex: i,
      x: clean[i].x,
      y: clean[i].y,
    });
  }

  return { segmentHandles, vertexHandles };
}

/**
 * Valida y re-ancla una polilínea guardada (`waypoints`) sobre las coordenadas actuales de
 * los pines de origen y destino, garantizando 0 segmentos diagonales y extremos exactos.
 */
export function reanchorOrthogonalWaypoints(
  savedPoints: Point2D[],
  startPin: Point2D,
  endPin: Point2D,
): Point2D[] | null {
  const clean = simplifyOrthogonalPolyline(savedPoints);
  if (clean.length < 2) return null;

  const p0 = clean[0];
  const pLast = clean[clean.length - 1];
  const sameStart = Math.abs(p0.x - startPin.x) <= 1 && Math.abs(p0.y - startPin.y) <= 1;
  const sameEnd = Math.abs(pLast.x - endPin.x) <= 1 && Math.abs(pLast.y - endPin.y) <= 1;

  if (sameStart && sameEnd) {
    const copy = clean.map((p) => ({ x: p.x, y: p.y }));
    copy[0] = { x: startPin.x, y: startPin.y };
    copy[copy.length - 1] = { x: endPin.x, y: endPin.y };
    const simplified = simplifyOrthogonalPolyline(copy);
    for (let i = 0; i < simplified.length - 1; i++) {
      if (simplified[i].x !== simplified[i + 1].x && simplified[i].y !== simplified[i + 1].y) {
        return null;
      }
    }
    return simplified;
  }

  // Si un componente se movió, intentar conservar los tramos internos re-anclando los extremos ortogonalmente
  if (clean.length >= 3) {
    const copy = clean.map((p) => ({ x: p.x, y: p.y }));
    if (!sameStart) {
      const firstHoriz = Math.abs(copy[1].y - copy[0].y) <= Math.abs(copy[1].x - copy[0].x);
      copy[0] = { x: startPin.x, y: startPin.y };
      if (firstHoriz) {
        copy[1] = { x: copy[1].x, y: startPin.y };
      } else {
        copy[1] = { x: startPin.x, y: copy[1].y };
      }
    }
    if (!sameEnd) {
      const n = copy.length;
      const lastHoriz = Math.abs(copy[n - 1].y - copy[n - 2].y) <= Math.abs(copy[n - 1].x - copy[n - 2].x);
      copy[n - 1] = { x: endPin.x, y: endPin.y };
      if (lastHoriz) {
        copy[n - 2] = { x: copy[n - 2].x, y: endPin.y };
      } else {
        copy[n - 2] = { x: endPin.x, y: copy[n - 2].y };
      }
    }
    const simplified = simplifyOrthogonalPolyline(copy);
    if (simplified.length >= 2) {
      let valid = true;
      for (let i = 0; i < simplified.length - 1; i++) {
        if (simplified[i].x !== simplified[i + 1].x && simplified[i].y !== simplified[i + 1].y) {
          valid = false;
          break;
        }
      }
      if (valid) return simplified;
    }
  }

  return null;
}

/**
 * Estira un segmento individual `segIndex` de una polilínea ortogonal en su eje perpendicular:
 * - Tramo horizontal -> arrastre vertical (`Δy`)
 * - Tramo vertical -> arrastre horizontal (`Δx`)
 * Si el cable tiene 2 puntos (línea recta) o 3 puntos (L simple), crea automáticamente
 * los codos ortogonales necesarios (4 puntos) manteniendo ambos extremos clavados en los pines.
 */
export function stretchWireSegment2D(
  basePoints: Point2D[],
  segIndex: number,
  deltaX: number,
  deltaY: number,
  snapEnabled = true,
  gridStep = 10,
): Point2D[] {
  const clean = simplifyOrthogonalPolyline(basePoints);
  if (clean.length < 2) return clean;
  const idx = Math.max(0, Math.min(clean.length - 2, segIndex));
  const a = clean[idx];
  const b = clean[idx + 1];
  const isHoriz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);

  const delta = isHoriz ? deltaY : deltaX;
  const snappedDelta = snapCoord(delta, snapEnabled, gridStep);
  if (snappedDelta === 0) return clean;

  const newY = snapCoord(a.y + snappedDelta, snapEnabled, gridStep);
  const newX = snapCoord(a.x + snappedDelta, snapEnabled, gridStep);

  // Caso 1: Cable de 2 puntos (línea recta) -> generar puente U de 4 puntos
  if (clean.length === 2) {
    const [p0, p1] = clean;
    if (isHoriz) {
      return simplifyOrthogonalPolyline([p0, { x: p0.x, y: newY }, { x: p1.x, y: newY }, p1]);
    }
    return simplifyOrthogonalPolyline([p0, { x: newX, y: p0.y }, { x: newX, y: p1.y }, p1]);
  }

  // Caso 2: Segmento toca el pin inicial (idx === 0, incluye lado 1 de una L simple de 3 puntos)
  if (idx === 0) {
    const p0 = clean[0];
    const p1 = clean[1];
    const rest = clean.slice(2);
    if (isHoriz) {
      return simplifyOrthogonalPolyline([p0, { x: p0.x, y: newY }, { x: p1.x, y: newY }, ...rest]);
    }
    return simplifyOrthogonalPolyline([p0, { x: newX, y: p0.y }, { x: newX, y: p1.y }, ...rest]);
  }

  // Caso 3: Segmento toca el pin final (idx === clean.length - 2, incluye lado 2 de una L simple de 3 puntos)
  if (idx === clean.length - 2) {
    const n = clean.length;
    const head = clean.slice(0, n - 2);
    const prev = clean[n - 2];
    const pEnd = clean[n - 1];
    if (isHoriz) {
      return simplifyOrthogonalPolyline([...head, { x: prev.x, y: newY }, { x: pEnd.x, y: newY }, pEnd]);
    }
    return simplifyOrthogonalPolyline([...head, { x: newX, y: prev.y }, { x: newX, y: pEnd.y }, pEnd]);
  }

  // Caso 4: Segmento puramente interior (ambos extremos son vértices libres)
  const next = clean.map((pt, i) => {
    if (i !== idx && i !== idx + 1) return pt;
    return isHoriz ? { x: pt.x, y: newY } : { x: newX, y: pt.y };
  });
  return simplifyOrthogonalPolyline(next);
}

/**
 * Arrastra libremente en 2D (`Δx`, `Δy`) un vértice intermedio `vertexIndex` de una polilínea
 * ortogonal manteniendo ambos pines extremos fijos y todos los tramos 100% a 90°.
 */
export function stretchWireVertex2D(
  basePoints: Point2D[],
  vertexIndex: number,
  deltaX: number,
  deltaY: number,
  snapEnabled = true,
  gridStep = 10,
): Point2D[] {
  const clean = simplifyOrthogonalPolyline(basePoints);
  if (clean.length < 3 || vertexIndex <= 0 || vertexIndex >= clean.length - 1) return clean;

  const v = clean[vertexIndex];
  const prev = clean[vertexIndex - 1];
  const next = clean[vertexIndex + 1];
  const newX = snapCoord(v.x + deltaX, snapEnabled, gridStep);
  const newY = snapCoord(v.y + deltaY, snapEnabled, gridStep);
  if (newX === v.x && newY === v.y) return clean;

  const incomingHoriz = Math.abs(v.y - prev.y) <= Math.abs(v.x - prev.x);
  const prefix = clean.slice(0, vertexIndex - 1);
  const suffix = clean.slice(vertexIndex + 2);
  const result: Point2D[] = [...prefix];

  if (incomingHoriz) {
    // Entrante horizontal (prev -> v) se desplaza en Y; saliente vertical (v -> next) se desplaza en X
    if (vertexIndex - 1 === 0) {
      result.push(prev, { x: prev.x, y: newY });
    } else {
      result.push({ x: prev.x, y: newY });
    }
    result.push({ x: newX, y: newY });
    if (vertexIndex + 1 === clean.length - 1) {
      result.push({ x: newX, y: next.y }, next);
    } else {
      result.push({ x: newX, y: next.y });
    }
  } else {
    // Entrante vertical (prev -> v) se desplaza en X; saliente horizontal (v -> next) se desplaza en Y
    if (vertexIndex - 1 === 0) {
      result.push(prev, { x: newX, y: prev.y });
    } else {
      result.push({ x: newX, y: prev.y });
    }
    result.push({ x: newX, y: newY });
    if (vertexIndex + 1 === clean.length - 1) {
      result.push({ x: next.x, y: newY }, next);
    } else {
      result.push({ x: next.x, y: newY });
    }
  }

  result.push(...suffix);
  return simplifyOrthogonalPolyline(result);
}

/**
 * Persiste los `waypoints` ortogonales 2D en un cable específico sin alterar
 * las coordenadas `(x, y)` de ningún componente.
 */
export function applyWireWaypoints(
  wires: CircuitWire[],
  wireId: string,
  nextPoints: Point2D[],
): CircuitWire[] {
  const clean = simplifyOrthogonalPolyline(nextPoints);
  return wires.map((w) =>
    w.id === wireId
      ? ({
          ...w,
          waypoints: clean,
        } as WireWithWaypoints)
      : w,
  );
}

/**
 * Actualiza directamente el texto de la Referencia (`reference`), Valor/Código (`value`)
 * o Nombre (`name`) de un componente en el estado maestro.
 */
export function editComponentLabelText(
  components: PlacedComponent[],
  instanceId: string,
  field: ComponentLabelField,
  newText: string,
): PlacedComponent[] {
  const clean = escapeSvgLabel(newText, field === 'reference' ? 20 : 48);
  return components.map((c) => {
    if (c.instanceId !== instanceId) return c;
    if (field === 'reference') {
      return { ...c, label: clean || c.label };
    }
    if (field === 'value') {
      return {
        ...c,
        labelMeta: {
          ...c.labelMeta,
          customValue: clean || undefined,
          showValue: true,
        },
      };
    }
    return {
      ...c,
      labelMeta: {
        ...c.labelMeta,
        customName: clean || undefined,
        showName: Boolean(clean),
      },
    };
  });
}

// =============================================================================
// FASE 3: MOTOR DE SINCRONIZACIÓN BIDIRECCIONAL SIMULADOR <-> ESQUEMÁTICO KICAD
// =============================================================================
export interface SyncBidirectionalResult {
  components: PlacedComponent[];
  wires: CircuitWire[];
  kicadModel: KiCadSchematicModel;
  summary: {
    componentCount: number;
    symbolCount: number;
    virtualInstrumentCount: number;
    wireCount: number;
    netCount: number;
    prunedDanglingWires: number;
    reconciledWaypoints: number;
    normalizedLabels: number;
  };
}

/**
 * Reconcilia explícita y bidireccionalmente el estado del Simulador y del Esquemático KiCad:
 * - Preserva 100% los instrumentos virtuales conectados en el Simulador.
 * - Fusiona cualquier override de posición/rotación/waypoints pendiente.
 * - Limpia cables rotos/duplicados y nodos huérfanos.
 * - Revalida `waypoints` ortogonales 2D contra las coordenadas reales de pines.
 * - Reconstruye redes eléctricas (Union-Find) y el modelo técnico KiCad limpio.
 */
export function synchronizeSimulatorAndKiCad(params: {
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  projectName?: string;
  boardName?: string;
  authorName?: string;
  titleBlock?: Partial<KiCadTitleBlock>;
  layoutOverrides?: SchematicLayoutOverrides;
}): SyncBidirectionalResult {
  const {
    components: rawComponents,
    wires: rawWires,
    catalogMap,
    projectName,
    boardName,
    authorName,
    titleBlock,
    layoutOverrides,
  } = params;

  let normalizedLabels = 0;
  let virtualInstrumentCount = 0;

  // 1) Reconciliar componentes (preservando instrumentos virtuales, labelMeta y overrides)
  const compById = new Map<string, PlacedComponent>();
  let syncedComponents: PlacedComponent[] = [];

  for (const c of rawComponents) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    if (isExcludedVirtualInstrument(def)) virtualInstrumentCount += 1;

    const ov = layoutOverrides?.symbolOverrides?.[c.instanceId];
    const rotRaw = ov ? ov.rotation : c.rotation;
    const rotation: 0 | 90 | 180 | 270 =
      rotRaw === 90 || rotRaw === 180 || rotRaw === 270 ? rotRaw : 0;
    const x = Math.round((ov ? ov.x : c.x) / 10) * 10;
    const y = Math.round((ov ? ov.y : c.y) / 10) * 10;
    const cleanLabel = escapeSvgLabel(c.label || def.shortLabel || 'U1', 20) || 'U1';
    if (cleanLabel !== c.label) normalizedLabels += 1;

    const syncedComp: PlacedComponent = {
      ...c,
      label: cleanLabel,
      x,
      y,
      rotation,
      params: { ...c.params },
      labelMeta: c.labelMeta ? { ...c.labelMeta } : undefined,
    };
    compById.set(syncedComp.instanceId, syncedComp);
    syncedComponents.push(syncedComp);
  }

  // 2) Reconciliar cables: eliminar cabos rotos/duplicados y re-anclar waypoints 2D
  let prunedDanglingWires = 0;
  let reconciledWaypoints = 0;
  const seenEdgeKeys = new Set<string>();
  let syncedWires: CircuitWire[] = [];

  for (const w of rawWires) {
    const c1 = compById.get(w.fromCompId);
    const c2 = compById.get(w.toCompId);
    const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
    const d2 = c2 ? catalogMap.get(c2.defId) : undefined;
    const hasPin1 = d1?.pins.some((p) => p.id === w.fromPinId);
    const hasPin2 = d2?.pins.some((p) => p.id === w.toPinId);
    if (!c1 || !c2 || !d1 || !d2 || !hasPin1 || !hasPin2) {
      prunedDanglingWires += 1;
      continue;
    }
    if (w.fromCompId === w.toCompId && w.fromPinId === w.toPinId) {
      prunedDanglingWires += 1;
      continue;
    }
    const edgeA = `${w.fromCompId}:${w.fromPinId}`;
    const edgeB = `${w.toCompId}:${w.toPinId}`;
    const edgeKey = edgeA < edgeB ? `${edgeA}__${edgeB}` : `${edgeB}__${edgeA}`;
    if (seenEdgeKeys.has(edgeKey)) {
      prunedDanglingWires += 1;
      continue;
    }
    seenEdgeKeys.add(edgeKey);

    const wp1 = getPlacedPinWorldPosition(c1, d1, w.fromPinId);
    const wp2 = getPlacedPinWorldPosition(c2, d2, w.toPinId);
    const overrideOffset = layoutOverrides?.wireMidOffsets?.[w.id];
    const mergedOffset = overrideOffset !== undefined ? overrideOffset : w.routeOffset;
    const rawWaypoints =
      layoutOverrides?.wireWaypoints?.[w.id] ?? (w as WireWithWaypoints).waypoints;

    let cleanWaypoints: Point2D[] | undefined;
    if (rawWaypoints && rawWaypoints.length >= 2) {
      const reanchored = reanchorOrthogonalWaypoints(rawWaypoints, wp1, wp2);
      if (reanchored) {
        cleanWaypoints = reanchored;
        reconciledWaypoints += 1;
      }
    }

    const syncedWire: WireWithWaypoints = {
      ...w,
      routeOffset: mergedOffset,
      waypoints: cleanWaypoints,
    };
    if (!cleanWaypoints) {
      delete syncedWire.waypoints;
    }
    syncedWires.push(syncedWire);
  }

  // 3) Podar nodos `conn_junction_node` huérfanos (<= 1 cable conectado)
  let cleaned = true;
  while (cleaned) {
    cleaned = false;
    const orphanIds = new Set<string>();
    for (const c of syncedComponents) {
      const def = catalogMap.get(c.defId);
      if (!def || def.symbolType !== 'junction') continue;
      const deg = syncedWires.filter(
        (w) => w.fromCompId === c.instanceId || w.toCompId === c.instanceId,
      ).length;
      if (deg <= 1) orphanIds.add(c.instanceId);
    }
    if (orphanIds.size > 0) {
      syncedComponents = syncedComponents.filter((c) => !orphanIds.has(c.instanceId));
      syncedWires = syncedWires.filter(
        (w) => !orphanIds.has(w.fromCompId) && !orphanIds.has(w.toCompId),
      );
      cleaned = true;
    }
  }

  // 4) Reconstruir el modelo técnico KiCad limpio (Union-Find + MST + 2D handles)
  const kicadModel = buildKiCadSchematicModel({
    components: syncedComponents,
    wires: syncedWires,
    catalogMap,
    projectName,
    boardName,
    authorName,
    titleBlock,
  });

  return {
    components: syncedComponents,
    wires: syncedWires,
    kicadModel,
    summary: {
      componentCount: syncedComponents.length,
      symbolCount: kicadModel.symbols.length,
      virtualInstrumentCount,
      wireCount: syncedWires.length,
      netCount: kicadModel.nets.length,
      prunedDanglingWires,
      reconciledWaypoints,
      normalizedLabels,
    },
  };
}

// =============================================================================
// ACTUALIZACIÓN RÁPIDA DE VALORES PASIVOS (R, C, L) Y FORMATO .MAGIA.JSON V2
// =============================================================================
export type PassiveComponentKind = 'resistor' | 'capacitor' | 'inductor';

/**
 * Actualiza el valor eléctrico y la unidad preferida de un componente pasivo (R, C o L)
 * sin mover su posición ni desconectar sus cables, propagándolo de inmediato al
 * Simulador (incluyendo bandas EIA en resistencias), al Esquemático KiCad, al BOM y a `.kicad_sch`.
 */
export function updatePassiveComponentValue(
  components: PlacedComponent[],
  instanceId: string,
  kind: PassiveComponentKind,
  numericValue: number,
  unit: ResistorUnit | CapacitorUnit | InductorUnit,
): PlacedComponent[] {
  const safeVal = Math.max(0.0001, Number.isFinite(numericValue) ? numericValue : 1);
  return components.map((c) => {
    if (c.instanceId !== instanceId) return c;
    const nextParams: Record<string, string | number | boolean> = { ...c.params, valueUnit: unit };
    if (kind === 'resistor') {
      nextParams.resistanceOhm = resistorValueToOhms(safeVal, unit as ResistorUnit);
    } else if (kind === 'capacitor') {
      nextParams.capacitanceUf = capacitorValueToUf(safeVal, unit as CapacitorUnit);
    } else {
      nextParams.inductanceMh = inductorValueToMh(safeVal, unit as InductorUnit);
    }
    const nextLabelMeta = c.labelMeta ? { ...c.labelMeta } : undefined;
    if (nextLabelMeta && 'customValue' in nextLabelMeta) {
      delete nextLabelMeta.customValue;
    }
    return {
      ...c,
      params: nextParams,
      labelMeta: nextLabelMeta,
    };
  });
}

export interface MagiaProjectFileV2 {
  format: 'MagIA-Control-Schematic';
  version: 2;
  name: string;
  savedAt: string;
  boardProfile: string;
  titleBlock: KiCadTitleBlock;
  components: PlacedComponent[];
  wires: WireWithWaypoints[];
  junctions: KiCadJunctionPoint[];
  pcbLayout?: PcbDocumentState;
}

/**
 * Serializa el diseño completo a formato estructurado `.magia.json` v2
 * preservando componentes, valores R/C/L, etiquetas movidas, cables estirados en X/Y, cajetín KiCad y diseño PCB.
 */
export function serializeMagiaProjectFile(params: {
  name: string;
  boardProfile: string;
  titleBlock: KiCadTitleBlock;
  components: PlacedComponent[];
  wires: CircuitWire[];
  catalogMap: Map<string, ElectronicComponentDef>;
  boardName?: string;
  pcbLayout?: PcbDocumentState;
}): string {
  const { name, boardProfile, titleBlock, components, wires, catalogMap, boardName, pcbLayout } = params;
  const cleanName = escapeSvgLabel(name || titleBlock.title || 'Proyecto MagIA-Control', 72) || 'Proyecto MagIA-Control';
  const model = buildKiCadSchematicModel({
    components,
    wires,
    catalogMap,
    projectName: cleanName,
    boardName: boardName || boardProfile,
    titleBlock,
  });

  const payload: MagiaProjectFileV2 = {
    format: 'MagIA-Control-Schematic',
    version: 2,
    name: cleanName,
    savedAt: new Date().toISOString(),
    boardProfile: escapeSvgLabel(boardProfile || 'arduino_uno', 48) || 'arduino_uno',
    titleBlock: {
      title: escapeSvgLabel(titleBlock.title || cleanName, 72) || cleanName,
      author: escapeSvgLabel(titleBlock.author || '', 48),
      company: escapeSvgLabel(titleBlock.company || 'Laboratorio de Electrónica - MagIA-Control', 72),
      rev: escapeSvgLabel(titleBlock.rev || 'Rev 1.0', 24) || 'Rev 1.0',
      date: escapeSvgLabel(titleBlock.date || new Date().toISOString().slice(0, 10), 20),
      comment: escapeSvgLabel(titleBlock.comment || '', 96),
    },
    components: components.map((c) => ({
      ...c,
      params: { ...c.params },
      labelMeta: c.labelMeta ? { ...c.labelMeta } : undefined,
    })),
    wires: wires.map((w) => {
      const wp = (w as WireWithWaypoints).waypoints;
      const copy: WireWithWaypoints = { ...w };
      if (Array.isArray(wp) && wp.length >= 2) {
        copy.waypoints = wp.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
      }
      return copy;
    }),
    junctions: model.junctions,
    ...(pcbLayout ? { pcbLayout } : {}),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Valida y deserializa un archivo `.magia.json` v2 cargado desde el PC local del usuario.
 */
export function parseMagiaProjectFile(
  rawJson: string,
): { ok: true; data: MagiaProjectFileV2 } | { ok: false; error: string } {
  try {
    if (!rawJson || typeof rawJson !== 'string') {
      return { ok: false, error: 'El archivo está vacío o no tiene contenido JSON válido.' };
    }
    const parsed = JSON.parse(rawJson) as Partial<MagiaProjectFileV2>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Estructura JSON inválida.' };
    }
    if (parsed.format !== 'MagIA-Control-Schematic') {
      return {
        ok: false,
        error: 'Formato no reconocido. Selecciona un archivo exportado por MagIA-Control (.magia.json).',
      };
    }
    if (parsed.version !== 2 && parsed.version !== (1 as unknown as 2)) {
      return { ok: false, error: `Versión de archivo no soportada: ${String(parsed.version)}.` };
    }
    if (!Array.isArray(parsed.components) || !Array.isArray(parsed.wires)) {
      return { ok: false, error: 'El archivo no contiene arreglos válidos de componentes y cables.' };
    }

    const components: PlacedComponent[] = [];
    for (const raw of parsed.components) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Partial<PlacedComponent>;
      if (typeof r.instanceId !== 'string' || typeof r.defId !== 'string') continue;
      const rot = r.rotation === 90 || r.rotation === 180 || r.rotation === 270 ? r.rotation : 0;
      const lm = r.labelMeta && typeof r.labelMeta === 'object' ? r.labelMeta : undefined;
      components.push({
        instanceId: escapeSvgLabel(r.instanceId, 64),
        defId: escapeSvgLabel(r.defId, 64),
        label: escapeSvgLabel(r.label || 'U1', 24) || 'U1',
        x: Number.isFinite(Number(r.x)) ? Math.round(Number(r.x)) : 100,
        y: Number.isFinite(Number(r.y)) ? Math.round(Number(r.y)) : 100,
        rotation: rot,
        params: r.params && typeof r.params === 'object' ? { ...r.params } : {},
        labelMeta: lm
          ? {
              customValue: typeof lm.customValue === 'string' ? escapeSvgLabel(lm.customValue, 48) : undefined,
              customName: typeof lm.customName === 'string' ? escapeSvgLabel(lm.customName, 48) : undefined,
              refOffset:
                lm.refOffset && Number.isFinite(Number(lm.refOffset.dx)) && Number.isFinite(Number(lm.refOffset.dy))
                  ? { dx: Math.round(Number(lm.refOffset.dx)), dy: Math.round(Number(lm.refOffset.dy)) }
                  : undefined,
              valueOffset:
                lm.valueOffset && Number.isFinite(Number(lm.valueOffset.dx)) && Number.isFinite(Number(lm.valueOffset.dy))
                  ? { dx: Math.round(Number(lm.valueOffset.dx)), dy: Math.round(Number(lm.valueOffset.dy)) }
                  : undefined,
              nameOffset:
                lm.nameOffset && Number.isFinite(Number(lm.nameOffset.dx)) && Number.isFinite(Number(lm.nameOffset.dy))
                  ? { dx: Math.round(Number(lm.nameOffset.dx)), dy: Math.round(Number(lm.nameOffset.dy)) }
                  : undefined,
              showReference: typeof lm.showReference === 'boolean' ? lm.showReference : undefined,
              showValue: typeof lm.showValue === 'boolean' ? lm.showValue : undefined,
              showName: typeof lm.showName === 'boolean' ? lm.showName : undefined,
            }
          : undefined,
      });
    }

    const wires: WireWithWaypoints[] = [];
    for (const raw of parsed.wires) {
      if (!raw || typeof raw !== 'object') continue;
      const w = raw as Partial<WireWithWaypoints>;
      if (
        typeof w.id !== 'string' ||
        typeof w.fromCompId !== 'string' ||
        typeof w.fromPinId !== 'string' ||
        typeof w.toCompId !== 'string' ||
        typeof w.toPinId !== 'string'
      ) {
        continue;
      }
      const nextW: WireWithWaypoints = {
        id: escapeSvgLabel(w.id, 64),
        fromCompId: escapeSvgLabel(w.fromCompId, 64),
        fromPinId: escapeSvgLabel(w.fromPinId, 32),
        toCompId: escapeSvgLabel(w.toCompId, 64),
        toPinId: escapeSvgLabel(w.toPinId, 32),
        color: typeof w.color === 'string' && w.color.startsWith('#') ? w.color.slice(0, 16) : '#008400',
        routeOffset: Number.isFinite(Number(w.routeOffset)) ? Math.round(Number(w.routeOffset)) : undefined,
      };
      if (Array.isArray(w.waypoints) && w.waypoints.length >= 2) {
        const cleanPts = w.waypoints
          .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
          .map((p) => ({ x: Math.round(Number(p.x)), y: Math.round(Number(p.y)) }));
        if (cleanPts.length >= 2) {
          nextW.waypoints = cleanPts;
        }
      }
      wires.push(nextW);
    }

    const defaultTb = createDefaultTitleBlock({
      projectName: typeof parsed.name === 'string' ? parsed.name : 'Proyecto MagIA-Control',
      boardName: typeof parsed.boardProfile === 'string' ? parsed.boardProfile : 'MagIA EDA',
    });
    const tb = parsed.titleBlock && typeof parsed.titleBlock === 'object' ? parsed.titleBlock : defaultTb;
    const junctions = Array.isArray(parsed.junctions) ? parsed.junctions : [];
    const pcbLayout = parsePcbDocumentState(parsed.pcbLayout) ?? undefined;

    return {
      ok: true,
      data: {
        format: 'MagIA-Control-Schematic',
        version: 2,
        name: escapeSvgLabel(parsed.name || tb.title || 'Proyecto Importado', 72) || 'Proyecto Importado',
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
        boardProfile: typeof parsed.boardProfile === 'string' ? escapeSvgLabel(parsed.boardProfile, 48) : 'arduino_uno',
        titleBlock: {
          title: escapeSvgLabel(tb.title ?? defaultTb.title, 72) || defaultTb.title,
          author: escapeSvgLabel(tb.author ?? defaultTb.author, 48),
          company: escapeSvgLabel(tb.company ?? defaultTb.company, 72),
          rev: escapeSvgLabel(tb.rev ?? defaultTb.rev, 24) || 'Rev 1.0',
          date: escapeSvgLabel(tb.date ?? defaultTb.date, 20) || defaultTb.date,
          comment: escapeSvgLabel(tb.comment ?? defaultTb.comment, 96),
        },
        components,
        wires,
        junctions,
        ...(pcbLayout ? { pcbLayout } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Error al leer .magia.json: ${err.message}` : 'Archivo JSON corrupto.',
    };
  }
}

// =============================================================================
// CONFIGURACIÓN CONDICIONAL DE BARRA DE 4 FILAS Y PEGADO EN COORDENADA EXACTA
// =============================================================================
export interface CanvasToolbarVisibility {
  showRunAndReset: boolean;
  showWireColorPalette: boolean;
  showKiCadTools: boolean;
  removedFromTopBar: readonly ['Copiar', 'Pegar', 'Rotar'];
}

/**
 * Resuelve la visibilidad condicional de controles de la Fila 3 y Fila 4 del lienzo:
 * - En modo `simulator`: muestra `Simular`, `Reset` y paleta `Color cables`, ocultando herramientas exclusivas KiCad.
 * - En modo `kicad`: oculta por completo `Simular` y `Reset`, mostrando las herramientas del plano esquemático.
 */
export function resolveCanvasToolbarConfig(
  viewMode: 'simulator' | 'kicad' | 'pcb',
): CanvasToolbarVisibility {
  const isSim = viewMode === 'simulator';
  return {
    showRunAndReset: isSim,
    showWireColorPalette: isSim,
    showKiCadTools: viewMode === 'kicad',
    removedFromTopBar: ['Copiar', 'Pegar', 'Rotar'],
  };
}

/**
 * Calcula el desplazamiento `(offsetX, offsetY)` para pegar el contenido del portapapeles
 * exactamente en la coordenada `targetPoint` donde el usuario hizo clic derecho sobre el lienzo.
 */
export function computePasteOffsetForTarget(
  clipboardComponents: PlacedComponent[],
  targetPoint: Point2D,
  snapEnabled = true,
  gridStep = 10,
): { offsetX: number; offsetY: number } {
  if (clipboardComponents.length === 0) return { offsetX: 20, offsetY: 20 };
  let minX = Infinity;
  let minY = Infinity;
  for (const c of clipboardComponents) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
  }
  const rawDx = targetPoint.x - minX;
  const rawDy = targetPoint.y - minY;
  return {
    offsetX: snapEnabled ? Math.round(rawDx / gridStep) * gridStep : Math.round(rawDx),
    offsetY: snapEnabled ? Math.round(rawDy / gridStep) * gridStep : Math.round(rawDy),
  };
}

// =============================================================================
// CONSOLA SERIAL UART CONDICIONAL (SOLO SIMULADOR + MCU) Y NIVEL LÓGICO 3.3V/5V
// =============================================================================
export type SerialBaudRate = 9600 | 19200 | 38400 | 57600 | 115200;
export type SerialLineEnding = 'nl' | 'cr' | 'crlf' | 'none';
export type McuLogicVoltage = 3.3 | 5;

export const SERIAL_BAUD_RATES: readonly SerialBaudRate[] = [9600, 19200, 38400, 57600, 115200];

export interface McuUartPortInfo {
  instanceId: string;
  label: string;
  portLabel: string;
  mcuName: string;
  voltageV: McuLogicVoltage;
}

export interface SerialConsoleEntry {
  id: string;
  direction: 'rx' | 'tx' | 'sys';
  portId: string;
  text: string;
  bytes: number[];
  timestamp: string;
}

const MCU_FAMILY_REGEX = /(esp32|esp8266|arduino|stm32|bluepill|pic16|pic18|avr|atmega|attiny|8051|at89)/i;

/**
 * Determina si un componente del catálogo corresponde a un microcontrolador programable.
 */
export function isMicrocontrollerComponent(def: ElectronicComponentDef | undefined): boolean {
  if (!def) return false;
  if (def.category === 'MCU' || def.symbolType === 'mcu') return true;
  return MCU_FAMILY_REGEX.test(`${def.id} ${def.name} ${def.shortLabel}`);
}

/**
 * Determina si la Consola Serial UART debe mostrarse en la columna derecha:
 * ÚNICAMENTE en modo `simulator` Y cuando existe al menos un microcontrolador en el lienzo.
 */
export function shouldShowSerialConsole(
  viewMode: 'simulator' | 'kicad' | 'pcb',
  components: PlacedComponent[],
  catalogMap: Map<string, ElectronicComponentDef>,
): boolean {
  if (viewMode !== 'simulator') return false;
  return components.some((c) => isMicrocontrollerComponent(catalogMap.get(c.defId)));
}

/**
 * Lista los puertos UART virtuales disponibles según los microcontroladores presentes en el lienzo.
 */
export function listMicrocontrollerUartPorts(
  components: PlacedComponent[],
  catalogMap: Map<string, ElectronicComponentDef>,
): McuUartPortInfo[] {
  const ports: McuUartPortInfo[] = [];
  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!isMicrocontrollerComponent(def)) continue;
    const rawV = Number(c.params.voltageV ?? def!.defaultParams.voltageV ?? 3.3);
    const voltageV: McuLogicVoltage = rawV >= 4.2 ? 5 : 3.3;
    ports.push({
      instanceId: c.instanceId,
      label: c.label,
      portLabel: `${c.label} - UART0 (${def!.shortLabel})`,
      mcuName: def!.shortLabel,
      voltageV,
    });
  }
  return ports;
}

/**
 * Codifica un mensaje de texto saliente (`TX`) añadiendo el fin de línea (`EOL`) elegido
 * y devolviendo tanto el texto como los bytes crudos y la cadena hexadecimal.
 */
export function encodeSerialTxPayload(
  message: string,
  eol: SerialLineEnding,
): { rawText: string; bytes: number[]; hex: string } {
  const suffix = eol === 'nl' ? '\n' : eol === 'cr' ? '\r' : eol === 'crlf' ? '\r\n' : '';
  const rawText = `${message}${suffix}`;
  const bytes: number[] = [];
  for (let i = 0; i < rawText.length; i++) {
    bytes.push(rawText.charCodeAt(i) & 0xff);
  }
  const hex = bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  return { rawText, bytes, hex };
}

/**
 * Inyecta bytes `TX` en el buffer `RX` (`Serial.available()`) del microcontrolador destino.
 */
export function enqueueMcuUartRxBytes(
  rxBuffers: Record<string, number[]>,
  mcuId: string,
  bytes: number[],
): Record<string, number[]> {
  const prev = rxBuffers[mcuId] || [];
  return {
    ...rxBuffers,
    [mcuId]: [...prev, ...bytes].slice(-512),
  };
}

/**
 * Devuelve la cantidad de bytes pendientes en el buffer `RX` (`Serial.available()`) de un MCU.
 */
export function getMcuSerialAvailable(
  rxBuffers: Record<string, number[]>,
  mcuId: string,
): number {
  return (rxBuffers[mcuId] || []).length;
}

/**
 * Consume una línea del buffer `RX` de un MCU (como `Serial.readStringUntil('\n')`).
 */
export function consumeMcuUartRxBuffer(
  rxBuffers: Record<string, number[]>,
  mcuId: string,
): { consumedText: string; consumedBytes: number[]; nextBuffers: Record<string, number[]> } {
  const queue = rxBuffers[mcuId] || [];
  if (queue.length === 0) {
    return { consumedText: '', consumedBytes: [], nextBuffers: rxBuffers };
  }
  const consumedBytes = [...queue];
  const consumedText = consumedBytes.map((b) => String.fromCharCode(b)).join('');
  return {
    consumedText,
    consumedBytes,
    nextBuffers: {
      ...rxBuffers,
      [mcuId]: [],
    },
  };
}

/**
 * Formatea una entrada de la Consola Serial en modo ASCII o HEX, con o sin marca de tiempo.
 */
export function formatSerialEntryDisplay(
  entry: SerialConsoleEntry,
  displayMode: 'ascii' | 'hex',
  showTimestamps: boolean,
): string {
  const tsPrefix = showTimestamps ? `[${entry.timestamp}] ` : '';
  const dirTag = entry.direction === 'tx' ? 'TX → ' : entry.direction === 'rx' ? 'RX ← ' : '';
  if (displayMode === 'hex' && entry.bytes.length > 0) {
    const hex = entry.bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
    return `${tsPrefix}${dirTag}${hex}`;
  }
  return `${tsPrefix}${dirTag}${entry.text}`;
}

/**
 * Indica si un componente acepta el selector estricto de nivel lógico (`3.3 V` vs `5 V`):
 * Microcontroladores y módulos/CI digitales con alimentación lógica.
 */
export function isLogicVoltageSelectableDef(def: ElectronicComponentDef | undefined): boolean {
  if (!def) return false;
  if (isMicrocontrollerComponent(def)) return true;
  if (def.category === 'DIGITAL_IC' || def.category === 'SENSORS') return true;
  if (
    def.category === 'DISPLAYS' &&
    def.symbolType !== 'led' &&
    def.symbolType !== 'led_rgb' &&
    def.symbolType !== 'seven_seg'
  ) {
    return true;
  }
  return false;
}

/**
 * Aplica estrictamente el nivel lógico de operación (`3.3 V` o `5 V`) a un MCU o módulo,
 * afectando directamente los pines `VCC` y salidas `HIGH` del motor de simulación.
 */
export function setMcuLogicVoltage(
  components: PlacedComponent[],
  instanceId: string,
  logicVoltageV: McuLogicVoltage,
): PlacedComponent[] {
  const strictV: McuLogicVoltage = logicVoltageV === 5 ? 5 : 3.3;
  return components.map((c) =>
    c.instanceId === instanceId
      ? {
          ...c,
          params: {
            ...c.params,
            voltageV: strictV,
          },
        }
      : c,
  );
}

/**
 * Resuelve el voltaje lógico estricto (`3.3 V` o `5 V`) de un MCU o módulo digital
 * y calcula el voltaje exacto en salidas digitales `HIGH` (`3.30 V` o `5.00 V`) y pines `VCC/3V3/5V`.
 */
export function resolveStrictLogicVoltage(
  comp: PlacedComponent,
  def: ElectronicComponentDef | undefined,
): McuLogicVoltage {
  const rawV = Number(comp.params.voltageV ?? def?.defaultParams.voltageV ?? 3.3);
  return Math.abs(rawV - 5) < Math.abs(rawV - 3.3) ? 5 : 3.3;
}

export function computeMcuDigitalOutputVoltage(
  comp: PlacedComponent,
  def: ElectronicComponentDef | undefined,
  isHigh: boolean,
  running = true,
  pwmDuty01 = 1,
): number {
  if (!running || !isHigh) return 0;
  const logicV = resolveStrictLogicVoltage(comp, def);
  const clampedDuty = Math.max(0, Math.min(1, pwmDuty01));
  return Number((logicV * clampedDuty).toFixed(2));
}

export function computeMcuPowerPinVoltage(
  comp: PlacedComponent,
  def: ElectronicComponentDef | undefined,
  pinLabel: string,
  running = true,
): number {
  if (!running) return 0;
  const logicV = resolveStrictLogicVoltage(comp, def);
  if (/vin/i.test(pinLabel)) return 5.0;
  if (/5v/i.test(pinLabel)) return comp.params.voltageV !== undefined ? logicV : 5.0;
  return logicV;
}
