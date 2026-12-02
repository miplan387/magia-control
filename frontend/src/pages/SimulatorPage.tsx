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
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  Menu,
  MenuItem,
  Paper,
  Popover,
  Select,
  Slider,
  Snackbar,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import SmartToyRoundedIcon from '@mui/icons-material/SmartToyRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import RotateRightRoundedIcon from '@mui/icons-material/RotateRightRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded';
import CableRoundedIcon from '@mui/icons-material/CableRounded';
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded';
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded';
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import LightbulbRoundedIcon from '@mui/icons-material/LightbulbRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CleaningServicesRoundedIcon from '@mui/icons-material/CleaningServicesRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import ViewSidebarRoundedIcon from '@mui/icons-material/ViewSidebarRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import UndoRoundedIcon from '@mui/icons-material/UndoRounded';
import RedoRoundedIcon from '@mui/icons-material/RedoRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import ContentPasteRoundedIcon from '@mui/icons-material/ContentPasteRounded';
import GridOnRoundedIcon from '@mui/icons-material/GridOnRounded';
import GridOffRoundedIcon from '@mui/icons-material/GridOffRounded';
import ArchitectureRoundedIcon from '@mui/icons-material/ArchitectureRounded';
import ElectricalServicesRoundedIcon from '@mui/icons-material/ElectricalServicesRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import ListAltRoundedIcon from '@mui/icons-material/ListAltRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import ComputerRoundedIcon from '@mui/icons-material/ComputerRounded';
import CloudUploadRoundedIcon from '@mui/icons-material/CloudUploadRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import DeveloperBoardRoundedIcon from '@mui/icons-material/DeveloperBoardRounded';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { KiCadSchematicModal } from '../components/simulator/KiCadSchematicModal';
import { renderHighResComponentArtwork } from '../components/simulator/HighResComponentArtwork';
import { ComponentCreatorModal } from '../components/simulator/ComponentCreatorModal';
import { OscilloscopeUsageModal } from '../components/simulator/OscilloscopeUsageModal';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import { computeOscilloscopeReadout } from '../lib/oscilloscopeMetrics';
import {
  loadUserCustomComponents,
  saveUserCustomComponents,
} from '../lib/customComponentLibrary';
import { PcbEditorWorkspace } from '../components/pcb/PcbEditorWorkspace';
import { syncSchematicToPcbState } from '../lib/pcb/pcbEngine';
import { createDefaultPcbDocumentState, parsePcbDocumentState } from '../lib/pcb/pcbTypes';
import type { PcbDocumentState } from '../lib/pcb/pcbTypes';
import { PerfboardEditor } from '../components/perfboard/PerfboardEditor';
import {
  createDefaultPerfboardState,
  importPerfboardFromSchematic,
} from '../lib/perfboard/perfboardEngine';
import type { PerfboardDocumentState } from '../lib/perfboard/perfboardEngine';
import {
  KICAD_CLASSIC_PALETTE,
  KICAD_DARK_PALETTE,
  KiCadSymbolSvgNode,
  KiCadTitleBlockDialog,
  KiCadTitleBlockSvg,
  buildCleanKiCadSvgMarkup,
  downloadKiCadPngFromSvg,
} from '../components/simulator/KiCadSymbolRenderer';
import {
  SERIAL_BAUD_RATES,
  applyWireMidOffset,
  applyWireWaypoints,
  buildKiCadSchematicModel,
  computeMcuDigitalOutputVoltage,
  computeMcuPowerPinVoltage,
  computePasteOffsetForTarget,
  computeWire2DHandles,
  consumeMcuUartRxBuffer,
  createDefaultTitleBlock,
  deleteKiCadSelectionFromCircuit,
  editComponentLabelText,
  encodeSerialTxPayload,
  enqueueMcuUartRxBytes,
  formatComponentValue,
  formatSerialEntryDisplay,
  generateKiCadNetlistContent,
  generateKiCadSchContent,
  getGlobalPowerNetName,
  getKiCadPinWorldPosition,
  getMcuSerialAvailable,
  isExcludedVirtualInstrument,
  isLogicVoltageSelectableDef,
  listMicrocontrollerUartPorts,
  loadKiCadTitleBlock,
  moveComponentLabel,
  parseMagiaProjectFile,
  reanchorOrthogonalWaypoints,
  resetComponentLabelOffsets,
  resolveCanvasToolbarConfig,
  resolveStrictLogicVoltage,
  routeOrthogonalNet,
  runKiCadErc,
  saveKiCadTitleBlock,
  selectKiCadEntitiesInRect,
  serializeMagiaProjectFile,
  setMcuLogicVoltage,
  shouldShowSerialConsole,
  stretchWireSegment2D,
  stretchWireVertex2D,
  synchronizeSimulatorAndKiCad,
  updatePassiveComponentValue,
} from '../lib/kicadExporter';
import type {
  ComponentLabelField,
  ErcReport,
  KiCadTitleBlock,
  McuLogicVoltage,
  PassiveComponentKind,
  SerialBaudRate,
  SerialConsoleEntry,
  SerialLineEnding,
  WireWithWaypoints,
} from '../lib/kicadExporter';
import { exportBomToCsv, generateBomFromCircuit } from '../lib/bomGenerator';
import { useAuth } from '../context/AuthContext';
import { useIdeWorkspace } from '../context/IdeWorkspaceContext';
import { academyApi, projectsApi, systemSettingsApi } from '../lib/api';
import { BOARD_PROFILE_LIST } from '../lib/boardProfiles';
import type { BoardProfile, BoardProfileId } from '../lib/boardProfiles';
import { stripMetaFromBlocksData } from '../lib/projectSync';
import type { SchematicPayload } from '../lib/projectSync';
import {
  EXAMPLE_SCHEMATICS,
  EXAMPLE_SCHEMATIC_CATEGORIES,
} from '../data/exampleSchematics';
import type {
  ExampleSchematicCategory,
  ExampleSchematicSpec,
} from '../data/exampleSchematics';
import {
  LOGICAL_BOARD_H,
  LOGICAL_BOARD_W,
  VIEW_BASE_H,
  VIEW_BASE_W,
  buildManhattanWirePath,
  canConnectPins,
  clientToCanvasCoords,
  cloneSnapshot,
  computeFocalZoomPan,
  copySelectionToClipboard,
  createHistoryState,
  deleteSelection,
  distancePointToSegment,
  findNearestPin,
  findNearestWireHit,
  findWireJunctionDots,
  moveSelectedComponents,
  normalizeMarqueeRect,
  pasteClipboard,
  pushHistorySnapshot,
  redoHistory,
  resolveInitialCanvasState,
  rotateSelectedComponents,
  selectEntitiesInMarquee,
  snapValue,
  splitWireWithJunctionNode,
  undoHistory,
} from '../lib/canvasEditorEngine';
import type {
  CanvasClipboardData,
  CanvasHistoryState,
  CanvasSnapshot,
  MarqueeRect,
  NearestPinHit,
  NearestWireHit,
  Point2D,
} from '../lib/canvasEditorEngine';
import {
  evaluateLessonPractice,
  getLessonPracticeSpec,
  loadPracticeAutosave,
  markPracticeCompleted,
  savePracticeAutosave,
} from '../lib/lessonPracticeCatalog';
import {
  BUILTIN_ELECTRONIC_COMPONENTS,
  CAPACITOR_QUICK_PRESETS,
  COMPONENT_CATEGORY_META,
  INDUCTOR_QUICK_PRESETS,
  RESISTOR_QUICK_PRESETS,
  WIRE_COLOR_PALETTE,
  computeResistorEiaBands,
  convertHardwareModulesToComponents,
  createStarterCircuitForBoard,
  getComponentPinLocalPosition,
  getPlacedPinWorldPosition,
  mhToDisplayUnit,
  ohmsToDisplayUnit,
  parseCustomComponentLibraries,
  ufToDisplayUnit,
  validateComponentLibraryImportJson,
} from '../lib/electronicComponentsCatalog';
import type {
  CapacitorUnit,
  CircuitWire,
  ComponentCategory,
  ComponentSymbolType,
  ElectronicComponentDef,
  HybridSchematicData,
  InductorUnit,
  PlacedComponent,
  ResistorUnit,
} from '../lib/electronicComponentsCatalog';

const DEFAULT_VELXIO_URL = import.meta.env.VITE_VELXIO_URL || 'http://localhost:8085';

interface SavedCustomPractice {
  id: string;
  name: string;
  boardProfileId: BoardProfileId;
  components: PlacedComponent[];
  wires: CircuitWire[];
  updatedAt: string;
}

function getSavedPracticesStorageKey(userId?: string): string {
  const safeUser = String(userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `magia_saved_practices_${safeUser}`;
}

function loadSavedCustomPractices(userId?: string): SavedCustomPractice[] {
  try {
    const raw = localStorage.getItem(getSavedPracticesStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedCustomPractice =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.components)),
    );
  } catch {
    return [];
  }
}

function persistSavedCustomPractices(userId: string | undefined, list: SavedCustomPractice[]): void {
  try {
    localStorage.setItem(getSavedPracticesStorageKey(userId), JSON.stringify(list.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

// =============================================================================
// 1. INTÉRPRETE SEGURO 100% CLIENTE (SIN eval / new Function) PARA BLOQUES Y CÓDIGO
// =============================================================================
interface BlockNode {
  type: string;
  fields?: Record<string, unknown>;
  inputs?: Record<string, { block?: BlockNode; shadow?: BlockNode }>;
  next?: { block?: BlockNode };
}

type SimOp =
  | { kind: 'serial_begin'; baud: string }
  | { kind: 'serial_print'; text: string; newline: boolean }
  | { kind: 'led_builtin'; high: boolean }
  | { kind: 'digital_write'; pin: string; high: boolean }
  | { kind: 'pwm_write'; pin: string; value: number }
  | { kind: 'servo_write'; pin: string; angle: number }
  | { kind: 'relay_write'; pin: string; high: boolean }
  | { kind: 'buzzer_tone'; pin: string; freq: number; duration: number }
  | { kind: 'oled_init' }
  | { kind: 'oled_clear' }
  | { kind: 'oled_print'; text: string; x: number; y: number }
  | { kind: 'delay'; ms: number };

interface SensorInputsRef {
  distanceCm: number;
  tempC: number;
  humidityPct: number;
  ldrVal: number;
  potVal: number;
  pirActive: boolean;
  buttonPressed: boolean;
}

interface ParsedProgram {
  setupOps: SimOp[];
  loopOps: SimOp[];
  usesBuiltinLed: boolean;
  usesOled: boolean;
  externalPins: Array<{ pin: string; kind: 'led' | 'servo' | 'relay' | 'buzzer' }>;
  usedSensors: Set<'ultrasonic' | 'dht' | 'pir' | 'ldr' | 'pot' | 'button'>;
}

function getInputBlock(node: BlockNode | undefined, name: string): BlockNode | undefined {
  const inp = node?.inputs?.[name];
  return inp?.block || inp?.shadow;
}

function evalExpr(
  node: BlockNode | undefined,
  vars: Map<string, number | string>,
  sensors: SensorInputsRef,
): number | string | boolean {
  if (!node) return 0;
  switch (node.type) {
    case 'math_number':
      return Number(node.fields?.NUM ?? 0) || 0;
    case 'text':
      return String(node.fields?.TEXT ?? '');
    case 'logic_boolean':
      return node.fields?.BOOL === 'TRUE';
    case 'variables_get': {
      const varField = node.fields?.VAR;
      const key =
        typeof varField === 'object' && varField && 'id' in varField
          ? String((varField as { id: string }).id)
          : String(varField ?? 'x');
      return vars.get(key) ?? 0;
    }
    case 'text_join': {
      const inputs = node.inputs || {};
      const keys = Object.keys(inputs)
        .filter((k) => k.startsWith('ADD'))
        .sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
      return keys.map((k) => String(evalExpr(getInputBlock(node, k), vars, sensors))).join('');
    }
    case 'math_arithmetic': {
      const a = Number(evalExpr(getInputBlock(node, 'A'), vars, sensors)) || 0;
      const b = Number(evalExpr(getInputBlock(node, 'B'), vars, sensors)) || 0;
      switch (node.fields?.OP) {
        case 'MINUS':
          return a - b;
        case 'MULTIPLY':
          return a * b;
        case 'DIVIDE':
          return b === 0 ? 0 : a / b;
        case 'POWER':
          return Math.pow(a, b);
        default:
          return a + b;
      }
    }
    case 'logic_compare': {
      const a = Number(evalExpr(getInputBlock(node, 'A'), vars, sensors));
      const b = Number(evalExpr(getInputBlock(node, 'B'), vars, sensors));
      switch (node.fields?.OP) {
        case 'NEQ':
          return a !== b;
        case 'LT':
          return a < b;
        case 'LTE':
          return a <= b;
        case 'GT':
          return a > b;
        case 'GTE':
          return a >= b;
        default:
          return a === b;
      }
    }
    case 'logic_operation': {
      const a = Boolean(evalExpr(getInputBlock(node, 'A'), vars, sensors));
      const b = Boolean(evalExpr(getInputBlock(node, 'B'), vars, sensors));
      return node.fields?.OP === 'OR' ? a || b : a && b;
    }
    case 'logic_negate':
      return !Boolean(evalExpr(getInputBlock(node, 'BOOL'), vars, sensors));
    case 'magia_ultrasonic_read':
      return sensors.distanceCm;
    case 'magia_dht_read':
      return node.fields?.METRIC === 'HUM' ? sensors.humidityPct : sensors.tempC;
    case 'magia_bme280_read':
      if (node.fields?.METRIC === 'HUM') return sensors.humidityPct;
      if (node.fields?.METRIC === 'PRESS') return 1013.2;
      return sensors.tempC;
    case 'magia_pir_read':
      return sensors.pirActive ? 1 : 0;
    case 'magia_ldr_read':
      return sensors.ldrVal;
    case 'magia_pot_read':
    case 'magia_analog_read':
      return sensors.potVal;
    case 'magia_button_read':
      return sensors.buttonPressed;
    case 'magia_digital_read':
      return sensors.buttonPressed ? 1 : 0;
    default:
      return 0;
  }
}

function walkChain(
  start: BlockNode | undefined,
  ops: SimOp[],
  vars: Map<string, number | string>,
  sensors: SensorInputsRef,
  meta: {
    usesBuiltinLed: boolean;
    usesOled: boolean;
    externalMap: Map<string, 'led' | 'servo' | 'relay' | 'buzzer'>;
    usedSensors: Set<'ultrasonic' | 'dht' | 'pir' | 'ldr' | 'pot' | 'button'>;
  },
  depth = 0,
): void {
  if (depth > 25) return;
  let cur = start;
  let guard = 0;

  const scanExprSensors = (n: BlockNode | undefined) => {
    if (!n) return;
    if (n.type === 'magia_ultrasonic_read') meta.usedSensors.add('ultrasonic');
    if (n.type === 'magia_dht_read' || n.type === 'magia_bme280_read') meta.usedSensors.add('dht');
    if (n.type === 'magia_pir_read') meta.usedSensors.add('pir');
    if (n.type === 'magia_ldr_read') meta.usedSensors.add('ldr');
    if (n.type === 'magia_pot_read' || n.type === 'magia_analog_read') meta.usedSensors.add('pot');
    if (n.type === 'magia_button_read' || n.type === 'magia_digital_read') meta.usedSensors.add('button');
    if (n.inputs) {
      for (const inp of Object.values(n.inputs)) {
        if (inp?.block) scanExprSensors(inp.block);
        if (inp?.shadow) scanExprSensors(inp.shadow);
      }
    }
  };

  while (cur && guard < 120) {
    guard++;
    scanExprSensors(cur);
    switch (cur.type) {
      case 'magia_serial_begin':
        ops.push({ kind: 'serial_begin', baud: String(cur.fields?.BAUD ?? '115200') });
        break;
      case 'magia_serial_print': {
        const text = String(evalExpr(getInputBlock(cur, 'TEXT'), vars, sensors));
        ops.push({ kind: 'serial_print', text, newline: cur.fields?.NEWLINE !== 'INLINE' });
        break;
      }
      case 'magia_led_builtin':
        meta.usesBuiltinLed = true;
        ops.push({ kind: 'led_builtin', high: cur.fields?.STATE !== 'LOW' });
        break;
      case 'magia_digital_write': {
        const pin = String(cur.fields?.PIN ?? '5');
        meta.externalMap.set(pin, 'led');
        ops.push({ kind: 'digital_write', pin, high: cur.fields?.STATE !== 'LOW' });
        break;
      }
      case 'magia_analog_write': {
        const pin = String(cur.fields?.PIN ?? '5');
        const value = Math.max(0, Math.min(255, Number(evalExpr(getInputBlock(cur, 'VALUE'), vars, sensors)) || 0));
        meta.externalMap.set(pin, 'led');
        ops.push({ kind: 'pwm_write', pin, value });
        break;
      }
      case 'magia_servo_write': {
        const pin = String(cur.fields?.PIN ?? '14');
        const angle = Math.max(0, Math.min(180, Number(evalExpr(getInputBlock(cur, 'ANGLE'), vars, sensors)) || 90));
        meta.externalMap.set(pin, 'servo');
        ops.push({ kind: 'servo_write', pin, angle });
        break;
      }
      case 'magia_relay_write': {
        const pin = String(cur.fields?.PIN ?? '4');
        meta.externalMap.set(pin, 'relay');
        ops.push({ kind: 'relay_write', pin, high: cur.fields?.STATE !== 'LOW' });
        break;
      }
      case 'magia_buzzer_tone': {
        const pin = String(cur.fields?.PIN ?? '14');
        const freq = Number(evalExpr(getInputBlock(cur, 'FREQ'), vars, sensors)) || 1000;
        const duration = Math.max(50, Math.min(2000, Number(evalExpr(getInputBlock(cur, 'DURATION'), vars, sensors)) || 250));
        meta.externalMap.set(pin, 'buzzer');
        ops.push({ kind: 'buzzer_tone', pin, freq, duration });
        ops.push({ kind: 'delay', ms: duration });
        break;
      }
      case 'magia_oled_init':
        meta.usesOled = true;
        ops.push({ kind: 'oled_init' });
        break;
      case 'magia_oled_clear':
        meta.usesOled = true;
        ops.push({ kind: 'oled_clear' });
        break;
      case 'magia_oled_print': {
        meta.usesOled = true;
        const text = String(evalExpr(getInputBlock(cur, 'TEXT'), vars, sensors));
        const x = Number(evalExpr(getInputBlock(cur, 'X'), vars, sensors)) || 0;
        const y = Number(evalExpr(getInputBlock(cur, 'Y'), vars, sensors)) || 16;
        ops.push({ kind: 'oled_print', text, x, y });
        break;
      }
      case 'magia_delay_ms': {
        const ms = Math.max(50, Math.min(8000, Number(evalExpr(getInputBlock(cur, 'MS'), vars, sensors)) || 500));
        ops.push({ kind: 'delay', ms });
        break;
      }
      case 'variables_set': {
        const varField = cur.fields?.VAR;
        const key =
          typeof varField === 'object' && varField && 'id' in varField
            ? String((varField as { id: string }).id)
            : String(varField ?? 'x');
        const val = evalExpr(getInputBlock(cur, 'VALUE'), vars, sensors);
        vars.set(key, typeof val === 'boolean' ? (val ? 1 : 0) : val);
        break;
      }
      case 'math_change': {
        const varField = cur.fields?.VAR;
        const key =
          typeof varField === 'object' && varField && 'id' in varField
            ? String((varField as { id: string }).id)
            : String(varField ?? 'x');
        const delta = Number(evalExpr(getInputBlock(cur, 'DELTA'), vars, sensors)) || 1;
        vars.set(key, (Number(vars.get(key)) || 0) + delta);
        break;
      }
      case 'controls_if': {
        let matched = false;
        let idx = 0;
        while (cur.inputs?.[`IF${idx}`]) {
          const cond = Boolean(evalExpr(getInputBlock(cur, `IF${idx}`), vars, sensors));
          if (cond) {
            walkChain(getInputBlock(cur, `DO${idx}`), ops, vars, sensors, meta, depth + 1);
            matched = true;
            break;
          }
          idx++;
        }
        if (!matched && cur.inputs?.ELSE) {
          walkChain(getInputBlock(cur, 'ELSE'), ops, vars, sensors, meta, depth + 1);
        }
        break;
      }
      case 'controls_repeat_ext': {
        const times = Math.max(0, Math.min(10, Math.round(Number(evalExpr(getInputBlock(cur, 'TIMES'), vars, sensors)) || 0)));
        for (let i = 0; i < times; i++) {
          walkChain(getInputBlock(cur, 'DO'), ops, vars, sensors, meta, depth + 1);
        }
        break;
      }
    }
    cur = cur.next?.block;
  }
}

function parseProgramFromCodeFallback(code: string, profile: BoardProfile): ParsedProgram {
  const setupOps: SimOp[] = [];
  const loopOps: SimOp[] = [];
  const externalMap = new Map<string, 'led' | 'servo' | 'relay' | 'buzzer'>();
  const usedSensors = new Set<'ultrasonic' | 'dht' | 'pir' | 'ldr' | 'pot' | 'button'>();
  let usesBuiltinLed = false;
  let usesOled = Boolean(profile.hasIntegratedOled && /display\.|oled\./i.test(code));

  const setupMatch = code.match(/void\s+setup\s*\(\s*\)\s*\{([\s\S]*?)\}/);
  const loopMatch = code.match(/void\s+loop\s*\(\s*\)\s*\{([\s\S]*?)\}/);

  const parseLines = (section: string, target: SimOp[]) => {
    for (const rawLine of section.split('\n')) {
      const line = rawLine.trim();
      const sb = line.match(/Serial\.begin\((\d+)\)/);
      if (sb) target.push({ kind: 'serial_begin', baud: sb[1] });
      const sp = line.match(/Serial\.(println|print)\(\s*"([^"]*)"\s*\)/);
      if (sp) target.push({ kind: 'serial_print', text: sp[2], newline: sp[1] === 'println' });
      const pyPrint = line.match(/^print\(\s*"([^"]*)"\s*\)/);
      if (pyPrint) target.push({ kind: 'serial_print', text: pyPrint[1], newline: true });
      const dw = line.match(/digitalWrite\(\s*([A-Za-z0-9_]+)\s*,\s*(HIGH|LOW)\s*\)/);
      if (dw) {
        const pin = dw[1];
        const rawHigh = dw[2] === 'HIGH';
        const upperPin = pin.toUpperCase();
        const isBuiltinPin =
          upperPin === profile.ledBuiltinPin.toUpperCase() ||
          upperPin === 'LED_BUILTIN' ||
          (profile.family === 'ESP8266' && upperPin === 'D4');
        if (isBuiltinPin) {
          usesBuiltinLed = true;
          const logicalHigh = profile.ledActiveLow ? !rawHigh : rawHigh;
          target.push({ kind: 'led_builtin', high: logicalHigh });
        } else {
          externalMap.set(pin, 'led');
          target.push({ kind: 'digital_write', pin, high: rawHigh });
        }
      }
      const aw = line.match(/analogWrite\(\s*([A-Za-z0-9_]+)\s*,\s*(\d+)\s*\)/);
      if (aw) {
        externalMap.set(aw[1], 'led');
        target.push({ kind: 'pwm_write', pin: aw[1], value: Math.max(0, Math.min(255, Number(aw[2]))) });
      }
      const pyLed = line.match(/led_builtin\.value\(([01])\)/);
      if (pyLed) {
        usesBuiltinLed = true;
        const rawHigh = pyLed[1] === '1';
        target.push({ kind: 'led_builtin', high: profile.ledActiveLow ? !rawHigh : rawHigh });
      }
      const dly = line.match(/(?:delay|time\.sleep_ms|vTaskDelay)\(\s*(?:int\()?(\d+)/);
      if (dly) target.push({ kind: 'delay', ms: Math.max(50, Math.min(8000, Number(dly[1]))) });
      const olp = line.match(/(?:display\.println|oled\.text)\(\s*(?:str\()?"([^"]*)"/);
      if (olp) {
        usesOled = true;
        target.push({ kind: 'oled_print', text: olp[1], x: 0, y: 16 });
      }
    }
  };

  if (setupMatch) parseLines(setupMatch[1], setupOps);
  if (loopMatch) parseLines(loopMatch[1], loopOps);
  else parseLines(code, loopOps);

  if (loopOps.length === 0) {
    usesBuiltinLed = true;
    loopOps.push(
      { kind: 'led_builtin', high: true },
      { kind: 'delay', ms: 500 },
      { kind: 'led_builtin', high: false },
      { kind: 'delay', ms: 500 },
    );
  }

  return {
    setupOps,
    loopOps,
    usesBuiltinLed,
    usesOled,
    externalPins: Array.from(externalMap.entries()).map(([pin, kind]) => ({ pin, kind })),
    usedSensors,
  };
}

function buildProgramFromWorkspace(
  blocksData: unknown,
  codeData: string,
  preferManualCode: boolean,
  profile: BoardProfile,
  sensors: SensorInputsRef,
  vars: Map<string, number | string>,
  skipSetup = false,
): ParsedProgram {
  if (preferManualCode && codeData.trim().length > 0) {
    return parseProgramFromCodeFallback(codeData, profile);
  }
  const pure = stripMetaFromBlocksData(blocksData);
  const topBlocks = (pure?.blocks as { blocks?: BlockNode[] } | undefined)?.blocks;
  if (!Array.isArray(topBlocks) || topBlocks.length === 0) {
    return parseProgramFromCodeFallback(codeData || '', profile);
  }

  const setupOps: SimOp[] = [];
  const loopOps: SimOp[] = [];
  const meta = {
    usesBuiltinLed: false,
    usesOled: Boolean(profile.hasIntegratedOled),
    externalMap: new Map<string, 'led' | 'servo' | 'relay' | 'buzzer'>(),
    usedSensors: new Set<'ultrasonic' | 'dht' | 'pir' | 'ldr' | 'pot' | 'button'>(),
  };

  const setupLoopBlock = topBlocks.find((b) => b.type === 'magia_setup_loop');
  if (setupLoopBlock) {
    if (!skipSetup) {
      walkChain(getInputBlock(setupLoopBlock, 'SETUP'), setupOps, vars, sensors, meta);
    }
    walkChain(getInputBlock(setupLoopBlock, 'LOOP'), loopOps, vars, sensors, meta);
  } else {
    for (const blk of topBlocks) {
      walkChain(blk, loopOps, vars, sensors, meta);
    }
  }

  return {
    setupOps,
    loopOps,
    usesBuiltinLed: meta.usesBuiltinLed,
    usesOled: meta.usesOled,
    externalPins: Array.from(meta.externalMap.entries()).map(([pin, kind]) => ({ pin, kind })),
    usedSensors: meta.usedSensors,
  };
}

// =============================================================================
// 2. MOTOR ELÉCTRICO Y LÓGICO DISCRETO EN TIEMPO REAL (CERO eval)
// =============================================================================
interface WaveformSignal {
  waveform: 'dc' | 'sine' | 'square' | 'triangle' | 'sawtooth';
  freqHz: number;
  vpp: number;
  offsetV: number;
  dutyPct?: number;
}

interface CircuitEvalState {
  pinVoltages: Record<string, number>; // key: `${compId}:${pinId}`
  pinSignals: Record<string, WaveformSignal>;
  netVoltages: Record<string, number>;
  ledBrightness: Record<string, number>; // 0..1
  rgbColors: Record<string, { r: number; g: number; b: number }>;
  sevenSegStates: Record<string, Record<string, boolean>>;
  sequentialState: Record<string, { lastClk: boolean; q: number; count: number }>;
  componentCurrentsMa: Record<string, number>;
  measuredResistanceBetween: (pinKeyA: string, pinKeyB: string) => number | null;
}

function sampleWaveformAt(sig: WaveformSignal | undefined, tSec: number, fallbackV: number): number {
  if (!sig || sig.waveform === 'dc' || sig.freqHz <= 0) return fallbackV;
  const phase = (tSec * sig.freqHz) % 1;
  const amp = sig.vpp / 2;
  switch (sig.waveform) {
    case 'sine':
      return sig.offsetV + amp * Math.sin(2 * Math.PI * phase);
    case 'square': {
      const duty = Math.max(0.05, Math.min(0.95, (sig.dutyPct ?? 50) / 100));
      return sig.offsetV + (phase < duty ? amp : -amp);
    }
    case 'triangle':
      return sig.offsetV + amp * (4 * Math.abs(phase - 0.5) - 1);
    case 'sawtooth':
      return sig.offsetV + amp * (2 * phase - 1);
  }
}

function evaluateHybridCircuit(
  components: PlacedComponent[],
  wires: CircuitWire[],
  catalogMap: Map<string, ElectronicComponentDef>,
  mcuBuiltinLedOn: boolean,
  mcuPinStates: Record<string, { high: boolean; pwm: number }>,
  simTimeSec: number,
  running: boolean,
  prevSeq: Record<string, { lastClk: boolean; q: number; count: number }>,
): CircuitEvalState {
  // Union-Find para construir nodos (nets)
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.has(r) && parent.get(r) !== r) {
      r = parent.get(r)!;
    }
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
  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      const key = `${c.instanceId}:${p.id}`;
      if (!parent.has(key)) parent.set(key, key);
    }
    // Redes de alimentación globales (GND, VCC, +3.3V, +5V, +12V):
    // Múltiples símbolos Power con la misma red quedan conectados eléctricamente sin cables largos
    const globalPowerNet = getGlobalPowerNetName(c, def);
    if (globalPowerNet && def.pins[0]) {
      const pKey = `${c.instanceId}:${def.pins[0].id}`;
      const existing = firstGlobalPowerPinByNet.get(globalPowerNet);
      if (existing) {
        unite(existing, pKey);
      } else {
        firstGlobalPowerPinByNet.set(globalPowerNet, pKey);
      }
    }
    // Interruptores cerrados puentean sus pines directamente
    if (def.symbolType === 'button' && Boolean(c.params.pressed)) {
      unite(`${c.instanceId}:A`, `${c.instanceId}:B`);
    } else if (def.symbolType === 'switch_spdt') {
      const pos = Number(c.params.position ?? 0);
      unite(`${c.instanceId}:COM`, `${c.instanceId}:${pos === 0 ? 'NO' : 'NC'}`);
    } else if (def.symbolType === 'dip_switch') {
      for (let i = 0; i < 4; i++) {
        if (Boolean(c.params[`bit${i}`])) {
          unite(`${c.instanceId}:IN${i}`, `${c.instanceId}:OUT${i}`);
        }
      }
    } else if (def.symbolType === 'connector') {
      // Borneras/Headers son pasivos de conexión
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
  const netSignal = new Map<string, WaveformSignal>();
  const setStrong = (pinKey: string, v: number, sig?: WaveformSignal) => {
    const root = find(pinKey);
    netVoltage.set(root, v);
    netStrong.add(root);
    if (sig) netSignal.set(root, sig);
  };
  const setSoft = (pinKey: string, v: number, sig?: WaveformSignal) => {
    const root = find(pinKey);
    if (!netStrong.has(root)) {
      netVoltage.set(root, v);
      if (sig) netSignal.set(root, sig);
    }
  };

  // Paso A: Fuentes, GND, MCUs y Generadores de Señales
  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;

    if (def.symbolType === 'gnd') {
      setStrong(`${c.instanceId}:GND`, 0);
    } else if (def.symbolType === 'power_rail') {
      const v = Number(c.params.voltageV ?? def.defaultParams.voltageV ?? 5);
      setStrong(`${c.instanceId}:VCC`, running ? v : 0);
    } else if (def.symbolType === 'battery') {
      const v = Number(c.params.voltageV ?? 9);
      setStrong(`${c.instanceId}:NEG`, 0);
      setStrong(`${c.instanceId}:POS`, running ? v : 0);
    } else if (def.symbolType === 'dc_source') {
      const v = Number(c.params.voltageV ?? 5);
      setStrong(`${c.instanceId}:GND`, 0);
      setStrong(`${c.instanceId}:VOUT`, running ? v : 0);
    } else if (def.symbolType === 'mcu') {
      const logicV = resolveStrictLogicVoltage(c, def);
      for (const p of def.pins) {
        const key = `${c.instanceId}:${p.id}`;
        if (p.type === 'gnd') {
          setStrong(key, 0);
        } else if (p.type === 'power') {
          const pv = computeMcuPowerPinVoltage(c, def, p.label, running);
          setStrong(key, pv);
        } else {
          // Emparejar con LED integrado o salidas digitales/PWM del firmware
          const isLedPin = /LED|D4|D13|PC13|D2/i.test(p.label);
          const pinNum = p.id.replace(/[^0-9]/g, '');
          const matchedState = mcuPinStates[p.id] || (pinNum ? mcuPinStates[pinNum] : undefined);
          if (matchedState) {
            const duty = matchedState.pwm / 255;
            const v = computeMcuDigitalOutputVoltage(c, def, matchedState.high || matchedState.pwm > 0, running, duty);
            const sig: WaveformSignal | undefined =
              running && matchedState.pwm > 0 && matchedState.pwm < 255
                ? {
                    waveform: 'square',
                    freqHz: 500,
                    vpp: logicV,
                    offsetV: logicV / 2,
                    dutyPct: Math.round(duty * 100),
                  }
                : undefined;
            setStrong(key, v, sig);
          } else if (isLedPin) {
            const v = computeMcuDigitalOutputVoltage(c, def, mcuBuiltinLedOn, running, 1);
            setStrong(key, v, running ? { waveform: 'square', freqHz: 1, vpp: logicV, offsetV: logicV / 2, dutyPct: 50 } : undefined);
          }
        }
      }
    } else if (def.symbolType === 'signal_generator') {
      setStrong(`${c.instanceId}:GND`, 0);
      const enabled = c.params.enabled !== false && running;
      const freqHz = Math.max(1, Math.min(100000, Number(c.params.freqHz ?? 1000)));
      const vpp = Math.max(0.1, Math.min(24, Number(c.params.vpp ?? 3.3)));
      const offsetV = Number(c.params.offsetV ?? 1.65);
      const waveform = (String(c.params.waveform || 'sine') as WaveformSignal['waveform']);
      const sig: WaveformSignal = { waveform, freqHz, vpp, offsetV };
      const instV = enabled ? sampleWaveformAt(sig, simTimeSec, offsetV) : 0;
      setStrong(`${c.instanceId}:OUT`, instV, enabled ? sig : undefined);
    } else if (def.symbolType === 'ic_555') {
      setStrong(`${c.instanceId}:GND`, 0);
      const vccNet = find(`${c.instanceId}:VCC`);
      const vcc = netVoltage.get(vccNet) ?? Number(c.params.vcc ?? 5);
      const freqHz = Math.max(0.2, Math.min(50000, Number(c.params.freqHz ?? 2)));
      const dutyPct = Math.max(10, Math.min(90, Number(c.params.dutyPct ?? 50)));
      const sig: WaveformSignal = {
        waveform: 'square',
        freqHz,
        vpp: vcc,
        offsetV: vcc / 2,
        dutyPct,
      };
      const outV = running ? (sampleWaveformAt(sig, simTimeSec, 0) > vcc / 2 ? vcc : 0) : 0;
      setStrong(`${c.instanceId}:OUT`, outV, running ? sig : undefined);
    }
  }

  const getV = (compId: string, pinId: string): number =>
    netVoltage.get(find(`${compId}:${pinId}`)) ?? 0;
  const getSig = (compId: string, pinId: string): WaveformSignal | undefined =>
    netSignal.get(find(`${compId}:${pinId}`));

  const nextSeq: Record<string, { lastClk: boolean; q: number; count: number }> = { ...prevSeq };

  // Paso B: Iteración de propagación (divisores resistivos, semiconductores, Op-Amps y compuertas)
  for (let pass = 0; pass < 4; pass++) {
    // Divisores de voltaje por resistencias y potenciómetros
    const netResistorPulls = new Map<string, Array<{ v: number; r: number; sig?: WaveformSignal }>>();
    const pushPull = (targetKey: string, srcV: number, rOhm: number, sig?: WaveformSignal) => {
      const root = find(targetKey);
      if (netStrong.has(root)) return;
      const arr = netResistorPulls.get(root) || [];
      arr.push({ v: srcV, r: Math.max(1, rOhm), sig });
      netResistorPulls.set(root, arr);
    };

    for (const c of components) {
      const def = catalogMap.get(c.defId);
      if (!def) continue;

      if (def.symbolType === 'resistor') {
        const r = Math.max(1, Number(c.params.resistanceOhm ?? 330));
        const r1 = find(`${c.instanceId}:P1`);
        const r2 = find(`${c.instanceId}:P2`);
        if (netVoltage.has(r1)) pushPull(`${c.instanceId}:P2`, netVoltage.get(r1)!, r, netSignal.get(r1));
        if (netVoltage.has(r2)) pushPull(`${c.instanceId}:P1`, netVoltage.get(r2)!, r, netSignal.get(r2));
      } else if (def.symbolType === 'potentiometer') {
        const totalR = Math.max(100, Number(c.params.resistanceOhm ?? 10000));
        const wiper = Math.max(0, Math.min(100, Number(c.params.wiperPct ?? 50))) / 100;
        const va = getV(c.instanceId, 'A');
        const vb = getV(c.instanceId, 'B');
        const vw = vb + (va - vb) * wiper;
        setSoft(`${c.instanceId}:W`, vw, getSig(c.instanceId, 'A') || getSig(c.instanceId, 'B'));
        // Evitar variable sin usar
        void totalR;
      } else if (def.symbolType === 'diode') {
        const vf = Number(c.params.vf ?? 0.7);
        const va = getV(c.instanceId, 'A');
        const vk = getV(c.instanceId, 'K');
        if (va - vf > vk) {
          setSoft(`${c.instanceId}:K`, Math.max(0, va - vf), getSig(c.instanceId, 'A'));
        }
      } else if (def.symbolType === 'zener') {
        const vz = Number(c.params.vz ?? 5.1);
        const va = getV(c.instanceId, 'A');
        const vk = getV(c.instanceId, 'K');
        if (vk > va + vz) {
          netVoltage.set(find(`${c.instanceId}:K`), va + vz);
        } else if (va > vk + 0.7) {
          setSoft(`${c.instanceId}:K`, va - 0.7);
        }
      } else if (def.symbolType === 'npn') {
        const vb = getV(c.instanceId, 'B');
        const ve = getV(c.instanceId, 'E');
        if (vb - ve >= 0.65) {
          setSoft(`${c.instanceId}:C`, ve + 0.2);
        }
      } else if (def.symbolType === 'mosfet') {
        const vg = getV(c.instanceId, 'G');
        const vs = getV(c.instanceId, 'S');
        const vth = Number(c.params.vgsTh ?? 2.5);
        if (vg - vs >= vth) {
          setSoft(`${c.instanceId}:D`, vs + 0.05);
        }
      } else if (def.symbolType === 'opamp') {
        const vcc = Math.max(3.3, getV(c.instanceId, 'VCC') || Number(c.params.vcc ?? 5));
        const gain = Number(c.params.gain ?? 10);
        const mode = String(c.params.mode || 'comparator');
        if (c.defId === 'analog_opamp_lm358') {
          const d1 = getV(c.instanceId, 'IN1_P') - getV(c.instanceId, 'IN1_N');
          const d2 = getV(c.instanceId, 'IN2_P') - getV(c.instanceId, 'IN2_N');
          const out1 = mode === 'comparator' ? (d1 >= 0 ? vcc : 0) : Math.max(0, Math.min(vcc, d1 * gain));
          const out2 = mode === 'comparator' ? (d2 >= 0 ? vcc : 0) : Math.max(0, Math.min(vcc, d2 * gain));
          setStrong(`${c.instanceId}:OUT1`, running ? out1 : 0);
          setStrong(`${c.instanceId}:OUT2`, running ? out2 : 0);
        } else {
          const diff = getV(c.instanceId, 'IN_P') - getV(c.instanceId, 'IN_N');
          const out = mode === 'comparator' ? (diff >= 0 ? vcc : 0) : Math.max(0, Math.min(vcc, diff * gain));
          setStrong(`${c.instanceId}:OUT`, running ? out : 0, getSig(c.instanceId, 'IN_P'));
        }
      } else if (def.symbolType.startsWith('gate_')) {
        const explicitV = c.params.voltageV !== undefined ? Number(c.params.voltageV) : undefined;
        const logicV = explicitV
          ? Math.abs(explicitV - 5) < Math.abs(explicitV - 3.3)
            ? 5
            : 3.3
          : Math.max(3.3, getV(c.instanceId, 'VCC') || Number(c.params.logicV ?? 5));
        const a = getV(c.instanceId, 'A') >= 1.8;
        const b = getV(c.instanceId, 'B') >= 1.8;
        let outBool = false;
        switch (def.symbolType) {
          case 'gate_and':
            outBool = a && b;
            break;
          case 'gate_or':
            outBool = a || b;
            break;
          case 'gate_not':
            outBool = !a;
            break;
          case 'gate_nand':
            outBool = !(a && b);
            break;
          case 'gate_nor':
            outBool = !(a || b);
            break;
          case 'gate_xor':
            outBool = a !== b;
            break;
        }
        setStrong(`${c.instanceId}:Y`, running && outBool ? logicV : 0);
      } else if (c.defId === 'ic_74hc74' && pass === 3) {
        const logicV = Math.max(3.3, getV(c.instanceId, 'VCC') || 5);
        const clk = getV(c.instanceId, 'CLK') >= 1.8;
        const rst = getV(c.instanceId, 'RST') >= 1.8;
        const dIn = getV(c.instanceId, 'D') >= 1.8;
        const cur = nextSeq[c.instanceId] || { lastClk: false, q: 0, count: 0 };
        let q = cur.q;
        if (rst) q = 0;
        else if (running && clk && !cur.lastClk) q = dIn ? 1 : 0;
        nextSeq[c.instanceId] = { lastClk: clk, q, count: 0 };
        setStrong(`${c.instanceId}:Q`, running && q === 1 ? logicV : 0);
        setStrong(`${c.instanceId}:QN`, running && q === 0 ? logicV : 0);
      } else if (c.defId === 'ic_cd4017' && pass === 3) {
        const logicV = Math.max(3.3, getV(c.instanceId, 'VCC') || 5);
        const clk = getV(c.instanceId, 'CLK') >= 1.8;
        const rst = getV(c.instanceId, 'RST') >= 1.8;
        const cur = nextSeq[c.instanceId] || { lastClk: false, q: 0, count: 0 };
        let cnt = cur.count;
        if (rst) cnt = 0;
        else if (running && clk && !cur.lastClk) cnt = (cnt + 1) % 4;
        nextSeq[c.instanceId] = { lastClk: clk, q: 0, count: cnt };
        for (let i = 0; i < 4; i++) {
          setStrong(`${c.instanceId}:Q${i}`, running && cnt === i ? logicV : 0);
        }
      }
    }

    // Resolver teorema de Millman (divisor resistivo exacto) en nodos flotantes
    for (const [root, pulls] of netResistorPulls.entries()) {
      let num = 0;
      let den = 0;
      let bestSig: WaveformSignal | undefined;
      for (const p of pulls) {
        const g = 1 / p.r;
        num += p.v * g;
        den += g;
        if (p.sig && !bestSig) bestSig = p.sig;
      }
      if (den > 0) {
        netVoltage.set(root, num / den);
        if (bestSig) netSignal.set(root, bestSig);
      }
    }
  }

  // Paso C: Calcular estados visuales (LEDs, RGB, 7 segmentos Ánodo/Cátodo Común, corrientes)
  const pinVoltages: Record<string, number> = {};
  const pinSignals: Record<string, WaveformSignal> = {};
  const netVoltagesObj: Record<string, number> = {};
  const ledBrightness: Record<string, number> = {};
  const rgbColors: Record<string, { r: number; g: number; b: number }> = {};
  const sevenSegStates: Record<string, Record<string, boolean>> = {};
  const componentCurrentsMa: Record<string, number> = {};

  for (const [k, v] of netVoltage.entries()) {
    netVoltagesObj[k] = Number(v.toFixed(3));
  }

  for (const c of components) {
    const def = catalogMap.get(c.defId);
    if (!def) continue;
    for (const p of def.pins) {
      const key = `${c.instanceId}:${p.id}`;
      const root = find(key);
      pinVoltages[key] = Number((netVoltage.get(root) ?? 0).toFixed(3));
      const s = netSignal.get(root);
      if (s) pinSignals[key] = s;
    }

    if (def.symbolType === 'resistor') {
      const r = Math.max(1, Number(c.params.resistanceOhm ?? 330));
      const dv = Math.abs(getV(c.instanceId, 'P1') - getV(c.instanceId, 'P2'));
      componentCurrentsMa[c.instanceId] = Number(((dv / r) * 1000).toFixed(2));
    } else if (def.symbolType === 'led') {
      const vf = Number(c.params.vf ?? 2.0);
      const va = getV(c.instanceId, 'A');
      const vk = getV(c.instanceId, 'K');
      const dv = va - vk;
      const b = running && dv >= vf * 0.7 ? Math.min(1, (dv - vf * 0.65) / 1.1) : 0;
      ledBrightness[c.instanceId] = b;
      componentCurrentsMa[c.instanceId] = Number((b * 18.5).toFixed(1));
    } else if (def.symbolType === 'led_rgb') {
      const isAnode = String(c.params.commonType || 'cathode') === 'anode';
      const vCom = getV(c.instanceId, 'COM');
      const evalChan = (pinId: string) => {
        const vp = getV(c.instanceId, pinId);
        const dv = isAnode ? vCom - vp : vp - vCom;
        return running && dv >= 1.5 ? Math.min(1, (dv - 1.2) / 1.8) : 0;
      };
      rgbColors[c.instanceId] = {
        r: evalChan('R'),
        g: evalChan('G'),
        b: evalChan('B'),
      };
    } else if (def.symbolType === 'seven_seg') {
      const isAnode = String(c.params.commonType || 'cathode') === 'anode';
      const vCom = getV(c.instanceId, 'COM');
      const segs: Record<string, boolean> = {};
      for (const seg of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
        const vp = getV(c.instanceId, seg);
        if (!running) {
          segs[seg] = false;
        } else if (isAnode) {
          // Ánodo Común: COM alto (>2V) y pin segmento bajo (<1.2V)
          segs[seg] = vCom >= 2.0 && vp < 1.2;
        } else {
          // Cátodo Común: COM bajo (<1V) y pin segmento alto (>1.8V)
          segs[seg] = vCom <= 1.0 && vp >= 1.8;
        }
      }
      sevenSegStates[c.instanceId] = segs;
    }
  }

  const measuredResistanceBetween = (pinKeyA: string, pinKeyB: string): number | null => {
    const rA = find(pinKeyA);
    const rB = find(pinKeyB);
    if (rA === rB) return 0.2; // Cortocircuito / continuidad directa
    // Buscar resistencia directa conectada entre rA y rB
    for (const c of components) {
      const def = catalogMap.get(c.defId);
      if (!def) continue;
      if (def.symbolType === 'resistor') {
        const p1 = find(`${c.instanceId}:P1`);
        const p2 = find(`${c.instanceId}:P2`);
        if ((p1 === rA && p2 === rB) || (p1 === rB && p2 === rA)) {
          return Number(c.params.resistanceOhm ?? 330);
        }
      }
      if (def.symbolType === 'potentiometer') {
        const total = Number(c.params.resistanceOhm ?? 10000);
        const w = Math.max(0, Math.min(100, Number(c.params.wiperPct ?? 50))) / 100;
        const pa = find(`${c.instanceId}:A`);
        const pb = find(`${c.instanceId}:B`);
        const pw = find(`${c.instanceId}:W`);
        if ((pa === rA && pb === rB) || (pa === rB && pb === rA)) return total;
        if ((pa === rA && pw === rB) || (pa === rB && pw === rA)) return Math.round(total * (1 - w));
        if ((pb === rA && pw === rB) || (pb === rB && pw === rA)) return Math.round(total * w);
      }
    }
    return null;
  };

  return {
    pinVoltages,
    pinSignals,
    netVoltages: netVoltagesObj,
    ledBrightness,
    rgbColors,
    sevenSegStates,
    sequentialState: nextSeq,
    componentCurrentsMa,
    measuredResistanceBetween,
  };
}

// Bandas de color reales para resistencias
// =============================================================================
// 3. PANELES INTERACTIVOS DE INSTRUMENTOS VIRTUALES (60 FPS CANVAS + SVG AGUJA)
// =============================================================================
interface InstrumentPanelProps {
  instrument: PlacedComponent;
  def: ElectronicComponentDef;
  evalState: CircuitEvalState;
  running: boolean;
  onToggleRunning: () => void;
  zIndex: number;
  initialOffsetIndex: number;
  onFocus: (instanceId: string) => void;
  onUpdateParams: (instanceId: string, patch: Record<string, string | number | boolean>) => void;
  onClose: () => void;
}

const VirtualInstrumentDialog: React.FC<InstrumentPanelProps> = ({
  instrument,
  def,
  evalState,
  running,
  onToggleRunning,
  zIndex,
  initialOffsetIndex,
  onFocus,
  onUpdateParams,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hold, setHold] = useState(false);
  const [oscUsageOpen, setOscUsageOpen] = useState(false);

  const isWideCanvas =
    def.symbolType === 'oscilloscope_digital' ||
    def.symbolType === 'oscilloscope_analog' ||
    def.symbolType === 'spectrum_analyzer' ||
    def.symbolType === 'logic_analyzer';

  const [winPos, setWinPos] = useState<{ x: number; y: number }>(() => {
    const baseW = isWideCanvas ? 620 : 500;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const cascade = (initialOffsetIndex % 5) * 28;
    return {
      x: Math.max(16, Math.min(vw - baseW - 24, Math.round((vw - baseW) / 2) + cascade)),
      y: Math.max(68, Math.min(vh - 380, 96 + cascade)),
    };
  });

  const [winSize, setWinSize] = useState<{ width: number; height: number }>(() => ({
    width: isWideCanvas ? 640 : 500,
    height: isWideCanvas ? 430 : 380,
  }));

  const [draggingWin, setDraggingWin] = useState(false);
  const [resizingWin, setResizingWin] = useState(false);
  const winActionRef = useRef<{
    mode: 'drag' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    if (!draggingWin && !resizingWin) return;
    const handleMove = (e: PointerEvent) => {
      const act = winActionRef.current;
      if (!act) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (act.mode === 'drag') {
        const nx = Math.max(8, Math.min(vw - 120, act.origX + (e.clientX - act.startX)));
        const ny = Math.max(8, Math.min(vh - 56, act.origY + (e.clientY - act.startY)));
        setWinPos({ x: nx, y: ny });
      } else {
        const nw = Math.max(320, Math.min(vw - act.origX - 8, act.origW + (e.clientX - act.startX)));
        const nh = Math.max(240, Math.min(vh - act.origY - 8, act.origH + (e.clientY - act.startY)));
        setWinSize({ width: nw, height: nh });
      }
    };
    const handleUp = () => {
      winActionRef.current = null;
      setDraggingWin(false);
      setResizingWin(false);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingWin, resizingWin]);

  const handleStartDragWindow = (e: React.PointerEvent) => {
    e.preventDefault();
    onFocus(instrument.instanceId);
    winActionRef.current = {
      mode: 'drag',
      startX: e.clientX,
      startY: e.clientY,
      origX: winPos.x,
      origY: winPos.y,
      origW: winSize.width,
      origH: winSize.height,
    };
    setDraggingWin(true);
  };

  const handleStartResizeWindow = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onFocus(instrument.instanceId);
    winActionRef.current = {
      mode: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      origX: winPos.x,
      origY: winPos.y,
      origW: winSize.width,
      origH: winSize.height,
    };
    setResizingWin(true);
  };

  const dynamicCanvasW = Math.max(260, Math.round(winSize.width - 36));
  const dynamicCanvasH = Math.max(130, Math.round(winSize.height - 200));

  const posV = evalState.pinVoltages[`${instrument.instanceId}:POS`] ?? 0;
  const comV = evalState.pinVoltages[`${instrument.instanceId}:COM`] ?? 0;
  const diffV = posV - comV;
  const posSig = evalState.pinSignals[`${instrument.instanceId}:POS`];

  const ch1V = evalState.pinVoltages[`${instrument.instanceId}:CH1`] ?? 0;
  const ch2V = evalState.pinVoltages[`${instrument.instanceId}:CH2`] ?? 0;
  const ch1Sig = evalState.pinSignals[`${instrument.instanceId}:CH1`];
  const ch2Sig = evalState.pinSignals[`${instrument.instanceId}:CH2`];

  const specV = evalState.pinVoltages[`${instrument.instanceId}:IN`] ?? 0;
  const specSig = evalState.pinSignals[`${instrument.instanceId}:IN`];

  const probeV = evalState.pinVoltages[`${instrument.instanceId}:PROBE`] ?? 0;
  const probeSig = evalState.pinSignals[`${instrument.instanceId}:PROBE`];

  // Animación 60 FPS para Osciloscopio Digital/CRT, Analizador de Espectro FFT y Analizador Lógico 8CH
  useEffect(() => {
    const isCanvasInstrument =
      def.symbolType === 'oscilloscope_digital' ||
      def.symbolType === 'oscilloscope_analog' ||
      def.symbolType === 'spectrum_analyzer' ||
      def.symbolType === 'logic_analyzer';
    if (!isCanvasInstrument) return;

    let rafId = 0;
    const startTs = performance.now();

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas && !hold) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const tNow = (now - startTs) / 1000;

          if (def.symbolType === 'oscilloscope_digital' || def.symbolType === 'oscilloscope_analog') {
            const isCrt = def.symbolType === 'oscilloscope_analog';
            const vDiv = Number(instrument.params.vDiv ?? 2);
            const msDiv = Number(instrument.params.msDiv ?? 5);
            const triggerV = Number(instrument.params.triggerV ?? 1.5);

            ctx.fillStyle = isCrt ? '#031A0F' : '#020B12';
            ctx.fillRect(0, 0, W, H);

            // Grilla 10x8
            ctx.strokeStyle = isCrt ? 'rgba(34, 197, 94, 0.22)' : 'rgba(0, 245, 212, 0.16)';
            ctx.lineWidth = 1;
            for (let i = 1; i < 10; i++) {
              ctx.beginPath();
              ctx.moveTo((W / 10) * i, 0);
              ctx.lineTo((W / 10) * i, H);
              ctx.stroke();
            }
            for (let j = 1; j < 8; j++) {
              ctx.beginPath();
              ctx.moveTo(0, (H / 8) * j);
              ctx.lineTo(W, (H / 8) * j);
              ctx.stroke();
            }

            // Línea de referencia 0V y Trigger
            const zeroY = H * 0.72;
            const pxPerVolt = (H / 8) / Math.max(0.2, vDiv);
            const trigY = Math.max(8, Math.min(H - 8, zeroY - triggerV * pxPerVolt));
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = '#F59E0B';
            ctx.beginPath();
            ctx.moveTo(0, trigY);
            ctx.lineTo(W, trigY);
            ctx.stroke();
            ctx.setLineDash([]);

            const totalTimeSec = (msDiv * 10) / 1000;
            const drawChannel = (
              sig: WaveformSignal | undefined,
              dcV: number,
              color: string,
              glow: string,
            ) => {
              ctx.strokeStyle = color;
              ctx.lineWidth = isCrt ? 2.6 : 2.2;
              ctx.shadowColor = glow;
              ctx.shadowBlur = isCrt ? 10 : 6;
              ctx.beginPath();
              for (let x = 0; x < W; x++) {
                const t = tNow + (x / W) * totalTimeSec;
                const val = running ? sampleWaveformAt(sig, t, dcV) : 0;
                const y = Math.max(6, Math.min(H - 6, zeroY - val * pxPerVolt));
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
              ctx.shadowBlur = 0;
            };

            drawChannel(ch1Sig, ch1V, isCrt ? '#4ADE80' : '#00F5D4', isCrt ? '#22C55E' : '#00F5D4');
            drawChannel(ch2Sig, ch2V, isCrt ? '#A3E635' : '#FF00E5', isCrt ? '#84CC16' : '#FF00E5');
          } else if (def.symbolType === 'spectrum_analyzer') {
            ctx.fillStyle = '#070816';
            ctx.fillRect(0, 0, W, H);

            // Grilla dB / Hz
            ctx.strokeStyle = 'rgba(236, 72, 153, 0.16)';
            ctx.lineWidth = 1;
            for (let i = 1; i < 8; i++) {
              ctx.beginPath();
              ctx.moveTo((W / 8) * i, 0);
              ctx.lineTo((W / 8) * i, H);
              ctx.stroke();
            }
            for (let j = 1; j < 6; j++) {
              ctx.beginPath();
              ctx.moveTo(0, (H / 6) * j);
              ctx.lineTo(W, (H / 6) * j);
              ctx.stroke();
            }

            // Muestreo y DFT real sobre 64 bins
            const spanHz = Math.max(100, Number(instrument.params.spanHz ?? 10000));
            const N = 128;
            const fs = spanHz * 2;
            const samples = new Array<number>(N);
            const activeSig: WaveformSignal = specSig || {
              waveform: running && specV > 0.2 ? 'square' : 'dc',
              freqHz: Math.max(100, spanHz * 0.15),
              vpp: specV,
              offsetV: specV / 2,
            };
            for (let n = 0; n < N; n++) {
              samples[n] = running ? sampleWaveformAt(activeSig, tNow + n / fs, specV) : 0;
            }
            // Eliminar componente DC medio para ver armónicos limpios
            const mean = samples.reduce((a, b) => a + b, 0) / N;
            const bins = N / 2;
            const barW = W / bins;

            let peakBin = 0;
            let peakDb = -80;

            for (let k = 0; k < bins; k++) {
              let re = 0;
              let im = 0;
              for (let n = 0; n < N; n++) {
                const angle = (2 * Math.PI * k * n) / N;
                const val = samples[n] - mean;
                re += val * Math.cos(angle);
                im -= val * Math.sin(angle);
              }
              const mag = Math.sqrt(re * re + im * im) / (N / 2);
              const noise = 0.004 * (0.5 + 0.5 * Math.sin(tNow * 8 + k * 1.7));
              const db = Math.max(-80, Math.min(10, 20 * Math.log10(Math.max(1e-4, mag + noise))));
              if (db > peakDb && k > 0) {
                peakDb = db;
                peakBin = k;
              }
              const norm = (db + 80) / 90;
              const barH = Math.max(2, norm * (H - 22));
              const grad = ctx.createLinearGradient(0, H - barH, 0, H);
              grad.addColorStop(0, '#FF00E5');
              grad.addColorStop(0.5, '#00F5D4');
              grad.addColorStop(1, '#0F4C5C');
              ctx.fillStyle = grad;
              ctx.fillRect(k * barW + 1, H - 18 - barH, Math.max(2, barW - 2), barH);
            }

            // Etiqueta pico fundamental
            const peakHz = Math.round((peakBin / bins) * spanHz);
            ctx.fillStyle = '#F8FAFC';
            ctx.font = 'bold 11px monospace';
            ctx.fillText(`Pico: ${peakHz} Hz (${peakDb.toFixed(1)} dB) · Span: 0–${spanHz} Hz`, 10, 16);
          } else if (def.symbolType === 'logic_analyzer') {
            ctx.fillStyle = '#031116';
            ctx.fillRect(0, 0, W, H);
            const colors = ['#00F5D4', '#38BDF8', '#22C55E', '#FACC15', '#F97316', '#EC4899', '#A855F7', '#EF4444'];
            const rowH = H / 8;
            for (let ch = 0; ch < 8; ch++) {
              const yBase = ch * rowH;
              ctx.strokeStyle = 'rgba(148,163,184,0.14)';
              ctx.beginPath();
              ctx.moveTo(0, yBase + rowH);
              ctx.lineTo(W, yBase + rowH);
              ctx.stroke();

              const pinKey = `${instrument.instanceId}:D${ch}`;
              const v = evalState.pinVoltages[pinKey] ?? 0;
              const sig = evalState.pinSignals[pinKey];

              ctx.fillStyle = colors[ch];
              ctx.font = 'bold 10px monospace';
              ctx.fillText(`D${ch}`, 6, yBase + rowH * 0.65);

              ctx.strokeStyle = colors[ch];
              ctx.lineWidth = 2;
              ctx.beginPath();
              for (let x = 32; x < W; x++) {
                const t = tNow + ((x - 32) / (W - 32)) * 0.05;
                const val = running ? sampleWaveformAt(sig, t, v) : 0;
                const high = val >= 1.8;
                const y = high ? yBase + 6 : yBase + rowH - 6;
                if (x === 32) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    def.symbolType,
    hold,
    running,
    instrument.instanceId,
    instrument.params,
    ch1V,
    ch2V,
    ch1Sig,
    ch2Sig,
    specV,
    specSig,
    evalState.pinVoltages,
    evalState.pinSignals,
    dynamicCanvasW,
    dynamicCanvasH,
  ]);

  const dmmMode = String(instrument.params.mode || 'VDC');
  const measuredR = evalState.measuredResistanceBetween(
    `${instrument.instanceId}:POS`,
    `${instrument.instanceId}:COM`,
  );

  const dmmReading = useMemo(() => {
    if (dmmMode === 'VDC') {
      return { value: running ? diffV.toFixed(2) : '0.00', unit: 'V DC', norm: Math.min(1, Math.abs(diffV) / 12) };
    }
    if (dmmMode === 'VAC') {
      const vrms = running && posSig ? (posSig.vpp / (2 * Math.SQRT2)) : 0;
      return { value: vrms.toFixed(2), unit: 'V AC RMS', norm: Math.min(1, vrms / 12) };
    }
    if (dmmMode === 'MA') {
      const ma = running ? (Math.abs(diffV) / 330) * 1000 : 0;
      return { value: ma.toFixed(1), unit: 'mA', norm: Math.min(1, ma / 50) };
    }
    if (dmmMode === 'OHM') {
      if (measuredR === null) return { value: 'OL', unit: 'Ω', norm: 0 };
      return {
        value: measuredR >= 1000 ? (measuredR / 1000).toFixed(2) : measuredR.toFixed(1),
        unit: measuredR >= 1000 ? 'kΩ' : 'Ω',
        norm: Math.min(1, 1 - Math.min(1, measuredR / 10000)),
      };
    }
    const isShort = measuredR !== null && measuredR < 50;
    return {
      value: isShort ? 'BEEP 🔊' : 'OPEN',
      unit: isShort ? `${measuredR?.toFixed(1)} Ω` : 'Sin continuidad',
      norm: isShort ? 1 : 0,
    };
  }, [dmmMode, running, diffV, posSig, measuredR]);

  const needleAngleDeg = -52 + dmmReading.norm * 104;

  return (
    <Paper
      elevation={16}
      onPointerDown={() => onFocus(instrument.instanceId)}
      sx={{
        position: 'fixed',
        left: winPos.x,
        top: winPos.y,
        width: winSize.width,
        height: winSize.height,
        minWidth: 320,
        minHeight: 240,
        zIndex,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 3,
        overflow: 'hidden',
        backgroundColor: '#031215',
        border: `2px solid ${def.accentColor}`,
        boxShadow: `0 18px 48px rgba(0, 0, 0, 0.72), 0 0 22px ${def.accentColor}33`,
      }}
    >
      {/* Barra de título arrastrable */}
      <Box
        onPointerDown={handleStartDragWindow}
        sx={{
          px: 1.75,
          py: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#04171A',
          borderBottom: '1px solid rgba(0,245,212,0.28)',
          cursor: draggingWin ? 'grabbing' : 'grab',
          userSelect: 'none',
          touchAction: 'none',
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <DragIndicatorRoundedIcon sx={{ color: 'rgba(148,163,184,0.75)', fontSize: 18 }} />
          <ScienceRoundedIcon sx={{ color: def.accentColor, fontSize: 19 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={800} noWrap>
              {def.name} ({instrument.label})
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
              {running ? 'Adquisición en vivo · Arrastra barra para mover' : 'En pausa — pulsa Play para energizar'}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          {!running && (
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<PlayArrowRoundedIcon sx={{ fontSize: '14px !important' }} />}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onToggleRunning}
              sx={{ py: 0.15, px: 0.9, fontSize: '0.68rem', fontWeight: 800 }}
            >
              Simular
            </Button>
          )}
          <IconButton
            size="small"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            sx={{ color: '#CBD5E1' }}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      {/* Contenido scrollable responsivo */}
      <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 2, backgroundColor: '#031215' }}>
        {/* TESTER DIGITAL Y ANALÓGICO */}
        {(def.symbolType === 'multimeter_digital' || def.symbolType === 'multimeter_analog') && (
          <Grid container spacing={2.5} alignItems="center">
            <Grid item xs={12} md={6}>
              <Paper
                sx={{
                  p: 2.5,
                  borderRadius: 3,
                  backgroundColor: '#0A1C16',
                  border: '2px solid rgba(250,204,21,0.45)',
                  textAlign: 'center',
                }}
              >
                {def.symbolType === 'multimeter_analog' && (
                  <svg width="100%" viewBox="0 0 260 135" style={{ marginBottom: 8 }}>
                    <rect x="8" y="8" width="244" height="120" rx="10" fill="#FEFCE8" stroke="#713F12" strokeWidth="2.5" />
                    <path d="M 35 108 A 95 95 0 0 1 225 108" fill="none" stroke="#1E293B" strokeWidth="3" />
                    <path d="M 52 108 A 78 78 0 0 1 208 108" fill="none" stroke="#DC2626" strokeWidth="1.6" strokeDasharray="4 4" />
                    {[-50, -30, -10, 10, 30, 50].map((deg, idx) => {
                      const rad = ((deg - 90) * Math.PI) / 180;
                      const x1 = 130 + 82 * Math.cos(rad);
                      const y1 = 112 + 82 * Math.sin(rad);
                      const x2 = 130 + 95 * Math.cos(rad);
                      const y2 = 112 + 95 * Math.sin(rad);
                      return (
                        <g key={deg}>
                          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0F172A" strokeWidth="2" />
                          <text
                            x={130 + 68 * Math.cos(rad)}
                            y={112 + 68 * Math.sin(rad)}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="800"
                            fill="#0F172A"
                          >
                            {idx * 2}
                          </text>
                        </g>
                      );
                    })}
                    {/* Aguja animada */}
                    <g transform={`translate(130, 112) rotate(${needleAngleDeg})`}>
                      <line x1="0" y1="0" x2="0" y2="-88" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" />
                      <circle cx="0" cy="0" r="6" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
                    </g>
                    <text x="130" y="122" textAnchor="middle" fontSize="9" fontWeight="800" fill="#475569">
                      MAGIA GALVANÓMETRO · {dmmMode}
                    </text>
                  </svg>
                )}

                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    backgroundColor: '#1A2E1A',
                    border: '2px inset #365314',
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                >
                  <Typography variant="h3" fontWeight={900} sx={{ color: '#A3E635', letterSpacing: 2 }}>
                    {dmmReading.value}
                  </Typography>
                  <Typography variant="subtitle2" sx={{ color: '#BEF264', fontWeight: 700 }}>
                    {dmmReading.unit}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Punta Roja (+): {posV.toFixed(2)}V · Punta Negra (COM): {comV.toFixed(2)}V
                </Typography>
              </Paper>
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
                Selector de Rango / Medición
              </Typography>
              <ToggleButtonGroup
                orientation="vertical"
                exclusive
                fullWidth
                value={dmmMode}
                onChange={(_, val) => val && onUpdateParams(instrument.instanceId, { mode: val })}
              >
                <ToggleButton value="VDC">V DC — Voltaje Continuo</ToggleButton>
                <ToggleButton value="VAC">V AC — Voltaje Alterno (RMS)</ToggleButton>
                <ToggleButton value="MA">mA — Corriente Estimada</ToggleButton>
                <ToggleButton value="OHM">Ω — Óhmetro (Resistencia)</ToggleButton>
                <ToggleButton value="CONT">🔊 Continuidad (Buzzer)</ToggleButton>
              </ToggleButtonGroup>
            </Grid>
          </Grid>
        )}

        {/* OSCILOSCOPIO DIGITAL Y ANALÓGICO CRT */}
        {(def.symbolType === 'oscilloscope_digital' || def.symbolType === 'oscilloscope_analog') && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box
              sx={{
                borderRadius: 2.5,
                overflow: 'hidden',
                border: `2px solid ${def.accentColor}`,
                backgroundColor: '#020B12',
              }}
            >
              <canvas
                ref={canvasRef}
                width={dynamicCanvasW}
                height={dynamicCanvasH}
                style={{ width: '100%', height: dynamicCanvasH, display: 'block' }}
              />
            </Box>

            {/* Indicadores numéricos en tiempo real (Amplitud y Frecuencia) — exclusivos del Osciloscopio Digital */}
            {def.symbolType === 'oscilloscope_digital' && (() => {
              const ch1Read = computeOscilloscopeReadout(ch1Sig, ch1V, running);
              const ch2Read = computeOscilloscopeReadout(ch2Sig, ch2V, running);
              const showCh2 = ch2Read.status !== 'idle' || Math.abs(ch2V) >= 0.005;
              return (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: showCh2 ? 'repeat(2, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))',
                    gap: 1,
                    p: 1,
                    borderRadius: 2,
                    backgroundColor: 'rgba(2, 16, 24, 0.92)',
                    border: '1px solid rgba(0, 245, 212, 0.35)',
                  }}
                >
                  <Box
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      backgroundColor: 'rgba(0, 245, 212, 0.08)',
                      border: '1px solid rgba(0, 245, 212, 0.25)',
                    }}
                  >
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 800, display: 'block', fontSize: '0.66rem' }}>
                      CH1 · AMPLITUD ({ch1Read.status === 'signal' ? 'Vp / Vpp' : ch1Read.waveformLabel})
                    </Typography>
                    <Typography
                      variant="subtitle1"
                      sx={{
                        color: '#00F5D4',
                        fontWeight: 900,
                        fontFamily: '"JetBrains Mono", monospace',
                        lineHeight: 1.2,
                      }}
                    >
                      {ch1Read.amplitudeLabel}
                      {ch1Read.status === 'signal' && (
                        <Typography
                          component="span"
                          variant="caption"
                          sx={{ ml: 0.75, color: '#67E8F9', fontWeight: 700, fontFamily: 'monospace' }}
                        >
                          ({ch1Read.vppLabel} pp)
                        </Typography>
                      )}
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      backgroundColor: 'rgba(56, 189, 248, 0.08)',
                      border: '1px solid rgba(56, 189, 248, 0.28)',
                    }}
                  >
                    <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 800, display: 'block', fontSize: '0.66rem' }}>
                      CH1 · FRECUENCIA {ch1Read.periodLabel !== '—' ? `(T = ${ch1Read.periodLabel})` : ''}
                    </Typography>
                    <Typography
                      variant="subtitle1"
                      sx={{
                        color: '#38BDF8',
                        fontWeight: 900,
                        fontFamily: '"JetBrains Mono", monospace',
                        lineHeight: 1.2,
                      }}
                    >
                      {ch1Read.frequencyLabel}
                    </Typography>
                  </Box>

                  {showCh2 && (
                    <>
                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.55,
                          borderRadius: 1.5,
                          backgroundColor: 'rgba(255, 0, 229, 0.08)',
                          border: '1px solid rgba(255, 0, 229, 0.25)',
                        }}
                      >
                        <Typography variant="caption" sx={{ color: '#F0ABFC', fontWeight: 800, fontFamily: 'monospace', fontSize: '0.72rem' }}>
                          CH2 Amplitud: {ch2Read.amplitudeLabel}
                          {ch2Read.status === 'signal' ? ` (${ch2Read.vppLabel} pp)` : ''}
                        </Typography>
                      </Box>
                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.55,
                          borderRadius: 1.5,
                          backgroundColor: 'rgba(255, 0, 229, 0.08)',
                          border: '1px solid rgba(255, 0, 229, 0.25)',
                        }}
                      >
                        <Typography variant="caption" sx={{ color: '#F0ABFC', fontWeight: 800, fontFamily: 'monospace', fontSize: '0.72rem' }}>
                          CH2 Frecuencia: {ch2Read.frequencyLabel}
                        </Typography>
                      </Box>
                    </>
                  )}
                </Box>
              );
            })()}

            <Grid container spacing={2} alignItems="center">
              <Grid item xs={6} sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>V / div</InputLabel>
                  <Select
                    label="V / div"
                    value={Number(instrument.params.vDiv ?? 2)}
                    onChange={(e) => onUpdateParams(instrument.instanceId, { vDiv: Number(e.target.value) })}
                  >
                    {[0.5, 1, 2, 5].map((v) => (
                      <MenuItem key={v} value={v}>
                        {v} V/div
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6} sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>ms / div</InputLabel>
                  <Select
                    label="ms / div"
                    value={Number(instrument.params.msDiv ?? 5)}
                    onChange={(e) => onUpdateParams(instrument.instanceId, { msDiv: Number(e.target.value) })}
                  >
                    {[0.2, 1, 5, 20, 100].map((ms) => (
                      <MenuItem key={ms} value={ms}>
                        {ms} ms/div
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <Typography variant="caption" fontWeight={700}>
                  Nivel de Trigger: {Number(instrument.params.triggerV ?? 1.5).toFixed(1)} V
                </Typography>
                <Slider
                  size="small"
                  min={0}
                  max={10}
                  step={0.1}
                  value={Number(instrument.params.triggerV ?? 1.5)}
                  onChange={(_, v) => onUpdateParams(instrument.instanceId, { triggerV: v as number })}
                />
              </Grid>
              <Grid item xs={12} sm={2}>
                <Button
                  fullWidth
                  variant={hold ? 'contained' : 'outlined'}
                  color={hold ? 'warning' : 'primary'}
                  onClick={() => setHold((h) => !h)}
                >
                  {hold ? 'Reanudar' : 'HOLD'}
                </Button>
              </Grid>
            </Grid>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Chip
                  size="small"
                  label={`CH1: ${ch1V.toFixed(2)}V ${ch1Sig ? `· ${ch1Sig.freqHz} Hz (${ch1Sig.waveform})` : '(DC)'}`}
                  sx={{ backgroundColor: 'rgba(0,245,212,0.16)', color: '#00F5D4', fontWeight: 700 }}
                />
                <Chip
                  size="small"
                  label={`CH2: ${ch2V.toFixed(2)}V ${ch2Sig ? `· ${ch2Sig.freqHz} Hz (${ch2Sig.waveform})` : '(DC)'}`}
                  sx={{ backgroundColor: 'rgba(255,0,229,0.16)', color: '#FF66EE', fontWeight: 700 }}
                />
              </Box>
              <Button
                size="small"
                variant="outlined"
                color="info"
                startIcon={<HelpOutlineRoundedIcon />}
                onClick={() => setOscUsageOpen(true)}
                sx={{ fontWeight: 800, borderRadius: 2, px: 1.5 }}
              >
                Uso
              </Button>
            </Box>

            <OscilloscopeUsageModal
              open={oscUsageOpen}
              onClose={() => setOscUsageOpen(false)}
              isAnalog={def.symbolType === 'oscilloscope_analog'}
              vDiv={Number(instrument.params.vDiv ?? 2)}
              msDiv={Number(instrument.params.msDiv ?? 5)}
            />
          </Box>
        )}

        {/* ANALIZADOR DE ESPECTRO (FFT) */}
        {def.symbolType === 'spectrum_analyzer' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ borderRadius: 2.5, overflow: 'hidden', border: '2px solid #EC4899' }}>
              <canvas
                ref={canvasRef}
                width={dynamicCanvasW}
                height={dynamicCanvasH}
                style={{ width: '100%', height: dynamicCanvasH, display: 'block' }}
              />
            </Box>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Ancho de Banda (Span)</InputLabel>
                <Select
                  label="Ancho de Banda (Span)"
                  value={Number(instrument.params.spanHz ?? 10000)}
                  onChange={(e) => onUpdateParams(instrument.instanceId, { spanHz: Number(e.target.value) })}
                >
                  {[500, 2000, 10000, 50000, 100000].map((hz) => (
                    <MenuItem key={hz} value={hz}>
                      0 – {hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button variant={hold ? 'contained' : 'outlined'} onClick={() => setHold((h) => !h)}>
                {hold ? 'Reanudar FFT' : 'Congelar Espectro'}
              </Button>
              <Typography variant="caption" color="text.secondary">
                Conecta SIG IN a un Generador de Señales, NE555 o salida PWM para observar los armónicos en Hz/dB.
              </Typography>
            </Box>
          </Box>
        )}

        {/* GENERADOR DE SEÑALES */}
        {def.symbolType === 'signal_generator' && (
          <Grid container spacing={2.5}>
            <Grid item xs={12}>
              <ToggleButtonGroup
                exclusive
                fullWidth
                value={String(instrument.params.waveform || 'sine')}
                onChange={(_, val) => val && onUpdateParams(instrument.instanceId, { waveform: val })}
              >
                <ToggleButton value="sine">〰️ Senoidal</ToggleButton>
                <ToggleButton value="square">⎍ Cuadrada</ToggleButton>
                <ToggleButton value="triangle">△ Triangular</ToggleButton>
                <ToggleButton value="sawtooth">◿ Sierra</ToggleButton>
              </ToggleButtonGroup>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="caption" fontWeight={700}>
                Frecuencia: {Number(instrument.params.freqHz ?? 1000)} Hz (1 Hz – 100 kHz)
              </Typography>
              <TextField
                fullWidth
                size="small"
                type="number"
                sx={{ mt: 0.75 }}
                inputProps={{ min: 1, max: 100000 }}
                value={Number(instrument.params.freqHz ?? 1000)}
                onChange={(e) =>
                  onUpdateParams(instrument.instanceId, {
                    freqHz: Math.max(1, Math.min(100000, Number(e.target.value) || 1)),
                  })
                }
              />
              <Slider
                size="small"
                min={0}
                max={5}
                step={0.05}
                value={Math.log10(Math.max(1, Number(instrument.params.freqHz ?? 1000)))}
                onChange={(_, v) =>
                  onUpdateParams(instrument.instanceId, { freqHz: Math.round(Math.pow(10, v as number)) })
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="caption" fontWeight={700}>
                Amplitud Pico-a-Pico (Vpp): {Number(instrument.params.vpp ?? 3.3).toFixed(1)} V
              </Typography>
              <Slider
                size="small"
                min={0.2}
                max={12}
                step={0.1}
                value={Number(instrument.params.vpp ?? 3.3)}
                onChange={(_, v) => onUpdateParams(instrument.instanceId, { vpp: v as number })}
              />
              <Typography variant="caption" fontWeight={700}>
                Offset DC: {Number(instrument.params.offsetV ?? 1.65).toFixed(2)} V
              </Typography>
              <Slider
                size="small"
                min={-5}
                max={6}
                step={0.05}
                value={Number(instrument.params.offsetV ?? 1.65)}
                onChange={(_, v) => onUpdateParams(instrument.instanceId, { offsetV: v as number })}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={instrument.params.enabled !== false}
                    onChange={(_, checked) => onUpdateParams(instrument.instanceId, { enabled: checked })}
                    color="success"
                  />
                }
                label="Salida OUT Activa (Inyectar señal al nodo conectado)"
              />
            </Grid>
          </Grid>
        )}

        {/* PUNTA LÓGICA */}
        {def.symbolType === 'logic_probe' && (
          <Box sx={{ textAlign: 'center', py: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3, mb: 2 }}>
              {[
                { label: 'HIGH (1)', active: running && probeV >= 2.0, color: '#EF4444' },
                { label: 'PULSO ⚡', active: running && Boolean(probeSig && probeSig.freqHz > 0), color: '#FACC15' },
                { label: 'LOW (0)', active: running && probeV <= 0.8 && !probeSig, color: '#22C55E' },
              ].map((led) => (
                <Paper
                  key={led.label}
                  sx={{
                    px: 3,
                    py: 2,
                    borderRadius: 3,
                    border: `2px solid ${led.active ? led.color : 'rgba(148,163,184,0.25)'}`,
                    backgroundColor: led.active ? `${led.color}22` : '#07161B',
                    boxShadow: led.active ? `0 0 18px ${led.color}66` : 'none',
                  }}
                >
                  <Box
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      mx: 'auto',
                      mb: 1,
                      backgroundColor: led.active ? led.color : '#1E293B',
                    }}
                  />
                  <Typography variant="subtitle2" fontWeight={800}>
                    {led.label}
                  </Typography>
                </Paper>
              ))}
            </Box>
            <Typography variant="body2" color="text.secondary">
              Tensión detectada en TIP: <strong>{probeV.toFixed(2)} V</strong>
              {probeSig ? ` · Frecuencia: ${probeSig.freqHz} Hz` : ''}
            </Typography>
          </Box>
        )}

        {/* ANALIZADOR LÓGICO 8 CANALES */}
        {def.symbolType === 'logic_analyzer' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ borderRadius: 2.5, overflow: 'hidden', border: '2px solid #14B8A6' }}>
              <canvas
                ref={canvasRef}
                width={dynamicCanvasW}
                height={dynamicCanvasH}
                style={{ width: '100%', height: dynamicCanvasH, display: 'block' }}
              />
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                Cronograma digital 8 canales (D0–D7). Cablea cualquier pin digital del MCU, 74HCxx, NE555 o CD4017.
              </Typography>
              <Button size="small" variant={hold ? 'contained' : 'outlined'} onClick={() => setHold((h) => !h)}>
                {hold ? 'Reanudar Captura' : 'Pausar Cronograma'}
              </Button>
            </Box>
          </Box>
        )}
      </Box>

      {/* Pie + Tirador de redimensionamiento en esquina inferior derecha */}
      <Box
        sx={{
          px: 1.5,
          py: 0.65,
          backgroundColor: '#04171A',
          borderTop: '1px solid rgba(0,245,212,0.18)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
          position: 'relative',
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
          {winSize.width}×{winSize.height}px · Arrastra esquina ↘ para redimensionar
        </Typography>
        <Button size="small" onClick={onClose} variant="outlined" color="primary" sx={{ mr: 2.5, py: 0.25 }}>
          Cerrar
        </Button>

        {/* Tirador de redimensionamiento */}
        <Box
          onPointerDown={handleStartResizeWindow}
          title="Arrastra para cambiar el tamaño de la ventana"
          sx={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 24,
            height: 24,
            cursor: 'nwse-resize',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            p: 0.4,
            touchAction: 'none',
            userSelect: 'none',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14">
            <line x1="4" y1="13" x2="13" y2="4" stroke="#00F5D4" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="8" y1="13" x2="13" y2="8" stroke="#00F5D4" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="11.5" y1="13" x2="13" y2="11.5" stroke="#00F5D4" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </Box>
      </Box>
    </Paper>
  );
};

// =============================================================================
// 4. MODAL ADMINISTRADOR DE LIBRERÍAS DE COMPONENTES (`ide.customComponentLibraries`)
// =============================================================================
interface AdminLibraryManagerDialogProps {
  open: boolean;
  onClose: () => void;
  customComponents: ElectronicComponentDef[];
  onSaved: (nextList: ElectronicComponentDef[]) => void;
}

const AdminLibraryManagerDialog: React.FC<AdminLibraryManagerDialogProps> = ({
  open,
  onClose,
  customComponents,
  onSaved,
}) => {
  const [tab, setTab] = useState<'create' | 'json'>('create');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Formulario nuevo componente
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ComponentCategory>('DIGITAL_IC');
  const [libraryName, setLibraryName] = useState('Librería Institucional');
  const [symbolType, setSymbolType] = useState<ComponentSymbolType>('ic_dip');
  const [pinsText, setPinsText] = useState('VCC, GND, IN1, IN2, OUT');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState('#00F5D4');

  // Editor JSON
  const [jsonText, setJsonText] = useState('');

  useEffect(() => {
    if (open) {
      setJsonText(JSON.stringify(customComponents, null, 2));
      setError(null);
      setSuccessMsg(null);
    }
  }, [open, customComponents]);

  const persistList = async (nextList: ElectronicComponentDef[], feedback: string) => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload = JSON.stringify(nextList);
      await systemSettingsApi.adminUpdate([{ key: 'ide.customComponentLibraries', value: payload }]);
      onSaved(nextList);
      setSuccessMsg(feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar librería en SystemSetting.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddComponent = async () => {
    if (!name.trim()) {
      setError('El nombre del componente es obligatorio.');
      return;
    }
    const pinsList = pinsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 24);
    const newComp: ElectronicComponentDef = {
      id: `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`,
      name: name.trim(),
      shortLabel: name.trim().slice(0, 24),
      category,
      libraryName: libraryName.trim() || 'Librería Personalizada',
      symbolType,
      description: description.trim() || 'Componente electrónico personalizado de la plataforma.',
      width: 132,
      height: Math.max(66, Math.ceil(Math.max(2, pinsList.length) / 2) * 20 + 26),
      accentColor,
      pins: (pinsList.length > 0 ? pinsList : ['IN', 'OUT']).map((lbl, idx) => ({
        id: `p${idx + 1}`,
        label: lbl,
        side: idx % 2 === 0 ? 'left' : 'right',
        type: /^(vcc|3v3|5v|vin|\+)$/i.test(lbl)
          ? 'power'
          : /^(gnd|vss|-)$/i.test(lbl)
            ? 'gnd'
            : 'signal',
      })),
      defaultParams: {},
      isCustom: true,
    };

    const next = [...customComponents, newComp];
    await persistList(next, `Componente "${newComp.name}" añadido y publicado en vivo.`);
    setName('');
    setDescription('');
  };

  const handleDeleteCustom = async (id: string) => {
    const next = customComponents.filter((c) => c.id !== id);
    await persistList(next, 'Componente eliminado de la librería personalizada.');
  };

  const handleSaveJson = async () => {
    const check = validateComponentLibraryImportJson(jsonText);
    if (!check.valid) {
      setError(check.error || 'JSON inválido.');
      return;
    }
    await persistList(check.components, `Librería JSON importada (${check.components.length} componentes).`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 256 * 1024) {
      setError('El archivo supera el máximo de 256 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setJsonText(String(reader.result || '[]'));
      setTab('json');
    };
    reader.readAsText(file);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(customComponents, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'magia-custom-component-libraries.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsRoundedIcon color="primary" />
          <Typography variant="h6" fontWeight={800}>
            Administrar Librerías de Componentes Electrónicos
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Alert severity="info" sx={{ mb: 2 }}>
          Los componentes que crees o importes aquí se guardan en <code>SystemSetting</code> (
          <code>ide.customComponentLibraries</code>) y aparecen inmediatamente en el Simulador y Esquemáticos para todos
          los usuarios sin tocar código fuente.
        </Alert>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {successMsg && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {successMsg}
          </Alert>
        )}

        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="create" label={`Crear / Gestionar (${customComponents.length})`} />
          <Tab value="json" label="Importar / Exportar Librería JSON" />
        </Tabs>

        {tab === 'create' ? (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Nombre del Componente (ej. Puente H L298N)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Nombre de Librería (ej. Robótica Potencia)"
                value={libraryName}
                onChange={(e) => setLibraryName(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Categoría</InputLabel>
                <Select
                  label="Categoría"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComponentCategory)}
                >
                  {(Object.keys(COMPONENT_CATEGORY_META) as ComponentCategory[]).map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {COMPONENT_CATEGORY_META[cat].label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Símbolo SVG</InputLabel>
                <Select
                  label="Símbolo SVG"
                  value={symbolType}
                  onChange={(e) => setSymbolType(e.target.value as ComponentSymbolType)}
                >
                  <MenuItem value="ic_dip">Circuito Integrado (DIP)</MenuItem>
                  <MenuItem value="mcu">Microcontrolador / Placa</MenuItem>
                  <MenuItem value="generic">Módulo Genérico</MenuItem>
                  <MenuItem value="resistor">Resistencia</MenuItem>
                  <MenuItem value="capacitor">Capacitor</MenuItem>
                  <MenuItem value="opamp">Amplificador Operacional</MenuItem>
                  <MenuItem value="led">LED / Indicador</MenuItem>
                  <MenuItem value="connector">Conector / Bornera</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                size="small"
                label="Color Acento (#HEX)"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Pines separados por coma (ej. VCC, GND, ENA, IN1, IN2, OUT1, OUT2)"
                value={pinsText}
                onChange={(e) => setPinsText(e.target.value)}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Descripción técnica"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Grid>
            <Grid item xs={12}>
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddRoundedIcon />}
                disabled={saving}
                onClick={handleAddComponent}
              >
                {saving ? 'Guardando...' : 'Añadir Componente a la Plataforma'}
              </Button>
            </Grid>

            {customComponents.length > 0 && (
              <Grid item xs={12}>
                <Divider sx={{ my: 1 }} />
                <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
                  Componentes Personalizados Activos ({customComponents.length})
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 200, overflowY: 'auto' }}>
                  {customComponents.map((c) => (
                    <Paper
                      key={c.id}
                      sx={{
                        px: 1.5,
                        py: 1,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        border: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      <Box>
                        <Typography variant="body2" fontWeight={700}>
                          {c.name}{' '}
                          <Chip size="small" label={c.libraryName} sx={{ ml: 0.75, height: 18, fontSize: '0.68rem' }} />
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {c.pins.map((p) => p.label).join(' · ')}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        color="error"
                        disabled={saving}
                        onClick={() => handleDeleteCustom(c.id)}
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </IconButton>
                    </Paper>
                  ))}
                </Box>
              </Grid>
            )}
          </Grid>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button component="label" size="small" variant="outlined" startIcon={<UploadFileRoundedIcon />}>
                Cargar Archivo .JSON
                <input type="file" hidden accept=".json,application/json" onChange={handleFileUpload} />
              </Button>
              <Button size="small" variant="outlined" startIcon={<DownloadRoundedIcon />} onClick={handleExportJson}>
                Exportar JSON Actual
              </Button>
            </Box>
            <TextField
              multiline
              minRows={10}
              maxRows={16}
              fullWidth
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              InputProps={{ sx: { fontFamily: '"JetBrains Mono", monospace', fontSize: '0.78rem' } }}
            />
            <Button variant="contained" color="secondary" disabled={saving} onClick={handleSaveJson}>
              {saving ? 'Validando y Guardando...' : 'Validar e Importar Librería JSON'}
            </Button>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
};

// =============================================================================
// 5. RENDERIZADOR SVG DE COMPONENTES HÍBRIDOS (ESTILO FRITZING + WOKWI)
// =============================================================================
interface ComponentSvgProps {
  comp: PlacedComponent;
  def: ElectronicComponentDef;
  selected: boolean;
  evalState: CircuitEvalState;
  running: boolean;
  oledLines: Array<{ text: string; x: number; y: number }>;
  builtinLedOn: boolean;
  onPointerDownBody: (e: React.PointerEvent, comp: PlacedComponent) => void;
  onClickBody: (e: React.MouseEvent, comp: PlacedComponent, def: ElectronicComponentDef) => void;
  onContextMenuBody: (e: React.MouseEvent, comp: PlacedComponent) => void;
  onClickPin: (e: React.MouseEvent, compId: string, pinId: string) => void;
  onHoverPin: (info: { label: string; voltage: number; x: number; y: number } | null) => void;
  wiringStart: { compId: string; pinId: string } | null;
  lightMode?: boolean;
}

const ComponentSvgNode: React.FC<ComponentSvgProps> = ({
  comp,
  def,
  selected,
  evalState,
  running,
  oledLines,
  builtinLedOn,
  onPointerDownBody,
  onClickBody,
  onContextMenuBody,
  onClickPin,
  onHoverPin,
  wiringStart,
  lightMode = false,
}) => {
  const { width: w, height: h } = def;
  const cx = w / 2;
  const cy = h / 2;
  const isInstrument = def.category === 'INSTRUMENTS';
  const ledB = evalState.ledBrightness[comp.instanceId] ?? 0;
  const segs = evalState.sevenSegStates[comp.instanceId] || {};
  const rgb = evalState.rgbColors[comp.instanceId] || { r: 0, g: 0, b: 0 };

  const selStroke = lightMode ? '#0284C7' : '#00F5D4';
  const cardBg = lightMode ? '#FFFFFF' : '#081C21';
  const cardBgSoft = lightMode ? 'rgba(255,255,255,0.94)' : 'rgba(4,23,26,0.72)';
  const leadColor = lightMode ? '#475569' : '#CBD5E1';
  const primaryTxt = lightMode ? '#0F172A' : '#E2E8F0';
  const secondaryTxt = lightMode ? '#334155' : '#94A3B8';
  const warmTxt = lightMode ? '#92400E' : '#FDE68A';
  const hasDarkBody =
    def.symbolType === 'mcu' ||
    def.symbolType === 'lcd_16x2' ||
    def.symbolType === 'glcd' ||
    def.symbolType === 'oled' ||
    def.symbolType === 'seven_seg';

  const renderSymbolBody = () => {
    const highResBody = renderHighResComponentArtwork({
      comp,
      def,
      selected,
      running,
      builtinLedOn,
      ledBrightness: ledB,
      currentMa: evalState.componentCurrentsMa[comp.instanceId] ?? 0,
      lightMode,
    });
    if (highResBody) return highResBody;

    switch (def.symbolType) {
      case 'mcu':
        return (
          <>
            <rect width={w} height={h} rx="10" fill="#0B2230" stroke={selected ? selStroke : def.accentColor} strokeWidth={selected ? 3 : 2} />
            <rect x="28" y="24" width={w - 56} height={h - 48} rx="5" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
            <text x={cx} y={cy - 6} textAnchor="middle" fill={def.accentColor} fontSize="11" fontWeight="800">
              {def.shortLabel}
            </text>
            <text x={cx} y={cy + 9} textAnchor="middle" fill="#CBD5E1" fontSize="8">
              {comp.label} · {Number(comp.params.voltageV ?? def.defaultParams.voltageV ?? 3.3)}V
            </text>
            <circle
              cx={cx - 16}
              cy={h - 14}
              r="4.5"
              fill={running ? '#10B981' : '#334155'}
            />
            <circle
              cx={cx + 16}
              cy={h - 14}
              r="5"
              fill={running && builtinLedOn ? '#38BDF8' : '#1E293B'}
              stroke="#38BDF8"
              strokeWidth="1.2"
            />
          </>
        );

      case 'resistor': {
        const ohms = Number(comp.params.resistanceOhm ?? 330);
        const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
        const { bands: [b1, b2, b3, b4] } = computeResistorEiaBands(ohms);
        const lbl = ohmsToDisplayUnit(ohms, unitHint).formatted;
        return (
          <>
            <rect width={w} height={h} rx="8" fill={cardBgSoft} stroke={selected ? selStroke : lightMode ? '#B45309' : 'rgba(245,158,11,0.45)'} strokeWidth={selected ? 2.5 : 1.3} />
            <line x1="2" y1={cy} x2="22" y2={cy} stroke={leadColor} strokeWidth="3" />
            <line x1={w - 22} y1={cy} x2={w - 2} y2={cy} stroke={leadColor} strokeWidth="3" />
            <rect x="22" y={cy - 11} width={w - 44} height="22" rx="6" fill="#E5C07B" stroke="#92400E" strokeWidth="1.4" />
            <rect x="34" y={cy - 11} width="6" height="22" fill={b1} />
            <rect x="46" y={cy - 11} width="6" height="22" fill={b2} />
            <rect x="58" y={cy - 11} width="6" height="22" fill={b3} />
            <rect x="74" y={cy - 11} width="5" height="22" fill={b4} />
            <text x={cx} y={h - 4} textAnchor="middle" fill={warmTxt} fontSize="8.5" fontWeight="800">
              {comp.label}: {lbl}
            </text>
          </>
        );
      }

      case 'potentiometer': {
        const pct = Number(comp.params.wiperPct ?? 50);
        const angle = -130 + (pct / 100) * 260;
        return (
          <>
            <rect width={w} height={h} rx="10" fill={lightMode ? '#FFFFFF' : '#0B1F26'} stroke={selected ? selStroke : '#EA580C'} strokeWidth={selected ? 2.5 : 1.5} />
            <circle cx={cx} cy={cy - 4} r="20" fill={lightMode ? '#E2E8F0' : '#1E293B'} stroke="#EA580C" strokeWidth="2" />
            <g transform={`translate(${cx}, ${cy - 4}) rotate(${angle})`}>
              <line x1="0" y1="0" x2="0" y2="-16" stroke={selStroke} strokeWidth="3" strokeLinecap="round" />
            </g>
            <text x={cx} y={h - 6} textAnchor="middle" fill={lightMode ? '#9A3412' : '#FDBA74'} fontSize="8.5" fontWeight="800">
              {comp.label} · {pct}%
            </text>
          </>
        );
      }

      case 'capacitor': {
        const uf = Number(comp.params.capacitanceUf ?? 10);
        const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
        const capLbl = ufToDisplayUnit(uf, unitHint).formatted;
        const pol = Boolean(comp.params.polarized);
        return (
          <>
            <rect width={w} height={h} rx="8" fill={cardBg} stroke={selected ? selStroke : def.accentColor} strokeWidth={selected ? 2.5 : 1.5} />
            <line x1="2" y1={cy} x2={cx - 8} y2={cy} stroke={leadColor} strokeWidth="2.5" />
            <line x1={cx + 8} y1={cy} x2={w - 2} y2={cy} stroke={leadColor} strokeWidth="2.5" />
            <line x1={cx - 8} y1={cy - 14} x2={cx - 8} y2={cy + 14} stroke={def.accentColor} strokeWidth="3.5" />
            <line x1={cx + 8} y1={cy - 14} x2={cx + 8} y2={cy + 14} stroke={def.accentColor} strokeWidth="3.5" />
            {pol && (
              <text x={cx - 18} y={cy - 6} fill="#DC2626" fontSize="11" fontWeight="900">
                +
              </text>
            )}
            <text x={cx} y={h - 4} textAnchor="middle" fill={primaryTxt} fontSize="8.5" fontWeight="800">
              {comp.label}: {capLbl}
            </text>
          </>
        );
      }

      case 'inductor': {
        const mh = Number(comp.params.inductanceMh ?? 10);
        const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
        const indLbl = mhToDisplayUnit(mh, unitHint).formatted;
        return (
          <>
            <rect width={w} height={h} rx="8" fill={cardBg} stroke={selected ? selStroke : '#D97706'} strokeWidth={selected ? 2.5 : 1.5} />
            <path
              d={`M 4 ${cy} L 20 ${cy} Q 28 ${cy - 18} 36 ${cy} Q 44 ${cy - 18} 52 ${cy} Q 60 ${cy - 18} 68 ${cy} Q 76 ${cy - 18} 84 ${cy} L ${w - 4} ${cy}`}
              fill="none"
              stroke={lightMode ? '#B45309' : '#F59E0B'}
              strokeWidth="2.6"
            />
            <text x={cx} y={h - 5} textAnchor="middle" fill={warmTxt} fontSize="8.5" fontWeight="800">
              {comp.label}: {indLbl}
            </text>
          </>
        );
      }

      case 'battery':
      case 'dc_source':
        return (
          <>
            <rect width={w} height={h} rx="9" fill={lightMode ? '#FFF7ED' : '#1E1014'} stroke={selected ? selStroke : def.accentColor} strokeWidth={selected ? 2.5 : 1.8} />
            <text x={cx} y="22" textAnchor="middle" fill={lightMode ? '#B91C1C' : def.accentColor} fontSize="10" fontWeight="900">
              {def.symbolType === 'battery' ? '🔋 BATERÍA' : '⚡ FUENTE DC'}
            </text>
            <text x={cx} y="42" textAnchor="middle" fill={lightMode ? '#0F172A' : '#F8FAFC'} fontSize="14" fontWeight="900" fontFamily="monospace">
              {Number(comp.params.voltageV ?? 5).toFixed(1)} V
            </text>
            <text x={cx} y={h - 6} textAnchor="middle" fill={secondaryTxt} fontSize="8" fontWeight="700">
              {comp.label}
            </text>
          </>
        );

      case 'gnd':
        return (
          <>
            <rect width={w} height={h} rx="8" fill={lightMode ? '#FFFFFF' : 'rgba(15,23,42,0.7)'} stroke={selected ? selStroke : '#64748B'} strokeWidth={selected ? 2.5 : 1.4} />
            <line x1={cx} y1="2" x2={cx} y2="24" stroke={lightMode ? '#334155' : '#94A3B8'} strokeWidth="2.5" />
            <line x1={cx - 18} y1="24" x2={cx + 18} y2="24" stroke={lightMode ? '#0F172A' : '#CBD5E1'} strokeWidth="2.8" />
            <line x1={cx - 12} y1="31" x2={cx + 12} y2="31" stroke={lightMode ? '#0F172A' : '#CBD5E1'} strokeWidth="2.4" />
            <line x1={cx - 6} y1="38" x2={cx + 6} y2="38" stroke={lightMode ? '#0F172A' : '#CBD5E1'} strokeWidth="2" />
            <text x={cx} y={h - 3} textAnchor="middle" fill={secondaryTxt} fontSize="8" fontWeight="800">
              GND (0V)
            </text>
          </>
        );

      case 'power_rail': {
        const netLbl = String(comp.params.powerNet ?? def.defaultParams.powerNet ?? def.shortLabel ?? 'VCC');
        const vVal = Number(comp.params.voltageV ?? def.defaultParams.voltageV ?? 5);
        const railStroke = running ? def.accentColor : lightMode ? '#C2410C' : '#FB923C';
        return (
          <>
            <rect
              width={w}
              height={h}
              rx="8"
              fill={lightMode ? '#FFF7ED' : 'rgba(30, 16, 10, 0.85)'}
              stroke={selected ? selStroke : railStroke}
              strokeWidth={selected ? 2.5 : 1.6}
            />
            <line x1={cx} y1={h - 2} x2={cx} y2="22" stroke={railStroke} strokeWidth="2.6" />
            {def.id === 'power_vcc' ? (
              <polyline
                points={`${cx - 10},28 ${cx},18 ${cx + 10},28`}
                fill="none"
                stroke={railStroke}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <>
                <line x1={cx - 14} y1="21" x2={cx + 14} y2="21" stroke={railStroke} strokeWidth="3" strokeLinecap="round" />
                <circle cx={cx} cy="21" r="2.6" fill={railStroke} />
              </>
            )}
            <text x={cx} y="14" textAnchor="middle" fill={lightMode ? '#9A3412' : '#FFF7ED'} fontSize="9.5" fontWeight="900" fontFamily="monospace">
              {netLbl}
            </text>
            <text x={cx} y={h - 4} textAnchor="middle" fill={lightMode ? '#C2410C' : '#FDBA74'} fontSize="7" fontWeight="700" fontFamily="monospace">
              {running ? `${vVal.toFixed(1)}V` : 'OFF'}
            </text>
          </>
        );
      }

      case 'led': {
        const col = String(comp.params.color || def.accentColor);
        const lit = ledB > 0.08;
        return (
          <>
            <rect width={w} height={h} rx="9" fill={lightMode ? '#FFFFFF' : '#07181D'} stroke={selected ? selStroke : col} strokeWidth={selected ? 2.5 : 1.6} />
            <circle
              cx={cx}
              cy={cy - 4}
              r="14"
              fill={lit ? col : lightMode ? '#E2E8F0' : '#1E293B'}
              fillOpacity={lit ? 0.4 + ledB * 0.6 : 1}
              stroke={col}
              strokeWidth="2.2"
              style={{ filter: lit ? `drop-shadow(0 0 ${Math.round(8 + ledB * 10)}px ${col})` : 'none' }}
            />
            <text x={cx} y={h - 4} textAnchor="middle" fill={primaryTxt} fontSize="8.5" fontWeight="800">
              {comp.label} {lit ? '● ON' : ''}
            </text>
          </>
        );
      }

      case 'led_rgb': {
        const r255 = Math.round(rgb.r * 255);
        const g255 = Math.round(rgb.g * 255);
        const b255 = Math.round(rgb.b * 255);
        const anyLit = r255 + g255 + b255 > 20;
        const fillHex = anyLit ? `rgb(${r255},${g255},${b255})` : lightMode ? '#E2E8F0' : '#1E293B';
        return (
          <>
            <rect width={w} height={h} rx="9" fill={lightMode ? '#FFFFFF' : '#07181D'} stroke={selected ? selStroke : '#EC4899'} strokeWidth={selected ? 2.5 : 1.6} />
            <circle
              cx={cx + 4}
              cy={cy - 4}
              r="18"
              fill={fillHex}
              stroke={lightMode ? '#475569' : '#F8FAFC'}
              strokeWidth="1.8"
              style={{ filter: anyLit ? `drop-shadow(0 0 12px ${fillHex})` : 'none' }}
            />
            <text x={cx + 4} y={h - 6} textAnchor="middle" fill={primaryTxt} fontSize="8.5" fontWeight="800">
              {comp.label} RGB
            </text>
          </>
        );
      }

      case 'seven_seg': {
        const segCol = String(comp.params.color || def.accentColor);
        const on = (k: string) => Boolean(segs[k]);
        const segFill = (k: string) => (on(k) ? segCol : '#1E293B');
        return (
          <>
            <rect width={w} height={h} rx="10" fill="#0B1117" stroke={selected ? '#00F5D4' : segCol} strokeWidth={selected ? 2.5 : 1.6} />
            {/* Segmentos A..G */}
            <rect x="42" y="18" width="38" height="7" rx="3" fill={segFill('A')} />
            <rect x="78" y="25" width="7" height="32" rx="3" fill={segFill('B')} />
            <rect x="78" y="61" width="7" height="32" rx="3" fill={segFill('C')} />
            <rect x="42" y="91" width="38" height="7" rx="3" fill={segFill('D')} />
            <rect x="37" y="61" width="7" height="32" rx="3" fill={segFill('E')} />
            <rect x="37" y="25" width="7" height="32" rx="3" fill={segFill('F')} />
            <rect x="42" y="55" width="38" height="7" rx="3" fill={segFill('G')} />
            <text x={cx} y={h - 4} textAnchor="middle" fill="#94A3B8" fontSize="7.5" fontWeight="800">
              {comp.label} ({String(comp.params.commonType || 'cathode') === 'anode' ? 'Ánodo C.' : 'Cátodo C.'})
            </text>
          </>
        );
      }

      case 'lcd_16x2':
        return (
          <>
            <rect width={w} height={h} rx="8" fill="#0F291E" stroke={selected ? '#00F5D4' : '#22C55E'} strokeWidth={selected ? 2.5 : 1.8} />
            <rect x="24" y="14" width={w - 34} height={h - 28} rx="4" fill={running ? '#84CC16' : '#365314'} stroke="#14532D" strokeWidth="1.5" />
            <text x="30" y="34" fill="#052E16" fontSize="10.5" fontFamily="monospace" fontWeight="900">
              {String(comp.params.line1 || 'MagIA-Control').slice(0, 16)}
            </text>
            <text x="30" y="52" fill="#052E16" fontSize="10.5" fontFamily="monospace" fontWeight="900">
              {String(comp.params.line2 || 'LCD 16x2 I2C').slice(0, 16)}
            </text>
          </>
        );

      case 'glcd':
      case 'oled': {
        const isOled = def.symbolType === 'oled';
        return (
          <>
            <rect width={w} height={h} rx="8" fill="#020B12" stroke={selected ? '#FF00E5' : def.accentColor} strokeWidth={selected ? 2.5 : 1.8} />
            <rect x="18" y="14" width={w - 28} height={h - 28} rx="4" fill={isOled ? '#00080D' : '#082F49'} stroke={def.accentColor} strokeWidth="1.2" />
            {isOled && oledLines.length > 0 ? (
              oledLines.slice(0, 3).map((l, idx) => (
                <text key={idx} x="24" y={31 + idx * 14} fill="#00F5D4" fontSize="9" fontFamily="monospace" fontWeight="700">
                  {l.text.slice(0, 18)}
                </text>
              ))
            ) : (
              <>
                <text x={cx + 4} y="34" textAnchor="middle" fill={def.accentColor} fontSize="9.5" fontFamily="monospace" fontWeight="800">
                  {String(comp.params.line1 || comp.params.title || def.shortLabel).slice(0, 18)}
                </text>
                <text x={cx + 4} y="52" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                  {running ? String(comp.params.line2 || 'LIVE SIGNAL OK').slice(0, 18) : 'Standby'}
                </text>
              </>
            )}
          </>
        );
      }

      case 'button':
      case 'switch_spdt':
      case 'dip_switch': {
        const active =
          def.symbolType === 'button'
            ? Boolean(comp.params.pressed)
            : def.symbolType === 'switch_spdt'
              ? Number(comp.params.position ?? 0) === 1
              : Boolean(comp.params.bit0);
        return (
          <>
            <rect
              width={w}
              height={h}
              rx="9"
              fill={active ? 'rgba(34,197,94,0.22)' : '#0B1F26'}
              stroke={selected ? '#00F5D4' : '#22C55E'}
              strokeWidth={selected ? 2.5 : 1.6}
            />
            <circle cx={cx} cy={cy - 4} r="13" fill={active ? '#22C55E' : '#334155'} stroke="#86EFAC" strokeWidth="1.8" />
            <text x={cx} y={h - 5} textAnchor="middle" fill="#BBF7D0" fontSize="8.5" fontWeight="800">
              {comp.label}: {active ? 'ON (Clic)' : 'OFF (Clic)'}
            </text>
          </>
        );
      }

      case 'junction': {
        const nodeV = evalState.pinVoltages[`${comp.instanceId}:N`] ?? 0;
        const energized = running && nodeV >= 1.8;
        return (
          <circle
            cx={cx}
            cy={cy}
            r="7.5"
            fill={energized ? '#00F5D4' : '#0F2933'}
            stroke={selected ? '#FFFFFF' : '#00F5D4'}
            strokeWidth={selected ? 2.6 : 1.8}
            style={{ filter: energized ? 'drop-shadow(0 0 8px #00F5D4)' : 'none' }}
          />
        );
      }

      default:
        // Compuertas, Semiconductores, NE555, DIP ICs e Instrumentos Virtuales
        return (
          <>
            <rect
              width={w}
              height={h}
              rx={isInstrument ? 11 : 8}
              fill={lightMode ? (isInstrument ? '#F8FAFC' : '#FFFFFF') : isInstrument ? '#0A1922' : '#0B1C24'}
              stroke={selected ? selStroke : def.accentColor}
              strokeWidth={selected ? 2.8 : 1.8}
            />
            {isInstrument && (
              <rect
                x="8"
                y="8"
                width={w - 16}
                height="22"
                rx="4"
                fill={lightMode ? '#E2E8F0' : 'rgba(0,0,0,0.45)'}
                stroke={`${def.accentColor}88`}
              />
            )}
            <text
              x={cx}
              y={isInstrument ? 22 : cy - 5}
              textAnchor="middle"
              fill={lightMode ? '#0F172A' : def.accentColor}
              fontSize={isInstrument ? '9' : '10'}
              fontWeight="900"
            >
              {def.shortLabel}
            </text>
            <text x={cx} y={isInstrument ? cy + 8 : cy + 10} textAnchor="middle" fill={lightMode ? '#334155' : '#CBD5E1'} fontSize="8.5" fontWeight="700">
              {isInstrument ? 'Clic: Abrir Panel' : comp.label}
            </text>
            {isInstrument && (
              <text x={cx} y={h - 10} textAnchor="middle" fill={secondaryTxt} fontSize="7.5" fontWeight="700">
                {comp.label} · {running ? 'LIVE' : 'PAUSA'}
              </text>
            )}
          </>
        );
    }
  };

  return (
    <g
      transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation}, ${cx}, ${cy})`}
      style={{ cursor: isInstrument ? 'pointer' : 'grab' }}
      onPointerDown={(e) => onPointerDownBody(e, comp)}
      onContextMenu={(e) => onContextMenuBody(e, comp)}
      onClick={(e) => onClickBody(e, comp, def)}
    >
      {selected && (
        <rect
          x="-4"
          y="-4"
          width={w + 8}
          height={h + 8}
          rx="12"
          fill={lightMode ? 'rgba(2, 132, 199, 0.1)' : 'rgba(0, 245, 212, 0.08)'}
          stroke={selStroke}
          strokeWidth="2"
          strokeDasharray="6 3"
          style={{
            pointerEvents: 'none',
            filter: lightMode ? 'drop-shadow(0 0 6px rgba(2,132,199,0.35))' : 'drop-shadow(0 0 8px rgba(0,245,212,0.55))',
          }}
        />
      )}
      {renderSymbolBody()}

      {/* Pines clickables para cableado punto a punto */}
      {def.pins.map((pin) => {
        const pos = getComponentPinLocalPosition(def, pin.id);
        const key = `${comp.instanceId}:${pin.id}`;
        const v = evalState.pinVoltages[key] ?? 0;
        const isStart = wiringStart?.compId === comp.instanceId && wiringStart?.pinId === pin.id;
        const pinFill = isStart
          ? '#D946EF'
          : running && v >= 1.8
            ? lightMode
              ? '#0284C7'
              : '#00F5D4'
            : pin.type === 'power'
              ? '#EF4444'
              : pin.type === 'gnd'
                ? '#475569'
                : '#F59E0B';

        return (
          <g
            key={pin.id}
            style={{ cursor: 'crosshair' }}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerEnter={(e) => {
              onHoverPin({
                label: `${comp.label} · ${pin.label} (${pin.type})`,
                voltage: v,
                x: e.clientX,
                y: e.clientY,
              });
            }}
            onPointerMove={(e) => {
              onHoverPin({
                label: `${comp.label} · ${pin.label} (${pin.type})`,
                voltage: v,
                x: e.clientX,
                y: e.clientY,
              });
            }}
            onPointerLeave={() => onHoverPin(null)}
            onClick={(e) => {
              e.stopPropagation();
              onClickPin(e, comp.instanceId, pin.id);
            }}
          >
            <circle
              cx={pos.x}
              cy={pos.y}
              r={isStart ? 7 : def.symbolType === 'junction' ? 5.8 : 5.2}
              fill={pinFill}
              stroke={lightMode ? '#FFFFFF' : '#021012'}
              strokeWidth="1.6"
            />
            {def.symbolType !== 'junction' && (
              <text
                x={pin.side === 'left' ? pos.x + 8 : pin.side === 'right' ? pos.x - 8 : pos.x}
                y={pin.side === 'top' ? pos.y + 11 : pin.side === 'bottom' ? pos.y - 7 : pos.y + 3}
                textAnchor={pin.side === 'left' ? 'start' : pin.side === 'right' ? 'end' : 'middle'}
                fill={lightMode && !hasDarkBody ? '#1E293B' : '#CBD5E1'}
                fontSize="7"
                fontWeight="800"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {pin.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
};

// =============================================================================
// 6. PÁGINA UNIFICADA: SIMULADOR Y ESQUEMÁTICOS (HÍBRIDO FRITZING + WOKWI)
// =============================================================================
export const SimulatorPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const {
    projects,
    activeProjectId,
    activeProject,
    boardProfileId,
    boardProfile,
    blocksData,
    effectiveCode,
    activeCodeSource,
    schematicData,
    assistantMode,
    setAssistantMode,
    setBoardProfileId,
    selectProject,
    setSchematicDataLive,
    upsertProjectLocal,
  } = useIdeWorkspace();

  const practiceLessonId = searchParams.get('lessonId') || '';
  const practiceCourseId = searchParams.get('courseId') || '';
  const isPracticeMode = searchParams.get('mode') === 'practice' && Boolean(practiceLessonId);
  const practiceSpec = useMemo(
    () => (isPracticeMode ? getLessonPracticeSpec(practiceLessonId, practiceCourseId) : null),
    [isPracticeMode, practiceLessonId, practiceCourseId],
  );
  const [showPracticeHint, setShowPracticeHint] = useState(false);
  const [lastAutosaveLabel, setLastAutosaveLabel] = useState<string>('');
  const [practiceCompletedBanner, setPracticeCompletedBanner] = useState(false);
  const practiceHydratedRef = useRef<string>('');
  const practiceBackendSyncedRef = useRef<string>('');

  const initialMode =
    searchParams.get('mode') === 'schematic' || isPracticeMode ? 'schematic' : 'simulate';
  const [workbenchMode, setWorkbenchMode] = useState<'schematic' | 'simulate' | 'velxio'>(initialMode);

  // Sincronizar ?mode=schematic / ?mode=practice si el usuario viene desde Cursos o /schematics
  useEffect(() => {
    const m = searchParams.get('mode');
    if (m === 'schematic' || m === 'practice') setWorkbenchMode('schematic');
    else if (m === 'velxio') setWorkbenchMode('velxio');
  }, [searchParams]);

  // Catálogo dinámico (Built-in + ide.customComponentLibraries + ide.customHardwareModules + librería local de usuario)
  const [customLibComponents, setCustomLibComponents] = useState<ElectronicComponentDef[]>([]);
  const [customHwComponents, setCustomHwComponents] = useState<ElectronicComponentDef[]>([]);
  const [userCustomComponents, setUserCustomComponents] = useState<ElectronicComponentDef[]>(() =>
    loadUserCustomComponents(),
  );
  const [adminLibModalOpen, setAdminLibModalOpen] = useState(false);
  const [componentCreatorState, setComponentCreatorState] = useState<{
    open: boolean;
    tab: 'create' | 'import' | 'manage';
  }>({ open: false, tab: 'create' });

  useEffect(() => {
    let mounted = true;
    systemSettingsApi
      .getPublic()
      .then((res) => {
        if (!mounted) return;
        const vals = res?.values || {};
        setCustomLibComponents(parseCustomComponentLibraries(vals['ide.customComponentLibraries']));
        setCustomHwComponents(convertHardwareModulesToComponents(vals['ide.customHardwareModules']));
      })
      .catch(() => {
        // Fallback silencioso al catálogo integrado
      });
    return () => {
      mounted = false;
    };
  }, []);

  const fullCatalog = useMemo<ElectronicComponentDef[]>(
    () => [
      ...BUILTIN_ELECTRONIC_COMPONENTS,
      ...customLibComponents,
      ...customHwComponents,
      ...userCustomComponents,
    ],
    [customLibComponents, customHwComponents, userCustomComponents],
  );

  const catalogMap = useMemo(() => {
    const m = new Map<string, ElectronicComponentDef>();
    for (const item of fullCatalog) m.set(item.id, item);
    return m;
  }, [fullCatalog]);

  // Filtros de paleta lateral
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<ComponentCategory | 'ALL'>('ALL');

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return fullCatalog.filter((c) => {
      if (catalogCategory !== 'ALL' && c.category !== catalogCategory) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortLabel.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.libraryName.toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [fullCatalog, catalogSearch, catalogCategory]);

  // Estado del circuito híbrido (siempre inicia LIMPIO al entrar a /simulator sin lessonId/loadPractice)
  const [components, setComponents] = useState<PlacedComponent[]>(() => []);
  const [wires, setWires] = useState<CircuitWire[]>(() => []);
  const [selectedCompIds, setSelectedCompIds] = useState<Set<string>>(() => new Set());
  const [selectedWireIds, setSelectedWireIds] = useState<Set<string>>(() => new Set());
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [clipboard, setClipboard] = useState<CanvasClipboardData | null>(null);
  const [history, setHistory] = useState<CanvasHistoryState>(() => createHistoryState());
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);
  const [nearestPinHit, setNearestPinHit] = useState<NearestPinHit | null>(null);
  const [nearestWireHit, setNearestWireHit] = useState<NearestWireHit | null>(null);
  const [hoverProbe, setHoverProbe] = useState<{ label: string; voltage: number; x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    mouseX: number;
    mouseY: number;
    targetType: 'component' | 'wire' | 'canvas';
    compId?: string;
    wireId?: string;
    canvasPt?: Point2D;
  } | null>(null);
  const [ctxPassiveKind, setCtxPassiveKind] = useState<PassiveComponentKind | null>(null);
  const [ctxPassiveValue, setCtxPassiveValue] = useState<string>('');
  const [ctxPassiveUnit, setCtxPassiveUnit] = useState<ResistorUnit | CapacitorUnit | InductorUnit>('Ω');
  const [saveFileMenuAnchor, setSaveFileMenuAnchor] = useState<HTMLElement | null>(null);
  const [saveTargetMode, setSaveTargetMode] = useState<'local' | 'cloud'>('cloud');
  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const [spacePressed, setSpacePressed] = useState<boolean>(false);
  const [openSchematicModalOpen, setOpenSchematicModalOpen] = useState<boolean>(false);
  const [openSchematicTab, setOpenSchematicTab] = useState<ExampleSchematicCategory | 'saved'>('analog');

  const selectedCompId = useMemo(
    () => (selectedCompIds.size === 1 ? Array.from(selectedCompIds)[0] : null),
    [selectedCompIds],
  );
  const totalSelectedCount = selectedCompIds.size + selectedWireIds.size;

  const setSingleSelectedComp = useCallback((id: string | null) => {
    setSelectedCompIds(id ? new Set([id]) : new Set());
    setSelectedWireIds(new Set());
  }, []);

  const [selectedLabel, setSelectedLabel] = useState<{
    instanceId: string;
    field: ComponentLabelField;
  } | null>(null);
  const [inlineLabelEdit, setInlineLabelEdit] = useState<{
    instanceId: string;
    field: ComponentLabelField;
    draft: string;
    x: number;
    y: number;
  } | null>(null);

  const clearSelection = useCallback(() => {
    setSelectedCompIds(new Set());
    setSelectedWireIds(new Set());
    setSelectedLabel(null);
    setInlineLabelEdit(null);
  }, []);

  const [wireColor, setWireColor] = useState<string>(WIRE_COLOR_PALETTE[2].hex);
  const [wiringStart, setWiringStart] = useState<{ compId: string; pinId: string } | null>(null);
  const [mouseCanvasPos, setMouseCanvasPos] = useState<{ x: number; y: number } | null>(null);
  const [savingCircuit, setSavingCircuit] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  const componentsRef = useRef(components);
  const wiresRef = useRef(wires);
  useEffect(() => {
    componentsRef.current = components;
  }, [components]);
  useEffect(() => {
    wiresRef.current = wires;
  }, [wires]);

  const recordHistoryBeforeChange = useCallback(() => {
    setHistory((prev) =>
      pushHistorySnapshot(prev, {
        components: componentsRef.current,
        wires: wiresRef.current,
      }),
    );
  }, []);

  const pasteCascadeRef = useRef<number>(0);
  const spacePressedRef = useRef<boolean>(false);

  // Ventanas emergentes múltiples de instrumentos (arrastrables y redimensionables)
  const [openInstrumentIds, setOpenInstrumentIds] = useState<string[]>([]);
  const [instrumentZMap, setInstrumentZMap] = useState<Record<string, number>>({});
  const topZIndexRef = useRef<number>(1320);

  const openOrFocusInstrument = useCallback((instanceId: string) => {
    topZIndexRef.current += 1;
    const nextZ = topZIndexRef.current;
    setOpenInstrumentIds((prev) => (prev.includes(instanceId) ? prev : [...prev, instanceId]));
    setInstrumentZMap((prev) => ({ ...prev, [instanceId]: nextZ }));
  }, []);

  const focusInstrumentWindow = useCallback((instanceId: string) => {
    topZIndexRef.current += 1;
    const nextZ = topZIndexRef.current;
    setInstrumentZMap((prev) => ({ ...prev, [instanceId]: nextZ }));
  }, []);

  const closeInstrumentWindow = useCallback((instanceId: string) => {
    setOpenInstrumentIds((prev) => prev.filter((id) => id !== instanceId));
  }, []);

  // Panel izquierdo colapsable para vista panorámica del lienzo
  const [showCatalogPanel, setShowCatalogPanel] = useState<boolean>(true);

  // Popovers de barra única del lienzo (Guardar con nombre, Mis Prácticas, Limpiar, Ejemplos)
  const [savePopoverAnchor, setSavePopoverAnchor] = useState<HTMLElement | null>(null);
  const [savePracticeName, setSavePracticeName] = useState<string>('');
  const [practicesPopoverAnchor, setPracticesPopoverAnchor] = useState<HTMLElement | null>(null);
  const [clearConfirmAnchor, setClearConfirmAnchor] = useState<HTMLElement | null>(null);
  const [presetsMenuAnchor, setPresetsMenuAnchor] = useState<HTMLElement | null>(null);
  const [kicadExportMenuAnchor, setKicadExportMenuAnchor] = useState<HTMLElement | null>(null);
  const [kicadImageMenuAnchor, setKicadImageMenuAnchor] = useState<HTMLElement | null>(null);
  const [kicadModalOpen, setKicadModalOpen] = useState<boolean>(false);
  const [kicadModalZ, setKicadModalZ] = useState<number>(1420);

  // Conmutador unificado del lienzo principal: Simulador <-> Esquemático KiCad <-> Diseño PCB <-> Placa Perforada
  const [canvasViewMode, setCanvasViewMode] = useState<'simulator' | 'kicad' | 'pcb' | 'perfboard'>('simulator');
  const [pcbState, setPcbState] = useState<PcbDocumentState>(() => createDefaultPcbDocumentState());
  const [perfboardState, setPerfboardState] = useState<PerfboardDocumentState>(() => createDefaultPerfboardState());
  // Tema unificado para AMBOS lienzos (Simulador y Esquemático KiCad): 'dark' (PCB oscuro) | 'light' (laboratorio claro)
  const [canvasTheme, setCanvasTheme] = useState<'dark' | 'light'>('dark');
  const isCanvasLight = canvasTheme === 'light';
  const [kicadWireOffsets, setKicadWireOffsets] = useState<Record<string, number>>({});
  const [kicadWireWaypoints, setKicadWireWaypoints] = useState<Record<string, Point2D[]>>({});
  const [syncStatus, setSyncStatus] = useState<'synced' | 'modified'>('synced');
  const [kicadErcOpen, setKicadErcOpen] = useState<boolean>(false);
  const [kicadErcReport, setKicadErcReport] = useState<ErcReport | null>(null);
  const [kicadBomOpen, setKicadBomOpen] = useState<boolean>(false);

  const kicadProjectKey = useMemo(
    () => practiceLessonId || activeProjectId || activeProject?.name || 'default_schematic',
    [practiceLessonId, activeProjectId, activeProject?.name],
  );
  const kicadProjectName = practiceSpec?.title || activeProject?.name || `Esquematico_${boardProfile.shortName}`;
  const kicadAuthorName = user?.name || user?.email || undefined;

  const [kicadTitleBlock, setKicadTitleBlock] = useState<KiCadTitleBlock>(() =>
    loadKiCadTitleBlock(
      practiceLessonId || activeProjectId || activeProject?.name || 'default_schematic',
      createDefaultTitleBlock({
        projectName: practiceSpec?.title || activeProject?.name || `Esquematico_${boardProfile.shortName}`,
        authorName: user?.name || user?.email || undefined,
        boardName: boardProfile.name,
      }),
    ),
  );
  const [kicadTitleBlockDialogOpen, setKicadTitleBlockDialogOpen] = useState<boolean>(false);
  const [kicadTitleBlockDraft, setKicadTitleBlockDraft] = useState<KiCadTitleBlock>(kicadTitleBlock);

  useEffect(() => {
    const defaults = createDefaultTitleBlock({
      projectName: kicadProjectName,
      authorName: kicadAuthorName,
      boardName: boardProfile.name,
    });
    const loaded = loadKiCadTitleBlock(kicadProjectKey, defaults);
    setKicadTitleBlock(loaded);
    setKicadTitleBlockDraft(loaded);
  }, [kicadProjectKey, kicadProjectName, kicadAuthorName, boardProfile.name]);

  // Modelo KiCad sincronizado bidireccionalmente con el circuito maestro (components + wires)
  const kicadModel = useMemo(
    () =>
      buildKiCadSchematicModel({
        components,
        wires,
        catalogMap,
        projectName: kicadTitleBlock.title || kicadProjectName,
        boardName: boardProfile.name,
        authorName: kicadTitleBlock.author || kicadAuthorName,
        titleBlock: kicadTitleBlock,
        layoutOverrides: {
          symbolOverrides: {},
          wireMidOffsets: kicadWireOffsets,
          wireWaypoints: kicadWireWaypoints,
        },
      }),
    [
      components,
      wires,
      catalogMap,
      kicadTitleBlock,
      kicadProjectName,
      boardProfile.name,
      kicadAuthorName,
      kicadWireOffsets,
      kicadWireWaypoints,
    ],
  );
  const kicadModelRef = useRef(kicadModel);
  useEffect(() => {
    kicadModelRef.current = kicadModel;
  }, [kicadModel]);

  const kicadBomReport = useMemo(
    () => generateBomFromCircuit(components, catalogMap),
    [components, catalogMap],
  );

  const kicadPalette = isCanvasLight ? KICAD_CLASSIC_PALETTE : KICAD_DARK_PALETTE;

  // Geometría del marco de hoja técnica KiCad en el lienzo principal
  const kicadSheetGeom = useMemo(() => {
    if (kicadModel.symbols.length === 0) {
      return { x: 40, y: 30, width: 1120, height: 660 };
    }
    const pad = 76;
    const titleH = 116;
    const sx = Math.max(16, Math.min(40, kicadModel.bounds.minX - pad));
    const sy = Math.max(16, Math.min(30, kicadModel.bounds.minY - pad));
    const rightEdge = Math.max(sx + 1080, kicadModel.bounds.maxX + pad);
    const bottomEdge = Math.max(sy + 640, kicadModel.bounds.maxY + pad + titleH);
    return {
      x: sx,
      y: sy,
      width: Math.min(LOGICAL_BOARD_W - sx - 16, rightEdge - sx),
      height: Math.min(LOGICAL_BOARD_H - sy - 16, bottomEdge - sy),
    };
  }, [kicadModel.symbols.length, kicadModel.bounds]);

  useEffect(() => {
    if (kicadErcOpen) {
      setKicadErcReport(runKiCadErc(kicadModel, components, wires, catalogMap));
    }
  }, [kicadErcOpen, kicadModel, components, wires, catalogMap]);

  const kicadWireDragRef = useRef<{
    wireId: string;
    kind: 'segment' | 'vertex';
    segIndex: number;
    vertexIndex: number;
    basePoints: Point2D[];
    startCanvasPt: Point2D;
    isMasterWire: boolean;
    snapshotBeforeDrag: CanvasSnapshot;
    moved: boolean;
  } | null>(null);

  const labelDragRef = useRef<{
    instanceId: string;
    field: ComponentLabelField;
    startCanvasPt: Point2D;
    lastAppliedDx: number;
    lastAppliedDy: number;
    snapshotBeforeDrag: CanvasSnapshot;
    moved: boolean;
  } | null>(null);

  const [savedPractices, setSavedPractices] = useState<SavedCustomPractice[]>(() =>
    loadSavedCustomPractices(user?.id),
  );

  const handleOpenOrFocusKiCadModal = useCallback(() => {
    topZIndexRef.current += 1;
    setKicadModalZ(topZIndexRef.current);
    setKicadModalOpen(true);
  }, []);

  const handleFocusKiCadModal = useCallback(() => {
    topZIndexRef.current += 1;
    setKicadModalZ(topZIndexRef.current);
  }, []);

  const handleRunInlineKiCadErc = useCallback(() => {
    const report = runKiCadErc(kicadModel, componentsRef.current, wiresRef.current, catalogMap);
    setKicadErcReport(report);
    setKicadErcOpen(true);
    setKicadBomOpen(false);
    if (report.passed) {
      setToastMsg(`✅ ERC KiCad (${report.elapsedMs} ms): 0 errores, ${report.warningCount} advertencias.`);
    } else {
      setToastMsg(`⚠️ ERC KiCad detectó ${report.errorCount} error(es) y ${report.warningCount} advertencia(s).`);
    }
  }, [kicadModel, catalogMap]);

  const handleExportMainKiCadImage = useCallback(
    (format: 'svg' | 'png') => {
      setKicadImageMenuAnchor(null);
      if (componentsRef.current.length === 0) {
        setToastMsg('⚠️ Coloca al menos un componente antes de exportar imagen.');
        return;
      }

      const safeBase =
        (kicadTitleBlock.title || kicadProjectName)
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'esquematico_magia';

      let markup: string;
      let exportW: number;
      let exportH: number;
      let exportBg: string;
      let suffix: string;

      if (canvasViewMode === 'kicad') {
        if (kicadModel.symbols.length === 0) {
          setToastMsg('⚠️ Coloca al menos un componente electrónico antes de exportar el plano KiCad.');
          return;
        }
        const res = buildCleanKiCadSvgMarkup({
          svgElement: svgRef.current,
          sheetBounds: kicadSheetGeom,
          paperBg: kicadPalette.paperBg,
        });
        if (!res) return;
        markup = res.markup;
        exportW = res.width;
        exportH = res.height;
        exportBg = kicadPalette.paperBg;
        suffix = '_esquematico';
      } else {
        const svgEl = svgRef.current;
        if (!svgEl) return;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const c of componentsRef.current) {
          const def = catalogMap.get(c.defId);
          const w = def?.width ?? 80;
          const h = def?.height ?? 60;
          if (c.x < minX) minX = c.x;
          if (c.y < minY) minY = c.y;
          if (c.x + w > maxX) maxX = c.x + w;
          if (c.y + h > maxY) maxY = c.y + h;
        }
        const pad = 52;
        const bx = Math.max(0, Math.floor(minX - pad));
        const by = Math.max(0, Math.floor(minY - pad));
        exportW = Math.max(480, Math.ceil(maxX - minX + pad * 2));
        exportH = Math.max(320, Math.ceil(maxY - minY + pad * 2));
        exportBg = isCanvasLight ? '#F4F7F6' : '#04171A';
        suffix = '_simulador';

        const clone = svgEl.cloneNode(true) as SVGSVGElement;
        clone.querySelectorAll('[data-kicad-ui-only="true"]').forEach((n) => n.remove());
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('viewBox', `${bx} ${by} ${exportW} ${exportH}`);
        clone.setAttribute('width', String(exportW));
        clone.setAttribute('height', String(exportH));
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('x', String(bx));
        bgRect.setAttribute('y', String(by));
        bgRect.setAttribute('width', String(exportW));
        bgRect.setAttribute('height', String(exportH));
        bgRect.setAttribute('fill', exportBg);
        clone.insertBefore(bgRect, clone.firstChild);
        markup = new XMLSerializer().serializeToString(clone);
      }

      if (format === 'svg') {
        const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeBase}${suffix}.svg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setToastMsg(`📐 Imagen vectorial descargada (${safeBase}${suffix}.svg).`);
      } else {
        downloadKiCadPngFromSvg({
          svgMarkup: markup,
          width: exportW,
          height: exportH,
          paperBg: exportBg,
          filename: `${safeBase}${suffix}.png`,
          onSuccess: () => setToastMsg(`🖼️ Imagen PNG 2x descargada (${safeBase}${suffix}.png).`),
          onError: () => setToastMsg('⚠️ No se pudo rasterizar PNG; intenta exportar SVG.'),
        });
      }
    },
    [
      canvasViewMode,
      isCanvasLight,
      catalogMap,
      kicadModel.symbols.length,
      kicadSheetGeom,
      kicadPalette.paperBg,
      kicadTitleBlock.title,
      kicadProjectName,
    ],
  );

  const handleDirectKiCadDownload = useCallback(
    (format: 'kicad_sch' | 'net' | 'bom_csv') => {
      setKicadExportMenuAnchor(null);
      if (componentsRef.current.length === 0) {
        setToastMsg('⚠️ El lienzo está vacío. Coloca componentes o abre un ejemplo antes de exportar.');
        return;
      }
      const projName = activeProject?.name || `Esquematico_${boardProfile.shortName}`;
      const safeBase =
        projName
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'esquematico_magia';

      const triggerDownload = (filename: string, content: string, mime: string) => {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      };

      if (format === 'bom_csv') {
        const bom = generateBomFromCircuit(componentsRef.current, catalogMap);
        const csv = exportBomToCsv(bom, projName);
        triggerDownload(`${safeBase}_BOM.csv`, csv, 'text/csv;charset=utf-8');
        setToastMsg(`📋 BOM descargada (${safeBase}_BOM.csv · ${bom.totalPhysicalCount} piezas físicas).`);
        return;
      }

      const projKey = practiceLessonId || activeProjectId || projName;
      const authorLabel = user?.name || user?.email || undefined;
      const savedTitleBlock = loadKiCadTitleBlock(
        projKey,
        createDefaultTitleBlock({
          projectName: projName,
          authorName: authorLabel,
          boardName: boardProfile.name,
        }),
      );

      const model = buildKiCadSchematicModel({
        components: componentsRef.current,
        wires: wiresRef.current,
        catalogMap,
        projectName: savedTitleBlock.title || projName,
        boardName: boardProfile.name,
        authorName: savedTitleBlock.author || authorLabel,
        titleBlock: savedTitleBlock,
        layoutOverrides: {
          symbolOverrides: {},
          wireMidOffsets: kicadWireOffsets,
          wireWaypoints: kicadWireWaypoints,
        },
      });

      if (model.symbols.length === 0) {
        setToastMsg('⚠️ No hay componentes electrónicos físicos (los instrumentos virtuales se omiten en KiCad).');
        return;
      }

      if (format === 'kicad_sch') {
        const sch = generateKiCadSchContent(model);
        triggerDownload(`${safeBase}.kicad_sch`, sch, 'application/x-kicad-schematic;charset=utf-8');
        setToastMsg(
          `🔌 Esquemático KiCad 7/8 descargado (${safeBase}.kicad_sch · ${model.symbols.length} símbolos, ${model.nets.length} redes).`,
        );
      } else {
        const net = generateKiCadNetlistContent(model);
        triggerDownload(`${safeBase}.net`, net, 'text/plain;charset=utf-8');
        setToastMsg(`🕸️ Netlist KiCad descargada (${safeBase}.net · ${model.nets.length} redes).`);
      }
    },
    [activeProject?.name, activeProjectId, practiceLessonId, user?.name, user?.email, boardProfile.name, boardProfile.shortName, catalogMap, kicadWireOffsets, kicadWireWaypoints],
  );

  useEffect(() => {
    setSavedPractices(loadSavedCustomPractices(user?.id));
  }, [user?.id]);

  // Control de Zoom (40% - 220%) y desplazamiento (Pan) del lienzo SVG (tablero 2400x1600)
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomScaleRef = useRef<number>(1);
  const panOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  useEffect(() => {
    zoomScaleRef.current = zoomScale;
  }, [zoomScale]);
  useEffect(() => {
    panOffsetRef.current = panOffset;
  }, [panOffset]);

  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    startMouseCanvas: Point2D;
    startClientX: number;
    startClientY: number;
    selectedSet: Set<string>;
    startPositions: Map<string, Point2D>;
    snapshotBeforeDrag: CanvasSnapshot;
    moved: boolean;
  } | null>(null);
  const didDragJustFinishRef = useRef<boolean>(false);
  const panDragRef = useRef<{ startClientX: number; startClientY: number; origPanX: number; origPanY: number } | null>(null);
  const marqueeRef = useRef<{ start: Point2D; additive: boolean } | null>(null);
  const loadedProjectKeyRef = useRef<string>('');

  const applyZoomStep = useCallback((delta: number) => {
    setZoomScale((prevZoom) => {
      const nextZoom = Math.max(0.4, Math.min(2.2, Math.round((prevZoom + delta) * 100) / 100));
      if (nextZoom === prevZoom) return prevZoom;
      const curPan = panOffsetRef.current;
      const centerX = curPan.x + (VIEW_BASE_W / 2) / prevZoom;
      const centerY = curPan.y + (VIEW_BASE_H / 2) / prevZoom;
      setPanOffset({
        x: Math.round(centerX - (VIEW_BASE_W / 2) / nextZoom),
        y: Math.round(centerY - (VIEW_BASE_H / 2) / nextZoom),
      });
      return nextZoom;
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  // Zoom suave con rueda central del mouse manteniendo el foco exacto bajo el cursor
  useEffect(() => {
    const el = canvasBoxRef.current;
    if (!el || workbenchMode === 'velxio') return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const svg = svgRef.current || el;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const step = e.deltaY < 0 ? 0.1 : -0.1;
      const prevZoom = zoomScaleRef.current;
      const nextZoom = Math.max(0.4, Math.min(2.2, Math.round((prevZoom + step) * 100) / 100));
      if (nextZoom === prevZoom) return;
      const prevPan = panOffsetRef.current;
      const nextPan = computeFocalZoomPan({
        clientX: e.clientX,
        clientY: e.clientY,
        rectLeft: rect.left,
        rectTop: rect.top,
        rectWidth: rect.width,
        rectHeight: rect.height,
        prevPanX: prevPan.x,
        prevPanY: prevPan.y,
        prevZoom,
        nextZoom,
      });
      setZoomScale(nextZoom);
      setPanOffset(nextPan);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [workbenchMode]);

  // Inicialización del tablero:
  // - Al entrar a "Simulador y Esquemáticos" sin ?lessonId= ni ?loadPractice=, el lienzo se limpia automáticamente
  //   para comenzar un diseño desde cero.
  // - En MODO PRÁCTICA (?lessonId=...&mode=practice) restaura el autoguardado de la lección o inicia limpio.
  const loadPracticeParam = searchParams.get('loadPractice');
  useEffect(() => {
    if (isPracticeMode && practiceLessonId) {
      const pKey = `practice:${user?.id || 'guest'}:${practiceLessonId}`;
      if (practiceHydratedRef.current === pKey) return;
      practiceHydratedRef.current = pKey;
      loadedProjectKeyRef.current = '';
      setOpenInstrumentIds([]);
      clearSelection();
      setHistory(createHistoryState());
      setWiringStart(null);
      handleResetZoom();

      const saved = loadPracticeAutosave(user?.id, practiceLessonId);
      const initial = resolveInitialCanvasState({
        modeParam: 'practice',
        lessonIdParam: practiceLessonId,
        savedPracticeLesson: saved ? { components: saved.components, wires: saved.wires } : null,
      });
      setComponents(initial.components);
      setWires(initial.wires);
      setPracticeCompletedBanner(Boolean(saved?.completed));
      setLastAutosaveLabel(
        saved
          ? new Date(saved.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          : '',
      );
      return;
    }

    practiceHydratedRef.current = '';
    const navKey = `nav:${location.key}:${loadPracticeParam || 'clean'}`;
    if (loadedProjectKeyRef.current === navKey) return;
    loadedProjectKeyRef.current = navKey;

    const matchedCustom = loadPracticeParam
      ? loadSavedCustomPractices(user?.id).find((p) => p.id === loadPracticeParam) || null
      : null;

    const initial = resolveInitialCanvasState({
      modeParam: searchParams.get('mode'),
      lessonIdParam: null,
      loadPracticeParam,
      savedCustomPractice: matchedCustom
        ? { components: matchedCustom.components, wires: matchedCustom.wires }
        : null,
    });

    setRunning(false);
    setOpenInstrumentIds([]);
    clearSelection();
    setWiringStart(null);
    setMouseCanvasPos(null);
    setHistory(createHistoryState());
    setComponents(initial.components);
    setWires(initial.wires);
    handleResetZoom();
  }, [
    location.key,
    isPracticeMode,
    practiceLessonId,
    loadPracticeParam,
    user?.id,
    searchParams,
    clearSelection,
    handleResetZoom,
  ]);

  // Sincronizar ?projectId con el contexto compartido
  useEffect(() => {
    const qId = searchParams.get('projectId');
    if (qId && projects.some((p) => p.id === qId) && qId !== activeProjectId) {
      selectProject(qId);
    }
  }, [searchParams, projects, activeProjectId, selectProject]);

  // ===========================================================================
  // MOTOR DE SIMULACIÓN EN VIVO (FIRMWARE AST + CIRCUITO ELÉCTRICO DISCRETO)
  // ===========================================================================
  const [running, setRunning] = useState(false);
  const [simTimeSec, setSimTimeSec] = useState(0);
  const [builtinLedOn, setBuiltinLedOn] = useState(false);
  const [pinStates, setPinStates] = useState<Record<string, { high: boolean; pwm: number }>>({});
  const [oledLines, setOledLines] = useState<Array<{ text: string; x: number; y: number }>>([]);
  const [cycleCount, setCycleCount] = useState(0);
  const formatNowSerialTs = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    const ms = String(d.getMilliseconds()).padStart(3, '0');
    return `${hh}:${mm}:${ss}.${ms}`;
  };
  const [serialEntries, setSerialEntries] = useState<SerialConsoleEntry[]>([
    {
      id: 'init_sys',
      timestamp: formatNowSerialTs(),
      direction: 'sys',
      portId: 'SYS',
      text: '[Simulador MagIA-Control] Listo. Pulsa "Simular" o envía comandos UART (HELP, STATUS, PING, LED ON/OFF).',
      bytes: [],
    },
  ]);
  const [selectedUartMcuId, setSelectedUartMcuId] = useState<string>('');
  const [serialBaudRate, setSerialBaudRate] = useState<SerialBaudRate>(115200);
  const [serialEol, setSerialEol] = useState<SerialLineEnding>('nl');
  const [serialShowTimestamps, setSerialShowTimestamps] = useState<boolean>(true);
  const [serialAutoScroll, setSerialAutoScroll] = useState<boolean>(true);
  const [serialDisplayMode, setSerialDisplayMode] = useState<'ascii' | 'hex'>('ascii');
  const [serialTxInput, setSerialTxInput] = useState<string>('');
  const uartRxBuffersRef = useRef<Record<string, number[]>>({});
  const [uartRxQueuedBytes, setUartRxQueuedBytes] = useState<number>(0);
  const serialLogScrollRef = useRef<HTMLDivElement | null>(null);
  const [iframeUrl, setIframeUrl] = useState(DEFAULT_VELXIO_URL);

  // Puertos UART reales de los microcontroladores presentes en el lienzo
  const mcuUartPorts = useMemo(
    () => listMicrocontrollerUartPorts(components, catalogMap),
    [components, catalogMap],
  );
  // La Consola Serial SOLO se muestra en vista Simulador y si existe al menos un MCU en el tablero
  const showRightSerialColumn = useMemo(
    () =>
      shouldShowSerialConsole(
        canvasViewMode === 'perfboard' ? 'pcb' : canvasViewMode,
        components,
        catalogMap,
      ),
    [canvasViewMode, components, catalogMap],
  );
  const activeUartPort = useMemo(
    () => mcuUartPorts.find((p) => p.instanceId === selectedUartMcuId) || mcuUartPorts[0] || null,
    [mcuUartPorts, selectedUartMcuId],
  );

  useEffect(() => {
    if (mcuUartPorts.length === 0) {
      if (selectedUartMcuId !== '') setSelectedUartMcuId('');
      setUartRxQueuedBytes(0);
      return;
    }
    if (!mcuUartPorts.some((p) => p.instanceId === selectedUartMcuId)) {
      const nextId = mcuUartPorts[0].instanceId;
      setSelectedUartMcuId(nextId);
      setUartRxQueuedBytes(getMcuSerialAvailable(uartRxBuffersRef.current, nextId));
    } else {
      setUartRxQueuedBytes(getMcuSerialAvailable(uartRxBuffersRef.current, selectedUartMcuId));
    }
  }, [mcuUartPorts, selectedUartMcuId]);

  useEffect(() => {
    if (!serialAutoScroll || !serialLogScrollRef.current) return;
    serialLogScrollRef.current.scrollTop = serialLogScrollRef.current.scrollHeight;
  }, [serialEntries, serialAutoScroll, serialDisplayMode, serialShowTimestamps]);

  // Sensores virtuales para bloques
  const [distanceCm, setDistanceCm] = useState(35);
  const [tempC, setTempC] = useState(26);
  const [humidityPct, setHumidityPct] = useState(58);
  const [ldrVal, setLdrVal] = useState(512);
  const [potVal, setPotVal] = useState(1024);
  const [pirActive, setPirActive] = useState(false);
  const [buttonPressed, setButtonPressed] = useState(false);

  const sensorsRef = useRef<SensorInputsRef>({
    distanceCm,
    tempC,
    humidityPct,
    ldrVal,
    potVal,
    pirActive,
    buttonPressed,
  });
  useEffect(() => {
    sensorsRef.current = { distanceCm, tempC, humidityPct, ldrVal, potVal, pirActive, buttonPressed };
  }, [distanceCm, tempC, humidityPct, ldrVal, potVal, pirActive, buttonPressed]);

  const effectiveBlocks = blocksData ?? activeProject?.blocksData;
  const preferManual = activeCodeSource === 'code';

  const staticProgramPreview = useMemo(
    () =>
      buildProgramFromWorkspace(
        effectiveBlocks,
        effectiveCode || activeProject?.codeData || '',
        preferManual,
        boardProfile,
        sensorsRef.current,
        new Map(),
      ),
    [effectiveBlocks, effectiveCode, activeProject?.codeData, preferManual, boardProfile],
  );

  // Reloj eléctrico de 20 Hz para osciladores NE555, Generadores y Contadores CD4017/74HC74
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSimTimeSec((t) => t + 0.05);
    }, 50);
    return () => window.clearInterval(id);
  }, [running]);

  const seqStateRef = useRef<Record<string, { lastClk: boolean; q: number; count: number }>>({});

  const evalState = useMemo(() => {
    const res = evaluateHybridCircuit(
      components,
      wires,
      catalogMap,
      builtinLedOn,
      pinStates,
      simTimeSec,
      running,
      seqStateRef.current,
    );
    seqStateRef.current = res.sequentialState;
    return res;
  }, [components, wires, catalogMap, builtinLedOn, pinStates, simTimeSec, running]);

  // Evaluador estructural/eléctrico en tiempo real + Autoguardado para Modo Práctica
  const practiceEvaluation = useMemo(() => {
    if (!isPracticeMode || !practiceLessonId) return null;
    return evaluateLessonPractice(
      practiceLessonId,
      components,
      wires,
      catalogMap,
      evalState,
      running,
    );
  }, [isPracticeMode, practiceLessonId, components, wires, catalogMap, evalState, running]);

  useEffect(() => {
    if (!isPracticeMode || !practiceLessonId) return;
    const expectedKey = `practice:${user?.id || 'guest'}:${practiceLessonId}`;
    if (practiceHydratedRef.current !== expectedKey) return;

    const nowIso = new Date().toISOString();
    const isNowPassed = Boolean(practiceEvaluation?.passed);
    savePracticeAutosave(user?.id, {
      lessonId: practiceLessonId,
      courseId: practiceCourseId || practiceSpec?.courseId,
      components,
      wires,
      completed: isNowPassed || practiceCompletedBanner,
      updatedAt: nowIso,
    });
    setLastAutosaveLabel(
      new Date(nowIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    );

    if (isNowPassed) {
      const targetCourseId = practiceCourseId || practiceSpec?.courseId || 'electronica-basica';
      markPracticeCompleted(user?.id, practiceLessonId, targetCourseId);
      if (!practiceCompletedBanner) {
        setPracticeCompletedBanner(true);
        setToastMsg('✅ ¡Práctica completada correctamente! Progreso guardado.');
      }
      const syncKey = `${user?.id || 'guest'}:${targetCourseId}:${practiceLessonId}`;
      if (user?.id && practiceBackendSyncedRef.current !== syncKey) {
        practiceBackendSyncedRef.current = syncKey;
        academyApi
          .completeLesson({ courseId: targetCourseId, lessonId: practiceLessonId, score: 100 })
          .catch(() => {
            // El progreso local en localStorage ya quedó persistido de forma segura
          });
      }
    }
  }, [
    isPracticeMode,
    practiceLessonId,
    practiceCourseId,
    practiceSpec?.courseId,
    user?.id,
    components,
    wires,
    practiceEvaluation?.passed,
    practiceCompletedBanner,
  ]);

  // Ejecución paso a paso del firmware AST
  const timerRef = useRef<number | null>(null);
  const varsRef = useRef<Map<string, number | string>>(new Map());
  const runTokenRef = useRef<number>(0);

  const appendSerial = useCallback(
    (
      line: string,
      direction: SerialConsoleEntry['direction'] = 'rx',
      portId?: string,
      explicitBytes?: number[],
    ) => {
      const bytes =
        explicitBytes ??
        Array.from(line).map((ch) => ch.charCodeAt(0) & 0xff);
      const entry: SerialConsoleEntry = {
        id: `ser_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatNowSerialTs(),
        direction,
        portId: portId || activeUartPort?.instanceId || 'UART0',
        text: line,
        bytes,
      };
      setSerialEntries((prev) => [...prev.slice(-119), entry]);
    },
    [activeUartPort?.instanceId],
  );

  const processMcuUartRxText = useCallback(
    (portId: string, rawText: string, byteCount: number) => {
      const portInfo = mcuUartPorts.find((p) => p.instanceId === portId) || activeUartPort;
      const comp = components.find((c) => c.instanceId === portId);
      const label = portInfo?.label || comp?.label || 'MCU';
      const logicV = portInfo?.voltageV ?? (Number(comp?.params.voltageV ?? 3.3) === 5 ? 5 : 3.3);
      const cmd = rawText.replace(/[\r\n]+$/g, '').trim();
      const upper = cmd.toUpperCase();

      if (!cmd) {
        appendSerial(`[${label} RX] Trama vacía (${byteCount} B @ ${serialBaudRate} 8N1)`, 'rx', portId);
        return;
      }
      if (upper === 'LED ON' || upper === 'LED=1' || upper === '1') {
        setBuiltinLedOn(true);
        appendSerial(`[${label}] LED integrado → ON (${logicV}V)`, 'rx', portId);
      } else if (upper === 'LED OFF' || upper === 'LED=0' || upper === '0') {
        setBuiltinLedOn(false);
        appendSerial(`[${label}] LED integrado → OFF (0.00V)`, 'rx', portId);
      } else if (upper === 'PING') {
        appendSerial(`[${label}] PONG (${serialBaudRate} bps 8N1 · Lógica ${logicV}V)`, 'rx', portId);
      } else if (upper === 'STATUS') {
        appendSerial(
          `[${label}] ${portInfo?.mcuName || boardProfile.shortName} · V=${logicV}V · LED=${builtinLedOn ? 'ON' : 'OFF'} · Baud=${serialBaudRate} · Ciclos=${cycleCount}`,
          'rx',
          portId,
        );
      } else if (upper === 'HELP' || upper === '?') {
        appendSerial(
          `[${label}] Comandos UART: LED ON | LED OFF | STATUS | PING | HELP (o texto libre para eco RX)`,
          'rx',
          portId,
        );
      } else {
        appendSerial(
          `[${label} RX] Serial.read() (${byteCount} B): "${cmd}"`,
          'rx',
          portId,
        );
      }
    },
    [mcuUartPorts, activeUartPort, components, serialBaudRate, boardProfile.shortName, builtinLedOn, cycleCount, appendSerial],
  );

  // Cuando la simulación arranca, el MCU consume cualquier byte pendiente en su buffer RX (Serial.available())
  useEffect(() => {
    if (!running || !activeUartPort) return;
    const avail = getMcuSerialAvailable(uartRxBuffersRef.current, activeUartPort.instanceId);
    if (avail <= 0) return;
    const { consumedBytes, consumedText, nextBuffers } = consumeMcuUartRxBuffer(
      uartRxBuffersRef.current,
      activeUartPort.instanceId,
    );
    uartRxBuffersRef.current = nextBuffers;
    setUartRxQueuedBytes(0);
    if (consumedBytes.length > 0) {
      processMcuUartRxText(activeUartPort.instanceId, consumedText, consumedBytes.length);
    }
  }, [running, activeUartPort, processMcuUartRxText]);

  const handleSendSerialTx = useCallback(() => {
    if (!activeUartPort) return;
    const rawMsg = serialTxInput;
    if (rawMsg.length === 0 && serialEol === 'none') return;
    const { rawText, bytes } = encodeSerialTxPayload(rawMsg, serialEol);
    const portId = activeUartPort.instanceId;

    uartRxBuffersRef.current = enqueueMcuUartRxBytes(uartRxBuffersRef.current, portId, bytes);
    setUartRxQueuedBytes(getMcuSerialAvailable(uartRxBuffersRef.current, portId));
    appendSerial(
      `[${activeUartPort.label} @ ${serialBaudRate}] ${rawMsg || '(EOL)'}`,
      'tx',
      portId,
      bytes,
    );
    setSerialTxInput('');

    if (running) {
      window.setTimeout(() => {
        const { consumedBytes, consumedText, nextBuffers } = consumeMcuUartRxBuffer(
          uartRxBuffersRef.current,
          portId,
        );
        uartRxBuffersRef.current = nextBuffers;
        setUartRxQueuedBytes(getMcuSerialAvailable(uartRxBuffersRef.current, portId));
        if (consumedBytes.length > 0) {
          processMcuUartRxText(portId, consumedText || rawText, consumedBytes.length);
        }
      }, 25);
    }
  }, [activeUartPort, serialTxInput, serialEol, serialBaudRate, running, appendSerial, processMcuUartRxText]);

  const stopTimer = useCallback(() => {
    runTokenRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const executeSingleOp = useCallback(
    (op: SimOp): number => {
      switch (op.kind) {
        case 'serial_begin': {
          const parsedBaud = Number(op.baud);
          if (SERIAL_BAUD_RATES.includes(parsedBaud as SerialBaudRate)) {
            setSerialBaudRate(parsedBaud as SerialBaudRate);
          }
          appendSerial(`[Serial ${op.baud} bps] Puerto inicializado en ${boardProfile.shortName}`, 'sys');
          return 25;
        }
        case 'serial_print':
          appendSerial(op.text);
          return 25;
        case 'led_builtin':
          setBuiltinLedOn(op.high);
          return 20;
        case 'digital_write':
          setPinStates((prev) => ({
            ...prev,
            [op.pin]: { high: op.high, pwm: op.high ? 255 : 0 },
          }));
          return 20;
        case 'pwm_write':
          setPinStates((prev) => ({
            ...prev,
            [op.pin]: { high: op.value > 0, pwm: op.value },
          }));
          return 20;
        case 'servo_write':
          appendSerial(`[Servo Pin ${op.pin}] → ${op.angle}°`);
          return 30;
        case 'relay_write':
          setPinStates((prev) => ({
            ...prev,
            [op.pin]: { high: op.high, pwm: op.high ? 255 : 0 },
          }));
          return 20;
        case 'buzzer_tone':
          appendSerial(`[Buzzer Pin ${op.pin}] Tono ${op.freq} Hz (${op.duration} ms)`);
          return 20;
        case 'oled_init':
          setOledLines([{ text: `${boardProfile.shortName} OLED OK`, x: 0, y: 12 }]);
          return 25;
        case 'oled_clear':
          setOledLines([]);
          return 15;
        case 'oled_print':
          setOledLines((prev) => [
            ...prev.filter((l) => l.y !== op.y).slice(-4),
            { text: op.text, x: op.x, y: op.y },
          ]);
          return 20;
        case 'delay':
          return op.ms;
      }
    },
    [appendSerial, boardProfile.shortName],
  );

  useEffect(() => {
    if (!running) {
      stopTimer();
      return;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    varsRef.current = new Map();

    const codeStr = effectiveCode || activeProject?.codeData || '';
    const initialProgram = buildProgramFromWorkspace(
      effectiveBlocks,
      codeStr,
      preferManual,
      boardProfile,
      sensorsRef.current,
      varsRef.current,
    );

    const runQueue = (ops: SimOp[], index: number, isSetup: boolean) => {
      if (runTokenRef.current !== token) return;
      if (index >= ops.length) {
        const nextLoop = buildProgramFromWorkspace(
          effectiveBlocks,
          codeStr,
          preferManual,
          boardProfile,
          sensorsRef.current,
          varsRef.current,
          true,
        ).loopOps;
        if (nextLoop.length === 0) return;
        const hasDelay = nextLoop.some((o) => o.kind === 'delay');
        setCycleCount((c) => c + 1);
        timerRef.current = window.setTimeout(() => runQueue(nextLoop, 0, false), hasDelay ? 20 : 400);
        return;
      }
      const waitMs = executeSingleOp(ops[index]);
      timerRef.current = window.setTimeout(() => runQueue(ops, index + 1, isSetup), waitMs);
    };

    appendSerial(
      `--- ▶ Ejecutando (${preferManual ? 'Editor de Código' : 'Editor de Bloques'}) en ${boardProfile.name} ---`,
    );
    if (initialProgram.setupOps.length > 0) runQueue(initialProgram.setupOps, 0, true);
    else runQueue(initialProgram.loopOps, 0, false);

    return () => stopTimer();
  }, [running, effectiveBlocks, effectiveCode, activeProject?.codeData, preferManual, boardProfile, appendSerial, executeSingleOp, stopTimer]);

  const handleReset = () => {
    stopTimer();
    setRunning(false);
    setSimTimeSec(0);
    setBuiltinLedOn(false);
    setPinStates({});
    setOledLines([]);
    setCycleCount(0);
    seqStateRef.current = {};
    uartRxBuffersRef.current = {};
    setUartRxQueuedBytes(0);
    setSerialEntries([
      {
        id: `rst_${Date.now().toString(36)}`,
        timestamp: formatNowSerialTs(),
        direction: 'sys',
        portId: activeUartPort?.instanceId || 'SYS',
        text: `[Simulador MagIA-Control] Reset completo (${boardProfile.shortName}).`,
        bytes: [],
      },
    ]);
  };

  // ===========================================================================
  // MANIPULACIÓN CAD DEL LIENZO (ZOOM 1:1, ARRASTRE GRUPAL, MARQUEE, COPIAR/PEGAR, UNDO/REDO)
  // ===========================================================================
  const getSvgCoords = useCallback((clientX: number, clientY: number): Point2D => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const box = canvasBoxRef.current;
    return clientToCanvasCoords({
      clientX,
      clientY,
      rectLeft: rect.left,
      rectTop: rect.top,
      rectWidth: rect.width,
      rectHeight: rect.height,
      panX: panOffsetRef.current.x,
      panY: panOffsetRef.current.y,
      zoomScale: zoomScaleRef.current,
      scrollLeft: box?.scrollLeft || 0,
      scrollTop: box?.scrollTop || 0,
    });
  }, []);

  const handleAddComponentToCanvas = (def: ElectronicComponentDef) => {
    recordHistoryBeforeChange();
    const count = components.filter((c) => c.defId === def.id).length + 1;
    const prefix =
      def.category === 'MCU'
        ? 'U'
        : def.symbolType === 'battery'
          ? 'BT'
          : def.symbolType === 'dc_source'
            ? 'PWR'
            : def.symbolType === 'gnd'
              ? 'GND'
              : def.symbolType === 'power_rail'
                ? '#PWR'
                : def.symbolType === 'resistor'
                ? 'R'
                : def.symbolType === 'capacitor'
                  ? 'C'
                  : def.symbolType === 'inductor'
                    ? 'L'
                    : def.symbolType === 'diode' || def.symbolType === 'zener'
                      ? 'D'
                      : def.symbolType === 'led'
                        ? 'LED'
                        : def.category === 'INSTRUMENTS'
                          ? 'INST'
                          : 'U';
    const offset = (components.length % 8) * 32;
    const baseX = Math.round(panOffsetRef.current.x + 140 / zoomScaleRef.current + offset);
    const baseY = Math.round(panOffsetRef.current.y + 100 / zoomScaleRef.current + offset);
    const newComp: PlacedComponent = {
      instanceId: `${def.id}_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`,
      defId: def.id,
      label: `${prefix}${count}`,
      x: Math.max(10, Math.min(LOGICAL_BOARD_W - def.width - 10, snapValue(baseX, snapToGrid))),
      y: Math.max(10, Math.min(LOGICAL_BOARD_H - def.height - 10, snapValue(baseY, snapToGrid))),
      rotation: 0,
      params: { ...def.defaultParams },
    };
    setComponents((prev) => [...prev, newComp]);
    setSingleSelectedComp(newComp.instanceId);
    if (canvasViewMode === 'kicad' && isExcludedVirtualInstrument(def)) {
      setToastMsg(
        `Añadido: ${def.name} (${newComp.label}). Los instrumentos virtuales se visualizan en ⚡ Vista Simulador.`,
      );
    } else {
      setToastMsg(`Añadido: ${def.name} (${newComp.label})`);
    }
  };

  const handlePointerDownLabel = (
    e: React.PointerEvent<SVGGElement>,
    instanceId: string,
    field: ComponentLabelField,
  ) => {
    if (e.button !== 0 || spacePressedRef.current || wiringStart) return;
    e.stopPropagation();
    setSelectedCompIds(new Set([instanceId]));
    setSelectedWireIds(new Set());
    setSelectedLabel({ instanceId, field });
    const pt = getSvgCoords(e.clientX, e.clientY);
    labelDragRef.current = {
      instanceId,
      field,
      startCanvasPt: pt,
      lastAppliedDx: 0,
      lastAppliedDy: 0,
      snapshotBeforeDrag: cloneSnapshot({
        components: componentsRef.current,
        wires: wiresRef.current,
      }),
      moved: false,
    };
  };

  const findClosestSegmentIndex = (points: Point2D[], pt: Point2D): number => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length - 1; i++) {
      const d = distancePointToSegment(pt, points[i], points[i + 1]).distance;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const handleBidirectionalSync = useCallback(() => {
    const beforeSnap = cloneSnapshot({
      components: componentsRef.current,
      wires: wiresRef.current,
    });
    const res = synchronizeSimulatorAndKiCad({
      components: componentsRef.current,
      wires: wiresRef.current,
      catalogMap,
      projectName: kicadTitleBlock.title || kicadProjectName,
      boardName: boardProfile.name,
      authorName: kicadTitleBlock.author || kicadAuthorName,
      titleBlock: kicadTitleBlock,
      layoutOverrides: {
        symbolOverrides: {},
        wireMidOffsets: kicadWireOffsets,
        wireWaypoints: kicadWireWaypoints,
      },
    });
    setHistory((prev) => pushHistorySnapshot(prev, beforeSnap));
    setComponents(res.components);
    setWires(res.wires);
    setKicadWireOffsets({});
    setKicadWireWaypoints({});
    setPcbState((prev) => syncSchematicToPcbState(prev, res.components, res.wires, catalogMap));
    setSyncStatus('synced');
    if (kicadErcOpen) {
      setKicadErcReport(runKiCadErc(res.kicadModel, res.components, res.wires, catalogMap));
    }
    setToastMsg(
      `✅ Sincronizado: ${res.summary.symbolCount} símbolos, ${res.summary.netCount} redes y ${res.summary.wireCount} cables reconciliados entre Simulador, Esquemático KiCad y Diseño PCB${
        res.summary.virtualInstrumentCount > 0
          ? ` (${res.summary.virtualInstrumentCount} inst. virtuales preservados)`
          : ''
      }.`,
    );
  }, [
    catalogMap,
    kicadTitleBlock,
    kicadProjectName,
    boardProfile.name,
    kicadAuthorName,
    kicadWireOffsets,
    kicadWireWaypoints,
    kicadErcOpen,
  ]);

  const handleDoubleClickLabel = (
    e: React.MouseEvent<SVGGElement>,
    instanceId: string,
    field: ComponentLabelField,
  ) => {
    e.stopPropagation();
    const comp = componentsRef.current.find((c) => c.instanceId === instanceId);
    const def = comp ? catalogMap.get(comp.defId) : undefined;
    if (!comp || !def) return;
    const draft =
      field === 'reference'
        ? comp.label
        : field === 'value'
          ? comp.labelMeta?.customValue ?? formatComponentValue(comp, def)
          : comp.labelMeta?.customName ?? def.name;
    const boxRect = canvasBoxRef.current?.getBoundingClientRect();
    const relX = boxRect ? Math.max(12, Math.min(boxRect.width - 196, e.clientX - boxRect.left - 70)) : 120;
    const relY = boxRect ? Math.max(12, Math.min(boxRect.height - 56, e.clientY - boxRect.top - 16)) : 120;
    setSelectedCompIds(new Set([instanceId]));
    setSelectedWireIds(new Set());
    setSelectedLabel({ instanceId, field });
    setInlineLabelEdit({ instanceId, field, draft, x: relX, y: relY });
  };

  const handleSaveInlineLabelEdit = () => {
    if (!inlineLabelEdit) return;
    const { instanceId, field, draft } = inlineLabelEdit;
    recordHistoryBeforeChange();
    setComponents((prev) => editComponentLabelText(prev, instanceId, field, draft));
    setInlineLabelEdit(null);
    setSyncStatus('modified');
    setToastMsg(
      `✅ ${
        field === 'reference' ? 'Referencia' : field === 'value' ? 'Valor / Código' : 'Nombre'
      } actualizado en el estado maestro y en KiCad.`,
    );
  };

  const handlePointerDownBody = (e: React.PointerEvent, comp: PlacedComponent) => {
    if (e.button === 1 || spacePressedRef.current) return;
    e.stopPropagation();
    if (e.button !== 0) return;
    setSelectedLabel(null);

    let nextSelected: Set<string>;
    if (e.shiftKey) {
      nextSelected = new Set(selectedCompIds);
      if (nextSelected.has(comp.instanceId)) {
        nextSelected.delete(comp.instanceId);
      } else {
        nextSelected.add(comp.instanceId);
      }
      setSelectedCompIds(nextSelected);
    } else if (selectedCompIds.has(comp.instanceId)) {
      nextSelected = new Set(selectedCompIds);
    } else {
      nextSelected = new Set([comp.instanceId]);
      setSelectedCompIds(nextSelected);
      setSelectedWireIds(new Set());
    }

    if (!nextSelected.has(comp.instanceId)) return;

    const pt = getSvgCoords(e.clientX, e.clientY);
    const startPositions = new Map<string, Point2D>();
    for (const c of componentsRef.current) {
      if (nextSelected.has(c.instanceId)) {
        startPositions.set(c.instanceId, { x: c.x, y: c.y });
      }
    }

    dragRef.current = {
      startMouseCanvas: pt,
      startClientX: e.clientX,
      startClientY: e.clientY,
      selectedSet: nextSelected,
      startPositions,
      snapshotBeforeDrag: cloneSnapshot({
        components: componentsRef.current,
        wires: wiresRef.current,
      }),
      moved: false,
    };
  };

  const handleClickBody = (e: React.MouseEvent, comp: PlacedComponent, def: ElectronicComponentDef) => {
    e.stopPropagation();
    if (didDragJustFinishRef.current) {
      didDragJustFinishRef.current = false;
      return;
    }
    if (def.category === 'INSTRUMENTS') {
      openOrFocusInstrument(comp.instanceId);
      return;
    }
    if (def.symbolType === 'button') {
      handleUpdateCompParams(comp.instanceId, { pressed: !Boolean(comp.params.pressed) });
    } else if (def.symbolType === 'switch_spdt') {
      handleUpdateCompParams(comp.instanceId, { position: Number(comp.params.position ?? 0) === 0 ? 1 : 0 });
    } else if (def.symbolType === 'dip_switch') {
      handleUpdateCompParams(comp.instanceId, { bit0: !Boolean(comp.params.bit0) });
    }
  };

  const handleApplyPassiveValue = useCallback(
    (
      instanceId: string,
      kind: PassiveComponentKind,
      numericValue: number,
      unit: ResistorUnit | CapacitorUnit | InductorUnit,
    ) => {
      const safeNum = Number(numericValue);
      if (!Number.isFinite(safeNum) || safeNum <= 0) return;
      recordHistoryBeforeChange();
      setComponents((prev) => updatePassiveComponentValue(prev, instanceId, kind, safeNum, unit));
      setSyncStatus('modified');
      const targetComp = componentsRef.current.find((c) => c.instanceId === instanceId);
      const refLbl = targetComp?.label || 'Componente';
      if (kind === 'resistor') {
        const ohms =
          unit === 'MΩ' ? safeNum * 1_000_000 : unit === 'kΩ' ? safeNum * 1_000 : safeNum;
        const { bandNames, formatted } = computeResistorEiaBands(ohms);
        setToastMsg(
          `✅ ${refLbl} actualizado a ${formatted} · Bandas EIA: ${bandNames[0]}-${bandNames[1]}-${bandNames[2]}.`,
        );
      } else {
        setToastMsg(`✅ ${refLbl} actualizado a ${safeNum} ${unit} (Simulador + KiCad + BOM).`);
      }
    },
    [recordHistoryBeforeChange],
  );

  const handleContextMenuBody = (e: React.MouseEvent, comp: PlacedComponent) => {
    e.preventDefault();
    e.stopPropagation();
    if (wiringStart) {
      setWiringStart(null);
      setMouseCanvasPos(null);
      return;
    }
    if (!selectedCompIds.has(comp.instanceId)) {
      setSingleSelectedComp(comp.instanceId);
    }

    const def = catalogMap.get(comp.defId);
    const unitHint = typeof comp.params.valueUnit === 'string' ? comp.params.valueUnit : undefined;
    if (def && (def.symbolType === 'resistor' || def.symbolType === 'potentiometer')) {
      const disp = ohmsToDisplayUnit(Number(comp.params.resistanceOhm ?? def.defaultParams.resistanceOhm ?? 330), unitHint);
      setCtxPassiveKind('resistor');
      setCtxPassiveValue(String(disp.value));
      setCtxPassiveUnit(disp.unit);
    } else if (def && def.symbolType === 'capacitor') {
      const disp = ufToDisplayUnit(Number(comp.params.capacitanceUf ?? def.defaultParams.capacitanceUf ?? 10), unitHint);
      setCtxPassiveKind('capacitor');
      setCtxPassiveValue(String(disp.value));
      setCtxPassiveUnit(disp.unit);
    } else if (def && def.symbolType === 'inductor') {
      const disp = mhToDisplayUnit(Number(comp.params.inductanceMh ?? def.defaultParams.inductanceMh ?? 10), unitHint);
      setCtxPassiveKind('inductor');
      setCtxPassiveValue(String(disp.value));
      setCtxPassiveUnit(disp.unit);
    } else {
      setCtxPassiveKind(null);
    }

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const estW = 336;
    const estH = 490;
    const clampedX = Math.max(12, Math.min(vw - estW, e.clientX + 2));
    const clampedY = Math.max(12, Math.min(vh - estH, e.clientY - 4));
    setContextMenu({
      mouseX: clampedX,
      mouseY: clampedY,
      targetType: 'component',
      compId: comp.instanceId,
    });
  };

  const handleContextMenuWire = (e: React.MouseEvent, wireId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (wiringStart) {
      setWiringStart(null);
      setMouseCanvasPos(null);
      return;
    }
    if (!selectedWireIds.has(wireId)) {
      setSelectedCompIds(new Set());
      setSelectedLabel(null);
      setSelectedWireIds(new Set([wireId]));
    }
    setCtxPassiveKind(null);
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const clampedX = Math.max(12, Math.min(vw - 240, e.clientX + 2));
    const clampedY = Math.max(12, Math.min(vh - 180, e.clientY - 4));
    setContextMenu({
      mouseX: clampedX,
      mouseY: clampedY,
      targetType: 'wire',
      wireId,
    });
  };

  const resolveTargetMasterWireIds = (wireIds: Iterable<string>): Set<string> => {
    const resolved = new Set<string>();
    for (const wid of wireIds) {
      if (wiresRef.current.some((rw) => rw.id === wid)) {
        resolved.add(wid);
      } else {
        const seg = kicadModelRef.current.wires.find((s) => s.wireId === wid);
        if (seg && seg.sourceWireIds.length > 0) {
          for (const srcId of seg.sourceWireIds) resolved.add(srcId);
        }
      }
    }
    return resolved;
  };

  const handleChangeWireColor = (wireId: string, colorHex: string) => {
    const targetIds = resolveTargetMasterWireIds([wireId]);
    if (targetIds.size === 0) return;
    recordHistoryBeforeChange();
    setWires((prev) => prev.map((w) => (targetIds.has(w.id) ? { ...w, color: colorHex } : w)));
    setWireColor(colorHex);
    setSyncStatus('modified');
    setToastMsg('🎨 Color del cable actualizado y sincronizado en ambos lienzos.');
  };

  const handleSelectWireColorFromToolbar = (colorHex: string) => {
    setWireColor(colorHex);
    if (selectedWireIds.size > 0) {
      const targetIds = resolveTargetMasterWireIds(selectedWireIds);
      if (targetIds.size > 0) {
        recordHistoryBeforeChange();
        setWires((prev) => prev.map((w) => (targetIds.has(w.id) ? { ...w, color: colorHex } : w)));
        setSyncStatus('modified');
        setToastMsg(
          `🎨 Color aplicado a ${targetIds.size} cable${targetIds.size > 1 ? 's' : ''} seleccionado${targetIds.size > 1 ? 's' : ''}.`,
        );
      }
    }
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const isBg =
      e.target === e.currentTarget || (e.target as Element).getAttribute('data-pan-bg') === 'true';

    // Pan con botón central o Espacio + arrastrar
    if (e.button === 1 || (e.button === 0 && spacePressedRef.current)) {
      e.preventDefault();
      panDragRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: panOffsetRef.current.x,
        origPanY: panOffsetRef.current.y,
      };
      return;
    }

    // Selección múltiple por área (Marquee) al arrastrar sobre zona vacía del lienzo
    if (e.button === 0 && isBg && !wiringStart) {
      const pt = getSvgCoords(e.clientX, e.clientY);
      marqueeRef.current = { start: pt, additive: e.shiftKey };
      setMarqueeRect({ startX: pt.x, startY: pt.y, endX: pt.x, endY: pt.y });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    const pt = getSvgCoords(e.clientX, e.clientY);

    // Arrastre independiente de etiqueta (Referencia / Valor / Nombre) sin mover el símbolo
    if (labelDragRef.current) {
      const ld = labelDragRef.current;
      const totalDx = pt.x - ld.startCanvasPt.x;
      const totalDy = pt.y - ld.startCanvasPt.y;
      if (!ld.moved && Math.hypot(totalDx, totalDy) < 3) return;
      ld.moved = true;
      const step = snapToGrid ? 5 : 1;
      const targetDx = Math.round(totalDx / step) * step;
      const targetDy = Math.round(totalDy / step) * step;
      const incDx = targetDx - ld.lastAppliedDx;
      const incDy = targetDy - ld.lastAppliedDy;
      if (incDx !== 0 || incDy !== 0) {
        ld.lastAppliedDx = targetDx;
        ld.lastAppliedDy = targetDy;
        setComponents((prev) =>
          moveComponentLabel(prev, ld.instanceId, ld.field, incDx, incDy, snapToGrid, 5),
        );
      }
      return;
    }

    // Estiramiento ortogonal 2D de cable (tramos horizontales en Y, verticales en X y vértices en X/Y) sin mover componentes
    if (kicadWireDragRef.current) {
      const wd = kicadWireDragRef.current;
      const dx = pt.x - wd.startCanvasPt.x;
      const dy = pt.y - wd.startCanvasPt.y;
      if (!wd.moved && Math.hypot(dx, dy) < 4) return;
      wd.moved = true;
      const nextPts =
        wd.kind === 'vertex'
          ? stretchWireVertex2D(wd.basePoints, wd.vertexIndex, dx, dy, snapToGrid, 10)
          : stretchWireSegment2D(wd.basePoints, wd.segIndex, dx, dy, snapToGrid, 10);
      if (wd.isMasterWire) {
        setWires((prev) => applyWireWaypoints(prev, wd.wireId, nextPts));
      } else {
        setKicadWireWaypoints((prev) => ({ ...prev, [wd.wireId]: nextPts }));
      }
      setSyncStatus('modified');
      return;
    }

    // Pin snapping magnético (< 14px) y detección de Auto-Nodo sobre cables existentes (<= 10px)
    if (!dragRef.current && !panDragRef.current && !marqueeRef.current) {
      if (canvasViewMode === 'kicad') {
        let bestPin: NearestPinHit | null = null;
        for (const sym of kicadModelRef.current.symbols) {
          for (const pin of sym.pins) {
            if (wiringStart && wiringStart.compId === sym.instanceId && wiringStart.pinId === pin.pinId) {
              continue;
            }
            const dist = Math.hypot(pt.x - pin.worldX, pt.y - pin.worldY);
            if (dist <= 16 && (!bestPin || dist < bestPin.distance)) {
              bestPin = {
                compId: sym.instanceId,
                pinId: pin.pinId,
                compLabel: sym.reference,
                pinLabel: pin.pinName,
                pinType: pin.type,
                worldPos: { x: pin.worldX, y: pin.worldY },
                distance: dist,
              };
            }
          }
        }
        setNearestPinHit(bestPin);
        if (bestPin) {
          setNearestWireHit(null);
          if (wiringStart) setMouseCanvasPos(bestPin.worldPos);
        } else if (wiringStart) {
          let bestWire: NearestWireHit | null = null;
          for (const seg of kicadModelRef.current.wires) {
            const realWire = wiresRef.current.find((rw) => rw.id === seg.wireId);
            if (!realWire) continue;
            for (let i = 0; i < seg.points.length - 1; i++) {
              const res = distancePointToSegment(pt, seg.points[i], seg.points[i + 1]);
              if (res.distance <= 11 && (!bestWire || res.distance < bestWire.distance)) {
                bestWire = {
                  wire: realWire,
                  closestPoint: res.closest,
                  distance: res.distance,
                };
              }
            }
          }
          setNearestWireHit(bestWire);
          setMouseCanvasPos(bestWire ? bestWire.closestPoint : pt);
        } else {
          setNearestWireHit(null);
        }
      } else {
        const hit = findNearestPin(pt, componentsRef.current, catalogMap, 14, wiringStart);
        setNearestPinHit(hit);
        if (hit) {
          setNearestWireHit(null);
          if (wiringStart) setMouseCanvasPos(hit.worldPos);
        } else if (wiringStart) {
          const wHit = findNearestWireHit(pt, wiresRef.current, componentsRef.current, catalogMap, 10);
          setNearestWireHit(wHit);
          setMouseCanvasPos(wHit ? wHit.closestPoint : pt);
        } else {
          setNearestWireHit(null);
        }
      }
    }

    // Arrastre de uno o múltiples componentes seleccionados (1:1 con zoom y snap)
    if (dragRef.current) {
      const distPx = Math.hypot(
        e.clientX - dragRef.current.startClientX,
        e.clientY - dragRef.current.startClientY,
      );
      if (!dragRef.current.moved && distPx < 4) return;
      dragRef.current.moved = true;
      const dx = pt.x - dragRef.current.startMouseCanvas.x;
      const dy = pt.y - dragRef.current.startMouseCanvas.y;
      setComponents((prev) =>
        moveSelectedComponents({
          components: prev,
          selectedCompIds: dragRef.current!.selectedSet,
          startPositions: dragRef.current!.startPositions,
          deltaX: dx,
          deltaY: dy,
          snapEnabled: snapToGrid,
          catalogMap,
        }),
      );
      return;
    }

    // Panning del tablero 2400x1600
    if (panDragRef.current) {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const vbW = VIEW_BASE_W / zoomScaleRef.current;
      const vbH = VIEW_BASE_H / zoomScaleRef.current;
      const scale = Math.min(Math.max(1, rect.width) / vbW, Math.max(1, rect.height) / vbH);
      const dx = (e.clientX - panDragRef.current.startClientX) / scale;
      const dy = (e.clientY - panDragRef.current.startClientY) / scale;
      setPanOffset({
        x: Math.max(-240, Math.min(LOGICAL_BOARD_W - 240, Math.round(panDragRef.current.origPanX - dx))),
        y: Math.max(-200, Math.min(LOGICAL_BOARD_H - 200, Math.round(panDragRef.current.origPanY - dy))),
      });
      return;
    }

    // Rectángulo de selección por lazo (Marquee)
    if (marqueeRef.current) {
      setMarqueeRect({
        startX: marqueeRef.current.start.x,
        startY: marqueeRef.current.start.y,
        endX: pt.x,
        endY: pt.y,
      });
    }
  };

  const handleSvgPointerUp = (e?: React.PointerEvent) => {
    if (labelDragRef.current) {
      if (labelDragRef.current.moved) {
        didDragJustFinishRef.current = true;
        const beforeSnap = labelDragRef.current.snapshotBeforeDrag;
        setHistory((prev) => pushHistorySnapshot(prev, beforeSnap));
      }
      labelDragRef.current = null;
    }
    if (kicadWireDragRef.current) {
      if (kicadWireDragRef.current.moved) {
        didDragJustFinishRef.current = true;
        if (kicadWireDragRef.current.isMasterWire) {
          const beforeSnap = kicadWireDragRef.current.snapshotBeforeDrag;
          setHistory((prev) => pushHistorySnapshot(prev, beforeSnap));
        }
      }
      kicadWireDragRef.current = null;
    }
    if (dragRef.current) {
      if (dragRef.current.moved) {
        didDragJustFinishRef.current = true;
        const beforeSnap = dragRef.current.snapshotBeforeDrag;
        setHistory((prev) => pushHistorySnapshot(prev, beforeSnap));
      }
      dragRef.current = null;
    }
    if (panDragRef.current) {
      panDragRef.current = null;
    }
    if (marqueeRef.current) {
      const mStart = marqueeRef.current.start;
      const additive = marqueeRef.current.additive;
      marqueeRef.current = null;
      const endPt = e ? getSvgCoords(e.clientX, e.clientY) : mStart;
      const norm = normalizeMarqueeRect({
        startX: mStart.x,
        startY: mStart.y,
        endX: endPt.x,
        endY: endPt.y,
      });
      setMarqueeRect(null);
      if (norm.width >= 6 || norm.height >= 6) {
        didDragJustFinishRef.current = true;
        if (canvasViewMode === 'kicad') {
          const hit = selectKiCadEntitiesInRect(kicadModelRef.current, {
            x1: mStart.x,
            y1: mStart.y,
            x2: endPt.x,
            y2: endPt.y,
          });
          setSelectedCompIds((prev) => {
            const next = additive ? new Set(prev) : new Set<string>();
            for (const id of hit.symbolIds) next.add(id);
            return next;
          });
          setSelectedWireIds((prev) => {
            const next = additive ? new Set(prev) : new Set<string>();
            for (const id of hit.wireIds) next.add(id);
            return next;
          });
        } else {
          const res = selectEntitiesInMarquee({
            marquee: { startX: mStart.x, startY: mStart.y, endX: endPt.x, endY: endPt.y },
            components: componentsRef.current,
            wires: wiresRef.current,
            catalogMap,
            existingCompIds: selectedCompIds,
            existingWireIds: selectedWireIds,
            additive,
          });
          setSelectedCompIds(res.compIds);
          setSelectedWireIds(res.wireIds);
        }
      } else if (!additive) {
        clearSelection();
      }
    }
  };

  const handleClickPin = (_e: React.MouseEvent, compId: string, pinId: string) => {
    if (!wiringStart) {
      setWiringStart({ compId, pinId });
      setNearestWireHit(null);
      return;
    }
    if (wiringStart.compId === compId && wiringStart.pinId === pinId) {
      setWiringStart(null);
      setMouseCanvasPos(null);
      setNearestWireHit(null);
      return;
    }
    // Permite múltiples cables en el mismo pin (conexiones en paralelo como Tester sobre Batería)
    if (!canConnectPins(wiringStart, { compId, pinId }, wiresRef.current)) {
      setWiringStart(null);
      setMouseCanvasPos(null);
      setNearestWireHit(null);
      setToastMsg('Esa conexión directa ya existe.');
      return;
    }
    recordHistoryBeforeChange();
    const newWire: CircuitWire = {
      id: `w_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`,
      fromCompId: wiringStart.compId,
      fromPinId: wiringStart.pinId,
      toCompId: compId,
      toPinId: pinId,
      color: wireColor,
    };
    setWires((prev) => [...prev, newWire]);
    setWiringStart(null);
    setMouseCanvasPos(null);
    setNearestWireHit(null);
  };

  const handleConnectToWireWithAutoJunction = useCallback(
    (wireId: string, splitPoint: Point2D) => {
      if (!wiringStart) return;
      recordHistoryBeforeChange();
      const res = splitWireWithJunctionNode({
        wireId,
        splitPoint,
        components: componentsRef.current,
        wires: wiresRef.current,
        connectFrom: wiringStart,
        newWireColor: wireColor,
        snapEnabled: snapToGrid,
      });
      if (res.junctionComp) {
        setComponents(res.components);
        setWires(res.wires);
        setToastMsg(`⚡ Nodo de empalme (${res.junctionComp.label}) conectado en paralelo.`);
      }
      setWiringStart(null);
      setMouseCanvasPos(null);
      setNearestWireHit(null);
    },
    [wiringStart, wireColor, snapToGrid, recordHistoryBeforeChange],
  );

  const handleLoadExampleSchematic = (ex: ExampleSchematicSpec) => {
    recordHistoryBeforeChange();
    handleReset();
    setWiringStart(null);
    setMouseCanvasPos(null);
    setNearestWireHit(null);
    clearSelection();
    setOpenInstrumentIds([]);
    if (ex.recommendedBoardProfile) {
      setBoardProfileId(ex.recommendedBoardProfile);
    }
    const cloned = cloneSnapshot({ components: ex.components, wires: ex.wires });
    setComponents(cloned.components);
    setWires(cloned.wires);
    setPcbState(
      syncSchematicToPcbState(createDefaultPcbDocumentState(), cloned.components, cloned.wires, catalogMap),
    );
    setOpenSchematicModalOpen(false);
    handleResetZoom();
    setToastMsg(`📂 Esquema cargado: ${ex.title}`);
  };

  const handleLoadProjectSavedSchematic = () => {
    const raw = (schematicData || activeProject?.schematicData) as
      | (SchematicPayload & { hybridCircuit?: HybridSchematicData })
      | HybridSchematicData
      | null
      | undefined;

    const hybrid: HybridSchematicData | undefined =
      raw && 'version' in raw && raw.version === 'magia-hybrid-v1'
        ? (raw as HybridSchematicData)
        : raw && 'hybridCircuit' in raw && raw.hybridCircuit?.version === 'magia-hybrid-v1'
          ? raw.hybridCircuit
          : undefined;

    if (!hybrid || !Array.isArray(hybrid.components) || hybrid.components.length === 0) {
      setToastMsg('El proyecto activo todavía no tiene un esquema guardado.');
      return;
    }
    recordHistoryBeforeChange();
    handleReset();
    const cloned = cloneSnapshot({
      components: hybrid.components,
      wires: Array.isArray(hybrid.wires) ? hybrid.wires : [],
    });
    setComponents(cloned.components);
    setWires(cloned.wires);
    const savedPcb = parsePcbDocumentState((raw as { pcbLayout?: unknown } | null)?.pcbLayout);
    setPcbState(
      savedPcb
        ? syncSchematicToPcbState(savedPcb, cloned.components, cloned.wires, catalogMap)
        : syncSchematicToPcbState(createDefaultPcbDocumentState(), cloned.components, cloned.wires, catalogMap),
    );
    setOpenSchematicModalOpen(false);
    handleResetZoom();
    setToastMsg(`📂 Esquema del proyecto "${activeProject?.name || 'Activo'}" restaurado.`);
  };

  const handleUpdateCompParams = (instanceId: string, patch: Record<string, string | number | boolean>) => {
    recordHistoryBeforeChange();
    setComponents((prev) =>
      prev.map((c) => (c.instanceId === instanceId ? { ...c, params: { ...c.params, ...patch } } : c)),
    );
  };

  const handleRotateSelected = useCallback(() => {
    if (selectedCompIds.size === 0) return;
    recordHistoryBeforeChange();
    setComponents((prev) => rotateSelectedComponents(prev, selectedCompIds));
  }, [selectedCompIds, recordHistoryBeforeChange]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedCompIds.size === 0 && selectedWireIds.size === 0) return;
    recordHistoryBeforeChange();
    const res =
      canvasViewMode === 'kicad'
        ? deleteKiCadSelectionFromCircuit({
            components: componentsRef.current,
            wires: wiresRef.current,
            catalogMap,
            kicadModel: kicadModelRef.current,
            selectedCompIds,
            selectedWireIds,
          })
        : deleteSelection(
            componentsRef.current,
            wiresRef.current,
            selectedCompIds,
            selectedWireIds,
          );
    for (const id of selectedCompIds) {
      closeInstrumentWindow(id);
    }
    setComponents(res.components);
    setWires(res.wires);
    clearSelection();
  }, [
    canvasViewMode,
    catalogMap,
    selectedCompIds,
    selectedWireIds,
    recordHistoryBeforeChange,
    closeInstrumentWindow,
    clearSelection,
  ]);

  const handleCopySelection = useCallback(() => {
    const copied = copySelectionToClipboard(
      componentsRef.current,
      wiresRef.current,
      selectedCompIds,
    );
    if (!copied) {
      setToastMsg('Selecciona al menos un componente para copiar.');
      return;
    }
    setClipboard(copied);
    pasteCascadeRef.current = 0;
    setToastMsg(
      `📋 Copiados ${copied.components.length} comp. y ${copied.wires.length} cables internos.`,
    );
  }, [selectedCompIds]);

  const handlePasteClipboard = useCallback(
    (sourceClip?: CanvasClipboardData | null, targetPoint?: Point2D) => {
      const clip = sourceClip ?? clipboard;
      if (!clip || clip.components.length === 0) {
        setToastMsg('Portapapeles vacío. Copia primero uno o más componentes.');
        return;
      }
      recordHistoryBeforeChange();
      let offsetX: number;
      let offsetY: number;
      if (targetPoint) {
        const computed = computePasteOffsetForTarget(clip.components, targetPoint, snapToGrid, 10);
        offsetX = computed.offsetX;
        offsetY = computed.offsetY;
      } else {
        pasteCascadeRef.current += 1;
        const offset = 20 * Math.min(6, pasteCascadeRef.current);
        offsetX = offset;
        offsetY = offset;
      }
      const res = pasteClipboard({
        clipboard: clip,
        existingComponents: componentsRef.current,
        existingWires: wiresRef.current,
        catalogMap,
        offsetX,
        offsetY,
        snapEnabled: snapToGrid,
      });
      setComponents(res.components);
      setWires(res.wires);
      setSelectedCompIds(res.pastedCompIds);
      setSelectedWireIds(res.pastedWireIds);
      setSyncStatus('modified');
      setToastMsg(`📌 Pegados ${res.pastedCompIds.size} comp. y ${res.pastedWireIds.size} cables.`);
    },
    [clipboard, catalogMap, snapToGrid, recordHistoryBeforeChange],
  );

  const handleDuplicateSelection = useCallback(() => {
    const copied = copySelectionToClipboard(
      componentsRef.current,
      wiresRef.current,
      selectedCompIds,
    );
    if (!copied) return;
    setClipboard(copied);
    pasteCascadeRef.current = 0;
    handlePasteClipboard(copied);
  }, [selectedCompIds, handlePasteClipboard]);

  const handleUndo = useCallback(() => {
    const { history: nextHistory, snapshot } = undoHistory(history, {
      components: componentsRef.current,
      wires: wiresRef.current,
    });
    if (!snapshot) return;
    setHistory(nextHistory);
    setComponents(snapshot.components);
    setWires(snapshot.wires);
    clearSelection();
    setWiringStart(null);
    setToastMsg('↩️ Acción deshecha.');
  }, [history, clearSelection]);

  const handleRedo = useCallback(() => {
    const { history: nextHistory, snapshot } = redoHistory(history, {
      components: componentsRef.current,
      wires: wiresRef.current,
    });
    if (!snapshot) return;
    setHistory(nextHistory);
    setComponents(snapshot.components);
    setWires(snapshot.wires);
    clearSelection();
    setWiringStart(null);
    setToastMsg('↪️ Acción rehecha.');
  }, [history, clearSelection]);

  const handleSelectAll = useCallback(() => {
    setSelectedCompIds(new Set(componentsRef.current.map((c) => c.instanceId)));
    setSelectedWireIds(new Set(wiresRef.current.map((w) => w.id)));
  }, []);

  // Atajos de teclado EDA profesionales (evitando interceptar dentro de inputs/textareas)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (workbenchMode === 'velxio' || isEditableTarget(e.target)) return;

      if (e.code === 'Space' && !e.repeat) {
        spacePressedRef.current = true;
        setSpacePressed(true);
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((mod && key === 'y') || (mod && e.shiftKey && key === 'z')) {
        e.preventDefault();
        handleRedo();
      } else if (mod && key === 'c') {
        e.preventDefault();
        handleCopySelection();
      } else if (mod && key === 'v') {
        e.preventDefault();
        handlePasteClipboard();
      } else if (mod && key === 'd') {
        e.preventDefault();
        handleDuplicateSelection();
      } else if (mod && key === 'a') {
        e.preventDefault();
        handleSelectAll();
      } else if (key === 'r' && !mod) {
        if (selectedCompIds.size > 0) {
          e.preventDefault();
          handleRotateSelected();
        }
      } else if (key === 'delete' || key === 'backspace') {
        if (selectedCompIds.size > 0 || selectedWireIds.size > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (key === 'escape') {
        setContextMenu(null);
        if (wiringStart) {
          setWiringStart(null);
          setMouseCanvasPos(null);
        } else {
          clearSelection();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spacePressedRef.current = false;
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    workbenchMode,
    wiringStart,
    selectedCompIds.size,
    selectedWireIds.size,
    handleUndo,
    handleRedo,
    handleCopySelection,
    handlePasteClipboard,
    handleDuplicateSelection,
    handleSelectAll,
    handleRotateSelected,
    handleDeleteSelected,
    clearSelection,
  ]);

  const handleLoadCircuitPreset = (preset: 'starter' | 'divider' | 'ne555_counter' | 'gates_7seg' | 'fft_opamp') => {
    recordHistoryBeforeChange();
    handleReset();
    setWiringStart(null);
    clearSelection();
    if (preset === 'starter') {
      const s = createStarterCircuitForBoard(boardProfileId);
      setComponents(s.components);
      setWires(s.wires);
    } else if (preset === 'divider') {
      setComponents([
        { instanceId: 'psu1', defId: 'source_dc', label: 'V1', x: 50, y: 120, rotation: 0, params: { voltageV: 9 } },
        { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 240, y: 90, rotation: 0, params: { resistanceOhm: 1000 } },
        { instanceId: 'pot1', defId: 'passive_potentiometer', label: 'POT1', x: 420, y: 120, rotation: 0, params: { resistanceOhm: 10000, wiperPct: 50 } },
        { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 600, y: 210, rotation: 0, params: { voltageV: 0 } },
        { instanceId: 'dmm1', defId: 'inst_multimeter_analog', label: 'TESTER1', x: 380, y: 290, rotation: 0, params: { mode: 'VDC' } },
      ]);
      setWires([
        { id: 'w1', fromCompId: 'psu1', fromPinId: 'VOUT', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
        { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'pot1', toPinId: 'A', color: '#F59E0B' },
        { id: 'w3', fromCompId: 'pot1', fromPinId: 'B', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        { id: 'w4', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'pot1', toPinId: 'W', color: '#00F5D4' },
        { id: 'w5', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      ]);
    } else if (preset === 'ne555_counter') {
      setComponents([
        { instanceId: 'v5', defId: 'source_dc', label: 'VCC5V', x: 40, y: 60, rotation: 0, params: { voltageV: 5 } },
        { instanceId: 't555', defId: 'ic_ne555', label: 'U555', x: 220, y: 90, rotation: 0, params: { freqHz: 2, dutyPct: 50, vcc: 5 } },
        { instanceId: 'c4017', defId: 'ic_cd4017', label: 'U4017', x: 440, y: 90, rotation: 0, params: { logicV: 5, count: 0 } },
        { instanceId: 'l0', defId: 'disp_led_red', label: 'LED0', x: 660, y: 50, rotation: 0, params: { color: '#EF4444', vf: 2.0 } },
        { instanceId: 'l1', defId: 'disp_led_green', label: 'LED1', x: 660, y: 130, rotation: 0, params: { color: '#22C55E', vf: 2.2 } },
        { instanceId: 'l2', defId: 'disp_led_blue', label: 'LED2', x: 660, y: 210, rotation: 0, params: { color: '#3B82F6', vf: 3.0 } },
        { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 810, y: 210, rotation: 0, params: { voltageV: 0 } },
        { instanceId: 'la1', defId: 'inst_logic_analyzer', label: 'LA8', x: 260, y: 290, rotation: 0, params: {} },
      ]);
      setWires([
        { id: 'w1', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 't555', toPinId: 'VCC', color: '#EF4444' },
        { id: 'w2', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'c4017', toPinId: 'VCC', color: '#EF4444' },
        { id: 'w3', fromCompId: 't555', fromPinId: 'OUT', toCompId: 'c4017', toPinId: 'CLK', color: '#A855F7' },
        { id: 'w4', fromCompId: 'c4017', fromPinId: 'Q0', toCompId: 'l0', toPinId: 'A', color: '#00F5D4' },
        { id: 'w5', fromCompId: 'c4017', fromPinId: 'Q1', toCompId: 'l1', toPinId: 'A', color: '#22C55E' },
        { id: 'w6', fromCompId: 'c4017', fromPinId: 'Q2', toCompId: 'l2', toPinId: 'A', color: '#3B82F6' },
        { id: 'w7', fromCompId: 'l0', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        { id: 'w8', fromCompId: 'l1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        { id: 'w9', fromCompId: 'l2', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        { id: 'w10', fromCompId: 'la1', fromPinId: 'D0', toCompId: 't555', toPinId: 'OUT', color: '#A855F7' },
        { id: 'w11', fromCompId: 'la1', fromPinId: 'D1', toCompId: 'c4017', toPinId: 'Q0', color: '#00F5D4' },
        { id: 'w12', fromCompId: 'la1', fromPinId: 'D2', toCompId: 'c4017', toPinId: 'Q1', color: '#22C55E' },
      ]);
    } else if (preset === 'gates_7seg') {
      setComponents([
        { instanceId: 'v5', defId: 'source_dc', label: 'VCC', x: 40, y: 60, rotation: 0, params: { voltageV: 5 } },
        { instanceId: 'sw1', defId: 'sw_pushbutton', label: 'BTN_A', x: 200, y: 60, rotation: 0, params: { pressed: true } },
        { instanceId: 'sw2', defId: 'sw_pushbutton', label: 'BTN_B', x: 200, y: 150, rotation: 0, params: { pressed: true } },
        { instanceId: 'g_and', defId: 'ic_74hc08', label: '74HC08', x: 380, y: 90, rotation: 0, params: { logicV: 5 } },
        { instanceId: 'seg1', defId: 'disp_7seg_cc', label: 'DISP1', x: 590, y: 80, rotation: 0, params: { commonType: 'cathode', color: '#22C55E' } },
        { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 610, y: 240, rotation: 0, params: { voltageV: 0 } },
        { instanceId: 'lp1', defId: 'inst_logic_probe', label: 'PROBE1', x: 390, y: 250, rotation: 0, params: {} },
      ]);
      setWires([
        { id: 'w1', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'sw1', toPinId: 'A', color: '#EF4444' },
        { id: 'w2', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'sw2', toPinId: 'A', color: '#EF4444' },
        { id: 'w3', fromCompId: 'sw1', fromPinId: 'B', toCompId: 'g_and', toPinId: 'A', color: '#00F5D4' },
        { id: 'w4', fromCompId: 'sw2', fromPinId: 'B', toCompId: 'g_and', toPinId: 'B', color: '#00F5D4' },
        { id: 'w5', fromCompId: 'g_and', fromPinId: 'Y', toCompId: 'seg1', toPinId: 'B', color: '#22C55E' },
        { id: 'w6', fromCompId: 'g_and', fromPinId: 'Y', toCompId: 'seg1', toPinId: 'C', color: '#22C55E' },
        { id: 'w7', fromCompId: 'seg1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
        { id: 'w8', fromCompId: 'lp1', fromPinId: 'PROBE', toCompId: 'g_and', toPinId: 'Y', color: '#A855F7' },
      ]);
    } else if (preset === 'fft_opamp') {
      setComponents([
        { instanceId: 'gen1', defId: 'inst_signal_generator', label: 'GEN1', x: 50, y: 100, rotation: 0, params: { waveform: 'square', freqHz: 1000, vpp: 3.3, offsetV: 1.65, enabled: true } },
        { instanceId: 'op1', defId: 'analog_opamp_lm741', label: 'LM741', x: 290, y: 100, rotation: 0, params: { mode: 'comparator', gain: 10, vcc: 5 } },
        { instanceId: 'osc1', defId: 'inst_oscilloscope_analog', label: 'CRT1', x: 530, y: 50, rotation: 0, params: { vDiv: 2, msDiv: 1, triggerV: 1.5 } },
        { instanceId: 'fft1', defId: 'inst_spectrum_analyzer', label: 'FFT1', x: 530, y: 210, rotation: 0, params: { spanHz: 10000 } },
      ]);
      setWires([
        { id: 'w1', fromCompId: 'gen1', fromPinId: 'OUT', toCompId: 'op1', toPinId: 'IN_P', color: '#38BDF8' },
        { id: 'w2', fromCompId: 'gen1', fromPinId: 'OUT', toCompId: 'osc1', toPinId: 'CH1', color: '#00F5D4' },
        { id: 'w3', fromCompId: 'op1', fromPinId: 'OUT', toCompId: 'osc1', toPinId: 'CH2', color: '#EC4899' },
        { id: 'w4', fromCompId: 'gen1', fromPinId: 'OUT', toCompId: 'fft1', toPinId: 'IN', color: '#F59E0B' },
      ]);
    }
    setToastMsg('Circuito de demostración cargado en el lienzo.');
  };

  const handleSaveCircuit = async () => {
    const hybridPayload: HybridSchematicData = {
      version: 'magia-hybrid-v1',
      boardProfileId,
      components,
      wires,
      updatedAt: new Date().toISOString(),
    };
    const mergedSchematic: SchematicPayload & {
      hybridCircuit: HybridSchematicData;
      pcbLayout?: PcbDocumentState;
    } = {
      ...(schematicData || {
        components: [],
        wires: [],
      }),
      meta: {
        ...(schematicData?.meta || {}),
        boardProfileId,
      },
      hybridCircuit: hybridPayload,
      pcbLayout: pcbState,
    };

    setSchematicDataLive(mergedSchematic);
    if (!activeProject) {
      setToastMsg('Esquema guardado en sesión local (selecciona un proyecto para persistirlo en BD).');
      return;
    }
    setSavingCircuit(true);
    try {
      const updated = await projectsApi.update(activeProject.id, { schematicData: mergedSchematic });
      upsertProjectLocal(updated);
      setToastMsg(`Esquema guardado en "${activeProject.name}" (${components.length} componentes, ${wires.length} cables).`);
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Error al guardar el esquema.');
    } finally {
      setSavingCircuit(false);
    }
  };

  const selectedComp = useMemo(
    () => components.find((c) => c.instanceId === selectedCompId) || null,
    [components, selectedCompId],
  );

  const openInstrumentEntries = useMemo(
    () =>
      openInstrumentIds
        .map((id) => {
          const comp = components.find((c) => c.instanceId === id);
          const def = comp ? catalogMap.get(comp.defId) : undefined;
          return comp && def ? { comp, def } : null;
        })
        .filter((x): x is { comp: PlacedComponent; def: ElectronicComponentDef } => Boolean(x)),
    [openInstrumentIds, components, catalogMap],
  );

  const handleSaveToLocalPcFile = (customName?: string) => {
    const rawName = (customName || savePracticeName || kicadTitleBlock.title || activeProject?.name || 'esquematico_magia').trim();
    const safeFile =
      rawName
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'esquematico_magia';

    const jsonContent = serializeMagiaProjectFile({
      name: rawName,
      boardProfile: boardProfileId,
      boardName: boardProfile.name,
      titleBlock: {
        ...kicadTitleBlock,
        title: rawName || kicadTitleBlock.title,
      },
      components,
      wires,
      catalogMap,
      pcbLayout: pcbState,
    });

    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFile}.magia.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSavePopoverAnchor(null);
    setToastMsg(`💻 Archivo "${safeFile}.magia.json" descargado en tu PC (${components.length} comp., ${wires.length} cables).`);
  };

  const handleSaveNamedPractice = async () => {
    const trimmedName = savePracticeName.trim() || `Diseño ${new Date().toLocaleDateString()}`;
    if (saveTargetMode === 'local') {
      handleSaveToLocalPcFile(trimmedName);
      return;
    }

    const nowIso = new Date().toISOString();
    const existingIdx = savedPractices.findIndex(
      (p) => p.name.toLowerCase() === trimmedName.toLowerCase(),
    );
    const entry: SavedCustomPractice = {
      id: existingIdx >= 0 ? savedPractices[existingIdx].id : `prac_${Date.now().toString(36)}`,
      name: trimmedName,
      boardProfileId,
      components,
      wires,
      updatedAt: nowIso,
    };
    const nextList =
      existingIdx >= 0
        ? savedPractices.map((p, i) => (i === existingIdx ? entry : p))
        : [entry, ...savedPractices];
    setSavedPractices(nextList);
    persistSavedCustomPractices(user?.id, nextList);
    setSavePopoverAnchor(null);
    setSavePracticeName('');

    const hybridPayload: HybridSchematicData = {
      version: 'magia-hybrid-v1',
      boardProfileId,
      components,
      wires,
      updatedAt: nowIso,
    };
    const mergedSchematic: SchematicPayload & {
      hybridCircuit: HybridSchematicData;
      pcbLayout?: PcbDocumentState;
    } = {
      ...(schematicData || { components: [], wires: [] }),
      meta: { ...(schematicData?.meta || {}), boardProfileId },
      hybridCircuit: hybridPayload,
      pcbLayout: pcbState,
    };
    setSchematicDataLive(mergedSchematic);

    const userDisplay = user?.name || user?.email || 'Tu Cuenta';
    if (user) {
      setSavingCircuit(true);
      try {
        const matchedCloud =
          projects.find((p) => p.name.toLowerCase() === trimmedName.toLowerCase()) ||
          (activeProject && activeProject.name.toLowerCase() === trimmedName.toLowerCase()
            ? activeProject
            : null);

        if (matchedCloud) {
          const updated = await projectsApi.update(matchedCloud.id, { schematicData: mergedSchematic });
          upsertProjectLocal(updated);
          selectProject(updated.id);
        } else {
          const boardType = boardProfile.backendBoardType || 'ESP32';
          const created = await projectsApi.create({
            name: trimmedName,
            description: `Esquemático MagIA-Control (${components.length} comp., ${wires.length} cables)`,
            boardType,
          });
          const updated = await projectsApi.update(created.id, { schematicData: mergedSchematic });
          upsertProjectLocal(updated);
          selectProject(updated.id);
        }
        setToastMsg(`☁️ Guardado en la nube de ${userDisplay}: "${trimmedName}" (${components.length} comp., ${wires.length} cables).`);
      } catch {
        setToastMsg(`☁️ Guardado en caché sincronizada de ${userDisplay}: "${trimmedName}".`);
      } finally {
        setSavingCircuit(false);
      }
    } else {
      await handleSaveCircuit();
      setToastMsg(`💾 Diseño "${trimmedName}" guardado localmente (${components.length} comp., ${wires.length} cables).`);
    }
  };

  const handleImportLocalMagiaFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseMagiaProjectFile(text);
      if (parsed.ok === false) {
        setToastMsg(`⚠️ ${'error' in parsed ? parsed.error : 'Archivo .magia.json inválido.'}`);
        return;
      }
      const doc = parsed.data;
      recordHistoryBeforeChange();
      handleReset();
      setComponents(doc.components);
      setWires(doc.wires);
      setPcbState(
        doc.pcbLayout
          ? syncSchematicToPcbState(doc.pcbLayout, doc.components, doc.wires, catalogMap)
          : syncSchematicToPcbState(createDefaultPcbDocumentState(), doc.components, doc.wires, catalogMap),
      );
      setKicadWireOffsets({});
      setKicadWireWaypoints({});
      setKicadTitleBlock(doc.titleBlock);
      setKicadTitleBlockDraft(doc.titleBlock);
      saveKiCadTitleBlock(kicadProjectKey, doc.titleBlock);
      clearSelection();
      setWiringStart(null);
      setOpenInstrumentIds([]);
      setSyncStatus('synced');
      setOpenSchematicModalOpen(false);
      handleResetZoom();
      setToastMsg(
        `💻 Archivo "${doc.name}" cargado desde tu PC (${doc.components.length} componentes, ${doc.wires.length} cables).`,
      );
    } catch (err) {
      setToastMsg(err instanceof Error ? `Error al abrir archivo: ${err.message}` : 'No se pudo leer el archivo .magia.json.');
    }
  };

  const handleLoadCloudProject = (proj: typeof projects[number]) => {
    const hybrid = (proj.schematicData as (SchematicPayload & { hybridCircuit?: HybridSchematicData }) | null)
      ?.hybridCircuit;
    if (!hybrid || !Array.isArray(hybrid.components)) {
      setToastMsg(`El proyecto "${proj.name}" aún no contiene un esquemático guardado.`);
      return;
    }
    recordHistoryBeforeChange();
    handleReset();
    setComponents(hybrid.components);
    setWires(hybrid.wires || []);
    const cloudPcb = parsePcbDocumentState((proj.schematicData as { pcbLayout?: unknown } | null)?.pcbLayout);
    setPcbState(
      cloudPcb
        ? syncSchematicToPcbState(cloudPcb, hybrid.components, hybrid.wires || [], catalogMap)
        : syncSchematicToPcbState(createDefaultPcbDocumentState(), hybrid.components, hybrid.wires || [], catalogMap),
    );
    setKicadWireOffsets({});
    setKicadWireWaypoints({});
    selectProject(proj.id);
    clearSelection();
    setWiringStart(null);
    setOpenInstrumentIds([]);
    setSyncStatus('synced');
    setOpenSchematicModalOpen(false);
    handleResetZoom();
    setToastMsg(`☁️ Proyecto de la nube "${proj.name}" cargado (${hybrid.components.length} comp., ${(hybrid.wires || []).length} cables).`);
  };

  const handleLoadSavedPractice = (item: SavedCustomPractice) => {
    recordHistoryBeforeChange();
    handleReset();
    setComponents(item.components);
    setWires(item.wires);
    clearSelection();
    setWiringStart(null);
    setOpenInstrumentIds([]);
    setPracticesPopoverAnchor(null);
    handleResetZoom();
    setToastMsg(`📂 Práctica "${item.name}" cargada en el lienzo.`);
  };

  const handleDeleteSavedPractice = (id: string) => {
    const nextList = savedPractices.filter((p) => p.id !== id);
    setSavedPractices(nextList);
    persistSavedCustomPractices(user?.id, nextList);
    setToastMsg('Práctica eliminada de Mis Prácticas.');
  };

  const handleClearCanvasConfirmed = () => {
    recordHistoryBeforeChange();
    handleReset();
    setComponents([]);
    setWires([]);
    clearSelection();
    setWiringStart(null);
    setOpenInstrumentIds([]);
    setClearConfirmAnchor(null);
    setToastMsg('🧹 Lienzo limpiado por completo.');
  };

  const handleCenterOnCircuit = useCallback(() => {
    setZoomScale(1);
    if (components.length === 0) {
      setPanOffset({ x: 0, y: 0 });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of components) {
      const d = catalogMap.get(c.defId);
      const cw = d?.width ?? 120;
      const ch = d?.height ?? 80;
      if (c.x < minX) minX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.x + cw > maxX) maxX = c.x + cw;
      if (c.y + ch > maxY) maxY = c.y + ch;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setPanOffset({
      x: Math.max(0, Math.round(cx - VIEW_BASE_W / 2)),
      y: Math.max(0, Math.round(cy - VIEW_BASE_H / 2)),
    });
  }, [components, catalogMap]);

  const viewBoxStr = useMemo(() => {
    const vbW = Math.round((VIEW_BASE_W / zoomScale) * 10) / 10;
    const vbH = Math.round((VIEW_BASE_H / zoomScale) * 10) / 10;
    return `${panOffset.x} ${panOffset.y} ${vbW} ${vbH}`;
  }, [zoomScale, panOffset]);

  const placedInstruments = useMemo(
    () =>
      components
        .map((c) => ({ comp: c, def: catalogMap.get(c.defId) }))
        .filter((x): x is { comp: PlacedComponent; def: ElectronicComponentDef } =>
          Boolean(x.def && x.def.category === 'INSTRUMENTS'),
        ),
    [components, catalogMap],
  );

  return (
    <DashboardLayout title="Simulador y Esquemáticos">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {/* CABECERA COMPACTA EN UNA SOLA FRANJA DELGADA PARA MAXIMIZAR EL LIENZO */}
        <Paper
          sx={{
            px: 1.5,
            py: 0.65,
            borderRadius: 2.5,
            border: '1px solid rgba(0, 245, 212, 0.22)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Tabs
              value={workbenchMode}
              onChange={(_, v) => {
                setWorkbenchMode(v);
                setWiringStart(null);
              }}
              sx={{
                minHeight: 34,
                '& .MuiTab-root': { minHeight: 34, py: 0.4, px: 1.25, fontSize: '0.78rem', fontWeight: 800 },
              }}
            >
              <Tab value="schematic" icon={<EditRoundedIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="Esquema" />
              <Tab value="simulate" icon={<PlayArrowRoundedIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="Simulación" />
              <Tab value="velxio" icon={<OpenInNewRoundedIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="Velxio / Wokwi" />
            </Tabs>

            <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />

            <FormControl size="small" sx={{ minWidth: 155 }}>
              <InputLabel sx={{ fontSize: '0.78rem' }}>Proyecto</InputLabel>
              <Select
                value={activeProjectId}
                label="Proyecto"
                sx={{ fontSize: '0.78rem', '& .MuiSelect-select': { py: 0.55 } }}
                onChange={(e) => {
                  handleReset();
                  loadedProjectKeyRef.current = '';
                  selectProject(e.target.value);
                  setSearchParams({ projectId: e.target.value, mode: workbenchMode });
                }}
              >
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id} sx={{ fontSize: '0.8rem' }}>
                    {p.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 165 }}>
              <InputLabel sx={{ fontSize: '0.78rem' }}>Placa</InputLabel>
              <Select
                value={boardProfileId}
                label="Placa"
                sx={{ fontSize: '0.78rem', '& .MuiSelect-select': { py: 0.55 } }}
                onChange={(e) => {
                  handleReset();
                  setBoardProfileId(e.target.value as BoardProfileId);
                }}
              >
                {BOARD_PROFILE_LIST.map((bp) => (
                  <MenuItem key={bp.id} value={bp.id} sx={{ fontSize: '0.8rem' }}>
                    {bp.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Chip
              size="small"
              color={running ? 'success' : 'default'}
              label={running ? `EN VIVO #${cycleCount}` : 'PAUSA'}
              sx={{ height: 22, fontSize: '0.68rem', fontWeight: 800 }}
            />
            <Chip
              size="small"
              variant="outlined"
              color={preferManual ? 'secondary' : 'primary'}
              label={preferManual ? 'Código' : 'Bloques'}
              sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700 }}
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 0.65, flexWrap: 'wrap', alignItems: 'center' }}>
            {workbenchMode !== 'velxio' && !isPracticeMode && (
              <Button
                size="small"
                variant="outlined"
                color="info"
                onClick={(e) => setPresetsMenuAnchor(e.currentTarget)}
                sx={{ py: 0.3, px: 1, fontSize: '0.72rem', fontWeight: 700 }}
              >
                Ejemplos ▾
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              startIcon={<ExtensionRoundedIcon sx={{ fontSize: '15px !important' }} />}
              onClick={() => navigate(activeProject ? `/blocks?projectId=${activeProject.id}` : '/blocks')}
              sx={{ py: 0.3, px: 1, fontSize: '0.72rem' }}
            >
              Bloques
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<CodeRoundedIcon sx={{ fontSize: '15px !important' }} />}
              onClick={() => navigate(activeProject ? `/code?projectId=${activeProject.id}` : '/code')}
              sx={{ py: 0.3, px: 1, fontSize: '0.72rem' }}
            >
              Código
            </Button>
            <FormControlLabel
              sx={{ m: 0, ml: 0.25 }}
              control={
                <Switch
                  size="small"
                  checked={assistantMode}
                  onChange={(_, checked) => setAssistantMode(checked)}
                  color="primary"
                />
              }
              label={
                <Typography variant="caption" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                  <SmartToyRoundedIcon sx={{ fontSize: 14 }} />
                  IA
                </Typography>
              }
            />
            {assistantMode && (
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<AutoAwesomeRoundedIcon sx={{ fontSize: '15px !important' }} />}
                onClick={() =>
                  navigate(
                    `/chat-ia?projectId=${activeProject?.id || ''}&prompt=${encodeURIComponent(
                      `Analiza mi circuito híbrido en ${boardProfile.name} con ${components.length} componentes y ${wires.length} cables (${components.map((c) => c.label).join(', ')}).`,
                    )}`,
                  )
                }
                sx={{ py: 0.3, px: 1, fontSize: '0.72rem' }}
              >
                MagIA
              </Button>
            )}
          </Box>
        </Paper>

        {/* PANEL ASISTENTE DE PRÁCTICA GUIADA (MODO PRÁCTICA DESDE CURSOS) */}
        {isPracticeMode && practiceSpec && practiceEvaluation && (
          <Paper
            sx={{
              p: 2,
              borderRadius: 3,
              border: '1px solid',
              borderColor: practiceEvaluation.passed
                ? 'rgba(34, 197, 94, 0.65)'
                : practiceEvaluation.hasShortCircuit
                  ? 'rgba(239, 68, 68, 0.75)'
                  : 'rgba(0, 245, 212, 0.45)',
              background: practiceEvaluation.passed
                ? 'linear-gradient(135deg, rgba(16,185,129,0.16), rgba(4,23,26,0.92))'
                : 'linear-gradient(135deg, rgba(0,245,212,0.08), rgba(4,23,26,0.92))',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.25,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Chip
                  size="small"
                  color={practiceEvaluation.passed ? 'success' : 'primary'}
                  label={practiceEvaluation.passed ? '✅ Práctica Completada' : `Práctica Guiada · ${practiceEvaluation.progressPct}%`}
                  sx={{ fontWeight: 800 }}
                />
                <Typography variant="subtitle1" fontWeight={800}>
                  {practiceSpec.title}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                <Chip
                  size="small"
                  variant="outlined"
                  color="info"
                  label={lastAutosaveLabel ? `💾 Autoguardado activo · ${lastAutosaveLabel}` : '💾 Autoguardado activo'}
                  sx={{ fontWeight: 700 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<LightbulbRoundedIcon />}
                  onClick={() => setShowPracticeHint((h) => !h)}
                >
                  {showPracticeHint ? 'Ocultar Pista' : 'Pista'}
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<CleaningServicesRoundedIcon />}
                  onClick={() => {
                    recordHistoryBeforeChange();
                    handleReset();
                    setComponents([]);
                    setWires([]);
                    clearSelection();
                    setWiringStart(null);
                    setToastMsg('Lienzo de práctica reiniciado en blanco.');
                  }}
                >
                  Limpiar lienzo
                </Button>
                <Button
                  size="small"
                  variant={practiceEvaluation.passed ? 'contained' : 'outlined'}
                  color={practiceEvaluation.passed ? 'success' : 'primary'}
                  startIcon={<ArrowBackRoundedIcon />}
                  onClick={() =>
                    navigate(
                      `/cursos/${encodeURIComponent(practiceCourseId || practiceSpec.courseId)}/leccion/${encodeURIComponent(practiceLessonId)}`,
                    )
                  }
                  sx={{ fontWeight: 800 }}
                >
                  Volver a la Lección
                </Button>
              </Box>
            </Box>

            {practiceEvaluation.hasShortCircuit && (
              <Alert severity="error" sx={{ py: 0.5 }}>
                <strong>Cortocircuito directo detectado:</strong> Un pin de alimentación (VCC/V+) está conectado directamente a GND. Revisa tus cables antes de simular.
              </Alert>
            )}

            {practiceEvaluation.passed && (
              <Alert
                severity="success"
                sx={{ py: 0.5, fontWeight: 700 }}
                action={
                  <Button
                    color="success"
                    variant="contained"
                    size="small"
                    startIcon={<ArrowBackRoundedIcon />}
                    onClick={() =>
                      navigate(
                        `/cursos/${encodeURIComponent(practiceCourseId || practiceSpec.courseId)}/leccion/${encodeURIComponent(practiceLessonId)}`,
                      )
                    }
                  >
                    Volver a la Lección
                  </Button>
                }
              >
                ✅ ¡Práctica completada correctamente! Tu progreso ha sido registrado automáticamente para esta lección.
              </Alert>
            )}

            {showPracticeHint && (
              <Alert severity="info" icon={<LightbulbRoundedIcon />} sx={{ py: 0.5 }}>
                <strong>Pista guiada:</strong> {practiceSpec.hint}
              </Alert>
            )}

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              {practiceEvaluation.checks.map((chk) => (
                <Chip
                  key={chk.id}
                  size="small"
                  icon={chk.passed ? <CheckCircleRoundedIcon /> : <RadioButtonUncheckedRoundedIcon />}
                  label={chk.label}
                  color={chk.passed ? 'success' : 'default'}
                  variant={chk.passed ? 'filled' : 'outlined'}
                  sx={{ fontWeight: chk.passed ? 700 : 500 }}
                />
              ))}
            </Box>

            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Componentes sugeridos (clic para añadir):
              </Typography>
              {practiceSpec.suggestedComponentIds.map((compId) => {
                const def = catalogMap.get(compId);
                if (!def) return null;
                return (
                  <Chip
                    key={compId}
                    size="small"
                    icon={<AddRoundedIcon />}
                    label={def.shortLabel}
                    variant="outlined"
                    clickable
                    onClick={() => handleAddComponentToCanvas(def)}
                    sx={{ borderColor: def.accentColor, color: def.accentColor, fontWeight: 700 }}
                  />
                );
              })}
            </Box>
          </Paper>
        )}

        {workbenchMode === 'velxio' ? (
          /* PESTAÑA VELXIO / WOKWI INTACTA */
          <Paper sx={{ p: 3, borderRadius: 3.5, border: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                size="small"
                label="URL de Simulador Velxio (Docker) o Wokwi Embed"
                value={iframeUrl}
                onChange={(e) => setIframeUrl(e.target.value)}
                sx={{ flexGrow: 1, minWidth: 280 }}
              />
              <Button size="small" variant="outlined" onClick={() => setIframeUrl(DEFAULT_VELXIO_URL)}>
                Velxio Local (:8085)
              </Button>
              <Button
                size="small"
                variant="outlined"
                endIcon={<OpenInNewRoundedIcon />}
                href="https://wokwi.com/projects/new/esp32"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir Wokwi
              </Button>
              <Button
                size="small"
                variant="outlined"
                endIcon={<OpenInNewRoundedIcon />}
                href="https://simulide.com/p/"
                target="_blank"
                rel="noopener noreferrer"
              >
                SimulIDE
              </Button>
            </Box>
            <Alert severity="info" sx={{ mb: 2 }}>
              Para ejecutar <strong>Velxio self-hosted</strong> localmente levanta el perfil Docker:{' '}
              <code>docker compose --profile simulador up -d</code> (puerto <code>8085</code>).
            </Alert>
            <Box
              sx={{
                width: '100%',
                height: 480,
                borderRadius: 2.5,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: 'divider',
                backgroundColor: '#070D20',
              }}
            >
              <iframe
                title="Simulador Velxio MagIA-Control"
                src={iframeUrl}
                style={{ width: '100%', height: '100%', border: 'none' }}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              />
            </Box>
          </Paper>
        ) : (
          /* BANCO DE TRABAJO PANORÁMICO HÍBRIDO FRITZING + WOKWI */
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', lg: 'row' },
              alignItems: 'stretch',
              gap: 1.25,
              width: '100%',
            }}
          >
            {/* PANEL IZQUIERDO COLAPSABLE: CATÁLOGO DE COMPONENTES E INSTRUMENTOS */}
            {showCatalogPanel && (
              <Box sx={{ width: { xs: '100%', lg: 256 }, flexShrink: 0 }}>
                <Paper
                  sx={{
                    p: 1.4,
                    borderRadius: 3,
                    border: '1px solid rgba(0, 245, 212, 0.25)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    height: { xs: 420, lg: 'calc(100vh - 135px)' },
                    minHeight: { lg: 680 },
                  }}
                >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <MemoryRoundedIcon fontSize="small" color="primary" />
                    Componentes ({filteredCatalog.length})
                  </Typography>
                  {user?.role === 'admin' && (
                    <Tooltip title="Administrar Librerías Globales (SystemSetting)" arrow>
                      <Button
                        size="small"
                        variant="outlined"
                        color="secondary"
                        startIcon={<SettingsRoundedIcon />}
                        onClick={() => setAdminLibModalOpen(true)}
                        sx={{ fontSize: '0.7rem', px: 1 }}
                      >
                        Admin
                      </Button>
                    </Tooltip>
                  )}
                </Box>

                <Box sx={{ display: 'flex', gap: 0.75 }}>
                  <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    fullWidth
                    startIcon={<AddRoundedIcon />}
                    onClick={() => setComponentCreatorState({ open: true, tab: 'create' })}
                    sx={{ fontSize: '0.72rem', fontWeight: 800, py: 0.45 }}
                  >
                    Crear Componente
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="secondary"
                    onClick={() => setComponentCreatorState({ open: true, tab: 'import' })}
                    sx={{ fontSize: '0.72rem', fontWeight: 800, py: 0.45, flexShrink: 0 }}
                  >
                    Importar
                  </Button>
                </Box>

                <TextField
                  size="small"
                  fullWidth
                  placeholder="Buscar 555, PIC, 74HC08, Tester..."
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRoundedIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />

                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    label="Todos"
                    color={catalogCategory === 'ALL' ? 'primary' : 'default'}
                    onClick={() => setCatalogCategory('ALL')}
                    clickable
                  />
                  {(['POWER', 'MCU', 'PASSIVES', 'SEMICONDUCTORS', 'DIGITAL_IC', 'SWITCHES', 'DISPLAYS', 'INSTRUMENTS'] as ComponentCategory[]).map(
                    (cat) => (
                      <Chip
                        key={cat}
                        size="small"
                        label={COMPONENT_CATEGORY_META[cat].shortLabel}
                        color={catalogCategory === cat ? 'primary' : 'default'}
                        variant={catalogCategory === cat ? 'filled' : 'outlined'}
                        onClick={() => setCatalogCategory(cat)}
                        clickable
                        sx={{ fontSize: '0.68rem' }}
                      />
                    ),
                  )}
                </Box>

                <Box
                  sx={{
                    flexGrow: 1,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.8,
                    pr: 0.5,
                  }}
                >
                  {filteredCatalog.map((def) => (
                    <Paper
                      key={def.id}
                      onClick={() => handleAddComponentToCanvas(def)}
                      sx={{
                        p: 1,
                        borderRadius: 2,
                        cursor: 'pointer',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderLeft: `4px solid ${def.accentColor}`,
                        transition: 'all 0.15s ease',
                        '&:hover': {
                          borderColor: def.accentColor,
                          backgroundColor: 'rgba(0, 245, 212, 0.06)',
                        },
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                        <Typography variant="caption" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                          {def.name}
                        </Typography>
                        <Chip
                          size="small"
                          label={def.isCustom ? 'Admin' : `+${def.pins.length}p`}
                          sx={{ height: 18, fontSize: '0.62rem' }}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.68rem', mt: 0.25 }}>
                        {def.description.slice(0, 74)}
                        {def.description.length > 74 ? '…' : ''}
                      </Typography>
                    </Paper>
                  ))}
                </Box>
                </Paper>
              </Box>
            )}

            {/* CENTRO PANORÁMICO: BARRA ÚNICA PEGADA AL BORDE SUPERIOR DEL LIENZO + LIENZO 2400x1600 */}
            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                height: { xs: 620, lg: 'calc(100vh - 135px)' },
                minHeight: { lg: 680 },
              }}
            >
              <Paper
                sx={{
                  borderRadius: 3,
                  border: '1px solid rgba(0, 245, 212, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  flexGrow: 1,
                  height: '100%',
                  backgroundColor: '#04171A',
                }}
              >
                {/* MENÚ INDUSTRIAL EDA DE 4 FILAS PEGADO AL BORDE SUPERIOR DEL LIENZO */}
                {(() => {
                  const toolbarConfig = resolveCanvasToolbarConfig(
                    canvasViewMode === 'perfboard' ? 'pcb' : canvasViewMode,
                  );
                  const edaBtnSx = {
                    minWidth: 0,
                    px: 0.9,
                    py: 0.28,
                    fontSize: '0.71rem',
                    fontWeight: 700,
                    textTransform: 'none' as const,
                    backgroundColor: 'rgba(30, 41, 59, 0.85)',
                    color: '#E2E8F0',
                    border: '1px solid rgba(51, 65, 85, 0.85)',
                    borderRadius: 1.25,
                    '&:hover': {
                      backgroundColor: 'rgba(51, 65, 85, 0.9)',
                      borderColor: 'rgba(100, 116, 139, 0.9)',
                    },
                    '&.Mui-disabled': {
                      backgroundColor: 'rgba(15, 23, 42, 0.5)',
                      color: 'rgba(148, 163, 184, 0.4)',
                      borderColor: 'rgba(51, 65, 85, 0.45)',
                    },
                  };
                  const edaTogglePanelSx = (active: boolean) => ({
                    ...edaBtnSx,
                    backgroundColor: active ? 'rgba(30, 41, 59, 0.95)' : 'rgba(15, 23, 42, 0.7)',
                    borderColor: active ? 'rgba(0, 245, 212, 0.55)' : 'rgba(51, 65, 85, 0.8)',
                    color: active ? '#F8FAFC' : '#94A3B8',
                  });
                  const rowSx = {
                    px: 1.1,
                    py: 0.48,
                    minHeight: 38,
                    borderRadius: 1.75,
                    border: '1px solid rgba(51, 65, 85, 0.85)',
                    backgroundColor: 'rgba(13, 24, 40, 0.95)',
                    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.28)',
                    display: 'flex',
                    flexWrap: 'wrap' as const,
                    alignItems: 'center',
                    gap: 0.65,
                    flexShrink: 0,
                  };
                  const rowTagSx = {
                    px: 0.75,
                    py: 0.18,
                    borderRadius: 1,
                    fontSize: '0.62rem',
                    fontWeight: 900,
                    letterSpacing: 0.7,
                    textTransform: 'uppercase' as const,
                    color: '#00F5D4',
                    backgroundColor: 'rgba(0, 245, 212, 0.1)',
                    border: '1px solid rgba(0, 245, 212, 0.28)',
                    userSelect: 'none' as const,
                    flexShrink: 0,
                  };

                  return (
                    <Box
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.6,
                        p: 0.75,
                        backgroundColor: 'rgba(6, 17, 27, 0.98)',
                        borderBottom: '1px solid rgba(0, 245, 212, 0.22)',
                        flexShrink: 0,
                      }}
                    >
                      {/* FILA 1: ARCHIVO E HISTORIAL (Guardar -> Abrir Esquema -> Deshacer -> Rehacer -> Limpiar) */}
                      <Box sx={rowSx}>
                        <Box sx={rowTagSx}>Archivo</Box>
                        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.45)', my: 0.25 }} />
                        <Button
                          size="small"
                          disabled={savingCircuit}
                          startIcon={<SaveRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />}
                          onClick={(e) => setSaveFileMenuAnchor(e.currentTarget)}
                          sx={edaBtnSx}
                        >
                          {savingCircuit ? 'Guardando...' : 'Guardar ▾'}
                        </Button>
                        {!isPracticeMode && (
                          <Button
                            size="small"
                            startIcon={<FolderOpenRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />}
                            onClick={() => setOpenSchematicModalOpen(true)}
                            sx={edaBtnSx}
                          >
                            Abrir Esquema
                          </Button>
                        )}
                        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)', my: 0.2 }} />
                        <Tooltip title={`Deshacer (Ctrl+Z) · ${history.undoStack.length} pasos`} arrow>
                          <span>
                            <Button
                              size="small"
                              disabled={history.undoStack.length === 0}
                              startIcon={<UndoRoundedIcon sx={{ fontSize: '14px !important' }} />}
                              onClick={handleUndo}
                              sx={edaBtnSx}
                            >
                              Deshacer
                            </Button>
                          </span>
                        </Tooltip>
                        <Tooltip title={`Rehacer (Ctrl+Y) · ${history.redoStack.length} pasos`} arrow>
                          <span>
                            <Button
                              size="small"
                              disabled={history.redoStack.length === 0}
                              startIcon={<RedoRoundedIcon sx={{ fontSize: '14px !important' }} />}
                              onClick={handleRedo}
                              sx={edaBtnSx}
                            >
                              Rehacer
                            </Button>
                          </span>
                        </Tooltip>
                        <Tooltip title="Limpiar todos los componentes y cables del lienzo" arrow>
                          <Button
                            size="small"
                            startIcon={<CleaningServicesRoundedIcon sx={{ fontSize: '14px !important', color: '#FBBF24' }} />}
                            onClick={(e) => {
                              if (components.length === 0 && wires.length === 0) {
                                setToastMsg('El lienzo ya está vacío.');
                                return;
                              }
                              setClearConfirmAnchor(e.currentTarget);
                            }}
                            sx={edaBtnSx}
                          >
                            Limpiar
                          </Button>
                        </Tooltip>
                      </Box>

                      {/* FILA 2: MODOS DE LIENZO, SINCRONIZACIÓN Y EXPORTACIÓN */}
                      <Box sx={{ ...rowSx, borderColor: 'rgba(0, 245, 212, 0.32)' }}>
                        <Box sx={rowTagSx}>Modos</Box>
                        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.45)', my: 0.25 }} />
                        <ToggleButtonGroup
                          size="small"
                          exclusive
                          value={canvasViewMode}
                          onChange={(_, val: 'simulator' | 'kicad' | 'pcb' | 'perfboard' | null) => {
                            if (!val) return;
                            setCanvasViewMode(val);
                            setWiringStart(null);
                            setMouseCanvasPos(null);
                            setNearestPinHit(null);
                            setNearestWireHit(null);
                            setContextMenu(null);
                            if (val === 'kicad') {
                              setSelectedCompIds((prev) => {
                                const next = new Set<string>();
                                for (const id of prev) {
                                  const c = componentsRef.current.find((x) => x.instanceId === id);
                                  if (c && !isExcludedVirtualInstrument(catalogMap.get(c.defId))) next.add(id);
                                }
                                return next;
                              });
                            } else if (val === 'pcb') {
                              setPcbState((prev) =>
                                syncSchematicToPcbState(
                                  prev,
                                  componentsRef.current,
                                  wiresRef.current,
                                  catalogMap,
                                ),
                              );
                            } else if (val === 'perfboard') {
                              setPerfboardState((prev) =>
                                prev.components.length === 0 && componentsRef.current.length > 0
                                  ? importPerfboardFromSchematic({
                                      components: componentsRef.current,
                                      wires: wiresRef.current,
                                      catalogMap,
                                      boardId: prev.boardId,
                                      existingState: prev,
                                    })
                                  : prev,
                              );
                            }
                          }}
                          sx={{
                            backgroundColor: 'rgba(15, 23, 42, 0.92)',
                            border: '1px solid rgba(51, 65, 85, 0.9)',
                            borderRadius: 1.5,
                            '& .MuiToggleButton-root': {
                              py: 0.25,
                              px: 0.9,
                              fontSize: '0.71rem',
                              fontWeight: 800,
                              textTransform: 'none',
                              border: 0,
                              color: '#94A3B8',
                              '&.Mui-selected': {
                                color: '#031215',
                                backgroundColor: '#00F5D4',
                                '&:hover': { backgroundColor: '#22F7DC' },
                              },
                            },
                          }}
                        >
                          <ToggleButton value="simulator">
                            <BoltRoundedIcon sx={{ fontSize: 15, mr: 0.3 }} />
                            Simulador
                          </ToggleButton>
                          <ToggleButton value="kicad">
                            <ArchitectureRoundedIcon sx={{ fontSize: 15, mr: 0.35 }} />
                            Esquemático KiCad
                          </ToggleButton>
                          <ToggleButton value="pcb">
                            <DeveloperBoardRoundedIcon sx={{ fontSize: 15, mr: 0.35 }} />
                            Diseño PCB
                          </ToggleButton>
                          <ToggleButton value="perfboard">
                            <GridOnRoundedIcon sx={{ fontSize: 15, mr: 0.35 }} />
                            Placa Perforada
                          </ToggleButton>
                        </ToggleButtonGroup>

                        <Tooltip title="Sincronizar bidireccionalmente componentes, etiquetas, redes y cables entre Simulador y Esquemático KiCad" arrow>
                          <Button
                            size="small"
                            startIcon={<SyncRoundedIcon sx={{ fontSize: '14px !important', color: '#34D399' }} />}
                            onClick={handleBidirectionalSync}
                            sx={{
                              ...edaBtnSx,
                              borderColor:
                                syncStatus === 'synced'
                                  ? 'rgba(51, 65, 85, 0.85)'
                                  : 'rgba(16, 185, 129, 0.65)',
                            }}
                          >
                            Sincronizar
                          </Button>
                        </Tooltip>

                        <Chip
                          size="small"
                          label={syncStatus === 'synced' ? '✓ Sincronizado' : '● Pendiente'}
                          onClick={handleBidirectionalSync}
                          sx={{
                            height: 22,
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            color: syncStatus === 'synced' ? '#34D399' : '#FDE047',
                            backgroundColor: 'rgba(15, 23, 42, 0.75)',
                            border: `1px solid ${
                              syncStatus === 'synced'
                                ? 'rgba(16, 185, 129, 0.35)'
                                : 'rgba(250, 204, 21, 0.35)'
                            }`,
                          }}
                        />

                        <Tooltip title="Exportar directamente a KiCad 7/8 (.kicad_sch), Netlist (.net) o BOM (.csv)" arrow>
                          <Button
                            size="small"
                            startIcon={<ElectricalServicesRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />}
                            onClick={(e) => setKicadExportMenuAnchor(e.currentTarget)}
                            sx={edaBtnSx}
                          >
                            Exportar KiCad
                          </Button>
                        </Tooltip>
                      </Box>

                      {/* FILA 3: NAVEGACIÓN, PANELES LATERALES Y EJECUCIÓN CONTEXTUAL (Simular/Reset SOLO en Simulador; herramientas KiCad en Simulador/KiCad) */}
                      {canvasViewMode !== 'pcb' && canvasViewMode !== 'perfboard' && (
                      <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.65 }}>
                          <Box sx={rowTagSx}>Control</Box>
                          <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.45)', my: 0.25 }} />
                          {/* Zoom -, %, +, Centrar */}
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 0.15,
                              px: 0.45,
                              py: 0.1,
                              borderRadius: 1.25,
                              backgroundColor: 'rgba(30, 41, 59, 0.85)',
                              border: '1px solid rgba(51, 65, 85, 0.85)',
                            }}
                          >
                            <Tooltip title="Alejar (Zoom -)" arrow>
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={zoomScale <= 0.4}
                                  onClick={() => applyZoomStep(-0.15)}
                                  sx={{ color: '#CBD5E1', p: 0.25 }}
                                >
                                  <ZoomOutRoundedIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Typography
                              variant="caption"
                              fontWeight={800}
                              sx={{ minWidth: 36, textAlign: 'center', fontFamily: 'monospace', color: '#E2E8F0', fontSize: '0.71rem' }}
                            >
                              {Math.round(zoomScale * 100)}%
                            </Typography>
                            <Tooltip title="Acercar (Zoom +)" arrow>
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={zoomScale >= 2.2}
                                  onClick={() => applyZoomStep(0.15)}
                                  sx={{ color: '#CBD5E1', p: 0.25 }}
                                >
                                  <ZoomInRoundedIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Restablecer Zoom 100% y Centrar Circuito" arrow>
                              <Button
                                size="small"
                                onClick={handleCenterOnCircuit}
                                startIcon={<CenterFocusStrongRoundedIcon sx={{ fontSize: '14px !important' }} />}
                                sx={{ minWidth: 0, px: 0.6, py: 0.1, fontSize: '0.7rem', fontWeight: 700, color: '#CBD5E1', textTransform: 'none' }}
                              >
                                Centrar
                              </Button>
                            </Tooltip>
                          </Box>

                          {/* Panel izquierdo colapsable */}
                          <Tooltip title={showCatalogPanel ? 'Ocultar panel Componentes' : 'Mostrar panel Componentes'} arrow>
                            <Button
                              size="small"
                              startIcon={<ViewSidebarRoundedIcon sx={{ fontSize: '14px !important' }} />}
                              onClick={() => setShowCatalogPanel((v) => !v)}
                              sx={edaTogglePanelSx(showCatalogPanel)}
                            >
                              Componentes
                            </Button>
                          </Tooltip>

                          <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)', my: 0.2 }} />

                          {/* Ejecución contextual: SOLO visible en modo Simulador */}
                          {toolbarConfig.showRunAndReset && (
                            <>
                              <Button
                                size="small"
                                variant="contained"
                                startIcon={running ? <PauseRoundedIcon sx={{ fontSize: '15px !important' }} /> : <PlayArrowRoundedIcon sx={{ fontSize: '15px !important' }} />}
                                onClick={() => {
                                  if (!running && workbenchMode === 'schematic') {
                                    setWorkbenchMode('simulate');
                                  }
                                  setRunning((r) => !r);
                                }}
                                sx={{
                                  minWidth: 0,
                                  fontWeight: 800,
                                  fontSize: '0.72rem',
                                  textTransform: 'none',
                                  px: 1.15,
                                  py: 0.3,
                                  backgroundColor: running ? '#F59E0B' : '#10B981',
                                  color: '#031215',
                                  '&:hover': { backgroundColor: running ? '#D97706' : '#059669' },
                                }}
                              >
                                {running ? 'Pausar' : 'Simular'}
                              </Button>
                              <Tooltip title="Detener y reiniciar simulación" arrow>
                                <Button
                                  size="small"
                                  startIcon={<StopRoundedIcon sx={{ fontSize: '14px !important' }} />}
                                  onClick={handleReset}
                                  sx={edaBtnSx}
                                >
                                  Reset
                                </Button>
                              </Tooltip>
                              <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)', my: 0.2 }} />
                            </>
                          )}

                          {/* Herramientas permanentes de Ingeniería y Exportación (visibles en Simulador y Esquemático KiCad) */}
                          <Tooltip title="Alternar tema Claro / Oscuro en ambos lienzos (Simulador y Esquemático KiCad)" arrow>
                            <Button
                              size="small"
                              startIcon={
                                isCanvasLight ? (
                                  <LightModeRoundedIcon sx={{ fontSize: '14px !important', color: '#FDE047' }} />
                                ) : (
                                  <DarkModeRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />
                                )
                              }
                              onClick={() => setCanvasTheme((m) => (m === 'light' ? 'dark' : 'light'))}
                              sx={{
                                ...edaBtnSx,
                                borderColor: isCanvasLight ? 'rgba(250, 204, 21, 0.55)' : 'rgba(51, 65, 85, 0.85)',
                              }}
                            >
                              {isCanvasLight ? 'Claro' : 'Oscuro'}
                            </Button>
                          </Tooltip>
                          <Button
                            size="small"
                            startIcon={<VerifiedRoundedIcon sx={{ fontSize: '14px !important', color: kicadErcReport && !kicadErcReport.passed ? '#F87171' : '#34D399' }} />}
                            onClick={handleRunInlineKiCadErc}
                            sx={{
                              ...edaBtnSx,
                              borderColor: kicadErcOpen ? 'rgba(0, 245, 212, 0.55)' : 'rgba(51, 65, 85, 0.85)',
                            }}
                          >
                            Verificar ERC
                          </Button>
                          <Button
                            size="small"
                            startIcon={<EditRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />}
                            onClick={() => {
                              setKicadTitleBlockDraft(kicadTitleBlock);
                              setKicadTitleBlockDialogOpen(true);
                            }}
                            sx={edaBtnSx}
                          >
                            Editar Cajetín
                          </Button>
                          <Button
                            size="small"
                            startIcon={<ListAltRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />}
                            onClick={() => {
                              setKicadBomOpen((v) => !v);
                              setKicadErcOpen(false);
                            }}
                            sx={{
                              ...edaBtnSx,
                              borderColor: kicadBomOpen ? 'rgba(0, 245, 212, 0.55)' : 'rgba(51, 65, 85, 0.85)',
                            }}
                          >
                            BOM ({kicadBomReport.totalPhysicalCount})
                          </Button>
                          <Button
                            size="small"
                            disabled={components.length === 0}
                            startIcon={<ImageRoundedIcon sx={{ fontSize: '14px !important', color: '#94A3B8' }} />}
                            onClick={(e) => setKicadImageMenuAnchor(e.currentTarget)}
                            sx={edaBtnSx}
                          >
                            SVG/PNG
                          </Button>
                          <Tooltip title="Abrir también como ventana flotante independiente" arrow>
                            <IconButton
                              size="small"
                              onClick={handleOpenOrFocusKiCadModal}
                              sx={{
                                color: '#94A3B8',
                                border: '1px solid rgba(51,65,85,0.8)',
                                borderRadius: 1.25,
                                p: 0.35,
                              }}
                            >
                              <OpenInNewRoundedIcon sx={{ fontSize: 15 }} />
                            </IconButton>
                          </Tooltip>
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography
                            variant="caption"
                            sx={{ fontSize: '0.67rem', fontFamily: 'monospace', color: '#94A3B8', fontWeight: 700 }}
                          >
                            {kicadModel.symbols.length} símb · {kicadModel.nets.length} redes · {kicadModel.junctions.length} nodos
                            {canvasViewMode === 'kicad' && kicadModel.excludedInstrumentCount > 0
                              ? ` · ${kicadModel.excludedInstrumentCount} inst. ocultos`
                              : ''}
                          </Typography>
                        </Box>
                      </Box>
                      )}

                      {/* FILA 4 (PEGADA DIRECTAMENTE AL LIENZO): Color cables (Simulador y KiCad) -> # Rejilla (Snap) -> Quitar + Selección */}
                      {canvasViewMode !== 'pcb' && canvasViewMode !== 'perfboard' && (
                      <Box
                        sx={{
                          ...rowSx,
                          backgroundColor: 'rgba(10, 20, 34, 0.98)',
                          borderColor: 'rgba(71, 85, 105, 0.85)',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
                          <Box sx={rowTagSx}>Lienzo</Box>
                          <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.45)', my: 0.25 }} />
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <CableRoundedIcon sx={{ fontSize: 15, color: '#94A3B8' }} />
                            <Typography variant="caption" fontWeight={700} sx={{ color: '#CBD5E1', fontSize: '0.71rem' }}>
                              Color cables:
                            </Typography>
                            {WIRE_COLOR_PALETTE.map((c) => (
                              <Tooltip
                                key={c.hex}
                                title={
                                  selectedWireIds.size > 0
                                    ? `Aplicar color ${c.name} al cable seleccionado y nuevos cables`
                                    : `Color para nuevos cables: ${c.name}`
                                }
                                arrow
                              >
                                <Box
                                  onClick={() => handleSelectWireColorFromToolbar(c.hex)}
                                  sx={{
                                    width: 15,
                                    height: 15,
                                    borderRadius: '50%',
                                    backgroundColor: c.hex,
                                    cursor: 'pointer',
                                    border: wireColor === c.hex ? '2px solid #FFFFFF' : '1px solid rgba(255,255,255,0.32)',
                                    boxShadow: wireColor === c.hex ? `0 0 6px ${c.hex}` : 'none',
                                    transition: 'transform 0.12s',
                                    '&:hover': { transform: 'scale(1.15)' },
                                  }}
                                />
                              </Tooltip>
                            ))}
                          </Box>
                          <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.55)', my: 0.2 }} />

                          <Tooltip title={snapToGrid ? 'Alineación a cuadrícula 10px: ACTIVADA' : 'Alineación a cuadrícula: DESACTIVADA'} arrow>
                            <Button
                              size="small"
                              startIcon={
                                snapToGrid ? (
                                  <GridOnRoundedIcon sx={{ fontSize: '14px !important', color: '#00F5D4' }} />
                                ) : (
                                  <GridOffRoundedIcon sx={{ fontSize: '14px !important', color: '#64748B' }} />
                                )
                              }
                              onClick={() => setSnapToGrid((s) => !s)}
                              sx={edaTogglePanelSx(snapToGrid)}
                            >
                              Rejilla
                            </Button>
                          </Tooltip>

                          <Tooltip title="Quitar elemento o cable seleccionado (Supr)" arrow>
                            <span>
                              <Button
                                size="small"
                                disabled={totalSelectedCount === 0}
                                startIcon={<DeleteOutlineRoundedIcon sx={{ fontSize: '14px !important', color: totalSelectedCount > 0 ? '#F87171' : undefined }} />}
                                onClick={handleDeleteSelected}
                                sx={{
                                  ...edaBtnSx,
                                  borderColor: totalSelectedCount > 0 ? 'rgba(248, 113, 113, 0.45)' : 'rgba(51, 65, 85, 0.45)',
                                }}
                              >
                                Quitar
                              </Button>
                            </span>
                          </Tooltip>

                          {totalSelectedCount > 0 && (
                            <Chip
                              size="small"
                              label={
                                totalSelectedCount === 1
                                  ? selectedComp
                                    ? selectedComp.label
                                    : '1 cable'
                                  : `${totalSelectedCount} seleccionados`
                              }
                              sx={{
                                height: 21,
                                fontSize: '0.67rem',
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                color: '#E2E8F0',
                                backgroundColor: 'rgba(30, 41, 59, 0.9)',
                                border: '1px solid rgba(100, 116, 139, 0.65)',
                              }}
                            />
                          )}

                          {wiringStart && (
                            <Chip
                              size="small"
                              label="Cableando → clic en pin o cable"
                              onDelete={() => setWiringStart(null)}
                              sx={{
                                height: 21,
                                fontSize: '0.67rem',
                                fontWeight: 700,
                                color: '#FDE047',
                                backgroundColor: 'rgba(250, 204, 21, 0.14)',
                                border: '1px solid rgba(250, 204, 21, 0.45)',
                              }}
                            />
                          )}
                        </Box>

                        <Typography
                          variant="caption"
                          sx={{
                            fontSize: '0.66rem',
                            color: '#64748B',
                            display: { xs: 'none', md: 'inline' },
                          }}
                        >
                          Clic derecho sobre componente, cable o lienzo para Copiar / Pegar / Rotar / Valores R-C-L
                        </Typography>
                      </Box>
                      )}
                    </Box>
                  );
                })()}

                {/* PANEL INLINE ERC (DISPONIBLE EN SIMULADOR Y ESQUEMÁTICO KICAD) */}
                {kicadErcOpen && kicadErcReport && (
                  <Box
                    sx={{
                      px: 1.4,
                      py: 0.75,
                      maxHeight: 140,
                      overflowY: 'auto',
                      backgroundColor: '#031216',
                      borderBottom: '1px solid rgba(0,245,212,0.22)',
                      flexShrink: 0,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.4 }}>
                      <Typography variant="caption" fontWeight={800} sx={{ color: '#E2E8F0' }}>
                        Informe ERC KiCad ({kicadErcReport.elapsedMs} ms) — {kicadErcReport.errorCount} errores ·{' '}
                        {kicadErcReport.warningCount} advertencias
                      </Typography>
                      <Button size="small" onClick={() => setKicadErcOpen(false)} sx={{ minWidth: 0, fontSize: '0.68rem' }}>
                        Ocultar
                      </Button>
                    </Box>
                    {kicadErcReport.errors.length === 0 && kicadErcReport.warnings.length === 0 ? (
                      <Alert severity="success" sx={{ py: 0.2, fontSize: '0.74rem' }}>
                        0 errores ERC y 0 advertencias. Esquemático limpio listo para KiCad 7/8 y PCB (F8).
                      </Alert>
                    ) : (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
                        {kicadErcReport.errors.map((err) => (
                          <Alert key={err.id} severity="error" icon={<ErrorOutlineRoundedIcon sx={{ fontSize: 16 }} />} sx={{ py: 0.15, fontSize: '0.73rem' }}>
                            <strong>[{err.code}]</strong> {err.message}
                          </Alert>
                        ))}
                        {kicadErcReport.warnings.map((w) => (
                          <Alert key={w.id} severity="warning" icon={<WarningAmberRoundedIcon sx={{ fontSize: 16 }} />} sx={{ py: 0.15, fontSize: '0.73rem' }}>
                            <strong>[{w.code}]</strong> {w.message}
                          </Alert>
                        ))}
                      </Box>
                    )}
                  </Box>
                )}

                {/* PANEL INLINE BOM (DISPONIBLE EN SIMULADOR Y ESQUEMÁTICO KICAD) */}
                {kicadBomOpen && (
                  <Box
                    sx={{
                      px: 1.4,
                      py: 0.8,
                      maxHeight: 210,
                      overflowY: 'auto',
                      backgroundColor: '#031216',
                      borderBottom: '1px solid rgba(0,245,212,0.25)',
                      flexShrink: 0,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.6 }}>
                      <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4' }}>
                        📋 Lista de Materiales (BOM) — {kicadBomReport.totalPhysicalCount} piezas físicas (
                        {kicadBomReport.totalUniqueParts} referencias únicas)
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          disabled={kicadBomReport.physicalParts.length === 0}
                          startIcon={<DownloadRoundedIcon sx={{ fontSize: '14px !important' }} />}
                          onClick={() => handleDirectKiCadDownload('bom_csv')}
                          sx={{ py: 0.18, px: 0.8, fontSize: '0.69rem', fontWeight: 800 }}
                        >
                          CSV
                        </Button>
                        <Button size="small" onClick={() => setKicadBomOpen(false)} sx={{ minWidth: 0, fontSize: '0.69rem' }}>
                          Cerrar
                        </Button>
                      </Box>
                    </Box>
                    {kicadBomReport.physicalParts.length > 0 && (
                      <TableContainer sx={{ maxHeight: 140, border: '1px solid rgba(0,245,212,0.18)', borderRadius: 1 }}>
                        <Table size="small" stickyHeader>
                          <TableHead>
                            <TableRow>
                              <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.69rem', py: 0.4 }}>Ref.</TableCell>
                              <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.69rem', py: 0.4 }}>Cant.</TableCell>
                              <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.69rem', py: 0.4 }}>Componente</TableCell>
                              <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.69rem', py: 0.4 }}>Valor</TableCell>
                              <TableCell sx={{ backgroundColor: '#062026', color: '#00F5D4', fontSize: '0.69rem', py: 0.4 }}>Footprint KiCad</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {kicadBomReport.physicalParts.map((row) => (
                              <TableRow key={row.key} hover>
                                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.7rem', color: '#FF66EE', py: 0.35 }}>{row.references.join(', ')}</TableCell>
                                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.7rem', fontWeight: 800, py: 0.35 }}>{row.quantity}</TableCell>
                                <TableCell sx={{ fontSize: '0.71rem', py: 0.35 }}>{row.name}</TableCell>
                                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.7rem', color: '#FDE047', py: 0.35 }}>{row.value}</TableCell>
                                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.67rem', color: '#94A3B8', py: 0.35 }}>{row.footprint}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </Box>
                )}

                {/* LIENZO UNIFICADO: SIMULADOR <-> ESQUEMÁTICO KICAD <-> DISEÑO PCB <-> PLACA PERFORADA */}
                {canvasViewMode === 'pcb' ? (
                  <PcbEditorWorkspace
                    components={components}
                    wires={wires}
                    catalogMap={catalogMap}
                    pcbState={pcbState}
                    onChangePcbState={setPcbState}
                    onSavePcbToCloud={() => {
                      void handleSaveCircuit();
                    }}
                    projectName={kicadTitleBlock.title || kicadProjectName}
                    isCanvasLight={isCanvasLight}
                    onNotify={(msg) => setToastMsg(msg)}
                  />
                ) : canvasViewMode === 'perfboard' ? (
                  <PerfboardEditor
                    components={components}
                    wires={wires}
                    catalogMap={catalogMap}
                    perfboardState={perfboardState}
                    onChangePerfboardState={setPerfboardState}
                    projectName={kicadTitleBlock.title || kicadProjectName}
                    isCanvasLight={isCanvasLight}
                    onNotify={(msg) => setToastMsg(msg)}
                  />
                ) : (
                <Box
                  ref={canvasBoxRef}
                  sx={{
                    flexGrow: 1,
                    minHeight: 0,
                    overflow: 'hidden',
                    backgroundColor:
                      canvasViewMode === 'kicad'
                        ? kicadPalette.paperBg
                        : isCanvasLight
                          ? '#F4F7F6'
                          : '#04171A',
                    position: 'relative',
                  }}
                >
                  <svg
                    ref={svgRef}
                    width="100%"
                    height="100%"
                    viewBox={viewBoxStr}
                    preserveAspectRatio="xMinYMin meet"
                    style={{
                      display: 'block',
                      width: '100%',
                      height: '100%',
                      touchAction: 'none',
                      userSelect: 'none',
                      cursor: panDragRef.current
                        ? 'grabbing'
                        : spacePressed
                          ? 'grab'
                          : wiringStart
                            ? 'crosshair'
                            : 'default',
                    }}
                    onPointerDown={handleSvgPointerDown}
                    onPointerMove={handleSvgPointerMove}
                    onPointerUp={handleSvgPointerUp}
                    onPointerLeave={() => {
                      handleSvgPointerUp();
                      setNearestPinHit(null);
                      setNearestWireHit(null);
                      setHoverProbe(null);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (wiringStart) {
                        setWiringStart(null);
                        setMouseCanvasPos(null);
                        setNearestWireHit(null);
                        setToastMsg('Cableado cancelado.');
                        return;
                      }
                      if (clipboard && clipboard.components.length > 0) {
                        const canvasPt = getSvgCoords(e.clientX, e.clientY);
                        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
                        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
                        setCtxPassiveKind(null);
                        setContextMenu({
                          mouseX: Math.max(12, Math.min(vw - 220, e.clientX + 2)),
                          mouseY: Math.max(12, Math.min(vh - 100, e.clientY - 4)),
                          targetType: 'canvas',
                          canvasPt,
                        });
                      }
                    }}
                    onClick={() => {
                      if (didDragJustFinishRef.current) {
                        didDragJustFinishRef.current = false;
                        return;
                      }
                      if (wiringStart && nearestPinHit) {
                        handleClickPin(
                          {} as React.MouseEvent,
                          nearestPinHit.compId,
                          nearestPinHit.pinId,
                        );
                        return;
                      }
                      if (wiringStart && nearestWireHit) {
                        handleConnectToWireWithAutoJunction(
                          nearestWireHit.wire.id,
                          nearestWireHit.closestPoint,
                        );
                        return;
                      }
                      clearSelection();
                      setWiringStart(null);
                      setMouseCanvasPos(null);
                      setNearestWireHit(null);
                    }}
                  >
                    <defs>
                      <pattern id="magiaPcbDots" width="20" height="20" patternUnits="userSpaceOnUse">
                        <circle
                          cx="2"
                          cy="2"
                          r="1.15"
                          fill={isCanvasLight ? '#CBD5E1' : 'rgba(0, 245, 212, 0.17)'}
                        />
                      </pattern>
                      <pattern id="magiaPcbMajorGrid" width="100" height="100" patternUnits="userSpaceOnUse">
                        <path
                          d="M 100 0 L 0 0 0 100"
                          fill="none"
                          stroke={isCanvasLight ? 'rgba(148, 163, 184, 0.42)' : 'rgba(0, 245, 212, 0.06)'}
                          strokeWidth="1"
                        />
                      </pattern>
                      <pattern id="kicadSheetDots" width="20" height="20" patternUnits="userSpaceOnUse">
                        <circle cx="1" cy="1" r="1" fill={kicadPalette.gridDot} />
                      </pattern>
                    </defs>

                    {canvasViewMode === 'kicad' ? (
                      <>
                        {/* Fondo Técnico KiCad Eeschema (arrastrable para Marquee / Pan) */}
                        <rect data-pan-bg="true" x="-600" y="-600" width="3600" height="2800" fill={kicadPalette.paperBg} />
                        <rect data-pan-bg="true" x="-600" y="-600" width="3600" height="2800" fill="url(#kicadSheetDots)" />

                        <g data-kicad-sheet-content="true">
                          {/* Marco Técnico Doble de Hoja KiCad */}
                          <rect
                            data-pan-bg="true"
                            x={kicadSheetGeom.x}
                            y={kicadSheetGeom.y}
                            width={kicadSheetGeom.width}
                            height={kicadSheetGeom.height}
                            fill="transparent"
                            stroke={kicadPalette.frameStroke}
                            strokeWidth="2"
                          />
                          <rect
                            data-pan-bg="true"
                            x={kicadSheetGeom.x + 8}
                            y={kicadSheetGeom.y + 8}
                            width={kicadSheetGeom.width - 16}
                            height={kicadSheetGeom.height - 16}
                            fill="transparent"
                            stroke={kicadPalette.frameStroke}
                            strokeWidth="0.9"
                          />

                          {/* Cables Ortogonales Limpios KiCad (sin segmentos al aire ni rabos) */}
                          {kicadModel.wires.map((seg) => {
                            if (seg.points.length < 2) return null;
                            const ptsStr = seg.points.map((pt) => `${pt.x},${pt.y}`).join(' ');
                            const isWireSel = selectedWireIds.has(seg.wireId);
                            const masterWire =
                              wires.find((rw) => rw.id === seg.wireId) ||
                              (seg.sourceWireIds.length > 0
                                ? wires.find((rw) => rw.id === seg.sourceWireIds[0])
                                : undefined);
                            const isRealWire = Boolean(wires.some((rw) => rw.id === seg.wireId));
                            const rawWireHex = masterWire?.color;
                            const resolvedKiCadWireStroke =
                              rawWireHex && rawWireHex.startsWith('#')
                                ? isCanvasLight &&
                                  (rawWireHex.toUpperCase() === '#FFFFFF' || rawWireHex.toUpperCase() === '#F8FAFC')
                                  ? '#334155'
                                  : rawWireHex
                                : kicadPalette.wireStroke;
                            const wireCursor = wiringStart
                              ? 'crosshair'
                              : isWireSel
                                ? seg.handleAxis === 'x'
                                  ? 'ew-resize'
                                  : 'ns-resize'
                                : 'pointer';

                            return (
                              <g key={seg.wireId}>
                                <polyline
                                  data-kicad-ui-only="true"
                                  points={ptsStr}
                                  fill="none"
                                  stroke="transparent"
                                  strokeWidth={12}
                                  style={{ cursor: wireCursor }}
                                  onContextMenu={(e) => handleContextMenuWire(e, seg.wireId)}
                                  onPointerDown={(e) => {
                                    if (wiringStart || e.button !== 0 || spacePressedRef.current) return;
                                    e.stopPropagation();
                                    const startCanvasPt = getSvgCoords(e.clientX, e.clientY);
                                    const segIdx = findClosestSegmentIndex(seg.points, startCanvasPt);
                                    if (!e.shiftKey) {
                                      setSelectedCompIds(new Set());
                                      setSelectedLabel(null);
                                      setSelectedWireIds(new Set([seg.wireId]));
                                    }
                                    kicadWireDragRef.current = {
                                      wireId: seg.wireId,
                                      kind: 'segment',
                                      segIndex: segIdx,
                                      vertexIndex: -1,
                                      basePoints: seg.points.map((p) => ({ ...p })),
                                      startCanvasPt,
                                      isMasterWire: isRealWire,
                                      snapshotBeforeDrag: cloneSnapshot({
                                        components: componentsRef.current,
                                        wires: wiresRef.current,
                                      }),
                                      moved: false,
                                    };
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (didDragJustFinishRef.current) {
                                      didDragJustFinishRef.current = false;
                                      return;
                                    }
                                    if (wiringStart) {
                                      if (isRealWire) {
                                        const clickPt =
                                          nearestWireHit && nearestWireHit.wire.id === seg.wireId
                                            ? nearestWireHit.closestPoint
                                            : getSvgCoords(e.clientX, e.clientY);
                                        handleConnectToWireWithAutoJunction(seg.wireId, clickPt);
                                      } else {
                                        // Cable puente sintetizado MST: conectar directamente a uno de sus pines reales de la red
                                        handleClickPin(e, seg.fromCompId, seg.fromPinId);
                                      }
                                      return;
                                    }
                                    if (e.shiftKey) {
                                      setSelectedWireIds((prev) => {
                                        const next = new Set(prev);
                                        if (next.has(seg.wireId)) next.delete(seg.wireId);
                                        else next.add(seg.wireId);
                                        return next;
                                      });
                                    } else {
                                      setSelectedCompIds(new Set());
                                      setSelectedWireIds(new Set([seg.wireId]));
                                    }
                                  }}
                                />
                                <polyline
                                  points={ptsStr}
                                  fill="none"
                                  stroke={isWireSel ? kicadPalette.wireSelectedStroke : resolvedKiCadWireStroke}
                                  strokeWidth={isWireSel ? 3.5 : 2.3}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  style={{
                                    pointerEvents: 'none',
                                    filter: isWireSel ? `drop-shadow(0 0 5px ${kicadPalette.wireSelectedStroke})` : 'none',
                                  }}
                                />
                                {isWireSel && !wiringStart && (
                                  <g data-kicad-ui-only="true">
                                    {/* Tiradores de tramos horizontales (ns-resize Δy) y verticales (ew-resize Δx) */}
                                    {seg.segmentHandles.map((sh) => {
                                      const isHoriz = sh.orientation === 'horizontal';
                                      return (
                                        <g
                                          key={`sh_${seg.wireId}_${sh.segIndex}`}
                                          style={{ cursor: isHoriz ? 'ns-resize' : 'ew-resize' }}
                                          onPointerDown={(e) => {
                                            if (e.button !== 0) return;
                                            e.stopPropagation();
                                            kicadWireDragRef.current = {
                                              wireId: seg.wireId,
                                              kind: 'segment',
                                              segIndex: sh.segIndex,
                                              vertexIndex: -1,
                                              basePoints: seg.points.map((p) => ({ ...p })),
                                              startCanvasPt: getSvgCoords(e.clientX, e.clientY),
                                              isMasterWire: isRealWire,
                                              snapshotBeforeDrag: cloneSnapshot({
                                                components: componentsRef.current,
                                                wires: wiresRef.current,
                                              }),
                                              moved: false,
                                            };
                                          }}
                                        >
                                          <rect
                                            x={sh.x - (isHoriz ? 7 : 4.5)}
                                            y={sh.y - (isHoriz ? 4.5 : 7)}
                                            width={isHoriz ? 14 : 9}
                                            height={isHoriz ? 9 : 14}
                                            rx={2.5}
                                            fill={kicadPalette.paperBg}
                                            stroke={kicadPalette.wireSelectedStroke}
                                            strokeWidth={1.8}
                                          />
                                          <circle cx={sh.x} cy={sh.y} r={1.8} fill={kicadPalette.wireSelectedStroke} />
                                          <title>
                                            {isHoriz
                                              ? 'Arrastra arriba/abajo (Δy) para estirar este tramo verticalmente'
                                              : 'Arrastra izquierda/derecha (Δx) para estirar este tramo horizontalmente'}
                                          </title>
                                        </g>
                                      );
                                    })}
                                    {/* Nodos de vértices intermedios (cursor move en X e Y simultáneamente) */}
                                    {seg.vertexHandles.map((vh) => (
                                      <g
                                        key={`vh_${seg.wireId}_${vh.vertexIndex}`}
                                        style={{ cursor: 'move' }}
                                        onPointerDown={(e) => {
                                          if (e.button !== 0) return;
                                          e.stopPropagation();
                                          kicadWireDragRef.current = {
                                            wireId: seg.wireId,
                                            kind: 'vertex',
                                            segIndex: -1,
                                            vertexIndex: vh.vertexIndex,
                                            basePoints: seg.points.map((p) => ({ ...p })),
                                            startCanvasPt: getSvgCoords(e.clientX, e.clientY),
                                            isMasterWire: isRealWire,
                                            snapshotBeforeDrag: cloneSnapshot({
                                              components: componentsRef.current,
                                              wires: wiresRef.current,
                                            }),
                                            moved: false,
                                          };
                                        }}
                                      >
                                        <circle
                                          cx={vh.x}
                                          cy={vh.y}
                                          r={5}
                                          fill="#FDE047"
                                          stroke={kicadPalette.wireSelectedStroke}
                                          strokeWidth={1.8}
                                        />
                                        <title>Arrastra este vértice libremente en X e Y sin mover componentes</title>
                                      </g>
                                    ))}
                                  </g>
                                )}
                              </g>
                            );
                          })}

                          {/* Nodos de Unión KiCad (Junction Dots reales >= 3 ramas) */}
                          {kicadModel.junctions.map((j) => (
                            <circle
                              key={j.key}
                              cx={j.x}
                              cy={j.y}
                              r={4.2}
                              fill={kicadPalette.junctionFill}
                              stroke={kicadPalette.paperBg}
                              strokeWidth={0.8}
                              style={{ pointerEvents: 'none' }}
                            />
                          ))}

                          {/* Vista previa ortogonal del cable en construcción dentro del Esquemático KiCad */}
                          {wiringStart && mouseCanvasPos && (() => {
                            const c1 = components.find((c) => c.instanceId === wiringStart.compId);
                            const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
                            if (!c1 || !d1) return null;
                            const wp1 = getKiCadPinWorldPosition(c1, d1, wiringStart.pinId);
                            const pts = routeOrthogonalNet(
                              { x: wp1.x, y: wp1.y },
                              mouseCanvasPos,
                              wp1.side,
                              c1.rotation,
                              'left',
                              0,
                            );
                            return (
                              <polyline
                                data-kicad-ui-only="true"
                                points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                                fill="none"
                                stroke={wireColor || kicadPalette.wireStroke}
                                strokeWidth="2.4"
                                strokeDasharray="6 4"
                                style={{ pointerEvents: 'none' }}
                              />
                            );
                          })()}

                          {/* Símbolos Estándar IEEE/IEC interactivos (paridad total CAD) */}
                          {kicadModel.symbols.map((sym) => {
                            const masterComp = components.find((c) => c.instanceId === sym.instanceId);
                            const masterDef = masterComp ? catalogMap.get(masterComp.defId) : undefined;
                            if (!masterComp || !masterDef) return null;
                            return (
                              <KiCadSymbolSvgNode
                                key={sym.instanceId}
                                sym={sym}
                                palette={kicadPalette}
                                selected={selectedCompIds.has(sym.instanceId)}
                                wiringStart={wiringStart}
                                selectedLabelKey={
                                  selectedLabel && selectedLabel.instanceId === sym.instanceId
                                    ? `${selectedLabel.instanceId}:${selectedLabel.field}`
                                    : null
                                }
                                onPointerDownBody={(e) => handlePointerDownBody(e, masterComp)}
                                onClickBody={(e) => handleClickBody(e, masterComp, masterDef)}
                                onContextMenuBody={(e) => handleContextMenuBody(e, masterComp)}
                                onClickPin={handleClickPin}
                                onPointerDownLabel={handlePointerDownLabel}
                                onDoubleClickLabel={handleDoubleClickLabel}
                              />
                            );
                          })}

                          {/* Cajetín Técnico Profesional Editable (Title Block) */}
                          <KiCadTitleBlockSvg
                            x={kicadSheetGeom.x + kicadSheetGeom.width - 360 - 14}
                            y={kicadSheetGeom.y + kicadSheetGeom.height - 96 - 14}
                            titleBlock={kicadModel.titleBlock}
                            boardName={boardProfile.name}
                            symbolCount={kicadModel.symbols.length}
                            palette={kicadPalette}
                            onEdit={() => {
                              setKicadTitleBlockDraft(kicadTitleBlock);
                              setKicadTitleBlockDialogOpen(true);
                            }}
                          />
                        </g>
                      </>
                    ) : (
                      <>
                        <rect
                          data-pan-bg="true"
                          x="-600"
                          y="-600"
                          width="3600"
                          height="2800"
                          fill={isCanvasLight ? '#F4F7F6' : '#04171A'}
                        />
                        <rect data-pan-bg="true" x="-600" y="-600" width="3600" height="2800" fill="url(#magiaPcbDots)" />
                        {isCanvasLight && (
                          <rect
                            data-pan-bg="true"
                            x="0"
                            y="0"
                            width={LOGICAL_BOARD_W}
                            height={LOGICAL_BOARD_H}
                            fill="#EEF2F1"
                            fillOpacity="0.65"
                            rx="16"
                          />
                        )}
                        <rect
                          data-pan-bg="true"
                          x="0"
                          y="0"
                          width={LOGICAL_BOARD_W}
                          height={LOGICAL_BOARD_H}
                          fill="url(#magiaPcbMajorGrid)"
                          stroke={isCanvasLight ? '#94A3B8' : 'rgba(0, 245, 212, 0.22)'}
                          strokeWidth="2"
                          strokeDasharray="10 6"
                          rx="16"
                        />
                        <text
                          x="16"
                          y="22"
                          fill={isCanvasLight ? '#334155' : 'rgba(0, 245, 212, 0.35)'}
                          fontSize="11"
                          fontFamily="monospace"
                          fontWeight="700"
                          style={{ pointerEvents: 'none' }}
                        >
                          TABLERO PCB 2400 × 1600 px · Arrastra vacío: Selección Múltiple · Espacio/Botón Central: Pan · Rueda: Zoom
                        </text>

                        {/* Cables ortogonales estilo Manhattan (estirables 2D en X/Y sin mover componentes) */}
                        {wires.map((w) => {
                          const c1 = components.find((c) => c.instanceId === w.fromCompId);
                          const c2 = components.find((c) => c.instanceId === w.toCompId);
                          const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
                          const d2 = c2 ? catalogMap.get(c2.defId) : undefined;
                          if (!c1 || !c2 || !d1 || !d2) return null;
                          const p1 = getPlacedPinWorldPosition(c1, d1, w.fromPinId);
                          const p2 = getPlacedPinWorldPosition(c2, d2, w.toPinId);
                          const pinDef1 = d1.pins.find((p) => p.id === w.fromPinId);
                          const pinDef2 = d2.pins.find((p) => p.id === w.toPinId);
                          const savedWp = (w as WireWithWaypoints).waypoints;
                          const reanchored = savedWp
                            ? reanchorOrthogonalWaypoints(savedWp, p1, p2)
                            : null;
                          let pts: Point2D[];
                          if (reanchored && reanchored.length >= 2) {
                            pts = reanchored;
                          } else {
                            const basePts = routeOrthogonalNet(
                              p1,
                              p2,
                              pinDef1?.side || 'right',
                              c1.rotation,
                              pinDef2?.side || 'left',
                              c2.rotation,
                            );
                            pts = applyWireMidOffset(basePts, w.routeOffset ?? 0).points;
                          }
                          const { segmentHandles, vertexHandles } = computeWire2DHandles(pts);
                          const ptsStr = pts.map((pt) => `${pt.x},${pt.y}`).join(' ');
                          const isSel = selectedWireIds.has(w.id);
                          const netV = evalState.pinVoltages[`${w.fromCompId}:${w.fromPinId}`] ?? 0;

                          return (
                            <g
                              key={w.id}
                              style={{ cursor: wiringStart ? 'crosshair' : 'pointer' }}
                              onContextMenu={(e) => handleContextMenuWire(e, w.id)}
                              onPointerEnter={(e) => {
                                setHoverProbe({
                                  label: `Cable ${c1.label}.${w.fromPinId} ↔ ${c2.label}.${w.toPinId}`,
                                  voltage: netV,
                                  x: e.clientX,
                                  y: e.clientY,
                                });
                              }}
                              onPointerMove={(e) => {
                                setHoverProbe({
                                  label: `Cable ${c1.label}.${w.fromPinId} ↔ ${c2.label}.${w.toPinId}`,
                                  voltage: netV,
                                  x: e.clientX,
                                  y: e.clientY,
                                });
                              }}
                              onPointerLeave={() => setHoverProbe(null)}
                              onPointerDown={(e) => {
                                if (wiringStart || e.button !== 0 || spacePressedRef.current) return;
                                e.stopPropagation();
                                const startCanvasPt = getSvgCoords(e.clientX, e.clientY);
                                const segIdx = findClosestSegmentIndex(pts, startCanvasPt);
                                if (!e.shiftKey) {
                                  setSelectedCompIds(new Set());
                                  setSelectedLabel(null);
                                  setSelectedWireIds(new Set([w.id]));
                                }
                                kicadWireDragRef.current = {
                                  wireId: w.id,
                                  kind: 'segment',
                                  segIndex: segIdx,
                                  vertexIndex: -1,
                                  basePoints: pts.map((p) => ({ ...p })),
                                  startCanvasPt,
                                  isMasterWire: true,
                                  snapshotBeforeDrag: cloneSnapshot({
                                    components: componentsRef.current,
                                    wires: wiresRef.current,
                                  }),
                                  moved: false,
                                };
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (didDragJustFinishRef.current) {
                                  didDragJustFinishRef.current = false;
                                  return;
                                }
                                if (wiringStart) {
                                  const clickPt = nearestWireHit && nearestWireHit.wire.id === w.id
                                    ? nearestWireHit.closestPoint
                                    : getSvgCoords(e.clientX, e.clientY);
                                  handleConnectToWireWithAutoJunction(w.id, clickPt);
                                  return;
                                }
                                if (e.shiftKey) {
                                  setSelectedWireIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(w.id)) next.delete(w.id);
                                    else next.add(w.id);
                                    return next;
                                  });
                                } else {
                                  setSelectedCompIds(new Set());
                                  setSelectedLabel(null);
                                  setSelectedWireIds(new Set([w.id]));
                                }
                              }}
                            >
                              <polyline points={ptsStr} fill="none" stroke="transparent" strokeWidth="14" />
                              {isCanvasLight && (
                                <polyline
                                  points={ptsStr}
                                  fill="none"
                                  stroke="rgba(255, 255, 255, 0.92)"
                                  strokeWidth={isSel ? 7 : 5.4}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  style={{ pointerEvents: 'none' }}
                                />
                              )}
                              <polyline
                                points={ptsStr}
                                fill="none"
                                stroke={
                                  isSel
                                    ? isCanvasLight
                                      ? '#0284C7'
                                      : '#FFFFFF'
                                    : isCanvasLight &&
                                        (w.color.toUpperCase() === '#FFFFFF' || w.color.toUpperCase() === '#F8FAFC')
                                      ? '#334155'
                                      : w.color
                                }
                                strokeWidth={isSel ? 4.5 : 3.2}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                style={{
                                  pointerEvents: 'none',
                                  filter:
                                    isSel
                                      ? isCanvasLight
                                        ? 'drop-shadow(0 0 6px rgba(2,132,199,0.55))'
                                        : 'drop-shadow(0 0 8px #00F5D4)'
                                      : running && netV >= 1.8
                                        ? `drop-shadow(0 0 5px ${w.color})`
                                        : 'none',
                                }}
                              />
                              {isSel && !wiringStart && (
                                <g>
                                  {segmentHandles.map((sh) => {
                                    const isHoriz = sh.orientation === 'horizontal';
                                    return (
                                      <g
                                        key={`sim_sh_${w.id}_${sh.segIndex}`}
                                        style={{ cursor: isHoriz ? 'ns-resize' : 'ew-resize' }}
                                        onPointerDown={(e) => {
                                          if (e.button !== 0) return;
                                          e.stopPropagation();
                                          kicadWireDragRef.current = {
                                            wireId: w.id,
                                            kind: 'segment',
                                            segIndex: sh.segIndex,
                                            vertexIndex: -1,
                                            basePoints: pts.map((p) => ({ ...p })),
                                            startCanvasPt: getSvgCoords(e.clientX, e.clientY),
                                            isMasterWire: true,
                                            snapshotBeforeDrag: cloneSnapshot({
                                              components: componentsRef.current,
                                              wires: wiresRef.current,
                                            }),
                                            moved: false,
                                          };
                                        }}
                                      >
                                        <rect
                                          x={sh.x - (isHoriz ? 7.5 : 4.5)}
                                          y={sh.y - (isHoriz ? 4.5 : 7.5)}
                                          width={isHoriz ? 15 : 9}
                                          height={isHoriz ? 9 : 15}
                                          rx={2.5}
                                          fill={isCanvasLight ? '#FFFFFF' : '#021012'}
                                          stroke={isCanvasLight ? '#0284C7' : '#00F5D4'}
                                          strokeWidth={2}
                                        />
                                        <circle cx={sh.x} cy={sh.y} r={2} fill={isCanvasLight ? '#0284C7' : '#00F5D4'} />
                                        <title>
                                          {isHoriz
                                            ? 'Arrastra arriba/abajo (Δy) para estirar este cable verticalmente'
                                            : 'Arrastra izquierda/derecha (Δx) para estirar este cable horizontalmente'}
                                        </title>
                                      </g>
                                    );
                                  })}
                                  {vertexHandles.map((vh) => (
                                    <g
                                      key={`sim_vh_${w.id}_${vh.vertexIndex}`}
                                      style={{ cursor: 'move' }}
                                      onPointerDown={(e) => {
                                        if (e.button !== 0) return;
                                        e.stopPropagation();
                                        kicadWireDragRef.current = {
                                          wireId: w.id,
                                          kind: 'vertex',
                                          segIndex: -1,
                                          vertexIndex: vh.vertexIndex,
                                          basePoints: pts.map((p) => ({ ...p })),
                                          startCanvasPt: getSvgCoords(e.clientX, e.clientY),
                                          isMasterWire: true,
                                          snapshotBeforeDrag: cloneSnapshot({
                                            components: componentsRef.current,
                                            wires: wiresRef.current,
                                          }),
                                          moved: false,
                                        };
                                      }}
                                    >
                                      <circle
                                        cx={vh.x}
                                        cy={vh.y}
                                        r={5}
                                        fill="#FDE047"
                                        stroke="#021012"
                                        strokeWidth={1.8}
                                      />
                                      <title>Arrastra este vértice libremente en X e Y sin mover componentes</title>
                                    </g>
                                  ))}
                                </g>
                              )}
                            </g>
                          );
                        })}

                        {/* Puntos de nodo / derivación en pines con >= 2 cables */}
                        {findWireJunctionDots(wires, components, catalogMap).map((dot) => (
                          <circle
                            key={dot.key}
                            cx={dot.x}
                            cy={dot.y}
                            r="4.8"
                            fill={dot.color}
                            stroke={isCanvasLight ? '#FFFFFF' : '#021012'}
                            strokeWidth={isCanvasLight ? '1.8' : '1.4'}
                            style={{ pointerEvents: 'none' }}
                          />
                        ))}

                        {/* Vista previa ortogonal del cable en construcción */}
                        {wiringStart && mouseCanvasPos && (() => {
                          const c1 = components.find((c) => c.instanceId === wiringStart.compId);
                          const d1 = c1 ? catalogMap.get(c1.defId) : undefined;
                          if (!c1 || !d1) return null;
                          const p1 = getPlacedPinWorldPosition(c1, d1, wiringStart.pinId);
                          const pinDef1 = d1.pins.find((p) => p.id === wiringStart.pinId);
                          const previewD = buildManhattanWirePath(
                            p1,
                            mouseCanvasPos,
                            pinDef1?.side || 'right',
                            c1.rotation,
                            'left',
                            0,
                          );
                          return (
                            <path
                              d={previewD}
                              fill="none"
                              stroke={wireColor}
                              strokeWidth="2.8"
                              strokeDasharray="6 4"
                              style={{ pointerEvents: 'none' }}
                            />
                          );
                        })()}

                        {/* Componentes colocados */}
                        {components.map((comp) => {
                          const def = catalogMap.get(comp.defId);
                          if (!def) return null;
                          return (
                            <ComponentSvgNode
                              key={comp.instanceId}
                              comp={comp}
                              def={def}
                              selected={selectedCompIds.has(comp.instanceId)}
                              evalState={evalState}
                              running={running}
                              oledLines={oledLines}
                              builtinLedOn={builtinLedOn}
                              onPointerDownBody={handlePointerDownBody}
                              onClickBody={handleClickBody}
                              onContextMenuBody={handleContextMenuBody}
                              onClickPin={handleClickPin}
                              onHoverPin={setHoverProbe}
                              wiringStart={wiringStart}
                              lightMode={isCanvasLight}
                            />
                          );
                        })}
                      </>
                    )}

                    {/* Pin Snapping magnético (< 14px): anillo neón + etiqueta de función */}
                    {nearestPinHit && (
                      <g style={{ pointerEvents: 'none' }}>
                        <circle
                          cx={nearestPinHit.worldPos.x}
                          cy={nearestPinHit.worldPos.y}
                          r="10"
                          fill="rgba(0, 245, 212, 0.16)"
                          stroke={wiringStart ? '#FF00E5' : '#00F5D4'}
                          strokeWidth="2.2"
                        />
                        <rect
                          x={nearestPinHit.worldPos.x + 12}
                          y={nearestPinHit.worldPos.y - 22}
                          width={Math.max(76, (nearestPinHit.compLabel.length + nearestPinHit.pinLabel.length + 5) * 6.5)}
                          height="20"
                          rx="5"
                          fill="rgba(2, 16, 22, 0.94)"
                          stroke={wiringStart ? '#FF00E5' : '#00F5D4'}
                          strokeWidth="1.2"
                        />
                        <text
                          x={nearestPinHit.worldPos.x + 18}
                          y={nearestPinHit.worldPos.y - 9}
                          fill="#F8FAFC"
                          fontSize="9.5"
                          fontFamily="monospace"
                          fontWeight="800"
                        >
                          {nearestPinHit.compLabel} · {nearestPinHit.pinLabel}
                        </text>
                      </g>
                    )}

                    {/* Indicador Auto-Nodo (+ Nodo) al acercar un cable en progreso a cualquier cable existente */}
                    {wiringStart && nearestWireHit && !nearestPinHit && (
                      <g style={{ pointerEvents: 'none' }}>
                        <circle
                          cx={nearestWireHit.closestPoint.x}
                          cy={nearestWireHit.closestPoint.y}
                          r="9"
                          fill="rgba(0, 245, 212, 0.25)"
                          stroke="#00F5D4"
                          strokeWidth="2.4"
                        />
                        <circle
                          cx={nearestWireHit.closestPoint.x}
                          cy={nearestWireHit.closestPoint.y}
                          r="4"
                          fill="#FFFFFF"
                        />
                        <rect
                          x={nearestWireHit.closestPoint.x + 12}
                          y={nearestWireHit.closestPoint.y - 20}
                          width="96"
                          height="20"
                          rx="5"
                          fill="rgba(2, 16, 22, 0.94)"
                          stroke="#00F5D4"
                          strokeWidth="1.2"
                        />
                        <text
                          x={nearestWireHit.closestPoint.x + 18}
                          y={nearestWireHit.closestPoint.y - 7}
                          fill="#00F5D4"
                          fontSize="9.5"
                          fontFamily="monospace"
                          fontWeight="800"
                        >
                          + Nodo (Paralelo)
                        </text>
                      </g>
                    )}

                    {/* Mensaje guía discreto cuando el lienzo está limpio */}
                    {components.length === 0 && (
                      <g style={{ pointerEvents: 'none' }}>
                        <text
                          x="480"
                          y="250"
                          textAnchor="middle"
                          fill={isCanvasLight ? '#0F766E' : 'rgba(0, 245, 212, 0.55)'}
                          fontSize="18"
                          fontWeight="800"
                        >
                          Lienzo Limpio — Listo para Diseñar desde Cero
                        </text>
                        <text
                          x="480"
                          y="280"
                          textAnchor="middle"
                          fill={isCanvasLight ? '#475569' : 'rgba(148, 163, 184, 0.72)'}
                          fontSize="12.5"
                        >
                          Añade componentes desde el panel izquierdo o pulsa &quot;📂 Abrir Esquema&quot; para cargar ejemplos (PIC, AVR, 8051, STM32, ESP32, Analógicos).
                        </text>
                      </g>
                    )}

                    {/* Rectángulo de selección múltiple (Marquee / Rubber-Band) */}
                    {marqueeRect && (() => {
                      const norm = normalizeMarqueeRect(marqueeRect);
                      return (
                        <rect
                          x={norm.minX}
                          y={norm.minY}
                          width={norm.width}
                          height={norm.height}
                          fill="rgba(0, 245, 212, 0.14)"
                          stroke="#00F5D4"
                          strokeWidth="1.8"
                          strokeDasharray="6 3"
                          style={{ pointerEvents: 'none' }}
                        />
                      );
                    })()}
                  </svg>

                  {/* EDITOR INLINE DIRECTO SOBRE EL LIENZO AL HACER DOBLE CLIC EN REFERENCIA / VALOR / NOMBRE */}
                  {inlineLabelEdit && (
                    <Box
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      sx={{
                        position: 'absolute',
                        left: inlineLabelEdit.x,
                        top: inlineLabelEdit.y,
                        zIndex: 40,
                        p: 0.6,
                        borderRadius: 1.5,
                        backgroundColor: 'rgba(2, 16, 22, 0.96)',
                        border: '1.5px solid #00F5D4',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.4,
                        minWidth: 184,
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          color: '#00F5D4',
                          lineHeight: 1.1,
                          fontFamily: 'monospace',
                        }}
                      >
                        {inlineLabelEdit.field === 'reference'
                          ? 'Editar Referencia (Enter)'
                          : inlineLabelEdit.field === 'value'
                            ? 'Editar Valor / Código (Enter)'
                            : 'Editar Nombre (Enter)'}
                      </Typography>
                      <input
                        autoFocus
                        type="text"
                        value={inlineLabelEdit.draft}
                        onChange={(e) =>
                          setInlineLabelEdit((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveInlineLabelEdit();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setInlineLabelEdit(null);
                          }
                        }}
                        onBlur={handleSaveInlineLabelEdit}
                        style={{
                          width: '100%',
                          padding: '4px 7px',
                          fontSize: '12px',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          color: '#F8FAFC',
                          backgroundColor: '#0A2229',
                          border: '1px solid rgba(0, 245, 212, 0.55)',
                          borderRadius: '4px',
                          outline: 'none',
                        }}
                      />
                    </Box>
                  )}
                </Box>
                )}

                {/* Barra inferior rápida de Instrumentos Virtuales colocados (solo en Simulador / KiCad) */}
                {canvasViewMode !== 'pcb' && canvasViewMode !== 'perfboard' && (
                <Box
                  sx={{
                    px: 1.25,
                    py: 0.65,
                    borderTop: '1px solid rgba(51, 65, 85, 0.75)',
                    backgroundColor: 'rgba(15, 23, 42, 0.88)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                    flexShrink: 0,
                  }}
                >
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Typography variant="caption" fontWeight={800} color="text.secondary">
                      Instrumentos en banco:
                    </Typography>
                    {placedInstruments.length === 0 ? (
                      <Typography variant="caption" color="text.secondary">
                        Añade un Tester, Osciloscopio, FFT o Generador desde el panel izquierdo.
                      </Typography>
                    ) : (
                      placedInstruments.map(({ comp, def }) => (
                        <Chip
                          key={comp.instanceId}
                          size="small"
                          icon={<ScienceRoundedIcon />}
                          label={`${def.shortLabel} (${comp.label})`}
                          onClick={() => openOrFocusInstrument(comp.instanceId)}
                          clickable
                          sx={{
                            borderColor: def.accentColor,
                            color: def.accentColor,
                            fontWeight: 700,
                            height: 22,
                          }}
                          variant="outlined"
                        />
                      ))
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                      <Chip
                        size="small"
                        label={`Símbolos: ${components.filter((c) => c.defId !== 'conn_junction_node').length}`}
                        sx={{ height: 20, fontSize: '0.67rem', fontWeight: 800, fontFamily: 'monospace', backgroundColor: 'rgba(30,41,59,0.9)', color: '#E2E8F0' }}
                      />
                      <Chip
                        size="small"
                        label={`Cables/Redes: ${wires.length}`}
                        sx={{ height: 20, fontSize: '0.67rem', fontWeight: 800, fontFamily: 'monospace', backgroundColor: 'rgba(30,41,59,0.9)', color: '#38BDF8' }}
                      />
                      <Chip
                        size="small"
                        label={`Nodos: ${components.filter((c) => c.defId === 'conn_junction_node').length}`}
                        sx={{ height: 20, fontSize: '0.67rem', fontWeight: 800, fontFamily: 'monospace', backgroundColor: 'rgba(30,41,59,0.9)', color: '#00F5D4' }}
                      />
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                      {workbenchMode === 'schematic'
                        ? 'Arrastra componentes · Clic en 2 pines para cablear · Rueda para Zoom'
                        : 'Clic en Pulsadores/Switches para conmutar · Clic en Instrumentos para abrir panel'}
                    </Typography>
                  </Box>
                </Box>
                )}
              </Paper>
            </Box>

            {/* PANEL DERECHO CONDICIONAL: SOLO EN VISTA SIMULADOR CON AL MENOS 1 MCU EN EL LIENZO */}
            {showRightSerialColumn && (
              <Box
                sx={{
                  width: { xs: '100%', lg: 315 },
                  flexShrink: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.25,
                  height: { xs: 'auto', lg: 'calc(100vh - 135px)' },
                  minHeight: { lg: 680 },
                  overflowY: 'auto',
                }}
              >
                {/* Sensores virtuales activos para el firmware de bloques */}
                {staticProgramPreview.usedSensors.size > 0 && (
                  <Paper sx={{ p: 1.5, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
                      Entradas de Sensores (Firmware)
                    </Typography>
                    {staticProgramPreview.usedSensors.has('ultrasonic') && (
                      <Box sx={{ mb: 1 }}>
                        <Typography variant="caption">HC-SR04: {distanceCm} cm</Typography>
                        <Slider size="small" value={distanceCm} min={2} max={120} onChange={(_, v) => setDistanceCm(v as number)} />
                      </Box>
                    )}
                    {staticProgramPreview.usedSensors.has('dht') && (
                      <Box sx={{ mb: 1 }}>
                        <Typography variant="caption">Temp: {tempC}°C · Hum: {humidityPct}%</Typography>
                        <Slider
                          size="small"
                          value={tempC}
                          min={0}
                          max={55}
                          onChange={(_, v) => {
                            const nextTemp = v as number;
                            setTempC(nextTemp);
                            setHumidityPct(Math.max(20, Math.min(95, 85 - Math.round(nextTemp * 0.8))));
                          }}
                        />
                      </Box>
                    )}
                    {staticProgramPreview.usedSensors.has('ldr') && (
                      <Box sx={{ mb: 1 }}>
                        <Typography variant="caption">LDR: {ldrVal}</Typography>
                        <Slider size="small" value={ldrVal} min={0} max={1023} onChange={(_, v) => setLdrVal(v as number)} />
                      </Box>
                    )}
                    {staticProgramPreview.usedSensors.has('pot') && (
                      <Box sx={{ mb: 1 }}>
                        <Typography variant="caption">ADC Pot: {potVal}</Typography>
                        <Slider size="small" value={potVal} min={0} max={4095} onChange={(_, v) => setPotVal(v as number)} />
                      </Box>
                    )}
                    {staticProgramPreview.usedSensors.has('pir') && (
                      <Button size="small" variant={pirActive ? 'contained' : 'outlined'} onClick={() => setPirActive((p) => !p)}>
                        PIR: {pirActive ? 'MOVIMIENTO' : 'Reposo'}
                      </Button>
                    )}
                    {staticProgramPreview.usedSensors.has('button') && (
                      <Button
                        size="small"
                        variant={buttonPressed ? 'contained' : 'outlined'}
                        onMouseDown={() => setButtonPressed(true)}
                        onMouseUp={() => setButtonPressed(false)}
                      >
                        Botón: {buttonPressed ? 'PRESIONADO' : 'Suelto'}
                      </Button>
                    )}
                  </Paper>
                )}

                {/* Consola Serial UART Interactiva */}
                <Paper
                  sx={{
                    p: 1.5,
                    borderRadius: 3,
                    backgroundColor: '#04171A',
                    color: '#E2E8F0',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    minHeight: 420,
                  }}
                >
                  {/* Cabecera principal UART */}
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.75 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <TerminalRoundedIcon sx={{ color: '#00F5D4', fontSize: 18 }} />
                      <Typography variant="subtitle2" fontWeight={800} sx={{ letterSpacing: 0.2 }}>
                        Consola Serial UART
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Chip
                        size="small"
                        label="8N1"
                        sx={{
                          height: 20,
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          fontFamily: 'monospace',
                          backgroundColor: 'rgba(15, 23, 42, 0.9)',
                          color: '#38BDF8',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                        }}
                      />
                      <Button
                        size="small"
                        sx={{ minWidth: 0, px: 0.8, py: 0.2, fontSize: '0.68rem', color: '#94A3B8', textTransform: 'none' }}
                        onClick={() => setSerialEntries([])}
                      >
                        Limpiar
                      </Button>
                    </Box>
                  </Box>

                  {/* Selector de Puerto / MCU */}
                  <FormControl size="small" fullWidth>
                    <InputLabel sx={{ fontSize: '0.74rem', color: '#94A3B8' }}>Puerto / Microcontrolador</InputLabel>
                    <Select
                      label="Puerto / Microcontrolador"
                      value={activeUartPort?.instanceId ?? ''}
                      onChange={(e) => setSelectedUartMcuId(String(e.target.value))}
                      sx={{
                        fontSize: '0.74rem',
                        fontFamily: 'monospace',
                        fontWeight: 700,
                        color: '#E2E8F0',
                        backgroundColor: 'rgba(15, 23, 42, 0.7)',
                        '& .MuiSelect-select': { py: 0.65 },
                      }}
                    >
                      {mcuUartPorts.map((port) => (
                        <MenuItem key={port.instanceId} value={port.instanceId} sx={{ fontSize: '0.76rem', fontFamily: 'monospace' }}>
                          {port.portLabel} ({port.voltageV}V)
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  {/* Selectores de Baudrate y Fin de Línea (EOL) */}
                  <Box sx={{ display: 'flex', gap: 0.75 }}>
                    <FormControl size="small" sx={{ flex: 1 }}>
                      <InputLabel sx={{ fontSize: '0.72rem', color: '#94A3B8' }}>Baudrate</InputLabel>
                      <Select
                        label="Baudrate"
                        value={serialBaudRate}
                        onChange={(e) => {
                          const nextBaud = Number(e.target.value) as SerialBaudRate;
                          setSerialBaudRate(nextBaud);
                          appendSerial(
                            `[UART] Velocidad configurada a ${nextBaud} bps (8N1) en ${activeUartPort?.label || 'MCU'}`,
                            'sys',
                            activeUartPort?.instanceId,
                          );
                        }}
                        sx={{
                          fontSize: '0.73rem',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          color: '#FDE68A',
                          backgroundColor: 'rgba(15, 23, 42, 0.7)',
                          '& .MuiSelect-select': { py: 0.6 },
                        }}
                      >
                        {SERIAL_BAUD_RATES.map((baud) => (
                          <MenuItem key={baud} value={baud} sx={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                            {baud} bps
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ flex: 1 }}>
                      <InputLabel sx={{ fontSize: '0.72rem', color: '#94A3B8' }}>Fin de línea</InputLabel>
                      <Select
                        label="Fin de línea"
                        value={serialEol}
                        onChange={(e) => setSerialEol(e.target.value as SerialLineEnding)}
                        sx={{
                          fontSize: '0.73rem',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          color: '#CBD5E1',
                          backgroundColor: 'rgba(15, 23, 42, 0.7)',
                          '& .MuiSelect-select': { py: 0.6 },
                        }}
                      >
                        <MenuItem value="nl" sx={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                          NL (\n)
                        </MenuItem>
                        <MenuItem value="cr" sx={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                          CR (\r)
                        </MenuItem>
                        <MenuItem value="crlf" sx={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                          NL+CR (\r\n)
                        </MenuItem>
                        <MenuItem value="none" sx={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                          Ninguno
                        </MenuItem>
                      </Select>
                    </FormControl>
                  </Box>

                  {/* Controles de visualización: Timestamps, Auto-scroll, ASCII / HEX y estado RX */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
                    <Chip
                      size="small"
                      clickable
                      label="Timestamps"
                      onClick={() => setSerialShowTimestamps((v) => !v)}
                      sx={{
                        height: 22,
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        backgroundColor: serialShowTimestamps ? 'rgba(0, 245, 212, 0.16)' : 'rgba(30, 41, 59, 0.8)',
                        color: serialShowTimestamps ? '#00F5D4' : '#94A3B8',
                        border: `1px solid ${serialShowTimestamps ? 'rgba(0, 245, 212, 0.45)' : 'rgba(71, 85, 105, 0.6)'}`,
                      }}
                    />
                    <Chip
                      size="small"
                      clickable
                      label="Auto-scroll"
                      onClick={() => setSerialAutoScroll((v) => !v)}
                      sx={{
                        height: 22,
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        backgroundColor: serialAutoScroll ? 'rgba(0, 245, 212, 0.16)' : 'rgba(30, 41, 59, 0.8)',
                        color: serialAutoScroll ? '#00F5D4' : '#94A3B8',
                        border: `1px solid ${serialAutoScroll ? 'rgba(0, 245, 212, 0.45)' : 'rgba(71, 85, 105, 0.6)'}`,
                      }}
                    />
                    <Chip
                      size="small"
                      clickable
                      label={serialDisplayMode === 'ascii' ? 'ASCII' : 'HEX'}
                      onClick={() => setSerialDisplayMode((m) => (m === 'ascii' ? 'hex' : 'ascii'))}
                      sx={{
                        height: 22,
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        fontFamily: 'monospace',
                        backgroundColor: serialDisplayMode === 'hex' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(30, 41, 59, 0.8)',
                        color: serialDisplayMode === 'hex' ? '#FBBF24' : '#CBD5E1',
                        border: `1px solid ${serialDisplayMode === 'hex' ? 'rgba(245, 158, 11, 0.5)' : 'rgba(71, 85, 105, 0.6)'}`,
                      }}
                    />
                    {uartRxQueuedBytes > 0 && (
                      <Chip
                        size="small"
                        label={`RX buf: ${uartRxQueuedBytes} B`}
                        sx={{
                          ml: 'auto',
                          height: 20,
                          fontSize: '0.63rem',
                          fontFamily: 'monospace',
                          fontWeight: 800,
                          backgroundColor: 'rgba(245, 158, 11, 0.16)',
                          color: '#FBBF24',
                          border: '1px solid rgba(245, 158, 11, 0.4)',
                        }}
                      />
                    )}
                  </Box>

                  {/* Viewport de mensajes TX / RX */}
                  <Box
                    ref={serialLogScrollRef}
                    sx={{
                      flexGrow: 1,
                      minHeight: 240,
                      maxHeight: 'calc(100vh - 410px)',
                      overflowY: 'auto',
                      p: 1,
                      borderRadius: 1.5,
                      backgroundColor: '#020C10',
                      border: '1px solid rgba(51, 65, 85, 0.75)',
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: '0.71rem',
                      lineHeight: 1.55,
                      wordBreak: 'break-word',
                    }}
                  >
                    {serialEntries.length === 0 ? (
                      <Typography variant="caption" sx={{ color: '#64748B', fontFamily: 'monospace' }}>
                        Sin tráfico UART. Envía un comando TX o inicia la simulación.
                      </Typography>
                    ) : (
                      serialEntries.map((entry) => {
                        const lineColor =
                          entry.direction === 'tx'
                            ? '#34D399'
                            : entry.direction === 'rx'
                              ? '#38BDF8'
                              : '#94A3B8';
                        return (
                          <div key={entry.id} style={{ color: lineColor }}>
                            {formatSerialEntryDisplay(entry, serialDisplayMode, serialShowTimestamps)}
                          </div>
                        );
                      })
                    )}
                  </Box>

                  {/* Entrada TX + Botón Enviar (Enter) */}
                  <Box sx={{ display: 'flex', gap: 0.65, alignItems: 'center' }}>
                    <TextField
                      size="small"
                      fullWidth
                      value={serialTxInput}
                      onChange={(e) => setSerialTxInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSendSerialTx();
                        }
                      }}
                      placeholder={`TX → ${activeUartPort?.label || 'UART0'} (LED ON, STATUS, PING)...`}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: '#020C10',
                          fontFamily: '"JetBrains Mono", monospace',
                          fontSize: '0.73rem',
                          color: '#E2E8F0',
                        },
                        '& input': { py: 0.65 },
                      }}
                    />
                    <Tooltip title="Enviar trama UART TX (Enter)" arrow>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={handleSendSerialTx}
                        endIcon={<SendRoundedIcon sx={{ fontSize: '14px !important' }} />}
                        sx={{
                          minWidth: 0,
                          px: 1.25,
                          py: 0.65,
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          textTransform: 'none',
                          backgroundColor: '#0EA5E9',
                          color: '#031215',
                          '&:hover': { backgroundColor: '#0284C7' },
                        }}
                      >
                        Enviar
                      </Button>
                    </Tooltip>
                  </Box>
                </Paper>
              </Box>
            )}
          </Box>
        )}
      </Box>

      {/* MENÚ DE ARCHIVO: GUARDAR EN PC LOCAL (.MAGIA.JSON) / GUARDAR EN LA NUBE (MI CUENTA) / LECCIÓN */}
      <Menu
        anchorEl={saveFileMenuAnchor}
        open={Boolean(saveFileMenuAnchor)}
        onClose={() => setSaveFileMenuAnchor(null)}
        PaperProps={{
          sx: {
            backgroundColor: '#04171A',
            border: '1px solid rgba(0, 245, 212, 0.45)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.65)',
            minWidth: 270,
          },
        }}
      >
        {isPracticeMode && practiceLessonId && (
          <MenuItem
            onClick={() => {
              setSaveFileMenuAnchor(null);
              const nowIso = new Date().toISOString();
              savePracticeAutosave(user?.id, {
                lessonId: practiceLessonId,
                courseId: practiceCourseId || practiceSpec?.courseId,
                components,
                wires,
                completed: Boolean(practiceEvaluation?.passed || practiceCompletedBanner),
                updatedAt: nowIso,
              });
              setLastAutosaveLabel(
                new Date(nowIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              );
              setToastMsg('🎓 Progreso de la lección guardado correctamente.');
            }}
            sx={{ gap: 1.1, fontWeight: 800, color: '#00F5D4' }}
          >
            <SchoolRoundedIcon fontSize="small" />
            🎓 Guardar Progreso de Lección
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            const anchor = saveFileMenuAnchor;
            setSaveFileMenuAnchor(null);
            setSaveTargetMode('local');
            setSavePracticeName(kicadTitleBlock.title || activeProject?.name || 'esquematico_magia');
            setSavePopoverAnchor(anchor);
          }}
          sx={{ gap: 1.1, fontWeight: 700, color: '#E2E8F0' }}
        >
          <ComputerRoundedIcon fontSize="small" sx={{ color: '#38BDF8' }} />
          <Box>
            <Typography variant="body2" fontWeight={800} sx={{ lineHeight: 1.2 }}>
              💻 Guardar en PC Local (.magia.json)
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.67rem' }}>
              Descarga archivo portable completo en tu computadora
            </Typography>
          </Box>
        </MenuItem>
        <MenuItem
          onClick={() => {
            const anchor = saveFileMenuAnchor;
            setSaveFileMenuAnchor(null);
            setSaveTargetMode('cloud');
            setSavePracticeName(activeProject?.name || kicadTitleBlock.title || '');
            setSavePopoverAnchor(anchor);
          }}
          sx={{ gap: 1.1, fontWeight: 700, color: '#E2E8F0' }}
        >
          <CloudUploadRoundedIcon fontSize="small" sx={{ color: '#10B981' }} />
          <Box>
            <Typography variant="body2" fontWeight={800} sx={{ lineHeight: 1.2 }}>
              ☁️ Guardar en la Nube (Mi Cuenta)
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.67rem' }}>
              {user ? `Cuenta: ${user.name || user.email}` : 'Sincronizado en caché de sesión'}
            </Typography>
          </Box>
        </MenuItem>
      </Menu>

      {/* POPOVER: NOMBRE DEL DISEÑO PARA GUARDAR EN PC LOCAL (.MAGIA.JSON) O EN LA NUBE */}
      <Popover
        open={Boolean(savePopoverAnchor)}
        anchorEl={savePopoverAnchor}
        onClose={() => setSavePopoverAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box
          sx={{
            p: 2,
            width: 320,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
            backgroundColor: '#04171A',
            border: '1px solid rgba(0, 245, 212, 0.4)',
          }}
        >
          <Typography variant="subtitle2" fontWeight={800} color="#00F5D4">
            {saveTargetMode === 'local'
              ? '💻 Guardar en PC Local (.magia.json)'
              : '☁️ Guardar en la Nube (Mi Cuenta)'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {saveTargetMode === 'local'
              ? `Exporta el circuito (${components.length} comp., ${wires.length} cables), etiquetas y cajetín KiCad en un archivo .magia.json.`
              : `Guarda el circuito (${components.length} comp., ${wires.length} cables) en la nube de ${user?.name || user?.email || 'tu cuenta'}.`}
          </Typography>
          <TextField
            size="small"
            autoFocus
            fullWidth
            label={saveTargetMode === 'local' ? 'Nombre del archivo (.magia.json)' : 'Nombre del proyecto en la nube'}
            placeholder="Ej. Semáforo LED o Amplificador LM741"
            value={savePracticeName}
            onChange={(e) => setSavePracticeName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void handleSaveNamedPractice();
              }
            }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button size="small" onClick={() => setSavePopoverAnchor(null)}>
              Cancelar
            </Button>
            <Button
              size="small"
              variant="contained"
              color={saveTargetMode === 'local' ? 'info' : 'success'}
              disabled={savingCircuit}
              onClick={() => void handleSaveNamedPractice()}
              sx={{ fontWeight: 800 }}
            >
              {saveTargetMode === 'local' ? 'Descargar .magia.json' : 'Guardar en Nube'}
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* POPOVER: MIS PRÁCTICAS GUARDADAS (CARGAR / ELIMINAR) */}
      <Popover
        open={Boolean(practicesPopoverAnchor)}
        anchorEl={practicesPopoverAnchor}
        onClose={() => setPracticesPopoverAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box sx={{ p: 1.75, width: 340, maxHeight: 380, overflowY: 'auto', backgroundColor: '#04171A', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="subtitle2" fontWeight={800} color="#00F5D4">
            📂 Mis Prácticas Guardadas ({savedPractices.length})
          </Typography>
          {savedPractices.length === 0 ? (
            <Typography variant="caption" color="text.secondary">
              Aún no tienes prácticas guardadas. Arma un circuito y pulsa <strong>Guardar</strong> para añadirlo aquí.
            </Typography>
          ) : (
            savedPractices.map((item) => (
              <Paper
                key={item.id}
                sx={{
                  p: 1,
                  borderRadius: 2,
                  border: '1px solid rgba(0, 245, 212, 0.22)',
                  backgroundColor: 'rgba(15, 23, 42, 0.75)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={800} noWrap>
                    {item.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.68rem' }}>
                    {item.components.length} comp. · {item.wires.length} cables · {new Date(item.updatedAt).toLocaleDateString()}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                  <Button size="small" variant="contained" color="primary" onClick={() => handleLoadSavedPractice(item)} sx={{ py: 0.25, px: 1, fontSize: '0.7rem' }}>
                    Abrir
                  </Button>
                  <IconButton size="small" color="error" onClick={() => handleDeleteSavedPractice(item.id)}>
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Box>
              </Paper>
            ))
          )}
        </Box>
      </Popover>

      {/* POPOVER: CONFIRMACIÓN RÁPIDA DE LIMPIAR LIENZO */}
      <Popover
        open={Boolean(clearConfirmAnchor)}
        anchorEl={clearConfirmAnchor}
        onClose={() => setClearConfirmAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box sx={{ p: 1.75, width: 270, backgroundColor: '#04171A', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="subtitle2" fontWeight={800} color="warning.main">
            🧹 ¿Limpiar todo el lienzo?
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Se eliminarán {components.length} componentes y {wires.length} cables actuales del tablero.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button size="small" onClick={() => setClearConfirmAnchor(null)}>
              Cancelar
            </Button>
            <Button size="small" variant="contained" color="error" onClick={handleClearCanvasConfirmed}>
              Sí, Limpiar
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* MENÚ COMPACTO: EJEMPLOS RÁPIDOS DE CIRCUITO */}
      <Menu
        open={Boolean(presetsMenuAnchor)}
        anchorEl={presetsMenuAnchor}
        onClose={() => setPresetsMenuAnchor(null)}
      >
        <MenuItem onClick={() => { setPresetsMenuAnchor(null); handleLoadCircuitPreset('starter'); }}>
          MCU + LED + Osciloscopio DSO
        </MenuItem>
        <MenuItem onClick={() => { setPresetsMenuAnchor(null); handleLoadCircuitPreset('divider'); }}>
          Divisor de Voltaje + Tester Aguja
        </MenuItem>
        <MenuItem onClick={() => { setPresetsMenuAnchor(null); handleLoadCircuitPreset('ne555_counter'); }}>
          Oscilador NE555 + Contador CD4017 + LA8
        </MenuItem>
        <MenuItem onClick={() => { setPresetsMenuAnchor(null); handleLoadCircuitPreset('gates_7seg'); }}>
          Compuerta 74HC08 + Display 7-Segmentos
        </MenuItem>
        <MenuItem onClick={() => { setPresetsMenuAnchor(null); handleLoadCircuitPreset('fft_opamp'); }}>
          Generador + Op-Amp LM741 + Espectro FFT
        </MenuItem>
      </Menu>

      {/* VENTANAS FLOTANTES ARRASTRABLES Y REDIMENSIONABLES DE INSTRUMENTOS VIRTUALES */}
      {openInstrumentEntries.map(({ comp, def }, idx) => (
        <VirtualInstrumentDialog
          key={comp.instanceId}
          instrument={comp}
          def={def}
          evalState={evalState}
          running={running}
          onToggleRunning={() => setRunning((r) => !r)}
          zIndex={instrumentZMap[comp.instanceId] ?? 1320 + idx}
          initialOffsetIndex={idx}
          onFocus={focusInstrumentWindow}
          onUpdateParams={handleUpdateCompParams}
          onClose={() => closeInstrumentWindow(comp.instanceId)}
        />
      ))}

      {/* DIÁLOGO "📂 ABRIR ESQUEMA": GALERÍA DE EJEMPLOS MULTIFAMILIA + MIS PRÁCTICAS */}
      <Dialog
        open={openSchematicModalOpen}
        onClose={() => setOpenSchematicModalOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#04171A',
            borderBottom: '1px solid rgba(0,245,212,0.28)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FolderOpenRoundedIcon color="primary" />
            <Box>
              <Typography variant="h6" fontWeight={800}>
                Abrir Esquema y Galería de Circuitos de Referencia
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Carga ejemplos probados (Analógicos, Digitales, PIC, AVR, 8051, STM32, ESP8266, ESP32), tus proyectos en la nube o un archivo local .magia.json.
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <input
              ref={localFileInputRef}
              type="file"
              accept=".magia.json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleImportLocalMagiaFile(file);
                }
                e.target.value = '';
              }}
            />
            <Button
              size="small"
              variant="contained"
              color="info"
              startIcon={<UploadFileRoundedIcon sx={{ fontSize: '16px !important' }} />}
              onClick={() => localFileInputRef.current?.click()}
              sx={{ fontWeight: 800, fontSize: '0.73rem' }}
            >
              💻 Cargar desde PC (.magia.json)
            </Button>
            <IconButton size="small" onClick={() => setOpenSchematicModalOpen(false)}>
              <CloseRoundedIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ backgroundColor: '#031215', pt: 2 }}>
          <Tabs
            value={openSchematicTab}
            onChange={(_, v) => setOpenSchematicTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ mb: 2, borderBottom: '1px solid rgba(148,163,184,0.2)' }}
          >
            {(Object.keys(EXAMPLE_SCHEMATIC_CATEGORIES) as ExampleSchematicCategory[]).map((cat) => (
              <Tab
                key={cat}
                value={cat}
                label={EXAMPLE_SCHEMATIC_CATEGORIES[cat].label}
                sx={{ fontWeight: 800, fontSize: '0.78rem' }}
              />
            ))}
            <Tab
              value="saved"
              label={`☁️ Mis Proyectos en la Nube (${savedPractices.length + projects.filter((p) => Boolean((p.schematicData as { hybridCircuit?: unknown } | null)?.hybridCircuit)).length})`}
              sx={{ fontWeight: 800, fontSize: '0.78rem' }}
            />
          </Tabs>

          {openSchematicTab === 'saved' ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {activeProject && (
                <Paper
                  sx={{
                    p: 1.5,
                    borderRadius: 2.5,
                    border: '1px solid rgba(0, 245, 212, 0.35)',
                    backgroundColor: 'rgba(0, 245, 212, 0.06)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                  }}
                >
                  <Box>
                    <Typography variant="subtitle2" fontWeight={800}>
                      ☁️ Proyecto Activo en Nube: {activeProject.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Restaura el último esquemático guardado en tu cuenta para este proyecto.
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    onClick={handleLoadProjectSavedSchematic}
                    sx={{ fontWeight: 800 }}
                  >
                    Cargar del Proyecto
                  </Button>
                </Paper>
              )}

              {projects.filter((p) => Boolean((p.schematicData as { hybridCircuit?: HybridSchematicData } | null)?.hybridCircuit)).length > 0 && (
                <Box>
                  <Typography variant="caption" fontWeight={800} sx={{ color: '#10B981', display: 'block', mb: 0.75 }}>
                    ☁️ Proyectos en tu Cuenta ({user?.name || user?.email || 'Registrado'})
                  </Typography>
                  <Grid container spacing={1.5}>
                    {projects
                      .filter((p) => Boolean((p.schematicData as { hybridCircuit?: HybridSchematicData } | null)?.hybridCircuit))
                      .map((proj) => {
                        const hybrid = (proj.schematicData as { hybridCircuit?: HybridSchematicData }).hybridCircuit!;
                        return (
                          <Grid item xs={12} sm={6} key={proj.id}>
                            <Paper
                              sx={{
                                p: 1.5,
                                borderRadius: 2.5,
                                border: '1px solid rgba(16, 185, 129, 0.35)',
                                backgroundColor: '#061D1C',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 0.85,
                              }}
                            >
                              <Typography variant="subtitle2" fontWeight={800} noWrap sx={{ color: '#34D399' }}>
                                ☁️ {proj.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {hybrid.components.length} componentes · {(hybrid.wires || []).length} cables · {proj.boardType}
                              </Typography>
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                onClick={() => handleLoadCloudProject(proj)}
                                sx={{ alignSelf: 'flex-start', fontWeight: 800 }}
                              >
                                Abrir desde Nube
                              </Button>
                            </Paper>
                          </Grid>
                        );
                      })}
                  </Grid>
                </Box>
              )}

              {savedPractices.length === 0 &&
              projects.filter((p) => Boolean((p.schematicData as { hybridCircuit?: unknown } | null)?.hybridCircuit)).length === 0 ? (
                <Alert severity="info">
                  Aún no tienes diseños en la nube. Arma un circuito y pulsa <strong>Guardar ▾ → ☁️ Guardar en la Nube</strong> o carga un archivo local <strong>.magia.json</strong>.
                </Alert>
              ) : savedPractices.length > 0 ? (
                <Box>
                  <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4', display: 'block', mb: 0.75 }}>
                    💾 Caché Sincronizada de Mis Diseños ({savedPractices.length})
                  </Typography>
                  <Grid container spacing={1.5}>
                    {savedPractices.map((item) => (
                      <Grid item xs={12} sm={6} key={item.id}>
                        <Paper
                          sx={{
                            p: 1.5,
                            borderRadius: 2.5,
                            border: '1px solid rgba(0, 245, 212, 0.24)',
                            backgroundColor: '#071B20',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 1,
                          }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="subtitle2" fontWeight={800} noWrap>
                              {item.name}
                            </Typography>
                            <IconButton size="small" color="error" onClick={() => handleDeleteSavedPractice(item.id)}>
                              <DeleteOutlineRoundedIcon fontSize="small" />
                            </IconButton>
                          </Box>
                          <Typography variant="caption" color="text.secondary">
                            {item.components.length} componentes · {item.wires.length} cables ·{' '}
                            {new Date(item.updatedAt).toLocaleDateString()}
                          </Typography>
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            onClick={() => {
                              handleLoadSavedPractice(item);
                              setOpenSchematicModalOpen(false);
                            }}
                            sx={{ alignSelf: 'flex-start', fontWeight: 800 }}
                          >
                            Abrir Diseño
                          </Button>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              ) : null}
            </Box>
          ) : (
            <Grid container spacing={1.75}>
              {EXAMPLE_SCHEMATICS.filter((ex) => ex.category === openSchematicTab).map((ex) => {
                const catMeta = EXAMPLE_SCHEMATIC_CATEGORIES[ex.category];
                return (
                  <Grid item xs={12} sm={6} key={ex.id}>
                    <Paper
                      sx={{
                        p: 2,
                        height: '100%',
                        borderRadius: 2.5,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderLeft: `4px solid ${catMeta.color}`,
                        backgroundColor: '#071B20',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 1.25,
                      }}
                    >
                      <Box>
                        <Chip
                          size="small"
                          label={ex.familyBadge}
                          sx={{
                            mb: 0.75,
                            height: 20,
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: `${catMeta.color}22`,
                            color: catMeta.color,
                          }}
                        />
                        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                          {ex.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.45 }}>
                          {ex.subtitle}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 0.5 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700}>
                          {ex.components.length} comp. · {ex.wires.length} cables
                        </Typography>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          onClick={() => handleLoadExampleSchematic(ex)}
                          sx={{ fontWeight: 800 }}
                        >
                          Abrir en Lienzo
                        </Button>
                      </Box>
                    </Paper>
                  </Grid>
                );
              })}
            </Grid>
          )}
        </DialogContent>
        <DialogActions sx={{ backgroundColor: '#04171A', borderTop: '1px solid rgba(0,245,212,0.18)' }}>
          <Button onClick={() => setOpenSchematicModalOpen(false)}>Cerrar</Button>
        </DialogActions>
      </Dialog>

      {/* MENÚ EXPORTACIÓN IMAGEN VECTORIAL / PNG EN VISTA ESQUEMÁTICO KICAD */}
      <Menu
        anchorEl={kicadImageMenuAnchor}
        open={Boolean(kicadImageMenuAnchor)}
        onClose={() => setKicadImageMenuAnchor(null)}
      >
        <MenuItem onClick={() => handleExportMainKiCadImage('svg')}>
          📐 Descargar Plano Vectorial Limpio (.svg)
        </MenuItem>
        <MenuItem onClick={() => handleExportMainKiCadImage('png')}>
          🖼️ Descargar Imagen Alta Resolución 2x (.png)
        </MenuItem>
      </Menu>

      {/* MODAL EDICIÓN DEL CAJETÍN TÉCNICO (TITLE BLOCK) DE LA VISTA ESQUEMÁTICA INTEGRADA */}
      <KiCadTitleBlockDialog
        open={kicadTitleBlockDialogOpen}
        draft={kicadTitleBlockDraft}
        onChange={setKicadTitleBlockDraft}
        onClose={() => setKicadTitleBlockDialogOpen(false)}
        onSave={() => {
          const saved = saveKiCadTitleBlock(kicadProjectKey, kicadTitleBlockDraft);
          setKicadTitleBlock(saved);
          setKicadTitleBlockDialogOpen(false);
          setToastMsg('✏️ Cajetín técnico actualizado y guardado.');
        }}
      />

      {/* MENÚ EXPORTACIÓN DIRECTA KICAD 7/8 (.kicad_sch / .net / BOM .csv) */}
      <Menu
        anchorEl={kicadExportMenuAnchor}
        open={Boolean(kicadExportMenuAnchor)}
        onClose={() => setKicadExportMenuAnchor(null)}
      >
        <MenuItem onClick={() => handleDirectKiCadDownload('kicad_sch')}>
          🔌 Descargar Esquemático KiCad 7/8 (.kicad_sch)
        </MenuItem>
        <MenuItem onClick={() => handleDirectKiCadDownload('net')}>
          🕸️ Descargar Netlist KiCad (.net)
        </MenuItem>
        <MenuItem onClick={() => handleDirectKiCadDownload('bom_csv')}>
          📋 Descargar Lista de Materiales BOM (.csv)
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            setKicadExportMenuAnchor(null);
            handleOpenOrFocusKiCadModal();
          }}
        >
          📐 Abrir Visor Esquemático Interactivo + ERC
        </MenuItem>
      </Menu>

      {/* VENTANA FLOTANTE INTERACTIVA DE ESQUEMÁTICO TÉCNICO TIPO KICAD */}
      <KiCadSchematicModal
        open={kicadModalOpen}
        onClose={() => setKicadModalOpen(false)}
        components={components}
        wires={wires}
        catalogMap={catalogMap}
        projectId={practiceLessonId || activeProjectId || undefined}
        projectName={practiceSpec?.title || activeProject?.name || `Esquematico_${boardProfile.shortName}`}
        boardName={boardProfile.name}
        authorName={user?.name || user?.email || undefined}
        zIndex={kicadModalZ}
        onFocus={handleFocusKiCadModal}
        onNotify={(msg) => setToastMsg(msg)}
      />

      {/* MODAL CREADOR / EDITOR VISUAL DE COMPONENTES E IMPORTADOR DE LIBRERÍAS */}
      <ComponentCreatorModal
        open={componentCreatorState.open}
        initialTab={componentCreatorState.tab}
        userComponents={userCustomComponents}
        onClose={() => setComponentCreatorState((prev) => ({ ...prev, open: false }))}
        onChangeUserComponents={(nextList, feedback) => {
          setUserCustomComponents(nextList);
          saveUserCustomComponents(nextList);
          setToastMsg(feedback);
        }}
      />

      {/* MODAL ADMINISTRADOR DE LIBRERÍAS DE COMPONENTES */}
      {user?.role === 'admin' && (
        <AdminLibraryManagerDialog
          open={adminLibModalOpen}
          onClose={() => setAdminLibModalOpen(false)}
          customComponents={customLibComponents}
          onSaved={(nextList) => setCustomLibComponents(nextList)}
        />
      )}

      {/* SONDA RÁPIDA DE VOLTAJE Y LÓGICA AL PASAR EL CURSOR (MODO SIMULACIÓN) */}
      {hoverProbe && (workbenchMode === 'simulate' || running) && (
        <Paper
          elevation={8}
          sx={{
            position: 'fixed',
            left: Math.min(typeof window !== 'undefined' ? window.innerWidth - 220 : 1000, hoverProbe.x + 14),
            top: Math.max(12, hoverProbe.y - 44),
            zIndex: 1600,
            pointerEvents: 'none',
            px: 1.25,
            py: 0.6,
            borderRadius: 2,
            backgroundColor: 'rgba(2, 16, 22, 0.94)',
            border: `1px solid ${hoverProbe.voltage >= 1.8 ? '#00F5D4' : '#64748B'}`,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <Box>
            <Typography variant="caption" sx={{ display: 'block', color: '#94A3B8', fontSize: '0.66rem', lineHeight: 1.1 }}>
              {hoverProbe.label}
            </Typography>
            <Typography variant="caption" fontWeight={900} sx={{ fontFamily: 'monospace', color: '#F8FAFC', fontSize: '0.78rem' }}>
              {hoverProbe.voltage.toFixed(2)} V ·{' '}
              <span style={{ color: hoverProbe.voltage >= 1.8 ? '#00F5D4' : '#22C55E' }}>
                {hoverProbe.voltage >= 1.8 ? 'HIGH (1)' : 'LOW (0)'}
              </span>
            </Typography>
          </Box>
        </Paper>
      )}

      {/* INSPECTOR CONTEXTUAL FLOTANTE + MENÚ EDA (CLIC DERECHO EN AMBOS LIENZOS) */}
      <Menu
        open={Boolean(contextMenu)}
        onClose={() => setContextMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={
          contextMenu ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined
        }
        PaperProps={{
          sx: {
            backgroundColor: '#0F172A',
            border: '1px solid rgba(71, 85, 105, 0.92)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.78)',
            width: contextMenu?.targetType === 'component' ? 326 : undefined,
            minWidth: contextMenu?.targetType === 'component' ? 326 : 215,
            maxHeight: contextMenu?.targetType === 'component' ? 'min(84vh, 600px)' : undefined,
            overflowY: 'auto',
            color: '#E2E8F0',
          },
        }}
      >
        {contextMenu?.targetType === 'canvas' ? (
          <MenuItem
            disabled={!clipboard || clipboard.components.length === 0}
            onClick={() => {
              const targetPt = contextMenu.canvasPt;
              setContextMenu(null);
              handlePasteClipboard(clipboard, targetPt);
            }}
            sx={{ gap: 1, fontSize: '0.82rem', fontWeight: 700 }}
          >
            <ContentPasteRoundedIcon sx={{ fontSize: 16, color: '#00F5D4' }} />
            📌 Pegar aquí (Ctrl+V)
          </MenuItem>
        ) : contextMenu?.targetType === 'wire' ? (
          <Box>
            {contextMenu.wireId && (
              <Box sx={{ px: 1.5, pt: 0.75, pb: 1 }}>
                <Typography variant="caption" fontWeight={800} sx={{ color: '#94A3B8', display: 'block', mb: 0.6 }}>
                  Color del cable
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.65, flexWrap: 'wrap' }}>
                  {WIRE_COLOR_PALETTE.map((c) => (
                    <Tooltip key={c.hex} title={c.name} arrow>
                      <Box
                        onClick={() => {
                          if (contextMenu.wireId) {
                            handleChangeWireColor(contextMenu.wireId, c.hex);
                          }
                          setContextMenu(null);
                        }}
                        sx={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          backgroundColor: c.hex,
                          cursor: 'pointer',
                          border: '1.5px solid rgba(255,255,255,0.45)',
                          '&:hover': { transform: 'scale(1.18)' },
                        }}
                      />
                    </Tooltip>
                  ))}
                </Box>
                <Divider sx={{ borderColor: 'rgba(51, 65, 85, 0.8)', mt: 1 }} />
              </Box>
            )}
            <MenuItem
              onClick={() => {
                setContextMenu(null);
                handleDeleteSelected();
              }}
              sx={{ gap: 1, color: '#F87171', fontSize: '0.82rem', fontWeight: 700 }}
            >
              <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />
              🗑️ Quitar Cable (Supr)
            </MenuItem>
          </Box>
        ) : (
          <Box>
            {contextMenu?.compId && (() => {
              const targetComp = components.find((c) => c.instanceId === contextMenu.compId);
              const targetDef = targetComp ? catalogMap.get(targetComp.defId) || null : null;
              if (!targetComp || !targetDef) return null;

              const supportsStrictLogicV = isLogicVoltageSelectableDef(targetDef);
              const currentLogicV: McuLogicVoltage =
                Math.abs(Number(targetComp.params.voltageV ?? targetDef.defaultParams.voltageV ?? 3.3) - 5) <
                Math.abs(Number(targetComp.params.voltageV ?? targetDef.defaultParams.voltageV ?? 3.3) - 3.3)
                  ? 5
                  : 3.3;

              const isDcSupply =
                targetDef.symbolType === 'battery' || targetDef.symbolType === 'dc_source';
              const isLed = targetDef.symbolType === 'led';
              const LED_COLOR_OPTIONS = [
                { name: 'Rojo', hex: '#EF4444', vf: 2.0 },
                { name: 'Verde', hex: '#22C55E', vf: 2.2 },
                { name: 'Azul', hex: '#3B82F6', vf: 3.1 },
                { name: 'Amarillo', hex: '#EAB308', vf: 2.1 },
                { name: 'Blanco', hex: '#F8FAFC', vf: 3.2 },
              ];

              const units =
                ctxPassiveKind === 'resistor'
                  ? (['Ω', 'kΩ', 'MΩ'] as ResistorUnit[])
                  : ctxPassiveKind === 'capacitor'
                    ? (['pF', 'nF', 'µF', 'mF'] as CapacitorUnit[])
                    : (['nH', 'µH', 'mH', 'H'] as InductorUnit[]);
              const presets =
                ctxPassiveKind === 'resistor'
                  ? RESISTOR_QUICK_PRESETS
                  : ctxPassiveKind === 'capacitor'
                    ? CAPACITOR_QUICK_PRESETS
                    : INDUCTOR_QUICK_PRESETS;
              const previewNum = Number(ctxPassiveValue);
              const previewOhms =
                ctxPassiveKind === 'resistor' && Number.isFinite(previewNum) && previewNum > 0
                  ? ctxPassiveUnit === 'MΩ'
                    ? previewNum * 1_000_000
                    : ctxPassiveUnit === 'kΩ'
                      ? previewNum * 1_000
                      : previewNum
                  : Number(targetComp.params.resistanceOhm ?? 330);
              const eiaPreview =
                ctxPassiveKind === 'resistor' && targetDef.symbolType === 'resistor'
                  ? computeResistorEiaBands(previewOhms)
                  : null;

              const commitContextPassive = () => {
                if (!ctxPassiveKind) return;
                const num = Number(ctxPassiveValue);
                if (!Number.isFinite(num) || num <= 0) return;
                handleApplyPassiveValue(targetComp.instanceId, ctxPassiveKind, num, ctxPassiveUnit);
              };

              return (
                <Box
                  onKeyDown={(e) => {
                    if (e.key !== 'Escape') e.stopPropagation();
                  }}
                  sx={{ px: 1.5, pt: 1, pb: 1.15, display: 'flex', flexDirection: 'column', gap: 1 }}
                >
                  {/* Encabezado del Inspector Contextual */}
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.75 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="caption" fontWeight={900} noWrap sx={{ color: '#00F5D4', display: 'block', fontSize: '0.74rem' }}>
                        {targetDef.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontFamily: 'monospace', fontSize: '0.66rem' }}>
                        {targetComp.label} · {targetComp.rotation}° · {canvasViewMode === 'kicad' ? 'Esquemático' : 'Simulador'}
                      </Typography>
                    </Box>
                    <IconButton size="small" onClick={() => setContextMenu(null)} sx={{ color: '#94A3B8', p: 0.25 }}>
                      <CloseRoundedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Box>

                  {/* Campos comunes de identificación y etiquetas */}
                  <Box sx={{ display: 'flex', gap: 0.75 }}>
                    <TextField
                      size="small"
                      label="Referencia"
                      value={targetComp.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setComponents((prev) =>
                          prev.map((c) => (c.instanceId === targetComp.instanceId ? { ...c, label: val } : c)),
                        );
                        setSyncStatus('modified');
                      }}
                      sx={{ width: 96, '& input': { py: 0.6, fontFamily: 'monospace', fontWeight: 800, fontSize: '0.76rem' } }}
                    />
                    <TextField
                      size="small"
                      label="Valor / Código"
                      placeholder={formatComponentValue(targetComp, targetDef)}
                      value={targetComp.labelMeta?.customValue ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setComponents((prev) =>
                          prev.map((c) =>
                            c.instanceId === targetComp.instanceId
                              ? { ...c, labelMeta: { ...c.labelMeta, customValue: val || undefined } }
                              : c,
                          ),
                        );
                        setSyncStatus('modified');
                      }}
                      sx={{ flex: 1, '& input': { py: 0.6, fontSize: '0.76rem' } }}
                    />
                  </Box>

                  <TextField
                    size="small"
                    label="Nombre personalizado"
                    placeholder={targetDef.name}
                    value={targetComp.labelMeta?.customName ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setComponents((prev) =>
                        prev.map((c) =>
                          c.instanceId === targetComp.instanceId
                            ? {
                                ...c,
                                labelMeta: {
                                  ...c.labelMeta,
                                  customName: val || undefined,
                                  showName: val.trim().length > 0 ? true : c.labelMeta?.showName,
                                },
                              }
                            : c,
                        ),
                      );
                      setSyncStatus('modified');
                    }}
                    sx={{ '& input': { py: 0.6, fontSize: '0.76rem' } }}
                  />

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.45, flexWrap: 'wrap' }}>
                    <Chip
                      size="small"
                      clickable
                      label="Ref"
                      color={targetComp.labelMeta?.showReference !== false ? 'primary' : 'default'}
                      variant={targetComp.labelMeta?.showReference !== false ? 'filled' : 'outlined'}
                      onClick={() => {
                        recordHistoryBeforeChange();
                        setComponents((prev) =>
                          prev.map((c) =>
                            c.instanceId === targetComp.instanceId
                              ? { ...c, labelMeta: { ...c.labelMeta, showReference: c.labelMeta?.showReference === false } }
                              : c,
                          ),
                        );
                      }}
                      sx={{ height: 21, fontSize: '0.65rem' }}
                    />
                    <Chip
                      size="small"
                      clickable
                      label="Valor"
                      color={targetComp.labelMeta?.showValue !== false ? 'primary' : 'default'}
                      variant={targetComp.labelMeta?.showValue !== false ? 'filled' : 'outlined'}
                      onClick={() => {
                        recordHistoryBeforeChange();
                        setComponents((prev) =>
                          prev.map((c) =>
                            c.instanceId === targetComp.instanceId
                              ? { ...c, labelMeta: { ...c.labelMeta, showValue: c.labelMeta?.showValue === false } }
                              : c,
                          ),
                        );
                      }}
                      sx={{ height: 21, fontSize: '0.65rem' }}
                    />
                    <Chip
                      size="small"
                      clickable
                      label="Nombre"
                      color={Boolean(targetComp.labelMeta?.showName) ? 'primary' : 'default'}
                      variant={Boolean(targetComp.labelMeta?.showName) ? 'filled' : 'outlined'}
                      onClick={() => {
                        recordHistoryBeforeChange();
                        setComponents((prev) =>
                          prev.map((c) =>
                            c.instanceId === targetComp.instanceId
                              ? { ...c, labelMeta: { ...c.labelMeta, showName: !Boolean(c.labelMeta?.showName) } }
                              : c,
                          ),
                        );
                      }}
                      sx={{ height: 21, fontSize: '0.65rem' }}
                    />
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => {
                        recordHistoryBeforeChange();
                        setComponents((prev) => resetComponentLabelOffsets(prev, targetComp.instanceId));
                        setToastMsg('↺ Etiquetas centradas sobre el símbolo.');
                      }}
                      sx={{ ml: 'auto', fontSize: '0.65rem', minWidth: 0, px: 0.6, py: 0.15, textTransform: 'none', color: '#38BDF8' }}
                    >
                      ↺ Centrar Etiquetas
                    </Button>
                  </Box>

                  {/* SELECTOR ESTRICTO 3.3V / 5V PARA MICROCONTROLADORES Y MÓDULOS LÓGICOS */}
                  {supportsStrictLogicV && (
                    <Box
                      sx={{
                        p: 1,
                        borderRadius: 1.5,
                        backgroundColor: 'rgba(2, 12, 16, 0.75)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.65,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Typography variant="caption" fontWeight={800} sx={{ color: '#38BDF8', fontSize: '0.7rem' }}>
                          ⚡ Voltaje Lógico / Operación
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#FDE68A', fontFamily: 'monospace', fontWeight: 800, fontSize: '0.68rem' }}>
                          HIGH = {currentLogicV.toFixed(1)} V
                        </Typography>
                      </Box>
                      <ToggleButtonGroup
                        size="small"
                        exclusive
                        fullWidth
                        value={currentLogicV}
                        onChange={(_, nextV: McuLogicVoltage | null) => {
                          if (nextV !== 3.3 && nextV !== 5) return;
                          recordHistoryBeforeChange();
                          setComponents((prev) => setMcuLogicVoltage(prev, targetComp.instanceId, nextV));
                          setSyncStatus('modified');
                          setToastMsg(`⚡ ${targetComp.label}: Voltaje lógico ajustado a ${nextV} V.`);
                        }}
                      >
                        <ToggleButton
                          value={3.3}
                          sx={{
                            py: 0.45,
                            fontSize: '0.75rem',
                            fontWeight: 900,
                            fontFamily: 'monospace',
                            color: '#CBD5E1',
                            borderColor: 'rgba(71, 85, 105, 0.8)',
                            '&.Mui-selected': {
                              backgroundColor: 'rgba(0, 245, 212, 0.2)',
                              color: '#00F5D4',
                              borderColor: '#00F5D4',
                            },
                          }}
                        >
                          3.3 V
                        </ToggleButton>
                        <ToggleButton
                          value={5}
                          sx={{
                            py: 0.45,
                            fontSize: '0.75rem',
                            fontWeight: 900,
                            fontFamily: 'monospace',
                            color: '#CBD5E1',
                            borderColor: 'rgba(71, 85, 105, 0.8)',
                            '&.Mui-selected': {
                              backgroundColor: 'rgba(245, 158, 11, 0.22)',
                              color: '#FBBF24',
                              borderColor: '#F59E0B',
                            },
                          }}
                        >
                          5 V
                        </ToggleButton>
                      </ToggleButtonGroup>
                    </Box>
                  )}

                  {/* PASIVOS (R / POT / C / L): VALOR + UNIDAD + BANDAS EIA + PRESETS */}
                  {ctxPassiveKind && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                        <Typography variant="caption" fontWeight={800} sx={{ color: '#00F5D4', fontFamily: 'monospace' }}>
                          ⚡ {ctxPassiveKind === 'resistor' ? 'Resistencia' : ctxPassiveKind === 'capacitor' ? 'Capacitancia' : 'Inductancia'}
                        </Typography>
                        {eiaPreview && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.35 }}>
                            {eiaPreview.bands.map((hex, i) => (
                              <Box
                                key={i}
                                title={eiaPreview.bandNames[i]}
                                sx={{
                                  width: 10,
                                  height: 14,
                                  borderRadius: 0.4,
                                  backgroundColor: hex,
                                  border: '1px solid rgba(255,255,255,0.45)',
                                }}
                              />
                            ))}
                          </Box>
                        )}
                      </Box>

                      <Box sx={{ display: 'flex', gap: 0.65, alignItems: 'center' }}>
                        <TextField
                          size="small"
                          autoFocus
                          type="number"
                          label="Valor"
                          value={ctxPassiveValue}
                          onChange={(e) => setCtxPassiveValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitContextPassive();
                            }
                          }}
                          sx={{ flex: 1, '& input': { py: 0.65, fontFamily: 'monospace', fontWeight: 700 } }}
                        />
                        <FormControl size="small" sx={{ width: 76 }}>
                          <Select
                            value={ctxPassiveUnit}
                            onChange={(e) =>
                              setCtxPassiveUnit(e.target.value as ResistorUnit | CapacitorUnit | InductorUnit)
                            }
                            sx={{ '& .MuiSelect-select': { py: 0.65, fontWeight: 800, fontFamily: 'monospace' } }}
                          >
                            {units.map((u) => (
                              <MenuItem key={u} value={u}>
                                {u}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          onClick={commitContextPassive}
                          sx={{ minWidth: 0, px: 1, py: 0.6, fontWeight: 800, fontSize: '0.7rem', textTransform: 'none' }}
                        >
                          Aplicar
                        </Button>
                      </Box>

                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.4 }}>
                        {presets.map((pr) => (
                          <Chip
                            key={pr.label}
                            size="small"
                            clickable
                            label={pr.label}
                            onClick={() => {
                              handleApplyPassiveValue(targetComp.instanceId, ctxPassiveKind, pr.value, pr.unit);
                              setCtxPassiveValue(String(pr.value));
                              setCtxPassiveUnit(pr.unit);
                            }}
                            sx={{
                              height: 21,
                              fontSize: '0.66rem',
                              fontFamily: 'monospace',
                              fontWeight: 800,
                              color: '#FDE68A',
                              backgroundColor: 'rgba(30, 41, 59, 0.9)',
                              border: '1px solid rgba(100, 116, 139, 0.6)',
                              '&:hover': { backgroundColor: 'rgba(0, 245, 212, 0.18)', color: '#00F5D4', borderColor: '#00F5D4' },
                            }}
                          />
                        ))}
                      </Box>

                      {'wiperPct' in targetComp.params && (
                        <Box sx={{ pt: 0.25 }}>
                          <Typography variant="caption" fontWeight={700} sx={{ color: '#CBD5E1' }}>
                            Cursor Potenciómetro: {Number(targetComp.params.wiperPct ?? 50)}%
                          </Typography>
                          <Slider
                            size="small"
                            min={0}
                            max={100}
                            value={Number(targetComp.params.wiperPct ?? 50)}
                            onChange={(_, v) => handleUpdateCompParams(targetComp.instanceId, { wiperPct: v as number })}
                          />
                        </Box>
                      )}
                    </Box>
                  )}

                  {/* BATERÍAS Y FUENTES DC: VOLTAJE EDITABLE + PRESETS */}
                  {isDcSupply && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.65 }}>
                      <TextField
                        size="small"
                        type="number"
                        label="Voltaje DC (V)"
                        value={Number(targetComp.params.voltageV ?? targetDef.defaultParams.voltageV ?? 9)}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0.1 && v <= 48) {
                            handleUpdateCompParams(targetComp.instanceId, { voltageV: v });
                          }
                        }}
                        inputProps={{ step: 0.1, min: 0.1, max: 48 }}
                        sx={{ '& input': { py: 0.65, fontFamily: 'monospace', fontWeight: 800 } }}
                      />
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.45 }}>
                        {[1.5, 3.3, 5, 9, 12].map((v) => {
                          const active = Number(targetComp.params.voltageV ?? targetDef.defaultParams.voltageV ?? 9) === v;
                          return (
                            <Chip
                              key={v}
                              size="small"
                              clickable
                              label={`${v} V`}
                              onClick={() => handleUpdateCompParams(targetComp.instanceId, { voltageV: v })}
                              sx={{
                                height: 22,
                                fontSize: '0.67rem',
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                color: active ? '#031215' : '#FDE68A',
                                backgroundColor: active ? '#00F5D4' : 'rgba(30, 41, 59, 0.9)',
                                border: `1px solid ${active ? '#00F5D4' : 'rgba(100, 116, 139, 0.6)'}`,
                              }}
                            />
                          );
                        })}
                      </Box>
                    </Box>
                  )}

                  {/* POWER RAIL GLOBAL (VCC, +3.3V, +5V, +12V) */}
                  {targetDef.symbolType === 'power_rail' && (
                    <FormControl size="small" fullWidth>
                      <InputLabel>Red Power Global</InputLabel>
                      <Select
                        label="Red Power Global"
                        value={String(targetComp.params.powerNet ?? targetDef.defaultParams.powerNet ?? 'VCC')}
                        onChange={(e) => {
                          const nextNet = String(e.target.value);
                          const presetV = nextNet === '+3.3V' ? 3.3 : nextNet === '+12V' ? 12 : 5;
                          handleUpdateCompParams(targetComp.instanceId, {
                            powerNet: nextNet,
                            voltageV: presetV,
                          });
                        }}
                      >
                        {['VCC', '+3.3V', '+5V', '+12V'].map((netOpt) => (
                          <MenuItem key={netOpt} value={netOpt}>
                            {netOpt} (Red global automática)
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  {/* LEDs: SELECTOR DE COLOR DE EMISIÓN */}
                  {isLed && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.55 }}>
                      <Typography variant="caption" fontWeight={800} sx={{ color: '#CBD5E1', fontSize: '0.7rem' }}>
                        💡 Color de emisión LED
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {LED_COLOR_OPTIONS.map((opt) => {
                          const currentCol = String(targetComp.params.color || targetDef.accentColor).toUpperCase();
                          const active = currentCol === opt.hex.toUpperCase();
                          return (
                            <Chip
                              key={opt.name}
                              size="small"
                              clickable
                              label={opt.name}
                              icon={
                                <Box
                                  sx={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: '50%',
                                    backgroundColor: opt.hex,
                                    border: '1px solid rgba(255,255,255,0.6)',
                                    ml: 0.5,
                                  }}
                                />
                              }
                              onClick={() =>
                                handleUpdateCompParams(targetComp.instanceId, {
                                  color: opt.hex,
                                  vf: opt.vf,
                                })
                              }
                              sx={{
                                height: 23,
                                fontSize: '0.67rem',
                                fontWeight: 800,
                                color: active ? '#F8FAFC' : '#CBD5E1',
                                backgroundColor: active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(30, 41, 59, 0.9)',
                                border: `1px solid ${active ? opt.hex : 'rgba(100, 116, 139, 0.55)'}`,
                              }}
                            />
                          );
                        })}
                      </Box>
                    </Box>
                  )}

                  {/* FRECUENCIA (NE555 / GENERADOR DE SEÑALES) */}
                  {'freqHz' in targetComp.params && (
                    <TextField
                      size="small"
                      type="number"
                      label="Frecuencia (Hz)"
                      value={Number(targetComp.params.freqHz ?? 2)}
                      onChange={(e) =>
                        handleUpdateCompParams(targetComp.instanceId, {
                          freqHz: Math.max(0.5, Math.min(100000, Number(e.target.value) || 1)),
                        })
                      }
                      sx={{ '& input': { py: 0.65, fontFamily: 'monospace' } }}
                    />
                  )}

                  {/* POLARIDAD COMÚN (DISPLAY 7-SEG / LED RGB) */}
                  {'commonType' in targetComp.params && (
                    <FormControl size="small" fullWidth>
                      <InputLabel>Polaridad Común</InputLabel>
                      <Select
                        label="Polaridad Común"
                        value={String(targetComp.params.commonType || 'cathode')}
                        onChange={(e) =>
                          handleUpdateCompParams(targetComp.instanceId, { commonType: String(e.target.value) })
                        }
                      >
                        <MenuItem value="anode">Ánodo Común (Activo en LOW)</MenuItem>
                        <MenuItem value="cathode">Cátodo Común (Activo en HIGH)</MenuItem>
                      </Select>
                    </FormControl>
                  )}

                  {/* INSTRUMENTOS VIRTUALES: ABRIR PANEL INTERACTIVO */}
                  {targetDef.category === 'INSTRUMENTS' && (
                    <Button
                      variant="contained"
                      color="secondary"
                      size="small"
                      startIcon={<ScienceRoundedIcon />}
                      onClick={() => {
                        setContextMenu(null);
                        openOrFocusInstrument(targetComp.instanceId);
                      }}
                      sx={{ fontWeight: 800, textTransform: 'none' }}
                    >
                      Abrir Panel Interactivo
                    </Button>
                  )}

                  <Divider sx={{ borderColor: 'rgba(51, 65, 85, 0.85)', mt: 0.25 }} />
                </Box>
              );
            })()}
            <MenuItem
              onClick={() => {
                setContextMenu(null);
                handleCopySelection();
              }}
              sx={{ gap: 1, fontSize: '0.8rem', fontWeight: 600, py: 0.6 }}
            >
              <ContentCopyRoundedIcon sx={{ fontSize: 15, color: '#94A3B8' }} />
              📋 Copiar (Ctrl+C)
            </MenuItem>
            <MenuItem
              disabled={!clipboard || clipboard.components.length === 0}
              onClick={() => {
                setContextMenu(null);
                handlePasteClipboard();
              }}
              sx={{ gap: 1, fontSize: '0.8rem', fontWeight: 600, py: 0.6 }}
            >
              <ContentPasteRoundedIcon sx={{ fontSize: 15, color: '#94A3B8' }} />
              📌 Pegar (Ctrl+V)
            </MenuItem>
            <MenuItem
              onClick={() => {
                setContextMenu(null);
                handleRotateSelected();
              }}
              sx={{ gap: 1, fontSize: '0.8rem', fontWeight: 600, py: 0.6 }}
            >
              <RotateRightRoundedIcon sx={{ fontSize: 15, color: '#94A3B8' }} />
              ↻ Rotar 90° (R)
            </MenuItem>
            <MenuItem
              onClick={() => {
                setContextMenu(null);
                handleDuplicateSelection();
              }}
              sx={{ gap: 1, fontSize: '0.8rem', fontWeight: 600, py: 0.6 }}
            >
              <ContentCopyRoundedIcon sx={{ fontSize: 15, color: '#38BDF8' }} />
              ✨ Duplicar (Ctrl+D)
            </MenuItem>
            <Divider sx={{ borderColor: 'rgba(51, 65, 85, 0.8)' }} />
            <MenuItem
              onClick={() => {
                setContextMenu(null);
                handleDeleteSelected();
              }}
              sx={{ gap: 1, color: '#F87171', fontSize: '0.8rem', fontWeight: 700, py: 0.6 }}
            >
              <DeleteOutlineRoundedIcon sx={{ fontSize: 15 }} />
              🗑️ Quitar (Supr)
            </MenuItem>
          </Box>
        )}
      </Menu>

      <Snackbar
        open={Boolean(toastMsg)}
        autoHideDuration={3500}
        onClose={() => setToastMsg('')}
        message={toastMsg}
      />
    </DashboardLayout>
  );
};
