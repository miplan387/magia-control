# Control-MagIA

> *"Diseña, simula y controla el mundo real con la magia de la IA"*

Plataforma web educativa y profesional **Todo-en-1** que une **Cursos Didácticos gamificados** (estilo Duolingo, para estudiantes, docentes y fabricación 3D) con un **Sistema de Desarrollo de Proyectos** para microcontroladores (**ESP32, Arduino y STM32**), esquemáticos, simulador, conexión a hardware real (USB/BLE/Wi-Fi/LPT), buscador geolocalizado de materiales y asistente IA dual **MagIA**.

---

## Arquitectura del Proyecto

```text
Magia-Control/
├── docker-compose.yml              # PostgreSQL 16 + servicio opcional Velxio (perfil simulador)
├── .env.example                    # Variables de entorno (DB, Supabase, Stripe, Gemini/OpenAI)
├── backend/                        # NestJS + TypeScript + Prisma + PostgreSQL
│   ├── prisma/schema.prisma        # User, Project, Plan, Subscription, Payment, ChatMessage,
│   │                               # DiagnosticProfile, CourseProgress, Organization
│   └── src/
│       ├── auth/                   # JWT Auth + RolesGuard (user/admin)
│       ├── users/                  # Perfil y administración de roles
│       ├── projects/               # CRUD de proyectos (blocksData, schematicData, codeData)
│       ├── academy/                # Catálogo de cursos, encuesta diagnóstica, XP y progreso
│       ├── ai/                     # Asistente MagIA (Modo Tutor / Modo Agente + Gemini/OpenAI)
│       ├── billing/                # Planes, Stripe Checkout/Webhooks, PremiumGuard, licencias LPT
│       └── organizations/          # CRM Admin para colegios privados y licencias anuales B2B
├── frontend/                       # React + TypeScript + Vite + MUI (modo oscuro #0A1128)
│   └── src/
│       ├── blockly/                # Tema, bloques personalizados, toolbox y generadores C++/Py
│       ├── components/             # Logo, DashboardLayout, MagiaFloatingChat, ProjectModal/Card
│       └── pages/                  # LandingPage, CoursesHubPage, LessonPlayerPage,
│                                   # MaterialsFinderPage, HomeDashboard, MyProjects,
│                                   # BlocksEditorPage, SchematicsEditorPage, SimulatorPage,
│                                   # HardwareConnectPage, ChatIaPage, PricingPage, AdminDashboard
└── legacy-bridge/                  # Producto Premium: Puente Hardware Legado (Puerto Paralelo LPT)
    ├── chrome-extension/           # Extensión Chrome Manifest V3
    └── host-app/                   # App Host Electron + Node.js (WebSocket :9876, .exe/.AppImage)
```

---

## Puesta en Marcha Local

### 1. Base de Datos (Docker / PostgreSQL)
```bash
docker compose up -d
# Opcional: levantar también el simulador Velxio en http://localhost:8085
docker compose --profile simulador up -d
```

### 2. Backend (NestJS + Prisma)
```bash
cd backend
npm install
npm run prisma:push
npm run start:dev
```
API disponible en `http://localhost:3000` (`/health`).

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Aplicación disponible en `http://localhost:5173`.

### 4. Puente Hardware Legado LPT (Opcional — Producto Pro)
- **App Host Electron:** `cd legacy-bridge/host-app && npm install && npm start` (empaquetado con `npm run dist:win` o `npm run dist:linux`).
- **Extensión Chrome MV3:** Abrir `chrome://extensions`, activar *Modo desarrollador* y cargar `legacy-bridge/chrome-extension/`.

---

## Cómo Promover tu Usuario a Administrador (`/admin`)
Ejecuta en PostgreSQL (reemplazando tu correo):
```bash
docker exec -it magia_control_db psql -U magia_user -d magia_control_db -c "UPDATE \"User\" SET role = 'admin' WHERE email = 'TU_CORREO@EJEMPLO.COM';"
```
Luego recarga el navegador para ver el acceso **Admin** en el menú lateral.
