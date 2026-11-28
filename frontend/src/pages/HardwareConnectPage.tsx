import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import BluetoothRoundedIcon from '@mui/icons-material/BluetoothRounded';
import WifiRoundedIcon from '@mui/icons-material/WifiRounded';
import SettingsInputComponentRoundedIcon from '@mui/icons-material/SettingsInputComponentRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import UploadRoundedIcon from '@mui/icons-material/UploadRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import BuildCircleRoundedIcon from '@mui/icons-material/BuildCircleRounded';
import LinkOffRoundedIcon from '@mui/icons-material/LinkOffRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import RadarRoundedIcon from '@mui/icons-material/RadarRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { apiRequest, billingApi, projectsApi } from '../lib/api';
import { useIdeWorkspace } from '../context/IdeWorkspaceContext';
import { BOARD_PROFILE_LIST, findBoardPin } from '../lib/boardProfiles';
import type { BoardProfile, BoardProfileId } from '../lib/boardProfiles';

const LPT_ADDRESSES = ['0x378', '0x278', '0x3BC'];
const HW_AUTO_DETECT_STORAGE_KEY = 'magia_hw_auto_detect';

const BOARD_PROFILE_FQBN: Record<BoardProfileId, string> = {
  esp8266_nodemcu: 'esp8266:esp8266:nodemcuv2',
  esp8266_oled_096: 'esp8266:esp8266:nodemcuv2',
  esp8266_wemos_d1: 'esp8266:esp8266:d1_mini',
  esp32_devkit_v1: 'esp32:esp32:esp32',
  esp32_s3: 'esp32:esp32:esp32s3',
  esp32_c3: 'esp32:esp32:esp32c3',
  arduino_uno: 'arduino:avr:uno',
  stm32_bluepill: 'STMicroelectronics:stm32:GenF1',
};

interface GpioControlItem {
  gpio: string;
  label: string;
  shortLabel: string;
  isBuiltinLed: boolean;
  activeLow: boolean;
  inUseByBlocks: boolean;
  notes?: string;
}

interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
  addEventListener?: (type: string, listener: EventListener) => void;
  removeEventListener?: (type: string, listener: EventListener) => void;
}

interface NavigatorSerialLike {
  requestPort: () => Promise<SerialPortLike>;
  getPorts: () => Promise<SerialPortLike[]>;
  addEventListener?: (type: 'connect' | 'disconnect', listener: EventListener) => void;
  removeEventListener?: (type: 'connect' | 'disconnect', listener: EventListener) => void;
}

interface SystemSerialPort {
  path: string;
  label: string;
  vendorHint: string;
}

interface UsbChipInfo {
  shortChip: string;
  vendorName: string;
  boardHint: string;
  vidHex?: string;
  pidHex?: string;
}

function identifyUsbChip(port: SerialPortLike): UsbChipInfo {
  try {
    const info = port.getInfo?.();
    if (info?.usbVendorId !== undefined) {
      const vid = info.usbVendorId;
      const vidHex = vid.toString(16).toUpperCase().padStart(4, '0');
      const pidHex =
        info.usbProductId !== undefined
          ? info.usbProductId.toString(16).toUpperCase().padStart(4, '0')
          : '0000';

      if (vid === 0x1a86) {
        return {
          shortChip: 'CH340',
          vendorName: 'WCH CH340/CH341',
          boardHint: 'ESP8266 NodeMCU v3 / clones Arduino',
          vidHex,
          pidHex,
        };
      }
      if (vid === 0x10c4) {
        return {
          shortChip: 'CP210x',
          vendorName: 'Silicon Labs CP2102/CP2104',
          boardHint: 'ESP32 DevKit / NodeMCU v2',
          vidHex,
          pidHex,
        };
      }
      if (vid === 0x0403) {
        return {
          shortChip: 'FTDI',
          vendorName: 'FTDI FT232R',
          boardHint: 'Conversor USB-TTL FTDI',
          vidHex,
          pidHex,
        };
      }
      if (vid === 0x303a) {
        return {
          shortChip: 'Espressif USB',
          vendorName: 'Espressif USB Nativo (ESP32-S2/S3/C3)',
          boardHint: 'ESP32-S2 / ESP32-S3 / ESP32-C3',
          vidHex,
          pidHex,
        };
      }
      if (vid === 0x2341 || vid === 0x2a03) {
        return {
          shortChip: 'Arduino',
          vendorName: 'Arduino Oficial',
          boardHint: 'Arduino UNO / Mega / Nano',
          vidHex,
          pidHex,
        };
      }
      if (vid === 0x0483) {
        return {
          shortChip: 'STM32',
          vendorName: 'STM32 / STMicroelectronics',
          boardHint: 'STM32 BluePill / Nucleo',
          vidHex,
          pidHex,
        };
      }

      return {
        shortChip: 'USB-Serial',
        vendorName: `Dispositivo USB (${vidHex}:${pidHex})`,
        boardHint: 'Puerto serial USB genérico',
        vidHex,
        pidHex,
      };
    }
  } catch {
    // ignore getInfo errors
  }
  return {
    shortChip: 'USB-Serial',
    vendorName: 'Puerto USB-Serial',
    boardHint: 'Dispositivo serial',
  };
}

function getUsbPortLabel(port: SerialPortLike): string {
  const chip = identifyUsbChip(port);
  return chip.vidHex ? `${chip.shortChip} (${chip.vidHex}:${chip.pidHex})` : chip.shortChip;
}

function getShortChipFromSystemPort(port: SystemSerialPort): string {
  const text = `${port.vendorHint} ${port.label}`.toLowerCase();
  if (text.includes('ch340') || text.includes('ch341') || text.includes('1a86')) return 'CH340';
  if (text.includes('cp210') || text.includes('10c4')) return 'CP210x';
  if (text.includes('ftdi') || text.includes('ft232') || text.includes('0403')) return 'FTDI';
  if (text.includes('espressif') || text.includes('303a')) return 'Espressif USB';
  if (text.includes('arduino') || text.includes('2341')) return 'Arduino';
  if (text.includes('stm32') || text.includes('0483')) return 'STM32';
  return 'USB-Serial';
}

function buildBoardGpioControls(
  profile: BoardProfile,
  usedPinGpios: Set<string>,
): GpioControlItem[] {
  const items: GpioControlItem[] = [];
  const seen = new Set<string>();

  const addPin = (gpio: string, isBuiltin = false) => {
    const norm = gpio.toUpperCase();
    if (seen.has(norm)) return;
    const def = findBoardPin(profile, gpio);
    if (!def) return;
    if (
      def.capabilities.includes('power') ||
      def.capabilities.includes('gnd') ||
      def.inputOnly ||
      def.reservedBy
    ) {
      return;
    }
    seen.add(norm);
    const prettyLabel = isBuiltin
      ? profile.family === 'ESP8266'
        ? `D4 / GPIO ${def.gpio} (LED Integrado)`
        : `${def.shortLabel} (LED Integrado)`
      : def.label.split('(')[0].trim();

    items.push({
      gpio: def.gpio,
      label: prettyLabel,
      shortLabel: def.shortLabel,
      isBuiltinLed: isBuiltin,
      activeLow: Boolean(isBuiltin && profile.ledActiveLow),
      inUseByBlocks: usedPinGpios.has(norm),
      notes: def.notes,
    });
  };

  // 1. LED Integrado real de la placa siempre primero
  addPin(profile.ledBuiltinPin, true);

  // 2. Pines digitales actualmente usados en los bloques del proyecto
  for (const gpio of usedPinGpios) {
    addPin(gpio, gpio.toUpperCase() === profile.ledBuiltinPin.toUpperCase());
  }

  // 3. Pines digitales/PWM seguros recomendados para esta placa (ej. D1/G5, D2/G4, D5/G14, D6/G12 en NodeMCU)
  const preferredByFamily: Record<BoardProfile['family'], string[]> = {
    ESP8266: ['5', '4', '14', '12', '13', '16'],
    ESP32: ['4', '5', '18', '19', '13', '14', '25', '26'],
    Arduino: ['12', '11', '10', '9', '8', '7', '6', '5'],
    STM32: ['PA0', 'PA1', 'PA2', 'PB8', 'PB9', 'PB0'],
  };

  for (const candidate of preferredByFamily[profile.family]) {
    if (items.length >= 6) break;
    addPin(candidate, false);
  }

  // Fallback si todavía faltan pines digitales disponibles
  if (items.length < 4) {
    for (const def of profile.pins) {
      if (items.length >= 6) break;
      if (
        def.capabilities.includes('digital') &&
        !def.inputOnly &&
        !def.reservedBy &&
        !def.strapping
      ) {
        addPin(def.gpio, def.gpio.toUpperCase() === profile.ledBuiltinPin.toUpperCase());
      }
    }
  }

  return items;
}

function buildSerialErrorDiagnostics(err: unknown): string[] {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err || 'Error desconocido');
  const lower = msg.toLowerCase();

  if (name === 'NotFoundError' || lower.includes('no port selected')) {
    return ['[USB Serial] Selección de puerto cancelada por el usuario.'];
  }

  if (
    name === 'InvalidStateError' ||
    name === 'NetworkError' ||
    lower.includes('already open') ||
    lower.includes('failed to open serial port') ||
    lower.includes('busy') ||
    lower.includes('access denied') ||
    lower.includes('permission')
  ) {
    return [
      `[USB Diagnóstico] El puerto USB está ocupado o bloqueado (${msg}).`,
      '  • Paso 1: Cierra Arduino IDE, su Monitor Serial, PlatformIO/VS Code, PuTTY o cualquier otra pestaña del navegador que esté usando la placa.',
      '  • Paso 2 (Linux): Libera el puerto en terminal con: fuser -k /dev/ttyUSB0  (o /dev/ttyACM0) y verifica grupo dialout: sudo usermod -a -G dialout $USER',
      '  • Paso 3 (Windows): Cierra programas en el puerto COMx o desconecta y reconecta el cable USB 3 segundos.',
      '  • Paso 4: Pulsa "🔌 Desconectar Puerto USB" si aparece activo y vuelve a conectar.',
    ];
  }

  return [`[USB Error] ${msg}`];
}

export const HardwareConnectPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    projects,
    activeProjectId,
    activeProject,
    boardProfile,
    boardProfileId,
    setBoardProfileId,
    generatedCode,
    language,
    usedPins,
    selectProject,
  } = useIdeWorkspace();

  const [tab, setTab] = useState<'usb' | 'ble' | 'wifi' | 'lpt'>('usb');

  // Estado USB Web Serial (gestión segura de ciclo de vida sin fugas)
  const [baudRate, setBaudRate] = useState(115200);
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialConnecting, setSerialConnecting] = useState(false);
  const [serialPortLabel, setSerialPortLabel] = useState('');
  const [autoDetectModule, setAutoDetectModule] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HW_AUTO_DETECT_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [scanningUsb, setScanningUsb] = useState(false);
  const [systemSerialPorts, setSystemSerialPorts] = useState<SystemSerialPort[]>([]);
  const [detectedChipInfo, setDetectedChipInfo] = useState<UsbChipInfo | null>(null);
  const [authorizedPortsCount, setAuthorizedPortsCount] = useState<number>(0);

  const serialPortRef = useRef<SerialPortLike | null>(null);
  const serialWriterRef = useRef<WritableStreamDefaultWriter<string> | null>(null);
  const serialReaderRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const writableStreamClosedRef = useRef<Promise<void> | null>(null);
  const readableStreamClosedRef = useRef<Promise<void> | null>(null);
  const activeBaudRateRef = useRef<number>(115200);
  const disconnectListenerRef = useRef<(() => void) | null>(null);
  const manualDisconnectRef = useRef<boolean>(false);
  const serialConnectingRef = useRef<boolean>(false);

  // Estado BLE
  const [bleConnected, setBleConnected] = useState(false);
  const [bleDeviceName, setBleDeviceName] = useState('');
  const bleCharRef = useRef<any>(null);

  // Estado Wi-Fi WebSocket
  const [wsUrl, setWsUrl] = useState('ws://192.168.1.50:81');
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Estado Modo Esclavo GPIO (dinámico por placa activa)
  const [gpioStates, setGpioStates] = useState<Record<string, boolean>>({});

  // Estado Puente Legado LPT (Fase 10 integrado)
  const [lptAddress, setLptAddress] = useState('0x378');
  const [lptBits, setLptBits] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [extensionDetected, setExtensionDetected] = useState(false);
  const [hasPremiumLicense, setHasPremiumLicense] = useState(false);

  // Terminal / Monitor Serial
  const [commandInput, setCommandInput] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [runningRepl, setRunningRepl] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    '[MagIA-Control Hardware] Selecciona USB (Web Serial), BLE, Wi-Fi o Puente LPT para comunicarte con tu placa.',
  ]);
  const [snackbar, setSnackbar] = useState('');

  const appendLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-120), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  }, []);

  // Sincronizar ?projectId con IdeWorkspaceContext
  useEffect(() => {
    const qId = searchParams.get('projectId');
    if (qId && projects.some((p) => p.id === qId) && qId !== activeProjectId) {
      selectProject(qId);
    }
  }, [searchParams, projects, activeProjectId, selectProject]);

  // Código y lenguaje vivos desde IdeWorkspaceContext (sin exigir "Guardar" previo)
  const effectiveCode = useMemo(
    () => (generatedCode || activeProject?.codeData || '').trim(),
    [generatedCode, activeProject?.codeData],
  );
  const hasUnsavedLiveCode = Boolean(
    generatedCode && generatedCode.trim() && generatedCode.trim() !== (activeProject?.codeData || '').trim(),
  );
  const effectiveLanguage = useMemo<'arduino' | 'micropython'>(() => {
    if (language === 'micropython') return 'micropython';
    if (
      effectiveCode.includes('from machine import') ||
      effectiveCode.includes('import machine') ||
      effectiveCode.includes('while True:')
    ) {
      return 'micropython';
    }
    return 'arduino';
  }, [language, effectiveCode]);

  const activeFqbn = BOARD_PROFILE_FQBN[boardProfileId] || 'esp32:esp32:esp32';

  const usedPinSet = useMemo(
    () => new Set(usedPins.map((u) => String(u.gpio).toUpperCase())),
    [usedPins],
  );

  const boardGpioControls = useMemo(
    () => buildBoardGpioControls(boardProfile, usedPinSet),
    [boardProfile, usedPinSet],
  );

  // Reiniciar estado de switches GPIO cuando cambia la placa
  useEffect(() => {
    setGpioStates((prev) => {
      const next: Record<string, boolean> = {};
      for (const ctrl of boardGpioControls) {
        next[ctrl.gpio] = prev[ctrl.gpio] ?? false;
      }
      return next;
    });
  }, [boardProfileId, boardGpioControls]);

  // Liberación garantizada en try/finally de reader, writer, streams y SerialPort
  const safeCloseSerialPort = useCallback(
    async (targetPort?: SerialPortLike | null, silent = false) => {
      const port = targetPort ?? serialPortRef.current;

      try {
        if (port && disconnectListenerRef.current) {
          port.removeEventListener?.('disconnect', disconnectListenerRef.current);
        }
      } catch {
        // ignore listener cleanup
      } finally {
        disconnectListenerRef.current = null;
      }

      // 1. Cancelar y liberar reader + promesa de pipeTo de lectura
      try {
        if (serialReaderRef.current) {
          await serialReaderRef.current.cancel().catch(() => {});
          try {
            serialReaderRef.current.releaseLock();
          } catch {
            // already released
          }
        }
        if (readableStreamClosedRef.current) {
          await readableStreamClosedRef.current.catch(() => {});
        }
      } finally {
        serialReaderRef.current = null;
        readableStreamClosedRef.current = null;
      }

      // 2. Cerrar y liberar writer + promesa de pipeTo de escritura
      try {
        if (serialWriterRef.current) {
          await serialWriterRef.current.close().catch(() => {});
          try {
            serialWriterRef.current.releaseLock();
          } catch {
            // already released
          }
        }
        if (writableStreamClosedRef.current) {
          await writableStreamClosedRef.current.catch(() => {});
        }
      } finally {
        serialWriterRef.current = null;
        writableStreamClosedRef.current = null;
      }

      // 3. Cerrar el SerialPort físico si sigue abierto
      try {
        if (port && (port.readable || port.writable)) {
          await port.close();
        }
      } catch {
        // Si ya fue cerrado por desconexión física del cable, ignorar
      } finally {
        if (!targetPort || targetPort === serialPortRef.current) {
          serialPortRef.current = null;
        }
        setSerialConnected(false);
        setSerialPortLabel('');
        if (!silent) {
          appendLog('[USB Serial] Puerto USB cerrado y streams liberados correctamente.');
        }
      }
    },
    [appendLog],
  );

  // Conectar streams de lectura/escritura sobre un puerto ya abierto
  const attachSerialStreams = useCallback(
    (port: SerialPortLike, currentBaudRate: number) => {
      if (!port.writable || !port.readable) {
        throw new Error('El puerto USB no expone canales de lectura/escritura activos.');
      }

      const textEncoder = new TextEncoderStream();
      const writableClosed = textEncoder.readable.pipeTo(
        port.writable as unknown as WritableStream<Uint8Array>,
      );
      writableStreamClosedRef.current = writableClosed.catch(() => {});
      serialWriterRef.current = textEncoder.writable.getWriter();

      const textDecoder = new TextDecoderStream();
      const readableClosed = (
        port.readable as unknown as ReadableStream<BufferSource>
      ).pipeTo(textDecoder.writable);
      readableStreamClosedRef.current = readableClosed.catch(() => {});
      const reader = textDecoder.readable.getReader();
      serialReaderRef.current = reader;

      const onPhysicalDisconnect = () => {
        appendLog('[USB Serial] Cable USB desconectado físicamente. Liberando recursos...');
        void safeCloseSerialPort(port, true);
      };
      disconnectListenerRef.current = onPhysicalDisconnect;
      port.addEventListener?.('disconnect', onPhysicalDisconnect);

      serialPortRef.current = port;
      activeBaudRateRef.current = currentBaudRate;
      setSerialPortLabel(getUsbPortLabel(port));
      setSerialConnected(true);

      // Bucle de lectura asíncrono con buffer por líneas y limpieza en finally
      (async () => {
        let buffer = '';
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              buffer += value;
              const lines = buffer.split(/\r?\n/);
              buffer = lines.pop() ?? '';
              for (const line of lines) {
                const clean = line.trim();
                if (clean) appendLog(`[RX USB] ${clean}`);
              }
            }
          }
          if (buffer.trim()) {
            appendLog(`[RX USB] ${buffer.trim()}`);
          }
        } catch {
          // Stream cancelado al desconectar
        } finally {
          try {
            reader.releaseLock();
          } catch {
            // already released
          }
        }
      })();
    },
    [appendLog, safeCloseSerialPort],
  );

  // Función robusta openOrReuseSerialPort(port, targetBaudRate)
  const openOrReuseSerialPort = useCallback(
    async (port: SerialPortLike, targetBaudRate: number) => {
      // Si había otro puerto distinto abierto en esta vista, liberarlo antes
      if (serialPortRef.current && serialPortRef.current !== port) {
        await safeCloseSerialPort(serialPortRef.current, true);
      }

      const alreadyOpenInBrowser = Boolean(port.readable || port.writable);

      if (alreadyOpenInBrowser) {
        // Caso 1: es nuestro mismo puerto activo con la misma velocidad y writer vivo → reutilizar sin reabrir
        if (
          serialPortRef.current === port &&
          serialWriterRef.current &&
          activeBaudRateRef.current === targetBaudRate
        ) {
          setSerialConnected(true);
          appendLog(
            `[USB Serial] Reutilizando conexión activa (${getUsbPortLabel(port)}) a ${targetBaudRate} baudios.`,
          );
          return;
        }

        // Caso 2: puerto ya abierto (ej. cambio de baudios o sesión previa sin cerrar) → liberar y reabrir limpiamente
        appendLog('[USB Serial] Puerto ya abierto en sesión previa; liberando streams antes de reabrir...');
        await safeCloseSerialPort(port, true);

        if (port.readable || port.writable) {
          // Si sigue abierto y no está bloqueado, intentar cerrarlo para aplicar baudRate
          if (!port.readable?.locked && !port.writable?.locked) {
            try {
              await port.close();
            } catch {
              // Si el navegador mantiene el handle abierto sin lock, reutilizar directamente
              attachSerialStreams(port, targetBaudRate);
              appendLog(
                `[USB Serial] Puerto reutilizado directamente (${getUsbPortLabel(port)} · ${boardProfile.shortName}).`,
              );
              return;
            }
          } else {
            throw new DOMException(
              'The port is already open and locked by another active stream.',
              'InvalidStateError',
            );
          }
        }
      }

      await port.open({ baudRate: targetBaudRate });
      attachSerialStreams(port, targetBaudRate);
      setDetectedChipInfo(identifyUsbChip(port));
      appendLog(
        `[USB Serial] Conectado a ${getUsbPortLabel(port)} a ${targetBaudRate} baudios · Placa activa: ${boardProfile.name}.`,
      );
    },
    [appendLog, attachSerialStreams, boardProfile.name, boardProfile.shortName, safeCloseSerialPort],
  );

  // Escaneo automático de puertos/chips USB (Web Serial getPorts + GET /projects/serial-ports)
  const scanUsbModules = useCallback(
    async (allowAutoReconnect: boolean, triggerReason: 'mount' | 'event' | 'manual') => {
      setScanningUsb(true);
      try {
        const nav = navigator as unknown as { serial?: NavigatorSerialLike };

        // 1. Consultar puertos del sistema operativo en backend (fs.promises seguro)
        const osPorts = await apiRequest<SystemSerialPort[]>('/projects/serial-ports').catch(
          () => [] as SystemSerialPort[],
        );
        setSystemSerialPorts(Array.isArray(osPorts) ? osPorts : []);

        // 2. Consultar puertos previamente autorizados en el navegador
        const authorizedPorts: SerialPortLike[] = nav.serial?.getPorts
          ? await nav.serial.getPorts().catch(() => [])
          : [];
        setAuthorizedPortsCount(authorizedPorts.length);

        if (authorizedPorts.length > 0) {
          const primaryChip = identifyUsbChip(authorizedPorts[0]);
          setDetectedChipInfo(primaryChip);
          const osPathHint = osPorts[0]?.path ? ` · ${osPorts[0].path}` : '';
          appendLog(
            `[Auto-Detección] Módulo detectado: ${primaryChip.vendorName} (${primaryChip.boardHint})${osPathHint} · Puertos autorizados: ${authorizedPorts.length}.`,
          );

          // Reconexión automática si existe exactamente 1 puerto autorizado libre y no fue desconectado manualmente
          if (
            allowAutoReconnect &&
            authorizedPorts.length === 1 &&
            !serialPortRef.current &&
            !serialConnectingRef.current &&
            !manualDisconnectRef.current
          ) {
            const candidate = authorizedPorts[0];
            const isLocked = Boolean(candidate.readable?.locked || candidate.writable?.locked);
            if (!isLocked) {
              serialConnectingRef.current = true;
              setSerialConnecting(true);
              try {
                await openOrReuseSerialPort(candidate, baudRate);
                appendLog(
                  `[Auto-Detección] Reconectado automáticamente a ${primaryChip.shortChip}${osPathHint} (${baudRate} bps).`,
                );
              } catch (err: unknown) {
                buildSerialErrorDiagnostics(err).forEach((line) => appendLog(line));
              } finally {
                serialConnectingRef.current = false;
                setSerialConnecting(false);
              }
            }
          }
        } else {
          if (!serialPortRef.current) {
            setDetectedChipInfo(null);
          }
          if (osPorts.length > 0) {
            const summary = osPorts
              .map((p) => `${getShortChipFromSystemPort(p)} (${p.path})`)
              .join(', ');
            appendLog(
              `[Auto-Detección] Puerto(s) del sistema detectado(s): ${summary}. Pulsa "Buscar y Conectar Puerto USB" la primera vez para autorizarlo en el navegador.`,
            );
          } else if (triggerReason === 'manual') {
            appendLog('[Auto-Detección] No se detectaron módulos USB-Serial conectados actualmente.');
          }
        }
      } finally {
        setScanningUsb(false);
      }
    },
    [appendLog, baudRate, openOrReuseSerialPort],
  );

  // Escaneo automático y listeners navigator.serial (connect/disconnect) solo cuando autoDetectModule === true
  useEffect(() => {
    if (!autoDetectModule) {
      return;
    }

    const nav = navigator as unknown as { serial?: NavigatorSerialLike };
    void scanUsbModules(true, 'mount');

    const handleUsbConnectEvent = () => {
      manualDisconnectRef.current = false;
      appendLog('[Auto-Detección] Nuevo dispositivo USB enchufado — escaneando puertos...');
      void scanUsbModules(true, 'event');
    };

    const handleUsbDisconnectEvent = () => {
      appendLog('[Auto-Detección] Dispositivo USB desconectado — actualizando estado de puertos...');
      void scanUsbModules(false, 'event');
    };

    nav.serial?.addEventListener?.('connect', handleUsbConnectEvent);
    nav.serial?.addEventListener?.('disconnect', handleUsbDisconnectEvent);

    return () => {
      nav.serial?.removeEventListener?.('connect', handleUsbConnectEvent);
      nav.serial?.removeEventListener?.('disconnect', handleUsbDisconnectEvent);
    };
  }, [autoDetectModule, appendLog, scanUsbModules]);

  const handleToggleAutoDetect = (enabled: boolean) => {
    setAutoDetectModule(enabled);
    try {
      localStorage.setItem(HW_AUTO_DETECT_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
    if (enabled) {
      manualDisconnectRef.current = false;
      appendLog('[Auto-Detección] Activada (ON) — escaneo automático USB y reconexión habilitados.');
    } else {
      appendLog(
        '[Auto-Detección] Desactivada (OFF — Modo Manual). Selecciona tu placa y pulsa "Buscar y Conectar Puerto USB".',
      );
    }
  };

  // Ciclo de vida: licencia, detección extensión LPT, beforeunload y limpieza al desmontar /hardware
  useEffect(() => {
    billingApi
      .verifyLicense()
      .then((res) => setHasPremiumLicense(res.valid))
      .catch(() => setHasPremiumLicense(false));

    const handleBridgeMessage = (event: MessageEvent) => {
      if (event.data?.source === 'control-magia-lpt-extension') {
        if (event.data.type === 'PONG_BRIDGE') {
          setExtensionDetected(true);
          appendLog('[Puente LPT] Extensión Chrome + App Host detectada y lista.');
        } else if (event.data.type === 'LPT_ACK') {
          appendLog(`[Puente LPT] Confirmación recibida: ${JSON.stringify(event.data.payload)}`);
        }
      }
    };
    window.addEventListener('message', handleBridgeMessage);
    window.postMessage({ source: 'control-magia-web', type: 'PING_BRIDGE' }, '*');

    const handleBeforeUnload = () => {
      wsRef.current?.close();
      void safeCloseSerialPort(undefined, true);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('message', handleBridgeMessage);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      wsRef.current?.close();
      void safeCloseSerialPort(undefined, true);
    };
  }, [appendLog, safeCloseSerialPort]);

  // 1. Conectar USB (Web Serial API) con openOrReuseSerialPort
  const handleConnectSerial = async () => {
    const nav = navigator as unknown as { serial?: NavigatorSerialLike };
    if (!nav.serial) {
      setSnackbar('Tu navegador no soporta Web Serial API. Usa Google Chrome o Microsoft Edge.');
      return;
    }
    manualDisconnectRef.current = false;
    serialConnectingRef.current = true;
    setSerialConnecting(true);
    try {
      const port = await nav.serial.requestPort();
      await openOrReuseSerialPort(port, baudRate);
      setDetectedChipInfo(identifyUsbChip(port));
      if (autoDetectModule) {
        const osPorts = await apiRequest<SystemSerialPort[]>('/projects/serial-ports').catch(
          () => [] as SystemSerialPort[],
        );
        setSystemSerialPorts(Array.isArray(osPorts) ? osPorts : []);
      }
      setSnackbar(`USB conectado (${boardProfile.shortName}) a ${baudRate} bps.`);
    } catch (err: unknown) {
      const diagLines = buildSerialErrorDiagnostics(err);
      diagLines.forEach((line) => appendLog(line));
      setSnackbar(
        err instanceof Error && err.name === 'NotFoundError'
          ? 'Selección de puerto USB cancelada.'
          : 'No se pudo abrir el puerto USB. Revisa el diagnóstico en el Monitor Serial.',
      );
    } finally {
      serialConnectingRef.current = false;
      setSerialConnecting(false);
    }
  };

  const handleDisconnectSerial = async () => {
    manualDisconnectRef.current = true;
    await safeCloseSerialPort(undefined, false);
    setSnackbar('Puerto USB desconectado y liberado.');
  };

  // Reaplicar baudios si el usuario cambia el selector estando conectado
  const handleBaudRateChange = async (nextBaud: number) => {
    setBaudRate(nextBaud);
    if (serialConnected && serialPortRef.current) {
      const currentPort = serialPortRef.current;
      setSerialConnecting(true);
      try {
        await openOrReuseSerialPort(currentPort, nextBaud);
      } catch (err: unknown) {
        buildSerialErrorDiagnostics(err).forEach((line) => appendLog(line));
      } finally {
        setSerialConnecting(false);
      }
    }
  };

  // 2. Conectar Bluetooth BLE (Web Bluetooth API)
  const handleConnectBle = async () => {
    const nav = navigator as any;
    if (!nav.bluetooth) {
      setSnackbar('Web Bluetooth requiere Chrome/Edge sobre HTTPS o localhost.');
      return;
    }
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['6e400001-b5a3-f393-e0a9-e50e24dcca9e'], // Nordic UART Service
      });
      setBleDeviceName(device.name || 'Dispositivo ESP32 BLE');
      const server = await device.gatt.connect();
      setBleConnected(true);
      appendLog(`[BLE] Conectado a ${device.name || device.id}`);
      try {
        const service = await server.getPrimaryService('6e400001-b5a3-f393-e0a9-e50e24dcca9e');
        bleCharRef.current = await service.getCharacteristic('6e400002-b5a3-f393-e0a9-e50e24dcca9e');
        appendLog('[BLE] Servicio UART listo para envío de comandos.');
      } catch {
        appendLog('[BLE] Conectado (sin característica Nordic UART estándar; modo monitoreo).');
      }
    } catch (err: unknown) {
      appendLog(`[BLE Error] ${err instanceof Error ? err.message : 'Cancelado'}`);
    }
  };

  // 3. Conectar Wi-Fi (WebSockets)
  const handleToggleWifi = () => {
    if (wsConnected && wsRef.current) {
      wsRef.current.close();
      setWsConnected(false);
      return;
    }
    try {
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;
      socket.onopen = () => {
        setWsConnected(true);
        appendLog(`[Wi-Fi WS] Conectado a ${wsUrl}`);
      };
      socket.onmessage = (ev) => appendLog(`[RX Wi-Fi] ${String(ev.data)}`);
      socket.onerror = () =>
        appendLog(`[Wi-Fi WS] No se pudo conectar a ${wsUrl}. Verifica la IP de tu ${boardProfile.shortName}.`);
      socket.onclose = () => {
        setWsConnected(false);
        appendLog('[Wi-Fi WS] Conexión cerrada.');
      };
    } catch (err: unknown) {
      appendLog(`[Wi-Fi Error] ${err instanceof Error ? err.message : 'URL inválida'}`);
    }
  };

  // Enviar comando por el canal activo
  const sendCommand = async (payload: string) => {
    const clean = payload.trim();
    if (!clean) return;
    appendLog(`[TX ${boardProfile.shortName}] ${clean}`);

    try {
      if (tab === 'usb') {
        if (!serialWriterRef.current) {
          appendLog('[Aviso USB] Conecta el puerto USB para transmitir comandos a la placa física.');
          return;
        }
        await serialWriterRef.current.write(`${clean}\n`);
      } else if (tab === 'ble' && bleCharRef.current) {
        await bleCharRef.current.writeValue(new TextEncoder().encode(`${clean}\n`));
      } else if (tab === 'wifi' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(clean);
      }
    } catch (err: unknown) {
      appendLog(`[TX Error] ${err instanceof Error ? err.message : 'Error al escribir en el canal activo'}`);
    }
  };

  // Control bidireccional GPIO adaptado a la placa real (incluye lógica activa en bajo en ESP8266 LED D4/GPIO2)
  const handleToggleGpio = async (ctrl: GpioControlItem) => {
    const nextLogical = !gpioStates[ctrl.gpio];
    setGpioStates((prev) => ({ ...prev, [ctrl.gpio]: nextLogical }));

    const electricalLevel = ctrl.activeLow ? (nextLogical ? 0 : 1) : nextLogical ? 1 : 0;
    const payload = JSON.stringify({
      cmd: 'GPIO_WRITE',
      board: boardProfile.id,
      pin: ctrl.gpio,
      label: ctrl.shortLabel,
      logical: nextLogical ? 1 : 0,
      value: electricalLevel,
      ...(ctrl.activeLow ? { activeLow: true } : {}),
    });

    if (ctrl.activeLow) {
      appendLog(
        `[GPIO ${ctrl.label}] Estado lógico ${nextLogical ? 'ON' : 'OFF'} → nivel eléctrico ${electricalLevel === 0 ? 'LOW (0)' : 'HIGH (1)'} (LED activo en bajo).`,
      );
    }
    await sendCommand(payload);
  };

  const handleFlashDownload = () => {
    const code = effectiveCode || '// Genera primero el código en el Editor de Bloques';
    const ext =
      boardProfile.family === 'STM32' && effectiveLanguage === 'arduino'
        ? 'ino'
        : effectiveLanguage === 'micropython'
          ? 'py'
          : 'ino';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeProject?.name || 'firmware_magia').replace(/\s+/g, '_')}_${boardProfile.id}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    appendLog(`[Firmware] Exportado (.${ext}) para ${boardProfile.name} (${activeFqbn}).`);
    if (effectiveLanguage === 'arduino') {
      appendLog(
        `[Guía Carga C++] Abre el .ino en Arduino IDE (placa: ${boardProfile.name}) o ejecuta: arduino-cli compile --fqbn ${activeFqbn} && arduino-cli upload --fqbn ${activeFqbn}`,
      );
    } else {
      appendLog(
        `[Guía Carga MicroPython] Conecta tu ${boardProfile.shortName} por USB y pulsa "Ejecutar MicroPython REPL" para cargarlo al instante sin compilar.`,
      );
    }
    setSnackbar(`Firmware .${ext} descargado para ${boardProfile.shortName}.`);
  };

  // Ejecución directa de MicroPython por REPL Web Serial (0% costo de servidor)
  const handleRunMicroPythonRepl = async () => {
    if (!effectiveCode) {
      setSnackbar('Tu proyecto no tiene código todavía. Genera MicroPython en el Editor de Bloques.');
      return;
    }
    if (effectiveLanguage !== 'micropython') {
      appendLog(
        `[Aviso REPL] El código actual está en Arduino C++ (${activeFqbn}). Para carga instantánea por Web Serial REPL, cambia el lenguaje a MicroPython en el Editor de Bloques; para C++, usa "Compilar / Verificar" o "Exportar Firmware (.ino)".`,
      );
      setSnackbar('El código actual es C++. Cambia a MicroPython para REPL o exporta .ino.');
      return;
    }
    if (!serialConnected || !serialWriterRef.current) {
      setSnackbar(`Conecta primero tu ${boardProfile.shortName} por USB (Web Serial) para ejecutar MicroPython en vivo.`);
      return;
    }

    setRunningRepl(true);
    try {
      appendLog(
        `[MicroPython REPL · ${boardProfile.shortName}] Interrumpiendo script previo (Ctrl-C) y entrando en Paste Mode (Ctrl-E)...`,
      );
      await serialWriterRef.current.write('\x03\x03');
      await new Promise((r) => setTimeout(r, 120));
      await serialWriterRef.current.write('\x05');
      await new Promise((r) => setTimeout(r, 120));

      const lines = effectiveCode.split(/\r?\n/);
      for (const line of lines) {
        await serialWriterRef.current.write(`${line}\r\n`);
      }
      await new Promise((r) => setTimeout(r, 100));
      await serialWriterRef.current.write('\x04'); // Ctrl-D ejecuta el bloque
      appendLog(
        `[MicroPython REPL] ${lines.length} líneas enviadas y ejecutadas directamente en ${boardProfile.name}.`,
      );
      setSnackbar(`Código MicroPython ejecutado en ${boardProfile.shortName}.`);
    } catch (err: unknown) {
      appendLog(`[REPL Error] ${err instanceof Error ? err.message : 'Error al escribir en puerto USB'}`);
    } finally {
      setRunningRepl(false);
    }
  };

  // Compilación aislada / Verificación de firmware en backend con FQBN exacto
  const handleCompileFirmware = async () => {
    if (!effectiveCode) {
      setSnackbar('Genera o escribe primero tu código en el Editor de Bloques antes de compilar.');
      return;
    }
    setCompiling(true);
    appendLog(
      `[Compilador] Verificando firmware ${effectiveLanguage === 'micropython' ? 'MicroPython' : 'Arduino C++'} para ${boardProfile.name} (${activeFqbn})...`,
    );
    try {
      // Etiqueta de comentario no intrusiva para que backend detecte el FQBN exacto (esp8266/esp32/arduino/stm32)
      const boardTag =
        effectiveLanguage === 'micropython'
          ? `# @magia-board: ${boardProfileId}\n`
          : `// @magia-board: ${boardProfileId}\n`;
      const taggedCode = effectiveCode.includes('@magia-board:')
        ? effectiveCode
        : `${boardTag}${effectiveCode}`;

      const result = await projectsApi.compile({
        code: taggedCode,
        boardType: boardProfile.backendBoardType,
        language: effectiveLanguage,
        projectName: activeProject?.name,
      });

      result.logs.forEach((line) => appendLog(`[Build] ${line}`));
      result.warnings.forEach((w) => appendLog(`[WARN] ${w}`));
      result.errors.forEach((e) => appendLog(`[ERROR] ${e}`));

      if (result.success && result.binaryBase64 && result.binaryFilename) {
        const bytes = Uint8Array.from(atob(result.binaryBase64), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = result.binaryFilename;
        a.click();
        URL.revokeObjectURL(url);
        setSnackbar(`¡Binario compilado (${result.binaryFilename}) descargado listo para flashear!`);
      } else if (result.success) {
        if (result.mode === 'micropython-repl') {
          appendLog(
            `[Carga Física · MicroPython] Conecta tu ${boardProfile.shortName} por USB y pulsa "Ejecutar MicroPython REPL" para subir el script en vivo.`,
          );
          setSnackbar('MicroPython validado. Usa "Ejecutar MicroPython REPL" para cargarlo al instante.');
        } else {
          appendLog(
            `[Opciones de Carga Física para ${boardProfile.name}]`,
          );
          appendLog(
            '  1) MicroPython REPL (instantáneo por Web Serial): cambia a MicroPython en Bloques si tu placa tiene firmware MicroPython.',
          );
          appendLog(
            `  2) Arduino C++: descarga .ino con "Exportar Firmware" o usa arduino-cli compile --fqbn ${result.fqbn}`,
          );
          setSnackbar(`Código verificado para ${boardProfile.shortName} (${result.fqbn}).`);
        }
      } else {
        setSnackbar(`Errores detectados (${result.errors.length}). Revisa el Monitor Serial.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al compilar';
      appendLog(`[Compilador Error] ${msg}`);
      setSnackbar(msg);
    } finally {
      setCompiling(false);
    }
  };

  const handleToggleLptBit = (bitIndex: number) => {
    if (!hasPremiumLicense) {
      setSnackbar('El Puente de Hardware Legado (LPT) requiere Plan Ingeniero Pro.');
      return;
    }
    const nextBits = [...lptBits];
    nextBits[bitIndex] = !nextBits[bitIndex];
    setLptBits(nextBits);
    const byteValue = nextBits.reduce((acc, bit, idx) => (bit ? acc | (1 << idx) : acc), 0);
    const hexByte = `0x${byteValue.toString(16).toUpperCase().padStart(2, '0')}`;

    window.postMessage(
      {
        source: 'control-magia-web',
        type: 'LPT_WRITE',
        payload: { address: lptAddress, value: byteValue, hex: hexByte },
      },
      '*',
    );
    appendLog(`[Puente LPT ${lptAddress}] Enviado byte ${hexByte} (bin: ${byteValue.toString(2).padStart(8, '0')})`);
  };

  const lptByteValue = lptBits.reduce((acc, bit, idx) => (bit ? acc | (1 << idx) : acc), 0);

  return (
    <DashboardLayout title="Conectar Hardware Real">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Selector de proyecto + selector de placa real + botones de compilación y carga */}
        <Paper
          sx={{
            p: 2,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
              <FormControl size="small" sx={{ minWidth: 230 }}>
                <InputLabel>Proyecto / Firmware</InputLabel>
                <Select
                  value={activeProjectId}
                  label="Proyecto / Firmware"
                  onChange={(e) => {
                    const nextId = e.target.value;
                    selectProject(nextId);
                    setSearchParams({ projectId: nextId }, { replace: true });
                  }}
                >
                  {projects.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name} ({p.id === activeProjectId ? boardProfile.shortName : p.boardType})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 250 }}>
                <InputLabel>Placa Física Destino</InputLabel>
                <Select
                  value={boardProfileId}
                  label="Placa Física Destino"
                  onChange={(e) => {
                    const nextId = e.target.value as BoardProfileId;
                    setBoardProfileId(nextId);
                    appendLog(`[Placa Activa] Cambiada a ${BOARD_PROFILE_LIST.find((b) => b.id === nextId)?.name || nextId} (${BOARD_PROFILE_FQBN[nextId]}).`);
                  }}
                >
                  {BOARD_PROFILE_LIST.map((bp) => (
                    <MenuItem key={bp.id} value={bp.id}>
                      {bp.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={compiling ? <CircularProgress size={16} color="inherit" /> : <BuildCircleRoundedIcon />}
                disabled={compiling}
                onClick={handleCompileFirmware}
              >
                {compiling ? 'Verificando...' : 'Compilar / Verificar'}
              </Button>
              <Button
                variant="contained"
                color="success"
                startIcon={runningRepl ? <CircularProgress size={16} color="inherit" /> : <TerminalRoundedIcon />}
                disabled={runningRepl}
                onClick={handleRunMicroPythonRepl}
              >
                Ejecutar MicroPython REPL
              </Button>
              <Button
                variant="contained"
                color="primary"
                startIcon={<UploadRoundedIcon />}
                onClick={handleFlashDownload}
              >
                Exportar Firmware ({boardProfile.shortName})
              </Button>
            </Box>
          </Box>

          {/* Barra informativa de placa real, FQBN y sincronización viva con Bloques */}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Placa: ${boardProfile.name}`}
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              variant="outlined"
              label={`FQBN: ${activeFqbn}`}
              sx={{ fontFamily: 'monospace' }}
            />
            <Chip
              size="small"
              color={effectiveLanguage === 'micropython' ? 'success' : 'info'}
              variant="outlined"
              label={effectiveLanguage === 'micropython' ? 'Lenguaje: MicroPython (REPL listo)' : 'Lenguaje: Arduino C++'}
            />
            <Chip
              size="small"
              color={effectiveCode ? 'success' : 'warning'}
              variant="outlined"
              label={
                !effectiveCode
                  ? 'Sin código en workspace'
                  : hasUnsavedLiveCode
                    ? 'Código vivo sincronizado desde Bloques'
                    : `Código listo (${effectiveCode.split('\n').length} líneas)`
              }
            />
            {serialConnected && (
              <Chip
                size="small"
                color="success"
                label={`USB Activo: ${serialPortLabel} (${baudRate} bps)`}
                sx={{ fontWeight: 700 }}
              />
            )}
            <Button
              size="small"
              startIcon={<ExtensionRoundedIcon />}
              onClick={() => navigate(activeProjectId ? `/ide/blocks?projectId=${activeProjectId}` : '/ide/blocks')}
              sx={{ ml: 'auto' }}
            >
              Volver a Bloques
            </Button>
          </Box>
        </Paper>

        {/* Pestañas de Protocolos */}
        <Paper sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
            <Tab value="usb" icon={<UsbRoundedIcon />} iconPosition="start" label="USB (Web Serial)" />
            <Tab value="ble" icon={<BluetoothRoundedIcon />} iconPosition="start" label="Bluetooth BLE (ESP32)" />
            <Tab value="wifi" icon={<WifiRoundedIcon />} iconPosition="start" label="Wi-Fi (WebSockets)" />
            <Tab
              value="lpt"
              icon={<SettingsInputComponentRoundedIcon />}
              iconPosition="start"
              label="Puente Legado LPT (Premium)"
            />
          </Tabs>
        </Paper>

        <Grid container spacing={2.5}>
          {/* Panel de Conexión y Control */}
          <Grid item xs={12} md={6}>
            <Paper
              sx={{
                p: 3,
                borderRadius: 3.5,
                border: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              {tab === 'usb' && (
                <>
                  {/* Barra superior USB con interruptor Auto-Detección de Módulo (ON / OFF) */}
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 1,
                      pb: 1,
                      borderBottom: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="h6" fontWeight={800}>
                        Conexión USB — Web Serial API
                      </Typography>
                      <Chip
                        size="small"
                        color={serialConnected ? 'success' : 'default'}
                        label={serialConnected ? `Conectado (${baudRate} bps)` : 'Desconectado'}
                      />
                    </Box>

                    <Tooltip
                      title={
                        autoDetectModule
                          ? 'Escanea automáticamente puertos USB del sistema y reconecta si hay 1 módulo autorizado libre.'
                          : 'Modo Manual: detiene el escaneo y la reconexión automática hasta que pulses "Buscar y Conectar Puerto USB".'
                      }
                      arrow
                    >
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Switch
                            size="small"
                            color="success"
                            checked={autoDetectModule}
                            onChange={(e) => handleToggleAutoDetect(e.target.checked)}
                          />
                        }
                        label={
                          <Typography variant="caption" fontWeight={800}>
                            Auto-Detección de Módulo: {autoDetectModule ? 'ON' : 'OFF'}
                          </Typography>
                        }
                      />
                    </Tooltip>
                  </Box>

                  {/* Insignia de chip y puerto detectado (ej. CH340 · /dev/ttyUSB0) */}
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 1,
                      px: 1.5,
                      py: 1,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: autoDetectModule ? 'rgba(0, 212, 255, 0.35)' : 'divider',
                      bgcolor: autoDetectModule ? 'rgba(0, 212, 255, 0.06)' : 'action.hover',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <RadarRoundedIcon
                        fontSize="small"
                        color={autoDetectModule ? 'primary' : 'disabled'}
                      />
                      {!autoDetectModule ? (
                        <Typography variant="caption" color="text.secondary">
                          <strong>Modo Manual activo:</strong> elige tu placa destino y pulsa «Buscar y Conectar Puerto USB».
                        </Typography>
                      ) : scanningUsb ? (
                        <Typography variant="caption" color="text.secondary">
                          Escaneando puertos USB y chips seriales...
                        </Typography>
                      ) : detectedChipInfo || systemSerialPorts.length > 0 ? (
                        <>
                          {(() => {
                            const chipBadge =
                              detectedChipInfo?.shortChip ||
                              (systemSerialPorts[0] ? getShortChipFromSystemPort(systemSerialPorts[0]) : 'USB-Serial');
                            const pathSuffix = systemSerialPorts[0]?.path
                              ? ` · ${systemSerialPorts[0].path}`
                              : '';
                            const fullTooltip = detectedChipInfo
                              ? `${detectedChipInfo.vendorName} — ${detectedChipInfo.boardHint}${
                                  detectedChipInfo.vidHex
                                    ? ` (VID:PID ${detectedChipInfo.vidHex}:${detectedChipInfo.pidHex})`
                                    : ''
                                }`
                              : systemSerialPorts[0]?.vendorHint || 'Dispositivo USB-Serial';

                            return (
                              <Tooltip title={fullTooltip} arrow>
                                <Chip
                                  size="small"
                                  color={serialConnected ? 'success' : 'info'}
                                  label={`${chipBadge}${pathSuffix}`}
                                  sx={{ fontWeight: 800, fontFamily: 'monospace' }}
                                />
                              </Tooltip>
                            );
                          })()}
                          {systemSerialPorts.slice(1, 3).map((extraPort) => (
                            <Tooltip key={extraPort.path} title={`${extraPort.label} — ${extraPort.vendorHint}`} arrow>
                              <Chip
                                size="small"
                                variant="outlined"
                                label={`${getShortChipFromSystemPort(extraPort)} · ${extraPort.path}`}
                                sx={{ fontFamily: 'monospace' }}
                              />
                            </Tooltip>
                          ))}
                          <Typography variant="caption" color="text.secondary">
                            {detectedChipInfo
                              ? `${detectedChipInfo.vendorName} (${detectedChipInfo.boardHint})`
                              : systemSerialPorts[0]?.vendorHint}
                            {authorizedPortsCount > 0 ? ` · ${authorizedPortsCount} autorizado(s)` : ''}
                          </Typography>
                        </>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Sin módulos USB-Serial detectados. Conecta tu placa por cable de datos USB.
                        </Typography>
                      )}
                    </Box>

                    {autoDetectModule && (
                      <Button
                        size="small"
                        variant="text"
                        disabled={scanningUsb}
                        startIcon={
                          scanningUsb ? (
                            <CircularProgress size={14} color="inherit" />
                          ) : (
                            <RefreshRoundedIcon fontSize="small" />
                          )
                        }
                        onClick={() => {
                          manualDisconnectRef.current = false;
                          void scanUsbModules(true, 'manual');
                        }}
                      >
                        Re-escanear
                      </Button>
                    )}
                  </Box>

                  <Typography variant="body2" color="text.secondary">
                    Compatible con <strong>ESP8266 NodeMCU v3 / Wemos / OLED</strong>, <strong>ESP32</strong>,{' '}
                    <strong>Arduino UNO</strong> y <strong>STM32</strong> (chips CH340, CP2102, FTDI o USB nativo).
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                    <FormControl size="small" sx={{ minWidth: 140 }}>
                      <InputLabel>Baudios</InputLabel>
                      <Select
                        value={baudRate}
                        label="Baudios"
                        onChange={(e) => void handleBaudRateChange(Number(e.target.value))}
                      >
                        <MenuItem value={9600}>9600</MenuItem>
                        <MenuItem value={57600}>57600</MenuItem>
                        <MenuItem value={74880}>74880 (ESP8266 Boot)</MenuItem>
                        <MenuItem value={115200}>115200</MenuItem>
                      </Select>
                    </FormControl>

                    {!serialConnected ? (
                      <Button
                        variant="contained"
                        color="primary"
                        disabled={serialConnecting}
                        startIcon={serialConnecting ? <CircularProgress size={16} color="inherit" /> : <UsbRoundedIcon />}
                        onClick={handleConnectSerial}
                      >
                        {serialConnecting ? 'Conectando...' : 'Buscar y Conectar Puerto USB'}
                      </Button>
                    ) : (
                      <Button
                        variant="contained"
                        color="error"
                        startIcon={<LinkOffRoundedIcon />}
                        onClick={handleDisconnectSerial}
                      >
                        🔌 Desconectar Puerto USB
                      </Button>
                    )}
                  </Box>

                  <Alert severity="info" sx={{ py: 0.5 }}>
                    <Typography variant="caption" display="block">
                      <strong>Flujo de carga física ({boardProfile.shortName}):</strong>{' '}
                      {effectiveLanguage === 'micropython'
                        ? 'MicroPython detectado — conecta USB y pulsa "Ejecutar MicroPython REPL" para subir tu código al instante.'
                        : `Arduino C++ detectado (${activeFqbn}) — usa "Compilar / Verificar" y "Exportar Firmware" (.ino) para flashear con Arduino IDE / arduino-cli, o cambia a MicroPython en Bloques para carga instantánea por Web Serial.`}
                    </Typography>
                  </Alert>
                </>
              )}

              {tab === 'ble' && (
                <>
                  <Typography variant="h6" fontWeight={800}>
                    Conexión Bluetooth Low Energy (ESP32 BLE)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Escanea dispositivos ESP32 cercanos con servicio Nordic UART BLE desde tu navegador.
                    {boardProfile.family === 'ESP8266' &&
                      ' (Nota: ESP8266 no incluye Bluetooth nativo; usa USB Web Serial o Wi-Fi WebSockets).'}
                  </Typography>
                  <Button variant="contained" color="primary" startIcon={<BluetoothRoundedIcon />} onClick={handleConnectBle}>
                    {bleConnected ? `Conectado: ${bleDeviceName}` : 'Escanear Dispositivos BLE'}
                  </Button>
                </>
              )}

              {tab === 'wifi' && (
                <>
                  <Typography variant="h6" fontWeight={800}>
                    Conexión Wi-Fi — WebSockets en Tiempo Real
                  </Typography>
                  <TextField
                    size="small"
                    label={`Dirección WebSocket de tu ${boardProfile.shortName}`}
                    value={wsUrl}
                    onChange={(e) => setWsUrl(e.target.value)}
                    fullWidth
                  />
                  <Button
                    variant="contained"
                    color={wsConnected ? 'error' : 'primary'}
                    startIcon={<WifiRoundedIcon />}
                    onClick={handleToggleWifi}
                  >
                    {wsConnected ? 'Desconectar WebSocket' : 'Conectar por Wi-Fi'}
                  </Button>
                </>
              )}

              {tab === 'lpt' && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="h6" fontWeight={800}>
                      Puente Hardware Legado — Puerto Paralelo (LPT)
                    </Typography>
                    <Chip
                      label={extensionDetected ? 'Extensión Chrome Detectada' : 'Extensión No Detectada'}
                      color={extensionDetected ? 'success' : 'warning'}
                      size="small"
                    />
                  </Box>

                  {!hasPremiumLicense && (
                    <Alert
                      severity="warning"
                      icon={<LockRoundedIcon />}
                      action={
                        <Button size="small" color="inherit" onClick={() => navigate('/pricing')}>
                          Ver Pro
                        </Button>
                      }
                    >
                      El control de puerto paralelo LPT (Extensión Chrome + App Host Electron) forma parte del plan{' '}
                      <strong>Ingeniero / Maker Pro</strong>.
                    </Alert>
                  )}

                  <FormControl size="small" sx={{ maxWidth: 200 }}>
                    <InputLabel>Dirección Base LPT</InputLabel>
                    <Select value={lptAddress} label="Dirección Base LPT" onChange={(e) => setLptAddress(e.target.value)}>
                      {LPT_ADDRESSES.map((addr) => (
                        <MenuItem key={addr} value={addr}>
                          LPT ({addr})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <Typography variant="subtitle2" fontWeight={700}>
                    Pines de Datos D0–D7 · Valor: 0x{lptByteValue.toString(16).toUpperCase().padStart(2, '0')} (
                    {lptByteValue.toString(2).padStart(8, '0')})
                  </Typography>

                  <Grid container spacing={1}>
                    {lptBits.map((bit, idx) => (
                      <Grid item xs={3} key={idx}>
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 1,
                            textAlign: 'center',
                            borderColor: bit ? '#00D4FF' : 'divider',
                            cursor: 'pointer',
                          }}
                          onClick={() => handleToggleLptBit(idx)}
                        >
                          <Typography variant="caption" fontWeight={800} display="block">
                            D{idx}
                          </Typography>
                          <Chip label={bit ? '1' : '0'} size="small" color={bit ? 'primary' : 'default'} />
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </>
              )}

              {/* Control Bidireccional Modo Esclavo adaptado a los pines reales de boardProfile */}
              {tab !== 'lpt' && (
                <Box sx={{ mt: 1, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
                    <Typography variant="subtitle2" fontWeight={800}>
                      Control Bidireccional GPIO — {boardProfile.shortName} ({boardProfile.voltage})
                    </Typography>
                    {boardProfile.ledActiveLow && (
                      <Chip
                        size="small"
                        color="info"
                        variant="outlined"
                        label="LED integrado activo en BAJO (LOW=ON)"
                      />
                    )}
                  </Box>
                  <Grid container spacing={1.25}>
                    {boardGpioControls.map((ctrl) => {
                      const isOn = Boolean(gpioStates[ctrl.gpio]);
                      const electricalLabel = ctrl.activeLow
                        ? isOn
                          ? 'LOW · ON'
                          : 'HIGH · OFF'
                        : isOn
                          ? 'HIGH · ON'
                          : 'LOW · OFF';

                      return (
                        <Grid item xs={12} sm={6} key={ctrl.gpio}>
                          <Tooltip
                            title={
                              ctrl.activeLow
                                ? `${ctrl.label}: en ${boardProfile.shortName} el LED integrado se enciende con nivel LOW (0) y se apaga con HIGH (1).`
                                : ctrl.notes || `Control digital en vivo sobre ${ctrl.label}`
                            }
                            arrow
                          >
                            <Paper
                              variant="outlined"
                              sx={{
                                px: 1.5,
                                py: 0.75,
                                borderRadius: 2,
                                borderColor: isOn
                                  ? '#00D4FF'
                                  : ctrl.inUseByBlocks
                                    ? 'rgba(0, 245, 212, 0.45)'
                                    : 'divider',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 1,
                              }}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={700} noWrap>
                                  {ctrl.label}
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
                                  <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                    {electricalLabel}
                                  </Typography>
                                  {ctrl.inUseByBlocks && (
                                    <Chip
                                      size="small"
                                      label="En Bloques"
                                      color="success"
                                      variant="outlined"
                                      sx={{ height: 18, fontSize: '0.65rem' }}
                                    />
                                  )}
                                </Box>
                              </Box>
                              <Switch
                                checked={isOn}
                                onChange={() => void handleToggleGpio(ctrl)}
                                color="primary"
                              />
                            </Paper>
                          </Tooltip>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Terminal / Monitor Serial */}
          <Grid item xs={12} md={6}>
            <Paper
              sx={{
                p: 2.5,
                borderRadius: 3.5,
                backgroundColor: '#070D20',
                color: '#E2E8F0',
                border: '1px solid rgba(0, 212, 255, 0.28)',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                <Typography variant="subtitle1" fontWeight={800} color="#00D4FF">
                  Monitor / Terminal Serial ({boardProfile.shortName})
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  {serialConnected && (
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      onClick={handleDisconnectSerial}
                      sx={{ py: 0.25 }}
                    >
                      🔌 Desconectar USB
                    </Button>
                  )}
                  <Button size="small" onClick={() => setLogs([])} sx={{ color: '#94A3B8' }}>
                    Limpiar
                  </Button>
                </Box>
              </Box>

              <Box
                sx={{
                  flexGrow: 1,
                  minHeight: 280,
                  maxHeight: 390,
                  overflowY: 'auto',
                  p: 1.5,
                  borderRadius: 2,
                  backgroundColor: '#040814',
                  fontFamily: 'monospace',
                  fontSize: '0.8rem',
                  lineHeight: 1.6,
                  color: '#38BDF8',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {logs.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </Box>

              <Box
                component="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendCommand(commandInput);
                  setCommandInput('');
                }}
                sx={{ display: 'flex', gap: 1 }}
              >
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Enviar comando serial (ej. LED:1 o STATUS)..."
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  sx={{
                    input: { color: '#FFFFFF' },
                    fieldset: { borderColor: 'rgba(0,212,255,0.3)' },
                  }}
                />
                <Button type="submit" variant="contained" color="primary" endIcon={<SendRoundedIcon />}>
                  Enviar
                </Button>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={3800}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </DashboardLayout>
  );
};
