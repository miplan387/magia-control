export interface LessonQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonBlockMissionSpec {
  title: string;
  description: string;
  recommendedBoardProfile: string;
  wiringGuide: string;
  requiredBlockGroups: Array<{
    label: string;
    anyOf: string[];
  }>;
  requireZeroErcErrors: boolean;
}

export interface LessonPromptBuilderSpec {
  level: 'Intermedio' | 'Avanzado';
  title: string;
  subtitle: string;
  defaultBoard: string;
  defaultObjective: string;
  defaultPeripherals: string;
  defaultErrorHandling: string;
  defaultOutputFormat: string;
  auditChecklist: string[];
}

export interface CourseLesson {
  id: string;
  title: string;
  summary: string;
  durationMin: number;
  xpReward: number;
  isPremium?: boolean;
  labType?: string;
  videoUrl?: string | null;
  videoDuration?: string | null;
  wokwiUrl?: string | null;
  simulideUrl?: string | null;
  guidePdfUrl?: string | null;
  labTool?: {
    name: string;
    type: 'internal' | 'external';
    url: string;
    instructions: string;
    blockMission?: LessonBlockMissionSpec;
    promptBuilder?: LessonPromptBuilderSpec;
  };
  theoryBlocks: string[];
  questions: LessonQuestion[];
}

export interface CourseDefinition {
  id: string;
  title: string;
  subtitle: string;
  audience: 'student' | 'teacher' | 'fabrication';
  level: 'Principiante' | 'Intermedio' | 'Avanzado' | 'Docentes';
  ageRange: string;
  color: string;
  icon: string;
  estimatedHours: number;
  tags: string[];
  recommendedMaterials: string[];
  lessons: CourseLesson[];
}

export const ACADEMY_COURSES: CourseDefinition[] = [
  {
    id: 'electronica-basica',
    title: 'Electrónica Básica y Aplicada (17 Lecciones)',
    subtitle: 'Domina desde los fundamentos de la electrónica, circuitos cerrados, Ley de Ohm y multímetro hasta tutorial completo + 4 prácticas guiadas en el Editor de Bloques (ESP32, ESP8266 OLED y Arduino), ADC, I2C y un proyecto integrador.',
    audience: 'student',
    level: 'Principiante',
    ageRange: '8–18+ años',
    color: '#00F5D4',
    icon: 'bolt',
    estimatedHours: 18,
    tags: ['17 Lecciones', 'Ley de Ohm', 'Editor de Bloques', 'ESP32 & ESP8266 OLED', 'HC-SR04', 'Servos', 'ERC'],
    recommendedMaterials: ['Protoboard 830 puntos', 'Kit resistencias 220Ω-10kΩ', 'LEDs 5mm', 'Multímetro digital', 'LDR y Termistor NTC', 'ESP32 DevKit v1'],
    lessons: [
      {
        id: 'eb-0',
        title: '¿Qué es la Electrónica?',
        summary: 'La electrónica es la rama de la ciencia y la ingeniería que estudia y controla el flujo de electrones a través de circuitos y semiconductores para procesar información, automatizar tareas y dar vida a los dispositivos que mueven el mundo moderno.',
        durationMin: 5,
        xpReward: 50,
        isPremium: false,
        videoUrl: '/videos/demo-practica-10s.mp4',
        videoDuration: '00:10',
        theoryBlocks: [
          '¿Por qué es importante comprender la electrónica? Está presente en teléfonos, medicina, energía, transporte y automatización; entender cómo funciona te convierte de consumidor pasivo en creador de tecnología.',
          '¿Qué proyectos reales puedes construir? Desde luces automáticas y alarmas hasta robots, drones, estaciones meteorológicas, sistemas de riego inteligente y dispositivos médicos de monitoreo.',
          '¿Qué tipos de electrónica existen? Se divide principalmente en Electrónica Analógica (señales continuas), Digital (ceros y unos), de Potencia (control de motores y energía) y Sistemas Embebidos/IoT.',
          '¿Qué materiales necesitas para empezar? Un protoboard, multímetro digital, cables Dupont, resistencias, LEDs, fuentes de 5V/9V y, más adelante, placas perforadas comerciales y soldador.',
          '¿Por qué son importantes las matemáticas en la electrónica? Son tu regla de seguridad: permiten calcular valores exactos de voltaje, corriente y resistencia para que un circuito funcione bien y ningún componente se queme.',
        ],
        questions: [
          {
            id: 'eb-0-q1',
            prompt: '¿Qué estudia y controla principalmente la electrónica?',
            options: [
              'Únicamente la mecánica de engranajes y poleas sin electricidad',
              'El flujo de electrones en circuitos y semiconductores para procesar información y automatizar tareas',
              'Solo el tendido de cables de alta tensión en ciudades',
            ],
            correctIndex: 1,
            explanation: 'La electrónica controla con precisión el flujo de electrones mediante circuitos y semiconductores para dar inteligencia y automatización a los dispositivos.',
          },
          {
            id: 'eb-0-q2',
            prompt: '¿Cuáles son las ramas principales en las que se clasifica la electrónica?',
            options: [
              'Analógica, Digital, de Potencia y Sistemas Embebidos/IoT',
              'Solo Analógica y Carpintería',
              'Exclusivamente redes Wi-Fi y diseño gráfico',
            ],
            correctIndex: 0,
            explanation: 'La electrónica abarca sistemas Analógicos, Digitales, de Potencia y Sistemas Embebidos/IoT según el tipo de señal y energía que procesan.',
          },
          {
            id: 'eb-0-q3',
            prompt: '¿Cuál es el papel práctico de las matemáticas en la electrónica?',
            options: [
              'No se usan en proyectos reales porque todo se conecta al azar',
              'Solo sirven para decorar esquemas teóricos',
              'Permiten calcular valores seguros de voltaje, corriente y resistencia para que el circuito funcione sin quemarse',
            ],
            correctIndex: 2,
            explanation: 'Las matemáticas actúan como la regla de seguridad del diseñador: te permiten dimensionar cada componente antes de energizar el circuito.',
          },
        ],
      },
      {
        id: 'eb-1',
        title: 'Circuito Cerrado, Voltaje, Corriente y Ley de Ohm',
        summary: 'Experimenta en vivo cómo viajan los electrones en un circuito cerrado y calcula la resistencia ideal para proteger un LED.',
        durationMin: 6,
        xpReward: 60,
        labTool: {
          name: 'Abrir Editor de Esquemáticos MagIA-Control',
          type: 'internal',
          url: '/schematics',
          instructions: 'Coloca una fuente 5V, una resistencia de 220Ω y un LED para comprobar la conexión segura.',
        },
        theoryBlocks: [
          'Un circuito cerrado es un camino continuo desde el polo positivo (+) hasta el negativo (-) de la fuente. Si abres el interruptor, el camino se corta y la corriente cae instantáneamente a 0 mA.',
          'El Voltaje (V) es la presión eléctrica que impulsa a los electrones; la Corriente (I) es el flujo de carga medido en Amperios (A o mA); la Resistencia (R) frena ese flujo en Ohmios (Ω); y la Carga (LED, bombilla o motor) transforma esa energía en luz o movimiento.',
          'Fórmula clave (Ley de Ohm): V = I × R. Para proteger un LED de 2V y 20mA con una fuente de 5V necesitas R = (5V - 2V) / 0.02A = 150Ω (valor comercial seguro: 220Ω).',
        ],
        questions: [
          {
            id: 'eb-1-q1',
            prompt: 'Si abres el interruptor de un circuito básico con batería y LED, ¿qué ocurre con los electrones?',
            options: [
              'Siguen circulando al doble de velocidad',
              'Se detienen porque el circuito está abierto (0 mA) y el LED se apaga',
              'La resistencia se convierte en batería',
            ],
            correctIndex: 1,
            explanation: 'La corriente eléctrica necesita un lazo completamente cerrado para circular; al abrir el interruptor, I = 0 mA.',
          },
          {
            id: 'eb-1-q2',
            prompt: 'Si conectas un LED directamente a 5V sin resistencia limitadora (0Ω), ¿qué ocurre?',
            options: [
              'El LED brilla más tiempo y ahorra energía',
              'Circula corriente excesiva (>30 mA) y el LED se sobrecalienta y se quema',
              'El voltaje baja automáticamente a 2V',
            ],
            correctIndex: 1,
            explanation: 'Sin resistencia limitadora la corriente se dispara y destruye el diodo LED en milisegundos.',
          },
          {
            id: 'eb-1-q3',
            prompt: 'Según la Ley de Ohm, si tienes 9V y una resistencia de 1000Ω (1kΩ), ¿cuánta corriente circula?',
            options: ['9 mA (0.009 A)', '9 A', '0.9 A'],
            correctIndex: 0,
            explanation: 'I = V / R = 9V / 1000Ω = 0.009 A = 9 mA.',
          },
        ],
      },
      {
        id: 'eb-2',
        title: 'Código de Colores de Resistencias y Potencia (Ley de Joule)',
        summary: 'Aprende a leer los 4 anillos de color de cualquier resistencia y a evitar que se caliente en tus montajes.',
        durationMin: 6,
        xpReward: 65,
        labTool: {
          name: 'Practicar en Editor de Esquemáticos',
          type: 'internal',
          url: '/schematics',
          instructions: 'Agrega resistencias de 220Ω, 1kΩ y 10kΩ y arma tu lista de materiales (BOM).',
        },
        theoryBlocks: [
          'Las dos primeras bandas indican los dígitos significativos, la tercera banda es el multiplicador (ceros) y la cuarta banda es la tolerancia (Dorado ±5%). Por ejemplo: Rojo-Rojo-Marrón = 22 × 10 = 220 Ω.',
          'La potencia disipada en calor es P = V × I (en Vatios). Las resistencias escolares estándar soportan 1/4 W (0.25 W = 250 mW).',
        ],
        questions: [
          {
            id: 'eb-2-q1',
            prompt: '¿Qué valor tiene una resistencia con bandas Rojo (2) - Rojo (2) - Marrón (×10)?',
            options: ['220 Ω', '2.2 kΩ', '22 Ω'],
            correctIndex: 0,
            explanation: 'Los dos primeros dígitos son 22 y el multiplicador marrón multiplica por 10 -> 220 Ω.',
          },
        ],
      },
      {
        id: 'eb-3',
        title: 'Circuitos en Serie, Paralelo y Divisor de Voltaje',
        summary: 'Descubre cómo se reparte el voltaje y la corriente al conectar varias cargas y sensores.',
        durationMin: 7,
        xpReward: 70,
        labTool: {
          name: 'Probar Divisor de Voltaje en SimulIDE',
          type: 'external',
          url: 'https://simulide.com/p/',
          instructions: 'Conecta dos resistencias iguales de 1kΩ en serie con 5V y comprueba que el punto medio entrega 2.5V.',
        },
        theoryBlocks: [
          'En SERIE la corriente es la misma por todos los componentes, pero el voltaje se divide entre ellos. Si un foco se abre, se apagan todos.',
          'En PARALELO todos los componentes reciben el mismo voltaje, pero la corriente total se suma. Así funciona la instalación eléctrica de tu casa.',
        ],
        questions: [
          {
            id: 'eb-3-q1',
            prompt: 'En un circuito en PARALELO con dos LEDs (cada uno con su resistencia), si uno se desconecta, ¿qué pasa con el otro?',
            options: [
              'Sigue encendido normalmente porque tiene su propio camino cerrado hacia la fuente',
              'Se apaga inmediatamente',
              'Duplica su voltaje',
            ],
            correctIndex: 0,
            explanation: 'Cada rama en paralelo recibe el voltaje total de la fuente de forma independiente.',
          },
        ],
      },
      {
        id: 'eb-4',
        title: 'Uso Profesional del Multímetro y Protoboard',
        summary: 'Mide voltaje DC, resistencia y continuidad sin fundir el fusible y domina la placa de pruebas.',
        durationMin: 6,
        xpReward: 70,
        labTool: {
          name: 'Práctica en SimulIDE (Laboratorio Open Source)',
          type: 'external',
          url: 'https://simulide.com/p/',
          instructions: 'Mide el voltaje en paralelo sobre una resistencia y verifica continuidad en un circuito divisor de tensión.',
        },
        theoryBlocks: [
          'El Voltaje siempre se mide en PARALELO tocando los dos extremos del componente con el circuito encendido.',
          'La Resistencia y la Continuidad SIEMPRE se miden con el circuito APAGADO (sin alimentación) para evitar lecturas erróneas o dañar el multímetro.',
          'En el Protoboard, las filas centrales de 5 agujeros están unidas internamente en vertical, mientras los rieles rojo (+) y azul (-) corren a lo largo del borde.',
        ],
        questions: [
          {
            id: 'eb-4-q1',
            prompt: '¿Cómo se debe conectar el multímetro para medir voltaje en una batería o resistencia?',
            options: [
              'En serie abriendo el cable',
              'En paralelo entre sus dos terminales',
              'Con el circuito apagado en modo continuidad',
            ],
            correctIndex: 1,
            explanation: 'El voltímetro tiene altísima impedancia y siempre se coloca en paralelo al elemento a medir.',
          },
        ],
      },
      {
        id: 'eb-5',
        title: 'Diodos, Transistores como Interruptor y Relés',
        summary: 'Usa una pequeña señal de 3.3V de tu ESP32 para activar motores, luces y cargas de mayor potencia.',
        durationMin: 7,
        xpReward: 80,
        isPremium: true,
        theoryBlocks: [
          'Un diodo permite que la corriente circule en un solo sentido (Ánodo -> Cátodo), protegiendo circuitos contra inversión de polaridad.',
          'Un transistor BJT (ej. 2N2222) o MOSFET funciona como un interruptor electrónico controlado por voltaje/corriente pequeña desde un pin del microcontrolador.',
        ],
        questions: [
          {
            id: 'eb-5-q1',
            prompt: '¿Para qué sirve un transistor o módulo relé entre un ESP32 y un motor de 12V?',
            options: [
              'Para permitir que la señal débil de 3.3V controle una carga de mayor voltaje y corriente sin quemar el microcontrolador',
              'Para reducir la velocidad del Wi-Fi',
              'Para reemplazar la batería',
            ],
            correctIndex: 0,
            explanation: 'Los pines GPIO solo entregan unos pocos miliamperios; el transistor/relé maneja la corriente alta de forma segura.',
          },
        ],
      },
      {
        id: 'eb-6',
        title: 'Electrónica Digital y Osciloscopio (Señales PWM)',
        summary: 'Diferencia señales digitales 0/1, compuertas lógicas y visualiza ondas cuadradas PWM en vivo.',
        durationMin: 7,
        xpReward: 85,
        isPremium: true,
        labTool: {
          name: 'Probar señal PWM en Simulador MagIA-Control',
          type: 'internal',
          url: '/simulator',
          instructions: 'Ejecuta una señal PWM en el simulador y observa la onda en el osciloscopio virtual integrado.',
        },
        theoryBlocks: [
          'En electrónica digital, un estado LOW equivale a 0V (lógica 0) y HIGH equivale a 3.3V en ESP32/STM32 o 5V en Arduino UNO (lógica 1).',
          'Con PWM (Modulación por Ancho de Pulso) variamos el ciclo de trabajo (Duty Cycle) de 0% a 100% para controlar el brillo de LEDs o velocidad de motores.',
        ],
        questions: [
          {
            id: 'eb-6-q1',
            prompt: '¿Qué parámetro de una señal PWM controla el brillo de un LED o velocidad de un motor DC?',
            options: [
              'El ciclo de trabajo (Duty Cycle %)',
              'El color del cable del protoboard',
              'Solo el voltaje máximo de la batería',
            ],
            correctIndex: 0,
            explanation: 'Un Duty Cycle más alto mantiene la señal en HIGH más tiempo por periodo, entregando mayor potencia promedio.',
          },
        ],
      },
      {
        id: 'eb-7',
        title: 'Sensores Analógicos (LDR Fotoresistencia y Termistor NTC)',
        summary: 'Convierte luz y temperatura en señales eléctricas medibles usando un divisor de voltaje resistivo.',
        durationMin: 7,
        xpReward: 85,
        labTool: {
          name: 'Simular Divisor de Voltaje en MagIA-Control',
          type: 'internal',
          url: '/schematics',
          instructions: 'Arma un divisor de tensión con una resistencia fija de 10kΩ y un sensor LDR/NTC para observar cómo cambia Vout.',
        },
        theoryBlocks: [
          'Una fotoresistencia (LDR) disminuye su resistencia eléctrica cuando aumenta la intensidad de la luz (desde ~100 kΩ en oscuridad hasta ~500 Ω bajo luz brillante).',
          'Un termistor NTC (Coeficiente de Temperatura Negativo) reduce su resistencia a medida que sube la temperatura, ideal para termómetros digitales y control térmico.',
          'Como un microcontrolador lee voltaje y no ohmios directamente, siempre conectamos el LDR o NTC en serie con una resistencia fija formando un Divisor de Voltaje.',
        ],
        questions: [
          {
            id: 'eb-7-q1',
            prompt: '¿Qué ocurre con la resistencia de una fotoresistencia (LDR) cuando incide mucha luz sobre ella?',
            options: [
              'Aumenta hasta circuito abierto',
              'Disminuye drásticamente permitiendo mayor paso de corriente',
              'Se mantiene siempre fija en 10 kΩ',
            ],
            correctIndex: 1,
            explanation: 'Los fotones liberan portadores de carga en el semiconductor del LDR, reduciendo su resistencia.',
          },
          {
            id: 'eb-7-q2',
            prompt: '¿Por qué se conecta un termistor NTC o LDR en un divisor de voltaje junto a una resistencia fija?',
            options: [
              'Para transformar el cambio de resistencia en una variación de voltaje medible',
              'Para aumentar el voltaje de la batería al doble',
              'Porque los sensores no tienen terminales',
            ],
            correctIndex: 0,
            explanation: 'El divisor de tensión traduce los cambios de resistencia del sensor en un voltaje variable Vout.',
          },
        ],
      },
      {
        id: 'eb-8',
        title: 'Control de Motores DC y Puente H (Inversión de Giro y Velocidad)',
        summary: 'Invierte el sentido de giro y regula la velocidad de motores DC con puentes H como el L298N o DRV8833.',
        durationMin: 8,
        xpReward: 90,
        labTool: {
          name: 'Probar Control de Actuadores en Simulador',
          type: 'internal',
          url: '/simulator',
          instructions: 'Ajusta el ciclo PWM y observa cómo varía la potencia promedio entregada a una carga motriz.',
        },
        theoryBlocks: [
          'Un motor DC cambia su sentido de giro al invertir la polaridad (+ y -) de su alimentación. Hacerlo electrónicamente sin cambiar cables a mano requiere un circuito Puente H.',
          'El Puente H usa 4 interruptores electrónicos (transistores/MOSFETs) en forma de "H": activando una diagonal gira a la derecha y activando la diagonal opuesta gira a la izquierda.',
          'Combinando el Puente H con una señal PWM en el pin Enable (ENA/ENB) puedes controlar suavemente la velocidad de un robot móvil sin perder torque a bajas revoluciones.',
        ],
        questions: [
          {
            id: 'eb-8-q1',
            prompt: '¿Cuál es la función principal de un driver Puente H (como L298N o TB6612FNG) con un motor DC?',
            options: [
              'Invertir el sentido de giro y manejar la corriente del motor de forma segura',
              'Medir la temperatura ambiente del aula',
              'Reemplazar la conexión Wi-Fi del ESP32',
            ],
            correctIndex: 0,
            explanation: 'El Puente H conmuta la polaridad aplicada al motor y entrega corriente alta desde una fuente externa.',
          },
          {
            id: 'eb-8-q2',
            prompt: '¿Qué combinación permite variar la velocidad del motor conectado a un Puente H?',
            options: [
              'Aplicar una señal PWM (Duty Cycle) al pin de habilitación o entrada del puente',
              'Quitar el cable de tierra (GND)',
              'Cambiar el color del chasis del robot',
            ],
            correctIndex: 0,
            explanation: 'El PWM modula el voltaje efectivo promedio sobre el motor para regular sus RPM.',
          },
        ],
      },
      {
        id: 'eb-9',
        title: 'Introducción a Microcontroladores y Tutorial del Editor de Bloques (ESP32 / ESP8266)',
        summary: 'Aprende arquitectura GPIO (3.3V vs 5V) y domina paso a paso el Editor de Bloques de MagIA-Control: Selector de Placas, Pines del Módulo, flujo de 5 etapas, ERC y tu primer LED inteligente.',
        durationMin: 10,
        xpReward: 95,
        labTool: {
          name: 'Abrir Práctica Inicial en Editor de Bloques',
          type: 'internal',
          url: '/blocks?lessonId=eb-9&courseId=electronica-basica',
          instructions: 'Ejercicio Guiado "Tu Primer LED Inteligente": elige ESP32 DevKit V1, abre "Pines del Módulo", ensambla Al iniciar / Por siempre con LED integrado o salida digital + Esperar 500 ms y verifica 0 errores ERC.',
          blockMission: {
            title: 'Misión Inicial: Tu Primer LED Inteligente',
            description: 'Ensambla el bloque Setup/Loop, enciende/apaga el LED (integrado o externo) con una pausa de tiempo y verifica que el diagnóstico ERC marque 0 errores.',
            recommendedBoardProfile: 'esp32_devkit_v1',
            wiringGuide: 'Placa ESP32 DevKit V1: usa el LED azul integrado en GPIO 2 o conecta un LED 5mm + resistencia 220Ω en GPIO 5 hacia GND.',
            requiredBlockGroups: [
              { label: 'Bloque principal "Al iniciar / Por siempre"', anyOf: ['magia_setup_loop'] },
              { label: 'Control de LED integrado o Salida Digital', anyOf: ['magia_led_builtin', 'magia_digital_write'] },
              { label: 'Temporización con "Esperar ... ms"', anyOf: ['magia_delay_ms'] },
            ],
            requireZeroErcErrors: true,
          },
        },
        theoryBlocks: [
          'Un microcontrolador integra procesador (CPU), memoria Flash/RAM y periféricos en un solo chip. Ejecuta primero una rutina única de configuración (`setup`) y luego un ciclo infinito (`loop`). Regla de oro eléctrica: Arduino UNO trabaja a 5V, mientras ESP32 y ESP8266 operan a 3.3V (en ESP32 los pines GPIO 34–39 son solo entrada).',
          'Tutorial del Editor de Bloques MagIA-Control (Flujo de 5 Etapas): (1) Elige tu placa en el Selector (ESP32 DevKit, ESP8266 0.96" OLED, Arduino UNO o STM32) y pulsa "Pines del Módulo" para ver el pinout interactivo; (2) Arrastra bloques desde Programa, GPIO y Módulos Arduino dentro de "Al iniciar / Por siempre"; (3) Revisa la barra de Validación ERC (0 errores eléctricos/lógicos) y pulsa "Esquemático" para sincronizar tu circuito automáticamente; (4) Simula el comportamiento virtualmente; (5) Descarga o carga el código C++/MicroPython a hardware real.',
          'Ejercicio Guiado — "Tu Primer LED Inteligente": abre el Editor de Bloques desde el botón de esta lección, comprueba en "Pines del Módulo" que el LED integrado está en GPIO 2 (ESP32) o D13 (Arduino), coloca un bloque de encendido, una espera de 500 ms y un apagado dentro del Bucle, y valida que el panel derecho genere código limpio sin alertas ERC.',
        ],
        questions: [
          {
            id: 'eb-9-q1',
            prompt: '¿Cuál es el voltaje lógico seguro de trabajo de los pines GPIO de un ESP32?',
            options: ['3.3 V', '12 V', '24 V'],
            correctIndex: 0,
            explanation: 'El ESP32 opera con lógica de 3.3V; aplicar 5V o más directamente puede dañar permanentemente el pin.',
          },
          {
            id: 'eb-9-q2',
            prompt: '¿Qué detecta automáticamente el Validador ERC en el Editor de Bloques de MagIA-Control antes de conectar hardware?',
            options: [
              'Colisiones de pines, escritura en pines solo-entrada (GPIO 34–39) y conflictos con la OLED integrada',
              'El precio del boleto de autobús',
              'Solo el color del fondo de pantalla',
            ],
            correctIndex: 0,
            explanation: 'El motor ERC valida en vivo reglas eléctricas y lógicas de cada placa para evitar errores de cableado.',
          },
        ],
      },
      {
        id: 'eb-blocks-1',
        title: 'Práctica 1 (Bloques): Semáforo Peatonal con Pulsador y Lógica Condicional',
        summary: 'Diseña un cruce peatonal inteligente en bloques leyendo un pulsador con INPUT_PULLUP y controlando LEDs con decisiones condicionales.',
        durationMin: 10,
        xpReward: 100,
        labTool: {
          name: 'Abrir Práctica 1 en Editor de Bloques',
          type: 'internal',
          url: '/blocks?lessonId=eb-blocks-1&courseId=electronica-basica',
          instructions: 'Construye el semáforo peatonal en ESP32 DevKit V1 usando un bloque de pulsador (o lectura digital), un bloque condicional Si/Sino y salidas digitales para las luces verde y roja.',
          blockMission: {
            title: 'Práctica 1: Semáforo Peatonal con Pulsador',
            description: 'Lee el estado de un pulsador peatonal y utiliza lógica condicional (Si / Sino) para cambiar las salidas digitales de los LEDs del semáforo con 0 errores ERC.',
            recommendedBoardProfile: 'esp32_devkit_v1',
            wiringGuide: 'ESP32 DevKit V1: Pulsador en GPIO 4 → GND (INPUT_PULLUP) · LED Verde + R 220Ω en GPIO 5 · LED Rojo + R 220Ω en GPIO 18.',
            requiredBlockGroups: [
              { label: 'Lectura de Pulsador o Entrada Digital', anyOf: ['magia_button_read', 'magia_digital_read'] },
              { label: 'Estructura Condicional (Si / Sino)', anyOf: ['controls_if'] },
              { label: 'Control de Salida Digital para LEDs', anyOf: ['magia_digital_write'] },
            ],
            requireZeroErcErrors: true,
          },
        },
        theoryBlocks: [
          'En un semáforo peatonal, el tráfico circula normalmente (LED Verde en HIGH, Rojo en LOW) hasta que un peatón presiona el pulsador. Gracias al bloque "Pulsador presionado en ...", MagIA-Control configura automáticamente `INPUT_PULLUP` evitando resistencias externas.',
          'Guía Paso a Paso: (1) Selecciona ESP32 DevKit V1; (2) Dentro del Bucle arrastra un bloque `Si / Hacer / Sino` desde Control; (3) Coloca el bloque `Pulsador presionado en GPIO 4` como condición; (4) En la rama `Hacer`, enciende el LED Rojo (GPIO 18 = HIGH), apaga el Verde (GPIO 5 = LOW) y espera 3000 ms; (5) En `Sino`, mantén el Verde encendido.',
          'Revisa el panel "Pines del Módulo" para confirmar que GPIO 4, GPIO 5 y GPIO 18 aparecen iluminados en turquesa sin colisiones ni pines strapping, y pulsa "Esquemático" para ver el circuito cableado automáticamente.',
        ],
        questions: [
          {
            id: 'eb-blocks-1-q1',
            prompt: '¿Qué bloque permite que el semáforo cambie de luz verde a roja únicamente cuando alguien presiona el pulsador?',
            options: [
              'El bloque condicional Si / Sino (controls_if) evaluando la lectura del pulsador',
              'Un bloque de comentario vacío',
              'Eliminar el bloque Setup/Loop',
            ],
            correctIndex: 0,
            explanation: 'La estructura condicional `if / else` toma decisiones en tiempo real según el estado del botón.',
          },
          {
            id: 'eb-blocks-1-q2',
            prompt: 'Al usar el bloque de Pulsador con INPUT_PULLUP en el ESP32, ¿a qué terminal se conecta el otro extremo del botón?',
            options: ['A Tierra (GND)', 'A 12V directos', 'A un pin analógico solo-entrada sin resistencia'],
            correctIndex: 0,
            explanation: 'Con pull-up interno el pin lee HIGH en reposo y baja a LOW al cerrarse contra GND.',
          },
        ],
      },
      {
        id: 'eb-blocks-2',
        title: 'Práctica 2 (Bloques): Radar Ultrasónico HC-SR04 con Alerta Sonora y Serial',
        summary: 'Mide distancia en tiempo real con un sensor HC-SR04, dispara un Buzzer cuando un objeto se acerca a menos de 20 cm y reporta por Monitor Serial.',
        durationMin: 12,
        xpReward: 105,
        labTool: {
          name: 'Abrir Práctica 2 en Editor de Bloques',
          type: 'internal',
          url: '/blocks?lessonId=eb-blocks-2&courseId=electronica-basica',
          instructions: 'Combina el sensor ultrasónico HC-SR04 (TRIG y ECHO en pines distintos), una decisión condicional (< 20 cm), el Buzzer de tonos y mensajes en el Monitor Serial.',
          blockMission: {
            title: 'Práctica 2: Radar Ultrasónico con Alerta Sonora',
            description: 'Mide distancia con HC-SR04, evalúa un umbral de peligro con Si/Sino, activa el Buzzer y envía el reporte por Monitor Serial sin errores ERC.',
            recommendedBoardProfile: 'esp32_devkit_v1',
            wiringGuide: 'ESP32 DevKit V1: HC-SR04 TRIG → GPIO 5, ECHO → GPIO 18 (con divisor 5V→3.3V en hardware real) · Buzzer Pasivo → GPIO 19.',
            requiredBlockGroups: [
              { label: 'Lectura del Sensor Ultrasónico HC-SR04', anyOf: ['magia_ultrasonic_read'] },
              { label: 'Alerta Sonora con Buzzer (Tono Hz)', anyOf: ['magia_buzzer_tone'] },
              { label: 'Telemetría por Monitor Serial', anyOf: ['magia_serial_print'] },
              { label: 'Decisión Condicional de Umbral', anyOf: ['controls_if'] },
            ],
            requireZeroErcErrors: true,
          },
        },
        theoryBlocks: [
          'El radar ultrasónico HC-SR04 funciona como un sonar de estacionamiento vehicular: envía un pulso por TRIG y cronometra el eco en ECHO. Regla ERC crítica: TRIG y ECHO jamás pueden compartir el mismo pin GPIO.',
          'Guía Paso a Paso: (1) En `Setup`, añade `Iniciar Serial a 115200 baudios`; (2) En `Loop`, agrega un bloque `Si` comparando `Distancia HC-SR04 (TRIG=5, ECHO=18) < 20`; (3) Si se cumple, emite un pitido con `Buzzer en GPIO 19 tono 1200 Hz por 250 ms` y envía `"¡Obstáculo cercano!"` por Serial.',
          'Consulta la Ficha Técnica del HC-SR04 en el botón "Módulos": recuerda que en un montaje físico con ESP32 (3.3V) el pin ECHO de 5V requiere un divisor resistivo 1kΩ + 2kΩ para proteger el microcontrolador.',
        ],
        questions: [
          {
            id: 'eb-blocks-2-q1',
            prompt: '¿Qué alerta lanzará el validador ERC si asignas por error el Pin 5 tanto a TRIG como a ECHO del HC-SR04?',
            options: [
              'Error ERC de TRIG y ECHO en el mismo pin + colisión de GPIO',
              'Ninguna alerta, duplica el alcance del sensor',
              'Cambia el sensor a pantalla OLED',
            ],
            correctIndex: 0,
            explanation: 'TRIG (salida) y ECHO (entrada) necesitan dos pines independientes para medir el eco.',
          },
          {
            id: 'eb-blocks-2-q2',
            prompt: '¿Qué bloque debes colocar en Setup para que los mensajes de `Enviar por Serial` sean legibles sin advertencias ERC?',
            options: [
              'Iniciar Serial a 115200 baudios (magia_serial_begin)',
              'Limpiar pantalla OLED',
              'Mover Servo a 180°',
            ],
            correctIndex: 0,
            explanation: 'Inicializar la velocidad en baudios en Setup habilita el puerto UART del microcontrolador.',
          },
        ],
      },
      {
        id: 'eb-blocks-3',
        title: 'Práctica 3 (Bloques): Estación Ambiental en Pantalla OLED (ESP8266 0.96" OLED / ESP32)',
        summary: 'Lee temperatura y humedad con DHT11/DHT22 y muéstralos en una pantalla OLED SSD1306 respetando el bus I2C integrado.',
        durationMin: 12,
        xpReward: 110,
        labTool: {
          name: 'Abrir Práctica 3 en Editor de Bloques',
          type: 'internal',
          url: '/blocks?lessonId=eb-blocks-3&courseId=electronica-basica',
          instructions: 'Selecciona la placa "ESP8266 0.96\\" OLED Module (HW-364A)" (o ESP32), inicializa la OLED en Setup, lee el sensor DHT en un pin libre (ej. D1/GPIO 5) e imprime los datos en pantalla.',
          blockMission: {
            title: 'Práctica 3: Estación Ambiental en Pantalla OLED',
            description: 'Inicializa la pantalla OLED SSD1306, lee un sensor DHT11/DHT22 en un pin libre y muestra los valores en la OLED sin invadir los pines I2C reservados.',
            recommendedBoardProfile: 'esp8266_oled_096',
            wiringGuide: 'ESP8266 0.96" OLED (HW-364A): OLED integrada en SDA=GPIO14 (D6) y SCL=GPIO12 (D5) [RESERVADOS] · Conecta DHT11/DHT22 DATA al pin libre D1 (GPIO 5).',
            requiredBlockGroups: [
              { label: 'Lectura de Sensor DHT11 / DHT22', anyOf: ['magia_dht_read'] },
              { label: 'Inicialización de Pantalla OLED 0.96"', anyOf: ['magia_oled_init'] },
              { label: 'Escritura en Pantalla OLED (X, Y)', anyOf: ['magia_oled_print'] },
            ],
            requireZeroErcErrors: true,
          },
        },
        theoryBlocks: [
          'El módulo ESP8266 0.96" OLED (HW-364A) integra de fábrica una pantalla gráfica SSD1306 de 128×64 píxeles conectada a `SDA = GPIO 14 (D6)` y `SCL = GPIO 12 (D5)`. Cuando eliges esta placa en el Editor de Bloques, MagIA-Control genera automáticamente `Wire.begin(14, 12)` en C++ y `SoftI2C(scl=Pin(12), sda=Pin(14))` en MicroPython.',
          'Guía Paso a Paso: (1) Selecciona la placa `ESP8266 0.96" OLED Module` y abre "Pines del Módulo" para ver los pines púrpura reservados de la OLED; (2) En `Setup`, agrega `Iniciar Pantalla OLED 0.96"`; (3) En `Loop`, agrega `Limpiar pantalla OLED`, imprime un título en X=0, Y=8 y la lectura `Leer DHT11/DHT22 en D1/GPIO 5` en X=0, Y=32; (4) Espera 2000 ms entre lecturas.',
          'Prueba didáctica ERC: si intentas conectar el DHT al pin GPIO 14 o GPIO 12 en la placa ESP8266 OLED, el validador marcará un error rojo inmediato (`OLED_PIN_RESERVED`) protegiendo la pantalla integrada.',
        ],
        questions: [
          {
            id: 'eb-blocks-3-q1',
            prompt: 'En el módulo ESP8266 0.96" OLED (HW-364A), ¿por qué NO debes conectar un sensor DHT al GPIO 14 o GPIO 12?',
            options: [
              'Porque están reservados internamente por el bus I2C (SDA/SCL) de la pantalla OLED integrada',
              'Porque esos pines son de 24V AC',
              'Porque el ESP8266 no soporta pantallas',
            ],
            correctIndex: 0,
            explanation: 'Usar GPIO 14 o GPIO 12 como GPIO genérico interrumpe la comunicación I2C de la OLED integrada.',
          },
          {
            id: 'eb-blocks-3-q2',
            prompt: '¿Qué bloque es indispensable colocar dentro de Setup antes de escribir texto en la OLED?',
            options: [
              'Iniciar Pantalla OLED 0.96" SSD1306 (magia_oled_init)',
              'Motor DC L298N',
              'Lectura de Potenciómetro',
            ],
            correctIndex: 0,
            explanation: 'Inicializa el bus I2C y el controlador SSD1306 en la dirección 0x3C.',
          },
        ],
      },
      {
        id: 'eb-blocks-4',
        title: 'Práctica 4 (Bloques): Barrera Automática con Servomotor, Contador y Funciones',
        summary: 'Construye una barrera vehicular modular usando Servomotor SG90, una variable contadora de vehículos y una función propia reutilizable.',
        durationMin: 12,
        xpReward: 115,
        labTool: {
          name: 'Abrir Práctica 4 en Editor de Bloques',
          type: 'internal',
          url: '/blocks?lessonId=eb-blocks-4&courseId=electronica-basica',
          instructions: 'Crea una variable `vehiculos`, define una función propia (ej. `abrirBarrera`) que mueva el Servomotor SG90 de 0° a 90° y vuelva a cerrarse, y llámala desde el bucle principal con 0 errores ERC.',
          blockMission: {
            title: 'Práctica 4: Barrera Automática Modular con Funciones',
            description: 'Combina un Servomotor SG90, una variable de conteo y una función personalizada reutilizable manteniendo 0 errores ERC.',
            recommendedBoardProfile: 'arduino_uno',
            wiringGuide: 'Arduino UNO: Servomotor SG90 señal PWM en ~D9 (alimentado con 5V externo y GND común) · Pulsador o HC-SR04 opcional en D7/D8.',
            requiredBlockGroups: [
              { label: 'Control de Servomotor SG90 (0–180°)', anyOf: ['magia_servo_write'] },
              { label: 'Variable de Conteo (Establecer variable)', anyOf: ['variables_set'] },
              { label: 'Función Personalizada Reutilizable', anyOf: ['procedures_defnoreturn', 'procedures_defreturn'] },
            ],
            requireZeroErcErrors: true,
          },
        },
        theoryBlocks: [
          'Cuando un programa crece, repetir los mismos bloques vuelve difícil mantenerlo. Las **Funciones** encapsulan una secuencia completa (como abrir la barrera, esperar 3 segundos y cerrarla) bajo un nombre claro y reutilizable.',
          'Guía Paso a Paso: (1) Selecciona `Arduino UNO` (o ESP32); (2) En la categoría **Variables**, crea la variable `vehiculos` e inicialízala en `0` dentro de `Setup`; (3) En la categoría **Funciones**, define `abrirBarrera` moviendo el Servo en ~D9 a `90°`, esperando `2500 ms` y volviendo a `0°`; (4) En `Loop`, llama a `abrirBarrera` y suma 1 a `vehiculos`.',
          'Observa el panel de código generado: en Arduino UNO el generador incluye automáticamente `#include <Servo.h>`, mientras que si cambias la placa a ESP32 cambia a `#include <ESP32Servo.h>` sin que tengas que reescribir nada.',
        ],
        questions: [
          {
            id: 'eb-blocks-4-q1',
            prompt: '¿Cuál es el rango angular seguro que acepta un servomotor estándar SG90 para evitar forzar sus engranajes?',
            options: ['0° a 180°', '-360° a 720°', '0° a 1000°'],
            correctIndex: 0,
            explanation: 'Los servomotores estándar SG90 tienen topes mecánicos entre 0° y 180°; el ERC advierte si superas ese rango.',
          },
          {
            id: 'eb-blocks-4-q2',
            prompt: '¿Qué ventaja aporta encapsular el movimiento de la barrera dentro de una Función en Blockly?',
            options: [
              'Permite reutilizar la secuencia desde distintos puntos del programa manteniendo código modular y limpio',
              'Hace que el servomotor ya no necesite cable GND',
              'Convierte el servo en una pantalla LCD',
            ],
            correctIndex: 0,
            explanation: 'Las funciones estructuran la lógica en bloques reutilizables que se traducen directamente a funciones `void` en C++ y `def` en Python.',
          },
        ],
      },
      {
        id: 'eb-10',
        title: 'Entradas Analógicas (ADC) y Conversión de Señales del Mundo Real',
        summary: 'Digitaliza voltajes continuos con convertidores ADC de 10 y 12 bits para leer sensores con precisión.',
        durationMin: 8,
        xpReward: 95,
        labTool: {
          name: 'Validar Mediciones en Simulador MagIA-Control',
          type: 'internal',
          url: '/simulator',
          instructions: 'Observa el multímetro virtual y relaciona el voltaje real (0–3.3V) con su valor digital en cuentas ADC.',
        },
        theoryBlocks: [
          'Un ADC (Analog-to-Digital Converter) convierte un voltaje continuo (por ejemplo de 0V a 3.3V) en un número entero que el microcontrolador puede procesar.',
          'Resolución: un ADC de 10 bits (Arduino UNO) divide el rango en 1024 pasos (0 a 1023), mientras que un ADC de 12 bits (ESP32) ofrece 4096 pasos (0 a 4095), logrando 4 veces más precisión.',
          'Para volver a voltaje real se aplica la escala lineal: V = (lectura / valor_maximo) × Vref. Ejemplo en ESP32: lectura 2048 equivale a ~1.65 V.',
        ],
        questions: [
          {
            id: 'eb-10-q1',
            prompt: '¿Qué rango de valores enteros entrega el ADC de 12 bits de un ESP32?',
            options: ['De 0 a 100', 'De 0 a 4095 (4096 niveles)', 'Solo 0 y 1'],
            correctIndex: 1,
            explanation: 'Con 12 bits existen 2^12 = 4096 estados posibles, numerados desde 0 hasta 4095.',
          },
          {
            id: 'eb-10-q2',
            prompt: 'Si el ADC de 12 bits del ESP32 (Vref = 3.3V) lee aproximadamente 2048, ¿qué voltaje está midiendo?',
            options: ['~1.65 V (la mitad de 3.3V)', '3.3 V exactos', '0 V'],
            correctIndex: 0,
            explanation: '(2048 / 4095) × 3.3V ≈ 1.65 V.',
          },
        ],
      },
      {
        id: 'eb-11',
        title: 'Comunicaciones Digitales (UART Serial e I2C para Sensores Inteligentes)',
        summary: 'Intercambia datos entre tu placa, la PC, pantallas OLED y múltiples sensores digitales con solo 2 cables.',
        durationMin: 8,
        xpReward: 95,
        labTool: {
          name: 'Abrir Monitor Serial Web en MagIA-Control',
          type: 'internal',
          url: '/hardware',
          instructions: 'Conecta tu placa a 115200 baudios y observa los mensajes de telemetría enviados por UART.',
        },
        theoryBlocks: [
          'UART (Comunicación Serial asíncrona) usa las líneas TX (Transmisión) y RX (Recepción) cruzadas entre dispositivos, acordando la misma velocidad en baudios (ej. 9600 o 115200 bps).',
          'I2C es un bus síncrono de solo 2 cables —SDA (datos) y SCL (reloj)— que permite conectar decenas de sensores (MPU6050, BME280, pantallas OLED) compartiendo el mismo bus gracias a direcciones únicas (ej. 0x3C).',
          'En todo enlace UART o I2C es obligatorio compartir la referencia de tierra (GND común) entre maestro y esclavos para que los ceros y unos se interpreten correctamente.',
        ],
        questions: [
          {
            id: 'eb-11-q1',
            prompt: '¿Cuáles son las dos líneas de señal que utiliza el protocolo I2C para conectar pantallas OLED y sensores?',
            options: [
              'SDA (Datos) y SCL (Reloj)',
              'VCC y 12V solamente',
              'PWM y Reset',
            ],
            correctIndex: 0,
            explanation: 'I2C transmite bits sincronizados por el reloj SCL a través de la línea bidireccional SDA.',
          },
          {
            id: 'eb-11-q2',
            prompt: 'Al conectar dos dispositivos por UART Serial, ¿cómo deben conectarse TX y RX?',
            options: [
              'TX con TX y RX con RX',
              'Cruzados: TX del emisor con RX del receptor, compartiendo GND',
              'Sin conectar tierra (GND)',
            ],
            correctIndex: 1,
            explanation: 'Lo que un dispositivo transmite (TX) debe entrar por la recepción (RX) del otro, con GND común.',
          },
        ],
      },
      {
        id: 'eb-12',
        title: 'Proyecto Integrador Final: Sistema Automatizado de Control Inteligente',
        summary: 'Integra sensores, lógica de decisión, etapa de potencia, carcasa 3D y telemetría en tu prototipo graduado.',
        durationMin: 10,
        xpReward: 120,
        labTool: {
          name: 'Diseñar tu Proyecto Final en MagIA-Control IDE',
          type: 'internal',
          url: '/blocks',
          instructions: 'Crea un proyecto integrador que lea un sensor, tome una decisión automática y active un actuador con seguridad.',
        },
        theoryBlocks: [
          'Un sistema embebido completo sigue siempre la arquitectura Entrada → Procesamiento → Salida → Retroalimentación (ej. sensor de luz/temperatura → algoritmo en ESP32 → relé/PWM → reporte por Serial/Wi-Fi).',
          'Antes de energizar un proyecto real: verifica continuidad y ausencia de cortos entre VCC y GND con el multímetro apagado, valida que las cargas de potencia usen fuente separada con GND común y encierra la electrónica en una carcasa 3D en PLA.',
          '¡Felicidades por llegar a la Lección 12! Al aprobar esta evaluación obtendrás la insignia de Ingeniero Graduado MagIA y estarás listo para ferias de ciencias y proyectos reales.',
        ],
        questions: [
          {
            id: 'eb-12-q1',
            prompt: 'Antes de conectar por primera vez la alimentación a tu proyecto integrador armado en protoboard o PCB, ¿qué verificación de seguridad debes hacer?',
            options: [
              'Comprobar con el multímetro en continuidad (sin energía) que no exista cortocircuito entre VCC y GND',
              'Subir el voltaje al máximo para probar si resiste',
              'Conectar el motor directamente al pin GPIO sin transistor',
            ],
            correctIndex: 0,
            explanation: 'Detectar un corto VCC-GND antes de energizar salva tu microcontrolador, sensores y puerto USB.',
          },
          {
            id: 'eb-12-q2',
            prompt: '¿Qué secuencia describe correctamente el ciclo de un sistema automatizado inteligente?',
            options: [
              'Sensor (Entrada) → Microcontrolador (Decisión) → Etapa de Potencia/Actuador (Salida) → Telemetría',
              'Solo carcasa 3D sin cableado',
              'Actuador → Batería desconectada → Código borrado',
            ],
            correctIndex: 0,
            explanation: 'Todo sistema de control mide una variable, decide mediante software y actúa sobre el entorno físico.',
          },
        ],
      },
    ],
  },
  {
    id: 'robotica-microcontroladores',
    title: 'Robótica y Microcontroladores (ESP32, Arduino y STM32)',
    subtitle: 'Pasa de programación visual por bloques a código C++/MicroPython controlando sensores y robots.',
    audience: 'student',
    level: 'Intermedio',
    ageRange: '10–18+ años',
    color: '#10B981',
    icon: 'smart_toy',
    estimatedHours: 8,
    tags: ['Blockly', 'ESP32', 'Arduino', 'Servos', 'Ultrasónico'],
    recommendedMaterials: ['ESP32 DevKit v1', 'Sensor ultrasónico HC-SR04', 'Servomotor SG90', 'Cables Jumper M-H'],
    lessons: [
      {
        id: 'rm-1',
        title: 'Tu Primer Programa: Setup, Loop y GPIO',
        summary: 'Domina la estructura universal de todo microcontrolador y controla el LED integrado con bloques.',
        durationMin: 5,
        xpReward: 55,
        labTool: {
          name: 'Practicar en Editor de Bloques MagIA-Control',
          type: 'internal',
          url: '/blocks',
          instructions: 'Carga la plantilla "Parpadeo LED (Blink)" y observa la diferencia entre Arduino C++ y MicroPython.',
        },
        theoryBlocks: [
          'Todo programa embebido se divide en dos fases: setup() (corre una sola vez al encender para configurar pines) y loop() (se repite indefinidamente miles de veces por segundo).',
          'Con MagIA-Control puedes arrastrar bloques y generar código real compilable en Arduino C++ o MicroPython al instante.',
        ],
        questions: [
          {
            id: 'rm-1-q1',
            prompt: '¿En qué bloque se recomienda colocar `Serial.begin(115200)` y `pinMode(...)`?',
            options: [
              'Dentro de setup() (Al iniciar)',
              'Al final de un comentario',
              'Fuera del microcontrolador',
            ],
            correctIndex: 0,
            explanation: 'La configuración de pines y comunicación serial solo debe inicializarse una vez al arrancar el sistema.',
          },
        ],
      },
      {
        id: 'rm-2',
        title: 'Sensores Ultrasónicos y Evasión de Obstáculos',
        summary: 'Mide distancias en centímetros con HC-SR04 y toma decisiones lógicas en tiempo real.',
        durationMin: 8,
        xpReward: 70,
        labTool: {
          name: 'Simular Sensor Ultrasónico en Wokwi / Simulador',
          type: 'internal',
          url: '/simulator',
          instructions: 'Mueve el control deslizante de distancia en el simulador y observa cómo responde tu lógica.',
        },
        theoryBlocks: [
          'El sensor HC-SR04 emite un pulso ultrasónico por el pin TRIG y mide cuánto tarda en regresar el eco en el pin ECHO.',
          'La distancia en centímetros se calcula como: distancia = (duración_us × 0.0343) / 2.',
        ],
        questions: [
          {
            id: 'rm-2-q1',
            prompt: '¿Por qué dividimos entre 2 al calcular la distancia con el tiempo de eco del ultrasonido?',
            options: [
              'Porque el sonido viaja de ida al objeto y de vuelta al sensor',
              'Porque el ESP32 tiene 2 núcleos',
              'Para convertir metros a kilómetros',
            ],
            correctIndex: 0,
            explanation: 'El tiempo medido corresponde al recorrido total (ida + regreso), por eso se divide entre 2.',
          },
        ],
      },
      {
        id: 'rm-3',
        title: 'Programación No Bloqueante (millis()) e Ingeniería de Prompts Estructurados para Microcontroladores',
        summary: 'Da el salto definitivo a código puro C++ / MicroPython sin bloques: domina máquinas de estado con millis() y redacta prompts de ingeniería auditables con IA.',
        durationMin: 14,
        xpReward: 120,
        labTool: {
          name: 'Abrir Asistente MagIA (Modo Código Puro)',
          type: 'internal',
          url: '/chat-ia',
          instructions: 'Usa el Constructor Interactivo de Prompts Profesionales de esta lección para generar firmware C++ no bloqueante con validación isnan() y audítalo antes de compilar.',
          promptBuilder: {
            level: 'Intermedio',
            title: 'Constructor de Prompt Profesional (Nivel Maker — Código Puro C++/MicroPython)',
            subtitle: 'Reemplaza prompts vagos ("hazme un código de ESP32") por especificaciones técnicas exactas de hardware, tiempos sin delay() y manejo de fallos.',
            defaultBoard: 'ESP32 DevKit V1 (3.3V) · DHT22 en GPIO 5 · Relé optoacoplado en GPIO 18 · LED estado en GPIO 2 · Pulsador INPUT_PULLUP en GPIO 4',
            defaultObjective: 'Controlar un ventilador por relé si la temperatura supera 28.0 °C (histéresis 1.5 °C) mientras el LED parpadea cada 500 ms y el botón permite paro manual instantáneo usando arquitectura 100% no bloqueante con millis().',
            defaultPeripherals: 'Librería DHT.h, Monitor Serial 115200 baudios, máquina de estados finitos (IDLE / COOLING / FAULT), cero llamadas a delay().',
            defaultErrorHandling: 'Validar siempre isnan(temp) e isnan(hum); tras 3 lecturas inválidas consecutivas pasar a estado FAULT, apagar el relé por seguridad y reportar error estructurado por Serial.',
            defaultOutputFormat: 'Entregar código completo compilable en Arduino C++ con constantes constexpr al inicio, comentarios técnicos por función y una tabla breve de verificación de pines.',
            auditChecklist: [
              '¿Se especificaron la placa exacta (3.3V/5V) y cada pin GPIO evitando pines strapping o input-only?',
              '¿El código elimina `delay()` usando `unsigned long` y resta segura `millis() - lastTick >= interval`?',
              '¿Valida lecturas inválidas con `isnan()` / timeouts en sensores antes de activar actuadores?',
              '¿Auditaste el código línea por línea para confirmar librerías reales y ausencia de pines inventados?',
            ],
          },
        },
        theoryBlocks: [
          'En proyectos reales (Nivel Intermedio / Maker), `delay(2000)` congela por completo el procesador: el microcontrolador ignora botones de emergencia, comunicaciones y alarmas. La solución profesional es la programación no bloqueante usando `millis()` (`if (millis() - ultimoTiempo >= intervalo)`), permitiendo ejecutar múltiples tareas concurrentes con precisión.',
          'Ingeniería de Prompts Estructurados (Los 4 Pilares): pedirle a una IA "hazme un programa de sensor" genera código frágil con pines inventados y `delay()`. Un prompt profesional SIEMPRE especifica: (1) Placa y Pinout exacto con voltaje lógico; (2) Arquitectura no bloqueante sin `delay()`; (3) Validación defensiva de sensores (`isnan()`, límites físicos y antirrebote); y (4) Formato de salida verificable.',
          'Auditoría Crítica del Código Generado por IA: nunca cargues código generado sin revisarlo. Verifica 4 puntos: que ningún pin `INPUT_ONLY` (ESP32 GPIO 34–39) esté como `OUTPUT`, que las variables de tiempo sean `unsigned long` (para soportar desbordamiento a los 49 días), que el `Serial.begin` coincida en baudios y que ante fallo del sensor el actuador pase a estado seguro (fail-safe).',
        ],
        questions: [
          {
            id: 'rm-3-q1',
            prompt: '¿Por qué un ingeniero evita usar `delay(5000)` en firmware real con sensores y pulsadores?',
            options: [
              'Porque bloquea el CPU impidiendo leer botones, alarmas o telemetría durante esos 5 segundos',
              'Porque `delay()` borra la memoria Flash del ESP32',
              'Porque C++ no soporta números mayores a 100',
            ],
            correctIndex: 0,
            explanation: 'Con `millis()` el loop sigue ejecutándose miles de veces por segundo y responde al instante a cualquier evento.',
          },
          {
            id: 'rm-3-q2',
            prompt: '¿Qué elementos clave debe incluir un Prompt Profesional para generar firmware confiable con IA?',
            options: [
              'Placa y pinout exacto, arquitectura sin delay(), validación de fallos (isnan/timeout) y criterios de seguridad fail-safe',
              'Solo escribir "haz un código que funcione rápido"',
              'Omitir la placa para que la IA adivine los pines',
            ],
            correctIndex: 0,
            explanation: 'Especificar hardware, arquitectura no bloqueante y manejo de errores reduce drásticamente errores y alucinaciones de pines.',
          },
        ],
      },
    ],
  },
  {
    id: 'fabricacion-3d-materiales',
    title: 'Taller 3D, Carcasas y Materiales Profesionales',
    subtitle: 'Adiós a los proyectos frágiles de cartón: diseña carcasas 3D propias y mándalas a imprimir en tu ciudad.',
    audience: 'fabrication',
    level: 'Principiante',
    ageRange: '10–18+ años',
    color: '#F59E0B',
    icon: 'view_in_ar',
    estimatedHours: 5,
    tags: ['Impresión 3D', 'STL', 'PLA/PETG', 'Tinkercad 3D', 'FreeCAD'],
    recommendedMaterials: ['Filamento PLA 1.75mm', 'Tornillos M3 + tuercas', 'Separadores nylon M3', 'Calibrador pie de rey'],
    lessons: [
      {
        id: 'f3d-1',
        title: 'Elegir Materiales: De Cartón a PLA, PETG y Acrílico',
        summary: 'Aprende qué material elegir según fuerza mecánica, temperatura y presupuesto escolar.',
        durationMin: 5,
        xpReward: 60,
        labTool: {
          name: 'Buscar Servicios de Impresión 3D en tu Ciudad',
          type: 'internal',
          url: '/materiales',
          instructions: 'Usa la geolocalización en el Buscador de Materiales para ubicar talleres de impresión 3D y tiendas cercanas.',
        },
        theoryBlocks: [
          'El cartón se deforma, absorbe humedad y da aspecto amateur en ferias escolares. El plástico PLA impreso en 3D es económico, biodegradable, rígido y permite encajar sensores con precisión milimétrica.',
          'Usa PLA para prototipos escolares y carcasas de interior; usa PETG si el proyecto estará al sol, cerca de motores calientes o en exteriores.',
        ],
        questions: [
          {
            id: 'f3d-1-q1',
            prompt: '¿Qué material de impresión 3D es ideal para iniciar proyectos escolares por ser económico y fácil de imprimir?',
            options: ['PLA (Ácido Poliláctico)', 'Acero inoxidable fundido', 'Cartón corrugado'],
            correctIndex: 0,
            explanation: 'El PLA ofrece gran acabado visual, bajo costo y excelente rigidez para carcasas electrónicas escolares.',
          },
        ],
      },
      {
        id: 'f3d-2',
        title: 'Tolerancias y Cómo Pedir Impresión 3D Local',
        summary: 'Aprende a dejar holguras de 0.3mm para sensores/tornillos y qué especificaciones enviar al taller 3D.',
        durationMin: 6,
        xpReward: 70,
        labTool: {
          name: 'Abrir Generador de Carcasa STL en Taller 3D',
          type: 'internal',
          url: '/cursos?tab=fabrication',
          instructions: 'Configura las medidas de tu placa ESP32/Arduino y descarga tu archivo .STL listo para imprimir.',
        },
        theoryBlocks: [
          'Regla de oro del diseño 3D para electrónica: agrega siempre +0.3 mm a +0.4 mm de tolerancia en huecos para puertos USB, pantallas OLED y tornillos M3.',
          'Al cotizar en un servicio local de impresión 3D, indica: archivo .STL en milímetros, material PLA, altura de capa 0.2 mm, relleno (infill) 20% y 3 perímetros de pared.',
        ],
        questions: [
          {
            id: 'f3d-2-q1',
            prompt: 'Si tu tornillo mide 3.0 mm de diámetro (M3), ¿de qué diámetro conviene diseñar el agujero pasante en 3D?',
            options: ['3.3 mm a 3.4 mm (con tolerancia)', '2.0 mm', '10.0 mm'],
            correctIndex: 0,
            explanation: 'La expansión térmica del plástico reduce ligeramente los agujeros internos; +0.3 mm asegura un encaje perfecto.',
          },
        ],
      },
    ],
  },
  {
    id: 'iot-automatizacion-electromedicina',
    title: 'IoT, Automatización, Apps Smartphone y Electromedicina',
    subtitle: 'Conecta hardware con Wi-Fi, Bluetooth BLE, apps móviles, automatización y sensores biomédicos.',
    audience: 'student',
    level: 'Avanzado',
    ageRange: '15+ años / Univ.',
    color: '#FF00E5',
    icon: 'hub',
    estimatedHours: 10,
    tags: ['IoT Wi-Fi', 'BLE Smartphone', 'Electromedicina', 'KiCad PCB'],
    recommendedMaterials: ['ESP32-S3', 'Sensor MAX30102 (SpO2/Pulso)', 'Módulo Relé Optoacoplado', 'Fuente 5V aislada'],
    lessons: [
      {
        id: 'iot-1',
        title: 'Control Bidireccional por WebSockets y BLE',
        summary: 'Envía telemetría desde un ESP32 hacia tu navegador o smartphone con latencia mínima.',
        durationMin: 7,
        xpReward: 85,
        labTool: {
          name: 'Abrir Conexión Hardware (BLE / Wi-Fi)',
          type: 'internal',
          url: '/hardware',
          instructions: 'Prueba la pestaña Web Bluetooth y WebSockets Wi-Fi para comunicación en tiempo real.',
        },
        theoryBlocks: [
          'Web Bluetooth (BLE) permite controlar un ESP32 sin routers Wi-Fi ni cables, ideal para wearables y dispositivos portátiles.',
          'WebSockets mantiene un canal full-duplex persistente ideal para dashboards de automatización industrial o domótica.',
        ],
        questions: [
          {
            id: 'iot-1-q1',
            prompt: '¿Por qué es obligatorio el aislamiento eléctrico (optoacopladores / fuentes aisladas) en proyectos de electromedicina y 110V/220V?',
            options: [
              'Para proteger al paciente y al microcontrolador contra descargas y fugas de corriente',
              'Solo para hacer el circuito más pesado',
              'No es necesario si se usa Arduino',
            ],
            correctIndex: 0,
            explanation: 'En electromedicina y potencia AC, el aislamiento galvánico salva vidas y protege la electrónica de control.',
          },
        ],
      },
      {
        id: 'iot-2',
        title: 'Arquitectura IoT Industrial (MQTT / JSON / Watchdog) y Depuración Asistida por IA de Grado Producción',
        summary: 'Diseña firmware 100% en código puro de nivel industrial con FreeRTOS, reconexión Wi-Fi/MQTT sin bloqueo, Watchdog hardware, payloads JSON seguros y auditoría asistida por IA.',
        durationMin: 16,
        xpReward: 140,
        labTool: {
          name: 'Auditar Arquitectura en MagIA IA (Producción)',
          type: 'internal',
          url: '/chat-ia',
          instructions: 'Construye un prompt de arquitectura industrial de 5 capas (Hardware/FreeRTOS, MQTT+TLS, JSON sin fragmentación de Heap, Watchdog WDT y pruebas de estrés) y evalúa el firmware resultante.',
          promptBuilder: {
            level: 'Avanzado',
            title: 'Constructor de Prompt de Grado Producción (Nivel Ingeniero — IoT Industrial)',
            subtitle: 'Especifica arquitectura multi-tarea FreeRTOS, reconexión exponencial Wi-Fi/MQTT, Watchdog Timer (esp_task_wdt) y buffers estáticos sin fugas de memoria.',
            defaultBoard: 'ESP32-S3 DevKitC-1 (Dual-Core FreeRTOS) · BME280 I2C (SDA=GPIO 8, SCL=GPIO 9) · Relé SSR-40DA en GPIO 15 · RS-485 MAX3485 en UART2 (GPIO 17/18)',
            defaultObjective: 'Telemetría industrial continua cada 5 s por MQTT (QoS 1) con JSON estructurado (deviceId, temp, press, rssi, uptimeMs) y recepción remota de consignas de control en Core 0/Core 1 separados.',
            defaultPeripherals: 'WiFi + PubSubClient / esp_mqtt_client con TLS, ArduinoJson v7 con JsonDocument acotado, FreeRTOS xTaskCreatePinnedToCore + Queue segura entre tareas, Hardware Watchdog (esp_task_wdt_init 10s).',
            defaultErrorHandling: 'Reconexión no bloqueante con backoff exponencial (2s→60s), cero uso de `String` dinámico en bucles críticos (usar `char buf[256]` + `snprintf`), reinicio seguro ante bloqueo por WDT y estado fail-safe en el SSR si se pierde el broker >60s.',
            defaultOutputFormat: 'Proveer arquitectura modular (.h/.cpp), diagrama de tareas/colas FreeRTOS, plan de pruebas de estrés (caída de Wi-Fi, JSON malformado, sensor desconectado) y verificación de memoria libre (`esp_get_free_heap_size()`).',
            auditChecklist: [
              '¿Se evitó la fragmentación de Heap eliminando concatenaciones de `String` dentro de tareas periódicas?',
              '¿Existe reconexión no bloqueante con backoff y Watchdog (`esp_task_wdt_reset()`) activo?',
              '¿Se validan claves, tipos y rangos al deserializar comandos MQTT JSON (protección contra payloads malformados)?',
              '¿Se probó el comportamiento fail-safe al desconectar el Wi-Fi o el sensor por más de 60 segundos?',
            ],
          },
        },
        theoryBlocks: [
          'En un despliegue IoT real 24/7, el prototipo de laboratorio falla en pocos días por 4 causas clásicas: fragmentación de RAM Heap (por abusar de `String` en C++), cuelgues silenciosos de Wi-Fi sin reconexión no bloqueante, ausencia de Watchdog Timer (WDT) y falta de validación en comandos remotos MQTT/JSON.',
          'Arquitectura Multi-Tarea Profesional en ESP32: separa la adquisición determinista de sensores/actuadores (Core 1) de la pila de red Wi-Fi/MQTT/TLS (Core 0) comunicándolas mediante colas `xQueueSend` de FreeRTOS, serializando JSON con buffers fijos y alimentando periódicamente el Watchdog hardware (`esp_task_wdt_reset()`).',
          'Depuración y Endurecimiento Asistido por IA: utiliza prompts de revisión adversarial ("Actúa como ingeniero de firmware embebido: busca condiciones de carrera, fugas de heap, bloqueos en reconexión y vulnerabilidades en el parser JSON") junto a pruebas de estrés de desconexión de red y monitoreo continuo de `ESP.getFreeHeap()`.',
        ],
        questions: [
          {
            id: 'iot-2-q1',
            prompt: '¿Qué función cumple el Hardware Watchdog Timer (WDT) en un nodo IoT industrial 24/7?',
            options: [
              'Reinicia automáticamente el microcontrolador si el firmware se congela y deja de reportar latido dentro del tiempo límite',
              'Incrementa el brillo de los LEDs externos',
              'Reemplaza la fuente de alimentación de 5V',
            ],
            correctIndex: 0,
            explanation: 'El WDT garantiza auto-recuperación autónoma ante bloqueos imprevistos de red o periféricos I2C/SPI.',
          },
          {
            id: 'iot-2-q2',
            prompt: '¿Por qué se prefieren buffers fijos (`char[]` + `snprintf`) sobre concatenaciones repetidas de `String` en firmware IoT continuo?',
            options: [
              'Para evitar la fragmentación progresiva de la memoria Heap que causa reinicios tras horas o días de operación',
              'Porque `char[]` solo funciona con Wi-Fi 6',
              'Porque JSON no acepta texto en C++',
            ],
            correctIndex: 0,
            explanation: 'Los buffers estáticos mantienen uso de RAM constante y predecible en sistemas embebidos sin recolector de basura.',
          },
        ],
      },
    ],
  },
  {
    id: 'academia-docentes',
    title: 'Certificación y Herramientas para Docentes STEAM',
    subtitle: 'Domina la enseñanza de electrónica, robótica y fabricación 3D en el aula con guías y rúbricas listas.',
    audience: 'teacher',
    level: 'Docentes',
    ageRange: 'Profesores K-12 / Univ.',
    color: '#A855F7',
    icon: 'school',
    estimatedHours: 6,
    tags: ['Guías de Clase', 'Rúbricas ABP', 'Simuladores sin Costo', 'Feria de Ciencias'],
    recommendedMaterials: ['Proyector / PC de aula', 'Cuenta institucional MagIA-Control', '1 Kit demostrativo ESP32 por cada 4 alumnos'],
    lessons: [
      {
        id: 'doc-1',
        title: 'Cómo Dictar Electrónica sin Quemar Presupuesto',
        summary: 'Estrategia híbrida: 70% laboratorio virtual (MagIA-Control + Wokwi + SimulIDE) y 30% hardware compartido.',
        durationMin: 6,
        xpReward: 80,
        labTool: {
          name: 'Abrir Dashboard de Proyectos de Aula',
          type: 'internal',
          url: '/projects',
          instructions: 'Crea un proyecto plantilla de aula para que tus alumnos lo repliquen paso a paso.',
        },
        theoryBlocks: [
          'El mayor obstáculo en colegios es el costo de reponer placas quemadas. Al exigir que cada alumno valide su circuito y código en el simulador antes de tocar hardware real, reduces fallas en más de un 80%.',
          'Divide cada sesión de 45 minutos en: 5 min reto visual, 15 min micro-lección en MagIA-Control, 20 min práctica en Bloques/Simulador y 5 min cierre reflexivo.',
        ],
        questions: [
          {
            id: 'doc-1-q1',
            prompt: '¿Qué práctica reduce drásticamente el daño de componentes físicos en laboratorios escolares?',
            options: [
              'Validar primero el esquemático y código en simulador virtual antes de energizar hardware real',
              'Prohibir que los alumnos toquen sensores',
              'Usar baterías de 24V directamente en LEDs',
            ],
            correctIndex: 0,
            explanation: 'La validación previa en simulador elimina cortocircuitos comunes y ahorra presupuesto al colegio.',
          },
        ],
      },
      {
        id: 'doc-2',
        title: 'Rúbrica Profesional para Ferias de Ciencia',
        summary: 'Evalúa diseño mecánico 3D, funcionamiento electrónico, documentación técnica y presentación oral.',
        durationMin: 5,
        xpReward: 80,
        theoryBlocks: [
          'Criterios sugeridos (100 pts): Funcionalidad electrónica/código (35%), Calidad de materiales y carcasa 3D/acabado (25%), Documentación y BOM (20%), Presentación y solución a problema real (20%).',
          'Invita a los padres a ver el portafolio digital del alumno en MagIA-Control para potenciar el valor percibido del colegio.',
        ],
        questions: [
          {
            id: 'doc-2-q1',
            prompt: '¿Por qué evaluar la calidad de carcasa y materiales (25%) eleva el nivel de las ferias escolares?',
            options: [
              'Motiva a los estudiantes a diseñar soluciones duraderas (3D/acrílico) en lugar de maquetas frágiles de cartón',
              'Para obligarlos a comprar impresoras industriales',
              'No influye en la motivación',
            ],
            correctIndex: 0,
            explanation: 'Reconocer el acabado industrial impulsa el orgullo maker y la calidad real de los prototipos.',
          },
        ],
      },
    ],
  },
  {
    id: 'maker-juegos-luz',
    title: 'Juegos, Sonido e Iluminación RGB',
    subtitle: 'Crea animaciones en matrices LED, melodías musicales con buzzer y juegos de reflejos paso a paso.',
    audience: 'student',
    level: 'Principiante',
    ageRange: '8–14 años',
    color: '#00F5D4',
    icon: 'sports_esports',
    estimatedHours: 4,
    tags: ['Matriz LED 8x8', 'Sonido PWM', 'Tira RGB', 'Juegos Maker'],
    recommendedMaterials: ['ESP32 DevKit', 'Matriz LED 8x8 MAX7219', 'Buzzer Pasivo', 'Tira NeoPixel WS2812B'],
    lessons: [
      {
        id: 'mjl-1',
        title: 'Tu Primera Matriz LED 8×8 Interactiva',
        summary: 'Enciende píxeles luminosos por coordenadas (fila, columna) para dibujar íconos y caritas.',
        durationMin: 6,
        xpReward: 60,
        labTool: {
          name: 'Programar Patrón en Bloques Visuales',
          type: 'internal',
          url: '/blocks',
          instructions: 'Crea tu propia animación de LEDs usando bloques de repetición y tiempos.',
        },
        theoryBlocks: [
          'Una matriz LED 8×8 tiene 64 foquitos organizados en 8 filas y 8 columnas. Cada LED se enciende eligiendo su coordenada (fila, columna), igual que en una hoja cuadriculada.',
          'Al cambiar de dibujo varias veces por segundo creamos animaciones fluidas de videojuegos clásicos y señales visuales.',
        ],
        questions: [
          {
            id: 'mjl-1-q1',
            prompt: '¿Cuántos LEDs individuales conforman una matriz cuadrada de 8×8?',
            options: ['64 LEDs', '16 LEDs', '32 LEDs'],
            correctIndex: 0,
            explanation: '8 filas multiplicadas por 8 columnas dan 64 LEDs controlables individualmente.',
          },
          {
            id: 'mjl-1-q2',
            prompt: '¿Cómo se produce una animación en una matriz LED?',
            options: [
              'Mostrando varios cuadros (dibujos) en secuencia rápida con pausas cortas',
              'Subiendo el voltaje hasta quemar los LEDs',
              'Desconectando la alimentación cada hora',
            ],
            correctIndex: 0,
            explanation: 'La persistencia visual del ojo humano percibe movimiento al alternar patrones rápidamente.',
          },
        ],
      },
      {
        id: 'mjl-2',
        title: 'Melodías Electrónicas con Buzzer y Frecuencias',
        summary: 'Transforma números en notas musicales (Do, Re, Mi) generando ondas cuadradas PWM.',
        durationMin: 6,
        xpReward: 65,
        theoryBlocks: [
          'El sonido son vibraciones del aire. Un buzzer pasivo vibra al ritmo de los pulsos eléctricos: 262 Hz suena como Do (C4) y 440 Hz como La (A4).',
          'Combinando frecuencia (nota) y duración (milisegundos) puedes programar efectos de victoria, alarmas y canciones completas.',
        ],
        questions: [
          {
            id: 'mjl-2-q1',
            prompt: '¿Qué parámetro eléctrico determina si una nota en un buzzer suena más aguda o más grave?',
            options: ['La frecuencia en Hercios (Hz)', 'El color del cable', 'El tamaño de la caja'],
            correctIndex: 0,
            explanation: 'A mayor frecuencia (más ciclos por segundo), más agudo es el tono percibido.',
          },
          {
            id: 'mjl-2-q2',
            prompt: '¿Qué tipo de buzzer necesitas para tocar distintas notas musicales con la función tone()?',
            options: ['Buzzer pasivo', 'Buzzer desconectado', 'Resistencia fija'],
            correctIndex: 0,
            explanation: 'El buzzer pasivo reproduce la frecuencia exacta de la señal PWM que le envía el microcontrolador.',
          },
        ],
      },
      {
        id: 'mjl-3',
        title: 'Colores RGB y Efectos NeoPixel',
        summary: 'Mezcla luz Roja, Verde y Azul (0–255) para crear millones de tonos neón en tiras LED.',
        durationMin: 7,
        xpReward: 70,
        theoryBlocks: [
          'Cada píxel RGB contiene tres micro-LEDs (Red, Green, Blue). Mezclando sus intensidades de 0 a 255 obtienes cualquier color: Rojo + Verde = Amarillo; Verde + Azul = Cian.',
          'Las tiras direccionables WS2812B (NeoPixel) permiten controlar decenas de LEDs con un solo pin de datos desde el ESP32.',
        ],
        questions: [
          {
            id: 'mjl-3-q1',
            prompt: '¿Qué color de luz obtienes al mezclar Rojo=0, Verde=255 y Azul=255?',
            options: ['Cian brillante', 'Rojo puro', 'Negro apagado'],
            correctIndex: 0,
            explanation: 'En mezcla aditiva de luz (RGB), verde + azul al máximo produce cian.',
          },
          {
            id: 'mjl-3-q2',
            prompt: '¿Cuántos pines de datos del microcontrolador se requieren para controlar una tira WS2812B en cascada?',
            options: ['Solo 1 pin de datos digital', '30 pines analógicos', 'Ninguno'],
            correctIndex: 0,
            explanation: 'Los LEDs direccionables pasan el protocolo serial de un píxel al siguiente usando un solo hilo de datos.',
          },
        ],
      },
      {
        id: 'mjl-4',
        title: 'Mini Consola de Reflejos y Secuencia Simón',
        summary: 'Integra luces, sonido y botones en un juego completo listo para llevar al IDE de Bloques.',
        durationMin: 8,
        xpReward: 85,
        theoryBlocks: [
          'Todo videojuego electrónico repite 3 pasos en un bucle infinito: Leer entradas (botones/sensores), Actualizar la lógica (puntaje y estado) y Dibujar salidas (luces y sonido).',
          'Medir el tiempo entre el encendido de un LED y la pulsación del jugador con millis() permite calcular reflejos con precisión de milisegundos.',
        ],
        questions: [
          {
            id: 'mjl-4-q1',
            prompt: '¿Cuál es el ciclo fundamental de cualquier juego interactivo en un microcontrolador?',
            options: [
              'Leer entrada → Procesar lógica → Actualizar luz/sonido',
              'Encender y apagar el enchufe manualmente',
              'Guardar fotos en papel',
            ],
            correctIndex: 0,
            explanation: 'El ciclo Entrada–Proceso–Salida en bucle continuo da vida a cualquier sistema interactivo.',
          },
          {
            id: 'mjl-4-q2',
            prompt: '¿Por qué es útil usar millis() en lugar de delay() largo al esperar un botón?',
            options: [
              'Porque millis() permite medir el tiempo sin congelar la lectura de botones ni las luces',
              'Porque millis() consume menos batería automáticamente',
              'Porque delay() no existe en C++',
            ],
            correctIndex: 0,
            explanation: 'La temporización no bloqueante con millis() mantiene el juego ágil y responsivo.',
          },
        ],
      },
    ],
  },
  {
    id: 'iot-agro-inteligente',
    title: 'Hogar Inteligente y Agropecuaria Tech',
    subtitle: 'Automatiza invernaderos, riego inteligente y domótica con sensores de suelo, clima y telemetría IoT.',
    audience: 'student',
    level: 'Intermedio',
    ageRange: '11–17 años',
    color: '#00FF87',
    icon: 'eco',
    estimatedHours: 5,
    tags: ['Riego Automático', 'Domótica', 'Invernadero IoT', 'ESP32 Wi-Fi'],
    recommendedMaterials: ['ESP32 Wi-Fi', 'Sensor Humedad Suelo Capacitivo', 'DHT22 Temperatura/Humedad', 'Módulo Relé + Minibomba 5V'],
    lessons: [
      {
        id: 'iai-1',
        title: 'Sensores de Humedad de Suelo y Riego Automático',
        summary: 'Mide cuánta agua tiene la tierra con ADC y activa una bomba solo cuando el cultivo lo necesita.',
        durationMin: 7,
        xpReward: 70,
        theoryBlocks: [
          'Un sensor capacitivo de humedad de suelo mide los cambios dieléctricos alrededor de las raíces sin corroerse rápidamente como los sensores resistivos baratos.',
          'El ESP32 convierte ese voltaje analógico en un número (0 a 4095) para decidir automáticamente si debe encender o apagar el riego.',
        ],
        questions: [
          {
            id: 'iai-1-q1',
            prompt: '¿Por qué se prefieren sensores capacitivos de suelo frente a los resistivos en proyectos agropecuarios?',
            options: [
              'Resisten mucho mejor la corrosión y electrólisis en tierra húmeda',
              'No necesitan cables',
              'Generan agua propia',
            ],
            correctIndex: 0,
            explanation: 'Los sensores capacitivos tienen sus pistas recubiertas y no sufren oxidación acelerada por paso de corriente continua en el suelo.',
          },
          {
            id: 'iai-1-q2',
            prompt: '¿Qué módulo convierte el voltaje analógico del sensor de humedad en un número digital para el ESP32?',
            options: ['El ADC (Conversor Analógico a Digital)', 'Un fusible térmico', 'Un diodo Zener'],
            correctIndex: 0,
            explanation: 'El ADC muestrea voltajes continuos y los traduce a valores enteros procesables en código.',
          },
        ],
      },
      {
        id: 'iai-2',
        title: 'Control Climático con Histéresis (Banda Muerta)',
        summary: 'Evita que ventiladores y bombas parpadeen sin parar usando umbrales de encendido y apagado.',
        durationMin: 7,
        xpReward: 75,
        theoryBlocks: [
          'Si enciendes un ventilador exactamente a 28.0 °C y lo apagas a 27.9 °C, el relé hará clic cientos de veces por minuto y se dañará (chattering).',
          'La histéresis fija dos umbrales: por ejemplo, encender a ≥ 29 °C y apagar al bajar a ≤ 26 °C. Así proteges los actuadores y ahorras energía.',
        ],
        questions: [
          {
            id: 'iai-2-q1',
            prompt: '¿Qué problema resuelve la histéresis en un control automático de temperatura o riego?',
            options: [
              'Evita el encendido/apagado rápido y repetitivo (traqueteo) que daña relés y bombas',
              'Aumenta el ruido del sensor',
              'Duplica el consumo eléctrico',
            ],
            correctIndex: 0,
            explanation: 'Separar el umbral de activación del umbral de desactivación estabiliza el actuador.',
          },
          {
            id: 'iai-2-q2',
            prompt: 'Si la bomba se enciende con humedad < 35% y se apaga con humedad > 55%, ¿qué sucede al estar en 45%?',
            options: [
              'Mantiene su estado actual (zona de histéresis)',
              'Se apaga y enciende 50 veces por segundo',
              'Reinicia el ESP32',
            ],
            correctIndex: 0,
            explanation: 'Dentro de la banda muerta el controlador conserva la última acción hasta cruzar el umbral opuesto.',
          },
        ],
      },
      {
        id: 'iai-3',
        title: 'Domótica Segura: Relés, Iluminación y Ahorro',
        summary: 'Aísla cargas de potencia con relés optoacoplados y automatiza luces según presencia y luz solar.',
        durationMin: 8,
        xpReward: 80,
        theoryBlocks: [
          'Un pin del ESP32 entrega 3.3 V y pocos miliamperios: jamás puede alimentar directamente una lámpara o bomba de potencia. Usa siempre un módulo relé o MOSFET adecuado.',
          'Combinar un sensor de luz (LDR) con un sensor de presencia (PIR) permite encender luminarias solo de noche y cuando hay personas presentes.',
        ],
        questions: [
          {
            id: 'iai-3-q1',
            prompt: '¿Por qué usamos un relé optoacoplado entre el ESP32 y una bomba de agua o bombillo?',
            options: [
              'Para aislar eléctricamente la placa lógica y manejar mayor corriente/voltaje de forma segura',
              'Para reducir la velocidad del Wi-Fi',
              'Porque el ESP32 no tiene pines digitales',
            ],
            correctIndex: 0,
            explanation: 'El relé separa el circuito de control (3.3 V) del circuito de potencia protegiendo al microcontrolador.',
          },
          {
            id: 'iai-3-q2',
            prompt: '¿Qué condición lógica ahorra más energía en iluminación domótica inteligente?',
            options: [
              'Encender solo si (es de noche AND hay movimiento detectado)',
              'Encender 24 horas seguidas',
              'Encender solo al mediodía',
            ],
            correctIndex: 0,
            explanation: 'La compuerta lógica AND garantiza que la luz actúe únicamente cuando ambas condiciones son verdaderas.',
          },
        ],
      },
      {
        id: 'iai-4',
        title: 'Dashboard de Telemetría y Diagnóstico de Campo',
        summary: 'Detecta sensores desconectados o bombas obstruidas y envía alertas en tiempo real.',
        durationMin: 8,
        xpReward: 90,
        theoryBlocks: [
          'Un sistema agro-IoT profesional no solo mide: también valida la salud de sus sensores (por ejemplo, detectando lecturas imposibles como -99 °C o 0% fijo por cable roto).',
          'Publicar datos periódicos en formato JSON por Wi-Fi/MQTT permite supervisar varios cultivos desde el teléfono o el aula.',
        ],
        questions: [
          {
            id: 'iai-4-q1',
            prompt: 'Si el riego lleva 10 minutos encendido pero el sensor de humedad sigue en 0%, ¿qué debe hacer el sistema?',
            options: [
              'Detener la bomba por seguridad y emitir alerta de posible sensor desconectado o falta de agua',
              'Dejar la bomba encendida indefinidamente',
              'Ignorar la lectura',
            ],
            correctIndex: 0,
            explanation: 'Los límites de tiempo (watchdog de riego) previenen inundaciones o quemar la bomba en seco.',
          },
          {
            id: 'iai-4-q2',
            prompt: '¿Qué formato liviano de texto es estándar para enviar telemetría de sensores IoT?',
            options: ['JSON', 'BMP sin comprimir', 'Audio WAV'],
            correctIndex: 0,
            explanation: 'JSON es legible, ligero y nativo en navegadores, servidores NestJS y librerías de ESP32.',
          },
        ],
      },
    ],
  },
  {
    id: 'robotica-drones-vision',
    title: 'Robótica, Drones, Prótesis y Visión',
    subtitle: 'Domina prótesis mioeléctricas EMG, estabilización PID de drones y brazos robóticos guiados por cámara.',
    audience: 'student',
    level: 'Intermedio',
    ageRange: '13+ años',
    color: '#FF00E5',
    icon: 'precision_manufacturing',
    estimatedHours: 6,
    tags: ['Prótesis EMG', 'Drones PID', 'Visión Artificial', 'Brazo Robótico'],
    recommendedMaterials: ['ESP32', 'Sensor EMG Mioeléctrico', 'IMU MPU6050', 'Servomotores MG996R', 'ESP32-CAM'],
    lessons: [
      {
        id: 'rdv-1',
        title: 'Prótesis Biónica Controlada por Señal EMG',
        summary: 'Traduce contracciones musculares en cierre y apertura suave de una mano robótica.',
        durationMin: 8,
        xpReward: 85,
        theoryBlocks: [
          'Al contraer un músculo del antebrazo se generan pequeños impulsos eléctricos llamados electromiograma (EMG). Un módulo amplificador obtiene su envolvente para que el ESP32 la lea por ADC.',
          'Definir un umbral de activación limpio evita que el ruido eléctrico en reposo cierre los dedos involuntariamente.',
        ],
        questions: [
          {
            id: 'rdv-1-q1',
            prompt: '¿Qué mide un sensor EMG en una prótesis mioeléctrica?',
            options: [
              'La actividad eléctrica generada al contraer fibras musculares',
              'La presión atmosférica de la habitación',
              'La luz ultravioleta',
            ],
            correctIndex: 0,
            explanation: 'Los electrodos superficiales captan microvoltios musculares que luego se amplifican y filtran.',
          },
          {
            id: 'rdv-1-q2',
            prompt: '¿Para qué sirve ajustar el umbral EMG antes de accionar los servomotores?',
            options: [
              'Para distinguir una contracción voluntaria real del ruido de fondo en reposo',
              'Para apagar el microcontrolador',
              'Para girar los motores al azar',
            ],
            correctIndex: 0,
            explanation: 'Un umbral calibrado evita falsos disparos y ofrece agarre ergonómico al usuario.',
          },
        ],
      },
      {
        id: 'rdv-2',
        title: 'Estabilización de Drones con IMU y Control PID',
        summary: 'Compensa ráfagas de viento equilibrando el empuje de los motores mediante ganancias Kp, Ki y Kd.',
        durationMin: 9,
        xpReward: 95,
        theoryBlocks: [
          'Un dron mide su inclinación (pitch y roll) cientos de veces por segundo con una IMU (giroscopio + acelerómetro). El controlador PID calcula cuánto empuje extra dar a cada hélice para nivelarse.',
          'Kp corrige el error actual, Ki elimina desviaciones permanentes (como viento lateral) y Kd frena las oscilaciones bruscas.',
        ],
        questions: [
          {
            id: 'rdv-2-q1',
            prompt: 'En un lazo PID de vuelo, ¿qué término ayuda a amortiguar y frenar las oscilaciones rápidas?',
            options: ['El término Derivativo (Kd)', 'Quitar la batería', 'Invertir las hélices'],
            correctIndex: 0,
            explanation: 'Kd responde a la velocidad de cambio del error, actuando como un amortiguador digital.',
          },
          {
            id: 'rdv-2-q2',
            prompt: '¿Qué ocurre si la ganancia proporcional (Kp) es excesivamente alta en un dron?',
            options: [
              'El dron oscila violentamente y puede volverse inestable',
              'El dron ahorra el doble de energía',
              'La IMU deja de consumir corriente',
            ],
            correctIndex: 0,
            explanation: 'Un Kp exagerado genera sobrecorrecciones constantes provocando oscilación sostenida.',
          },
        ],
      },
      {
        id: 'rdv-3',
        title: 'Visión por Computadora: Detección por Color HSV',
        summary: 'Extrae las coordenadas (X, Y) del centroide de un objeto para guiar un robot en tiempo real.',
        durationMin: 8,
        xpReward: 90,
        theoryBlocks: [
          'El espacio de color HSV (Matiz, Saturación, Valor) separa el color puro de los cambios de sombra e iluminación, siendo mucho más robusto que RGB para visión robótica.',
          'Tras segmentar la máscara del objeto, calculamos su centroide (CX, CY) para enviarle el objetivo exacto al controlador de movimiento.',
        ],
        questions: [
          {
            id: 'rdv-3-q1',
            prompt: '¿Por qué se prefiere el espacio de color HSV sobre RGB para detectar objetos con cámara?',
            options: [
              'Separa el tono del brillo, resistiendo mejor cambios de iluminación y sombras',
              'Elimina la necesidad de tener lente',
              'Solo funciona en blanco y negro',
            ],
            correctIndex: 0,
            explanation: 'En HSV el canal H (Hue) mantiene estable el color del objeto aunque varíe la luz ambiente.',
          },
          {
            id: 'rdv-3-q2',
            prompt: '¿Qué representa el centroide (CX, CY) de un objeto detectado?',
            options: [
              'El punto central promedio del objeto en la imagen para apuntar el robot',
              'La temperatura de la cámara',
              'El voltaje de la fuente',
            ],
            correctIndex: 0,
            explanation: 'El centroide da las coordenadas exactas hacia donde debe dirigirse el brazo o vehículo autónomo.',
          },
        ],
      },
      {
        id: 'rdv-4',
        title: 'Cinemática Inversa y Calibración de Brazo 2-DOF',
        summary: 'Convierte coordenadas objetivo (X, Y) en ángulos de servomotor θ1 y θ2 y corrige desfases ópticos.',
        durationMin: 9,
        xpReward: 100,
        theoryBlocks: [
          'La cinemática inversa resuelve la pregunta: "Si quiero que la pinza llegue al punto (X, Y), ¿qué ángulos deben tomar el hombro (θ1) y el codo (θ2)?".',
          'En sistemas reales, una cámara desplazada unos milímetros introduce un error sistemático que se corrige mediante calibración de offset antes de operar.',
        ],
        questions: [
          {
            id: 'rdv-4-q1',
            prompt: '¿Qué calcula la cinemática inversa de un brazo robótico?',
            options: [
              'Los ángulos de las articulaciones necesarios para llevar la pinza a una posición (X, Y)',
              'El peso de la caja de envío',
              'El color del plástico PLA',
            ],
            correctIndex: 0,
            explanation: 'La cinemática inversa transforma coordenadas cartesianas del objetivo en comandos angulares para los servos.',
          },
          {
            id: 'rdv-4-q2',
            prompt: 'Si la cámara está desalineada +28 píxeles respecto al brazo, ¿cómo se corrige por software?',
            options: [
              'Aplicando un offset de calibración compensatorio (-28 px) al centroide detectado',
              'Aumentando el voltaje del servo al doble',
              'Desactivando los motores',
            ],
            correctIndex: 0,
            explanation: 'La calibración cámara-robot elimina desfases geométricos constantes sin reconstruir la mecánica.',
          },
        ],
      },
    ],
  },
  {
    id: 'electromedicina-industria',
    title: 'Electromedicina y Automatización Industrial',
    subtitle: 'Acondiciona señales biomédicas ECG/SpO₂ con filtro Notch 60 Hz y domina lazos PID industriales tipo Lab-Volt.',
    audience: 'student',
    level: 'Avanzado',
    ageRange: '16+ / Técnicos',
    color: '#F59E0B',
    icon: 'monitor_heart',
    estimatedHours: 6,
    tags: ['ECG PQRST', 'Filtro Notch 60 Hz', 'Control PID', 'Diagnóstico Lab-Volt'],
    recommendedMaterials: ['ESP32', 'Módulo ECG AD8232 (simulador/práctica aislada)', 'MAX30102 SpO2', 'Sensor PT100 / Termopar + SSR'],
    lessons: [
      {
        id: 'emi-1',
        title: 'Adquisición de Señal ECG (Ondas PQRST) y Seguridad',
        summary: 'Comprende el origen eléctrico del latido cardíaco, los amplificadores de instrumentación y el aislamiento galvánico.',
        durationMin: 9,
        xpReward: 95,
        theoryBlocks: [
          'Un electrocardiograma (ECG) registra potenciales de apenas ~1 mV en la piel: onda P (despolarización auricular), complejo QRS (ventricular) y onda T (repolarización).',
          'Regla innegociable de electromedicina (IEC 60601): todo equipo conectado a personas requiere aislamiento galvánico certificado y alimentación por batería aislada para eliminar riesgos de microshock.',
        ],
        questions: [
          {
            id: 'emi-1-q1',
            prompt: '¿Qué pico dominante del ECG corresponde a la despolarización ventricular y se usa para calcular los LPM?',
            options: ['El complejo QRS (pico R)', 'El ruido de 60 Hz', 'La línea isoeléctrica plana'],
            correctIndex: 0,
            explanation: 'El intervalo R-R entre picos consecutivos del complejo QRS permite calcular con exactitud la frecuencia cardíaca.',
          },
          {
            id: 'emi-1-q2',
            prompt: '¿Por qué se usa un amplificador de instrumentación (ej. INA128 / AD8232) en la etapa de entrada de un ECG?',
            options: [
              'Por su alta impedancia de entrada y elevado rechazo en modo común (CMRR) frente a interferencias',
              'Porque genera 220 V AC',
              'Para reducir la señal a cero',
            ],
            correctIndex: 0,
            explanation: 'Un alto CMRR amplifica la diferencia entre electrodos mientras rechaza ruido común captado por el cuerpo.',
          },
        ],
      },
      {
        id: 'emi-2',
        title: 'Filtro Notch 60 Hz, Oximetría SpO₂ y Detección Lead-Off',
        summary: 'Limpia interferencias de la red eléctrica, interpreta curvas pletismográficas y diagnostica electrodos desconectados.',
        durationMin: 9,
        xpReward: 100,
        theoryBlocks: [
          'La red eléctrica doméstica induce interferencia sinusoidal de 50/60 Hz sobre cables biomédicos. Un filtro rechaza-banda (Notch) atenúa específicamente esa frecuencia sin distorsionar el complejo QRS.',
          'La oximetría óptica (SpO₂) compara la absorción de luz roja e infrarroja en la sangre pulsátil, mientras que el circuito Lead-Off alerta de inmediato si un electrodo se suelta.',
        ],
        questions: [
          {
            id: 'emi-2-q1',
            prompt: '¿Cuál es el propósito principal de un filtro Notch de 60 Hz en un monitor ECG?',
            options: [
              'Eliminar la interferencia de la línea eléctrica sin borrar la forma clínica del latido',
              'Bloquear todas las señales del corazón',
              'Aumentar la frecuencia cardíaca',
            ],
            correctIndex: 0,
            explanation: 'El filtro Notch suprime una banda muy estrecha centrada en 60 Hz (o 50 Hz según el país).',
          },
          {
            id: 'emi-2-q2',
            prompt: '¿Qué indica una alarma "Lead-Off" en un monitor multiparámetro?',
            options: [
              'Que uno o más electrodos perdieron contacto adecuado con la piel o se desconectaron',
              'Que la batería está al 100%',
              'Que el paciente tiene pulso exacto de 70 LPM',
            ],
            correctIndex: 0,
            explanation: 'Detectar electrodos sueltos evita diagnósticos falsos por ruido flotante en la entrada.',
          },
        ],
      },
      {
        id: 'emi-3',
        title: 'Lazo Cerrado Industrial: Setpoint, PV y Sintonía PID',
        summary: 'Controla hornos y reactores químicos ajustando Kp, Ki y Kd para eliminar el error estacionario y el sobreimpulso.',
        durationMin: 10,
        xpReward: 105,
        theoryBlocks: [
          'En automatización industrial, el controlador compara continuamente el Setpoint (SP) deseado contra la Variable de Proceso (PV) medida por un transmisor (PT100, 4–20 mA o presión).',
          'Solo con Kp suele quedar un error estacionario (offset). Agregar acción Integral (Ki) elimina ese error residual, y la acción Derivativa (Kd) amortigua el sobreimpulso.',
        ],
        questions: [
          {
            id: 'emi-3-q1',
            prompt: '¿Qué acción del controlador PID elimina el error estacionario permanente entre Setpoint y PV?',
            options: ['La acción Integral (Ki)', 'Apagar el sensor PT100', 'Reducir la resolución del ADC'],
            correctIndex: 0,
            explanation: 'El término integral acumula el error en el tiempo hasta llevar la variable de proceso exactamente al Setpoint.',
          },
          {
            id: 'emi-3-q2',
            prompt: '¿Por qué el estándar industrial de transmisión analógica es 4–20 mA en lugar de 0–20 mA?',
            options: [
              'Permite detectar un cable roto (0 mA) diferenciándolo de una lectura mínima válida (4 mA)',
              'Porque 4 mA no necesita cables',
              'Para quemar el PLC más rápido',
            ],
            correctIndex: 0,
            explanation: 'El "cero vivo" en 4 mA ofrece autodiagnóstico de circuito abierto e inmunidad superior al ruido.',
          },
        ],
      },
      {
        id: 'emi-4',
        title: 'Diagnóstico de Fallas Lab-Volt: Saturación y Actuadores',
        summary: 'Identifica válvulas obstruidas, saturación del actuador (windup) y aplica mantenimiento predictivo.',
        durationMin: 10,
        xpReward: 115,
        theoryBlocks: [
          'Cuando un actuador (válvula o calefactor) se obstruye o alcanza el 100% sin lograr el Setpoint, el término integral puede crecer descontroladamente (Integral Windup).',
          'En un diagnóstico técnico tipo Lab-Volt se contrastan la señal de mando (OP), la variable medida (PV) y el estado físico del actuador para aislar si la falla es de sensor, controlador o planta.',
        ],
        questions: [
          {
            id: 'emi-4-q1',
            prompt: 'Si el controlador PID ordena 100% de apertura pero la temperatura se estanca lejos del Setpoint, ¿cuál es la causa más probable?',
            options: [
              'Una falla o saturación en el actuador/planta (ej. válvula obstruida o pérdida térmica excesiva)',
              'El Setpoint es demasiado bajo',
              'El término Kd está en cero',
            ],
            correctIndex: 0,
            explanation: 'Cuando la salida de control está saturada al máximo y la PV no sube, la limitación está en la potencia o actuador físico.',
          },
          {
            id: 'emi-4-q2',
            prompt: '¿Qué técnica evita que el término integral acumule valores gigantes cuando el actuador está saturado?',
            options: ['Anti-windup (limitación o congelamiento del integrador)', 'Desconectar el sensor', 'Quitar la fuente de poder'],
            correctIndex: 0,
            explanation: 'El anti-windup limita el acumulador integral para evitar sobreimpulsos enormes al recuperarse el proceso.',
          },
        ],
      },
    ],
  },
];
