// =============================================================================
// DESCRIPTOR GEOMÉTRICO 3D DE PRE-PRODUCCIÓN PCB (PURO PARA RENDERIZADO THREE.JS Y TESTS)
// =============================================================================

import { computeResistorEiaBands } from '../electronicComponentsCatalog';
import { getPcbPadWorldPositionMm, getSolderMaskHexPalette } from './pcbFootprints';
import type {
  PcbDocumentState,
  PcbPadShape,
  PcbPlacedFootprint,
  PcbSolderMaskColor,
  PcbSurfaceFinish,
} from './pcbTypes';

export type PcbCameraPreset = 'iso' | 'top' | 'bottom';

export interface Pcb3DCameraPose {
  thetaRad: number;
  phiRad: number;
  radiusMm: number;
}

export interface Pcb3DPadMeshSpec {
  compId: string;
  pinId: string;
  xMm: number;
  zMm: number;
  padWidthMm: number;
  padHeightMm: number;
  drillMm: number;
  shape: PcbPadShape;
  finishHex: string;
}

export interface Pcb3DViaMeshSpec {
  id: string;
  xMm: number;
  zMm: number;
  padDiameterMm: number;
  drillMm: number;
  finishHex: string;
}

export interface Pcb3DComponentMeshSpec {
  instanceId: string;
  defId: string;
  packageName: string;
  refDes: string;
  xMm: number;
  zMm: number;
  rotationRad: number;
  bodyWidthMm: number;
  bodyHeightMm: number;
  bodyDepthMm: number;
  modelType: PcbPlacedFootprint['footprint']['modelType'];
  accentColor: string;
  resistorBands?: string[];
  pinsMm: Array<{ xMm: number; zMm: number; drillMm: number }>;
  pinLabels: Array<{ pinId: string; relXMm: number; relYMm: number }>;
}

export interface Pcb3DSceneDescriptor {
  boardWidthMm: number;
  boardHeightMm: number;
  boardThicknessMm: number;
  solderMask: PcbSolderMaskColor;
  maskHex: string;
  maskDarkHex: string;
  finish: PcbSurfaceFinish;
  finishHex: string;
  pads: Pcb3DPadMeshSpec[];
  vias: Pcb3DViaMeshSpec[];
  components: Pcb3DComponentMeshSpec[];
  topTrackCount: number;
  bottomTrackCount: number;
}

/**
 * Convierte coordenadas 2D de placa (0..W, 0..H) al espacio 3D centrado en el origen (X, Y=altura, Z).
 */
export function pcb2DTo3DCentered(
  xMm: number,
  yMm: number,
  boardWidthMm: number,
  boardHeightMm: number,
): { x: number; z: number } {
  return {
    x: xMm - boardWidthMm / 2,
    z: yMm - boardHeightMm / 2,
  };
}

export function compute3DCameraPose(
  preset: PcbCameraPreset,
  boardWidthMm: number,
  boardHeightMm: number,
): Pcb3DCameraPose {
  const diag = Math.hypot(boardWidthMm, boardHeightMm);
  const radiusMm = Math.max(70, diag * 1.15);
  if (preset === 'top') {
    return { thetaRad: 0, phiRad: 0.08, radiusMm };
  }
  if (preset === 'bottom') {
    return { thetaRad: 0, phiRad: Math.PI - 0.08, radiusMm };
  }
  return { thetaRad: 0.65, phiRad: 0.85, radiusMm };
}

/**
 * Construye la descripción geométrica 3D completa lista para instanciar mallas en Three.js
 * o auditarla determinísticamente en pruebas automatizadas.
 */
export function buildPcb3DSceneDescriptor(doc: PcbDocumentState): Pcb3DSceneDescriptor {
  const maskPal = getSolderMaskHexPalette(doc.board.solderMask);
  const finishHex = doc.board.finish === 'ENIG' ? '#EAB308' : '#CBD5E1';
  const w = doc.board.widthMm;
  const h = doc.board.heightMm;

  const pads: Pcb3DPadMeshSpec[] = [];
  const components: Pcb3DComponentMeshSpec[] = [];

  for (const p of doc.placements) {
    const center3D = pcb2DTo3DCentered(p.xMm, p.yMm, w, h);
    const pinsMm: Array<{ xMm: number; zMm: number; drillMm: number }> = [];

    for (const pad of p.footprint.pads) {
      const world2D = getPcbPadWorldPositionMm(p, pad);
      const pos3D = pcb2DTo3DCentered(world2D.xMm, world2D.yMm, w, h);
      const rotSwap = p.rotation === 90 || p.rotation === 270;
      pads.push({
        compId: p.instanceId,
        pinId: pad.pinId,
        xMm: pos3D.x,
        zMm: pos3D.z,
        padWidthMm: rotSwap ? pad.padHeightMm : pad.padWidthMm,
        padHeightMm: rotSwap ? pad.padWidthMm : pad.padHeightMm,
        drillMm: pad.drillMm,
        shape: pad.shape,
        finishHex,
      });
      pinsMm.push({ xMm: pos3D.x, zMm: pos3D.z, drillMm: pad.drillMm });
    }

    let resistorBands: string[] | undefined;
    if (p.footprint.modelType === 'resistor_axial') {
      const ohms = Number(p.params.resistanceOhm ?? 330);
      resistorBands = computeResistorEiaBands(ohms).bands;
    }

    components.push({
      instanceId: p.instanceId,
      defId: p.defId,
      packageName: p.footprint.packageName,
      refDes: p.refDes,
      xMm: center3D.x,
      zMm: center3D.z,
      rotationRad: -(p.rotation * Math.PI) / 180,
      bodyWidthMm: p.footprint.bodyWidthMm,
      bodyHeightMm: p.footprint.bodyHeightMm,
      bodyDepthMm: p.footprint.bodyDepthMm,
      modelType: p.footprint.modelType,
      accentColor: String(p.params.color || p.accentColor || '#EF4444'),
      resistorBands,
      pinsMm,
      pinLabels: p.footprint.pads.map((pad) => ({
        pinId: pad.pinId,
        relXMm: pad.relXMm,
        relYMm: pad.relYMm,
      })),
    });
  }

  const vias: Pcb3DViaMeshSpec[] =
    doc.board.layerCount === 2
      ? doc.vias.map((v) => {
          const c3 = pcb2DTo3DCentered(v.xMm, v.yMm, w, h);
          return {
            id: v.id,
            xMm: c3.x,
            zMm: c3.z,
            padDiameterMm: v.padDiameterMm,
            drillMm: v.drillMm,
            finishHex,
          };
        })
      : [];

  return {
    boardWidthMm: w,
    boardHeightMm: h,
    boardThicknessMm: doc.board.thicknessMm,
    solderMask: doc.board.solderMask,
    maskHex: maskPal.boardSurface,
    maskDarkHex: maskPal.boardDark,
    finish: doc.board.finish,
    finishHex,
    pads,
    vias,
    components,
    topTrackCount: doc.board.layerCount === 2 ? doc.tracks.filter((t) => t.layer === 'F.Cu').length : 0,
    bottomTrackCount: doc.tracks.filter((t) => t.layer === 'B.Cu').length,
  };
}
