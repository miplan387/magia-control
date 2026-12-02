import type { MagiaLessonContext } from '../lib/ai/magiaClient';

export interface ActiveLessonRegistration {
  lessonKey: string;
  context: MagiaLessonContext;
}

export interface MagiaAssistantState {
  isOpen: boolean;
  isExpanded: boolean;
  lessonRegistration: ActiveLessonRegistration | null;
  workshopGuide: ActiveLessonRegistration | null;
  externalPrompt: { id: number; prompt: string } | null;
}

export type MagiaAssistantAction =
  | { type: 'OPEN_WIDGET' }
  | { type: 'OPEN_EXPANDED' }
  | { type: 'CLOSE_WIDGET' }
  | { type: 'TOGGLE_EXPANDED' }
  | { type: 'SET_OPEN'; value: boolean }
  | { type: 'SET_EXPANDED'; value: boolean }
  | { type: 'SET_LESSON_CONTEXT'; payload: ActiveLessonRegistration | null }
  | { type: 'START_WORKSHOP_GUIDE'; registration: ActiveLessonRegistration; initialPrompt?: string; id: number }
  | { type: 'CLEAR_WORKSHOP_GUIDE' }
  | { type: 'SEND_EXTERNAL_PROMPT'; id: number; prompt: string };

export const INITIAL_MAGIA_ASSISTANT_STATE: MagiaAssistantState = {
  isOpen: false,
  isExpanded: false,
  lessonRegistration: null,
  workshopGuide: null,
  externalPrompt: null,
};

export function magiaAssistantReducer(
  state: MagiaAssistantState,
  action: MagiaAssistantAction,
): MagiaAssistantState {
  switch (action.type) {
    case 'OPEN_WIDGET':
      return { ...state, isOpen: true };
    case 'OPEN_EXPANDED':
      return { ...state, isOpen: true, isExpanded: true };
    case 'CLOSE_WIDGET':
      return { ...state, isOpen: false };
    case 'TOGGLE_EXPANDED':
      return { ...state, isExpanded: !state.isExpanded };
    case 'SET_OPEN':
      return { ...state, isOpen: action.value };
    case 'SET_EXPANDED':
      return { ...state, isExpanded: action.value };
    case 'SET_LESSON_CONTEXT':
      return { ...state, lessonRegistration: action.payload };
    case 'START_WORKSHOP_GUIDE':
      return {
        ...state,
        isOpen: true,
        workshopGuide: action.registration,
        externalPrompt: action.initialPrompt
          ? { id: action.id, prompt: action.initialPrompt }
          : state.externalPrompt,
      };
    case 'CLEAR_WORKSHOP_GUIDE':
      return { ...state, workshopGuide: null };
    case 'SEND_EXTERNAL_PROMPT':
      return {
        ...state,
        isOpen: true,
        externalPrompt: { id: action.id, prompt: action.prompt },
      };
    default:
      return state;
  }
}

export function resolveRouteMagiaContext(pathname: string): ActiveLessonRegistration {
  const clean = (pathname || '/').toLowerCase();

  if (clean.startsWith('/simulator') || clean.startsWith('/schematics')) {
    return {
      lessonKey: 'route:simulator',
      context: {
        courseTitle: 'MagIA-Control Workspace',
        lessonTitle: 'Simulador y Esquemáticos',
        lessonSummary:
          'Diseño de circuitos electrónicos, simulación en tiempo real, osciloscopio, multímetro, esquemáticos KiCad y diseño PCB.',
        labType: 'simulator',
        hardwareHint: 'ESP32 / Arduino / Circuitos analógicos y digitales',
      },
    };
  }
  if (clean.startsWith('/code')) {
    return {
      lessonKey: 'route:code',
      context: {
        courseTitle: 'MagIA-Control Workspace',
        lessonTitle: 'Editor de Código',
        lessonSummary:
          'Programación de firmware en C++/Arduino y MicroPython para microcontroladores, depuración serial y control de periféricos.',
        labType: 'code',
        hardwareHint: 'ESP32 / Arduino / STM32 / PIC',
      },
    };
  }
  if (clean.startsWith('/blocks')) {
    return {
      lessonKey: 'route:blocks',
      context: {
        courseTitle: 'MagIA-Control Workspace',
        lessonTitle: 'Editor de Bloques',
        lessonSummary:
          'Programación visual con bloques lógicos para robótica, LEDs, sensores y generación automática de código.',
        labType: 'blocks',
      },
    };
  }
  if (clean.startsWith('/projects')) {
    return {
      lessonKey: 'route:projects',
      context: {
        courseTitle: 'MagIA-Control Workspace',
        lessonTitle: 'Mis Proyectos',
        lessonSummary:
          'Organización, arquitectura y documentación de proyectos de electrónica, robótica e IoT.',
      },
    };
  }
  if (clean.startsWith('/hardware')) {
    return {
      lessonKey: 'route:hardware',
      context: {
        courseTitle: 'MagIA-Control Workspace',
        lessonTitle: 'Conectar Hardware',
        lessonSummary:
          'Conexión USB/WebSerial, carga de firmware (flasheo) en ESP32/Arduino y diagnóstico de puertos serie.',
        hardwareHint: 'ESP32 / Arduino por USB WebSerial',
      },
    };
  }
  if (clean.startsWith('/cursos')) {
    return {
      lessonKey: 'route:cursos',
      context: {
        courseTitle: 'Academia MagIA-Control',
        lessonTitle: 'Cursos Didácticos',
        lessonSummary:
          'Ruta de aprendizaje progresiva de electrónica, microcontroladores, programación y robótica.',
      },
    };
  }
  if (clean.startsWith('/biblioteca')) {
    return {
      lessonKey: 'route:biblioteca',
      context: {
        courseTitle: 'MagIA-Control',
        lessonTitle: 'Biblioteca Técnica',
        lessonSummary: 'Consulta de guías técnicas, datasheets y referencias de electrónica y firmware.',
      },
    };
  }
  if (clean.startsWith('/materiales')) {
    return {
      lessonKey: 'route:materiales',
      context: {
        courseTitle: 'MagIA-Control',
        lessonTitle: 'Materiales & 3D',
        lessonSummary: 'Búsqueda de componentes electrónicos, listas de materiales (BOM) y piezas 3D.',
      },
    };
  }

  return {
    lessonKey: 'route:dashboard',
    context: {
      courseTitle: 'MagIA-Control',
      lessonTitle: 'Inicio y Panel Principal',
      lessonSummary:
        'Asistencia general sobre electrónica, simulación de circuitos, microcontroladores, firmware y proyectos en MagIA-Control.',
    },
  };
}

export function resolveEffectiveMagiaRegistration(
  lessonRegistration: ActiveLessonRegistration | null,
  pathname: string,
  workshopGuide: ActiveLessonRegistration | null = null,
): ActiveLessonRegistration {
  if (lessonRegistration) return lessonRegistration;
  const clean = (pathname || '/').toLowerCase();
  if (workshopGuide && (clean.startsWith('/simulator') || clean.startsWith('/schematics'))) {
    return workshopGuide;
  }
  return resolveRouteMagiaContext(pathname);
}
