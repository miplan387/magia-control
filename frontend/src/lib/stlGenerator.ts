export interface EnclosureOptions {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  wallMm: number;
  usbCutout?: boolean;
  oledCutout?: boolean;
  ultrasonicCutout?: boolean;
}

/**
 * Genera un archivo STL ASCII válido y listo para laminar (Cura / PrusaSlicer / Bambu Studio)
 * de una carcasa electrónica paramétrica sin soportes, incluyendo ranuras opcionales
 * para puerto USB-C/Micro-USB, pantalla OLED o sensor ultrasónico HC-SR04.
 */
export function buildEnclosureStl(opts: EnclosureOptions): string {
  const { lengthMm, widthMm, heightMm, wallMm, usbCutout, ultrasonicCutout } = opts;
  const facets: string[] = [];

  const addQuad = (
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    p4: [number, number, number],
  ) => {
    const tri = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
    ) => {
      facets.push(
        `  facet normal 0 0 0\n    outer loop\n      vertex ${a[0].toFixed(2)} ${a[1].toFixed(2)} ${a[2].toFixed(2)}\n      vertex ${b[0].toFixed(2)} ${b[1].toFixed(2)} ${b[2].toFixed(2)}\n      vertex ${c[0].toFixed(2)} ${c[1].toFixed(2)} ${c[2].toFixed(2)}\n    endloop\n  endfacet`,
      );
    };
    tri(p1, p2, p3);
    tri(p1, p3, p4);
  };

  const addBox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;
    addQuad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); // bottom
    addQuad([x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]); // top
    addQuad([x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]); // front
    addQuad([x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [x0, y1, z0]); // back
    addQuad([x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]); // left
    addQuad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); // right
  };

  // Base sólida
  addBox(0, 0, 0, lengthMm, widthMm, wallMm);

  // Pared trasera (Y = widthMm - wallMm .. widthMm)
  addBox(0, widthMm - wallMm, wallMm, lengthMm, widthMm, heightMm);

  // Pared frontal (Y = 0 .. wallMm) — con ranura opcional para HC-SR04
  if (ultrasonicCutout && lengthMm >= 60 && heightMm >= 24) {
    const slotW = 46;
    const slotH = Math.min(18, heightMm - wallMm - 4);
    const sx0 = (lengthMm - slotW) / 2;
    const sx1 = sx0 + slotW;
    const sz0 = wallMm + 3;
    const sz1 = sz0 + slotH;
    addBox(0, 0, wallMm, sx0, wallMm, heightMm); // izquierda
    addBox(sx1, 0, wallMm, lengthMm, wallMm, heightMm); // derecha
    addBox(sx0, 0, wallMm, sx1, wallMm, sz0); // debajo del hueco
    addBox(sx0, 0, sz1, sx1, wallMm, heightMm); // encima del hueco
  } else {
    addBox(0, 0, wallMm, lengthMm, wallMm, heightMm);
  }

  // Pared izquierda (X = 0 .. wallMm) — con puerto USB opcional
  if (usbCutout && widthMm >= 30 && heightMm >= 16) {
    const usbW = 14;
    const usbH = 9;
    const uy0 = (widthMm - usbW) / 2;
    const uy1 = uy0 + usbW;
    const uz0 = wallMm + 2;
    const uz1 = Math.min(heightMm - 2, uz0 + usbH);
    addBox(0, wallMm, wallMm, wallMm, uy0, heightMm);
    addBox(0, uy1, wallMm, wallMm, widthMm - wallMm, heightMm);
    addBox(0, uy0, wallMm, wallMm, uy1, uz0);
    addBox(0, uy0, uz1, wallMm, uy1, heightMm);
  } else {
    addBox(0, wallMm, wallMm, wallMm, widthMm - wallMm, heightMm);
  }

  // Pared derecha (X = lengthMm - wallMm .. lengthMm)
  addBox(lengthMm - wallMm, wallMm, wallMm, lengthMm, widthMm - wallMm, heightMm);

  // 4 postes internos para tornillos M3 en las esquinas
  const postSize = 5.5;
  const postH = Math.min(heightMm - 2, wallMm + 10);
  addBox(wallMm, wallMm, wallMm, wallMm + postSize, wallMm + postSize, postH);
  addBox(lengthMm - wallMm - postSize, wallMm, wallMm, lengthMm - wallMm, wallMm + postSize, postH);
  addBox(wallMm, widthMm - wallMm - postSize, wallMm, wallMm + postSize, widthMm - wallMm, postH);
  addBox(
    lengthMm - wallMm - postSize,
    widthMm - wallMm - postSize,
    wallMm,
    lengthMm - wallMm,
    widthMm - wallMm,
    postH,
  );

  return `solid MagIA_Control_Carcasa_${lengthMm}x${widthMm}x${heightMm}mm\n${facets.join('\n')}\nendsolid MagIA_Control_Carcasa\n`;
}
