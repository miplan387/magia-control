import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Box, Chip, IconButton, Tooltip, Typography } from '@mui/material';
import GridOnRoundedIcon from '@mui/icons-material/GridOnRounded';
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded';

interface StlViewer3DProps {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  wallMm: number;
  usbCutout: boolean;
  oledCutout: boolean;
  ultrasonicCutout: boolean;
  filamentColor?: string;
}

export const StlViewer3D: React.FC<StlViewer3DProps> = ({
  lengthMm,
  widthMm,
  heightMm,
  wallMm,
  usbCutout,
  oledCutout,
  ultrasonicCutout,
  filamentColor = '#00D4FF',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const orbitRef = useRef({ theta: 0.72, phi: 0.92, radius: 185, dragging: false, lastX: 0, lastY: 0 });
  const autoRotateRef = useRef(autoRotate);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 460;
    const height = 270;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070D20');

    const camera = new THREE.PerspectiveCamera(42, width / height, 1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Iluminación de taller CAD
    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(120, 180, 140);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff00e5, 0.55);
    rimLight.position.set(-140, 80, -100);
    scene.add(rimLight);

    // Cama de impresión 3D (grilla estilo Prusa / Bambu)
    const grid = new THREE.GridHelper(240, 24, 0x00d4ff, 0x1e293b);
    grid.position.y = -heightMm / 2;
    scene.add(grid);

    // Grupo de carcasa paramétrica (en mm reales)
    const group = new THREE.Group();
    const plaMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(filamentColor),
      roughness: 0.42,
      metalness: 0.12,
      wireframe,
    });

    const addPart = (w: number, h: number, d: number, x: number, y: number, z: number, mat = plaMat) => {
      if (w <= 0 || h <= 0 || d <= 0) return;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      group.add(mesh);
    };

    const yBase = -heightMm / 2 + wallMm / 2;
    const wallH = Math.max(2, heightMm - wallMm);
    const yWall = -heightMm / 2 + wallMm + wallH / 2;

    // 1. Base sólida
    addPart(lengthMm, wallMm, widthMm, 0, yBase, 0);

    // 2. Pared trasera (-Z)
    addPart(lengthMm, wallH, wallMm, 0, yWall, -widthMm / 2 + wallMm / 2);

    // 3. Pared frontal (+Z) con ranura opcional HC-SR04
    const frontZ = widthMm / 2 - wallMm / 2;
    if (ultrasonicCutout && lengthMm >= 60 && heightMm >= 24) {
      const slotW = 46;
      const sideW = (lengthMm - slotW) / 2;
      addPart(sideW, wallH, wallMm, -lengthMm / 2 + sideW / 2, yWall, frontZ);
      addPart(sideW, wallH, wallMm, lengthMm / 2 - sideW / 2, yWall, frontZ);
      addPart(slotW, 3, wallMm, 0, -heightMm / 2 + wallMm + 1.5, frontZ);
      // Silueta visual de los 2 ojos ultrasónicos
      const sensorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.25 });
      [-12, 12].forEach((offsetX) => {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 5, 20), sensorMat);
        cyl.rotation.x = Math.PI / 2;
        cyl.position.set(offsetX, yWall, frontZ + 1.5);
        group.add(cyl);
      });
    } else {
      addPart(lengthMm, wallH, wallMm, 0, yWall, frontZ);
    }

    // 4. Pared izquierda (-X) con puerto USB opcional
    const leftX = -lengthMm / 2 + wallMm / 2;
    const innerW = Math.max(2, widthMm - wallMm * 2);
    if (usbCutout && widthMm >= 30 && heightMm >= 16) {
      const usbW = 14;
      const sideD = (innerW - usbW) / 2;
      addPart(wallMm, wallH, sideD, leftX, yWall, -innerW / 2 + sideD / 2);
      addPart(wallMm, wallH, sideD, leftX, yWall, innerW / 2 - sideD / 2);
      addPart(wallMm, Math.max(2, wallH - 11), usbW, leftX, yWall + 5.5, 0);
    } else {
      addPart(wallMm, wallH, innerW, leftX, yWall, 0);
    }

    // 5. Pared derecha (+X)
    addPart(wallMm, wallH, innerW, lengthMm / 2 - wallMm / 2, yWall, 0);

    // 6. 4 postes M3 en esquinas interiores
    const postH = Math.min(wallH - 1, 10);
    const postY = -heightMm / 2 + wallMm + postH / 2;
    const px = lengthMm / 2 - wallMm - 2.75;
    const pz = widthMm / 2 - wallMm - 2.75;
    [
      [-px, -pz],
      [px, -pz],
      [-px, pz],
      [px, pz],
    ].forEach(([cx, cz]) => {
      addPart(5.5, postH, 5.5, cx, postY, cz);
    });

    // 7. Silueta translúcida interna de placa ESP32/Arduino para verificar holgura
    const pcbW = Math.min(54, lengthMm - wallMm * 4);
    const pcbD = Math.min(28, widthMm - wallMm * 4);
    if (pcbW > 18 && pcbD > 12) {
      const pcbMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.45,
        roughness: 0.6,
      });
      addPart(pcbW, 2, pcbD, 0, -heightMm / 2 + wallMm + 3, 0, pcbMat);
    }

    // 8. Marco superior translúcido para ventana OLED 0.96" si está activado
    if (oledCutout) {
      const oledMat = new THREE.MeshStandardMaterial({
        color: 0xff00e5,
        transparent: true,
        opacity: 0.65,
        roughness: 0.2,
      });
      addPart(28, 1.5, 16, 0, heightMm / 2 + 0.5, 0, oledMat);
    }

    scene.add(group);

    // Ajustar radio de cámara proporcional al tamaño de la caja
    const maxDim = Math.max(lengthMm, widthMm, heightMm);
    orbitRef.current.radius = Math.max(115, maxDim * 1.95);

    const updateCamera = () => {
      const { theta, phi, radius } = orbitRef.current;
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta),
      );
      camera.lookAt(0, 0, 0);
    };
    updateCamera();

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.theta -= dx * 0.01;
      orbitRef.current.phi = Math.max(0.25, Math.min(Math.PI / 2 - 0.06, orbitRef.current.phi - dy * 0.01));
    };
    const onPointerUp = () => {
      orbitRef.current.dragging = false;
      dom.style.cursor = 'grab';
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.radius = Math.max(85, Math.min(360, orbitRef.current.radius + e.deltaY * 0.15));
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 460;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (autoRotateRef.current && !orbitRef.current.dragging) {
        orbitRef.current.theta += 0.0055;
      }
      updateCamera();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer.dispose();
    };
  }, [lengthMm, widthMm, heightMm, wallMm, usbCutout, oledCutout, ultrasonicCutout, filamentColor, wireframe]);

  const handleResetView = () => {
    orbitRef.current.theta = 0.72;
    orbitRef.current.phi = 0.92;
    orbitRef.current.radius = Math.max(115, Math.max(lengthMm, widthMm, heightMm) * 1.95);
  };

  return (
    <Box
      sx={{
        position: 'relative',
        borderRadius: 3,
        overflow: 'hidden',
        border: '1px solid rgba(0, 212, 255, 0.35)',
        backgroundColor: '#070D20',
      }}
    >
      <Box ref={mountRef} sx={{ width: '100%', height: 270 }} />

      {/* Controles superpuestos del visor 3D */}
      <Box
        sx={{
          position: 'absolute',
          top: 10,
          left: 10,
          display: 'flex',
          gap: 0.75,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <Chip
          size="small"
          label={`Vista 3D WebGL · ${lengthMm}×${widthMm}×${heightMm} mm`}
          sx={{
            backgroundColor: 'rgba(10, 17, 40, 0.82)',
            color: '#00D4FF',
            fontWeight: 700,
            border: '1px solid rgba(0,212,255,0.35)',
          }}
        />
      </Box>

      <Box
        sx={{
          position: 'absolute',
          top: 8,
          right: 8,
          display: 'flex',
          gap: 0.5,
          backgroundColor: 'rgba(10, 17, 40, 0.8)',
          borderRadius: 2,
          p: 0.25,
        }}
      >
        <Tooltip title={wireframe ? 'Modo Sólido' : 'Modo Malla (Wireframe)'}>
          <IconButton
            size="small"
            onClick={() => setWireframe((w) => !w)}
            sx={{ color: wireframe ? '#FF00E5' : '#CBD5E1' }}
          >
            <GridOnRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={autoRotate ? 'Pausar rotación' : 'Activar auto-rotación'}>
          <IconButton
            size="small"
            onClick={() => setAutoRotate((r) => !r)}
            sx={{ color: autoRotate ? '#00D4FF' : '#CBD5E1' }}
          >
            <AutorenewRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Centrar cámara">
          <IconButton size="small" onClick={handleResetView} sx={{ color: '#CBD5E1' }}>
            <CenterFocusStrongRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      <Typography
        variant="caption"
        sx={{
          position: 'absolute',
          bottom: 8,
          left: 12,
          color: 'rgba(226, 232, 240, 0.75)',
          pointerEvents: 'none',
        }}
      >
        Arrastra para rotar · Rueda para zoom · Placa verde = referencia ESP32
      </Typography>
    </Box>
  );
};
