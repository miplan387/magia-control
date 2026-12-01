// =============================================================================
// CATÁLOGO EXTENSIBLE DE COMPONENTES ELECTRÓNICOS E INSTRUMENTOS VIRTUALES
// Soporta microcontroladores, pasivos, semiconductores, digitales TTL/CMOS,
// interruptores, LEDs/pantallas, instrumentos virtuales y librerías dinámicas
// administradas vía SystemSetting (`ide.customComponentLibraries` e
// `ide.customHardwareModules`).
// =============================================================================

export type ComponentCategory =
  | 'MCU'
  | 'PASSIVES'
  | 'SEMICONDUCTORS'
  | 'DIGITAL_IC'
  | 'SWITCHES'
  | 'DISPLAYS'
  | 'INSTRUMENTS'
  | 'SENSORS'
  | 'MOTORS'
  | 'POWER';

export type ComponentPinSide = 'left' | 'right' | 'top' | 'bottom';
export type ComponentPinType = 'power' | 'gnd' | 'digital' | 'analog' | 'signal' | 'probe';

export type ComponentSymbolType =
  | 'mcu'
  | 'resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'inductor'
  | 'battery'
  | 'dc_source'
  | 'gnd'
  | 'power_rail'
  | 'diode'
  | 'zener'
  | 'npn'
  | 'mosfet'
  | 'opamp'
  | 'gate_and'
  | 'gate_or'
  | 'gate_not'
  | 'gate_nand'
  | 'gate_nor'
  | 'gate_xor'
  | 'ic_dip'
  | 'ic_555'
  | 'button'
  | 'switch_spdt'
  | 'dip_switch'
  | 'connector'
  | 'junction'
  | 'led'
  | 'led_rgb'
  | 'seven_seg'
  | 'lcd_16x2'
  | 'glcd'
  | 'oled'
  | 'multimeter_digital'
  | 'multimeter_analog'
  | 'oscilloscope_digital'
  | 'oscilloscope_analog'
  | 'spectrum_analyzer'
  | 'signal_generator'
  | 'logic_probe'
  | 'logic_analyzer'
  | 'generic';

export type ComponentPinElectricalType =
  | 'power_in'
  | 'power_out'
  | 'input'
  | 'output'
  | 'bidirectional'
  | 'passive';

export interface ComponentPinDef {
  id: string;
  label: string;
  side: ComponentPinSide;
  type: ComponentPinType;
  electricalType?: ComponentPinElectricalType;
}

export interface CustomPcbFootprintSpec {
  layout: 'dil' | 'single_row' | 'quad';
  pitchMm: number;
  rowSpacingMm: number;
  bodyWidthMm: number;
  bodyHeightMm: number;
  bodyDepthMm?: number;
}

export interface ElectronicComponentDef {
  id: string;
  name: string;
  shortLabel: string;
  refPrefix?: string;
  category: ComponentCategory;
  libraryName: string;
  symbolType: ComponentSymbolType;
  description: string;
  width: number;
  height: number;
  accentColor: string;
  pcbFootprint?: CustomPcbFootprintSpec;
  pins: ComponentPinDef[];
  defaultParams: Record<string, string | number | boolean>;
  datasheetUrl?: string;
  tags?: string[];
  isCustom?: boolean;
}

export interface ComponentLabelOffset {
  dx: number;
  dy: number;
}

export interface ComponentLabelMeta {
  customValue?: string;
  customName?: string;
  refOffset?: ComponentLabelOffset;
  valueOffset?: ComponentLabelOffset;
  nameOffset?: ComponentLabelOffset;
  showReference?: boolean;
  showValue?: boolean;
  showName?: boolean;
}

export interface PlacedComponent {
  instanceId: string;
  defId: string;
  label: string;
  x: number;
  y: number;
  rotation: 0 | 90 | 180 | 270;
  params: Record<string, string | number | boolean>;
  labelMeta?: ComponentLabelMeta;
}

export interface CircuitWire {
  id: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  color: string;
  routeOffset?: number;
}

export interface HybridSchematicData {
  version: 'magia-hybrid-v1';
  boardProfileId?: string;
  components: PlacedComponent[];
  wires: CircuitWire[];
  updatedAt?: string;
}

export const COMPONENT_CATEGORY_META: Record<
  ComponentCategory,
  { label: string; shortLabel: string; color: string }
> = {
  MCU: { label: 'Microcontroladores', shortLabel: 'MCUs', color: '#00F5D4' },
  PASSIVES: { label: 'Pasivos y Fuentes', shortLabel: 'Pasivos', color: '#F59E0B' },
  SEMICONDUCTORS: { label: 'Semiconductores y Analógicos', shortLabel: 'Semis/OpAmp', color: '#A855F7' },
  DIGITAL_IC: { label: 'Digitales (TTL 74xx / CMOS 40xx)', shortLabel: 'TTL/CMOS', color: '#38BDF8' },
  SWITCHES: { label: 'Interruptores y Conectores', shortLabel: 'Switches', color: '#22C55E' },
  DISPLAYS: { label: 'LEDs y Pantallas', shortLabel: 'LEDs/Pantallas', color: '#EC4899' },
  INSTRUMENTS: { label: 'Instrumentos Virtuales', shortLabel: 'Instrumentos', color: '#FACC15' },
  SENSORS: { label: 'Sensores y Módulos', shortLabel: 'Sensores', color: '#14B8A6' },
  MOTORS: { label: 'Motores y Actuadores', shortLabel: 'Motores', color: '#FB7185' },
  POWER: { label: 'Power (GND / VCC)', shortLabel: 'Power', color: '#F97316' },
};

export const WIRE_COLOR_PALETTE: Array<{ name: string; hex: string }> = [
  { name: 'VCC Rojo', hex: '#EF4444' },
  { name: 'GND Negro', hex: '#1E293B' },
  { name: 'Señal Cian', hex: '#00F5D4' },
  { name: 'PWM Ámbar', hex: '#F59E0B' },
  { name: 'I2C/SPI Azul', hex: '#3B82F6' },
  { name: 'Digital Verde', hex: '#22C55E' },
  { name: 'Analógico Magenta', hex: '#EC4899' },
  { name: 'Reloj Violeta', hex: '#A855F7' },
];

export const BUILTIN_ELECTRONIC_COMPONENTS: ElectronicComponentDef[] = [
  // =========================================================================
  // 1. MICROCONTROLADORES
  // =========================================================================
  {
    id: 'mcu_esp32_devkit',
    name: 'ESP32 DevKit V1 (30 Pines)',
    shortLabel: 'ESP32 DevKit V1',
    refPrefix: 'U',
    category: 'MCU',
    libraryName: 'MagIA Core MCU',
    symbolType: 'mcu',
    description: 'DOIT ESP32 DevKit V1 real de 30 pines (15×2, paso 2.54 mm): dual-core Wi-Fi + BLE 3.3V, ADC 12 bits, DAC, UART0/UART2, SPI e I2C.',
    width: 180,
    height: 320,
    accentColor: '#00F5D4',
    defaultParams: { voltageV: 3.3, boardId: 'esp32_devkit_v1' },
    tags: ['esp32', 'devkit', '30p', 'wifi', 'ble', 'mcu', '3.3v'],
    pins: [
      // Columna izquierda (15 pines reales, de arriba hacia abajo)
      { id: 'EN', label: 'EN', side: 'left', type: 'digital', electricalType: 'input' },
      { id: 'VP', label: 'VP/IO36', side: 'left', type: 'analog', electricalType: 'input' },
      { id: 'VN', label: 'VN/IO39', side: 'left', type: 'analog', electricalType: 'input' },
      { id: 'D34', label: 'D34', side: 'left', type: 'analog', electricalType: 'input' },
      { id: 'D35', label: 'D35', side: 'left', type: 'analog', electricalType: 'input' },
      { id: 'D32', label: 'D32', side: 'left', type: 'analog', electricalType: 'bidirectional' },
      { id: 'D33', label: 'D33', side: 'left', type: 'analog', electricalType: 'bidirectional' },
      { id: 'D25', label: 'D25/DAC', side: 'left', type: 'analog', electricalType: 'bidirectional' },
      { id: 'D26', label: 'D26/DAC', side: 'left', type: 'analog', electricalType: 'bidirectional' },
      { id: 'D27', label: 'D27', side: 'left', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D14', label: 'D14', side: 'left', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D12', label: 'D12', side: 'left', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D13', label: 'D13', side: 'left', type: 'digital', electricalType: 'bidirectional' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd', electricalType: 'power_in' },
      { id: 'VIN', label: 'VIN', side: 'left', type: 'power', electricalType: 'power_in' },
      // Columna derecha (15 pines reales, de arriba hacia abajo)
      { id: 'D23', label: 'D23', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D22', label: 'D22/SCL', side: 'right', type: 'signal', electricalType: 'bidirectional' },
      { id: 'TX0', label: 'TX0/IO1', side: 'right', type: 'signal', electricalType: 'bidirectional' },
      { id: 'RX0', label: 'RX0/IO3', side: 'right', type: 'signal', electricalType: 'bidirectional' },
      { id: 'D21', label: 'D21/SDA', side: 'right', type: 'signal', electricalType: 'bidirectional' },
      { id: 'D19', label: 'D19', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D18', label: 'D18', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D5', label: 'D5', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'TX2', label: 'TX2/IO17', side: 'right', type: 'signal', electricalType: 'bidirectional' },
      { id: 'RX2', label: 'RX2/IO16', side: 'right', type: 'signal', electricalType: 'bidirectional' },
      { id: 'D4', label: 'D4', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D2', label: 'D2/LED', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'D15', label: 'D15', side: 'right', type: 'digital', electricalType: 'bidirectional' },
      { id: 'GND2', label: 'GND', side: 'right', type: 'gnd', electricalType: 'power_in' },
      { id: '3V3', label: '3V3', side: 'right', type: 'power', electricalType: 'power_out' },
    ],
  },
  {
    id: 'mcu_esp32_s3',
    name: 'ESP32-S3 DevKitC',
    shortLabel: 'ESP32-S3',
    category: 'MCU',
    libraryName: 'MagIA Core MCU',
    symbolType: 'mcu',
    description: 'ESP32-S3 con aceleración vectorial IA, USB-OTG nativo y lógica 3.3V.',
    width: 170,
    height: 150,
    accentColor: '#38BDF8',
    defaultParams: { voltageV: 3.3, boardId: 'esp32_devkit_v1' },
    tags: ['esp32-s3', 'usb', 'wifi', 'ble', 'mcu'],
    pins: [
      { id: '3V3', label: '3V3', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'IO1', label: 'IO1/ADC', side: 'left', type: 'analog' },
      { id: 'IO2', label: 'IO2', side: 'left', type: 'digital' },
      { id: 'IO4', label: 'IO4', side: 'left', type: 'digital' },
      { id: 'IO5', label: 'IO5', side: 'left', type: 'digital' },
      { id: '5V', label: '5V', side: 'right', type: 'power' },
      { id: 'IO8', label: 'IO8/SDA', side: 'right', type: 'signal' },
      { id: 'IO9', label: 'IO9/SCL', side: 'right', type: 'signal' },
      { id: 'IO14', label: 'IO14', side: 'right', type: 'digital' },
      { id: 'IO21', label: 'IO21', side: 'right', type: 'digital' },
      { id: 'IO48', label: 'IO48/RGB', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'mcu_esp8266_nodemcu',
    name: 'ESP8266 NodeMCU v3',
    shortLabel: 'NodeMCU 8266',
    category: 'MCU',
    libraryName: 'MagIA Core MCU',
    symbolType: 'mcu',
    description: 'ESP8266 Wi-Fi 3.3V con LED azul integrado en D4 (GPIO2 activo en bajo) y A0.',
    width: 170,
    height: 150,
    accentColor: '#0EA5E9',
    defaultParams: { voltageV: 3.3, boardId: 'esp8266_nodemcu' },
    tags: ['esp8266', 'nodemcu', 'wifi', 'd4', 'mcu'],
    pins: [
      { id: '3V3', label: '3V3', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'A0', label: 'A0', side: 'left', type: 'analog' },
      { id: 'D0', label: 'D0/16', side: 'left', type: 'digital' },
      { id: 'D1', label: 'D1/SCL', side: 'left', type: 'signal' },
      { id: 'D2', label: 'D2/SDA', side: 'left', type: 'signal' },
      { id: 'VIN', label: 'VIN 5V', side: 'right', type: 'power' },
      { id: 'D4', label: 'D4/LED', side: 'right', type: 'digital' },
      { id: 'D5', label: 'D5/14', side: 'right', type: 'digital' },
      { id: 'D6', label: 'D6/12', side: 'right', type: 'digital' },
      { id: 'D7', label: 'D7/13', side: 'right', type: 'digital' },
      { id: 'D8', label: 'D8/15', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'mcu_arduino_uno',
    name: 'Arduino UNO R3',
    shortLabel: 'Arduino UNO',
    category: 'MCU',
    libraryName: 'MagIA Core MCU',
    symbolType: 'mcu',
    description: 'ATmega328P clásico de 5V con 14 pines digitales (6 PWM) y 6 entradas analógicas.',
    width: 170,
    height: 150,
    accentColor: '#0284C7',
    defaultParams: { voltageV: 5, boardId: 'arduino_uno' },
    tags: ['arduino', 'uno', 'atmega328p', '5v', 'mcu'],
    pins: [
      { id: '5V', label: '5V', side: 'left', type: 'power' },
      { id: '3V3', label: '3.3V', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'A0', label: 'A0', side: 'left', type: 'analog' },
      { id: 'A4', label: 'A4/SDA', side: 'left', type: 'signal' },
      { id: 'A5', label: 'A5/SCL', side: 'left', type: 'signal' },
      { id: 'D2', label: 'D2', side: 'right', type: 'digital' },
      { id: 'D3', label: 'D3~', side: 'right', type: 'digital' },
      { id: 'D5', label: 'D5~', side: 'right', type: 'digital' },
      { id: 'D9', label: 'D9~', side: 'right', type: 'digital' },
      { id: 'D10', label: 'D10~', side: 'right', type: 'digital' },
      { id: 'D13', label: 'D13/LED', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'mcu_stm32_bluepill',
    name: 'STM32F103C8T6 (Blue Pill)',
    shortLabel: 'STM32 BluePill',
    category: 'MCU',
    libraryName: 'MagIA Core MCU',
    symbolType: 'mcu',
    description: 'ARM Cortex-M3 a 72 MHz, lógica 3.3V, LED integrado PC13 y periféricos SPI/I2C/UART.',
    width: 170,
    height: 150,
    accentColor: '#2563EB',
    defaultParams: { voltageV: 3.3, boardId: 'stm32_bluepill' },
    tags: ['stm32', 'arm', 'bluepill', 'cortex', 'mcu'],
    pins: [
      { id: '3V3', label: '3V3', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'PA0', label: 'PA0/ADC', side: 'left', type: 'analog' },
      { id: 'PA1', label: 'PA1/PWM', side: 'left', type: 'digital' },
      { id: 'PA2', label: 'PA2/TX', side: 'left', type: 'signal' },
      { id: 'PA3', label: 'PA3/RX', side: 'left', type: 'signal' },
      { id: '5V', label: '5V', side: 'right', type: 'power' },
      { id: 'PC13', label: 'PC13/LED', side: 'right', type: 'digital' },
      { id: 'PB6', label: 'PB6/SCL', side: 'right', type: 'signal' },
      { id: 'PB7', label: 'PB7/SDA', side: 'right', type: 'signal' },
      { id: 'PB8', label: 'PB8', side: 'right', type: 'digital' },
      { id: 'PB9', label: 'PB9', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'mcu_pic16f877a',
    name: 'PIC16F877A (DIP-40)',
    shortLabel: 'PIC16F877A',
    category: 'MCU',
    libraryName: 'Microchip PIC Core',
    symbolType: 'mcu',
    description: 'Microcontrolador Microchip 8-bit clásico 5V con puertos PORTA/PORTB/PORTC, ADC 10-bit y PWM.',
    width: 168,
    height: 150,
    accentColor: '#E11D48',
    defaultParams: { voltageV: 5, clockMhz: 20 },
    tags: ['pic', 'pic16f877a', 'microchip', 'dip40', 'mcu'],
    pins: [
      { id: 'VDD', label: 'VDD +5V', side: 'left', type: 'power' },
      { id: 'VSS', label: 'VSS GND', side: 'left', type: 'gnd' },
      { id: 'MCLR', label: 'MCLR', side: 'left', type: 'signal' },
      { id: 'RA0', label: 'RA0/AN0', side: 'left', type: 'analog' },
      { id: 'RA1', label: 'RA1/AN1', side: 'left', type: 'analog' },
      { id: 'RC2', label: 'RC2/PWM', side: 'left', type: 'digital' },
      { id: 'RB0', label: 'RB0/INT', side: 'right', type: 'digital' },
      { id: 'RB1', label: 'RB1', side: 'right', type: 'digital' },
      { id: 'RB2', label: 'RB2', side: 'right', type: 'digital' },
      { id: 'RB3', label: 'RB3', side: 'right', type: 'digital' },
      { id: 'RC6', label: 'RC6/TX', side: 'right', type: 'signal' },
      { id: 'RC7', label: 'RC7/RX', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'mcu_pic16f84a',
    name: 'PIC16F84A (DIP-18)',
    shortLabel: 'PIC16F84A',
    category: 'MCU',
    libraryName: 'Microchip PIC Core',
    symbolType: 'mcu',
    description: 'Microcontrolador didáctico Microchip 8-bit 5V con 13 líneas I/O (PORTA y PORTB).',
    width: 156,
    height: 132,
    accentColor: '#F43F5E',
    defaultParams: { voltageV: 5, clockMhz: 4 },
    tags: ['pic', 'pic16f84a', 'microchip', 'dip18', 'mcu'],
    pins: [
      { id: 'VDD', label: 'VDD +5V', side: 'left', type: 'power' },
      { id: 'VSS', label: 'VSS GND', side: 'left', type: 'gnd' },
      { id: 'RA0', label: 'RA0', side: 'left', type: 'digital' },
      { id: 'RA1', label: 'RA1', side: 'left', type: 'digital' },
      { id: 'RA2', label: 'RA2', side: 'left', type: 'digital' },
      { id: 'RB0', label: 'RB0/INT', side: 'right', type: 'digital' },
      { id: 'RB1', label: 'RB1', side: 'right', type: 'digital' },
      { id: 'RB2', label: 'RB2', side: 'right', type: 'digital' },
      { id: 'RB3', label: 'RB3', side: 'right', type: 'digital' },
      { id: 'RB4', label: 'RB4', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'mcu_avr_atmega328p',
    name: 'ATmega328P (AVR DIP-28)',
    shortLabel: 'ATmega328P AVR',
    category: 'MCU',
    libraryName: 'Microchip AVR Core',
    symbolType: 'mcu',
    description: 'Microcontrolador AVR RISC 8-bit 5V (16 MHz) con PWM OC0A/OC1A, ADC PC0–PC5 y UART.',
    width: 168,
    height: 146,
    accentColor: '#0EA5E9',
    defaultParams: { voltageV: 5, clockMhz: 16 },
    tags: ['avr', 'atmega328p', 'dip28', 'pwm', 'adc', 'mcu'],
    pins: [
      { id: 'VCC', label: 'VCC +5V', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'PC0', label: 'PC0/ADC0', side: 'left', type: 'analog' },
      { id: 'PC1', label: 'PC1/ADC1', side: 'left', type: 'analog' },
      { id: 'PD0', label: 'PD0/RX', side: 'left', type: 'signal' },
      { id: 'PD1', label: 'PD1/TX', side: 'left', type: 'signal' },
      { id: 'PB1', label: 'PB1/PWM', side: 'right', type: 'digital' },
      { id: 'PB2', label: 'PB2/PWM', side: 'right', type: 'digital' },
      { id: 'PB5', label: 'PB5/LED', side: 'right', type: 'digital' },
      { id: 'PD5', label: 'PD5/PWM', side: 'right', type: 'digital' },
      { id: 'PD6', label: 'PD6/PWM', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'mcu_8051_at89c51',
    name: 'Intel 8051 / AT89C51 (DIP-40)',
    shortLabel: '8051 AT89C51',
    category: 'MCU',
    libraryName: 'MCS-51 Classic Core',
    symbolType: 'mcu',
    description: 'Microcontrolador clásico arquitectura MCS-51 5V con puertos paralelos P0, P1, P2 y P3.',
    width: 168,
    height: 150,
    accentColor: '#F59E0B',
    defaultParams: { voltageV: 5, clockMhz: 12 },
    tags: ['8051', 'at89c51', 'at89s52', 'mcs51', 'intel', 'dip40', 'mcu'],
    pins: [
      { id: 'VCC', label: 'VCC +5V', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'RST', label: 'RST', side: 'left', type: 'signal' },
      { id: 'P0_0', label: 'P0.0', side: 'left', type: 'digital' },
      { id: 'P0_1', label: 'P0.1', side: 'left', type: 'digital' },
      { id: 'P3_0', label: 'P3.0/RXD', side: 'left', type: 'signal' },
      { id: 'P1_0', label: 'P1.0/LED', side: 'right', type: 'digital' },
      { id: 'P1_1', label: 'P1.1', side: 'right', type: 'digital' },
      { id: 'P1_2', label: 'P1.2', side: 'right', type: 'digital' },
      { id: 'P1_3', label: 'P1.3', side: 'right', type: 'digital' },
      { id: 'P2_0', label: 'P2.0', side: 'right', type: 'digital' },
      { id: 'P3_1', label: 'P3.1/TXD', side: 'right', type: 'signal' },
    ],
  },

  // =========================================================================
  // 2. PASIVOS Y FUENTES
  // =========================================================================
  {
    id: 'passive_resistor',
    name: 'Resistencia',
    shortLabel: 'Resistencia',
    category: 'PASSIVES',
    libraryName: 'MagIA Pasivos',
    symbolType: 'resistor',
    description: 'Resistor de película metálica/carbón con valor configurable en Ohmios (Ω).',
    width: 112,
    height: 52,
    accentColor: '#F59E0B',
    defaultParams: { resistanceOhm: 330, powerW: 0.25 },
    tags: ['resistor', 'resistencia', 'ohm', 'divisor'],
    pins: [
      { id: 'P1', label: '1', side: 'left', type: 'signal' },
      { id: 'P2', label: '2', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'passive_potentiometer',
    name: 'Potenciómetro (Deslizable)',
    shortLabel: 'Potenciómetro',
    category: 'PASSIVES',
    libraryName: 'MagIA Pasivos',
    symbolType: 'potentiometer',
    description: 'Divisor resistivo variable interactivo (0% a 100%) para pruebas analógicas y ADC.',
    width: 116,
    height: 76,
    accentColor: '#FB923C',
    defaultParams: { resistanceOhm: 10000, wiperPct: 50 },
    tags: ['potenciometro', 'trimpot', 'divisor', 'analogico'],
    pins: [
      { id: 'A', label: 'VCC/1', side: 'left', type: 'signal' },
      { id: 'B', label: 'GND/3', side: 'right', type: 'signal' },
      { id: 'W', label: 'WIPER', side: 'bottom', type: 'analog' },
    ],
  },
  {
    id: 'passive_cap_ceramic',
    name: 'Capacitor Cerámico',
    shortLabel: 'Cap. Cerámico',
    category: 'PASSIVES',
    libraryName: 'MagIA Pasivos',
    symbolType: 'capacitor',
    description: 'Condensador cerámico no polarizado para desacoplo y filtrado de alta frecuencia.',
    width: 104,
    height: 54,
    accentColor: '#FBBF24',
    defaultParams: { capacitanceUf: 0.1, polarized: false },
    tags: ['capacitor', 'condensador', 'ceramico', 'filtro'],
    pins: [
      { id: 'P1', label: '1', side: 'left', type: 'signal' },
      { id: 'P2', label: '2', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'passive_cap_electrolytic',
    name: 'Capacitor Electrolítico',
    shortLabel: 'Cap. Electr.',
    category: 'PASSIVES',
    libraryName: 'MagIA Pasivos',
    symbolType: 'capacitor',
    description: 'Condensador electrolítico polarizado de alta capacidad para filtrado de fuentes y temporizadores.',
    width: 110,
    height: 58,
    accentColor: '#38BDF8',
    defaultParams: { capacitanceUf: 100, polarized: true },
    tags: ['capacitor', 'electrolitico', 'polarizado', 'rc'],
    pins: [
      { id: 'POS', label: '+', side: 'left', type: 'signal' },
      { id: 'NEG', label: '-', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'passive_inductor',
    name: 'Inductor / Bobina',
    shortLabel: 'Inductor',
    category: 'PASSIVES',
    libraryName: 'MagIA Pasivos',
    symbolType: 'inductor',
    description: 'Bobina inductiva para filtros LC, convertidores DC-DC y experimentos electromagnéticos.',
    width: 112,
    height: 54,
    accentColor: '#D97706',
    defaultParams: { inductanceMh: 10 },
    tags: ['inductor', 'bobina', 'lc', 'rlc'],
    pins: [
      { id: 'P1', label: 'L1', side: 'left', type: 'signal' },
      { id: 'P2', label: 'L2', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'source_battery',
    name: 'Batería (1.5V / 3.7V / 9V)',
    shortLabel: 'Batería DC',
    category: 'PASSIVES',
    libraryName: 'MagIA Energía',
    symbolType: 'battery',
    description: 'Batería seleccionable de 1.5V (AA), 3.7V (Li-Ion 18650) o 9V para alimentación portátil.',
    width: 112,
    height: 64,
    accentColor: '#EF4444',
    defaultParams: { voltageV: 9 },
    tags: ['bateria', 'pila', '1.5v', '3.7v', '9v', 'fuente'],
    pins: [
      { id: 'POS', label: '+V', side: 'right', type: 'power' },
      { id: 'NEG', label: '-GND', side: 'left', type: 'gnd' },
    ],
  },
  {
    id: 'source_dc',
    name: 'Fuente DC (3.3V / 5V / 12V)',
    shortLabel: 'Fuente DC',
    category: 'PASSIVES',
    libraryName: 'MagIA Energía',
    symbolType: 'dc_source',
    description: 'Fuente regulada de laboratorio configurable (3.3V, 5V, 12V o voltaje personalizado).',
    width: 118,
    height: 66,
    accentColor: '#F97316',
    defaultParams: { voltageV: 5 },
    tags: ['fuente', 'vcc', '3.3v', '5v', '12v', 'alimentacion'],
    pins: [
      { id: 'VOUT', label: 'V+', side: 'right', type: 'power' },
      { id: 'GND', label: '0V', side: 'left', type: 'gnd' },
    ],
  },
  // =========================================================================
  // 2b. LIBRERÍA DEDICADA "POWER" (SÍMBOLOS GLOBALES DE ALIMENTACIÓN KiCad)
  // =========================================================================
  {
    id: 'source_gnd',
    name: 'GND (Tierra / Masa 0V)',
    shortLabel: 'GND',
    category: 'POWER',
    libraryName: 'power',
    symbolType: 'gnd',
    description: 'Referencia global de masa 0 V (power:GND). Todos los GND del plano se conectan automáticamente a la misma red.',
    width: 76,
    height: 54,
    accentColor: '#94A3B8',
    defaultParams: { voltageV: 0, powerNet: 'GND' },
    tags: ['power', 'gnd', 'tierra', 'masa', '0v'],
    pins: [{ id: 'GND', label: 'GND', side: 'top', type: 'gnd' }],
  },
  {
    id: 'power_vcc',
    name: 'VCC (Alimentación Positiva)',
    shortLabel: 'VCC',
    category: 'POWER',
    libraryName: 'power',
    symbolType: 'power_rail',
    description: 'Puerto global de alimentación positiva VCC (5.0V por defecto, editable en Propiedades · power:VCC).',
    width: 76,
    height: 54,
    accentColor: '#EF4444',
    defaultParams: { voltageV: 5, powerNet: 'VCC' },
    tags: ['power', 'vcc', 'alimentacion', '5v', 'bus'],
    pins: [{ id: 'VCC', label: 'VCC', side: 'bottom', type: 'power' }],
  },
  {
    id: 'power_3v3',
    name: '+3.3V (Bus Regulado 3.3V)',
    shortLabel: '+3.3V',
    category: 'POWER',
    libraryName: 'power',
    symbolType: 'power_rail',
    description: 'Puerto global de alimentación regulada +3.3V (power:+3V3) ideal para ESP32, ESP8266 y STM32.',
    width: 76,
    height: 54,
    accentColor: '#F59E0B',
    defaultParams: { voltageV: 3.3, powerNet: '+3V3' },
    tags: ['power', '3.3v', '+3.3v', '+3v3', 'vcc', 'esp32'],
    pins: [{ id: 'VCC', label: '+3.3V', side: 'bottom', type: 'power' }],
  },
  {
    id: 'power_5v',
    name: '+5V (Bus Regulado 5V)',
    shortLabel: '+5V',
    category: 'POWER',
    libraryName: 'power',
    symbolType: 'power_rail',
    description: 'Puerto global de alimentación regulada +5V (power:+5V) ideal para Arduino, PIC, AVR y TTL 74HC.',
    width: 76,
    height: 54,
    accentColor: '#F97316',
    defaultParams: { voltageV: 5, powerNet: '+5V' },
    tags: ['power', '5v', '+5v', 'vcc', 'arduino', 'ttl'],
    pins: [{ id: 'VCC', label: '+5V', side: 'bottom', type: 'power' }],
  },
  {
    id: 'power_12v',
    name: '+12V (Bus de Potencia 12V)',
    shortLabel: '+12V',
    category: 'POWER',
    libraryName: 'power',
    symbolType: 'power_rail',
    description: 'Puerto global de alimentación de potencia +12V (power:+12V) para motores, relés y etapas analógicas.',
    width: 76,
    height: 54,
    accentColor: '#DC2626',
    defaultParams: { voltageV: 12, powerNet: '+12V' },
    tags: ['power', '12v', '+12v', 'potencia', 'vcc'],
    pins: [{ id: 'VCC', label: '+12V', side: 'bottom', type: 'power' }],
  },

  // =========================================================================
  // 3. SEMICONDUCTORES Y ANALÓGICOS
  // =========================================================================
  {
    id: 'semi_diode_1n4007',
    name: 'Diodo 1N4007',
    shortLabel: '1N4007',
    category: 'SEMICONDUCTORS',
    libraryName: 'MagIA Semiconductores',
    symbolType: 'diode',
    description: 'Diodo rectificador de silicio (Vf ≈ 0.7V, 1A / 1000V) para rectificación y protección flyback.',
    width: 108,
    height: 52,
    accentColor: '#A855F7',
    defaultParams: { vf: 0.7 },
    tags: ['diodo', '1n4007', 'rectificador', 'silicio'],
    pins: [
      { id: 'A', label: 'A (+)', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (-)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'semi_zener',
    name: 'Diodo Zener',
    shortLabel: 'Zener 5.1V',
    category: 'SEMICONDUCTORS',
    libraryName: 'MagIA Semiconductores',
    symbolType: 'zener',
    description: 'Diodo Zener regulador de tensión inversa configurable (por defecto Vz = 5.1V).',
    width: 108,
    height: 52,
    accentColor: '#C084FC',
    defaultParams: { vz: 5.1, vf: 0.7 },
    tags: ['zener', 'diodo', 'regulador', 'voltaje'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (Vz)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'semi_npn_2n2222',
    name: 'Transistor NPN 2N2222',
    shortLabel: 'NPN 2N2222',
    category: 'SEMICONDUCTORS',
    libraryName: 'MagIA Semiconductores',
    symbolType: 'npn',
    description: 'Transistor bipolar NPN de propósito general para conmutación de cargas y amplificación.',
    width: 112,
    height: 76,
    accentColor: '#A855F7',
    defaultParams: { hfe: 150, vbe: 0.7 },
    tags: ['transistor', 'npn', '2n2222', 'bjt', 'interruptor'],
    pins: [
      { id: 'B', label: 'B', side: 'left', type: 'signal' },
      { id: 'C', label: 'C', side: 'right', type: 'signal' },
      { id: 'E', label: 'E', side: 'bottom', type: 'signal' },
    ],
  },
  {
    id: 'semi_mosfet_irfz44n',
    name: 'MOSFET IRFZ44N',
    shortLabel: 'IRFZ44N',
    category: 'SEMICONDUCTORS',
    libraryName: 'MagIA Semiconductores',
    symbolType: 'mosfet',
    description: 'MOSFET de potencia canal N (55V, 49A, baja Rds(on)) ideal para control PWM de motores y LEDs.',
    width: 116,
    height: 76,
    accentColor: '#9333EA',
    defaultParams: { vgsTh: 2.5 },
    tags: ['mosfet', 'irfz44n', 'potencia', 'pwm', 'canal n'],
    pins: [
      { id: 'G', label: 'G', side: 'left', type: 'signal' },
      { id: 'D', label: 'D', side: 'right', type: 'signal' },
      { id: 'S', label: 'S', side: 'bottom', type: 'signal' },
    ],
  },
  {
    id: 'analog_opamp_lm741',
    name: 'Amplificador Operacional LM741',
    shortLabel: 'Op-Amp LM741',
    category: 'SEMICONDUCTORS',
    libraryName: 'MagIA Analógicos',
    symbolType: 'opamp',
    description: 'Amplificador operacional clásico configurable como comparador, seguidor o amplificador.',
    width: 126,
    height: 82,
    accentColor: '#E879F9',
    defaultParams: { mode: 'comparator', gain: 10, vcc: 9 },
    tags: ['opamp', 'lm741', 'amplificador', 'comparador', 'analogico'],
    pins: [
      { id: 'IN_P', label: 'IN+', side: 'left', type: 'analog' },
      { id: 'IN_N', label: 'IN-', side: 'left', type: 'analog' },
      { id: 'VCC', label: 'V+', side: 'top', type: 'power' },
      { id: 'VEE', label: 'V-', side: 'bottom', type: 'gnd' },
      { id: 'OUT', label: 'OUT', side: 'right', type: 'analog' },
    ],
  },
  {
    id: 'analog_opamp_lm358',
    name: 'Op-Amp Dual LM358',
    shortLabel: 'Dual LM358',
    category: 'SEMICONDUCTORS',
    libraryName: 'MagIA Analógicos',
    symbolType: 'opamp',
    description: 'Amplificador operacional doble de fuente simple (3V–32V) ideal para acondicionamiento de sensores.',
    width: 134,
    height: 92,
    accentColor: '#D946EF',
    defaultParams: { mode: 'comparator', gain: 5, vcc: 5 },
    tags: ['opamp', 'lm358', 'dual', 'sensor', 'analogico'],
    pins: [
      { id: 'IN1_P', label: '1+', side: 'left', type: 'analog' },
      { id: 'IN1_N', label: '1-', side: 'left', type: 'analog' },
      { id: 'IN2_P', label: '2+', side: 'left', type: 'analog' },
      { id: 'IN2_N', label: '2-', side: 'left', type: 'analog' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
      { id: 'OUT1', label: 'OUT1', side: 'right', type: 'analog' },
      { id: 'OUT2', label: 'OUT2', side: 'right', type: 'analog' },
    ],
  },

  // =========================================================================
  // 4. DIGITALES (TTL 74xx / CMOS 40xx)
  // =========================================================================
  {
    id: 'ic_74hc08',
    name: '74HC08 (Compuerta AND)',
    shortLabel: '74HC08 AND',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'gate_and',
    description: 'Compuerta lógica AND de 2 entradas (Y = A · B). Salida HIGH solo cuando A=1 y B=1.',
    width: 120,
    height: 70,
    accentColor: '#38BDF8',
    defaultParams: { logicV: 5 },
    tags: ['74hc08', 'and', 'ttl', 'compuerta', 'digital'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'Y', label: 'Y', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_74hc32',
    name: '74HC32 (Compuerta OR)',
    shortLabel: '74HC32 OR',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'gate_or',
    description: 'Compuerta lógica OR de 2 entradas (Y = A + B). Salida HIGH si A=1 o B=1.',
    width: 120,
    height: 70,
    accentColor: '#38BDF8',
    defaultParams: { logicV: 5 },
    tags: ['74hc32', 'or', 'ttl', 'compuerta', 'digital'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'Y', label: 'Y', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_74hc04',
    name: '74HC04 (Inversor NOT)',
    shortLabel: '74HC04 NOT',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'gate_not',
    description: 'Inversor lógico (Y = ¬A). Invierte el nivel lógico de la entrada.',
    width: 114,
    height: 66,
    accentColor: '#38BDF8',
    defaultParams: { logicV: 5 },
    tags: ['74hc04', 'not', 'inversor', 'ttl', 'compuerta'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'Y', label: 'Y', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_74hc00',
    name: '74HC00 (Compuerta NAND)',
    shortLabel: '74HC00 NAND',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'gate_nand',
    description: 'Compuerta universal NAND de 2 entradas (Y = ¬(A · B)).',
    width: 120,
    height: 70,
    accentColor: '#0EA5E9',
    defaultParams: { logicV: 5 },
    tags: ['74hc00', 'nand', 'ttl', 'compuerta'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'Y', label: 'Y', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_74hc02',
    name: '74HC02 (Compuerta NOR)',
    shortLabel: '74HC02 NOR',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'gate_nor',
    description: 'Compuerta universal NOR de 2 entradas (Y = ¬(A + B)).',
    width: 120,
    height: 70,
    accentColor: '#0EA5E9',
    defaultParams: { logicV: 5 },
    tags: ['74hc02', 'nor', 'ttl', 'compuerta'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'Y', label: 'Y', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_74hc86',
    name: '74HC86 (Compuerta XOR)',
    shortLabel: '74HC86 XOR',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'gate_xor',
    description: 'Compuerta OR Exclusiva (Y = A ⊕ B). Salida HIGH cuando A y B son distintos.',
    width: 120,
    height: 70,
    accentColor: '#06B6D4',
    defaultParams: { logicV: 5 },
    tags: ['74hc86', 'xor', 'ttl', 'compuerta', 'sumador'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'Y', label: 'Y', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_74hc74',
    name: 'Flip-Flop D 74HC74',
    shortLabel: '74HC74 FF-D',
    category: 'DIGITAL_IC',
    libraryName: 'TTL 74HC Series',
    symbolType: 'ic_dip',
    description: 'Biestable tipo D disparado por flanco positivo de reloj (CLK) con salida Q y Q̄.',
    width: 132,
    height: 86,
    accentColor: '#0284C7',
    defaultParams: { logicV: 5, qState: 0 },
    tags: ['74hc74', 'flip-flop', 'biestable', 'secuencial', 'clock'],
    pins: [
      { id: 'D', label: 'D', side: 'left', type: 'digital' },
      { id: 'CLK', label: 'CLK', side: 'left', type: 'signal' },
      { id: 'RST', label: 'RST', side: 'left', type: 'digital' },
      { id: 'Q', label: 'Q', side: 'right', type: 'digital' },
      { id: 'QN', label: 'Q̄', side: 'right', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'ic_cd4017',
    name: 'Contador CD4017 (Década)',
    shortLabel: 'CD4017',
    category: 'DIGITAL_IC',
    libraryName: 'CMOS 4000 Series',
    symbolType: 'ic_dip',
    description: 'Contador secuencial de décadas CMOS (avanza Q0→Q3 en cada pulso de reloj CLK).',
    width: 138,
    height: 102,
    accentColor: '#0EA5E9',
    defaultParams: { logicV: 5, count: 0 },
    tags: ['cd4017', 'contador', 'cmos', 'secuencial', 'luces'],
    pins: [
      { id: 'CLK', label: 'CLK', side: 'left', type: 'signal' },
      { id: 'RST', label: 'RST', side: 'left', type: 'digital' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
      { id: 'Q0', label: 'Q0', side: 'right', type: 'digital' },
      { id: 'Q1', label: 'Q1', side: 'right', type: 'digital' },
      { id: 'Q2', label: 'Q2', side: 'right', type: 'digital' },
      { id: 'Q3', label: 'Q3', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'ic_ne555',
    name: 'Temporizador NE555',
    shortLabel: 'NE555 Timer',
    category: 'DIGITAL_IC',
    libraryName: 'MagIA Timers',
    symbolType: 'ic_555',
    description: 'Oscilador astable / temporizador monoestable legendario con frecuencia y ciclo de trabajo configurables.',
    width: 136,
    height: 98,
    accentColor: '#38BDF8',
    defaultParams: { freqHz: 2, dutyPct: 50, vcc: 5 },
    tags: ['ne555', '555', 'temporizador', 'oscilador', 'astable', 'reloj'],
    pins: [
      { id: 'GND', label: '1 GND', side: 'left', type: 'gnd' },
      { id: 'TRIG', label: '2 TRIG', side: 'left', type: 'signal' },
      { id: 'OUT', label: '3 OUT', side: 'left', type: 'signal' },
      { id: 'RST', label: '4 RST', side: 'left', type: 'digital' },
      { id: 'VCC', label: '8 VCC', side: 'right', type: 'power' },
      { id: 'DIS', label: '7 DIS', side: 'right', type: 'signal' },
      { id: 'THR', label: '6 THR', side: 'right', type: 'analog' },
      { id: 'CTRL', label: '5 CTRL', side: 'right', type: 'analog' },
    ],
  },

  // =========================================================================
  // 5. INTERRUPTORES Y CONECTORES
  // =========================================================================
  {
    id: 'sw_pushbutton',
    name: 'Pulsador (Pushbutton)',
    shortLabel: 'Pulsador',
    category: 'SWITCHES',
    libraryName: 'MagIA Mecánicos',
    symbolType: 'button',
    description: 'Botón táctil momentáneo normalmente abierto (haz clic en modo Simulación para conmutar).',
    width: 100,
    height: 58,
    accentColor: '#22C55E',
    defaultParams: { pressed: false },
    tags: ['pulsador', 'boton', 'pushbutton', 'switch'],
    pins: [
      { id: 'A', label: '1', side: 'left', type: 'signal' },
      { id: 'B', label: '2', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'sw_spdt',
    name: 'Interruptor Deslizante (SPDT)',
    shortLabel: 'Switch SPDT',
    category: 'SWITCHES',
    libraryName: 'MagIA Mecánicos',
    symbolType: 'switch_spdt',
    description: 'Interruptor conmutador de 1 polo y 2 tiros (COM conecta con NO o NC).',
    width: 112,
    height: 66,
    accentColor: '#10B981',
    defaultParams: { position: 0 },
    tags: ['interruptor', 'spdt', 'switch', 'deslizante'],
    pins: [
      { id: 'COM', label: 'COM', side: 'left', type: 'signal' },
      { id: 'NO', label: 'POS A', side: 'right', type: 'signal' },
      { id: 'NC', label: 'POS B', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'sw_dip4',
    name: 'DIP Switch 4-bit',
    shortLabel: 'DIP 4-bit',
    category: 'SWITCHES',
    libraryName: 'MagIA Mecánicos',
    symbolType: 'dip_switch',
    description: 'Banco de 4 micro-interruptores binarios para entradas digitales o direcciones I2C.',
    width: 128,
    height: 86,
    accentColor: '#16A34A',
    defaultParams: { bit0: true, bit1: false, bit2: false, bit3: false },
    tags: ['dip', 'switch', 'binario', '4bit'],
    pins: [
      { id: 'IN0', label: 'I0', side: 'left', type: 'digital' },
      { id: 'IN1', label: 'I1', side: 'left', type: 'digital' },
      { id: 'IN2', label: 'I2', side: 'left', type: 'digital' },
      { id: 'IN3', label: 'I3', side: 'left', type: 'digital' },
      { id: 'OUT0', label: 'O0', side: 'right', type: 'digital' },
      { id: 'OUT1', label: 'O1', side: 'right', type: 'digital' },
      { id: 'OUT2', label: 'O2', side: 'right', type: 'digital' },
      { id: 'OUT3', label: 'O3', side: 'right', type: 'digital' },
    ],
  },
  {
    id: 'conn_terminal_2p',
    name: 'Bornera 2 Pines',
    shortLabel: 'Bornera 2P',
    category: 'SWITCHES',
    libraryName: 'MagIA Conectores',
    symbolType: 'connector',
    description: 'Bloque terminal atornillable de 2 vías para entrada de energía o actuadores.',
    width: 96,
    height: 58,
    accentColor: '#15803D',
    defaultParams: { pitchMm: 5.08 },
    tags: ['bornera', 'conector', '2 pines', 'terminal'],
    pins: [
      { id: 'P1', label: '1', side: 'left', type: 'signal' },
      { id: 'P2', label: '2', side: 'left', type: 'signal' },
    ],
  },
  {
    id: 'conn_terminal_3p',
    name: 'Bornera 3 Pines',
    shortLabel: 'Bornera 3P',
    category: 'SWITCHES',
    libraryName: 'MagIA Conectores',
    symbolType: 'connector',
    description: 'Bloque terminal de 3 vías (VCC / SIG / GND) para sensores externos.',
    width: 96,
    height: 70,
    accentColor: '#15803D',
    defaultParams: { pitchMm: 5.08 },
    tags: ['bornera', 'conector', '3 pines', 'terminal'],
    pins: [
      { id: 'P1', label: '1', side: 'left', type: 'signal' },
      { id: 'P2', label: '2', side: 'left', type: 'signal' },
      { id: 'P3', label: '3', side: 'left', type: 'signal' },
    ],
  },
  {
    id: 'conn_header_4p',
    name: 'Header Pin 4x1',
    shortLabel: 'Header 4P',
    category: 'SWITCHES',
    libraryName: 'MagIA Conectores',
    symbolType: 'connector',
    description: 'Regleta macho de 4 pines paso 2.54mm (ideal para bus I2C o UART).',
    width: 92,
    height: 82,
    accentColor: '#CA8A04',
    defaultParams: { pitchMm: 2.54 },
    tags: ['header', 'pin', 'conector', 'i2c', 'uart'],
    pins: [
      { id: 'H1', label: 'P1', side: 'right', type: 'signal' },
      { id: 'H2', label: 'P2', side: 'right', type: 'signal' },
      { id: 'H3', label: 'P3', side: 'right', type: 'signal' },
      { id: 'H4', label: 'P4', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'conn_junction_node',
    name: 'Nodo de Unión (Empalme)',
    shortLabel: 'Nodo',
    category: 'SWITCHES',
    libraryName: 'MagIA Conectores',
    symbolType: 'junction',
    description: 'Punto de derivación eléctrica para conectar cables o instrumentos (Tester/Osciloscopio) en paralelo.',
    width: 18,
    height: 18,
    accentColor: '#00F5D4',
    defaultParams: {},
    tags: ['nodo', 'union', 'empalme', 'junction', 'paralelo', 'derivacion'],
    pins: [{ id: 'N', label: 'N', side: 'right', type: 'signal' }],
  },

  // =========================================================================
  // 6. LEDs Y PANTALLAS
  // =========================================================================
  {
    id: 'disp_led_red',
    name: 'LED Rojo',
    shortLabel: 'LED Rojo',
    category: 'DISPLAYS',
    libraryName: 'MagIA Optoelectrónica',
    symbolType: 'led',
    description: 'Diodo emisor de luz rojo 5mm (Vf ≈ 2.0V, 20mA).',
    width: 94,
    height: 54,
    accentColor: '#EF4444',
    defaultParams: { color: '#EF4444', vf: 2.0 },
    tags: ['led', 'rojo', 'luz', 'indicador'],
    pins: [
      { id: 'A', label: 'A (+)', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (-)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'disp_led_green',
    name: 'LED Verde',
    shortLabel: 'LED Verde',
    category: 'DISPLAYS',
    libraryName: 'MagIA Optoelectrónica',
    symbolType: 'led',
    description: 'Diodo emisor de luz verde 5mm (Vf ≈ 2.2V, 20mA).',
    width: 94,
    height: 54,
    accentColor: '#22C55E',
    defaultParams: { color: '#22C55E', vf: 2.2 },
    tags: ['led', 'verde', 'luz'],
    pins: [
      { id: 'A', label: 'A (+)', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (-)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'disp_led_blue',
    name: 'LED Azul',
    shortLabel: 'LED Azul',
    category: 'DISPLAYS',
    libraryName: 'MagIA Optoelectrónica',
    symbolType: 'led',
    description: 'Diodo emisor de luz azul alta luminosidad (Vf ≈ 3.0V).',
    width: 94,
    height: 54,
    accentColor: '#3B82F6',
    defaultParams: { color: '#3B82F6', vf: 3.0 },
    tags: ['led', 'azul', 'luz'],
    pins: [
      { id: 'A', label: 'A (+)', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (-)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'disp_led_yellow',
    name: 'LED Amarillo',
    shortLabel: 'LED Amarillo',
    category: 'DISPLAYS',
    libraryName: 'MagIA Optoelectrónica',
    symbolType: 'led',
    description: 'Diodo emisor de luz amarillo 5mm (Vf ≈ 2.1V).',
    width: 94,
    height: 54,
    accentColor: '#EAB308',
    defaultParams: { color: '#EAB308', vf: 2.1 },
    tags: ['led', 'amarillo', 'luz'],
    pins: [
      { id: 'A', label: 'A (+)', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (-)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'disp_led_white',
    name: 'LED Blanco',
    shortLabel: 'LED Blanco',
    category: 'DISPLAYS',
    libraryName: 'MagIA Optoelectrónica',
    symbolType: 'led',
    description: 'Diodo emisor de luz blanco frío 5mm (Vf ≈ 3.2V).',
    width: 94,
    height: 54,
    accentColor: '#F8FAFC',
    defaultParams: { color: '#F8FAFC', vf: 3.2 },
    tags: ['led', 'blanco', 'luz'],
    pins: [
      { id: 'A', label: 'A (+)', side: 'left', type: 'signal' },
      { id: 'K', label: 'K (-)', side: 'right', type: 'signal' },
    ],
  },
  {
    id: 'disp_led_rgb',
    name: 'LED RGB (Tri-Color)',
    shortLabel: 'LED RGB',
    category: 'DISPLAYS',
    libraryName: 'MagIA Optoelectrónica',
    symbolType: 'led_rgb',
    description: 'LED RGB con canales independientes R, G y B para mezcla cromática digital o PWM.',
    width: 112,
    height: 82,
    accentColor: '#EC4899',
    defaultParams: { commonType: 'cathode' },
    tags: ['led', 'rgb', 'pwm', 'color'],
    pins: [
      { id: 'R', label: 'R', side: 'left', type: 'signal' },
      { id: 'G', label: 'G', side: 'left', type: 'signal' },
      { id: 'B', label: 'B', side: 'left', type: 'signal' },
      { id: 'COM', label: 'COM', side: 'right', type: 'gnd' },
    ],
  },
  {
    id: 'disp_7seg_ca',
    name: 'Display 7 Segmentos (Ánodo Común)',
    shortLabel: '7-Seg Ánodo C.',
    category: 'DISPLAYS',
    libraryName: 'MagIA Pantallas',
    symbolType: 'seven_seg',
    description: 'Display numérico 7 segmentos Ánodo Común (COM a VCC; segmentos se encienden en LOW / 0V).',
    width: 122,
    height: 118,
    accentColor: '#EF4444',
    defaultParams: { commonType: 'anode', color: '#EF4444' },
    tags: ['7 segmentos', 'anodo comun', 'display', 'numerico'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'C', label: 'C', side: 'left', type: 'digital' },
      { id: 'D', label: 'D', side: 'left', type: 'digital' },
      { id: 'E', label: 'E', side: 'right', type: 'digital' },
      { id: 'F', label: 'F', side: 'right', type: 'digital' },
      { id: 'G', label: 'G', side: 'right', type: 'digital' },
      { id: 'COM', label: 'COM+', side: 'top', type: 'power' },
    ],
  },
  {
    id: 'disp_7seg_cc',
    name: 'Display 7 Segmentos (Cátodo Común)',
    shortLabel: '7-Seg Cátodo C.',
    category: 'DISPLAYS',
    libraryName: 'MagIA Pantallas',
    symbolType: 'seven_seg',
    description: 'Display numérico 7 segmentos Cátodo Común (COM a GND; segmentos se encienden en HIGH).',
    width: 122,
    height: 118,
    accentColor: '#22C55E',
    defaultParams: { commonType: 'cathode', color: '#22C55E' },
    tags: ['7 segmentos', 'catodo comun', 'display', 'numerico'],
    pins: [
      { id: 'A', label: 'A', side: 'left', type: 'digital' },
      { id: 'B', label: 'B', side: 'left', type: 'digital' },
      { id: 'C', label: 'C', side: 'left', type: 'digital' },
      { id: 'D', label: 'D', side: 'left', type: 'digital' },
      { id: 'E', label: 'E', side: 'right', type: 'digital' },
      { id: 'F', label: 'F', side: 'right', type: 'digital' },
      { id: 'G', label: 'G', side: 'right', type: 'digital' },
      { id: 'COM', label: 'COM-', side: 'bottom', type: 'gnd' },
    ],
  },
  {
    id: 'disp_lcd_16x2',
    name: 'LCD 16x2 I2C',
    shortLabel: 'LCD 16x2 I2C',
    category: 'DISPLAYS',
    libraryName: 'MagIA Pantallas',
    symbolType: 'lcd_16x2',
    description: 'Pantalla alfanumérica de 16 columnas × 2 filas con mochila PCF8574 I2C.',
    width: 174,
    height: 82,
    accentColor: '#22C55E',
    defaultParams: { line1: 'MagIA-Control', line2: 'LCD 16x2 I2C OK', i2cAddr: '0x27' },
    tags: ['lcd', '16x2', 'i2c', 'pantalla'],
    pins: [
      { id: 'VCC', label: 'VCC', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'SDA', label: 'SDA', side: 'left', type: 'signal' },
      { id: 'SCL', label: 'SCL', side: 'left', type: 'signal' },
    ],
  },
  {
    id: 'disp_glcd_128x64',
    name: 'Pantalla Gráfica GLCD 128x64',
    shortLabel: 'GLCD 128x64',
    category: 'DISPLAYS',
    libraryName: 'MagIA Pantallas',
    symbolType: 'glcd',
    description: 'Pantalla gráfica matricial KS0108/ST7920 128×64 píxeles para gráficas y menús.',
    width: 176,
    height: 98,
    accentColor: '#38BDF8',
    defaultParams: { title: 'GLCD 128x64', mode: 'wave' },
    tags: ['glcd', '128x64', 'grafica', 'pantalla', 'st7920'],
    pins: [
      { id: 'VCC', label: 'VCC', side: 'left', type: 'power' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
      { id: 'RS', label: 'RS/CS', side: 'left', type: 'digital' },
      { id: 'EN', label: 'E/CLK', side: 'left', type: 'signal' },
      { id: 'DATA', label: 'DATA', side: 'left', type: 'signal' },
    ],
  },
  {
    id: 'disp_oled_ssd1306',
    name: 'OLED SSD1306 0.96"',
    shortLabel: 'OLED 0.96"',
    category: 'DISPLAYS',
    libraryName: 'MagIA Pantallas',
    symbolType: 'oled',
    description: 'Pantalla OLED monocroma I2C 128×64 (dirección 0x3C) sincronizada con bloques OLED.',
    width: 156,
    height: 86,
    accentColor: '#00F5D4',
    defaultParams: { line1: 'MagIA OLED 0.96"', line2: 'I2C 0x3C READY', i2cAddr: '0x3C' },
    tags: ['oled', 'ssd1306', '0.96', 'i2c', 'pantalla'],
    pins: [
      { id: 'GND', label: 'GND', side: 'top', type: 'gnd' },
      { id: 'VCC', label: 'VCC', side: 'top', type: 'power' },
      { id: 'SCL', label: 'SCL', side: 'top', type: 'signal' },
      { id: 'SDA', label: 'SDA', side: 'top', type: 'signal' },
    ],
  },

  // =========================================================================
  // 7. INSTRUMENTOS VIRTUALES INTERACTIVOS
  // =========================================================================
  {
    id: 'inst_multimeter_digital',
    name: 'Tester Digital (Multímetro)',
    shortLabel: 'Tester Digital',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'multimeter_digital',
    description: 'Multímetro digital con selector V DC, V AC, mA, Ω y Continuidad. Haz clic para abrir el panel.',
    width: 128,
    height: 92,
    accentColor: '#FACC15',
    defaultParams: { mode: 'VDC' },
    tags: ['tester', 'multimetro', 'digital', 'voltaje', 'corriente', 'ohm'],
    pins: [
      { id: 'POS', label: 'V/Ω (+)', side: 'bottom', type: 'probe' },
      { id: 'COM', label: 'COM (-)', side: 'bottom', type: 'probe' },
    ],
  },
  {
    id: 'inst_multimeter_analog',
    name: 'Tester Analógico (Aguja)',
    shortLabel: 'Tester Aguja',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'multimeter_analog',
    description: 'Multímetro de aguja galvánométrica animada con escala espejo para diagnóstico clásico.',
    width: 128,
    height: 92,
    accentColor: '#F59E0B',
    defaultParams: { mode: 'VDC', rangeV: 10 },
    tags: ['tester', 'analogico', 'aguja', 'multimetro', 'galvanometro'],
    pins: [
      { id: 'POS', label: '+ RED', side: 'bottom', type: 'probe' },
      { id: 'COM', label: '- BLK', side: 'bottom', type: 'probe' },
    ],
  },
  {
    id: 'inst_oscilloscope_digital',
    name: 'Osciloscopio Digital (2 Canales)',
    shortLabel: 'Osciloscopio DSO',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'oscilloscope_digital',
    description: 'Osciloscopio digital de 2 canales 60 FPS con V/div, ms/div, Trigger y medición en vivo.',
    width: 152,
    height: 98,
    accentColor: '#00F5D4',
    defaultParams: { vDiv: 2, msDiv: 5, triggerV: 1.5 },
    tags: ['osciloscopio', 'digital', 'dso', '2 canales', 'pwm', 'onda'],
    pins: [
      { id: 'CH1', label: 'CH1', side: 'left', type: 'probe' },
      { id: 'CH2', label: 'CH2', side: 'left', type: 'probe' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
    ],
  },
  {
    id: 'inst_oscilloscope_analog',
    name: 'Osciloscopio Analógico CRT',
    shortLabel: 'Osciloscopio CRT',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'oscilloscope_analog',
    description: 'Osciloscopio clásico de fósforo verde CRT con persistencia luminosa y control de disparo.',
    width: 152,
    height: 98,
    accentColor: '#22C55E',
    defaultParams: { vDiv: 2, msDiv: 5, triggerV: 1.2 },
    tags: ['osciloscopio', 'analogico', 'crt', 'fosforo'],
    pins: [
      { id: 'CH1', label: 'CH1', side: 'left', type: 'probe' },
      { id: 'CH2', label: 'CH2', side: 'left', type: 'probe' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
    ],
  },
  {
    id: 'inst_spectrum_analyzer',
    name: 'Analizador de Espectro (FFT)',
    shortLabel: 'Espectro FFT',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'spectrum_analyzer',
    description: 'Analizador de espectro en dominio de frecuencia (Hz / dB) para armónicos PWM y señales RF/Audio.',
    width: 150,
    height: 94,
    accentColor: '#EC4899',
    defaultParams: { spanHz: 10000 },
    tags: ['espectro', 'fft', 'frecuencia', 'db', 'armonicos'],
    pins: [
      { id: 'IN', label: 'SIG IN', side: 'left', type: 'probe' },
      { id: 'GND', label: 'GND', side: 'left', type: 'gnd' },
    ],
  },
  {
    id: 'inst_signal_generator',
    name: 'Generador de Señales',
    shortLabel: 'Gen. Señales',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'signal_generator',
    description: 'Inyecta ondas Senoidal, Cuadrada, Triangular o Sierra (1 Hz – 100 kHz, Vpp y Offset DC) al nodo conectado.',
    width: 148,
    height: 92,
    accentColor: '#38BDF8',
    defaultParams: { waveform: 'sine', freqHz: 1000, vpp: 3.3, offsetV: 1.65, enabled: true },
    tags: ['generador', 'senoidal', 'cuadrada', 'triangular', 'sierra', 'funciones'],
    pins: [
      { id: 'OUT', label: 'OUT', side: 'right', type: 'signal' },
      { id: 'GND', label: 'GND', side: 'right', type: 'gnd' },
    ],
  },
  {
    id: 'inst_logic_probe',
    name: 'Punta Lógica',
    shortLabel: 'Punta Lógica',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'logic_probe',
    description: 'Detector instantáneo de estados digitales HIGH (>2.0V), LOW (<0.8V) y PULSO activo.',
    width: 122,
    height: 60,
    accentColor: '#A855F7',
    defaultParams: { thresholdV: 1.8 },
    tags: ['punta logica', 'high', 'low', 'pulso', 'digital'],
    pins: [
      { id: 'PROBE', label: 'TIP', side: 'left', type: 'probe' },
      { id: 'GND', label: 'GND', side: 'right', type: 'gnd' },
    ],
  },
  {
    id: 'inst_logic_analyzer',
    name: 'Analizador Lógico (8 Canales)',
    shortLabel: 'Analizador 8CH',
    category: 'INSTRUMENTS',
    libraryName: 'MagIA Instrumentos',
    symbolType: 'logic_analyzer',
    description: 'Cronograma digital simultáneo de 8 canales (D0–D7) para depurar buses, contadores y PWM.',
    width: 148,
    height: 118,
    accentColor: '#14B8A6',
    defaultParams: { sampleRateKhz: 100 },
    tags: ['analizador logico', '8 canales', 'cronograma', 'digital', 'bus'],
    pins: [
      { id: 'D0', label: 'D0', side: 'left', type: 'probe' },
      { id: 'D1', label: 'D1', side: 'left', type: 'probe' },
      { id: 'D2', label: 'D2', side: 'left', type: 'probe' },
      { id: 'D3', label: 'D3', side: 'left', type: 'probe' },
      { id: 'D4', label: 'D4', side: 'right', type: 'probe' },
      { id: 'D5', label: 'D5', side: 'right', type: 'probe' },
      { id: 'D6', label: 'D6', side: 'right', type: 'probe' },
      { id: 'D7', label: 'D7', side: 'right', type: 'probe' },
      { id: 'GND', label: 'GND', side: 'bottom', type: 'gnd' },
    ],
  },
];

// =============================================================================
// UTILIDADES DE GEOMETRÍA DE PINES Y PARSEO SEGURO DE LIBRERÍAS DINÁMICAS
// =============================================================================

export function getComponentPinLocalPosition(
  def: ElectronicComponentDef,
  pinId: string,
): { x: number; y: number } {
  if (def.symbolType === 'junction') {
    return { x: Math.round(def.width / 2), y: Math.round(def.height / 2) };
  }
  const pin = def.pins.find((p) => p.id === pinId);
  if (!pin) return { x: def.width / 2, y: def.height / 2 };

  const sameSide = def.pins.filter((p) => p.side === pin.side);
  const idx = sameSide.findIndex((p) => p.id === pinId);
  const count = sameSide.length;
  const ratio = count === 1 ? 0.5 : (idx + 1) / (count + 1);

  switch (pin.side) {
    case 'left':
      return { x: 0, y: Math.round(def.height * ratio) };
    case 'right':
      return { x: def.width, y: Math.round(def.height * ratio) };
    case 'top':
      return { x: Math.round(def.width * ratio), y: 0 };
    case 'bottom':
      return { x: Math.round(def.width * ratio), y: def.height };
  }
}

export function getPlacedPinWorldPosition(
  comp: PlacedComponent,
  def: ElectronicComponentDef,
  pinId: string,
): { x: number; y: number } {
  const local = getComponentPinLocalPosition(def, pinId);
  const cx = def.width / 2;
  const cy = def.height / 2;
  const dx = local.x - cx;
  const dy = local.y - cy;
  const rad = (comp.rotation * Math.PI) / 180;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  return {
    x: Math.round(comp.x + cx + rx),
    y: Math.round(comp.y + cy + ry),
  };
}

function sanitizeClientText(val: unknown, maxLen = 120): string {
  return String(val ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .trim()
    .slice(0, maxLen);
}

const VALID_CATEGORIES = new Set<ComponentCategory>([
  'MCU',
  'PASSIVES',
  'SEMICONDUCTORS',
  'DIGITAL_IC',
  'SWITCHES',
  'DISPLAYS',
  'INSTRUMENTS',
  'SENSORS',
  'MOTORS',
  'POWER',
]);

export function parseCustomComponentLibraries(raw: unknown): ElectronicComponentDef[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  const result: ElectronicComponentDef[] = [];
  for (let i = 0; i < Math.min(150, list.length); i++) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = sanitizeClientText(obj.name, 90);
    if (!name) continue;
    const catRaw = String(obj.category || 'PASSIVES').toUpperCase() as ComponentCategory;
    const category: ComponentCategory = VALID_CATEGORIES.has(catRaw) ? catRaw : 'PASSIVES';
    const rawPins = Array.isArray(obj.pins) ? obj.pins.slice(0, 40) : [];
    const pins: ComponentPinDef[] = rawPins
      .map((p, idx): ComponentPinDef | null => {
        if (typeof p === 'string') {
          const lbl = sanitizeClientText(p, 20);
          if (!lbl) return null;
          return {
            id: `p${idx + 1}`,
            label: lbl,
            side: idx % 2 === 0 ? 'left' : 'right',
            type: /^(vcc|3v3|5v|vin|\+)$/i.test(lbl)
              ? 'power'
              : /^(gnd|vss|-)$/i.test(lbl)
                ? 'gnd'
                : 'signal',
          };
        }
        if (!p || typeof p !== 'object') return null;
        const po = p as Record<string, unknown>;
        const label = sanitizeClientText(po.label || po.id || `P${idx + 1}`, 20);
        if (!label) return null;
        const side = (['left', 'right', 'top', 'bottom'].includes(String(po.side))
          ? String(po.side)
          : idx % 2 === 0
            ? 'left'
            : 'right') as ComponentPinSide;
        const type = (['power', 'gnd', 'digital', 'analog', 'signal', 'probe'].includes(String(po.type))
          ? String(po.type)
          : 'signal') as ComponentPinType;
        return {
          id: sanitizeClientText(po.id || `p${idx + 1}`, 24).replace(/[^a-zA-Z0-9_-]/g, '_') || `p${idx + 1}`,
          label,
          side,
          type,
        };
      })
      .filter((x): x is ComponentPinDef => Boolean(x));

    const defaultParams: Record<string, string | number | boolean> = {};
    if (obj.defaultParams && typeof obj.defaultParams === 'object' && !Array.isArray(obj.defaultParams)) {
      for (const [k, v] of Object.entries(obj.defaultParams as Record<string, unknown>).slice(0, 12)) {
        if (typeof v === 'number' || typeof v === 'boolean') defaultParams[k] = v;
        else defaultParams[k] = sanitizeClientText(v, 64);
      }
    }

    const color = /^#[0-9A-Fa-f]{6}$/.test(String(obj.accentColor || ''))
      ? String(obj.accentColor)
      : COMPONENT_CATEGORY_META[category].color;

    result.push({
      id:
        sanitizeClientText(obj.id || `custom_lib_${i}`, 64).replace(/[^a-zA-Z0-9_-]/g, '_') ||
        `custom_lib_${i}`,
      name,
      shortLabel: sanitizeClientText(obj.shortLabel || name, 28),
      category,
      libraryName: sanitizeClientText(obj.libraryName || 'Librería Personalizada', 60),
      symbolType: (sanitizeClientText(obj.symbolType || 'generic', 32) || 'generic') as ComponentSymbolType,
      description: sanitizeClientText(obj.description || 'Componente agregado por el administrador.', 260),
      width: Math.max(60, Math.min(280, Math.round(Number(obj.width) || 124))),
      height: Math.max(44, Math.min(240, Math.round(Number(obj.height) || 74))),
      accentColor: color,
      pins:
        pins.length > 0
          ? pins
          : [
              { id: 'IN', label: 'IN', side: 'left', type: 'signal' },
              { id: 'OUT', label: 'OUT', side: 'right', type: 'signal' },
            ],
      defaultParams,
      isCustom: true,
      tags: ['custom', 'admin', category.toLowerCase()],
    });
  }
  return result;
}

export function convertHardwareModulesToComponents(raw: unknown): ElectronicComponentDef[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  return list
    .slice(0, 100)
    .map((item, idx): ElectronicComponentDef | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const name = sanitizeClientText(obj.name, 90);
      if (!name) return null;
      const hwCat = String(obj.category || 'SENSORS').toUpperCase();
      const category: ComponentCategory =
        hwCat === 'MOTORS'
          ? 'MOTORS'
          : hwCat === 'DISPLAYS' || hwCat === 'LIGHT_SOUND'
            ? 'DISPLAYS'
            : hwCat === 'POWER'
              ? 'POWER'
              : 'SENSORS';
      const rawPins = Array.isArray(obj.pins) ? obj.pins : ['VCC', 'GND', 'SIG'];
      const pins: ComponentPinDef[] = rawPins
        .slice(0, 16)
        .map((p, pIdx) => {
          const lbl = sanitizeClientText(p, 20) || `P${pIdx + 1}`;
          return {
            id: `p${pIdx + 1}`,
            label: lbl,
            side: (pIdx % 2 === 0 ? 'left' : 'right') as ComponentPinSide,
            type: (/^(vcc|3v3|5v|vin)$/i.test(lbl)
              ? 'power'
              : /^(gnd|vss)$/i.test(lbl)
                ? 'gnd'
                : 'signal') as ComponentPinType,
          };
        });

      return {
        id: `hwmod_${sanitizeClientText(obj.id || idx, 48).replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        name,
        shortLabel: sanitizeClientText(obj.shortLabel || name, 28),
        category,
        libraryName: 'Módulos Comerciales (Admin)',
        symbolType: 'generic',
        description: sanitizeClientText(obj.description || `${obj.voltageRange || '3.3V-5V'} · ${obj.interfaceType || 'Digital'}`, 240),
        width: 136,
        height: Math.max(66, Math.ceil(pins.length / 2) * 20 + 26),
        accentColor: COMPONENT_CATEGORY_META[category].color,
        pins,
        defaultParams: {
          voltageRange: sanitizeClientText(obj.voltageRange || '3.3V-5V', 32),
          interfaceType: sanitizeClientText(obj.interfaceType || 'Digital', 32),
        },
        isCustom: true,
        tags: ['modulo', 'comercial', hwCat.toLowerCase()],
      };
    })
    .filter((x): x is ElectronicComponentDef => Boolean(x));
}

export function validateComponentLibraryImportJson(rawText: string): {
  valid: boolean;
  components: ElectronicComponentDef[];
  error?: string;
} {
  if (rawText.length > 256 * 1024) {
    return { valid: false, components: [], error: 'El archivo JSON excede el límite máximo de 256 KB.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, components: [], error: 'Sintaxis JSON inválida. Revisa comillas y llaves.' };
  }
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { components?: unknown }).components)
      ? (parsed as { components: unknown[] }).components
      : null;

  if (!arr) {
    return {
      valid: false,
      components: [],
      error: 'El JSON debe ser un arreglo de componentes `[...]` o un objeto `{ "components": [...] }`.',
    };
  }
  if (arr.length === 0) {
    return { valid: false, components: [], error: 'La librería no contiene ningún componente.' };
  }
  const components = parseCustomComponentLibraries(arr);
  if (components.length === 0) {
    return {
      valid: false,
      components: [],
      error: 'Ningún elemento tenía un campo "name" válido.',
    };
  }
  return { valid: true, components };
}

export function createStarterCircuitForBoard(boardProfileId: string): HybridSchematicData {
  const mcuDefId =
    boardProfileId === 'esp8266_nodemcu' || boardProfileId === 'esp8266_oled_096'
      ? 'mcu_esp8266_nodemcu'
      : boardProfileId === 'arduino_uno'
        ? 'mcu_arduino_uno'
        : boardProfileId === 'stm32_bluepill'
          ? 'mcu_stm32_bluepill'
          : 'mcu_esp32_devkit';

  const ledPin =
    mcuDefId === 'mcu_esp8266_nodemcu'
      ? 'D4'
      : mcuDefId === 'mcu_arduino_uno'
        ? 'D13'
        : mcuDefId === 'mcu_stm32_bluepill'
          ? 'PC13'
          : 'D2';

  return {
    version: 'magia-hybrid-v1',
    boardProfileId,
    components: [
      {
        instanceId: 'mcu_1',
        defId: mcuDefId,
        label: 'U1',
        x: 60,
        y: 80,
        rotation: 0,
        params: { boardId: boardProfileId },
      },
      {
        instanceId: 'r_1',
        defId: 'passive_resistor',
        label: 'R1',
        x: 295,
        y: 96,
        rotation: 0,
        params: { resistanceOhm: 330, powerW: 0.25 },
      },
      {
        instanceId: 'led_1',
        defId: 'disp_led_green',
        label: 'LED1',
        x: 455,
        y: 96,
        rotation: 0,
        params: { color: '#22C55E', vf: 2.2 },
      },
      {
        instanceId: 'gnd_1',
        defId: 'source_gnd',
        label: 'GND1',
        x: 575,
        y: 162,
        rotation: 0,
        params: { voltageV: 0 },
      },
      {
        instanceId: 'dmm_1',
        defId: 'inst_multimeter_digital',
        label: 'DMM1',
        x: 310,
        y: 235,
        rotation: 0,
        params: { mode: 'VDC' },
      },
      {
        instanceId: 'osc_1',
        defId: 'inst_oscilloscope_digital',
        label: 'OSC1',
        x: 500,
        y: 235,
        rotation: 0,
        params: { vDiv: 2, msDiv: 5, triggerV: 1.5 },
      },
    ],
    wires: [
      {
        id: 'w_1',
        fromCompId: 'mcu_1',
        fromPinId: ledPin,
        toCompId: 'r_1',
        toPinId: 'P1',
        color: '#00F5D4',
      },
      {
        id: 'w_2',
        fromCompId: 'r_1',
        fromPinId: 'P2',
        toCompId: 'led_1',
        toPinId: 'A',
        color: '#F59E0B',
      },
      {
        id: 'w_3',
        fromCompId: 'led_1',
        fromPinId: 'K',
        toCompId: 'gnd_1',
        toPinId: 'GND',
        color: '#1E293B',
      },
      {
        id: 'w_4',
        fromCompId: 'dmm_1',
        fromPinId: 'POS',
        toCompId: 'r_1',
        toPinId: 'P2',
        color: '#EF4444',
      },
      {
        id: 'w_5',
        fromCompId: 'dmm_1',
        fromPinId: 'COM',
        toCompId: 'gnd_1',
        toPinId: 'GND',
        color: '#1E293B',
      },
      {
        id: 'w_6',
        fromCompId: 'osc_1',
        fromPinId: 'CH1',
        toCompId: 'mcu_1',
        toPinId: ledPin,
        color: '#00F5D4',
      },
    ],
  };
}

// =============================================================================
// HELPERS DE UNIDADES PASIVAS (R, C, L) Y CÓDIGO DE COLORES EIA (4 BANDAS)
// =============================================================================
export type ResistorUnit = 'Ω' | 'kΩ' | 'MΩ';
export type CapacitorUnit = 'pF' | 'nF' | 'µF' | 'mF';
export type InductorUnit = 'nH' | 'µH' | 'mH' | 'H';

export interface PassiveQuickPreset<U extends string> {
  label: string;
  value: number;
  unit: U;
}

export const RESISTOR_QUICK_PRESETS: PassiveQuickPreset<ResistorUnit>[] = [
  { label: '100 Ω', value: 100, unit: 'Ω' },
  { label: '220 Ω', value: 220, unit: 'Ω' },
  { label: '330 Ω', value: 330, unit: 'Ω' },
  { label: '1 kΩ', value: 1, unit: 'kΩ' },
  { label: '4.7 kΩ', value: 4.7, unit: 'kΩ' },
  { label: '10 kΩ', value: 10, unit: 'kΩ' },
  { label: '100 kΩ', value: 100, unit: 'kΩ' },
];

export const CAPACITOR_QUICK_PRESETS: PassiveQuickPreset<CapacitorUnit>[] = [
  { label: '100 pF', value: 100, unit: 'pF' },
  { label: '10 nF', value: 10, unit: 'nF' },
  { label: '100 nF', value: 100, unit: 'nF' },
  { label: '1 µF', value: 1, unit: 'µF' },
  { label: '10 µF', value: 10, unit: 'µF' },
  { label: '100 µF', value: 100, unit: 'µF' },
  { label: '1000 µF', value: 1000, unit: 'µF' },
];

export const INDUCTOR_QUICK_PRESETS: PassiveQuickPreset<InductorUnit>[] = [
  { label: '10 µH', value: 10, unit: 'µH' },
  { label: '100 µH', value: 100, unit: 'µH' },
  { label: '1 mH', value: 1, unit: 'mH' },
  { label: '10 mH', value: 10, unit: 'mH' },
  { label: '100 mH', value: 100, unit: 'mH' },
];

const EIA_DIGIT_HEX = [
  '#111827', // 0 Negro
  '#78350F', // 1 Marrón
  '#EF4444', // 2 Rojo
  '#F97316', // 3 Naranja
  '#EAB308', // 4 Amarillo
  '#22C55E', // 5 Verde
  '#3B82F6', // 6 Azul
  '#A855F7', // 7 Violeta
  '#6B7280', // 8 Gris
  '#F8FAFC', // 9 Blanco
] as const;

const EIA_DIGIT_NAMES = [
  'Negro',
  'Marrón',
  'Rojo',
  'Naranja',
  'Amarillo',
  'Verde',
  'Azul',
  'Violeta',
  'Gris',
  'Blanco',
] as const;

function cleanDecimal(num: number, maxDecimals = 3): string {
  if (!Number.isFinite(num)) return '0';
  return String(Number(num.toFixed(maxDecimals)));
}

export function resistorValueToOhms(value: number, unit: ResistorUnit): number {
  const safe = Math.max(0.1, Number.isFinite(value) ? value : 1);
  if (unit === 'MΩ') return safe * 1_000_000;
  if (unit === 'kΩ') return safe * 1_000;
  return safe;
}

export function ohmsToDisplayUnit(
  ohms: number,
  preferredUnit?: string,
): { value: number; unit: ResistorUnit; formatted: string } {
  const safe = Math.max(0.1, Number.isFinite(ohms) ? ohms : 330);
  if (preferredUnit === 'MΩ' && safe >= 100_000) {
    const v = Number((safe / 1_000_000).toFixed(3));
    return { value: v, unit: 'MΩ', formatted: `${cleanDecimal(v, 3)}MΩ` };
  }
  if (preferredUnit === 'kΩ' && safe >= 100) {
    const v = Number((safe / 1_000).toFixed(3));
    return { value: v, unit: 'kΩ', formatted: `${cleanDecimal(v, 3)}kΩ` };
  }
  if (preferredUnit === 'Ω' && safe < 100_000) {
    const v = Number(safe.toFixed(2));
    return { value: v, unit: 'Ω', formatted: `${cleanDecimal(v, 2)}Ω` };
  }
  if (safe >= 1_000_000) {
    const v = Number((safe / 1_000_000).toFixed(3));
    return { value: v, unit: 'MΩ', formatted: `${cleanDecimal(v, 3)}MΩ` };
  }
  if (safe >= 1_000) {
    const v = Number((safe / 1_000).toFixed(2));
    return { value: v, unit: 'kΩ', formatted: `${cleanDecimal(v, 2)}kΩ` };
  }
  const v = Number(safe.toFixed(2));
  return { value: v, unit: 'Ω', formatted: `${cleanDecimal(v, 2)}Ω` };
}

/**
 * Calcula las 4 bandas de color estándar EIA (dígito 1, dígito 2, multiplicador, tolerancia ±5% dorado)
 * para cualquier valor de resistencia en ohmios.
 * Ej.: 330 Ω -> Naranja, Naranja, Marrón, Dorado; 10 kΩ -> Marrón, Negro, Naranja, Dorado.
 */
export function computeResistorEiaBands(ohms: number): {
  bands: [string, string, string, string];
  bandNames: [string, string, string, string];
  formatted: string;
} {
  const safe = Math.max(0.1, Number.isFinite(ohms) ? ohms : 330);
  const exp = Math.floor(Math.log10(safe));
  const scaled = Math.round(safe / Math.pow(10, exp - 1));
  let sig = scaled;
  let multExp = exp - 1;
  if (sig >= 100) {
    sig = Math.round(sig / 10);
    multExp += 1;
  }
  if (sig < 10) {
    sig = 10;
  }
  const d1 = Math.max(0, Math.min(9, Math.floor(sig / 10)));
  const d2 = Math.max(0, Math.min(9, sig % 10));

  let b3Hex: string;
  let b3Name: string;
  if (multExp === -1) {
    b3Hex = '#D97706';
    b3Name = 'Dorado';
  } else if (multExp <= -2) {
    b3Hex = '#94A3B8';
    b3Name = 'Plateado';
  } else {
    const clampedMult = Math.max(0, Math.min(9, multExp));
    b3Hex = EIA_DIGIT_HEX[clampedMult];
    b3Name = EIA_DIGIT_NAMES[clampedMult];
  }

  return {
    bands: [EIA_DIGIT_HEX[d1], EIA_DIGIT_HEX[d2], b3Hex, '#D97706'],
    bandNames: [EIA_DIGIT_NAMES[d1], EIA_DIGIT_NAMES[d2], b3Name, 'Dorado'],
    formatted: ohmsToDisplayUnit(safe).formatted,
  };
}

export function capacitorValueToUf(value: number, unit: CapacitorUnit): number {
  const safe = Math.max(0.000001, Number.isFinite(value) ? value : 1);
  if (unit === 'pF') return safe / 1_000_000;
  if (unit === 'nF') return safe / 1_000;
  if (unit === 'mF') return safe * 1_000;
  return safe;
}

export function ufToDisplayUnit(
  uf: number,
  preferredUnit?: string,
): { value: number; unit: CapacitorUnit; formatted: string } {
  const safe = Math.max(0.0000001, Number.isFinite(uf) ? uf : 10);
  if (preferredUnit === 'mF') {
    const v = Number((safe / 1_000).toFixed(4));
    return { value: v, unit: 'mF', formatted: `${cleanDecimal(v, 3)}mF` };
  }
  if (preferredUnit === 'µF') {
    const v = Number(safe.toFixed(4));
    return { value: v, unit: 'µF', formatted: `${cleanDecimal(v, 3)}µF` };
  }
  if (preferredUnit === 'nF') {
    const v = Number((safe * 1_000).toFixed(3));
    return { value: v, unit: 'nF', formatted: `${cleanDecimal(v, 3)}nF` };
  }
  if (preferredUnit === 'pF') {
    const v = Number((safe * 1_000_000).toFixed(2));
    return { value: v, unit: 'pF', formatted: `${cleanDecimal(v, 2)}pF` };
  }
  if (safe >= 10_000) {
    const v = Number((safe / 1_000).toFixed(3));
    return { value: v, unit: 'mF', formatted: `${cleanDecimal(v, 3)}mF` };
  }
  if (safe >= 1) {
    const v = Number(safe.toFixed(3));
    return { value: v, unit: 'µF', formatted: `${cleanDecimal(v, 3)}µF` };
  }
  if (safe >= 0.001) {
    const v = Number((safe * 1_000).toFixed(3));
    return { value: v, unit: 'nF', formatted: `${cleanDecimal(v, 3)}nF` };
  }
  const v = Number((safe * 1_000_000).toFixed(2));
  return { value: v, unit: 'pF', formatted: `${cleanDecimal(v, 2)}pF` };
}

export function inductorValueToMh(value: number, unit: InductorUnit): number {
  const safe = Math.max(0.000001, Number.isFinite(value) ? value : 1);
  if (unit === 'nH') return safe / 1_000_000;
  if (unit === 'µH') return safe / 1_000;
  if (unit === 'H') return safe * 1_000;
  return safe;
}

export function mhToDisplayUnit(
  mh: number,
  preferredUnit?: string,
): { value: number; unit: InductorUnit; formatted: string } {
  const safe = Math.max(0.0000001, Number.isFinite(mh) ? mh : 10);
  if (preferredUnit === 'H') {
    const v = Number((safe / 1_000).toFixed(4));
    return { value: v, unit: 'H', formatted: `${cleanDecimal(v, 3)}H` };
  }
  if (preferredUnit === 'mH') {
    const v = Number(safe.toFixed(4));
    return { value: v, unit: 'mH', formatted: `${cleanDecimal(v, 3)}mH` };
  }
  if (preferredUnit === 'µH') {
    const v = Number((safe * 1_000).toFixed(3));
    return { value: v, unit: 'µH', formatted: `${cleanDecimal(v, 3)}µH` };
  }
  if (preferredUnit === 'nH') {
    const v = Number((safe * 1_000_000).toFixed(2));
    return { value: v, unit: 'nH', formatted: `${cleanDecimal(v, 2)}nH` };
  }
  if (safe >= 1_000) {
    const v = Number((safe / 1_000).toFixed(3));
    return { value: v, unit: 'H', formatted: `${cleanDecimal(v, 3)}H` };
  }
  if (safe >= 1) {
    const v = Number(safe.toFixed(3));
    return { value: v, unit: 'mH', formatted: `${cleanDecimal(v, 3)}mH` };
  }
  if (safe >= 0.001) {
    const v = Number((safe * 1_000).toFixed(3));
    return { value: v, unit: 'µH', formatted: `${cleanDecimal(v, 3)}µH` };
  }
  const v = Number((safe * 1_000_000).toFixed(2));
  return { value: v, unit: 'nH', formatted: `${cleanDecimal(v, 2)}nH` };
}
