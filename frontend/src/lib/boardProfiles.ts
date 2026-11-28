import type { BoardType } from './api';

export type BoardProfileId =
  | 'esp32_devkit_v1'
  | 'esp32_s3'
  | 'esp32_c3'
  | 'esp8266_nodemcu'
  | 'esp8266_wemos_d1'
  | 'esp8266_oled_096'
  | 'arduino_uno'
  | 'stm32_bluepill';

export type PinCapability =
  | 'digital'
  | 'pwm'
  | 'adc'
  | 'i2c_sda'
  | 'i2c_scl'
  | 'spi'
  | 'uart'
  | 'power'
  | 'gnd';

export interface BoardPinDef {
  gpio: string;
  label: string;
  shortLabel: string;
  aliases: string[];
  capabilities: PinCapability[];
  inputOnly?: boolean;
  strapping?: boolean;
  reservedBy?: 'oled_i2c' | 'flash' | 'usb_serial';
  voltage: '3.3V' | '5V' | '0V';
  side: 'left' | 'right';
  pinIndex: number;
  notes?: string;
}

export interface IntegratedOledConfig {
  driver: 'SSD1306';
  width: number;
  height: number;
  address: string;
  sdaGpio: string;
  sclGpio: string;
  sdaLabel: string;
  sclLabel: string;
}

export interface BoardSiliconCapabilities {
  wifi: boolean;
  bluetooth: 'none' | 'classic_and_ble' | 'ble_only';
  adcResolutionBits: 10 | 12;
  adcPins: string[];
  pwmPins: string[];
  pwmMaxDuty: number;
  interruptPins: string[];
  touchPins: string[];
  dacPins: string[];
}

export interface BoardProfile {
  id: BoardProfileId;
  name: string;
  shortName: string;
  family: 'ESP32' | 'ESP8266' | 'Arduino' | 'STM32';
  backendBoardType: BoardType;
  mcuChip: string;
  voltage: '3.3V' | '5V';
  logicNote: string;
  ledBuiltinPin: string;
  ledActiveLow?: boolean;
  i2cDefault: { sda: string; scl: string };
  hasIntegratedOled?: boolean;
  oledConfig?: IntegratedOledConfig;
  capabilities: BoardSiliconCapabilities;
  accentColor: string;
  pcbColor: string;
  bomName: string;
  unitCostUsd: number;
  pins: BoardPinDef[];
}

export const BOARD_PROFILES: Record<BoardProfileId, BoardProfile> = {
  esp32_devkit_v1: {
    id: 'esp32_devkit_v1',
    name: 'ESP32 DevKit V1 (30 Pines)',
    shortName: 'ESP32 DevKit',
    family: 'ESP32',
    backendBoardType: 'ESP32',
    mcuChip: 'ESP32-WROOM-32 Dual-Core 240MHz',
    voltage: '3.3V',
    logicNote: 'Lógica 3.3V · Wi-Fi + BLE · GPIO 34/35/36/39 solo entrada',
    ledBuiltinPin: '2',
    i2cDefault: { sda: '21', scl: '22' },
    capabilities: {
      wifi: true,
      bluetooth: 'classic_and_ble',
      adcResolutionBits: 12,
      adcPins: ['32', '33', '34', '35', '36', '39'],
      pwmPins: ['2', '4', '5', '12', '13', '14', '15', '16', '17', '18', '19', '21', '22', '23', '25', '26', '27', '32', '33'],
      pwmMaxDuty: 1023,
      interruptPins: ['4', '5', '12', '13', '14', '15', '16', '17', '18', '19', '21', '22', '23', '25', '26', '27', '32', '33', '34', '35', '36', '39'],
      touchPins: ['4', '2', '15', '13', '12', '14', '27', '33', '32'],
      dacPins: ['25', '26'],
    },
    accentColor: '#00D4FF',
    pcbColor: '#0B2E33',
    bomName: 'ESP32 DevKit V1 (30 pines)',
    unitCostUsd: 6.5,
    pins: [
      // Left header (15 pins)
      { gpio: 'EN', label: 'EN / RESET', shortLabel: 'EN', aliases: ['RST'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 0, notes: 'Reset del chip' },
      { gpio: '36', label: 'GPIO 36 (VP · Solo Entrada · ADC)', shortLabel: 'G36/VP', aliases: ['VP', 'A0', 'ADC0'], capabilities: ['digital', 'adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 1, notes: 'Solo entrada (sin pull-up interno)' },
      { gpio: '39', label: 'GPIO 39 (VN · Solo Entrada · ADC)', shortLabel: 'G39/VN', aliases: ['VN', 'A3', 'ADC3'], capabilities: ['digital', 'adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 2, notes: 'Solo entrada (sin pull-up interno)' },
      { gpio: '34', label: 'GPIO 34 (Solo Entrada · ADC)', shortLabel: 'G34', aliases: ['A6', 'ADC6'], capabilities: ['digital', 'adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 3, notes: 'Solo entrada, ideal para sensores analógicos' },
      { gpio: '35', label: 'GPIO 35 (Solo Entrada · ADC)', shortLabel: 'G35', aliases: ['A7', 'ADC7'], capabilities: ['digital', 'adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 4, notes: 'Solo entrada, ideal para sensores analógicos' },
      { gpio: '32', label: 'GPIO 32 (ADC / PWM)', shortLabel: 'G32', aliases: ['T9', 'ADC4'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 5 },
      { gpio: '33', label: 'GPIO 33 (ADC / PWM)', shortLabel: 'G33', aliases: ['T8', 'ADC5'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 6 },
      { gpio: '25', label: 'GPIO 25 (DAC1 / PWM)', shortLabel: 'G25', aliases: ['DAC1'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 7 },
      { gpio: '26', label: 'GPIO 26 (DAC2 / PWM)', shortLabel: 'G26', aliases: ['DAC2'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 8 },
      { gpio: '27', label: 'GPIO 27 (PWM)', shortLabel: 'G27', aliases: ['T7'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 9 },
      { gpio: '14', label: 'GPIO 14 (PWM / HSPI)', shortLabel: 'G14', aliases: ['D14'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 10 },
      { gpio: '12', label: 'GPIO 12 (Strapping · PWM)', shortLabel: 'G12', aliases: ['D12'], capabilities: ['digital', 'pwm', 'spi'], strapping: true, voltage: '3.3V', side: 'left', pinIndex: 11, notes: 'Strapping pin: si está en HIGH al arrancar falla el boot' },
      { gpio: '13', label: 'GPIO 13 (PWM)', shortLabel: 'G13', aliases: ['D13'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 12 },
      { gpio: 'GND_L', label: 'GND (Tierra)', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'left', pinIndex: 13 },
      { gpio: 'VIN', label: 'VIN (5V USB)', shortLabel: 'VIN 5V', aliases: ['5V'], capabilities: ['power'], voltage: '5V', side: 'left', pinIndex: 14 },

      // Right header (15 pins)
      { gpio: '23', label: 'GPIO 23 (MOSI / PWM)', shortLabel: 'G23', aliases: ['MOSI'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 0 },
      { gpio: '22', label: 'GPIO 22 (I2C SCL / PWM)', shortLabel: 'G22 SCL', aliases: ['SCL'], capabilities: ['digital', 'pwm', 'i2c_scl'], voltage: '3.3V', side: 'right', pinIndex: 1, notes: 'Reloj I2C por defecto (SCL)' },
      { gpio: '1', label: 'GPIO 1 (TX0 USB)', shortLabel: 'TX0/G1', aliases: ['TX0'], capabilities: ['digital', 'uart'], reservedBy: 'usb_serial', voltage: '3.3V', side: 'right', pinIndex: 2, notes: 'Usado por Monitor Serial USB' },
      { gpio: '3', label: 'GPIO 3 (RX0 USB)', shortLabel: 'RX0/G3', aliases: ['RX0'], capabilities: ['digital', 'uart'], reservedBy: 'usb_serial', voltage: '3.3V', side: 'right', pinIndex: 3, notes: 'Usado por Monitor Serial USB' },
      { gpio: '21', label: 'GPIO 21 (I2C SDA / PWM)', shortLabel: 'G21 SDA', aliases: ['SDA'], capabilities: ['digital', 'pwm', 'i2c_sda'], voltage: '3.3V', side: 'right', pinIndex: 4, notes: 'Datos I2C por defecto (SDA)' },
      { gpio: '19', label: 'GPIO 19 (MISO / PWM)', shortLabel: 'G19', aliases: ['MISO'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 5 },
      { gpio: '18', label: 'GPIO 18 (SCK / PWM)', shortLabel: 'G18', aliases: ['SCK', 'D18'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 6 },
      { gpio: '5', label: 'GPIO 5 (SS / PWM)', shortLabel: 'G5', aliases: ['SS', 'D5'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 7 },
      { gpio: '17', label: 'GPIO 17 (TX2 / PWM)', shortLabel: 'G17', aliases: ['TX2'], capabilities: ['digital', 'pwm', 'uart'], voltage: '3.3V', side: 'right', pinIndex: 8 },
      { gpio: '16', label: 'GPIO 16 (RX2 / PWM)', shortLabel: 'G16', aliases: ['RX2'], capabilities: ['digital', 'pwm', 'uart'], voltage: '3.3V', side: 'right', pinIndex: 9 },
      { gpio: '4', label: 'GPIO 4 (PWM / Touch)', shortLabel: 'G4', aliases: ['D4'], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'right', pinIndex: 10 },
      { gpio: '0', label: 'GPIO 0 (BOOT Strapping)', shortLabel: 'G0 BOOT', aliases: ['BOOT'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 11, notes: 'Strapping pin: controla modo bootloader' },
      { gpio: '2', label: 'GPIO 2 (LED Integrado · Strapping)', shortLabel: 'G2 LED', aliases: ['LED_BUILTIN', 'D2'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 12, notes: 'LED azul integrado + strapping de arranque' },
      { gpio: '15', label: 'GPIO 15 (Strapping · PWM)', shortLabel: 'G15', aliases: ['D15'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 13, notes: 'Strapping pin de log de arranque' },
      { gpio: '3V3', label: '3.3V Salida Regulada', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'right', pinIndex: 14 },
    ],
  },

  esp32_s3: {
    id: 'esp32_s3',
    name: 'ESP32-S3 DevKitC-1 (RGB GPIO 48)',
    shortName: 'ESP32-S3',
    family: 'ESP32',
    backendBoardType: 'ESP32',
    mcuChip: 'ESP32-S3 Dual-Core LX7 + IA Vector',
    voltage: '3.3V',
    logicNote: 'Lógica 3.3V · USB OTG nativo · LED RGB NeoPixel en GPIO 48',
    ledBuiltinPin: '48',
    i2cDefault: { sda: '8', scl: '9' },
    capabilities: {
      wifi: true,
      bluetooth: 'ble_only',
      adcResolutionBits: 12,
      adcPins: ['1', '2', '4', '5', '6', '7'],
      pwmPins: ['1', '2', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '21', '48'],
      pwmMaxDuty: 1023,
      interruptPins: ['1', '2', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '21'],
      touchPins: ['1', '2', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'],
      dacPins: [],
    },
    accentColor: '#38BDF8',
    pcbColor: '#0C2A3B',
    bomName: 'ESP32-S3 DevKitC-1',
    unitCostUsd: 9.5,
    pins: [
      { gpio: '3V3', label: '3.3V', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 0 },
      { gpio: '4', label: 'GPIO 4 (ADC1 / PWM)', shortLabel: 'G4', aliases: ['ADC4'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: '5', label: 'GPIO 5 (ADC1 / PWM)', shortLabel: 'G5', aliases: ['ADC5'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 2 },
      { gpio: '6', label: 'GPIO 6 (ADC1 / PWM)', shortLabel: 'G6', aliases: ['ADC6'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 3 },
      { gpio: '7', label: 'GPIO 7 (ADC1 / PWM)', shortLabel: 'G7', aliases: ['ADC7'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 4 },
      { gpio: '15', label: 'GPIO 15 (PWM)', shortLabel: 'G15', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'left', pinIndex: 5 },
      { gpio: '16', label: 'GPIO 16 (PWM)', shortLabel: 'G16', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'left', pinIndex: 6 },
      { gpio: '17', label: 'GPIO 17 (TX1 / PWM)', shortLabel: 'G17', aliases: ['TX1'], capabilities: ['digital', 'pwm', 'uart'], voltage: '3.3V', side: 'left', pinIndex: 7 },
      { gpio: '18', label: 'GPIO 18 (RX1 / PWM)', shortLabel: 'G18', aliases: ['RX1'], capabilities: ['digital', 'pwm', 'uart'], voltage: '3.3V', side: 'left', pinIndex: 8 },
      { gpio: '8', label: 'GPIO 8 (I2C SDA / PWM)', shortLabel: 'G8 SDA', aliases: ['SDA'], capabilities: ['digital', 'pwm', 'i2c_sda'], voltage: '3.3V', side: 'left', pinIndex: 9, notes: 'I2C SDA recomendado en ESP32-S3' },
      { gpio: '9', label: 'GPIO 9 (I2C SCL / PWM)', shortLabel: 'G9 SCL', aliases: ['SCL'], capabilities: ['digital', 'pwm', 'i2c_scl'], voltage: '3.3V', side: 'left', pinIndex: 10, notes: 'I2C SCL recomendado en ESP32-S3' },
      { gpio: 'GND_L', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'left', pinIndex: 11 },

      { gpio: '5V', label: '5V USB', shortLabel: '5V', aliases: ['VIN'], capabilities: ['power'], voltage: '5V', side: 'right', pinIndex: 0 },
      { gpio: '1', label: 'GPIO 1 (ADC1 / PWM)', shortLabel: 'G1', aliases: ['ADC1'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 1 },
      { gpio: '2', label: 'GPIO 2 (ADC1 / PWM)', shortLabel: 'G2', aliases: ['ADC2'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 2 },
      { gpio: '10', label: 'GPIO 10 (SPI CS / PWM)', shortLabel: 'G10', aliases: ['SS'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 3 },
      { gpio: '11', label: 'GPIO 11 (MOSI / PWM)', shortLabel: 'G11', aliases: ['MOSI'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 4 },
      { gpio: '12', label: 'GPIO 12 (SCK / PWM)', shortLabel: 'G12', aliases: ['SCK'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 5 },
      { gpio: '13', label: 'GPIO 13 (MISO / PWM)', shortLabel: 'G13', aliases: ['MISO'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 6 },
      { gpio: '14', label: 'GPIO 14 (PWM)', shortLabel: 'G14', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'right', pinIndex: 7 },
      { gpio: '21', label: 'GPIO 21 (PWM)', shortLabel: 'G21', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'right', pinIndex: 8 },
      { gpio: '48', label: 'GPIO 48 (RGB LED Integrado)', shortLabel: 'G48 RGB', aliases: ['RGB_LED', 'LED_BUILTIN'], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'right', pinIndex: 9, notes: 'LED RGB direccionable WS2812 integrado' },
      { gpio: '0', label: 'GPIO 0 (BOOT Strapping)', shortLabel: 'G0 BOOT', aliases: ['BOOT'], capabilities: ['digital'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 10 },
      { gpio: 'GND_R', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'right', pinIndex: 11 },
    ],
  },

  esp32_c3: {
    id: 'esp32_c3',
    name: 'ESP32-C3 SuperMini (LED GPIO 8)',
    shortName: 'ESP32-C3',
    family: 'ESP32',
    backendBoardType: 'ESP32',
    mcuChip: 'ESP32-C3 RISC-V 160MHz',
    voltage: '3.3V',
    logicNote: 'Lógica 3.3V · Ultra compacto RISC-V · LED integrado en GPIO 8 (activo bajo)',
    ledBuiltinPin: '8',
    ledActiveLow: true,
    i2cDefault: { sda: '6', scl: '7' },
    capabilities: {
      wifi: true,
      bluetooth: 'ble_only',
      adcResolutionBits: 12,
      adcPins: ['0', '1', '2', '3', '4'],
      pwmPins: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      pwmMaxDuty: 1023,
      interruptPins: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '10'],
      touchPins: [],
      dacPins: [],
    },
    accentColor: '#2DD4BF',
    pcbColor: '#0A2E2A',
    bomName: 'ESP32-C3 SuperMini',
    unitCostUsd: 4.0,
    pins: [
      { gpio: '5', label: 'GPIO 5 (PWM)', shortLabel: 'G5', aliases: ['D5'], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'left', pinIndex: 0 },
      { gpio: '6', label: 'GPIO 6 (I2C SDA / PWM)', shortLabel: 'G6 SDA', aliases: ['SDA'], capabilities: ['digital', 'pwm', 'i2c_sda'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: '7', label: 'GPIO 7 (I2C SCL / PWM)', shortLabel: 'G7 SCL', aliases: ['SCL'], capabilities: ['digital', 'pwm', 'i2c_scl'], voltage: '3.3V', side: 'left', pinIndex: 2 },
      { gpio: '8', label: 'GPIO 8 (LED Integrado · Strapping)', shortLabel: 'G8 LED', aliases: ['LED_BUILTIN'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'left', pinIndex: 3, notes: 'LED azul integrado (activo bajo)' },
      { gpio: '9', label: 'GPIO 9 (BOOT Strapping)', shortLabel: 'G9 BOOT', aliases: ['BOOT'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'left', pinIndex: 4 },
      { gpio: '10', label: 'GPIO 10 (PWM)', shortLabel: 'G10', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'left', pinIndex: 5 },
      { gpio: '20', label: 'GPIO 20 (RX0)', shortLabel: 'G20 RX', aliases: ['RX'], capabilities: ['digital', 'uart'], voltage: '3.3V', side: 'left', pinIndex: 6 },
      { gpio: '21', label: 'GPIO 21 (TX0)', shortLabel: 'G21 TX', aliases: ['TX'], capabilities: ['digital', 'uart'], voltage: '3.3V', side: 'left', pinIndex: 7 },

      { gpio: '5V', label: '5V USB', shortLabel: '5V', aliases: ['VBUS'], capabilities: ['power'], voltage: '5V', side: 'right', pinIndex: 0 },
      { gpio: 'GND', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'right', pinIndex: 1 },
      { gpio: '3V3', label: '3.3V', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'right', pinIndex: 2 },
      { gpio: '4', label: 'GPIO 4 (ADC / PWM)', shortLabel: 'G4/A4', aliases: ['A4'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 3 },
      { gpio: '3', label: 'GPIO 3 (ADC / PWM)', shortLabel: 'G3/A3', aliases: ['A3'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 4 },
      { gpio: '2', label: 'GPIO 2 (ADC · Strapping)', shortLabel: 'G2/A2', aliases: ['A2'], capabilities: ['digital', 'pwm', 'adc'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 5 },
      { gpio: '1', label: 'GPIO 1 (ADC / PWM)', shortLabel: 'G1/A1', aliases: ['A1'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 6 },
      { gpio: '0', label: 'GPIO 0 (ADC / PWM)', shortLabel: 'G0/A0', aliases: ['A0'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 7 },
    ],
  },

  esp8266_nodemcu: {
    id: 'esp8266_nodemcu',
    name: 'ESP8266 NodeMCU v3 (D0–D8 + A0)',
    shortName: 'NodeMCU 8266',
    family: 'ESP8266',
    backendBoardType: 'ESP32',
    mcuChip: 'ESP8266EX 80/160MHz Wi-Fi',
    voltage: '3.3V',
    logicNote: 'Lógica 3.3V · 1 canal analógico A0 (0–3.3V) · I2C en D2(SDA)/D1(SCL)',
    ledBuiltinPin: '2',
    ledActiveLow: true,
    i2cDefault: { sda: '4', scl: '5' },
    capabilities: {
      wifi: true,
      bluetooth: 'none',
      adcResolutionBits: 10,
      adcPins: ['A0'],
      pwmPins: ['5', '4', '0', '2', '14', '12', '13', '15'],
      pwmMaxDuty: 1023,
      interruptPins: ['5', '4', '14', '12', '13'],
      touchPins: [],
      dacPins: [],
    },
    accentColor: '#14B8A6',
    pcbColor: '#0A2930',
    bomName: 'ESP8266 NodeMCU v3 (CH340)',
    unitCostUsd: 4.5,
    pins: [
      { gpio: 'A0', label: 'A0 (ADC0 · Solo Entrada Analógica)', shortLabel: 'A0 ADC', aliases: ['ADC0'], capabilities: ['adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 0, notes: 'Único pin analógico 10-bit (0–1023)' },
      { gpio: '3V3_L', label: '3.3V', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: 'GND_L', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'left', pinIndex: 2 },
      { gpio: 'VIN', label: 'VIN (5V USB)', shortLabel: 'VIN 5V', aliases: ['5V'], capabilities: ['power'], voltage: '5V', side: 'left', pinIndex: 3 },
      { gpio: '16', label: 'D0 / GPIO 16 (Wake · Sin PWM)', shortLabel: 'D0/G16', aliases: ['D0'], capabilities: ['digital'], voltage: '3.3V', side: 'left', pinIndex: 4, notes: 'Deep-sleep wake; no soporta interrupciones ni I2C' },
      { gpio: '5', label: 'D1 / GPIO 5 (I2C SCL · PWM)', shortLabel: 'D1/G5 SCL', aliases: ['D1', 'SCL'], capabilities: ['digital', 'pwm', 'i2c_scl'], voltage: '3.3V', side: 'left', pinIndex: 5, notes: 'Pin seguro; SCL I2C por defecto' },
      { gpio: '4', label: 'D2 / GPIO 4 (I2C SDA · PWM)', shortLabel: 'D2/G4 SDA', aliases: ['D2', 'SDA'], capabilities: ['digital', 'pwm', 'i2c_sda'], voltage: '3.3V', side: 'left', pinIndex: 6, notes: 'Pin seguro; SDA I2C por defecto' },

      { gpio: '0', label: 'D3 / GPIO 0 (Strapping FLASH)', shortLabel: 'D3/G0', aliases: ['D3'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 0, notes: 'Si está en LOW al arrancar entra en modo flash' },
      { gpio: '2', label: 'D4 / GPIO 2 (LED Integrado · Strapping)', shortLabel: 'D4/G2 LED', aliases: ['D4', 'LED_BUILTIN'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 1, notes: 'LED azul integrado (activo bajo)' },
      { gpio: '14', label: 'D5 / GPIO 14 (HSPI CLK · PWM)', shortLabel: 'D5/G14', aliases: ['D5', 'SCK'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 2 },
      { gpio: '12', label: 'D6 / GPIO 12 (HSPI MISO · PWM)', shortLabel: 'D6/G12', aliases: ['D6', 'MISO'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 3 },
      { gpio: '13', label: 'D7 / GPIO 13 (HSPI MOSI · PWM)', shortLabel: 'D7/G13', aliases: ['D7', 'MOSI'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 4 },
      { gpio: '15', label: 'D8 / GPIO 15 (Strapping CS · PWM)', shortLabel: 'D8/G15', aliases: ['D8', 'SS'], capabilities: ['digital', 'pwm', 'spi'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 5, notes: 'Debe estar en LOW al arrancar' },
      { gpio: 'GND_R', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'right', pinIndex: 6 },
    ],
  },

  esp8266_wemos_d1: {
    id: 'esp8266_wemos_d1',
    name: 'Wemos D1 Mini (ESP8266 Compacta)',
    shortName: 'Wemos D1 Mini',
    family: 'ESP8266',
    backendBoardType: 'ESP32',
    mcuChip: 'ESP-12F (ESP8266EX)',
    voltage: '3.3V',
    logicNote: 'Lógica 3.3V · Factor de forma mini · D1(SCL)/D2(SDA) + A0',
    ledBuiltinPin: '2',
    ledActiveLow: true,
    i2cDefault: { sda: '4', scl: '5' },
    capabilities: {
      wifi: true,
      bluetooth: 'none',
      adcResolutionBits: 10,
      adcPins: ['A0'],
      pwmPins: ['5', '4', '0', '2', '14', '12', '13', '15'],
      pwmMaxDuty: 1023,
      interruptPins: ['5', '4', '14', '12', '13'],
      touchPins: [],
      dacPins: [],
    },
    accentColor: '#06B6D4',
    pcbColor: '#0A2738',
    bomName: 'Wemos D1 Mini (ESP8266)',
    unitCostUsd: 3.8,
    pins: [
      { gpio: 'A0', label: 'A0 (Analógico 0–3.3V)', shortLabel: 'A0', aliases: ['ADC0'], capabilities: ['adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 0 },
      { gpio: '16', label: 'D0 / GPIO 16', shortLabel: 'D0/G16', aliases: ['D0'], capabilities: ['digital'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: '14', label: 'D5 / GPIO 14 (SCK / PWM)', shortLabel: 'D5/G14', aliases: ['D5'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 2 },
      { gpio: '12', label: 'D6 / GPIO 12 (MISO / PWM)', shortLabel: 'D6/G12', aliases: ['D6'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 3 },
      { gpio: '13', label: 'D7 / GPIO 13 (MOSI / PWM)', shortLabel: 'D7/G13', aliases: ['D7'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 4 },
      { gpio: '15', label: 'D8 / GPIO 15 (Strapping)', shortLabel: 'D8/G15', aliases: ['D8'], capabilities: ['digital', 'pwm', 'spi'], strapping: true, voltage: '3.3V', side: 'left', pinIndex: 5 },
      { gpio: '3V3', label: '3.3V', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 6 },

      { gpio: '5', label: 'D1 / GPIO 5 (I2C SCL / PWM)', shortLabel: 'D1/G5 SCL', aliases: ['D1', 'SCL'], capabilities: ['digital', 'pwm', 'i2c_scl'], voltage: '3.3V', side: 'right', pinIndex: 0 },
      { gpio: '4', label: 'D2 / GPIO 4 (I2C SDA / PWM)', shortLabel: 'D2/G4 SDA', aliases: ['D2', 'SDA'], capabilities: ['digital', 'pwm', 'i2c_sda'], voltage: '3.3V', side: 'right', pinIndex: 1 },
      { gpio: '0', label: 'D3 / GPIO 0 (Strapping)', shortLabel: 'D3/G0', aliases: ['D3'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 2 },
      { gpio: '2', label: 'D4 / GPIO 2 (LED Integrado)', shortLabel: 'D4/G2 LED', aliases: ['D4', 'LED_BUILTIN'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 3 },
      { gpio: 'GND', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'right', pinIndex: 4 },
      { gpio: '5V', label: '5V', shortLabel: '5V', aliases: ['VIN'], capabilities: ['power'], voltage: '5V', side: 'right', pinIndex: 5 },
    ],
  },

  esp8266_oled_096: {
    id: 'esp8266_oled_096',
    name: 'ESP8266 0.96" OLED Module (HW-364A)',
    shortName: 'ESP8266 OLED 0.96"',
    family: 'ESP8266',
    backendBoardType: 'ESP32',
    mcuChip: 'ESP8266 + Pantalla SSD1306 128×64 I2C',
    voltage: '3.3V',
    logicNote: 'OLED Integrada SSD1306 (0x3C): SDA = GPIO14 (D6), SCL = GPIO12 (D5) · LED = GPIO2 (D4)',
    ledBuiltinPin: '2',
    ledActiveLow: true,
    i2cDefault: { sda: '14', scl: '12' },
    hasIntegratedOled: true,
    oledConfig: {
      driver: 'SSD1306',
      width: 128,
      height: 64,
      address: '0x3C',
      sdaGpio: '14',
      sclGpio: '12',
      sdaLabel: 'D6 / GPIO14',
      sclLabel: 'D5 / GPIO12',
    },
    capabilities: {
      wifi: true,
      bluetooth: 'none',
      adcResolutionBits: 10,
      adcPins: ['A0'],
      pwmPins: ['5', '4', '0', '2', '13', '15'],
      pwmMaxDuty: 1023,
      interruptPins: ['5', '4', '13'],
      touchPins: [],
      dacPins: [],
    },
    accentColor: '#00F5D4',
    pcbColor: '#062C2E',
    bomName: 'Módulo NodeMCU ESP8266 con Pantalla OLED 0.96" (HW-364A)',
    unitCostUsd: 7.9,
    pins: [
      { gpio: 'A0', label: 'A0 (ADC0 · Analógico 0–3.3V)', shortLabel: 'A0 ADC', aliases: ['ADC0'], capabilities: ['adc'], inputOnly: true, voltage: '3.3V', side: 'left', pinIndex: 0 },
      { gpio: '3V3_L', label: '3.3V', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: 'GND_L', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'left', pinIndex: 2 },
      { gpio: 'VIN', label: 'VIN (5V USB)', shortLabel: 'VIN 5V', aliases: ['5V'], capabilities: ['power'], voltage: '5V', side: 'left', pinIndex: 3 },
      { gpio: '16', label: 'D0 / GPIO 16 (Digital libre)', shortLabel: 'D0/G16', aliases: ['D0'], capabilities: ['digital'], voltage: '3.3V', side: 'left', pinIndex: 4 },
      { gpio: '5', label: 'D1 / GPIO 5 (GPIO / PWM libre)', shortLabel: 'D1/G5', aliases: ['D1'], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'left', pinIndex: 5, notes: 'Pin libre recomendado para sensores/relés' },
      { gpio: '4', label: 'D2 / GPIO 4 (GPIO / PWM libre)', shortLabel: 'D2/G4', aliases: ['D2'], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'left', pinIndex: 6, notes: 'Pin libre recomendado para sensores/servo' },

      { gpio: '0', label: 'D3 / GPIO 0 (Strapping FLASH)', shortLabel: 'D3/G0', aliases: ['D3'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 0 },
      { gpio: '2', label: 'D4 / GPIO 2 (LED Integrado · Strapping)', shortLabel: 'D4/G2 LED', aliases: ['D4', 'LED_BUILTIN'], capabilities: ['digital', 'pwm'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 1, notes: 'LED azul integrado (activo bajo)' },
      { gpio: '12', label: 'D5 / GPIO 12 (RESERVADO OLED SCL)', shortLabel: 'D5/G12 OLED SCL', aliases: ['D5', 'SCL', 'OLED_SCL'], capabilities: ['digital', 'i2c_scl'], reservedBy: 'oled_i2c', voltage: '3.3V', side: 'right', pinIndex: 2, notes: 'Conectado internamente al SCL de la OLED 0.96" (0x3C)' },
      { gpio: '14', label: 'D6 / GPIO 14 (RESERVADO OLED SDA)', shortLabel: 'D6/G14 OLED SDA', aliases: ['D6', 'SDA', 'OLED_SDA'], capabilities: ['digital', 'i2c_sda'], reservedBy: 'oled_i2c', voltage: '3.3V', side: 'right', pinIndex: 3, notes: 'Conectado internamente al SDA de la OLED 0.96" (0x3C)' },
      { gpio: '13', label: 'D7 / GPIO 13 (GPIO / PWM libre)', shortLabel: 'D7/G13', aliases: ['D7'], capabilities: ['digital', 'pwm', 'spi'], voltage: '3.3V', side: 'right', pinIndex: 4, notes: 'Pin libre de propósito general' },
      { gpio: '15', label: 'D8 / GPIO 15 (Strapping · PWM)', shortLabel: 'D8/G15', aliases: ['D8'], capabilities: ['digital', 'pwm', 'spi'], strapping: true, voltage: '3.3V', side: 'right', pinIndex: 5, notes: 'Strapping pin (LOW al arrancar)' },
      { gpio: 'GND_R', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'right', pinIndex: 6 },
    ],
  },

  arduino_uno: {
    id: 'arduino_uno',
    name: 'Arduino UNO R3 (ATmega328P)',
    shortName: 'Arduino UNO',
    family: 'Arduino',
    backendBoardType: 'Arduino',
    mcuChip: 'ATmega328P 16MHz (5V)',
    voltage: '5V',
    logicNote: 'Lógica 5V · PWM en D3, D5, D6, D9, D10, D11 · I2C en A4(SDA)/A5(SCL)',
    ledBuiltinPin: '13',
    i2cDefault: { sda: 'A4', scl: 'A5' },
    capabilities: {
      wifi: false,
      bluetooth: 'none',
      adcResolutionBits: 10,
      adcPins: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'],
      pwmPins: ['3', '5', '6', '9', '10', '11'],
      pwmMaxDuty: 255,
      interruptPins: ['2', '3'],
      touchPins: [],
      dacPins: [],
    },
    accentColor: '#10B981',
    pcbColor: '#0A3B36',
    bomName: 'Arduino UNO R3 (ATmega328P)',
    unitCostUsd: 9.0,
    pins: [
      { gpio: '5V', label: '5V Regulado', shortLabel: '5V', aliases: ['5V'], capabilities: ['power'], voltage: '5V', side: 'left', pinIndex: 0 },
      { gpio: '3V3', label: '3.3V (50mA máx)', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: 'GND_L', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'left', pinIndex: 2 },
      { gpio: 'A0', label: 'A0 (Analógico / Digital 14)', shortLabel: 'A0', aliases: ['14'], capabilities: ['digital', 'adc'], voltage: '5V', side: 'left', pinIndex: 3 },
      { gpio: 'A1', label: 'A1 (Analógico / Digital 15)', shortLabel: 'A1', aliases: ['15'], capabilities: ['digital', 'adc'], voltage: '5V', side: 'left', pinIndex: 4 },
      { gpio: 'A2', label: 'A2 (Analógico / Digital 16)', shortLabel: 'A2', aliases: ['16'], capabilities: ['digital', 'adc'], voltage: '5V', side: 'left', pinIndex: 5 },
      { gpio: 'A3', label: 'A3 (Analógico / Digital 17)', shortLabel: 'A3', aliases: ['17'], capabilities: ['digital', 'adc'], voltage: '5V', side: 'left', pinIndex: 6 },
      { gpio: 'A4', label: 'A4 (I2C SDA / Analógico)', shortLabel: 'A4 SDA', aliases: ['SDA', '18'], capabilities: ['digital', 'adc', 'i2c_sda'], voltage: '5V', side: 'left', pinIndex: 7 },
      { gpio: 'A5', label: 'A5 (I2C SCL / Analógico)', shortLabel: 'A5 SCL', aliases: ['SCL', '19'], capabilities: ['digital', 'adc', 'i2c_scl'], voltage: '5V', side: 'left', pinIndex: 8 },

      { gpio: '13', label: 'D13 (LED Integrado / SCK)', shortLabel: 'D13 LED', aliases: ['LED_BUILTIN', 'D13'], capabilities: ['digital', 'spi'], voltage: '5V', side: 'right', pinIndex: 0 },
      { gpio: '12', label: 'D12 (MISO)', shortLabel: 'D12', aliases: ['D12'], capabilities: ['digital', 'spi'], voltage: '5V', side: 'right', pinIndex: 1 },
      { gpio: '11', label: 'D11 (~PWM / MOSI)', shortLabel: '~D11', aliases: ['D11'], capabilities: ['digital', 'pwm', 'spi'], voltage: '5V', side: 'right', pinIndex: 2 },
      { gpio: '10', label: 'D10 (~PWM / SS)', shortLabel: '~D10', aliases: ['D10'], capabilities: ['digital', 'pwm', 'spi'], voltage: '5V', side: 'right', pinIndex: 3 },
      { gpio: '9', label: 'D9 (~PWM)', shortLabel: '~D9', aliases: ['D9'], capabilities: ['digital', 'pwm'], voltage: '5V', side: 'right', pinIndex: 4 },
      { gpio: '8', label: 'D8', shortLabel: 'D8', aliases: ['D8'], capabilities: ['digital'], voltage: '5V', side: 'right', pinIndex: 5 },
      { gpio: '7', label: 'D7', shortLabel: 'D7', aliases: ['D7'], capabilities: ['digital'], voltage: '5V', side: 'right', pinIndex: 6 },
      { gpio: '6', label: 'D6 (~PWM)', shortLabel: '~D6', aliases: ['D6'], capabilities: ['digital', 'pwm'], voltage: '5V', side: 'right', pinIndex: 7 },
      { gpio: '5', label: 'D5 (~PWM)', shortLabel: '~D5', aliases: ['D5'], capabilities: ['digital', 'pwm'], voltage: '5V', side: 'right', pinIndex: 8 },
      { gpio: '4', label: 'D4', shortLabel: 'D4', aliases: ['D4'], capabilities: ['digital'], voltage: '5V', side: 'right', pinIndex: 9 },
      { gpio: '3', label: 'D3 (~PWM / INT1)', shortLabel: '~D3', aliases: ['D3'], capabilities: ['digital', 'pwm'], voltage: '5V', side: 'right', pinIndex: 10 },
      { gpio: '2', label: 'D2 (INT0)', shortLabel: 'D2', aliases: ['D2'], capabilities: ['digital'], voltage: '5V', side: 'right', pinIndex: 11 },
    ],
  },

  stm32_bluepill: {
    id: 'stm32_bluepill',
    name: 'STM32F103C8T6 BluePill (PC13)',
    shortName: 'STM32 BluePill',
    family: 'STM32',
    backendBoardType: 'STM32',
    mcuChip: 'ARM Cortex-M3 72MHz',
    voltage: '3.3V',
    logicNote: 'Lógica 3.3V · LED integrado en PC13 (activo bajo) · I2C1 en PB7(SDA)/PB6(SCL)',
    ledBuiltinPin: 'PC13',
    ledActiveLow: true,
    i2cDefault: { sda: 'PB7', scl: 'PB6' },
    capabilities: {
      wifi: false,
      bluetooth: 'none',
      adcResolutionBits: 12,
      adcPins: ['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PB0', 'PB1'],
      pwmPins: ['PA0', 'PA1', 'PA2', 'PA3', 'PA6', 'PA7', 'PB0', 'PB1', 'PB6', 'PB7', 'PB8', 'PB9'],
      pwmMaxDuty: 1023,
      interruptPins: ['PA0', 'PA1', 'PA2', 'PA3', 'PA4', 'PA5', 'PA6', 'PA7', 'PB0', 'PB1', 'PB6', 'PB7', 'PB8', 'PB9', 'PB10', 'PB11'],
      touchPins: [],
      dacPins: [],
    },
    accentColor: '#FF00E5',
    pcbColor: '#111E42',
    bomName: 'STM32F103C8T6 BluePill',
    unitCostUsd: 4.5,
    pins: [
      { gpio: 'PC13', label: 'PC13 (LED Integrado)', shortLabel: 'PC13 LED', aliases: ['LED_BUILTIN'], capabilities: ['digital'], voltage: '3.3V', side: 'left', pinIndex: 0, notes: 'LED verde integrado (activo bajo)' },
      { gpio: 'PA0', label: 'PA0 (ADC0 / PWM)', shortLabel: 'PA0/A0', aliases: ['A0'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 1 },
      { gpio: 'PA1', label: 'PA1 (ADC1 / PWM)', shortLabel: 'PA1/A1', aliases: ['A1'], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'left', pinIndex: 2 },
      { gpio: 'PA2', label: 'PA2 (ADC2 / TX2)', shortLabel: 'PA2', aliases: ['A2'], capabilities: ['digital', 'pwm', 'adc', 'uart'], voltage: '3.3V', side: 'left', pinIndex: 3 },
      { gpio: 'PA3', label: 'PA3 (ADC3 / RX2)', shortLabel: 'PA3', aliases: ['A3'], capabilities: ['digital', 'pwm', 'adc', 'uart'], voltage: '3.3V', side: 'left', pinIndex: 4 },
      { gpio: 'PA4', label: 'PA4 (SPI CS / ADC)', shortLabel: 'PA4', aliases: ['SS'], capabilities: ['digital', 'adc', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 5 },
      { gpio: 'PA5', label: 'PA5 (SPI SCK / ADC)', shortLabel: 'PA5', aliases: ['SCK'], capabilities: ['digital', 'adc', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 6 },
      { gpio: 'PA6', label: 'PA6 (SPI MISO / PWM)', shortLabel: 'PA6', aliases: ['MISO'], capabilities: ['digital', 'pwm', 'adc', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 7 },
      { gpio: 'PA7', label: 'PA7 (SPI MOSI / PWM)', shortLabel: 'PA7', aliases: ['MOSI'], capabilities: ['digital', 'pwm', 'adc', 'spi'], voltage: '3.3V', side: 'left', pinIndex: 8 },
      { gpio: '3V3', label: '3.3V', shortLabel: '3.3V', aliases: ['3V3'], capabilities: ['power'], voltage: '3.3V', side: 'left', pinIndex: 9 },

      { gpio: 'PB11', label: 'PB11 (I2C2 SDA)', shortLabel: 'PB11', aliases: [], capabilities: ['digital', 'i2c_sda'], voltage: '3.3V', side: 'right', pinIndex: 0 },
      { gpio: 'PB10', label: 'PB10 (I2C2 SCL)', shortLabel: 'PB10', aliases: [], capabilities: ['digital', 'i2c_scl'], voltage: '3.3V', side: 'right', pinIndex: 1 },
      { gpio: 'PB1', label: 'PB1 (ADC / PWM)', shortLabel: 'PB1', aliases: [], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 2 },
      { gpio: 'PB0', label: 'PB0 (ADC / PWM)', shortLabel: 'PB0', aliases: [], capabilities: ['digital', 'pwm', 'adc'], voltage: '3.3V', side: 'right', pinIndex: 3 },
      { gpio: 'PB6', label: 'PB6 (I2C1 SCL / PWM)', shortLabel: 'PB6 SCL', aliases: ['SCL'], capabilities: ['digital', 'pwm', 'i2c_scl'], voltage: '3.3V', side: 'right', pinIndex: 4 },
      { gpio: 'PB7', label: 'PB7 (I2C1 SDA / PWM)', shortLabel: 'PB7 SDA', aliases: ['SDA'], capabilities: ['digital', 'pwm', 'i2c_sda'], voltage: '3.3V', side: 'right', pinIndex: 5 },
      { gpio: 'PB8', label: 'PB8 (PWM)', shortLabel: 'PB8', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'right', pinIndex: 6 },
      { gpio: 'PB9', label: 'PB9 (PWM)', shortLabel: 'PB9', aliases: [], capabilities: ['digital', 'pwm'], voltage: '3.3V', side: 'right', pinIndex: 7 },
      { gpio: '5V', label: '5V USB', shortLabel: '5V', aliases: ['5V'], capabilities: ['power'], voltage: '5V', side: 'right', pinIndex: 8 },
      { gpio: 'GND', label: 'GND', shortLabel: 'GND', aliases: ['GND'], capabilities: ['gnd'], voltage: '0V', side: 'right', pinIndex: 9 },
    ],
  },
};

export const BOARD_PROFILE_LIST: BoardProfile[] = Object.values(BOARD_PROFILES);

export function isValidBoardProfileId(value: unknown): value is BoardProfileId {
  return typeof value === 'string' && value in BOARD_PROFILES;
}

export function getDefaultProfileForBoardType(
  boardType?: BoardType | null,
  adminDefaultProfile?: string | null,
): BoardProfileId {
  if (boardType === 'Arduino') return 'arduino_uno';
  if (boardType === 'STM32') return 'stm32_bluepill';
  if (isValidBoardProfileId(adminDefaultProfile)) {
    const adminProfile = BOARD_PROFILES[adminDefaultProfile];
    if (!boardType || adminProfile.backendBoardType === boardType) {
      return adminDefaultProfile;
    }
  }
  return 'esp32_devkit_v1';
}

export function getBoardProfile(
  profileId?: string | null,
  fallbackBoardType?: BoardType | null,
  adminDefaultProfile?: string | null,
): BoardProfile {
  if (isValidBoardProfileId(profileId)) {
    return BOARD_PROFILES[profileId];
  }
  return BOARD_PROFILES[getDefaultProfileForBoardType(fallbackBoardType, adminDefaultProfile)];
}

export function findBoardPin(profile: BoardProfile, gpio: string): BoardPinDef | undefined {
  const normalized = String(gpio || '').trim().toUpperCase();
  return profile.pins.find(
    (p) =>
      p.gpio.toUpperCase() === normalized ||
      p.aliases.some((alias) => alias.toUpperCase() === normalized),
  );
}

export function getDynamicPinOptions(
  profileId: BoardProfileId,
  mode: 'digital' | 'analog' | 'pwm' | 'output' | 'interrupt' | 'touch' | 'dac' = 'digital',
): [string, string][] {
  const profile = BOARD_PROFILES[profileId] || BOARD_PROFILES.esp32_devkit_v1;
  const mapFromList = (list: string[], emptyLabel: string): [string, string][] => {
    if (list.length === 0) return [[emptyLabel, 'NONE']];
    return list.map((gpio) => {
      const def = findBoardPin(profile, gpio);
      return [def ? def.label : `GPIO ${gpio}`, gpio];
    });
  };

  if (mode === 'analog') {
    return mapFromList(profile.capabilities.adcPins, 'Sin ADC en placa');
  }
  if (mode === 'pwm') {
    return mapFromList(profile.capabilities.pwmPins, 'Sin PWM en placa');
  }
  if (mode === 'interrupt') {
    return mapFromList(profile.capabilities.interruptPins, 'Sin IRQ en placa');
  }
  if (mode === 'touch') {
    return mapFromList(profile.capabilities.touchPins, 'Sin pin táctil en placa');
  }
  if (mode === 'dac') {
    return mapFromList(profile.capabilities.dacPins, 'Sin DAC en placa');
  }

  const selectable = profile.pins.filter((p) => {
    if (p.capabilities.includes('power') || p.capabilities.includes('gnd')) return false;
    if (mode === 'output') return p.capabilities.includes('digital');
    return p.capabilities.includes('digital') || p.capabilities.includes('adc');
  });

  if (selectable.length === 0) {
    return [['GPIO 2', '2']];
  }

  return selectable.map((p) => [p.label, p.gpio]);
}

export function getDefaultPinForRole(
  profileId: BoardProfileId,
  role: 'digital' | 'output' | 'pwm' | 'analog' | 'trig' | 'echo' | 'in1' | 'in2',
): string {
  const profile = BOARD_PROFILES[profileId] || BOARD_PROFILES.esp32_devkit_v1;
  const safeOutputs = profile.pins.filter(
    (p) =>
      p.capabilities.includes('digital') &&
      !p.inputOnly &&
      !p.reservedBy &&
      !p.strapping &&
      !p.capabilities.includes('power') &&
      !p.capabilities.includes('gnd'),
  );
  const adcPins = profile.pins.filter((p) => p.capabilities.includes('adc'));
  const pwmPins = safeOutputs.filter((p) => p.capabilities.includes('pwm'));

  switch (role) {
    case 'analog':
      return adcPins[0]?.gpio || profile.ledBuiltinPin;
    case 'pwm':
      return pwmPins[0]?.gpio || safeOutputs[0]?.gpio || profile.ledBuiltinPin;
    case 'trig':
      return safeOutputs[0]?.gpio || profile.ledBuiltinPin;
    case 'echo':
      return safeOutputs[1]?.gpio || safeOutputs[0]?.gpio || profile.ledBuiltinPin;
    case 'in1':
      return safeOutputs[2]?.gpio || safeOutputs[0]?.gpio || profile.ledBuiltinPin;
    case 'in2':
      return safeOutputs[3]?.gpio || safeOutputs[1]?.gpio || profile.ledBuiltinPin;
    case 'output':
    case 'digital':
    default:
      return safeOutputs[0]?.gpio || profile.ledBuiltinPin;
  }
}
