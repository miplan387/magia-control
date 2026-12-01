import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import CameraAltRoundedIcon from '@mui/icons-material/CameraAltRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import ThreeDRotationRoundedIcon from '@mui/icons-material/ThreeDRotationRounded';
import * as THREE from 'three';
import {
  buildPcb3DSceneDescriptor,
  compute3DCameraPose,
} from '../../lib/pcb/pcb3DGeometry';
import {
  buildHighResEsp32Model3D,
  buildHighResOledModel3D,
} from '../../lib/pcb/pcb3DHighResModels';
import type { PcbCameraPreset } from '../../lib/pcb/pcb3DGeometry';
import { getPcbPadWorldPositionMm, getSolderMaskHexPalette } from '../../lib/pcb/pcbFootprints';
import type {
  PcbCopperLayer,
  PcbDocumentState,
  PcbSolderMaskColor,
  PcbSurfaceFinish,
} from '../../lib/pcb/pcbTypes';

interface Pcb3DViewerModalProps {
  open: boolean;
  onClose: () => void;
  pcbState: PcbDocumentState;
  onChangeBoardAppearance: (patch: { solderMask?: PcbSolderMaskColor; finish?: PcbSurfaceFinish }) => void;
  onNotify?: (msg: string) => void;
}

const MASK_OPTIONS: Array<{ id: PcbSolderMaskColor; label: string; swatch: string }> = [
  { id: 'green', label: 'Verde', swatch: '#15803D' },
  { id: 'blue', label: 'Azul', swatch: '#1D4ED8' },
  { id: 'black', label: 'Negro Mate', swatch: '#1F2937' },
  { id: 'red', label: 'Rojo', swatch: '#B91C1C' },
  { id: 'white', label: 'Blanco', swatch: '#F1F5F9' },
];

function paintPcbFaceTexture(params: {
  doc: PcbDocumentState;
  face: PcbCopperLayer;
  pxPerMm: number;
}): HTMLCanvasElement {
  const { doc, face, pxPerMm } = params;
  const { widthMm, heightMm, solderMask, finish, layerCount } = doc.board;
  const cw = Math.max(256, Math.round(widthMm * pxPerMm));
  const ch = Math.max(256, Math.round(heightMm * pxPerMm));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const mask = getSolderMaskHexPalette(solderMask);
  const finishColor = finish === 'ENIG' ? '#EAB308' : '#CBD5E1';
  const isTop = face === 'F.Cu';

  // Para la cara inferior el mapa UV en BoxGeometry Bottom está espejado en Y; compensamos para alinearlo 1:1 con XZ
  ctx.save();
  if (!isTop) {
    ctx.translate(0, ch);
    ctx.scale(1, -1);
  }

  // Base de máscara antisoldante
  ctx.fillStyle = mask.boardSurface;
  ctx.fillRect(0, 0, cw, ch);

  // Tinta sutil del plano de masa GND
  if (doc.gndPour.enabled && doc.gndPour.layer === face && (face === 'B.Cu' || layerCount === 2)) {
    ctx.fillStyle = mask.boardLightTraceTint;
    ctx.globalAlpha = 0.45;
    const m = 0.8 * pxPerMm;
    ctx.fillRect(m, m, cw - m * 2, ch - m * 2);
    ctx.globalAlpha = 1;
  }

  // Pistas de cobre bajo máscara antisoldante
  if (face === 'B.Cu' || (face === 'F.Cu' && layerCount === 2)) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = mask.boardLightTraceTint;
    for (const trk of doc.tracks) {
      if (trk.layer !== face) continue;
      ctx.lineWidth = Math.max(1.5, trk.widthMm * pxPerMm);
      ctx.beginPath();
      ctx.moveTo(trk.x1Mm * pxPerMm, trk.y1Mm * pxPerMm);
      ctx.lineTo(trk.x2Mm * pxPerMm, trk.y2Mm * pxPerMm);
      ctx.stroke();
    }
  }

  // Serigrafía blanca solo en cara superior F.Cu
  if (isTop) {
    const silkColor = solderMask === 'white' ? '#1E293B' : '#F8FAFC';
    ctx.strokeStyle = silkColor;
    ctx.fillStyle = silkColor;
    ctx.lineWidth = Math.max(1.2, 0.18 * pxPerMm);
    for (const comp of doc.placements) {
      ctx.save();
      ctx.translate(comp.xMm * pxPerMm, comp.yMm * pxPerMm);
      ctx.rotate((comp.rotation * Math.PI) / 180);
      for (const seg of comp.footprint.silkscreenLinesMm) {
        ctx.beginPath();
        ctx.moveTo(seg.x1Mm * pxPerMm, seg.y1Mm * pxPerMm);
        ctx.lineTo(seg.x2Mm * pxPerMm, seg.y2Mm * pxPerMm);
        ctx.stroke();
      }
      ctx.restore();

      const rotSwap = comp.rotation === 90 || comp.rotation === 270;
      const bodyH = rotSwap ? comp.footprint.bodyWidthMm : comp.footprint.bodyHeightMm;
      ctx.font = `bold ${Math.max(10, Math.round(1.65 * pxPerMm))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(comp.refDes, comp.xMm * pxPerMm, (comp.yMm - bodyH / 2 - 1.1) * pxPerMm);
    }

    for (const item of doc.silkscreen) {
      if (item.kind === 'line' && item.x2Mm !== undefined && item.y2Mm !== undefined) {
        ctx.beginPath();
        ctx.moveTo(item.xMm * pxPerMm, item.yMm * pxPerMm);
        ctx.lineTo(item.x2Mm * pxPerMm, item.y2Mm * pxPerMm);
        ctx.stroke();
      } else if (item.kind === 'text' && item.text) {
        ctx.font = `bold ${Math.max(11, Math.round(1.8 * pxPerMm))}px monospace`;
        ctx.fillText(item.text, item.xMm * pxPerMm, item.yMm * pxPerMm);
      }
    }
  }

  // Pads expuestos en HASL / ENIG y centros perforados
  for (const comp of doc.placements) {
    for (const pad of comp.footprint.pads) {
      const pos = getPcbPadWorldPositionMm(comp, pad);
      const rotSwap = comp.rotation === 90 || comp.rotation === 270;
      const pw = (rotSwap ? pad.padHeightMm : pad.padWidthMm) * pxPerMm;
      const ph = (rotSwap ? pad.padWidthMm : pad.padHeightMm) * pxPerMm;
      const px = pos.xMm * pxPerMm;
      const py = pos.yMm * pxPerMm;

      ctx.fillStyle = finishColor;
      if (pad.shape === 'rect') {
        ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
      } else {
        ctx.beginPath();
        ctx.ellipse(px, py, pw / 2, ph / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (pad.drillMm > 0) {
        ctx.fillStyle = '#05090D';
        ctx.beginPath();
        ctx.arc(px, py, (pad.drillMm * pxPerMm) / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Vías metalizadas
  if (layerCount === 2) {
    for (const via of doc.vias) {
      const vx = via.xMm * pxPerMm;
      const vy = via.yMm * pxPerMm;
      ctx.fillStyle = finishColor;
      ctx.beginPath();
      ctx.arc(vx, vy, (via.padDiameterMm * pxPerMm) / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#05090D';
      ctx.beginPath();
      ctx.arc(vx, vy, (via.drillMm * pxPerMm) / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Agujeros de montaje M3
  for (const mh of doc.mountingHoles || []) {
    const mx = mh.xMm * pxPerMm;
    const my = mh.yMm * pxPerMm;
    ctx.fillStyle = finishColor;
    ctx.beginPath();
    ctx.arc(mx, my, (mh.padDiameterMm * pxPerMm) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05090D';
    ctx.beginPath();
    ctx.arc(mx, my, (mh.drillMm * pxPerMm) / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return canvas;
}

function build3DComponentGroup(
  comp: ReturnType<typeof buildPcb3DSceneDescriptor>['components'][number],
  boardThickMm: number,
  finishHex: string,
  maxAnisotropy: number,
): THREE.Group {
  const g = new THREE.Group();
  const topY = boardThickMm / 2;
  const botY = -boardThickMm / 2;

  const pinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(finishHex),
    metalness: 0.78,
    roughness: 0.28,
  });

  // Pines metálicos atravesando el FR-4 hacia la cara inferior (soldaduras visibles al voltear la placa)
  for (const pin of comp.pinsMm) {
    const pinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.25, boardThickMm + 2.3, 8),
      pinMat,
    );
    pinMesh.position.set(pin.xMm, -0.35, pin.zMm);
    g.add(pinMesh);
  }

  const body = new THREE.Group();
  body.position.set(comp.xMm, topY, comp.zMm);
  body.rotation.y = comp.rotationRad;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 });
  const darkPlastic = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });

  switch (comp.modelType) {
    case 'resistor_axial': {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, 6.2, 14),
        new THREE.MeshStandardMaterial({ color: 0xe7c99b, roughness: 0.48 }),
      );
      cyl.rotation.z = Math.PI / 2;
      cyl.position.y = 1.45;
      body.add(cyl);
      const bands = comp.resistorBands || ['#EF4444', '#EF4444', '#92400E', '#D97706'];
      [-1.7, -0.6, 0.5, 1.8].forEach((bx, idx) => {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(1.19, 1.19, 0.55, 14),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(bands[idx] || '#EF4444'), roughness: 0.4 }),
        );
        ring.rotation.z = Math.PI / 2;
        ring.position.set(bx, 1.45, 0);
        body.add(ring);
      });
      break;
    }

    case 'inductor_axial': {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.55, 6.8, 14),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }),
      );
      cyl.rotation.z = Math.PI / 2;
      cyl.position.y = 1.75;
      body.add(cyl);
      break;
    }

    case 'diode': {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.2, 5.0, 14),
        darkPlastic,
      );
      cyl.rotation.z = Math.PI / 2;
      cyl.position.y = 1.4;
      body.add(cyl);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(1.23, 1.23, 0.75, 14),
        metalMat,
      );
      band.rotation.z = Math.PI / 2;
      band.position.set(1.6, 1.4, 0);
      body.add(band);
      break;
    }

    case 'capacitor_ceramic': {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(2.5, 2.5, 1.9, 18),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 }),
      );
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 3.2;
      body.add(disc);
      break;
    }

    case 'capacitor_electrolytic': {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 3.8, 10.5, 20),
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.25, roughness: 0.4 }),
      );
      cap.position.y = 5.4;
      body.add(cap);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 3.75, 0.3, 20), metalMat);
      capTop.position.y = 10.7;
      body.add(capTop);
      break;
    }

    case 'led_5mm':
    case 'led_rgb': {
      const ledColor = new THREE.Color(comp.accentColor || '#EF4444');
      const ledMat = new THREE.MeshPhysicalMaterial({
        color: ledColor,
        emissive: ledColor,
        emissiveIntensity: 0.22,
        roughness: 0.15,
        transmission: 0.45,
        transparent: true,
        opacity: 0.88,
      });
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.2, 20), ledMat);
      baseRing.position.y = 2.0;
      const domeCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 4.5, 20), ledMat);
      domeCyl.position.y = 4.6;
      const domeCap = new THREE.Mesh(new THREE.SphereGeometry(2.35, 20, 14), ledMat);
      domeCap.position.y = 6.85;
      body.add(baseRing, domeCyl, domeCap);
      break;
    }

    case 'terminal_block': {
      const tb = new THREE.Mesh(
        new THREE.BoxGeometry(comp.bodyWidthMm, 9.2, comp.bodyHeightMm),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 }),
      );
      tb.position.y = 4.6;
      body.add(tb);
      break;
    }

    case 'mcu_esp32': {
      body.add(buildHighResEsp32Model3D(comp, maxAnisotropy));
      break;
    }

    case 'mcu_arduino':
    case 'mcu_stm32': {
      const carrierColor = comp.modelType === 'mcu_arduino' ? 0x0284c7 : 0x1d4ed8;
      // Headers negros separadores + PCB del módulo elevada
      const pcbCarrier = new THREE.Mesh(
        new THREE.BoxGeometry(comp.bodyWidthMm, 1.5, comp.bodyHeightMm),
        new THREE.MeshStandardMaterial({ color: carrierColor, roughness: 0.45 }),
      );
      pcbCarrier.position.y = 6.5;
      body.add(pcbCarrier);

      // Blindaje RF / Chip + puerto USB
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(16, comp.bodyWidthMm * 0.56), 2.8, Math.min(18, comp.bodyHeightMm * 0.34)),
        metalMat,
      );
      shield.position.set(0, 8.6, -comp.bodyHeightMm * 0.22);
      const usb = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.8, 5.5), metalMat);
      usb.position.set(0, 8.4, comp.bodyHeightMm * 0.42);
      body.add(shield, usb);
      break;
    }

    case 'transistor_to220': {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(10, 15, 1.3), metalMat);
      tab.position.y = 8.2;
      const caseBox = new THREE.Mesh(new THREE.BoxGeometry(10, 9.2, 3.6), darkPlastic);
      caseBox.position.set(0, 5.2, 1.2);
      body.add(tab, caseBox);
      break;
    }

    case 'transistor_to92': {
      const to92 = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.2, 4.8, 14, 1, false, 0, Math.PI),
        darkPlastic,
      );
      to92.position.y = 3.2;
      body.add(to92);
      break;
    }

    case 'switch_push': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 6.0), metalMat);
      base.position.y = 1.4;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 16), darkPlastic);
      cap.position.y = 3.6;
      body.add(base, cap);
      break;
    }

    case 'oled_module': {
      body.add(buildHighResOledModel3D(comp, maxAnisotropy));
      break;
    }

    case 'seven_seg':
    case 'lcd_module': {
      const mod = new THREE.Mesh(
        new THREE.BoxGeometry(comp.bodyWidthMm, Math.max(3.5, comp.bodyDepthMm), comp.bodyHeightMm),
        new THREE.MeshStandardMaterial({ color: comp.modelType === 'seven_seg' ? 0x27272a : 0x0f172a, roughness: 0.4 }),
      );
      mod.position.y = Math.max(3.5, comp.bodyDepthMm) / 2 + 1.5;
      body.add(mod);
      break;
    }

    default: {
      // Encapsulados DIP / Módulos de sensores
      const h = Math.max(3.2, Math.min(9.0, comp.bodyDepthMm));
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(comp.bodyWidthMm, h, comp.bodyHeightMm),
        comp.modelType === 'sensor_module'
          ? new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 })
          : darkPlastic,
      );
      box.position.y = h / 2 + 0.6;
      body.add(box);
      break;
    }
  }

  // Pequeños conos de estaño (juntas de soldadura) en cara inferior
  for (const pin of comp.pinsMm) {
    const solderJoint = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 0.9, 10),
      pinMat,
    );
    solderJoint.rotation.x = Math.PI;
    solderJoint.position.set(pin.xMm, botY - 0.3, pin.zMm);
    g.add(solderJoint);
  }

  g.add(body);
  return g;
}

export const Pcb3DViewerModal: React.FC<Pcb3DViewerModalProps> = ({
  open,
  onClose,
  pcbState,
  onChangeBoardAppearance,
  onNotify,
}) => {
  const [mountEl, setMountEl] = useState<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const autoRotateRef = useRef<boolean>(false);
  const [showComponents, setShowComponents] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const cameraStateRef = useRef({
    theta: 0.65,
    phi: 0.85,
    radius: 130,
    targetX: 0,
    targetZ: 0,
  });

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const sceneDesc = useMemo(() => buildPcb3DSceneDescriptor(pcbState), [pcbState]);

  const applyCameraPreset = (preset: PcbCameraPreset) => {
    const pose = compute3DCameraPose(preset, sceneDesc.boardWidthMm, sceneDesc.boardHeightMm);
    cameraStateRef.current.theta = pose.thetaRad;
    cameraStateRef.current.phi = pose.phiRad;
    cameraStateRef.current.radius = pose.radiusMm;
    cameraStateRef.current.targetX = 0;
    cameraStateRef.current.targetZ = 0;
  };

  useEffect(() => {
    if (!open) return;
    applyCameraPreset('iso');
  }, [open, sceneDesc.boardWidthMm, sceneDesc.boardHeightMm]);

  useEffect(() => {
    if (!open || !mountEl) return;
    const container = mountEl;

    setWebglError(null);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Contexto WebGL no disponible.');
      return;
    }
    rendererRef.current = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 860, container.clientHeight || 520);
    renderer.setClearColor(0x07131a, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 860) / (container.clientHeight || 520),
      0.5,
      2000,
    );

    // Iluminación de estudio PCB
    scene.add(new THREE.AmbientLight(0xffffff, 0.88));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(70, 120, 80);
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    fillLight.position.set(-70, -90, -60);
    scene.add(keyLight, fillLight);

    // Texturas de cara Top (F.Cu + Silk) y Bottom (B.Cu + Mask) con mayor nitidez
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
    const topCanvas = paintPcbFaceTexture({ doc: pcbState, face: 'F.Cu', pxPerMm: 12 });
    const botCanvas = paintPcbFaceTexture({ doc: pcbState, face: 'B.Cu', pxPerMm: 12 });
    const topTex = new THREE.CanvasTexture(topCanvas);
    const botTex = new THREE.CanvasTexture(botCanvas);
    topTex.anisotropy = maxAniso;
    botTex.anisotropy = maxAniso;

    const fr4Mat = new THREE.MeshStandardMaterial({ color: 0xa39763, roughness: 0.75 });
    const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.35, metalness: 0.1 });
    const botMat = new THREE.MeshStandardMaterial({ map: botTex, roughness: 0.35, metalness: 0.1 });

    // Orden de caras BoxGeometry: +X, -X, +Y (Top), -Y (Bottom), +Z, -Z
    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(sceneDesc.boardWidthMm, sceneDesc.boardThicknessMm, sceneDesc.boardHeightMm),
      [fr4Mat, fr4Mat, topMat, botMat, fr4Mat, fr4Mat],
    );
    scene.add(boardMesh);

    // Barriles metálicos de vías y componentes 3D
    const compGroup = new THREE.Group();
    if (showComponents) {
      for (const comp of sceneDesc.components) {
        compGroup.add(build3DComponentGroup(comp, sceneDesc.boardThicknessMm, sceneDesc.finishHex, maxAniso));
      }
    }
    scene.add(compGroup);

    // Rejilla sutil de referencia
    const gridHelper = new THREE.GridHelper(
      Math.max(sceneDesc.boardWidthMm, sceneDesc.boardHeightMm) * 2.4,
      24,
      0x1e293b,
      0x0f172a,
    );
    gridHelper.position.y = -14;
    scene.add(gridHelper);

    // Controles interactivos Orbit / Pan / Zoom con puntero y rueda
    let dragMode: 'none' | 'orbit' | 'pan' = 'none';
    let lastX = 0;
    let lastY = 0;
    const domEl = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      domEl.setPointerCapture(e.pointerId);
      dragMode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (dragMode === 'none') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (dragMode === 'orbit') {
        cameraStateRef.current.theta -= dx * 0.008;
        cameraStateRef.current.phi = Math.max(
          0.06,
          Math.min(Math.PI - 0.06, cameraStateRef.current.phi - dy * 0.008),
        );
      } else {
        cameraStateRef.current.targetX -= dx * 0.18;
        cameraStateRef.current.targetZ -= dy * 0.18;
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      dragMode = 'none';
      if (domEl.hasPointerCapture(e.pointerId)) {
        domEl.releasePointerCapture(e.pointerId);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraStateRef.current.radius = Math.max(
        28,
        Math.min(420, cameraStateRef.current.radius * (e.deltaY > 0 ? 1.1 : 0.91)),
      );
    };
    const onContext = (e: MouseEvent) => e.preventDefault();

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('contextmenu', onContext);

    const renderFrame = () => {
      const { theta, phi, radius, targetX, targetZ } = cameraStateRef.current;
      const sinP = Math.sin(phi);
      camera.position.set(
        targetX + radius * sinP * Math.sin(theta),
        radius * Math.cos(phi),
        targetZ + radius * sinP * Math.cos(theta),
      );
      camera.lookAt(targetX, 0, targetZ);
      renderer.render(scene, camera);
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 860;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderFrame();
    };
    window.addEventListener('resize', onResize);

    // ResizeObserver garantiza redimensionado y render inmediato tras la transición de apertura del Dialog
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        onResize();
      });
      resizeObserver.observe(container);
    }

    // Primer frame inmediato tras construir escena, luces y texturas
    onResize();

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (autoRotateRef.current && dragMode === 'none') {
        cameraStateRef.current.theta += 0.007;
      }
      renderFrame();
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('contextmenu', onContext);
      topTex.dispose();
      botTex.dispose();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [open, mountEl, pcbState, sceneDesc, showComponents]);

  const handleCapturePng = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    try {
      const dataUrl = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `MagIA_PCB_3D_${pcbState.board.widthMm}x${pcbState.board.heightMm}mm.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify?.('📸 Captura 3D PNG de pre-producción descargada.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'No se pudo exportar la captura 3D.');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: {
          backgroundColor: '#06131A',
          border: '1px solid rgba(0, 245, 212, 0.4)',
          borderRadius: 3,
          overflow: 'hidden',
        },
      }}
    >
      <DialogTitle
        sx={{
          py: 1.1,
          px: 2,
          backgroundColor: '#041016',
          borderBottom: '1px solid rgba(51, 65, 85, 0.85)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ThreeDRotationRoundedIcon sx={{ color: '#00F5D4' }} />
          <Box>
            <Typography variant="subtitle1" fontWeight={900} sx={{ color: '#F8FAFC', lineHeight: 1.15 }}>
              Vista 3D de Pre-Producción PCB
            </Typography>
            <Typography variant="caption" sx={{ color: '#94A3B8', fontFamily: 'monospace' }}>
              FR-4 {sceneDesc.boardWidthMm}×{sceneDesc.boardHeightMm}×{sceneDesc.boardThicknessMm} mm ·{' '}
              {pcbState.board.layerCount === 2 ? '2 Caras (F.Cu + B.Cu)' : '1 Cara (Bottom B.Cu)'} ·{' '}
              {sceneDesc.components.length} piezas · Arrastra para rotar 360° · Shift+Arrastrar para mover · Rueda Zoom
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose} sx={{ color: '#94A3B8' }}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      {/* Barra de inspección 3D: Cámara + Color Máscara + Acabado Pads + Captura */}
      <Box
        sx={{
          px: 2,
          py: 0.9,
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          borderBottom: '1px solid rgba(51, 65, 85, 0.75)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Button size="small" variant="outlined" onClick={() => applyCameraPreset('top')} sx={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' }}>
          Vista Superior (Top)
        </Button>
        <Button size="small" variant="outlined" onClick={() => applyCameraPreset('bottom')} sx={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' }}>
          Vista Inferior (Soldaduras)
        </Button>
        <Button size="small" variant="outlined" onClick={() => applyCameraPreset('iso')} sx={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' }}>
          Perspectiva Isométrica
        </Button>

        <Button
          size="small"
          variant={autoRotate ? 'contained' : 'outlined'}
          color="primary"
          startIcon={<AutorenewRoundedIcon sx={{ fontSize: '15px !important' }} />}
          onClick={() => setAutoRotate((v) => !v)}
          sx={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' }}
        >
          Auto-Rotar
        </Button>

        <Button
          size="small"
          variant={showComponents ? 'outlined' : 'contained'}
          color={showComponents ? 'inherit' : 'warning'}
          startIcon={showComponents ? <VisibilityRoundedIcon sx={{ fontSize: '15px !important' }} /> : <VisibilityOffRoundedIcon sx={{ fontSize: '15px !important' }} />}
          onClick={() => setShowComponents((v) => !v)}
          sx={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' }}
        >
          {showComponents ? 'Ocultar Componentes' : 'Mostrar Componentes'}
        </Button>

        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.6)' }} />

        <Typography variant="caption" sx={{ color: '#94A3B8', fontWeight: 700 }}>
          Máscara:
        </Typography>
        {MASK_OPTIONS.map((m) => (
          <Tooltip key={m.id} title={`Máscara Antisoldante ${m.label}`} arrow>
            <Box
              onClick={() => onChangeBoardAppearance({ solderMask: m.id })}
              sx={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                backgroundColor: m.swatch,
                cursor: 'pointer',
                border:
                  pcbState.board.solderMask === m.id
                    ? '2.5px solid #00F5D4'
                    : '1.5px solid rgba(255,255,255,0.45)',
              }}
            />
          </Tooltip>
        ))}

        <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(71,85,105,0.6)' }} />

        {(['HASL', 'ENIG'] as PcbSurfaceFinish[]).map((fin) => (
          <Chip
            key={fin}
            size="small"
            clickable
            label={fin === 'ENIG' ? 'ENIG Dorado' : 'HASL Estaño'}
            onClick={() => onChangeBoardAppearance({ finish: fin })}
            sx={{
              height: 24,
              fontSize: '0.7rem',
              fontWeight: 800,
              backgroundColor:
                pcbState.board.finish === fin ? 'rgba(234, 179, 8, 0.22)' : 'rgba(30, 41, 59, 0.85)',
              color: pcbState.board.finish === fin ? '#FDE047' : '#CBD5E1',
              border: `1px solid ${pcbState.board.finish === fin ? '#EAB308' : 'rgba(71,85,105,0.6)'}`,
            }}
          />
        ))}

        <Button
          size="small"
          variant="contained"
          color="secondary"
          startIcon={<CameraAltRoundedIcon sx={{ fontSize: '15px !important' }} />}
          onClick={handleCapturePng}
          sx={{ ml: 'auto', fontSize: '0.72rem', fontWeight: 800, textTransform: 'none' }}
        >
          Captura 3D PNG
        </Button>
      </Box>

      <DialogContent sx={{ p: 0, height: 'min(68vh, 560px)', position: 'relative', backgroundColor: '#07131A' }}>
        {webglError ? (
          <Box sx={{ p: 4, textAlign: 'center', color: '#F87171' }}>
            <Typography fontWeight={700}>{webglError}</Typography>
          </Box>
        ) : (
          <Box ref={setMountEl} sx={{ width: '100%', height: '100%', cursor: 'grab' }} />
        )}
      </DialogContent>
    </Dialog>
  );
};
