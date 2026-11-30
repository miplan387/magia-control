// =============================================================================
// EXPORTADOR DE MANUFACTURA PCB: GERBER RS-274X + EXCELLON .DRL + CPL + ZIP
// Compatible con JLCPCB / PCBWay / KiCad GerbView
// =============================================================================

import { getPcbPadWorldPositionMm } from './pcbFootprints';
import { parsePcbDocumentState } from './pcbTypes';
import type { PcbDocumentState, PcbPadShape, PcbPlacedFootprint } from './pcbTypes';

export type GerberLayerName = 'F.Cu' | 'B.Cu' | 'F.Mask' | 'B.Mask' | 'F.SilkS' | 'Edge.Cuts';

export interface GeneratedPcbFile {
  filename: string;
  content: string;
  layer: GerberLayerName | 'PTH.drl' | 'CPL.csv' | 'README.txt';
}

// Formato RS-274X %FSLAX46Y46*% en milímetros (1 mm = 1,000,000 unidades)
function fmtCoord46(mm: number): string {
  const scaled = Math.round(mm * 1_000_000);
  return String(scaled);
}

// Convierte Y de lienzo (arriba=0, abajo=+H) a sistema cartesiano PCB estándar (+Y hacia arriba)
function toPcbY(yCanvasMm: number, boardHeightMm: number): number {
  return boardHeightMm - yCanvasMm;
}

// Fuente vectorial minimalista 5x7 para trazar referencias (U1, R1...) en Gerber F.SilkS
const VECTOR_GLYPHS: Record<string, Array<[number, number, number, number]>> = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.4, 0.8, 0.4]],
  B: [[0, 0, 0, 1], [0, 1, 0.8, 1], [0.8, 1, 0.8, 0.55], [0, 0.5, 0.85, 0.5], [0.85, 0.5, 0.85, 0], [0, 0, 0.85, 0]],
  C: [[1, 0.9, 0.2, 1], [0.2, 1, 0, 0.5], [0, 0.5, 0.2, 0], [0.2, 0, 1, 0.1]],
  D: [[0, 0, 0, 1], [0, 1, 0.7, 1], [0.7, 1, 1, 0.5], [1, 0.5, 0.7, 0], [0.7, 0, 0, 0]],
  E: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0.5, 0.75, 0.5]],
  F: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0.5, 0.75, 0.5]],
  G: [[0.9, 0.9, 0.2, 1], [0.2, 1, 0, 0.5], [0, 0.5, 0.2, 0], [0.2, 0, 0.9, 0], [0.9, 0, 0.9, 0.45], [0.55, 0.45, 0.9, 0.45]],
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]],
  I: [[0.2, 1, 0.8, 1], [0.5, 1, 0.5, 0], [0.2, 0, 0.8, 0]],
  J: [[0.8, 1, 0.8, 0.2], [0.8, 0.2, 0.4, 0], [0.4, 0, 0, 0.25]],
  K: [[0, 0, 0, 1], [0.9, 1, 0, 0.45], [0.25, 0.6, 1, 0]],
  L: [[0, 1, 0, 0], [0, 0, 0.9, 0]],
  M: [[0, 0, 0, 1], [0, 1, 0.5, 0.45], [0.5, 0.45, 1, 1], [1, 1, 1, 0]],
  N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  O: [[0.2, 1, 0.8, 1], [0.8, 1, 1, 0.5], [1, 0.5, 0.8, 0], [0.8, 0, 0.2, 0], [0.2, 0, 0, 0.5], [0, 0.5, 0.2, 1]],
  P: [[0, 0, 0, 1], [0, 1, 0.85, 1], [0.85, 1, 0.85, 0.52], [0.85, 0.52, 0, 0.52]],
  Q: [[0.2, 1, 0.8, 1], [0.8, 1, 1, 0.5], [1, 0.5, 0.8, 0], [0.8, 0, 0.2, 0], [0.2, 0, 0, 0.5], [0, 0.5, 0.2, 1], [0.6, 0.25, 1, 0]],
  R: [[0, 0, 0, 1], [0, 1, 0.85, 1], [0.85, 1, 0.85, 0.55], [0.85, 0.55, 0, 0.55], [0.4, 0.55, 0.95, 0]],
  S: [[0.9, 0.9, 0.2, 1], [0.2, 1, 0, 0.65], [0, 0.65, 0.9, 0.35], [0.9, 0.35, 0.8, 0], [0.8, 0, 0.1, 0.1]],
  T: [[0, 1, 1, 1], [0.5, 1, 0.5, 0]],
  U: [[0, 1, 0, 0.2], [0, 0.2, 0.3, 0], [0.3, 0, 0.7, 0], [0.7, 0, 1, 0.2], [1, 0.2, 1, 1]],
  V: [[0, 1, 0.5, 0], [0.5, 0, 1, 1]],
  W: [[0, 1, 0.25, 0], [0.25, 0, 0.5, 0.55], [0.5, 0.55, 0.75, 0], [0.75, 0, 1, 1]],
  X: [[0, 1, 1, 0], [0, 0, 1, 1]],
  Y: [[0, 1, 0.5, 0.5], [1, 1, 0.5, 0.5], [0.5, 0.5, 0.5, 0]],
  Z: [[0, 1, 1, 1], [1, 1, 0, 0], [0, 0, 1, 0]],
  '0': [[0.2, 1, 0.8, 1], [0.8, 1, 0.95, 0.5], [0.95, 0.5, 0.8, 0], [0.8, 0, 0.2, 0], [0.2, 0, 0.05, 0.5], [0.05, 0.5, 0.2, 1]],
  '1': [[0.25, 0.8, 0.55, 1], [0.55, 1, 0.55, 0], [0.2, 0, 0.85, 0]],
  '2': [[0.1, 0.85, 0.5, 1], [0.5, 1, 0.9, 0.8], [0.9, 0.8, 0.1, 0], [0.1, 0, 0.95, 0]],
  '3': [[0.1, 1, 0.9, 1], [0.9, 1, 0.45, 0.55], [0.45, 0.55, 0.9, 0.35], [0.9, 0.35, 0.8, 0], [0.8, 0, 0.1, 0.1]],
  '4': [[0.75, 0, 0.75, 1], [0.75, 1, 0.1, 0.35], [0.1, 0.35, 0.95, 0.35]],
  '5': [[0.9, 1, 0.15, 1], [0.15, 1, 0.15, 0.55], [0.15, 0.55, 0.85, 0.5], [0.85, 0.5, 0.9, 0.15], [0.9, 0.15, 0.15, 0]],
  '6': [[0.85, 0.95, 0.25, 1], [0.25, 1, 0.1, 0.4], [0.1, 0.4, 0.15, 0], [0.15, 0, 0.85, 0], [0.85, 0, 0.85, 0.45], [0.85, 0.45, 0.12, 0.45]],
  '7': [[0.1, 1, 0.95, 1], [0.95, 1, 0.35, 0]],
  '8': [[0.2, 1, 0.8, 1], [0.8, 1, 0.8, 0.52], [0.8, 0.52, 0.2, 0.52], [0.2, 0.52, 0.2, 1], [0.2, 0.52, 0.15, 0], [0.15, 0, 0.85, 0], [0.85, 0, 0.8, 0.52]],
  '9': [[0.85, 0.55, 0.15, 0.55], [0.15, 0.55, 0.15, 1], [0.15, 1, 0.85, 1], [0.85, 1, 0.85, 0.05], [0.85, 0.05, 0.25, 0]],
  '-': [[0.15, 0.5, 0.85, 0.5]],
  '+': [[0.15, 0.5, 0.85, 0.5], [0.5, 0.15, 0.5, 0.85]],
  '_': [[0, 0, 1, 0]],
};

function rotateLocalMm(x: number, y: number, rotation: 0 | 90 | 180 | 270): { x: number; y: number } {
  switch (rotation) {
    case 90:
      return { x: -y, y: x };
    case 180:
      return { x: -x, y: -y };
    case 270:
      return { x: y, y: -x };
    default:
      return { x, y };
  }
}

class GerberWriter {
  private apertures = new Map<string, number>();
  private apertureDefs: string[] = [];
  private body: string[] = [];
  private nextCode = 10;
  private activeDCode: number | null = null;

  private ensureAperture(key: string, spec: string): number {
    const existing = this.apertures.get(key);
    if (existing !== undefined) return existing;
    const code = this.nextCode++;
    this.apertures.set(key, code);
    this.apertureDefs.push(`%ADD${code}${spec}*%`);
    return code;
  }

  private selectAperture(code: number) {
    if (this.activeDCode !== code) {
      this.body.push(`D${code}*`);
      this.activeDCode = code;
    }
  }

  flashPad(xMm: number, yMm: number, shape: PcbPadShape, wMm: number, hMm: number) {
    const key = `${shape}:${wMm.toFixed(3)}:${hMm.toFixed(3)}`;
    const spec =
      shape === 'rect'
        ? `R,${wMm.toFixed(4)}X${hMm.toFixed(4)}`
        : shape === 'oval'
          ? `O,${wMm.toFixed(4)}X${hMm.toFixed(4)}`
          : `C,${wMm.toFixed(4)}`;
    const code = this.ensureAperture(key, spec);
    this.selectAperture(code);
    this.body.push(`X${fmtCoord46(xMm)}Y${fmtCoord46(yMm)}D03*`);
  }

  drawLine(x1Mm: number, y1Mm: number, x2Mm: number, y2Mm: number, widthMm: number) {
    const w = Math.max(0.05, widthMm);
    const code = this.ensureAperture(`C:${w.toFixed(3)}`, `C,${w.toFixed(4)}`);
    this.selectAperture(code);
    this.body.push(`X${fmtCoord46(x1Mm)}Y${fmtCoord46(y1Mm)}D02*`);
    this.body.push(`X${fmtCoord46(x2Mm)}Y${fmtCoord46(y2Mm)}D01*`);
  }

  drawRectPolygon(x1Mm: number, y1Mm: number, x2Mm: number, y2Mm: number) {
    this.body.push('G36*');
    this.body.push(`X${fmtCoord46(x1Mm)}Y${fmtCoord46(y1Mm)}D02*`);
    this.body.push(`X${fmtCoord46(x2Mm)}Y${fmtCoord46(y1Mm)}D01*`);
    this.body.push(`X${fmtCoord46(x2Mm)}Y${fmtCoord46(y2Mm)}D01*`);
    this.body.push(`X${fmtCoord46(x1Mm)}Y${fmtCoord46(y2Mm)}D01*`);
    this.body.push(`X${fmtCoord46(x1Mm)}Y${fmtCoord46(y1Mm)}D01*`);
    this.body.push('G37*');
  }

  drawVectorText(text: string, startXMm: number, startYMm: number, charH = 1.4, lineW = 0.16) {
    const upper = text.toUpperCase();
    const charW = charH * 0.65;
    const stepX = charH * 0.9;
    let curX = startXMm;
    for (const ch of upper) {
      const strokes = VECTOR_GLYPHS[ch];
      if (strokes) {
        for (const [sx1, sy1, sx2, sy2] of strokes) {
          this.drawLine(
            curX + sx1 * charW,
            startYMm + sy1 * charH,
            curX + sx2 * charW,
            startYMm + sy2 * charH,
            lineW,
          );
        }
      }
      curX += stepX;
    }
  }

  build(layerTitle: string, boardName: string): string {
    return [
      `G04 MagIA-Control Gerber RS-274X (${boardName} - ${layerTitle})*`,
      '%FSLAX46Y46*%',
      '%MOMM*%',
      '%LPD*%',
      ...this.apertureDefs,
      ...this.body,
      'M02*',
      '',
    ].join('\n');
  }
}

export function generateGerberLayer(
  doc: PcbDocumentState,
  layer: GerberLayerName,
  projectName = 'MagIA_PCB',
): string {
  const gw = new GerberWriter();
  const hMm = doc.board.heightMm;
  const wMm = doc.board.widthMm;

  if (layer === 'Edge.Cuts') {
    const outline = [
      [0, 0, wMm, 0],
      [wMm, 0, wMm, hMm],
      [wMm, hMm, 0, hMm],
      [0, hMm, 0, 0],
    ];
    for (const [x1, y1, x2, y2] of outline) {
      gw.drawLine(x1, toPcbY(y1, hMm), x2, toPcbY(y2, hMm), 0.12);
    }
    return gw.build('Edge.Cuts', projectName);
  }

  if (layer === 'F.SilkS') {
    for (const comp of doc.placements) {
      for (const seg of comp.footprint.silkscreenLinesMm) {
        const p1 = rotateLocalMm(seg.x1Mm, seg.y1Mm, comp.rotation);
        const p2 = rotateLocalMm(seg.x2Mm, seg.y2Mm, comp.rotation);
        gw.drawLine(
          comp.xMm + p1.x,
          toPcbY(comp.yMm + p1.y, hMm),
          comp.xMm + p2.x,
          toPcbY(comp.yMm + p2.y, hMm),
          0.15,
        );
      }
      const rotSwap = comp.rotation === 90 || comp.rotation === 270;
      const bodyH = rotSwap ? comp.footprint.bodyWidthMm : comp.footprint.bodyHeightMm;
      const labelY = comp.yMm - bodyH / 2 - 1.2;
      gw.drawVectorText(comp.refDes, comp.xMm - Math.max(2, comp.refDes.length * 0.6), toPcbY(labelY, hMm));
    }

    for (const item of doc.silkscreen) {
      if (item.kind === 'line' && item.x2Mm !== undefined && item.y2Mm !== undefined) {
        gw.drawLine(item.xMm, toPcbY(item.yMm, hMm), item.x2Mm, toPcbY(item.y2Mm, hMm), 0.18);
      } else if (item.kind === 'text' && item.text) {
        gw.drawVectorText(item.text, item.xMm, toPcbY(item.yMm, hMm));
      }
    }
    return gw.build('F.SilkS', projectName);
  }

  const isMask = layer === 'F.Mask' || layer === 'B.Mask';
  const maskExpand = isMask ? 0.1 : 0;

  // Plano de masa GND (polígono de cobre dentro del margen Edge.Cuts)
  if (!isMask && doc.gndPour.enabled && doc.gndPour.layer === layer) {
    if (layer === 'B.Cu' || doc.board.layerCount === 2) {
      const m = 0.6;
      gw.drawRectPolygon(m, toPcbY(hMm - m, hMm), wMm - m, toPcbY(m, hMm));
    }
  }

  // Pads THT presentes en todas las caras de cobre y máscaras
  for (const comp of doc.placements) {
    for (const pad of comp.footprint.pads) {
      const pos = getPcbPadWorldPositionMm(comp, pad);
      const rotSwap = comp.rotation === 90 || comp.rotation === 270;
      const pw = (rotSwap ? pad.padHeightMm : pad.padWidthMm) + maskExpand;
      const ph = (rotSwap ? pad.padWidthMm : pad.padHeightMm) + maskExpand;
      gw.flashPad(pos.xMm, toPcbY(pos.yMm, hMm), pad.shape, pw, ph);
    }
  }

  // Vías metalizadas (solo en modo 2 caras)
  if (doc.board.layerCount === 2) {
    for (const via of doc.vias) {
      const vd = via.padDiameterMm + maskExpand;
      gw.flashPad(via.xMm, toPcbY(via.yMm, hMm), 'circle', vd, vd);
    }
  }

  // Agujeros de montaje M3 (anillo de cobre/máscara)
  for (const mh of doc.mountingHoles || []) {
    const md = mh.padDiameterMm + maskExpand;
    gw.flashPad(mh.xMm, toPcbY(mh.yMm, hMm), 'circle', md, md);
  }

  // Pistas de cobre
  if (!isMask && (layer === 'B.Cu' || (layer === 'F.Cu' && doc.board.layerCount === 2))) {
    for (const trk of doc.tracks) {
      if (trk.layer !== layer) continue;
      gw.drawLine(trk.x1Mm, toPcbY(trk.y1Mm, hMm), trk.x2Mm, toPcbY(trk.y2Mm, hMm), trk.widthMm);
    }
  }

  return gw.build(layer, projectName);
}

/**
 * Genera archivo de taladros pasantes (PTH) en formato Excellon métrico (.drl).
 */
export function generateExcellonDrillFile(
  doc: PcbDocumentState,
  projectName = 'MagIA_PCB',
): string {
  const holesByDiameter = new Map<string, Array<{ xMm: number; yMm: number }>>();
  const hMm = doc.board.heightMm;

  const pushHole = (drillMm: number, xMm: number, yMm: number) => {
    if (drillMm <= 0) return;
    const key = drillMm.toFixed(3);
    const arr = holesByDiameter.get(key) || [];
    arr.push({ xMm, yMm: toPcbY(yMm, hMm) });
    holesByDiameter.set(key, arr);
  };

  for (const comp of doc.placements) {
    for (const pad of comp.footprint.pads) {
      const pos = getPcbPadWorldPositionMm(comp, pad);
      pushHole(pad.drillMm, pos.xMm, pos.yMm);
    }
  }
  if (doc.board.layerCount === 2) {
    for (const via of doc.vias) {
      pushHole(via.drillMm, via.xMm, via.yMm);
    }
  }
  for (const mh of doc.mountingHoles || []) {
    pushHole(mh.drillMm, mh.xMm, mh.yMm);
  }

  const sortedDiams = Array.from(holesByDiameter.keys()).sort((a, b) => Number(a) - Number(b));
  const lines: string[] = [
    'M48',
    `; DRILL file {MagIA-Control PCB (${projectName})}`,
    'FMAT,2',
    'METRIC,TZ',
  ];

  sortedDiams.forEach((diam, idx) => {
    lines.push(`T${idx + 1}C${diam}`);
  });
  lines.push('%', 'G90', 'G05');

  sortedDiams.forEach((diam, idx) => {
    lines.push(`T${idx + 1}`);
    for (const h of holesByDiameter.get(diam) || []) {
      lines.push(`X${h.xMm.toFixed(3)}Y${h.yMm.toFixed(3)}`);
    }
  });

  lines.push('T0', 'M30', '');
  return lines.join('\n');
}

/**
 * Genera archivo Pick & Place (CPL) compatible con JLCPCB / KiCad.
 */
export function generatePickAndPlaceCsv(doc: PcbDocumentState): string {
  const hMm = doc.board.heightMm;
  const escapeCsv = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows: string[] = ['Designator,Val,Package,Mid X,Mid Y,Rotation,Layer'];
  for (const p of doc.placements) {
    const midY = toPcbY(p.yMm, hMm);
    rows.push(
      [
        escapeCsv(p.refDes),
        escapeCsv(p.value || p.refDes),
        escapeCsv(p.footprint.packageName),
        `${p.xMm.toFixed(2)}mm`,
        `${midY.toFixed(2)}mm`,
        String(p.rotation),
        'Top',
      ].join(','),
    );
  }
  return rows.join('\n') + '\n';
}

/**
 * Genera todos los archivos individuales del paquete Gerber RS-274X + Excellon + CPL.
 */
export function generatePcbManufacturingFiles(
  doc: PcbDocumentState,
  rawProjectName = 'MagIA_PCB',
): GeneratedPcbFile[] {
  const safeBase =
    rawProjectName
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'MagIA_PCB';

  const layers: GerberLayerName[] =
    doc.board.layerCount === 2
      ? ['F.Cu', 'B.Cu', 'F.Mask', 'B.Mask', 'F.SilkS', 'Edge.Cuts']
      : ['B.Cu', 'F.Mask', 'B.Mask', 'F.SilkS', 'Edge.Cuts'];

  const files: GeneratedPcbFile[] = layers.map((layer) => {
    const suffix = layer.replace('.', '_');
    return {
      filename: `${safeBase}-${suffix}.gbr`,
      content: generateGerberLayer(doc, layer, safeBase),
      layer,
    };
  });

  files.push({
    filename: `${safeBase}-PTH.drl`,
    content: generateExcellonDrillFile(doc, safeBase),
    layer: 'PTH.drl',
  });

  files.push({
    filename: `${safeBase}-CPL.csv`,
    content: generatePickAndPlaceCsv(doc),
    layer: 'CPL.csv',
  });

  files.push({
    filename: `${safeBase}-README.txt`,
    layer: 'README.txt',
    content: [
      `MagIA-Control PCB Manufacturing Package (${safeBase})`,
      `Layers: ${doc.board.layerCount === 2 ? '2 Layers (Top F.Cu + Bottom B.Cu)' : '1 Layer (Bottom B.Cu)'}`,
      `Board Size: ${doc.board.widthMm} x ${doc.board.heightMm} x ${doc.board.thicknessMm} mm`,
      `Solder Mask: ${doc.board.solderMask} | Surface Finish: ${doc.board.finish}`,
      `Components: ${doc.placements.length} | Tracks: ${doc.tracks.length} | Vias: ${doc.vias.length}`,
      'Format: Gerber RS-274X (%FSLAX46Y46*%, Metric mm) + Excellon PTH Drill (.drl) + JLCPCB CPL (.csv)',
      '',
    ].join('\n'),
  });

  return files;
}

// =============================================================================
// CONSTRUCTOR PKZIP PURO EN TYPESCRIPT (CRC-32 IEEE, COMPATIBLE JLCPCB / OS)
// =============================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function encodeUtf8(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) out.push(code);
    else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(out);
}

/**
 * Empaqueta múltiples archivos de texto en un binario `.zip` PKZIP estándar (Store, sin compresión)
 * verificable y descomprimible directamente por JLCPCB, PCBWay, KiCad y cualquier sistema operativo.
 */
export function buildZipArchive(files: Array<{ filename: string; content: string }>): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = encodeUtf8(f.filename);
    const dataBytes = encodeUtf8(f.content);
    const sum = crc32(dataBytes);

    // Local File Header (30 bytes + filename)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Compression: 0 (STORE)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, sum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    // Central Directory Header (46 bytes + filename)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    localParts.push(lfh, dataBytes);
    centralParts.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const cp of centralParts) centralSize += cp.length;

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const archive = new Uint8Array(totalLen);
  let cursor = 0;
  for (const lp of localParts) {
    archive.set(lp, cursor);
    cursor += lp.length;
  }
  for (const cp of centralParts) {
    archive.set(cp, cursor);
    cursor += cp.length;
  }
  archive.set(eocd, cursor);
  return archive;
}

export function buildGerberZipBytes(
  doc: PcbDocumentState,
  projectName = 'MagIA_PCB',
): { zipBytes: Uint8Array; files: GeneratedPcbFile[]; zipFilename: string } {
  const safeBase =
    projectName
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'MagIA_PCB';
  const files = generatePcbManufacturingFiles(doc, safeBase);
  const zipBytes = buildZipArchive(files.map((f) => ({ filename: f.filename, content: f.content })));
  return {
    zipBytes,
    files,
    zipFilename: `${safeBase}_Gerber.zip`,
  };
}

export function serializePcbDocumentState(doc: PcbDocumentState): string {
  return JSON.stringify(doc);
}

export { parsePcbDocumentState };

// Re-exportación de utilidad para pruebas de huella
export function getFootprintSummary(placed: PcbPlacedFootprint): string {
  return `${placed.refDes}:${placed.footprint.packageName}(${placed.footprint.pads.length}p)`;
}

/**
 * Genera un archivo nativo KiCad 7/8 `.kicad_pcb` (S-Expression balanceado)
 * con borde `Edge.Cuts`, pistas `F.Cu`/`B.Cu`, vías metalizadas, textos de serigrafía y huellas.
 */
export function generateKiCadPcbContent(
  doc: PcbDocumentState,
  projectName = 'MagIA_PCB',
): string {
  const esc = (s: string) => s.replace(/["\\]/g, '').trim() || 'Item';
  const netNames = Array.from(
    new Set([
      '',
      ...doc.tracks.map((t) => t.netName).filter(Boolean),
      ...doc.vias.map((v) => v.netName).filter(Boolean),
    ]),
  );
  const netIndex = new Map<string, number>();
  netNames.forEach((n, idx) => netIndex.set(n, idx));

  const lines: string[] = [
    '(kicad_pcb',
    '  (version 20240108)',
    '  (generator "magia-control")',
    '  (general',
    `    (thickness ${doc.board.thicknessMm.toFixed(2)})`,
    '  )',
    '  (paper "A4")',
    '  (title_block',
    `    (title "${esc(projectName)}")`,
    '    (company "MagIA-Control EDA")',
    '  )',
    '  (layers',
    '    (0 "F.Cu" signal)',
    '    (31 "B.Cu" signal)',
    '    (36 "B.SilkS" user "B.Silkscreen")',
    '    (37 "F.SilkS" user "F.Silkscreen")',
    '    (38 "B.Mask" user)',
    '    (39 "F.Mask" user)',
    '    (44 "Edge.Cuts" user)',
    '  )',
  ];

  netNames.forEach((n, idx) => {
    lines.push(`  (net ${idx} "${esc(n)}")`);
  });

  // Borde de placa Edge.Cuts
  lines.push(
    `  (gr_rect (start 0 0) (end ${doc.board.widthMm.toFixed(2)} ${doc.board.heightMm.toFixed(2)}) (stroke (width 0.12) (type solid)) (fill none) (layer "Edge.Cuts"))`,
  );

  // Footprints colocados
  for (const p of doc.placements) {
    lines.push(`  (footprint "${esc(p.footprint.footprintId)}"`);
    lines.push('    (layer "F.Cu")');
    lines.push(`    (at ${p.xMm.toFixed(3)} ${p.yMm.toFixed(3)} ${p.rotation})`);
    lines.push(`    (property "Reference" "${esc(p.refDes)}" (at 0 -3 0) (layer "F.SilkS"))`);
    lines.push(`    (property "Value" "${esc(p.value || p.refDes)}" (at 0 3 0) (layer "F.Fab"))`);
    for (const pad of p.footprint.pads) {
      const kShape = pad.shape === 'rect' ? 'rect' : pad.shape === 'oval' ? 'oval' : 'circle';
      lines.push(
        `    (pad "${esc(pad.padNumber)}" thru_hole ${kShape} (at ${pad.relXMm.toFixed(3)} ${pad.relYMm.toFixed(3)}) (size ${pad.padWidthMm.toFixed(3)} ${pad.padHeightMm.toFixed(3)}) (drill ${pad.drillMm.toFixed(3)}) (layers "*.Cu" "*.Mask"))`,
      );
    }
    lines.push('  )');
  }

  // Agujeros de montaje M3
  for (const mh of doc.mountingHoles || []) {
    lines.push('  (footprint "MountingHole:MountingHole_3.2mm_M3_Pad"');
    lines.push('    (layer "F.Cu")');
    lines.push(`    (at ${mh.xMm.toFixed(3)} ${mh.yMm.toFixed(3)})`);
    lines.push(
      `    (pad "1" thru_hole circle (at 0 0) (size ${mh.padDiameterMm.toFixed(3)} ${mh.padDiameterMm.toFixed(3)}) (drill ${mh.drillMm.toFixed(3)}) (layers "*.Cu" "*.Mask"))`,
    );
    lines.push('  )');
  }

  // Pistas de cobre
  for (const t of doc.tracks) {
    if (doc.board.layerCount === 1 && t.layer === 'F.Cu') continue;
    const nId = netIndex.get(t.netName) ?? 0;
    lines.push(
      `  (segment (start ${t.x1Mm.toFixed(3)} ${t.y1Mm.toFixed(3)}) (end ${t.x2Mm.toFixed(3)} ${t.y2Mm.toFixed(3)}) (width ${t.widthMm.toFixed(3)}) (layer "${t.layer}") (net ${nId}))`,
    );
  }

  // Vías metalizadas
  if (doc.board.layerCount === 2) {
    for (const v of doc.vias) {
      const nId = netIndex.get(v.netName) ?? 0;
      lines.push(
        `  (via (at ${v.xMm.toFixed(3)} ${v.yMm.toFixed(3)}) (size ${v.padDiameterMm.toFixed(3)}) (drill ${v.drillMm.toFixed(3)}) (layers "F.Cu" "B.Cu") (net ${nId}))`,
      );
    }
  }

  // Textos de serigrafía
  for (const s of doc.silkscreen) {
    if (s.kind === 'text' && s.text) {
      lines.push(`  (gr_text "${esc(s.text)}" (at ${s.xMm.toFixed(3)} ${s.yMm.toFixed(3)}) (layer "F.SilkS"))`);
    }
  }

  lines.push(')', '');
  return lines.join('\n');
}
