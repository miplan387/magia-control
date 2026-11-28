import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror, { EditorView } from '@uiw/react-codemirror';
import type { ReactCodeMirrorRef, Statistics } from '@uiw/react-codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { autocompletion } from '@codemirror/autocomplete';
import type { Completion, CompletionContext } from '@codemirror/autocomplete';
import { openSearchPanel, search } from '@codemirror/search';
import { redo, toggleComment, undo } from '@codemirror/commands';
import {
  Alert,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  Menu,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import BuildCircleRoundedIcon from '@mui/icons-material/BuildCircleRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import UndoRoundedIcon from '@mui/icons-material/UndoRounded';
import RedoRoundedIcon from '@mui/icons-material/RedoRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import TextIncreaseRoundedIcon from '@mui/icons-material/TextIncreaseRounded';
import TextDecreaseRoundedIcon from '@mui/icons-material/TextDecreaseRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import NoteAddRoundedIcon from '@mui/icons-material/NoteAddRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { projectsApi } from '../lib/api';
import { useIdeWorkspace } from '../context/IdeWorkspaceContext';
import type { IdeCodeLanguage } from '../context/IdeWorkspaceContext';
import { BOARD_PROFILE_LIST } from '../lib/boardProfiles';
import type { BoardProfile, BoardProfileId } from '../lib/boardProfiles';

const MAX_IMPORT_FILE_BYTES = 512 * 1024; // 512 KB máximo (OWASP)
const ALLOWED_IMPORT_EXT_RE = /\.(ino|c|cpp|py|txt)$/i;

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

interface CodeDiagnosticItem {
  id: string;
  severity: 'error' | 'warning';
  line: number | null;
  message: string;
}

interface CodeSnippetItem {
  id: string;
  label: string;
  description: string;
  disabled?: boolean;
  code: string;
}

// =============================================================================
// PLANTILLAS BASE Y SNIPPETS ADAPTADOS POR PLACA Y LENGUAJE
// =============================================================================
function buildBaseTemplate(profile: BoardProfile, lang: IdeCodeLanguage): string {
  const ledPin = profile.ledBuiltinPin;
  const onLevel = profile.ledActiveLow ? 'LOW' : 'HIGH';
  const offLevel = profile.ledActiveLow ? 'HIGH' : 'LOW';
  const pyOn = profile.ledActiveLow ? 0 : 1;
  const pyOff = profile.ledActiveLow ? 1 : 0;
  const pyPin = /^\d+$/.test(ledPin) ? ledPin : `"${ledPin}"`;

  if (lang === 'micropython') {
    return `# ============================================================
# MagIA-Control — Editor de Código (MicroPython)
# Placa: ${profile.name} (${profile.mcuChip})
# ============================================================
from machine import Pin
import time

led = Pin(${pyPin}, Pin.OUT)
print("MagIA-Control MicroPython listo en ${profile.shortName}!")

while True:
    led.value(${pyOn})  # Encender LED integrado
    time.sleep_ms(500)
    led.value(${pyOff})  # Apagar LED integrado
    time.sleep_ms(500)
`;
  }

  if (lang === 'esp_idf') {
    const gpioNum = /^\d+$/.test(ledPin) ? ledPin : '2';
    return `// ============================================================
// MagIA-Control — Editor de Código (C / C++ ESP-IDF)
// Placa: ${profile.name} (${profile.mcuChip})
// ============================================================
#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

static const char *TAG = "MAGIA_APP";
#define LED_GPIO GPIO_NUM_${gpioNum}

extern "C" void app_main(void) {
  gpio_reset_pin(LED_GPIO);
  gpio_set_direction(LED_GPIO, GPIO_MODE_OUTPUT);
  ESP_LOGI(TAG, "MagIA-Control ESP-IDF iniciado en ${profile.shortName}");

  while (1) {
    gpio_set_level(LED_GPIO, ${profile.ledActiveLow ? 0 : 1});
    vTaskDelay(pdMS_TO_TICKS(500));
    gpio_set_level(LED_GPIO, ${profile.ledActiveLow ? 1 : 0});
    vTaskDelay(pdMS_TO_TICKS(500));
  }
}
`;
  }

  // Arduino C++
  return `// ============================================================
// MagIA-Control — Editor de Código (Arduino C++)
// Placa: ${profile.name} (${profile.mcuChip})
// ============================================================

const int LED_PIN = ${/^\d+$/.test(ledPin) ? ledPin : ledPin};

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Serial.println("MagIA-Control listo en ${profile.shortName}!");
}

void loop() {
  digitalWrite(LED_PIN, ${onLevel});  // Encender LED integrado
  delay(500);
  digitalWrite(LED_PIN, ${offLevel}); // Apagar LED integrado
  delay(500);
}
`;
}

function buildSnippetsForBoard(profile: BoardProfile, lang: IdeCodeLanguage): CodeSnippetItem[] {
  const ledPin = profile.ledBuiltinPin;
  const onLvl = profile.ledActiveLow ? 'LOW' : 'HIGH';
  const offLvl = profile.ledActiveLow ? 'HIGH' : 'LOW';
  const pyOn = profile.ledActiveLow ? 0 : 1;
  const pyOff = profile.ledActiveLow ? 1 : 0;
  const pyPin = (p: string) => (/^\d+$/.test(p) ? p : `"${p}"`);

  const irqPin = profile.capabilities.interruptPins[0] || '4';
  const adcPin = profile.capabilities.adcPins[0] || 'A0';
  const pwmPin = profile.capabilities.pwmPins[0] || '5';
  const maxDuty = profile.capabilities.pwmMaxDuty;
  const maxAdc = profile.capabilities.adcResolutionBits === 12 ? '4095.0' : '1023.0';
  const vRef = profile.voltage === '5V' ? '5.0' : '3.3';
  const hasWifi = profile.capabilities.wifi;
  const btCap = profile.capabilities.bluetooth;

  return [
    {
      id: 'blink',
      label: 'Parpadeo LED Integrado',
      description: `Pin ${ledPin} (${profile.ledActiveLow ? 'activo en bajo' : 'activo en alto'})`,
      code:
        lang === 'micropython'
          ? `\nled = Pin(${pyPin(ledPin)}, Pin.OUT)\nled.value(${pyOn})\ntime.sleep_ms(500)\nled.value(${pyOff})\ntime.sleep_ms(500)\n`
          : lang === 'esp_idf'
            ? `\ngpio_set_level(GPIO_NUM_${/^\d+$/.test(ledPin) ? ledPin : '2'}, ${pyOn});\nvTaskDelay(pdMS_TO_TICKS(500));\ngpio_set_level(GPIO_NUM_${/^\d+$/.test(ledPin) ? ledPin : '2'}, ${pyOff});\nvTaskDelay(pdMS_TO_TICKS(500));\n`
            : `\ndigitalWrite(${ledPin}, ${onLvl});\ndelay(500);\ndigitalWrite(${ledPin}, ${offLvl});\ndelay(500);\n`,
    },
    {
      id: 'serial',
      label: 'Monitor Serial (115200)',
      description: 'Inicialización y envío de telemetría por UART',
      code:
        lang === 'micropython'
          ? `\nprint("Telemetria MagIA-Control:", time.ticks_ms(), "ms")\n`
          : lang === 'esp_idf'
            ? `\nESP_LOGI("MAGIA", "Telemetria en vivo: %lu ms", (unsigned long)(xTaskGetTickCount() * portTICK_PERIOD_MS));\n`
            : `\nSerial.begin(115200);\nSerial.println("MagIA-Control listo!");\n`,
    },
    {
      id: 'wifi',
      label: 'Conexión Wi-Fi',
      description: hasWifi
        ? profile.family === 'ESP8266'
          ? 'ESP8266WiFi.h con timeout seguro'
          : 'WiFi.h / esp_wifi con timeout seguro'
        : `No soportado en ${profile.shortName}`,
      disabled: !hasWifi,
      code:
        lang === 'micropython'
          ? `\nimport network\nwlan = network.WLAN(network.STA_IF)\nwlan.active(True)\nwlan.connect("MiRedWiFi", "ClaveSegura123")\nwhile not wlan.isconnected():\n    time.sleep_ms(250)\nprint("IP local:", wlan.ifconfig()[0])\n`
          : profile.family === 'ESP8266'
            ? `\n#include <ESP8266WiFi.h>\n// En setup():\nWiFi.mode(WIFI_STA);\nWiFi.begin("MiRedWiFi", "ClaveSegura123");\nwhile (WiFi.status() != WL_CONNECTED) { delay(250); }\nSerial.println(WiFi.localIP());\n`
            : `\n#include <WiFi.h>\n// En setup():\nWiFi.mode(WIFI_STA);\nWiFi.begin("MiRedWiFi", "ClaveSegura123");\nwhile (WiFi.status() != WL_CONNECTED) { delay(250); }\nSerial.println(WiFi.localIP());\n`,
    },
    {
      id: 'http_get',
      label: 'Cliente HTTP GET',
      description: hasWifi ? 'Consulta REST GET segura' : `Requiere Wi-Fi`,
      disabled: !hasWifi,
      code:
        lang === 'micropython'
          ? `\nimport urequests\nresp = urequests.get("https://httpbin.org/get")\nprint(resp.text)\nresp.close()\n`
          : profile.family === 'ESP8266'
            ? `\n#include <ESP8266HTTPClient.h>\n#include <WiFiClient.h>\nWiFiClient client;\nHTTPClient http;\nif (http.begin(client, "http://httpbin.org/get")) {\n  int code = http.GET();\n  if (code > 0) Serial.println(http.getString());\n  http.end();\n}\n`
            : `\n#include <HTTPClient.h>\nHTTPClient http;\nif (http.begin("https://httpbin.org/get")) {\n  int code = http.GET();\n  if (code > 0) Serial.println(http.getString());\n  http.end();\n}\n`,
    },
    {
      id: 'bluetooth',
      label: 'Bluetooth Serial / BLE (ESP32)',
      description:
        btCap === 'classic_and_ble'
          ? 'BluetoothSerial clásico'
          : btCap === 'ble_only'
            ? 'BLE Nordic UART (ESP32-S3/C3)'
            : `Sin Bluetooth en ${profile.shortName}`,
      disabled: btCap === 'none',
      code:
        lang === 'micropython'
          ? `\nimport bluetooth\nble = bluetooth.BLE()\nble.active(True)\nble.config(gap_name="MagIA-ESP32")\n`
          : btCap === 'classic_and_ble'
            ? `\n#include <BluetoothSerial.h>\nBluetoothSerial btSerial;\n// En setup(): btSerial.begin("MagIA-ESP32");\n// En loop(): if (btSerial.available()) { Serial.println(btSerial.readStringUntil('\\n')); }\n`
            : `\n#include <BLEDevice.h>\n#include <BLEServer.h>\n// Inicializar servicio BLE en setup():\nBLEDevice::init("MagIA-BLE");\n`,
    },
    {
      id: 'irq',
      label: 'Interrupción Externa (IRAM_ATTR)',
      description: `Pin ${irqPin} con detección de flanco`,
      code:
        lang === 'micropython'
          ? `\nirq_pin = Pin(${pyPin(irqPin)}, Pin.IN, Pin.PULL_UP)\ndef on_irq(p):\n    print("Interrupcion detectada!")\nirq_pin.irq(trigger=Pin.IRQ_FALLING, handler=on_irq)\n`
          : `\nvolatile bool irqTriggered = false;\nvoid ${profile.family === 'ESP8266' || profile.family === 'ESP32' ? 'IRAM_ATTR ' : ''}onExternalIrq() {\n  irqTriggered = true;\n}\n// En setup():\npinMode(${irqPin}, INPUT_PULLUP);\nattachInterrupt(digitalPinToInterrupt(${irqPin}), onExternalIrq, FALLING);\n`,
    },
    {
      id: 'timer',
      label: 'Timer No Bloqueante',
      description: 'Ejecución periódica sin bloquear con delay()',
      code:
        lang === 'micropython'
          ? `\nfrom machine import Timer\ntim = Timer(${profile.family === 'ESP8266' ? -1 : 0})\ntim.init(period=1000, mode=Timer.PERIODIC, callback=lambda t: print("Tick 1s"))\n`
          : `\nunsigned long lastTickMs = 0;\nif (millis() - lastTickMs >= 1000UL) {\n  lastTickMs = millis();\n  // Ejecuta tu tarea cada 1000 ms sin bloquear\n}\n`,
    },
    {
      id: 'adc',
      label: 'Lectura ADC y Voltaje',
      description: `Pin ${adcPin} (${profile.capabilities.adcResolutionBits} bits · 0–${profile.voltage})`,
      code:
        lang === 'micropython'
          ? `\nfrom machine import ADC\nadc = ${profile.family === 'ESP8266' && adcPin === 'A0' ? 'ADC(0)' : `ADC(Pin(${pyPin(adcPin)}))`}\nraw = adc.read()\nvolts = raw * (${vRef} / ${maxAdc})\nprint("ADC:", raw, "Voltaje:", round(volts, 2), "V")\n`
          : `\nint rawAdc = analogRead(${adcPin});\nfloat volts = rawAdc * (${vRef}f / ${maxAdc}f);\nSerial.print("Voltaje: ");\nSerial.println(volts, 2);\n`,
    },
    {
      id: 'pwm',
      label: 'Salida PWM',
      description: `Pin ${pwmPin} (rango 0–${maxDuty})`,
      code:
        lang === 'micropython'
          ? `\nfrom machine import PWM\npwm = PWM(Pin(${pyPin(pwmPin)}), freq=1000)\npwm.duty(int(50 * ${maxDuty} / 100))  # 50% ciclo util\n`
          : `\npinMode(${pwmPin}, OUTPUT);\nanalogWrite(${pwmPin}, (int)(50.0f * ${maxDuty}.0f / 100.0f)); // 50% ciclo util\n`,
    },
    {
      id: 'freertos',
      label: 'Tarea FreeRTOS (ESP-IDF)',
      description: 'Creación de tarea concurrente con xTaskCreate',
      disabled: profile.family !== 'ESP32',
      code: `\nvoid sensorTask(void *pvParameters) {\n  for (;;) {\n    // Leer sensores o enviar telemetría en paralelo\n    vTaskDelay(pdMS_TO_TICKS(500));\n  }\n}\n// Dentro de app_main() o setup():\nxTaskCreate(sensorTask, "sensorTask", 4096, NULL, 1, NULL);\n`,
    },
  ];
}

// =============================================================================
// AUTOCOMPLETADO Y TEMA OSCURO PCB / VERDE MARINO PARA CODEMIRROR 6
// =============================================================================
const EMBEDDED_CPP_COMPLETIONS: Completion[] = [
  { label: 'void setup()', type: 'function', info: 'Inicialización Arduino (se ejecuta 1 vez)' },
  { label: 'void loop()', type: 'function', info: 'Bucle infinito principal Arduino' },
  { label: 'app_main', type: 'function', info: 'Punto de entrada C/C++ ESP-IDF' },
  { label: 'pinMode', type: 'function', info: 'pinMode(pin, OUTPUT | INPUT | INPUT_PULLUP)' },
  { label: 'digitalWrite', type: 'function', info: 'digitalWrite(pin, HIGH | LOW)' },
  { label: 'digitalRead', type: 'function', info: 'digitalRead(pin)' },
  { label: 'analogRead', type: 'function', info: 'Lee canal analógico ADC' },
  { label: 'analogWrite', type: 'function', info: 'Genera señal PWM en pin' },
  { label: 'analogWriteFreq', type: 'function', info: 'Configura frecuencia PWM (ESP8266)' },
  { label: 'analogWriteRange', type: 'function', info: 'Configura rango PWM (ESP8266)' },
  { label: 'Serial.begin(115200);', type: 'method', info: 'Inicia puerto UART USB a 115200 bps' },
  { label: 'Serial.println', type: 'method', info: 'Imprime línea en Monitor Serial' },
  { label: 'delay', type: 'function', info: 'Espera bloqueante en milisegundos' },
  { label: 'millis()', type: 'function', info: 'Milisegundos desde el encendido' },
  { label: 'attachInterrupt', type: 'function', info: 'Vincula rutina ISR a pin externo' },
  { label: 'IRAM_ATTR', type: 'keyword', info: 'Coloca ISR en IRAM (ESP8266/ESP32)' },
  { label: 'WiFi.begin', type: 'method', info: 'Conecta a red Wi-Fi STA' },
  { label: 'WiFi.localIP()', type: 'method', info: 'Devuelve dirección IP asignada' },
  { label: 'BluetoothSerial', type: 'class', info: 'Puerto serie Bluetooth Clásico (ESP32)' },
  { label: 'vTaskDelay(pdMS_TO_TICKS(500));', type: 'function', info: 'Espera FreeRTOS no bloqueante' },
  { label: 'xTaskCreate', type: 'function', info: 'Crea tarea concurrente FreeRTOS' },
  { label: 'gpio_set_direction', type: 'function', info: 'Configura dirección GPIO (ESP-IDF)' },
  { label: 'gpio_set_level', type: 'function', info: 'Escribe nivel lógico GPIO (ESP-IDF)' },
  { label: 'ESP_LOGI', type: 'function', info: 'Log informativo ESP-IDF' },
  { label: 'touchRead', type: 'function', info: 'Lectura táctil capacitiva (ESP32)' },
  { label: 'dacWrite', type: 'function', info: 'Salida DAC real 8-bit (ESP32 GPIO 25/26)' },
];

const MICROPYTHON_COMPLETIONS: Completion[] = [
  { label: 'from machine import Pin, PWM, ADC, Timer', type: 'keyword', info: 'Periféricos hardware MicroPython' },
  { label: 'Pin.OUT', type: 'constant', info: 'Configura pin como salida digital' },
  { label: 'Pin.IN', type: 'constant', info: 'Configura pin como entrada digital' },
  { label: 'Pin.PULL_UP', type: 'constant', info: 'Resistencia pull-up interna' },
  { label: 'time.sleep_ms', type: 'function', info: 'Espera en milisegundos' },
  { label: 'time.ticks_ms()', type: 'function', info: 'Contador de milisegundos' },
  { label: 'network.WLAN(network.STA_IF)', type: 'class', info: 'Interfaz Wi-Fi estación' },
  { label: 'urequests.get', type: 'function', info: 'Petición HTTP GET' },
  { label: 'Timer.PERIODIC', type: 'constant', info: 'Temporizador periódico' },
  { label: 'TouchPad', type: 'class', info: 'Sensor táctil capacitivo ESP32' },
  { label: 'DAC', type: 'class', info: 'Conversor digital-analógico ESP32' },
];

function createEmbeddedCompleter(lang: IdeCodeLanguage) {
  const pool = lang === 'micropython' ? MICROPYTHON_COMPLETIONS : EMBEDDED_CPP_COMPLETIONS;
  return (context: CompletionContext) => {
    const word = context.matchBefore(/[\w.]+/);
    if (!word || (word.from === word.to && !context.explicit)) return null;
    return {
      from: word.from,
      options: pool,
    };
  };
}

function buildPcbEditorTheme(fontSize: number) {
  return EditorView.theme(
    {
      '&': {
        backgroundColor: '#041A1D',
        color: '#E6FFFA',
        fontSize: `${fontSize}px`,
        fontFamily: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace',
      },
      '.cm-content': {
        caretColor: '#00F5D4',
        padding: '10px 0',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: '#00F5D4',
        borderLeftWidth: '2px',
      },
      '.cm-gutters': {
        backgroundColor: '#031316',
        color: '#5EEAD4',
        borderRight: '1px solid rgba(0, 245, 212, 0.2)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'rgba(0, 245, 212, 0.14)',
        color: '#00F5D4',
        fontWeight: '700',
      },
      '.cm-activeLine': {
        backgroundColor: 'rgba(0, 245, 212, 0.07)',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: 'rgba(0, 212, 255, 0.24)',
      },
      '.cm-panels': {
        backgroundColor: '#052226',
        color: '#E2E8F0',
        borderTop: '1px solid rgba(0, 245, 212, 0.25)',
      },
      '.cm-searchMatch': {
        backgroundColor: 'rgba(245, 158, 11, 0.35)',
        outline: '1px solid #F59E0B',
      },
    },
    { dark: true },
  );
}

function extractLineNumber(text: string): number | null {
  const m =
    text.match(/sketch\.ino:(\d+)(?::\d+)?/i) ||
    text.match(/line\s+(\d+)/i) ||
    text.match(/:(\d+):\d+:/);
  if (!m) return null;
  const num = Number(m[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export const CodeEditorPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    projects,
    activeProjectId,
    activeProject,
    boardProfileId,
    boardProfile,
    codeLanguage,
    effectiveCode,
    blocksCode,
    manualCode,
    activeCodeSource,
    selectProject,
    upsertProjectLocal,
    setBoardProfileId,
    setCodeLanguage,
    setManualCode,
    syncFromBlocks,
  } = useIdeWorkspace();

  const editorRef = useRef<ReactCodeMirrorRef | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fontSize, setFontSize] = useState<number>(14);
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });
  const [saving, setSaving] = useState<boolean>(false);
  const [compiling, setCompiling] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Menús desplegables superiores
  const [fileMenuAnchor, setFileMenuAnchor] = useState<null | HTMLElement>(null);
  const [editMenuAnchor, setEditMenuAnchor] = useState<null | HTMLElement>(null);
  const [snippetMenuAnchor, setSnippetMenuAnchor] = useState<null | HTMLElement>(null);
  const [confirmBlocksDialog, setConfirmBlocksDialog] = useState<boolean>(false);

  // Consola inferior colapsable
  const [consoleOpen, setConsoleOpen] = useState<boolean>(true);
  const [consoleTab, setConsoleTab] = useState<'output' | 'diagnostics'>('output');
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    '[Editor de Código MagIA-Control] Listo. Escribe tu firmware, compila o súbelo directo a tu placa.',
  ]);
  const [diagnostics, setDiagnostics] = useState<CodeDiagnosticItem[]>([]);
  const [snackbar, setSnackbar] = useState<string>('');

  // Sincronizar ?projectId con IdeWorkspaceContext
  useEffect(() => {
    const qId = searchParams.get('projectId');
    if (qId && projects.some((p) => p.id === qId) && qId !== activeProjectId) {
      selectProject(qId);
    }
  }, [searchParams, projects, activeProjectId, selectProject]);

  // Mostrar siempre effectiveCode (manualCode si activeCodeSource === 'code', o el último blocksCode)
  const sourceCode = effectiveCode;
  useEffect(() => {
    if (!sourceCode.trim()) {
      setManualCode(buildBaseTemplate(boardProfile, codeLanguage));
    }
  }, [activeProjectId]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeFqbn = BOARD_PROFILE_FQBN[boardProfileId] || 'esp32:esp32:esp32';
  const snippets = useMemo(
    () => buildSnippetsForBoard(boardProfile, codeLanguage),
    [boardProfile, codeLanguage],
  );

  const editorExtensions = useMemo(() => {
    const langExt = codeLanguage === 'micropython' ? python() : cpp();
    return [
      langExt,
      search({ top: true }),
      autocompletion({ override: [createEmbeddedCompleter(codeLanguage)] }),
      buildPcbEditorTheme(fontSize),
    ];
  }, [codeLanguage, fontSize]);

  const appendConsoleLog = useCallback((line: string) => {
    setConsoleLogs((prev) => [...prev.slice(-160), `[${new Date().toLocaleTimeString()}] ${line}`]);
  }, []);

  const handleCodeChange = useCallback(
    (value: string) => {
      setManualCode(value);
      setHasUnsavedChanges(true);
    },
    [setManualCode],
  );

  const handleStatistics = useCallback((stats: Statistics) => {
    const line = stats.line?.number ?? 1;
    const col = Math.max(1, (stats.selectionAsSingle?.from ?? 0) - (stats.line?.from ?? 0) + 1);
    setCursorPos({ line, col });
  }, []);

  // Saltar el cursor a una línea específica al hacer clic en un diagnóstico
  const jumpToLine = useCallback((lineNumber: number | null) => {
    if (!lineNumber) return;
    const view = editorRef.current?.view;
    if (!view) return;
    const clampedLine = Math.max(1, Math.min(view.state.doc.lines, lineNumber));
    const lineInfo = view.state.doc.line(clampedLine);
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    });
    view.focus();
  }, []);

  // Insertar snippet en la posición actual del cursor
  const handleInsertSnippet = (snippet: CodeSnippetItem) => {
    setSnippetMenuAnchor(null);
    if (snippet.disabled) return;
    const view = editorRef.current?.view;
    if (view) {
      const sel = view.state.selection.main;
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: snippet.code },
        selection: { anchor: sel.from + snippet.code.length },
      });
      view.focus();
    } else {
      handleCodeChange(`${sourceCode}\n${snippet.code}`);
    }
    setSnackbar(`Snippet "${snippet.label}" insertado.`);
  };

  // Menú Archivo: Nueva Plantilla
  const handleNewTemplate = () => {
    setFileMenuAnchor(null);
    const tpl = buildBaseTemplate(boardProfile, codeLanguage);
    handleCodeChange(tpl);
    appendConsoleLog(
      `[Plantilla] Cargada plantilla ${codeLanguage.toUpperCase()} para ${boardProfile.name}.`,
    );
    setSnackbar(`Plantilla base cargada (${boardProfile.shortName}).`);
  };

  // Menú Archivo: Abrir archivo local con validación OWASP de extensión y tamaño <= 512 KB
  const handleLocalFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMPORT_EXT_RE.test(file.name)) {
      setSnackbar('Extensión no permitida. Usa archivos .ino, .c, .cpp, .py o .txt.');
      return;
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setSnackbar('El archivo supera el límite seguro de 512 KB.');
      return;
    }

    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.py')) {
        setCodeLanguage('micropython');
      } else if (/\bvoid\s+app_main\s*\(/.test(text)) {
        setCodeLanguage('esp_idf');
      } else {
        setCodeLanguage('arduino');
      }
      handleCodeChange(text);
      appendConsoleLog(`[Archivo] Abierto "${file.name}" (${(file.size / 1024).toFixed(1)} KB).`);
      setSnackbar(`Archivo "${file.name}" cargado en el editor.`);
    } catch {
      setSnackbar('No se pudo leer el archivo seleccionado.');
    }
  };

  // Menú Archivo: Importar desde Editor de Bloques
  const executeSyncFromBlocks = () => {
    setConfirmBlocksDialog(false);
    const synced = syncFromBlocks();
    if (!synced.trim()) {
      setSnackbar('El Editor de Bloques todavía no tiene código generado.');
      return;
    }
    setHasUnsavedChanges(true);
    appendConsoleLog('[Sincronización] Código importado desde el Editor de Bloques.');
    setSnackbar('Código importado desde Editor de Bloques.');
  };

  const handleRequestImportFromBlocks = () => {
    setFileMenuAnchor(null);
    if (activeCodeSource === 'code' && manualCode.trim() && manualCode.trim() !== blocksCode.trim()) {
      setConfirmBlocksDialog(true);
    } else {
      executeSyncFromBlocks();
    }
  };

  // Menú Archivo: Guardar Proyecto en backend
  const handleSaveProject = async () => {
    setFileMenuAnchor(null);
    if (!activeProject) {
      setSnackbar('Selecciona o crea un proyecto en "Mis Proyectos" para guardar en la nube.');
      return;
    }
    setSaving(true);
    try {
      const updated = await projectsApi.update(activeProject.id, {
        boardType: boardProfile.backendBoardType,
        codeData: sourceCode,
      });
      upsertProjectLocal(updated);
      setHasUnsavedChanges(false);
      appendConsoleLog(`[Guardado] Proyecto "${updated.name}" actualizado (${new TextEncoder().encode(sourceCode).length} bytes).`);
      setSnackbar('Proyecto guardado correctamente.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al guardar proyecto';
      appendConsoleLog(`[Error Guardado] ${msg}`);
      setSnackbar(msg);
    } finally {
      setSaving(false);
    }
  };

  // Menú Archivo: Descargar Archivo (.ino / .c / .py)
  const handleDownloadFile = () => {
    setFileMenuAnchor(null);
    const ext = codeLanguage === 'micropython' ? 'py' : codeLanguage === 'esp_idf' ? 'c' : 'ino';
    const blob = new Blob([sourceCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeProject?.name || 'firmware_magia').replace(/\s+/g, '_')}_${boardProfile.id}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    appendConsoleLog(`[Descarga] Archivo exportado (.${ext}) para ${boardProfile.name}.`);
    setSnackbar(`Archivo .${ext} descargado.`);
  };

  // Menú Editar acciones CodeMirror 6
  const runEditorAction = (action: 'undo' | 'redo' | 'search' | 'comment') => {
    setEditMenuAnchor(null);
    const view = editorRef.current?.view;
    if (!view) return;
    if (action === 'undo') undo(view);
    else if (action === 'redo') redo(view);
    else if (action === 'search') openSearchPanel(view);
    else if (action === 'comment') toggleComment(view);
    view.focus();
  };

  // Compilar / Verificar contra /projects/compile
  const handleCompile = async () => {
    const trimmed = sourceCode.trim();
    if (!trimmed) {
      setSnackbar('Escribe código antes de compilar.');
      return;
    }
    setCompiling(true);
    setConsoleOpen(true);
    setDiagnostics([]);
    appendConsoleLog(
      `[Compilador] Compilando ${
        codeLanguage === 'esp_idf'
          ? 'C/C++ (ESP-IDF)'
          : codeLanguage === 'micropython'
            ? 'MicroPython'
            : 'Arduino C++'
      } para ${boardProfile.name} (${activeFqbn})...`,
    );

    try {
      const apiLang: 'arduino' | 'micropython' =
        codeLanguage === 'micropython' ? 'micropython' : 'arduino';
      const tag =
        apiLang === 'micropython'
          ? `# @magia-board: ${boardProfileId}\n`
          : `// @magia-board: ${boardProfileId}\n`;
      const taggedCode = trimmed.includes('@magia-board:') ? trimmed : `${tag}${trimmed}`;

      const result = await projectsApi.compile({
        code: taggedCode,
        boardType: boardProfile.backendBoardType,
        language: apiLang,
        projectName: activeProject?.name,
      });

      const nextDiags: CodeDiagnosticItem[] = [];
      result.logs.forEach((line) => appendConsoleLog(`[Build] ${line}`));
      result.warnings.forEach((w, idx) => {
        appendConsoleLog(`[WARN] ${w}`);
        nextDiags.push({
          id: `warn-${idx}-${Date.now()}`,
          severity: 'warning',
          line: extractLineNumber(w),
          message: w,
        });
      });
      result.errors.forEach((e, idx) => {
        appendConsoleLog(`[ERROR] ${e}`);
        nextDiags.push({
          id: `err-${idx}-${Date.now()}`,
          severity: 'error',
          line: extractLineNumber(e),
          message: e,
        });
      });

      setDiagnostics(nextDiags);
      if (result.errors.length > 0) {
        setConsoleTab('diagnostics');
        setSnackbar(`Se detectaron ${result.errors.length} error(es). Revisa Diagnóstico.`);
      } else {
        setConsoleTab('output');
        setSnackbar(
          result.mode === 'arduino-cli'
            ? `¡Compilación exitosa para ${boardProfile.shortName} (${result.fqbn})!`
            : `Código verificado (${result.fqbn}). Listo para cargar o simular.`,
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al compilar';
      appendConsoleLog(`[ERROR] ${msg}`);
      setDiagnostics([{ id: `fatal-${Date.now()}`, severity: 'error', line: null, message: msg }]);
      setConsoleTab('diagnostics');
      setSnackbar(msg);
    } finally {
      setCompiling(false);
    }
  };

  // Navegar a Conectar Hardware Real preservando el código manual en IdeWorkspaceContext
  const handleGoToFlashHardware = () => {
    const params = new URLSearchParams();
    if (activeProjectId) params.set('projectId', activeProjectId);
    params.set('autoUpload', '1');
    navigate(`/hardware?${params.toString()}`);
  };

  const handleGoToSimulator = () => {
    navigate(activeProjectId ? `/simulator?projectId=${encodeURIComponent(activeProjectId)}` : '/simulator');
  };

  const codeByteSize = useMemo(() => new TextEncoder().encode(sourceCode).length, [sourceCode]);
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  return (
    <DashboardLayout title="Editor de Código">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {/* Input oculto para abrir archivos locales */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".ino,.c,.cpp,.py,.txt"
          style={{ display: 'none' }}
          onChange={(e) => void handleLocalFileChange(e)}
        />

        {/* Barra de Menú Superior + Barra de Herramientas Profesional */}
        <Paper
          sx={{
            p: 1.5,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
          }}
        >
          {/* Fila 1: Menús Archivo / Editar / Insertar Snippet + acciones rápidas de fuente y guardado */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant="outlined"
                endIcon={<KeyboardArrowDownRoundedIcon />}
                onClick={(e) => setFileMenuAnchor(e.currentTarget)}
                sx={{ fontWeight: 700 }}
              >
                Archivo
              </Button>
              <Button
                size="small"
                variant="outlined"
                endIcon={<KeyboardArrowDownRoundedIcon />}
                onClick={(e) => setEditMenuAnchor(e.currentTarget)}
                sx={{ fontWeight: 700 }}
              >
                Editar
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="secondary"
                startIcon={<AutoAwesomeRoundedIcon />}
                endIcon={<KeyboardArrowDownRoundedIcon />}
                onClick={(e) => setSnippetMenuAnchor(e.currentTarget)}
                sx={{ fontWeight: 700 }}
              >
                Insertar Snippet
              </Button>

              <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

              <Tooltip title="Deshacer (Ctrl+Z)">
                <IconButton size="small" onClick={() => runEditorAction('undo')}>
                  <UndoRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Rehacer (Ctrl+Y)">
                <IconButton size="small" onClick={() => runEditorAction('redo')}>
                  <RedoRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Buscar y Reemplazar (Ctrl+F)">
                <IconButton size="small" onClick={() => runEditorAction('search')}>
                  <SearchRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Reducir fuente (A-)">
                <IconButton size="small" onClick={() => setFontSize((s) => Math.max(11, s - 1))}>
                  <TextDecreaseRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Aumentar fuente (A+)">
                <IconButton size="small" onClick={() => setFontSize((s) => Math.min(22, s + 1))}>
                  <TextIncreaseRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                color={activeCodeSource === 'code' ? 'warning' : 'success'}
                variant="outlined"
                label={
                  activeCodeSource === 'code'
                    ? '💻 Fuente activa: Editor de Código (Manual)'
                    : '🧩 Sincronizado con Bloques'
                }
                sx={{ fontWeight: 700 }}
              />
              <Button
                size="small"
                variant="outlined"
                color="info"
                startIcon={<SyncRoundedIcon />}
                disabled={!blocksCode.trim()}
                onClick={handleRequestImportFromBlocks}
                sx={{ fontWeight: 700 }}
              >
                🔄 Traer código de Bloques
              </Button>
              {hasUnsavedChanges && (
                <Chip size="small" color="warning" variant="outlined" label="Cambios sin guardar" />
              )}
              <Button
                size="small"
                variant="outlined"
                startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SaveRoundedIcon />}
                disabled={saving || !activeProject}
                onClick={() => void handleSaveProject()}
              >
                {saving ? 'Guardando...' : 'Guardar'}
              </Button>
            </Box>
          </Box>

          {/* Fila 2: Proyecto + Placa Destino + Lenguaje + Compilar / Cargar / Simular */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.25 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
              <FormControl size="small" sx={{ minWidth: 205 }}>
                <InputLabel>Proyecto Activo</InputLabel>
                <Select
                  value={activeProjectId}
                  label="Proyecto Activo"
                  onChange={(e) => {
                    const id = e.target.value;
                    selectProject(id);
                    setSearchParams({ projectId: id }, { replace: true });
                    setHasUnsavedChanges(false);
                  }}
                >
                  {projects.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 230 }}>
                <InputLabel>Placa Física Destino</InputLabel>
                <Select
                  value={boardProfileId}
                  label="Placa Física Destino"
                  onChange={(e) => {
                    const nextId = e.target.value as BoardProfileId;
                    setBoardProfileId(nextId);
                    appendConsoleLog(`[Placa] Cambiada a ${BOARD_PROFILE_LIST.find((b) => b.id === nextId)?.name || nextId}.`);
                  }}
                >
                  {BOARD_PROFILE_LIST.map((bp) => (
                    <MenuItem key={bp.id} value={bp.id}>
                      {bp.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 185 }}>
                <InputLabel>Lenguaje</InputLabel>
                <Select
                  value={codeLanguage}
                  label="Lenguaje"
                  onChange={(e) => {
                    const nextLang = e.target.value as IdeCodeLanguage;
                    setCodeLanguage(nextLang);
                    if (nextLang === 'esp_idf' && boardProfile.family !== 'ESP32') {
                      appendConsoleLog('[Aviso] C/C++ (ESP-IDF) requiere una placa de la familia ESP32.');
                    }
                  }}
                >
                  <MenuItem value="arduino">Arduino C++</MenuItem>
                  <MenuItem value="esp_idf">C / C++ (ESP-IDF)</MenuItem>
                  <MenuItem value="micropython">MicroPython</MenuItem>
                </Select>
              </FormControl>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                color="secondary"
                disabled={compiling}
                startIcon={compiling ? <CircularProgress size={16} color="inherit" /> : <BuildCircleRoundedIcon />}
                onClick={() => void handleCompile()}
              >
                {compiling ? 'Compilando...' : 'Compilar / Verificar'}
              </Button>
              <Button
                variant="contained"
                startIcon={<BoltRoundedIcon />}
                onClick={handleGoToFlashHardware}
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
                ⚡ Cargar Código en Placa
              </Button>
              <Button
                variant="contained"
                color="success"
                startIcon={<PlayArrowRoundedIcon />}
                onClick={handleGoToSimulator}
              >
                ▶️ Simular
              </Button>
            </Box>
          </Box>
        </Paper>

        {/* Menú desplegable Archivo */}
        <Menu
          anchorEl={fileMenuAnchor}
          open={Boolean(fileMenuAnchor)}
          onClose={() => setFileMenuAnchor(null)}
        >
          <MenuItem onClick={handleNewTemplate}>
            <NoteAddRoundedIcon fontSize="small" sx={{ mr: 1.25 }} />
            Nueva Plantilla ({codeLanguage === 'esp_idf' ? 'ESP-IDF' : codeLanguage === 'micropython' ? 'MicroPython' : 'Arduino C++'})
          </MenuItem>
          <MenuItem
            onClick={() => {
              setFileMenuAnchor(null);
              fileInputRef.current?.click();
            }}
          >
            <FolderOpenRoundedIcon fontSize="small" sx={{ mr: 1.25 }} />
            Abrir archivo local (.ino, .c, .cpp, .py)
          </MenuItem>
          <MenuItem onClick={handleRequestImportFromBlocks}>
            <SyncRoundedIcon fontSize="small" sx={{ mr: 1.25 }} />
            Importar desde Editor de Bloques
          </MenuItem>
          <Divider />
          <MenuItem onClick={() => void handleSaveProject()} disabled={!activeProject || saving}>
            <SaveRoundedIcon fontSize="small" sx={{ mr: 1.25 }} />
            Guardar Proyecto
          </MenuItem>
          <MenuItem onClick={handleDownloadFile}>
            <DownloadRoundedIcon fontSize="small" sx={{ mr: 1.25 }} />
            Descargar Archivo (.{codeLanguage === 'micropython' ? 'py' : codeLanguage === 'esp_idf' ? 'c' : 'ino'})
          </MenuItem>
        </Menu>

        {/* Menú desplegable Editar */}
        <Menu
          anchorEl={editMenuAnchor}
          open={Boolean(editMenuAnchor)}
          onClose={() => setEditMenuAnchor(null)}
        >
          <MenuItem onClick={() => runEditorAction('undo')}>Deshacer (Ctrl+Z)</MenuItem>
          <MenuItem onClick={() => runEditorAction('redo')}>Rehacer (Ctrl+Y)</MenuItem>
          <Divider />
          <MenuItem onClick={() => runEditorAction('search')}>Buscar y Reemplazar (Ctrl+F)</MenuItem>
          <MenuItem onClick={() => runEditorAction('comment')}>Comentar / Descomentar selección</MenuItem>
          <Divider />
          <MenuItem
            onClick={() => {
              setFontSize((s) => Math.max(11, s - 1));
              setEditMenuAnchor(null);
            }}
          >
            Tamaño de fuente: A- ({fontSize}px)
          </MenuItem>
          <MenuItem
            onClick={() => {
              setFontSize((s) => Math.min(22, s + 1));
              setEditMenuAnchor(null);
            }}
          >
            Tamaño de fuente: A+ ({fontSize}px)
          </MenuItem>
        </Menu>

        {/* Menú desplegable Insertar Snippet */}
        <Menu
          anchorEl={snippetMenuAnchor}
          open={Boolean(snippetMenuAnchor)}
          onClose={() => setSnippetMenuAnchor(null)}
          PaperProps={{ sx: { maxHeight: 420, minWidth: 320 } }}
        >
          {snippets.map((snip) => (
            <MenuItem
              key={snip.id}
              disabled={snip.disabled}
              onClick={() => handleInsertSnippet(snip)}
              sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', py: 1 }}
            >
              <Typography variant="body2" fontWeight={700}>
                {snip.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {snip.description}
              </Typography>
            </MenuItem>
          ))}
        </Menu>

        {/* Área Central CodeMirror 6 + Barra de Estado */}
        <Paper
          sx={{
            borderRadius: 3,
            overflow: 'hidden',
            border: '1px solid rgba(0, 245, 212, 0.3)',
            bgcolor: '#041A1D',
          }}
        >
          <Box sx={{ minHeight: 430 }}>
            <CodeMirror
              ref={editorRef}
              value={sourceCode}
              height="460px"
              theme="dark"
              extensions={editorExtensions}
              onChange={handleCodeChange}
              onStatistics={handleStatistics}
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                foldGutter: true,
                dropCursor: true,
                allowMultipleSelections: true,
                indentOnInput: true,
                bracketMatching: true,
                closeBrackets: true,
                autocompletion: true,
                highlightActiveLine: true,
                searchKeymap: true,
              }}
            />
          </Box>

          {/* Barra de Estado Inferior */}
          <Box
            sx={{
              px: 2,
              py: 0.75,
              bgcolor: '#031316',
              borderTop: '1px solid rgba(0, 245, 212, 0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
              fontFamily: 'monospace',
              fontSize: '0.76rem',
              color: '#99F6E4',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <span>
                Ln {cursorPos.line}, Col {cursorPos.col}
              </span>
              <span>|</span>
              <span>
                {codeLanguage === 'esp_idf'
                  ? 'C / C++ (ESP-IDF)'
                  : codeLanguage === 'micropython'
                    ? 'MicroPython'
                    : 'Arduino C++'}
              </span>
              <span>|</span>
              <span>
                {boardProfile.shortName} ({activeFqbn})
              </span>
              <span>|</span>
              <span>{codeByteSize} bytes</span>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CodeRoundedIcon sx={{ fontSize: 15, color: '#00F5D4' }} />
              <span>Fuente: {fontSize}px</span>
            </Box>
          </Box>
        </Paper>

        {/* Consola Inferior Colapsable: Salida de Compilación y Diagnóstico / Errores */}
        <Paper
          sx={{
            borderRadius: 3,
            overflow: 'hidden',
            bgcolor: '#070D20',
            color: '#E2E8F0',
            border: '1px solid rgba(0, 212, 255, 0.28)',
          }}
        >
          <Box
            sx={{
              px: 2,
              py: 0.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: consoleOpen ? '1px solid rgba(0, 212, 255, 0.2)' : 'none',
            }}
          >
            <Tabs
              value={consoleTab}
              onChange={(_, v) => {
                setConsoleTab(v);
                setConsoleOpen(true);
              }}
              textColor="inherit"
              indicatorColor="primary"
              sx={{ minHeight: 38 }}
            >
              <Tab
                value="output"
                icon={<TerminalRoundedIcon fontSize="small" />}
                iconPosition="start"
                label="Salida de Compilación"
                sx={{ minHeight: 38, py: 0.5, fontSize: '0.8rem', fontWeight: 700 }}
              />
              <Tab
                value="diagnostics"
                icon={
                  <Badge badgeContent={errorCount + warningCount} color={errorCount > 0 ? 'error' : 'warning'}>
                    <ErrorOutlineRoundedIcon fontSize="small" />
                  </Badge>
                }
                iconPosition="start"
                label="Diagnóstico / Errores"
                sx={{ minHeight: 38, py: 0.5, fontSize: '0.8rem', fontWeight: 700 }}
              />
            </Tabs>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Button
                size="small"
                onClick={() => {
                  setConsoleLogs([]);
                  setDiagnostics([]);
                }}
                sx={{ color: '#94A3B8', fontSize: '0.75rem' }}
              >
                Limpiar
              </Button>
              <IconButton size="small" onClick={() => setConsoleOpen((o) => !o)} sx={{ color: '#38BDF8' }}>
                {consoleOpen ? <ExpandMoreRoundedIcon /> : <ExpandLessRoundedIcon />}
              </IconButton>
            </Box>
          </Box>

          <Collapse in={consoleOpen}>
            <Box
              sx={{
                p: 1.5,
                minHeight: 130,
                maxHeight: 220,
                overflowY: 'auto',
                bgcolor: '#040814',
                fontFamily: 'monospace',
                fontSize: '0.78rem',
                lineHeight: 1.55,
              }}
            >
              {consoleTab === 'output' ? (
                consoleLogs.length === 0 ? (
                  <Typography variant="caption" sx={{ color: '#64748B' }}>
                    Consola vacía. Pulsa «Compilar / Verificar» para ver la salida.
                  </Typography>
                ) : (
                  consoleLogs.map((line, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        color: line.includes('[ERROR]')
                          ? '#F87171'
                          : line.includes('[WARN]')
                            ? '#FBBF24'
                            : '#38BDF8',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {line}
                    </Box>
                  ))
                )
              ) : diagnostics.length === 0 ? (
                <Typography variant="caption" sx={{ color: '#34D399' }}>
                  Sin errores ni advertencias de compilación.
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  {diagnostics.map((item) => (
                    <Box
                      key={item.id}
                      onClick={() => jumpToLine(item.line)}
                      sx={{
                        p: 1,
                        borderRadius: 1.5,
                        cursor: item.line ? 'pointer' : 'default',
                        bgcolor:
                          item.severity === 'error'
                            ? 'rgba(239, 68, 68, 0.12)'
                            : 'rgba(245, 158, 11, 0.12)',
                        borderLeft: `3px solid ${item.severity === 'error' ? '#EF4444' : '#F59E0B'}`,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1,
                        '&:hover': item.line ? { bgcolor: 'rgba(0, 212, 255, 0.14)' } : undefined,
                      }}
                    >
                      {item.severity === 'error' ? (
                        <ErrorOutlineRoundedIcon sx={{ fontSize: 16, color: '#F87171', mt: 0.2 }} />
                      ) : (
                        <WarningAmberRoundedIcon sx={{ fontSize: 16, color: '#FBBF24', mt: 0.2 }} />
                      )}
                      <Box sx={{ minWidth: 0 }}>
                        {item.line && (
                          <Chip
                            size="small"
                            label={`Línea ${item.line} (ir)`}
                            sx={{
                              height: 18,
                              fontSize: '0.68rem',
                              mr: 1,
                              bgcolor: 'rgba(0, 212, 255, 0.2)',
                              color: '#7DD3FC',
                            }}
                          />
                        )}
                        <Typography
                          component="span"
                          variant="caption"
                          sx={{
                            color: item.severity === 'error' ? '#FECACA' : '#FDE68A',
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {item.message}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Collapse>
        </Paper>
      </Box>

      {/* Diálogo de confirmación antes de sobrescribir edición manual con código de Bloques */}
      <Dialog open={confirmBlocksDialog} onClose={() => setConfirmBlocksDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle>¿Importar código desde Editor de Bloques?</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mt: 1 }}>
            Tienes cambios manuales en el Editor de Código. Al importar desde Bloques ({blocksCode.split('\n').length} líneas), se reemplazará el texto actual del editor con el código más reciente generado por los bloques.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmBlocksDialog(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={executeSyncFromBlocks}>
            Sí, importar de Bloques
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snackbar)}
        autoHideDuration={3500}
        onClose={() => setSnackbar('')}
        message={snackbar}
      />
    </DashboardLayout>
  );
};
