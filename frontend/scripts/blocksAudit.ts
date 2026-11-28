import * as Blockly from 'blockly';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  registerCustomBlocks,
  setActiveBlocklyBoardProfile,
} from '../src/blockly/customBlocks';
import { BLOCK_TEMPLATES, BLOCKLY_TOOLBOX } from '../src/blockly/toolbox';
import { generateCodeFromWorkspace } from '../src/blockly/generators';
import {
  BOARD_PROFILE_LIST,
  getBoardProfile,
} from '../src/blockly/../lib/boardProfiles';
import type { BoardProfileId } from '../src/blockly/../lib/boardProfiles';
import {
  HARDWARE_MODULES,
  isSafePublicHttpsUrl,
  MODULE_CATEGORY_ORDER,
  resolveModuleDatasheetUrl,
  resolveModuleReferenceUrl,
  resolveModuleSeeedUrl,
  resolveModuleWaveshareUrl,
} from '../src/blockly/../lib/hardwareModules';
import { validateWorkspaceERC } from '../src/blockly/../lib/ideValidator';
import { reconcileBlocksToSchematic } from '../src/blockly/../lib/projectSync';

registerCustomBlocks();

// =============================================================================
// Arduino C++ Shim Header for REAL g++ -fsyntax-only -std=c++17 verification
// =============================================================================
const ARDUINO_SHIM_HEADER = `
#include <cmath>
#include <cstdlib>
#include <cstdint>
#include <string>

#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define SSD1306_SWITCHCAPVCC 0x02
#define SSD1306_WHITE 1
#define DHT11 11
#define DHT22 22
#define SERIAL_8N1 0x800001c
#define A0 14
#define A1 15
#define A2 16
#define A3 17
#define A4 18
#define A5 19
#define PC13 32

class String {
public:
  std::string s;
  String() {}
  String(const char* c) : s(c ? c : "") {}
  String(int v) : s(std::to_string(v)) {}
  String(float v) : s(std::to_string(v)) {}
  String(double v) : s(std::to_string(v)) {}
  String(bool v) : s(v ? "1" : "0") {}
  String(const String& o) : s(o.s) {}
  String operator+(const String& o) const { return String((s + o.s).c_str()); }
  bool operator==(const String& o) const { return s == o.s; }
  bool operator!=(const String& o) const { return s != o.s; }
};

inline void pinMode(int, int) {}
inline void digitalWrite(int, int) {}
inline int digitalRead(int) { return 0; }
inline void analogWrite(int, int) {}
inline int analogRead(int) { return 0; }
inline void delay(unsigned long) {}
inline void delayMicroseconds(unsigned int) {}
inline unsigned long pulseIn(int, int, unsigned long = 1000000) { return 1000; }
inline void tone(int, unsigned int, unsigned long = 0) {}
inline long random(long, long) { return 0; }
template<typename T, typename A, typename B>
inline T constrain(T x, A a, B b) { return x < (T)a ? (T)a : (x > (T)b ? (T)b : x); }

struct HardwareSerial {
  void begin(unsigned long) {}
  void begin(unsigned long, uint32_t, int, int) {}
  template<typename T> void print(const T&) {}
  template<typename T> void println(const T&) {}
};
static HardwareSerial Serial;
static HardwareSerial Serial2;

struct SoftwareSerial : public HardwareSerial {
  SoftwareSerial(int, int) {}
};

struct TwoWire {
  void begin() {}
  void begin(int, int) {}
};
static TwoWire Wire;

struct Servo {
  void attach(int) {}
  void write(int) {}
};

struct Adafruit_SSD1306 {
  Adafruit_SSD1306(int, int, TwoWire*, int) {}
  bool begin(int, int) { return true; }
  void clearDisplay() {}
  void setTextSize(int) {}
  void setTextColor(int) {}
  void setCursor(int, int) {}
  template<typename T> void println(const T&) {}
  void display() {}
};

struct DHT {
  DHT(int, int) {}
  void begin() {}
  float readTemperature() { return 25.0f; }
  float readHumidity() { return 55.0f; }
};

struct Adafruit_BME280 {
  bool begin(int) { return true; }
  float readTemperature() { return 24.5f; }
  float readHumidity() { return 50.0f; }
  float readPressure() { return 101325.0f; }
};

struct LiquidCrystal_I2C {
  LiquidCrystal_I2C(int, int, int) {}
  void init() {}
  void backlight() {}
  void setCursor(int, int) {}
  template<typename T> void print(const T&) {}
};

struct DFRobotDFPlayerMini {
  bool begin(HardwareSerial&) { return true; }
  void volume(int) {}
  void play(int) {}
};
`;

const tmpDir = mkdtempSync(join(tmpdir(), 'magia-audit-'));

function checkCppWithGpp(label: string, code: string): { ok: boolean; error?: string } {
  // Strip external #include <...> lines because our shim provides exact Arduino API signatures
  const stripped = code.replace(/^#include\s+<[^>]+>\s*$/gm, '// [shim-included]');
  const cppSource = `${ARDUINO_SHIM_HEADER}\n// === GENERATED SKETCH: ${label} ===\n${stripped}\n`;
  const filePath = join(tmpDir, `${label.replace(/[^a-z0-9_]/gi, '_')}.cpp`);
  writeFileSync(filePath, cppSource, 'utf8');
  try {
    execFileSync('g++', ['-fsyntax-only', '-std=c++17', filePath], {
      stdio: 'pipe',
      timeout: 10000,
    });
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: String(err?.stderr || err?.message || err) };
  }
}

function checkPythonSyntax(label: string, code: string): { ok: boolean; error?: string } {
  const filePath = join(tmpDir, `${label.replace(/[^a-z0-9_]/gi, '_')}.py`);
  writeFileSync(filePath, code, 'utf8');
  try {
    execFileSync('python3', ['-m', 'py_compile', filePath], {
      stdio: 'pipe',
      timeout: 10000,
    });
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: String(err?.stderr || err?.message || err) };
  }
}

function checkCodeSanity(code: string, lang: 'arduino' | 'micropython'): string[] {
  const issues: string[] = [];
  if (!code || !code.trim()) issues.push('Código vacío');
  if (/\bundefined\b/.test(code)) issues.push('Contiene "undefined"');
  if (/\bNaN\b/.test(code)) issues.push('Contiene "NaN"');
  if (lang === 'arduino') {
    let braces = 0;
    let parens = 0;
    for (const ch of code) {
      if (ch === '{') braces++;
      else if (ch === '}') braces--;
      else if (ch === '(') parens++;
      else if (ch === ')') parens--;
    }
    if (braces !== 0) issues.push(`Llaves desbalanceadas (${braces})`);
    if (parens !== 0) issues.push(`Paréntesis desbalanceados (${parens})`);
    const includes = code.match(/^#include\s+<[^>]+>/gm) || [];
    if (new Set(includes).size !== includes.length) issues.push('#include duplicados');
  }
  return issues;
}

function createWs(): Blockly.Workspace {
  return new Blockly.Workspace();
}

// =============================================================================
// FASE 1: PRUEBA UNITARIA DE TODOS LOS BLOQUES DEL TOOLBOX (C++ Y MICROPYTHON)
// =============================================================================
const ALL_BLOCK_TYPES = [
  // Programa
  'magia_setup_loop',
  'magia_delay_ms',
  // GPIO
  'magia_led_builtin',
  'magia_pin_mode',
  'magia_digital_write',
  'magia_digital_read',
  'magia_analog_write',
  'magia_analog_read',
  // Módulos Arduino (15)
  'magia_oled_init',
  'magia_oled_print',
  'magia_oled_clear',
  'magia_dht_read',
  'magia_pir_read',
  'magia_ldr_read',
  'magia_relay_write',
  'magia_buzzer_tone',
  'magia_l298n_motor',
  'magia_button_read',
  'magia_pot_read',
  'magia_bme280_read',
  'magia_stepper_move',
  'magia_lcd_i2c_print',
  'magia_dfplayer_play',
  // Sensores
  'magia_servo_write',
  'magia_ultrasonic_read',
  // Serial
  'magia_serial_begin',
  'magia_serial_print',
  // Control
  'controls_if',
  'logic_compare',
  'logic_operation',
  'logic_negate',
  'logic_boolean',
  'controls_repeat_ext',
  'controls_whileUntil',
  'controls_for',
  // Matemáticas
  'math_number',
  'math_arithmetic',
  'math_random_int',
  'math_change',
  // Texto
  'text',
  'text_join',
  // Variables
  'variables_get',
  'variables_set',
  // Funciones
  'procedures_defnoreturn',
  'procedures_defreturn',
  'procedures_callnoreturn',
  'procedures_callreturn',
  'procedures_ifreturn',
];

interface BlockAuditRow {
  type: string;
  cppOk: boolean;
  pyOk: boolean;
  issues: string[];
}

const blockResults: BlockAuditRow[] = [];
setActiveBlocklyBoardProfile('esp32_devkit_v1');

for (const blockType of ALL_BLOCK_TYPES) {
  const ws = createWs();
  const issues: string[] = [];
  let cppOk = false;
  let pyOk = false;

  try {
    // Prepare helper variable / procedure context when required by Blockly standard blocks
    if (
      blockType === 'variables_get' ||
      blockType === 'variables_set' ||
      blockType === 'math_change' ||
      blockType === 'controls_for'
    ) {
      ws.getVariableMap().createVariable('contador');
    }
    if (blockType === 'procedures_callnoreturn') {
      const def = ws.newBlock('procedures_defnoreturn');
      def.setFieldValue('miAccion', 'NAME');
    }
    if (blockType === 'procedures_callreturn') {
      const def = ws.newBlock('procedures_defreturn');
      def.setFieldValue('miCalculo', 'NAME');
    }

    const blk = ws.newBlock(blockType);
    if (blockType === 'procedures_callnoreturn') {
      blk.setFieldValue('miAccion', 'NAME');
    } else if (blockType === 'procedures_callreturn') {
      blk.setFieldValue('miCalculo', 'NAME');
    }

    // Wrap expression-output blocks inside magia_serial_print so they emit a valid statement
    if (blk.outputConnection) {
      const printer = ws.newBlock('magia_serial_print');
      printer.getInput('TEXT')?.connection?.connect(blk.outputConnection);
    }

    // Wrap procedures_ifreturn inside a procedure definition for valid C++/Python return
    if (blockType === 'procedures_ifreturn') {
      const def = ws.newBlock('procedures_defnoreturn');
      def.setFieldValue('pruebaRet', 'NAME');
      def.getInput('STACK')?.connection?.connect(blk.previousConnection!);
    }

    const cpp = generateCodeFromWorkspace(ws, 'arduino', 'esp32_devkit_v1');
    const py = generateCodeFromWorkspace(ws, 'micropython', 'esp32_devkit_v1');

    const cppSanity = checkCodeSanity(cpp, 'arduino');
    const pySanity = checkCodeSanity(py, 'micropython');
    const gpp = checkCppWithGpp(`blk_${blockType}`, cpp);
    const pyc = checkPythonSyntax(`blk_${blockType}`, py);

    cppOk = cppSanity.length === 0 && gpp.ok;
    pyOk = pySanity.length === 0 && pyc.ok;
    if (cppSanity.length) issues.push(`C++ sanity: ${cppSanity.join(', ')}`);
    if (!gpp.ok) issues.push(`g++: ${gpp.error?.split('\n')[0]}`);
    if (pySanity.length) issues.push(`Py sanity: ${pySanity.join(', ')}`);
    if (!pyc.ok) issues.push(`py_compile: ${pyc.error?.split('\n')[0]}`);
  } catch (err: any) {
    issues.push(`Exception: ${err?.message || err}`);
  } finally {
    ws.dispose();
  }

  blockResults.push({ type: blockType, cppOk, pyOk, issues });
}

// Also verify every toolbox block type is covered
const toolboxBlockTypes: string[] = [];
for (const item of BLOCKLY_TOOLBOX.contents as any[]) {
  if (item.contents) {
    for (const b of item.contents) {
      if (b.type) toolboxBlockTypes.push(b.type);
    }
  }
}
const uncoveredToolbox = toolboxBlockTypes.filter((t) => !ALL_BLOCK_TYPES.includes(t));

// =============================================================================
// FASE 2: 7 EJERCICIOS PRÁCTICOS COMPLETOS
// =============================================================================
interface ExerciseSpec {
  id: string;
  name: string;
  boardProfileId: BoardProfileId;
  state: Record<string, unknown>;
  assertCpp: (code: string) => string[];
  assertPy: (code: string) => string[];
  expectedModules: string[];
}

const EXERCISES: ExerciseSpec[] = [
  {
    id: 'ex1',
    name: 'Ejercicio 1 — Lógica Condicional y Pulsador (esp32_devkit_v1)',
    boardProfileId: 'esp32_devkit_v1',
    state: {
      variables: [{ id: 'v_cnt', name: 'contador' }],
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            inputs: {
              SETUP: {
                block: {
                  type: 'magia_serial_begin',
                  fields: { BAUD: '115200' },
                },
              },
              LOOP: {
                block: {
                  type: 'controls_if',
                  extraState: { elseIfCount: 1, hasElse: true },
                  inputs: {
                    IF0: {
                      block: {
                        type: 'magia_button_read',
                        fields: { PIN: '4' },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'math_change',
                        fields: { VAR: { id: 'v_cnt' } },
                        inputs: {
                          DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
                        },
                        next: {
                          block: {
                            type: 'magia_digital_write',
                            fields: { PIN: '5', STATE: 'HIGH' },
                            next: {
                              block: {
                                type: 'magia_serial_print',
                                fields: { NEWLINE: 'LN' },
                                inputs: {
                                  TEXT: {
                                    block: {
                                      type: 'variables_get',
                                      fields: { VAR: { id: 'v_cnt' } },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                    IF1: {
                      block: {
                        type: 'logic_compare',
                        fields: { OP: 'GT' },
                        inputs: {
                          A: { block: { type: 'variables_get', fields: { VAR: { id: 'v_cnt' } } } },
                          B: { block: { type: 'math_number', fields: { NUM: 10 } } },
                        },
                      },
                    },
                    DO1: {
                      block: {
                        type: 'variables_set',
                        fields: { VAR: { id: 'v_cnt' } },
                        inputs: { VALUE: { block: { type: 'math_number', fields: { NUM: 0 } } } },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'magia_digital_write',
                        fields: { PIN: '5', STATE: 'LOW' },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    assertCpp: (c) => {
      const errs: string[] = [];
      if (!c.includes('INPUT_PULLUP')) errs.push('Falta INPUT_PULLUP');
      if (!c.includes('else if')) errs.push('Falta else if');
      if (!c.includes('contador += 1;')) errs.push('Falta incremento math_change');
      return errs;
    },
    assertPy: (c) => {
      const errs: string[] = [];
      if (!c.includes('Pin.PULL_UP')) errs.push('Falta Pin.PULL_UP');
      if (!c.includes('elif ')) errs.push('Falta elif');
      if (!c.includes('contador += 1')) errs.push('Falta contador += 1');
      return errs;
    },
    expectedModules: ['button', 'led'],
  },
  {
    id: 'ex2',
    name: 'Ejercicio 2 — Estación Ambiental con OLED Integrada (esp8266_oled_096)',
    boardProfileId: 'esp8266_oled_096',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            inputs: {
              SETUP: {
                block: {
                  type: 'magia_oled_init',
                },
              },
              LOOP: {
                block: {
                  type: 'magia_oled_clear',
                  next: {
                    block: {
                      type: 'magia_oled_print',
                      inputs: {
                        TEXT: {
                          block: {
                            type: 'text_join',
                            extraState: { itemCount: 2 },
                            inputs: {
                              ADD0: { block: { type: 'text', fields: { TEXT: 'Temp: ' } } },
                              ADD1: {
                                block: {
                                  type: 'magia_dht_read',
                                  fields: { MODEL: 'DHT22', PIN: '5', METRIC: 'TEMP' },
                                },
                              },
                            },
                          },
                        },
                        X: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                        Y: { shadow: { type: 'math_number', fields: { NUM: 16 } } },
                      },
                      next: {
                        block: {
                          type: 'magia_delay_ms',
                          inputs: { MS: { shadow: { type: 'math_number', fields: { NUM: 2000 } } } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    assertCpp: (c) => {
      const errs: string[] = [];
      if (!c.includes('Wire.begin(14, 12);')) errs.push('Falta Wire.begin(14, 12) para esp8266_oled_096');
      if (!c.includes('DHT22')) errs.push('Falta DHT22');
      if (!c.includes('display.println')) errs.push('Falta display.println');
      return errs;
    },
    assertPy: (c) => {
      const errs: string[] = [];
      if (!c.includes('SoftI2C(scl=Pin(12), sda=Pin(14))')) errs.push('Falta SoftI2C(scl=Pin(12), sda=Pin(14))');
      if (!c.includes('dht.DHT22')) errs.push('Falta dht.DHT22');
      return errs;
    },
    expectedModules: ['dht'],
  },
  {
    id: 'ex3',
    name: 'Ejercicio 3 — Sensor I2C BME280 + Pantalla LCD 16x2 I2C (esp32_devkit_v1)',
    boardProfileId: 'esp32_devkit_v1',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            inputs: {
              LOOP: {
                block: {
                  type: 'magia_lcd_i2c_print',
                  inputs: {
                    TEXT: {
                      block: {
                        type: 'magia_bme280_read',
                        fields: { METRIC: 'TEMP' },
                      },
                    },
                    ROW: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                    COL: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  },
                  next: {
                    block: {
                      type: 'magia_lcd_i2c_print',
                      inputs: {
                        TEXT: {
                          block: {
                            type: 'magia_bme280_read',
                            fields: { METRIC: 'PRESS' },
                          },
                        },
                        ROW: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
                        COL: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                      },
                      next: {
                        block: {
                          type: 'controls_if',
                          inputs: {
                            IF0: {
                              block: {
                                type: 'logic_compare',
                                fields: { OP: 'GT' },
                                inputs: {
                                  A: { block: { type: 'magia_bme280_read', fields: { METRIC: 'TEMP' } } },
                                  B: { block: { type: 'math_number', fields: { NUM: 30 } } },
                                },
                              },
                            },
                            DO0: {
                              block: {
                                type: 'magia_led_builtin',
                                fields: { STATE: 'HIGH' },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    assertCpp: (c) => {
      const errs: string[] = [];
      if (!c.includes('#include <Adafruit_BME280.h>')) errs.push('Falta include BME280');
      if (!c.includes('#include <LiquidCrystal_I2C.h>')) errs.push('Falta include LCD I2C');
      if (!c.includes('bme280.readPressure()')) errs.push('Falta readPressure');
      return errs;
    },
    assertPy: (c) => {
      const errs: string[] = [];
      if (!c.includes('import bme280')) errs.push('Falta import bme280');
      if (!c.includes('from i2c_lcd import I2cLcd')) errs.push('Falta import I2cLcd');
      return errs;
    },
    expectedModules: ['bme280', 'lcd_i2c'],
  },
  {
    id: 'ex4',
    name: 'Ejercicio 4 — Evasión de Obstáculos y Motores (arduino_uno)',
    boardProfileId: 'arduino_uno',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            inputs: {
              LOOP: {
                block: {
                  type: 'controls_if',
                  extraState: { hasElse: true },
                  inputs: {
                    IF0: {
                      block: {
                        type: 'logic_compare',
                        fields: { OP: 'LT' },
                        inputs: {
                          A: {
                            block: {
                              type: 'magia_ultrasonic_read',
                              fields: { TRIG: '7', ECHO: '8' },
                            },
                          },
                          B: { block: { type: 'math_number', fields: { NUM: 25 } } },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'magia_servo_write',
                        fields: { PIN: '9' },
                        inputs: { ANGLE: { shadow: { type: 'math_number', fields: { NUM: 135 } } } },
                        next: {
                          block: {
                            type: 'magia_stepper_move',
                            fields: { STEP: '3', DIR: '4', DIRECTION: 'LOW' },
                            inputs: { STEPS: { shadow: { type: 'math_number', fields: { NUM: 200 } } } },
                          },
                        },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'magia_servo_write',
                        fields: { PIN: '9' },
                        inputs: { ANGLE: { shadow: { type: 'math_number', fields: { NUM: 90 } } } },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    assertCpp: (c) => {
      const errs: string[] = [];
      if (!c.includes('#include <Servo.h>')) errs.push('En Arduino UNO debe usar <Servo.h> y no ESP32Servo');
      if (!c.includes('readUltrasonicCm(7, 8)')) errs.push('Falta readUltrasonicCm(7, 8)');
      if (!c.includes('moveStepperSteps(3, 4')) errs.push('Falta moveStepperSteps(3, 4)');
      return errs;
    },
    assertPy: (c) => {
      const errs: string[] = [];
      if (!c.includes('read_ultrasonic_cm(7, 8)')) errs.push('Falta read_ultrasonic_cm');
      if (!c.includes('move_stepper_steps(3, 4')) errs.push('Falta move_stepper_steps');
      return errs;
    },
    expectedModules: ['ultrasonic', 'servo', 'a4988'],
  },
  {
    id: 'ex5',
    name: 'Ejercicio 5 — Alarma Sonora y Domótica (esp8266_nodemcu)',
    boardProfileId: 'esp8266_nodemcu',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            inputs: {
              LOOP: {
                block: {
                  type: 'controls_if',
                  inputs: {
                    IF0: {
                      block: {
                        type: 'logic_compare',
                        fields: { OP: 'EQ' },
                        inputs: {
                          A: { block: { type: 'magia_pir_read', fields: { PIN: '5' } } },
                          B: { block: { type: 'math_number', fields: { NUM: 1 } } },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'magia_relay_write',
                        fields: { PIN: '4', STATE: 'HIGH' },
                        next: {
                          block: {
                            type: 'magia_buzzer_tone',
                            fields: { PIN: '14' },
                            inputs: {
                              FREQ: { shadow: { type: 'math_number', fields: { NUM: 1200 } } },
                              DURATION: { shadow: { type: 'math_number', fields: { NUM: 300 } } },
                            },
                            next: {
                              block: {
                                type: 'magia_dfplayer_play',
                                fields: { RX: '12', TX: '13' },
                                inputs: { TRACK: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    assertCpp: (c) => {
      const errs: string[] = [];
      if (!c.includes('#include <SoftwareSerial.h>')) errs.push('ESP8266 debe usar SoftwareSerial para DFPlayer');
      if (!c.includes('tone(14, 1200, 300)')) errs.push('Falta tone(14, 1200, 300)');
      if (!c.includes('mp3Player.play(1)')) errs.push('Falta mp3Player.play(1)');
      return errs;
    },
    assertPy: (c) => {
      const errs: string[] = [];
      if (!c.includes('buzzer_14')) errs.push('Falta buzzer_14');
      if (!c.includes('uart_mp3.write')) errs.push('Falta uart_mp3.write');
      return errs;
    },
    expectedModules: ['pir', 'relay', 'buzzer', 'dfplayer_mini'],
  },
  {
    id: 'ex6',
    name: 'Ejercicio 6 — Flujo Avanzado (Bucles Anidados + Strings + Funciones con Parámetros)',
    boardProfileId: 'esp32_devkit_v1',
    state: {
      variables: [
        { id: 'v_msg', name: 'mensaje' },
        { id: 'v_x', name: 'x' },
        { id: 'v_res', name: 'resultado' },
      ],
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'procedures_defreturn',
            extraState: { params: [{ name: 'x', id: 'v_x' }] },
            fields: { NAME: 'calcularDoble' },
            inputs: {
              STACK: {
                block: {
                  type: 'procedures_ifreturn',
                  inputs: {
                    CONDITION: {
                      block: {
                        type: 'logic_compare',
                        fields: { OP: 'LT' },
                        inputs: {
                          A: { block: { type: 'variables_get', fields: { VAR: { id: 'v_x' } } } },
                          B: { block: { type: 'math_number', fields: { NUM: 0 } } },
                        },
                      },
                    },
                    VALUE: { block: { type: 'math_number', fields: { NUM: 0 } } },
                  },
                },
              },
              RETURN: {
                block: {
                  type: 'math_arithmetic',
                  fields: { OP: 'MULTIPLY' },
                  inputs: {
                    A: { block: { type: 'variables_get', fields: { VAR: { id: 'v_x' } } } },
                    B: { block: { type: 'math_number', fields: { NUM: 2 } } },
                  },
                },
              },
            },
          },
          {
            type: 'magia_setup_loop',
            inputs: {
              SETUP: {
                block: {
                  type: 'magia_serial_begin',
                  fields: { BAUD: '115200' },
                },
              },
              LOOP: {
                block: {
                  type: 'controls_repeat_ext',
                  inputs: {
                    TIMES: { shadow: { type: 'math_number', fields: { NUM: 3 } } },
                    DO: {
                      block: {
                        type: 'controls_repeat_ext',
                        inputs: {
                          TIMES: { shadow: { type: 'math_number', fields: { NUM: 2 } } },
                          DO: {
                            block: {
                              type: 'variables_set',
                              fields: { VAR: { id: 'v_res' } },
                              inputs: {
                                VALUE: {
                                  block: {
                                    type: 'procedures_callreturn',
                                    extraState: { name: 'calcularDoble', params: ['x'] },
                                    inputs: {
                                      ARG0: { block: { type: 'math_number', fields: { NUM: 5 } } },
                                    },
                                  },
                                },
                              },
                              next: {
                                block: {
                                  type: 'variables_set',
                                  fields: { VAR: { id: 'v_msg' } },
                                  inputs: {
                                    VALUE: {
                                      block: {
                                        type: 'text_join',
                                        extraState: { itemCount: 2 },
                                        inputs: {
                                          ADD0: { block: { type: 'text', fields: { TEXT: 'Valor=' } } },
                                          ADD1: {
                                            block: {
                                              type: 'variables_get',
                                              fields: { VAR: { id: 'v_res' } },
                                            },
                                          },
                                        },
                                      },
                                    },
                                  },
                                  next: {
                                    block: {
                                      type: 'magia_serial_print',
                                      fields: { NEWLINE: 'LN' },
                                      inputs: {
                                        TEXT: {
                                          block: {
                                            type: 'variables_get',
                                            fields: { VAR: { id: 'v_msg' } },
                                          },
                                        },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
    assertCpp: (c) => {
      const errs: string[] = [];
      if (!c.includes('String mensaje = "";')) errs.push('La variable mensaje no se infirió como String');
      if (!c.includes('_i0') || !c.includes('_i1')) errs.push('Faltan contadores únicos _i0/_i1 en bucles anidados');
      if (!c.includes('float calcularDoble(float x)')) errs.push('Falta parámetro float x en calcularDoble');
      if (!c.includes('calcularDoble(5)')) errs.push('Falta argumento 5 en llamada calcularDoble(5)');
      if (!c.includes('return 0;')) errs.push('Falta procedures_ifreturn');
      return errs;
    },
    assertPy: (c) => {
      const errs: string[] = [];
      if (!c.includes('def calcularDoble(x):')) errs.push('Falta parámetro x en def calcularDoble(x)');
      if (!c.includes('calcularDoble(5)')) errs.push('Falta llamada calcularDoble(5)');
      return errs;
    },
    expectedModules: [],
  },
];

const exerciseResults: Array<{
  id: string;
  name: string;
  cppOk: boolean;
  pyOk: boolean;
  ercErrors: number;
  ercWarnings: number;
  syncedComps: number;
  syncedWires: number;
  issues: string[];
  cppCode: string;
  pyCode: string;
}> = [];

for (const ex of EXERCISES) {
  setActiveBlocklyBoardProfile(ex.boardProfileId);
  const ws = createWs();
  const issues: string[] = [];
  let cppCode = '';
  let pyCode = '';
  let cppOk = false;
  let pyOk = false;
  let ercErrors = 0;
  let ercWarnings = 0;
  let syncedComps = 0;
  let syncedWires = 0;

  try {
    Blockly.serialization.workspaces.load(ex.state, ws);
    cppCode = generateCodeFromWorkspace(ws, 'arduino', ex.boardProfileId);
    pyCode = generateCodeFromWorkspace(ws, 'micropython', ex.boardProfileId);

    issues.push(...checkCodeSanity(cppCode, 'arduino').map((m) => `C++ sanity: ${m}`));
    issues.push(...checkCodeSanity(pyCode, 'micropython').map((m) => `Py sanity: ${m}`));
    issues.push(...ex.assertCpp(cppCode).map((m) => `C++ assert: ${m}`));
    issues.push(...ex.assertPy(pyCode).map((m) => `Py assert: ${m}`));

    const gpp = checkCppWithGpp(ex.id, cppCode);
    const pyc = checkPythonSyntax(ex.id, pyCode);
    if (!gpp.ok) issues.push(`g++ compile FAIL: ${gpp.error}`);
    if (!pyc.ok) issues.push(`py_compile FAIL: ${pyc.error}`);

    cppOk = gpp.ok && checkCodeSanity(cppCode, 'arduino').length === 0 && ex.assertCpp(cppCode).length === 0;
    pyOk = pyc.ok && checkCodeSanity(pyCode, 'micropython').length === 0 && ex.assertPy(pyCode).length === 0;

    const profile = getBoardProfile(ex.boardProfileId);
    const report = validateWorkspaceERC(ws, profile);
    ercErrors = report.errorCount;
    ercWarnings = report.warningCount;
    if (ercErrors > 0) {
      issues.push(`ERC inesperados: ${report.diagnostics.map((d) => d.code).join(', ')}`);
    }

    const synced = reconcileBlocksToSchematic(report.usages, report.activeModuleTypes, profile);
    syncedComps = synced.components?.length || 0;
    syncedWires = synced.wires?.length || 0;

    for (const expMod of ex.expectedModules) {
      if (!report.activeModuleTypes.includes(expMod)) {
        issues.push(`Módulo esperado no detectado: ${expMod}`);
      }
      if (!synced.components?.some((c) => c.type === expMod)) {
        issues.push(`Módulo esperado no sincronizado en esquemático: ${expMod}`);
      }
    }
  } catch (err: any) {
    issues.push(`Exception: ${err?.message || err}`);
  } finally {
    ws.dispose();
  }

  exerciseResults.push({
    id: ex.id,
    name: ex.name,
    cppOk,
    pyOk,
    ercErrors,
    ercWarnings,
    syncedComps,
    syncedWires,
    issues,
    cppCode,
    pyCode,
  });
}

// =============================================================================
// EJERCICIO 7: AUDITORÍA DEL VALIDADOR ERC (ideValidator.ts)
// =============================================================================
interface ErcTestCase {
  name: string;
  boardProfileId: BoardProfileId;
  expectedCode: string;
  expectedSeverity: 'error' | 'warning';
  state: Record<string, unknown>;
}

const ERC_TESTS: ErcTestCase[] = [
  {
    name: '7.1 Escritura digital/PWM en GPIO34 (solo entrada) en esp32_devkit_v1',
    boardProfileId: 'esp32_devkit_v1',
    expectedCode: 'INPUT_ONLY_PIN',
    expectedSeverity: 'error',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [{ type: 'magia_digital_write', fields: { PIN: '34', STATE: 'HIGH' } }],
      },
    },
  },
  {
    name: '7.2 TRIG === ECHO en HC-SR04',
    boardProfileId: 'esp32_devkit_v1',
    expectedCode: 'ULTRASONIC_SAME_PIN',
    expectedSeverity: 'error',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [{ type: 'magia_ultrasonic_read', fields: { TRIG: '5', ECHO: '5' } }],
      },
    },
  },
  {
    name: '7.3 Colisión de dos periféricos incompatibles en mismo GPIO (Servo + PIR en Pin 5)',
    boardProfileId: 'esp32_devkit_v1',
    expectedCode: 'PIN_COLLISION',
    expectedSeverity: 'error',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_servo_write',
            fields: { PIN: '5' },
            inputs: { ANGLE: { shadow: { type: 'math_number', fields: { NUM: 90 } } } },
          },
          {
            type: 'magia_pir_read',
            fields: { PIN: '5' },
          },
        ],
      },
    },
  },
  {
    name: '7.4 Uso de GPIO14 como salida genérica en esp8266_oled_096 (conflicto OLED)',
    boardProfileId: 'esp8266_oled_096',
    expectedCode: 'OLED_PIN_RESERVED',
    expectedSeverity: 'error',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [{ type: 'magia_digital_write', fields: { PIN: '14', STATE: 'HIGH' } }],
      },
    },
  },
  {
    name: '7.5 Serial.print sin Serial.begin',
    boardProfileId: 'esp32_devkit_v1',
    expectedCode: 'SERIAL_NOT_INITIALIZED',
    expectedSeverity: 'warning',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_serial_print',
            fields: { NEWLINE: 'LN' },
            inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Hola' } } } },
          },
        ],
      },
    },
  },
  {
    name: '7.6 PWM fuera de rango (300 > 255)',
    boardProfileId: 'esp32_devkit_v1',
    expectedCode: 'PWM_OUT_OF_RANGE',
    expectedSeverity: 'warning',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_analog_write',
            fields: { PIN: '5' },
            inputs: { VALUE: { block: { type: 'math_number', fields: { NUM: 300 } } } },
          },
        ],
      },
    },
  },
  {
    name: '7.7 Servo fuera de rango (220° > 180°)',
    boardProfileId: 'esp32_devkit_v1',
    expectedCode: 'SERVO_OUT_OF_RANGE',
    expectedSeverity: 'warning',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_servo_write',
            fields: { PIN: '5' },
            inputs: { ANGLE: { block: { type: 'math_number', fields: { NUM: 220 } } } },
          },
        ],
      },
    },
  },
];

const ercResults = ERC_TESTS.map((tc) => {
  setActiveBlocklyBoardProfile(tc.boardProfileId);
  const ws = createWs();
  try {
    Blockly.serialization.workspaces.load(tc.state, ws);
    const report = validateWorkspaceERC(ws, getBoardProfile(tc.boardProfileId));
    const hit = report.diagnostics.find(
      (d) => d.code === tc.expectedCode && d.severity === tc.expectedSeverity,
    );
    return {
      name: tc.name,
      passed: Boolean(hit),
      detectedCodes: report.diagnostics.map((d) => `${d.severity}:${d.code}`),
    };
  } finally {
    ws.dispose();
  }
});

// =============================================================================
// FASE 3B: AUDITORÍA DE LOS 58 MÓDULOS DE LIBRERÍA + 4 PLANTILLAS + 8 PLACAS
// =============================================================================
const moduleIssues: string[] = [];
const seenModIds = new Set<string>();
const categoryCounts: Record<string, number> = {};

for (const mod of HARDWARE_MODULES) {
  if (seenModIds.has(mod.id)) moduleIssues.push(`ID duplicado: ${mod.id}`);
  seenModIds.add(mod.id);
  categoryCounts[mod.category] = (categoryCounts[mod.category] || 0) + 1;
  if (!MODULE_CATEGORY_ORDER.includes(mod.category)) moduleIssues.push(`Categoría inválida: ${mod.id}`);
  if (!mod.pins || mod.pins.length === 0) moduleIssues.push(`Sin pines: ${mod.id}`);
  if (!mod.keySpecs?.length) moduleIssues.push(`Sin keySpecs: ${mod.id}`);
  if (!mod.advantages?.length) moduleIssues.push(`Sin advantages: ${mod.id}`);
  if (!mod.disadvantages?.length) moduleIssues.push(`Sin disadvantages: ${mod.id}`);
  if (!mod.esp32CompatibilityNote) moduleIssues.push(`Sin esp32CompatibilityNote: ${mod.id}`);
  if (!isSafePublicHttpsUrl(resolveModuleReferenceUrl(mod))) moduleIssues.push(`referenceUrl insegura: ${mod.id}`);
  if (!isSafePublicHttpsUrl(resolveModuleWaveshareUrl(mod))) moduleIssues.push(`waveshareUrl insegura: ${mod.id}`);
  if (!isSafePublicHttpsUrl(resolveModuleSeeedUrl(mod))) moduleIssues.push(`seeedUrl insegura: ${mod.id}`);
  if (!isSafePublicHttpsUrl(resolveModuleDatasheetUrl(mod))) moduleIssues.push(`datasheetUrl insegura: ${mod.id}`);
}

const templateResults = BLOCK_TEMPLATES.map((tpl) => {
  const ws = createWs();
  try {
    setActiveBlocklyBoardProfile('esp32_devkit_v1');
    Blockly.serialization.workspaces.load(tpl.state, ws);
    const cpp = generateCodeFromWorkspace(ws, 'arduino', 'esp32_devkit_v1');
    const py = generateCodeFromWorkspace(ws, 'micropython', 'esp32_devkit_v1');
    const gpp = checkCppWithGpp(`tpl_${tpl.id}`, cpp);
    const pyc = checkPythonSyntax(`tpl_${tpl.id}`, py);
    return { id: tpl.id, cppOk: gpp.ok, pyOk: pyc.ok, err: gpp.error || pyc.error || '' };
  } finally {
    ws.dispose();
  }
});

// Cleanup temp compiler files
rmSync(tmpDir, { recursive: true, force: true });

// =============================================================================
// REPORTE JSON + RESUMEN LEGIBLE
// =============================================================================
const failedBlocks = blockResults.filter((r) => !r.cppOk || !r.pyOk);
const failedExercises = exerciseResults.filter((r) => !r.cppOk || !r.pyOk || r.issues.length > 0);
const failedErc = ercResults.filter((r) => !r.passed);
const failedTemplates = templateResults.filter((r) => !r.cppOk || !r.pyOk);

console.log('=== AUDITORÍA EXHAUSTIVA DEL EDITOR DE BLOQUES ===');
console.log(`Bloques probados: ${blockResults.length} | Fallidos: ${failedBlocks.length} | Sin cubrir en toolbox: ${uncoveredToolbox.length}`);
if (failedBlocks.length > 0) {
  console.log('\n--- BLOQUES FALLIDOS ---');
  for (const b of failedBlocks) {
    console.log(`  ❌ ${b.type}: C++=${b.cppOk} Py=${b.pyOk} -> ${b.issues.join(' | ')}`);
  }
}

console.log(`\nEjercicios prácticos: ${exerciseResults.length} | Fallidos: ${failedExercises.length}`);
for (const ex of exerciseResults) {
  const icon = ex.cppOk && ex.pyOk && ex.issues.length === 0 ? '✅' : '❌';
  console.log(
    `  ${icon} ${ex.name} | g++=${ex.cppOk} | py_compile=${ex.pyOk} | ERC(err=${ex.ercErrors},warn=${ex.ercWarnings}) | Sync(comps=${ex.syncedComps},wires=${ex.syncedWires})`,
  );
  if (ex.issues.length > 0) {
    console.log(`     Issues: ${ex.issues.join(' || ')}`);
  }
}

console.log(`\nPruebas Validador ERC (Ejercicio 7): ${ercResults.length} | Fallidas: ${failedErc.length}`);
for (const e of ercResults) {
  console.log(`  ${e.passed ? '✅' : '❌'} ${e.name} -> [${e.detectedCodes.join(', ')}]`);
}

console.log(`\nPlantillas Toolbox: ${templateResults.length} | Fallidas: ${failedTemplates.length}`);
for (const t of templateResults) {
  console.log(`  ${t.cppOk && t.pyOk ? '✅' : '❌'} ${t.id} (g++=${t.cppOk}, py=${t.pyOk}) ${t.err ? t.err.split('\n')[0] : ''}`);
}

console.log(`\nPlacas en BOARD_PROFILES: ${BOARD_PROFILE_LIST.length}`);
console.log(`Módulos en HARDWARE_MODULES: ${HARDWARE_MODULES.length} | Categorías: ${JSON.stringify(categoryCounts)} | Errores integridad: ${moduleIssues.length}`);
if (moduleIssues.length > 0) {
  console.log('  ❌ Module issues:', moduleIssues);
}

// Export generated exercise payloads to stdout marker for ProjectsService.compileCode check
if (process.env.EMIT_EXERCISES_JSON === '1') {
  writeFileSync(
    '/tmp/magia_audit_exercises.json',
    JSON.stringify(
      exerciseResults.map((r, i) => ({
        id: r.id,
        name: r.name,
        boardType: getBoardProfile(EXERCISES[i].boardProfileId).backendBoardType,
        cppCode: r.cppCode,
        pyCode: r.pyCode,
      })),
    ),
    'utf8',
  );
}

const totalFailures =
  failedBlocks.length +
  failedExercises.length +
  failedErc.length +
  failedTemplates.length +
  moduleIssues.length +
  uncoveredToolbox.length;

if (totalFailures > 0) {
  console.error(`\n❌ AUDITORÍA CON ${totalFailures} HALLAZGO(S) PARA CORREGIR.`);
  process.exit(1);
}
console.log('\n✅ AUDITORÍA 100% EN VERDE (0 FALLOS).');
