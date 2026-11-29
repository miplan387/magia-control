import type { CircuitWire, PlacedComponent } from '../lib/electronicComponentsCatalog';

// =============================================================================
// GALERÍA DE ESQUEMAS DE REFERENCIA MULTIFAMILIA (BOTÓN "📂 ABRIR ESQUEMA")
// Circuitos probados, cableados sin cortocircuitos y listos para simular.
// =============================================================================

export type ExampleSchematicCategory = 'analog' | 'digital' | 'classic_mcu' | 'arm_iot';

export interface ExampleSchematicSpec {
  id: string;
  category: ExampleSchematicCategory;
  title: string;
  subtitle: string;
  familyBadge: string;
  recommendedBoardProfile?:
    | 'esp32_devkit_v1'
    | 'esp8266_nodemcu'
    | 'esp8266_oled_096'
    | 'arduino_uno'
    | 'stm32_bluepill';
  components: PlacedComponent[];
  wires: CircuitWire[];
}

export const EXAMPLE_SCHEMATIC_CATEGORIES: Record<
  ExampleSchematicCategory,
  { label: string; color: string }
> = {
  analog: { label: 'Analógicos', color: '#F59E0B' },
  digital: { label: 'Digitales (TTL / CMOS)', color: '#38BDF8' },
  classic_mcu: { label: 'Clásicos (PIC / AVR / 8051)', color: '#F43F5E' },
  arm_iot: { label: 'ARM & IoT (STM32 / ESP8266 / ESP32)', color: '#00F5D4' },
};

export const EXAMPLE_SCHEMATICS: ExampleSchematicSpec[] = [
  // =========================================================================
  // 1. ANALÓGICOS
  // =========================================================================
  {
    id: 'ex_analog_battery_divider',
    category: 'analog',
    title: 'Divisor de Tensión con Batería 9V y Tester en Paralelo',
    subtitle: 'Mide 9.00 V en bornes de la batería y 4.50 V en el nodo intermedio (R1=1kΩ, R2=1kΩ) usando nodos de derivación.',
    familyBadge: 'Batería 9V + Nodos + Tester',
    components: [
      { instanceId: 'bat1', defId: 'source_battery', label: 'BAT1', x: 80, y: 140, rotation: 0, params: { voltageV: 9 } },
      { instanceId: 'j_pos', defId: 'conn_junction_node', label: 'N1', x: 240, y: 163, rotation: 0, params: {} },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 310, y: 146, rotation: 0, params: { resistanceOhm: 1000, powerW: 0.25 } },
      { instanceId: 'j_mid', defId: 'conn_junction_node', label: 'N2', x: 470, y: 163, rotation: 0, params: {} },
      { instanceId: 'r2', defId: 'passive_resistor', label: 'R2', x: 540, y: 146, rotation: 0, params: { resistanceOhm: 1000, powerW: 0.25 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 700, y: 240, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'dmm_bat', defId: 'inst_multimeter_digital', label: 'TESTER_BAT', x: 150, y: 310, rotation: 0, params: { mode: 'VDC' } },
      { instanceId: 'dmm_mid', defId: 'inst_multimeter_analog', label: 'TESTER_DIV', x: 430, y: 310, rotation: 0, params: { mode: 'VDC', rangeV: 10 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'bat1', fromPinId: 'POS', toCompId: 'j_pos', toPinId: 'N', color: '#EF4444' },
      { id: 'w2', fromCompId: 'j_pos', fromPinId: 'N', toCompId: 'r1', toPinId: 'P1', color: '#EF4444' },
      { id: 'w3', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'j_mid', toPinId: 'N', color: '#F59E0B' },
      { id: 'w4', fromCompId: 'j_mid', fromPinId: 'N', toCompId: 'r2', toPinId: 'P1', color: '#F59E0B' },
      { id: 'w5', fromCompId: 'r2', fromPinId: 'P2', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w6', fromCompId: 'bat1', fromPinId: 'NEG', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      // Tester Digital en paralelo directo a la Batería 9V vía nodo N1
      { id: 'w7', fromCompId: 'dmm_bat', fromPinId: 'POS', toCompId: 'j_pos', toPinId: 'N', color: '#EF4444' },
      { id: 'w8', fromCompId: 'dmm_bat', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      // Tester Analógico de aguja en el nodo central N2 (4.50V)
      { id: 'w9', fromCompId: 'dmm_mid', fromPinId: 'POS', toCompId: 'j_mid', toPinId: 'N', color: '#00F5D4' },
      { id: 'w10', fromCompId: 'dmm_mid', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
    ],
  },
  {
    id: 'ex_analog_lm741_amp',
    category: 'analog',
    title: 'Amplificador No Inversor con LM741',
    subtitle: 'Inyecta una onda senoidal desde el Generador de Señales al Op-Amp LM741 y compara entrada/salida en el Osciloscopio CRT.',
    familyBadge: 'Op-Amp LM741 + CRT + FFT',
    components: [
      { instanceId: 'gen1', defId: 'inst_signal_generator', label: 'GEN1', x: 70, y: 120, rotation: 0, params: { waveform: 'sine', freqHz: 1000, vpp: 1.2, offsetV: 1.5, enabled: true } },
      { instanceId: 'vcc1', defId: 'source_dc', label: 'VCC9V', x: 310, y: 30, rotation: 0, params: { voltageV: 9 } },
      { instanceId: 'op1', defId: 'analog_opamp_lm741', label: 'U_LM741', x: 320, y: 140, rotation: 0, params: { mode: 'amplifier', gain: 3, vcc: 9 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 340, y: 290, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'osc1', defId: 'inst_oscilloscope_analog', label: 'CRT1', x: 580, y: 90, rotation: 0, params: { vDiv: 2, msDiv: 1, triggerV: 1.5 } },
      { instanceId: 'fft1', defId: 'inst_spectrum_analyzer', label: 'FFT1', x: 580, y: 240, rotation: 0, params: { spanHz: 10000 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'vcc1', fromPinId: 'VOUT', toCompId: 'op1', toPinId: 'VCC', color: '#EF4444' },
      { id: 'w2', fromCompId: 'op1', fromPinId: 'VEE', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w3', fromCompId: 'gen1', fromPinId: 'OUT', toCompId: 'op1', toPinId: 'IN_P', color: '#38BDF8' },
      { id: 'w4', fromCompId: 'gen1', fromPinId: 'OUT', toCompId: 'osc1', toPinId: 'CH1', color: '#00F5D4' },
      { id: 'w5', fromCompId: 'op1', fromPinId: 'OUT', toCompId: 'osc1', toPinId: 'CH2', color: '#EC4899' },
      { id: 'w6', fromCompId: 'op1', fromPinId: 'OUT', toCompId: 'fft1', toPinId: 'IN', color: '#F59E0B' },
    ],
  },
  {
    id: 'ex_analog_ne555_led',
    category: 'analog',
    title: 'Oscilador Astable con NE555 y LED',
    subtitle: 'Genera pulsos cuadrados de 2 Hz en el pin 3 (OUT) para parpadear un LED protegido por R=330Ω mientras se observa en el DSO.',
    familyBadge: 'Timer NE555 + LED + DSO',
    components: [
      { instanceId: 'v5', defId: 'source_dc', label: 'VCC5V', x: 60, y: 120, rotation: 0, params: { voltageV: 5 } },
      { instanceId: 'u555', defId: 'ic_ne555', label: 'U555', x: 260, y: 110, rotation: 0, params: { freqHz: 2, dutyPct: 50, vcc: 5 } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 470, y: 120, rotation: 0, params: { resistanceOhm: 330 } },
      { instanceId: 'led1', defId: 'disp_led_red', label: 'LED1', x: 630, y: 120, rotation: 0, params: { color: '#EF4444', vf: 2.0 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 760, y: 210, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'osc1', defId: 'inst_oscilloscope_digital', label: 'DSO1', x: 460, y: 240, rotation: 0, params: { vDiv: 2, msDiv: 100, triggerV: 2.0 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'u555', toPinId: 'VCC', color: '#EF4444' },
      { id: 'w2', fromCompId: 'u555', fromPinId: 'GND', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w3', fromCompId: 'u555', fromPinId: 'OUT', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
      { id: 'w4', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
      { id: 'w5', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w6', fromCompId: 'u555', fromPinId: 'OUT', toCompId: 'osc1', toPinId: 'CH1', color: '#00F5D4' },
    ],
  },

  // =========================================================================
  // 2. DIGITALES (TTL / CMOS)
  // =========================================================================
  {
    id: 'ex_digital_gates_probe',
    category: 'digital',
    title: 'Compuertas 74HC08 (AND) y 74HC86 (XOR) con Punta Lógica',
    subtitle: 'Haz clic en los pulsadores BTN_A y BTN_B en modo Simulación para comprobar las tablas de verdad AND y XOR.',
    familyBadge: 'TTL 74HC08 + 74HC86',
    components: [
      { instanceId: 'v5', defId: 'source_dc', label: 'VCC5V', x: 50, y: 120, rotation: 0, params: { voltageV: 5 } },
      { instanceId: 'sw_a', defId: 'sw_pushbutton', label: 'BTN_A', x: 220, y: 80, rotation: 0, params: { pressed: true } },
      { instanceId: 'sw_b', defId: 'sw_pushbutton', label: 'BTN_B', x: 220, y: 180, rotation: 0, params: { pressed: false } },
      { instanceId: 'g_and', defId: 'ic_74hc08', label: 'U_AND', x: 410, y: 70, rotation: 0, params: { logicV: 5 } },
      { instanceId: 'g_xor', defId: 'ic_74hc86', label: 'U_XOR', x: 410, y: 190, rotation: 0, params: { logicV: 5 } },
      { instanceId: 'led_and', defId: 'disp_led_green', label: 'LED_AND', x: 610, y: 75, rotation: 0, params: { color: '#22C55E', vf: 2.2 } },
      { instanceId: 'led_xor', defId: 'disp_led_blue', label: 'LED_XOR', x: 610, y: 195, rotation: 0, params: { color: '#3B82F6', vf: 3.0 } },
      { instanceId: 'lp1', defId: 'inst_logic_probe', label: 'PROBE1', x: 600, y: 310, rotation: 0, params: {} },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 770, y: 150, rotation: 0, params: { voltageV: 0 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'sw_a', toPinId: 'A', color: '#EF4444' },
      { id: 'w2', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'sw_b', toPinId: 'A', color: '#EF4444' },
      { id: 'w3', fromCompId: 'sw_a', fromPinId: 'B', toCompId: 'g_and', toPinId: 'A', color: '#00F5D4' },
      { id: 'w4', fromCompId: 'sw_b', fromPinId: 'B', toCompId: 'g_and', toPinId: 'B', color: '#F59E0B' },
      { id: 'w5', fromCompId: 'sw_a', fromPinId: 'B', toCompId: 'g_xor', toPinId: 'A', color: '#00F5D4' },
      { id: 'w6', fromCompId: 'sw_b', fromPinId: 'B', toCompId: 'g_xor', toPinId: 'B', color: '#F59E0B' },
      { id: 'w7', fromCompId: 'g_and', fromPinId: 'Y', toCompId: 'led_and', toPinId: 'A', color: '#22C55E' },
      { id: 'w8', fromCompId: 'g_xor', fromPinId: 'Y', toCompId: 'led_xor', toPinId: 'A', color: '#3B82F6' },
      { id: 'w9', fromCompId: 'g_xor', fromPinId: 'Y', toCompId: 'lp1', toPinId: 'PROBE', color: '#A855F7' },
      { id: 'w10', fromCompId: 'led_and', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w11', fromCompId: 'led_xor', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
    ],
  },
  {
    id: 'ex_digital_cd4017_7seg',
    category: 'digital',
    title: 'Contador CD4017 con Display 7 Segmentos y Analizador 8CH',
    subtitle: 'El temporizador NE555 impulsa al contador CMOS CD4017 encendiendo secuencialmente segmentos y capturando D0–D3.',
    familyBadge: 'CMOS CD4017 + 7-Seg + LA8',
    components: [
      { instanceId: 'v5', defId: 'source_dc', label: 'VCC5V', x: 50, y: 90, rotation: 0, params: { voltageV: 5 } },
      { instanceId: 't555', defId: 'ic_ne555', label: 'CLK_555', x: 220, y: 80, rotation: 0, params: { freqHz: 2, dutyPct: 50, vcc: 5 } },
      { instanceId: 'c4017', defId: 'ic_cd4017', label: 'U_4017', x: 430, y: 80, rotation: 0, params: { logicV: 5, count: 0 } },
      { instanceId: 'seg1', defId: 'disp_7seg_cc', label: 'DISP1', x: 650, y: 70, rotation: 0, params: { commonType: 'cathode', color: '#22C55E' } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 680, y: 240, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'la1', defId: 'inst_logic_analyzer', label: 'LA8', x: 350, y: 260, rotation: 0, params: {} },
    ],
    wires: [
      { id: 'w1', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 't555', toPinId: 'VCC', color: '#EF4444' },
      { id: 'w2', fromCompId: 'v5', fromPinId: 'VOUT', toCompId: 'c4017', toPinId: 'VCC', color: '#EF4444' },
      { id: 'w3', fromCompId: 't555', fromPinId: 'OUT', toCompId: 'c4017', toPinId: 'CLK', color: '#A855F7' },
      { id: 'w4', fromCompId: 'c4017', fromPinId: 'Q0', toCompId: 'seg1', toPinId: 'A', color: '#00F5D4' },
      { id: 'w5', fromCompId: 'c4017', fromPinId: 'Q1', toCompId: 'seg1', toPinId: 'B', color: '#22C55E' },
      { id: 'w6', fromCompId: 'c4017', fromPinId: 'Q2', toCompId: 'seg1', toPinId: 'C', color: '#F59E0B' },
      { id: 'w7', fromCompId: 'c4017', fromPinId: 'Q3', toCompId: 'seg1', toPinId: 'D', color: '#3B82F6' },
      { id: 'w8', fromCompId: 'seg1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w9', fromCompId: 'la1', fromPinId: 'D0', toCompId: 't555', toPinId: 'OUT', color: '#A855F7' },
      { id: 'w10', fromCompId: 'la1', fromPinId: 'D1', toCompId: 'c4017', toPinId: 'Q0', color: '#00F5D4' },
      { id: 'w11', fromCompId: 'la1', fromPinId: 'D2', toCompId: 'c4017', toPinId: 'Q1', color: '#22C55E' },
      { id: 'w12', fromCompId: 'la1', fromPinId: 'D3', toCompId: 'c4017', toPinId: 'Q2', color: '#F59E0B' },
    ],
  },

  // =========================================================================
  // 3. MICROCONTROLADORES CLÁSICOS (PIC / AVR / 8051)
  // =========================================================================
  {
    id: 'ex_mcu_pic16f877a',
    category: 'classic_mcu',
    title: 'Secuencia de LEDs con PIC16F877A (Microchip)',
    subtitle: 'Montaje clásico DIP-40 a 5V con LED indicador en PORTB (RB0) y multímetro digital conectado al bus de alimentación.',
    familyBadge: 'PIC16F877A (5V)',
    components: [
      { instanceId: 'pic1', defId: 'mcu_pic16f877a', label: 'U_PIC', x: 100, y: 100, rotation: 0, params: { voltageV: 5, clockMhz: 20 } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 340, y: 110, rotation: 0, params: { resistanceOhm: 330 } },
      { instanceId: 'led1', defId: 'disp_led_red', label: 'LED_RB0', x: 510, y: 110, rotation: 0, params: { color: '#EF4444', vf: 2.0 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 640, y: 210, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'DMM_VDD', x: 340, y: 240, rotation: 0, params: { mode: 'VDC' } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'pic1', fromPinId: 'RB0', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
      { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
      { id: 'w3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w4', fromCompId: 'pic1', fromPinId: 'VSS', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w5', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'pic1', toPinId: 'VDD', color: '#EF4444' },
      { id: 'w6', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
    ],
  },
  {
    id: 'ex_mcu_avr_atmega328p',
    category: 'classic_mcu',
    title: 'Control PWM y ADC con ATmega328P (AVR)',
    subtitle: 'Potenciómetro alimentado a 5V conectado a PC0/ADC0 con salida LED en PB5/LED monitoreada por Osciloscopio Digital.',
    familyBadge: 'AVR ATmega328P (5V)',
    recommendedBoardProfile: 'arduino_uno',
    components: [
      { instanceId: 'pot1', defId: 'passive_potentiometer', label: 'POT_ADC', x: 60, y: 120, rotation: 0, params: { resistanceOhm: 10000, wiperPct: 60 } },
      { instanceId: 'avr1', defId: 'mcu_avr_atmega328p', label: 'U_AVR', x: 260, y: 90, rotation: 0, params: { voltageV: 5, clockMhz: 16 } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 490, y: 120, rotation: 0, params: { resistanceOhm: 220 } },
      { instanceId: 'led1', defId: 'disp_led_green', label: 'LED_PB5', x: 650, y: 120, rotation: 0, params: { color: '#22C55E', vf: 2.2 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 760, y: 230, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'osc1', defId: 'inst_oscilloscope_digital', label: 'DSO_AVR', x: 490, y: 250, rotation: 0, params: { vDiv: 2, msDiv: 5, triggerV: 2.0 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'avr1', fromPinId: 'VCC', toCompId: 'pot1', toPinId: 'A', color: '#EF4444' },
      { id: 'w2', fromCompId: 'pot1', fromPinId: 'B', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w3', fromCompId: 'pot1', fromPinId: 'W', toCompId: 'avr1', toPinId: 'PC0', color: '#F59E0B' },
      { id: 'w4', fromCompId: 'avr1', fromPinId: 'PB5', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
      { id: 'w5', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#22C55E' },
      { id: 'w6', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w7', fromCompId: 'avr1', fromPinId: 'PB5', toCompId: 'osc1', toPinId: 'CH1', color: '#00F5D4' },
      { id: 'w8', fromCompId: 'pot1', fromPinId: 'W', toCompId: 'osc1', toPinId: 'CH2', color: '#EC4899' },
    ],
  },
  {
    id: 'ex_mcu_8051_at89c51',
    category: 'classic_mcu',
    title: 'Puerto Paralelo P1 con Intel 8051 (AT89C51)',
    subtitle: 'Arquitectura MCS-51 con salida de puerto P1.0 hacia LED indicador y verificación instantánea con Punta Lógica.',
    familyBadge: 'Intel 8051 / AT89C51',
    components: [
      { instanceId: 'u8051', defId: 'mcu_8051_at89c51', label: 'U_8051', x: 100, y: 100, rotation: 0, params: { voltageV: 5, clockMhz: 12 } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 340, y: 110, rotation: 0, params: { resistanceOhm: 330 } },
      { instanceId: 'led1', defId: 'disp_led_yellow', label: 'LED_P1', x: 500, y: 110, rotation: 0, params: { color: '#EAB308', vf: 2.1 } },
      { instanceId: 'lp1', defId: 'inst_logic_probe', label: 'PROBE_8051', x: 350, y: 240, rotation: 0, params: {} },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 640, y: 210, rotation: 0, params: { voltageV: 0 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'u8051', fromPinId: 'P1_0', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
      { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#F59E0B' },
      { id: 'w3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w4', fromCompId: 'u8051', fromPinId: 'P1_0', toCompId: 'lp1', toPinId: 'PROBE', color: '#A855F7' },
      { id: 'w5', fromCompId: 'u8051', fromPinId: 'GND', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
    ],
  },

  // =========================================================================
  // 4. ARM & IoT (STM32 BLUE PILL / ESP8266 / ESP32)
  // =========================================================================
  {
    id: 'ex_iot_stm32_bluepill',
    category: 'arm_iot',
    title: 'Parpadeo PC13 en STM32F103C8T6 Blue Pill',
    subtitle: 'ARM Cortex-M3 a 3.3V con LED en PC13, resistencia 220Ω y Osciloscopio Digital de 2 canales.',
    familyBadge: 'STM32 Blue Pill (3.3V)',
    recommendedBoardProfile: 'stm32_bluepill',
    components: [
      { instanceId: 'stm1', defId: 'mcu_stm32_bluepill', label: 'U_STM32', x: 90, y: 100, rotation: 0, params: { voltageV: 3.3, boardId: 'stm32_bluepill' } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 330, y: 120, rotation: 0, params: { resistanceOhm: 220 } },
      { instanceId: 'led1', defId: 'disp_led_blue', label: 'LED_PC13', x: 490, y: 120, rotation: 0, params: { color: '#3B82F6', vf: 2.2 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 640, y: 210, rotation: 0, params: { voltageV: 0 } },
      { instanceId: 'osc1', defId: 'inst_oscilloscope_digital', label: 'DSO_STM', x: 330, y: 250, rotation: 0, params: { vDiv: 1, msDiv: 5, triggerV: 1.5 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'stm1', fromPinId: 'PC13', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
      { id: 'w2', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#3B82F6' },
      { id: 'w3', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w4', fromCompId: 'stm1', fromPinId: 'PC13', toCompId: 'osc1', toPinId: 'CH1', color: '#00F5D4' },
      { id: 'w5', fromCompId: 'stm1', fromPinId: 'GND', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
    ],
  },
  {
    id: 'ex_iot_esp8266_a0',
    category: 'arm_iot',
    title: 'Lectura Analógica A0 y LED D4 en ESP8266 NodeMCU v3',
    subtitle: 'Potenciómetro 3.3V hacia entrada analógica A0 + LED integrado D4 con Tester Digital midiendo tensión analógica.',
    familyBadge: 'ESP8266 NodeMCU v3',
    recommendedBoardProfile: 'esp8266_nodemcu',
    components: [
      { instanceId: 'pot1', defId: 'passive_potentiometer', label: 'POT_A0', x: 60, y: 120, rotation: 0, params: { resistanceOhm: 10000, wiperPct: 50 } },
      { instanceId: 'esp8266', defId: 'mcu_esp8266_nodemcu', label: 'U_8266', x: 260, y: 90, rotation: 0, params: { voltageV: 3.3, boardId: 'esp8266_nodemcu' } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 500, y: 120, rotation: 0, params: { resistanceOhm: 220 } },
      { instanceId: 'led1', defId: 'disp_led_blue', label: 'LED_D4', x: 660, y: 120, rotation: 0, params: { color: '#3B82F6', vf: 2.2 } },
      { instanceId: 'dmm1', defId: 'inst_multimeter_digital', label: 'DMM_A0', x: 100, y: 290, rotation: 0, params: { mode: 'VDC' } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 760, y: 230, rotation: 0, params: { voltageV: 0 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'esp8266', fromPinId: '3V3', toCompId: 'pot1', toPinId: 'A', color: '#EF4444' },
      { id: 'w2', fromCompId: 'pot1', fromPinId: 'B', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w3', fromCompId: 'pot1', fromPinId: 'W', toCompId: 'esp8266', toPinId: 'A0', color: '#F59E0B' },
      { id: 'w4', fromCompId: 'dmm1', fromPinId: 'POS', toCompId: 'pot1', toPinId: 'W', color: '#00F5D4' },
      { id: 'w5', fromCompId: 'dmm1', fromPinId: 'COM', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w6', fromCompId: 'esp8266', fromPinId: 'D4', toCompId: 'r1', toPinId: 'P1', color: '#38BDF8' },
      { id: 'w7', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#38BDF8' },
      { id: 'w8', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
    ],
  },
  {
    id: 'ex_iot_esp32_oled',
    category: 'arm_iot',
    title: 'Control Dual LED + OLED SSD1306 en ESP32 DevKit V1',
    subtitle: 'Bus I2C (D21 SDA / D22 SCL) hacia pantalla OLED 0.96", salida D2 hacia LED verde y Osciloscopio Digital conectado.',
    familyBadge: 'ESP32 + OLED I2C + DSO',
    recommendedBoardProfile: 'esp32_devkit_v1',
    components: [
      { instanceId: 'esp32', defId: 'mcu_esp32_devkit', label: 'U_ESP32', x: 80, y: 100, rotation: 0, params: { voltageV: 3.3, boardId: 'esp32_devkit_v1' } },
      { instanceId: 'oled1', defId: 'disp_oled_ssd1306', label: 'OLED1', x: 350, y: 60, rotation: 0, params: { line1: 'ESP32 MagIA IoT', line2: 'I2C 0x3C LIVE' } },
      { instanceId: 'r1', defId: 'passive_resistor', label: 'R1', x: 340, y: 200, rotation: 0, params: { resistanceOhm: 220 } },
      { instanceId: 'led1', defId: 'disp_led_green', label: 'LED_D2', x: 510, y: 200, rotation: 0, params: { color: '#22C55E', vf: 2.2 } },
      { instanceId: 'osc1', defId: 'inst_oscilloscope_digital', label: 'DSO_ESP', x: 580, y: 60, rotation: 0, params: { vDiv: 1, msDiv: 5, triggerV: 1.5 } },
      { instanceId: 'gnd1', defId: 'source_gnd', label: 'GND1', x: 670, y: 270, rotation: 0, params: { voltageV: 0 } },
    ],
    wires: [
      { id: 'w1', fromCompId: 'esp32', fromPinId: '3V3', toCompId: 'oled1', toPinId: 'VCC', color: '#EF4444' },
      { id: 'w2', fromCompId: 'esp32', fromPinId: 'GND', toCompId: 'oled1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w3', fromCompId: 'esp32', fromPinId: 'D21', toCompId: 'oled1', toPinId: 'SDA', color: '#3B82F6' },
      { id: 'w4', fromCompId: 'esp32', fromPinId: 'D22', toCompId: 'oled1', toPinId: 'SCL', color: '#A855F7' },
      { id: 'w5', fromCompId: 'esp32', fromPinId: 'D2', toCompId: 'r1', toPinId: 'P1', color: '#00F5D4' },
      { id: 'w6', fromCompId: 'r1', fromPinId: 'P2', toCompId: 'led1', toPinId: 'A', color: '#22C55E' },
      { id: 'w7', fromCompId: 'led1', fromPinId: 'K', toCompId: 'gnd1', toPinId: 'GND', color: '#1E293B' },
      { id: 'w8', fromCompId: 'esp32', fromPinId: 'D2', toCompId: 'osc1', toPinId: 'CH1', color: '#00F5D4' },
    ],
  },
];
