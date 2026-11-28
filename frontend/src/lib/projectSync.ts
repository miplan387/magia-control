import { findBoardPin, getBoardProfile, isValidBoardProfileId } from './boardProfiles';
import type { BoardProfile, BoardProfileId } from './boardProfiles';
import {
  buildBoardSchematicTemplate,
  getHardwareModuleByType,
} from './hardwareModules';
import type { PinUsage } from './ideValidator';
import type { BoardType } from './api';

export interface SchematicPinRef {
  id: string;
  label: string;
  dx: number;
  dy: number;
}

export interface SchematicCompRef {
  id: string;
  type: string;
  label: string;
  value?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
  autoSynced?: boolean;
  boardProfileId?: BoardProfileId;
  hasIntegratedOled?: boolean;
  pins?: SchematicPinRef[];
}

export interface SchematicWireRef {
  id: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  color: string;
  autoSynced?: boolean;
}

export interface SchematicMeta {
  boardProfileId?: BoardProfileId;
  syncedAt?: string;
}

export interface SchematicPayload {
  components?: SchematicCompRef[];
  wires?: SchematicWireRef[];
  meta?: SchematicMeta;
}

export interface ProjectIdeMeta {
  boardProfileId?: BoardProfileId;
  language?: 'arduino' | 'micropython';
}

export interface DetectedPinConnection {
  mcuLabel: string;
  mcuPinId: string;
  mcuPinLabel: string;
  gpioNumber: number | null;
  gpioRaw: string | null;
  targetCompId: string;
  targetType: string;
  targetLabel: string;
  targetPinId: string;
  wireColor: string;
}

const LEGACY_MCU_TYPES = new Set(['esp32', 'arduino', 'stm32']);
const PASSIVE_BRIDGE_TYPES = new Set(['resistor']);

export function isMcuComponentType(type: string): boolean {
  return LEGACY_MCU_TYPES.has(type) || type.startsWith('board:');
}

function parseGpioRaw(pinLabel: string, pinId: string): string | null {
  if (pinId.startsWith('gpio_')) {
    return pinId.slice(5).toUpperCase();
  }
  const combined = `${pinLabel} ${pinId}`.toUpperCase();
  const named = combined.match(/\b(PC\d+|PA\d+|PB\d+|A\d+)\b/);
  if (named) return named[1];
  const dMatch = combined.match(/\b(?:D|GPIO|G)(\d+)\b/);
  if (dMatch) return dMatch[1];
  const raw = combined.match(/\b(\d+)\b/);
  return raw ? raw[1] : null;
}

function parseGpioNumber(pinLabel: string, pinId: string): number | null {
  const raw = parseGpioRaw(pinLabel, pinId);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

/**
 * Lee metadatos aditivos (boardProfileId y language) desde blocksData.__meta o schematicData.meta
 * sin romper la estructura JSON estándar de Blockly ni el esquema Prisma.
 */
export function readProjectIdeMeta(
  blocksData: unknown,
  schematicData: unknown,
  fallbackBoardType?: BoardType | null,
  adminDefaultProfile?: string | null,
): { boardProfileId: BoardProfileId; language: 'arduino' | 'micropython' } {
  let metaBoard: string | undefined;
  let metaLang: 'arduino' | 'micropython' = 'arduino';

  if (blocksData && typeof blocksData === 'object') {
    const meta = (blocksData as Record<string, unknown>).__meta as ProjectIdeMeta | undefined;
    if (meta && typeof meta === 'object') {
      if (isValidBoardProfileId(meta.boardProfileId)) metaBoard = meta.boardProfileId;
      if (meta.language === 'arduino' || meta.language === 'micropython') metaLang = meta.language;
    }
  }

  if (!metaBoard && schematicData && typeof schematicData === 'object') {
    const meta = (schematicData as SchematicPayload).meta;
    if (meta && isValidBoardProfileId(meta.boardProfileId)) {
      metaBoard = meta.boardProfileId;
    }
  }

  const profile = getBoardProfile(metaBoard, fallbackBoardType, adminDefaultProfile);
  return {
    boardProfileId: profile.id,
    language: metaLang,
  };
}

/**
 * Separa el estado puro de Blockly (sin __meta) antes de llamar a Blockly.serialization.workspaces.load().
 */
export function stripMetaFromBlocksData(blocksData: unknown): Record<string, unknown> | null {
  if (!blocksData || typeof blocksData !== 'object') return null;
  const copy = { ...(blocksData as Record<string, unknown>) };
  delete copy.__meta;
  return Object.keys(copy).length > 0 ? copy : null;
}

/**
 * Adjunta metadatos __meta de forma segura para persistencia en Project.blocksData.
 */
export function attachMetaToBlocksData(
  blocksJson: Record<string, unknown>,
  meta: ProjectIdeMeta,
): Record<string, unknown> {
  return {
    ...blocksJson,
    __meta: {
      boardProfileId: meta.boardProfileId,
      language: meta.language,
    },
  };
}

/**
 * Recorre el grafo del esquemático SVG y resuelve qué pines del microcontrolador
 * están conectados a cada actuador o sensor (incluso atravesando resistencias en serie).
 */
export function extractSchematicConnections(schematicData: unknown): DetectedPinConnection[] {
  if (!schematicData || typeof schematicData !== 'object') return [];
  const data = schematicData as SchematicPayload;
  const components = Array.isArray(data.components) ? data.components : [];
  const wires = Array.isArray(data.wires) ? data.wires : [];

  if (components.length === 0 || wires.length === 0) return [];

  const compMap = new Map<string, SchematicCompRef>();
  components.forEach((c) => compMap.set(c.id, c));

  const adj = new Map<
    string,
    Array<{ wire: SchematicWireRef; otherCompId: string; myPinId: string; otherPinId: string }>
  >();
  for (const w of wires) {
    if (!adj.has(w.fromCompId)) adj.set(w.fromCompId, []);
    if (!adj.has(w.toCompId)) adj.set(w.toCompId, []);
    adj.get(w.fromCompId)!.push({
      wire: w,
      otherCompId: w.toCompId,
      myPinId: w.fromPinId,
      otherPinId: w.toPinId,
    });
    adj.get(w.toCompId)!.push({
      wire: w,
      otherCompId: w.fromCompId,
      myPinId: w.toPinId,
      otherPinId: w.fromPinId,
    });
  }

  const results: DetectedPinConnection[] = [];
  const seen = new Set<string>();

  for (const comp of components) {
    if (!isMcuComponentType(comp.type)) continue;
    const mcuEdges = adj.get(comp.id) || [];

    for (const edge of mcuEdges) {
      const mcuPin = comp.pins?.find((p) => p.id === edge.myPinId);
      const pinLabel = mcuPin?.label || edge.myPinId.toUpperCase();
      if (['3.3V', '5V', 'GND', '3V3', 'VIN', 'VIN 5V', 'EN'].includes(pinLabel.toUpperCase())) {
        continue;
      }

      let target = compMap.get(edge.otherCompId);
      let targetPinId = edge.otherPinId;

      if (target && PASSIVE_BRIDGE_TYPES.has(target.type)) {
        const nextEdges = (adj.get(target.id) || []).filter(
          (e) =>
            e.otherCompId !== comp.id &&
            !isMcuComponentType(compMap.get(e.otherCompId)?.type || ''),
        );
        if (nextEdges.length > 0) {
          const hop = nextEdges[0];
          const hopTarget = compMap.get(hop.otherCompId);
          if (hopTarget) {
            target = hopTarget;
            targetPinId = hop.otherPinId;
          }
        }
      }

      if (!target || isMcuComponentType(target.type) || target.type === 'gnd' || target.type === 'power') {
        continue;
      }

      const key = `${comp.id}:${edge.myPinId}:${target.id}:${targetPinId}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        mcuLabel: comp.label,
        mcuPinId: edge.myPinId,
        mcuPinLabel: pinLabel,
        gpioNumber: parseGpioNumber(pinLabel, edge.myPinId),
        gpioRaw: parseGpioRaw(pinLabel, edge.myPinId),
        targetCompId: target.id,
        targetType: target.type,
        targetLabel: target.label,
        targetPinId,
        wireColor: edge.wire.color || '#00D4FF',
      });
    }
  }

  return results;
}

/**
 * Genera un resumen conciso del esquemático para contexto de MagIA IA y el Simulador.
 */
export function buildSchematicSummary(schematicData: unknown): string {
  if (!schematicData || typeof schematicData !== 'object') return '';
  const data = schematicData as SchematicPayload;
  const components = Array.isArray(data.components) ? data.components : [];
  if (components.length === 0) return '';

  const compNames = components.map((c) => `${c.label}${c.value ? ` (${c.value})` : ''}`).join(', ');
  const conns = extractSchematicConnections(schematicData);
  const connText = conns.length
    ? conns.map((c) => `${c.mcuPinLabel}->${c.targetLabel}[${c.targetPinId}]`).join('; ')
    : 'sin cables de señal aún';

  return `Componentes: ${compNames}. Conexiones detectadas: ${connText}.`;
}

/**
 * Clona una plantilla Blockly y reemplaza pines por defecto con los pines reales detectados en el esquemático.
 * Corregido para usar los prefijos reales magia_* (y compatibilidad con cm_*).
 */
export function applySchematicPinsToBlocklyState(
  state: Record<string, unknown>,
  connections: DetectedPinConnection[],
): Record<string, unknown> {
  if (connections.length === 0) return state;

  const cloned = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
  const findPin = (predicate: (c: DetectedPinConnection) => boolean): string | null => {
    const match = connections.find((c) => predicate(c) && (c.gpioRaw || c.gpioNumber !== null));
    if (!match) return null;
    return match.gpioRaw || (match.gpioNumber !== null ? String(match.gpioNumber) : null);
  };

  const ledPin = findPin((c) => c.targetType === 'led');
  const servoPin = findPin((c) => c.targetType === 'servo');
  const trigPin = findPin(
    (c) => c.targetType === 'ultrasonic' && c.targetPinId.toLowerCase() === 'trig',
  );
  const echoPin = findPin(
    (c) => c.targetType === 'ultrasonic' && c.targetPinId.toLowerCase() === 'echo',
  );
  const btnPin = findPin((c) => c.targetType === 'button');
  const dhtPin = findPin((c) => c.targetType === 'dht');
  const pirPin = findPin((c) => c.targetType === 'pir');
  const ldrPin = findPin((c) => c.targetType === 'ldr');
  const relayPin = findPin((c) => c.targetType === 'relay');
  const buzzerPin = findPin((c) => c.targetType === 'buzzer');
  const potPin = findPin((c) => c.targetType === 'potentiometer');
  const in1Pin = findPin((c) => c.targetType === 'l298n' && c.targetPinId.toLowerCase() === 'in1');
  const in2Pin = findPin((c) => c.targetType === 'l298n' && c.targetPinId.toLowerCase() === 'in2');

  const patchNode = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;

    if (typeof obj.type === 'string' && obj.fields && typeof obj.fields === 'object') {
      const fields = obj.fields as Record<string, unknown>;
      const t = obj.type;

      if (
        (t === 'magia_digital_write' ||
          t === 'magia_pin_mode' ||
          t === 'magia_analog_write' ||
          t === 'cm_digital_write' ||
          t === 'cm_pin_mode' ||
          t === 'cm_pwm_write') &&
        ledPin
      ) {
        fields.PIN = ledPin;
      }
      if ((t === 'magia_servo_write' || t === 'cm_servo_write') && servoPin) {
        fields.PIN = servoPin;
      }
      if ((t === 'magia_digital_read' || t === 'magia_button_read' || t === 'cm_digital_read') && btnPin) {
        fields.PIN = btnPin;
      }
      if (t === 'magia_ultrasonic_read' || t === 'cm_read_ultrasonic') {
        if (trigPin) fields.TRIG = trigPin;
        if (echoPin) fields.ECHO = echoPin;
      }
      if (t === 'magia_dht_read' && dhtPin) fields.PIN = dhtPin;
      if (t === 'magia_pir_read' && pirPin) fields.PIN = pirPin;
      if (t === 'magia_ldr_read' && ldrPin) fields.PIN = ldrPin;
      if (t === 'magia_relay_write' && relayPin) fields.PIN = relayPin;
      if (t === 'magia_buzzer_tone' && buzzerPin) fields.PIN = buzzerPin;
      if ((t === 'magia_pot_read' || t === 'magia_analog_read') && potPin) fields.PIN = potPin;
      if (t === 'magia_l298n_motor') {
        if (in1Pin) fields.IN1 = in1Pin;
        if (in2Pin) fields.IN2 = in2Pin;
      }
    }

    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) {
        val.forEach(patchNode);
      } else if (val && typeof val === 'object') {
        patchNode(val);
      }
    }
  };

  patchNode(cloned);
  return cloned;
}

/**
 * Construye un esquemático base coherente con el perfil de placa seleccionado.
 */
export function buildDefaultSchematicForBoard(profile: BoardProfile): SchematicPayload {
  const mcuTpl = buildBoardSchematicTemplate(profile);
  const mcuId = `comp-mcu-${profile.id}`;
  const mcuComp: SchematicCompRef = {
    id: mcuId,
    type: mcuTpl.type,
    boardProfileId: profile.id,
    hasIntegratedOled: mcuTpl.hasIntegratedOled,
    label: mcuTpl.label,
    value: mcuTpl.defaultValue,
    x: 60,
    y: 40,
    width: mcuTpl.width,
    height: mcuTpl.height,
    color: mcuTpl.color,
    pins: mcuTpl.pins,
    autoSynced: true,
  };

  const resTpl = getHardwareModuleByType('resistor')!;
  const ledTpl = getHardwareModuleByType('led')!;
  const safePin =
    profile.pins.find(
      (p) =>
        p.capabilities.includes('digital') &&
        !p.inputOnly &&
        !p.reservedBy &&
        !p.strapping &&
        p.side === 'right',
    ) || profile.pins.find((p) => p.capabilities.includes('digital') && !p.inputOnly);

  const mcuPinId = safePin ? `gpio_${safePin.gpio.toLowerCase()}` : mcuTpl.pins[0]?.id || 'gpio_2';

  const resComp: SchematicCompRef = {
    id: 'comp-sync-res-led',
    type: 'resistor',
    label: 'R1',
    value: '220 Ω',
    x: 340,
    y: 120,
    width: resTpl.width,
    height: resTpl.height,
    color: resTpl.color,
    pins: resTpl.pins,
    autoSynced: true,
  };

  const ledComp: SchematicCompRef = {
    id: 'comp-sync-led',
    type: 'led',
    label: 'LED1',
    value: 'Cian 5mm',
    x: 520,
    y: 116,
    width: ledTpl.width,
    height: ledTpl.height,
    color: ledTpl.color,
    pins: ledTpl.pins,
    autoSynced: true,
  };

  return {
    components: [mcuComp, resComp, ledComp],
    wires: [
      {
        id: 'wire-sync-mcu-res',
        fromCompId: mcuId,
        fromPinId: mcuPinId,
        toCompId: resComp.id,
        toPinId: 'p1',
        color: '#00D4FF',
        autoSynced: true,
      },
      {
        id: 'wire-sync-res-led',
        fromCompId: resComp.id,
        fromPinId: 'p2',
        toCompId: ledComp.id,
        toPinId: 'anode',
        color: '#F59E0B',
        autoSynced: true,
      },
    ],
    meta: {
      boardProfileId: profile.id,
      syncedAt: new Date().toISOString(),
    },
  };
}

/**
 * Sincroniza de forma inteligente la placa seleccionada y los módulos activos en el
 * Editor de Bloques hacia el lienzo de Esquemáticos, conservando los componentes manuales.
 */
export function reconcileBlocksToSchematic(
  usages: PinUsage[],
  activeModuleTypes: string[],
  profile: BoardProfile,
  currentSchematic?: SchematicPayload | null,
): SchematicPayload {
  const existingComps = Array.isArray(currentSchematic?.components)
    ? currentSchematic!.components!
    : [];
  const existingWires = Array.isArray(currentSchematic?.wires) ? currentSchematic!.wires! : [];

  // Conservar componentes manuales del usuario (excepto el MCU previo si cambió de placa)
  const manualComps = existingComps.filter(
    (c) => !c.autoSynced && !isMcuComponentType(c.type),
  );
  const manualCompIds = new Set(manualComps.map((c) => c.id));

  // Actualizar o crear el MCU principal para la placa seleccionada
  const prevMcu = existingComps.find((c) => isMcuComponentType(c.type));
  const mcuTpl = buildBoardSchematicTemplate(profile);
  const mcuId = prevMcu && prevMcu.type === mcuTpl.type ? prevMcu.id : `comp-mcu-${profile.id}`;

  const mcuComp: SchematicCompRef = {
    id: mcuId,
    type: mcuTpl.type,
    boardProfileId: profile.id,
    hasIntegratedOled: mcuTpl.hasIntegratedOled,
    label: mcuTpl.label,
    value: mcuTpl.defaultValue,
    x: prevMcu?.x ?? 60,
    y: prevMcu?.y ?? 40,
    width: mcuTpl.width,
    height: mcuTpl.height,
    color: mcuTpl.color,
    pins: mcuTpl.pins,
    autoSynced: true,
  };

  // Mantener cables manuales cuyos extremos sigan existiendo
  const keptManualWires = existingWires.filter((w) => {
    if (w.autoSynced) return false;
    const validFrom = w.fromCompId === mcuId || manualCompIds.has(w.fromCompId);
    const validTo = w.toCompId === mcuId || manualCompIds.has(w.toCompId);
    return validFrom && validTo;
  });

  const syncedComps: SchematicCompRef[] = [mcuComp, ...manualComps];
  const syncedWires: SchematicWireRef[] = [...keptManualWires];

  const resolveMcuPinId = (gpio: string): string | null => {
    const pinDef = findBoardPin(profile, gpio);
    if (!pinDef) return null;
    const targetId = `gpio_${pinDef.gpio.toLowerCase()}`;
    return mcuComp.pins?.some((p) => p.id === targetId) ? targetId : null;
  };

  const modulesToPlace = activeModuleTypes.filter((mType) => {
    if (mType === 'oled_ssd1306' && profile.hasIntegratedOled) return false;
    return !manualComps.some((mc) => mc.type === mType);
  });

  let slotIndex = 0;
  for (const modType of modulesToPlace) {
    const modDef = getHardwareModuleByType(modType);
    if (!modDef) continue;

    const col = slotIndex % 2;
    const row = Math.floor(slotIndex / 2);
    const compX = 360 + col * 240;
    const compY = 48 + row * 124;
    slotIndex++;

    const compId = `comp-sync-${modDef.type}`;
    const modComp: SchematicCompRef = {
      id: compId,
      type: modDef.type,
      label: modDef.shortLabel,
      value: modDef.defaultValue,
      x: compX,
      y: compY,
      width: modDef.width,
      height: modDef.height,
      color: modDef.color,
      pins: modDef.pins.map((p) => ({ id: p.id, label: p.label, dx: p.dx, dy: p.dy })),
      autoSynced: true,
    };
    syncedComps.push(modComp);

    const modUsages = usages.filter((u) => u.moduleType === modType);

    // Conectar señales del módulo hacia los pines reales del MCU
    if (modType === 'led') {
      const ledUsage = modUsages[0];
      const mcuPinId = ledUsage ? resolveMcuPinId(ledUsage.gpio) : null;
      const resTpl = getHardwareModuleByType('resistor')!;
      if (mcuPinId && resTpl) {
        const resId = `comp-sync-res-${compId}`;
        syncedComps.push({
          id: resId,
          type: 'resistor',
          label: 'R1',
          value: '220 Ω',
          x: Math.max(260, compX - 110),
          y: compY + 6,
          width: resTpl.width,
          height: resTpl.height,
          color: resTpl.color,
          pins: resTpl.pins.map((p) => ({ id: p.id, label: p.label, dx: p.dx, dy: p.dy })),
          autoSynced: true,
        });
        syncedWires.push(
          {
            id: `wire-sync-${mcuPinId}-${resId}`,
            fromCompId: mcuId,
            fromPinId: mcuPinId,
            toCompId: resId,
            toPinId: 'p1',
            color: '#00D4FF',
            autoSynced: true,
          },
          {
            id: `wire-sync-${resId}-${compId}`,
            fromCompId: resId,
            fromPinId: 'p2',
            toCompId: compId,
            toPinId: 'anode',
            color: '#F59E0B',
            autoSynced: true,
          },
        );
      }
      continue;
    }

    if (modType === 'ultrasonic') {
      const trigU = modUsages.find((u) => u.role === 'ultrasonic_trig');
      const echoU = modUsages.find((u) => u.role === 'ultrasonic_echo');
      const trigPinId = trigU ? resolveMcuPinId(trigU.gpio) : null;
      const echoPinId = echoU ? resolveMcuPinId(echoU.gpio) : null;
      if (trigPinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-trig`,
          fromCompId: mcuId,
          fromPinId: trigPinId,
          toCompId: compId,
          toPinId: 'trig',
          color: '#00D4FF',
          autoSynced: true,
        });
      }
      if (echoPinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-echo`,
          fromCompId: mcuId,
          fromPinId: echoPinId,
          toCompId: compId,
          toPinId: 'echo',
          color: '#14B8A6',
          autoSynced: true,
        });
      }
      continue;
    }

    if (modType === 'l298n') {
      const in1U = modUsages.find((u) => u.role === 'motor_in1');
      const in2U = modUsages.find((u) => u.role === 'motor_in2');
      const in1PinId = in1U ? resolveMcuPinId(in1U.gpio) : null;
      const in2PinId = in2U ? resolveMcuPinId(in2U.gpio) : null;
      if (in1PinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-in1`,
          fromCompId: mcuId,
          fromPinId: in1PinId,
          toCompId: compId,
          toPinId: 'in1',
          color: '#F59E0B',
          autoSynced: true,
        });
      }
      if (in2PinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-in2`,
          fromCompId: mcuId,
          fromPinId: in2PinId,
          toCompId: compId,
          toPinId: 'in2',
          color: '#EF4444',
          autoSynced: true,
        });
      }
      continue;
    }

    if (modType === 'oled_ssd1306' || modType === 'bme280' || modType === 'lcd_i2c') {
      const sdaPinId = resolveMcuPinId(profile.i2cDefault.sda);
      const sclPinId = resolveMcuPinId(profile.i2cDefault.scl);
      if (sdaPinId && modDef.pins.some((p) => p.id === 'sda')) {
        syncedWires.push({
          id: `wire-sync-${compId}-sda`,
          fromCompId: mcuId,
          fromPinId: sdaPinId,
          toCompId: compId,
          toPinId: 'sda',
          color: '#FF00E5',
          autoSynced: true,
        });
      }
      if (sclPinId && modDef.pins.some((p) => p.id === 'scl')) {
        syncedWires.push({
          id: `wire-sync-${compId}-scl`,
          fromCompId: mcuId,
          fromPinId: sclPinId,
          toCompId: compId,
          toPinId: 'scl',
          color: '#00F5D4',
          autoSynced: true,
        });
      }
      continue;
    }

    if (modType === 'a4988') {
      const stepU = modUsages.find((u) => u.role === 'motor_in1');
      const dirU = modUsages.find((u) => u.role === 'motor_in2');
      const stepPinId = stepU ? resolveMcuPinId(stepU.gpio) : null;
      const dirPinId = dirU ? resolveMcuPinId(dirU.gpio) : null;
      if (stepPinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-step`,
          fromCompId: mcuId,
          fromPinId: stepPinId,
          toCompId: compId,
          toPinId: 'step',
          color: '#F59E0B',
          autoSynced: true,
        });
      }
      if (dirPinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-dir`,
          fromCompId: mcuId,
          fromPinId: dirPinId,
          toCompId: compId,
          toPinId: 'dir',
          color: '#EF4444',
          autoSynced: true,
        });
      }
      continue;
    }

    if (modType === 'dfplayer_mini') {
      const rxU = modUsages.find((u) => u.label === 'DFPlayer RX');
      const txU = modUsages.find((u) => u.label === 'DFPlayer TX');
      const rxPinId = rxU ? resolveMcuPinId(rxU.gpio) : null;
      const txPinId = txU ? resolveMcuPinId(txU.gpio) : null;
      if (rxPinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-rx`,
          fromCompId: mcuId,
          fromPinId: rxPinId,
          toCompId: compId,
          toPinId: 'rx',
          color: '#38BDF8',
          autoSynced: true,
        });
      }
      if (txPinId) {
        syncedWires.push({
          id: `wire-sync-${compId}-tx`,
          fromCompId: mcuId,
          fromPinId: txPinId,
          toCompId: compId,
          toPinId: 'tx',
          color: '#EC4899',
          autoSynced: true,
        });
      }
      continue;
    }

    // Resto de módulos de 1 pin de señal (DHT, PIR, LDR, Servo, Relay, Buzzer, Button, Pot)
    const primaryUsage = modUsages[0];
    const mcuPinId = primaryUsage ? resolveMcuPinId(primaryUsage.gpio) : null;
    const signalPin = modDef.pins.find((p) =>
      ['signal', 'pwm', 'analog'].includes(p.role),
    );
    if (mcuPinId && signalPin) {
      syncedWires.push({
        id: `wire-sync-${compId}-${signalPin.id}`,
        fromCompId: mcuId,
        fromPinId: mcuPinId,
        toCompId: compId,
        toPinId: signalPin.id,
        color: modDef.color,
        autoSynced: true,
      });
    }
  }

  return {
    components: syncedComps,
    wires: syncedWires,
    meta: {
      boardProfileId: profile.id,
      syncedAt: new Date().toISOString(),
    },
  };
}

/**
 * Detecta componentes cableados en el esquemático que aún no tienen bloques activos en el Editor de Bloques.
 */
export function findUnmappedSchematicModules(
  schematicData: unknown,
  activeBlockModuleTypes: string[],
): DetectedPinConnection[] {
  const conns = extractSchematicConnections(schematicData);
  if (conns.length === 0) return [];
  const activeSet = new Set(activeBlockModuleTypes);
  const seenTypes = new Set<string>();
  const unmapped: DetectedPinConnection[] = [];
  for (const conn of conns) {
    if (activeSet.has(conn.targetType)) continue;
    if (seenTypes.has(conn.targetType)) continue;
    seenTypes.add(conn.targetType);
    unmapped.push(conn);
  }
  return unmapped;
}

/**
 * Genera un workspace Blockly inicial (Setup + Loop + Serial + bloques preconfigurados)
 * usando los pines EXACTOS cableados en el Esquemático del proyecto.
 */
export function generateStarterBlocksFromSchematic(
  schematicData: unknown,
  profile: BoardProfile,
): Record<string, unknown> {
  const conns = extractSchematicConnections(schematicData);
  const data = (schematicData && typeof schematicData === 'object'
    ? (schematicData as SchematicPayload)
    : {}) as SchematicPayload;
  const comps = Array.isArray(data.components) ? data.components : [];

  const pinOf = (type: string, pinIdHint?: string): string | null => {
    const match = conns.find(
      (c) =>
        c.targetType === type &&
        (!pinIdHint || c.targetPinId.toLowerCase() === pinIdHint.toLowerCase()) &&
        (c.gpioRaw || c.gpioNumber !== null),
    );
    if (!match) return null;
    return match.gpioRaw || (match.gpioNumber !== null ? String(match.gpioNumber) : null);
  };

  const hasOled =
    Boolean(profile.hasIntegratedOled) ||
    comps.some((c) => c.type === 'oled_ssd1306' || c.type === 'oled_sh1106');

  // Construir cadena SETUP
  const setupChain: Record<string, unknown>[] = [
    {
      type: 'magia_serial_begin',
      fields: { BAUD: '115200' },
    },
    {
      type: 'magia_serial_print',
      fields: { NEWLINE: 'LN' },
      inputs: {
        TEXT: {
          shadow: {
            type: 'text',
            fields: { TEXT: `MagIA-Control (${profile.shortName}) listo!` },
          },
        },
      },
    },
  ];
  if (hasOled) {
    setupChain.push({ type: 'magia_oled_init' });
  }

  // Construir cadena LOOP a partir de los módulos reales del esquemático
  const loopChain: Record<string, unknown>[] = [];

  const ledPin = pinOf('led');
  const btnPin = pinOf('button');
  const trigPin = pinOf('ultrasonic', 'trig');
  const echoPin = pinOf('ultrasonic', 'echo');
  const servoPin = pinOf('servo');
  const dhtPin = pinOf('dht') || pinOf('dht11');
  const pirPin = pinOf('pir');
  const relayPin = pinOf('relay') || pinOf('relay_4ch');
  const buzzerPin = pinOf('buzzer');
  const ldrPin = pinOf('ldr');
  const potPin = pinOf('potentiometer');
  const in1Pin = pinOf('l298n', 'in1');
  const in2Pin = pinOf('l298n', 'in2');
  const stepPin = pinOf('a4988', 'step') || pinOf('drv8825', 'step');
  const dirPin = pinOf('a4988', 'dir') || pinOf('drv8825', 'dir');

  if (hasOled) {
    loopChain.push({ type: 'magia_oled_clear' });
    loopChain.push({
      type: 'magia_oled_print',
      inputs: {
        TEXT: {
          block: dhtPin
            ? { type: 'magia_dht_read', fields: { MODEL: 'DHT22', PIN: dhtPin, METRIC: 'TEMP' } }
            : { type: 'text', fields: { TEXT: `${profile.shortName} OK` } },
        },
        X: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
        Y: { shadow: { type: 'math_number', fields: { NUM: 16 } } },
      },
    });
  } else if (dhtPin) {
    loopChain.push({
      type: 'magia_serial_print',
      fields: { NEWLINE: 'LN' },
      inputs: {
        TEXT: { block: { type: 'magia_dht_read', fields: { MODEL: 'DHT22', PIN: dhtPin, METRIC: 'TEMP' } } },
      },
    });
  }

  if (btnPin && ledPin) {
    loopChain.push({
      type: 'controls_if',
      extraState: { hasElse: true },
      inputs: {
        IF0: { block: { type: 'magia_button_read', fields: { PIN: btnPin } } },
        DO0: { block: { type: 'magia_digital_write', fields: { PIN: ledPin, STATE: 'HIGH' } } },
        ELSE: { block: { type: 'magia_digital_write', fields: { PIN: ledPin, STATE: 'LOW' } } },
      },
    });
  } else if (trigPin && echoPin) {
    loopChain.push({
      type: 'controls_if',
      extraState: { hasElse: true },
      inputs: {
        IF0: {
          block: {
            type: 'logic_compare',
            fields: { OP: 'LT' },
            inputs: {
              A: { block: { type: 'magia_ultrasonic_read', fields: { TRIG: trigPin, ECHO: echoPin } } },
              B: { block: { type: 'math_number', fields: { NUM: 20 } } },
            },
          },
        },
        DO0: {
          block: buzzerPin
            ? {
                type: 'magia_buzzer_tone',
                fields: { PIN: buzzerPin },
                inputs: {
                  FREQ: { shadow: { type: 'math_number', fields: { NUM: 1200 } } },
                  DURATION: { shadow: { type: 'math_number', fields: { NUM: 250 } } },
                },
              }
            : ledPin
              ? { type: 'magia_digital_write', fields: { PIN: ledPin, STATE: 'HIGH' } }
              : { type: 'magia_led_builtin', fields: { STATE: 'HIGH' } },
        },
        ELSE: {
          block: ledPin
            ? { type: 'magia_digital_write', fields: { PIN: ledPin, STATE: 'LOW' } }
            : { type: 'magia_led_builtin', fields: { STATE: 'LOW' } },
        },
      },
    });
  } else if (pirPin && relayPin) {
    loopChain.push({
      type: 'controls_if',
      extraState: { hasElse: true },
      inputs: {
        IF0: {
          block: {
            type: 'logic_compare',
            fields: { OP: 'EQ' },
            inputs: {
              A: { block: { type: 'magia_pir_read', fields: { PIN: pirPin } } },
              B: { block: { type: 'math_number', fields: { NUM: 1 } } },
            },
          },
        },
        DO0: { block: { type: 'magia_relay_write', fields: { PIN: relayPin, STATE: 'HIGH' } } },
        ELSE: { block: { type: 'magia_relay_write', fields: { PIN: relayPin, STATE: 'LOW' } } },
      },
    });
  } else if (ledPin) {
    loopChain.push(
      { type: 'magia_digital_write', fields: { PIN: ledPin, STATE: 'HIGH' } },
      { type: 'magia_delay_ms', inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } } } },
      { type: 'magia_digital_write', fields: { PIN: ledPin, STATE: 'LOW' } },
    );
  }

  if (servoPin) {
    loopChain.push({
      type: 'magia_servo_write',
      fields: { PIN: servoPin },
      inputs: { ANGLE: { shadow: { type: 'math_number', fields: { NUM: 90 } } } },
    });
  }
  if (in1Pin && in2Pin) {
    loopChain.push({
      type: 'magia_l298n_motor',
      fields: { IN1: in1Pin, IN2: in2Pin, ACTION: 'FORWARD' },
    });
  }
  if (stepPin && dirPin) {
    loopChain.push({
      type: 'magia_stepper_move',
      fields: { STEP: stepPin, DIR: dirPin, DIRECTION: 'HIGH' },
      inputs: { STEPS: { shadow: { type: 'math_number', fields: { NUM: 200 } } } },
    });
  }
  if (ldrPin) {
    loopChain.push({
      type: 'magia_serial_print',
      fields: { NEWLINE: 'LN' },
      inputs: { TEXT: { block: { type: 'magia_ldr_read', fields: { PIN: ldrPin } } } },
    });
  }
  if (potPin) {
    loopChain.push({
      type: 'magia_serial_print',
      fields: { NEWLINE: 'LN' },
      inputs: { TEXT: { block: { type: 'magia_pot_read', fields: { PIN: potPin } } } },
    });
  }
  if (relayPin && !pirPin) {
    loopChain.push({ type: 'magia_relay_write', fields: { PIN: relayPin, STATE: 'HIGH' } });
  }
  if (buzzerPin && !(trigPin && echoPin)) {
    loopChain.push({
      type: 'magia_buzzer_tone',
      fields: { PIN: buzzerPin },
      inputs: {
        FREQ: { shadow: { type: 'math_number', fields: { NUM: 1000 } } },
        DURATION: { shadow: { type: 'math_number', fields: { NUM: 200 } } },
      },
    });
  }

  if (loopChain.length === 0) {
    loopChain.push(
      { type: 'magia_led_builtin', fields: { STATE: 'HIGH' } },
      { type: 'magia_delay_ms', inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } } } },
      { type: 'magia_led_builtin', fields: { STATE: 'LOW' } },
    );
  }

  loopChain.push({
    type: 'magia_delay_ms',
    inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } } },
  });

  const linkChain = (items: Record<string, unknown>[]): Record<string, unknown> | undefined => {
    if (items.length === 0) return undefined;
    const head = { ...items[0] };
    let cursor = head;
    for (let i = 1; i < items.length; i++) {
      const nextNode = { ...items[i] };
      cursor.next = { block: nextNode };
      cursor = nextNode;
    }
    return head;
  };

  return {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'magia_setup_loop',
          x: 40,
          y: 40,
          inputs: {
            SETUP: { block: linkChain(setupChain) },
            LOOP: { block: linkChain(loopChain) },
          },
        },
      ],
    },
  };
}
