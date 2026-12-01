# AGENTS.md — Reglas Globales de Ingeniería para MagIA-Control

Este archivo define las **Reglas de Oro permanentes** para cualquier agente de IA o colaborador que trabaje en el repositorio **MagIA-Control** (`frontend/` React + Vite + TypeScript + MUI + Three.js + Blockly; `backend/` NestJS + Prisma + PostgreSQL/SQLite).

---

## 1. REGLAS DE ORO INQUEBRANTABLES

### 1.1 Alcance Estrictamente Quirúrgico
- Edita **únicamente** los archivos estrictamente necesarios para cumplir la tarea asignada.
- **Prohibido** refactorizar módulos ajenos, cambiar estilos globales o renombrar contratos/rutas existentes si no es indispensable y solicitado.

### 1.2 Cero Regresiones (Prohibido Romper Hitos Conquistados)
Deben mantenerse 100% intactos en todo momento:
- **Simulador a 60 FPS** y evaluación eléctrica en vivo (incluyendo osciloscopios analógico/digital, multímetros, generador de señales, FFT, analizador lógico y botón `Uso`).
- **Conmutación unificada de lienzos:** `Simulador ↔ Esquemático KiCad ↔ Diseño PCB` + botón `🔄 Sincronizar` + barras enmarcadas de 4 filas + barra inferior de estado.
- **Consola Serial UART condicional** (visible únicamente en Simulador cuando hay al menos 1 MCU en el tablero).
- **Menú contextual de clic derecho** (`3.3 V / 5 V` en MCUs/módulos y valores rápidos `R/C/L`), estiramiento 2D de cables y librería `Power` (`GND`, `VCC`, `+3.3V`, `+5V`, `+12V`).
- **Persistencia y manufactura EDA:** `.magia.json` v2, `.magia.pcb.json`, `.kicad_sch`, `.kicad_pcb`, paquete **Gerber RS-274X + Excellon `.drl` + CPL `.csv` + ZIP**, taladros M3, Net Classes y **Visor 3D PCB** (con carga perezosa `React.lazy` y renderizado inmediato).
- **Catálogo de componentes y librerías abiertas:** ESP32 DOIT DevKit V1 de 30 pines reales, Creador Visual de Componentes e Importador `.json` / `.kicad_sym` / `.kicad_mod` / `.pretty`.
- **Cursos Didácticos, Autenticación, RBAC, Aulas, Calendario Académico, Editor de Bloques, Editor de Código y Hardware Real.**

### 1.3 Diagnóstico y Plan Antes de Editar
- Antes de modificar cualquier archivo, inspecciona el código real implicado, identifica la causa raíz exacta y expón un plan quirúrgico breve con los archivos exactos a tocar.

### 1.4 Arquitectura Modular Desacoplada
- **Prohibido engordar páginas grandes** (`frontend/src/pages/SimulatorPage.tsx`, `frontend/src/pages/CoursesHubPage.tsx`, `frontend/src/pages/LessonPlayerPage.tsx`, `backend/src/academy/academy.service.ts`).
- Toda lógica nueva de dominio, cálculo puro, parsers, modales o geometría debe vivir en módulos dedicados dentro de:
  - `frontend/src/lib/` y `frontend/src/lib/pcb/`
  - `frontend/src/components/simulator/`, `frontend/src/components/pcb/` y `frontend/src/components/academy/`
  - `backend/src/<modulo>/` (servicios/helpers bien acotados)

### 1.5 Seguridad, Base de Datos y Control Anti-IDOR
- No modifiques `backend/prisma/schema.prisma` ni migraciones salvo que sea estrictamente necesario y explícitamente solicitado.
- Todos los endpoints de entrada en `backend/` deben validar sus payloads con DTOs estrictos de `class-validator` (`@IsString`, `@IsInt`, `@IsBoolean`, `@IsOptional`, `@MaxLength`, `@Min`/`@Max`, etc.) y validar URLs seguras (anti-SSRF/XSS).
- Toda operación sensible o sobre datos de estudiantes/aulas/organizaciones debe aplicar **RBAC (`JwtAuthGuard`, `RolesGuard`, `@Roles(...)`)** y **control estricto anti-IDOR** verificando propiedad por `role`, `organizationId`, `classroomId` y `guardianId`.

### 1.6 Pruebas Continuas y Cierre Íntegro Obligatorio
- Después de **cada** bloque de cambios, ejecuta las pruebas relevantes y corrige cualquier fallo de inmediato antes de continuar.
- Antes de cerrar cualquier tarea:
  - **Frontend:** `npx tsc --noEmit`, `npm run build` y todas las suites unitarias en **100% PASS** (ejecutadas de forma secuencial, nunca en paralelo con `vite build` para no distorsionar benchmarks).
  - **Backend (si se tocó `backend/`):** `npx tsc --noEmit` y `npm test` en **100% PASS**.

---

## 2. SKILLS ESPECIALIZADOS DEL PROYECTO (`.agent/skills/`)

Activa y lee el skill correspondiente antes de trabajar en su dominio:
- **`magia-eda-pcb`** (`.agent/skills/magia-eda-pcb/SKILL.md`): Componentes electrónicos, librerías KiCad, huellas PCB, netlists, Gerber/Excellon y modelos 3D (`Three.js`).
- **`magia-academy-rbac`** (`.agent/skills/magia-academy-rbac/SKILL.md`): Cursos Didácticos, pedagogía tipo Duolingo, analítica estudiantil y control de acceso RBAC/anti-IDOR (`user`, `admin`, `institution`, `guardian`, `teacher`).
- **`magia-qa-gate`** (`.agent/skills/magia-qa-gate/SKILL.md`): Protocolo obligatorio de verificación de tipos, builds y suites unitarias.

---

## 3. ROLES MULTIAGENTE Y PROPIEDAD DE ARCHIVOS

Consulta `.agent/rules/multiagent-roles.md` para la matriz de 4 roles (**Arquitecto/Planificador**, **Backend/Prisma/Seguridad**, **Frontend/EDA/UI**, **QA/Revisor**) y la partición estricta de archivos en trabajo paralelo.
