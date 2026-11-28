import * as Blockly from 'blockly';
import { getDynamicPinOptions } from '../lib/boardProfiles';
import type { BoardProfileId } from '../lib/boardProfiles';

let registered = false;
let activeBoardProfileId: BoardProfileId = 'esp32_devkit_v1';

export type DynamicPinMode = 'digital' | 'analog' | 'pwm' | 'output';

export function setActiveBlocklyBoardProfile(profileId: BoardProfileId): void {
  activeBoardProfileId = profileId;
}

export function getActiveBlocklyBoardProfile(): BoardProfileId {
  return activeBoardProfileId;
}

class DynamicBoardPinDropdown extends Blockly.FieldDropdown {
  readonly pinMode: DynamicPinMode;

  constructor(pinMode: DynamicPinMode) {
    super(() => getDynamicPinOptions(activeBoardProfileId, pinMode));
    this.pinMode = pinMode;
  }

  override getOptions(opt_useCache?: boolean): Blockly.MenuOption[] {
    void opt_useCache;
    const opts = getDynamicPinOptions(activeBoardProfileId, this.pinMode);
    const current = this.getValue();
    if (current && !opts.some(([, val]) => val === current)) {
      return [[`⚠️ Pin ${current} (verificar placa)`, current], ...opts];
    }
    return opts;
  }

  protected override doClassValidation_(newValue?: string): string | null {
    const validated = super.doClassValidation_(newValue);
    if (validated !== null) return validated;
    if (typeof newValue === 'string' && newValue.trim().length > 0) {
      return newValue;
    }
    return getDynamicPinOptions(activeBoardProfileId, this.pinMode)[0]?.[1] ?? '2';
  }
}

/**
 * Refresca las etiquetas e ítems de todos los dropdowns de pines tras cambiar de placa.
 */
export function refreshWorkspacePinDropdowns(workspace: Blockly.WorkspaceSvg | null): void {
  if (!workspace) return;
  const blocks = workspace.getAllBlocks(false);
  for (const block of blocks) {
    for (const input of block.inputList) {
      for (const field of input.fieldRow) {
        if (field instanceof DynamicBoardPinDropdown) {
          field.getOptions(false);
          const current = field.getValue();
          if (current) {
            field.setValue(current);
          }
          field.forceRerender();
        }
      }
    }
  }
}

function attachDynamicPinExtension(
  extName: string,
  specs: Array<{ fieldName: string; mode: DynamicPinMode }>,
): void {
  if (Blockly.Extensions.isRegistered(extName)) return;
  Blockly.Extensions.register(extName, function (this: Blockly.Block) {
    for (const { fieldName, mode } of specs) {
      for (const input of this.inputList) {
        const idx = input.fieldRow.findIndex((f) => f.name === fieldName);
        if (idx !== -1) {
          const oldVal = this.getFieldValue(fieldName);
          input.removeField(fieldName);
          const dynField = new DynamicBoardPinDropdown(mode);
          input.insertFieldAt(idx, dynField, fieldName);
          if (oldVal) {
            dynField.setValue(oldVal);
          }
          break;
        }
      }
    }
  });
}

const FALLBACK_OPT: [string, string][] = [['GPIO 2', '2']];

export function registerCustomBlocks(): void {
  if (registered) return;
  registered = true;

  attachDynamicPinExtension('magia_pin_digital', [{ fieldName: 'PIN', mode: 'digital' }]);
  attachDynamicPinExtension('magia_pin_output', [{ fieldName: 'PIN', mode: 'output' }]);
  attachDynamicPinExtension('magia_pin_pwm', [{ fieldName: 'PIN', mode: 'pwm' }]);
  attachDynamicPinExtension('magia_pin_analog', [{ fieldName: 'PIN', mode: 'analog' }]);
  attachDynamicPinExtension('magia_pins_ultrasonic', [
    { fieldName: 'TRIG', mode: 'output' },
    { fieldName: 'ECHO', mode: 'digital' },
  ]);
  attachDynamicPinExtension('magia_pins_l298n', [
    { fieldName: 'IN1', mode: 'output' },
    { fieldName: 'IN2', mode: 'output' },
  ]);
  attachDynamicPinExtension('magia_pins_stepper', [
    { fieldName: 'STEP', mode: 'output' },
    { fieldName: 'DIR', mode: 'output' },
  ]);
  attachDynamicPinExtension('magia_pins_dfplayer', [
    { fieldName: 'RX', mode: 'digital' },
    { fieldName: 'TX', mode: 'output' },
  ]);

  Blockly.defineBlocksWithJsonArray([
    // 1. Programa principal Setup + Loop
    {
      type: 'magia_setup_loop',
      message0: '⚡ Al iniciar (Setup) %1 %2 🔁 Por siempre (Loop) %3 %4',
      args0: [
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'SETUP' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'LOOP' },
      ],
      style: 'program_blocks',
      tooltip:
        'Define las instrucciones iniciales (setup) y el bucle continuo (loop) del microcontrolador.',
      helpUrl: '',
    },

    // 2. Configurar modo de pin
    {
      type: 'magia_pin_mode',
      message0: 'Configurar %1 como %2',
      args0: [
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        {
          type: 'field_dropdown',
          name: 'MODE',
          options: [
            ['SALIDA (OUTPUT)', 'OUTPUT'],
            ['ENTRADA (INPUT)', 'INPUT'],
            ['ENTRADA PULL-UP', 'INPUT_PULLUP'],
          ],
        },
      ],
      extensions: ['magia_pin_digital'],
      previousStatement: null,
      nextStatement: null,
      style: 'gpio_blocks',
      tooltip: 'Configura un pin GPIO como entrada o salida.',
    },

    // 3. Escribir salida digital
    {
      type: 'magia_digital_write',
      message0: 'Escribir digital en %1 valor %2',
      args0: [
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        {
          type: 'field_dropdown',
          name: 'STATE',
          options: [
            ['ALTO (HIGH / 1)', 'HIGH'],
            ['BAJO (LOW / 0)', 'LOW'],
          ],
        },
      ],
      extensions: ['magia_pin_output'],
      previousStatement: null,
      nextStatement: null,
      style: 'gpio_blocks',
      tooltip: 'Enciende (HIGH) o apaga (LOW) una salida digital.',
    },

    // 4. Leer entrada digital
    {
      type: 'magia_digital_read',
      message0: 'Leer digital en %1',
      args0: [{ type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT }],
      extensions: ['magia_pin_digital'],
      output: 'Number',
      style: 'gpio_blocks',
      tooltip: 'Lee el estado digital (0 o 1) de un pin GPIO.',
    },

    // 5. Escribir PWM / Analógico
    {
      type: 'magia_analog_write',
      message0: 'Escribir PWM en %1 intensidad (0-255) %2',
      args0: [
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        { type: 'input_value', name: 'VALUE', check: 'Number' },
      ],
      extensions: ['magia_pin_pwm'],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'gpio_blocks',
      tooltip: 'Envía una señal PWM (0 a 255) para regular brillo de LED o velocidad de motor.',
    },

    // 6. Leer entrada analógica
    {
      type: 'magia_analog_read',
      message0: 'Leer sensor analógico %1',
      args0: [{ type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT }],
      extensions: ['magia_pin_analog'],
      output: 'Number',
      style: 'gpio_blocks',
      tooltip: 'Lee el valor analógico ADC de un pin compatible con la placa seleccionada.',
    },

    // 7. LED integrado
    {
      type: 'magia_led_builtin',
      message0: '💡 LED integrado %1',
      args0: [
        {
          type: 'field_dropdown',
          name: 'STATE',
          options: [
            ['ENCENDER', 'HIGH'],
            ['APAGAR', 'LOW'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'gpio_blocks',
      tooltip: 'Enciende o apaga el LED integrado de la placa seleccionada.',
    },

    // 8. Esperar milisegundos
    {
      type: 'magia_delay_ms',
      message0: '⏱️ Esperar %1 ms',
      args0: [{ type: 'input_value', name: 'MS', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'program_blocks',
      tooltip: 'Detiene la ejecución durante el número indicado de milisegundos.',
    },

    // 9. Iniciar Monitor Serial
    {
      type: 'magia_serial_begin',
      message0: '📡 Iniciar Serial a %1 baudios',
      args0: [
        {
          type: 'field_dropdown',
          name: 'BAUD',
          options: [
            ['115200', '115200'],
            ['9600', '9600'],
            ['57600', '57600'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'serial_blocks',
      tooltip: 'Inicializa la comunicación serial USB para depuración y telemetría.',
    },

    // 10. Imprimir en Serial
    {
      type: 'magia_serial_print',
      message0: 'Enviar por Serial %1 %2',
      args0: [
        { type: 'input_value', name: 'TEXT' },
        {
          type: 'field_dropdown',
          name: 'NEWLINE',
          options: [
            ['con salto de línea', 'LN'],
            ['en misma línea', 'INLINE'],
          ],
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'serial_blocks',
      tooltip: 'Envía texto o valores al Monitor Serial.',
    },

    // 11. Servomotor SG90
    {
      type: 'magia_servo_write',
      message0: '🦾 Mover Servo en %1 al ángulo (0-180°) %2',
      args0: [
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        { type: 'input_value', name: 'ANGLE', check: 'Number' },
      ],
      extensions: ['magia_pin_pwm'],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'sensor_blocks',
      tooltip: 'Posiciona un servomotor en el ángulo indicado (0 a 180 grados).',
    },

    // 12. Sensor ultrasónico HC-SR04
    {
      type: 'magia_ultrasonic_read',
      message0: '📏 Distancia HC-SR04 (cm) Trig %1 Echo %2',
      args0: [
        { type: 'field_dropdown', name: 'TRIG', options: FALLBACK_OPT },
        { type: 'field_dropdown', name: 'ECHO', options: FALLBACK_OPT },
      ],
      extensions: ['magia_pins_ultrasonic'],
      output: 'Number',
      style: 'sensor_blocks',
      tooltip: 'Mide la distancia en centímetros con un sensor ultrasónico HC-SR04.',
    },

    // ================== NUEVOS BLOQUES: MÓDULOS ARDUINO ==================

    // 13. Inicializar Pantalla OLED 0.96" SSD1306 (I2C)
    {
      type: 'magia_oled_init',
      message0: '🖥️ Iniciar Pantalla OLED 0.96" SSD1306 (I2C 0x3C)',
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip:
        'Inicializa la pantalla OLED SSD1306 128x64 usando el bus I2C de la placa activa (en ESP8266 OLED 0.96" usa SDA=GPIO14 / SCL=GPIO12 automáticamente).',
    },

    // 14. Imprimir texto en OLED
    {
      type: 'magia_oled_print',
      message0: '🖥️ OLED escribir %1 en X %2 Y %3',
      args0: [
        { type: 'input_value', name: 'TEXT' },
        { type: 'input_value', name: 'X', check: 'Number' },
        { type: 'input_value', name: 'Y', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Muestra texto o valores numéricos en las coordenadas (X, Y) de la pantalla OLED.',
    },

    // 15. Limpiar Pantalla OLED
    {
      type: 'magia_oled_clear',
      message0: '🧹 Limpiar pantalla OLED',
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Borra el contenido actual del búfer de la pantalla OLED.',
    },

    // 16. Sensor DHT11 / DHT22
    {
      type: 'magia_dht_read',
      message0: '🌡️ Leer %1 en %2 valor %3',
      args0: [
        {
          type: 'field_dropdown',
          name: 'MODEL',
          options: [
            ['DHT11', 'DHT11'],
            ['DHT22', 'DHT22'],
          ],
        },
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        {
          type: 'field_dropdown',
          name: 'METRIC',
          options: [
            ['Temperatura (°C)', 'TEMP'],
            ['Humedad (%)', 'HUM'],
          ],
        },
      ],
      extensions: ['magia_pin_digital'],
      output: 'Number',
      style: 'modules_blocks',
      tooltip: 'Lee temperatura (°C) o humedad relativa (%) de un módulo DHT11 o DHT22.',
    },

    // 17. Sensor PIR HC-SR501
    {
      type: 'magia_pir_read',
      message0: '🏃 Movimiento PIR HC-SR501 en %1',
      args0: [{ type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT }],
      extensions: ['magia_pin_digital'],
      output: 'Number',
      style: 'modules_blocks',
      tooltip: 'Devuelve 1 si el sensor PIR detecta movimiento y 0 si no hay presencia.',
    },

    // 18. Módulo LDR (Luz analógica)
    {
      type: 'magia_ldr_read',
      message0: '☀️ Nivel de luz LDR en %1',
      args0: [{ type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT }],
      extensions: ['magia_pin_analog'],
      output: 'Number',
      style: 'modules_blocks',
      tooltip: 'Lee el nivel de luz ambiental desde un módulo LDR conectado a una entrada ADC.',
    },

    // 19. Módulo Relé 1 Canal
    {
      type: 'magia_relay_write',
      message0: '🔌 Relé 1CH en %1 estado %2',
      args0: [
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        {
          type: 'field_dropdown',
          name: 'STATE',
          options: [
            ['ACTIVAR (ON)', 'HIGH'],
            ['DESACTIVAR (OFF)', 'LOW'],
          ],
        },
      ],
      extensions: ['magia_pin_output'],
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Activa o desactiva un módulo relé de 1 canal.',
    },

    // 20. Buzzer Activo / Pasivo
    {
      type: 'magia_buzzer_tone',
      message0: '🔊 Buzzer en %1 tono %2 Hz por %3 ms',
      args0: [
        { type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT },
        { type: 'input_value', name: 'FREQ', check: 'Number' },
        { type: 'input_value', name: 'DURATION', check: 'Number' },
      ],
      extensions: ['magia_pin_pwm'],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Emite un tono audible (frecuencia en Hz) durante los milisegundos indicados.',
    },

    // 21. Puente H L298N (Motor DC)
    {
      type: 'magia_l298n_motor',
      message0: '⚙️ Motor DC L298N IN1 %1 IN2 %2 acción %3',
      args0: [
        { type: 'field_dropdown', name: 'IN1', options: FALLBACK_OPT },
        { type: 'field_dropdown', name: 'IN2', options: FALLBACK_OPT },
        {
          type: 'field_dropdown',
          name: 'ACTION',
          options: [
            ['ADELANTE ⏩', 'FORWARD'],
            ['ATRÁS ⏪', 'BACKWARD'],
            ['DETENER ⏹️', 'STOP'],
          ],
        },
      ],
      extensions: ['magia_pins_l298n'],
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Controla el sentido de giro o parada de un motor DC mediante un puente H L298N.',
    },

    // 22. Pulsador Táctil (INPUT_PULLUP)
    {
      type: 'magia_button_read',
      message0: '🔘 Pulsador presionado en %1',
      args0: [{ type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT }],
      extensions: ['magia_pin_digital'],
      output: 'Boolean',
      style: 'modules_blocks',
      tooltip: 'Devuelve verdadero cuando el pulsador conectado a GND (INPUT_PULLUP) está presionado.',
    },

    // 23. Potenciómetro 10kΩ
    {
      type: 'magia_pot_read',
      message0: '🎛️ Potenciómetro 10kΩ en %1',
      args0: [{ type: 'field_dropdown', name: 'PIN', options: FALLBACK_OPT }],
      extensions: ['magia_pin_analog'],
      output: 'Number',
      style: 'modules_blocks',
      tooltip: 'Lee el valor analógico de un potenciómetro rotativo de 10kΩ.',
    },

    // 24. Sensor Ambiental BME280 (I2C)
    {
      type: 'magia_bme280_read',
      message0: '🌤️ Leer BME280 (I2C) %1',
      args0: [
        {
          type: 'field_dropdown',
          name: 'METRIC',
          options: [
            ['Temperatura (°C)', 'TEMP'],
            ['Humedad (%)', 'HUM'],
            ['Presión (hPa)', 'PRESS'],
          ],
        },
      ],
      output: 'Number',
      style: 'modules_blocks',
      tooltip: 'Lee temperatura, humedad o presión barométrica desde un sensor Bosch BME280 por I2C (0x76).',
    },

    // 25. Motor Paso a Paso (A4988 / DRV8825)
    {
      type: 'magia_stepper_move',
      message0: '🔩 Paso a Paso STEP %1 DIR %2 pasos %3 dirección %4',
      args0: [
        { type: 'field_dropdown', name: 'STEP', options: FALLBACK_OPT },
        { type: 'field_dropdown', name: 'DIR', options: FALLBACK_OPT },
        { type: 'input_value', name: 'STEPS', check: 'Number' },
        {
          type: 'field_dropdown',
          name: 'DIRECTION',
          options: [
            ['Horario (CW)', 'HIGH'],
            ['Antihorario (CCW)', 'LOW'],
          ],
        },
      ],
      extensions: ['magia_pins_stepper'],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Mueve un motor paso a paso mediante drivers A4988 o DRV8825 (STEP/DIR).',
    },

    // 26. Pantalla LCD 16x2 / 20x4 I2C
    {
      type: 'magia_lcd_i2c_print',
      message0: '📟 LCD I2C escribir %1 fila %2 col %3',
      args0: [
        { type: 'input_value', name: 'TEXT' },
        { type: 'input_value', name: 'ROW', check: 'Number' },
        { type: 'input_value', name: 'COL', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Muestra texto en una pantalla LCD 16x2 o 20x4 con mochila I2C PCF8574 (0x27).',
    },

    // 27. Reproductor MP3 DFPlayer Mini (UART)
    {
      type: 'magia_dfplayer_play',
      message0: '🎵 DFPlayer MP3 pista #%1 (RX %2 TX %3)',
      args0: [
        { type: 'input_value', name: 'TRACK', check: 'Number' },
        { type: 'field_dropdown', name: 'RX', options: FALLBACK_OPT },
        { type: 'field_dropdown', name: 'TX', options: FALLBACK_OPT },
      ],
      extensions: ['magia_pins_dfplayer'],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'modules_blocks',
      tooltip: 'Reproduce una pista MP3 desde la MicroSD usando un módulo DFPlayer Mini por UART.',
    },
  ]);
}
