import type * as Blockly from 'blockly';
import { findBoardPin } from './boardProfiles';
import type { BoardProfile } from './boardProfiles';

export type PinRoleType =
  | 'output'
  | 'input'
  | 'pwm'
  | 'adc'
  | 'servo'
  | 'ultrasonic_trig'
  | 'ultrasonic_echo'
  | 'oled_i2c'
  | 'dht'
  | 'pir'
  | 'ldr'
  | 'relay'
  | 'buzzer'
  | 'motor_in1'
  | 'motor_in2'
  | 'button'
  | 'pot'
  | 'interrupt'
  | 'touch'
  | 'dac';

export interface PinUsage {
  gpio: string;
  blockId: string;
  blockType: string;
  role: PinRoleType;
  label: string;
  moduleType?: string;
}

export interface IdeDiagnostic {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  title: string;
  message: string;
  blockId?: string;
  pinGpio?: string;
}

export interface IdeValidationReport {
  usages: PinUsage[];
  diagnostics: IdeDiagnostic[];
  activeModuleTypes: string[];
  errorCount: number;
  warningCount: number;
  hasSetupLoop: boolean;
  blockCount: number;
}

const OUTPUT_ROLES = new Set<PinRoleType>([
  'output',
  'pwm',
  'dac',
  'servo',
  'ultrasonic_trig',
  'relay',
  'buzzer',
  'motor_in1',
  'motor_in2',
]);

function readNumberLiteralInput(block: Blockly.Block, inputName: string): number | null {
  const target = block.getInputTargetBlock(inputName);
  if (!target || target.type !== 'math_number') return null;
  const raw = Number(target.getFieldValue('NUM'));
  return Number.isFinite(raw) ? raw : null;
}

/**
 * Analiza en vivo todos los bloques del workspace (100% en cliente) contra las reglas
 * eléctricas del perfil de placa seleccionado y detecta errores ERC y lógicos.
 */
export function validateWorkspaceERC(
  workspace: Blockly.Workspace | null,
  profile: BoardProfile,
  schematicData?: unknown,
): IdeValidationReport {
  const usages: PinUsage[] = [];
  const diagnostics: IdeDiagnostic[] = [];
  const activeModulesSet = new Set<string>();

  if (!workspace) {
    return {
      usages,
      diagnostics,
      activeModuleTypes: [],
      errorCount: 0,
      warningCount: 0,
      hasSetupLoop: false,
      blockCount: 0,
    };
  }

  const allBlocks = workspace.getAllBlocks(false);
  let setupLoopCount = 0;
  let hasSerialBegin = false;
  let hasSerialPrint = false;
  let firstSerialPrintBlockId: string | undefined;
  let hasOledInit = false;
  let hasOledUse = false;
  let firstOledUseBlockId: string | undefined;

  for (const block of allBlocks) {
    const t = block.type;
    const id = block.id;

    switch (t) {
      case 'magia_setup_loop':
        setupLoopCount++;
        if (setupLoopCount > 1) {
          diagnostics.push({
            id: `dup-setup-${id}`,
            severity: 'error',
            code: 'DUPLICATE_SETUP_LOOP',
            title: 'Bloque Setup/Loop duplicado',
            message: 'Solo debe existir un bloque "Al iniciar / Por siempre" en el programa.',
            blockId: id,
          });
        }
        break;

      case 'magia_pin_mode': {
        const pin = String(block.getFieldValue('PIN') || '');
        const mode = String(block.getFieldValue('MODE') || 'OUTPUT');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: mode === 'OUTPUT' ? 'output' : 'input',
            label: `pinMode(${mode})`,
          });
        }
        break;
      }

      case 'magia_digital_write': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'output',
            label: 'Salida Digital / LED',
            moduleType: 'led',
          });
          activeModulesSet.add('led');
        }
        break;
      }

      case 'magia_digital_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'input',
            label: 'Entrada Digital',
          });
        }
        break;
      }

      case 'magia_analog_write': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'pwm',
            label: 'Salida PWM',
            moduleType: 'led',
          });
          activeModulesSet.add('led');
        }
        const val = readNumberLiteralInput(block, 'VALUE');
        if (val !== null && (val < 0 || val > 255)) {
          diagnostics.push({
            id: `pwm-range-${id}`,
            severity: 'warning',
            code: 'PWM_OUT_OF_RANGE',
            title: 'Valor PWM fuera de rango',
            message: `El valor PWM (${val}) debe estar entre 0 y 255.`,
            blockId: id,
            pinGpio: pin,
          });
        }
        break;
      }

      case 'magia_analog_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'adc',
            label: 'Lectura Analógica ADC',
          });
        }
        break;
      }

      case 'magia_led_builtin': {
        usages.push({
          gpio: profile.ledBuiltinPin,
          blockId: id,
          blockType: t,
          role: 'output',
          label: 'LED Integrado',
        });
        break;
      }

      case 'magia_delay_ms': {
        const ms = readNumberLiteralInput(block, 'MS');
        if (ms !== null && ms < 0) {
          diagnostics.push({
            id: `delay-neg-${id}`,
            severity: 'warning',
            code: 'NEGATIVE_DELAY',
            title: 'Retardo negativo',
            message: `El tiempo de espera (${ms} ms) no puede ser negativo.`,
            blockId: id,
          });
        }
        break;
      }

      case 'magia_serial_begin':
        hasSerialBegin = true;
        break;

      case 'magia_serial_print':
        hasSerialPrint = true;
        if (!firstSerialPrintBlockId) firstSerialPrintBlockId = id;
        break;

      case 'magia_servo_write': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'servo',
            label: 'Servomotor SG90',
            moduleType: 'servo',
          });
          activeModulesSet.add('servo');
        }
        const angle = readNumberLiteralInput(block, 'ANGLE');
        if (angle !== null && (angle < 0 || angle > 180)) {
          diagnostics.push({
            id: `servo-range-${id}`,
            severity: 'warning',
            code: 'SERVO_OUT_OF_RANGE',
            title: 'Ángulo de servo fuera de rango',
            message: `El ángulo (${angle}°) debe estar entre 0° y 180° para evitar daños mecánicos.`,
            blockId: id,
            pinGpio: pin,
          });
        }
        break;
      }

      case 'magia_ultrasonic_read': {
        const trig = String(block.getFieldValue('TRIG') || '');
        const echo = String(block.getFieldValue('ECHO') || '');
        if (trig) {
          usages.push({
            gpio: trig,
            blockId: id,
            blockType: t,
            role: 'ultrasonic_trig',
            label: 'HC-SR04 TRIG',
            moduleType: 'ultrasonic',
          });
        }
        if (echo) {
          usages.push({
            gpio: echo,
            blockId: id,
            blockType: t,
            role: 'ultrasonic_echo',
            label: 'HC-SR04 ECHO',
            moduleType: 'ultrasonic',
          });
        }
        activeModulesSet.add('ultrasonic');
        if (trig && echo && trig === echo) {
          diagnostics.push({
            id: `hc-same-${id}`,
            severity: 'error',
            code: 'ULTRASONIC_SAME_PIN',
            title: 'TRIG y ECHO en el mismo pin',
            message: `El sensor HC-SR04 no puede usar el mismo pin (${trig}) para TRIG y ECHO.`,
            blockId: id,
            pinGpio: trig,
          });
        }
        break;
      }

      case 'magia_oled_init': {
        hasOledInit = true;
        const sda = profile.oledConfig?.sdaGpio || profile.i2cDefault.sda;
        const scl = profile.oledConfig?.sclGpio || profile.i2cDefault.scl;
        usages.push({
          gpio: sda,
          blockId: id,
          blockType: t,
          role: 'oled_i2c',
          label: 'OLED I2C SDA',
          moduleType: 'oled_ssd1306',
        });
        usages.push({
          gpio: scl,
          blockId: id,
          blockType: t,
          role: 'oled_i2c',
          label: 'OLED I2C SCL',
          moduleType: 'oled_ssd1306',
        });
        if (!profile.hasIntegratedOled) {
          activeModulesSet.add('oled_ssd1306');
        }
        break;
      }

      case 'magia_oled_print':
      case 'magia_oled_clear': {
        hasOledUse = true;
        if (!firstOledUseBlockId) firstOledUseBlockId = id;
        if (!profile.hasIntegratedOled) {
          activeModulesSet.add('oled_ssd1306');
        }
        break;
      }

      case 'magia_dht_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'dht',
            label: 'Sensor DHT11/22',
            moduleType: 'dht',
          });
          activeModulesSet.add('dht');
        }
        break;
      }

      case 'magia_pir_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'pir',
            label: 'Sensor PIR HC-SR501',
            moduleType: 'pir',
          });
          activeModulesSet.add('pir');
        }
        break;
      }

      case 'magia_ldr_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'ldr',
            label: 'Módulo LDR Luz',
            moduleType: 'ldr',
          });
          activeModulesSet.add('ldr');
        }
        break;
      }

      case 'magia_relay_write': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'relay',
            label: 'Relé 1 Canal',
            moduleType: 'relay',
          });
          activeModulesSet.add('relay');
        }
        break;
      }

      case 'magia_buzzer_tone': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'buzzer',
            label: 'Buzzer',
            moduleType: 'buzzer',
          });
          activeModulesSet.add('buzzer');
        }
        const freq = readNumberLiteralInput(block, 'FREQ');
        if (freq !== null && (freq < 31 || freq > 20000)) {
          diagnostics.push({
            id: `buzzer-freq-${id}`,
            severity: 'warning',
            code: 'BUZZER_FREQ_RANGE',
            title: 'Frecuencia de Buzzer fuera de rango audible',
            message: `La frecuencia (${freq} Hz) debería estar entre 31 Hz y 20000 Hz.`,
            blockId: id,
            pinGpio: pin,
          });
        }
        break;
      }

      case 'magia_l298n_motor': {
        const in1 = String(block.getFieldValue('IN1') || '');
        const in2 = String(block.getFieldValue('IN2') || '');
        if (in1) {
          usages.push({
            gpio: in1,
            blockId: id,
            blockType: t,
            role: 'motor_in1',
            label: 'L298N IN1',
            moduleType: 'l298n',
          });
        }
        if (in2) {
          usages.push({
            gpio: in2,
            blockId: id,
            blockType: t,
            role: 'motor_in2',
            label: 'L298N IN2',
            moduleType: 'l298n',
          });
        }
        activeModulesSet.add('l298n');
        if (in1 && in2 && in1 === in2) {
          diagnostics.push({
            id: `l298n-same-${id}`,
            severity: 'error',
            code: 'MOTOR_SAME_PIN',
            title: 'IN1 e IN2 del Puente H en el mismo pin',
            message: `El driver L298N requiere dos pines distintos para IN1 e IN2 (actualmente ambos en ${in1}).`,
            blockId: id,
            pinGpio: in1,
          });
        }
        break;
      }

      case 'magia_button_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'button',
            label: 'Pulsador Táctil',
            moduleType: 'button',
          });
          activeModulesSet.add('button');
        }
        break;
      }

      case 'magia_pot_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin) {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'pot',
            label: 'Potenciómetro 10kΩ',
            moduleType: 'potentiometer',
          });
          activeModulesSet.add('potentiometer');
        }
        break;
      }

      case 'magia_bme280_read': {
        activeModulesSet.add('bme280');
        break;
      }

      case 'magia_lcd_i2c_print': {
        activeModulesSet.add('lcd_i2c');
        break;
      }

      case 'magia_stepper_move': {
        const stepPin = String(block.getFieldValue('STEP') || '');
        const dirPin = String(block.getFieldValue('DIR') || '');
        if (stepPin) {
          usages.push({
            gpio: stepPin,
            blockId: id,
            blockType: t,
            role: 'motor_in1',
            label: 'Stepper STEP',
            moduleType: 'a4988',
          });
        }
        if (dirPin) {
          usages.push({
            gpio: dirPin,
            blockId: id,
            blockType: t,
            role: 'motor_in2',
            label: 'Stepper DIR',
            moduleType: 'a4988',
          });
        }
        activeModulesSet.add('a4988');
        if (stepPin && dirPin && stepPin === dirPin) {
          diagnostics.push({
            id: `stepper-same-${id}`,
            severity: 'error',
            code: 'STEPPER_SAME_PIN',
            title: 'STEP y DIR del driver PAP en el mismo pin',
            message: `Asigna pines distintos para STEP y DIR (actualmente ambos en ${stepPin}).`,
            blockId: id,
            pinGpio: stepPin,
          });
        }
        break;
      }

      case 'magia_dfplayer_play': {
        const rx = String(block.getFieldValue('RX') || '');
        const tx = String(block.getFieldValue('TX') || '');
        if (rx) {
          usages.push({
            gpio: rx,
            blockId: id,
            blockType: t,
            role: 'input',
            label: 'DFPlayer RX',
            moduleType: 'dfplayer_mini',
          });
        }
        if (tx) {
          usages.push({
            gpio: tx,
            blockId: id,
            blockType: t,
            role: 'output',
            label: 'DFPlayer TX',
            moduleType: 'dfplayer_mini',
          });
        }
        activeModulesSet.add('dfplayer_mini');
        if (rx && tx && rx === tx) {
          diagnostics.push({
            id: `dfp-same-${id}`,
            severity: 'error',
            code: 'DFPLAYER_SAME_PIN',
            title: 'RX y TX de DFPlayer en el mismo pin',
            message: `El puerto UART del DFPlayer Mini requiere pines distintos para RX y TX (${rx}).`,
            blockId: id,
            pinGpio: rx,
          });
        }
        break;
      }

      // --- Nuevos bloques MakeCode: Wi-Fi, Bluetooth, Interrupciones, Timers, PWM/DAC, ADC/Touch ---
      case 'magia_wifi_connect':
      case 'magia_wifi_is_connected':
      case 'magia_wifi_local_ip':
      case 'magia_http_get': {
        if (!profile.capabilities.wifi) {
          diagnostics.push({
            id: `wifi-unsupported-${id}`,
            severity: 'error',
            code: 'WIFI_UNSUPPORTED',
            title: `${profile.shortName} no dispone de Wi-Fi integrado`,
            message: `Este bloque requiere una placa con radio Wi-Fi (ESP8266 o ESP32). Cambia la placa destino o retira el bloque.`,
            blockId: id,
          });
        }
        break;
      }

      case 'magia_bt_init':
      case 'magia_bt_send':
      case 'magia_bt_on_receive': {
        if (profile.capabilities.bluetooth === 'none') {
          diagnostics.push({
            id: `bt-unsupported-${id}`,
            severity: 'error',
            code: 'BLUETOOTH_UNSUPPORTED',
            title: `${profile.shortName} no dispone de Bluetooth integrado`,
            message: `Bluetooth solo está disponible en placas ESP32 (DevKit V1: Classic+BLE, ESP32-S3/C3: BLE).`,
            blockId: id,
          });
        }
        break;
      }

      case 'magia_irq_attach':
      case 'magia_pulse_counter': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin && pin !== 'NONE') {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'interrupt',
            label: t === 'magia_pulse_counter' ? 'Contador de Pulsos (IRQ)' : 'Interrupción Hardware',
          });
          const supportsIrq = profile.capabilities.interruptPins.some(
            (p) => p.toUpperCase() === pin.toUpperCase(),
          );
          if (!supportsIrq) {
            diagnostics.push({
              id: `no-irq-${id}-${pin}`,
              severity: 'error',
              code: 'NO_INTERRUPT_CAPABILITY',
              title: `Pin ${pin} no soporta interrupciones en ${profile.shortName}`,
              message: `Selecciona uno de los pines con soporte de interrupción hardware (${profile.capabilities.interruptPins.slice(0, 6).join(', ')}).`,
              blockId: id,
              pinGpio: pin,
            });
          }
        }
        break;
      }

      case 'magia_timer_every': {
        const ms = readNumberLiteralInput(block, 'MS');
        if (ms !== null && ms < 10) {
          diagnostics.push({
            id: `timer-fast-${id}`,
            severity: 'warning',
            code: 'TIMER_TOO_FAST',
            title: 'Intervalo de Timer demasiado corto',
            message: `Un periodo menor a 10 ms (${ms} ms) puede saturar el procesador o disparar el Watchdog.`,
            blockId: id,
          });
        }
        break;
      }

      case 'magia_pwm_percent': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin && pin !== 'NONE') {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'pwm',
            label: 'Salida PWM (%)',
          });
          const supportsPwm = profile.capabilities.pwmPins.some(
            (p) => p.toUpperCase() === pin.toUpperCase(),
          );
          const pinDef = findBoardPin(profile, pin);
          if (pinDef && !pinDef.inputOnly && !supportsPwm) {
            diagnostics.push({
              id: `no-pwm-${id}-${pin}`,
              severity: 'warning',
              code: 'NO_PWM_CAPABILITY',
              title: `Pin ${pinDef.shortLabel} sin salida PWM nativa`,
              message: `En ${profile.shortName}, utiliza un pin compatible con PWM (${profile.capabilities.pwmPins.slice(0, 6).join(', ')}).`,
              blockId: id,
              pinGpio: pin,
            });
          }
        }
        const duty = readNumberLiteralInput(block, 'DUTY');
        if (duty !== null && (duty < 0 || duty > 100)) {
          diagnostics.push({
            id: `pwm-pct-range-${id}`,
            severity: 'warning',
            code: 'PWM_PERCENT_RANGE',
            title: 'Ciclo útil PWM fuera de rango',
            message: `El ciclo útil (${duty}%) debe estar entre 0% y 100%.`,
            blockId: id,
            pinGpio: pin,
          });
        }
        break;
      }

      case 'magia_pwm_freq': {
        const freq = readNumberLiteralInput(block, 'FREQ');
        if (freq !== null && (freq < 100 || freq > 40000)) {
          diagnostics.push({
            id: `pwm-freq-range-${id}`,
            severity: 'warning',
            code: 'PWM_FREQ_RANGE',
            title: 'Frecuencia PWM fuera de rango recomendado',
            message: `La frecuencia PWM (${freq} Hz) se recomienda entre 100 Hz y 40000 Hz.`,
            blockId: id,
          });
        }
        break;
      }

      case 'magia_dac_write': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (profile.capabilities.dacPins.length === 0) {
          diagnostics.push({
            id: `dac-unsupported-${id}`,
            severity: 'error',
            code: 'DAC_UNSUPPORTED',
            title: `${profile.shortName} no tiene DAC analógico real`,
            message: 'La salida DAC real solo está disponible en ESP32 DevKit V1 (GPIO 25 y GPIO 26).',
            blockId: id,
          });
        } else if (pin && pin !== 'NONE') {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'dac',
            label: 'Salida DAC Real',
          });
          if (!profile.capabilities.dacPins.some((p) => p.toUpperCase() === pin.toUpperCase())) {
            diagnostics.push({
              id: `invalid-dac-pin-${id}`,
              severity: 'error',
              code: 'NO_DAC_PIN',
              title: `Pin ${pin} no es canal DAC`,
              message: `Usa GPIO 25 o GPIO 26 para salida DAC real en ${profile.shortName}.`,
              blockId: id,
              pinGpio: pin,
            });
          }
        }
        const volts = readNumberLiteralInput(block, 'VOLTS');
        if (volts !== null && (volts < 0 || volts > 3.3)) {
          diagnostics.push({
            id: `dac-volt-range-${id}`,
            severity: 'warning',
            code: 'DAC_VOLT_RANGE',
            title: 'Voltaje DAC fuera de rango',
            message: `El voltaje DAC (${volts}V) debe estar entre 0.0V y 3.3V.`,
            blockId: id,
            pinGpio: pin,
          });
        }
        break;
      }

      case 'magia_adc_raw':
      case 'magia_adc_voltage': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (pin && pin !== 'NONE') {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'adc',
            label: t === 'magia_adc_voltage' ? 'Lectura Voltaje ADC' : 'Lectura ADC Cruda',
          });
        }
        break;
      }

      case 'magia_touch_read': {
        const pin = String(block.getFieldValue('PIN') || '');
        if (profile.capabilities.touchPins.length === 0) {
          diagnostics.push({
            id: `touch-unsupported-${id}`,
            severity: 'error',
            code: 'TOUCH_UNSUPPORTED',
            title: `${profile.shortName} no tiene pines táctiles capacitivos`,
            message: 'Los sensores táctiles internos (touchRead) están disponibles en ESP32 DevKit V1 y ESP32-S3.',
            blockId: id,
          });
        } else if (pin && pin !== 'NONE') {
          usages.push({
            gpio: pin,
            blockId: id,
            blockType: t,
            role: 'touch',
            label: 'Sensor Táctil Capacitivo',
          });
          if (!profile.capabilities.touchPins.some((p) => p.toUpperCase() === pin.toUpperCase())) {
            diagnostics.push({
              id: `no-touch-pin-${id}`,
              severity: 'error',
              code: 'NO_TOUCH_CAPABILITY',
              title: `Pin ${pin} sin sensor táctil`,
              message: `Usa un pin capacitivo válido en ${profile.shortName} (${profile.capabilities.touchPins.slice(0, 6).join(', ')}).`,
              blockId: id,
              pinGpio: pin,
            });
          }
        }
        break;
      }
    }
  }

  // Validar reglas eléctricas por cada pin usado
  const byPin = new Map<string, PinUsage[]>();
  for (const u of usages) {
    const key = u.gpio.toUpperCase();
    if (!byPin.has(key)) byPin.set(key, []);
    byPin.get(key)!.push(u);

    const pinDef = findBoardPin(profile, u.gpio);
    if (!pinDef) {
      diagnostics.push({
        id: `invalid-pin-${u.blockId}-${u.gpio}`,
        severity: 'error',
        code: 'PIN_NOT_ON_BOARD',
        title: `Pin ${u.gpio} inexistente en ${profile.shortName}`,
        message: `El pin "${u.gpio}" no existe en la placa ${profile.name}. Selecciona un pin válido.`,
        blockId: u.blockId,
        pinGpio: u.gpio,
      });
      continue;
    }

    // 1. Escritura / PWM / Actuador en pin solo entrada (ESP32 GPIO 34, 35, 36, 39 o A0 ESP8266)
    if (pinDef.inputOnly && OUTPUT_ROLES.has(u.role)) {
      diagnostics.push({
        id: `input-only-${u.blockId}-${u.gpio}`,
        severity: 'error',
        code: 'INPUT_ONLY_PIN',
        title: `Pin ${pinDef.shortLabel} es SOLO ENTRADA`,
        message: `En ${profile.shortName}, ${pinDef.label} no soporta salida digital ni PWM (${u.label}).`,
        blockId: u.blockId,
        pinGpio: pinDef.gpio,
      });
    }

    // 2. Uso de ADC en pin sin capacidad analógica
    if ((u.role === 'adc' || u.role === 'ldr' || u.role === 'pot') && !pinDef.capabilities.includes('adc')) {
      diagnostics.push({
        id: `no-adc-${u.blockId}-${u.gpio}`,
        severity: 'error',
        code: 'NO_ADC_CAPABILITY',
        title: `Pin ${pinDef.shortLabel} sin ADC`,
        message: `${pinDef.label} no cuenta con conversor analógico-digital (ADC) en ${profile.shortName}.`,
        blockId: u.blockId,
        pinGpio: pinDef.gpio,
      });
    }

    // 3. Uso indebido de pines reservados por la OLED integrada (ESP8266 OLED 0.96")
    if (pinDef.reservedBy === 'oled_i2c' && u.role !== 'oled_i2c') {
      diagnostics.push({
        id: `oled-reserved-${u.blockId}-${u.gpio}`,
        severity: 'error',
        code: 'OLED_PIN_RESERVED',
        title: `Pin ${pinDef.shortLabel} reservado por OLED 0.96"`,
        message: `En ${profile.shortName}, ${pinDef.label} está cableado a la pantalla OLED integrada. Usarlo para "${u.label}" romperá la pantalla.`,
        blockId: u.blockId,
        pinGpio: pinDef.gpio,
      });
    }

    // 4. Pines reservados por USB Serial
    if (pinDef.reservedBy === 'usb_serial') {
      diagnostics.push({
        id: `usb-reserved-${u.blockId}-${u.gpio}`,
        severity: 'warning',
        code: 'USB_SERIAL_PIN',
        title: `Pin ${pinDef.shortLabel} usado por USB Serial`,
        message: `Usar ${pinDef.label} puede interferir con la consola USB y la carga del firmware.`,
        blockId: u.blockId,
        pinGpio: pinDef.gpio,
      });
    }

    // 5. Pines Strapping (arranque/boot)
    if (pinDef.strapping && u.blockType !== 'magia_led_builtin') {
      diagnostics.push({
        id: `strapping-${u.blockId}-${u.gpio}`,
        severity: 'warning',
        code: 'STRAPPING_PIN',
        title: `Precaución: ${pinDef.shortLabel} es pin Strapping`,
        message: `${pinDef.notes || 'Este pin determina el modo de arranque del MCU.'} Evita resistencias pull-up/down externas fuertes.`,
        blockId: u.blockId,
        pinGpio: pinDef.gpio,
      });
    }
  }

  // 6. Detección de colisiones entre periféricos distintos en el mismo pin
  for (const [pinKey, list] of byPin.entries()) {
    const distinctRoles = new Set(
      list
        .filter((u) => u.blockType !== 'magia_pin_mode')
        .map((u) => `${u.role}:${u.moduleType || u.blockType}`),
    );
    // Permitir múltiples llamadas al mismo actuador (ej. LED HIGH y LED LOW, o Servo 0° y 180°)
    if (distinctRoles.size > 1) {
      const labels = Array.from(new Set(list.map((u) => u.label))).join(' vs ');
      const firstBlock = list[list.length - 1];
      diagnostics.push({
        id: `collision-${pinKey}`,
        severity: 'error',
        code: 'PIN_COLLISION',
        title: `Colisión eléctrica en pin ${pinKey}`,
        message: `Múltiples funciones asignadas al mismo GPIO (${labels}). Asigna pines independientes.`,
        blockId: firstBlock.blockId,
        pinGpio: firstBlock.gpio,
      });
    }
  }

  // 7. Reglas lógicas globales
  if (hasSerialPrint && !hasSerialBegin) {
    diagnostics.push({
      id: 'missing-serial-begin',
      severity: 'warning',
      code: 'SERIAL_NOT_INITIALIZED',
      title: 'Monitor Serial sin inicializar',
      message: 'Usas "Enviar por Serial" sin un bloque "Iniciar Serial a ... baudios" en Setup.',
      blockId: firstSerialPrintBlockId,
    });
  }

  if (hasOledUse && !hasOledInit) {
    diagnostics.push({
      id: 'missing-oled-init',
      severity: 'warning',
      code: 'OLED_NOT_INITIALIZED',
      title: 'Pantalla OLED sin inicializar',
      message: 'Agrega el bloque "Inicializar Pantalla OLED 0.96\"" dentro de Setup antes de escribir en pantalla.',
      blockId: firstOledUseBlockId,
    });
  }

  // 8. Validación ERC ligera sobre el esquemático (LED sin resistencia limitadora)
  if (schematicData && typeof schematicData === 'object') {
    const sch = schematicData as {
      components?: Array<{ id: string; type: string; label: string }>;
      wires?: Array<{ fromCompId: string; toCompId: string }>;
    };
    const comps = Array.isArray(sch.components) ? sch.components : [];
    const wires = Array.isArray(sch.wires) ? sch.wires : [];
    const compMap = new Map(comps.map((c) => [c.id, c]));
    for (const w of wires) {
      const a = compMap.get(w.fromCompId);
      const b = compMap.get(w.toCompId);
      if (!a || !b) continue;
      const isMcuA = a.type.startsWith('board:') || ['esp32', 'arduino', 'stm32'].includes(a.type);
      const isMcuB = b.type.startsWith('board:') || ['esp32', 'arduino', 'stm32'].includes(b.type);
      if ((isMcuA && b.type === 'led') || (isMcuB && a.type === 'led')) {
        diagnostics.push({
          id: `led-no-resistor-${a.id}-${b.id}`,
          severity: 'warning',
          code: 'LED_WITHOUT_RESISTOR',
          title: 'LED conectado sin resistencia en Esquemático',
          message: 'Conectar un LED directo a un pin GPIO sin resistencia (220Ω) puede dañar el pin del microcontrolador.',
        });
        break;
      }
    }
  }

  // Deduplicar por id
  const uniqueDiags = Array.from(new Map(diagnostics.map((d) => [d.id, d])).values());

  return {
    usages,
    diagnostics: uniqueDiags,
    activeModuleTypes: Array.from(activeModulesSet),
    errorCount: uniqueDiags.filter((d) => d.severity === 'error').length,
    warningCount: uniqueDiags.filter((d) => d.severity === 'warning').length,
    hasSetupLoop: setupLoopCount > 0,
    blockCount: allBlocks.length,
  };
}
