// =============================================================================
// MODELOS 3D DE ALTA DEFINICIÓN PARA VISOR PCB THREE.JS (ESP32 Y PANTALLA OLED)
// =============================================================================

import * as THREE from 'three';
import type { Pcb3DComponentMeshSpec } from './pcb3DGeometry';

function makeCrispTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Textura procedural HD para la superficie superior del módulo ESP32 / ESP32-S3 / NodeMCU:
 * PCB mate, antena Wi-Fi meandro dorada, anillos de pines y serigrafía nítida de cada pin.
 */
function paintEsp32CarrierTexture(comp: Pcb3DComponentMeshSpec): HTMLCanvasElement {
  const isNodeMcu = comp.defId === 'mcu_esp8266_nodemcu';
  const isS3 = comp.defId === 'mcu_esp32_s3';
  const cw = 768;
  const ch = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  // 1. Sustrato PCB mate
  ctx.fillStyle = isNodeMcu ? '#0B2244' : '#121821';
  ctx.fillRect(0, 0, cw, ch);

  // Micro-textura sutil de fibra FR-4 bajo máscara
  ctx.strokeStyle = isNodeMcu ? 'rgba(56, 189, 248, 0.05)' : 'rgba(148, 163, 184, 0.04)';
  ctx.lineWidth = 1;
  for (let y = 0; y < ch; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
  }

  // Borde perimetral de serigrafía
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, cw - 20, ch - 20);

  // 2. Zona Keep-Out de Antena Wi-Fi 2.4 GHz (meandro dorado realista en borde superior)
  const antX = cw * 0.24;
  const antW = cw * 0.52;
  const antTop = 26;
  const antH = 128;
  ctx.fillStyle = '#090D14';
  ctx.fillRect(antX, antTop, antW, antH);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(antX, antTop, antW, antH);

  // Trazo de antena meandro dorada (ENIG)
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 11;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  const steps = 6;
  const stepW = (antW - 44) / steps;
  const x0 = antX + 22;
  const yBot = antTop + antH - 18;
  const yTop = antTop + 20;
  ctx.moveTo(x0, yBot);
  for (let i = 0; i < steps; i++) {
    const sx = x0 + i * stepW;
    ctx.lineTo(sx, yTop);
    ctx.lineTo(sx + stepW * 0.52, yTop);
    ctx.lineTo(sx + stepW * 0.52, yBot);
    if (i < steps - 1) {
      ctx.lineTo(sx + stepW, yBot);
    }
  }
  ctx.stroke();

  // Brillo especular sobre la antena
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 3. Orificios de montaje en esquinas (especialmente característicos en NodeMCU)
  const holeR = isNodeMcu ? 22 : 13;
  const corners = [
    [36, 36],
    [cw - 36, 36],
    [36, ch - 36],
    [cw - 36, ch - 36],
  ];
  for (const [hx, hy] of corners) {
    ctx.beginPath();
    ctx.arc(hx, hy, holeR + 7, 0, Math.PI * 2);
    ctx.fillStyle = '#EAB308';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, holeR, 0, Math.PI * 2);
    ctx.fillStyle = '#05080D';
    ctx.fill();
  }

  // 4. Pistas sutiles en cobre cubierto de máscara hacia pines laterales
  const bw = Math.max(1, comp.bodyWidthMm);
  const bh = Math.max(1, comp.bodyHeightMm);
  const mmToCanvasX = (relX: number) => ((relX + bw / 2) / bw) * cw;
  const mmToCanvasY = (relY: number) => ((relY + bh / 2) / bh) * ch;

  ctx.strokeStyle = isNodeMcu ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 4;
  for (const pin of comp.pinLabels) {
    const px = mmToCanvasX(pin.relXMm);
    const py = mmToCanvasY(pin.relYMm);
    const dir = pin.relXMm < 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dir * 75, py);
    ctx.stroke();
  }

  // 5. Pads dorados y serigrafía nítida de cada pin (adaptada para 30 pines reales)
  const isHighPinCount = comp.pinLabels.length > 20;
  ctx.font = isHighPinCount ? 'bold 17px monospace' : 'bold 21px monospace';
  ctx.textBaseline = 'middle';
  for (const pin of comp.pinLabels) {
    const px = mmToCanvasX(pin.relXMm);
    const py = mmToCanvasY(pin.relYMm);
    const isLeft = pin.relXMm < 0;
    const padOuterR = isHighPinCount ? 13 : 16;
    const padInnerR = isHighPinCount ? 6 : 7.5;

    // Pad circular dorado ENIG
    ctx.beginPath();
    ctx.arc(px, py, padOuterR, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, padInnerR, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();

    // Etiqueta del pin en blanco nítido (normalizando GND2 -> GND)
    const displayLabel = pin.pinId === 'GND2' ? 'GND' : pin.pinId.slice(0, 6);
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = isLeft ? 'left' : 'right';
    const labelX = isLeft ? px + padOuterR + 7 : px - padOuterR - 7;
    ctx.fillText(displayLabel, labelX, py);
  }

  // 6. Serigrafía central de marca, botones y LEDs
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(
    isNodeMcu ? 'NodeMCU ESP8266' : isS3 ? 'ESP32-S3 DevKitC' : 'ESP32 DevKit V1',
    cw / 2,
    ch * 0.59,
  );
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(comp.refDes || 'U1', cw / 2, ch * 0.625);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(isNodeMcu ? 'RST' : 'EN', cw * 0.27, ch * 0.855);
  ctx.fillText(isNodeMcu ? 'FLASH' : 'BOOT', cw * 0.73, ch * 0.855);
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = '#FCA5A5';
  ctx.fillText('PWR', cw * 0.34, ch * 0.765);
  ctx.fillStyle = '#93C5FD';
  ctx.fillText(isNodeMcu ? 'D4' : 'IO2', cw * 0.66, ch * 0.765);

  return canvas;
}

/**
 * Textura metálica láser-grabada para el blindaje RF del módulo ESP32 / ESP8266.
 */
function paintEsp32RfShieldTexture(comp: Pcb3DComponentMeshSpec): HTMLCanvasElement {
  const isNodeMcu = comp.defId === 'mcu_esp8266_nodemcu';
  const isS3 = comp.defId === 'mcu_esp32_s3';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#D8E0EA');
  grad.addColorStop(0.5, '#B8C4D4');
  grad.addColorStop(1, '#94A3B8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Líneas de cepillado metálico fino
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 512; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Marco grabado láser
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 472, 472);

  // Icono Wi-Fi grabado
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  for (const r of [28, 52, 76]) {
    ctx.beginPath();
    ctx.arc(256, 175, r, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
  }
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(256, 178, 10, 0, Math.PI * 2);
  ctx.fill();

  // Tipografía láser nítida
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(isNodeMcu ? 'ESP-12E' : isS3 ? 'ESP32-S3' : 'ESP-WROOM-32', 256, 265);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#1E293B';
  ctx.fillText(isNodeMcu ? 'Wi-Fi 802.11 b/g/n' : 'Wi-Fi + BLE 5 · 240MHz', 256, 320);
  ctx.font = '22px monospace';
  ctx.fillStyle = '#334155';
  ctx.fillText('ISM 2.4GHz · 3.3V', 256, 370);
  ctx.font = 'bold 20px monospace';
  ctx.fillText('CE  FC  RoHS', 256, 435);

  return canvas;
}

/**
 * Construye el modelo 3D de alta definición para ESP32 DevKit, ESP32-S3 y NodeMCU ESP8266.
 */
export function buildHighResEsp32Model3D(
  comp: Pcb3DComponentMeshSpec,
  maxAnisotropy: number,
): THREE.Group {
  const group = new THREE.Group();
  const w = comp.bodyWidthMm;
  const h = comp.bodyHeightMm;
  const isNodeMcu = comp.defId === 'mcu_esp8266_nodemcu';
  const isS3 = comp.defId === 'mcu_esp32_s3';

  const carrierY = 6.4;
  const carrierThick = 1.6;
  const topSurfaceY = carrierY + carrierThick / 2;

  // Materiales reutilizables
  const darkPlastic = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.52, metalness: 0.08 });
  const icPlastic = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.12 });
  const metalBrushed = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.24 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.2 });
  const pcbEdgeMat = new THREE.MeshStandardMaterial({
    color: isNodeMcu ? 0x0b2244 : 0x16202c,
    roughness: 0.6,
  });

  // 1. Headers negros de doble fila 2.54 mm + pines dorados
  const leftPins = comp.pinLabels.filter((p) => p.relXMm < 0);
  const rightPins = comp.pinLabels.filter((p) => p.relXMm > 0);
  const headerLen = Math.max(12, h - 6.0);
  const leftX = leftPins.length ? leftPins[0].relXMm : -w / 2 + 1.5;
  const rightX = rightPins.length ? rightPins[0].relXMm : w / 2 - 1.5;

  for (const hx of [leftX, rightX]) {
    const headerBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.54, 5.4, headerLen),
      darkPlastic,
    );
    headerBar.position.set(hx, 3.0, 0);
    group.add(headerBar);
  }

  for (const pin of comp.pinLabels) {
    const pinTip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 2.2, 0.64), goldMat);
    pinTip.position.set(pin.relXMm, topSurfaceY + 0.55, pin.relYMm);
    group.add(pinTip);
  }

  // 2. Placa portadora ESP32 con textura HD en cara superior
  const carrierTex = makeCrispTexture(paintEsp32CarrierTexture(comp), maxAnisotropy);
  const carrierTopMat = new THREE.MeshStandardMaterial({
    map: carrierTex,
    roughness: 0.38,
    metalness: 0.12,
  });
  const carrierMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, carrierThick, h),
    [pcbEdgeMat, pcbEdgeMat, carrierTopMat, pcbEdgeMat, pcbEdgeMat, pcbEdgeMat],
  );
  carrierMesh.position.y = carrierY;
  group.add(carrierMesh);

  // 3. Blindaje metálico RF con grabado láser HD
  const shieldW = Math.min(18.0, w * 0.62);
  const shieldL = Math.min(18.5, h * 0.36);
  const shieldH = 2.9;
  const shieldTex = makeCrispTexture(paintEsp32RfShieldTexture(comp), maxAnisotropy);
  const shieldTopMat = new THREE.MeshStandardMaterial({
    map: shieldTex,
    metalness: 0.72,
    roughness: 0.28,
  });
  const shieldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(shieldW, shieldH, shieldL),
    [metalBrushed, metalBrushed, shieldTopMat, metalBrushed, metalBrushed, metalBrushed],
  );
  shieldMesh.position.set(0, topSurfaceY + shieldH / 2, -h * 0.16);
  group.add(shieldMesh);

  // 4. IC puente USB-UART (CP2102 QFN) y regulador AMS1117-3.3
  const cp2102 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.0, 5.0), icPlastic);
  cp2102.position.set(0, topSurfaceY + 0.5, h * 0.21);
  group.add(cp2102);

  const amsBody = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.5, 3.4), icPlastic);
  amsBody.position.set(-w * 0.14, topSurfaceY + 0.75, h * 0.34);
  const amsTab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 1.8), metalBrushed);
  amsTab.position.set(-w * 0.14, topSurfaceY + 0.25, h * 0.38);
  group.add(amsBody, amsTab);

  // 5. Botones táctiles 3D EN y BOOT (carcasa metálica + actuador oscuro)
  for (const bx of [-w * 0.23, w * 0.23]) {
    const swBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 4.2), metalBrushed);
    swBase.position.set(bx, topSurfaceY + 0.55, h * 0.41);
    const swCap = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.9, 14), darkPlastic);
    swCap.position.set(bx, topSurfaceY + 1.4, h * 0.41);
    group.add(swBase, swCap);
  }

  // 6. LEDs SMD PWR (rojo) e IO2/D4 (azul)
  const pwrLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.8, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.75, roughness: 0.2 }),
  );
  pwrLed.position.set(-w * 0.16, topSurfaceY + 0.4, h * 0.27);
  const ioLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.8, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.65, roughness: 0.2 }),
  );
  ioLed.position.set(w * 0.16, topSurfaceY + 0.4, h * 0.27);
  group.add(pwrLed, ioLed);

  // 7. Puerto USB (USB-C para ESP32-S3, Micro-USB para DevKit/NodeMCU)
  const usbW = isS3 ? 8.8 : 7.6;
  const usbH = isS3 ? 3.1 : 2.6;
  const usbL = 6.2;
  const usbShell = new THREE.Mesh(new THREE.BoxGeometry(usbW, usbH, usbL), metalBrushed);
  usbShell.position.set(0, topSurfaceY + usbH / 2, h / 2 - usbL * 0.32);
  const usbCavity = new THREE.Mesh(
    new THREE.BoxGeometry(usbW - 1.2, usbH - 1.0, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.8 }),
  );
  usbCavity.position.set(0, topSurfaceY + usbH / 2, h / 2 + usbL * 0.17);
  group.add(usbShell, usbCavity);

  return group;
}

/**
 * Textura procedural HD para la PCB portadora de la Pantalla OLED SSD1306 0.96".
 */
function paintOledCarrierTexture(comp: Pcb3DComponentMeshSpec): HTMLCanvasElement {
  const size = 768;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Sustrato azul marino clásico de módulos OLED SSD1306
  ctx.fillStyle = '#0A2246';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // 4 orificios de montaje M2 con anillo dorado
  const holes = [
    [66, 66],
    [size - 66, 66],
    [66, size - 66],
    [size - 66, size - 66],
  ];
  for (const [hx, hy] of holes) {
    ctx.beginPath();
    ctx.arc(hx, hy, 44, 0, Math.PI * 2);
    ctx.fillStyle = '#EAB308';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#05080D';
    ctx.fill();
  }

  // Serigrafía de pines I2C en borde superior (GND, VCC, SCL, SDA)
  const labels =
    comp.pinLabels.length >= 4
      ? comp.pinLabels.slice(0, 4).map((p) => p.pinId.toUpperCase().slice(0, 4))
      : ['GND', 'VCC', 'SCL', 'SDA'];
  const pinStartX = size * 0.33;
  const pinStepX = (size * 0.34) / 3;
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  labels.forEach((lbl, idx) => {
    const px = pinStartX + idx * pinStepX;
    const py = 62;
    // Pad dorado
    ctx.beginPath();
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();

    // Etiqueta blanca nítida debajo del pad
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(lbl, px, py + 44);
  });

  // Serigrafía inferior del módulo
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('0.96" OLED I2C · SSD1306', size / 2, size - 48);
  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`${comp.refDes || 'DISP1'} · 0x3C`, size / 2, size - 90);

  return canvas;
}

/**
 * Textura emisiva HD (1024×512) para el panel activo de la Pantalla OLED 128×64
 * con franja superior amarilla y zona principal cian (telemetría + forma de onda).
 */
function paintOledScreenTexture(comp: Pcb3DComponentMeshSpec): HTMLCanvasElement {
  const cw = 1024;
  const ch = 512;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  // Fondo negro puro OLED
  ctx.fillStyle = '#02060C';
  ctx.fillRect(0, 0, cw, ch);

  // Separador físico entre zona amarilla (filas 0-15) y zona cian (filas 16-63)
  const yellowH = 128;

  // --- ZONA AMARILLA SUPERIOR ---
  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 46px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAGIA-CONTROL', 36, 62);

  // Indicador I2C + barra de señal Wi-Fi
  ctx.textAlign = 'right';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('I2C 0x3C', cw - 36, 62);

  // Línea divisoria amarilla
  ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
  ctx.fillRect(28, yellowH - 12, cw - 56, 4);

  // --- ZONA CIAN PRINCIPAL ---
  ctx.fillStyle = '#22D3EE';
  ctx.textAlign = 'left';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(`OLED ${comp.refDes || 'U2'} READY`, 36, 188);

  ctx.font = 'bold 34px monospace';
  ctx.fillStyle = '#67E8F9';
  ctx.fillText('VCC: 3.3V   SDA/SCL: OK', 36, 248);

  // Marco de osciloscopio / telemetría en vivo
  const plotX = 36;
  const plotY = 292;
  const plotW = cw - 72;
  const plotH = 180;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(plotX, plotY, plotW, plotH);

  // Onda senoidal limpia en píxeles cian
  ctx.strokeStyle = '#00F5D4';
  ctx.lineWidth = 8;
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const x = plotX + 12 + t * (plotW - 24);
    const y = plotY + plotH / 2 - Math.sin(t * Math.PI * 4) * (plotH * 0.34);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Rejilla sutil de píxeles 128×64
  ctx.fillStyle = 'rgba(2, 6, 12, 0.22)';
  for (let y = 0; y < ch; y += 8) {
    ctx.fillRect(0, y, cw, 1.5);
  }

  return canvas;
}

/**
 * Construye el modelo 3D de alta definición para la Pantalla OLED I2C 0.96" (SSD1306).
 */
export function buildHighResOledModel3D(
  comp: Pcb3DComponentMeshSpec,
  maxAnisotropy: number,
): THREE.Group {
  const group = new THREE.Group();

  // Dimensiones reales estándar de un módulo OLED SSD1306 0.96": 27.0 × 27.3 mm
  const modW = Math.max(27.0, comp.bodyWidthMm);
  const modH = 27.3;
  const pcbThick = 1.6;
  const carrierY = 5.4;
  const topPcbY = carrierY + pcbThick / 2;

  // Desplazar el cuerpo del módulo para que el cabezal de 4 pines quede en z=0 (sobre los pads reales)
  const bodyCenterZ = modH / 2 - 2.3;

  const darkPlastic = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.2 });
  const pcbSideMat = new THREE.MeshStandardMaterial({ color: 0x0a2246, roughness: 0.55 });

  // 1. Cabezal de 4 pines (2.54 mm) anclado exactamente en los pads (z = 0)
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(10.4, 4.4, 2.54), darkPlastic);
  headerBar.position.set(0, 2.4, 0);
  group.add(headerBar);

  for (let i = 0; i < 4; i++) {
    const px = -3.81 + i * 2.54;
    const pinPost = new THREE.Mesh(new THREE.BoxGeometry(0.64, 2.2, 0.64), goldMat);
    pinPost.position.set(px, topPcbY + 0.45, 0);
    group.add(pinPost);
  }

  // 2. PCB portadora OLED con textura HD (agujeros M2 + etiquetas GND/VCC/SCL/SDA)
  const carrierTex = makeCrispTexture(paintOledCarrierTexture(comp), maxAnisotropy);
  const carrierTopMat = new THREE.MeshStandardMaterial({
    map: carrierTex,
    roughness: 0.35,
    metalness: 0.12,
  });
  const carrierMesh = new THREE.Mesh(
    new THREE.BoxGeometry(modW, pcbThick, modH),
    [pcbSideMat, pcbSideMat, carrierTopMat, pcbSideMat, pcbSideMat, pcbSideMat],
  );
  carrierMesh.position.set(0, carrierY, bodyCenterZ);
  group.add(carrierMesh);

  // 3. Bisel de vidrio negro brillante de la pantalla OLED
  const glassW = 24.8;
  const glassH = 16.8;
  const glassThick = 1.45;
  const glassZ = bodyCenterZ + 1.0;
  const glassBezel = new THREE.Mesh(
    new THREE.BoxGeometry(glassW, glassThick, glassH),
    new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.12, metalness: 0.25 }),
  );
  glassBezel.position.set(0, topPcbY + glassThick / 2, glassZ);
  group.add(glassBezel);

  // 4. Panel activo OLED emisivo (amarillo + cian) sobre el bisel
  const screenTex = makeCrispTexture(paintOledScreenTexture(comp), maxAnisotropy);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: screenTex,
    emissiveIntensity: 0.82,
    roughness: 0.18,
    metalness: 0.05,
  });
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(21.8, 11.2), screenMat);
  screenPlane.rotation.x = -Math.PI / 2;
  screenPlane.position.set(0, topPcbY + glassThick + 0.06, glassZ - 0.3);
  group.add(screenPlane);

  // 5. Cinta flexible FPC dorada/cobre en el borde inferior de la pantalla
  const fpcRibbon = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.35, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.45 }),
  );
  fpcRibbon.position.set(0, topPcbY + 0.35, glassZ + glassH / 2 + 1.2);
  group.add(fpcRibbon);

  return group;
}
