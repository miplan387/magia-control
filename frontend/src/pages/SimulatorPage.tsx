import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import SmartToyRoundedIcon from '@mui/icons-material/SmartToyRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { useIdeWorkspace } from '../context/IdeWorkspaceContext';
import { BOARD_PROFILE_LIST, findBoardPin } from '../lib/boardProfiles';
import type { BoardProfile, BoardProfileId } from '../lib/boardProfiles';
import {
  extractSchematicConnections,
  stripMetaFromBlocksData,
} from '../lib/projectSync';

const DEFAULT_VELXIO_URL = import.meta.env.VITE_VELXIO_URL || 'http://localhost:8085';

// =============================================================================
// INTÉRPRETE SEGURO 100% CLIENTE (SIN eval / new Function) PARA BLOQUES Y CÓDIGO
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
      const pyLed = line.match(/led_builtin\.value\(([01])\)/);
      if (pyLed) {
        usesBuiltinLed = true;
        const rawHigh = pyLed[1] === '1';
        target.push({ kind: 'led_builtin', high: profile.ledActiveLow ? !rawHigh : rawHigh });
      }
      const dly = line.match(/(?:delay|time\.sleep_ms)\(\s*(?:int\()?(\d+)/);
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
  profile: BoardProfile,
  sensors: SensorInputsRef,
  vars: Map<string, number | string>,
  skipSetup = false,
): ParsedProgram {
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

export const SimulatorPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    projects,
    activeProjectId,
    activeProject,
    boardProfileId,
    boardProfile,
    blocksData,
    generatedCode,
    schematicData,
    assistantMode,
    setAssistantMode,
    setBoardProfileId,
    selectProject,
  } = useIdeWorkspace();

  const [simMode, setSimMode] = useState<'interactive' | 'velxio'>('interactive');
  const [running, setRunning] = useState(false);
  const [builtinLedOn, setBuiltinLedOn] = useState(false);
  const [pinStates, setPinStates] = useState<Record<string, { high: boolean; pwm: number }>>({});
  const [servoAngles, setServoAngles] = useState<Record<string, number>>({});
  const [buzzerFreq, setBuzzerFreq] = useState<number>(0);
  const [oledLines, setOledLines] = useState<Array<{ text: string; x: number; y: number }>>([]);
  const [oscHistory, setOscHistory] = useState<number[]>(() => Array(24).fill(0));
  const [cycleCount, setCycleCount] = useState(0);
  const [lastDelayMs, setLastDelayMs] = useState(500);
  const [serialLog, setSerialLog] = useState<string[]>([
    '[Simulador MagIA-Control] Listo. Pulsa "Play" para ejecutar tu código paso a paso.',
  ]);

  // Sensores virtuales interactivos
  const [distanceCm, setDistanceCm] = useState(35);
  const [tempC, setTempC] = useState(26);
  const [humidityPct, setHumidityPct] = useState(58);
  const [ldrVal, setLdrVal] = useState(512);
  const [potVal, setPotVal] = useState(1024);
  const [pirActive, setPirActive] = useState(false);
  const [buttonPressed, setButtonPressed] = useState(false);

  // Iframe Velxio / Wokwi
  const [iframeUrl, setIframeUrl] = useState(DEFAULT_VELXIO_URL);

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
    sensorsRef.current = {
      distanceCm,
      tempC,
      humidityPct,
      ldrVal,
      potVal,
      pirActive,
      buttonPressed,
    };
  }, [distanceCm, tempC, humidityPct, ldrVal, potVal, pirActive, buttonPressed]);

  // Sincronizar ?projectId con el contexto compartido
  useEffect(() => {
    const qId = searchParams.get('projectId');
    if (qId && projects.some((p) => p.id === qId) && qId !== activeProjectId) {
      selectProject(qId);
    }
  }, [searchParams, projects, activeProjectId, selectProject]);

  const effectiveBlocks = blocksData ?? activeProject?.blocksData;
  const effectiveCode = generatedCode || activeProject?.codeData || '';
  const detectedPins = useMemo(
    () => extractSchematicConnections(schematicData || activeProject?.schematicData),
    [schematicData, activeProject?.schematicData],
  );

  // Analizar periféricos reales del programa actual (sin inventar D5/Servo si no se usan)
  const staticProgramPreview = useMemo(
    () =>
      buildProgramFromWorkspace(
        effectiveBlocks,
        effectiveCode,
        boardProfile,
        sensorsRef.current,
        new Map(),
      ),
    [effectiveBlocks, effectiveCode, boardProfile],
  );

  const builtinLedPinDef = useMemo(
    () => findBoardPin(boardProfile, boardProfile.ledBuiltinPin),
    [boardProfile],
  );
  const builtinLedFriendlyLabel = useMemo(() => {
    if (boardProfile.family === 'ESP8266') return `D4 (GPIO ${boardProfile.ledBuiltinPin})`;
    if (boardProfile.id === 'arduino_uno') return `D${boardProfile.ledBuiltinPin}`;
    if (boardProfile.id === 'stm32_bluepill') return boardProfile.ledBuiltinPin;
    return `GPIO ${boardProfile.ledBuiltinPin}`;
  }, [boardProfile]);

  // Motor de ejecución paso a paso respetando tiempos reales de delay(ms)
  const timerRef = useRef<number | null>(null);
  const varsRef = useRef<Map<string, number | string>>(new Map());
  const runTokenRef = useRef<number>(0);

  const pushOscSample = useCallback((level: number) => {
    setOscHistory((prev) => [...prev.slice(-23), level]);
  }, []);

  const appendSerial = useCallback((line: string) => {
    setSerialLog((prev) => [...prev.slice(-40), line]);
  }, []);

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
        case 'serial_begin':
          appendSerial(`[Serial ${op.baud} bps] Puerto inicializado en ${boardProfile.shortName}`);
          return 25;
        case 'serial_print':
          appendSerial(op.text);
          return 25;
        case 'led_builtin':
          setBuiltinLedOn(op.high);
          pushOscSample(op.high ? 1 : 0);
          return 20;
        case 'digital_write':
          setPinStates((prev) => ({
            ...prev,
            [op.pin]: { high: op.high, pwm: op.high ? 255 : 0 },
          }));
          pushOscSample(op.high ? 1 : 0);
          return 20;
        case 'pwm_write':
          setPinStates((prev) => ({
            ...prev,
            [op.pin]: { high: op.value > 0, pwm: op.value },
          }));
          pushOscSample(op.value / 255);
          return 20;
        case 'servo_write':
          setServoAngles((prev) => ({ ...prev, [op.pin]: op.angle }));
          return 30;
        case 'relay_write':
          setPinStates((prev) => ({
            ...prev,
            [op.pin]: { high: op.high, pwm: op.high ? 255 : 0 },
          }));
          pushOscSample(op.high ? 1 : 0);
          return 20;
        case 'buzzer_tone':
          setBuzzerFreq(op.freq);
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
          setLastDelayMs(op.ms);
          setBuzzerFreq(0);
          return op.ms;
      }
    },
    [appendSerial, boardProfile.shortName, pushOscSample],
  );

  useEffect(() => {
    if (!running) {
      stopTimer();
      return;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    varsRef.current = new Map();

    // Construir pasos iniciales (SETUP)
    const initialProgram = buildProgramFromWorkspace(
      effectiveBlocks,
      effectiveCode,
      boardProfile,
      sensorsRef.current,
      varsRef.current,
    );

    const runQueue = (ops: SimOp[], index: number, isSetup: boolean) => {
      if (runTokenRef.current !== token) return;

      if (index >= ops.length) {
        if (isSetup) {
          // Terminar Setup -> iniciar Loop evaluando sensores en vivo
          const freshLoop = buildProgramFromWorkspace(
            effectiveBlocks,
            effectiveCode,
            boardProfile,
            sensorsRef.current,
            varsRef.current,
            true,
          ).loopOps;
          if (freshLoop.length === 0) {
            appendSerial('[Simulador] Bucle loop() vacío.');
            setRunning(false);
            return;
          }
          setCycleCount((c) => c + 1);
          timerRef.current = window.setTimeout(() => runQueue(freshLoop, 0, false), 30);
        } else {
          // Siguiente iteración de loop() leyendo valores frescos de sensores virtuales
          const nextLoop = buildProgramFromWorkspace(
            effectiveBlocks,
            effectiveCode,
            boardProfile,
            sensorsRef.current,
            varsRef.current,
            true,
          ).loopOps;
          const hasDelay = nextLoop.some((o) => o.kind === 'delay');
          setCycleCount((c) => c + 1);
          timerRef.current = window.setTimeout(
            () => runQueue(nextLoop, 0, false),
            hasDelay ? 20 : 400,
          );
        }
        return;
      }

      const waitMs = executeSingleOp(ops[index]);
      timerRef.current = window.setTimeout(
        () => runQueue(ops, index + 1, isSetup),
        waitMs,
      );
    };

    appendSerial(`--- ▶ Ejecutando en ${boardProfile.name} ---`);
    if (initialProgram.setupOps.length > 0) {
      runQueue(initialProgram.setupOps, 0, true);
    } else {
      runQueue(initialProgram.loopOps, 0, false);
    }

    return () => {
      stopTimer();
    };
  }, [running, effectiveBlocks, effectiveCode, boardProfile, appendSerial, executeSingleOp, stopTimer]);

  const handleReset = () => {
    stopTimer();
    setRunning(false);
    setBuiltinLedOn(false);
    setPinStates({});
    setServoAngles({});
    setBuzzerFreq(0);
    setOledLines([]);
    setOscHistory(Array(24).fill(0));
    setCycleCount(0);
    setSerialLog([`[Simulador MagIA-Control] Reset completo (${boardProfile.shortName}).`]);
  };

  // Forma de onda real del osciloscopio a partir de oscHistory
  const buildOscPath = () => {
    const stepX = 360 / Math.max(1, oscHistory.length - 1);
    const yLow = 84;
    const yHigh = 20;
    let d = `M 10 ${yLow - oscHistory[0] * (yLow - yHigh)}`;
    for (let i = 1; i < oscHistory.length; i++) {
      const x = 10 + i * stepX;
      const prevY = yLow - oscHistory[i - 1] * (yLow - yHigh);
      const currY = yLow - oscHistory[i] * (yLow - yHigh);
      d += ` L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${currY.toFixed(1)}`;
    }
    return d;
  };

  const maxV = boardProfile.voltage === '5V' ? 5.0 : 3.3;
  const activeSignalLevel = oscHistory[oscHistory.length - 1] ?? 0;
  const voltageReading = running ? (activeSignalLevel * maxV).toFixed(2) : '0.00';

  const externalPeripherals = staticProgramPreview.externalPins;
  const showOledOnCanvas = staticProgramPreview.usesOled || Boolean(boardProfile.hasIntegratedOled);
  const usedSensors = staticProgramPreview.usedSensors;

  return (
    <DashboardLayout title="Simulador 3D y Laboratorio Virtual">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Barra superior de control + Selector de Placa + Asistente ON/OFF */}
        <Paper
          sx={{
            p: 2,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 215 }}>
              <InputLabel>Proyecto en Simulación</InputLabel>
              <Select
                value={activeProjectId}
                label="Proyecto en Simulación"
                onChange={(e) => {
                  handleReset();
                  selectProject(e.target.value);
                  setSearchParams({ projectId: e.target.value });
                }}
              >
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name} ({p.id === activeProjectId ? boardProfile.shortName : p.boardType})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 225 }}>
              <InputLabel>Placa Simulada</InputLabel>
              <Select
                value={boardProfileId}
                label="Placa Simulada"
                onChange={(e) => {
                  handleReset();
                  setBoardProfileId(e.target.value as BoardProfileId);
                }}
              >
                {BOARD_PROFILE_LIST.map((bp) => (
                  <MenuItem key={bp.id} value={bp.id}>
                    {bp.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Chip
              label={running ? `EN EJECUCIÓN · Ciclo #${cycleCount}` : 'EN PAUSA'}
              color={running ? 'success' : 'default'}
              size="small"
              sx={{ fontWeight: 800 }}
            />

            <Tooltip title="Activa/desactiva sugerencias guiadas (la sincronización con Bloques y Esquemáticos siempre está activa)" arrow>
              <FormControlLabel
                sx={{ m: 0, ml: 0.5 }}
                control={
                  <Switch
                    size="small"
                    checked={assistantMode}
                    onChange={(_, checked) => setAssistantMode(checked)}
                    color="primary"
                  />
                }
                label={
                  <Typography variant="caption" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                    <SmartToyRoundedIcon sx={{ fontSize: 15 }} />
                    Asistente: {assistantMode ? 'ON' : 'OFF'}
                  </Typography>
                }
              />
            </Tooltip>
          </Box>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="contained"
              color={running ? 'warning' : 'success'}
              startIcon={running ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
              onClick={() => setRunning((r) => !r)}
              sx={{ fontWeight: 800 }}
            >
              {running ? 'Pausar' : 'Play'}
            </Button>
            <Button size="small" variant="outlined" startIcon={<RestartAltRoundedIcon />} onClick={handleReset}>
              Reset
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ExtensionRoundedIcon />}
              onClick={() => navigate(activeProject ? `/blocks?projectId=${activeProject.id}` : '/blocks')}
            >
              Bloques
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<AccountTreeRoundedIcon />}
              onClick={() => navigate(activeProject ? `/schematics?projectId=${activeProject.id}` : '/schematics')}
            >
              Esquemático
            </Button>
            {assistantMode && (
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<AutoAwesomeRoundedIcon />}
                onClick={() =>
                  navigate(
                    `/chat-ia?projectId=${activeProject?.id || ''}&prompt=${encodeURIComponent(
                      `Explícame qué ocurre en mi simulación con ${boardProfile.name}: LED integrado (${builtinLedFriendlyLabel})=${builtinLedOn ? 'ON' : 'OFF'}, retardo=${lastDelayMs} ms.`,
                    )}`,
                  )
                }
              >
                Explicar con MagIA
              </Button>
            )}
          </Box>
        </Paper>

        {/* Selector de Motor de Simulación */}
        <Paper sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Tabs value={simMode} onChange={(_, v) => setSimMode(v)} sx={{ px: 2 }}>
            <Tab value="interactive" label="Simulador Interactivo Real + Consola Serial y Osciloscopio" />
            <Tab value="velxio" label="Iframe Velxio (Docker) / Wokwi + SimulIDE & KiCad" />
          </Tabs>
        </Paper>

        {simMode === 'interactive' ? (
          <Grid container spacing={2.5}>
            {/* Banco Virtual Dinámico */}
            <Grid item xs={12} lg={7}>
              <Paper
                sx={{
                  p: 2.5,
                  borderRadius: 3.5,
                  border: '1px solid rgba(0, 245, 212, 0.28)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Box>
                    <Typography variant="h6" fontWeight={800}>
                      Placa Virtual: {boardProfile.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {boardProfile.mcuChip} · Lógica {boardProfile.voltage} · LED Integrado en{' '}
                      <strong>{builtinLedFriendlyLabel}</strong>
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                    {staticProgramPreview.usesBuiltinLed && (
                      <Chip
                        size="small"
                        color={builtinLedOn ? 'info' : 'default'}
                        label={`LED Integrado ${builtinLedFriendlyLabel}: ${builtinLedOn ? 'ENCENDIDO' : 'APAGADO'}`}
                        sx={{ fontWeight: 700 }}
                      />
                    )}
                    {detectedPins.slice(0, 4).map((c) => (
                      <Chip
                        key={`${c.mcuPinId}-${c.targetCompId}`}
                        size="small"
                        label={`${c.mcuPinLabel} → ${c.targetLabel}`}
                        color="primary"
                        variant="outlined"
                      />
                    ))}
                  </Box>
                </Box>

                {/* Escena SVG Dinámica: Renderiza la placa real seleccionada + SOLO periféricos conectados */}
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 3,
                    backgroundColor: '#04171A',
                    border: '1px solid rgba(0, 245, 212, 0.22)',
                  }}
                >
                  <svg width="100%" viewBox="0 0 640 245" role="img" aria-label={`Simulación de ${boardProfile.name}`}>
                    {/* Posición de la placa: centrada si no hay periféricos externos */}
                    {(() => {
                      const hasExternals = externalPeripherals.length > 0 || (showOledOnCanvas && !boardProfile.hasIntegratedOled);
                      const boardX = hasExternals ? 28 : 195;
                      const boardW = 240;
                      const boardH = 195;
                      const ledColor = boardProfile.family === 'ESP8266' || boardProfile.family === 'ESP32' ? '#38BDF8' : '#00F5D4';
                      return (
                        <>
                          <g transform={`translate(${boardX}, 24)`}>
                            {/* Antena Wi-Fi para ESP32 / ESP8266 */}
                            {(boardProfile.family === 'ESP32' || boardProfile.family === 'ESP8266') && (
                              <g>
                                <rect x="78" y="-12" width="84" height="14" rx="3" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.2" />
                                <path d="M 88 -2 L 88 -9 L 102 -9 L 102 -2 L 116 -2 L 116 -9 L 130 -9 L 130 -2 L 152 -2" fill="none" stroke="#FBBF24" strokeWidth="1.5" />
                              </g>
                            )}

                            {/* Cuerpo PCB de la placa real */}
                            <rect
                              width={boardW}
                              height={boardH}
                              rx="14"
                              fill={boardProfile.pcbColor}
                              stroke={boardProfile.accentColor}
                              strokeWidth="2.5"
                            />

                            {/* Pines metálicos laterales */}
                            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                              <g key={idx}>
                                <circle cx="10" cy={24 + idx * 21} r="3.5" fill="#FBBF24" stroke="#021415" />
                                <circle cx={boardW - 10} cy={24 + idx * 21} r="3.5" fill="#FBBF24" stroke="#021415" />
                              </g>
                            ))}

                            {/* Pantalla OLED 0.96" integrada (para esp8266_oled_096) */}
                            {boardProfile.hasIntegratedOled ? (
                              <g transform="translate(36, 16)">
                                <rect width="168" height="74" rx="5" fill="#020B12" stroke="#00F5D4" strokeWidth="1.8" />
                                <text x="84" y="13" textAnchor="middle" fill="#64748B" fontSize="7.5" fontWeight="700">
                                  OLED 0.96" SSD1306 (SDA:14 SCL:12)
                                </text>
                                {oledLines.length === 0 ? (
                                  <text x="84" y="45" textAnchor="middle" fill="#0F4C5C" fontSize="9">
                                    {running ? 'Pantalla limpia' : 'OLED en espera'}
                                  </text>
                                ) : (
                                  oledLines.map((line, i) => (
                                    <text
                                      key={`${line.y}-${i}`}
                                      x={8 + Math.min(90, line.x)}
                                      y={28 + Math.min(40, Math.round(line.y * 0.65))}
                                      fill="#00F5D4"
                                      fontSize="9.5"
                                      fontFamily="monospace"
                                      fontWeight="700"
                                    >
                                      {line.text.slice(0, 22)}
                                    </text>
                                  ))
                                )}
                              </g>
                            ) : (
                              /* Módulo metálico MCU */
                              <g transform="translate(52, 26)">
                                <rect width="136" height="66" rx="6" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
                                <text x="68" y="29" textAnchor="middle" fill={boardProfile.accentColor} fontSize="11.5" fontWeight="800">
                                  {boardProfile.shortName}
                                </text>
                                <text x="68" y="47" textAnchor="middle" fill="#CBD5E1" fontSize="8">
                                  {boardProfile.mcuChip.slice(0, 24)}
                                </text>
                              </g>
                            )}

                            {/* LED PWR */}
                            <circle cx="38" cy="116" r="5" fill={running ? '#10B981' : '#334155'} />
                            <text x="48" y="120" fill="#94A3B8" fontSize="8.5" fontWeight="700">
                              PWR ({boardProfile.voltage})
                            </text>

                            {/* LED INTEGRADO REAL DE LA PLACA (ej. LED Azul D4 / GPIO 2 en NodeMCU) */}
                            <g transform="translate(36, 134)">
                              <rect
                                width="168"
                                height="36"
                                rx="8"
                                fill="rgba(2, 16, 22, 0.85)"
                                stroke={builtinLedOn ? ledColor : 'rgba(148,163,184,0.35)'}
                                strokeWidth={builtinLedOn ? 2 : 1}
                              />
                              <circle
                                cx="22"
                                cy="18"
                                r="9"
                                fill={builtinLedOn ? ledColor : '#1E293B'}
                                stroke={ledColor}
                                strokeWidth="1.8"
                                style={{
                                  filter: builtinLedOn ? `drop-shadow(0 0 10px ${ledColor})` : 'none',
                                }}
                              />
                              <text x="40" y="15" fill="#F8FAFC" fontSize="9.5" fontWeight="800">
                                LED Integrado · {builtinLedFriendlyLabel}
                              </text>
                              <text x="40" y="28" fill={builtinLedOn ? ledColor : '#94A3B8'} fontSize="8.5" fontWeight="700">
                                {builtinLedOn
                                  ? `ENCENDIDO (${builtinLedPinDef?.voltage || boardProfile.voltage})`
                                  : 'APAGADO (0V)'}
                              </text>
                            </g>

                            {/* Conector USB inferior */}
                            <rect x="96" y={boardH - 12} width="48" height="16" rx="3" fill="#94A3B8" stroke="#334155" />
                            <text x="120" y={boardH - 1} textAnchor="middle" fill="#0F172A" fontSize="7.5" fontWeight="800">
                              USB
                            </text>
                          </g>

                          {/* PERIFÉRICOS EXTERNOS: SOLO LOS REALMENTE USADOS POR EL PROYECTO */}
                          {hasExternals && (
                            <g>
                              {showOledOnCanvas && !boardProfile.hasIntegratedOled && (
                                <g transform="translate(310, 24)">
                                  <line x1="-42" y1="36" x2="0" y2="36" stroke="#FF00E5" strokeWidth="2.5" />
                                  <rect width="175" height="82" rx="8" fill="#020B12" stroke="#00F5D4" strokeWidth="2" />
                                  <text x="87" y="15" textAnchor="middle" fill="#00F5D4" fontSize="8.5" fontWeight="800">
                                    OLED 0.96" I2C (SDA:{boardProfile.i2cDefault.sda} SCL:{boardProfile.i2cDefault.scl})
                                  </text>
                                  {oledLines.map((line, i) => (
                                    <text
                                      key={`${line.y}-${i}`}
                                      x={10 + Math.min(80, line.x)}
                                      y={34 + Math.min(38, Math.round(line.y * 0.65))}
                                      fill="#38BDF8"
                                      fontSize="9.5"
                                      fontFamily="monospace"
                                    >
                                      {line.text.slice(0, 22)}
                                    </text>
                                  ))}
                                </g>
                              )}

                              {externalPeripherals.slice(0, 4).map((ext, idx) => {
                                const col = idx % 2;
                                const row = Math.floor(idx / 2) + (showOledOnCanvas && !boardProfile.hasIntegratedOled ? 1 : 0);
                                const px = 310 + col * 162;
                                const py = 26 + row * 102;
                                const st = pinStates[ext.pin] || { high: false, pwm: 0 };
                                const angle = servoAngles[ext.pin] ?? 90;

                                return (
                                  <g key={`${ext.kind}-${ext.pin}`} transform={`translate(${px}, ${py})`}>
                                    <line
                                      x1={-42 - col * 162}
                                      y1={36}
                                      x2={0}
                                      y2={36}
                                      stroke={ext.kind === 'servo' ? '#FF00E5' : '#00F5D4'}
                                      strokeWidth="2.2"
                                    />
                                    <rect
                                      width="150"
                                      height="86"
                                      rx="10"
                                      fill="#0B1F26"
                                      stroke={ext.kind === 'servo' ? '#FF00E5' : '#00D4FF'}
                                      strokeWidth="1.8"
                                    />
                                    {ext.kind === 'servo' ? (
                                      <>
                                        <circle cx="38" cy="44" r="22" fill="#1E293B" stroke="#FF00E5" strokeWidth="1.6" />
                                        <line
                                          x1="38"
                                          y1="44"
                                          x2={38 + 18 * Math.cos(((angle - 180) * Math.PI) / 180)}
                                          y2={44 + 18 * Math.sin(((angle - 180) * Math.PI) / 180)}
                                          stroke="#00F5D4"
                                          strokeWidth="4"
                                          strokeLinecap="round"
                                        />
                                        <text x="102" y="38" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                                          Servo Pin {ext.pin}
                                        </text>
                                        <text x="102" y="54" textAnchor="middle" fill="#FF00E5" fontSize="11" fontWeight="800">
                                          {angle}°
                                        </text>
                                      </>
                                    ) : ext.kind === 'buzzer' ? (
                                      <>
                                        <circle
                                          cx="34"
                                          cy="44"
                                          r="16"
                                          fill={buzzerFreq > 0 ? '#EC4899' : '#1E293B'}
                                          stroke="#EC4899"
                                          strokeWidth="2"
                                        />
                                        <text x="100" y="38" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                                          Buzzer Pin {ext.pin}
                                        </text>
                                        <text x="100" y="54" textAnchor="middle" fill="#F472B6" fontSize="9.5" fontWeight="700">
                                          {buzzerFreq > 0 ? `${buzzerFreq} Hz` : 'Silencio'}
                                        </text>
                                      </>
                                    ) : (
                                      <>
                                        <circle
                                          cx="34"
                                          cy="44"
                                          r="15"
                                          fill={st.high ? '#00F5D4' : '#1E293B'}
                                          stroke="#00F5D4"
                                          strokeWidth="2"
                                          style={{ filter: st.high ? 'drop-shadow(0 0 10px #00F5D4)' : 'none' }}
                                        />
                                        <text x="98" y="36" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800">
                                          {ext.kind === 'relay' ? 'Relé' : 'LED'} Pin {ext.pin}
                                        </text>
                                        <text x="98" y="54" textAnchor="middle" fill={st.high ? '#00F5D4' : '#94A3B8'} fontSize="9.5" fontWeight="700">
                                          {st.high ? `HIGH (${Math.round((st.pwm / 255) * 100)}%)` : 'LOW (0V)'}
                                        </text>
                                      </>
                                    )}
                                  </g>
                                );
                              })}
                            </g>
                          )}
                        </>
                      );
                    })()}
                  </svg>
                </Box>

                {/* Controles interactivos SOLO para sensores presentes en el programa */}
                {usedSensors.size > 0 && (
                  <Grid container spacing={2}>
                    {usedSensors.has('ultrasonic') && (
                      <Grid item xs={12} sm={6}>
                        <Typography variant="caption" fontWeight={700}>
                          Ultrasónico HC-SR04: {distanceCm} cm
                        </Typography>
                        <Slider
                          size="small"
                          value={distanceCm}
                          min={2}
                          max={120}
                          onChange={(_, v) => setDistanceCm(v as number)}
                          color={distanceCm < 20 ? 'secondary' : 'primary'}
                        />
                      </Grid>
                    )}
                    {usedSensors.has('dht') && (
                      <Grid item xs={12} sm={6}>
                        <Typography variant="caption" fontWeight={700}>
                          Temperatura DHT/BME: {tempC} °C · Humedad: {humidityPct}%
                        </Typography>
                        <Slider
                          size="small"
                          value={tempC}
                          min={0}
                          max={55}
                          onChange={(_, v) => {
                            setTempC(v as number);
                            setHumidityPct(Math.max(20, Math.min(95, 85 - Math.round((v as number) * 0.8))));
                          }}
                        />
                      </Grid>
                    )}
                    {usedSensors.has('ldr') && (
                      <Grid item xs={12} sm={6}>
                        <Typography variant="caption" fontWeight={700}>
                          Luz LDR (ADC): {ldrVal}
                        </Typography>
                        <Slider size="small" value={ldrVal} min={0} max={1023} onChange={(_, v) => setLdrVal(v as number)} />
                      </Grid>
                    )}
                    {usedSensors.has('pot') && (
                      <Grid item xs={12} sm={6}>
                        <Typography variant="caption" fontWeight={700}>
                          Potenciómetro (ADC): {potVal}
                        </Typography>
                        <Slider size="small" value={potVal} min={0} max={4095} onChange={(_, v) => setPotVal(v as number)} />
                      </Grid>
                    )}
                    {usedSensors.has('pir') && (
                      <Grid item xs={12} sm={6}>
                        <Button
                          size="small"
                          variant={pirActive ? 'contained' : 'outlined'}
                          color="warning"
                          onClick={() => setPirActive((p) => !p)}
                        >
                          Movimiento PIR: {pirActive ? 'DETECTADO (1)' : 'Reposo (0)'}
                        </Button>
                      </Grid>
                    )}
                    {usedSensors.has('button') && (
                      <Grid item xs={12} sm={6}>
                        <Button
                          size="small"
                          variant={buttonPressed ? 'contained' : 'outlined'}
                          color="secondary"
                          onMouseDown={() => setButtonPressed(true)}
                          onMouseUp={() => setButtonPressed(false)}
                          onMouseLeave={() => setButtonPressed(false)}
                        >
                          Pulsador Virtual: {buttonPressed ? 'PRESIONADO' : 'Suelto'}
                        </Button>
                      </Grid>
                    )}
                  </Grid>
                )}

                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip label={`Multímetro Virtual: ${voltageReading} V DC`} color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
                  <Chip label={`Temporizador delay(): ${lastDelayMs} ms`} variant="outlined" size="small" />
                  {assistantMode && (
                    <Typography variant="caption" color="text.secondary">
                      Sincronizado automáticamente con tu Editor de Bloques ({boardProfile.shortName}).
                    </Typography>
                  )}
                </Box>
              </Paper>
            </Grid>

            {/* Osciloscopio Virtual + Consola Serial Real */}
            <Grid item xs={12} lg={5}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, height: '100%' }}>
                <Paper sx={{ p: 2.25, borderRadius: 3.5, backgroundColor: '#04171A', border: '1px solid rgba(0,245,212,0.28)' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="subtitle2" fontWeight={800} color="#00F5D4">
                      Osciloscopio Virtual ({builtinLedFriendlyLabel})
                    </Typography>
                    <Typography variant="caption" color="#FF66EE" fontWeight={700}>
                      {voltageReading} V · {lastDelayMs} ms
                    </Typography>
                  </Box>
                  <svg width="100%" height="105" viewBox="0 0 380 105">
                    <rect width="380" height="105" rx="8" fill="#020E10" />
                    <line x1="0" y1="52" x2="380" y2="52" stroke="rgba(0,245,212,0.16)" strokeDasharray="4" />
                    <path
                      d={buildOscPath()}
                      fill="none"
                      stroke={running ? '#00F5D4' : '#475569'}
                      strokeWidth="2.5"
                    />
                  </svg>
                </Paper>

                <Paper
                  sx={{
                    p: 2.25,
                    borderRadius: 3.5,
                    backgroundColor: '#04171A',
                    color: '#E2E8F0',
                    border: '1px solid rgba(255,0,229,0.28)',
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TerminalRoundedIcon sx={{ color: '#FF00E5', fontSize: 18 }} />
                      <Typography variant="subtitle2" fontWeight={800}>
                        Consola Serial de Simulación
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      sx={{ fontSize: '0.7rem', color: '#94A3B8' }}
                      onClick={() => setSerialLog([])}
                    >
                      Limpiar
                    </Button>
                  </Box>
                  <Box
                    sx={{
                      flexGrow: 1,
                      minHeight: 160,
                      maxHeight: 240,
                      overflowY: 'auto',
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: '0.78rem',
                      lineHeight: 1.6,
                      color: '#38BDF8',
                    }}
                  >
                    {serialLog.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                  </Box>
                </Paper>
              </Box>
            </Grid>
          </Grid>
        ) : (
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
        )}
      </Box>
    </DashboardLayout>
  );
};
