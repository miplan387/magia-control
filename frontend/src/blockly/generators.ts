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
  explicitPinModePins = new Set<string>();
  helperFunctions = new Map<string, string>();
  boardProfile: BoardProfile = getBoardProfile('esp32_devkit_v1');
  repeatCounter = 0;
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
    this.explicitPinModePins.clear();
    this.helperFunctions.clear();
    this.repeatCounter = 0;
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

    if (hasSetupLoop) {
      return `${header.join('\n')}${trimmed}\n`;
    }

    const setupAuto = Array.from(this.setupLines)
      .map((line) => `  ${line}`)
      .join('\n');

    const indentedBody = trimmed
      ? trimmed
          .split('\n')
          .map((l) => `  ${l}`)
          .join('\n')
      : '  // Agrega bloques para comenzar';

    return [
      ...header,
      'void setup() {',
      setupAuto || '  // Configuración inicial',
      '}',
      '',
      'void loop() {',
      indentedBody,
      '}',
      '',
    ].join('\n');
  }
}

class ControlMagiaMicroPythonGenerator extends Blockly.CodeGenerator {
  imports = new Set<string>();
  globals = new Set<string>();
  helperFunctions = new Map<string, string>();
  boardProfile: BoardProfile = getBoardProfile('esp32_devkit_v1');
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
    this.helperFunctions.clear();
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

    const body = code.trim() || 'pass';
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
    const autoSetup = Array.from(g.setupLines)
      .map((l) => `  ${l}\n`)
      .join('');

    return `void setup() {\n${autoSetup}${setupCode}}\n\nvoid loop() {\n${loopCode}}\n`;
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

    return `${setupClean}\nwhile True:\n${loopCode}`;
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
