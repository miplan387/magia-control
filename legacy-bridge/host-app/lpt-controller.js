// Controlador modular de Puerto Paralelo (LPT) para direcciones base 0x378, 0x278, 0x3BC
const ALLOWED_ADDRESSES = new Set(['0x378', '0x278', '0x3BC']);

class LptController {
  constructor() {
    this.state = {
      '0x378': 0,
      '0x278': 0,
      '0x3BC': 0,
    };
    this.nativeDriver = null;
    try {
      // Si el usuario instala un binding nativo compatible (ej. inpout32 / parport), se utiliza aquí
      this.nativeDriver = require('parport');
    } catch {
      this.nativeDriver = null;
    }
  }

  writeByte(address, value) {
    const normalizedAddr = String(address || '0x378').toUpperCase();
    if (!ALLOWED_ADDRESSES.has(normalizedAddr)) {
      throw new Error(`Dirección LPT no permitida: ${normalizedAddr}`);
    }
    const safeByte = Math.max(0, Math.min(255, Number(value) & 0xff));
    this.state[normalizedAddr] = safeByte;

    if (this.nativeDriver && typeof this.nativeDriver.outb === 'function') {
      this.nativeDriver.outb(parseInt(normalizedAddr, 16), safeByte);
    }

    return {
      address: normalizedAddr,
      value: safeByte,
      hex: `0x${safeByte.toString(16).toUpperCase().padStart(2, '0')}`,
      binary: safeByte.toString(2).padStart(8, '0'),
      mode: this.nativeDriver ? 'hardware-native' : 'simulated-dev',
    };
  }

  readByte(address = '0x378') {
    const normalizedAddr = String(address).toUpperCase();
    return this.state[normalizedAddr] ?? 0;
  }
}

module.exports = { LptController };
