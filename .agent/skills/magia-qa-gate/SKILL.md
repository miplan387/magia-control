---
name: magia-qa-gate
description: >-
  Protocolo obligatorio de verificación continua y cierre íntegro para MagIA-Control:
  pruebas unitarias de frontend (secuenciales), tsc --noEmit, vite build y pruebas
  de backend/Prisma sin regresiones.
---

# Skill: `magia-qa-gate` — Protocolo Obligatorio de QA y Verificación

Ejecuta este protocolo **después de cada bloque de cambios** y **obligatoriamente antes de cerrar cualquier tarea**. Ninguna entrega se considera terminada mientras exista algún fallo de tipos, compilación o pruebas.

---

## 1. Pruebas Unitarias del Frontend (SIEMPRE Secuenciales)

> **IMPORTANTE:** Ejecuta las suites **secuencialmente** y **NUNCA en paralelo** con `vite build`. `kicadSchematic.test.ts` (Test 5) valida un benchmark real `< 50 ms` para 60 componentes y 110 cables; la contención de CPU puede generar falsos negativos.

```bash
cd frontend && npx tsc --module commonjs --target ES2022 --moduleResolution node --types node --strictNullChecks --skipLibCheck --outDir /tmp/magia-test-dist src/lib/__tests__/kicadSchematic.test.ts src/lib/__tests__/canvasEditorEngine.test.ts src/lib/__tests__/pcbEditor.test.ts && RUN_KICAD_TESTS=1 node /tmp/magia-test-dist/lib/__tests__/kicadSchematic.test.js && RUN_CAD_TESTS=1 node /tmp/magia-test-dist/lib/__tests__/canvasEditorEngine.test.js && RUN_PCB_TESTS=1 node /tmp/magia-test-dist/lib/__tests__/pcbEditor.test.js && rm -rf /tmp/magia-test-dist
```

**Umbral mínimo esperado (sin regresiones):**
- `kicadSchematic.test.ts`: **29/29 PASS**
- `canvasEditorEngine.test.ts`: **6/6 PASS**
- `pcbEditor.test.ts`: **11/11 PASS** (o más si se añaden nuevos tests)

---

## 2. Verificación de Tipos y Build de Producción del Frontend

```bash
cd frontend && npx tsc --noEmit && npm run build
```

**Criterios obligatorios:**
- **0 errores** en `tsc --noEmit` y `tsc -b`.
- **0 errores** en `vite build`.
- Verificar que `Pcb3DViewerModal-*.js` se mantenga como chunk lazy independiente (sin arrastrar `Three.js` al bundle inicial).
- Nota sobre narrowing estricto en `tsconfig.app.json`: al comprobar uniones discriminadas (`{ ok: true; ... } | { ok: false; error/reason: string }`), usar guardas explícitas `'error' in res` o `'reason' in res`.

---

## 3. Verificación del Backend y Prisma (Obligatorio si se tocó `backend/`)

```bash
cd backend && npx tsc --noEmit && npm test
```

Si se modificó `backend/prisma/schema.prisma` (solo bajo instrucción explícita):
```bash
cd backend && npx prisma validate
```

**Criterios obligatorios:**
- **0 errores** de TypeScript en `backend/`.
- **100% PASS** en `test/critical-flows.test.js` (14/14 o más si se añaden pruebas).

---

## 4. Auditoría de Alcance Antes de Reportar

```bash
git status --short
```

Confirmar que:
- Solo aparecen los archivos estrictamente necesarios para la tarea.
- No quedaron archivos temporales en `/tmp/magia-test-dist` ni artefactos no deseados en el workspace.
- El reporte final lista los archivos exactos tocados y el resultado real de cada comando ejecutado.
