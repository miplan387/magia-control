import {
  MAGIA_GEMINI_FALLBACK_MODEL,
  MAGIA_PROVIDERS,
  applyModelSelection,
  applyProviderSelection,
  askMagiaAssistant,
  buildMagiaSystemPrompt,
  clampWidgetPosition,
  clampWidgetSize,
  createDefaultMagiaConfig,
  getExpandedDimensions,
  isSafeHttpsUrl,
  listGeminiModels,
  loadMagiaConfig,
  loadMagiaWidgetPosition,
  normalizeGeminiModel,
  parseMagiaMarkdownBlocks,
  resolveEffectiveModel,
  saveMagiaConfig,
  saveMagiaWidgetPosition,
} from '../ai/magiaClient';
import type { MagiaClientConfig, MagiaLessonContext } from '../ai/magiaClient';
import {
  INITIAL_MAGIA_ASSISTANT_STATE,
  magiaAssistantReducer,
  resolveEffectiveMagiaRegistration,
  resolveRouteMagiaContext,
} from '../../contexts/magiaAssistantState';

declare const require: ((id: string) => unknown) | undefined;

interface NodeProcessLike {
  env?: Record<string, string | undefined>;
  cwd?: () => string;
  exitCode?: number;
}

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function assertEqual<T>(actual: T, expected: T, msg: string): void {
  if (actual !== expected) {
    throw new Error(`Assertion failed: ${msg} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const SAMPLE_CONTEXT: MagiaLessonContext = {
  courseTitle: 'Electrónica y ESP32',
  courseLevel: 'Principiante',
  lessonTitle: 'Control de LED con PWM',
  lessonSummary: 'Regulación de brillo con señal PWM en GPIO 2 a 3.3V.',
  labType: 'simulator',
  hardwareHint: 'ESP32 DOIT DevKit V1',
};

export async function runMagiaAssistantTests(): Promise<{ passed: number; total: number }> {
  const originalFetch = globalThis.fetch;
  let passed = 0;

  try {
    // Test 1: URL exacta de Gemini, limpieza de espacios y prefijo models/, header x-goog-api-key y respuesta válida
    {
      const captured: Array<{ url: string; headers: Record<string, string> }> = [];
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        captured.push({
          url: String(input),
          headers: (init?.headers as Record<string, string>) || {},
        });
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [{ text: 'Conecta el LED con resistencia de 330 ohmios al GPIO 2.' }],
                },
              },
            ],
          }),
        } as unknown as Response;
      }) as typeof fetch;

      const cfgDefault: MagiaClientConfig = {
        ...createDefaultMagiaConfig(),
        apiKey: '  AIzaSyDemoKey12345  ',
        model: '  models/gemini-2.5-flash  ',
      };
      const res1 = await askMagiaAssistant({
        config: cfgDefault,
        context: SAMPLE_CONTEXT,
        history: [],
        userPrompt: '¿Cómo conecto el LED?',
      });

      assert(res1.ok, 'Gemini debe responder ok=true con fetch mockeado');
      if (res1.ok && 'reply' in res1) {
        assert(
          res1.reply.includes('330 ohmios'),
          'Respuesta de Gemini debe contener el texto devuelto por candidates[0]',
        );
      }
      assertEqual(
        captured[0].url,
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        'URL exacta de Gemini para gemini-2.5-flash sin prefijo models/ duplicado',
      );
      assertEqual(
        captured[0].headers['x-goog-api-key'],
        'AIzaSyDemoKey12345',
        'Header x-goog-api-key debe enviarse sin espacios laterales',
      );

      // Limpieza de prefijos duplicados en customModel
      assertEqual(
        normalizeGeminiModel('  models/models/gemini-2.5-flash-lite  '),
        'gemini-2.5-flash-lite',
        'normalizeGeminiModel elimina espacios y prefijos models/ repetidos',
      );

      const cfgCustom: MagiaClientConfig = {
        ...createDefaultMagiaConfig(),
        apiKey: 'AIzaKey2',
        customModel: '  models/gemini-2.5-flash-lite  ',
      };
      const res2 = await askMagiaAssistant({
        config: cfgCustom,
        context: SAMPLE_CONTEXT,
        history: [],
        userPrompt: 'Hola',
      });
      assert(res2.ok, 'Gemini con customModel limpio debe responder ok=true');
      assertEqual(
        captured[1].url,
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent',
        'URL exacta de Gemini para customModel models/gemini-2.5-flash-lite',
      );

      console.log('PASS: Test 1 — Gemini construye URL exacta para gemini-2.5-flash, limpia espacios/models/ y devuelve respuesta');
      passed++;
    }

    // Test 2: Propagación del error.message real y código HTTP ante 400 / 403 / 404 / 429
    {
      const errorCases: Array<{ status: number; apiMsg: string }> = [
        { status: 400, apiMsg: 'API key not valid. Please pass a valid API key.' },
        { status: 403, apiMsg: 'Permission denied for project 12345.' },
        { status: 404, apiMsg: 'models/gemini-old is not found for API version v1beta.' },
        { status: 429, apiMsg: 'Resource has been exhausted (e.g. check quota).' },
      ];

      for (const tc of errorCases) {
        globalThis.fetch = (async () =>
          ({
            ok: false,
            status: tc.status,
            json: async () => ({
              error: {
                code: tc.status,
                message: tc.apiMsg,
              },
            }),
          }) as unknown as Response) as typeof fetch;

        const res = await askMagiaAssistant({
          config: { ...createDefaultMagiaConfig(), apiKey: 'AIzaTestKey' },
          context: SAMPLE_CONTEXT,
          history: [],
          userPrompt: 'Prueba error',
        });

        assert(!res.ok, `HTTP ${tc.status} debe retornar ok=false`);
        const errText = 'error' in res ? res.error : '';
        assert(
          errText.includes(String(tc.status)),
          `Error HTTP ${tc.status} debe incluir el código de estado`,
        );
        assert(
          errText.includes(tc.apiMsg),
          `Error HTTP ${tc.status} debe propagar el error.message real de la API`,
        );
      }

      console.log('PASS: Test 2 — Errores HTTP 400/403/404/429 propagan código HTTP y error.message real de la API');
      passed++;
    }

    // Test 3: Selectores de Proveedor IA y Modelo Gratuito Sugerido + z-index en MagiaTutorWidget
    {
      // Verificar catálogo actualizado de Gemini (sin gemini-2.0-flash)
      const geminiIds = MAGIA_PROVIDERS.gemini.freeModels.map((m) => m.id);
      assertEqual(MAGIA_PROVIDERS.gemini.defaultModel, 'gemini-2.5-flash', 'Modelo por defecto de Gemini es gemini-2.5-flash');
      assert(geminiIds.includes('gemini-2.5-flash'), 'Lista de Gemini incluye gemini-2.5-flash');
      assert(geminiIds.includes('gemini-2.5-flash-lite'), 'Lista de Gemini incluye gemini-2.5-flash-lite');
      assert(!geminiIds.includes('gemini-2.0-flash'), 'gemini-2.0-flash fue eliminado de Gemini');

      // Cambio de modelo sugerido dentro de Gemini
      let cfg = createDefaultMagiaConfig();
      assertEqual(resolveEffectiveModel(cfg), 'gemini-2.5-flash', 'Modelo activo inicial es gemini-2.5-flash');
      cfg = applyModelSelection(cfg, 'gemini-2.5-flash-lite');
      assertEqual(resolveEffectiveModel(cfg), 'gemini-2.5-flash-lite', 'Al seleccionar gemini-2.5-flash-lite se refleja como modelo activo');

      // Cambio de proveedor a Groq y cambio de modelo en Groq
      cfg = applyProviderSelection(cfg, 'groq');
      assertEqual(cfg.provider, 'groq', 'Proveedor cambia a groq');
      assertEqual(resolveEffectiveModel(cfg), 'llama-3.3-70b-versatile', 'Modelo activo pasa al default de Groq');
      cfg = applyModelSelection(cfg, 'llama-3.1-8b-instant');
      assertEqual(resolveEffectiveModel(cfg), 'llama-3.1-8b-instant', 'Modelo activo refleja selección en Groq');

      // Regreso a Gemini
      cfg = applyProviderSelection(cfg, 'gemini');
      assertEqual(cfg.provider, 'gemini', 'Proveedor vuelve a gemini');
      assertEqual(resolveEffectiveModel(cfg), 'gemini-2.5-flash', 'Modelo activo vuelve a gemini-2.5-flash');

      // Migración automática de config antigua con gemini-2.0-flash en localStorage
      const mem = new Map<string, string>();
      const mockStorage = {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => {
          mem.set(k, v);
        },
      };
      saveMagiaConfig(
        {
          provider: 'gemini',
          model: 'gemini-2.0-flash',
          customModel: '',
          apiKey: 'AIzaLegacyKey',
          ollamaUrl: 'http://localhost:11434',
        },
        mockStorage,
      );
      const migrated = loadMagiaConfig(mockStorage);
      assertEqual(migrated.model, 'gemini-2.5-flash', 'Configuración antigua con gemini-2.0-flash migra a gemini-2.5-flash');
      assertEqual(migrated.apiKey, 'AIzaLegacyKey', 'Migración preserva la API Key del usuario');

      // Verificar z-index y MenuProps en MagiaTutorWidget.tsx cuando se ejecuta en Node
      const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
      if (typeof require === 'function' && nodeProc?.cwd) {
        const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
        const pathMod = require('path') as { resolve: (...args: string[]) => string };
        const widgetPath = pathMod.resolve(nodeProc.cwd(), 'src/components/academy/MagiaTutorWidget.tsx');
        const widgetSrc = fsMod.readFileSync(widgetPath, 'utf8');
        assert(widgetSrc.includes('zIndex: 1200'), 'MagiaTutorWidget usa zIndex 1200 (< 1300 de MUI Popover)');
        const menuPropsMatches = widgetSrc.match(/MenuProps=\{\{\s*sx:\s*\{\s*zIndex:\s*10000\s*\}\s*\}\}/g) || [];
        assertEqual(menuPropsMatches.length, 2, 'Ambos <Select> (Proveedor IA y Modelo Gratuito Sugerido) tienen MenuProps zIndex 10000');
        assert(widgetSrc.includes('applyProviderSelection'), 'MagiaTutorWidget usa applyProviderSelection');
        assert(widgetSrc.includes('applyModelSelection'), 'MagiaTutorWidget usa applyModelSelection');
      }

      console.log('PASS: Test 3 — Selectores Proveedor IA / Modelo Gratuito Sugerido y corrección z-index en MagiaTutorWidget');
      passed++;
    }

    // Test 4: Fallback 503 a gemini-flash-lite-latest, ListModels y system prompt visual pedagógico
    {
      const calls: string[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        calls.push(url);
        if (calls.length === 1) {
          return {
            ok: false,
            status: 503,
            json: async () => ({ error: { message: 'The model is overloaded.' } }),
          } as unknown as Response;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: 'Respuesta desde fallback lite!' }] } }],
          }),
        } as unknown as Response;
      }) as typeof fetch;

      const resFallback = await askMagiaAssistant({
        config: { ...createDefaultMagiaConfig(), apiKey: 'AIzaKey503', model: 'gemini-2.5-flash' },
        context: SAMPLE_CONTEXT,
        history: [],
        userPrompt: 'Explica PWM',
      });
      assert(resFallback.ok, 'Fallback ante 503 debe recuperar la respuesta');
      assertEqual(calls.length, 2, 'Ante 503 se realiza un segundo intento con el modelo fallback');
      assert(
        calls[1].includes(MAGIA_GEMINI_FALLBACK_MODEL),
        'El fallback 503 debe llamar a gemini-flash-lite-latest',
      );

      // ListModels
      globalThis.fetch = (async () =>
        ({
          ok: true,
          status: 200,
          json: async () => ({
            models: [
              { name: 'models/gemini-flash-lite-latest', displayName: 'Gemini Flash-Lite Latest', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/embedding-001', displayName: 'Embedding', supportedGenerationMethods: ['embedContent'] },
            ],
          }),
        }) as unknown as Response) as typeof fetch;
      const listed = await listGeminiModels('AIzaListKey');
      assert(listed.ok, 'listGeminiModels debe devolver ok=true');
      if (listed.ok && 'models' in listed) {
        assertEqual(listed.models.length, 1, 'Solo se incluyen modelos con generateContent');
        assertEqual(listed.models[0].id, 'gemini-flash-lite-latest', 'Prefijo models/ limpiado en ListModels');
      }

      // System prompt reforzado
      const sysPrompt = buildMagiaSystemPrompt(SAMPLE_CONTEXT);
      assert(sysPrompt.includes('🔋 (+) ---- [ Resistencia ] ---- [ LED ] ---- (-) 🔌'), 'System prompt incluye ejemplo de diagrama visual');
      assert(sysPrompt.includes('![Descripción](https://...)'), 'System prompt instruye imágenes Markdown HTTPS');

      console.log('PASS: Test 4 — Fallback 503 a gemini-flash-lite-latest, ListModels y system prompt pedagógico visual');
      passed++;
    }

    // Test 5: Renderizado seguro de Markdown e imágenes (bloqueo de URLs no https://, sin dangerouslySetInnerHTML)
    {
      assert(isSafeHttpsUrl('https://example.com/diagram.png'), 'URL https:// válida permitida');
      assert(!isSafeHttpsUrl('http://example.com/insecure.png'), 'URL http:// bloqueada');
      assert(!isSafeHttpsUrl('javascript:alert(1)'), 'URL javascript: bloqueada');
      assert(!isSafeHttpsUrl('data:image/svg+xml,<svg/>'), 'URL data: bloqueada');

      const md = [
        'Hola **maker**! Revisa `GPIO 2` y el circuito:',
        '![Circuito LED](https://cdn.example.com/led.png)',
        '![Malicioso](javascript:alert(1))',
        '![Inseguro](http://evil.com/x.png)',
        '[Docs seguras](https://docs.espressif.com)',
        '[Link malicioso](javascript:void(0))',
        '```cpp',
        'void setup() { pinMode(2, OUTPUT); }',
        '```',
      ].join('\n');

      const blocks = parseMagiaMarkdownBlocks(md);
      assertEqual(blocks.length, 2, 'Debe producir 1 bloque de párrafo y 1 bloque de código');
      assertEqual(blocks[1].type, 'code', 'Segundo bloque es de código');
      if (blocks[0].type === 'paragraph') {
        const imgs = blocks[0].tokens.filter((t) => t.type === 'image');
        const links = blocks[0].tokens.filter((t) => t.type === 'link');
        const bolds = blocks[0].tokens.filter((t) => t.type === 'bold');
        assertEqual(imgs.length, 1, 'Solo la imagen https:// debe ser aceptada');
        assertEqual(links.length, 1, 'Solo el enlace https:// debe ser aceptado');
        assertEqual(bolds.length, 1, 'Debe detectar negritas **maker**');
      }

      const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
      if (typeof require === 'function' && nodeProc?.cwd) {
        const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
        const pathMod = require('path') as { resolve: (...args: string[]) => string };
        const widgetPath = pathMod.resolve(nodeProc.cwd(), 'src/components/academy/MagiaTutorWidget.tsx');
        const widgetSrc = fsMod.readFileSync(widgetPath, 'utf8');
        assert(!widgetSrc.includes('dangerouslySetInnerHTML'), 'MagiaTutorWidget nunca usa dangerouslySetInnerHTML');
        assert(widgetSrc.includes('loading="lazy"'), 'Imágenes del chat usan loading="lazy"');
        assert(widgetSrc.includes('onError={() => setHidden(true)}'), 'Imágenes del chat ocultan errores de carga con onError');
      }

      console.log('PASS: Test 5 — Renderizado seguro Markdown (negritas, código, imágenes https://, bloqueo no-https y onError)');
      passed++;
    }

    // Test 6: Ayuda (?), expandir/contraer, viewport clamping y persistencia de posición en localStorage
    {
      const vp = { width: 1280, height: 800 };
      const compact = getExpandedDimensions(false, vp);
      const expanded = getExpandedDimensions(true, vp);
      assertEqual(compact.width, 380, 'Vista compacta tiene 380px de ancho');
      assertEqual(compact.height, 520, 'Vista compacta tiene 520px de alto');
      assertEqual(expanded.width, 640, 'Vista expandida tiene 640px de ancho');
      assertEqual(expanded.height, Math.round(800 * 0.78), 'Vista expandida tiene 78vh de alto');

      // Límites de redimensionado manual
      const tooSmall = clampWidgetSize({ width: 100, height: 100 }, vp);
      assertEqual(tooSmall.width, 340, 'Ancho mínimo respetado (340px)');
      assertEqual(tooSmall.height, 420, 'Alto mínimo respetado (420px)');
      const tooBig = clampWidgetSize({ width: 2000, height: 2000 }, vp);
      assertEqual(tooBig.width, Math.floor(1280 * 0.9), 'Ancho máximo respetado (90vw)');
      assertEqual(tooBig.height, Math.floor(800 * 0.88), 'Alto máximo respetado (88vh)');

      // Viewport clamping y persistencia de posición
      const clampedOff = clampWidgetPosition({ left: -200, top: 5000 }, compact, vp);
      assertEqual(clampedOff.left, 8, 'Posición izquierda no sale del borde visible');
      assertEqual(clampedOff.top, 800 - 520 - 8, 'Posición inferior no sale del borde visible');

      const mem = new Map<string, string>();
      const mockPosStore = {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => {
          mem.set(k, v);
        },
      };
      saveMagiaWidgetPosition({ left: 120, top: 90 }, mockPosStore);
      const loadedPos = loadMagiaWidgetPosition(mockPosStore);
      assertEqual(loadedPos?.left, 120, 'Posición left persistida en localStorage');
      assertEqual(loadedPos?.top, 90, 'Posición top persistida en localStorage');

      const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
      if (typeof require === 'function' && nodeProc?.cwd) {
        const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
        const pathMod = require('path') as { resolve: (...args: string[]) => string };
        const widgetPath = pathMod.resolve(nodeProc.cwd(), 'src/components/academy/MagiaTutorWidget.tsx');
        const widgetSrc = fsMod.readFileSync(widgetPath, 'utf8');
        assert(widgetSrc.includes('HelpOutlineRoundedIcon'), 'Encabezado incluye botón de Ayuda (?)');
        assert(widgetSrc.includes('¿Cómo configurar tu IA?'), 'Vista de Ayuda incluye título de guía');
        assert(widgetSrc.includes('Google AI Pro') && widgetSrc.includes('ChatGPT Plus'), 'Guía aclara suscripciones vs API Key');
        assert(widgetSrc.includes('OpenInFullRoundedIcon') && widgetSrc.includes('CloseFullscreenRoundedIcon'), 'Encabezado incluye alternado Expandir/Contraer');
        assert(widgetSrc.includes('Detectar modelos'), 'Configuración incluye botón Detectar modelos');
      }

      console.log('PASS: Test 6 — Botón/vista de Ayuda (?), expandir/contraer, viewport clamping y persistencia de posición');
      passed++;
    }

    // Test 7: Contexto global MagIA — openExpanded(), registro/limpieza de lección, rutas y montaje global único
    {
      // 1) openExpanded() abre y expande el widget global
      let st = INITIAL_MAGIA_ASSISTANT_STATE;
      assertEqual(st.isOpen, false, 'Estado inicial cerrado');
      assertEqual(st.isExpanded, false, 'Estado inicial compacto');

      st = magiaAssistantReducer(st, { type: 'OPEN_EXPANDED' });
      assertEqual(st.isOpen, true, 'openExpanded() abre el widget');
      assertEqual(st.isExpanded, true, 'openExpanded() expande el widget');

      st = magiaAssistantReducer(st, { type: 'TOGGLE_EXPANDED' });
      assertEqual(st.isExpanded, false, 'toggleExpanded() alterna a vista compacta');

      st = magiaAssistantReducer(st, { type: 'CLOSE_WIDGET' });
      assertEqual(st.isOpen, false, 'closeWidget() cierra el widget');

      // 2) Registro y limpieza del contexto de la lección + deducción por ruta
      const routeSim = resolveRouteMagiaContext('/simulator');
      assertEqual(routeSim.context.lessonTitle, 'Simulador y Esquemáticos', 'Ruta /simulator deduce contexto Simulador');
      assertEqual(resolveRouteMagiaContext('/code').context.lessonTitle, 'Editor de Código', 'Ruta /code deduce Editor de Código');
      assertEqual(resolveRouteMagiaContext('/blocks').context.lessonTitle, 'Editor de Bloques', 'Ruta /blocks deduce Editor de Bloques');
      assertEqual(resolveRouteMagiaContext('/projects').context.lessonTitle, 'Mis Proyectos', 'Ruta /projects deduce Mis Proyectos');
      assertEqual(resolveRouteMagiaContext('/hardware').context.lessonTitle, 'Conectar Hardware', 'Ruta /hardware deduce Conectar Hardware');
      assertEqual(resolveRouteMagiaContext('/cursos').context.lessonTitle, 'Cursos Didácticos', 'Ruta /cursos deduce Cursos Didácticos');

      st = magiaAssistantReducer(st, {
        type: 'SET_LESSON_CONTEXT',
        payload: { lessonKey: 'esp32:l1', context: SAMPLE_CONTEXT },
      });
      const activeWithLesson = resolveEffectiveMagiaRegistration(st.lessonRegistration, '/cursos/esp32/leccion/l1');
      assertEqual(activeWithLesson.lessonKey, 'esp32:l1', 'Contexto explícito de lección tiene prioridad');
      assertEqual(activeWithLesson.context.lessonTitle, SAMPLE_CONTEXT.lessonTitle, 'Título de lección activa reflejado');

      // Limpieza al desmontar LessonPlayerPage
      st = magiaAssistantReducer(st, { type: 'SET_LESSON_CONTEXT', payload: null });
      const activeAfterUnmount = resolveEffectiveMagiaRegistration(st.lessonRegistration, '/simulator');
      assertEqual(activeAfterUnmount.lessonKey, 'route:simulator', 'Al limpiar lección vuelve al contexto de ruta');

      // 3) Montaje único global y menú lateral Chat IA -> openExpanded()
      const nodeProc = (globalThis as { process?: NodeProcessLike }).process;
      if (typeof require === 'function' && nodeProc?.cwd) {
        const fsMod = require('fs') as { readFileSync: (p: string, enc: string) => string };
        const pathMod = require('path') as { resolve: (...args: string[]) => string };
        const appSrc = fsMod.readFileSync(pathMod.resolve(nodeProc.cwd(), 'src/App.tsx'), 'utf8');
        const layoutSrc = fsMod.readFileSync(pathMod.resolve(nodeProc.cwd(), 'src/components/DashboardLayout.tsx'), 'utf8');
        const lessonSrc = fsMod.readFileSync(pathMod.resolve(nodeProc.cwd(), 'src/pages/LessonPlayerPage.tsx'), 'utf8');

        assert(appSrc.includes('MagiaAssistantProvider'), 'App.tsx envuelve rutas en MagiaAssistantProvider');
        assert(appSrc.includes('<MagiaTutorWidget'), 'App.tsx monta MagiaTutorWidget globalmente una sola vez');
        assert(appSrc.includes('<ChatIaRedirect />'), 'Ruta /chat-ia redirige limpiamente disparando openExpanded()');
        assert(!lessonSrc.includes('<MagiaTutorWidget'), 'LessonPlayerPage.tsx no duplica el montaje de MagiaTutorWidget');
        assert(lessonSrc.includes('setLessonContext(null)'), 'LessonPlayerPage.tsx limpia el contexto al desmontarse');
        assert(layoutSrc.includes("if (path === '/chat-ia')") && layoutSrc.includes('openExpanded()'), 'Menú lateral Chat IA dispara openExpanded() sin salir de pantalla');
        assert(!layoutSrc.includes('<MagiaFloatingChat'), 'DashboardLayout.tsx eliminó el chat flotante antiguo duplicado');
      }

      console.log('PASS: Test 7 — Contexto global MagIA: openExpanded(), ciclo de vida de lección, rutas y montaje único');
      passed++;
    }

    console.log(`\nResultado MagIA Assistant Tests: ${passed}/7 pruebas aprobadas.`);
    return { passed, total: 7 };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

const nodeProcess = (globalThis as { process?: NodeProcessLike }).process;
if (nodeProcess?.env?.RUN_MAGIA_TESTS === '1') {
  runMagiaAssistantTests().catch((err) => {
    console.error(err);
    if (nodeProcess) nodeProcess.exitCode = 1;
  });
}
