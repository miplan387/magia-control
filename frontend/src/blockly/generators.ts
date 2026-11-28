import * as Blockly from 'blockly';
import type { BoardType } from '../lib/api';
import { getBoardProfile } from '../lib/boardProfiles';
import type { BoardProfile, BoardProfileId } from '../lib/boardProfiles';

const ORDER_ATOMIC = 0;
const ORDER_UNARY = 4;
const ORDER_MULTIPLICATIVE = 5;
const ORDER_ADDITIVE = 6;
const ORDER_RELATIONAL = 8;
const ORDER_EQUALITY = 9;
const ORDER_LOGICAL_AND = 13;
const ORDER_LOGICAL_OR = 14;
const ORDER_NONE = 99;

function sanitizePinIdent(pin: string): string {
  return String(pin || '0').replace(/[^a-zA-Z0-9_]/g, '_');
}

/**
 * Sanitiza literales de texto (SSID, contraseñas, nombres BT, URLs) para impedir
 * inyección de código o escape de comillas en firmware C++ / MicroPython generado.
 */
function sanitizeFirmwareLiteralExpr(
  rawExpr: string,
  fallback: string,
  options?: { allowUrlOnly?: boolean; maxLen?: number },
): string {
  const trimmed = (rawExpr || '').trim();
  const maxLen = options?.maxLen ?? 128;

  // Si es una cadena literal entre comillas dobles generada por un bloque de texto
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    const innerRaw = trimmed.slice(1, -1);
    // Eliminar caracteres de control / saltos de línea / terminadores nulos
    let clean = innerRaw
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\')
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, maxLen);

    if (options?.allowUrlOnly) {
      if (clean && !/^https?:\/\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+$/i.test(clean)) {
        clean = fallback;
      }
    }

    const escaped = clean.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `"${escaped}"`;
  }

  // Si es una variable o expresión de Blockly (sin saltos de línea ni punto y coma)
  if (trimmed && !/[;\r\n]/.test(trimmed)) {
    return trimmed;
  }

  const safeFallback = fallback.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${safeFallback}"`;
}

function getProcedureArgs(block: Blockly.Block): string[] {
  const withArgs = block as unknown as {
    arguments_?: string[];
    getVars?: () => string[];
  };
  if (Array.isArray(withArgs.arguments_)) return withArgs.arguments_;
  if (typeof withArgs.getVars === 'function') return withArgs.getVars();
  return [];
}

function inferStringVariableIds(workspace: Blockly.Workspace): Set<string> {
  const stringVarIds = new Set<string>();
  const allBlocks = workspace.getAllBlocks(false);
  for (const b of allBlocks) {
    if (b.type === 'variables_set') {
      const varId = b.getFieldValue('VAR');
      const valBlock = b.getInputTargetBlock('VALUE');
      if (valBlock && (valBlock.type === 'text' || valBlock.type === 'text_join')) {
        stringVarIds.add(varId);
      }
    }
  }
  return stringVarIds;
}

class ControlMagiaArduinoGenerator extends Blockly.CodeGenerator {
  includes = new Set<string>();
  globals = new Set<string>();
  setupLines = new Set<string>();
  loopLines = new Set<string>();
  explicitPinModePins = new Set<string>();
  helperFunctions = new Map<string, string>();
  boardProfile: BoardProfile = getBoardProfile('esp32_devkit_v1');
  repeatCounter = 0;
  eventCounter = 0;
  emittedSetupLoop = false;

  constructor() {
    super('Arduino');
    this.INDENT = '  ';
    this.RESERVED_WORDS_ =
      'setup,loop,if,else,for,while,return,int,float,bool,String,void,HIGH,LOW,INPUT,OUTPUT,INPUT_PULLUP,Serial,pinMode,digitalWrite,digitalRead,analogWrite,analogRead,delay,Wire,display';
  }

  addAutoPinMode(pin: string, mode: 'OUTPUT' | 'INPUT' | 'INPUT_PULLUP'): void {
    const key = String(pin).toUpperCase();
    if (this.explicitPinModePins.has(key)) return;
    // Evitar líneas duplicadas/contradictorias para el mismo pin
    for (const existing of Array.from(this.setupLines)) {
      if (existing.startsWith(`pinMode(${pin},`)) {
        return;
      }
    }
    this.setupLines.add(`pinMode(${pin}, ${mode});`);
  }

  override init(workspace: Blockly.Workspace): void {
    super.init(workspace);
    this.includes.clear();
    this.globals.clear();
    this.setupLines.clear();
    this.loopLines.clear();
    this.explicitPinModePins.clear();
    this.helperFunctions.clear();
    this.repeatCounter = 0;
    this.eventCounter = 0;
    this.emittedSetupLoop = false;

    if (!this.nameDB_) {
      this.nameDB_ = new Blockly.Names(this.RESERVED_WORDS_);
    } else {
      this.nameDB_.reset();
    }
    this.nameDB_.setVariableMap(workspace.getVariableMap());

    // Detectar bloques pinMode explícitos para no duplicarlos en setupLines
    for (const blk of workspace.getAllBlocks(false)) {
      if (blk.type === 'magia_pin_mode') {
        const p = String(blk.getFieldValue('PIN') || '').toUpperCase();
        if (p) this.explicitPinModePins.add(p);
      }
    }

    const stringVarIds = inferStringVariableIds(workspace);
    const variables = workspace.getVariableMap().getAllVariables();
    for (const variable of variables) {
      const varName = this.nameDB_.getName(
        variable.getId(),
        Blockly.Names.NameType.VARIABLE,
      );
      if (stringVarIds.has(variable.getId())) {
        this.globals.add(`String ${varName} = "";`);
      } else {
        this.globals.add(`float ${varName} = 0;`);
      }
    }
  }

  override scrub_(
    block: Blockly.Block,
    code: string,
    thisOnly?: boolean,
  ): string {
    const nextBlock = block.nextConnection?.targetBlock();
    const nextCode = thisOnly ? '' : this.blockToCode(nextBlock);
    return code + nextCode;
  }

  override finish(code: string): string {
    const header = [
      `// ============================================================`,
      `// Generado por MagIA-Control — Placa: ${this.boardProfile.name}`,
      `// MCU: ${this.boardProfile.mcuChip} (${this.boardProfile.voltage})`,
      `// ============================================================`,
      '',
    ];

    if (this.includes.size > 0) {
      header.push(...Array.from(this.includes), '');
    }

    if (this.globals.size > 0) {
      header.push(...Array.from(this.globals), '');
    }

    if (this.helperFunctions.size > 0) {
      header.push(...Array.from(this.helperFunctions.values()), '');
    }

    const trimmed = code.trim();
    const hasSetupLoop =
      trimmed.includes('void setup()') && trimmed.includes('void loop()');

    const setupAutoBlock = Array.from(this.setupLines)
      .map((line) => `  ${line}\n`)
      .join('');
    const loopAutoBlock = Array.from(this.loopLines)
      .map((line) =>
        line
          .split('\n')
          .map((sub) => (sub ? `  ${sub}` : ''))
          .join('\n') + '\n',
      )
      .join('');

    if (hasSetupLoop) {
      const resolved = trimmed
        .replace('/*__MAGIA_AUTO_SETUP__*/', setupAutoBlock)
        .replace('/*__MAGIA_AUTO_LOOP__*/', loopAutoBlock);
      return `${header.join('\n')}${resolved}\n`;
    }

    const setupAuto = Array.from(this.setupLines)
      .map((line) => `  ${line}`)
      .join('\n');

    const loopAuto = Array.from(this.loopLines)
      .map((line) =>
        line
          .split('\n')
          .map((sub) => `  ${sub}`)
          .join('\n'),
      )
      .join('\n');

    const indentedBody = trimmed
      ? trimmed
          .split('\n')
          .map((l) => `  ${l}`)
          .join('\n')
      : loopAuto
        ? ''
        : '  // Agrega bloques para comenzar';

    return [
      ...header,
      'void setup() {',
      setupAuto || '  // Configuración inicial',
      '}',
      '',
      'void loop() {',
      ...[loopAuto, indentedBody].filter(Boolean),
      '}',
      '',
    ].join('\n');
  }
}

class ControlMagiaMicroPythonGenerator extends Blockly.CodeGenerator {
  imports = new Set<string>();
  globals = new Set<string>();
  setupLines = new Set<string>();
  loopLines = new Set<string>();
  helperFunctions = new Map<string, string>();
  boardProfile: BoardProfile = getBoardProfile('esp32_devkit_v1');
  eventCounter = 0;
  emittedSetupLoop = false;

  constructor() {
    super('MicroPython');
    this.INDENT = '    ';
    this.RESERVED_WORDS_ =
      'False,None,True,and,as,assert,break,class,continue,def,del,elif,else,except,finally,for,from,global,if,import,in,is,lambda,not,or,pass,raise,return,try,while,with,yield';
  }

  override init(workspace: Blockly.Workspace): void {
    super.init(workspace);
    this.imports.clear();
    this.globals.clear();
    this.setupLines.clear();
    this.loopLines.clear();
    this.helperFunctions.clear();
    this.eventCounter = 0;
    this.emittedSetupLoop = false;

    if (!this.nameDB_) {
      this.nameDB_ = new Blockly.Names(this.RESERVED_WORDS_);
    } else {
      this.nameDB_.reset();
    }
    this.nameDB_.setVariableMap(workspace.getVariableMap());

    const stringVarIds = inferStringVariableIds(workspace);
    const variables = workspace.getVariableMap().getAllVariables();
    for (const variable of variables) {
      const varName = this.nameDB_.getName(
        variable.getId(),
        Blockly.Names.NameType.VARIABLE,
      );
      this.globals.add(stringVarIds.has(variable.getId()) ? `${varName} = ""` : `${varName} = 0`);
    }
  }

  override scrub_(
    block: Blockly.Block,
    code: string,
    thisOnly?: boolean,
  ): string {
    const nextBlock = block.nextConnection?.targetBlock();
    const nextCode = thisOnly ? '' : this.blockToCode(nextBlock);
    return code + nextCode;
  }

  override finish(code: string): string {
    const header = [
      `# ============================================================`,
      `# Generado por MagIA-Control (MicroPython)`,
      `# Placa: ${this.boardProfile.name} (${this.boardProfile.mcuChip})`,
      `# ============================================================`,
      '',
    ];

    if (this.imports.size > 0) {
      header.push(...Array.from(this.imports), '');
    }

    if (this.globals.size > 0) {
      header.push(...Array.from(this.globals), '');
    }

    if (this.helperFunctions.size > 0) {
      header.push(...Array.from(this.helperFunctions.values()), '');
    }

    const pyAutoSetup = Array.from(this.setupLines).join('\n');
    const pyAutoLoop = Array.from(this.loopLines)
      .map((line) =>
        line
          .split('\n')
          .map((sub) => (sub ? `    ${sub}` : ''))
          .join('\n'),
      )
      .join('\n');

    let body = code.trim();
    if (body.includes('# __MAGIA_PY_SETUP__') || body.includes('# __MAGIA_PY_LOOP__')) {
      body = body
        .replace('# __MAGIA_PY_SETUP__', pyAutoSetup)
        .replace('# __MAGIA_PY_LOOP__', pyAutoLoop);
    } else {
      const parts: string[] = [];
      if (pyAutoSetup) parts.push(pyAutoSetup);
      if (body) parts.push(body);
      if (pyAutoLoop) parts.push(`while True:\n${pyAutoLoop}`);
      body = parts.join('\n\n') || 'pass';
    }

    return `${header.join('\n')}${body}\n`;
  }
}

const arduinoGen = new ControlMagiaArduinoGenerator();
const microPythonGen = new ControlMagiaMicroPythonGenerator();

function pyPinArg(pin: string): string {
  return /^\d+$/.test(pin) ? pin : `"${pin}"`;
}

function setupArduinoBlocks(): void {
  const g = arduinoGen;

  g.forBlock['magia_setup_loop'] = (block) => {
    if (g.emittedSetupLoop) {
      return '// [ERC] Bloque Setup/Loop duplicado omitido en generación\n';
    }
    g.emittedSetupLoop = true;
    const setupCode = g.statementToCode(block, 'SETUP');
    const loopCode = g.statementToCode(block, 'LOOP');

    return `void setup() {\n/*__MAGIA_AUTO_SETUP__*/${setupCode}}\n\nvoid loop() {\n/*__MAGIA_AUTO_LOOP__*/${loopCode}}\n`;
  };

  g.forBlock['magia_pin_mode'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const mode = block.getFieldValue('MODE');
    return `pinMode(${pin}, ${mode});\n`;
  };

  g.forBlock['magia_digital_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const state = block.getFieldValue('STATE');
    g.addAutoPinMode(pin, 'OUTPUT');
    return `digitalWrite(${pin}, ${state});\n`;
  };

  g.forBlock['magia_digital_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    g.addAutoPinMode(pin, 'INPUT');
    return [`digitalRead(${pin})`, ORDER_ATOMIC];
  };

  g.forBlock['magia_analog_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const value = g.valueToCode(block, 'VALUE', ORDER_NONE) || '0';
    g.addAutoPinMode(pin, 'OUTPUT');
    return `analogWrite(${pin}, constrain(${value}, 0, 255));\n`;
  };

  g.forBlock['magia_analog_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    return [`analogRead(${pin})`, ORDER_ATOMIC];
  };

  g.forBlock['magia_led_builtin'] = (block) => {
    const rawState = block.getFieldValue('STATE');
    const pin = g.boardProfile.ledBuiltinPin;
    const state = g.boardProfile.ledActiveLow
      ? rawState === 'HIGH'
        ? 'LOW'
        : 'HIGH'
      : rawState;
    g.addAutoPinMode(pin, 'OUTPUT');
    return `digitalWrite(${pin}, ${state});\n`;
  };

  g.forBlock['magia_delay_ms'] = (block) => {
    const ms = g.valueToCode(block, 'MS', ORDER_NONE) || '1000';
    return `delay(${ms});\n`;
  };

  g.forBlock['magia_serial_begin'] = (block) => {
    const baud = block.getFieldValue('BAUD');
    return `Serial.begin(${baud});\n`;
  };

  g.forBlock['magia_serial_print'] = (block) => {
    const text = g.valueToCode(block, 'TEXT', ORDER_NONE) || '""';
    const nl = block.getFieldValue('NEWLINE');
    return nl === 'LN' ? `Serial.println(${text});\n` : `Serial.print(${text});\n`;
  };

  g.forBlock['magia_servo_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const angle = g.valueToCode(block, 'ANGLE', ORDER_NONE) || '90';
    g.includes.add(
      g.boardProfile.family === 'ESP32' ? '#include <ESP32Servo.h>' : '#include <Servo.h>',
    );
    const servoName = `servo_${sanitizePinIdent(pin)}`;
    g.globals.add(`Servo ${servoName};`);
    g.setupLines.add(`${servoName}.attach(${pin});`);
    return `${servoName}.write(constrain(${angle}, 0, 180));\n`;
  };

  g.forBlock['magia_ultrasonic_read'] = (block) => {
    const trig = block.getFieldValue('TRIG');
    const echo = block.getFieldValue('ECHO');
    g.addAutoPinMode(trig, 'OUTPUT');
    g.addAutoPinMode(echo, 'INPUT');
    g.helperFunctions.set(
      'readUltrasonicCm',
      [
        'float readUltrasonicCm(int trigPin, int echoPin) {',
        '  digitalWrite(trigPin, LOW);',
        '  delayMicroseconds(2);',
        '  digitalWrite(trigPin, HIGH);',
        '  delayMicroseconds(10);',
        '  digitalWrite(trigPin, LOW);',
        '  long duration = pulseIn(echoPin, HIGH, 30000);',
        '  return duration * 0.0343 / 2.0;',
        '}',
      ].join('\n'),
    );
    return [`readUltrasonicCm(${trig}, ${echo})`, ORDER_ATOMIC];
  };

  // ============ NUEVOS BLOQUES: MÓDULOS ARDUINO (C++) ============
  const ensureArduinoOledDecl = () => {
    g.includes.add('#include <Wire.h>');
    g.includes.add('#include <Adafruit_GFX.h>');
    g.includes.add('#include <Adafruit_SSD1306.h>');
    g.globals.add('Adafruit_SSD1306 display(128, 64, &Wire, -1);');
  };

  g.forBlock['magia_oled_init'] = () => {
    ensureArduinoOledDecl();
    const sda = g.boardProfile.oledConfig?.sdaGpio || g.boardProfile.i2cDefault.sda;
    const scl = g.boardProfile.oledConfig?.sclGpio || g.boardProfile.i2cDefault.scl;
    const wireInit =
      g.boardProfile.family === 'ESP8266' || g.boardProfile.family === 'ESP32'
        ? `Wire.begin(${sda}, ${scl});\n`
        : 'Wire.begin();\n';
    return `${wireInit}display.begin(SSD1306_SWITCHCAPVCC, 0x3C);\ndisplay.clearDisplay();\ndisplay.setTextSize(1);\ndisplay.setTextColor(SSD1306_WHITE);\ndisplay.display();\n`;
  };

  g.forBlock['magia_oled_print'] = (block) => {
    ensureArduinoOledDecl();
    const text = g.valueToCode(block, 'TEXT', ORDER_NONE) || '""';
    const x = g.valueToCode(block, 'X', ORDER_NONE) || '0';
    const y = g.valueToCode(block, 'Y', ORDER_NONE) || '0';
    return `display.setCursor(${x}, ${y});\ndisplay.println(${text});\ndisplay.display();\n`;
  };

  g.forBlock['magia_oled_clear'] = () => {
    ensureArduinoOledDecl();
    return `display.clearDisplay();\n`;
  };

  g.forBlock['magia_dht_read'] = (block) => {
    const model = block.getFieldValue('MODEL') || 'DHT11';
    const pin = block.getFieldValue('PIN');
    const metric = block.getFieldValue('METRIC') || 'TEMP';
    const dhtName = `dht_${sanitizePinIdent(pin)}`;
    g.includes.add('#include <DHT.h>');
    g.globals.add(`DHT ${dhtName}(${pin}, ${model});`);
    g.setupLines.add(`${dhtName}.begin();`);
    const call =
      metric === 'HUM' ? `${dhtName}.readHumidity()` : `${dhtName}.readTemperature()`;
    return [call, ORDER_ATOMIC];
  };

  g.forBlock['magia_pir_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    g.addAutoPinMode(pin, 'INPUT');
    return [`digitalRead(${pin})`, ORDER_ATOMIC];
  };

  g.forBlock['magia_ldr_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    return [`analogRead(${pin})`, ORDER_ATOMIC];
  };

  g.forBlock['magia_relay_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const state = block.getFieldValue('STATE');
    g.addAutoPinMode(pin, 'OUTPUT');
    return `digitalWrite(${pin}, ${state});\n`;
  };

  g.forBlock['magia_buzzer_tone'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const freq = g.valueToCode(block, 'FREQ', ORDER_NONE) || '1000';
    const duration = g.valueToCode(block, 'DURATION', ORDER_NONE) || '250';
    g.addAutoPinMode(pin, 'OUTPUT');
    return `tone(${pin}, ${freq}, ${duration});\ndelay(${duration});\n`;
  };

  g.forBlock['magia_l298n_motor'] = (block) => {
    const in1 = block.getFieldValue('IN1');
    const in2 = block.getFieldValue('IN2');
    const action = block.getFieldValue('ACTION');
    g.addAutoPinMode(in1, 'OUTPUT');
    g.addAutoPinMode(in2, 'OUTPUT');
    if (action === 'FORWARD') {
      return `digitalWrite(${in1}, HIGH);\ndigitalWrite(${in2}, LOW);\n`;
    }
    if (action === 'BACKWARD') {
      return `digitalWrite(${in1}, LOW);\ndigitalWrite(${in2}, HIGH);\n`;
    }
    return `digitalWrite(${in1}, LOW);\ndigitalWrite(${in2}, LOW);\n`;
  };

  g.forBlock['magia_button_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    g.addAutoPinMode(pin, 'INPUT_PULLUP');
    return [`(digitalRead(${pin}) == LOW)`, ORDER_EQUALITY];
  };

  g.forBlock['magia_pot_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    return [`analogRead(${pin})`, ORDER_ATOMIC];
  };

  g.forBlock['magia_bme280_read'] = (block) => {
    const metric = block.getFieldValue('METRIC') || 'TEMP';
    g.includes.add('#include <Wire.h>');
    g.includes.add('#include <Adafruit_BME280.h>');
    g.globals.add('Adafruit_BME280 bme280;');
    g.setupLines.add('bme280.begin(0x76);');
    if (metric === 'HUM') return ['bme280.readHumidity()', ORDER_ATOMIC];
    if (metric === 'PRESS') return ['(bme280.readPressure() / 100.0F)', ORDER_ATOMIC];
    return ['bme280.readTemperature()', ORDER_ATOMIC];
  };

  g.forBlock['magia_stepper_move'] = (block) => {
    const stepPin = block.getFieldValue('STEP');
    const dirPin = block.getFieldValue('DIR');
    const steps = g.valueToCode(block, 'STEPS', ORDER_NONE) || '200';
    const dir = block.getFieldValue('DIRECTION') || 'HIGH';
    g.addAutoPinMode(stepPin, 'OUTPUT');
    g.addAutoPinMode(dirPin, 'OUTPUT');
    g.helperFunctions.set(
      'moveStepperSteps',
      [
        'void moveStepperSteps(int stepPin, int dirPin, int steps, int dirState) {',
        '  digitalWrite(dirPin, dirState);',
        '  for (int s = 0; s < abs(steps); s++) {',
        '    digitalWrite(stepPin, HIGH);',
        '    delayMicroseconds(800);',
        '    digitalWrite(stepPin, LOW);',
        '    delayMicroseconds(800);',
        '  }',
        '}',
      ].join('\n'),
    );
    return `moveStepperSteps(${stepPin}, ${dirPin}, ${steps}, ${dir});\n`;
  };

  g.forBlock['magia_lcd_i2c_print'] = (block) => {
    const text = g.valueToCode(block, 'TEXT', ORDER_NONE) || '""';
    const row = g.valueToCode(block, 'ROW', ORDER_NONE) || '0';
    const col = g.valueToCode(block, 'COL', ORDER_NONE) || '0';
    g.includes.add('#include <Wire.h>');
    g.includes.add('#include <LiquidCrystal_I2C.h>');
    g.globals.add('LiquidCrystal_I2C lcd(0x27, 16, 2);');
    g.setupLines.add('lcd.init();');
    g.setupLines.add('lcd.backlight();');
    return `lcd.setCursor(${col}, ${row});\nlcd.print(${text});\n`;
  };

  g.forBlock['magia_dfplayer_play'] = (block) => {
    const track = g.valueToCode(block, 'TRACK', ORDER_NONE) || '1';
    const rx = block.getFieldValue('RX');
    const tx = block.getFieldValue('TX');
    g.includes.add('#include <DFRobotDFPlayerMini.h>');
    if (g.boardProfile.family === 'ESP32') {
      g.globals.add('DFRobotDFPlayerMini mp3Player;');
      g.setupLines.add(`Serial2.begin(9600, SERIAL_8N1, ${rx}, ${tx});`);
      g.setupLines.add('mp3Player.begin(Serial2);');
      g.setupLines.add('mp3Player.volume(22);');
    } else {
      g.includes.add('#include <SoftwareSerial.h>');
      g.globals.add(`SoftwareSerial mp3Serial(${rx}, ${tx});`);
      g.globals.add('DFRobotDFPlayerMini mp3Player;');
      g.setupLines.add('mp3Serial.begin(9600);');
      g.setupLines.add('mp3Player.begin(mp3Serial);');
      g.setupLines.add('mp3Player.volume(22);');
    }
    return `mp3Player.play(${track});\n`;
  };

  // ============ BLOQUES ESTÁNDAR (LÓGICA, CONTROL, VARIABLES, FUNCIONES) ============
  g.forBlock['controls_if'] = (block) => {
    let n = 0;
    let code = '';
    do {
      const condition = g.valueToCode(block, `IF${n}`, ORDER_NONE) || 'false';
      const branch = g.statementToCode(block, `DO${n}`);
      code += `${n > 0 ? ' else ' : ''}if (${condition}) {\n${branch}}`;
      n++;
    } while (block.getInput(`IF${n}`));

    if (block.getInput('ELSE')) {
      const elseBranch = g.statementToCode(block, 'ELSE');
      code += ` else {\n${elseBranch}}`;
    }
    return `${code}\n`;
  };

  g.forBlock['logic_compare'] = (block) => {
    const ops: Record<string, string> = {
      EQ: '==',
      NEQ: '!=',
      LT: '<',
      LTE: '<=',
      GT: '>',
      GTE: '>=',
    };
    const op = ops[block.getFieldValue('OP')] || '==';
    const order = op === '==' || op === '!=' ? ORDER_EQUALITY : ORDER_RELATIONAL;
    const a = g.valueToCode(block, 'A', order) || '0';
    const b = g.valueToCode(block, 'B', order) || '0';
    return [`${a} ${op} ${b}`, order];
  };

  g.forBlock['logic_operation'] = (block) => {
    const isAnd = block.getFieldValue('OP') === 'AND';
    const op = isAnd ? '&&' : '||';
    const order = isAnd ? ORDER_LOGICAL_AND : ORDER_LOGICAL_OR;
    const a = g.valueToCode(block, 'A', order) || 'false';
    const b = g.valueToCode(block, 'B', order) || 'false';
    return [`${a} ${op} ${b}`, order];
  };

  g.forBlock['logic_negate'] = (block) => {
    const val = g.valueToCode(block, 'BOOL', ORDER_UNARY) || 'true';
    return [`!(${val})`, ORDER_UNARY];
  };

  g.forBlock['logic_boolean'] = (block) => {
    return [block.getFieldValue('BOOL') === 'TRUE' ? 'true' : 'false', ORDER_ATOMIC];
  };

  g.forBlock['controls_repeat_ext'] = (block) => {
    const loopVar = `_i${g.repeatCounter++}`;
    const times = g.valueToCode(block, 'TIMES', ORDER_NONE) || '0';
    const branch = g.statementToCode(block, 'DO');
    return `for (int ${loopVar} = 0; ${loopVar} < ${times}; ${loopVar}++) {\n${branch}}\n`;
  };

  g.forBlock['controls_whileUntil'] = (block) => {
    const until = block.getFieldValue('MODE') === 'UNTIL';
    let cond = g.valueToCode(block, 'BOOL', ORDER_NONE) || 'false';
    if (until) cond = `!(${cond})`;
    const branch = g.statementToCode(block, 'DO');
    return `while (${cond}) {\n${branch}}\n`;
  };

  g.forBlock['controls_for'] = (block) => {
    const variable = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    const from = g.valueToCode(block, 'FROM', ORDER_NONE) || '0';
    const to = g.valueToCode(block, 'TO', ORDER_NONE) || '10';
    const by = g.valueToCode(block, 'BY', ORDER_NONE) || '1';
    const branch = g.statementToCode(block, 'DO');
    return `for (${variable} = ${from}; ${variable} <= ${to}; ${variable} += ${by}) {\n${branch}}\n`;
  };

  g.forBlock['math_number'] = (block) => {
    return [String(Number(block.getFieldValue('NUM'))), ORDER_ATOMIC];
  };

  g.forBlock['math_arithmetic'] = (block) => {
    const ops: Record<string, [string, number]> = {
      ADD: ['+', ORDER_ADDITIVE],
      MINUS: ['-', ORDER_ADDITIVE],
      MULTIPLY: ['*', ORDER_MULTIPLICATIVE],
      DIVIDE: ['/', ORDER_MULTIPLICATIVE],
      POWER: ['^', ORDER_ATOMIC],
    };
    const [op, order] = ops[block.getFieldValue('OP')] || ['+', ORDER_ADDITIVE];
    const a = g.valueToCode(block, 'A', order) || '0';
    const b = g.valueToCode(block, 'B', order) || '0';
    if (op === '^') {
      return [`pow(${a}, ${b})`, ORDER_ATOMIC];
    }
    return [`${a} ${op} ${b}`, order];
  };

  g.forBlock['math_random_int'] = (block) => {
    const from = g.valueToCode(block, 'FROM', ORDER_NONE) || '0';
    const to = g.valueToCode(block, 'TO', ORDER_NONE) || '100';
    return [`random(${from}, (${to}) + 1)`, ORDER_ATOMIC];
  };

  g.forBlock['math_change'] = (block) => {
    const varName = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    const delta = g.valueToCode(block, 'DELTA', ORDER_NONE) || '1';
    return `${varName} += ${delta};\n`;
  };

  g.forBlock['text'] = (block) => {
    const text = String(block.getFieldValue('TEXT') || '')
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"');
    return [`"${text}"`, ORDER_ATOMIC];
  };

  g.forBlock['text_join'] = (block) => {
    const itemCount = (block as unknown as { itemCount_?: number }).itemCount_ || 0;
    const parts: string[] = [];
    for (let i = 0; i < itemCount; i++) {
      const part = g.valueToCode(block, `ADD${i}`, ORDER_NONE) || '""';
      parts.push(`String(${part})`);
    }
    return [parts.length ? parts.join(' + ') : '""', ORDER_ADDITIVE];
  };

  g.forBlock['variables_get'] = (block) => {
    const varName = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    return [varName, ORDER_ATOMIC];
  };

  g.forBlock['variables_set'] = (block) => {
    const varName = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    const val = g.valueToCode(block, 'VALUE', ORDER_NONE) || '0';
    return `${varName} = ${val};\n`;
  };

  g.forBlock['procedures_defnoreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map(
      (a) => `float ${g.nameDB_!.getName(a, Blockly.Names.NameType.VARIABLE)}`,
    );
    const branch = g.statementToCode(block, 'STACK');
    g.helperFunctions.set(funcName, `void ${funcName}(${args.join(', ')}) {\n${branch}}`);
    return '';
  };

  g.forBlock['procedures_defreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map(
      (a) => `float ${g.nameDB_!.getName(a, Blockly.Names.NameType.VARIABLE)}`,
    );
    const branch = g.statementToCode(block, 'STACK');
    const retVal = g.valueToCode(block, 'RETURN', ORDER_NONE) || '0';
    g.helperFunctions.set(
      funcName,
      `float ${funcName}(${args.join(', ')}) {\n${branch}  return ${retVal};\n}`,
    );
    return '';
  };

  g.forBlock['procedures_callnoreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map(
      (_, i) => g.valueToCode(block, `ARG${i}`, ORDER_NONE) || '0',
    );
    return `${funcName}(${args.join(', ')});\n`;
  };

  g.forBlock['procedures_callreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map(
      (_, i) => g.valueToCode(block, `ARG${i}`, ORDER_NONE) || '0',
    );
    return [`${funcName}(${args.join(', ')})`, ORDER_ATOMIC];
  };

  g.forBlock['procedures_ifreturn'] = (block) => {
    const cond = g.valueToCode(block, 'CONDITION', ORDER_NONE) || 'false';
    const hasReturnVal = Boolean((block as unknown as { hasReturnValue_?: boolean }).hasReturnValue_);
    const enclosing = block.getRootBlock();
    const isInDefReturn = enclosing?.type === 'procedures_defreturn';
    if (hasReturnVal && isInDefReturn) {
      const value = g.valueToCode(block, 'VALUE', ORDER_NONE) || '0';
      return `if (${cond}) {\n  return ${value};\n}\n`;
    }
    return `if (${cond}) {\n  return;\n}\n`;
  };

  // ===========================================================================
  // 6 NUEVAS FAMILIAS ESTILO MAKECODE (ARDUINO C++)
  // ===========================================================================

  // --- 📶 Wi-Fi & IoT ---
  g.forBlock['magia_wifi_connect'] = (block) => {
    const ssid = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'SSID', ORDER_NONE),
      'MiRedWiFi',
      { maxLen: 64 },
    );
    const pass = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'PASS', ORDER_NONE),
      '',
      { maxLen: 64 },
    );
    if (!g.boardProfile.capabilities.wifi) {
      return `// [Aviso] ${g.boardProfile.shortName} no tiene Wi-Fi integrado\n`;
    }
    if (g.boardProfile.family === 'ESP8266') {
      g.includes.add('#include <ESP8266WiFi.h>');
    } else {
      g.includes.add('#include <WiFi.h>');
    }
    g.helperFunctions.set(
      'magiaConnectWiFi',
      `bool magiaConnectWiFi(const String& ssid, const String& pass) {\n  WiFi.mode(WIFI_STA);\n  WiFi.begin(ssid.c_str(), pass.c_str());\n  unsigned long startMs = millis();\n  while (WiFi.status() != WL_CONNECTED && (millis() - startMs) < 15000UL) {\n    delay(250);\n  }\n  return WiFi.status() == WL_CONNECTED;\n}`,
    );
    return `magiaConnectWiFi(${ssid}, ${pass});\n`;
  };

  g.forBlock['magia_wifi_is_connected'] = () => {
    if (!g.boardProfile.capabilities.wifi) return ['false', ORDER_ATOMIC];
    if (g.boardProfile.family === 'ESP8266') {
      g.includes.add('#include <ESP8266WiFi.h>');
    } else {
      g.includes.add('#include <WiFi.h>');
    }
    return ['(WiFi.status() == WL_CONNECTED)', ORDER_EQUALITY];
  };

  g.forBlock['magia_wifi_local_ip'] = () => {
    if (!g.boardProfile.capabilities.wifi) return ['String("0.0.0.0")', ORDER_ATOMIC];
    if (g.boardProfile.family === 'ESP8266') {
      g.includes.add('#include <ESP8266WiFi.h>');
    } else {
      g.includes.add('#include <WiFi.h>');
    }
    return ['WiFi.localIP().toString()', ORDER_ATOMIC];
  };

  g.forBlock['magia_http_get'] = (block) => {
    const url = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'URL', ORDER_NONE),
      'http://example.com',
      { allowUrlOnly: true, maxLen: 256 },
    );
    if (!g.boardProfile.capabilities.wifi) {
      return ['String("")', ORDER_ATOMIC];
    }
    if (g.boardProfile.family === 'ESP8266') {
      g.includes.add('#include <ESP8266WiFi.h>');
      g.includes.add('#include <ESP8266HTTPClient.h>');
      g.includes.add('#include <WiFiClient.h>');
      g.helperFunctions.set(
        'magiaHttpGet',
        `String magiaHttpGet(const String& url) {\n  if (WiFi.status() != WL_CONNECTED) return "";\n  WiFiClient client;\n  HTTPClient http;\n  String payload = "";\n  if (http.begin(client, url)) {\n    int code = http.GET();\n    if (code > 0) payload = http.getString();\n    http.end();\n  }\n  return payload;\n}`,
      );
    } else {
      g.includes.add('#include <WiFi.h>');
      g.includes.add('#include <HTTPClient.h>');
      g.helperFunctions.set(
        'magiaHttpGet',
        `String magiaHttpGet(const String& url) {\n  if (WiFi.status() != WL_CONNECTED) return "";\n  HTTPClient http;\n  String payload = "";\n  if (http.begin(url)) {\n    int code = http.GET();\n    if (code > 0) payload = http.getString();\n    http.end();\n  }\n  return payload;\n}`,
      );
    }
    return [`magiaHttpGet(${url})`, ORDER_ATOMIC];
  };

  // --- 🔵 Bluetooth (ESP32 Classic / BLE) ---
  g.forBlock['magia_bt_init'] = (block) => {
    const btName = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'NAME', ORDER_NONE),
      'MagIA-ESP32',
      { maxLen: 32 },
    );
    const btCap = g.boardProfile.capabilities.bluetooth;
    if (btCap === 'none') {
      return `// [Aviso] ${g.boardProfile.shortName} no dispone de Bluetooth integrado\n`;
    }
    if (btCap === 'classic_and_ble') {
      g.includes.add('#include <BluetoothSerial.h>');
      g.globals.add('BluetoothSerial btSerial;');
      return `btSerial.begin(${btName});\n`;
    }
    // BLE Nordic UART para ESP32-S3 / ESP32-C3
    g.includes.add('#include <BLEDevice.h>');
    g.includes.add('#include <BLEServer.h>');
    g.includes.add('#include <BLEUtils.h>');
    g.globals.add('BLECharacteristic* magiaBleTxChar = nullptr;');
    g.globals.add('String magiaBleRxBuffer = "";');
    g.globals.add('volatile bool magiaBleHasData = false;');
    g.helperFunctions.set(
      'MagiaBleRxCallbacks',
      `class MagiaBleRxCallbacks : public BLECharacteristicCallbacks {\n  void onWrite(BLECharacteristic* pChar) override {\n    String val = String(pChar->getValue().c_str());\n    if (val.length() > 0) { magiaBleRxBuffer = val; magiaBleHasData = true; }\n  }\n};\nvoid magiaInitBleUart(const String& devName) {\n  BLEDevice::init(devName.c_str());\n  BLEServer* srv = BLEDevice::createServer();\n  BLEService* svc = srv->createService("6E400001-B5A3-F393-E0A9-E50E24DCCA9E");\n  magiaBleTxChar = svc->createCharacteristic("6E400003-B5A3-F393-E0A9-E50E24DCCA9E", BLECharacteristic::PROPERTY_NOTIFY);\n  BLECharacteristic* rx = svc->createCharacteristic("6E400002-B5A3-F393-E0A9-E50E24DCCA9E", BLECharacteristic::PROPERTY_WRITE);\n  rx->setCallbacks(new MagiaBleRxCallbacks());\n  svc->start();\n  BLEDevice::getAdvertising()->start();\n}`,
    );
    return `magiaInitBleUart(${btName});\n`;
  };

  g.forBlock['magia_bt_send'] = (block) => {
    const msg = g.valueToCode(block, 'MESSAGE', ORDER_NONE) || '""';
    const btCap = g.boardProfile.capabilities.bluetooth;
    if (btCap === 'none') {
      return `// [Aviso] Bluetooth no soportado en ${g.boardProfile.shortName}\n`;
    }
    if (btCap === 'classic_and_ble') {
      g.includes.add('#include <BluetoothSerial.h>');
      g.globals.add('BluetoothSerial btSerial;');
      return `btSerial.println(${msg});\n`;
    }
    g.globals.add('BLECharacteristic* magiaBleTxChar = nullptr;');
    return `if (magiaBleTxChar != nullptr) { String _btOut = String(${msg}); magiaBleTxChar->setValue(_btOut.c_str()); magiaBleTxChar->notify(); }\n`;
  };

  g.forBlock['magia_bt_on_receive'] = (block) => {
    const btCap = g.boardProfile.capabilities.bluetooth;
    const body = g.statementToCode(block, 'DO') || '  // Acciones al recibir dato Bluetooth\n';
    if (btCap === 'none') return '';
    g.globals.add('String btData = "";');
    if (btCap === 'classic_and_ble') {
      g.includes.add('#include <BluetoothSerial.h>');
      g.globals.add('BluetoothSerial btSerial;');
      g.loopLines.add(
        `if (btSerial.available()) {\n  btData = btSerial.readStringUntil('\\n');\n  btData.trim();\n${body}}`,
      );
      return '';
    }
    g.globals.add('String magiaBleRxBuffer = "";');
    g.globals.add('volatile bool magiaBleHasData = false;');
    g.loopLines.add(
      `if (magiaBleHasData) {\n  magiaBleHasData = false;\n  btData = magiaBleRxBuffer;\n  btData.trim();\n${body}}`,
    );
    return '';
  };

  // --- ⚡ Interrupciones Hardware ---
  g.forBlock['magia_irq_attach'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const edge = block.getFieldValue('EDGE') || 'RISING';
    const body = g.statementToCode(block, 'DO') || '  // Rutina de interrupción\n';
    const ident = sanitizePinIdent(pin);
    const idx = ++g.eventCounter;
    const isrAttr =
      g.boardProfile.family === 'ESP8266' || g.boardProfile.family === 'ESP32'
        ? 'IRAM_ATTR '
        : '';
    const flagName = `magiaIrqFlag_${ident}_${idx}`;
    const isrName = `onExtIrq_${ident}_${idx}`;

    g.globals.add(`volatile bool ${flagName} = false;`);
    g.helperFunctions.set(
      isrName,
      `void ${isrAttr}${isrName}() {\n  ${flagName} = true;\n}`,
    );
    g.addAutoPinMode(pin, 'INPUT_PULLUP');
    g.setupLines.add(`attachInterrupt(digitalPinToInterrupt(${pin}), ${isrName}, ${edge});`);
    g.loopLines.add(`if (${flagName}) {\n  ${flagName} = false;\n${body}}`);
    return '';
  };

  g.forBlock['magia_irq_global'] = (block) => {
    const action = block.getFieldValue('ACTION');
    return action === 'DISABLE' ? 'noInterrupts();\n' : 'interrupts();\n';
  };

  // --- ⏱️ Timers & Contadores ---
  g.forBlock['magia_timer_every'] = (block) => {
    const ms = g.valueToCode(block, 'MS', ORDER_NONE) || '1000';
    const body = g.statementToCode(block, 'DO') || '  // Acción periódica\n';
    const idx = ++g.eventCounter;

    if (g.boardProfile.family === 'ESP8266' || g.boardProfile.family === 'ESP32') {
      g.includes.add('#include <Ticker.h>');
      const tickerVar = `magiaTicker_${idx}`;
      const flagVar = `magiaTickFlag_${idx}`;
      const cbName = `onMagiaTick_${idx}`;
      g.globals.add(`Ticker ${tickerVar};`);
      g.globals.add(`volatile bool ${flagVar} = false;`);
      g.helperFunctions.set(cbName, `void ${cbName}() {\n  ${flagVar} = true;\n}`);
      g.setupLines.add(`${tickerVar}.attach_ms(max(10UL, (unsigned long)(${ms})), ${cbName});`);
      g.loopLines.add(`if (${flagVar}) {\n  ${flagVar} = false;\n${body}}`);
      return '';
    }

    // AVR / STM32: temporizador no bloqueante basado en millis()
    const lastVar = `magiaLastTick_${idx}`;
    g.globals.add(`unsigned long ${lastVar} = 0;`);
    g.loopLines.add(
      `if ((millis() - ${lastVar}) >= (unsigned long)max(10L, (long)(${ms}))) {\n  ${lastVar} = millis();\n${body}}`,
    );
    return '';
  };

  g.forBlock['magia_millis_read'] = () => ['millis()', ORDER_ATOMIC];

  g.forBlock['magia_pulse_counter'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const edge = block.getFieldValue('EDGE') || 'RISING';
    const ident = sanitizePinIdent(pin);
    const isrAttr =
      g.boardProfile.family === 'ESP8266' || g.boardProfile.family === 'ESP32'
        ? 'IRAM_ATTR '
        : '';
    const countVar = `magiaPulseCount_${ident}`;
    const isrName = `onPulseCount_${ident}`;

    g.globals.add(`volatile uint32_t ${countVar} = 0;`);
    g.helperFunctions.set(
      isrName,
      `void ${isrAttr}${isrName}() {\n  ${countVar}++;\n}`,
    );
    g.addAutoPinMode(pin, 'INPUT_PULLUP');
    g.setupLines.add(`attachInterrupt(digitalPinToInterrupt(${pin}), ${isrName}, ${edge});`);
    return [`((unsigned long)${countVar})`, ORDER_ATOMIC];
  };

  // --- 🎚️ PWM & Señales Analógicas de Salida ---
  g.forBlock['magia_pwm_percent'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const duty = g.valueToCode(block, 'DUTY', ORDER_NONE) || '0';
    const maxDuty = g.boardProfile.capabilities.pwmMaxDuty;
    g.addAutoPinMode(pin, 'OUTPUT');
    if (g.boardProfile.family === 'ESP8266') {
      g.setupLines.add(`analogWriteRange(${maxDuty});`);
    }
    return `analogWrite(${pin}, (int)(constrain((float)(${duty}), 0.0f, 100.0f) * ${maxDuty}.0f / 100.0f));\n`;
  };

  g.forBlock['magia_pwm_freq'] = (block) => {
    const freq = g.valueToCode(block, 'FREQ', ORDER_NONE) || '1000';
    if (g.boardProfile.family === 'ESP8266') {
      return `analogWriteFreq(constrain((uint32_t)(${freq}), 100U, 40000U));\n`;
    }
    if (g.boardProfile.family === 'ESP32') {
      return `analogWriteFrequency(constrain((uint32_t)(${freq}), 100U, 40000U));\n`;
    }
    return `// Frecuencia PWM solicitada: ${freq} Hz (en ${g.boardProfile.shortName} se gestiona por timers hardware)\n`;
  };

  g.forBlock['magia_dac_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const volts = g.valueToCode(block, 'VOLTS', ORDER_NONE) || '0';
    if (g.boardProfile.capabilities.dacPins.length === 0 || pin === 'NONE') {
      return `// [Aviso] ${g.boardProfile.shortName} no dispone de salida DAC real\n`;
    }
    return `dacWrite(${pin}, (uint8_t)constrain((int)((float)(${volts}) / 3.3f * 255.0f), 0, 255));\n`;
  };

  // --- 📊 ADC & Sensores Internos ---
  g.forBlock['magia_adc_raw'] = (block) => {
    const pin = block.getFieldValue('PIN');
    return [`analogRead(${pin})`, ORDER_ATOMIC];
  };

  g.forBlock['magia_adc_voltage'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const maxAdc = g.boardProfile.capabilities.adcResolutionBits === 12 ? '4095.0f' : '1023.0f';
    const vRef = g.boardProfile.voltage === '5V' ? '5.0f' : '3.3f';
    return [`(analogRead(${pin}) * (${vRef} / ${maxAdc}))`, ORDER_MULTIPLICATIVE];
  };

  g.forBlock['magia_touch_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    if (g.boardProfile.capabilities.touchPins.length === 0 || pin === 'NONE') {
      return ['0', ORDER_ATOMIC];
    }
    return [`touchRead(${pin})`, ORDER_ATOMIC];
  };
}

function setupMicroPythonBlocks(): void {
  const g = microPythonGen;

  g.forBlock['magia_setup_loop'] = (block) => {
    if (g.emittedSetupLoop) {
      return '# [ERC] Bloque Setup/Loop duplicado omitido en generación\n';
    }
    g.emittedSetupLoop = true;
    const setupCode = g.statementToCode(block, 'SETUP');
    const loopCode = g.statementToCode(block, 'LOOP') || '    pass\n';
    const setupClean = setupCode
      ? setupCode
          .split('\n')
          .map((line) => (line.startsWith('    ') ? line.slice(4) : line))
          .join('\n')
      : '# Configuración inicial\n';

    return `${setupClean}\n# __MAGIA_PY_SETUP__\nwhile True:\n# __MAGIA_PY_LOOP__\n${loopCode}`;
  };

  g.forBlock['magia_pin_mode'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const mode = block.getFieldValue('MODE');
    g.imports.add('from machine import Pin');
    const pyMode =
      mode === 'OUTPUT'
        ? 'Pin.OUT'
        : mode === 'INPUT_PULLUP'
          ? 'Pin.IN, Pin.PULL_UP'
          : 'Pin.IN';
    return `pin_${sanitizePinIdent(pin)} = Pin(${pyPinArg(pin)}, ${pyMode})\n`;
  };

  g.forBlock['magia_digital_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const state = block.getFieldValue('STATE') === 'HIGH' ? 1 : 0;
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin');
    g.globals.add(`pin_${ident} = Pin(${pyPinArg(pin)}, Pin.OUT)`);
    return `pin_${ident}.value(${state})\n`;
  };

  g.forBlock['magia_digital_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin');
    g.globals.add(`pin_${ident}_in = Pin(${pyPinArg(pin)}, Pin.IN)`);
    return [`pin_${ident}_in.value()`, ORDER_ATOMIC];
  };

  g.forBlock['magia_analog_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    const value = g.valueToCode(block, 'VALUE', ORDER_NONE) || '0';
    g.imports.add('from machine import Pin, PWM');
    g.globals.add(`pwm_${ident} = PWM(Pin(${pyPinArg(pin)}), freq=1000)`);
    return `pwm_${ident}.duty(int(max(0, min(255, ${value})) * 1023 / 255))\n`;
  };

  g.forBlock['magia_analog_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin, ADC');
    if (g.boardProfile.family === 'ESP8266' && pin === 'A0') {
      g.globals.add('adc_A0 = ADC(0)');
      return ['adc_A0.read()', ORDER_ATOMIC];
    }
    g.globals.add(`adc_${ident} = ADC(Pin(${pyPinArg(pin)}))`);
    return [`adc_${ident}.read()`, ORDER_ATOMIC];
  };

  g.forBlock['magia_led_builtin'] = (block) => {
    const rawHigh = block.getFieldValue('STATE') === 'HIGH';
    const state = g.boardProfile.ledActiveLow ? (rawHigh ? 0 : 1) : rawHigh ? 1 : 0;
    const pin = g.boardProfile.ledBuiltinPin;
    g.imports.add('from machine import Pin');
    g.globals.add(`led_builtin = Pin(${pyPinArg(pin)}, Pin.OUT)`);
    return `led_builtin.value(${state})\n`;
  };

  g.forBlock['magia_delay_ms'] = (block) => {
    const ms = g.valueToCode(block, 'MS', ORDER_NONE) || '1000';
    g.imports.add('import time');
    return `time.sleep_ms(int(${ms}))\n`;
  };

  g.forBlock['magia_serial_begin'] = (block) => {
    const baud = block.getFieldValue('BAUD');
    return `# Consola REPL / Serial activa (${baud} baudios)\n`;
  };

  g.forBlock['magia_serial_print'] = (block) => {
    const text = g.valueToCode(block, 'TEXT', ORDER_NONE) || '""';
    const nl = block.getFieldValue('NEWLINE');
    return nl === 'LN' ? `print(${text})\n` : `print(${text}, end="")\n`;
  };

  g.forBlock['magia_servo_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    const angle = g.valueToCode(block, 'ANGLE', ORDER_NONE) || '90';
    g.imports.add('from machine import Pin, PWM');
    g.globals.add(`servo_${ident} = PWM(Pin(${pyPinArg(pin)}), freq=50)`);
    return `servo_${ident}.duty(int(26 + (max(0, min(180, ${angle})) / 180) * 102))\n`;
  };

  g.forBlock['magia_ultrasonic_read'] = (block) => {
    const trig = block.getFieldValue('TRIG');
    const echo = block.getFieldValue('ECHO');
    g.imports.add('from machine import Pin, time_pulse_us');
    g.imports.add('import time');
    g.helperFunctions.set(
      'read_ultrasonic_cm',
      [
        'def read_ultrasonic_cm(trig_pin, echo_pin):',
        '    trig = Pin(trig_pin, Pin.OUT)',
        '    echo = Pin(echo_pin, Pin.IN)',
        '    trig.value(0)',
        '    time.sleep_us(2)',
        '    trig.value(1)',
        '    time.sleep_us(10)',
        '    trig.value(0)',
        '    duration = time_pulse_us(echo, 1, 30000)',
        '    return (duration * 0.0343) / 2.0',
      ].join('\n'),
    );
    return [`read_ultrasonic_cm(${pyPinArg(trig)}, ${pyPinArg(echo)})`, ORDER_ATOMIC];
  };

  // ============ NUEVOS BLOQUES: MÓDULOS ARDUINO (MICROPYTHON) ============
  const ensurePyOledDecl = () => {
    g.imports.add('from machine import Pin, SoftI2C');
    g.imports.add('import ssd1306');
    const sda = g.boardProfile.oledConfig?.sdaGpio || g.boardProfile.i2cDefault.sda;
    const scl = g.boardProfile.oledConfig?.sclGpio || g.boardProfile.i2cDefault.scl;
    g.globals.add(`i2c_oled = SoftI2C(scl=Pin(${pyPinArg(scl)}), sda=Pin(${pyPinArg(sda)}))`);
    g.globals.add('oled = ssd1306.SSD1306_I2C(128, 64, i2c_oled)');
  };

  g.forBlock['magia_oled_init'] = () => {
    ensurePyOledDecl();
    return `oled.fill(0)\noled.show()\n`;
  };

  g.forBlock['magia_oled_print'] = (block) => {
    ensurePyOledDecl();
    const text = g.valueToCode(block, 'TEXT', ORDER_NONE) || '""';
    const x = g.valueToCode(block, 'X', ORDER_NONE) || '0';
    const y = g.valueToCode(block, 'Y', ORDER_NONE) || '0';
    return `oled.text(str(${text}), int(${x}), int(${y}))\noled.show()\n`;
  };

  g.forBlock['magia_oled_clear'] = () => {
    ensurePyOledDecl();
    return `oled.fill(0)\n`;
  };

  g.forBlock['magia_dht_read'] = (block) => {
    const model = block.getFieldValue('MODEL') || 'DHT11';
    const pin = block.getFieldValue('PIN');
    const metric = block.getFieldValue('METRIC') || 'TEMP';
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin');
    g.imports.add('import dht');
    g.globals.add(`dht_${ident} = dht.${model}(Pin(${pyPinArg(pin)}))`);
    g.helperFunctions.set(
      'read_dht',
      [
        'def read_dht(sensor, metric):',
        '    sensor.measure()',
        '    return sensor.humidity() if metric == "HUM" else sensor.temperature()',
      ].join('\n'),
    );
    return [`read_dht(dht_${ident}, "${metric}")`, ORDER_ATOMIC];
  };

  g.forBlock['magia_pir_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin');
    g.globals.add(`pir_${ident} = Pin(${pyPinArg(pin)}, Pin.IN)`);
    return [`pir_${ident}.value()`, ORDER_ATOMIC];
  };

  g.forBlock['magia_ldr_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin, ADC');
    if (g.boardProfile.family === 'ESP8266' && pin === 'A0') {
      g.globals.add('ldr_A0 = ADC(0)');
      return ['ldr_A0.read()', ORDER_ATOMIC];
    }
    g.globals.add(`ldr_${ident} = ADC(Pin(${pyPinArg(pin)}))`);
    return [`ldr_${ident}.read()`, ORDER_ATOMIC];
  };

  g.forBlock['magia_relay_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    const state = block.getFieldValue('STATE') === 'HIGH' ? 1 : 0;
    g.imports.add('from machine import Pin');
    g.globals.add(`relay_${ident} = Pin(${pyPinArg(pin)}, Pin.OUT)`);
    return `relay_${ident}.value(${state})\n`;
  };

  g.forBlock['magia_buzzer_tone'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    const freq = g.valueToCode(block, 'FREQ', ORDER_NONE) || '1000';
    const duration = g.valueToCode(block, 'DURATION', ORDER_NONE) || '250';
    g.imports.add('from machine import Pin, PWM');
    g.imports.add('import time');
    g.globals.add(`buzzer_${ident} = PWM(Pin(${pyPinArg(pin)}))`);
    return `buzzer_${ident}.freq(int(${freq}))\nbuzzer_${ident}.duty(512)\ntime.sleep_ms(int(${duration}))\nbuzzer_${ident}.duty(0)\n`;
  };

  g.forBlock['magia_l298n_motor'] = (block) => {
    const in1 = block.getFieldValue('IN1');
    const in2 = block.getFieldValue('IN2');
    const action = block.getFieldValue('ACTION');
    const i1 = sanitizePinIdent(in1);
    const i2 = sanitizePinIdent(in2);
    g.imports.add('from machine import Pin');
    g.globals.add(`motor_in1_${i1} = Pin(${pyPinArg(in1)}, Pin.OUT)`);
    g.globals.add(`motor_in2_${i2} = Pin(${pyPinArg(in2)}, Pin.OUT)`);
    if (action === 'FORWARD') {
      return `motor_in1_${i1}.value(1)\nmotor_in2_${i2}.value(0)\n`;
    }
    if (action === 'BACKWARD') {
      return `motor_in1_${i1}.value(0)\nmotor_in2_${i2}.value(1)\n`;
    }
    return `motor_in1_${i1}.value(0)\nmotor_in2_${i2}.value(0)\n`;
  };

  g.forBlock['magia_button_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin');
    g.globals.add(`btn_${ident} = Pin(${pyPinArg(pin)}, Pin.IN, Pin.PULL_UP)`);
    return [`(btn_${ident}.value() == 0)`, ORDER_EQUALITY];
  };

  g.forBlock['magia_pot_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin, ADC');
    if (g.boardProfile.family === 'ESP8266' && pin === 'A0') {
      g.globals.add('pot_A0 = ADC(0)');
      return ['pot_A0.read()', ORDER_ATOMIC];
    }
    g.globals.add(`pot_${ident} = ADC(Pin(${pyPinArg(pin)}))`);
    return [`pot_${ident}.read()`, ORDER_ATOMIC];
  };

  g.forBlock['magia_bme280_read'] = (block) => {
    const metric = block.getFieldValue('METRIC') || 'TEMP';
    const sda = g.boardProfile.i2cDefault.sda;
    const scl = g.boardProfile.i2cDefault.scl;
    g.imports.add('from machine import Pin, SoftI2C');
    g.imports.add('import bme280');
    g.globals.add(`i2c_bme = SoftI2C(scl=Pin(${pyPinArg(scl)}), sda=Pin(${pyPinArg(sda)}))`);
    g.globals.add('sensor_bme = bme280.BME280(i2c=i2c_bme)');
    if (metric === 'HUM') return ['sensor_bme.read_compensated_data()[2] / 1024.0', ORDER_ATOMIC];
    if (metric === 'PRESS') return ['sensor_bme.read_compensated_data()[1] / 25600.0', ORDER_ATOMIC];
    return ['sensor_bme.read_compensated_data()[0] / 100.0', ORDER_ATOMIC];
  };

  g.forBlock['magia_stepper_move'] = (block) => {
    const stepPin = block.getFieldValue('STEP');
    const dirPin = block.getFieldValue('DIR');
    const steps = g.valueToCode(block, 'STEPS', ORDER_NONE) || '200';
    const dir = block.getFieldValue('DIRECTION') === 'HIGH' ? 1 : 0;
    g.imports.add('from machine import Pin');
    g.imports.add('import time');
    g.helperFunctions.set(
      'move_stepper_steps',
      [
        'def move_stepper_steps(step_pin, dir_pin, steps, direction):',
        '    s_p = Pin(step_pin, Pin.OUT)',
        '    d_p = Pin(dir_pin, Pin.OUT)',
        '    d_p.value(direction)',
        '    for _ in range(abs(int(steps))):',
        '        s_p.value(1)',
        '        time.sleep_us(800)',
        '        s_p.value(0)',
        '        time.sleep_us(800)',
      ].join('\n'),
    );
    return `move_stepper_steps(${pyPinArg(stepPin)}, ${pyPinArg(dirPin)}, ${steps}, ${dir})\n`;
  };

  g.forBlock['magia_lcd_i2c_print'] = (block) => {
    const text = g.valueToCode(block, 'TEXT', ORDER_NONE) || '""';
    const row = g.valueToCode(block, 'ROW', ORDER_NONE) || '0';
    const col = g.valueToCode(block, 'COL', ORDER_NONE) || '0';
    const sda = g.boardProfile.i2cDefault.sda;
    const scl = g.boardProfile.i2cDefault.scl;
    g.imports.add('from machine import Pin, SoftI2C');
    g.imports.add('from i2c_lcd import I2cLcd');
    g.globals.add(`i2c_lcd = SoftI2C(scl=Pin(${pyPinArg(scl)}), sda=Pin(${pyPinArg(sda)}))`);
    g.globals.add('lcd = I2cLcd(i2c_lcd, 0x27, 2, 16)');
    return `lcd.move_to(int(${col}), int(${row}))\nlcd.putstr(str(${text}))\n`;
  };

  g.forBlock['magia_dfplayer_play'] = (block) => {
    const track = g.valueToCode(block, 'TRACK', ORDER_NONE) || '1';
    const rx = block.getFieldValue('RX');
    const tx = block.getFieldValue('TX');
    g.imports.add('from machine import UART');
    g.globals.add(`uart_mp3 = UART(2, baudrate=9600, tx=${pyPinArg(tx)}, rx=${pyPinArg(rx)})`);
    return `# Reproducir pista DFPlayer Mini #${track}\nuart_mp3.write(bytes([0x7E, 0xFF, 0x06, 0x03, 0x00, 0x00, int(${track}) & 0xFF, 0xEF]))\n`;
  };

  // ============ BLOQUES ESTÁNDAR (MICROPYTHON) ============
  g.forBlock['controls_if'] = (block) => {
    let n = 0;
    let code = '';
    do {
      const cond = g.valueToCode(block, `IF${n}`, ORDER_NONE) || 'False';
      const branch = g.statementToCode(block, `DO${n}`) || '    pass\n';
      code += `${n > 0 ? 'elif' : 'if'} ${cond}:\n${branch}`;
      n++;
    } while (block.getInput(`IF${n}`));

    if (block.getInput('ELSE')) {
      const elseBranch = g.statementToCode(block, 'ELSE') || '    pass\n';
      code += `else:\n${elseBranch}`;
    }
    return code;
  };

  g.forBlock['logic_compare'] = (block) => {
    const ops: Record<string, string> = {
      EQ: '==',
      NEQ: '!=',
      LT: '<',
      LTE: '<=',
      GT: '>',
      GTE: '>=',
    };
    const op = ops[block.getFieldValue('OP')] || '==';
    const order = ORDER_RELATIONAL;
    const a = g.valueToCode(block, 'A', order) || '0';
    const b = g.valueToCode(block, 'B', order) || '0';
    return [`${a} ${op} ${b}`, order];
  };

  g.forBlock['logic_operation'] = (block) => {
    const isAnd = block.getFieldValue('OP') === 'AND';
    const op = isAnd ? 'and' : 'or';
    const order = isAnd ? ORDER_LOGICAL_AND : ORDER_LOGICAL_OR;
    const a = g.valueToCode(block, 'A', order) || 'False';
    const b = g.valueToCode(block, 'B', order) || 'False';
    return [`${a} ${op} ${b}`, order];
  };

  g.forBlock['logic_negate'] = (block) => {
    const val = g.valueToCode(block, 'BOOL', ORDER_UNARY) || 'True';
    return [`not (${val})`, ORDER_UNARY];
  };

  g.forBlock['logic_boolean'] = (block) => {
    return [block.getFieldValue('BOOL') === 'TRUE' ? 'True' : 'False', ORDER_ATOMIC];
  };

  g.forBlock['controls_repeat_ext'] = (block) => {
    const times = g.valueToCode(block, 'TIMES', ORDER_NONE) || '0';
    const branch = g.statementToCode(block, 'DO') || '    pass\n';
    return `for _ in range(int(${times})):\n${branch}`;
  };

  g.forBlock['controls_whileUntil'] = (block) => {
    const until = block.getFieldValue('MODE') === 'UNTIL';
    let cond = g.valueToCode(block, 'BOOL', ORDER_NONE) || 'False';
    if (until) cond = `not (${cond})`;
    const branch = g.statementToCode(block, 'DO') || '    pass\n';
    return `while ${cond}:\n${branch}`;
  };

  g.forBlock['controls_for'] = (block) => {
    const variable = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    const from = g.valueToCode(block, 'FROM', ORDER_NONE) || '0';
    const to = g.valueToCode(block, 'TO', ORDER_NONE) || '10';
    const by = g.valueToCode(block, 'BY', ORDER_NONE) || '1';
    const branch = g.statementToCode(block, 'DO') || '    pass\n';
    return `for ${variable} in range(int(${from}), int(${to}) + 1, int(${by})):\n${branch}`;
  };

  g.forBlock['math_number'] = (block) => {
    return [String(Number(block.getFieldValue('NUM'))), ORDER_ATOMIC];
  };

  g.forBlock['math_arithmetic'] = (block) => {
    const ops: Record<string, [string, number]> = {
      ADD: ['+', ORDER_ADDITIVE],
      MINUS: ['-', ORDER_ADDITIVE],
      MULTIPLY: ['*', ORDER_MULTIPLICATIVE],
      DIVIDE: ['/', ORDER_MULTIPLICATIVE],
      POWER: ['**', ORDER_ATOMIC],
    };
    const [op, order] = ops[block.getFieldValue('OP')] || ['+', ORDER_ADDITIVE];
    const a = g.valueToCode(block, 'A', order) || '0';
    const b = g.valueToCode(block, 'B', order) || '0';
    return [`${a} ${op} ${b}`, order];
  };

  g.forBlock['math_random_int'] = (block) => {
    g.imports.add('import random');
    const from = g.valueToCode(block, 'FROM', ORDER_NONE) || '0';
    const to = g.valueToCode(block, 'TO', ORDER_NONE) || '100';
    return [`random.randint(int(${from}), int(${to}))`, ORDER_ATOMIC];
  };

  g.forBlock['math_change'] = (block) => {
    const varName = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    const delta = g.valueToCode(block, 'DELTA', ORDER_NONE) || '1';
    return `${varName} += ${delta}\n`;
  };

  g.forBlock['text'] = (block) => {
    const text = String(block.getFieldValue('TEXT') || '')
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"');
    return [`"${text}"`, ORDER_ATOMIC];
  };

  g.forBlock['text_join'] = (block) => {
    const itemCount = (block as unknown as { itemCount_?: number }).itemCount_ || 0;
    const parts: string[] = [];
    for (let i = 0; i < itemCount; i++) {
      const part = g.valueToCode(block, `ADD${i}`, ORDER_NONE) || '""';
      parts.push(`str(${part})`);
    }
    return [parts.length ? parts.join(' + ') : '""', ORDER_ADDITIVE];
  };

  g.forBlock['variables_get'] = (block) => {
    const varName = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    return [varName, ORDER_ATOMIC];
  };

  g.forBlock['variables_set'] = (block) => {
    const varName = g.nameDB_!.getName(
      block.getFieldValue('VAR'),
      Blockly.Names.NameType.VARIABLE,
    );
    const val = g.valueToCode(block, 'VALUE', ORDER_NONE) || '0';
    return `${varName} = ${val}\n`;
  };

  g.forBlock['procedures_defnoreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map((a) =>
      g.nameDB_!.getName(a, Blockly.Names.NameType.VARIABLE),
    );
    const branch = g.statementToCode(block, 'STACK') || '    pass\n';
    g.helperFunctions.set(funcName, `def ${funcName}(${args.join(', ')}):\n${branch}`);
    return '';
  };

  g.forBlock['procedures_defreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map((a) =>
      g.nameDB_!.getName(a, Blockly.Names.NameType.VARIABLE),
    );
    const branch = g.statementToCode(block, 'STACK');
    const retVal = g.valueToCode(block, 'RETURN', ORDER_NONE) || '0';
    g.helperFunctions.set(
      funcName,
      `def ${funcName}(${args.join(', ')}):\n${branch}    return ${retVal}\n`,
    );
    return '';
  };

  g.forBlock['procedures_callnoreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map(
      (_, i) => g.valueToCode(block, `ARG${i}`, ORDER_NONE) || '0',
    );
    return `${funcName}(${args.join(', ')})\n`;
  };

  g.forBlock['procedures_callreturn'] = (block) => {
    const funcName = g.nameDB_!.getName(
      block.getFieldValue('NAME'),
      Blockly.Names.NameType.PROCEDURE,
    );
    const args = getProcedureArgs(block).map(
      (_, i) => g.valueToCode(block, `ARG${i}`, ORDER_NONE) || '0',
    );
    return [`${funcName}(${args.join(', ')})`, ORDER_ATOMIC];
  };

  g.forBlock['procedures_ifreturn'] = (block) => {
    const cond = g.valueToCode(block, 'CONDITION', ORDER_NONE) || 'False';
    const hasReturnVal = Boolean((block as unknown as { hasReturnValue_?: boolean }).hasReturnValue_);
    if (hasReturnVal) {
      const value = g.valueToCode(block, 'VALUE', ORDER_NONE) || '0';
      return `if ${cond}:\n    return ${value}\n`;
    }
    return `if ${cond}:\n    return\n`;
  };

  // ===========================================================================
  // 6 NUEVAS FAMILIAS ESTILO MAKECODE (MICROPYTHON)
  // ===========================================================================

  // --- 📶 Wi-Fi & IoT ---
  g.forBlock['magia_wifi_connect'] = (block) => {
    const ssid = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'SSID', ORDER_NONE),
      'MiRedWiFi',
      { maxLen: 64 },
    );
    const pass = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'PASS', ORDER_NONE),
      '',
      { maxLen: 64 },
    );
    if (!g.boardProfile.capabilities.wifi) {
      return `# [Aviso] ${g.boardProfile.shortName} no dispone de Wi-Fi integrado\n`;
    }
    g.imports.add('import network');
    g.imports.add('import time');
    g.globals.add('wlan = network.WLAN(network.STA_IF)');
    g.helperFunctions.set(
      'magia_connect_wifi',
      `def magia_connect_wifi(ssid, password):\n    wlan.active(True)\n    if not wlan.isconnected():\n        wlan.connect(ssid, password)\n        t0 = time.ticks_ms()\n        while not wlan.isconnected() and time.ticks_diff(time.ticks_ms(), t0) < 15000:\n            time.sleep_ms(250)\n    return wlan.isconnected()`,
    );
    return `magia_connect_wifi(${ssid}, ${pass})\n`;
  };

  g.forBlock['magia_wifi_is_connected'] = () => {
    if (!g.boardProfile.capabilities.wifi) return ['False', ORDER_ATOMIC];
    g.imports.add('import network');
    g.globals.add('wlan = network.WLAN(network.STA_IF)');
    return ['wlan.isconnected()', ORDER_ATOMIC];
  };

  g.forBlock['magia_wifi_local_ip'] = () => {
    if (!g.boardProfile.capabilities.wifi) return ['"0.0.0.0"', ORDER_ATOMIC];
    g.imports.add('import network');
    g.globals.add('wlan = network.WLAN(network.STA_IF)');
    return ['wlan.ifconfig()[0]', ORDER_ATOMIC];
  };

  g.forBlock['magia_http_get'] = (block) => {
    const url = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'URL', ORDER_NONE),
      'http://example.com',
      { allowUrlOnly: true, maxLen: 256 },
    );
    if (!g.boardProfile.capabilities.wifi) return ['""', ORDER_ATOMIC];
    g.imports.add('import urequests');
    g.helperFunctions.set(
      'magia_http_get',
      `def magia_http_get(url):\n    try:\n        r = urequests.get(url)\n        txt = r.text\n        r.close()\n        return txt\n    except Exception:\n        return ""`,
    );
    return [`magia_http_get(${url})`, ORDER_ATOMIC];
  };

  // --- 🔵 Bluetooth (ESP32 BLE) ---
  g.forBlock['magia_bt_init'] = (block) => {
    const btName = sanitizeFirmwareLiteralExpr(
      g.valueToCode(block, 'NAME', ORDER_NONE),
      'MagIA-ESP32',
      { maxLen: 32 },
    );
    if (g.boardProfile.capabilities.bluetooth === 'none') {
      return `# [Aviso] ${g.boardProfile.shortName} no tiene Bluetooth integrado\n`;
    }
    g.imports.add('import bluetooth');
    g.globals.add('ble = bluetooth.BLE()');
    g.globals.add('btData = ""');
    g.helperFunctions.set(
      'magia_init_ble',
      `def magia_init_ble(name):\n    ble.active(True)\n    ble.config(gap_name=name)\n    return ble`,
    );
    return `magia_init_ble(${btName})\n`;
  };

  g.forBlock['magia_bt_send'] = (block) => {
    const msg = g.valueToCode(block, 'MESSAGE', ORDER_NONE) || '""';
    if (g.boardProfile.capabilities.bluetooth === 'none') {
      return `# [Aviso] Bluetooth no soportado en ${g.boardProfile.shortName}\n`;
    }
    return `print("[BT TX]", ${msg})\n`;
  };

  g.forBlock['magia_bt_on_receive'] = (block) => {
    if (g.boardProfile.capabilities.bluetooth === 'none') return '';
    const body = g.statementToCode(block, 'DO') || '    pass\n';
    g.imports.add('import bluetooth');
    g.globals.add('ble = bluetooth.BLE()');
    g.globals.add('btData = ""');
    g.helperFunctions.set(
      'on_bt_receive',
      `def on_bt_receive(event, data):\n    global btData\n    if event == 3:\n        btData = str(data)\n${body}`,
    );
    g.setupLines.add('ble.irq(on_bt_receive)');
    return '';
  };

  // --- ⚡ Interrupciones Hardware ---
  g.forBlock['magia_irq_attach'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const edge = block.getFieldValue('EDGE') || 'RISING';
    const body = g.statementToCode(block, 'DO') || '    pass\n';
    const ident = sanitizePinIdent(pin);
    const idx = ++g.eventCounter;
    const trigger =
      edge === 'FALLING'
        ? 'Pin.IRQ_FALLING'
        : edge === 'CHANGE'
          ? 'Pin.IRQ_RISING | Pin.IRQ_FALLING'
          : 'Pin.IRQ_RISING';

    g.imports.add('from machine import Pin');
    g.globals.add(`irq_pin_${ident}_${idx} = Pin(${pyPinArg(pin)}, Pin.IN, Pin.PULL_UP)`);
    g.helperFunctions.set(
      `on_ext_irq_${ident}_${idx}`,
      `def on_ext_irq_${ident}_${idx}(_p):\n${body}`,
    );
    g.setupLines.add(
      `irq_pin_${ident}_${idx}.irq(trigger=${trigger}, handler=on_ext_irq_${ident}_${idx})`,
    );
    return '';
  };

  g.forBlock['magia_irq_global'] = (block) => {
    const action = block.getFieldValue('ACTION');
    g.imports.add('import machine');
    if (action === 'DISABLE') {
      g.globals.add('_irq_state = None');
      return '_irq_state = machine.disable_irq()\n';
    }
    return 'if _irq_state is not None: machine.enable_irq(_irq_state)\n';
  };

  // --- ⏱️ Timers & Contadores ---
  g.forBlock['magia_timer_every'] = (block) => {
    const ms = g.valueToCode(block, 'MS', ORDER_NONE) || '1000';
    const body = g.statementToCode(block, 'DO') || '    pass\n';
    const idx = ++g.eventCounter;
    const timerId = g.boardProfile.family === 'ESP8266' ? -1 : idx - 1;
    g.imports.add('from machine import Timer');
    g.globals.add(`magia_timer_${idx} = Timer(${timerId})`);
    g.helperFunctions.set(
      `on_magia_timer_${idx}`,
      `def on_magia_timer_${idx}(_t):\n${body}`,
    );
    g.setupLines.add(
      `magia_timer_${idx}.init(period=max(10, int(${ms})), mode=Timer.PERIODIC, callback=on_magia_timer_${idx})`,
    );
    return '';
  };

  g.forBlock['magia_millis_read'] = () => {
    g.imports.add('import time');
    return ['time.ticks_ms()', ORDER_ATOMIC];
  };

  g.forBlock['magia_pulse_counter'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const edge = block.getFieldValue('EDGE') || 'RISING';
    const ident = sanitizePinIdent(pin);
    const trigger =
      edge === 'FALLING'
        ? 'Pin.IRQ_FALLING'
        : edge === 'CHANGE'
          ? 'Pin.IRQ_RISING | Pin.IRQ_FALLING'
          : 'Pin.IRQ_RISING';
    g.imports.add('from machine import Pin');
    g.globals.add(`pulse_count_${ident} = 0`);
    g.globals.add(`pulse_pin_${ident} = Pin(${pyPinArg(pin)}, Pin.IN, Pin.PULL_UP)`);
    g.helperFunctions.set(
      `on_pulse_${ident}`,
      `def on_pulse_${ident}(_p):\n    global pulse_count_${ident}\n    pulse_count_${ident} += 1`,
    );
    g.setupLines.add(`pulse_pin_${ident}.irq(trigger=${trigger}, handler=on_pulse_${ident})`);
    return [`pulse_count_${ident}`, ORDER_ATOMIC];
  };

  // --- 🎚️ PWM & Señales Analógicas de Salida ---
  g.forBlock['magia_pwm_percent'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    const duty = g.valueToCode(block, 'DUTY', ORDER_NONE) || '0';
    const maxDuty = g.boardProfile.capabilities.pwmMaxDuty;
    g.imports.add('from machine import Pin, PWM');
    g.globals.add(`pwm_${ident} = PWM(Pin(${pyPinArg(pin)}), freq=1000)`);
    return `pwm_${ident}.duty(int(max(0.0, min(100.0, float(${duty}))) * ${maxDuty} / 100.0))\n`;
  };

  g.forBlock['magia_pwm_freq'] = (block) => {
    const freq = g.valueToCode(block, 'FREQ', ORDER_NONE) || '1000';
    g.globals.add('_magia_pwm_freq = 1000');
    return `_magia_pwm_freq = max(100, min(40000, int(${freq})))\n`;
  };

  g.forBlock['magia_dac_write'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const volts = g.valueToCode(block, 'VOLTS', ORDER_NONE) || '0';
    if (g.boardProfile.capabilities.dacPins.length === 0 || pin === 'NONE') {
      return `# [Aviso] ${g.boardProfile.shortName} no dispone de salida DAC real\n`;
    }
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin, DAC');
    g.globals.add(`dac_${ident} = DAC(Pin(${pyPinArg(pin)}))`);
    return `dac_${ident}.write(int(max(0.0, min(3.3, float(${volts}))) / 3.3 * 255))\n`;
  };

  // --- 📊 ADC & Sensores Internos ---
  g.forBlock['magia_adc_raw'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin, ADC');
    if (g.boardProfile.family === 'ESP8266' && pin === 'A0') {
      g.globals.add('adc_A0 = ADC(0)');
      return ['adc_A0.read()', ORDER_ATOMIC];
    }
    g.globals.add(`adc_${ident} = ADC(Pin(${pyPinArg(pin)}))`);
    return [`adc_${ident}.read()`, ORDER_ATOMIC];
  };

  g.forBlock['magia_adc_voltage'] = (block) => {
    const pin = block.getFieldValue('PIN');
    const ident = sanitizePinIdent(pin);
    const maxAdc = g.boardProfile.capabilities.adcResolutionBits === 12 ? '4095.0' : '1023.0';
    const vRef = g.boardProfile.voltage === '5V' ? '5.0' : '3.3';
    g.imports.add('from machine import Pin, ADC');
    if (g.boardProfile.family === 'ESP8266' && pin === 'A0') {
      g.globals.add('adc_A0 = ADC(0)');
      return [`(adc_A0.read() * (${vRef} / ${maxAdc}))`, ORDER_MULTIPLICATIVE];
    }
    g.globals.add(`adc_${ident} = ADC(Pin(${pyPinArg(pin)}))`);
    return [`(adc_${ident}.read() * (${vRef} / ${maxAdc}))`, ORDER_MULTIPLICATIVE];
  };

  g.forBlock['magia_touch_read'] = (block) => {
    const pin = block.getFieldValue('PIN');
    if (g.boardProfile.capabilities.touchPins.length === 0 || pin === 'NONE') {
      return ['0', ORDER_ATOMIC];
    }
    const ident = sanitizePinIdent(pin);
    g.imports.add('from machine import Pin, TouchPad');
    g.globals.add(`touch_${ident} = TouchPad(Pin(${pyPinArg(pin)}))`);
    return [`touch_${ident}.read()`, ORDER_ATOMIC];
  };
}

setupArduinoBlocks();
setupMicroPythonBlocks();

export type CodeLanguage = 'arduino' | 'micropython';

export function generateCodeFromWorkspace(
  workspace: Blockly.Workspace,
  language: CodeLanguage,
  boardTypeOrProfile: BoardType | BoardProfileId,
): string {
  const profile = getBoardProfile(
    boardTypeOrProfile,
    boardTypeOrProfile === 'ESP32' ||
      boardTypeOrProfile === 'Arduino' ||
      boardTypeOrProfile === 'STM32'
      ? boardTypeOrProfile
      : undefined,
  );
  if (language === 'micropython') {
    microPythonGen.boardProfile = profile;
    return microPythonGen.workspaceToCode(workspace);
  }
  arduinoGen.boardProfile = profile;
  return arduinoGen.workspaceToCode(workspace);
}
