---
name: magia-academy-rbac
description: >-
  Reglas y checklist para el módulo educativo de MagIA-Control: Cursos Didácticos,
  experiencia tipo Duolingo, gestión de lecciones por Admin, analítica de estudiantes,
  recomendaciones de repaso, acceso progresivo y seguridad RBAC/anti-IDOR.
---

# Skill: `magia-academy-rbac` — Cursos Didácticos, Pedagogía y Control RBAC

Activa este skill antes de modificar cualquier archivo en:
- `backend/src/academy/*` (`academy.controller.ts`, `academy.service.ts`, `academy.catalog.ts`, `academic-calendar.service.ts`, `academy.seeder.ts`)
- `frontend/src/pages/CoursesHubPage.tsx` y `frontend/src/pages/LessonPlayerPage.tsx`
- `frontend/src/components/academy/*` (`AdminLessonManagerModal.tsx`, etc.)
- `frontend/src/components/LessonMediaResources.tsx`
- `frontend/src/lib/adaptivePedagogy.ts` y `frontend/src/lib/api.ts` (sección `academyApi`)

---

## 1. Control de Acceso RBAC y Anti-IDOR Obligatorio

Roles del ecosistema MagIA-Control: `user` (estudiante), `teacher` (docente), `guardian` (representante/tutor), `institution` (institución educativa) y `admin` (administrador global).

1. **Protección de Endpoints (`backend/src/academy/academy.controller.ts`):**
   - Toda ruta administrativa (`/academy/admin/*`) **debe** llevar `@UseGuards(JwtAuthGuard, RolesGuard)` y `@Roles(Role.admin)`.
   - Toda ruta autenticada de estudiante, docente, representante o institución **debe** derivar el actor desde `req.user.id` y `req.user.role` (jamás confiar en un `userId` enviado en el body sin verificar permisos).
2. **Aislamiento Anti-IDOR:**
   - Un `user` solo puede consultar/modificar su propio progreso, ficha (`StudentProfile`) y diagnósticos.
   - Un `teacher` solo puede ver estudiantes pertenecientes a sus aulas (`classroomId` donde `classroom.teacherId === req.user.id`).
   - Un `guardian` solo puede consultar estudiantes explícitamente vinculados a su `guardianId`.
   - Una `institution` solo puede consultar aulas/estudiantes dentro de su `organizationId`.
   - Un `admin` tiene acceso completo de auditoría y gestión curricular.
3. **Validación estricta de DTOs y URLs:**
   - Todos los DTOs deben usar decoradores de `class-validator` (`@IsString`, `@IsInt`, `@IsBoolean`, `@IsOptional`, `@IsArray`, `@MaxLength`, `@Min`, `@Max`).
   - Toda URL externa (`videoUrl`, `guidePdfUrl`, `wokwiUrl`, `simulideUrl`, `labConfig.resources[].url`) debe pasar por los sanitizadores seguros (`normalizeYouTubeUrl`, `validateWokwiUrl`, `validateSafeHttpsUrl`) para prevenir SSRF y XSS (`javascript:`, `data:`, `http://127.0.0.1`).

---

## 2. Integridad de Base de Datos y Progreso Estudiantil

- No alteres `backend/prisma/schema.prisma` salvo instrucción explícita; aprovecha campos JSON existentes (`labConfig`, `labTool`, `theoryBlocks`) para metadatos extensibles (p. ej. `labConfig.resources` para imágenes y recursos extra).
- Al editar o actualizar una lección (`PATCH /academy/admin/lessons/:lessonId`), envuelve la actualización de preguntas (`QuizQuestion`) en `this.prisma.$transaction(...)` y **nunca** elimines ni corrompas registros de `CourseProgress`, XP acumulado, rachas ni insignias (`StudentBadge`).

---

## 3. Estándares Pedagógicos y Experiencia Tipo Duolingo

Al revisar o crear temas en `CoursesHubPage.tsx` y `LessonPlayerPage.tsx`:
- **Flujo en 3 pasos claros:** *Paso 1 · Aprendiendo* (tarjetas cortas de micro-aprendizaje con marcado activo `¡Entendido!`) → *Paso 2 · Probando* (laboratorio interactivo / Creative Lab / Simulador) → *Paso 3 · Haciendo y Reto* (quiz ágil con atajos `1–4`, retroalimentación inmediata, corazones, racha `×N` y XP).
- **Acceso progresivo por nivel/tema:** respeta el desbloqueo secuencial basado en `passingPercent` para estudiantes, permitiendo que `admin` pueda previsualizar y editar cualquier lección sin bloqueo.
- **Continuidad y motivación:** mantén visible el acceso rápido **"Continuar tu ruta"**, el calendario escolar/semáforo de ritmo y las recomendaciones de repaso cuando el rendimiento sea menor al umbral aprobatorio.

---

## 4. Checklist de Cierre Academy/RBAC

- [ ] Todos los endpoints nuevos/modificados tienen Guards (`JwtAuthGuard` / `RolesGuard`) y DTO `class-validator`.
- [ ] Ningún endpoint permite lectura o escritura cross-tenant (anti-IDOR verificado por `role`, `organizationId`, `classroomId`, `guardianId`).
- [ ] `cd backend && npx tsc --noEmit && npm test` pasa al 100% (`critical-flows.test.js`).
- [ ] `cd frontend && npx tsc --noEmit && npm run build` pasa con 0 errores.
