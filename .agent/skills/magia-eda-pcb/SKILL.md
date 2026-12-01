---
name: magia-eda-pcb
description: >-
  Reglas y checklist de ingeniería EDA/CAD para MagIA-Control: catálogo de componentes
  electrónicos, librerías KiCad (.kicad_sym, .kicad_mod, .pretty), huellas PCB en mm,
  netlists, auto-router, DRC, exportación Gerber/Excellon/CPL/ZIP y modelos 3D Three.js.
---

# Skill: `magia-eda-pcb` — Ingeniería EDA, PCB y Visor 3D HD

Activa este skill antes de modificar cualquier archivo en:
- `frontend/src/lib/electronicComponentsCatalog.ts`
- `frontend/src/lib/customComponentLibrary.ts`
- `frontend/src/lib/kicadExporter.ts`
- `frontend/src/lib/pcb/*` (`pcbTypes.ts`, `pcbFootprints.ts`, `pcbEngine.ts`, `pcbGerberExporter.ts`, `pcb3DGeometry.ts`, `pcb3DHighResModels.ts`)
- `frontend/src/components/pcb/*` (`PcbEditorWorkspace.tsx`, `Pcb3DViewerModal.tsx`)
- `frontend/src/components/simulator/*` (`HighResComponentArtwork.tsx`, `ComponentCreatorModal.tsx`, `OscilloscopeUsageModal.tsx`)

---

## 1. Coherencia Exacta 1:1 de Pinouts (Regla Crítica)

Al añadir o corregir cualquier componente (MCU, IC, sensor, display, conector o pasivo), verifica **obligatoriamente** contra la hoja de datos del fabricante que los **4 planos** coincidan exactamente:

1. **Simulador (`electronicComponentsCatalog.ts`):**
   - Número real de pines, orden físico por lado (`left` / `right` / `top` / `bottom`), `id` único por pin (nunca IDs duplicados dentro del mismo componente; ej. `GND` y `GND2` con etiqueta visual `GND`), `type` y `electricalType` (`power_in`, `power_out`, `input`, `output`, `bidirectional`, `passive`).
   - Compatibilidad hacia atrás: conserva los `pin.id` ya utilizados en `exampleSchematics.ts` y proyectos `.magia.json` guardados.
   - Dimensiones `width` / `height` alineadas a la cuadrícula de `10 px`.
2. **Esquemático KiCad (`kicadExporter.ts`):**
   - Exclusión estricta de instrumentos virtuales (`Tester`, `Osciloscopio`, `FFT`, `Generador`, `Analizador Lógico`).
   - Exportación S-Expression balanceada (`.kicad_sch` y `.net`) verificada con `validateSExpressionBalance`.
3. **Huella Física PCB 2D (`pcbFootprints.ts`):**
   - Coordenadas reales en milímetros (`pitchMm`: `2.54`, `1.27`, `5.08`, etc.), separación entre filas (`rowSpacingMm`), diámetros de taladro (`drillMm`) y dimensiones del cuerpo (`bodyWidthMm`, `bodyHeightMm`, `bodyDepthMm`).
   - El número de pads físicos debe coincidir 1:1 con `def.pins.length` (ej. ESP32 DOIT DevKit V1 = 30 pads en doble fila `15×2`, sep. `25.4 mm`, largo `51.5 mm`; OLED SSD1306 = 4 pads `GND/VCC/SCL/SDA`).
   - Respetar el bloque `def.pcbFootprint` para componentes creados o importados por el usuario.
4. **Modelo 3D HD (`pcb3DGeometry.ts`, `pcb3DHighResModels.ts`, `Pcb3DViewerModal.tsx`):**
   - Propagar `defId`, `packageName` y `pinLabels` desde `buildPcb3DSceneDescriptor`.
   - Mantener `Pcb3DViewerModal` cargado con `React.lazy` + `Suspense` para no cargar `Three.js` en el bundle inicial.
   - Conservar `setMountEl` (callback ref compatible con Portal de MUI Dialog), `ResizeObserver`, renderizado inmediato del primer frame (`onResize()` → `renderFrame()`), `autoRotateRef`, captura PNG, taladros M3 y liberación de recursos WebGL (`dispose()`).

---

## 2. Librerías Abiertas y Componentes Personalizados

- Formatos modernos soportados: **MagIA JSON (`.json`)**, **KiCad Symbols (`.kicad_sym`)**, **KiCad Footprints (`.kicad_mod`)** y **lotes / carpetas `.pretty`**.
- Formatos heredados KiCad 4/5 (`.lib`, `.dcm`, `.mod`): deben detectarse explícitamente con aviso claro (`format: 'legacy_kicad'`) sugiriendo convertir a formato moderno.
- **Protección de catálogo base:** nunca sobrescribir IDs de `BUILTIN_ELECTRONIC_COMPONENTS` al fusionar componentes del usuario (`mergeImportedComponents`).

---

## 3. Estándares de Manufactura PCB

- Mantener separación estricta **1 Cara (`B.Cu` únicamente, bloqueando `F.Cu` y Vías)** vs **2 Caras (`F.Cu + B.Cu` con Vías metalizadas)**.
- Preservar generación válida de **Gerber RS-274X** (`%FSLAX46Y46*%`, `%MOMM*%`, `%ADD`, `D01*`–`D03*`, `M02*`), **Excellon (`.drl`)** (`M48`, `METRIC,TZ`, `C3.200` para M3, `M30`), **Pick & Place (`.csv`)**, **ZIP PKZIP** y **`.kicad_pcb`** S-Expression balanceado.
- Evitar importaciones circulares: `pcbTypes.ts` no importa módulos de lógica; `kicadExporter.ts` solo importa `pcbTypes.ts`.

---

## 4. Checklist de Cierre EDA/PCB

- [ ] Ningún componente integrado tiene IDs de pin duplicados.
- [ ] Todos los ejemplos de `exampleSchematics.ts` pasan sin pines huérfanos ni cortos.
- [ ] `pcbEditor.test.ts`, `kicadSchematic.test.ts` y `canvasEditorEngine.test.ts` pasan al 100% ejecutados secuencialmente.
- [ ] `npx tsc --noEmit && npm run build` en `frontend/` termina con 0 errores y `Pcb3DViewerModal` en su chunk lazy independiente.
