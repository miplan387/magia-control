import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  LinearProgress,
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
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded';
import DeveloperBoardRoundedIcon from '@mui/icons-material/DeveloperBoardRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import { ESPLoader, Transport } from 'esptool-js';
import type { IEspLoaderTerminal } from 'esptool-js';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { apiRequest, billingApi, projectsApi } from '../lib/api';
import type { CompileResult } from '../lib/api';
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
  setSignals?: (signals: {
    dataTerminalReady?: boolean;
    requestToSend?: boolean;
    break?: boolean;
  }) => Promise<void>;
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

interface CompileArtifact {
  address: number;
  filename: string;
  dataBase64: string;
}

type CompileResultWithArtifacts = CompileResult & {
  artifacts?: CompileArtifact[];
};

interface FlashModalState {
  open: boolean;
  status: 'running' | 'success' | 'error';
  mode: 'esp-flash' | 'micropython-repl';
  step: 1 | 2 | 3 | 4;
  progress: number;
  bytesWritten: number;
  bytesTotal: number;
  currentAddress: string;
  detectedRomChip: string;
  logs: string[];
  errorMessage: string | null;
  showConsole: boolean;
  offerInoFallback: boolean;
}

const INITIAL_FLASH_MODAL: FlashModalState = {
  open: false,
  status: 'running',
  mode: 'esp-flash',
  step: 1,
  progress: 0,
  bytesWritten: 0,
  bytesTotal: 0,
  currentAddress: '0x00000',
  detectedRomChip: '',
  logs: [],
  errorMessage: null,
  showConsole: false,
  offerInoFallback: false,
};

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function formatHexAddress(address: number): string {
  return `0x${address.toString(16).toUpperCase().padStart(5, '0')}`;
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

interface HardwareDiagnosticReport {
  chipName: string;
  chipDescription: string;
  chipRevision: string;
  features: string[];
  crystalMhz: number | null;
  macAddress: string;
  usbBridgeLabel: string;
  usbVidPid: string;
  systemPortPath: string;
  flashSizeLabel: string;
  flashSizeMbit: string;
  flashTotalBytes: number;
  flashIdHex: string;
  flashManufacturer: string;
  firmwareBytes: number;
  firmwarePercent: number;
  sramLabel: string;
  sramDetail: string;
  eepromNvsLabel: string;
  eepromNvsDetail: string;
  bootloaderOffsetHex: string;
  uartDateHex: string;
  uartClkDivHex: string;
  voltage: string;
  bootModeLabel: string;
  memoryRegions: Array<{ name: string; range: string; sizeKb: number }>;
  isEspSiliconRead: boolean;
}

interface InspectModalState {
  open: boolean;
  loading: boolean;
  statusText: string;
  error: string | null;
  report: HardwareDiagnosticReport | null;
}

interface SerialAlertItem {
  id: string;
  code: string;
  time: string;
  title: string;
  recommendation: string;
}

/**
 * Pulsa un reinicio hardware limpio asegurando GPIO0 = HIGH (DTR=false) y pulso RST (RTS true -> 120ms -> false -> 250ms)
 * para forzar arranque normal desde Flash (boot mode:(3,6)) y evitar Fatal exception (28) tras esptool-js.
 */
async function pulseHardwareBootReset(
  transport: Transport | null,
  port: SerialPortLike | null,
): Promise<void> {
  let pulsedViaTransport = false;
  if (transport) {
    try {
      await transport.setDTR(false);
      await transport.setRTS(true);
      await new Promise((r) => setTimeout(r, 120));
      await transport.setRTS(false);
      await new Promise((r) => setTimeout(r, 250));
      pulsedViaTransport = true;
    } catch {
      // Fallback directo sobre SerialPort
    }
  }

  if (port?.setSignals && (port.readable || port.writable)) {
    try {
      await port.setSignals({ dataTerminalReady: false, requestToSend: true });
      await new Promise((r) => setTimeout(r, 120));
      await port.setSignals({ dataTerminalReady: false, requestToSend: false });
      if (!pulsedViaTransport) {
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch {
      // Ignorar si el puerto ya se cerró o no soporta control de señales
    }
  }
}

/**
 * Sanitiza ruido binario del bootloader ROM del ESP8266 (74880 bps leídos a 115200 bps):
 * elimina caracteres de reemplazo UTF-8 (\uFFFD) y bytes de control ASCII no imprimibles,
 * recorta prefijo ROM pegado al primer mensaje legible (ej. "...\uFFFDHola" -> "Hola")
 * y descarta líneas que sean únicamente ruido ROM sin texto útil.
 */
function sanitizeSerialRxLine(rawLine: string): string {
  if (!rawLine) return '';

  const romNoiseRe = /[\uFFFD\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
  const hadRomNoise = romNoiseRe.test(rawLine);

  // Si hubo ruido ROM pegado al inicio del mensaje del usuario, quedarnos con el tramo limpio posterior al último byte corrupto
  let candidate = rawLine;
  if (hadRomNoise) {
    const segments = rawLine.split(/[\uFFFD\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/);
    const lastCleanSegment = [...segments]
      .reverse()
      .find((seg) => (seg.match(/[A-Za-z0-9]/g) || []).length >= 3);
    if (lastCleanSegment) {
      // Quitar prefijo residual corto de símbolos típicos del bootloader (ej. "l$nBnlrll ") si va pegado a una palabra limpia
      candidate = lastCleanSegment.replace(/^[^A-Za-z0-9\s]+/, '');
    } else {
      return '';
    }
  }

  const cleaned = candidate
    .replace(/\uFFFD/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();

  if (!cleaned) return '';

  // Si provenía de ruido ROM o carece casi por completo de caracteres alfanuméricos válidos, descartar
  const alnumCount = (cleaned.match(/[A-Za-z0-9]/g) || []).length;
  if (hadRomNoise && alnumCount < 3) {
    return '';
  }

  // Detectar líneas 100% basura de símbolos no alfanuméricos largos (típico 74880 bps sin \uFFFD)
  if (cleaned.length >= 6 && alnumCount < 3) {
    return '';
  }

  return cleaned;
}

function detectSerialLineAlert(
  line: string,
  connectedAtMs: number,
): { code: string; title: string; recommendation: string } | null {
  if (/fatal\s+exception|exception\s*\(\d+\)|loadprohibited|storeprohibited/i.test(line)) {
    return {
      code: 'esp8266_fatal',
      title: 'Excepción crítica de CPU/RAM (ESP8266)',
      recommendation:
        'Excepción crítica detectada en el microcontrolador. Presiona el botón físico RST de la placa o desconecta y reconecta el cable USB para reiniciar limpio.',
    };
  }

  if (/guru\s+meditation\s+error|backtrace:|panic'?ed|abort\(\)\s+was\s+called/i.test(line)) {
    return {
      code: 'esp32_panic',
      title: 'Fallo de ejecución / Guru Meditation (ESP32)',
      recommendation:
        'Pulsa el botón físico EN/RST de la placa y revisa punteros nulos, memoria dinámica o uso accidental de pines reservados de Flash (GPIO 6–11).',
    };
  }

  if (/soft\s+wdt\s+reset|wdt\s+reset|task\s+watchdog|watchdog\s+got\s+triggered/i.test(line)) {
    return {
      code: 'wdt_reset',
      title: 'Bloqueo por Watchdog Timer (WDT)',
      recommendation:
        'El programa tardó demasiado sin ceder CPU; añade un pequeño delay(10) o yield() dentro del bucle.',
    };
  }

  if (/brownout\s+detector\s+was\s+triggered|rst\s+cause:\s*2\b/i.test(line)) {
    return {
      code: 'brownout',
      title: 'Caída de voltaje USB / Reset por alimentación',
      recommendation:
        'Caída de alimentación detectada; verifica el cable USB o usa un puerto con mayor corriente.',
    };
  }

  // Detección de trama ilegible / desajuste de baudios (ignorando los primeros 2500 ms de arranque ROM a 74880 bps
  // y evitando falsos positivos si la trama ya contiene texto ASCII legible como "Hola" o "MagIA-Control listo!")
  if (Date.now() - connectedAtMs > 2500 && line.length >= 8) {
    const cleanTail = sanitizeSerialRxLine(line);
    const hasReadableAsciiWord = /[A-Za-z]{3,}/.test(cleanTail);
    if (hasReadableAsciiWord) {
      return null;
    }

    let weirdCount = 0;
    for (let i = 0; i < line.length; i++) {
      const ch = line.charCodeAt(i);
      const isReplacement = ch === 0xfffd;
      const isControlNoise = (ch < 32 && ch !== 9) || ch === 127;
      const isExtendedGarbage = ch > 126 && !/[áéíóúÁÉÍÓÚñÑ¿¡°·•–—⚡🔬🔌]/u.test(line[i]);
      if (isReplacement || isControlNoise || isExtendedGarbage) {
        weirdCount++;
      }
    }
    if (weirdCount / line.length >= 0.45) {
      return {
        code: 'baud_mismatch',
        title: 'Trama ilegible / posible desajuste de baudios',
        recommendation:
          'Posible diferencia de baudios entre el código (Serial.begin) y el selector del Monitor (115200 / 9600).',
      };
    }
  }

  return null;
}

const INITIAL_INSPECT_MODAL: InspectModalState = {
  open: false,
  loading: false,
  statusText: '',
  error: null,
  report: null,
};

function decodeSpiFlashId(flashId: number): {
  manufacturer: string;
  idHex: string;
  fallbackSizeLabel: string;
  fallbackBytes: number;
} {
  const mfg = flashId & 0xff;
  const capacityCode = (flashId >> 16) & 0xff;
  const mfgHex = `0x${mfg.toString(16).toUpperCase().padStart(2, '0')}`;
  const mfgMap: Record<number, string> = {
    0xef: 'Winbond',
    0xc8: 'GigaDevice',
    0xe0: 'BergMicro',
    0xc2: 'Macronix',
    0x20: 'XMC / Micron',
    0x68: 'Boya / Zbit',
    0x5e: 'Zbit',
    0x85: 'Puya',
    0xa1: 'Fudan Micro',
  };
  const mfgName = mfgMap[mfg] ? `${mfgMap[mfg]} (${mfgHex})` : `SPI Flash (${mfgHex})`;

  const capMap: Record<number, { label: string; bytes: number }> = {
    0x12: { label: '256KB', bytes: 256 * 1024 },
    0x13: { label: '512KB', bytes: 512 * 1024 },
    0x14: { label: '1MB', bytes: 1024 * 1024 },
    0x15: { label: '2MB', bytes: 2 * 1024 * 1024 },
    0x16: { label: '4MB', bytes: 4 * 1024 * 1024 },
    0x17: { label: '8MB', bytes: 8 * 1024 * 1024 },
    0x18: { label: '16MB', bytes: 16 * 1024 * 1024 },
    0x19: { label: '32MB', bytes: 32 * 1024 * 1024 },
  };
  const cap = capMap[capacityCode] || { label: '4MB', bytes: 4 * 1024 * 1024 };
  const idHex = `0x${flashId.toString(16).toUpperCase().padStart(6, '0')}`;
  return {
    manufacturer: mfgName,
    idHex,
    fallbackSizeLabel: cap.label,
    fallbackBytes: cap.bytes,
  };
}

function parseFlashSizeToBytes(sizeLabel?: string): number {
  if (!sizeLabel) return 0;
  const m = sizeLabel.toUpperCase().match(/^(\d+(?:\.\d+)?)\s*(KB|MB)/);
  if (!m) return 0;
  const num = Number(m[1]);
  return m[2] === 'MB' ? Math.round(num * 1024 * 1024) : Math.round(num * 1024);
}

function getArchitectureMemories(chipHint: string, profile: BoardProfile): {
  sramLabel: string;
  sramDetail: string;
  eepromNvsLabel: string;
  eepromNvsDetail: string;
  defaultFlashBytes: number;
  defaultFlashLabel: string;
  defaultFeatures: string[];
} {
  const upper = chipHint.toUpperCase();
  if (upper.includes('8266') || upper.includes('8285') || profile.family === 'ESP8266') {
    return {
      sramLabel: '160 KB SRAM (80 KB DRAM + 32 KB IRAM)',
      sramDetail: '~80 KB DRAM disponibles para variables de usuario y stack Wi-Fi',
      eepromNvsLabel: '4 KB EEPROM emulada + FS (LittleFS/SPIFFS)',
      eepromNvsDetail: 'Sector dedicado al final de la Flash SPI para persistencia',
      defaultFlashBytes: 4 * 1024 * 1024,
      defaultFlashLabel: '4MB',
      defaultFeatures: ['Wi-Fi 802.11 b/g/n', 'Tensilica L106 32-bit (80/160 MHz)', 'ADC 10-bit (A0)'],
    };
  }
  if (upper.includes('S3') || profile.id === 'esp32_s3') {
    return {
      sramLabel: '512 KB SRAM (IRAM + DRAM) + PSRAM opc.',
      sramDetail: 'Dual-Core Xtensa LX7 con aceleración vectorial IA',
      eepromNvsLabel: '20 KB NVS (Non-Volatile Storage)',
      eepromNvsDetail: 'Partición NVS clave-valor en Flash SPI',
      defaultFlashBytes: 8 * 1024 * 1024,
      defaultFlashLabel: '8MB',
      defaultFeatures: ['Wi-Fi', 'BLE 5.0', 'Dual-Core 240MHz', 'USB OTG Nativo'],
    };
  }
  if (upper.includes('C3') || profile.id === 'esp32_c3') {
    return {
      sramLabel: '400 KB SRAM (16 KB cache + DRAM/IRAM)',
      sramDetail: 'Núcleo RISC-V 32-bit hasta 160 MHz',
      eepromNvsLabel: '20 KB NVS (Non-Volatile Storage)',
      eepromNvsDetail: 'Partición NVS en Flash SPI interna/externa',
      defaultFlashBytes: 4 * 1024 * 1024,
      defaultFlashLabel: '4MB',
      defaultFeatures: ['Wi-Fi', 'BLE 5.0', 'RISC-V 160MHz', 'USB Serial/JTAG'],
    };
  }
  if (upper.includes('ESP32') || profile.family === 'ESP32') {
    return {
      sramLabel: '520 KB SRAM (IRAM + DRAM)',
      sramDetail: '320 KB DRAM + 200 KB IRAM compartidos (Dual-Core 240 MHz)',
      eepromNvsLabel: '20 KB NVS (Non-Volatile Storage)',
      eepromNvsDetail: 'Almacenamiento persistente clave-valor en tabla de particiones',
      defaultFlashBytes: 4 * 1024 * 1024,
      defaultFlashLabel: '4MB',
      defaultFeatures: ['Wi-Fi', 'Bluetooth Classic + BLE', 'Dual-Core 240MHz'],
    };
  }
  if (profile.family === 'Arduino') {
    return {
      sramLabel: '2 KB SRAM (ATmega328P)',
      sramDetail: 'Memoria de variables en tiempo de ejecución (16 MHz)',
      eepromNvsLabel: '1 KB EEPROM integrada',
      eepromNvsDetail: '1024 bytes de memoria no volátil interna del AVR',
      defaultFlashBytes: 32 * 1024,
      defaultFlashLabel: '32KB',
      defaultFeatures: ['AVR 8-bit 16MHz', '6 canales PWM', '6 canales ADC 10-bit', 'Lógica 5V'],
    };
  }
  return {
    sramLabel: '20 KB SRAM (STM32F103C8T6)',
    sramDetail: 'ARM Cortex-M3 32-bit a 72 MHz',
    eepromNvsLabel: 'EEPROM emulada en páginas Flash',
    eepromNvsDetail: 'Almacenamiento no volátil en páginas de 1 KB',
    defaultFlashBytes: 64 * 1024,
    defaultFlashLabel: '64KB',
    defaultFeatures: ['ARM Cortex-M3 72MHz', 'ADC 12-bit', 'USB / CAN / I2C / SPI'],
  };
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
    effectiveCode: workspaceEffectiveCode,
    blocksCode,
    manualCode,
    activeCodeSource,
    setActiveCodeSource,
    language,
    usedPins,
    selectProject,
  } = useIdeWorkspace();

  const [tab, setTab] = useState<'usb' | 'ble' | 'wifi' | 'lpt'>('usb');
  const [previewFirmwareOpen, setPreviewFirmwareOpen] = useState(false);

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
  const flashingInProgressRef = useRef<boolean>(false);
  const serialConnectedAtRef = useRef<number>(0);

  // Estado Alertas Seriales en tiempo real (caja inferior amarilla en Monitor Serial)
  const [serialAlerts, setSerialAlerts] = useState<SerialAlertItem[]>([]);
  // Filtro de ruido del bootloader ROM (74880 baudios) activo por defecto
  const [filterRomNoise, setFilterRomNoise] = useState<boolean>(true);
  const filterRomNoiseRef = useRef<boolean>(true);
  useEffect(() => {
    filterRomNoiseRef.current = filterRomNoise;
  }, [filterRomNoise]);

  // Estado Modal de Progreso de Carga (esptool-js / MicroPython REPL)
  const [flashModal, setFlashModal] = useState<FlashModalState>(INITIAL_FLASH_MODAL);
  // Estado Modal de Diagnóstico de Silicio, Memorias y Registros
  const [inspectModal, setInspectModal] = useState<InspectModalState>(INITIAL_INSPECT_MODAL);
  const [lastCompiledFirmwareBytes, setLastCompiledFirmwareBytes] = useState<number>(0);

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

  // Registrar alerta en la caja amarilla inferior evitando duplicados consecutivos
  const pushSerialAlert = useCallback((code: string, title: string, recommendation: string) => {
    const time = new Date().toLocaleTimeString();
    setSerialAlerts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.code === code) {
        return [...prev.slice(0, -1), { ...last, time, title, recommendation }];
      }
      return [
        ...prev.slice(-19),
        {
          id: `${code}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          code,
          time,
          title,
          recommendation,
        },
      ];
    });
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
    () => (workspaceEffectiveCode || activeProject?.codeData || '').trim(),
    [workspaceEffectiveCode, activeProject?.codeData],
  );
  const hasBothCodeSources = Boolean(
    blocksCode.trim() && manualCode.trim() && blocksCode.trim() !== manualCode.trim(),
  );
  const hasUnsavedLiveCode = Boolean(
    workspaceEffectiveCode &&
      workspaceEffectiveCode.trim() &&
      workspaceEffectiveCode.trim() !== (activeProject?.codeData || '').trim(),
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
        pushSerialAlert(
          'usb_unplugged',
          'Desconexión física del cable USB',
          'El dispositivo se desconectó inesperadamente. Reconecta el cable USB y pulsa "Buscar y Conectar Puerto USB" (o usa Auto-Detección).',
        );
        void safeCloseSerialPort(port, true);
      };
      disconnectListenerRef.current = onPhysicalDisconnect;
      port.addEventListener?.('disconnect', onPhysicalDisconnect);

      serialPortRef.current = port;
      activeBaudRateRef.current = currentBaudRate;
      serialConnectedAtRef.current = Date.now();
      setSerialPortLabel(getUsbPortLabel(port));
      setSerialConnected(true);

      // Bucle de lectura asíncrono con buffer por líneas, sanitización ROM, detección de anomalías y limpieza en finally
      const processRxLine = (rawLine: string) => {
        const rawTrimmed = rawLine.trim();
        if (!rawTrimmed) return;
        const displayLine = filterRomNoiseRef.current
          ? sanitizeSerialRxLine(rawTrimmed)
          : rawTrimmed;
        if (displayLine) {
          appendLog(`[RX USB] ${displayLine}`);
        }
        const alert = detectSerialLineAlert(rawTrimmed, serialConnectedAtRef.current);
        if (alert) {
          pushSerialAlert(alert.code, alert.title, alert.recommendation);
        }
      };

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
                processRxLine(line);
              }
            }
          }
          if (buffer.trim()) {
            processRxLine(buffer);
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
    [appendLog, pushSerialAlert, safeCloseSerialPort],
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
              // Si el navegador mantiene el handle abierto sin lock, estabilizar DTR/RTS y reutilizar directamente
              if (typeof port.setSignals === 'function') {
                await port.setSignals({ dataTerminalReady: false, requestToSend: false }).catch(() => {});
              }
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
      // Estabilizar inmediatamente DTR=false y RTS=false para liberar RST/GPIO0 en puentes CH340/CP2102
      if (typeof port.setSignals === 'function') {
        await port.setSignals({ dataTerminalReady: false, requestToSend: false }).catch(() => {});
      }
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
            !flashingInProgressRef.current &&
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
      const errName = err instanceof Error ? err.name : '';
      const errMsg = err instanceof Error ? err.message : String(err || '');
      if (
        errName === 'InvalidStateError' ||
        errName === 'NetworkError' ||
        /already open|failed to open serial port|busy|permission|access denied/i.test(errMsg)
      ) {
        pushSerialAlert(
          'port_busy',
          'Puerto USB ocupado o bloqueado',
          'Cierra Arduino IDE, Monitor Serial u otra pestaña que use el puerto (en Linux: fuser -k /dev/ttyUSB0) y vuelve a conectar.',
        );
      }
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
        setLastCompiledFirmwareBytes(bytes.length);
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

  // Flujo unificado del botón principal "⚡ Cargar Código" (esptool-js Web Serial + MicroPython REPL)
  const appendFlashLog = useCallback((line: string) => {
    const clean = line.replace(/\r/g, '').trimEnd();
    if (!clean.trim()) return;
    setFlashModal((prev) => ({
      ...prev,
      logs: [...prev.logs.slice(-160), clean],
    }));
  }, []);

  const handleUploadCode = async () => {
    if (!effectiveCode) {
      setSnackbar('Genera o escribe primero tu código en el Editor de Bloques antes de cargarlo.');
      return;
    }

    const nav = navigator as unknown as { serial?: NavigatorSerialLike };
    const isEspBoard = boardProfile.family === 'ESP8266' || boardProfile.family === 'ESP32';

    // Capturar o solicitar SerialPort dentro del gesto de clic del usuario (requerido por Web Serial)
    let targetPort: SerialPortLike | null = serialPortRef.current;
    if (effectiveLanguage === 'micropython' || isEspBoard) {
      if (!nav.serial) {
        setSnackbar('Tu navegador no soporta Web Serial API. Usa Google Chrome o Microsoft Edge.');
        return;
      }
      if (!targetPort) {
        try {
          targetPort = await nav.serial.requestPort();
          setDetectedChipInfo(identifyUsbChip(targetPort));
        } catch (err: unknown) {
          buildSerialErrorDiagnostics(err).forEach((line) => appendLog(line));
          setSnackbar('Selección de puerto USB cancelada.');
          return;
        }
      }
    }

    // -------------------------------------------------------------------------
    // RAMA A: MicroPython → envío directo al REPL con progreso en modal
    // -------------------------------------------------------------------------
    if (effectiveLanguage === 'micropython') {
      const codeBytes = new TextEncoder().encode(effectiveCode).length;
      setFlashModal({
        open: true,
        status: 'running',
        mode: 'micropython-repl',
        step: 1,
        progress: 12,
        bytesWritten: 0,
        bytesTotal: codeBytes,
        currentAddress: 'REPL',
        detectedRomChip: boardProfile.shortName,
        logs: [`[MicroPython] Preparando script (${formatKb(codeBytes)}) para ${boardProfile.name}...`],
        errorMessage: null,
        showConsole: false,
        offerInoFallback: false,
      });

      flashingInProgressRef.current = true;
      try {
        setFlashModal((prev) => ({ ...prev, step: 2, progress: 24 }));
        if (!serialConnected || !serialWriterRef.current) {
          appendFlashLog(`[USB] Abriendo puerto a ${baudRate} bps...`);
          await openOrReuseSerialPort(targetPort!, baudRate);
        }
        if (!serialWriterRef.current) {
          throw new Error('No se pudo obtener canal de escritura USB para el REPL.');
        }

        setFlashModal((prev) => ({ ...prev, step: 3, progress: 35 }));
        appendFlashLog('[REPL] Interrumpiendo script previo (Ctrl-C) y activando Paste Mode (Ctrl-E)...');
        await serialWriterRef.current.write('\x03\x03');
        await new Promise((r) => setTimeout(r, 120));
        await serialWriterRef.current.write('\x05');
        await new Promise((r) => setTimeout(r, 120));

        const lines = effectiveCode.split(/\r?\n/);
        let writtenBytes = 0;
        for (let i = 0; i < lines.length; i++) {
          const chunk = `${lines[i]}\r\n`;
          await serialWriterRef.current.write(chunk);
          writtenBytes = Math.min(codeBytes, writtenBytes + chunk.length);
          const pct = Math.min(92, Math.round(35 + ((i + 1) / Math.max(1, lines.length)) * 57));
          setFlashModal((prev) => ({
            ...prev,
            progress: pct,
            bytesWritten: writtenBytes,
          }));
        }

        await new Promise((r) => setTimeout(r, 100));
        setFlashModal((prev) => ({ ...prev, step: 4, progress: 96 }));
        await serialWriterRef.current.write('\x04'); // Ctrl-D ejecuta el bloque
        appendFlashLog(`[REPL] ¡Listo! ${lines.length} líneas ejecutadas en ${boardProfile.name}.`);
        appendLog(`[Cargar Código · REPL] Script MicroPython (${lines.length} líneas) cargado en ${boardProfile.shortName}.`);

        setFlashModal((prev) => ({
          ...prev,
          status: 'success',
          step: 4,
          progress: 100,
          bytesWritten: codeBytes,
        }));
        setSnackbar(`Código MicroPython cargado en ${boardProfile.shortName}.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Error al enviar script MicroPython';
        appendFlashLog(`[ERROR] ${msg}`);
        appendLog(`[Cargar Código Error] ${msg}`);
        setFlashModal((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: msg,
          showConsole: true,
        }));
      } finally {
        flashingInProgressRef.current = false;
      }
      return;
    }

    // -------------------------------------------------------------------------
    // RAMA B: Arduino C++ → Compilar en backend y flashear por Web Serial (esptool-js)
    // -------------------------------------------------------------------------
    const initialAddress = boardProfile.family === 'ESP8266' ? '0x00000' : '0x10000';
    setFlashModal({
      open: true,
      status: 'running',
      mode: 'esp-flash',
      step: 1,
      progress: 6,
      bytesWritten: 0,
      bytesTotal: 0,
      currentAddress: initialAddress,
      detectedRomChip: '',
      logs: [
        `[1/4 Compilación] Enviando sketch C++ para ${boardProfile.name} (${activeFqbn})...`,
      ],
      errorMessage: null,
      showConsole: false,
      offerInoFallback: false,
    });

    flashingInProgressRef.current = true;
    let transport: Transport | null = null;
    let flashedSuccessfully = false;

    try {
      // Paso 1: Compilar binario (.bin) en backend
      const boardTag = `// @magia-board: ${boardProfileId}\n`;
      const taggedCode = effectiveCode.includes('@magia-board:')
        ? effectiveCode
        : `${boardTag}${effectiveCode}`;

      const compileResult = (await projectsApi.compile({
        code: taggedCode,
        boardType: boardProfile.backendBoardType,
        language: 'arduino',
        projectName: activeProject?.name,
      })) as CompileResultWithArtifacts;

      compileResult.logs.forEach((line) => {
        appendFlashLog(`[Build] ${line}`);
        appendLog(`[Build] ${line}`);
      });
      compileResult.warnings.forEach((w) => {
        appendFlashLog(`[WARN] ${w}`);
        appendLog(`[WARN] ${w}`);
      });
      compileResult.errors.forEach((e) => {
        appendFlashLog(`[ERROR] ${e}`);
        appendLog(`[ERROR] ${e}`);
      });

      if (!compileResult.success) {
        throw new Error(
          compileResult.errors[0] || 'Errores de compilación C++. Revisa la consola técnica.',
        );
      }

      const artifacts = compileResult.artifacts ?? [];

      // Si no es ESP8266/ESP32 (Arduino AVR o STM32), descargar el binario/hex compilado si existe
      if (!isEspBoard) {
        if (artifacts.length > 0) {
          const mainArt = artifacts[0];
          const bytes = base64ToUint8Array(mainArt.dataBase64);
          const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = mainArt.filename;
          a.click();
          URL.revokeObjectURL(url);
          appendFlashLog(
            `[Compilación Exitosa] Artefacto ${mainArt.filename} (${formatKb(bytes.length)}) descargado.`,
          );
          appendFlashLog(
            `[Nota] El flasheo directo por esptool-js aplica a chips Espressif (ESP8266/ESP32). Usa arduino-cli upload --fqbn ${compileResult.fqbn} o tu bootloader UF2 para ${boardProfile.name}.`,
          );
          setFlashModal((prev) => ({
            ...prev,
            status: 'success',
            step: 4,
            progress: 100,
            bytesWritten: bytes.length,
            bytesTotal: bytes.length,
            showConsole: true,
          }));
          return;
        }
        setFlashModal((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: `Código verificado (${compileResult.fqbn}), pero el servidor no tiene el core instalado para compilar binario de ${boardProfile.name}. Puedes descargar el .ino para subirlo con Arduino IDE.`,
          showConsole: true,
          offerInoFallback: true,
        }));
        return;
      }

      if (artifacts.length === 0) {
        setFlashModal((prev) => ({
          ...prev,
          status: 'error',
          errorMessage:
            compileResult.mode === 'static-verified'
              ? `El código C++ es válido (${compileResult.fqbn}), pero el servidor no pudo generar el archivo .bin (verifica que el core "${boardProfile.family === 'ESP8266' ? 'esp8266:esp8266' : 'esp32:esp32'}" esté instalado en arduino-cli). Puedes descargar el .ino y compilar localmente.`
              : 'La compilación terminó sin generar artefactos .bin flasheables.',
          showConsole: true,
          offerInoFallback: true,
        }));
        return;
      }

      const fileArray = artifacts.map((art) => ({
        address: art.address,
        data: base64ToUint8Array(art.dataBase64),
        filename: art.filename,
      }));
      const totalBytes = fileArray.reduce((sum, item) => sum + item.data.length, 0);
      setLastCompiledFirmwareBytes(totalBytes);

      appendFlashLog(
        `[1/4 Compilación OK] ${fileArray.length} binario(s) listo(s): ${fileArray
          .map((f) => `${f.filename} @ ${formatHexAddress(f.address)} (${formatKb(f.data.length)})`)
          .join(', ')}`,
      );

      // Paso 2: Liberar Monitor Serial sin dejar streams abiertos y sincronizar bootloader (DTR/RTS)
      setFlashModal((prev) => ({
        ...prev,
        step: 2,
        progress: 15,
        bytesTotal: totalBytes,
        currentAddress: formatHexAddress(fileArray[0].address),
      }));
      appendFlashLog('[2/4 Bootloader] Liberando Monitor Serial y preparando SerialPort para esptool-js...');
      await safeCloseSerialPort(targetPort, true);
      await new Promise((r) => setTimeout(r, 150));

      transport = new Transport(
        targetPort as unknown as ConstructorParameters<typeof Transport>[0],
        false,
      );
      let termLineBuf = '';
      const espTerminal: IEspLoaderTerminal = {
        clean: () => {
          termLineBuf = '';
        },
        writeLine: (data: string) => {
          appendFlashLog(`[esptool] ${data}`);
        },
        write: (data: string) => {
          termLineBuf += data;
          const parts = termLineBuf.split(/\r?\n/);
          termLineBuf = parts.pop() ?? '';
          for (const part of parts) {
            if (part.trim()) appendFlashLog(`[esptool] ${part}`);
          }
        },
      };

      const esploader = new ESPLoader({
        transport,
        baudrate: 115200,
        romBaudrate: 115200,
        terminal: espTerminal,
      });

      appendFlashLog('[2/4 Bootloader] Sincronizando con ROM Bootloader mediante DTR/RTS...');
      const detectedRom = await esploader.main();
      appendFlashLog(`[2/4 Bootloader OK] Chip detectado: ${detectedRom}`);

      setFlashModal((prev) => ({
        ...prev,
        step: 3,
        progress: 22,
        detectedRomChip: detectedRom,
      }));

      // Paso 3: Grabar memoria Flash con progreso real byte a byte
      appendFlashLog(
        `[3/4 Flash] Grabando ${formatKb(totalBytes)} en ${formatHexAddress(fileArray[0].address)} (compress: true, flashSize: keep)...`,
      );

      await esploader.writeFlash({
        fileArray: fileArray.map(({ data, address }) => ({ data, address })),
        flashMode: 'keep',
        flashFreq: 'keep',
        flashSize: 'keep',
        eraseAll: false,
        compress: true,
        reportProgress: (fileIndex: number, written: number) => {
          const priorBytes = fileArray
            .slice(0, fileIndex)
            .reduce((acc, item) => acc + item.data.length, 0);
          const cumulative = Math.min(totalBytes, priorBytes + written);
          const pct =
            totalBytes > 0 ? Math.min(96, Math.round(22 + (cumulative / totalBytes) * 74)) : 50;
          const activeAddr = formatHexAddress(fileArray[fileIndex]?.address ?? 0);

          setFlashModal((prev) => ({
            ...prev,
            step: 3,
            progress: pct,
            bytesWritten: cumulative,
            currentAddress: activeAddr,
          }));
        },
      });

      // Paso 4: Reiniciar placa físicamente (hard_reset)
      setFlashModal((prev) => ({
        ...prev,
        step: 4,
        progress: 98,
        bytesWritten: totalBytes,
      }));
      appendFlashLog('[4/4 Reinicio] Ejecutando Hard Reset por pin RTS/EN...');
      await esploader.after('hard_reset');
      flashedSuccessfully = true;
      appendFlashLog('[4/4 Completado] ¡Firmware grabado al 100% en memoria Flash!');
      appendLog(
        `[⚡ Cargar Código] ¡Flasheo completado al 100% en ${boardProfile.name} (${detectedRom} · ${formatKb(totalBytes)})!`,
      );
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : String(err || 'Error durante el flasheo');
      const lower = rawMsg.toLowerCase();
      let friendlyMsg = rawMsg;

      if (
        lower.includes('failed to connect') ||
        lower.includes('timeout') ||
        lower.includes('sync') ||
        lower.includes('no serial data')
      ) {
        friendlyMsg = `No se pudo sincronizar con el bootloader (${rawMsg}). Mantén presionado el botón FLASH / BOOT de tu ${boardProfile.shortName} mientras inicia la sincronización y suéltalo cuando comience a grabar en Flash.`;
      } else if (lower.includes('already open') || lower.includes('locked')) {
        friendlyMsg = `El puerto USB seguía ocupado (${rawMsg}). Cierra Arduino IDE u otras pestañas y vuelve a intentarlo.`;
      }

      appendFlashLog(`[ERROR] ${friendlyMsg}`);
      appendLog(`[⚡ Cargar Código Error] ${friendlyMsg}`);
      setFlashModal((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: friendlyMsg,
        showConsole: true,
      }));
    } finally {
      // Reinicio hardware limpio (GPIO0=HIGH + pulso RST) antes de cerrar Transport de esptool-js
      await pulseHardwareBootReset(transport, targetPort);
      if (transport) {
        try {
          await transport.disconnect();
        } catch {
          // ignore disconnect cleanup errors
        }
      }
      if (targetPort && (targetPort.readable || targetPort.writable)) {
        try {
          await targetPort.close();
        } catch {
          // ignore if already closed
        }
      }
      flashingInProgressRef.current = false;

      if (flashedSuccessfully && targetPort) {
        // Esperar arranque del microcontrolador tras hard_reset y reconectar Monitor Serial automáticamente
        await new Promise((r) => setTimeout(r, 380));
        try {
          manualDisconnectRef.current = false;
          await openOrReuseSerialPort(targetPort, baudRate);
          appendFlashLog(
            `[Monitor Serial] Reconectado automáticamente a ${baudRate} bps para ver la salida en vivo.`,
          );
        } catch (reErr: unknown) {
          appendFlashLog(
            `[Monitor Serial] Firmware grabado correctamente; pulsa "Buscar y Conectar Puerto USB" si deseas reabrir el monitor (${
              reErr instanceof Error ? reErr.message : 'aviso'
            }).`,
          );
        }
        setFlashModal((prev) => ({
          ...prev,
          status: 'success',
          step: 4,
          progress: 100,
        }));
        setSnackbar(`¡Código cargado al 100% en ${boardProfile.shortName}!`);
      }
    }
  };

  // Lectura real de silicio, memorias y registros del microcontrolador conectado ("🔬 Leer Info y Memorias")
  const inspectConnectedHardware = async () => {
    const nav = navigator as unknown as { serial?: NavigatorSerialLike };
    if (!nav.serial) {
      setSnackbar('Tu navegador no soporta Web Serial API. Usa Google Chrome o Microsoft Edge.');
      return;
    }

    // 1. Capturar el puerto activo o solicitarlo dentro del gesto de clic del usuario
    const wasSerialConnected = Boolean(serialConnected && serialPortRef.current);
    let targetPort: SerialPortLike | null = serialPortRef.current;
    if (!targetPort) {
      try {
        targetPort = await nav.serial.requestPort();
      } catch (err: unknown) {
        buildSerialErrorDiagnostics(err).forEach((line) => appendLog(line));
        setSnackbar('Selección de puerto USB cancelada.');
        return;
      }
    }

    const usbChip = identifyUsbChip(targetPort);
    setDetectedChipInfo(usbChip);
    const usbVidPid = usbChip.vidHex ? `${usbChip.vidHex}:${usbChip.pidHex}` : 'N/D';
    const osPath = systemSerialPorts[0]?.path || 'Puerto Web Serial';
    const isEspTarget =
      boardProfile.family === 'ESP8266' ||
      boardProfile.family === 'ESP32' ||
      usbChip.shortChip === 'Espressif USB';

    setInspectModal({
      open: true,
      loading: true,
      statusText: isEspTarget
        ? 'Liberando Monitor Serial y sincronizando con bootloader ROM (DTR/RTS)...'
        : 'Leyendo descriptores USB y mapa de memorias de la placa...',
      error: null,
      report: null,
    });

    // Placas no-Espressif (Arduino AVR / STM32): diagnóstico USB + arquitectura sin interrumpir monitor
    if (!isEspTarget) {
      const arch = getArchitectureMemories(boardProfile.mcuChip, boardProfile);
      const fwBytes = lastCompiledFirmwareBytes;
      const fwPct =
        arch.defaultFlashBytes > 0 && fwBytes > 0
          ? Math.min(100, Number(((fwBytes / arch.defaultFlashBytes) * 100).toFixed(1)))
          : 0;
      const report: HardwareDiagnosticReport = {
        chipName: boardProfile.mcuChip,
        chipDescription: boardProfile.name,
        chipRevision: 'Hardware estándar',
        features: arch.defaultFeatures,
        crystalMhz: boardProfile.family === 'Arduino' ? 16 : 72,
        macAddress: 'No aplica (sin radio Wi-Fi/BLE)',
        usbBridgeLabel: `${usbChip.vendorName} (${usbChip.boardHint})`,
        usbVidPid,
        systemPortPath: osPath,
        flashSizeLabel: arch.defaultFlashLabel,
        flashSizeMbit: `${((arch.defaultFlashBytes * 8) / (1024 * 1024)).toFixed(2)} Mbit`,
        flashTotalBytes: arch.defaultFlashBytes,
        flashIdHex: 'Interna MCU',
        flashManufacturer: boardProfile.family === 'Arduino' ? 'Microchip / Atmel AVR' : 'STMicroelectronics',
        firmwareBytes: fwBytes,
        firmwarePercent: fwPct,
        sramLabel: arch.sramLabel,
        sramDetail: arch.sramDetail,
        eepromNvsLabel: arch.eepromNvsLabel,
        eepromNvsDetail: arch.eepromNvsDetail,
        bootloaderOffsetHex: boardProfile.family === 'STM32' ? '0x08000000' : '0x00000',
        uartDateHex: 'N/A',
        uartClkDivHex: 'N/A',
        voltage: boardProfile.voltage,
        bootModeLabel: boardProfile.family === 'Arduino' ? 'Bootloader Optiboot / STK500' : 'Bootloader STM32 / UF2',
        memoryRegions: [
          {
            name: 'FLASH',
            range: boardProfile.family === 'STM32' ? '0x08000000–0x08010000' : '0x0000–0x7FFF',
            sizeKb: Math.round(arch.defaultFlashBytes / 1024),
          },
        ],
        isEspSiliconRead: false,
      };
      appendLog(
        `[🔬 Diagnóstico Hardware] ${report.chipDescription} · Puente ${usbChip.shortChip} (${usbVidPid}) · Flash ${report.flashSizeLabel} · ${report.sramLabel}.`,
      );
      setInspectModal({
        open: true,
        loading: false,
        statusText: '',
        error: null,
        report,
      });
      return;
    }

    // Placas ESP8266 / ESP32: lectura real del silicio con esptool-js
    flashingInProgressRef.current = true;
    let transport: Transport | null = null;
    let loader: ESPLoader | null = null;
    let loaderConnected = false;

    try {
      await safeCloseSerialPort(targetPort, true);
      await new Promise((r) => setTimeout(r, 150));

      transport = new Transport(
        targetPort as unknown as ConstructorParameters<typeof Transport>[0],
        false,
      );
      const silentTerminal: IEspLoaderTerminal = {
        clean: () => {},
        writeLine: () => {},
        write: () => {},
      };

      loader = new ESPLoader({
        transport,
        baudrate: 115200,
        romBaudrate: 115200,
        terminal: silentTerminal,
      });

      const detectedMainChip = await loader.main();
      loaderConnected = true;

      setInspectModal((prev) => ({
        ...prev,
        statusText: `Chip ${detectedMainChip} sincronizado. Leyendo eFuses, MAC, Flash SPI y registros...`,
      }));

      const chipName = loader.chip?.CHIP_NAME || detectedMainChip;
      const chipDescription = await loader.chip.getChipDescription(loader).catch(() => chipName);
      const features = await loader.chip.getChipFeatures(loader).catch(() => [] as string[]);
      const crystalMhz = await loader.chip.getCrystalFreq(loader).catch(() => null);
      const macAddress = await loader.chip.readMac(loader).catch(() => 'No disponible');
      const revNum = loader.chip.getChipRevision
        ? await loader.chip.getChipRevision(loader).catch(() => undefined)
        : undefined;

      const rawFlashId = await loader.readFlashId().catch(() => 0);
      const decodedFlash = decodeSpiFlashId(rawFlashId);
      const detectedFlashLabel = (await loader.detectFlashSize().catch(() => undefined)) || decodedFlash.fallbackSizeLabel;
      const flashTotalBytes = parseFlashSizeToBytes(detectedFlashLabel) || decodedFlash.fallbackBytes;
      const flashMbit = Math.round((flashTotalBytes * 8) / (1024 * 1024));

      const uartDateVal = await loader.readReg(loader.chip.UART_DATE_REG_ADDR).catch(() => null);
      const uartClkDivVal = await loader.readReg(loader.chip.UART_CLKDIV_REG).catch(() => null);
      const bootOffsetHex = formatHexAddress(loader.chip.BOOTLOADER_FLASH_OFFSET ?? 0);

      const arch = getArchitectureMemories(`${chipName} ${chipDescription}`, boardProfile);
      const fwBytes = lastCompiledFirmwareBytes;
      const fwPct =
        flashTotalBytes > 0 && fwBytes > 0
          ? Math.min(100, Number(((fwBytes / flashTotalBytes) * 100).toFixed(1)))
          : 0;

      const keyRegionNames = new Set(['IROM', 'IRAM', 'DRAM', 'DROM', 'RTC_IRAM', 'RTC_DRAM', 'ROM']);
      const memoryRegions = (loader.chip.MEMORY_MAP || [])
        .filter(([, , name]) => keyRegionNames.has(name.toUpperCase()))
        .slice(0, 6)
        .map(([start, end, name]) => ({
          name,
          range: `0x${start.toString(16).toUpperCase()}–0x${end.toString(16).toUpperCase()}`,
          sizeKb: Math.max(1, Math.round((end - start) / 1024)),
        }));

      const report: HardwareDiagnosticReport = {
        chipName,
        chipDescription,
        chipRevision: revNum !== undefined ? `Rev. ${revNum}` : 'ROM Bootloader OK',
        features: features.length > 0 ? features : arch.defaultFeatures,
        crystalMhz,
        macAddress: macAddress.toUpperCase(),
        usbBridgeLabel: `${usbChip.vendorName} (${usbChip.boardHint})`,
        usbVidPid,
        systemPortPath: osPath,
        flashSizeLabel: detectedFlashLabel,
        flashSizeMbit: `${flashMbit} Mbit`,
        flashTotalBytes,
        flashIdHex: rawFlashId ? decodedFlash.idHex : 'N/D',
        flashManufacturer: rawFlashId ? decodedFlash.manufacturer : 'SPI Flash estándar',
        firmwareBytes: fwBytes,
        firmwarePercent: fwPct,
        sramLabel: arch.sramLabel,
        sramDetail: arch.sramDetail,
        eepromNvsLabel: arch.eepromNvsLabel,
        eepromNvsDetail: arch.eepromNvsDetail,
        bootloaderOffsetHex: bootOffsetHex,
        uartDateHex:
          uartDateVal !== null
            ? `0x${(uartDateVal >>> 0).toString(16).toUpperCase().padStart(8, '0')}`
            : 'N/D',
        uartClkDivHex:
          uartClkDivVal !== null
            ? `0x${(uartClkDivVal >>> 0).toString(16).toUpperCase().padStart(8, '0')}`
            : 'N/D',
        voltage: boardProfile.voltage,
        bootModeLabel: `ROM Bootloader · Offset ${bootOffsetHex}`,
        memoryRegions,
        isEspSiliconRead: true,
      };

      // Resumen estructurado en el Monitor / Terminal Serial
      appendLog(`=== 🔬 Diagnóstico Hardware Real (${report.chipDescription}) ===`);
      appendLog(
        `  • Silicio: ${report.chipName} (${report.chipRevision}) · Cristal: ${
          report.crystalMhz ? `${report.crystalMhz} MHz` : 'N/D'
        } · MAC: ${report.macAddress}`,
      );
      appendLog(
        `  • Flash SPI: ${report.flashSizeLabel} (${report.flashSizeMbit}) · Fabricante: ${report.flashManufacturer} · ID: ${report.flashIdHex}`,
      );
      appendLog(
        `  • Memorias: ${report.sramLabel} · ${report.eepromNvsLabel}`,
      );
      appendLog(
        `  • Registros: UART_DATE=${report.uartDateHex} · UART_CLKDIV=${report.uartClkDivHex} · BootOffset=${report.bootloaderOffsetHex}`,
      );

      setInspectModal({
        open: true,
        loading: false,
        statusText: '',
        error: null,
        report,
      });
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : String(err || 'Error al inspeccionar chip');
      const lower = rawMsg.toLowerCase();
      const friendly =
        lower.includes('failed to connect') || lower.includes('timeout') || lower.includes('sync')
          ? `No se pudo entrar en modo lectura del bootloader (${rawMsg}). Mantén pulsado el botón FLASH / BOOT de tu ${boardProfile.shortName} al iniciar y vuelve a intentarlo.`
          : rawMsg;

      appendLog(`[🔬 Diagnóstico Error] ${friendly}`);
      setInspectModal({
        open: true,
        loading: false,
        statusText: '',
        error: friendly,
        report: null,
      });
    } finally {
      if (loader && loaderConnected) {
        try {
          await loader.after('hard_reset');
        } catch {
          // ignore reset error on cleanup
        }
      }
      // Reinicio hardware limpio (GPIO0=HIGH + pulso RST) para salir de ROM bootloader sin Fatal exception (28)
      await pulseHardwareBootReset(transport, targetPort);
      if (transport) {
        try {
          await transport.disconnect();
        } catch {
          // ignore disconnect error on cleanup
        }
      }
      if (targetPort && (targetPort.readable || targetPort.writable)) {
        try {
          await targetPort.close();
        } catch {
          // ignore close error on cleanup
        }
      }
      flashingInProgressRef.current = false;

      if (wasSerialConnected && targetPort) {
        await new Promise((r) => setTimeout(r, 350));
        try {
          manualDisconnectRef.current = false;
          await openOrReuseSerialPort(targetPort, baudRate);
          appendLog(`[Monitor Serial] Reconectado automáticamente a ${baudRate} bps tras lectura de hardware.`);
        } catch {
          // Usuario puede reconectar manualmente si el dispositivo tardó en reiniciar
        }
      }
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
                disabled={compiling || (flashModal.open && flashModal.status === 'running') || inspectModal.loading}
                onClick={handleCompileFirmware}
              >
                {compiling ? 'Verificando...' : 'Compilar / Verificar'}
              </Button>
              <Button
                variant="contained"
                startIcon={
                  flashModal.open && flashModal.status === 'running' ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <BoltRoundedIcon />
                  )
                }
                disabled={(flashModal.open && flashModal.status === 'running') || inspectModal.loading}
                onClick={() => void handleUploadCode()}
                sx={{
                  fontWeight: 800,
                  background: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)',
                  color: '#020617',
                  boxShadow: '0 10px 20px -4px rgba(245, 158, 11, 0.35)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #FBBF24 0%, #F97316 100%)',
                    boxShadow: '0 12px 24px -4px rgba(245, 158, 11, 0.5)',
                  },
                }}
              >
                ⚡ Cargar Código
              </Button>
              <Button
                variant="contained"
                color="success"
                startIcon={runningRepl ? <CircularProgress size={16} color="inherit" /> : <TerminalRoundedIcon />}
                disabled={runningRepl || (flashModal.open && flashModal.status === 'running') || inspectModal.loading}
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
                    ? `Código vivo (${effectiveCode.split('\n').length} líneas)`
                    : `Código listo (${effectiveCode.split('\n').length} líneas)`
              }
            />

            {/* Insignia interactiva de procedencia del firmware (Bloques vs Editor de Código) */}
            <Tooltip
              title={
                hasBothCodeSources
                  ? 'Haz clic para alternar entre el código del Editor de Bloques y tu código manual del Editor de Código.'
                  : activeCodeSource === 'code'
                    ? 'El firmware activo proviene de tus ediciones manuales en el Editor de Código.'
                    : 'El firmware activo proviene directamente del Editor de Bloques.'
              }
              arrow
            >
              <Chip
                size="small"
                icon={hasBothCodeSources ? <SwapHorizRoundedIcon /> : undefined}
                onClick={
                  hasBothCodeSources
                    ? () => {
                        const next = activeCodeSource === 'blocks' ? 'code' : 'blocks';
                        setActiveCodeSource(next);
                        appendLog(
                          `[Procedencia Firmware] Fuente cambiada a ${
                            next === 'blocks' ? '🧩 Editor de Bloques' : '💻 Editor de Código (Manual)'
                          }.`,
                        );
                        setSnackbar(
                          next === 'blocks'
                            ? 'Usando código del Editor de Bloques para compilar y cargar.'
                            : 'Usando código manual del Editor de Código para compilar y cargar.',
                        );
                      }
                    : undefined
                }
                label={
                  activeCodeSource === 'code'
                    ? '💻 Fuente: Editor de Código'
                    : '🧩 Fuente: Editor de Bloques'
                }
                sx={{
                  fontWeight: 800,
                  cursor: hasBothCodeSources ? 'pointer' : 'default',
                  bgcolor:
                    activeCodeSource === 'code'
                      ? 'rgba(245, 158, 11, 0.18)'
                      : 'rgba(16, 185, 129, 0.18)',
                  color: activeCodeSource === 'code' ? '#FCD34D' : '#6EE7B7',
                  border: '1px solid',
                  borderColor:
                    activeCodeSource === 'code'
                      ? 'rgba(245, 158, 11, 0.55)'
                      : 'rgba(16, 185, 129, 0.55)',
                }}
              />
            </Tooltip>

            {hasBothCodeSources && (
              <Button
                size="small"
                variant="outlined"
                color={activeCodeSource === 'blocks' ? 'warning' : 'success'}
                onClick={() => {
                  const next = activeCodeSource === 'blocks' ? 'code' : 'blocks';
                  setActiveCodeSource(next);
                  appendLog(
                    `[Procedencia Firmware] Cambiada manualmente a ${
                      next === 'blocks' ? 'Editor de Bloques' : 'Editor de Código'
                    }.`,
                  );
                }}
                sx={{ py: 0.15, fontSize: '0.72rem', fontWeight: 700 }}
              >
                {activeCodeSource === 'blocks' ? 'Usar Código Manual' : 'Usar Bloques'}
              </Button>
            )}

            <Button
              size="small"
              variant="outlined"
              color="info"
              startIcon={<VisibilityRoundedIcon />}
              disabled={!effectiveCode}
              onClick={() => setPreviewFirmwareOpen(true)}
              sx={{ py: 0.15, fontSize: '0.74rem', fontWeight: 700 }}
            >
              👁️ Previsualizar Firmware
            </Button>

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
              onClick={() => navigate(activeProjectId ? `/blocks?projectId=${activeProjectId}` : '/blocks')}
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
                        disabled={serialConnecting || inspectModal.loading}
                        startIcon={serialConnecting ? <CircularProgress size={16} color="inherit" /> : <UsbRoundedIcon />}
                        onClick={handleConnectSerial}
                      >
                        {serialConnecting ? 'Conectando...' : 'Buscar y Conectar Puerto USB'}
                      </Button>
                    ) : (
                      <Button
                        variant="contained"
                        color="error"
                        disabled={inspectModal.loading}
                        startIcon={<LinkOffRoundedIcon />}
                        onClick={handleDisconnectSerial}
                      >
                        🔌 Desconectar Puerto USB
                      </Button>
                    )}

                    <Button
                      variant="outlined"
                      color="info"
                      disabled={inspectModal.loading || (flashModal.open && flashModal.status === 'running')}
                      startIcon={
                        inspectModal.loading ? (
                          <CircularProgress size={16} color="inherit" />
                        ) : (
                          <ScienceRoundedIcon />
                        )
                      }
                      onClick={() => void inspectConnectedHardware()}
                      sx={{
                        fontWeight: 700,
                        borderColor: 'rgba(0, 245, 212, 0.5)',
                        color: '#00F5D4',
                        '&:hover': {
                          borderColor: '#00F5D4',
                          bgcolor: 'rgba(0, 245, 212, 0.1)',
                        },
                      }}
                    >
                      🔬 Leer Info y Memorias
                    </Button>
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
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="subtitle1" fontWeight={800} color="#00D4FF">
                  Monitor / Terminal Serial ({boardProfile.shortName})
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Tooltip
                    title={
                      filterRomNoise
                        ? 'Filtro ROM activo: oculta bytes basura del bootloader a 74880 baudios. Haz clic para mostrar bytes crudos ROM.'
                        : 'Mostrando bytes crudos ROM sin filtrar. Haz clic para activar Filtro ROM.'
                    }
                    arrow
                  >
                    <Chip
                      size="small"
                      clickable
                      onClick={() => setFilterRomNoise((prev) => !prev)}
                      label={filterRomNoise ? 'Filtro ROM: ON' : 'Bytes crudos ROM'}
                      sx={{
                        fontWeight: 700,
                        fontSize: '0.72rem',
                        bgcolor: filterRomNoise
                          ? 'rgba(0, 245, 212, 0.14)'
                          : 'rgba(245, 158, 11, 0.16)',
                        color: filterRomNoise ? '#5EEAD4' : '#FCD34D',
                        border: '1px solid',
                        borderColor: filterRomNoise
                          ? 'rgba(0, 245, 212, 0.4)'
                          : 'rgba(245, 158, 11, 0.45)',
                      }}
                    />
                  </Tooltip>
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
                  <Button
                    size="small"
                    onClick={() => {
                      setLogs([]);
                      setSerialAlerts([]);
                    }}
                    sx={{ color: '#94A3B8' }}
                  >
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

              {/* Panel inferior ALERTAS: en color amarillo / ámbar dentro del Monitor Serial */}
              <Box
                sx={{
                  mt: 0.5,
                  p: 1.5,
                  borderRadius: 2,
                  backgroundColor:
                    serialAlerts.length > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid',
                  borderColor:
                    serialAlerts.length > 0 ? 'rgba(251, 191, 36, 0.58)' : 'rgba(251, 191, 36, 0.28)',
                  color: '#FDE68A',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.75,
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        color: '#FCD34D',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.07em',
                      }}
                    >
                      ⚠️ ALERTAS:
                    </Typography>
                    {serialAlerts.length > 0 && (
                      <Chip
                        size="small"
                        label={serialAlerts.length}
                        sx={{
                          height: 18,
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          bgcolor: 'rgba(251, 191, 36, 0.25)',
                          color: '#FEF3C7',
                          border: '1px solid rgba(251, 191, 36, 0.5)',
                        }}
                      />
                    )}
                  </Box>
                  {serialAlerts.length > 0 && (
                    <Button
                      size="small"
                      onClick={() => setSerialAlerts([])}
                      sx={{
                        py: 0,
                        px: 0.75,
                        minWidth: 0,
                        fontSize: '0.72rem',
                        color: '#FCD34D',
                        textTransform: 'none',
                        '&:hover': { bgcolor: 'rgba(251, 191, 36, 0.12)' },
                      }}
                    >
                      Limpiar alertas
                    </Button>
                  )}
                </Box>

                {serialAlerts.length === 0 ? (
                  <Typography variant="caption" sx={{ color: 'rgba(253, 230, 138, 0.85)' }}>
                    ALERTAS: Sin anomalías detectadas en el bus serial.
                  </Typography>
                ) : (
                  <Box
                    sx={{
                      maxHeight: 150,
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 0.75,
                      pr: 0.5,
                    }}
                  >
                    {serialAlerts.map((alert) => (
                      <Box
                        key={alert.id}
                        sx={{
                          p: 1,
                          borderRadius: 1.5,
                          bgcolor: 'rgba(120, 53, 15, 0.28)',
                          borderLeft: '3px solid #FBBF24',
                        }}
                      >
                        <Typography
                          variant="caption"
                          sx={{ color: '#FDE68A', fontWeight: 800, display: 'block' }}
                        >
                          [{alert.time}] {alert.title}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: '#FEF3C7', display: 'block', lineHeight: 1.45, mt: 0.25 }}
                        >
                          {alert.recommendation}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      {/* Ventana Modal de Progreso de Carga en Tiempo Real (Estética PCB / Verde Marino / Neón) */}
      <Dialog
        open={flashModal.open}
        onClose={(_, reason) => {
          if (flashModal.status === 'running' && (reason === 'backdropClick' || reason === 'escapeKeyDown')) {
            return;
          }
          setFlashModal((prev) => ({ ...prev, open: false }));
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3.5,
            background: 'linear-gradient(160deg, #061D22 0%, #071326 60%, #040C18 100%)',
            border: '1px solid rgba(0, 245, 212, 0.35)',
            boxShadow: '0 0 36px rgba(0, 212, 255, 0.22)',
            color: '#E2E8F0',
          },
        }}
      >
        <DialogTitle sx={{ pb: 1, borderBottom: '1px solid rgba(0, 245, 212, 0.16)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {flashModal.status === 'success' ? (
                <CheckCircleRoundedIcon sx={{ color: '#00F5D4' }} />
              ) : flashModal.status === 'error' ? (
                <ErrorRoundedIcon color="error" />
              ) : (
                <MemoryRoundedIcon sx={{ color: '#00D4FF' }} />
              )}
              <Typography variant="h6" fontWeight={800} sx={{ color: '#FFFFFF' }}>
                {flashModal.status === 'success'
                  ? '¡Firmware Cargado Correctamente!'
                  : flashModal.status === 'error'
                    ? 'Error durante la Carga'
                    : flashModal.mode === 'micropython-repl'
                      ? 'Cargando Script MicroPython (REPL)...'
                      : 'Grabando Memoria Flash por Web Serial...'}
              </Typography>
            </Box>
            <Chip
              size="small"
              label={`${boardProfile.shortName} · ${
                detectedChipInfo?.shortChip ||
                (systemSerialPorts[0] ? getShortChipFromSystemPort(systemSerialPorts[0]) : 'USB')
              }`}
              sx={{
                fontWeight: 700,
                fontFamily: 'monospace',
                bgcolor: 'rgba(0, 245, 212, 0.14)',
                color: '#00F5D4',
                border: '1px solid rgba(0, 245, 212, 0.35)',
              }}
            />
          </Box>
          {flashModal.detectedRomChip && (
            <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block', mt: 0.5 }}>
              Chip ROM detectado: <strong style={{ color: '#38BDF8' }}>{flashModal.detectedRomChip}</strong> · FQBN:{' '}
              <code>{activeFqbn}</code>
            </Typography>
          )}
        </DialogTitle>

        <DialogContent sx={{ pt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Fases paso a paso */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
            {(flashModal.mode === 'micropython-repl'
              ? [
                  { id: 1, label: '1. Validando script MicroPython' },
                  { id: 2, label: '2. Conectando puerto USB' },
                  { id: 3, label: '3. Enviando código al REPL' },
                  { id: 4, label: '4. Ejecutando en placa' },
                ]
              : [
                  { id: 1, label: '1. Compilando binario (.bin)' },
                  { id: 2, label: '2. Sincronizando bootloader (DTR/RTS)' },
                  { id: 3, label: `3. Grabando memoria Flash (${flashModal.currentAddress})` },
                  { id: 4, label: '4. Reiniciando placa' },
                ]
            ).map((phase) => {
              const isDone =
                flashModal.status === 'success' || flashModal.step > phase.id;
              const isCurrent =
                flashModal.status === 'running' && flashModal.step === phase.id;
              const isFailed =
                flashModal.status === 'error' && flashModal.step === phase.id;

              return (
                <Box
                  key={phase.id}
                  sx={{
                    px: 1.5,
                    py: 1,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: isFailed
                      ? 'error.main'
                      : isDone
                        ? 'rgba(0, 245, 212, 0.55)'
                        : isCurrent
                          ? 'rgba(0, 212, 255, 0.7)'
                          : 'rgba(148, 163, 184, 0.2)',
                    bgcolor: isFailed
                      ? 'rgba(239, 68, 68, 0.12)'
                      : isDone
                        ? 'rgba(0, 245, 212, 0.1)'
                        : isCurrent
                          ? 'rgba(0, 212, 255, 0.12)'
                          : 'rgba(15, 23, 42, 0.45)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  {isDone ? (
                    <CheckCircleRoundedIcon sx={{ fontSize: 16, color: '#00F5D4' }} />
                  ) : isFailed ? (
                    <ErrorRoundedIcon sx={{ fontSize: 16, color: '#F87171' }} />
                  ) : isCurrent ? (
                    <CircularProgress size={14} sx={{ color: '#00D4FF' }} />
                  ) : (
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        bgcolor: 'rgba(148, 163, 184, 0.35)',
                        ml: 0.25,
                      }}
                    />
                  )}
                  <Typography
                    variant="caption"
                    fontWeight={isCurrent || isDone ? 700 : 500}
                    sx={{
                      color: isFailed
                        ? '#FCA5A5'
                        : isDone
                          ? '#00F5D4'
                          : isCurrent
                            ? '#E0F2FE'
                            : '#94A3B8',
                    }}
                  >
                    {phase.label}
                  </Typography>
                </Box>
              );
            })}
          </Box>

          {/* Barra de progreso animada + porcentaje numérico + contador KB / KB */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Typography variant="h4" fontWeight={900} sx={{ color: '#00F5D4', fontFamily: 'monospace' }}>
                {flashModal.progress}%
              </Typography>
              <Typography variant="caption" sx={{ color: '#94A3B8', fontFamily: 'monospace' }}>
                {flashModal.bytesTotal > 0
                  ? `${formatKb(flashModal.bytesWritten)} / ${formatKb(flashModal.bytesTotal)}`
                  : flashModal.status === 'running'
                    ? 'Preparando binario...'
                    : ''}
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={flashModal.progress}
              sx={{
                height: 12,
                borderRadius: 6,
                bgcolor: 'rgba(148, 163, 184, 0.18)',
                '& .MuiLinearProgress-bar': {
                  borderRadius: 6,
                  background:
                    flashModal.status === 'error'
                      ? 'linear-gradient(90deg, #EF4444 0%, #F97316 100%)'
                      : 'linear-gradient(90deg, #00F5D4 0%, #00D4FF 100%)',
                },
              }}
            />
          </Box>

          {/* Alerta de resultado o error con diagnóstico */}
          {flashModal.status === 'success' && (
            <Alert
              severity="success"
              sx={{
                bgcolor: 'rgba(0, 245, 212, 0.1)',
                color: '#CCFBF1',
                border: '1px solid rgba(0, 245, 212, 0.35)',
              }}
            >
              Tu placa <strong>{boardProfile.name}</strong> se ha reiniciado con el nuevo firmware y el Monitor Serial ha sido reconectado.
            </Alert>
          )}

          {flashModal.errorMessage && (
            <Alert
              severity="error"
              sx={{
                bgcolor: 'rgba(239, 68, 68, 0.12)',
                color: '#FECACA',
                border: '1px solid rgba(239, 68, 68, 0.4)',
              }}
              action={
                flashModal.offerInoFallback ? (
                  <Button size="small" color="inherit" variant="outlined" onClick={handleFlashDownload}>
                    Descargar .ino
                  </Button>
                ) : undefined
              }
            >
              {flashModal.errorMessage}
            </Alert>
          )}

          {/* Consola técnica desplegable */}
          <Box>
            <Button
              size="small"
              onClick={() => setFlashModal((prev) => ({ ...prev, showConsole: !prev.showConsole }))}
              endIcon={flashModal.showConsole ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
              sx={{ color: '#38BDF8', textTransform: 'none', px: 0 }}
            >
              {flashModal.showConsole
                ? 'Ocultar consola técnica del flasheo'
                : `Ver consola técnica del flasheo (${flashModal.logs.length} líneas)`}
            </Button>
            <Collapse in={flashModal.showConsole}>
              <Box
                sx={{
                  mt: 1,
                  p: 1.5,
                  maxHeight: 190,
                  overflowY: 'auto',
                  borderRadius: 2,
                  bgcolor: '#030712',
                  border: '1px solid rgba(0, 212, 255, 0.25)',
                  fontFamily: 'monospace',
                  fontSize: '0.75rem',
                  lineHeight: 1.55,
                  color: '#38BDF8',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {flashModal.logs.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </Box>
            </Collapse>
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid rgba(0, 245, 212, 0.16)' }}>
          <Button
            variant="contained"
            disabled={flashModal.status === 'running'}
            onClick={() => setFlashModal((prev) => ({ ...prev, open: false }))}
            sx={{
              fontWeight: 700,
              bgcolor: '#00D4FF',
              color: '#04131B',
              '&:hover': { bgcolor: '#38E4FF' },
            }}
          >
            {flashModal.status === 'running' ? 'Grabando...' : 'Cerrar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal de Diagnóstico de Silicio, Memorias y Registros ("🔬 Leer Info y Memorias") */}
      <Dialog
        open={inspectModal.open}
        onClose={(_, reason) => {
          if (inspectModal.loading && (reason === 'backdropClick' || reason === 'escapeKeyDown')) {
            return;
          }
          setInspectModal((prev) => ({ ...prev, open: false }));
        }}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3.5,
            background: 'linear-gradient(160deg, #061D22 0%, #071326 60%, #040C18 100%)',
            border: '1px solid rgba(0, 245, 212, 0.35)',
            boxShadow: '0 0 38px rgba(0, 212, 255, 0.22)',
            color: '#E2E8F0',
          },
        }}
      >
        <DialogTitle sx={{ pb: 1.25, borderBottom: '1px solid rgba(0, 245, 212, 0.16)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DeveloperBoardRoundedIcon sx={{ color: '#00F5D4' }} />
              <Typography variant="h6" fontWeight={800} sx={{ color: '#FFFFFF' }}>
                Diagnóstico de Hardware, Memorias y Registros
              </Typography>
            </Box>
            <Chip
              size="small"
              label={inspectModal.report?.chipDescription || boardProfile.name}
              sx={{
                fontWeight: 700,
                fontFamily: 'monospace',
                bgcolor: 'rgba(0, 245, 212, 0.14)',
                color: '#00F5D4',
                border: '1px solid rgba(0, 245, 212, 0.35)',
              }}
            />
          </Box>
        </DialogTitle>

        <DialogContent sx={{ pt: 2.5, display: 'flex', flexDirection: 'column', gap: 2.25 }}>
          {inspectModal.loading && (
            <Box sx={{ py: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <CircularProgress size={42} sx={{ color: '#00F5D4' }} />
              <Typography variant="body2" sx={{ color: '#CBD5E1', textAlign: 'center' }}>
                {inspectModal.statusText || 'Leyendo información del microcontrolador...'}
              </Typography>
              <Typography variant="caption" sx={{ color: '#64748B', textAlign: 'center' }}>
                El Monitor Serial se pausa temporalmente y se reconectará al finalizar.
              </Typography>
            </Box>
          )}

          {inspectModal.error && (
            <Alert
              severity="error"
              sx={{
                bgcolor: 'rgba(239, 68, 68, 0.12)',
                color: '#FECACA',
                border: '1px solid rgba(239, 68, 68, 0.4)',
              }}
            >
              {inspectModal.error}
            </Alert>
          )}

          {inspectModal.report && (
            <>
              {/* 1. Identidad del Silicio */}
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: 'rgba(6, 29, 34, 0.55)',
                  borderColor: 'rgba(0, 245, 212, 0.25)',
                }}
              >
                <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#00F5D4', mb: 1.25 }}>
                  1. Identidad del Silicio y Conexión USB
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Chip / Arquitectura
                    </Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ color: '#FFFFFF' }}>
                      {inspectModal.report.chipDescription} ({inspectModal.report.chipRevision})
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Dirección MAC de Fábrica (eFuse)
                    </Typography>
                    <Typography variant="body2" fontWeight={800} sx={{ color: '#38BDF8', fontFamily: 'monospace' }}>
                      {inspectModal.report.macAddress}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Puente USB-UART (VID:PID)
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#E2E8F0' }}>
                      {inspectModal.report.usbBridgeLabel} · <code>{inspectModal.report.usbVidPid}</code>
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Puerto Detectado del Sistema
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#E2E8F0', fontFamily: 'monospace' }}>
                      {inspectModal.report.systemPortPath}
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>

              {/* 2. Mapa de Memorias */}
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: 'rgba(6, 29, 34, 0.55)',
                  borderColor: 'rgba(0, 212, 255, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.5,
                }}
              >
                <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#00D4FF' }}>
                  2. Mapa de Memorias del Microcontrolador
                </Typography>

                {/* Barra Flash SPI */}
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mb: 0.5 }}>
                    <Typography variant="caption" fontWeight={700} sx={{ color: '#FFFFFF' }}>
                      Flash SPI: {inspectModal.report.flashSizeLabel} ({inspectModal.report.flashSizeMbit}) ·{' '}
                      {inspectModal.report.flashManufacturer} · ID <code>{inspectModal.report.flashIdHex}</code>
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#00F5D4', fontFamily: 'monospace' }}>
                      {inspectModal.report.firmwareBytes > 0
                        ? `Último build: ${formatKb(inspectModal.report.firmwareBytes)} (${inspectModal.report.firmwarePercent}%)`
                        : `Total: ${formatKb(inspectModal.report.flashTotalBytes)}`}
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={inspectModal.report.firmwareBytes > 0 ? Math.max(4, inspectModal.report.firmwarePercent) : 100}
                    sx={{
                      height: 9,
                      borderRadius: 5,
                      bgcolor: 'rgba(148, 163, 184, 0.18)',
                      '& .MuiLinearProgress-bar': {
                        borderRadius: 5,
                        background:
                          inspectModal.report.firmwareBytes > 0
                            ? 'linear-gradient(90deg, #F59E0B 0%, #EA580C 100%)'
                            : 'linear-gradient(90deg, #00F5D4 0%, #00D4FF 100%)',
                      },
                    }}
                  />
                </Box>

                {/* Barra SRAM (IRAM / DRAM) */}
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mb: 0.5 }}>
                    <Typography variant="caption" fontWeight={700} sx={{ color: '#FFFFFF' }}>
                      {inspectModal.report.sramLabel}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                      {inspectModal.report.sramDetail}
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={100}
                    sx={{
                      height: 7,
                      borderRadius: 5,
                      bgcolor: 'rgba(148, 163, 184, 0.16)',
                      '& .MuiLinearProgress-bar': {
                        borderRadius: 5,
                        background: 'linear-gradient(90deg, #38BDF8 0%, #818CF8 100%)',
                      },
                    }}
                  />
                </Box>

                {/* Barra EEPROM / NVS */}
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mb: 0.5 }}>
                    <Typography variant="caption" fontWeight={700} sx={{ color: '#FFFFFF' }}>
                      {inspectModal.report.eepromNvsLabel}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                      {inspectModal.report.eepromNvsDetail}
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={100}
                    sx={{
                      height: 7,
                      borderRadius: 5,
                      bgcolor: 'rgba(148, 163, 184, 0.16)',
                      '& .MuiLinearProgress-bar': {
                        borderRadius: 5,
                        background: 'linear-gradient(90deg, #10B981 0%, #14B8A6 100%)',
                      },
                    }}
                  />
                </Box>

                {inspectModal.report.memoryRegions.length > 0 && (
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', pt: 0.5 }}>
                    {inspectModal.report.memoryRegions.map((reg) => (
                      <Tooltip key={`${reg.name}-${reg.range}`} title={`Rango físico: ${reg.range}`} arrow>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`${reg.name}: ${reg.sizeKb} KB (${reg.range})`}
                          sx={{
                            fontFamily: 'monospace',
                            fontSize: '0.7rem',
                            color: '#CBD5E1',
                            borderColor: 'rgba(56, 189, 248, 0.35)',
                          }}
                        />
                      </Tooltip>
                    ))}
                  </Box>
                )}
              </Paper>

              {/* 3. Registros y Estado del Bootloader */}
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: 'rgba(6, 29, 34, 0.55)',
                  borderColor: 'rgba(245, 158, 11, 0.3)',
                }}
              >
                <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#FBBF24', mb: 1.25 }}>
                  3. Registros Hardware, Bootloader y Características del SoC
                </Typography>
                <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
                  <Grid item xs={6} sm={3}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Cristal (XTAL)
                    </Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ color: '#FFFFFF', fontFamily: 'monospace' }}>
                      {inspectModal.report.crystalMhz ? `${inspectModal.report.crystalMhz} MHz` : 'N/D'}
                    </Typography>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Voltaje Lógico
                    </Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ color: '#00F5D4', fontFamily: 'monospace' }}>
                      {inspectModal.report.voltage}
                    </Typography>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Registro UART_DATE
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#38BDF8', fontFamily: 'monospace' }}>
                      {inspectModal.report.uartDateHex}
                    </Typography>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }}>
                      Bootloader Offset
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#FBBF24', fontFamily: 'monospace' }}>
                      {inspectModal.report.bootloaderOffsetHex}
                    </Typography>
                  </Grid>
                </Grid>

                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    label={inspectModal.report.bootModeLabel}
                    sx={{ bgcolor: 'rgba(245, 158, 11, 0.16)', color: '#FDE68A', fontFamily: 'monospace' }}
                  />
                  {inspectModal.report.features.map((feat) => (
                    <Chip
                      key={feat}
                      size="small"
                      variant="outlined"
                      label={feat}
                      sx={{ color: '#E2E8F0', borderColor: 'rgba(0, 245, 212, 0.35)' }}
                    />
                  ))}
                </Box>
              </Paper>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid rgba(0, 245, 212, 0.16)' }}>
          <Button
            variant="outlined"
            disabled={inspectModal.loading}
            startIcon={<RefreshRoundedIcon />}
            onClick={() => void inspectConnectedHardware()}
            sx={{ color: '#00F5D4', borderColor: 'rgba(0, 245, 212, 0.4)' }}
          >
            Re-leer Hardware
          </Button>
          <Button
            variant="contained"
            disabled={inspectModal.loading}
            onClick={() => setInspectModal((prev) => ({ ...prev, open: false }))}
            sx={{
              fontWeight: 700,
              bgcolor: '#00D4FF',
              color: '#04131B',
              '&:hover': { bgcolor: '#38E4FF' },
            }}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal rápido de Previsualización de Firmware ("👁️ Previsualizar Firmware") */}
      <Dialog
        open={previewFirmwareOpen}
        onClose={() => setPreviewFirmwareOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3.5,
            background: 'linear-gradient(160deg, #061D22 0%, #071326 60%, #040C18 100%)',
            border: '1px solid rgba(0, 212, 255, 0.35)',
            color: '#E2E8F0',
          },
        }}
      >
        <DialogTitle sx={{ pb: 1, borderBottom: '1px solid rgba(0, 212, 255, 0.18)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <VisibilityRoundedIcon sx={{ color: '#00D4FF' }} />
              <Typography variant="h6" fontWeight={800} sx={{ color: '#FFFFFF' }}>
                Previsualización Exacta del Firmware a Compilar y Cargar
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label={
                  activeCodeSource === 'code'
                    ? '💻 Fuente: Editor de Código'
                    : '🧩 Fuente: Editor de Bloques'
                }
                sx={{
                  fontWeight: 800,
                  bgcolor:
                    activeCodeSource === 'code'
                      ? 'rgba(245, 158, 11, 0.2)'
                      : 'rgba(16, 185, 129, 0.2)',
                  color: activeCodeSource === 'code' ? '#FCD34D' : '#6EE7B7',
                }}
              />
              <Chip
                size="small"
                label={`${boardProfile.shortName} · ${effectiveCode.split('\n').length} líneas · ${
                  new TextEncoder().encode(effectiveCode).length
                } bytes`}
                sx={{ fontFamily: 'monospace', bgcolor: 'rgba(0, 212, 255, 0.16)', color: '#7DD3FC' }}
              />
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Box
            component="pre"
            sx={{
              m: 0,
              p: 2,
              maxHeight: 420,
              overflow: 'auto',
              borderRadius: 2,
              bgcolor: '#030712',
              border: '1px solid rgba(0, 245, 212, 0.22)',
              fontFamily: '"JetBrains Mono", "Fira Code", monospace',
              fontSize: '0.8rem',
              lineHeight: 1.6,
              color: '#E2E8F0',
            }}
          >
            {effectiveCode.split('\n').map((line, idx) => (
              <Box key={idx} sx={{ display: 'flex', gap: 2 }}>
                <Box
                  component="span"
                  sx={{ minWidth: 32, textAlign: 'right', color: '#475569', userSelect: 'none' }}
                >
                  {idx + 1}
                </Box>
                <Box component="span" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {line}
                </Box>
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.75, borderTop: '1px solid rgba(0, 212, 255, 0.18)' }}>
          {hasBothCodeSources && (
            <Button
              variant="outlined"
              color={activeCodeSource === 'blocks' ? 'warning' : 'success'}
              startIcon={<SwapHorizRoundedIcon />}
              onClick={() => {
                const next = activeCodeSource === 'blocks' ? 'code' : 'blocks';
                setActiveCodeSource(next);
              }}
              sx={{ mr: 'auto' }}
            >
              {activeCodeSource === 'blocks' ? 'Cambiar a Código Manual' : 'Cambiar a Bloques'}
            </Button>
          )}
          <Button
            variant="outlined"
            startIcon={<ContentCopyRoundedIcon />}
            onClick={() => {
              void navigator.clipboard.writeText(effectiveCode);
              setSnackbar('Firmware copiado al portapapeles.');
            }}
            sx={{ color: '#00F5D4', borderColor: 'rgba(0, 245, 212, 0.4)' }}
          >
            Copiar
          </Button>
          <Button
            variant="contained"
            onClick={() => setPreviewFirmwareOpen(false)}
            sx={{ fontWeight: 700, bgcolor: '#00D4FF', color: '#04131B' }}
          >
            Cerrar
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={3800}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </DashboardLayout>
  );
};
