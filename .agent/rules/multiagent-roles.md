# Roles Multiagente y Propiedad Estricta de Archivos — MagIA-Control

Para habilitar trabajo paralelo limpio sin conflictos de escritura ni regresiones, cualquier sesión multiagente (subagentes, workflows o `/teamwork`) debe respetar esta partición de **4 roles** y su matriz de propiedad de archivos.

---

## 1. Definición de los 4 Roles

### Rol 1: Arquitecto / Planificador (`architect`)
- **Responsabilidad:** Inspeccionar el repositorio, diagnosticar causas raíz, definir contratos API / DTOs / tipos TypeScript / planes de migración y dividir el trabajo en subtareas disjuntas con propiedad de archivos explícita.
- **Permisos de edición:** **Solo lectura sobre código de producción** mientras haya agentes ejecutores activos en paralelo. Puede escribir documentos de diseño, contratos de interfaz o configuraciones en `.agent/` / `docs/`.
- **Regla de coordinación:** Nunca edita `frontend/src/` ni `backend/src/` al mismo tiempo que los roles 2 o 3.

### Rol 2: Agente Backend / Prisma / Seguridad (`backend-agent`)
- **Propietario exclusivo:**
  - `backend/prisma/` (solo si hay requerimiento explícito de esquema/migración)
  - `backend/src/` (controladores, servicios, DTOs `class-validator`, guards RBAC, control anti-IDOR)
  - `backend/test/`
- **Skill principal:** `magia-academy-rbac` (y `magia-qa-gate` para validar backend).
- **Límites estrictos:** No edita archivos dentro de `frontend/src/`. Si un cambio requiere un nuevo campo en el cliente, lo acuerda primero con el Rol 1 (Arquitecto) y publica el contrato exacto.

### Rol 3: Agente Frontend / EDA / UI (`frontend-agent`)
- **Propietario exclusivo:**
  - `frontend/src/`
- **Skills principales:** `magia-eda-pcb`, `magia-academy-rbac` (según el módulo).
- **Subdivisión obligatoria en paralelo (Regla Anti-Colisión):**
  Si se lanzan varios agentes Frontend simultáneamente, el Rol 1 debe asignar **sub-árboles estrictamente disjuntos** para que dos agentes jamás editen el mismo `.ts` o `.tsx`:
  - **Sub-módulo A (EDA / Simulador / Instrumentos):** `frontend/src/lib/electronicComponentsCatalog.ts`, `frontend/src/lib/customComponentLibrary.ts`, `frontend/src/lib/oscilloscopeMetrics.ts`, `frontend/src/components/simulator/*`
  - **Sub-módulo B (PCB 2D / Gerber / Visor 3D):** `frontend/src/lib/pcb/*`, `frontend/src/components/pcb/*`
  - **Sub-módulo C (Cursos Didácticos / Academy UI):** `frontend/src/pages/CoursesHubPage.tsx`, `frontend/src/pages/LessonPlayerPage.tsx`, `frontend/src/components/academy/*`, `frontend/src/components/LessonMediaResources.tsx`
  - **Archivos puente de integración** (`frontend/src/pages/SimulatorPage.tsx`, `frontend/src/lib/api.ts`): solo **un** agente puede tener propiedad de cada archivo puente a la vez, y sus ediciones deben limitarse a integraciones mínimas.

### Rol 4: Agente QA / Revisor (`qa-reviewer`)
- **Responsabilidad:** Ejecutar de forma independiente el protocolo `magia-qa-gate`:
  - Suites unitarias del frontend en modo **secuencial** (`kicadSchematic.test.ts`, `canvasEditorEngine.test.ts`, `pcbEditor.test.ts`).
  - `cd frontend && npx tsc --noEmit && npm run build`.
  - `cd backend && npx tsc --noEmit && npm test` (y `npx prisma validate` si aplica).
  - Auditoría de regresiones, revisión de `git diff --stat` y reporte de fallos concretos al propietario del módulo correspondiente.
- **Permisos de edición:** Solo lectura sobre código de aplicación; únicamente puede añadir/ejecutar pruebas en `frontend/src/lib/__tests__/` o `backend/test/` cuando el Rol 1 lo solicite explícitamente y ningún otro agente esté editando esos archivos.

---

## 2. Matriz Rápida de Propiedad de Archivos

| Ruta / Módulo | Propietario Exclusivo | Otros Agentes |
| :--- | :--- | :--- |
| `AGENTS.md`, `.agent/**`, `docs/**` | Rol 1 (Arquitecto) | Solo lectura |
| `backend/prisma/**`, `backend/src/**`, `backend/test/**` | Rol 2 (Backend / Seguridad) | Solo lectura |
| `frontend/src/lib/pcb/**`, `frontend/src/components/pcb/**` | Rol 3 (Frontend — PCB) | Solo lectura |
| `frontend/src/components/simulator/**`, `frontend/src/lib/*.ts` | Rol 3 (Frontend — EDA) | Solo lectura |
| `frontend/src/components/academy/**`, `CoursesHubPage.tsx`, `LessonPlayerPage.tsx` | Rol 3 (Frontend — Academy) | Solo lectura |
| `frontend/src/pages/SimulatorPage.tsx`, `frontend/src/lib/api.ts` | Un único Rol 3 asignado | Prohibida edición simultánea |
| Ejecución de `tsc`, `vite build`, unit tests y auditoría `git status` | Rol 4 (QA / Revisor) | Cualquier agente tras su bloque |
