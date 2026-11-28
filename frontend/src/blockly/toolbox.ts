import type * as Blockly from 'blockly';
import { getBoardProfile } from '../lib/boardProfiles';
import type { BoardProfileId } from '../lib/boardProfiles';

export function getToolboxForBoard(
  profileId: BoardProfileId = 'esp32_devkit_v1',
): Blockly.utils.toolbox.ToolboxInfo {
  const profile = getBoardProfile(profileId);
  const caps = profile.capabilities;

  const pwmBlocks: Blockly.utils.toolbox.FlyoutItemInfoArray = [
    {
      kind: 'block',
      type: 'magia_pwm_percent',
      inputs: {
        DUTY: { shadow: { type: 'math_number', fields: { NUM: 50 } } },
      },
    },
    {
      kind: 'block',
      type: 'magia_pwm_freq',
      inputs: {
        FREQ: { shadow: { type: 'math_number', fields: { NUM: 1000 } } },
      },
    },
  ];

  if (caps.dacPins.length > 0) {
    pwmBlocks.push({
      kind: 'block',
      type: 'magia_dac_write',
      inputs: {
        VOLTS: { shadow: { type: 'math_number', fields: { NUM: 1.65 } } },
      },
    });
  }

  const adcBlocks: Blockly.utils.toolbox.FlyoutItemInfoArray = [
    { kind: 'block', type: 'magia_adc_raw' },
    { kind: 'block', type: 'magia_adc_voltage' },
  ];

  if (caps.touchPins.length > 0) {
    adcBlocks.push({ kind: 'block', type: 'magia_touch_read' });
  }

  const contents: Blockly.utils.toolbox.ToolboxItemInfo[] = [
    {
      kind: 'category',
      name: 'Programa',
      categorystyle: 'program_category',
      contents: [
        { kind: 'block', type: 'magia_setup_loop' },
        {
          kind: 'block',
          type: 'magia_delay_ms',
          inputs: {
            MS: { shadow: { type: 'math_number', fields: { NUM: 1000 } } },
          },
        },
      ],
    },
    {
      kind: 'category',
      name: 'GPIO / Pines',
      categorystyle: 'gpio_category',
      contents: [
        { kind: 'block', type: 'magia_led_builtin' },
        { kind: 'block', type: 'magia_pin_mode' },
        { kind: 'block', type: 'magia_digital_write' },
        { kind: 'block', type: 'magia_digital_read' },
        {
          kind: 'block',
          type: 'magia_analog_write',
          inputs: {
            VALUE: { shadow: { type: 'math_number', fields: { NUM: 128 } } },
          },
        },
        { kind: 'block', type: 'magia_analog_read' },
      ],
    },
    {
      kind: 'category',
      name: 'Módulos Arduino',
      categorystyle: 'modules_category',
      contents: [
        { kind: 'block', type: 'magia_oled_init' },
        {
          kind: 'block',
          type: 'magia_oled_print',
          inputs: {
            TEXT: { shadow: { type: 'text', fields: { TEXT: 'MagIA-Control' } } },
            X: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
            Y: { shadow: { type: 'math_number', fields: { NUM: 16 } } },
          },
        },
        { kind: 'block', type: 'magia_oled_clear' },
        { kind: 'block', type: 'magia_dht_read' },
        { kind: 'block', type: 'magia_pir_read' },
        { kind: 'block', type: 'magia_ldr_read' },
        { kind: 'block', type: 'magia_relay_write' },
        {
          kind: 'block',
          type: 'magia_buzzer_tone',
          inputs: {
            FREQ: { shadow: { type: 'math_number', fields: { NUM: 1000 } } },
            DURATION: { shadow: { type: 'math_number', fields: { NUM: 250 } } },
          },
        },
        { kind: 'block', type: 'magia_l298n_motor' },
        { kind: 'block', type: 'magia_button_read' },
        { kind: 'block', type: 'magia_pot_read' },
        { kind: 'block', type: 'magia_bme280_read' },
        {
          kind: 'block',
          type: 'magia_stepper_move',
          inputs: {
            STEPS: { shadow: { type: 'math_number', fields: { NUM: 200 } } },
          },
        },
        {
          kind: 'block',
          type: 'magia_lcd_i2c_print',
          inputs: {
            TEXT: { shadow: { type: 'text', fields: { TEXT: 'MagIA-Control' } } },
            ROW: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
            COL: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
          },
        },
        {
          kind: 'block',
          type: 'magia_dfplayer_play',
          inputs: {
            TRACK: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
          },
        },
      ],
    },
    {
      kind: 'category',
      name: 'Sensores',
      categorystyle: 'sensor_category',
      contents: [
        {
          kind: 'block',
          type: 'magia_servo_write',
          inputs: {
            ANGLE: { shadow: { type: 'math_number', fields: { NUM: 90 } } },
          },
        },
        { kind: 'block', type: 'magia_ultrasonic_read' },
      ],
    },
    {
      kind: 'category',
      name: 'Serial',
      categorystyle: 'serial_category',
      contents: [
        { kind: 'block', type: 'magia_serial_begin' },
        {
          kind: 'block',
          type: 'magia_serial_print',
          inputs: {
            TEXT: { shadow: { type: 'text', fields: { TEXT: 'Hola MagIA-Control' } } },
          },
        },
      ],
    },
    { kind: 'sep' },
  ];

  // Categorías dinámicas estilo MakeCode según capacidades reales del silicio
  if (caps.wifi) {
    contents.push({
      kind: 'category',
      name: '📶 Wi-Fi & IoT',
      categorystyle: 'wifi_category',
      contents: [
        {
          kind: 'block',
          type: 'magia_wifi_connect',
          inputs: {
            SSID: { shadow: { type: 'text', fields: { TEXT: 'MiRedWiFi' } } },
            PASS: { shadow: { type: 'text', fields: { TEXT: 'ClaveSegura123' } } },
          },
        },
        { kind: 'block', type: 'magia_wifi_is_connected' },
        { kind: 'block', type: 'magia_wifi_local_ip' },
        {
          kind: 'block',
          type: 'magia_http_get',
          inputs: {
            URL: { shadow: { type: 'text', fields: { TEXT: 'https://httpbin.org/get' } } },
          },
        },
      ],
    });
  }

  if (caps.bluetooth !== 'none') {
    contents.push({
      kind: 'category',
      name: caps.bluetooth === 'classic_and_ble' ? '🔵 Bluetooth' : '🔵 Bluetooth BLE',
      categorystyle: 'bluetooth_category',
      contents: [
        {
          kind: 'block',
          type: 'magia_bt_init',
          inputs: {
            NAME: { shadow: { type: 'text', fields: { TEXT: 'MagIA-ESP32' } } },
          },
        },
        {
          kind: 'block',
          type: 'magia_bt_send',
          inputs: {
            MESSAGE: { shadow: { type: 'text', fields: { TEXT: 'Hola desde ESP32' } } },
          },
        },
        { kind: 'block', type: 'magia_bt_on_receive' },
      ],
    });
  }

  if (caps.interruptPins.length > 0) {
    contents.push({
      kind: 'category',
      name: '⚡ Interrupciones',
      categorystyle: 'interrupt_category',
      contents: [
        { kind: 'block', type: 'magia_irq_attach' },
        { kind: 'block', type: 'magia_irq_global' },
      ],
    });
  }

  contents.push(
    {
      kind: 'category',
      name: '⏱️ Timers',
      categorystyle: 'timer_category',
      contents: [
        {
          kind: 'block',
          type: 'magia_timer_every',
          inputs: {
            MS: { shadow: { type: 'math_number', fields: { NUM: 1000 } } },
          },
        },
        { kind: 'block', type: 'magia_millis_read' },
        { kind: 'block', type: 'magia_pulse_counter' },
      ],
    },
    {
      kind: 'category',
      name: '🎚️ PWM & Analógico',
      categorystyle: 'pwm_category',
      contents: pwmBlocks,
    },
    {
      kind: 'category',
      name: '📊 ADC & Sensores',
      categorystyle: 'adc_category',
      contents: adcBlocks,
    },
    { kind: 'sep' },
    {
      kind: 'category',
      name: 'Control',
      categorystyle: 'loop_category',
      contents: [
        { kind: 'block', type: 'controls_if' },
        { kind: 'block', type: 'logic_compare' },
        { kind: 'block', type: 'logic_operation' },
        { kind: 'block', type: 'logic_negate' },
        { kind: 'block', type: 'logic_boolean' },
        {
          kind: 'block',
          type: 'controls_repeat_ext',
          inputs: {
            TIMES: { shadow: { type: 'math_number', fields: { NUM: 5 } } },
          },
        },
        { kind: 'block', type: 'controls_whileUntil' },
        {
          kind: 'block',
          type: 'controls_for',
          inputs: {
            FROM: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
            TO: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
            BY: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
          },
        },
      ],
    },
    {
      kind: 'category',
      name: 'Matemáticas',
      categorystyle: 'math_category',
      contents: [
        { kind: 'block', type: 'math_number', fields: { NUM: 0 } },
        { kind: 'block', type: 'math_arithmetic' },
        {
          kind: 'block',
          type: 'math_random_int',
          inputs: {
            FROM: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
            TO: { shadow: { type: 'math_number', fields: { NUM: 100 } } },
          },
        },
      ],
    },
    {
      kind: 'category',
      name: 'Texto',
      categorystyle: 'text_category',
      contents: [
        { kind: 'block', type: 'text', fields: { TEXT: 'MagIA-Control' } },
        { kind: 'block', type: 'text_join' },
      ],
    },
    { kind: 'sep' },
    {
      kind: 'category',
      name: 'Variables',
      categorystyle: 'variable_category',
      custom: 'VARIABLE',
    },
    {
      kind: 'category',
      name: 'Funciones',
      categorystyle: 'procedure_category',
      custom: 'PROCEDURE',
    },
  );

  return {
    kind: 'categoryToolbox' as const,
    contents,
  };
}

export const BLOCKLY_TOOLBOX = getToolboxForBoard('esp32_devkit_v1');

export interface BlockTemplate {
  id: string;
  label: string;
  description?: string;
  state: Record<string, unknown>;
}

export const BLOCK_TEMPLATES: BlockTemplate[] = [
  {
    id: 'blink',
    label: 'Parpadeo LED (Blink)',
    description: 'Ejemplo clásico con LED integrado y Monitor Serial.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            x: 40,
            y: 40,
            inputs: {
              SETUP: {
                block: {
                  type: 'magia_serial_begin',
                  fields: { BAUD: '115200' },
                  next: {
                    block: {
                      type: 'magia_serial_print',
                      fields: { NEWLINE: 'LN' },
                      inputs: {
                        TEXT: {
                          shadow: {
                            type: 'text',
                            fields: { TEXT: 'MagIA-Control listo!' },
                          },
                        },
                      },
                    },
                  },
                },
              },
              LOOP: {
                block: {
                  type: 'magia_led_builtin',
                  fields: { STATE: 'HIGH' },
                  next: {
                    block: {
                      type: 'magia_delay_ms',
                      inputs: {
                        MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } },
                      },
                      next: {
                        block: {
                          type: 'magia_led_builtin',
                          fields: { STATE: 'LOW' },
                          next: {
                            block: {
                              type: 'magia_delay_ms',
                              inputs: {
                                MS: { shadow: { type: 'math_number', fields: { NUM: 500 } } },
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
  },
  {
    id: 'oled_weather',
    label: 'Pantalla OLED 0.96" + Sensor DHT11',
    description: 'Ideal para ESP8266 0.96" OLED Module (HW-364A) o ESP32 con pantalla SSD1306.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            x: 40,
            y: 40,
            inputs: {
              SETUP: {
                block: {
                  type: 'magia_serial_begin',
                  fields: { BAUD: '115200' },
                  next: {
                    block: {
                      type: 'magia_oled_init',
                    },
                  },
                },
              },
              LOOP: {
                block: {
                  type: 'magia_oled_clear',
                  next: {
                    block: {
                      type: 'magia_oled_print',
                      inputs: {
                        TEXT: { shadow: { type: 'text', fields: { TEXT: 'MagIA Clima IoT' } } },
                        X: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                        Y: { shadow: { type: 'math_number', fields: { NUM: 8 } } },
                      },
                      next: {
                        block: {
                          type: 'magia_oled_print',
                          inputs: {
                            TEXT: {
                              block: {
                                type: 'magia_dht_read',
                                fields: { MODEL: 'DHT11', PIN: '5', METRIC: 'TEMP' },
                              },
                            },
                            X: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                            Y: { shadow: { type: 'math_number', fields: { NUM: 32 } } },
                          },
                          next: {
                            block: {
                              type: 'magia_delay_ms',
                              inputs: {
                                MS: { shadow: { type: 'math_number', fields: { NUM: 1500 } } },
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
  },
  {
    id: 'ultrasonic',
    label: 'Sensor Ultrasónico + Alarma',
    description: 'Detecta obstáculos a menos de 20 cm con HC-SR04.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            x: 40,
            y: 40,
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
                              fields: { TRIG: '5', ECHO: '18' },
                            },
                          },
                          B: {
                            block: {
                              type: 'math_number',
                              fields: { NUM: 20 },
                            },
                          },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: 'magia_led_builtin',
                        fields: { STATE: 'HIGH' },
                        next: {
                          block: {
                            type: 'magia_serial_print',
                            fields: { NEWLINE: 'LN' },
                            inputs: {
                              TEXT: {
                                shadow: {
                                  type: 'text',
                                  fields: { TEXT: 'Objeto cercano detectado!' },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                    ELSE: {
                      block: {
                        type: 'magia_led_builtin',
                        fields: { STATE: 'LOW' },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'magia_delay_ms',
                      inputs: {
                        MS: { shadow: { type: 'math_number', fields: { NUM: 250 } } },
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
  },
  {
    id: 'servo',
    label: 'Barrido de Servomotor SG90',
    description: 'Oscila un servomotor entre 0° y 180° cada 800 ms.',
    state: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'magia_setup_loop',
            x: 40,
            y: 40,
            inputs: {
              SETUP: {
                block: {
                  type: 'magia_serial_begin',
                  fields: { BAUD: '115200' },
                },
              },
              LOOP: {
                block: {
                  type: 'magia_servo_write',
                  fields: { PIN: '13' },
                  inputs: {
                    ANGLE: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  },
                  next: {
                    block: {
                      type: 'magia_delay_ms',
                      inputs: {
                        MS: { shadow: { type: 'math_number', fields: { NUM: 800 } } },
                      },
                      next: {
                        block: {
                          type: 'magia_servo_write',
                          fields: { PIN: '13' },
                          inputs: {
                            ANGLE: { shadow: { type: 'math_number', fields: { NUM: 180 } } },
                          },
                          next: {
                            block: {
                              type: 'magia_delay_ms',
                              inputs: {
                                MS: { shadow: { type: 'math_number', fields: { NUM: 800 } } },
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
  },
];
